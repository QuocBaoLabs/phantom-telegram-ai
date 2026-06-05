'use strict';

// ─── Event Content Library ────────────────────────────────────────────────────

const EVENT_CONTENT = {
  life_question: {
    label: 'Câu hỏi cuộc sống',
    type: 'question',
    items: [
      'Nếu hôm nay được nghỉ 1 ngày không lo tiền bạc, bạn sẽ làm gì?',
      'Bạn chọn bình yên ít tiền hay áp lực nhưng thu nhập cao?',
      'Một điều bạn từng mất nhưng sau này thấy may mắn vì đã mất là gì?',
    ],
  },
  fun_question: {
    label: 'Câu hỏi vui',
    type: 'question',
    items: [
      'Nếu ví crypto của bạn biết nói, nó sẽ nói gì với bạn hôm nay?',
      'Bạn thuộc hệ nào: nhìn chart cả ngày hay vào lệnh xong tắt app?',
      'Một câu nói mô tả tâm trạng của bạn hôm nay là gì?',
    ],
  },
  community_question: {
    label: 'Câu hỏi cộng đồng',
    type: 'question',
    items: [
      'Bạn biết đến group này từ đâu?',
      'Bạn muốn group có thêm nội dung gì?',
      'Bạn thích học kiến thức qua bài viết ngắn, hình ảnh hay video?',
    ],
  },
  crypto_quiz: {
    label: 'Crypto Quiz',
    type: 'question',
    items: [
      'Funding rate dương thường thể hiện điều gì?',
      'Volume tăng mạnh khi giá phá kháng cự có thể cho thấy điều gì?',
      'Đòn bẩy cao nguy hiểm nhất ở điểm nào?',
    ],
  },
  trading_psychology: {
    label: 'Tâm lý trading',
    type: 'question',
    items: [
      'Theo bạn, lỗi lớn nhất của trader mới là gì?',
      'Bạn từng thua vì FOMO hay vì không cắt lỗ?',
      'Khi tài khoản âm, điều khó nhất là bình tĩnh hay chấp nhận sai?',
    ],
  },
  mini_game: {
    label: 'Mini game',
    type: 'mini_game',
    items: [
      'Mini game: Dự đoán BTC hôm nay đóng nến xanh hay đỏ. Đây chỉ là trò chơi, không phải tín hiệu.',
      'Đố vui: Trader sợ nhất điều gì khi thị trường đi ngược hướng?',
      'Thử tài nhanh: Bạn chọn phòng thủ hay tấn công trong thị trường biến động mạnh?',
    ],
  },
  open_discussion: {
    label: 'Thảo luận mở',
    type: 'question',
    items: [
      'Chia sẻ một bài học trading khiến bạn nhớ nhất.',
      'Bạn nghĩ điều gì quan trọng hơn: chiến lược hay kỷ luật?',
      'Một câu nói giúp bạn tỉnh táo hơn khi trade là gì?',
    ],
  },
  poll: {
    label: 'Poll',
    type: 'poll',
    items: [
      { question: 'Bạn thường xem chart khung nào nhất?', options: ['1m', '5m', '15m', '1H', '4H'] },
      { question: 'Bạn sợ nhất điều gì khi trade?', options: ['FOMO', 'Gồng lỗ', 'Bị quét SL', 'Vào sai trend'] },
      { question: 'Bạn thích group đăng nội dung gì hơn?', options: ['Kiến thức', 'Mini game', 'Tin thị trường', 'Tâm lý trader'] },
    ],
  },
};

const ALL_CATEGORIES = Object.keys(EVENT_CONTENT);

// ─── Default Config ───────────────────────────────────────────────────────────

const DEFAULT_CONFIG = {
  enabled: false,
  chatId: null,             // group/channel ID để đăng event
  adminUserIds: [],         // danh sách userId admin (string)
  requireAdminApproval: false,
  allowAutoPost: true,
  maxPostsPerDay: 3,
  intervalMinutes: 120,
  useRandomCategory: true,
  enabledCategories: ALL_CATEGORIES,
};

// ─── Module State ─────────────────────────────────────────────────────────────

let _store = null;
let _client = null;
let _Api = null;
let _emit = null;
let _schedulerTimer = null;
let _lastScheduledRun = 0;

// ─── Store Helpers ────────────────────────────────────────────────────────────

