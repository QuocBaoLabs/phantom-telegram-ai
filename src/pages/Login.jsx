import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Login({ onLogin, needsSetup }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(needsSetup ? 'setup' : 'phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submitPhone(e) {
    e.preventDefault();
    setLoading(true); setError('');
    const res = await window.api.sendCode(phone);
    setLoading(false);
    if (res.error) setError(res.error);
    else setStep('code');
  }

  async function submitCode(e) {
    e.preventDefault();
    setLoading(true); setError('');
    const res = await window.api.verifyCode(code);
    setLoading(false);
    if (res.error) setError(res.error);
    else if (res.needsPassword) setStep('password');
    else if (res.ok) onLogin();
  }

  async function submitPassword(e) {
    e.preventDefault();
    setLoading(true); setError('');
    const res = await window.api.verifyPassword(password);
    setLoading(false);
    if (res.error) setError(res.error);
    else if (res.ok) onLogin();
  }

  return (
    <div className="flex items-center justify-center h-full relative z-10 hex-bg">
      <div className="w-full max-w-sm px-4">
        {/* Title */}
        <div className="text-center mb-8">
          <div className="text-[#00ff41] font-mono text-5xl font-black tracking-wider glow-text mb-2">
            PHANTOM
          </div>
          <div className="text-[#00ff41]/50 font-mono text-[11px] tracking-[0.4em] uppercase">
            Telegram AI Infiltrator
          </div>
          <div className="mt-3 text-[#00ff41]/30 font-mono text-xs">
            {'━━━━━━━━━━━━━━━━━━━━━━━━━━'}
          </div>
        </div>

        {/* Box */}
        <div className="hacker-card corner-box p-6 relative">
          {/* Bottom corners */}
          <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[#00ff41]" />
          <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#00ff41]" />

          {step === 'setup' && (
            <div className="text-center">
              <div className="text-[#00d4ff]/80 font-mono text-xs mb-1">{'> SYSTEM'}</div>
              <div className="text-[#00ff41] font-mono text-sm mb-4">
                Cần cấu hình API trước khi đăng nhập
              </div>
              <button onClick={() => navigate('/settings')} className="hacker-btn hacker-btn-cyan w-full">
                → MỞ SETTINGS
              </button>
            </div>
          )}

          {step === 'phone' && (
            <form onSubmit={submitPhone} className="space-y-4">
              <div className="text-[#00ff41]/50 font-mono text-[10px] tracking-widest mb-4">
                {'> AUTH SEQUENCE INITIATED'}
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#00ff41]/50 tracking-widest mb-1">
                  PHONE_NUMBER:
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+84 9xx xxx xxx"
                  className="hacker-input"
                  autoFocus
                />
                <div className="text-[9px] font-mono text-[#00ff41]/25 mt-1">
                  Format: +[country_code][number]
                </div>
              </div>
              <button type="submit" disabled={loading || !phone} className="hacker-btn w-full">
                {loading ? '> TRANSMITTING...' : '> GỬI MÃ XÁC NHẬN'}
              </button>
            </form>
          )}

          {step === 'code' && (
            <form onSubmit={submitCode} className="space-y-4">
              <div className="text-[#00ff41]/50 font-mono text-[10px] tracking-widest mb-1">
                {'> CODE TRANSMITTED TO:'}
              </div>
              <div className="text-[#00d4ff] font-mono text-xs mb-4">{phone}</div>
              <div>
                <label className="block font-mono text-[10px] text-[#00ff41]/50 tracking-widest mb-1">
                  VERIFICATION_CODE [5 DIGITS]:
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  placeholder="• • • • •"
                  className="hacker-input text-center text-3xl tracking-[0.5em]"
                  maxLength={5}
                  autoFocus
                />
              </div>
              <button type="submit" disabled={loading || code.length < 5} className="hacker-btn w-full">
                {loading ? '> VERIFYING...' : '> XÁC NHẬN MÃ'}
              </button>
              <button type="button" onClick={() => setStep('phone')} className="w-full text-[#00ff41]/30 font-mono text-[10px] hover:text-[#00ff41]/60 transition-colors">
                ← QUAY LẠI
              </button>
            </form>
          )}

          {step === 'password' && (
            <form onSubmit={submitPassword} className="space-y-4">
              <div className="text-[#00d4ff]/80 font-mono text-xs mb-4">{'> 2FA REQUIRED'}</div>
              <div>
                <label className="block font-mono text-[10px] text-[#00ff41]/50 tracking-widest mb-1">
                  CLOUD_PASSWORD:
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="hacker-input"
                  autoFocus
                />
              </div>
              <button type="submit" disabled={loading || !password} className="hacker-btn w-full">
                {loading ? '> AUTHENTICATING...' : '> ĐĂNG NHẬP'}
              </button>
            </form>
          )}

          {error && (
            <div className="mt-4 border border-[#ff0080]/30 bg-[#ff0080]/05 p-3">
              <div className="text-[#ff0080] font-mono text-[10px]">{'> ERROR:'}</div>
              <div className="text-[#ff0080]/80 font-mono text-xs mt-1">{error}</div>
            </div>
          )}
        </div>

        <div className="text-center mt-6">
          <button onClick={() => navigate('/settings')} className="text-[#00ff41]/25 font-mono text-[10px] hover:text-[#00ff41]/50 transition-colors tracking-widest">
            ⚙ SETTINGS
          </button>
        </div>
      </div>
    </div>
  );
}
