const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const zlib = require('zlib');
const Store = require('electron-store');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { NewMessage } = require('telegram/events');
const { Api, utils: tgUtils } = require('telegram');
const { CustomFile } = require('telegram/client/uploads');
const Anthropic = require('@anthropic-ai/sdk');
const eventBot = require('./eventBot');

const store = new Store();
let mainWindow = null;
let client = null;
let anthropic = null;

// Handlers cho global event command listener (được thay mới mỗi lần initClient)
let _eventCmdHandler = null;
let _eventCmdFilter = null;

const groupConfigs = new Map();
const autoReplyHandlers = new Map();
const entityCache = new Map(); // groupId -> resolved entity
let pendingPhone = null;
let pendingPhoneCodeHash = null;
let totalReplies = 0;
let totalReacts = 0;
const groupStats = {};
const handledAutoReplyMessages = new Set();
const handledAutoReplyMessageOrder = [];
const replyQueues = new Map();

const AI_TIMEOUT_MS = 45000;
const HISTORY_TIMEOUT_MS = 8000;
const MIN_REPLY_INTERVAL_MS = 3500;
const MAX_REPLY_QUEUE = 100;
const MAX_INPUT_TEXT_LENGTH = 2500;
const MAX_QUEUED_MESSAGE_AGE_MS = 600000;
const MAX_HANDLED_MESSAGE_KEYS = 5000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function emit(ch, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(ch, data);
  }
}

