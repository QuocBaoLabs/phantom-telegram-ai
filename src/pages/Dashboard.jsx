import { useEffect, useState } from 'react';

function StatCard({ label, value, color = '#00ff41', icon }) {
  return (
    <div className="hacker-card p-4 flex-1">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] font-mono tracking-widest mb-1" style={{ color: `${color}66` }}>
            {label}
          </div>
          <div className="text-3xl font-mono font-bold" style={{ color, textShadow: `0 0 10px ${color}` }}>
            {value}
          </div>
        </div>
        <div className="text-2xl opacity-40">{icon}</div>
      </div>
    </div>
  );
}

function LogEntry({ entry }) {
  const types = {
    reply:  { cls: 'log-reply', prefix: '↩', color: '#00ff41' },
    error:  { cls: 'log-error', prefix: '✗', color: '#ff0080' },
    start:  { cls: 'log-start', prefix: '▶', color: '#00d4ff' },
    recv:   { cls: 'log-start', prefix: '📨', color: '#ffaa00' },
    skip:   { cls: 'log-start', prefix: '○', color: '#ffaa00' },
  };
  const t = types[entry.type] || types.reply;
  const time = new Date(entry.ts).toLocaleTimeString('en-US', { hour12: false });

  return (
    <div className={`log-entry ${t.cls}`}>
      <div className="flex items-start gap-2">
        <span className="text-[10px] font-mono opacity-40 shrink-0">{time}</span>
        <span className="text-[10px] font-mono shrink-0" style={{ color: t.color }}>{t.prefix}</span>
        <div className="flex-1 min-w-0">
          {entry.type === 'reply' && (
            <>
              <span className="text-[#00d4ff]/80 font-mono text-[10px]">[{entry.groupTitle}]</span>
              <span className="text-[#00ff41]/60 font-mono text-[10px]"> {entry.sender}: </span>
              <span className="text-[#00ff41]/80 font-mono text-[10px] italic">"{entry.message}"</span>
              <div className="text-[#00ff41]/50 font-mono text-[10px] mt-0.5 pl-2">
                → {entry.reply}
                {entry.reacted && <span className="ml-2 text-[#ff6b8a]">+ ❤</span>}
              </div>
            </>
          )}
          {entry.type === 'start' && (
            <span className="text-[#00d4ff] font-mono text-[10px]">
              [{entry.groupTitle}] {entry.message}
            </span>
          )}
          {entry.type === 'recv' && (
            <>
              <span className="text-[#ffaa00]/70 font-mono text-[10px]">
                [peer:{entry.groupId}]
              </span>
              <span className="text-[#ffaa00]/50 font-mono text-[10px]"> {entry.reply === 'not tracked' ? '○ not tracked' : '● TRACKED'} </span>
              <span className="text-[#ffaa00]/80 font-mono text-[10px] italic">"{entry.message}"</span>
            </>
          )}
          {entry.type === 'skip' && (
            <span className="text-[#ffaa00]/70 font-mono text-[10px]">
              [{entry.groupTitle}] {entry.message}
            </span>
          )}
          {entry.type === 'error' && (
            <span className="text-[#ff0080]/80 font-mono text-[10px]">
              [{entry.groupTitle}] ERROR: {entry.error}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Dashboard({ activityLog, stats }) {
  const [activeCount, setActiveCount] = useState(0);

  useEffect(() => {
    window.api.getActiveGroups().then(groups => setActiveCount(groups.length));
  }, [activityLog]);

  return (
    <div className="h-full overflow-y-auto relative z-10 p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest">{'> SYSTEM STATUS'}</div>
          <div className="text-lg font-mono font-bold text-[#00ff41] glow-text-sm">DASHBOARD</div>
        </div>
        <div className="flex items-center gap-2">
          <div className="pulse-dot" />
          <span className="text-xs font-mono text-[#00ff41]/60">SYSTEM ACTIVE</span>
        </div>
      </div>

      {/* Stats */}
      <div className="flex gap-4">
        <StatCard label="BOT ĐANG CHẠY" value={activeCount} icon="◉" />
        <StatCard label="TIN ĐÃ TRẢ LỜI" value={stats.totalReplies} color="#00d4ff" icon="↩" />
        <StatCard label="REACT ĐÃ THẢ" value={stats.totalReacts} color="#ff6b8a" icon="❤" />
        <StatCard label="LOG ENTRIES" value={activityLog.length} color="#ffaa00" icon="◈" />
      </div>

      {/* Activity Log */}
      <div className="hacker-card">
        <div className="flex items-center justify-between px-4 py-2 border-b border-[#00ff41]/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 bg-[#00ff41] rounded-full animate-pulse" />
            <span className="text-[10px] font-mono text-[#00ff41]/60 tracking-widest">LIVE ACTIVITY LOG</span>
          </div>
          <span className="text-[10px] font-mono text-[#00ff41]/30">{activityLog.length} entries</span>
        </div>

        <div className="overflow-y-auto" style={{ maxHeight: 'calc(100vh - 320px)' }}>
          {activityLog.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="text-4xl mb-4 opacity-20">◈</div>
              <div className="text-[#00ff41]/30 font-mono text-xs">
                <div>AWAITING TRANSMISSIONS...</div>
                <div className="mt-2 text-[9px] opacity-60">
                  Kích hoạt auto-reply trong mục GROUPS để bắt đầu
                </div>
              </div>
            </div>
          ) : (
            <div>
              {activityLog.map((entry, i) => (
                <LogEntry key={`${entry.ts}-${i}`} entry={entry} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom hex decoration */}
      <div className="flex justify-center text-[#00ff41]/10 font-mono text-[10px] tracking-widest">
        {'◈ ━━━━━━━━━━━━━━━━━━━━━━ ◈'}
      </div>
    </div>
  );
}