function getConfig() {
  return { ...DEFAULT_CONFIG, ..._store.get('eventBot', {}) };
}

function saveConfig(partial) {
  _store.set('eventBot', { ...getConfig(), ...partial });
}

function getPosts() {
  return _store.get('eventPosts', []);
}

function savePosts(posts) {
  // Giữ tối đa 500 bản ghi gần nhất
  _store.set('eventPosts', posts.slice(-500));
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function generateId() {
  return `ev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function randomBigInt() {
  const hi = Math.floor(Math.random() * 0xffffff);
  const lo = Math.floor(Math.random() * 0xffffffff);
  return BigInt(hi) * BigInt(0x100000000) + BigInt(lo);
}

// ─── Admin ────────────────────────────────────────────────────────────────────

function isEventAdmin(userId) {
  const cfg = getConfig();
  return cfg.adminUserIds.map(String).includes(String(userId || ''));
}

// ─── Stats & History ──────────────────────────────────────────────────────────

function getTodayEventCount() {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return getPosts().filter(p => p.publishedAt && p.publishedAt >= todayStart.getTime()).length;
}

function getRecentEvents(n = 10) {
  return getPosts().filter(p => p.status === 'published').slice(-n);
}

// ─── Content Pickers ──────────────────────────────────────────────────────────

function pickCategory(cfg) {
  const cats = (cfg.enabledCategories || ALL_CATEGORIES).filter(c => EVENT_CONTENT[c]);
  if (!cats.length) return null;
  return cfg.useRandomCategory ? cats[Math.floor(Math.random() * cats.length)] : cats[0];
}

function pickItemAvoidingRecent(category, recentEvents) {
  const pool = EVENT_CONTENT[category]?.items || [];
  const recentContents = new Set(recentEvents.map(e => e.content));
  const fresh = pool.filter(item => {
    const key = typeof item === 'string' ? item : item.question;
    return !recentContents.has(key);
  });
  const source = fresh.length > 0 ? fresh : pool;
  return source[Math.floor(Math.random() * source.length)];
}

// ─── Event Generators ─────────────────────────────────────────────────────────

function generateEventPost(category) {
  const catDef = EVENT_CONTENT[category];
  if (!catDef) return null;
  const item = pickItemAvoidingRecent(category, getRecentEvents(10));
  if (!item) return null;

  const isPoll = catDef.type === 'poll';
  return {
    id: generateId(),
    category,
    type: isPoll ? 'poll' : catDef.type,
    title: catDef.label,
    content: isPoll ? item.question : item,
    options: isPoll ? item.options : null,
    status: 'pending',
    telegramMessageId: null,
    telegramChatId: null,
    createdAt: Date.now(),
    approvedAt: null,
    publishedAt: null,
    expiresAt: null,
    createdBy: 'event_bot',
  };
}

function createPendingEvent(category) {
  const cfg = getConfig();
  const cat = category || pickCategory(cfg);
  if (!cat) return null;
  const event = generateEventPost(cat);
  if (!event) return null;
  const posts = getPosts();
  posts.push(event);
  savePosts(posts);
  return event;
}

// ─── Message Formatting ───────────────────────────────────────────────────────

function formatEventMessage(event) {
  if (event.type === 'poll') {
    return `📊 BÌNH CHỌN NHANH\n\n${event.content}\n\nHãy chọn câu trả lời của bạn bên dưới.`;
  }
  if (event.type === 'mini_game') {
    return `🎮 MINI GAME\n\nCâu hỏi:\n${event.content}\n\n💬 Bình luận câu trả lời bên dưới nhé!`;
  }
  return `🎉 EVENT HÔM NAY\n\nCâu hỏi:\n${event.content}\n\n💬 Bình luận câu trả lời bên dưới nhé!`;
}

// ─── Telegram Senders ─────────────────────────────────────────────────────────

async function sendEventMessage(chatId, event) {
  const entity = await _client.getEntity(BigInt(chatId));
  const result = await _client.sendMessage(entity, { message: formatEventMessage(event) });
  return result?.id ?? null;
}

async function sendEventPoll(chatId, event) {
  const entity = await _client.getEntity(BigInt(chatId));

  // Hỗ trợ cả TextWithEntities (GramJS mới) và string (GramJS cũ)
  const makeText = (str) => {
    try {
      return new _Api.TextWithEntities({ text: String(str), entities: [] });
    } catch {
      return String(str);
    }
  };

  const answers = (event.options || []).map((opt, i) => {
    try {
      return new _Api.PollAnswer({ text: makeText(opt), option: Buffer.from([i]) });
    } catch {
      return new _Api.PollAnswer({ text: String(opt), option: Buffer.from([i]) });
    }
  });

  const result = await _client.invoke(new _Api.messages.SendMedia({
    peer: entity,
    media: new _Api.InputMediaPoll({
      poll: new _Api.Poll({
        id: randomBigInt(),
        question: makeText(event.content),
        answers,
        multipleChoice: false,
        quiz: false,
        publicVoters: false,
      }),
      results: new _Api.PollResults({}),
    }),
    message: `📊 ${event.title}`,
    randomId: randomBigInt(),
  }));

  // Trích xuất message ID từ Updates object
  if (result?.id) return result.id;
  const updates = result?.updates ?? result?.update?.updates ?? [];
  for (const upd of Array.isArray(updates) ? updates : []) {
    if (upd?.message?.id) return upd.message.id;
    if (upd?.id) return upd.id;
  }
  return null;
}

// ─── Publish ──────────────────────────────────────────────────────────────────

async function publishEvent(event) {
  const cfg = getConfig();
  if (!cfg.chatId) throw new Error('Chưa cấu hình chatId cho Event Bot. Dùng /event_status để kiểm tra.');
  if (!_client) throw new Error('Telegram client chưa kết nối.');

  let msgId;
  if (event.type === 'poll') {
    msgId = await sendEventPoll(cfg.chatId, event);
  } else {
    msgId = await sendEventMessage(cfg.chatId, event);
  }

  const updated = {
    ...event,
    status: 'published',
    publishedAt: Date.now(),
    approvedAt: Date.now(),
    telegramMessageId: msgId,
    telegramChatId: cfg.chatId,
  };

  const posts = getPosts();
  const idx = posts.findIndex(p => p.id === event.id);
  if (idx >= 0) posts[idx] = updated;
  else posts.push(updated);
  savePosts(posts);

  _emit?.('event:published', updated);
  return updated;
}

async function publishRandomEvent() {
  const cfg = getConfig();
  if (!cfg.enabled) return null;
  if (getTodayEventCount() >= cfg.maxPostsPerDay) return null;
  const cat = pickCategory(cfg);
  if (!cat) return null;
  const event = generateEventPost(cat);
  if (!event) return null;
  return publishEvent(event);
}

// ─── Admin Command Handler ────────────────────────────────────────────────────
// Xử lý các lệnh /event_* được gửi bởi admin

async function handleEventCommand(msg, senderUserId, replyFn) {
  const text = String(msg?.message ?? msg?.text ?? '').trim();
  const parts = text.split(/\s+/);
  const cmd = parts[0].toLowerCase();

  if (!isEventAdmin(senderUserId)) {
    await replyFn('⛔ Bạn không có quyền dùng lệnh này.');
    return;
  }

  const cfg = getConfig();

  switch (cmd) {
    case '/event_on': {
      saveConfig({ enabled: true });
      await replyFn('✅ Event Bot đã bật.');
      break;
    }

    case '/event_off': {
      saveConfig({ enabled: false });
      await replyFn('🔴 Event Bot đã tắt.');
      break;
    }

    case '/event_status': {
      const todayCount = getTodayEventCount();
      await replyFn([
        '📊 Event Bot Status',
        `Trạng thái: ${cfg.enabled ? '✅ Bật' : '🔴 Tắt'}`,
        `Auto-post: ${cfg.allowAutoPost ? 'Bật' : 'Tắt'}`,
        `Chat ID: ${cfg.chatId || 'Chưa cấu hình'}`,
        `Đăng hôm nay: ${todayCount}/${cfg.maxPostsPerDay}`,
        `Interval: ${cfg.intervalMinutes} phút`,
        `Random category: ${cfg.useRandomCategory ? 'Có' : 'Không'}`,
        `Cần admin duyệt: ${cfg.requireAdminApproval ? 'Có' : 'Không'}`,
      ].join('\n'));
      break;
    }

    case '/event_new': {
      const cat = parts[1] || null;
      if (cat && !EVENT_CONTENT[cat]) {
        await replyFn(`❌ Category không hợp lệ: ${cat}\nDùng /event_categories để xem danh sách.`);
        break;
      }
      const event = createPendingEvent(cat);
      if (!event) { await replyFn('❌ Không tạo được event.'); break; }
      await replyFn(`📝 Event pending\nID: ${event.id}\nCategory: ${event.title}\nNội dung: ${event.content}`);
      break;
    }

    case '/event_post': {
      const cat = parts[1] || pickCategory(cfg);
      if (parts[1] && !EVENT_CONTENT[parts[1]]) {
        await replyFn(`❌ Category không hợp lệ: ${parts[1]}`);
        break;
      }
      const event = generateEventPost(cat);
      if (!event) { await replyFn('❌ Không tạo được event.'); break; }
      try {
        const published = await publishEvent(event);
        await replyFn(`✅ Đã đăng event!\nID: ${published.id}\nMsg ID: ${published.telegramMessageId ?? 'n/a'}`);
      } catch (err) {
        await replyFn(`❌ Lỗi khi đăng: ${err.message}`);
      }
      break;
    }

    case '/event_poll': {
      const event = generateEventPost('poll');
      if (!event) { await replyFn('❌ Không tạo được poll.'); break; }
      try {
        const published = await publishEvent(event);
        await replyFn(`✅ Đã đăng poll!\nID: ${published.id}\nCâu hỏi: ${published.content}`);
      } catch (err) {
        await replyFn(`❌ Lỗi khi đăng poll: ${err.message}`);
      }
      break;
    }

    case '/event_categories': {
      const lines = cfg.enabledCategories.map(c => {
        const def = EVENT_CONTENT[c];
        return `• ${c} — ${def?.label || c}`;
      });
      await replyFn(`📋 Categories đang bật:\n${lines.join('\n')}`);
      break;
    }

    case '/event_help': {
      await replyFn([
        '📖 Event Bot — Hướng dẫn',
        '',
        '/event_on — Bật Event Bot',
        '/event_off — Tắt Event Bot',
        '/event_status — Xem trạng thái',
        '/event_new [category] — Tạo event ở trạng thái pending',
        '/event_post [category] — Tạo và đăng ngay',
        '/event_poll — Tạo và đăng poll',
        '/event_categories — Xem danh sách category',
        '/event_help — Hướng dẫn này',
        '',
        'Categories: ' + ALL_CATEGORIES.join(', '),
      ].join('\n'));
      break;
    }

    default:
      await replyFn(`❓ Lệnh không nhận ra: ${cmd}\nDùng /event_help để xem hướng dẫn.`);
  }
}

// ─── Scheduler ────────────────────────────────────────────────────────────────
// Kiểm tra mỗi phút, đăng tự động khi đến interval

function startEventScheduler() {
  if (_schedulerTimer) return;
  _schedulerTimer = setInterval(async () => {
    try {
      const cfg = getConfig();
      if (!cfg.enabled || !cfg.allowAutoPost) return;
      const intervalMs = Math.max(30, cfg.intervalMinutes || 120) * 60 * 1000;
      if (Date.now() - _lastScheduledRun < intervalMs) return;
      _lastScheduledRun = Date.now();
      await publishRandomEvent();
    } catch (err) {
      _emit?.('event:error', String(err.message));
    }
  }, 60 * 1000);
}

function stopEventScheduler() {
  if (_schedulerTimer) {
    clearInterval(_schedulerTimer);
    _schedulerTimer = null;
  }
}

// ─── Init ──────────────────────────────────────────────────────────────────────

function initEventBot(store, client, Api, emit) {
  _store = store;
  _client = client;
  _Api = Api;
  _emit = emit;
}

// Gọi lại khi client được tái tạo (ví dụ sau khi đổi settings)
function updateEventBotClient(client) {
  _client = client;
}

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  initEventBot,
  updateEventBotClient,
  handleEventCommand,
  startEventScheduler,
  stopEventScheduler,
  isEventAdmin,
  generateEventPost,
  createPendingEvent,
  publishEvent,
  publishRandomEvent,
  sendEventMessage,
  sendEventPoll,
  getTodayEventCount,
  getRecentEvents,
  getConfig,
  saveConfig,
  EVENT_CONTENT,
  ALL_CATEGORIES,
};
