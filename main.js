const { app, BrowserWindow, ipcMain, shell, dialog, clipboard, nativeImage, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const store = require('./src/main/store');
const discord = require('./src/main/discord');
const { TikTokSession } = require('./src/main/tiktok');
const overlayServer = require('./src/main/overlayServer');
const gifts = require('./src/main/gifts');
const updater = require('./src/main/updater');
const monthly = require('./src/main/monthly');
const history = require('./src/main/history');
const jar = require('./src/main/jar');
const gamePacks = require('./src/main/gamePacks');

// config.json is read from inside the app, then overridden by a config.json placed next to the .exe (if any).
const CONFIG = (() => {
  const read = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return {}; } };
  const exeDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
  return { ...read(path.join(__dirname, 'config.json')), ...read(path.join(exeDir, 'config.json')) };
})();
const DISCORD_CLIENT_ID = process.env.CREATORONE_DISCORD_CLIENT_ID || CONFIG.discordClientId;
const REDIRECT_PORT = Number(CONFIG.discordRedirectPort) || 53134;
const OVERLAY_PORT = Number(CONFIG.overlayPort) || 21213;

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
let overlay = { ok: false };
const session = new TikTokSession();
session.giftLookup = (name, coins) => gifts.find(name, coins);

const defaultSettings = { hideIdentity: false, tiktokUsername: '', eulerApiKey: '', autoConnect: false, resetTopsOnNewStream: true, overlayPrefs: {}, overlayLinks: {}, gamePrefs: {}, gameConfigs: {}, soundAlerts: null, libraryView: 'grid', librarySort: 'name' };
const getSettings = () => ({ ...defaultSettings, ...store.readJson('settings.json', {}) });

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

session.on('status', (s) => send('tiktok:status', s));
session.on('stats', (s) => send('tiktok:stats', s));
session.on('event', (e) => send('tiktok:event', e));
session.on('leaderboard', (l) => send('tiktok:leaderboard', l));
session.on('tops', (t) => send('tiktok:tops', t));

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1080,
    minHeight: 680,
    // Transparent window so the app can draw its own rounded corners (Windows 10 doesn't round them).
    transparent: true,
    backgroundColor: '#00000000',
    roundedCorners: true,
    title: 'CreatorOne',
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    frame: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.once('ready-to-show', () => win.show());
  const sendMax = () => send('win:maximized', win.isMaximized() || win.isFullScreen());
  win.on('maximize', sendMax);
  win.on('unmaximize', sendMax);
  win.on('enter-full-screen', sendMax);
  win.on('leave-full-screen', sendMax);
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));

  // Links open in the user's browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); }
  });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(async () => {
  gifts.init();
  monthly.attach(session, (m) => send('goals:update', m));
  history.attach(session, (h) => send('history:update', h));
  overlay = await overlayServer.start({ port: OVERLAY_PORT, session, findModel: gamePacks.findModel, getGifts: () => gifts.get(), getExtra: () => ({ jar: jar.snapshot(), config: { links: getSettings().overlayLinks || {}, games: getSettings().gameConfigs || {} } }) });
  jar.attach(session, (msg) => { overlay.broadcast?.(msg); send('jar:update', { total: msg.total, top: msg.top }); });
  createWindow();
  updater.init((st) => send('update:status', st));
});

app.on('window-all-closed', async () => {
  await session.disconnect();
  monthly.save();
  history.finish();
  app.quit();
});

/* ---------------- Window buttons ---------------- */
ipcMain.handle('win:minimize', () => win?.minimize());
ipcMain.handle('win:toggleMaximize', () => { if (!win) return false; win.isMaximized() ? win.unmaximize() : win.maximize(); return win.isMaximized(); });
ipcMain.handle('win:close', () => win?.close());
ipcMain.handle('win:isMaximized', () => !!win?.isMaximized());
ipcMain.handle('win:getBounds', () => win?.getBounds());
ipcMain.on('win:setBounds', (_e, b) => {
  if (!win || win.isMaximized() || !b) return;
  const [minW, minH] = win.getMinimumSize();
  win.setBounds({
    x: Math.round(b.x), y: Math.round(b.y),
    width: Math.max(minW, Math.round(b.width)), height: Math.max(minH, Math.round(b.height)),
  });
});