function noop() {}
const silentLogger = { log: noop, error: noop, warn: noop, debug: noop, info: noop, trace: noop };

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function withTimeout(promise, timeoutMs, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} quá lâu (${Math.round(timeoutMs / 1000)}s)`)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function extractMessageText(msg) {
  try {
    return String(msg?.message ?? msg?.text ?? '').trim();
  } catch {
    return '';
  }
}

function getChatCommandText(text) {
  const raw = String(text || '').trim();
  const match = raw.match(/^chat\b[\s:：-]*(.+)$/i);
  return match ? match[1].trim() : '';
}

function isChatCommandText(text) {
  return Boolean(getChatCommandText(text));
}

function buildNowContext() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return `Thoi gian hien tai tai Viet Nam: ${fmt.format(now)}.`;
}

function isReplyMessage(msg) {
  const replyTo = msg?.replyTo;
  return Boolean(
    replyTo ||
    msg?.replyToMsgId ||
    msg?.replyToMessage ||
    replyTo?.replyToMsgId ||
    replyTo?.replyToTopId ||
    replyTo?.quoteText ||
    replyTo?.className?.includes('MessageReply')
  );
}

function shouldReplyToStandaloneMessages(cfg) {
  return cfg?.replyStandalone !== false && cfg?.replyMode !== 'replies';
}

function isMostlyEmojiOrSymbols(text) {
  const lettersAndNumbers = String(text || '').match(/[\p{L}\p{N}]/gu) || [];
  return text.length > 0 && lettersAndNumbers.length === 0;
}

function markHandledMessage(key) {
  if (handledAutoReplyMessages.has(key)) return false;
  handledAutoReplyMessages.add(key);
  handledAutoReplyMessageOrder.push(key);
  while (handledAutoReplyMessageOrder.length > MAX_HANDLED_MESSAGE_KEYS) {
    const oldKey = handledAutoReplyMessageOrder.shift();
    if (!handledAutoReplyMessageOrder.includes(oldKey)) handledAutoReplyMessages.delete(oldKey);
  }
  return true;
}

function unmarkHandledMessage(key) {
  handledAutoReplyMessages.delete(key);
}

function enqueueReply(groupId, job) {
  let state = replyQueues.get(groupId);
  if (!state) {
    state = { items: [], running: false, lastFinishedAt: 0 };
    replyQueues.set(groupId, state);
  }

  if (state.items.length >= MAX_REPLY_QUEUE) {
    const dropped = state.items.shift();
    if (dropped?.handledKey) unmarkHandledMessage(dropped.handledKey);
    dropped?.onDrop?.('Bỏ qua tin cũ vì hàng đợi đang quá tải');
  }

  state.items.push(job);
  runReplyQueue(groupId, state);
}

async function runReplyQueue(groupId, state) {
  if (state.running) return;
  state.running = true;

  try {
    while (state.items.length > 0) {
      const job = state.items.shift();
      if (!autoReplyHandlers.has(groupId)) {
        if (job.handledKey) unmarkHandledMessage(job.handledKey);
        continue;
      }
      if (Date.now() - job.enqueuedAt > MAX_QUEUED_MESSAGE_AGE_MS) {
        if (job.handledKey) unmarkHandledMessage(job.handledKey);
        job.onDrop?.('Bỏ qua tin đã quá cũ trong hàng đợi');
        continue;
      }

      const waitMs = Math.max(0, MIN_REPLY_INTERVAL_MS - (Date.now() - state.lastFinishedAt));
      if (waitMs > 0) await delay(waitMs);

      try {
        await job.run();
      } catch (err) {
        job.onError?.(err);
      } finally {
        state.lastFinishedAt = Date.now();
      }
    }
  } finally {
    state.running = false;
    if (state.items.length > 0) runReplyQueue(groupId, state);
  }
}

function buildSystemPrompt(cfg) {
  const parts = [];
  parts.push(buildNowContext());
  if (cfg.groupTopic) parts.push(`Chủ đề nhóm: ${cfg.groupTopic}`);
  parts.push([
    'Quy tắc bắt buộc:',
    '- Luôn trả lời bằng tiếng Việt nếu người gửi dùng tiếng Việt hoặc nếu không chắc ngôn ngữ.',
    '- Không tự chuyển sang tiếng Anh, trừ khi người gửi hỏi bằng tiếng Anh.',
    '- Trả lời ngắn, tự nhiên như người thật trong Telegram; tránh văn phong trợ lý máy móc.',
    '- Nếu tin nhắn chỉ có emoji/ký hiệu, phản hồi rất ngắn bằng tiếng Việt và không suy diễn nội dung ảnh/sticker.',
    '- Nếu không hiểu media/sticker/ảnh, đừng mô tả bịa nội dung.',
  ].join('\n'));
  parts.push(
    cfg.prompt ||
    'Bạn là thành viên thân thiện trong cuộc trò chuyện. Trả lời ngắn gọn, tự nhiên, ưu tiên tiếng Việt.'
  );
  return parts.join('\n\n');
}

function getContextLimit(cfg) {
  const parsed = Number(cfg?.contextLimit ?? 10);
  return Math.max(1, Math.min(50, Number.isFinite(parsed) ? parsed : 10));
}

function shouldSendReplyImage(cfg) {
  if (!cfg?.imageReply) return false;
  const pct = Math.max(0, Math.min(100, Number(cfg.imageReplyPct ?? 30)));
  return Math.random() <= pct / 100;
}

async function pickReplyMedia() {
  const media = store.get('replyMedia', []).filter(item => item?.enabled !== false && item?.path);
  if (!media.length) return null;
  const start = Math.floor(Math.random() * media.length);
  for (let i = 0; i < media.length; i++) {
    const item = media[(start + i) % media.length];
    try {
      const buffer = await fs.readFile(item.path);
      return {
        item,
        file: new CustomFile(item.filename || item.name || 'reply-image.png', buffer.length, '', buffer),
      };
    } catch {}
  }
  return null;
}

function parsePriceCommand(text) {
  const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2 || !['c', '/c', '.c'].includes(parts[0].toLowerCase())) return null;
  const symbol = normalizeBinanceSymbol(parts[1]);
  const intervals = parts.slice(2).map(normalizeBinanceInterval).filter(Boolean);
  return { symbol, intervals: intervals.length ? [...new Set(intervals)] : ['15m'] };
}

function normalizeBinanceSymbol(value) {
  let symbol = String(value || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
  if (!symbol) return 'BTCUSDT';
  const quoteAssets = ['USDT', 'USDC', 'FDUSD', 'BUSD', 'BTC', 'ETH', 'BNB'];
  const hasQuoteAsset = quoteAssets.some(q => symbol.endsWith(q) && symbol.length > q.length);
  if (!hasQuoteAsset) symbol += 'USDT';
  return symbol;
}

function normalizeBinanceInterval(value) {
  const raw = String(value || '').toLowerCase();
  const aliases = {
    m1: '1m', m3: '3m', m5: '5m', m15: '15m', m30: '30m',
    h1: '1h', h2: '2h', h4: '4h', h6: '6h', h8: '8h', h12: '12h',
    d1: '1d', d3: '3d', w1: '1w',
  };
  const interval = aliases[raw] || raw;
  return /^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d|3d|1w|1M)$/.test(interval) ? interval : null;
}

function formatNumber(value, digits = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 'n/a';
  const fractionDigits = Math.abs(num) >= 100 ? Math.min(digits, 2) : Math.min(Math.max(digits, 2), 8);
  return num.toLocaleString('en-US', { maximumFractionDigits: fractionDigits });
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { throw new Error(text.slice(0, 160)); }
    if (!res.ok || data.code) throw new Error(data.msg || `HTTP ${res.status}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function getBinancePriceData(symbol, intervals) {
  const base = 'https://api.binance.com';
  const ticker = await fetchJson(`${base}/api/v3/ticker/24hr?symbol=${encodeURIComponent(symbol)}`);
  const panels = [];
  for (const interval of intervals.slice(0, 4)) {
    const rows = await fetchJson(`${base}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=90`);
    panels.push({
      interval,
      candles: rows.map(r => ({
        openTime: Number(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      })),
    });
  }
  return { ticker, panels };
}

function buildPriceCaption(symbol, ticker, panels) {
  const changePct = Number(ticker.priceChangePercent);
  const changeIcon = changePct >= 0 ? '+' : '';
  const lines = [
    `${symbol}`,
    `Gia: ${formatNumber(ticker.lastPrice, 8)} USDT (${changeIcon}${formatNumber(changePct, 2)}% 24h)`,
    `High/Low 24h: ${formatNumber(ticker.highPrice, 8)} / ${formatNumber(ticker.lowPrice, 8)}`,
  ];
  for (const panel of panels) {
    const first = panel.candles[0];
    const last = panel.candles[panel.candles.length - 1];
    if (!first || !last) continue;
    const pct = ((last.close - first.open) / first.open) * 100;
    const icon = pct >= 0 ? '+' : '';
    lines.push(`${panel.interval}: O ${formatNumber(first.open, 8)} -> C ${formatNumber(last.close, 8)} (${icon}${formatNumber(pct, 2)}%)`);
  }
  lines.push('Nguon: Binance Spot');
  return lines.join('\n');
}

function crc32(buffer) {
  let c = ~0;
  for (let i = 0; i < buffer.length; i++) {
    c ^= buffer[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function pngChunk(type, data) {
  const name = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
  return Buffer.concat([len, name, data, crc]);
}

function createPng(width, height, draw) {
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 10; pixels[i + 1] = 14; pixels[i + 2] = 18; pixels[i + 3] = 255;
  }
  const ctx = {
    rect(x, y, w, h, color) {
      const [r, g, b, a = 255] = color;
      const x0 = Math.max(0, Math.floor(x));
      const y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(width, Math.ceil(x + w));
      const y1 = Math.min(height, Math.ceil(y + h));
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const idx = (yy * width + xx) * 4;
          pixels[idx] = r; pixels[idx + 1] = g; pixels[idx + 2] = b; pixels[idx + 3] = a;
        }
      }
    },
    line(x0, y0, x1, y1, color) {
      const [r, g, b, a = 255] = color;
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
      const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      while (true) {
        if (x0 >= 0 && x0 < width && y0 >= 0 && y0 < height) {
          const idx = (y0 * width + x0) * 4;
          pixels[idx] = r; pixels[idx + 1] = g; pixels[idx + 2] = b; pixels[idx + 3] = a;
        }
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },
  };
  draw(ctx);
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function createChartPng(panels) {
  const width = 900;
  const panelHeight = 185;
  const height = Math.max(panelHeight, panels.length * panelHeight);
  const up = [0, 212, 127], down = [255, 77, 109], grid = [39, 55, 70], border = [75, 96, 120], bg = [14, 20, 28];
  return createPng(width, height, ctx => {
    ctx.rect(0, 0, width, height, bg);
    panels.forEach((panel, idx) => {
      const top = idx * panelHeight + 14;
      const left = 42;
      const right = width - 22;
      const bottom = top + panelHeight - 30;
      const candles = panel.candles || [];
      ctx.rect(left, top, right - left, bottom - top, [8, 12, 18]);
      for (let g = 0; g <= 4; g++) {
        const y = top + ((bottom - top) * g) / 4;
        ctx.line(left, y, right, y, grid);
      }
      ctx.line(left, top, left, bottom, border);
      ctx.line(left, bottom, right, bottom, border);
      if (!candles.length) return;
      const max = Math.max(...candles.map(c => c.high));
      const min = Math.min(...candles.map(c => c.low));
      const pad = Math.max((max - min) * 0.08, max * 0.0005);
      const hi = max + pad;
      const lo = min - pad;
      const yOf = v => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
      const step = (right - left) / candles.length;
      candles.forEach((c, i) => {
        const x = left + i * step + step / 2;
        const color = c.close >= c.open ? up : down;
        const bodyTop = Math.min(yOf(c.open), yOf(c.close));
        const bodyBottom = Math.max(yOf(c.open), yOf(c.close));
        const bodyW = Math.max(2, Math.floor(step * 0.58));
        ctx.line(x, yOf(c.high), x, yOf(c.low), color);
        ctx.rect(x - bodyW / 2, bodyTop, bodyW, Math.max(2, bodyBottom - bodyTop), color);
      });
    });
  });
}

async function handlePriceCommand(entity, msg) {
  const command = parsePriceCommand(extractMessageText(msg));
  if (!command) return false;
  try {
    const data = await getBinancePriceData(command.symbol, command.intervals);
    const caption = buildPriceCaption(command.symbol, data.ticker, data.panels);
    const png = createChartPng(data.panels);
    const chart = new CustomFile(`${command.symbol}_${command.intervals.join('_')}.png`, png.length, '', png);
    try {
      await client.sendFile(entity, { file: chart, caption, replyTo: msg.id });
    } catch (fileErr) {
      await client.sendMessage(entity, {
        message: `${caption}\nChart upload loi: ${fileErr.message}`,
        replyTo: msg.id,
      });
    }
  } catch (err) {
    await client.sendMessage(entity, {
      message: `Khong lay duoc gia Binance cho ${command.symbol}: ${err.message}`,
      replyTo: msg.id,
    });
  }
  return true;
}

// Parse response từ 9router — handle cả JSON thuần và SSE stream
async function parseOpenAIResponse(res) {
  const text = await res.text();
  const trimmed = text.trim();

  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
    throw new Error(
      'Endpoint đang trả về HTML thay vì JSON API. Tunnel 9router có thể chưa bật, sai URL, hoặc URL đang trỏ vào trang web chứ không phải /v1 API.'
    );
  }

  // SSE stream format: lines starting with "data: "
  if (trimmed.startsWith('data:') || trimmed.includes('\ndata:')) {
    const lines = trimmed.split('\n');
    let fullContent = '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:') || t.includes('[DONE]')) continue;
      const jsonStr = t.slice(5).trim();
      if (!jsonStr) continue;
      try {
        const chunk = JSON.parse(jsonStr);
        // Handle both delta (streaming) and message (non-streaming in SSE wrapper)
        const delta =
          chunk.choices?.[0]?.delta?.content ??
          chunk.choices?.[0]?.message?.content ??
          '';
        fullContent += delta;
      } catch {}
    }
    if (fullContent) return fullContent.trim();
    // Try to get last complete JSON object from stream
    throw new Error('Stream response rỗng hoặc không đọc được');
  }

  // Regular JSON
  try {
    const data = JSON.parse(trimmed);
    if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));
    const content =
      data.choices?.[0]?.message?.content ??
      data.choices?.[0]?.delta?.content ??
      data.content?.[0]?.text; // Anthropic format fallback
    if (content != null) return content.trim();
    throw new Error('Response không có content. Raw: ' + trimmed.slice(0, 300));
  } catch (e) {
    if (e.message.startsWith('Response') || e.message.startsWith('Stream')) throw e;
    throw new Error('Không parse được response:\n' + trimmed.slice(0, 300));
  }
}

