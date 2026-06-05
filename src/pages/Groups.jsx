import { useState, useEffect, useCallback } from 'react';

const REACT_EMOJIS = ['❤️', '🔥', '👍', '😂', '🎉', '💯', '⚡', '✨', '👏', '😍', '🥰', '💪'];

const EVENT_CATEGORIES = {
  life_question:      'Câu hỏi cuộc sống',
  fun_question:       'Câu hỏi vui',
  community_question: 'Câu hỏi cộng đồng',
  crypto_quiz:        'Crypto Quiz',
  trading_psychology: 'Tâm lý trading',
  mini_game:          'Mini game',
  open_discussion:    'Thảo luận mở',
  poll:               'Poll',
};
const EVENT_CAT_KEYS = Object.keys(EVENT_CATEGORIES);

// ─── Event Tab ────────────────────────────────────────────────────────────────

function EventTab({ currentGroupId }) {
  const [cfg, setCfg] = useState(null);
  const [todayCount, setTodayCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postCat, setPostCat] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    window.api.getEventConfig().then(c => {
      // Luôn dùng group hiện tại làm target
      setCfg({ ...c, chatId: currentGroupId });
    });
    window.api.getEventTodayCount().then(r => setTodayCount(r?.count ?? 0));
  }, [currentGroupId]);

  function update(patch) {
    setCfg(c => ({ ...c, ...patch }));
  }

  function toggleCategory(key) {
    setCfg(c => {
      const cats = c.enabledCategories || [];
      const next = cats.includes(key) ? cats.filter(k => k !== key) : [...cats, key];
      return { ...c, enabledCategories: next };
    });
  }

  async function save() {
    setSaving(true);
    setMsg('');
    await window.api.saveEventConfig(cfg);
    setSaving(false);
    setMsg('✓ Đã lưu cấu hình Event Bot.');
    setTimeout(() => setMsg(''), 2500);
  }

  async function postNow() {
    setPosting(true);
    setMsg('');
    const res = await window.api.eventPostNow(postCat || undefined);
    setPosting(false);
    if (res.error) setMsg(`❌ ${res.error}`);
    else {
      setMsg(`✅ Đã đăng: "${res.event?.content?.slice(0, 60)}..."`);
      window.api.getEventTodayCount().then(r => setTodayCount(r?.count ?? 0));
    }
    setTimeout(() => setMsg(''), 4000);
  }

  if (!cfg) return (
    <div className="text-center py-10 text-[#00ff41]/30 font-mono text-xs animate-pulse">
      LOADING EVENT CONFIG...
    </div>
  );

  const allSelected = EVENT_CAT_KEYS.every(k => (cfg.enabledCategories || []).includes(k));
  const noneSelected = EVENT_CAT_KEYS.every(k => !(cfg.enabledCategories || []).includes(k));

  return (
    <div className="space-y-4">
      {/* Header info */}
      <div className="text-[9px] font-mono text-[#ff6b8a]/60 bg-[#ff6b8a]/04 border border-[#ff6b8a]/15 p-2 leading-relaxed">
        {'> '}Event Bot đăng câu hỏi & poll vào group để tăng tương tác. Không phải tín hiệu giao dịch.
      </div>

      {/* ON/OFF */}
      <div className="hacker-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-mono font-bold text-[#ff6b8a]">
              {cfg.enabled ? '◉ EVENT BOT BẬT' : '○ EVENT BOT TẮT'}
            </div>
            <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
              Hôm nay đã đăng: <span className="text-[#00ff41]">{todayCount}</span> / {cfg.maxPostsPerDay} bài
            </div>
          </div>
          <label className="hacker-toggle flex-shrink-0">
            <input type="checkbox" checked={!!cfg.enabled}
              onChange={e => update({ enabled: e.target.checked })} />
            <div className="hacker-toggle-slider" />
          </label>
        </div>
      </div>

      {/* Categories */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="font-mono text-[10px] text-[#00ff41]/50 tracking-widest">
            LOẠI NỘI DUNG:
          </label>
          <div className="flex gap-2">
            <button onClick={() => update({ enabledCategories: EVENT_CAT_KEYS })}
              className="text-[9px] font-mono text-[#00ff41]/50 hover:text-[#00ff41] border border-[#00ff41]/20 hover:border-[#00ff41]/50 px-2 py-0.5 transition-all">
              Tất cả
            </button>
            <button onClick={() => update({ enabledCategories: [] })}
              className="text-[9px] font-mono text-[#ff0080]/50 hover:text-[#ff0080] border border-[#ff0080]/20 hover:border-[#ff0080]/50 px-2 py-0.5 transition-all">
              Bỏ hết
            </button>
          </div>
        </div>
        <div className="space-y-1">
          {EVENT_CAT_KEYS.map(key => {
            const checked = (cfg.enabledCategories || []).includes(key);
            return (
              <div key={key} onClick={() => toggleCategory(key)}
                className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-all border ${
                  checked
                    ? 'bg-[#00ff41]/06 border-[#00ff41]/25 hover:bg-[#00ff41]/10'
                    : 'border-transparent hover:bg-[#00ff41]/03 hover:border-[#00ff41]/10'
                }`}
              >
                <div className={`w-3 h-3 flex-shrink-0 border transition-all ${
                  checked ? 'bg-[#00ff41] border-[#00ff41] shadow-[0_0_6px_rgba(0,255,65,0.5)]' : 'border-[#00ff41]/30'
                }`}>
                  {checked && <div className="w-full h-full flex items-center justify-center text-[7px] text-black font-bold">✓</div>}
                </div>
                <div className="flex-1 min-w-0">
                  <span className={`text-xs font-mono ${checked ? 'text-[#00ff41]/90' : 'text-[#00ff41]/40'}`}>
                    {EVENT_CATEGORIES[key]}
                  </span>
                  <span className="text-[9px] font-mono text-[#00ff41]/25 ml-2">{key}</span>
                </div>
              </div>
            );
          })}
        </div>
        {(cfg.enabledCategories || []).length === 0 && (
          <div className="text-[9px] font-mono text-[#ff0080]/60 mt-1 pl-1">
            ⚠ Chưa chọn loại nào — bot sẽ không đăng được.
          </div>
        )}
      </div>

      {/* Settings */}
      <div className="space-y-3">
        {/* Auto post */}
        <div className="hacker-card p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">🕐 Tự đăng theo lịch</div>
              <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                Bot tự đăng event theo interval bên dưới
              </div>
            </div>
            <label className="hacker-toggle flex-shrink-0">
              <input type="checkbox" checked={!!cfg.allowAutoPost}
                onChange={e => update({ allowAutoPost: e.target.checked })} />
              <div className="hacker-toggle-slider" />
            </label>
          </div>
        </div>

        {/* Random category */}
        <div className="hacker-card p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">🎲 Chọn category ngẫu nhiên</div>
              <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                Mỗi lần đăng sẽ random 1 loại trong danh sách đã chọn
              </div>
            </div>
            <label className="hacker-toggle flex-shrink-0">
              <input type="checkbox" checked={!!cfg.useRandomCategory}
                onChange={e => update({ useRandomCategory: e.target.checked })} />
              <div className="hacker-toggle-slider" />
            </label>
          </div>
        </div>

        {/* Max posts/day */}
        <div className="hacker-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono text-[#00ff41]/50">TỐI ĐA BÀI / NGÀY:</span>
            <span className="text-sm font-mono font-bold text-[#00ff41] glow-text-sm">{cfg.maxPostsPerDay}</span>
          </div>
          <input type="range" min={1} max={10} step={1}
            value={cfg.maxPostsPerDay}
            onChange={e => update({ maxPostsPerDay: parseInt(e.target.value) })}
            className="w-full accent-[#00ff41]" />
          <div className="flex justify-between text-[9px] font-mono text-[#00ff41]/25">
            <span>1 bài</span><span>5 bài</span><span>10 bài</span>
          </div>
        </div>

        {/* Interval */}
        <div className="hacker-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono text-[#00ff41]/50">KHOẢNG CÁCH ĐĂNG:</span>
            <span className="text-sm font-mono font-bold text-[#00ff41] glow-text-sm">
              {cfg.intervalMinutes >= 60
                ? `${(cfg.intervalMinutes / 60).toFixed(1).replace('.0', '')}h`
                : `${cfg.intervalMinutes}m`}
            </span>
          </div>
          <input type="range" min={30} max={480} step={30}
            value={cfg.intervalMinutes}
            onChange={e => update({ intervalMinutes: parseInt(e.target.value) })}
            className="w-full accent-[#00ff41]" />
          <div className="flex justify-between text-[9px] font-mono text-[#00ff41]/25">
            <span>30 phút</span><span>2 giờ</span><span>8 giờ</span>
          </div>
        </div>
      </div>

      {/* Post Now test */}
      <div className="border border-[#ff6b8a]/20 p-3 space-y-2">
        <div className="text-[9px] font-mono text-[#ff6b8a]/50 tracking-widest">TEST — ĐĂNG NGAY:</div>
        <div className="flex gap-2">
          <select value={postCat} onChange={e => setPostCat(e.target.value)}
            className="hacker-select flex-1 text-xs">
            <option value="">Random category</option>
            {EVENT_CAT_KEYS.map(k => (
              <option key={k} value={k}>{EVENT_CATEGORIES[k]}</option>
            ))}
          </select>
          <button onClick={postNow} disabled={posting}
            className="hacker-btn hacker-btn-danger flex-shrink-0 text-[10px] px-4">
            {posting ? '◌ ĐANG ĐĂNG...' : '▶ POST NOW'}
          </button>
        </div>
      </div>

      {/* Feedback message */}
      {msg && (
        <div className={`text-[10px] font-mono p-2 border ${
          msg.startsWith('❌') ? 'border-[#ff0080]/30 text-[#ff0080]/80 bg-[#ff0080]/05' : 'border-[#00ff41]/30 text-[#00ff41]/80 bg-[#00ff41]/05'
        }`}>
          {msg}
        </div>
      )}

      {/* Save button */}
      <button onClick={save} disabled={saving}
        className="hacker-btn w-full">
        {saving ? '◌ ĐANG LƯU...' : '✓ LƯU CẤU HÌNH EVENT'}
      </button>
    </div>
  );
}

// ─── Config Modal ─────────────────────────────────────────────────────────────

function ConfigModal({ group, onClose, onSave }) {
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
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [searchMember, setSearchMember] = useState('');
  const [activeTab, setActiveTab] = useState('prompt');

  useEffect(() => {
    window.api.getGroupConfig(group.id).then(c => {
      if (c) setCfg(c);
    });
  }, [group.id]);

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true);
    const res = await window.api.getMembers(group.id);
    setLoadingMembers(false);
    if (res.members) setMembers(res.members);
  }, [group.id]);

  function toggleTracked(userId) {
    setCfg(c => ({
      ...c,
      trackedUsers: c.trackedUsers.includes(userId)
        ? c.trackedUsers.filter(id => id !== userId)
        : [...c.trackedUsers, userId],
    }));
  }

  async function save() {
    await window.api.setGroupConfig(group.id, cfg);
    onSave();
    onClose();
  }

  const filtered = members.filter(m =>
    m.name.toLowerCase().includes(searchMember.toLowerCase()) ||
    m.username?.toLowerCase().includes(searchMember.toLowerCase())
  );

  const tabs = [
    { id: 'prompt', label: 'PROMPT' },
    { id: 'react', label: 'REACT' },
    { id: 'image', label: 'IMAGE' },
    { id: 'users', label: 'USERS' },
    { id: 'mode', label: 'MODE' },
    { id: 'event', label: 'EVENT' },
  ];

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-lg mx-4 hacker-card border-[#00ff41]/30 relative overflow-hidden flex flex-col" style={{ maxHeight: '88vh' }}>
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#00ff41] to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#00ff41]/15 flex-shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] font-mono text-[#00ff41]/40 tracking-widest">{'> CONFIGURE BOT'}</div>
            <div className="text-sm font-mono font-bold text-[#00ff41] truncate">{group.title}</div>
          </div>
          <button onClick={onClose} className="text-[#00ff41]/40 hover:text-[#ff0080] font-mono text-xl leading-none ml-3">×</button>
        </div>

        {/* Tabs */}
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

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5">

          {/* ── PROMPT tab ── */}
          {activeTab === 'prompt' && (
            <div className="space-y-4">
              <div className="text-[9px] font-mono text-[#00ff41]/40 bg-[#00ff41]/04 border border-[#00ff41]/10 p-2 leading-relaxed">
                {'> '}Bot sẽ đọc 10 tin nhắn cũ để hiểu ngữ cảnh, sau đó tự trả lời mọi tin nhắn mới.
              </div>

              {/* Group Topic */}
              <div>
                <label className="block font-mono text-[10px] text-[#00d4ff]/60 tracking-widest mb-1.5">
                  CHỦ ĐỀ NHÓM:
                </label>
                <input
                  type="text"
                  value={cfg.groupTopic}
                  onChange={e => setCfg(c => ({ ...c, groupTopic: e.target.value }))}
                  placeholder="VD: Nhóm đọc sách văn học | Nhóm trade Crypto | Nhóm kinh doanh online..."
                  className="hacker-input text-xs"
                />
                <div className="text-[9px] font-mono text-[#00ff41]/25 mt-1">
                  Điền chủ đề → AI tự hiểu và trả lời đúng ngữ cảnh nhóm
                </div>
              </div>

              {/* AI Prompt */}
              <div>
                <label className="block font-mono text-[10px] text-[#00ff41]/50 tracking-widest mb-1.5">
                  NHÂN CÁCH / CÁCH TRẢ LỜI:
                </label>
                <textarea
                  rows={5}
                  value={cfg.prompt}
                  onChange={e => setCfg(c => ({ ...c, prompt: e.target.value }))}
                  placeholder="VD: Bạn là thành viên tích cực, am hiểu sâu về chủ đề nhóm. Trả lời ngắn gọn, thân thiện, thỉnh thoảng thêm emoji. Không tiết lộ mình là AI."
                  className="hacker-textarea text-xs"
                />
                <div className="text-[9px] font-mono text-[#00ff41]/25 mt-1">
                  Để trống → dùng prompt mặc định (trợ lý thân thiện)
                </div>
              </div>

              {/* Preview */}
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

          {/* ── REACT tab ── */}
          {activeTab === 'react' && (
            <div className="space-y-4">
              <div className="text-[9px] font-mono text-[#00ff41]/40 bg-[#00ff41]/04 border border-[#00ff41]/10 p-2">
                {'> '}Cấu hình thả emoji tự động.
              </div>

              {/* Thả tim khi trả lời */}
              <div className="hacker-card p-4 space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">❤ Thả tim khi trả lời</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                      React vào đúng tin nhắn mà bot vừa reply
                    </div>
                  </div>
                  <label className="hacker-toggle flex-shrink-0">
                    <input type="checkbox" checked={cfg.autoReact}
                      onChange={e => setCfg(c => ({ ...c, autoReact: e.target.checked }))} />
                    <div className="hacker-toggle-slider" />
                  </label>
                </div>
              </div>

              {/* React tất cả */}
              <div className="hacker-card p-4 space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">💯 React mọi tin nhắn</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                      Tự động react tất cả tin nhắn trong nhóm (kể cả không reply)
                    </div>
                  </div>
                  <label className="hacker-toggle flex-shrink-0">
                    <input type="checkbox" checked={cfg.autoReactAll}
                      onChange={e => setCfg(c => ({ ...c, autoReactAll: e.target.checked }))} />
                    <div className="hacker-toggle-slider" />
                  </label>
                </div>
              </div>

              {/* Emoji Picker */}
              {(cfg.autoReact || cfg.autoReactAll) && (
                <div>
                  <div className="text-[10px] font-mono text-[#00ff41]/40 tracking-widest mb-2">CHỌN EMOJI:</div>
                  <div className="flex flex-wrap gap-2">
                    {REACT_EMOJIS.map(em => (
                      <button key={em} onClick={() => setCfg(c => ({ ...c, reactEmoji: em }))}
                        className={`text-xl px-2.5 py-1.5 border transition-all ${
                          cfg.reactEmoji === em
                            ? 'border-[#00ff41] bg-[#00ff41]/15 shadow-[0_0_8px_rgba(0,255,65,0.3)]'
                            : 'border-[#00ff41]/15 hover:border-[#00ff41]/40'
                        }`}
                      >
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

          {/* ── USERS tab ── */}
          {activeTab === 'users' && (
            <div className="space-y-3">
              <div className="text-[9px] font-mono text-[#00ff41]/40 bg-[#00ff41]/04 border border-[#00ff41]/10 p-2 leading-relaxed">
                {'> '}Để trống = trả lời tất cả mọi người.<br/>
                {'> '}Chọn user cụ thể = chỉ bám theo những người đó.
              </div>

              {/* Tracked tags */}
              {cfg.trackedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {cfg.trackedUsers.map(id => {
                    const m = members.find(x => x.id === id);
                    return (
                      <div key={id} className="flex items-center gap-1 bg-[#00ff41]/10 border border-[#00ff41]/30 px-2 py-1">
                        <span className="text-[10px] font-mono text-[#00ff41]/80">◉ {m?.name || id}</span>
                        <button onClick={() => toggleTracked(id)} className="text-[#ff0080] text-xs leading-none ml-1">×</button>
                      </div>
                    );
                  })}
                  {cfg.trackedUsers.length > 0 && (
                    <button onClick={() => setCfg(c => ({ ...c, trackedUsers: [] }))}
                      className="text-[9px] font-mono text-[#ff0080]/60 hover:text-[#ff0080] px-2 border border-[#ff0080]/20 py-1">
                      Xóa tất cả
                    </button>
                  )}
                </div>
              )}

              <button onClick={loadMembers} disabled={loadingMembers} className="hacker-btn hacker-btn-cyan w-full">
                {loadingMembers ? '◌ ĐANG TẢI...' : '↻ TẢI DANH SÁCH THÀNH VIÊN'}
              </button>

              {members.length > 0 && (
                <>
                  <input type="text" value={searchMember}
                    onChange={e => setSearchMember(e.target.value)}
                    placeholder="Tìm theo tên / username..."
                    className="hacker-input text-xs" />
                  <div className="overflow-y-auto max-h-52 space-y-0.5">
                    {filtered.slice(0, 80).map(m => (
                      <div key={m.id} onClick={() => toggleTracked(m.id)}
                        className={`flex items-center gap-2 px-3 py-2 cursor-pointer transition-all ${
                          cfg.trackedUsers.includes(m.id)
                            ? 'bg-[#00ff41]/08 border border-[#00ff41]/25'
                            : 'hover:bg-[#00ff41]/04'
                        }`}
                      >
                        <div className={`w-2 h-2 flex-shrink-0 border ${cfg.trackedUsers.includes(m.id) ? 'bg-[#00ff41] border-[#00ff41]' : 'border-[#00ff41]/25'}`} />
                        <span className="text-[10px] font-mono text-[#00ff41]/80">{m.name}</span>
                        {m.username && <span className="text-[9px] font-mono text-[#00ff41]/30">@{m.username}</span>}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── EVENT tab ── */}
          {activeTab === 'event' && (
            <EventTab currentGroupId={group.id} />
          )}

          {/* ── MODE tab ── */}
          {activeTab === 'mode' && (
            <div className="space-y-4">
              <div className="text-[9px] font-mono text-[#00ff41]/40 bg-[#00ff41]/04 border border-[#00ff41]/10 p-2">
                {'> '}Điều chỉnh hành vi trả lời.
              </div>

              {/* Reply standalone messages */}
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

              {/* Random Reply */}
              <div className="hacker-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#00ff41]/80 font-semibold">🎲 Trả lời ngẫu nhiên</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/40 mt-0.5">
                      Không reply 100% — tạo cảm giác tự nhiên như người thật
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
                      <span className="text-sm font-mono font-bold text-[#00ff41] glow-text-sm">
                        {cfg.randomReplyPct}%
                      </span>
                    </div>
                    <input type="range" min={10} max={100} step={5}
                      value={cfg.randomReplyPct}
                      onChange={e => setCfg(c => ({ ...c, randomReplyPct: parseInt(e.target.value) }))}
                      className="w-full accent-[#00ff41]" />
                    <div className="flex justify-between text-[9px] font-mono text-[#00ff41]/30 mt-1">
                      <span>10% (hiếm)</span>
                      <span>70% (khuyên dùng)</span>
                      <span>100% (luôn)</span>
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
                <div className="text-[9px] font-mono text-[#00d4ff]/50 bg-[#00d4ff]/04 border border-[#00d4ff]/15 p-2">
                  Nhóm ít người nói → đặt thấp (3-5). Nhóm chat nhiều → 10-20.
                </div>
              </div>

              {/* Summary */}
              <div className="border border-[#00ff41]/10 p-3 space-y-1.5">
                <div className="text-[9px] font-mono text-[#00ff41]/40 tracking-widest">{'> '}TÓM TẮT CẤU HÌNH:</div>
                <div className="space-y-1 text-[9px] font-mono">
                  <div className="flex gap-2">
                    <span className={cfg.groupTopic ? 'text-[#00ff41]' : 'text-[#00ff41]/30'}>◈</span>
                    <span className="text-[#00ff41]/60">Chủ đề: {cfg.groupTopic || '(chưa đặt)'}</span>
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
                      {cfg.autoReact ? `React khi reply (${cfg.reactEmoji})` : 'Không react khi reply'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className={cfg.autoReactAll ? 'text-[#ff6b8a]' : 'text-[#00ff41]/30'}>◈</span>
                    <span className="text-[#00ff41]/60">
                      {cfg.autoReactAll ? `React mọi tin nhắn (${cfg.reactEmoji})` : 'Không react tất cả'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className={cfg.trackedUsers.length > 0 ? 'text-[#00d4ff]' : 'text-[#00ff41]'}>◈</span>
                    <span className="text-[#00ff41]/60">
                      {cfg.trackedUsers.length > 0
                        ? `Bám theo ${cfg.trackedUsers.length} user`
                        : 'Trả lời tất cả mọi người'}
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

        {/* Footer */}
        <div className="flex gap-3 px-5 py-3 border-t border-[#00ff41]/15 flex-shrink-0">
          <button onClick={onClose} className="hacker-btn hacker-btn-danger flex-1">✕ HỦY</button>
          <button onClick={save} className="hacker-btn flex-1">✓ LƯU</button>
        </div>
      </div>
    </div>
  );
}

// ─── History Modal ─────────────────────────────────────────────────────────────

function HistoryModal({ group, onClose }) {
  const [scanLimit, setScanLimit] = useState(1000);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [messages, setMessages] = useState([]);
  const [summary, setSummary] = useState('');
  const [error, setError] = useState('');

  async function loadHistory() {
    setLoading(true); setError(''); setSummary(''); setMessages([]);
    const res = await window.api.getHistory(group.id, scanLimit);
    setLoading(false);
    if (res.error) setError(res.error);
    else setMessages(res.messages);
  }

  async function analyze() {
    if (!messages.length) return;
    setAnalyzing(true); setSummary('');
    const res = await window.api.analyzeHistory(messages, group.title);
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
            <div className="text-[9px] font-mono text-[#00d4ff]/50 tracking-widest">{'> SCAN HISTORY'}</div>
            <div className="text-sm font-mono font-bold text-[#00d4ff] truncate max-w-96">{group.title}</div>
          </div>
          <button onClick={onClose} className="text-[#00ff41]/40 hover:text-[#ff0080] font-mono text-xl">×</button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Scan controls */}
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block font-mono text-[10px] text-[#00d4ff]/50 tracking-widest mb-1.5">
                SỐ TIN NHẮN CẦN QUÉT:
              </label>
              <input
                type="number"
                value={scanLimit}
                onChange={e => setScanLimit(Math.max(10, Math.min(3000, parseInt(e.target.value) || 100)))}
                min={10} max={3000} step={100}
                className="hacker-input text-sm"
              />
              <div className="text-[9px] font-mono text-[#00ff41]/25 mt-1">Min: 10 — Max: 3000</div>
            </div>
            <button onClick={loadHistory} disabled={loading} className="hacker-btn hacker-btn-cyan px-6 py-2">
              {loading ? '◌ SCANNING...' : `◈ QUÉT ${scanLimit} TIN`}
            </button>
          </div>

          {/* Quick presets */}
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
              SCANNING {scanLimit} MESSAGES FROM [{group.title}]...
            </div>
          )}

          {!loading && messages.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <div className="text-xs font-mono text-[#00ff41]/70">
                  ✓ Đã quét <span className="text-[#00ff41] font-bold glow-text-sm">{messages.length}</span> tin nhắn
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

              {/* Message list */}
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

// ─── Group Card ────────────────────────────────────────────────────────────────

function GroupCard({ group, onConfigure, onScanHistory, onToggleAutoReply }) {
  const [toggling, setToggling] = useState(false);

  async function toggle() {
    setToggling(true);
    await onToggleAutoReply(group);
    setToggling(false);
  }

  const cfg = group.config || {};

  return (
    <div className={`hacker-card p-4 transition-all ${group.autoReply ? 'hacker-card-active' : ''}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 pr-3">
          <div className="text-xs font-mono font-bold text-[#00ff41] truncate">{group.title}</div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="text-[9px] font-mono text-[#00ff41]/35">
              {group.isChannel ? '📡 CHANNEL' : '👥 GROUP'}
            </span>
            {group.memberCount > 0 && (
              <span className="text-[9px] font-mono text-[#00ff41]/30">
                {group.memberCount.toLocaleString()} members
              </span>
            )}
            {group.unread > 0 && (
              <span className="text-[9px] font-mono text-[#ff6b8a]/80">
                {group.unread} unread
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <label className="hacker-toggle">
            <input type="checkbox" checked={group.autoReply} onChange={toggle} disabled={toggling} />
            <div className="hacker-toggle-slider" />
          </label>
          <span className={`text-[9px] font-mono ${group.autoReply ? 'text-[#00ff41] glow-text-sm' : 'text-[#00ff41]/25'}`}>
            {group.autoReply ? '● ACTIVE' : '○ OFF'}
          </span>
        </div>
      </div>

      {/* Config summary */}
      <div className="space-y-1 mb-3">
        {cfg.groupTopic && (
          <div className="text-[9px] font-mono text-[#00d4ff]/60 truncate border-l-2 border-[#00d4ff]/30 pl-2">
            📌 {cfg.groupTopic}
          </div>
        )}
        {cfg.randomReply && (
          <div className="text-[9px] font-mono text-[#ffaa00]/60">
            🎲 Random {cfg.randomReplyPct}%
          </div>
        )}
        {(cfg.replyStandalone === false || cfg.replyMode === 'replies') && (
          <div className="text-[9px] font-mono text-[#ffaa00]/60">
            ↩ Chỉ reply tin được Reply
          </div>
        )}
        {cfg.trackedUsers?.length > 0 && (
          <div className="text-[9px] font-mono text-[#00d4ff]/50">
            ◉ Tracking {cfg.trackedUsers.length} user(s)
          </div>
        )}
        {(cfg.autoReact || cfg.autoReactAll) && (
          <div className="text-[9px] font-mono text-[#ff6b8a]/60">
            {cfg.reactEmoji} {cfg.autoReactAll ? 'React tất cả' : 'React khi reply'}
          </div>
        )}
      </div>

      {/* Stats */}
      {group.stats && (group.stats.replies > 0 || group.stats.reacts > 0) && (
        <div className="flex gap-4 mb-3 border-t border-[#00ff41]/08 pt-2">
          <span className="text-[9px] font-mono text-[#00ff41]/50">↩ {group.stats.replies} replies</span>
          <span className="text-[9px] font-mono text-[#ff6b8a]/50">❤ {group.stats.reacts} reacts</span>
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={() => onConfigure(group)} className="hacker-btn flex-1 text-[10px]">⚙ CONFIG</button>
        <button onClick={() => onScanHistory(group)} className="hacker-btn hacker-btn-cyan flex-1 text-[10px]">◈ SCAN</button>
      </div>
    </div>
  );
}

// ─── Main Groups Page ──────────────────────────────────────────────────────────

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [configGroup, setConfigGroup] = useState(null);
  const [historyGroup, setHistoryGroup] = useState(null);

  useEffect(() => { loadGroups(); }, []);

  async function loadGroups() {
    setLoading(true); setError('');
    const res = await window.api.getGroups();
    setLoading(false);
    if (res.error) setError(res.error);
    else setGroups(res.groups || []);
  }

  async function toggleAutoReply(group) {
    if (group.autoReply) {
      await window.api.stopAutoReply(group.id);
      setGroups(gs => gs.map(g => g.id === group.id ? { ...g, autoReply: false } : g));
    } else {
      const res = await window.api.startAutoReply(group.id, group.title);
      if (res.error) { setError(res.error); return; }
      setGroups(gs => gs.map(g => g.id === group.id ? { ...g, autoReply: true } : g));
    }
  }

  const filtered = groups.filter(g =>
    g.title.toLowerCase().includes(search.toLowerCase())
  );
  const active = filtered.filter(g => g.autoReply);
  const inactive = filtered.filter(g => !g.autoReply);

  return (
    <div className="h-full overflow-y-auto relative z-10 p-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest">{'> TELEGRAM'}</div>
          <div className="text-lg font-mono font-bold text-[#00ff41] glow-text-sm">GROUPS</div>
        </div>
        <div className="flex items-center gap-3">
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Tìm nhóm..." className="hacker-input w-44 text-xs" />
          <button onClick={loadGroups} disabled={loading} className="hacker-btn hacker-btn-cyan">
            {loading ? '◌' : '↻'} REFRESH
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 border border-[#ff0080]/30 p-3 text-[#ff0080] font-mono text-xs">{error}</div>
      )}

      {/* Active */}
      {active.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="pulse-dot" />
            <span className="text-[10px] font-mono text-[#00ff41]/60 tracking-widest">ACTIVE ({active.length})</span>
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {active.map(g => (
              <GroupCard key={g.id} group={g}
                onConfigure={setConfigGroup} onScanHistory={setHistoryGroup}
                onToggleAutoReply={toggleAutoReply} />
            ))}
          </div>
        </div>
      )}

      {/* All */}
      <div>
        <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest mb-3">
          ALL GROUPS ({inactive.length})
        </div>
        {loading ? (
          <div className="text-center py-16 text-[#00ff41]/40 font-mono text-xs animate-pulse">
            SCANNING TELEGRAM GROUPS...
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-16 text-[#00ff41]/30 font-mono text-xs">
            <div className="text-4xl mb-3 opacity-20">◉</div>
            <div>Không tìm thấy nhóm nào.</div>
            <div className="mt-1 text-[9px] opacity-60">Nhấn REFRESH để tải danh sách.</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {inactive.map(g => (
              <GroupCard key={g.id} group={g}
                onConfigure={setConfigGroup} onScanHistory={setHistoryGroup}
                onToggleAutoReply={toggleAutoReply} />
            ))}
          </div>
        )}
      </div>

      {configGroup && (
        <ConfigModal group={configGroup} onClose={() => setConfigGroup(null)} onSave={loadGroups} />
      )}
      {historyGroup && (
        <HistoryModal group={historyGroup} onClose={() => setHistoryGroup(null)} />
      )}
    </div>
  );
}
