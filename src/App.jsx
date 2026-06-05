import { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import MatrixRain from './components/MatrixRain';
import StatusBar from './components/StatusBar';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/DashboardFuture';
import Quick from './pages/Quick';
import Groups from './pages/Groups';
import Users from './pages/Users';
import Settings from './pages/Settings';

export default function App() {
  const [auth, setAuth] = useState(null);
  const [user, setUser] = useState(null);
  const [connected, setConnected] = useState(false);
  const [activityLog, setActivityLog] = useState([]);
  const [stats, setStats] = useState({ totalReplies: 0, totalReacts: 0, activeCount: 0 });

  useEffect(() => {
    checkAuth();

    const unsub1 = window.api.onStatus((data) => {
      setConnected(data.connected && data.authorized);
      if (data.authorized) {
        setUser(data.user);
        setAuth({ authorized: true, user: data.user });
      } else {
        setUser(null);
        setAuth(null);
        checkAuth();
      }
    });

    const unsub2 = window.api.onActivity((data) => {
      setActivityLog(prev => [data, ...prev].slice(0, 300));
    });

    const unsub3 = window.api.onStats((data) => {
      setStats(s => ({ ...s, ...data }));
    });

    return () => { unsub1(); unsub2(); unsub3(); };
  }, []);

  async function checkAuth() {
    const res = await window.api.checkAuth();
    setAuth(res);
    if (res.authorized) {
      setUser(res.user);
      setConnected(true);
      const st = await window.api.getStats();
      setStats(st);
    }
  }

  if (auth === null) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0a0a0a] scanlines">
        <MatrixRain />
        <div className="text-[#00ff41] font-mono glow-text">
          <span className="text-2xl font-bold">PHANTOM</span>
          <span className="block text-xs mt-2 animate-pulse tracking-widest">INITIALIZING SYSTEM...</span>
        </div>
      </div>
    );
  }

  const isAuthed = auth.authorized;

  return (
    <HashRouter>
      <div className="flex flex-col h-screen overflow-hidden bg-[#0a0a0a] scanlines">
        <MatrixRain />
        <StatusBar user={user} connected={connected} onLogout={() => { window.api.logout(); setAuth({ authorized: false }); }} />
        <div className="flex flex-1 overflow-hidden">
          {isAuthed && <Sidebar />}
          <main className="flex-1 overflow-hidden">
            <Routes>
              {isAuthed ? (
                <>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<Dashboard activityLog={activityLog} stats={stats} />} />
                  <Route path="/quick" element={<Quick />} />
                  <Route path="/groups" element={<Groups />} />
                  <Route path="/users" element={<Users />} />
                  <Route path="/settings" element={<Settings onSaved={checkAuth} />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </>
              ) : (
                <>
                  <Route path="/login" element={<Login onLogin={checkAuth} needsSetup={auth.needsSetup} />} />
                  <Route path="/settings" element={<Settings onSaved={checkAuth} />} />
                  <Route path="*" element={<Navigate to="/login" replace />} />
                </>
              )}
            </Routes>
          </main>
        </div>
      </div>
    </HashRouter>
  );
}
