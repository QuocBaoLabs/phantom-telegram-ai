import { useState, useEffect } from 'react';

const PROVIDERS = [
  { id: 'anthropic', label: 'Anthropic Claude', desc: 'api.anthropic.com' },
  { id: 'openai',    label: 'Local AI / 9router', desc: 'OpenAI-compatible' },
];

const MODELS_ANTHROPIC = [
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5 — Nhanh & rẻ' },
  { id: 'claude-sonnet-4-6',         label: 'Sonnet 4.6 — Cân bằng' },
  { id: 'claude-opus-4-7',           label: 'Opus 4.7 — Mạnh nhất' },
];

const MODELS_OPENAI_DEFAULT = [
  { id: 'gpt-4o-mini',                        label: 'gpt-4o-mini' },
  { id: 'gpt-4o',                             label: 'gpt-4o' },
  { id: 'meta-llama/llama-3.3-70b-instruct',  label: 'Llama 3.3 70B' },
  { id: 'deepseek/deepseek-chat-v3-0324',     label: 'DeepSeek Chat v3' },
  { id: 'custom',                             label: '✏ Custom model...' },
];

const LOCAL_9ROUTER_URL = 'http://localhost:20128/v1';
const DEFAULT_TUNNEL_URL = 'https://your-tunnel-id.9router.com/v1';

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="block font-mono text-[10px] text-[#00ff41]/50 tracking-widest mb-1.5">
        {label}:
      </label>
      {children}
      {hint && <div className="text-[9px] font-mono text-[#00ff41]/25 mt-1">{hint}</div>}
    </div>
  );
}

function Section({ title, icon, children }) {
  return (
    <div className="hacker-card p-5 space-y-4">
      <div className="text-[10px] font-mono text-[#00ff41]/40 tracking-widest border-b border-[#00ff41]/10 pb-2">
        {icon} {title}
      </div>
      {children}
    </div>
  );
}