/* ---------------- Monthly goals ---------------- */
ipcMain.handle('goals:get', () => monthly.summary());
ipcMain.handle('goals:set', (_e, g) => monthly.setGoals(g));

/* ---------------- LIVE games (own window, add it in TikTok LIVE Studio with Window Capture) ---------------- */
const gameWindows = new Map();
ipcMain.handle('games:status', () => gamePacks.status());
ipcMain.handle('games:install', async (e, id) => {
  try { await gamePacks.install(id, (p) => { if (!e.sender.isDestroyed()) e.sender.send('games:progress', p); }); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('games:uninstall', (_e, id) => { const w = gameWindows.get(id); if (w && !w.isDestroyed()) w.close(); return gamePacks.uninstall(id); });
ipcMain.handle('game:open', (_e, { id, title, query }) => {
  if (!/^[a-z0-9-]+$/.test(id || '')) return false;
  if (!gamePacks.isInstalled(id)) return { error: 'not-installed' };
  const url = `http://127.0.0.1:${OVERLAY_PORT}/overlay/games/${id}?${new URLSearchParams(query || {}).toString()}`;
  let gw = gameWindows.get(id);
  if (gw && !gw.isDestroyed()) { gw.loadURL(url); gw.show(); gw.focus(); return true; }
  const wmode = ((getSettings().gameConfigs || {})[id] || {}).settings?.window || 'fullscreen';
  gw = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 360, fullscreen: wmode === 'fullscreen', frame: wmode !== 'borderless',
    title: `CreatorOne - ${title || id}`, backgroundColor: '#6fcfff', autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'game-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  gw.on('page-title-updated', (e) => e.preventDefault()); // keep a stable title for Window Capture
  gw.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { e.preventDefault(); gw.setFullScreen(!gw.isFullScreen()); }
  });
  gw.on('closed', () => gameWindows.delete(id));
  gw.loadURL(url);
  gameWindows.set(id, gw);
  return true;
});

// Test an event in an open game, and tell the app which games are running.
ipcMain.handle('game:test', (_e, id, evt) => { overlay.broadcast?.({ type: 'gametest', game: id, ...evt }); return gameWindows.has(id); });
ipcMain.handle('game:running', () => [...gameWindows.keys()].filter((k) => !gameWindows.get(k).isDestroyed()));
ipcMain.handle('game:close', (_e, id) => { const w = gameWindows.get(id); if (w && !w.isDestroyed()) w.close(); return true; });
ipcMain.on('gamewin:fullscreen', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!w.isFullScreen()); });
ipcMain.on('gamewin:close', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && w !== win) w.close(); });

/* ---------------- Coin Jar ---------------- */
ipcMain.handle('jar:get', () => { const j = jar.snapshot(); return { total: j.total, top: j.top, count: j.items.length }; });
ipcMain.handle('jar:reset', () => { jar.reset(); return true; });

/* ---------------- Past LIVEs ---------------- */
ipcMain.handle('history:get', () => history.get());
ipcMain.handle('history:remove', (_e, id) => history.remove(id));

/* ---------------- Updates ---------------- */
ipcMain.handle('update:get', () => updater.get());
ipcMain.handle('update:check', () => updater.check());
ipcMain.handle('update:install', () => updater.install());

/* ---------------- Gift catalogue ---------------- */
// ---- Sound Alerts ----
let soundsMod = null;
const sounds = () => (soundsMod = soundsMod || require('./src/main/sounds').create({ dir: require('path').join(app.getPath('userData'), 'sounds'), onKey: (id) => send('sounds:key', id) }));
ipcMain.handle('sounds:search', (_e, q, page) => sounds().search(q, page));
ipcMain.handle('sounds:download', (_e, url, name) => sounds().download(url, name));
ipcMain.handle('sounds:shortcuts', (_e, list) => sounds().setShortcuts(list));
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch {} });
ipcMain.handle('gifts:list', () => gifts.get().gifts.map((g) => ({ name: g.name, coins: g.coins, image: g.image })));
ipcMain.handle('gifts:info', () => ({ count: gifts.count(), fetchedAt: gifts.get().fetchedAt }));
ipcMain.handle('gifts:refresh', async () => { await gifts.refresh(true); return { count: gifts.count(), fetchedAt: gifts.get().fetchedAt }; });

