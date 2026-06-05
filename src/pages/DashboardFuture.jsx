import { useEffect, useState, useRef, useCallback } from 'react';

// ── Animated counter ──────────────────────────────────────────────────────────
function useAnimatedValue(target, duration = 1000) {
  const [current, setCurrent] = useState(0);
  const prevRef = useRef(0);
  useEffect(() => {
    const start = prevRef.current;
    const diff = target - start;
    const startTime = Date.now();
    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(Math.round(start + diff * eased));
      if (progress < 1) requestAnimationFrame(tick);
      else prevRef.current = target;
    };
    requestAnimationFrame(tick);
  }, [target]);
  return current;
}

// ── Spell: Magnetic 3D tilt on hover ─────────────────────────────────────────
function useMagneticTilt(strength = 12) {
  const ref = useRef(null);
  const raf = useRef(null);
  const current = useRef({ rx: 0, ry: 0 });
  const target = useRef({ rx: 0, ry: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const lerp = (a, b, t) => a + (b - a) * t;

    const animate = () => {
      current.current.rx = lerp(current.current.rx, target.current.rx, 0.1);
      current.current.ry = lerp(current.current.ry, target.current.ry, 0.1);
      const { rx, ry } = current.current;
      el.style.transform = `perspective(600px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(1.02,1.02,1.02)`;
      raf.current = requestAnimationFrame(animate);
    };

    const onMove = (e) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      target.current.rx = -((e.clientY - cy) / rect.height) * strength;
      target.current.ry = ((e.clientX - cx) / rect.width) * strength;
      if (!raf.current) raf.current = requestAnimationFrame(animate);
    };

    const onLeave = () => {
      target.current = { rx: 0, ry: 0 };
      setTimeout(() => {
        cancelAnimationFrame(raf.current);
        raf.current = null;
        el.style.transform = '';
      }, 600);
    };

    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
    return () => {
      el.removeEventListener('mousemove', onMove);
      el.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(raf.current);
    };
  }, [strength]);

  return ref;
}

// ── Stat Card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, color, icon, delay = 0, sub }) {
  const animVal = useAnimatedValue(value);
  const tiltRef = useMagneticTilt(8);
  const [shimmer, setShimmer] = useState(false);

  // Shimmer sweep once counting finishes
  useEffect(() => {
    if (animVal === value && value > 0) {
      setShimmer(true);
      const t = setTimeout(() => setShimmer(false), 700);
      return () => clearTimeout(t);
    }
  }, [animVal === value]);

  return (
    <div
      ref={tiltRef}
      className="flex-1"
      style={{
        animation: `fadeSlideUp 0.8s cubic-bezier(0.32,0.72,0,1) ${delay}ms both`,
        transformStyle: 'preserve-3d',
        willChange: 'transform',
        cursor: 'default',
      }}
    >
      {/* Outer shell */}
      <div style={{
        background: 'rgba(255,255,255,0.018)',
        border: '1px solid rgba(255,255,255,0.07)',
        padding: '5px', borderRadius: '22px',
        transition: 'border-color 0.3s',
      }}>
        {/* Inner core */}
        <div style={{
          background: 'rgba(255,255,255,0.025)',
          borderRadius: '17px',
          padding: '20px 22px 18px',
          boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.06)',
          position: 'relative', overflow: 'hidden',
        }}>
          {/* Top accent line */}
          <div style={{
            position: 'absolute', top: 0, left: '20%', right: '20%', height: '1px',
            background: `linear-gradient(90deg, transparent, ${color}50, transparent)`,
          }} />
          {/* Corner glow */}
          <div style={{
            position: 'absolute', top: '-30px', right: '-30px',
            width: '80px', height: '80px',
            background: `radial-gradient(circle, ${color}18 0%, transparent 70%)`,
          }} />
          {/* Shimmer sweep */}
          {shimmer && (
            <div style={{
              position: 'absolute', inset: 0, pointerEvents: 'none',
              background: `linear-gradient(105deg, transparent 30%, ${color}22 50%, transparent 70%)`,
              animation: 'shimmerSweep 0.65s cubic-bezier(0.32,0.72,0,1) both',
            }} />
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{
                fontSize: '8.5px', fontFamily: 'monospace',
                letterSpacing: '0.18em', color: `${color}55`,
                textTransform: 'uppercase', marginBottom: '10px',
              }}>
                {label}
              </div>
              <div style={{
                fontSize: '38px', fontWeight: '800', fontFamily: 'monospace',
                color, lineHeight: 1, letterSpacing: '-0.02em',
                textShadow: `0 0 24px ${color}55, 0 0 50px ${color}22`,
              }}>
                {animVal.toLocaleString()}
              </div>
              {sub && (
                <div style={{ fontSize: '9px', color: `${color}40`, marginTop: '6px', fontFamily: 'monospace' }}>
                  {sub}
                </div>
              )}
            </div>
            {/* Icon floats on tilt */}
            <div style={{
              fontSize: '22px', color, marginTop: '2px',
              opacity: 0.15, transform: 'translateZ(20px)',
              transition: 'opacity 0.3s',
            }}>
              {icon}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Spell: Ripple on click ────────────────────────────────────────────────────
function useRipple(color = 'rgba(255,255,255,0.08)') {
  const [ripples, setRipples] = useState([]);
  const onClick = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();
    setRipples(prev => [...prev, { id, x, y }]);
    setTimeout(() => setRipples(prev => prev.filter(r => r.id !== id)), 600);
  }, []);
  return { ripples, onClick, color };
}

