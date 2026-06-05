import { useState, useEffect } from 'react';

const REACT_EMOJIS = ['❤️', '🔥', '👍', '😂', '🎉', '💯', '⚡', '✨', '👏', '😍', '🥰', '💪'];

// ─── Config Modal ──────────────────────────────────────────────────────────────

function ConfigModal({ user, onClose, onSave }) {
  const [cfg, setCfg] = useState({
    groupTopic: '',
    prompt: '',
    trackedUsers: [],
    autoReact: false,
    autoReactAll: false,
    reactEmoji: '❤️',
    randomReply: false,
    randomReplyPct: 70,
    replyStandalone: true,
    replyMode: 'all',
    contextLimit: 10,
    imageReply: false,
    imageReplyPct: 30,
    imageReplyMode: 'after_text',
  });
  const [activeTab, setActiveTab] = useState('prompt');

  useEffect(() => {
    window.api.getGroupConfig(user.id).then(c => { if (c) setCfg(c); });
  }, [user.id]);

  async function save() {
    await window.api.setGroupConfig(user.id, cfg);
    onSave();
    onClose();
  }

  const tabs = [
    { id: 'prompt', label: 'PROMPT' },
    { id: 'react',  label: 'REACT' },
    { id: 'image',  label: 'IMAGE' },
    { id: 'mode',   label: 'MODE' },
  ];

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-lg mx-4 hacker-card border-[#00ff41]/30 relative overflow-hidden flex flex-col" style={{ maxHeight: '88vh' }}>
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#00ff41] to-transparent" />

        <div className="flex items-center justify-between px-5 py-3 border-b border-[#00ff41]/15 flex-shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] font-mono text-[#00ff41]/40 tracking-widest">{'> CONFIGURE DM BOT'}</div>
            <div className="text-sm font-mono font-bold text-[#00ff41] truncate">{user.name}</div>
            {user.username && <div className="text-[10px] font-mono text-[#00ff41]/40">@{user.username}</div>}
          </div>
          <button onClick={onClose} className="text-[#00ff41]/40 hover:text-[#ff0080] font-mono text-xl leading-none ml-3">×</button>
        </div>

        <div className="flex border-b border-[#00ff41]/10 flex-shrink-0">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`flex-1 py-2 text-[10px] font-mono tracking-widest transition-all ${
                activeTab === t.id
                  ? 'text-[#00ff41] border-b-2 border-[#00ff41] bg-[#00ff41]/05'
                  : 'text-[#00ff41]/30 hover:text-[#00ff41]/60'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">

          {activeTab === 'prompt' && (
            <div className="space-y-4">
              <div className="text-[9px] font-mono text-[#00ff41]/40 bg-[#00ff41]/04 border border-[#00ff41]/10 p-2 leading-relaxed">
                {'> '}Bot sẽ đọc 10 tin nhắn cũ để hiểu ngữ cảnh rồi tự động trả lời.
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#00d4ff]/60 tracking-widest mb-1.5">
                  CHỦ ĐỀ / NGỮ CẢNH:
                </label>
                <input type="text" value={cfg.groupTopic}
                  onChange={e => setCfg(c => ({ ...c, groupTopic: e.target.value }))}
                  placeholder="VD: Bạn bè thân | Đồng nghiệp | Khách hàng | Người yêu..."
                  className="hacker-input text-xs" />
                <div className="text-[9px] font-mono text-[#00ff41]/25 mt-1">
                  Mô tả mối quan hệ → AI trả lời đúng tone
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#00ff41]/50 tracking-widest mb-1.5">
                  NHÂN CÁCH / CÁCH TRẢ LỜI:
                </label>
                <textarea rows={5} value={cfg.prompt}
                  onChange={e => setCfg(c => ({ ...c, prompt: e.target.value }))}
                  placeholder="VD: Trả lời thân mật, vui vẻ, thỉnh thoảng hỏi lại. Không tiết lộ mình là AI."
                  className="hacker-textarea text-xs" />
              </div>
              {(cfg.groupTopic || cfg.prompt) && (
                <div className="border border-[#00ff41]/15 p-3 space-y-1.5">
                  <div className="text-[9px] font-mono text-[#00ff41]/40 tracking-widest">PREVIEW SYSTEM PROMPT:</div>
                  <div className="text-[9px] font-mono text-[#00ff41]/60 leading-relaxed">
                    {cfg.groupTopic && <div className="text-[#00d4ff]/60">Chủ đề nhóm: {cfg.groupTopic}</div>}
                    <div>{cfg.prompt || '(dùng prompt mặc định)'}</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'react' && (
            <div className="space-y-4">
              <div className="hacker-card p-4 space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">❤ Thả react khi trả lời</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">React vào tin nhắn mà bot vừa reply</div>
                  </div>
                  <label className="hacker-toggle flex-shrink-0">
                    <input type="checkbox" checked={cfg.autoReact}
                      onChange={e => setCfg(c => ({ ...c, autoReact: e.target.checked }))} />
                    <div className="hacker-toggle-slider" />
                  </label>
                </div>
              </div>

              {cfg.autoReact && (
                <div>
                  <div className="text-[10px] font-mono text-[#00ff41]/40 tracking-widest mb-2">CHỌN EMOJI:</div>
                  <div className="flex flex-wrap gap-2">
                    {REACT_EMOJIS.map(em => (
                      <button key={em} onClick={() => setCfg(c => ({ ...c, reactEmoji: em }))}
                        className={`text-xl px-2.5 py-1.5 border transition-all ${
                          cfg.reactEmoji === em
                            ? 'border-[#00ff41] bg-[#00ff41]/15 shadow-[0_0_8px_rgba(0,255,65,0.3)]'
                            : 'border-[#00ff41]/15 hover:border-[#00ff41]/40'
                        }`}>
                        {em}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 text-[10px] font-mono text-[#00ff41]/50">
                    Đang chọn: <span className="text-lg">{cfg.reactEmoji}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'image' && (
            <div className="space-y-4">
              <div className="text-[9px] font-mono text-[#00ff41]/40 bg-[#00ff41]/04 border border-[#00ff41]/10 p-2 leading-relaxed">
                {'> '}Use images uploaded in QUICK / MEDIA BANK.
              </div>

              <div className="hacker-card p-4 space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">Image reply</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                      Bot can attach a random uploaded image when it replies.
                    </div>
                  </div>
                  <label className="hacker-toggle flex-shrink-0">
                    <input type="checkbox" checked={!!cfg.imageReply}
                      onChange={e => setCfg(c => ({ ...c, imageReply: e.target.checked }))} />
                    <div className="hacker-toggle-slider" />
                  </label>
                </div>
              </div>

              <div className="hacker-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[#00ff41]/50">IMAGE CHANCE:</span>
                  <span className="text-sm font-mono font-bold text-[#00ff41] glow-text-sm">{cfg.imageReplyPct ?? 30}%</span>
                </div>
                <input type="range" min={0} max={100} step={5}
                  value={cfg.imageReplyPct ?? 30}
                  disabled={!cfg.imageReply}
                  onChange={e => setCfg(c => ({ ...c, imageReplyPct: parseInt(e.target.value) }))}
                  className="w-full accent-[#00ff41]" />
              </div>

              <div className="hacker-card p-4 space-y-3">
                <div className="text-[10px] font-mono text-[#00ff41]/50 tracking-widest">IMAGE MODE:</div>
                <select
                  value={cfg.imageReplyMode || 'after_text'}
                  disabled={!cfg.imageReply}
                  onChange={e => setCfg(c => ({ ...c, imageReplyMode: e.target.value }))}
                  className="hacker-select"
                >
                  <option value="after_text">After text - send text then image</option>
                  <option value="caption">Image with caption - reply text as caption</option>
                  <option value="image_only">Image only - no text when image is selected</option>
                </select>
              </div>
            </div>
          )}

          {activeTab === 'mode' && (
            <div className="space-y-4">
              <div className="hacker-card p-4 space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">↩ Trả lời tin nhắn thường</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                      Bật để bot trả lời cả khi người gửi không bấm Reply trực tiếp
                    </div>
                  </div>
                  <label className="hacker-toggle flex-shrink-0">
                    <input type="checkbox" checked={cfg.replyStandalone !== false && cfg.replyMode !== 'replies'}
                      onChange={e => setCfg(c => ({
                        ...c,
                        replyStandalone: e.target.checked,
                        replyMode: e.target.checked ? 'all' : 'replies',
                      }))} />
                    <div className="hacker-toggle-slider" />
                  </label>
                </div>
              </div>

              <div className="hacker-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">🎲 Trả lời ngẫu nhiên</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                      Không reply 100% — tự nhiên như người thật
                    </div>
                  </div>
                  <label className="hacker-toggle flex-shrink-0">
                    <input type="checkbox" checked={cfg.randomReply}
                      onChange={e => setCfg(c => ({ ...c, randomReply: e.target.checked }))} />
                    <div className="hacker-toggle-slider" />
                  </label>
                </div>
                {cfg.randomReply && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono text-[#00ff41]/50">XÁC SUẤT TRẢ LỜI:</span>
                      <span className="text-sm font-mono font-bold text-[#00ff41] glow-text-sm">{cfg.randomReplyPct}%</span>
                    </div>
                    <input type="range" min={10} max={100} step={5}
                      value={cfg.randomReplyPct}
                      onChange={e => setCfg(c => ({ ...c, randomReplyPct: parseInt(e.target.value) }))}
                      className="w-full accent-[#00ff41]" />
                    <div className="flex justify-between text-[9px] font-mono text-[#00ff41]/30 mt-1">
                      <span>10%</span><span>70% (khuyên dùng)</span><span>100%</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Context Limit */}
              <div className="hacker-card p-4 space-y-3">
                <div>
                  <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">📖 Số tin nhắn đọc ngữ cảnh</div>
                  <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                    Bot đọc bao nhiêu tin nhắn cũ trước khi trả lời
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range" min={1} max={50} step={1}
                    value={cfg.contextLimit ?? 10}
                    onChange={e => setCfg(c => ({ ...c, contextLimit: parseInt(e.target.value) }))}
                    className="flex-1 accent-[#00ff41]"
                  />
                  <div className="w-16 text-center">
                    <span className="text-lg font-mono font-bold text-[#00ff41] glow-text-sm">
                      {cfg.contextLimit ?? 10}
                    </span>
                    <div className="text-[9px] font-mono text-[#00ff41]/40">tin</div>
                  </div>
                </div>
                <div className="flex justify-between text-[9px] font-mono text-[#00ff41]/30">
                  <span>1 (nhanh)</span>
                  <span>10 (mặc định)</span>
                  <span>50 (sâu)</span>
                </div>
              </div>

              <div className="border border-[#00ff41]/10 p-3 space-y-1.5">
                <div className="text-[9px] font-mono text-[#00ff41]/40 tracking-widest">{'> '}TÓM TẮT:</div>
                <div className="space-y-1 text-[9px] font-mono">
                  <div className="flex gap-2">
                    <span className={cfg.groupTopic ? 'text-[#00ff41]' : 'text-[#00ff41]/30'}>◈</span>
                    <span className="text-[#00ff41]/60">Ngữ cảnh: {cfg.groupTopic || '(chưa đặt)'}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className={cfg.replyStandalone !== false && cfg.replyMode !== 'replies' ? 'text-[#00ff41]' : 'text-[#ffaa00]'}>◈</span>
                    <span className="text-[#00ff41]/60">
                      {cfg.replyStandalone !== false && cfg.replyMode !== 'replies' ? 'Trả lời cả tin nhắn thường' : 'Chỉ trả lời tin được Reply'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className={cfg.randomReply ? 'text-[#ffaa00]' : 'text-[#00ff41]'}>◈</span>
                    <span className="text-[#00ff41]/60">
                      {cfg.randomReply ? `Random reply ${cfg.randomReplyPct}%` : 'Reply tất cả tin nhắn'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className={cfg.autoReact ? 'text-[#ff6b8a]' : 'text-[#00ff41]/30'}>◈</span>
                    <span className="text-[#00ff41]/60">
                      {cfg.autoReact ? `React khi reply (${cfg.reactEmoji})` : 'Không react'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-[#00d4ff]">◈</span>
                    <span className="text-[#00ff41]/60">Đọc {cfg.contextLimit ?? 10} tin nhắn ngữ cảnh</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-3 px-5 py-3 border-t border-[#00ff41]/15 flex-shrink-0">
          <button onClick={onClose} className="hacker-btn hacker-btn-danger flex-1">✕ HỦY</button>
          <button onClick={save} className="hacker-btn flex-1">✓ LƯU</button>
        </div>
      </div>
    </div>
  );
}

// ─── History Modal ─────────────────────────────────────────────────────────────

function HistoryModal({ user, onClose }) {
  const [scanLimit, setScanLimit] = useState(500);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [messages, setMessages] = useState([]);
  const [summary, setSummary] = useState('');
  const [error, setError] = useState('');

  async function loadHistory() {
    setLoading(true); setError(''); setSummary(''); setMessages([]);
    const res = await window.api.getHistory(user.id, scanLimit);
    setLoading(false);
    if (res.error) setError(res.error);
    else setMessages(res.messages);
  }

  async function analyze() {
    if (!messages.length) return;
    setAnalyzing(true); setSummary('');
    const res = await window.api.analyzeHistory(messages, user.name);
    setAnalyzing(false);
    if (res.error) setError(res.error);
    else setSummary(res.summary);
  }

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-2xl mx-4 hacker-card border-[#00d4ff]/30 relative overflow-hidden flex flex-col" style={{ maxHeight: '88vh' }}>
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#00d4ff] to-transparent" />

        <div className="flex items-center justify-between px-5 py-3 border-b border-[#00d4ff]/15 flex-shrink-0">
          <div>
            <div className="text-[9px] font-mono text-[#00d4ff]/50 tracking-widest">{'> SCAN DM HISTORY'}</div>
            <div className="text-sm font-mono font-bold text-[#00d4ff]">{user.name}</div>
          </div>
          <button onClick={onClose} className="text-[#00ff41]/40 hover:text-[#ff0080] font-mono text-xl">×</button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block font-mono text-[10px] text-[#00d4ff]/50 tracking-widest mb-1.5">
                SỐ TIN NHẮN CẦN QUÉT:
              </label>
              <input type="number" value={scanLimit}
                onChange={e => setScanLimit(Math.max(10, Math.min(3000, parseInt(e.target.value) || 100)))}
                min={10} max={3000} step={100} className="hacker-input text-sm" />
            </div>
            <button onClick={loadHistory} disabled={loading} className="hacker-btn hacker-btn-cyan px-6 py-2">
              {loading ? '◌ SCANNING...' : `◈ QUÉT ${scanLimit} TIN`}
            </button>
          </div>

          <div className="flex gap-2">
            {[100, 500, 1000, 2000].map(n => (
              <button key={n} onClick={() => setScanLimit(n)}
                className={`hacker-btn text-[10px] px-3 py-1 ${scanLimit === n ? 'border-[#00d4ff] text-[#00d4ff]' : ''}`}>
                {n}
              </button>
            ))}
          </div>

          {error && <div className="border border-[#ff0080]/30 p-3 text-[#ff0080] font-mono text-xs">{error}</div>}

          {loading && (
            <div className="text-center py-10 text-[#00d4ff]/60 font-mono text-xs animate-pulse">
              SCANNING {scanLimit} MESSAGES FROM [{user.name}]...
            </div>
          )}

          {!loading && messages.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <div className="text-xs font-mono text-[#00ff41]/70">
                  ✓ Đã quét <span className="text-[#00ff41] font-bold">{messages.length}</span> tin nhắn
                </div>
                <button onClick={analyze} disabled={analyzing} className="hacker-btn hacker-btn-cyan">
                  {analyzing ? '◌ PHÂN TÍCH...' : '◈ PHÂN TÍCH AI'}
                </button>
              </div>

              {analyzing && (
                <div className="text-center py-6 text-[#00d4ff]/60 font-mono text-xs animate-pulse">
                  AI đang đọc và tổng hợp nội dung...
                </div>
              )}

              {summary && (
                <div className="hacker-card p-4 border-[#00d4ff]/20">
                  <div className="text-[9px] font-mono text-[#00d4ff]/60 tracking-widest mb-3">{'> AI SUMMARY'}</div>
                  <div className="text-xs font-mono text-[#00ff41]/80 leading-relaxed whitespace-pre-wrap">{summary}</div>
                </div>
              )}

              <div className="hacker-card overflow-hidden">
                <div className="px-3 py-2 border-b border-[#00ff41]/10 flex items-center justify-between">
                  <span className="text-[9px] font-mono text-[#00ff41]/40 tracking-widest">RAW MESSAGES</span>
                  <span className="text-[9px] font-mono text-[#00ff41]/30">{messages.length} entries</span>
                </div>
                <div className="overflow-y-auto max-h-64">
                  {[...messages].reverse().slice(0, 300).map(m => (
                    <div key={m.id} className="flex gap-2 px-3 py-1.5 border-b border-[#00ff41]/05 hover:bg-[#00ff41]/03">
                      <span className="text-[9px] font-mono text-[#00d4ff]/40 shrink-0 w-10">
                        {new Date(m.date * 1000).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className="text-[9px] font-mono text-[#00ff41]/55 shrink-0 w-24 truncate">{m.senderName}:</span>
                      <span className="text-[9px] font-mono text-[#00ff41]/75 truncate">{m.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#00d4ff]/15 flex-shrink-0">
          <button onClick={onClose} className="hacker-btn w-full">✕ ĐÓNG</button>
        </div>
      </div>
    </div>
  );
}

// ─── User Card ─────────────────────────────────────────────────────────────────

function UserCard({ user, onConfigure, onScanHistory, onToggleAutoReply }) {
  const [toggling, setToggling] = useState(false);

  async function toggle() {
    setToggling(true);
    await onToggleAutoReply(user);
    setToggling(false);
  }

  const cfg = user.config || {};

  return (
    <div className={`hacker-card p-4 transition-all ${user.autoReply ? 'hacker-card-active' : ''}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 pr-3">
          <div className="text-xs font-mono font-bold text-[#00ff41] truncate">{user.name}</div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {user.username && (
              <span className="text-[9px] font-mono text-[#00ff41]/35">@{user.username}</span>
            )}
            {user.unread > 0 && (
              <span className="text-[9px] font-mono text-[#ff6b8a]/80">{user.unread} unread</span>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <label className="hacker-toggle">
            <input type="checkbox" checked={user.autoReply} onChange={toggle} disabled={toggling} />
            <div className="hacker-toggle-slider" />
          </label>
          <span className={`text-[9px] font-mono ${user.autoReply ? 'text-[#00ff41] glow-text-sm' : 'text-[#00ff41]/25'}`}>
            {user.autoReply ? '● ACTIVE' : '○ OFF'}
          </span>
        </div>
      </div>

      <div className="space-y-1 mb-3">
        {cfg.groupTopic && (
          <div className="text-[9px] font-mono text-[#00d4ff]/60 truncate border-l-2 border-[#00d4ff]/30 pl-2">
            📌 {cfg.groupTopic}
          </div>
        )}
        {cfg.randomReply && (
          <div className="text-[9px] font-mono text-[#ffaa00]/60">🎲 Random {cfg.randomReplyPct}%</div>
        )}
        {(cfg.replyStandalone === false || cfg.replyMode === 'replies') && (
          <div className="text-[9px] font-mono text-[#ffaa00]/60">↩ Chỉ reply tin được Reply</div>
        )}
        {cfg.autoReact && (
          <div className="text-[9px] font-mono text-[#ff6b8a]/60">{cfg.reactEmoji} React khi reply</div>
        )}
      </div>

      {user.stats && (user.stats.replies > 0 || user.stats.reacts > 0) && (
        <div className="flex gap-4 mb-3 border-t border-[#00ff41]/08 pt-2">
          <span className="text-[9px] font-mono text-[#00ff41]/50">↩ {user.stats.replies} replies</span>
          <span className="text-[9px] font-mono text-[#ff6b8a]/50">❤ {user.stats.reacts} reacts</span>
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={() => onConfigure(user)} className="hacker-btn flex-1 text-[10px]">⚙ CONFIG</button>
        <button onClick={() => onScanHistory(user)} className="hacker-btn hacker-btn-cyan flex-1 text-[10px]">◈ SCAN</button>
      </div>
    </div>
  );
}

// ─── Main Users Page ───────────────────────────────────────────────────────────

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [configUser, setConfigUser] = useState(null);
  const [historyUser, setHistoryUser] = useState(null);

  useEffect(() => { loadUsers(); }, []);

  async function loadUsers() {
    setLoading(true); setError('');
    const res = await window.api.getUsers();
    setLoading(false);
    if (res.error) setError(res.error);
    else setUsers(res.users || []);
  }

  async function toggleAutoReply(user) {
    if (user.autoReply) {
      await window.api.stopAutoReply(user.id);
      setUsers(us => us.map(u => u.id === user.id ? { ...u, autoReply: false } : u));
    } else {
      const res = await window.api.startAutoReply(user.id, user.name);
      if (res.error) { setError(res.error); return; }
      setUsers(us => us.map(u => u.id === user.id ? { ...u, autoReply: true } : u));
    }
  }

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.username.toLowerCase().includes(search.toLowerCase())
  );
  const active = filtered.filter(u => u.autoReply);
  const inactive = filtered.filter(u => !u.autoReply);

  return (
    <div className="h-full overflow-y-auto relative z-10 p-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest">{'> TELEGRAM'}</div>
          <div className="text-lg font-mono font-bold text-[#00ff41] glow-text-sm">USERS</div>
        </div>
        <div className="flex items-center gap-3">
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Tìm user..." className="hacker-input w-44 text-xs" />
          <button onClick={loadUsers} disabled={loading} className="hacker-btn hacker-btn-cyan">
            {loading ? '◌' : '↻'} REFRESH
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 border border-[#ff0080]/30 p-3 text-[#ff0080] font-mono text-xs">{error}</div>
      )}

      {active.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="pulse-dot" />
            <span className="text-[10px] font-mono text-[#00ff41]/60 tracking-widest">ACTIVE ({active.length})</span>
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {active.map(u => (
              <UserCard key={u.id} user={u}
                onConfigure={setConfigUser} onScanHistory={setHistoryUser}
                onToggleAutoReply={toggleAutoReply} />
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest mb-3">
          ALL USERS ({inactive.length})
        </div>
        {loading ? (
          <div className="text-center py-16 text-[#00ff41]/40 font-mono text-xs animate-pulse">
            SCANNING TELEGRAM CONTACTS...
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-16 text-[#00ff41]/30 font-mono text-xs">
            <div className="text-4xl mb-3 opacity-20">◉</div>
            <div>Không có hội thoại cá nhân nào.</div>
            <div className="mt-1 text-[9px] opacity-60">Nhấn REFRESH để tải.</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {inactive.map(u => (
              <UserCard key={u.id} user={u}
                onConfigure={setConfigUser} onScanHistory={setHistoryUser}
                onToggleAutoReply={toggleAutoReply} />
            ))}
          </div>
        )}
      </div>

      {configUser && (
        <ConfigModal user={configUser} onClose={() => setConfigUser(null)} onSave={loadUsers} />
      )}
      {historyUser && (
        <HistoryModal user={historyUser} onClose={() => setHistoryUser(null)} />
      )}
    </div>
  );
}