/* ---------------- App ---------------- */
// ---- Report a problem: sends to the agency's Discord channel (webhook in config.json) ----
let lastReport = 0;
ipcMain.handle('report:send', async (_e, r = {}) => {
  const hook = CONFIG.reportWebhook || '';
  if (!/^https:\/\/(canary\.|ptb\.)?discord(app)?\.com\/api\/webhooks\//.test(hook)) throw new Error('Reports aren’t set up yet. Ask your agency to turn them on.');
  if (Date.now() - lastReport < 60000) throw new Error('You just sent a report. Wait a minute before sending another.');
  const text = String(r.text || '').trim().slice(0, 3500);
  if (text.length < 5) throw new Error('Tell us a bit more about the problem.');
  const auth = store.loadSecret('auth.bin') || {};
  const u = auth.user || {};
  const st = session.snapshot();
  const set = getSettings();
  const embed = {
    title: `🚩 ${String(r.kind || 'Problem').slice(0, 80)}`,
    description: text,
    color: 0xff5a67,
    fields: [
      { name: 'Discord', value: u.id ? `${u.displayName || u.username || 'User'} (<@${u.id}>)` : 'Not signed in', inline: true },
      { name: 'TikTok', value: set.tiktokUsername ? '@' + set.tiktokUsername : '—', inline: true },
      { name: 'Connection', value: `${st.status}${st.username ? ' · @' + st.username : ''}`, inline: true },
      { name: 'App', value: `CreatorOne v${app.getVersion()} · ${process.platform} ${require('os').release()}`, inline: true },
    ],
    timestamp: new Date().toISOString(),
  };
  const form = new FormData();
  const payload = { username: 'CreatorOne reports', embeds: [embed], allowed_mentions: { parse: [] } };
  if (r.screenshot && win && !win.isDestroyed()) {
    try {
      const img = await win.webContents.capturePage();
      form.append('files[0]', new Blob([img.toPNG()], { type: 'image/png' }), 'screenshot.png');
      embed.image = { url: 'attachment://screenshot.png' };
    } catch {}
  }
  form.append('payload_json', JSON.stringify(payload));
  const res = await fetch(hook, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Couldn't send the report (${res.status}). Try again in a minute.`);
  lastReport = Date.now();
  return true;
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  overlayPort: OVERLAY_PORT,
  overlayBaseUrl: CONFIG.overlayBaseUrl || '',
  reportsOn: /^https:\/\//.test(CONFIG.reportWebhook || ''),
  overlayOk: overlay.ok,
  overlayError: overlay.error || null,
  discordConfigured: !!DISCORD_CLIENT_ID && !String(DISCORD_CLIENT_ID).startsWith('PASTE_'),
  platform: process.platform,
}));

ipcMain.handle('app:openExternal', (_e, url) => {
  if (/^https?:\/\//.test(url)) shell.openExternal(url);
});
ipcMain.handle('app:copy', (_e, text) => { clipboard.writeText(String(text)); return true; });

ipcMain.handle('app:storage', async () => {
  try {
    const root = path.parse(app.getPath('home')).root;
    const s = await fs.promises.statfs(root);
    const total = s.blocks * s.bsize;
    const free = s.bavail * s.bsize;
    return { total, used: total - free, free };
  } catch { return null; }
});

/* ---------------- Auth (Discord) ---------------- */
// Only people with the CreatorOne role in the agency's Discord server can use the app.
const ROLE_GUILD = String(CONFIG.requiredGuildId || '').trim(), ROLE_ID = String(CONFIG.requiredRoleId || '').trim();
const ROLE_ON = /^\d{15,}$/.test(ROLE_GUILD) && /^\d{15,}$/.test(ROLE_ID);
const ROLE_KEY = ROLE_ON ? `${ROLE_GUILD}:${ROLE_ID}` : '';
const ROLE_MSG = {
  'not-member': 'You need to join the agency’s Discord server to use CreatorOne.',
  'no-role': 'You don’t have the CreatorOne role in the agency’s Discord server yet. Ask your agency to give it to you, then sign in again.',
  scope: 'Please sign in again so CreatorOne can check your Discord role.',
  expired: 'Your Discord login expired. Please sign in again.',
};
let authReason = '';
async function roleOk(token) {
  if (!ROLE_ON) return { ok: true };
  try { return await discord.checkRole(token, ROLE_GUILD, ROLE_ID); }
  catch (e) { return { ok: true, soft: true }; } // Discord busy / offline: don't lock people out for that
}
ipcMain.handle('auth:reason', () => { const r = authReason; authReason = ''; return r; });
ipcMain.handle('auth:get', async () => {
  const saved = store.loadSecret('auth.bin');
  if (!saved?.accessToken) return null;
  if (saved.expiresAt && saved.expiresAt < Date.now()) { store.saveSecret('auth.bin', null); return null; }
  if (ROLE_ON && saved.roleKey !== ROLE_KEY) { store.saveSecret('auth.bin', null); authReason = ROLE_MSG.scope; return null; }
  try {
    const user = await discord.fetchUser(saved.accessToken);
    const r = await roleOk(saved.accessToken);
    if (!r.ok) { store.saveSecret('auth.bin', null); authReason = ROLE_MSG[r.reason] || ROLE_MSG['no-role']; return null; }
    store.saveSecret('auth.bin', { ...saved, user });
    return user;
  } catch (e) {
    if (e.code === 401) { store.saveSecret('auth.bin', null); return null; }
    return saved.user || null; // offline: keep the last known user
  }
});

ipcMain.handle('auth:login', async () => {
  const tok = await discord.login({ clientId: DISCORD_CLIENT_ID, port: REDIRECT_PORT, scope: ROLE_ON ? 'identify guilds.members.read' : 'identify' });
  const user = await discord.fetchUser(tok.accessToken);
  if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  const r = await roleOk(tok.accessToken);
  if (!r.ok) throw new Error(ROLE_MSG[r.reason] || ROLE_MSG['no-role']);
  store.saveSecret('auth.bin', { ...tok, user, roleKey: ROLE_KEY });
  return user;
});

// Role taken away while the app is open? Sign them out (checked every 30 minutes).
setInterval(async () => {
  if (!ROLE_ON) return;
  const saved = store.loadSecret('auth.bin');
  if (!saved?.accessToken) return;
  const r = await roleOk(saved.accessToken);
  if (!r.ok) { store.saveSecret('auth.bin', null); await session.disconnect(); send('auth:revoked', ROLE_MSG[r.reason] || ROLE_MSG['no-role']); }
}, 30 * 60 * 1000);

ipcMain.handle('auth:cancel', () => discord.cancelLogin());

ipcMain.handle('auth:logout', async () => {
  store.saveSecret('auth.bin', null);
  await session.disconnect();
  return true;
});

/* ---------------- Settings ---------------- */
ipcMain.handle('settings:get', () => getSettings());
ipcMain.handle('settings:set', (_e, patch) => {
  const allowed = Object.keys(defaultSettings);
  const next = { ...getSettings() };
  for (const k of allowed) if (patch && k in patch) next[k] = patch[k];
  store.writeJson('settings.json', next);
  // Overlays already added in TikTok LIVE Studio / OBS pick up new settings straight away.
  if (patch && 'overlayLinks' in patch) overlay.broadcast?.({ type: 'config', links: next.overlayLinks });
  if (patch && 'gameConfigs' in patch) overlay.broadcast?.({ type: 'gamecfg', games: next.gameConfigs || {} });
  return next;
});

/* ---------------- TikTok LIVE ---------------- */
ipcMain.handle('tiktok:connect', async (_e, username) => {
  const s = getSettings();
  const clean = String(username || '').trim().replace(/^@/, '');
  store.writeJson('settings.json', { ...s, tiktokUsername: clean });
  return session.connect(clean, { apiKey: s.eulerApiKey || undefined, resetTops: s.resetTopsOnNewStream !== false });
});
ipcMain.handle('tiktok:disconnect', () => session.disconnect());
ipcMain.handle('tiktok:snapshot', () => ({ stats: session.snapshot(), leaderboard: session.leaderboard(), tops: session.tops }));
ipcMain.handle('tiktok:resetTops', () => { session.tops = { gift: null, streak: null }; session.emit('tops', session.tops); });
ipcMain.handle('tiktok:simulate', (_e, kind, giftName, giftCoins) => session.simulate(kind, giftName, giftCoins));
ipcMain.handle('tiktok:resetGiftCount', (_e, name) => session.resetGiftCount(name));
ipcMain.handle('tiktok:reset', () => session.reset());

/* ---------------- Games Library ---------------- */
const coversDir = () => path.join(app.getPath('userData'), 'covers');
const isUrl = (s) => /^[a-z][a-z0-9+.-]*:\/\//i.test(s || '') && !/^file:/i.test(s);

function loadGames() { return store.readJson('library.json', []); }
function saveGames(g) { store.writeJson('library.json', g); }

function decorate(g) {
  const installed = isUrl(g.target) ? true : !!g.target && fs.existsSync(g.target);
  let cover = '';
  if (g.cover) {
    const p = path.join(coversDir(), g.cover);
    if (fs.existsSync(p)) cover = pathToFileURL(p).href;
  }
  return { ...g, installed, coverUrl: cover };
}

function saveCover(srcPath) {
  if (!srcPath) return null;
  fs.mkdirSync(coversDir(), { recursive: true });
  const ext = (path.extname(srcPath) || '.png').toLowerCase();
  const name = crypto.randomBytes(8).toString('hex') + ext;
  fs.copyFileSync(srcPath, path.join(coversDir(), name));
  return name;
}

ipcMain.handle('library:list', () => loadGames().map(decorate));

ipcMain.handle('library:save', (_e, game) => {
  const games = loadGames();
  const clean = {
    name: String(game.name || '').trim().slice(0, 80) || 'Untitled game',
    target: String(game.target || '').trim(),
    group: String(game.group || '').trim().slice(0, 40),
    tags: String(game.tags || '').trim().slice(0, 120),
  };
  let entry = game.id ? games.find((g) => g.id === game.id) : null;
  if (!entry) {
    entry = { id: crypto.randomUUID(), addedAt: Date.now(), lastPlayed: null, plays: 0 };
    games.push(entry);
  }
  Object.assign(entry, clean);
  if (game.newCoverPath) {
    if (entry.cover) { try { fs.unlinkSync(path.join(coversDir(), entry.cover)); } catch {} }
    entry.cover = saveCover(game.newCoverPath);
  }
  if (game.removeCover && entry.cover) {
    try { fs.unlinkSync(path.join(coversDir(), entry.cover)); } catch {}
    entry.cover = null;
  }
  saveGames(games);
  return decorate(entry);
});

ipcMain.handle('library:remove', (_e, id) => {
  const games = loadGames();
  const g = games.find((x) => x.id === id);
  if (g?.cover) { try { fs.unlinkSync(path.join(coversDir(), g.cover)); } catch {} }
  saveGames(games.filter((x) => x.id !== id));
  return true;
});

ipcMain.handle('library:launch', async (_e, id) => {
  const games = loadGames();
  const g = games.find((x) => x.id === id);
  if (!g) throw new Error('Game not found.');
  if (isUrl(g.target)) {
    await shell.openExternal(g.target);
  } else {
    if (!fs.existsSync(g.target)) throw new Error('This game is not installed at the saved location.');
    const err = await shell.openPath(g.target);
    if (err) throw new Error(err);
  }
  g.lastPlayed = Date.now();
  g.plays = (g.plays || 0) + 1;
  saveGames(games);
  return decorate(g);
});

ipcMain.handle('library:reveal', (_e, id) => {
  const g = loadGames().find((x) => x.id === id);
  if (g && !isUrl(g.target) && fs.existsSync(g.target)) shell.showItemInFolder(g.target);
});

ipcMain.handle('dialog:pickGame', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose the game',
    properties: ['openFile'],
    filters: process.platform === 'win32'
      ? [{ name: 'Games & shortcuts', extensions: ['exe', 'lnk', 'url', 'bat'] }, { name: 'All files', extensions: ['*'] }]
      : [{ name: 'All files', extensions: ['*'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  let icon = '';
  try { icon = (await app.getFileIcon(p, { size: 'large' })).toDataURL(); } catch {}
  return { path: p, name: path.basename(p, path.extname(p)), icon };
});

ipcMain.handle('dialog:pickImage', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose cover art',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  const preview = nativeImage.createFromPath(p).resize({ width: 400 }).toDataURL();
  return { path: p, preview };
});