export default function Settings({ onSaved }) {
  const [cfg, setCfg] = useState({
    apiId: '', apiHash: '',
    provider: 'openai',
    claudeKey: '',
    aiBaseUrl: LOCAL_9ROUTER_URL,
    aiTunnelUrl: DEFAULT_TUNNEL_URL,
    aiKey: '',
    aiModel: 'gpt-4o-mini',
    aiModelCustom: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [remoteModels, setRemoteModels] = useState([]);

  useEffect(() => {
    window.api.getSettings().then(s => {
      if (s && Object.keys(s).length) setCfg(c => ({ ...c, ...s }));
    });
  }, []);

  async function save() {
    if (!cfg.apiId || !cfg.apiHash) {
      setError('Vui lòng nhập Telegram API ID và API Hash');
      return;
    }
    setSaving(true); setError('');
    const res = await window.api.saveSettings(cfg);
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      if (onSaved) onSaved();
    } else {
      setError(res.error || 'Lỗi khi lưu');
    }
  }

  async function testAI() {
    setTesting(true);
    setTestResult(null);
    const res = await window.api.testAI(cfg);
    setTesting(false);
    setTestResult(res);
  }

  async function loadModels() {
    setLoadingModels(true);
    const res = await window.api.getModels(cfg);
    setLoadingModels(false);
    if (res.models && res.models.length > 0) {
      setRemoteModels(res.models);
      // Auto-select first model if current is not in list
      const ids = res.models.map(m => m.id);
      if (!ids.includes(cfg.aiModel)) {
        setCfg(c => ({ ...c, aiModel: res.models[0].id }));
      }
    } else if (res.error) {
      setTestResult({ ok: false, error: 'Load models: ' + res.error });
    }
  }

  const baseModels = cfg.provider === 'anthropic' ? MODELS_ANTHROPIC : MODELS_OPENAI_DEFAULT;
  const openaiModels = remoteModels.length > 0
    ? [...remoteModels.map(m => ({ id: m.id, label: m.id })), { id: 'custom', label: '✏ Custom model...' }]
    : baseModels;
  const models = cfg.provider === 'anthropic' ? MODELS_ANTHROPIC : openaiModels;
  const modelId = cfg.aiModel || models[0].id;

  // Ensure current model always appears in dropdown (survives remoteModels reset)
  const modelOptions = (() => {
    const list = [...models];
    if (modelId && modelId !== 'custom' && !list.find(m => m.id === modelId)) {
      list.unshift({ id: modelId, label: `⚡ ${modelId}` });
    }
    return list;
  })();
  const currentBaseUrl = cfg.aiBaseUrl || LOCAL_9ROUTER_URL;
  const tunnelUrl = cfg.aiTunnelUrl || DEFAULT_TUNNEL_URL;
  const isLocalUrl = currentBaseUrl === LOCAL_9ROUTER_URL;
  const isTunnelUrl = currentBaseUrl === tunnelUrl;

  return (
    <div className="h-full overflow-y-auto relative z-10 p-6">
      <div className="max-w-xl mx-auto space-y-5">
        <div>
          <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest">{'> CONFIG'}</div>
          <div className="text-lg font-mono font-bold text-[#00ff41] glow-text-sm">SETTINGS</div>
        </div>

        {/* Telegram API */}
        <Section title="TELEGRAM API" icon="◈">
          <div className="text-[10px] font-mono text-[#00d4ff]/70 bg-[#00d4ff]/05 border border-[#00d4ff]/20 p-3 leading-relaxed">
            {'> '}Lấy tại <span className="text-[#00d4ff] underline">my.telegram.org</span>
            {' → API Development Tools → Create application'}
          </div>
          <Field label="API_ID" hint="Dãy số (VD: 12345678)">
            <input type="text" value={cfg.apiId} onChange={e => setCfg(c => ({ ...c, apiId: e.target.value }))}
              placeholder="12345678" className="hacker-input" />
          </Field>
          <Field label="API_HASH" hint="Chuỗi hex 32 ký tự">
            <input type="text" value={cfg.apiHash} onChange={e => setCfg(c => ({ ...c, apiHash: e.target.value }))}
              placeholder="a1b2c3d4e5f6..." className="hacker-input font-mono text-xs" />
          </Field>
        </Section>

        {/* AI Provider */}
        <Section title="AI PROVIDER" icon="◉">
          <Field label="PROVIDER">
            <div className="grid grid-cols-2 gap-2">
              {PROVIDERS.map(p => (
                <button key={p.id} onClick={() => {
                  setCfg(c => ({
                    ...c, provider: p.id,
                    aiModel: p.id === 'anthropic' ? 'claude-haiku-4-5-20251001' : 'gpt-4o-mini',
                  }));
                  setTestResult(null);
                }}
                  className={`p-3 border text-left transition-all ${
                    cfg.provider === p.id
                      ? 'border-[#00ff41] bg-[#00ff41]/10 glow-border'
                      : 'border-[#00ff41]/20 hover:border-[#00ff41]/40'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className={`w-2 h-2 border ${cfg.provider === p.id ? 'bg-[#00ff41] border-[#00ff41]' : 'border-[#00ff41]/30'}`} />
                    <span className="text-xs font-mono font-bold text-[#00ff41]">{p.label}</span>
                  </div>
                  <div className="text-[9px] font-mono text-[#00ff41]/35 pl-4">{p.desc}</div>
                </button>
              ))}
            </div>
          </Field>

          {cfg.provider === 'anthropic' && (
            <Field label="ANTHROPIC API KEY" hint="Lấy tại console.anthropic.com">
              <input type="password" value={cfg.claudeKey}
                onChange={e => setCfg(c => ({ ...c, claudeKey: e.target.value }))}
                placeholder="sk-ant-api03-..." className="hacker-input" />
            </Field>
          )}

          {cfg.provider === 'openai' && (
            <>
              <Field label="9ROUTER URL MODE" hint="Local dùng trên máy đang chạy 9router. Tunnel dùng cho VPS hoặc máy khác.">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCfg(c => ({ ...c, aiBaseUrl: LOCAL_9ROUTER_URL }))}
                    className={`p-3 border text-left transition-all ${
                      isLocalUrl
                        ? 'border-[#00ff41] bg-[#00ff41]/10 glow-border'
                        : 'border-[#00ff41]/20 hover:border-[#00ff41]/40'
                    }`}
                  >
                    <div className="text-xs font-mono font-bold text-[#00ff41]">LOCAL</div>
                    <div className="text-[9px] font-mono text-[#00ff41]/35 mt-1 break-all">{LOCAL_9ROUTER_URL}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCfg(c => ({ ...c, aiBaseUrl: c.aiTunnelUrl || DEFAULT_TUNNEL_URL }))}
                    className={`p-3 border text-left transition-all ${
                      isTunnelUrl
                        ? 'border-[#00d4ff] bg-[#00d4ff]/10'
                        : 'border-[#00ff41]/20 hover:border-[#00d4ff]/40'
                    }`}
                  >
                    <div className="text-xs font-mono font-bold text-[#00d4ff]">TUNNEL</div>
                    <div className="text-[9px] font-mono text-[#00d4ff]/45 mt-1 break-all">{tunnelUrl}</div>
                  </button>
                </div>
              </Field>
              <Field label="TUNNEL URL" hint="Dán URL tunnel 9router mới vào đây, rồi bấm nút TUNNEL phía trên.">
                <input type="text" value={tunnelUrl}
                  onChange={e => setCfg(c => ({
                    ...c,
                    aiTunnelUrl: e.target.value,
                    aiBaseUrl: isTunnelUrl ? e.target.value : c.aiBaseUrl,
                  }))}
                  placeholder="https://xxxxxxx.9router.com/v1" className="hacker-input" />
              </Field>
              <Field label="BASE_URL" hint="Endpoint của 9router hoặc local AI">
                <input type="text" value={cfg.aiBaseUrl}
                  onChange={e => setCfg(c => ({ ...c, aiBaseUrl: e.target.value }))}
                  placeholder={LOCAL_9ROUTER_URL} className="hacker-input" />
              </Field>
              <Field label="API KEY" hint="Key của 9router (hoặc để trống nếu không cần)">
                <input type="password" value={cfg.aiKey}
                  onChange={e => setCfg(c => ({ ...c, aiKey: e.target.value }))}
                  placeholder="sk-..." className="hacker-input" />
              </Field>
            </>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-mono text-[10px] text-[#00ff41]/50 tracking-widest">
                MODEL (AUTO-REPLY):
              </label>
              {cfg.provider === 'openai' && (
                <button onClick={loadModels} disabled={loadingModels}
                  className="hacker-btn hacker-btn-cyan text-[9px] py-0.5 px-2">
                  {loadingModels ? '◌' : '↻'} {remoteModels.length > 0 ? `${remoteModels.length} models` : 'LOAD MODELS'}
                </button>
              )}
            </div>
            <select value={modelId}
              onChange={e => setCfg(c => ({ ...c, aiModel: e.target.value }))}
              className="hacker-select">
              {modelOptions.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            {remoteModels.length > 0 && (
              <div className="text-[9px] font-mono text-[#00ff41]/30 mt-1">
                ✓ Đã tải {remoteModels.length} model từ endpoint
              </div>
            )}
          </div>

          {modelId === 'custom' && (
            <Field label="CUSTOM MODEL ID" hint="Nhập chính xác ID model (VD: gc/gemini-3-pro-preview)">
              <input type="text" value={cfg.aiModelCustom}
                onChange={e => setCfg(c => ({ ...c, aiModelCustom: e.target.value }))}
                placeholder="provider/model-name" className="hacker-input" />
            </Field>
          )}

          {/* Test AI Button */}
          <div className="space-y-2">
            <button onClick={testAI} disabled={testing} className="hacker-btn hacker-btn-cyan w-full">
              {testing ? '> ĐANG TEST...' : '⚡ TEST KẾT NỐI AI NGAY'}
            </button>

            {testing && (
              <div className="border border-[#00d4ff]/20 p-3 bg-[#00d4ff]/04">
                <div className="text-[10px] font-mono text-[#00d4ff]/70 animate-pulse">
                  {'> Gửi request đến '}{cfg.provider === 'openai' ? (cfg.aiBaseUrl || 'http://localhost:20128/v1') : 'Anthropic API'}{'...'}
                </div>
              </div>
            )}

            {testResult && (
              <div className={`border p-3 space-y-2 ${
                testResult.ok
                  ? 'border-[#00ff41]/30 bg-[#00ff41]/04'
                  : 'border-[#ff0080]/30 bg-[#ff0080]/04'
              }`}>
                <div className={`text-[10px] font-mono tracking-widest ${testResult.ok ? 'text-[#00ff41]' : 'text-[#ff0080]'}`}>
                  {testResult.ok ? '✓ KẾT NỐI THÀNH CÔNG' : '✗ KẾT NỐI THẤT BẠI'}
                </div>
                {testResult.model && (
                  <div className="text-[9px] font-mono text-[#00ff41]/50">
                    Model: {testResult.model}
                  </div>
                )}
                {testResult.ok && testResult.reply && (
                  <div className="text-[10px] font-mono text-[#00ff41]/80 border-l border-[#00ff41]/30 pl-2">
                    Response: "{testResult.reply}"
                  </div>
                )}
                {!testResult.ok && testResult.error && (
                  <div className="text-[10px] font-mono text-[#ff0080]/80 border-l border-[#ff0080]/30 pl-2">
                    Error: {testResult.error}
                  </div>
                )}
              </div>
            )}
          </div>

          {cfg.provider === 'openai' && (
            <div className="text-[9px] font-mono text-[#00ff41]/30 bg-[#00ff41]/03 border border-[#00ff41]/10 p-3 space-y-1">
              <div className="text-[#00ff41]/50">{'> 9router endpoint:'}</div>
              <div className="pl-3 text-[#00d4ff]/50">{cfg.aiBaseUrl || 'http://localhost:20128/v1'}</div>
              <div className="pl-3">Model: {modelId === 'custom' ? cfg.aiModelCustom : modelId}</div>
            </div>
          )}
        </Section>

        {/* Save */}
        {error && (
          <div className="border border-[#ff0080]/30 p-3 text-[#ff0080] font-mono text-xs">{error}</div>
        )}

        <button onClick={save} disabled={saving}
          className={`hacker-btn w-full py-3 text-sm ${saved ? 'border-[#00d4ff] text-[#00d4ff]' : ''}`}>
          {saving ? '> SAVING...' : saved ? '✓ ĐÃ LƯU THÀNH CÔNG' : '> LƯU CÀI ĐẶT'}
        </button>

        <div className="text-center text-[#00ff41]/20 font-mono text-[9px] leading-relaxed pb-4">
          Sau khi lưu, app sẽ kết nối lại Telegram và AI.
        </div>
      </div>
    </div>
  );
}
