const { contextBridge, ipcRenderer } = require('electron');

const invoke = (ch) => (...args) => ipcRenderer.invoke(ch, ...args);
const listen = (ch) => (cb) => {
  const fn = (_e, data) => cb(data);
  ipcRenderer.on(ch, fn);
  return () => ipcRenderer.removeListener(ch, fn);
};

contextBridge.exposeInMainWorld('c1', {
  win: {
    minimize: invoke('win:minimize'),
    toggleMaximize: invoke('win:toggleMaximize'),
    close: invoke('win:close'),
    isMaximized: invoke('win:isMaximized'),
    onMaximized: listen('win:maximized'),
    getBounds: invoke('win:getBounds'),
    setBounds: (b) => ipcRenderer.send('win:setBounds', b),
  },
  update: { get: invoke('update:get'), check: invoke('update:check'), install: invoke('update:install'), onStatus: listen('update:status') },
  goals: { get: invoke('goals:get'), set: invoke('goals:set'), onUpdate: listen('goals:update') },
  history: { get: invoke('history:get'), remove: invoke('history:remove'), onUpdate: listen('history:update') },
  games: { status: invoke('games:status'), install: invoke('games:install'), uninstall: invoke('games:uninstall'), onProgress: listen('games:progress') },
  game: { open: invoke('game:open'), test: invoke('game:test'), running: invoke('game:running'), close: invoke('game:close') },
  jar: { get: invoke('jar:get'), reset: invoke('jar:reset'), onUpdate: listen('jar:update') },
  report: { send: invoke('report:send') },
  sounds: { search: invoke('sounds:search'), download: invoke('sounds:download'), shortcuts: invoke('sounds:shortcuts'), onKey: listen('sounds:key') },
  gifts: { list: invoke('gifts:list'), info: invoke('gifts:info'), refresh: invoke('gifts:refresh') },
  app: {
    info: invoke('app:info'),
    openExternal: invoke('app:openExternal'),
    copy: invoke('app:copy'),
    storage: invoke('app:storage'),
  },
  auth: {
    get: invoke('auth:get'),
    login: invoke('auth:login'),
    cancel: invoke('auth:cancel'),
    logout: invoke('auth:logout'),
    reason: invoke('auth:reason'),
    onRevoked: listen('auth:revoked'),
  },
  settings: { get: invoke('settings:get'), set: invoke('settings:set') },
  tiktok: {
    connect: invoke('tiktok:connect'),
    disconnect: invoke('tiktok:disconnect'),
    snapshot: invoke('tiktok:snapshot'),
    simulate: invoke('tiktok:simulate'),
    reset: invoke('tiktok:reset'),
    resetTops: invoke('tiktok:resetTops'),
    resetGiftCount: invoke('tiktok:resetGiftCount'),
    onTops: listen('tiktok:tops'),
    onStatus: listen('tiktok:status'),
    onStats: listen('tiktok:stats'),
    onEvent: listen('tiktok:event'),
    onLeaderboard: listen('tiktok:leaderboard'),
  },
  library: {
    list: invoke('library:list'),
    save: invoke('library:save'),
    remove: invoke('library:remove'),
    launch: invoke('library:launch'),
    reveal: invoke('library:reveal'),
    pickGame: invoke('dialog:pickGame'),
    pickImage: invoke('dialog:pickImage'),
  },
});