function normalizeOpenAIBaseUrl(value) {
  let base = String(value || 'http://localhost:20128/v1').trim().replace(/\/+$/, '');
  if (!/\/v1$/i.test(base)) base += '/v1';
  return base;
}

async function fetchOpenAI(base, apiKey, model, messages, maxTokens) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey || 'sk-no-key'}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        stream: false,
        messages,
      }),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw new Error(`AI endpoint quá lâu (${Math.round(AI_TIMEOUT_MS / 1000)}s)`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
  return parseOpenAIResponse(res);
}

async function callAI(systemPrompt, userContent, maxTokens = 400) {
  const s = store.get('settings', {});
  const rawModel = s.aiModel || (s.provider === 'openai' ? 'gpt-4o-mini' : 'claude-haiku-4-5-20251001');
  const model = rawModel === 'custom' ? (s.aiModelCustom || 'gpt-4o-mini') : rawModel;

  if (s.provider === 'openai') {
    const base = normalizeOpenAIBaseUrl(s.aiBaseUrl);
    return fetchOpenAI(base, s.aiKey, model, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ], maxTokens);
  }

  if (!anthropic) throw new Error('Chưa cấu hình Anthropic API Key');
  const res = await withTimeout(anthropic.messages.create({
    model,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: 'user', content: userContent }],
  }), AI_TIMEOUT_MS, 'Anthropic API');
  return res.content[0].text.trim();
}

function saveConfigs() {
  const obj = {};
  for (const [id, cfg] of groupConfigs) obj[id] = cfg;
  store.set('groupConfigs', obj);
}

function loadConfigs() {
  const saved = store.get('groupConfigs', {});
  for (const [id, cfg] of Object.entries(saved)) groupConfigs.set(id, cfg);
}

function getFavorites() {
  return store.get('favorites', { groups: {}, users: {} });
}

function saveFavorites(favorites) {
  store.set('favorites', {
    groups: favorites?.groups || {},
    users: favorites?.users || {},
  });
}

function favoriteBucket(type) {
  return type === 'user' ? 'users' : 'groups';
}

function isFavorite(type, id) {
  const favorites = getFavorites();
  return Boolean(favorites[favoriteBucket(type)]?.[id]);
}

function normalizeFavoriteTarget(target) {
  const type = target?.type === 'user' ? 'user' : 'group';
  return {
    id: idToString(target?.id),
    type,
    title: String(target?.title || target?.name || 'Unknown'),
    username: target?.username || '',
    updatedAt: Date.now(),
  };
}

function getMediaDir() {
  return path.join(app.getPath('userData'), 'reply-media');
}

function safeFileName(name) {
  const ext = path.extname(String(name || '')).toLowerCase() || '.png';
  const base = path.basename(String(name || 'image'), ext).replace(/[^a-z0-9_-]+/gi, '_').slice(0, 48) || 'image';
  return `${Date.now()}_${base}${ext}`;
}

function idToString(value) {
  if (value === undefined || value === null) return null;
  try { return value.toString(); } catch { return null; }
}

function addId(ids, value) {
  const id = idToString(value);
  if (id) ids.add(id);
}

