import { NavLink } from 'react-router-dom';

const NAV = [
  { path: '/dashboard', label: 'DASHBOARD', icon: '#', desc: 'Overview & Logs' },
  { path: '/quick', label: 'QUICK', icon: '*', desc: 'Favorites & Upload' },
  { path: '/groups', label: 'GROUPS', icon: '@', desc: 'Manage Groups' },
  { path: '/users', label: 'USERS', icon: '+', desc: 'Private Messages' },
  { path: '/settings', label: 'SETTINGS', icon: '=', desc: 'API & Config' },
];

export default function Sidebar() {
  return (
    <aside
      className="w-52 flex-shrink-0 flex flex-col border-r border-[#00ff41]/15 bg-[#07070a] relative"
      style={{ zIndex: 10 }}
    >
      <div className="px-4 pt-4 pb-3 border-b border-[#00ff41]/10">
        <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest">
          {'> NAVIGATION'}
        </div>
      </div>

      <nav className="flex-1 py-3">
        {NAV.map(({ path, label, icon, desc }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 transition-all group relative ${
                isActive
                  ? 'bg-[#00ff41]/08 border-r-2 border-[#00ff41] text-[#00ff41]'
                  : 'text-[#00ff41]/40 hover:text-[#00ff41]/80 hover:bg-[#00ff41]/04'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#00ff41] shadow-[0_0_8px_#00ff41]" />
                )}
                <span className="text-base w-4 text-center">{icon}</span>
                <div>
                  <div className="text-xs font-mono font-semibold tracking-widest">{label}</div>
                  <div className={`text-[10px] font-mono ${isActive ? 'text-[#00ff41]/50' : 'text-[#00ff41]/25'}`}>
                    {desc}
                  </div>
                </div>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 pb-4 pt-3 border-t border-[#00ff41]/10">
        <div className="text-[9px] font-mono text-[#00ff41]/20 leading-relaxed">
          <div>PHANTOM v1.0</div>
          <div>Telegram AI Dashboard</div>
          <div className="mt-1 text-[#00ff41]/15">{'// Stay in the shadows'}</div>
        </div>
      </div>
    </aside>
  );
}
