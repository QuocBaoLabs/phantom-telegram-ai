const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Window
  minimize: () => ipcRenderer.invoke('win:minimize'),
  maximize: () => ipcRenderer.invoke('win:maximize'),
  close: () => ipcRenderer.invoke('win:close'),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (s) => ipcRenderer.invoke('settings:save', s),
  testAI: (cfg) => ipcRenderer.invoke('settings:test-ai', cfg),
  getModels: (cfg) => ipcRenderer.invoke('settings:get-models', cfg),

  // Auth
  checkAuth: () => ipcRenderer.invoke('tg:check-auth'),
  sendCode: (phone) => ipcRenderer.invoke('tg:send-code', phone),
  verifyCode: (code) => ipcRenderer.invoke('tg:verify-code', code),
  verifyPassword: (pass) => ipcRenderer.invoke('tg:verify-password', pass),
  logout: () => ipcRenderer.invoke('tg:logout'),

  // Groups & Users
  getGroups: () => ipcRenderer.invoke('tg:get-groups'),
  getUsers: () => ipcRenderer.invoke('tg:get-users'),
  getTargets: () => ipcRenderer.invoke('tg:get-targets'),
  getHistory: (groupId, limit) => ipcRenderer.invoke('tg:get-history', { groupId, limit }),
  analyzeHistory: (messages, groupTitle) => ipcRenderer.invoke('tg:analyze-history', { messages, groupTitle }),
  getMembers: (groupId) => ipcRenderer.invoke('tg:get-members', { groupId }),

  // Favorites
  getFavorites: () => ipcRenderer.invoke('favorites:get'),
  toggleFavorite: (target) => ipcRenderer.invoke('favorites:toggle', target),

  // Reply media library
  listMedia: () => ipcRenderer.invoke('media:list'),
  uploadMedia: (file) => ipcRenderer.invoke('media:upload', file),
  removeMedia: (id) => ipcRenderer.invoke('media:remove', id),

  // Config
  getGroupConfig: (groupId) => ipcRenderer.invoke('tg:get-config', { groupId }),
  setGroupConfig: (groupId, config) => ipcRenderer.invoke('tg:set-config', { groupId, config }),

  // Auto-reply
  startAutoReply: (groupId, groupTitle) => ipcRenderer.invoke('tg:start-auto-reply', { groupId, groupTitle }),
  stopAutoReply: (groupId) => ipcRenderer.invoke('tg:stop-auto-reply', { groupId }),
  getActiveGroups: () => ipcRenderer.invoke('tg:active-groups'),
  getStats: () => ipcRenderer.invoke('tg:stats'),

  // React
  reactMsg: (groupId, msgId, emoji) => ipcRenderer.invoke('tg:react', { groupId, msgId, emoji }),

  // Event Bot
  getEventConfig: () => ipcRenderer.invoke('event:get-config'),
  saveEventConfig: (cfg) => ipcRenderer.invoke('event:save-config', cfg),
  getEventPosts: () => ipcRenderer.invoke('event:get-posts'),
  getEventTodayCount: () => ipcRenderer.invoke('event:get-today-count'),
  eventPostNow: (category) => ipcRenderer.invoke('event:post-now', { category }),

  // Events (returns unsubscribe fn)
  onActivity: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('tg:activity', handler);
    return () => ipcRenderer.removeListener('tg:activity', handler);
  },
  onStatus: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('tg:status', handler);
    return () => ipcRenderer.removeListener('tg:status', handler);
  },
  onStats: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('tg:stats', handler);
    return () => ipcRenderer.removeListener('tg:stats', handler);
  },
});