function addPeerLikeIds(ids, peer) {
  if (!peer) return;
  try { addId(ids, tgUtils.getPeerId(peer)); } catch {}

  if (peer.channelId !== undefined) {
    const raw = idToString(peer.channelId);
    addId(ids, raw);
    if (raw) addId(ids, `-100${raw.replace(/^-100/, '').replace(/^-/, '')}`);
  } else if (peer.chatId !== undefined) {
    const raw = idToString(peer.chatId);
    addId(ids, raw);
    if (raw) addId(ids, raw.startsWith('-') ? raw : `-${raw}`);
  } else if (peer.userId !== undefined) {
    addId(ids, peer.userId);
  }
}

function buildTargetPeerIds(entity, storedId) {
  const ids = new Set();
  addId(ids, storedId);
  try { addId(ids, tgUtils.getPeerId(entity)); } catch {}

  const raw = idToString(entity?.id);
  if (!raw) return ids;

  const className = entity?.className || entity?.constructor?.name || '';
  const isChannel = className.includes('Channel') || entity.megagroup !== undefined || entity.broadcast !== undefined;
  const isChat = className.includes('Chat') && !isChannel;

  addId(ids, raw);
  if (isChannel) addId(ids, `-100${raw.replace(/^-100/, '').replace(/^-/, '')}`);
  else if (isChat) addId(ids, raw.startsWith('-') ? raw : `-${raw}`);

  return ids;
}

function eventMatchesPeer(event, msg, targetPeerIds) {
  const eventPeerIds = new Set();
  addId(eventPeerIds, event?.chatId);
  addId(eventPeerIds, msg?.chatId);
  addPeerLikeIds(eventPeerIds, msg?.peerId);
  addPeerLikeIds(eventPeerIds, event?._chatPeer);

  for (const id of eventPeerIds) {
    if (targetPeerIds.has(id)) return true;
  }
  return false;
}

// ─── Event Bot Command Handler ────────────────────────────────────────────────
// Lắng nghe /event_* từ admin ở bất kỳ chat nào (DM hoặc group)

function setupEventBotHandler() {
  if (!client) return;

  // Gỡ handler cũ nếu có (tránh duplicate khi reinit)
  if (_eventCmdHandler && _eventCmdFilter) {
    try { client.removeEventHandler(_eventCmdHandler, _eventCmdFilter); } catch {}
  }

  _eventCmdFilter = new NewMessage({});
  _eventCmdHandler = async (event) => {
    const msg = event.message;
    const text = String(msg?.message ?? msg?.text ?? '').trim();
    if (!text.startsWith('/event_')) return;

    const senderId = String(msg.senderId ?? '');
    const replyFn = async (replyText) => {
      try {
        const peer = event.chatId ?? msg.peerId;
        const entity = await client.getEntity(peer);
        await client.sendMessage(entity, { message: replyText, replyTo: msg.id });
      } catch (e) {
        console.error('[eventBot replyFn]', e.message);
      }
    };

    try {
      await eventBot.handleEventCommand(msg, senderId, replyFn);
    } catch (err) {
      await replyFn(`❌ Lỗi: ${err.message}`).catch(() => {});
    }
  };

  client.addEventHandler(_eventCmdHandler, _eventCmdFilter);
}

// ─── Window ───────────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 900,
    minWidth: 1100, minHeight: 700,
    frame: false,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const isDev = !app.isPackaged;
  if (isDev) mainWindow.loadURL('http://localhost:5173');
  else mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
}

