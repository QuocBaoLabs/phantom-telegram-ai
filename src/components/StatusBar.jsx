import { useState } from 'react';

function Clock() {
  const [time, setTime] = useState(new Date().toLocaleTimeString('en-US', { hour12: false }));
  useState(() => {
    const id = setInterval(() => setTime(new Date().toLocaleTimeString('en-US', { hour12: false })), 1000);
    return () => clearInterval(id);
  });
  return <span>{time}</span>;
}

export default function StatusBar({ user, connected, onLogout }) {
  return (
    <div
      className="drag-region flex items-center justify-between px-4 h-9 border-b border-[#00ff41]/15 bg-[#080808] flex-shrink-0 z-50 relative"
      style={{ position: 'relative', zIndex: 50 }}
    >
      {/* Left: logo */}
      <div className="flex items-center gap-3 no-drag">
        <span className="text-[#00ff41] font-mono font-bold text-sm glow-text-sm tracking-widest">
          PHANTOM
        </span>
        <span className="text-[#00ff41]/30 text-xs font-mono">v1.0</span>
        <span className="text-[#00ff41]/20 text-xs font-mono">{'// TELEGRAM AI INFILTRATOR'}</span>
      </div>

      {/* Center: status */}
      <div className="flex items-center gap-3">
        <div className={`pulse-dot ${connected ? '' : 'pulse-dot-red'}`} />
        <span className="text-xs font-mono text-[#00ff41]/70">
          {connected ? (user ? `CONNECTED :: ${user.name}` : 'CONNECTED') : 'DISCONNECTED'}
        </span>
        <span className="text-[#00ff41]/20 text-xs font-mono">|</span>
        <span className="text-xs font-mono text-[#00ff41]/40">
          <Clock />
        </span>
      </div>

      {/* Right: window controls */}
      <div className="flex items-center gap-1 no-drag">
        {connected && (
          <button
            onClick={onLogout}
            className="text-[10px] font-mono text-[#ff0080]/60 hover:text-[#ff0080] px-2 py-0.5 border border-transparent hover:border-[#ff0080]/30 transition-all mr-2"
          >
            LOGOUT
          </button>
        )}
        <button
          onClick={() => window.api.minimize()}
          className="w-8 h-7 flex items-center justify-center text-[#00ff41]/40 hover:text-[#00ff41] hover:bg-[#00ff41]/10 transition-all font-mono text-xs"
        >
          _
        </button>
        <button
          onClick={() => window.api.maximize()}
          className="w-8 h-7 flex items-center justify-center text-[#00ff41]/40 hover:text-[#00ff41] hover:bg-[#00ff41]/10 transition-all font-mono text-xs"
        >
          □
        </button>
        <button
          onClick={() => window.api.close()}
          className="w-8 h-7 flex items-center justify-center text-[#00ff41]/40 hover:text-[#ff0080] hover:bg-[#ff0080]/10 transition-all font-mono text-xs"
        >
          ×
        </button>
      </div>
    </div>
  );
}