// ── Log Entry ─────────────────────────────────────────────────────────────────
function LogEntry({ entry, index, isNew }) {
  const cfg = {
    reply: { color: '#00ff88', prefix: '↩', label: 'REPLY' },
    error: { color: '#ff4d6d', prefix: '✕', label: 'ERROR' },
    start: { color: '#00d4ff', prefix: '▶', label: 'START' },
    recv:  { color: '#ffb347', prefix: '◉', label: 'RECV'  },
    skip:  { color: '#666',    prefix: '○', label: 'SKIP'  },
  };
  const t = cfg[entry.type] || cfg.reply;
  const time = new Date(entry.ts).toLocaleTimeString('en-US', { hour12: false });
  const { ripples, onClick, color: rippleColor } = useRipple(`${t.color}12`);
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: '10px 18px',
        borderBottom: '1px solid rgba(255,255,255,0.025)',
        display: 'flex', gap: '10px', alignItems: 'flex-start',
        position: 'relative', overflow: 'hidden', cursor: 'default',
        background: hovered ? 'rgba(255,255,255,0.022)' : 'transparent',
        animation: isNew
          ? 'newEntryFlash 0.6s cubic-bezier(0.32,0.72,0,1) both'
          : `fadeSlideLeft 0.35s cubic-bezier(0.32,0.72,0,1) ${Math.min(index * 18, 200)}ms both`,
        transition: 'background 0.25s cubic-bezier(0.32,0.72,0,1)',
      }}
    >
      {/* Left accent bar on hover */}
      <div style={{
        position: 'absolute', left: 0, top: '15%', bottom: '15%', width: '2px',
        borderRadius: '999px',
        background: t.color,
        opacity: hovered ? 0.6 : 0,
        transition: 'opacity 0.25s cubic-bezier(0.32,0.72,0,1)',
      }} />

      {/* Ripples */}
      {ripples.map(r => (
        <div key={r.id} style={{
          position: 'absolute',
          left: r.x - 60, top: r.y - 60,
          width: 120, height: 120,
          borderRadius: '50%',
          background: rippleColor,
          pointerEvents: 'none',
          animation: 'rippleExpand 0.6s cubic-bezier(0.32,0.72,0,1) both',
        }} />
      ))}

      {/* Badge */}
      <div style={{
        background: `${t.color}12`, border: `1px solid ${t.color}28`,
        borderRadius: '5px', padding: '2px 7px',
        fontSize: '8px', fontFamily: 'monospace', color: t.color,
        letterSpacing: '0.1em', flexShrink: 0, marginTop: '2px',
        transition: 'background 0.25s, border-color 0.25s',
        ...(hovered ? {
          background: `${t.color}20`,
          borderColor: `${t.color}45`,
        } : {}),
      }}>
        {t.prefix} {t.label}
      </div>

      {/* Time */}
      <div style={{
        fontSize: '9px', fontFamily: 'monospace',
        color: hovered ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.18)',
        flexShrink: 0, marginTop: '3px',
        transition: 'color 0.25s',
      }}>
        {time}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        {entry.type === 'reply' && (
          <>
            <div style={{ fontSize: '10px', fontFamily: 'monospace' }}>
              <span style={{ color: '#00d4ff70' }}>[{entry.groupTitle}]</span>
              <span style={{ color: '#00ff8860' }}> {entry.sender}: </span>
              <span style={{ color: hovered ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.45)', fontStyle: 'italic', transition: 'color 0.25s' }}>
                "{entry.message?.slice(0, 90)}"
              </span>
            </div>
            <div style={{ fontSize: '10px', fontFamily: 'monospace', color: '#00ff8845', marginTop: '3px', paddingLeft: '10px' }}>
              → {entry.reply?.slice(0, 110)}
              {entry.reacted && <span style={{ marginLeft: '8px', color: '#ff6b8a90' }}>+ ❤</span>}
            </div>
          </>
        )}
        {(entry.type === 'start' || entry.type === 'skip') && (
          <span style={{ fontSize: '10px', fontFamily: 'monospace', color: `${t.color}70` }}>
            {entry.groupTitle && <span>[{entry.groupTitle}] </span>}{entry.message}
          </span>
        )}
        {entry.type === 'error' && (
          <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#ff4d6d70' }}>
            {entry.groupTitle && <span>[{entry.groupTitle}] </span>}ERROR: {entry.error}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export default function DashboardFuture({ activityLog, stats }) {
  const [activeCount, setActiveCount] = useState(0);
  const prevLogLen = useRef(0);

  useEffect(() => {
    window.api.getActiveGroups().then(groups => setActiveCount(groups.length));
  }, [activityLog]);

  const isNewEntry = (index) => index === 0 && activityLog.length > prevLogLen.current;
  useEffect(() => { prevLogLen.current = activityLog.length; }, [activityLog]);

  return (
    <div style={{ height: '100%', overflowY: 'auto', background: '#060608', position: 'relative' }}>
      <style>{`
        /* ── Keyframes ── */
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(22px); filter: blur(5px); }
          to   { opacity: 1; transform: translateY(0);    filter: blur(0);   }
        }
        @keyframes fadeSlideLeft {
          from { opacity: 0; transform: translateX(-14px); filter: blur(2px); }
          to   { opacity: 1; transform: translateX(0);     filter: blur(0);   }
        }
        @keyframes orbDrift {
          0%,100% { transform: translate(0,0) scale(1); }
          33%     { transform: translate(40px,-28px) scale(1.06); }
          66%     { transform: translate(-20px,18px) scale(0.96); }
        }
        @keyframes pulseDot {
          0%,100% { opacity:1; box-shadow:0 0 6px currentColor; }
          50%     { opacity:0.3; box-shadow:0 0 16px currentColor; }
        }
        @keyframes shimmerSweep {
          from { transform: translateX(-100%); }
          to   { transform: translateX(200%);  }
        }
        @keyframes newEntryFlash {
          0%   { background: rgba(0,255,136,0.12); transform: translateX(-8px); opacity:0; }
          30%  { background: rgba(0,255,136,0.06); transform: translateX(0);    opacity:1; }
          100% { background: transparent; }
        }
        @keyframes rippleExpand {
          from { transform: scale(0); opacity: 1; }
          to   { transform: scale(3); opacity: 0; }
        }
        @keyframes breathe {
          0%,100% { transform: scale(1);    opacity: 0.12; }
          50%     { transform: scale(1.12); opacity: 0.2;  }
        }

        /* ── Custom scrollbar ── */
        .phantom-scroll::-webkit-scrollbar { width: 4px; }
        .phantom-scroll::-webkit-scrollbar-track { background: transparent; }
        .phantom-scroll::-webkit-scrollbar-thumb {
          background: rgba(124,58,237,0.35);
          border-radius: 999px;
          transition: background 0.2s;
        }
        .phantom-scroll::-webkit-scrollbar-thumb:hover { background: rgba(124,58,237,0.6); }
      `}</style>

      {/* ── Background ── */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}>
        <div style={{
          position: 'absolute', top: '-15%', left: '-8%', width: '55%', height: '55%',
          background: 'radial-gradient(circle, rgba(124,58,237,0.14) 0%, transparent 65%)',
          animation: 'orbDrift 22s ease-in-out infinite',
        }} />
        <div style={{
          position: 'absolute', bottom: '-18%', right: '-8%', width: '50%', height: '50%',
          background: 'radial-gradient(circle, rgba(0,212,255,0.11) 0%, transparent 65%)',
          animation: 'orbDrift 28s ease-in-out infinite reverse',
        }} />
        <div style={{
          position: 'absolute', top: '35%', right: '15%', width: '32%', height: '32%',
          background: 'radial-gradient(circle, rgba(0,255,136,0.07) 0%, transparent 65%)',
          animation: 'orbDrift 19s ease-in-out infinite 7s',
        }} />
        {/* Dot grid */}
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.032) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }} />
        {/* Vignette */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(ellipse at center, transparent 40%, rgba(6,6,8,0.75) 100%)',
        }} />
      </div>

      {/* ── Content ── */}
      <div style={{ position: 'relative', zIndex: 1, padding: '26px 28px 44px' }}>

        {/* Header */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
          marginBottom: '26px',
          animation: 'fadeSlideUp 0.65s cubic-bezier(0.32,0.72,0,1) both',
        }}>
          <div>
            {/* Eyebrow pill */}
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: '7px',
              background: 'rgba(0,255,136,0.07)', border: '1px solid rgba(0,255,136,0.14)',
              borderRadius: '999px', padding: '4px 12px', marginBottom: '12px',
            }}>
              <div style={{
                width: '5px', height: '5px', borderRadius: '50%',
                background: '#00ff88', color: '#00ff88',
                animation: 'pulseDot 2s ease-in-out infinite',
              }} />
              <span style={{
                fontSize: '9px', letterSpacing: '0.22em',
                color: '#00ff8880', textTransform: 'uppercase', fontFamily: 'monospace',
              }}>System Active</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
              <h1 style={{
                fontSize: '26px', fontWeight: '900', color: '#fff',
                letterSpacing: '-0.03em', margin: 0, fontFamily: 'monospace',
                textShadow: '0 0 40px rgba(255,255,255,0.08)',
              }}>
                PHANTOM
              </h1>
              <span style={{
                fontSize: '11px', fontWeight: '300', color: '#7c3aed',
                letterSpacing: '0.22em', textTransform: 'uppercase', fontFamily: 'monospace',
              }}>
                Control Center
              </span>
            </div>
          </div>

          {/* Status chip */}
          <div style={{
            background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: '14px', padding: '10px 16px',
            animation: 'fadeSlideUp 0.65s cubic-bezier(0.32,0.72,0,1) 80ms both',
          }}>
            <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.28)', letterSpacing: '0.14em', marginBottom: '5px', fontFamily: 'monospace' }}>
              UPLINK
            </div>
            <div style={{ fontSize: '11px', color: '#00ff88', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ animation: 'pulseDot 2s ease-in-out infinite', color: '#00ff88' }}>◉</span>
              CONNECTED
            </div>
          </div>
        </div>

        {/* ── Stats ── */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '18px' }}>
          <StatCard label="Bots Active"    value={activeCount}        color="#00ff88" icon="◉" delay={100} sub={activeCount > 0 ? `${activeCount} kênh đang chạy` : 'Chưa có kênh'} />
          <StatCard label="Tin đã Reply"   value={stats.totalReplies} color="#00d4ff" icon="↩" delay={160} sub="Tổng cộng" />
          <StatCard label="React đã thả"   value={stats.totalReacts}  color="#ff6b8a" icon="❤" delay={220} sub="Emoji reactions" />
          <StatCard label="Log entries"    value={activityLog.length} color="#c084fc" icon="◈" delay={280} sub="Hoạt động ghi nhận" />
        </div>

        {/* ── Activity Log ── */}
        <div style={{ animation: 'fadeSlideUp 0.9s cubic-bezier(0.32,0.72,0,1) 340ms both' }}>
          {/* Outer shell */}
          <div style={{
            background: 'rgba(255,255,255,0.018)', border: '1px solid rgba(255,255,255,0.065)',
            padding: '5px', borderRadius: '22px',
          }}>
            {/* Inner core */}
            <div style={{
              background: 'rgba(6,6,8,0.6)', borderRadius: '17px',
              boxShadow: 'inset 0 1px 0px rgba(255,255,255,0.05)',
              overflow: 'hidden',
            }}>
              {/* Log header */}
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '13px 18px', borderBottom: '1px solid rgba(255,255,255,0.04)',
                background: 'rgba(255,255,255,0.018)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '6px', height: '6px', borderRadius: '50%', background: '#00ff88', color: '#00ff88',
                    animation: 'pulseDot 1.6s ease-in-out infinite',
                  }} />
                  <span style={{ fontSize: '9px', letterSpacing: '0.2em', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', fontFamily: 'monospace' }}>
                    Live Activity Feed
                  </span>
                </div>
                <div style={{
                  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: '7px', padding: '3px 10px',
                  fontSize: '9px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.28)',
                }}>
                  {activityLog.length} entries
                </div>
              </div>

              {/* Scroll container with fade mask */}
              <div style={{ position: 'relative' }}>
                {/* Top fade */}
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0, height: '28px',
                  background: 'linear-gradient(to bottom, rgba(6,6,8,0.8), transparent)',
                  pointerEvents: 'none', zIndex: 2,
                }} />
                {/* Bottom fade */}
                <div style={{
                  position: 'absolute', bottom: 0, left: 0, right: 0, height: '28px',
                  background: 'linear-gradient(to top, rgba(6,6,8,0.8), transparent)',
                  pointerEvents: 'none', zIndex: 2,
                }} />

                <div
                  className="phantom-scroll"
                  style={{ overflowY: 'auto', maxHeight: 'calc(100vh - 390px)' }}
                >
                  {activityLog.length === 0 ? (
                    <div style={{
                      display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center',
                      padding: '90px 20px', gap: '18px',
                    }}>
                      <div style={{
                        fontSize: '36px', color: '#7c3aed',
                        animation: 'breathe 3s ease-in-out infinite',
                      }}>◈</div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.18)', letterSpacing: '0.15em', textTransform: 'uppercase', fontFamily: 'monospace' }}>
                          Awaiting Transmissions
                        </div>
                        <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.1)', marginTop: '8px', fontFamily: 'monospace' }}>
                          Kích hoạt auto-reply trong mục GROUPS
                        </div>
                      </div>
                    </div>
                  ) : (
                    activityLog.map((entry, i) => (
                      <LogEntry
                        key={`${entry.ts}-${i}`}
                        entry={entry}
                        index={i}
                        isNew={i === 0 && activityLog.length > 0}
                      />
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          marginTop: '22px', display: 'flex', justifyContent: 'center',
          fontSize: '8.5px', fontFamily: 'monospace',
          color: 'rgba(255,255,255,0.05)', letterSpacing: '0.35em',
          animation: 'fadeSlideUp 1s cubic-bezier(0.32,0.72,0,1) 500ms both',
        }}>
          ◈ ── PHANTOM v1.0 ── TELEGRAM AI ── ◈
        </div>
      </div>
    </div>
  );
}