app.whenReady().then(() => {
  loadConfigs();
  createWindow();
  setTimeout(initClient, 1000);
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ─── Init Telegram ────────────────────────────────────────────────────────────

async function initClient() {
  const s = store.get('settings', {});
  if (!s.apiId || !s.apiHash) return;

  try {
    const session = new StringSession(store.get('session', ''));
    client = new TelegramClient(session, parseInt(s.apiId), s.apiHash, {
      connectionRetries: 5,
      baseLogger: silentLogger,
    });

    if (s.claudeKey && s.provider !== 'openai') {
      anthropic = new Anthropic({ apiKey: s.claudeKey });
    }

    await client.connect();

    if (store.get('session') && await client.isUserAuthorized()) {
      const me = await client.getMe();

      // Sync update state so GramJS receives real-time messages
      try { await client.invoke(new Api.updates.GetState()); } catch {}

      emit('tg:status', {
        connected: true, authorized: true,
        user: { name: me.firstName, phone: me.phone },
      });

      // Khởi động Event Bot (tích hợp thêm, không ảnh hưởng luồng cũ)
      eventBot.initEventBot(store, client, Api, emit);
      eventBot.updateEventBotClient(client);
      setupEventBotHandler();
      eventBot.startEventScheduler();
    }
  } catch (err) {
    console.error('[initClient]', err.message);
    emit('tg:error', err.message);
  }
}

// ─── Window Controls ──────────────────────────────────────────────────────────
ipcMain.handle('win:minimize', () => mainWindow?.minimize());
ipcMain.handle('win:maximize', () => mainWindow?.isMaximized() ? mainWindow.restore() : mainWindow?.maximize());
ipcMain.handle('win:close', () => mainWindow?.close());

// ─── Settings ─────────────────────────────────────────────────────────────────
ipcMain.handle('settings:get', () => store.get('settings', {}));

ipcMain.handle('settings:save', async (_, settings) => {
  store.set('settings', settings);
  if (client) {
    try { await client.disconnect(); } catch {}
    client = null; anthropic = null;
  }
  await initClient();
  return { ok: true };
});

// Test AI connection with the provided (unsaved) config
ipcMain.handle('settings:test-ai', async (_, cfg) => {
  const rawModel = cfg.aiModel === 'custom' ? (cfg.aiModelCustom || 'gpt-4o-mini') : cfg.aiModel;
  const model = rawModel || (cfg.provider === 'openai' ? 'gpt-4o-mini' : 'claude-haiku-4-5-20251001');
  try {
    if (cfg.provider === 'openai') {
      const base = normalizeOpenAIBaseUrl(cfg.aiBaseUrl);
      const reply = await fetchOpenAI(base, cfg.aiKey, model,
        [{ role: 'user', content: 'Reply with exactly two words: PHANTOM OK' }], 30);
      return { ok: true, reply, model };
    }
    const sdk = new Anthropic({ apiKey: cfg.claudeKey });
    const res = await sdk.messages.create({
      model, max_tokens: 30,
      messages: [{ role: 'user', content: 'Reply with exactly two words: PHANTOM OK' }],
    });
    return { ok: true, reply: res.content[0].text.trim(), model };
  } catch (err) {
    return { ok: false, error: err.message, model };
  }
});

// Fetch available models from 9router/OpenAI-compatible endpoint
ipcMain.handle('settings:get-models', async (_, cfg) => {
  try {
    const base = normalizeOpenAIBaseUrl(cfg.aiBaseUrl);
    const res = await fetch(`${base}/models`, {
      headers: { 'Authorization': `Bearer ${cfg.aiKey || 'sk-no-key'}` },
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch {
      const trimmed = text.trim();
      if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
        return { error: 'Endpoint đang trả HTML thay vì JSON API. Kiểm tra tunnel 9router đã bật và đúng URL /v1.' };
      }
      return { error: 'Không parse được response: ' + text.slice(0, 100) };
    }
    if (data.error) return { error: data.error.message || JSON.stringify(data.error) };
    const models = (data.data || data.models || []).map(m => ({
      id: m.id || m.name || m,
      name: m.id || m.name || m,
    }));
    return { models };
  } catch (err) {
    return { error: err.message };
  }
});

// ─── Auth ──────────────────────────────────────────────────────────────────────
ipcMain.handle('tg:check-auth', async () => {
  const s = store.get('settings', {});
  if (!s.apiId || !s.apiHash) return { authorized: false, needsSetup: true };
  if (!client) return { authorized: false };
  try {
    if (await client.isUserAuthorized()) {
      const me = await client.getMe();
      return { authorized: true, user: { name: me.firstName, phone: me.phone } };
    }
    return { authorized: false };
  } catch {
    return { authorized: false };
  }
});

ipcMain.handle('tg:send-code', async (_, phone) => {
  if (!client) {
    await initClient();
    if (!client) return { error: 'Chưa thể khởi tạo client. Kiểm tra Settings.' };
  }
  try {
    await client.connect();
    const s = store.get('settings', {});
    const result = await client.invoke(new Api.auth.SendCode({
      phoneNumber: phone,
      apiId: parseInt(s.apiId),
      apiHash: s.apiHash,
      settings: new Api.CodeSettings({}),
    }));
    pendingPhone = phone;
    pendingPhoneCodeHash = result.phoneCodeHash;
    return { ok: true };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('tg:verify-code', async (_, code) => {
  if (!client || !pendingPhone || !pendingPhoneCodeHash) return { error: 'Không có phiên đăng nhập chờ' };
  try {
    const res = await client.invoke(new Api.auth.SignIn({
      phoneNumber: pendingPhone,
      phoneCodeHash: pendingPhoneCodeHash,
      phoneCode: String(code),
    }));
    store.set('session', client.session.save());
    emit('tg:status', { connected: true, authorized: true, user: { name: res.user.firstName, phone: res.user.phone } });
    return { ok: true, user: { name: res.user.firstName } };
  } catch (err) {
    if (err.message?.includes('SESSION_PASSWORD_NEEDED')) return { needsPassword: true };
    return { error: err.message };
  }
});

ipcMain.handle('tg:verify-password', async (_, password) => {
  if (!client) return { error: 'Không có client' };
  try {
    const { computeCheck } = require('telegram/Password');
    const srpData = await client.invoke(new Api.account.GetPassword());
    const check = await computeCheck(srpData, password);
    const res = await client.invoke(new Api.auth.CheckPassword({ password: check }));
    store.set('session', client.session.save());
    emit('tg:status', { connected: true, authorized: true, user: { name: res.user.firstName, phone: res.user.phone } });
    return { ok: true, user: { name: res.user.firstName } };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('tg:logout', async () => {
  for (const [, h] of autoReplyHandlers) {
    try { if (h.reply) client.removeEventHandler(h.reply, h.replyFilter); } catch {}
    try { if (h.reactAll) client.removeEventHandler(h.reactAll, h.reactFilter); } catch {}
  }
  autoReplyHandlers.clear();
  try { await client.invoke(new Api.auth.LogOut()); } catch {}
  store.delete('session');
  emit('tg:status', { connected: false, authorized: false });
  return { ok: true };
});

// ─── Groups ───────────────────────────────────────────────────────────────────
ipcMain.handle('tg:get-groups', async () => {
  if (!client) return { error: 'Chưa kết nối' };
  try {
    const dialogs = await client.getDialogs({ limit: 300 });
    const groups = dialogs
      .filter(d => d.isGroup || d.isChannel)
      .map(d => {
        const id = (d.entity?.id ?? d.id)?.toString();
        if (id && d.entity) entityCache.set(id, d.entity);
        return {
          id,
          title: d.title || d.entity?.title || 'Unknown',
          isGroup: d.isGroup,
          isChannel: d.isChannel,
          memberCount: d.entity?.participantsCount || 0,
          unread: d.unreadCount || 0,
          favorite: isFavorite('group', id),
          autoReply: autoReplyHandlers.has(id),
          config: groupConfigs.get(id) || {},
          stats: groupStats[id] || { replies: 0, reacts: 0 },
        };
      });
    return { groups };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('tg:get-users', async () => {
  if (!client) return { error: 'Chưa kết nối' };
  try {
    const dialogs = await client.getDialogs({ limit: 300 });
    const users = dialogs
      .filter(d => d.isUser && d.entity && !d.entity.bot && !d.entity.self)
      .map(d => {
        const id = (d.entity?.id ?? d.id)?.toString();
        if (id && d.entity) entityCache.set(id, d.entity);
        return {
          id,
          name: `${d.entity.firstName || ''} ${d.entity.lastName || ''}`.trim() || d.entity.username || 'Unknown',
          username: d.entity.username || '',
          phone: d.entity.phone || '',
          unread: d.unreadCount || 0,
          favorite: isFavorite('user', id),
          autoReply: autoReplyHandlers.has(id),
          config: groupConfigs.get(id) || {},
          stats: groupStats[id] || { replies: 0, reacts: 0 },
        };
      });
    return { users };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('tg:get-targets', async () => {
  if (!client) return { error: 'ChÆ°a káº¿t ná»‘i' };
  try {
    const dialogs = await client.getDialogs({ limit: 300 });
    const groups = [];
    const users = [];
    for (const d of dialogs) {
      const id = (d.entity?.id ?? d.id)?.toString();
      if (id && d.entity) entityCache.set(id, d.entity);
      if ((d.isGroup || d.isChannel) && id) {
        groups.push({
          id,
          type: 'group',
          title: d.title || d.entity?.title || 'Unknown',
          isGroup: d.isGroup,
          isChannel: d.isChannel,
          memberCount: d.entity?.participantsCount || 0,
          unread: d.unreadCount || 0,
          favorite: isFavorite('group', id),
          autoReply: autoReplyHandlers.has(id),
          config: groupConfigs.get(id) || {},
          stats: groupStats[id] || { replies: 0, reacts: 0 },
        });
      } else if (d.isUser && d.entity && !d.entity.bot && !d.entity.self && id) {
        users.push({
          id,
          type: 'user',
          name: `${d.entity.firstName || ''} ${d.entity.lastName || ''}`.trim() || d.entity.username || 'Unknown',
          title: `${d.entity.firstName || ''} ${d.entity.lastName || ''}`.trim() || d.entity.username || 'Unknown',
          username: d.entity.username || '',
          unread: d.unreadCount || 0,
          favorite: isFavorite('user', id),
          autoReply: autoReplyHandlers.has(id),
          config: groupConfigs.get(id) || {},
          stats: groupStats[id] || { replies: 0, reacts: 0 },
        });
      }
    }
    return { groups, users, favorites: getFavorites() };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('favorites:get', () => getFavorites());

ipcMain.handle('favorites:toggle', (_, target) => {
  const normalized = normalizeFavoriteTarget(target);
  if (!normalized.id) return { error: 'Missing target id' };
  const favorites = getFavorites();
  const bucket = favoriteBucket(normalized.type);
  if (favorites[bucket]?.[normalized.id]) {
    delete favorites[bucket][normalized.id];
  } else {
    favorites[bucket] = favorites[bucket] || {};
    favorites[bucket][normalized.id] = normalized;
  }
  saveFavorites(favorites);
  return { ok: true, favorite: Boolean(favorites[bucket]?.[normalized.id]), favorites };
});

ipcMain.handle('media:list', async () => {
  const media = store.get('replyMedia', []);
  return { media };
});

ipcMain.handle('media:upload', async (_, file) => {
  try {
    const match = String(file?.dataUrl || '').match(/^data:(.+?);base64,(.+)$/);
    if (!match) return { error: 'Invalid image data' };
    const mime = match[1];
    if (!mime.startsWith('image/')) return { error: 'Only image files are supported' };
    const buffer = Buffer.from(match[2], 'base64');
    const dir = getMediaDir();
    await fs.mkdir(dir, { recursive: true });
    const filename = safeFileName(file?.name);
    const fullPath = path.join(dir, filename);
    await fs.writeFile(fullPath, buffer);
    const item = {
      id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
      name: file?.name || filename,
      filename,
      path: fullPath,
      mime,
      size: buffer.length,
      createdAt: Date.now(),
      enabled: true,
    };
    const media = [item, ...store.get('replyMedia', [])].slice(0, 200);
    store.set('replyMedia', media);
    return { ok: true, item, media };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('media:remove', async (_, id) => {
  const media = store.get('replyMedia', []);
  const item = media.find(x => x.id === id);
  const next = media.filter(x => x.id !== id);
  store.set('replyMedia', next);
  if (item?.path) {
    try { await fs.unlink(item.path); } catch {}
  }
  return { ok: true, media: next };
});

ipcMain.handle('tg:get-members', async (_, { groupId }) => {
  if (!client) return { error: 'Chưa kết nối' };
  try {
    const parts = await client.getParticipants(BigInt(groupId), { limit: 200 });
    return {
      members: parts.map(p => ({
        id: p.id?.toString(),
        name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.username || 'Unknown',
        username: p.username || '',
      })),
    };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('tg:get-history', async (_, { groupId, limit = 1000 }) => {
  if (!client) return { error: 'Chưa kết nối' };
  try {
    const msgs = await client.getMessages(BigInt(groupId), { limit: Math.min(limit, 3000) });
    return {
      messages: msgs
        .filter(m => m.text)
        .reverse()
        .map(m => ({
          id: m.id,
          text: m.text,
          date: m.date,
          senderId: m.senderId?.toString(),
          senderName: m._sender?.firstName || m._sender?.title || 'Unknown',
        })),
    };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('tg:analyze-history', async (_, { messages, groupTitle }) => {
  try {
    const text = messages.slice(-800).map(m => `[${m.senderName}]: ${m.text}`).join('\n');
    const sys = 'Bạn là AI phân tích hội thoại. Tổng hợp ngắn gọn, có cấu trúc rõ ràng. Ưu tiên tiếng Việt.';
    const usr = `Phân tích ${messages.length} tin nhắn gần nhất trong nhóm "${groupTitle}":\n\n${text}`;
    const summary = await callAI(sys, usr, 2000);
    return { summary };
  } catch (err) {
    return { error: err.message };
  }
});

// ─── Group Config ─────────────────────────────────────────────────────────────
ipcMain.handle('tg:get-config', (_, { groupId }) =>
  groupConfigs.get(groupId) || {
    groupTopic: '', prompt: '', trackedUsers: [],
    autoReact: false, autoReactAll: false, reactEmoji: '❤️',
    randomReply: false, randomReplyPct: 70,
    replyStandalone: true, replyMode: 'all',
    contextLimit: 10,
    imageReply: false, imageReplyPct: 30, imageReplyMode: 'after_text',
  }
);

ipcMain.handle('tg:set-config', (_, { groupId, config }) => {
  groupConfigs.set(groupId, config);
  saveConfigs();
  return { ok: true };
});

// ─── Auto Reply ────────────────────────────────────────────────────────────────
// GramJS EventBuilder converts chats to strings via .toString() (common.js:66),
// so passing entity objects results in "[object Object]". We use a global handler
// and filter manually by comparing event.chatId against tgUtils.getPeerId(entity).

ipcMain.handle('tg:start-auto-reply', async (_, { groupId, groupTitle }) => {
  if (!client) return { error: 'Chưa kết nối Telegram' };
  if (autoReplyHandlers.has(groupId)) return { ok: true };

  const s = store.get('settings', {});
  if (s.provider === 'openai') {
    if (!s.aiBaseUrl) return { error: 'Chưa cấu hình Base URL trong Settings' };
  } else {
    if (!anthropic && s.claudeKey) anthropic = new Anthropic({ apiKey: s.claudeKey });
    if (!anthropic) return { error: 'Chưa cấu hình Anthropic API Key trong Settings' };
  }

  // Get entity from cache (populated when user viewed Groups page)
  // Fall back to getEntity() if cache miss
  let entity = entityCache.get(groupId);
  if (!entity) {
    try {
      entity = await client.getEntity(BigInt(groupId));
      entityCache.set(groupId, entity);
    } catch (err) {
      return { error: `Không lấy được entity nhóm: ${err.message}` };
    }
  }

  // getPeerId returns the marked peer ID string GramJS uses in event.chatId
  // e.g. Channel → "-1001234567890", Chat → "-123456"
  const targetPeerIds = buildTargetPeerIds(entity, groupId);

  if (!groupStats[groupId]) groupStats[groupId] = { replies: 0, reacts: 0 };
  const cfg = groupConfigs.get(groupId) || {};

  // ── Reply handler (global, manual peer filter) ─────────────────────────────
  const replyFilter = new NewMessage({});

  const shouldReplyToMessage = (msg, latestCfg) => {
    const text = extractMessageText(msg);
    if (!msg || !text || msg.out) return false;
    if (text.length > MAX_INPUT_TEXT_LENGTH) return false;
    if (parsePriceCommand(text)) return false;
    if (isChatCommandText(text)) return true;
    if (!shouldReplyToStandaloneMessages(latestCfg) && !isReplyMessage(msg)) return false;
    const trackedUsers = latestCfg.trackedUsers || [];
    if (trackedUsers.length > 0 && !trackedUsers.includes(msg.senderId?.toString())) return false;
    return true;
  };

  const buildContextBlock = async (msg, latestCfg) => {
    const ctxLimit = getContextLimit(latestCfg);
    const history = await withTimeout(
      client.getMessages(entity, { limit: ctxLimit + 10 }),
      HISTORY_TIMEOUT_MS,
      'Đọc lịch sử Telegram'
    );
    const recent = history
      .map(m => ({ msg: m, safeText: extractMessageText(m) }))
      .filter(m => m.safeText && m.msg.id !== msg.id)
      .reverse()
      .slice(-ctxLimit)
      .map(m => `[${m.msg._sender?.firstName || m.msg._sender?.title || 'User'}]: ${m.safeText.slice(0, 600)}`);
    return recent.length > 0 ? `Lịch sử trò chuyện:\n${recent.join('\n')}\n\n` : '';
  };

  const processAutoReplyMessage = async (msg, { respectRandom = true, alreadyReserved = false, replyAll = false } = {}) => {
    if (!autoReplyHandlers.has(groupId)) return false;
    const latestCfg = groupConfigs.get(groupId) || {};
    const effectiveCfg = replyAll
      ? { ...latestCfg, replyStandalone: true, replyMode: 'all' }
      : latestCfg;
    if (!shouldReplyToMessage(msg, effectiveCfg)) return false;
    const text = extractMessageText(msg);
    const chatCommand = getChatCommandText(text);
    const forceChat = Boolean(chatCommand);

    if (!forceChat && respectRandom && latestCfg.randomReply) {
      if (Math.random() > (latestCfg.randomReplyPct ?? 70) / 100) {
        emit('tg:activity', {
          type: 'skip', ts: Date.now(), groupId, groupTitle,
          message: `Bỏ qua do random ${latestCfg.randomReplyPct ?? 70}%: ${text.slice(0, 80)}`,
        });
        return false;
      }
    }

    const handledKey = `${groupId}:${msg.id}`;
    if (!alreadyReserved) {
      if (!markHandledMessage(handledKey)) return false;
    }

    try {
      const sender = await withTimeout(msg.getSender(), 5000, 'getSender').catch(() => null);
      const senderName = sender?.firstName || sender?.title || sender?.username || 'User';
      const contextBlock = isMostlyEmojiOrSymbols(text)
        ? ''
        : await buildContextBlock(msg, effectiveCfg).catch(() => '');
      const systemPrompt = buildSystemPrompt(effectiveCfg);
      const mediaHint = msg.media && !text ? 'Tin nhắn này là media/sticker không có chữ. Không suy diễn nội dung.' : '';
      const shortText = (chatCommand || text).slice(0, MAX_INPUT_TEXT_LENGTH);
      const commandHint = forceChat
        ? 'Nguoi dung go lenh "chat". Hay tra loi truc tiep cau hoi nay bang AI, co the dung thoi gian hien tai trong system prompt neu can.\n'
        : '';
      const userContent = `${contextBlock}${mediaHint}${commandHint}Tin nhắn từ [${senderName}]: ${shortText}`;

      await delay(900 + Math.random() * 1400);
      if (!autoReplyHandlers.has(groupId)) return false;
      const reply = await withTimeout(callAI(systemPrompt, userContent, 260), AI_TIMEOUT_MS, 'AI trả lời');
      if (!reply || !autoReplyHandlers.has(groupId)) return false;
      const replyMedia = shouldSendReplyImage(latestCfg) ? await pickReplyMedia() : null;
      const imageMode = latestCfg.imageReplyMode || 'after_text';

      if (replyMedia && imageMode === 'caption') {
        await withTimeout(
          client.sendFile(entity, { file: replyMedia.file, caption: reply, replyTo: msg.id }),
          30000,
          'Gửi ảnh'
        );
      } else if (replyMedia && imageMode === 'image_only') {
        await withTimeout(
          client.sendFile(entity, { file: replyMedia.file, replyTo: msg.id }),
          30000,
          'Gửi ảnh'
        );
      } else {
        await withTimeout(
          client.sendMessage(entity, { message: reply, replyTo: msg.id }),
          30000,
          'Gửi tin nhắn'
        );
        if (replyMedia) {
          try {
            await withTimeout(
              client.sendFile(entity, { file: replyMedia.file, replyTo: msg.id }),
              30000,
              'Gửi ảnh'
            );
          } catch (err) {
            emit('tg:activity', { type: 'error', ts: Date.now(), groupId, groupTitle, error: `Send image: ${err.message}` });
          }
        }
      }

      groupStats[groupId].replies++;
      totalReplies++;

      if (latestCfg.autoReact) {
        try {
          await withTimeout(
            client.invoke(new Api.messages.SendReaction({
              peer: entity,
              msgId: msg.id,
              reaction: [new Api.ReactionEmoji({ emoticon: latestCfg.reactEmoji || '❤️' })],
            })),
            10000,
            'React tin nhắn'
          );
          groupStats[groupId].reacts++;
          totalReacts++;
        } catch {}
      }

      emit('tg:activity', {
        type: 'reply', ts: Date.now(), groupId, groupTitle,
        sender: senderName,
        message: text.slice(0, 120),
        reply: `${reply.slice(0, 120)}${replyMedia ? ' [image]' : ''}`,
        reacted: !!latestCfg.autoReact,
      });
      emit('tg:stats', { totalReplies, totalReacts });
      return true;
    } catch (err) {
      unmarkHandledMessage(handledKey);
      throw err;
    }
  };

  const replyHandler = async (event) => {
    const msg = event.message;
    try {
      const text = extractMessageText(msg);
      if (!msg || !text) return;
      if (!eventMatchesPeer(event, msg, targetPeerIds)) return;
      if (await handlePriceCommand(entity, msg)) return;
      if (msg.out) return;
      const latestCfg = groupConfigs.get(groupId) || {};
      const forceChat = isChatCommandText(text);
      const replyAll = forceChat || shouldReplyToStandaloneMessages(latestCfg);

      if (!forceChat && !replyAll && !shouldReplyToStandaloneMessages(latestCfg) && !isReplyMessage(msg)) {
        emit('tg:activity', {
          type: 'skip', ts: Date.now(), groupId, groupTitle,
          message: `Chế độ chỉ Reply nên bỏ qua tin thường: ${text.slice(0, 80)}`,
        });
        return;
      }

      const effectiveCfg = replyAll ? { ...latestCfg, replyStandalone: true, replyMode: 'all' } : latestCfg;
      if (!shouldReplyToMessage(msg, effectiveCfg)) return;

      const handledKey = `${groupId}:${msg.id}`;
      if (!markHandledMessage(handledKey)) return;

      enqueueReply(groupId, {
        handledKey,
        enqueuedAt: Date.now(),
        run: () => processAutoReplyMessage(msg, { respectRandom: true, alreadyReserved: true, replyAll }),
        onDrop: (reason) => emit('tg:activity', {
          type: 'skip', ts: Date.now(), groupId, groupTitle,
          message: `${reason}: ${text.slice(0, 80)}`,
        }),
        onError: (err) => emit('tg:activity', { type: 'error', ts: Date.now(), groupId, groupTitle, error: err.message }),
      });

    } catch (err) {
      emit('tg:activity', { type: 'error', ts: Date.now(), groupId, groupTitle, error: err.message });
    }
  };

  // ── React-all handler ──────────────────────────────────────────────────────
  let reactAllHandler = null;
  let reactFilter = null;
  if (cfg.autoReactAll) {
    const emoji = cfg.reactEmoji || '❤️';
    reactFilter = new NewMessage({});
    reactAllHandler = async (event) => {
      const msg = event.message;
      if (!msg || msg.out) return;
      if (!eventMatchesPeer(event, msg, targetPeerIds)) return;
      try {
        await withTimeout(
          client.invoke(new Api.messages.SendReaction({
            peer: entity,
            msgId: msg.id,
            reaction: [new Api.ReactionEmoji({ emoticon: emoji })],
          })),
          10000,
          'React all'
        );
        groupStats[groupId].reacts++;
        totalReacts++;
        emit('tg:stats', { totalReplies, totalReacts });
      } catch {}
    };
  }

  client.addEventHandler(replyHandler, replyFilter);
  if (reactAllHandler) client.addEventHandler(reactAllHandler, reactFilter);

  autoReplyHandlers.set(groupId, { reply: replyHandler, replyFilter, reactAll: reactAllHandler, reactFilter });

  try { await client.invoke(new Api.updates.GetState()); } catch {}

  // Auto-enable event bot for this group
  eventBot.saveConfig({ chatId: groupId, enabled: true });

  emit('tg:activity', { type: 'start', ts: Date.now(), groupId, groupTitle, message: 'Auto-reply ACTIVATED' });
  setTimeout(async () => {
    try {
      const latestCfg = groupConfigs.get(groupId) || {};
      const ctxLimit = getContextLimit(latestCfg);
      const history = await withTimeout(
        client.getMessages(entity, { limit: ctxLimit + 20 }),
        HISTORY_TIMEOUT_MS,
        'Đọc lịch sử Telegram'
      );
      const latestIncoming = history.find(m => shouldReplyToMessage(m, latestCfg));
      if (latestIncoming) await processAutoReplyMessage(latestIncoming, { respectRandom: false });
    } catch (err) {
      emit('tg:activity', { type: 'error', ts: Date.now(), groupId, groupTitle, error: err.message });
    }
  }, 300);
  return { ok: true };
});

ipcMain.handle('tg:stop-auto-reply', (_, { groupId }) => {
  const handlers = autoReplyHandlers.get(groupId);
  if (handlers) {
    try { client.removeEventHandler(handlers.reply, handlers.replyFilter); } catch {}
    try { if (handlers.reactAll) client.removeEventHandler(handlers.reactAll, handlers.reactFilter); } catch {}
    autoReplyHandlers.delete(groupId);
  }
  return { ok: true };
});

ipcMain.handle('tg:active-groups', () => Array.from(autoReplyHandlers.keys()));
ipcMain.handle('tg:stats', () => ({ totalReplies, totalReacts, activeCount: autoReplyHandlers.size }));

ipcMain.handle('tg:react', async (_, { groupId, msgId, emoji }) => {
  if (!client) return { error: 'Chưa kết nối' };
  try {
    const entity = await client.getEntity(BigInt(groupId));
    await client.invoke(new Api.messages.SendReaction({
      peer: entity,
      msgId: msgId,
      reaction: [new Api.ReactionEmoji({ emoticon: emoji || '❤️' })],
    }));
    return { ok: true };
  } catch (err) {
    return { error: err.message };
  }
});

// ─── Event Bot IPC ────────────────────────────────────────────────────────────

ipcMain.handle('event:get-config', () => eventBot.getConfig());

ipcMain.handle('event:save-config', (_, cfg) => {
  eventBot.saveConfig(cfg);
  return { ok: true };
});

ipcMain.handle('event:get-posts', () => eventBot.getRecentEvents(50));

ipcMain.handle('event:get-today-count', () => ({ count: eventBot.getTodayEventCount() }));

ipcMain.handle('event:get-categories', () => ({
  all: eventBot.ALL_CATEGORIES,
  content: Object.fromEntries(
    eventBot.ALL_CATEGORIES.map(k => [k, { label: eventBot.EVENT_CONTENT[k].label, type: eventBot.EVENT_CONTENT[k].type }])
  ),
}));

ipcMain.handle('event:post-now', async (_, { category } = {}) => {
  if (!client) return { error: 'Chưa kết nối Telegram' };
  try {
    const cfg = eventBot.getConfig();
    const cats = cfg.enabledCategories.filter(c => eventBot.EVENT_CONTENT[c]);
    const cat = category || cats[Math.floor(Math.random() * cats.length)];
    const ev = eventBot.generateEventPost(cat);
    if (!ev) return { error: 'Không tạo được event. Kiểm tra enabledCategories.' };
    const published = await eventBot.publishEvent(ev);
    return { ok: true, event: published };
  } catch (err) {
    return { error: err.message };
  }
});
