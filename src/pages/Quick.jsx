import { useEffect, useMemo, useState } from 'react';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function TargetCard({ target, onToggleFavorite, onToggleActive, onForceReplyAll }) {
  const title = target.title || target.name || 'Unknown';
  const isUser = target.type === 'user';
  const cfg = target.config || {};
  const replyAll = cfg.replyStandalone !== false && cfg.replyMode !== 'replies';

  return (
    <div className={`hacker-card p-3 ${target.autoReply ? 'hacker-card-active' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(target)}
              className={`text-lg leading-none ${target.favorite ? 'text-[#ffaa00]' : 'text-[#00ff41]/25 hover:text-[#ffaa00]'}`}
              title="Favorite"
            >
              {target.favorite ? '*' : '+'}
            </button>
            <div className="text-xs font-mono font-bold text-[#00ff41] truncate">{title}</div>
          </div>
          <div className="flex flex-wrap gap-2 mt-1 pl-6">
            <span className="text-[9px] font-mono text-[#00ff41]/35">
              {isUser ? 'USER' : target.isChannel ? 'CHANNEL' : 'GROUP'}
            </span>
            {target.username && <span className="text-[9px] font-mono text-[#00d4ff]/45">@{target.username}</span>}
            {target.memberCount > 0 && <span className="text-[9px] font-mono text-[#00ff41]/30">{target.memberCount.toLocaleString()} members</span>}
            {target.unread > 0 && <span className="text-[9px] font-mono text-[#ff6b8a]/70">{target.unread} unread</span>}
          </div>
          <div className="flex flex-wrap gap-2 mt-2 pl-6">
            <span className={`text-[9px] font-mono ${replyAll ? 'text-[#00ff41]/60' : 'text-[#ffaa00]/70'}`}>
              {replyAll ? 'REPLY ALL' : 'REPLY ONLY'}
            </span>
            {cfg.randomReply && <span className="text-[9px] font-mono text-[#ffaa00]/70">RANDOM {cfg.randomReplyPct}%</span>}
            {cfg.autoReact && <span className="text-[9px] font-mono text-[#ff6b8a]/70">REACT</span>}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <label className="hacker-toggle">
            <input type="checkbox" checked={target.autoReply} onChange={() => onToggleActive(target)} />
            <div className="hacker-toggle-slider" />
          </label>
          <button
            type="button"
            onClick={() => onForceReplyAll(target)}
            className="hacker-btn hacker-btn-cyan text-[9px] px-2 py-1"
          >
            ALL MODE
          </button>
        </div>
      </div>
    </div>
  );
}

function MediaLibrary() {
  const [media, setMedia] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    window.api.listMedia().then(res => setMedia(res.media || []));
  }, []);

  async function upload(files) {
    const list = Array.from(files || []).filter(file => file.type.startsWith('image/'));
    if (!list.length) return;
    setUploading(true);
    setError('');
    for (const file of list) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const res = await window.api.uploadMedia({ name: file.name, dataUrl });
        if (res.error) setError(res.error);
        if (res.media) setMedia(res.media);
      } catch (err) {
        setError(err.message);
      }
    }
    setUploading(false);
  }

  async function remove(id) {
    const res = await window.api.removeMedia(id);
    if (res.media) setMedia(res.media);
  }

  return (
    <div className="hacker-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] font-mono text-[#00d4ff]/50 tracking-widest">{'> MEDIA BANK'}</div>
          <div className="text-sm font-mono font-bold text-[#00d4ff]">UPLOAD IMAGE FOR FUTURE REPLIES</div>
        </div>
        <label className="hacker-btn hacker-btn-cyan cursor-pointer">
          {uploading ? 'UPLOADING...' : 'UPLOAD'}
          <input type="file" accept="image/*" multiple className="hidden" onChange={e => upload(e.target.files)} />
        </label>
      </div>

      {error && <div className="border border-[#ff0080]/30 p-2 text-[#ff0080] font-mono text-[10px]">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {media.length === 0 ? (
          <div className="text-[10px] font-mono text-[#00ff41]/30 py-4">No image uploaded yet.</div>
        ) : (
          media.slice(0, 12).map(item => (
            <div key={item.id} className="border border-[#00ff41]/10 p-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-[#00ff41]/75 truncate">{item.name}</div>
                <div className="text-[9px] font-mono text-[#00ff41]/30">{Math.ceil((item.size || 0) / 1024)} KB</div>
              </div>
              <button type="button" onClick={() => remove(item.id)} className="hacker-btn hacker-btn-danger text-[9px] px-2 py-1">
                DEL
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function Quick() {
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('favorites');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadTargets(); }, []);

  async function loadTargets() {
    setLoading(true);
    setError('');
    const res = await window.api.getTargets();
    setLoading(false);
    if (res.error) setError(res.error);
    else {
      setGroups((res.groups || []).map(x => ({ ...x, type: 'group' })));
      setUsers((res.users || []).map(x => ({ ...x, type: 'user' })));
    }
  }

  function updateTarget(id, type, patch) {
    const setter = type === 'user' ? setUsers : setGroups;
    setter(items => items.map(item => item.id === id ? { ...item, ...patch } : item));
  }

  async function toggleFavorite(target) {
    const res = await window.api.toggleFavorite({
      id: target.id,
      type: target.type,
      title: target.title || target.name,
      username: target.username,
    });
    if (res.error) setError(res.error);
    else updateTarget(target.id, target.type, { favorite: res.favorite });
  }

  async function forceReplyAll(target) {
    const cfg = await window.api.getGroupConfig(target.id);
    const next = { ...(cfg || {}), replyStandalone: true, replyMode: 'all', randomReply: false };
    await window.api.setGroupConfig(target.id, next);
    updateTarget(target.id, target.type, { config: next });
  }

  async function toggleActive(target) {
    if (target.autoReply) {
      await window.api.stopAutoReply(target.id);
      updateTarget(target.id, target.type, { autoReply: false });
      return;
    }
    await forceReplyAll(target);
    const res = await window.api.startAutoReply(target.id, target.title || target.name);
    if (res.error) {
      setError(res.error);
      return;
    }
    updateTarget(target.id, target.type, { autoReply: true });
  }

  const targets = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...groups, ...users];
    if (tab === 'favorites') list = list.filter(x => x.favorite);
    if (tab === 'groups') list = groups;
    if (tab === 'users') list = users;
    if (q) {
      list = list.filter(x => {
        const title = (x.title || x.name || '').toLowerCase();
        const username = (x.username || '').toLowerCase();
        return title.includes(q) || username.includes(q);
      });
    }
    return list.sort((a, b) => Number(b.favorite) - Number(a.favorite) || (a.title || a.name || '').localeCompare(b.title || b.name || ''));
  }, [groups, users, search, tab]);

  const favoriteCount = groups.filter(x => x.favorite).length + users.filter(x => x.favorite).length;
  const activeCount = groups.filter(x => x.autoReply).length + users.filter(x => x.autoReply).length;

  return (
    <div className="h-full overflow-y-auto relative z-10 p-6 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[10px] font-mono text-[#00ff41]/30 tracking-widest">{'> FAST ACCESS'}</div>
          <div className="text-lg font-mono font-bold text-[#00ff41] glow-text-sm">QUICK LIST</div>
        </div>
        <button onClick={loadTargets} disabled={loading} className="hacker-btn hacker-btn-cyan">
          {loading ? 'LOADING...' : 'REFRESH'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4">
        <div className="space-y-4">
          <div className="hacker-card p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search favorite, group, user, username..."
                className="hacker-input text-xs"
              />
              <div className="flex gap-2 shrink-0">
                {[
                  ['favorites', `FAV ${favoriteCount}`],
                  ['groups', `GROUPS ${groups.length}`],
                  ['users', `USERS ${users.length}`],
                  ['all', `ALL ${groups.length + users.length}`],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`hacker-btn text-[10px] px-3 py-2 ${tab === id ? 'border-[#00d4ff] text-[#00d4ff]' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="border border-[#00ff41]/10 p-3">
                <div className="text-[9px] font-mono text-[#00ff41]/35">FAVORITES</div>
                <div className="text-2xl font-mono font-bold text-[#ffaa00]">{favoriteCount}</div>
              </div>
              <div className="border border-[#00ff41]/10 p-3">
                <div className="text-[9px] font-mono text-[#00ff41]/35">ACTIVE</div>
                <div className="text-2xl font-mono font-bold text-[#00ff41]">{activeCount}</div>
              </div>
              <div className="border border-[#00ff41]/10 p-3">
                <div className="text-[9px] font-mono text-[#00ff41]/35">RESULTS</div>
                <div className="text-2xl font-mono font-bold text-[#00d4ff]">{targets.length}</div>
              </div>
            </div>
          </div>

          {error && <div className="border border-[#ff0080]/30 p-3 text-[#ff0080] font-mono text-xs">{error}</div>}

          <div className="space-y-2">
            {loading ? (
              <div className="text-center py-16 text-[#00ff41]/40 font-mono text-xs animate-pulse">LOADING TARGETS...</div>
            ) : targets.length === 0 ? (
              <div className="text-center py-16 text-[#00ff41]/30 font-mono text-xs">
                No targets here. Use + on a group/user to add favorites.
              </div>
            ) : (
              targets.map(target => (
                <TargetCard
                  key={`${target.type}-${target.id}`}
                  target={target}
                  onToggleFavorite={toggleFavorite}
                  onToggleActive={toggleActive}
                  onForceReplyAll={forceReplyAll}
                />
              ))
            )}
          </div>
        </div>

        <MediaLibrary />
      </div>
    </div>
  );
}
