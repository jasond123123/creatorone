/* CreatorOne renderer */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return n.toLocaleString();
};
const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const initials = (s) => String(s || '?').replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const ago = (t) => {
  if (!t) return 'Never';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  if (s < 86400 * 30) return Math.floor(s / 86400) + 'd ago';
  return new Date(t).toLocaleDateString();
};
const bytes = (b) => (b / 1024 ** 3).toFixed(1) + ' GB';

function avatarHtml(user, cls = 'av') {
  if (user?.avatar) return `<img class="${cls}" src="${esc(user.avatar)}" alt="" referrerpolicy="no-referrer" data-fallback="${esc(initials(user.name))}">`;
  const h = hue(user?.name || '');
  return `<div class="${cls}" style="background:linear-gradient(135deg,hsl(${h} 70% 55%),hsl(${(h + 50) % 360} 70% 45%))">${esc(initials(user?.name))}</div>`;
}

// Broken avatar images fall back to initials.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.dataset.fallback) return;
  const d = document.createElement('div');
  d.className = img.className;
  d.textContent = img.dataset.fallback;
  d.style.background = 'linear-gradient(135deg,#7c5cff,#3d8bff)';
  img.replaceWith(d);
}, true);

function toast(msg, err = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
}

const state = {
  user: null,
  info: {},
  settings: {},
  live: { status: 'disconnected', username: '' },
  stats: {},
  leaderboard: [],
  feed: [],
  feedFilter: 'all',
  games: [],
  libSort: 'name',
  libView: 'grid',
  libFilter: '',
};

/* ================= Boot / auth ================= */
async function boot() {
  hydrateIcons();
  state.info = await c1.app.info();
  state.settings = await c1.settings.get();
  setTimeout(() => window.soundsReady?.(), 0);
  $('#app-ver').textContent = 'v' + state.info.version;
  $('#about-text').textContent = `CreatorOne v${state.info.version}`;
  if (!state.info.discordConfigured) {
    showLoginError('Discord login isn’t set up yet. The app owner needs to add a Discord Client ID to config.json.');
  }
  let user = null;
  try { user = await c1.auth.get(); } catch {}
  const bootEl = $('#boot');
  setTimeout(() => { bootEl.classList.add('out'); setTimeout(() => bootEl.remove(), 400); }, 500);
  if (user) enterApp(user); else { showLogin(); try { const why = await c1.auth.reason(); if (why) showLoginError(why); } catch {} }
}

function showLogin() {
  $('#shell').classList.add('hidden');
  $('#login').classList.remove('hidden');
}

function showLoginError(msg) {
  const e = $('#login-error');
  e.textContent = msg;
  e.classList.toggle('hidden', !msg);
}

$('#btn-discord').addEventListener('click', async () => {
  showLoginError('');
  $('#btn-discord').disabled = true;
  $('#login-wait').classList.remove('hidden');
  try {
    const user = await c1.auth.login();
    enterApp(user);
  } catch (e) {
    const msg = String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    if (!/cancel|closed/i.test(msg)) showLoginError(msg);
  } finally {
    $('#btn-discord').disabled = false;
    $('#login-wait').classList.add('hidden');
  }
});
$('#btn-login-cancel').addEventListener('click', () => c1.auth.cancel());

c1.auth.onRevoked((msg) => { state.user = null; $('#user-chip').classList.remove('open'); showLogin(); showLoginError(msg); });
async function logout() {
  await c1.auth.logout();
  state.user = null;
  $('#user-chip').classList.remove('open');
  showLogin();
  toast('Logged out');
}
$('#btn-logout').addEventListener('click', logout);
$('#btn-logout-2').addEventListener('click', logout);

// "Hide my name and picture" (Settings): shows User + a black picture everywhere in the app.
const BLACK_PFP = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#000"/></svg>');
function applyIdentity() {
  const user = state.user;
  if (!user) return;
  const hide = !!state.settings.hideIdentity;
  const name = hide ? 'User' : user.displayName;
  for (const img of [$('#user-avatar'), $('#set-avatar')]) {
    img.onerror = () => { img.onerror = null; img.src = 'icon.png'; };
    img.src = hide ? BLACK_PFP : (user.avatar || 'icon.png');
  }
  $('#user-name').textContent = name;
  $('#set-name').textContent = name;
  $('#set-handle').textContent = hide ? 'Hidden · Discord' : '@' + user.username + ' \u00b7 Discord';
  const h = new Date().getHours();
  $('#home-hello').textContent = `${h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}${hide ? '' : ', ' + user.displayName}`;
  $('#set-hide-id').checked = hide;
}

function enterApp(user) {
  state.user = user;
  $('#login').classList.add('hidden');
  $('#shell').classList.remove('hidden');
  applyIdentity();
  $('#home-date').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  fillSettings();
  $$('[data-connect-form] input').forEach((i) => { if (!i.value) i.value = state.settings.tiktokUsername || ''; });
  state.libSort = state.settings.librarySort || 'name';
  state.libView = state.settings.libraryView || 'grid';
  $('#lib-sort').value = state.libSort;
  loadLibrary();
  renderOverlays();
  syncLinks();
  pollGifts();
  loadGiftList();
  c1.tiktok.snapshot().then(({ stats, leaderboard }) => {
    state.stats = stats; state.leaderboard = leaderboard;
    state.live = { status: stats.status, username: stats.username };
    renderLive();
    if (state.settings.autoConnect && state.settings.tiktokUsername && stats.status === 'disconnected') connectTikTok(state.settings.tiktokUsername, true);
  });
}

/* ================= Navigation ================= */
const titles = { home: 'Home', live: 'LIVE Dashboard', overlays: 'Overlays', library: 'Library', tutorials: 'Tutorials', settings: 'Settings' };
function go(page) {
  $$('.page').forEach((p) => p.classList.toggle('active', p.dataset.page === page));
  $$('.rail-btn').forEach((b) => b.classList.toggle('active', b.dataset.nav === page));
  $('#user-chip').classList.remove('open');
  if (page === 'library') refreshStorage();
  if (page === 'tutorials') showTutList();
  if (page === 'sounds') window.soundsReady?.(true);
}
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) { go(nav.dataset.nav); return; }
  const ext = e.target.closest('[data-ext]');
  if (ext) { e.preventDefault(); c1.app.openExternal(ext.dataset.ext); }
});
$('#user-chip').addEventListener('click', (e) => {
  if (e.target.closest('.menu')) return;
  $('#user-chip').classList.toggle('open');
});
document.addEventListener('mousedown', (e) => {
  if (!e.target.closest('#user-chip')) $('#user-chip').classList.remove('open');
  if (!e.target.closest('.game-menu') && !e.target.closest('.more')) closeGameMenu();
});
$('#live-pill').addEventListener('click', () => go('live'));

/* ================= TikTok LIVE ================= */
const STAT_DEFS = [
  { k: 'viewers', label: 'Viewers', icon: 'eye', c: '#3d8bff' },
  { k: 'likes', label: 'Likes', icon: 'heart', c: '#ff4f9a' },
  { k: 'coins', label: 'Coins', icon: 'coin', c: '#ffb547' },
  { k: 'gifts', label: 'Gifts', icon: 'gift', c: '#7c5cff' },
  { k: 'follows', label: 'New follows', icon: 'userplus', c: '#00e0c6' },
  { k: 'shares', label: 'Shares', icon: 'share', c: '#2fe39a' },
];
const lastVals = {};
function statTiles(keys) {
  return STAT_DEFS.filter((d) => keys.includes(d.k)).map((d) => `
    <div class="stat" style="--c:${d.c}">
      <div class="stat-top"><i>${icon(d.icon)}</i>${d.label}</div>
      <div class="stat-val" data-stat="${d.k}">${fmt(state.stats[d.k])}</div>
    </div>`).join('');
}
function updateStatValues() {
  $$('[data-stat]').forEach((el) => {
    const k = el.dataset.stat;
    const v = fmt(state.stats[k]);
    if (el.textContent !== v) {
      el.textContent = v;
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    }
  });
}

function renderLive() {
  updateStatValues();
  renderStatus();
  renderLeaders();
  renderFeed();
}

const TT_LOGO = '<img class="tt" src="tiktok-logo.png" alt="TikTok">';
function renderStatus() {
  const s = state.live.status;
  const pill = $('#live-pill');
  pill.classList.toggle('on', s === 'connected');
  pill.classList.toggle('wait', s === 'connecting');
  pill.classList.toggle('off', s === 'disconnected');
  $('#live-pill-text').textContent = s === 'connected' ? `LIVE · @${state.live.username}` : s === 'connecting' ? 'Connecting…' : 'Not connected';
  $$('[data-connect-btn]').forEach((b) => {
    b.disabled = s === 'connecting';
    b.textContent = s === 'connected' ? 'Disconnect' : s === 'connecting' ? 'Connecting…' : 'Connect';
    b.classList.toggle('stop', s === 'connected');
  });
  $$('[data-connect-form] input').forEach((i) => { i.disabled = s !== 'disconnected'; });
  $('#lb-mini').classList.toggle('hidden', s !== 'connected');
  const av = $('#lb-avatar');
  av.classList.toggle('on', s === 'connected');
  if (s === 'connected') {
    av.innerHTML = state.live.avatar ? `<img src="${esc(state.live.avatar)}" referrerpolicy="no-referrer" alt="">` : TT_LOGO;
    $('#lb-title').textContent = '@' + state.live.username;
    $('#lb-sub').textContent = state.live.title || 'Connected to your LIVE';
  } else {
    av.innerHTML = TT_LOGO;
    $('#lb-title').textContent = s === 'connecting' ? 'Connecting to @' + state.live.username + '…' : 'Not connected';
    $('#lb-sub').textContent = s === 'connecting' ? (state.live.detail || 'Looking for your LIVE…') : 'Enter your @username and connect while you’re LIVE';
  }
}

function setConnectMsg(msg, kind = '') {
  $$('[data-connect-msg]').forEach((m) => { m.textContent = msg || ''; m.className = 'connect-msg ' + kind; });
}

async function connectTikTok(username, quiet = false) {
  setConnectMsg('');
  try {
    await c1.tiktok.connect(username);
    setConnectMsg('');
    toast(`Connected to @${state.live.username}'s LIVE`);
  } catch (e) {
    const msg = String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    setConnectMsg(msg, 'err');
    if (!quiet) toast(msg, true);
  }
}

$$('[data-connect-form]').forEach((form) => {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.live.status === 'connected') { c1.tiktok.disconnect(); return; }
    const u = form.username.value.trim().replace(/^@/, '');
    if (!u) { setConnectMsg('Type your TikTok @username first.', 'err'); return; }
    $$('[data-connect-form] input').forEach((i) => { i.value = u; });
    state.settings.tiktokUsername = u;
    $('#set-username').value = u;
    connectTikTok(u);
  });
});

c1.tiktok.onStatus((s) => {
  state.live = { ...state.live, detail: '', ...s };
  renderStatus();
  if (s.status === 'disconnected' && s.reason) setConnectMsg(s.reason, 'err');
});
c1.tiktok.onStats((s) => { state.stats = s; updateStatValues(); });
c1.tiktok.onLeaderboard((l) => { state.leaderboard = l; renderLeaders(); });
c1.tiktok.onEvent((e) => {
  if (e.type === 'gift-streak' || e.type === 'join' || (e.type === 'like' && e.count < 5)) return;
  e.at = Date.now();
  state.feed.unshift(e);
  if (state.feed.length > 200) state.feed.length = 200;
  renderFeed();
});

$$('[data-sim]').forEach((b) => b.addEventListener('click', () => c1.tiktok.simulate(b.dataset.sim)));
$('#btn-reset').addEventListener('click', async () => {
  await c1.tiktok.reset();
  state.feed = [];
  renderFeed();
  toast('Stats reset');
});
$('#feed-filter').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  state.feedFilter = b.dataset.f;
  $$('#feed-filter .chip').forEach((c) => c.classList.toggle('active', c === b));
  renderFeed();
});

function evRow(e) {
  const who = `<div class="who">${esc(e.user?.name)}</div>`;
  switch (e.type) {
    case 'gift': {
      const big = e.coins >= 100;
      return `<div class="ev gift ${big ? 'big' : ''}">${avatarHtml(e.user)}<div class="body">${who}<div class="what">sent ${e.count > 1 ? e.count + '× ' : ''}${esc(e.gift.name)}</div></div>
        ${e.gift.image ? `<img class="gimg" src="${esc(e.gift.image)}" referrerpolicy="no-referrer" alt="">` : ''}<span class="tag coin-tag">${icon('coin', 14)}${fmt(e.coins)}</span></div>`;
    }
    case 'chat':
      return `<div class="ev">${avatarHtml(e.user)}<div class="body">${who}<div class="what">${esc(e.text)}</div></div></div>`;
    case 'follow':
      return `<div class="ev">${avatarHtml(e.user)}<div class="body">${who}<div class="what">followed you</div></div><span class="tag">Follow</span></div>`;
    case 'share':
      return `<div class="ev">${avatarHtml(e.user)}<div class="body">${who}<div class="what">shared the LIVE</div></div><span class="tag">Share</span></div>`;
    case 'like':
      return `<div class="ev">${avatarHtml(e.user)}<div class="body">${who}<div class="what">tapped ${e.count} likes</div></div><span class="tag">Likes</span></div>`;
    default: return '';
  }
}

let feedRaf = 0;
function renderFeed() {
  cancelAnimationFrame(feedRaf);
  feedRaf = requestAnimationFrame(() => {
    const f = state.feedFilter;
    const items = state.feed.filter((e) => f === 'all' || e.type === f || (f === 'social' && (e.type === 'follow' || e.type === 'share'))).slice(0, 80);
    $('#feed').innerHTML = items.length ? items.map(evRow).join('') :
      `<div class="feed-empty"><i>${icon('radio', 26)}</i><div>${state.live.status === 'connected' ? 'Waiting for activity…' : 'Connect to your LIVE to see gifts, chat and follows here.'}</div></div>`;
  });
}

function renderLeaders() {
  const l = state.leaderboard;
  $('#leaders').innerHTML = l.length ? l.map((g, i) => `
    <li class="leader"><span class="rk">${i + 1}</span>${avatarHtml(g.user)}<span class="nm">${esc(g.user.name)}</span>
    <span class="cn">${icon('coin', 15)}${fmt(g.coins)}</span></li>`).join('')
    : `<div class="empty-mini">No gifts yet this session</div>`;
}

/* ================= Overlays ================= */
// Settings window fields for Top Gift / Top Streak (keys match what top.js reads from the link)
function topSettings(isGift) {
  const custom = (v) => v.theme === 'custom';
  return [
    { h: 'Colours', icon: 'layers' },
    { k: 'theme', label: 'Colour theme', type: 'seg', v: 'gift', options: [['gift', 'Match gift'], ['custom', 'Custom']], hint: 'Match gift paints the title, number, glow ring and rays in the colours of the gift that was sent.' },
    { k: 'rcolor', label: 'Ring & rays colour', type: 'color', v: '#7c5cff', show: custom },
    { k: 'tcolor', label: 'Title colour', type: 'color', v: '#f2f3ff', show: custom },
    { k: 'ccolor', label: isGift ? 'Coins colour' : 'Count colour', type: 'color', v: '#ffcf4d', show: custom },
    { k: 'ncolor', label: 'Username colour', type: 'color', v: '#ffffff' },
    { h: 'Picture', icon: 'image' },
    { k: 'gift', label: 'Show picture', type: 'check', v: '1' },
    { k: 'swap', label: 'Swap picture every', type: 'range', min: 0, max: 10, unit: 's', v: '3', zero: 'Off', hint: 'Switches between the viewer\'s profile picture and their gift. 0 = gift only.' },
    { k: 'gop', label: 'Picture opacity', type: 'range', min: 0, max: 100, unit: '%', v: '100' },
    { h: 'Text', icon: 'edit' },
    { k: 'font', label: 'Font', type: 'font', v: 'Fredoka', options: ['Fredoka', 'Rubik', 'Sora', 'Luckiest Guy', 'Exo 2', 'Inter', 'Arial', 'Impact', 'Verdana', 'Trebuchet MS', 'Georgia', 'Comic Sans MS', 'Courier New'] },
    { k: 'fsize', label: 'Font size', type: 'range', min: 20, max: 100, v: '50' },
    { k: 'lh', label: 'Line spacing', type: 'range', min: 0, max: 100, v: '50' },
    { k: 'ls', label: 'Letter spacing', type: 'range', min: 0, max: 100, v: '50' },
    { h: 'Title', icon: 'flag' },
    { k: 'title' },
    { k: 'tsize', label: 'Title size', type: 'range', min: 10, max: 200, unit: 'px', v: '66' },
    { h: 'Username', icon: 'users' },
    { k: 'nsize', label: 'Username size', type: 'range', min: 10, max: 200, unit: 'px', v: '104' },
    { h: isGift ? 'Coins' : 'Streak count', icon: isGift ? 'coin' : 'trophy' },
    { k: 'coins', label: isGift ? 'Show gift coins' : 'Show streak count', type: 'check', v: '1' },
    ...(isGift ? [{ k: 'coinpos', label: 'Coin icon', type: 'seg', v: 'after', options: [['before', 'Before number'], ['after', 'After number']] }] : []),
    { k: 'shine', label: 'Shine effect', type: 'check', v: '1' },
    { k: 'csize', label: isGift ? 'Coins size' : 'Count size', type: 'range', min: 10, max: 200, unit: 'px', v: '94' },
    ...(isGift ? [{ k: 'alias', label: 'Coins alias', type: 'text', v: '', ph: 'e.g. Coins' }] : []),
    { h: 'Position', icon: 'grid' },
    { k: 'ty', label: 'Title offset', type: 'range', min: -300, max: 300, unit: 'px', v: '0' },
    { k: 'gy', label: 'Picture offset', type: 'range', min: -300, max: 300, unit: 'px', v: '0' },
    { k: 'ny', label: 'Username offset', type: 'range', min: -300, max: 300, unit: 'px', v: '0' },
    { k: 'cy', label: isGift ? 'Coins offset' : 'Count offset', type: 'range', min: -300, max: 300, unit: 'px', v: '0' },
    { h: 'Border', icon: 'eye' },
    { k: 'border', label: 'Font border', type: 'check', v: '1' },
    { k: 'bcolor', label: 'Border colour', type: 'color', v: '#080a18' },
    { h: 'Effects', icon: 'heart' },
    { k: 'tfx', label: 'Title effect', type: 'select', v: 'none', options: [['none', 'None'], ['glow', 'Glow'], ['shadow', 'Shadow'], ['rainbow', 'Rainbow'], ['gradient', 'Gradient']] },
    { k: 'twave', label: 'Title wave animation', type: 'check', v: '0' },
    { k: 'nfx', label: 'Username effect', type: 'select', v: 'none', options: [['none', 'None'], ['glow', 'Glow'], ['shadow', 'Shadow'], ['rainbow', 'Rainbow'], ['gradient', 'Gradient']] },
    { k: 'nwave', label: 'Username wave animation', type: 'check', v: '0' },
    { h: 'Size', icon: 'target' },
    { k: 'zoom' },
  ];
}
const FX_OPTS = [['none', 'None'], ['glow', 'Glow'], ['shadow', 'Shadow'], ['rainbow', 'Rainbow'], ['gradient', 'Gradient']];
function counterSettings() {
  return [
    { h: 'Text' },
    { k: 'font', label: 'Font', type: 'select', v: 'Sora', options: ['Sora', 'Luckiest Guy', 'Fredoka', 'Rubik', 'Exo 2', 'Inter', 'Arial', 'Impact', 'Verdana', 'Trebuchet MS', 'Georgia', 'Comic Sans MS', 'Courier New'] },
    { k: 'fsize', label: 'Font size', type: 'range', min: 20, max: 100, v: '50' },
    { k: 'lh', label: 'Line spacing', type: 'range', min: 0, max: 100, v: '50' },
    { k: 'ls', label: 'Letter spacing', type: 'range', min: 0, max: 100, v: '50' },
    { k: 'tcolor', label: 'Title colour', type: 'color', v: '#f2f3ff' },
    { k: 'ccolor', label: 'Counter colour', type: 'color', v: '#ffcf4d' },
    { h: 'Position' },
    { k: 'gy', label: 'Gift offset', type: 'range', min: -300, max: 300, unit: 'px', v: '0' },
    { k: 'ty', label: 'Title offset', type: 'range', min: -300, max: 300, unit: 'px', v: '0' },
    { k: 'cy', label: 'Counter offset', type: 'range', min: -300, max: 300, unit: 'px', v: '0' },
    { h: 'Border & gift image' },
    { k: 'border', label: 'Font border', type: 'check', v: '1' },
    { k: 'bcolor', label: 'Border colour', type: 'color', v: '#080a18' },
    { k: 'gift', label: 'Gift image visible', type: 'check', v: '1' },
    { k: 'gop', label: 'Gift image opacity', type: 'range', min: 0, max: 100, unit: '%', v: '100' },
    { h: 'Text effects' },
    { k: 'tfx', label: 'Title effect', type: 'select', v: 'none', options: FX_OPTS },
    { k: 'twave', label: 'Title wave animation', type: 'check', v: '0' },
    { k: 'nfx', label: 'Counter effect', type: 'select', v: 'none', options: FX_OPTS },
    { k: 'nwave', label: 'Counter wave animation', type: 'check', v: '0' },
    { k: 'glow', label: 'Counter glow effect', type: 'check', v: '0' },
    { h: 'Size' },
    { k: 'zoom', label: 'Size', type: 'range', min: 10, max: 200, unit: '%', v: '100' },
  ];
}
function jarSettings() {
  return [
    { h: 'Text' },
    { k: 'font', label: 'Font', type: 'select', v: 'Inter', options: ['Inter', 'Sora', 'Exo 2', 'Luckiest Guy', 'Fredoka', 'Rubik', 'Arial', 'Impact', 'Verdana', 'Trebuchet MS', 'Georgia', 'Comic Sans MS', 'Courier New'] },
    { k: 'fsize', label: 'Font size', type: 'range', min: 20, max: 100, v: '50' },
    { k: 'lh', label: 'Line spacing', type: 'range', min: 0, max: 100, v: '50' },
    { k: 'ls', label: 'Letter spacing', type: 'range', min: 0, max: 100, v: '50' },
    { h: 'Position' },
    { k: 'x', label: 'X offset', type: 'range', min: -600, max: 600, unit: 'px', v: '0' },
    { k: 'y', label: 'Y offset', type: 'range', min: -600, max: 600, unit: 'px', v: '0' },
    { k: 'scale', label: 'Scale factor', type: 'select', v: '1', options: [['0.4', '0.4×'], ['0.5', '0.5×'], ['0.6', '0.6×'], ['0.7', '0.7×'], ['0.8', '0.8×'], ['0.9', '0.9×'], ['1', '1×'], ['1.2', '1.2×'], ['1.5', '1.5×'], ['2', '2×']] },
    { k: 'gscale', label: 'Gift scale factor', type: 'select', v: '1', options: [['0.5', '0.5×'], ['0.75', '0.75×'], ['1', '1×'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×']] },
    { h: 'Alert' },
    { k: 'alert', label: 'Show alert', type: 'check', v: '1' },
    { k: 'adur', label: 'Alert duration', type: 'range', min: 1, max: 20, unit: ' s', v: '5' },
    { h: 'Leaderboard' },
    { k: 'lb', label: 'Show leaderboard', type: 'check', v: '1' },
    { k: 'lbn', label: 'Show top', type: 'range', min: 1, max: 10, v: '3' },
    { k: 'total', label: 'Show total coins', type: 'check', v: '1' },
  ];
}
function topOpts(title, isGift) {
  const base = [{ k: 'title', label: 'Title', v: title }, { k: 'zoom', label: 'Size %', v: '60', type: 'number' }];
  return [...base, ...topSettings(isGift).filter((f) => f.k && f.label).map((f) => ({ ...f, hidden: true }))];
}
const OVERLAYS = [
  { id: 'counter', key: 'counter1', kind: 'counter', name: 'Gift Counter 1', icon: 'target', desc: 'Counts one gift this LIVE, with a goal if you want one.',
    defaults: { gift: 'Rose', coins: 1, goal: 50, title: 'Rose Goal' }, opts: [], settings: counterSettings() },
  { id: 'counter', key: 'counter2', kind: 'counter', name: 'Gift Counter 2', icon: 'target', desc: 'Counts one gift this LIVE, with a goal if you want one.',
    defaults: { gift: 'Galaxy', coins: 1000, goal: 0, title: 'Galaxies' }, opts: [], settings: counterSettings() },
  { id: 'coinjar', name: 'Coin Jar', icon: 'gift', desc: 'Gifts drop into a jar and pile up as your viewers send them.',
    opts: jarSettings().filter((f) => f.k).map((f) => ({ ...f, hidden: true })), settings: jarSettings(), actions: true, tall: true },
  { id: 'topgift', name: 'Top Gift', icon: 'gift', desc: 'The viewer who sent the biggest gift.',
    opts: topOpts('Top Gift', true), settings: topSettings(true) },
  { id: 'topstreak', name: 'Top Streak', icon: 'trophy', desc: 'The viewer with the longest gift combo streak.',
    opts: topOpts('Top Streak', false), settings: topSettings(false) },
  { id: 'leaderboard', name: 'Gift Leaderboard', icon: 'trophy', desc: 'Top gifters ranked by coins, updates live.',
    opts: [{ k: 'title', label: 'Title', v: 'Top Gifters' }, { k: 'limit', label: 'Show top', v: '5', type: 'number' }] },
  { id: 'alerts', name: 'Gift Alerts', icon: 'bell', desc: 'Pop-up alert for every gift and new follower.',
    opts: [{ k: 'min', label: 'Min coins', v: '1', type: 'number' }, { k: 'follows', label: 'Follow alerts (1/0)', v: '1', type: 'number' }] },
  { id: 'chat', name: 'Live Chat', icon: 'chat', desc: 'Your LIVE chat as a clean on-screen box.',
    opts: [{ k: 'max', label: 'Messages', v: '8', type: 'number' }] },
  { id: 'goal', key: 'likegoal', kind: 'goal', metric: 'likes', name: 'Like Goal', icon: 'heart', desc: 'Progress towards a like target for this LIVE.',
    defaults: { goal: 10000, title: 'LIKE GOAL' }, opts: [] },
  { id: 'goal', key: 'coingoal', kind: 'goal', metric: 'coins', name: 'Coin Goal', icon: 'coin', desc: 'Progress towards a coin target for this LIVE.',
    defaults: { goal: 1000, title: 'COIN GOAL' }, opts: [] },
  { id: 'followers', key: 'followers', kind: 'followers', name: 'Follower Count', icon: 'users', desc: 'Your total TikTok followers, live, with a follower goal.', opts: [] },
];
const ovLocalBase = () => `http://127.0.0.1:${state.info.overlayPort}/overlay/`;
const ovBase = () => state.info.overlayBaseUrl || ovLocalBase();
/* ---- Goal overlays (Like Goal / Coin Goal) ---- */
const GOAL_STYLES = 5;
const CUSTOM_DEFAULTS = {
  font: 'Sora', size: 22, color: '#ffffff', bg: '#0c0e1e', bgAlpha: 78,
  fill1: '', fill2: '', track: '#ffffff', trackAlpha: 12, pctc: '#ffffff',
  showTitle: true, showBar: true, showPct: true, para: false,
};
const METRIC_FILL = { likes: ['#ff4f9a', '#b45cff'], coins: ['#ffcf4d', '#ff8a3d'] };
function goalPrefs(o) {
  const all = state.settings.overlayPrefs || {};
  const p = all[o.key] || {};
  return { goal: o.defaults.goal, title: o.defaults.title, when: 'increase', step: o.defaults.goal, style: 1, ...p, custom: { ...CUSTOM_DEFAULTS, fill1: METRIC_FILL[o.metric][0], fill2: METRIC_FILL[o.metric][1], ...(p.custom || {}) } };
}
let prefsTimer = 0;
function saveGoalPrefs(o, prefs) {
  state.settings.overlayPrefs = { ...(state.settings.overlayPrefs || {}), [o.key]: prefs };
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(() => c1.settings.set({ overlayPrefs: state.settings.overlayPrefs }), 400);
  syncLinks();
}
const hexA = (hex, a) => hex + Math.round(Math.max(0, Math.min(100, a)) * 2.55).toString(16).padStart(2, '0');
function goalUrl(o, local = false) {
  const p = goalPrefs(o), c = p.custom, d = CUSTOM_DEFAULTS;
  const q = new URLSearchParams({ metric: o.metric, goal: p.goal, title: p.title });
  if (p.when === 'stay') q.set('when', 'stay'); else if (Number(p.step) !== Number(p.goal)) q.set('step', p.step);
  if (p.style !== 1) q.set('style', p.style);
  if (c.font !== d.font) q.set('font', c.font);
  if (Number(c.size) !== d.size) q.set('size', c.size);
  if (c.color !== d.color) q.set('color', c.color);
  if (c.bg !== d.bg || Number(c.bgAlpha) !== d.bgAlpha) q.set('bg', hexA(c.bg, c.bgAlpha));
  if (c.fill1 !== METRIC_FILL[o.metric][0] || c.fill2 !== METRIC_FILL[o.metric][1]) { q.set('fill1', c.fill1); q.set('fill2', c.fill2); }
  if (c.track !== d.track || Number(c.trackAlpha) !== d.trackAlpha) q.set('track', hexA(c.track, c.trackAlpha));
  if (c.pctc !== d.pctc) q.set('pctc', c.pctc);
  if (!c.showTitle) q.set('showTitle', '0');
  if (!c.showBar) q.set('showBar', '0');
  if (!c.showPct) q.set('showPct', '0');
  if (c.para) q.set('para', '1');
  if (!local) q.set('k', ovKey(o));
  if (!local && state.info.overlayBaseUrl && Number(state.info.overlayPort) !== 21213) q.set('port', state.info.overlayPort);
  return (local ? ovLocalBase() : ovBase()) + o.id + '?' + q.toString();
}
function goalCardHtml(o) {
  const p = goalPrefs(o);
  return `
    <div class="card glass ov-card goal-card" data-ov="${o.key}" data-kind="goal">
      <div class="ov-prev">
        <iframe src="${withPreview(goalUrl(o, true))}" tabindex="-1"></iframe>
        <button class="style-nav prev" data-style="-1" title="Previous style">${icon('chev')}</button>
        <button class="style-nav next" data-style="1" title="Next style">${icon('chev')}</button>
        <div class="style-label">Style ${p.style}/${GOAL_STYLES}</div>
      </div>
      <div class="ov-body">
        <div class="ov-title"><i>${icon(o.icon)}</i><div><h3>${o.name}</h3><div class="muted tiny">${o.desc}</div></div></div>
        <div class="ov-opts goal-opts">
          <label>Goal<input data-g="goal" value="${esc(p.goal)}" inputmode="numeric"></label>
          <label>Title<input data-g="title" value="${esc(p.title)}"></label>
          <label>When reached<select class="select" data-g="when">
            <option value="increase" ${p.when === 'increase' ? 'selected' : ''}>Increase goal</option>
            <option value="stay" ${p.when === 'stay' ? 'selected' : ''}>Stay at goal</option></select></label>
          <label class="${p.when === 'stay' ? 'hidden' : ''}" data-step-wrap>Increase by<input data-g="step" value="${esc(p.step)}" inputmode="numeric"></label>
        </div>
        <div class="url-row">
          <input readonly data-url value="${goalUrl(o)}">
          <button class="icon-btn" data-copy title="Copy link">${icon('copy')}</button>
          <button class="icon-btn" data-settings title="Settings">${icon('settings')}</button>
        </div>
        <div class="ov-actions">
          <button class="btn btn-ghost btn-sm" data-g-test>${icon('play')}Test</button>
          <button class="btn btn-ghost btn-sm" data-g-custom>${icon('settings')}Customize</button>
        </div>
      </div>
    </div>`;
}
function refreshGoalCard(card, o, reloadPreview = true) {
  card.querySelector('[data-url]').value = goalUrl(o);
  card.querySelector('.style-label').textContent = `Style ${goalPrefs(o).style}/${GOAL_STYLES}`;
  if (reloadPreview) { clearTimeout(card._t); card._t = setTimeout(() => { card.querySelector('iframe').src = withPreview(goalUrl(o, true)); }, 300); }
}

/* ---- Overlay Settings window (Top Gift / Top Streak and the simple overlays) ---- */
const ovsModal = document.createElement('div');
ovsModal.className = 'modal-back hidden';
document.body.appendChild(ovsModal);
let ovsTarget = null;
function ovsFields(o) {
  const list = o.settings ? o.settings.map((f) => (f.k && !f.label ? { ...o.opts.find((p) => p.k === f.k), hidden: false } : f))
    : o.opts.filter((p) => !p.hidden).map((p) => ({ ...p, type: p.type === 'number' ? 'number' : 'text' }));
  // Size as a slider rather than a number box
  return list.map((f) => (f.k === 'zoom' && f.type === 'number' ? { ...f, label: 'Size', type: 'range', min: 10, max: 200, unit: '%' }
    : f.k === 'font' && f.type === 'select' ? { ...f, type: 'font' } : f));
}
const TOP_IDS = ['topgift', 'topstreak'];
const OVS_ICONS = [[/text eff|effect/i, 'heart'], [/text|font/i, 'edit'], [/position/i, 'grid'], [/border|image|picture/i, 'image'], [/size/i, 'target'], [/colou?r/i, 'layers'], [/coin/i, 'coin'], [/title/i, 'flag'], [/jar/i, 'gift'], [/sound/i, 'volume']];
const ovsIsLive = (o) => TOP_IDS.includes(o.id); // these overlays take setting changes without reloading
// Settings split into sections: [{ h, icon, fields: [...] }]
function ovsSections(o) {
  const out = [];
  for (const f of ovsFields(o)) {
    if (f.h) out.push({ h: f.h, icon: f.icon || OVS_ICONS.find(([re]) => re.test(f.h))?.[1] || 'settings', fields: [] });
    else { if (!out.length) out.push({ h: 'Settings', icon: 'settings', fields: [] }); out[out.length - 1].fields.push(f); }
  }
  return out.filter((sct) => sct.fields.length);
}
const ovsPct = (f, v) => ((Number(v) - f.min) / ((f.max - f.min) || 1)) * 100;
const ovsOut = (f, v) => (f.zero && Number(v) === 0 ? f.zero : v + (f.unit || ''));
function ovsFieldHtml(f, v, def) {
  const changed = def !== undefined && String(v ?? '') !== String(def ?? '');
  const reset = `<button type="button" class="ovs-reset" data-ovs-reset1="${f.k}" title="Back to default">${icon('refresh', 13)}</button>`;
  const head = `<div class="ovs-lab"><span>${esc(f.label)}</span>${reset}</div>`;
  const hint = f.hint ? `<div class="ovs-hint">${esc(f.hint)}</div>` : '';
  let ctl;
  if (f.type === 'select') ctl = `<select class="select" data-ovs="${f.k}">${f.options.map((op) => { const [val, txt] = Array.isArray(op) ? op : [op, op]; return `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(txt)}</option>`; }).join('')}</select>`;
  else if (f.type === 'seg') ctl = `<div class="ovs-seg" style="--n:${f.options.length};--i:${Math.max(0, f.options.findIndex((op) => String(op[0]) === String(v)))}"><i class="ovs-seg-hl"></i>${f.options.map(([val, txt]) => `<button type="button" data-ovs-seg="${f.k}" data-v="${esc(val)}" class="${String(v) === String(val) ? 'on' : ''}">${esc(txt)}</button>`).join('')}</div>`;
  else if (f.type === 'font') ctl = `<div class="ovs-fonts">${f.options.map((fn) => `<button type="button" data-ovs-seg="${f.k}" data-v="${esc(fn)}" class="${String(v) === fn ? 'on' : ''}" style="font-family:'${esc(fn)}'"><b>Aa</b><span>${esc(fn)}</span></button>`).join('')}</div>`;
  else if (f.type === 'range') ctl = `<div class="ovs-range"><input type="range" data-ovs="${f.k}" min="${f.min}" max="${f.max}" value="${esc(v)}" style="--p:${ovsPct(f, v)}%"><output>${esc(ovsOut(f, v))}</output></div>`;
  else if (f.type === 'color') ctl = `<div class="ovs-color"><label class="ovs-swatch" style="--sw:${esc(v)}"><input type="color" data-ovs="${f.k}" value="${esc(v)}"></label><input class="ovs-hex" data-ovs-hex="${f.k}" value="${esc(String(v).toUpperCase())}" maxlength="7" spellcheck="false"></div>`;
  else if (f.type === 'check') return `<label class="ovs-row ovs-switch ${changed ? 'changed' : ''}" data-row="${f.k}"><div class="ovs-lab"><span>${esc(f.label)}</span>${reset}</div><input type="checkbox" data-ovs="${f.k}" ${String(v) === '1' ? 'checked' : ''}><span class="sw"></span>${hint}</label>`;
  else ctl = `<input class="ovs-text" data-ovs="${f.k}" value="${esc(v)}" ${f.type === 'number' ? 'inputmode="numeric"' : ''} placeholder="${esc(f.ph || '')}">`;
  return `<div class="ovs-row t-${f.type || 'text'} ${changed ? 'changed' : ''}" data-row="${f.k}">${head}${ctl}${hint}</div>`;
}
function ovsVals(o) {
  if (o.kind !== 'counter') return simpleOpts(o);
  const d = {}; for (const f of o.settings) if (f.k) d[f.k] = f.v;
  return { ...d, ...(counterPrefs(o).cs || {}) };
}
function ovsDefaults(o) {
  const d = {};
  if (o.kind === 'counter') { for (const f of o.settings) if (f.k) d[f.k] = f.v; } else for (const p of o.opts) d[p.k] = p.v;
  return d;
}
const OVS_BGS = [['dark', 'Dark'], ['stream', 'Stream'], ['grid', 'Grid'], ['light', 'Light']];
function ovsRender() {
  const { o } = ovsTarget, vals = ovsVals(o), defs = ovsDefaults(o), secs = ovsSections(o);
  const bg = state.settings.ovsBg || 'stream';
  ovsModal.innerHTML = `<div class="modal glass ovs-modal ovs2">
    <div class="ovs-head">
      <div class="ovs-badge">${icon(o.icon || 'settings', 22)}</div>
      <div class="ovs-title"><h3>${esc(o.name)}</h3><div class="muted tiny">Changes show up live, on stream too</div></div>
      <div class="spacer"></div>
      <button type="button" class="icon-btn" data-ovs-cancel title="Close">${icon('x')}</button>
    </div>
    <div class="ovs-main">
      <div class="ovs-stage-col">
        <div class="ovs-stage bg-${bg}">
          <div class="ovs-live"><i></i>Live preview</div>
          <iframe tabindex="-1" src="${withPreview(ovUrl(o, null, true))}"></iframe>
        </div>
        <div class="ovs-stage-bar">
          <div class="ovs-bgs">${OVS_BGS.map(([k, t]) => `<button type="button" data-ovs-bg="${k}" class="${bg === k ? 'on' : ''}" title="${t} background"><i class="bgdot bg-${k}"></i>${t}</button>`).join('')}</div>
          <div class="spacer"></div>
          ${ovsIsLive(o) ? `<button type="button" class="btn btn-ghost btn-sm" data-ovs-swap>${icon('refresh', 15)}Swap picture</button>` : ''}
          <button type="button" class="btn btn-ghost btn-sm" data-ovs-test>${icon('play', 15)}Test gift</button>
        </div>
      </div>
      <div class="ovs-side">
        <nav class="ovs-nav">${secs.map((sct, i) => `<button type="button" data-ovs-go="${i}" class="${i ? '' : 'on'}">${icon(sct.icon, 15)}<span>${esc(sct.h)}</span></button>`).join('')}</nav>
        <div class="ovs-fields">${secs.map((sct, i) => `
          <section class="ovs-sec" data-sec="${i}" style="--d:${i * 40}ms">
            <header><i>${icon(sct.icon, 16)}</i><h4>${esc(sct.h)}</h4><button type="button" class="ovs-sec-reset" data-ovs-reset-sec="${i}">${icon('refresh', 13)}Reset</button></header>
            ${sct.fields.map((f) => ovsFieldHtml(f, vals[f.k], defs[f.k])).join('')}
          </section>`).join('')}
          <div class="ovs-end"></div>
        </div>
      </div>
    </div>
    <div class="modal-foot ovs-foot">
      <button type="button" class="btn btn-ghost btn-sm" data-ovs-reset>${icon('refresh')}Reset everything</button>
      <div class="spacer"></div>
      <button type="button" class="btn btn-ghost" data-ovs-cancel>Cancel</button>
      <button type="button" class="btn btn-primary" data-ovs-ok>Save</button>
    </div>
  </div>`;
  ovsSync(vals);
  const box = ovsModal.querySelector('.ovs-fields');
  box.addEventListener('scroll', () => {
    const top = box.getBoundingClientRect().top + 80;
    let cur = 0;
    box.querySelectorAll('.ovs-sec').forEach((sec, i) => { if (sec.getBoundingClientRect().top <= top) cur = i; });
    ovsModal.querySelectorAll('[data-ovs-go]').forEach((b, i) => b.classList.toggle('on', i === cur));
  });
}
// Shows/hides fields that depend on others and marks changed ones.
function ovsSync(vals) {
  const defs = ovsDefaults(ovsTarget.o);
  for (const f of ovsFields(ovsTarget.o)) {
    if (!f.k) continue;
    const row = ovsModal.querySelector(`[data-row="${f.k}"]`); if (!row) continue;
    row.classList.toggle('hidden', !!f.show && !f.show(vals));
    row.classList.toggle('changed', String(vals[f.k] ?? '') !== String(defs[f.k] ?? ''));
  }
}
// The live link to the preview overlay (without preview=1, which only the iframe needs).
function ovsPush() {
  const fr = ovsModal.querySelector('iframe'); if (!fr) return;
  const q = new URL(ovUrl(ovsTarget.o, null, true)).search.slice(1);
  try { fr.contentWindow.postMessage({ type: 'co-params', query: q }, '*'); } catch {}
}
function ovsSave(optsObj, { live = true } = {}) {
  const { o, card } = ovsTarget, key = ovKey(o), all = state.settings.overlayPrefs || {};
  state.settings.overlayPrefs = o.kind === 'counter' ? { ...all, [key]: { ...counterPrefs(o), cs: optsObj } } : { ...all, [key]: { ...(all[key] || {}), opts: optsObj } };
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(() => c1.settings.set({ overlayPrefs: state.settings.overlayPrefs }), 300);
  card.querySelector('[data-url]').value = ovUrl(o, card);
  card.querySelectorAll('[data-opt]').forEach((inp) => { inp.value = optsObj[inp.dataset.opt] ?? inp.value; });
  syncLinks();
  if (ovsModal.querySelector('.ovs-fields')) ovsSync(optsObj);
  clearTimeout(ovsTarget.t);
  const prev = withPreview(ovUrl(o, null, true));
  if (ovsIsLive(o) && live) ovsPush();
  ovsTarget.t = setTimeout(() => {
    if (!ovsIsLive(o) || !live) { const fr = ovsModal.querySelector('iframe'); if (fr) fr.src = prev; }
    card.querySelector('iframe').src = prev;
  }, ovsIsLive(o) && live ? 700 : 250);
}
function ovsSet(k, v) { ovsSave({ ...ovsVals(ovsTarget.o), [k]: v }); }
function openOvSettings(o, card) {
  ovsTarget = { o, card, before: JSON.stringify(ovsVals(o)) };
  ovsRender();
  ovsModal.classList.remove('hidden');
}
function ovsClose(save) {
  if (!save) ovsSave(JSON.parse(ovsTarget.before), { live: false });
  ovsModal.querySelector('.ovs2')?.classList.add('closing');
  setTimeout(() => ovsModal.classList.add('hidden'), 160);
  if (save) toast('Overlay settings saved');
}
ovsModal.addEventListener('input', (e) => {
  if (!ovsTarget) return;
  const hex = e.target.closest('[data-ovs-hex]');
  if (hex) {
    const v = hex.value.trim();
    if (/^#?[0-9a-f]{6}$/i.test(v)) {
      const c = (v[0] === '#' ? v : '#' + v).toLowerCase();
      const row = hex.closest('.ovs-color'); row.querySelector('input[type=color]').value = c; row.querySelector('.ovs-swatch').style.setProperty('--sw', c);
      ovsSet(hex.dataset.ovsHex, c);
    }
    return;
  }
  const f = e.target.closest('[data-ovs]'); if (!f) return;
  const v = f.type === 'checkbox' ? (f.checked ? '1' : '0') : f.value;
  const fd = ovsFields(ovsTarget.o).find((x) => x.k === f.dataset.ovs);
  if (f.type === 'range' && fd) { f.style.setProperty('--p', ovsPct(fd, v) + '%'); f.parentElement.querySelector('output').textContent = ovsOut(fd, v); }
  if (f.type === 'color') { const row = f.closest('.ovs-color'); row.querySelector('.ovs-swatch').style.setProperty('--sw', v); row.querySelector('.ovs-hex').value = v.toUpperCase(); }
  ovsSet(f.dataset.ovs, v);
});
ovsModal.addEventListener('change', (e) => { if (e.target.matches('select[data-ovs], input[type=checkbox][data-ovs]')) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
ovsModal.addEventListener('click', (e) => {
  if (!ovsTarget) return;
  const seg = e.target.closest('[data-ovs-seg]');
  if (seg) {
    const wrap = seg.parentElement;
    wrap.querySelectorAll('[data-ovs-seg]').forEach((b) => b.classList.toggle('on', b === seg));
    if (wrap.classList.contains('ovs-seg')) wrap.style.setProperty('--i', [...wrap.querySelectorAll('[data-ovs-seg]')].indexOf(seg));
    ovsSet(seg.dataset.ovsSeg, seg.dataset.v);
    return;
  }
  const one = e.target.closest('[data-ovs-reset1]');
  if (one) { e.preventDefault(); const k = one.dataset.ovsReset1; ovsSave({ ...ovsVals(ovsTarget.o), [k]: ovsDefaults(ovsTarget.o)[k] }); ovsRerender(); return; }
  const sec = e.target.closest('[data-ovs-reset-sec]');
  if (sec) {
    const d = ovsDefaults(ovsTarget.o), v = { ...ovsVals(ovsTarget.o) };
    for (const f of ovsSections(ovsTarget.o)[Number(sec.dataset.ovsResetSec)].fields) v[f.k] = d[f.k];
    ovsSave(v); ovsRerender(); return;
  }
  const go = e.target.closest('[data-ovs-go]');
  if (go) { ovsModal.querySelector(`.ovs-sec[data-sec="${go.dataset.ovsGo}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const bg = e.target.closest('[data-ovs-bg]');
  if (bg) {
    const st = ovsModal.querySelector('.ovs-stage');
    st.className = 'ovs-stage bg-' + bg.dataset.ovsBg;
    ovsModal.querySelectorAll('[data-ovs-bg]').forEach((b) => b.classList.toggle('on', b === bg));
    state.settings.ovsBg = bg.dataset.ovsBg; c1.settings.set({ ovsBg: bg.dataset.ovsBg });
    return;
  }
  if (e.target.closest('[data-ovs-swap]')) { try { ovsModal.querySelector('iframe').contentWindow.postMessage({ type: 'co-swap' }, '*'); } catch {} return; }
  if (e.target.closest('[data-ovs-reset]')) { ovsSave(ovsDefaults(ovsTarget.o)); ovsRerender(); }
  if (e.target.closest('[data-ovs-test]')) {
    if (ovsTarget.o.kind === 'counter') { const p = counterPrefs(ovsTarget.o); c1.tiktok.simulate('gift', p.gift, p.coins); } else c1.tiktok.simulate('gift');
    if (!ovsIsLive(ovsTarget.o)) ovsModal.querySelector('iframe').src = ovUrl(ovsTarget.o, null, true);
  }
  if (e.target.closest('[data-ovs-cancel]')) ovsClose(false);
  if (e.target.closest('[data-ovs-ok]')) ovsClose(true);
});
// Re-draws the fields (after a reset) but keeps the preview and scroll position.
function ovsRerender() {
  const box = ovsModal.querySelector('.ovs-fields'), y = box ? box.scrollTop : 0;
  const { o } = ovsTarget, vals = ovsVals(o), defs = ovsDefaults(o);
  ovsSections(o).forEach((sct, i) => {
    const sec = ovsModal.querySelector(`.ovs-sec[data-sec="${i}"]`); if (!sec) return;
    sec.querySelectorAll('.ovs-row').forEach((r) => r.remove());
    sec.insertAdjacentHTML('beforeend', sct.fields.map((f) => ovsFieldHtml(f, vals[f.k], defs[f.k])).join(''));
    sec.classList.add('no-anim');
  });
  ovsSync(vals);
  if (box) box.scrollTop = y;
}
ovsModal.addEventListener('mousedown', (e) => { if (e.target === ovsModal) ovsClose(true); });

/* ---- Follower Count ---- */
const FOL_STYLES = 4;
const FOL_CUSTOM = { font: 'Exo 2', size: 50, lh: 50, ls: 50, variation: 'simple', color: '#dedede', showLabel: true, showProfile: true, showBar: true, confetti: true };
function folPrefs(o) {
  const p = (state.settings.overlayPrefs || {})[o.key] || {};
  return { label: 'Followers', milestone: 'goal', goal: 10, when: 'increase', style: 1, ...p, custom: { ...FOL_CUSTOM, ...(p.custom || {}) } };
}
function folUrl(o, local = false) {
  const p = folPrefs(o), c = p.custom, d = FOL_CUSTOM;
  const q = new URLSearchParams({ label: p.label, goal: p.goal });
  if (p.milestone === 'none') q.set('milestone', 'none');
  if (p.when === 'stay') q.set('when', 'stay');
  if (p.style !== 1) q.set('style', p.style);
  for (const k of ['font', 'size', 'lh', 'ls', 'variation', 'color']) if (String(c[k]) !== String(d[k])) q.set(k, c[k]);
  for (const k of ['showLabel', 'showProfile', 'showBar', 'confetti']) if (!c[k]) q.set(k, '0');
  if (!local) q.set('k', ovKey(o));
  if (!local && state.info.overlayBaseUrl && Number(state.info.overlayPort) !== 21213) q.set('port', state.info.overlayPort);
  return (local ? ovLocalBase() : ovBase()) + 'followers?' + q.toString();
}
function folCardHtml(o) {
  const p = folPrefs(o);
  return `
    <div class="card glass ov-card goal-card" data-ov="${o.key}" data-kind="followers">
      <div class="ov-prev">
        <iframe src="${withPreview(folUrl(o, true))}" tabindex="-1"></iframe>
        <button class="style-nav prev" data-style="-1" title="Previous style">${icon('chev')}</button>
        <button class="style-nav next" data-style="1" title="Next style">${icon('chev')}</button>
        <div class="style-label">Style ${p.style}/${FOL_STYLES}</div>
      </div>
      <div class="ov-body">
        <div class="ov-title"><i>${icon(o.icon)}</i><div><h3>${o.name}</h3><div class="muted tiny">${o.desc}</div></div></div>
        <div class="ov-opts goal-opts">
          <label>Followers name<input data-f="label" value="${esc(p.label)}"></label>
          <label>Milestone<select class="select" data-f="milestone">
            <option value="goal" ${p.milestone !== 'none' ? 'selected' : ''}>When I reach a follower goal</option>
            <option value="none" ${p.milestone === 'none' ? 'selected' : ''}>No goal, just the count</option></select></label>
          <label class="${p.milestone === 'none' ? 'hidden' : ''}" data-fgoal>Goal<input data-f="goal" value="${esc(p.goal)}" inputmode="numeric"></label>
          <label class="${p.milestone === 'none' ? 'hidden' : ''}" data-fgoal>Action on reaching<select class="select" data-f="when">
            <option value="increase" ${p.when !== 'stay' ? 'selected' : ''}>Raise the goal again</option>
            <option value="stay" ${p.when === 'stay' ? 'selected' : ''}>Stay at the goal</option></select></label>
        </div>
        <div class="url-row">
          <input readonly data-url value="${folUrl(o)}">
          <button class="icon-btn" data-copy title="Copy link">${icon('copy')}</button>
          <button class="icon-btn" data-settings title="Settings">${icon('settings')}</button>
        </div>
        <div class="ov-actions">
          <button class="btn btn-ghost btn-sm" data-f-test>${icon('play')}Test</button>
          <button class="btn btn-ghost btn-sm" data-f-custom>${icon('settings')}Customize</button>
        </div>
      </div>
    </div>`;
}
function saveFolPrefs(o, p) {
  state.settings.overlayPrefs = { ...(state.settings.overlayPrefs || {}), [o.key]: p };
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(() => c1.settings.set({ overlayPrefs: state.settings.overlayPrefs }), 400);
  syncLinks();
}
function refreshFolCard(card, o) {
  card.querySelector('[data-url]').value = folUrl(o);
  card.querySelector('.style-label').textContent = `Style ${folPrefs(o).style}/${FOL_STYLES}`;
  clearTimeout(card._t); card._t = setTimeout(() => { card.querySelector('iframe').src = withPreview(folUrl(o, true)); }, 300);
}
function onFolInput(e) {
  const card = e.target.closest('[data-kind=followers]');
  if (!card || !e.target.matches('[data-f]')) return false;
  const o = OVERLAYS.find((x) => x.key === card.dataset.ov), p = folPrefs(o), k = e.target.dataset.f;
  let v = e.target.value;
  if (k === 'goal') v = Math.max(1, Number(String(v).replace(/\D/g, '')) || 1);
  p[k] = v;
  if (k === 'milestone') card.querySelectorAll('[data-fgoal]').forEach((x) => x.classList.toggle('hidden', v === 'none'));
  saveFolPrefs(o, p); refreshFolCard(card, o);
  return true;
}
function folTest() { for (let i = 0; i < 3; i++) setTimeout(() => c1.tiktok.simulate('follow'), i * 250); }
/* Follower Count: Customize window */
const folModal = document.createElement('div');
folModal.className = 'modal-back hidden';
folModal.innerHTML = `<form class="modal glass cust-modal" autocomplete="off">
  <div class="modal-head"><h3>Follower Count settings</h3><button type="button" class="icon-btn" data-fol-cancel>${icon('x')}</button></div>
  <div class="cust-body">
    <div class="cust-prev"><iframe tabindex="-1"></iframe></div>
    <div class="cust-fields">
      <div class="cust-group">
        <div class="cust-h">Text</div>
        <label class="crow"><span>Font</span><select class="select" name="font">
          ${['Exo 2', 'Sora', 'Inter', 'Luckiest Guy', 'Fredoka', 'Rubik', 'Arial', 'Impact', 'Segoe UI', 'Verdana', 'Trebuchet MS', 'Georgia', 'Comic Sans MS', 'Courier New'].map((f) => `<option>${f}</option>`).join('')}</select></label>
        <label class="crow"><span>Font size</span><input type="range" name="size" min="10" max="100"><output data-show="size"></output></label>
        <label class="crow"><span>Line spacing</span><input type="range" name="lh" min="10" max="100"><output data-show="lh"></output></label>
        <label class="crow"><span>Letter spacing</span><input type="range" name="ls" min="0" max="100"><output data-show="ls"></output></label>
        <label class="crow"><span>Variation</span><select class="select" name="variation">
          <option value="simple">Simple</option><option value="outline">Outline</option><option value="shadow">Shadow</option><option value="glow">Glow</option><option value="tiktok">TikTok</option></select></label>
        <label class="crow"><span>Font colour</span><input type="color" name="color"></label>
      </div>
      <div class="cust-group">
        <div class="cust-h">Show</div>
        <label class="toggle"><input type="checkbox" name="showLabel" /><span class="sw"></span><span>"Followers" text</span></label>
        <label class="toggle"><input type="checkbox" name="showProfile" /><span class="sw"></span><span>Name and profile picture</span></label>
        <label class="toggle"><input type="checkbox" name="showBar" /><span class="sw"></span><span>Progress bar</span></label>
        <label class="toggle"><input type="checkbox" name="confetti" /><span class="sw"></span><span>Confetti when the goal is reached</span></label>
      </div>
    </div>
  </div>
  <div class="modal-foot">
    <button type="button" class="btn btn-ghost btn-sm" data-fol-reset>${icon('refresh')}Reset to default</button>
    <div class="spacer"></div>
    <button type="button" class="btn btn-ghost" data-fol-test>${icon('play')}Test</button>
    <button type="button" class="btn btn-ghost" data-fol-cancel>Cancel</button>
    <button type="submit" class="btn btn-primary">OK</button>
  </div>
</form>`;
document.body.appendChild(folModal);
const folForm = folModal.querySelector('form');
let folTarget = null;
function folFill(c) {
  for (const [k, v] of Object.entries(c)) { const f = folForm.elements[k]; if (!f) continue; if (f.type === 'checkbox') f.checked = !!v; else f.value = v; }
  folForm.querySelectorAll('[data-show]').forEach((x) => { x.textContent = folForm.elements[x.dataset.show].value; });
}
function folApply() {
  if (!folTarget) return;
  const { o, card } = folTarget, p = folPrefs(o), c = {};
  for (const k of Object.keys(FOL_CUSTOM)) { const f = folForm.elements[k]; c[k] = f.type === 'checkbox' ? f.checked : f.type === 'range' ? Number(f.value) : f.value; }
  p.custom = c; saveFolPrefs(o, p); refreshFolCard(card, o);
  folModal.querySelector('iframe').src = withPreview(folUrl(o, true));
}
function openFolCustomize(o, card) {
  folTarget = { o, card, before: JSON.stringify(folPrefs(o)) };
  folFill(folPrefs(o).custom);
  folModal.querySelector('iframe').src = withPreview(folUrl(o, true));
  folModal.classList.remove('hidden');
}
folForm.addEventListener('input', () => { folForm.querySelectorAll('[data-show]').forEach((x) => { x.textContent = folForm.elements[x.dataset.show].value; }); clearTimeout(folForm._t); folForm._t = setTimeout(folApply, 150); });
folForm.addEventListener('submit', (e) => { e.preventDefault(); folApply(); folModal.classList.add('hidden'); toast('Overlay style saved'); });
folModal.addEventListener('click', (e) => {
  if (e.target.closest('[data-fol-reset]')) { folFill(FOL_CUSTOM); folApply(); }
  if (e.target.closest('[data-fol-test]') && folTarget) { folTest(); folModal.querySelector('iframe').src = folUrl(folTarget.o, true); }
  if (e.target.closest('[data-fol-cancel]')) {
    if (folTarget) { const { o, card, before } = folTarget; saveFolPrefs(o, JSON.parse(before)); refreshFolCard(card, o); }
    folModal.classList.add('hidden');
  }
});
folModal.addEventListener('mousedown', (e) => { if (e.target === folModal) { folApply(); folModal.classList.add('hidden'); } });

/* ---- Gift counters ---- */
let giftList = [];
const FALLBACK_GIFTS = [['Rose', 1], ['TikTok', 1], ['Ice Cream Cone', 1], ['Finger Heart', 5], ['Perfume', 20], ['Doughnut', 30], ['Hand Hearts', 100], ['Galaxy', 1000], ['Lion', 29999], ['TikTok Universe', 44999]].map(([name, coins]) => ({ name, coins, image: '' }));
async function loadGiftList() {
  try { giftList = await c1.gifts.list(); } catch { giftList = []; }
  $$('[data-kind=counter]').forEach((card) => { const o = OVERLAYS.find((x) => x.key === card.dataset.ov); card.querySelector('[data-gs-icon]').innerHTML = giftIconHtml(counterPrefs(o)); });
}
function counterPrefs(o) {
  const all = state.settings.overlayPrefs || {};
  return { ...o.defaults, ...(all[o.key] || {}) };
}
function giftOptions(p) {
  const list = (giftList.length ? giftList : FALLBACK_GIFTS).slice().sort((a, b) => a.coins - b.coins || a.name.localeCompare(b.name));
  const cur = `${p.gift}|${p.coins}`;
  if (!list.some((g) => `${g.name}|${g.coins}` === cur)) list.unshift({ name: p.gift, coins: p.coins });
  return list.map((g) => `<option value="${esc(g.name + '|' + g.coins)}" ${`${g.name}|${g.coins}` === cur ? 'selected' : ''}>${esc(g.name)} (${fmt(g.coins)} coin${g.coins === 1 ? '' : 's'})</option>`).join('');
}
function findGift(name, coins) {
  const n = String(name || '').toLowerCase();
  return giftList.find((g) => g.name.toLowerCase() === n && (!coins || g.coins === coins)) || giftList.find((g) => g.name.toLowerCase() === n) || null;
}
function giftIconHtml(p) {
  const g = findGift(p.gift, p.coins);
  return g?.image ? `<img src="${esc(g.image)}" referrerpolicy="no-referrer" alt="">` : '\u{1F381}';
}

/* gift search popup (shown above the box) */
const gsPop = document.createElement('div');
gsPop.className = 'gs-pop hidden';
document.body.appendChild(gsPop);
let gsInput = null, gsItems = [], gsActive = 0;
function gsSearch(q) {
  const list = giftList.length ? giftList : FALLBACK_GIFTS;
  const t = q.trim().toLowerCase();
  if (!t) return list.slice().sort((a, b) => a.coins - b.coins).slice(0, 8);
  const starts = [], has = [];
  for (const g of list) {
    const n = g.name.toLowerCase();
    if (n.startsWith(t)) starts.push(g); else if (n.includes(t)) has.push(g);
  }
  const byCoins = (a, b) => a.coins - b.coins || a.name.localeCompare(b.name);
  return [...starts.sort(byCoins), ...has.sort(byCoins)].slice(0, 8);
}
function gsRender() {
  if (!gsInput) return;
  gsItems = gsSearch(gsInput.value);
  gsActive = Math.min(gsActive, Math.max(0, gsItems.length - 1));
  gsPop.innerHTML = gsItems.length ? gsItems.map((g, i) => `
    <button class="gs-item ${i === gsActive ? 'on' : ''}" data-gi="${i}">
      <span class="gs-img">${g.image ? `<img src="${esc(g.image)}" referrerpolicy="no-referrer" alt="">` : '\u{1F381}'}</span>
      <span class="gs-name">${esc(g.name)}</span>
      <span class="gs-c">${icon('coin', 14)}${fmt(g.coins)}</span>
    </button>`).join('') : `<div class="gs-empty">No gift called \u201c${esc(gsInput.value)}\u201d</div>`;
  const r = gsInput.closest('.gift-search').getBoundingClientRect();
  gsPop.style.left = r.left + 'px';
  gsPop.style.width = r.width + 'px';
  gsPop.classList.remove('hidden');
  const h = gsPop.offsetHeight;
  gsPop.style.top = (r.top - h - 6 < 8 ? r.bottom + 6 : r.top - h - 6) + 'px'; // above the box (below if no room)
}
function gsClose(revert = true) {
  if (gsInput && revert && gsInput.closest('[data-ev]')) { const row = gsInput.closest('[data-ev]'); const v = gameCfg(gevGame.id).events[row.dataset.ev] || ''; gsInput.value = v; gsPop.classList.add('hidden'); gsInput = null; return; }
  if (gsInput && revert) { const card = gsInput.closest('[data-kind=counter]'); const o = OVERLAYS.find((x) => x.key === card.dataset.ov); gsInput.value = counterPrefs(o).gift; }
  gsPop.classList.add('hidden'); gsInput = null;
}
function gsPick(g) {
  const input = gsInput; if (!input || !g) return;
  if (input.closest('[data-ev]')) { gsPop.classList.add('hidden'); gsInput = null; evSet(input.closest('[data-ev]'), g.name); return; }
  const card = input.closest('[data-kind=counter]');
  const o = OVERLAYS.find((x) => x.key === card.dataset.ov);
  const p = counterPrefs(o);
  const autoTitle = !p.title || p.title === p.gift || p.title === `${p.gift} Goal`;
  p.gift = g.name; p.coins = g.coins;
  if (autoTitle) { p.title = p.goal ? `${g.name} Goal` : g.name; card.querySelector('[data-c=title]').value = p.title; }
  state.settings.overlayPrefs = { ...(state.settings.overlayPrefs || {}), [o.key]: p };
  c1.settings.set({ overlayPrefs: state.settings.overlayPrefs });
  input.value = g.name;
  card.querySelector('[data-gs-icon]').innerHTML = giftIconHtml(p);
  card.querySelector('.gs-coins').innerHTML = `${icon('coin', 14)}${fmt(g.coins)}`;
  card.querySelector('[data-url]').value = counterUrl(o);
  card.querySelector('iframe').src = withPreview(counterUrl(o, true));
  syncLinks();
  gsClose(false);
  input.blur();
}
document.addEventListener('focusin', (e) => { if (e.target.matches('[data-gs]')) { gsInput = e.target; gsActive = 0; e.target.select(); gsRender(); } });
document.addEventListener('input', (e) => { if (e.target.matches('[data-gs]')) { gsInput = e.target; gsActive = 0; gsRender(); } });
document.addEventListener('keydown', (e) => {
  if (!gsInput || e.target !== gsInput) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); gsActive = Math.min(gsItems.length - 1, gsActive + 1); gsRender(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); gsActive = Math.max(0, gsActive - 1); gsRender(); }
  else if (e.key === 'Enter') { e.preventDefault(); gsPick(gsItems[gsActive]); }
  else if (e.key === 'Escape') { gsClose(); gsInput?.blur(); }
});
gsPop.addEventListener('mousedown', (e) => { e.preventDefault(); const b = e.target.closest('[data-gi]'); if (b) gsPick(gsItems[Number(b.dataset.gi)]); });
document.addEventListener('mousedown', (e) => { if (gsInput && !e.target.closest('.gift-search') && !e.target.closest('.gs-pop')) gsClose(); });
document.querySelector('.content').addEventListener('scroll', () => gsInput && gsRender(), true);
document.addEventListener('scroll', (e) => { if (gsInput && e.target.closest?.('.gev-cols')) gsRender(); }, true);
addEventListener('resize', () => gsInput && gsRender());

function counterUrl(o, local = false) {
  const p = counterPrefs(o);
  const q = new URLSearchParams({ gift: p.gift, coins: p.coins, goal: p.goal, title: p.title });
  const cs = p.cs || {};
  for (const f of o.settings || []) if (f.k && cs[f.k] != null && String(cs[f.k]) !== String(f.v)) q.set(f.k, cs[f.k]);
  if (!local) q.set('k', ovKey(o));
  if (!local && state.info.overlayBaseUrl && Number(state.info.overlayPort) !== 21213) q.set('port', state.info.overlayPort);
  return (local ? ovLocalBase() : ovBase()) + 'counter?' + q.toString();
}
function counterCardHtml(o) {
  const p = counterPrefs(o);
  return `
    <div class="card glass ov-card counter-card" data-ov="${o.key}" data-kind="counter">
      <div class="ov-prev">
        <iframe src="${withPreview(counterUrl(o, true))}" tabindex="-1"></iframe>
        <div class="prev-tools">
          <button class="icon-btn" data-c-test title="Test: send this gift">${icon('play')}</button>
          <button class="icon-btn" data-c-reset title="Reset the count to 0">${icon('refresh')}</button>
        </div>
      </div>
      <div class="ov-body">
        <div class="ov-title"><i>${icon(o.icon)}</i><div><h3>${o.name}</h3><div class="muted tiny">${o.desc}</div></div></div>
        <div class="ov-opts counter-opts">
          <label class="c-gift">Gift
            <div class="gift-search">
              <span class="gs-icon" data-gs-icon>${giftIconHtml(p)}</span>
              <input data-gs value="${esc(p.gift)}" placeholder="Search for a gift…" autocomplete="off" spellcheck="false">
              <span class="gs-coins">${icon('coin', 14)}${fmt(p.coins)}</span>
            </div>
          </label>
          <label><span>Goal <em class="muted">(0 = none)</em></span><input data-c="goal" value="${esc(p.goal)}" inputmode="numeric"></label>
          <label>Title<input data-c="title" value="${esc(p.title)}"></label>
        </div>
        <div class="url-row">
          <input readonly data-url value="${counterUrl(o)}">
          <button class="icon-btn" data-copy title="Copy link">${icon('copy')}</button>
          ${o.settings || o.opts.length ? `<button class="icon-btn" data-settings title="Settings">${icon('settings')}</button>` : ''}
        </div>
      </div>
    </div>`;
}
function onCounterInput(e) {
  const card = e.target.closest('[data-kind=counter]');
  if (!card || !e.target.matches('[data-c]')) return false;
  const o = OVERLAYS.find((x) => x.key === card.dataset.ov);
  const p = counterPrefs(o);
  const k = e.target.dataset.c;
  if (k === 'gift') {
    const [name, coins] = e.target.value.split('|');
    const oldTitle = p.title, autoTitle = !oldTitle || oldTitle === p.gift || oldTitle === `${p.gift} Goal`;
    p.gift = name; p.coins = Number(coins) || 1;
    if (autoTitle) { p.title = p.goal ? `${name} Goal` : name; card.querySelector('[data-c=title]').value = p.title; }
  } else if (k === 'goal') p.goal = Math.max(0, Number(String(e.target.value).replace(/\D/g, '')) || 0);
  else p.title = e.target.value;
  state.settings.overlayPrefs = { ...(state.settings.overlayPrefs || {}), [o.key]: p };
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(() => c1.settings.set({ overlayPrefs: state.settings.overlayPrefs }), 400);
  card.querySelector('[data-url]').value = counterUrl(o);
  syncLinks();
  clearTimeout(card._t); card._t = setTimeout(() => { card.querySelector('iframe').src = withPreview(counterUrl(o, true)); }, 300);
  return true;
}

function ovUrl(o, card, local = false) {
  if (o.kind === 'goal') return goalUrl(o, local);
  if (o.kind === 'counter') return counterUrl(o, local);
  if (o.kind === 'followers') return folUrl(o, local);
  const q = new URLSearchParams(o.fixed || {});
  const vals = simpleOpts(o);
  for (const opt of o.opts) {
    const v = vals[opt.k];
    if (opt.hidden && String(v) === String(opt.v)) continue; // default: keeps the link short
    if (v !== '' && v != null && !(opt.k === 'step' && Number(v) === 0)) q.set(opt.k, v);
  }
  if (!local) q.set('k', ovKey(o));
  if (!local && state.info.overlayBaseUrl && Number(state.info.overlayPort) !== 21213) q.set('port', state.info.overlayPort);
  const qs = q.toString();
  return (local ? ovLocalBase() : ovBase()) + o.id + (qs ? '?' + qs : '');
}
const withPreview = (u) => u + (u.includes('?') ? '&' : '?') + 'preview=1';
const ovKey = (o) => o.key || o.id;
function simpleOpts(o) {
  const saved = ((state.settings.overlayPrefs || {})[ovKey(o)] || {}).opts || {};
  const out = {};
  for (const opt of o.opts) out[opt.k] = saved[opt.k] ?? opt.v;
  return out;
}
// Tell CreatorOne the current settings of every overlay; overlays already on stream update themselves.
let linksTimer = 0;
function syncLinks() {
  clearTimeout(linksTimer);
  linksTimer = setTimeout(() => {
    const links = {};
    for (const o of OVERLAYS) {
      const u = new URL(ovUrl(o, null, true));
      u.searchParams.delete('preview');
      links[ovKey(o)] = u.searchParams.toString();
    }
    for (const g of LIVE_GAMES.filter((x) => x.ready)) links['game-' + g.id] = new URLSearchParams(gameQuery(g.id)).toString();
    state.settings.overlayLinks = links;
    c1.settings.set({ overlayLinks: links });
  }, 250);
}

function renderOverlays() {
  const warn = $('#overlay-warning');
  if (!state.info.overlayOk) {
    warn.textContent = `Overlays couldn't start: port ${state.info.overlayPort} is in use by another app. Close it and restart CreatorOne.`;
    warn.classList.remove('hidden');
  }
  $('#overlay-grid').innerHTML = OVERLAYS.map((o) => o.kind === 'goal' ? goalCardHtml(o) : o.kind === 'counter' ? counterCardHtml(o) : o.kind === 'followers' ? folCardHtml(o) : `
    <div class="card glass ov-card ${o.tall ? 'tall' : ''}" data-ov="${o.key || o.id}">
      <div class="ov-prev"><iframe src="${withPreview(ovUrl(o, null, true))}" tabindex="-1"></iframe></div>
      <div class="ov-body">
        <div class="ov-title"><i>${icon(o.icon)}</i><div><h3>${o.name}</h3><div class="muted tiny">${o.desc}</div></div></div>
        ${o.opts.length ? `<div class="ov-opts">${o.opts.filter((p) => !p.hidden).map((p) => `<label>${p.label}<input data-opt="${p.k}" value="${esc(simpleOpts(o)[p.k])}" ${p.type === 'number' ? 'inputmode="numeric"' : ''}></label>`).join('')}</div>` : ''}
        ${o.actions ? `<div class="ov-actions">
          <button class="btn btn-ghost btn-sm" data-jar-test>${icon('play')}Test</button>
          <button class="btn btn-ghost btn-sm danger-text" data-jar-reset>${icon('refresh')}Reset jar</button>
          <span class="muted tiny" id="jar-info"></span>
        </div>` : ''}
        <div class="url-row">
          <input readonly data-url value="${ovUrl(o)}">
          <button class="icon-btn" data-copy title="Copy link">${icon('copy')}</button>
          <button class="icon-btn" data-settings title="Settings">${icon('settings')}</button>
        </div>
      </div>
    </div>`).join('');

  $('#home-overlays').innerHTML = OVERLAYS.slice(0, 4).map((o) => `
    <div class="mini-ov"><div class="ico">${icon(o.icon)}</div><div class="t">${o.name}</div>
    <button class="btn btn-ghost" data-copy-ov="${o.key || o.id}" style="height:32px;padding:0 12px">${icon('copy')}Copy link</button></div>`).join('');
}

let ovTimer = 0;
function onGoalInput(e) {
  const card = e.target.closest('[data-kind=goal]');
  if (!card || !e.target.matches('[data-g]')) return false;
  const o = OVERLAYS.find((x) => x.key === card.dataset.ov);
  const p = goalPrefs(o);
  const k = e.target.dataset.g;
  let v = e.target.value;
  if (k === 'goal' || k === 'step') v = Math.max(1, Number(String(v).replace(/\D/g, '')) || 1);
  p[k] = v;
  if (k === 'when') card.querySelector('[data-step-wrap]').classList.toggle('hidden', v === 'stay');
  saveGoalPrefs(o, p);
  refreshGoalCard(card, o);
  return true;
}
$('#overlay-grid').addEventListener('change', (e) => { if (e.target.matches('select[data-f]')) onFolInput(e); if (e.target.matches('select[data-g]')) onGoalInput(e); if (e.target.matches('select[data-c]')) onCounterInput(e); });
$('#overlay-grid').addEventListener('input', (e) => {
  if (onGoalInput(e)) return;
  if (e.target.matches('input[data-f]') && onFolInput(e)) return;
  if (e.target.matches('input[data-c]') && onCounterInput(e)) return;
  const card = e.target.closest('[data-ov]');
  if (!card || !e.target.matches('[data-opt]')) return;
  const o = OVERLAYS.find((x) => (x.key || x.id) === card.dataset.ov);
  const key = ovKey(o), all = state.settings.overlayPrefs || {};
  const cur = all[key] || {};
  state.settings.overlayPrefs = { ...all, [key]: { ...cur, opts: { ...(cur.opts || {}), [e.target.dataset.opt]: e.target.value } } };
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(() => c1.settings.set({ overlayPrefs: state.settings.overlayPrefs }), 400);
  card.querySelector('[data-url]').value = ovUrl(o, card);
  syncLinks();
  clearTimeout(ovTimer);
  ovTimer = setTimeout(() => { card.querySelector('iframe').src = withPreview(ovUrl(o, card, true)); }, 400);
});
$('#overlay-grid').addEventListener('click', async (e) => {
  const card = e.target.closest('[data-ov]');
  if (!card) return;
  const url = card.querySelector('[data-url]').value;
  if (card.dataset.kind === 'counter') {
    const o = OVERLAYS.find((x) => x.key === card.dataset.ov);
    const p = counterPrefs(o);
    if (e.target.closest('[data-c-test]')) { c1.tiktok.simulate('gift', p.gift, p.coins); card.querySelector('iframe').src = counterUrl(o, true); return; }
    if (e.target.closest('[data-c-reset]')) { await c1.tiktok.resetGiftCount(p.gift); toast(`${p.gift} count reset to 0`); return; }
  }
  if (card.dataset.kind === 'followers') {
    const o = OVERLAYS.find((x) => x.key === card.dataset.ov);
    const nav = e.target.closest('[data-style]');
    if (nav) { const p = folPrefs(o); p.style = ((p.style - 1 + Number(nav.dataset.style) + FOL_STYLES) % FOL_STYLES) + 1; saveFolPrefs(o, p); refreshFolCard(card, o); return; }
    if (e.target.closest('[data-f-test]')) { folTest(); card.querySelector('iframe').src = folUrl(o, true); return; }
    if (e.target.closest('[data-f-custom]')) { openFolCustomize(o, card); return; }
  }
  if (card.dataset.kind === 'goal') {
    const o = OVERLAYS.find((x) => x.key === card.dataset.ov);
    const nav = e.target.closest('[data-style]');
    if (nav) {
      const p = goalPrefs(o);
      p.style = ((p.style - 1 + Number(nav.dataset.style) + GOAL_STYLES) % GOAL_STYLES) + 1;
      saveGoalPrefs(o, p); refreshGoalCard(card, o); return;
    }
    if (e.target.closest('[data-g-test]')) {
      if (o.metric === 'likes') for (let i = 0; i < 4; i++) setTimeout(() => c1.tiktok.simulate('like'), i * 150);
      else c1.tiktok.simulate('gift');
      card.querySelector('iframe').src = goalUrl(o, true); // show real (non-preview) values while testing
      return;
    }
    if (e.target.closest('[data-g-custom]')) { openCustomize(o, card); return; }
  }
  if (e.target.closest('[data-jar-test]')) { c1.tiktok.simulate('gift'); return; }
  if (e.target.closest('[data-jar-reset]')) {
    const b = e.target.closest('[data-jar-reset]');
    if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.lastChild.textContent = 'Click again to empty'; setTimeout(() => { b.dataset.confirm = ''; b.lastChild.textContent = 'Reset jar'; }, 3000); return; }
    b.dataset.confirm = ''; b.lastChild.textContent = 'Reset jar';
    await c1.jar.reset(); toast('Coin Jar emptied'); return;
  }
  if (e.target.closest('[data-copy]')) { await c1.app.copy(url); toast('Overlay link copied'); }
  if (e.target.closest('[data-settings]')) {
    const o = OVERLAYS.find((x) => (x.key || x.id) === card.dataset.ov);
    if (o.kind === 'goal') openCustomize(o, card);
    else if (o.kind === 'followers') openFolCustomize(o, card);
    else openOvSettings(o, card);
  }
});
$('#home-overlays').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy-ov]');
  if (!b) return;
  await c1.app.copy(ovUrl(OVERLAYS.find((o) => (o.key || o.id) === b.dataset.copyOv)));
  toast('Overlay link copied');
});

/* ================= Library ================= */
async function loadLibrary() {
  state.games = await c1.library.list();
  renderLibrary();
}

function coverHtml(g) {
  if (g.coverUrl) return `<div class="cv" style="background-image:url('${g.coverUrl.replace(/'/g, '%27')}')"></div>`;
  const h = hue(g.name);
  return `<div class="cv ph" style="background:linear-gradient(150deg,hsl(${h} 65% 42%),hsl(${(h + 60) % 360} 70% 22%))">${esc(initials(g.name))}</div>`;
}

function sortedGames() {
  const f = state.libFilter.toLowerCase();
  let list = state.games.filter((g) => !f || g.name.toLowerCase().includes(f) || (g.group || '').toLowerCase().includes(f));
  const by = {
    name: (a, b) => a.name.localeCompare(b.name),
    recent: (a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0),
    added: (a, b) => (b.addedAt || 0) - (a.addedAt || 0),
    plays: (a, b) => (b.plays || 0) - (a.plays || 0),
  }[state.libSort];
  return list.sort(by);
}

function renderLibrary() {
  const items = sortedGames();
  const box = $('#lib-items');
  box.className = 'lib-grid' + (state.libView === 'list' ? ' list' : '');
  $$('#lib-view button').forEach((b) => b.classList.toggle('active', b.dataset.v === state.libView));
  const empty = state.games.length === 0;
  $('#lib-empty').classList.toggle('hidden', !empty);
  box.classList.toggle('hidden', empty);
  box.innerHTML = items.map((g) => `
    <div class="game" data-id="${g.id}">
      ${coverHtml(g)}
      <button class="play" title="Play">${icon('play')}</button>
      <div class="info">
        <div class="nm">${esc(g.name)}</div>
        <div class="meta"><span class="badge ${g.installed ? 'ok' : 'no'}">${g.installed ? 'Ready' : 'Missing'}</span>${g.group ? `<span>${esc(g.group)}</span>` : ''}</div>
      </div>
      <div class="stat-cols"><span>Last played: ${ago(g.lastPlayed)}</span><span>Launches: ${g.plays || 0}</span></div>
      <button class="icon-btn more" title="More">${icon('more')}</button>
    </div>`).join('') + (!empty && !items.length ? `<div class="empty-mini">No games match “${esc(state.libFilter)}”</div>` : '');

  const groups = new Set(state.games.map((g) => g.group).filter(Boolean));
  const inst = state.games.filter((g) => g.installed).length;
  $('#lib-foot').innerHTML = `<span><b>${groups.size}</b> Groups</span><span><b>${state.games.length}</b> Games</span><span><b>${inst}</b> Ready</span><span><b>${state.games.length - inst}</b> Missing</span>`;
  $('#pc-games-count').textContent = state.games.length;
  $('#group-list').innerHTML = [...groups].map((g) => `<option value="${esc(g)}">`).join('');

  const recent = [...state.games].filter((g) => g.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed);
  const show = (recent.length ? recent : state.games).slice(0, 4);
  $('#home-recent').innerHTML = show.length ? show.map((g) => `<div class="recent" data-launch="${g.id}">${coverHtml(g)}<div class="nm">${esc(g.name)}</div></div>`).join('')
    : `<div class="empty-mini">No games yet. <button class="link-btn" data-nav="library">Add one</button></div>`;
}

async function launch(id) {
  try {
    const g = await c1.library.launch(id);
    toast(`Launching ${g.name}`);
    loadLibrary();
  } catch (e) {
    toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true);
  }
}

$('#lib-items').addEventListener('click', (e) => {
  const card = e.target.closest('.game');
  if (!card) return;
  if (e.target.closest('.play')) launch(card.dataset.id);
  else if (e.target.closest('.more')) openGameMenu(card.dataset.id, e.target.closest('.more'));
});
$('#lib-items').addEventListener('dblclick', (e) => {
  const card = e.target.closest('.game');
  if (card && !e.target.closest('button')) launch(card.dataset.id);
});
$('#home-recent').addEventListener('click', (e) => {
  const r = e.target.closest('[data-launch]');
  if (r) launch(r.dataset.launch);
});

let menuEl = null;
function closeGameMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
function openGameMenu(id, anchor) {
  closeGameMenu();
  const g = state.games.find((x) => x.id === id);
  menuEl = document.createElement('div');
  menuEl.className = 'game-menu';
  menuEl.innerHTML = `
    <button data-a="play">${icon('play')}Play</button>
    <button data-a="edit">${icon('edit')}Edit</button>
    ${g.installed && !/^[a-z][a-z0-9+.-]*:\/\//i.test(g.target) ? `<button data-a="reveal">${icon('folder')}Show in folder</button>` : ''}
    <button data-a="remove" class="danger">${icon('trash')}Remove</button>`;
  document.body.appendChild(menuEl);
  const r = anchor.getBoundingClientRect();
  const mw = 190, mh = menuEl.offsetHeight;
  menuEl.style.left = Math.min(r.right - mw, innerWidth - mw - 10) + 'px';
  menuEl.style.top = (r.bottom + 6 + mh > innerHeight ? r.top - mh - 6 : r.bottom + 6) + 'px';
  menuEl.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    closeGameMenu();
    if (a === 'play') launch(id);
    if (a === 'edit') openGameModal(g);
    if (a === 'reveal') c1.library.reveal(id);
    if (a === 'remove') removeGame(g);
  });
}

async function removeGame(g) {
  await c1.library.remove(g.id);
  toast(`Removed ${g.name}`);
  loadLibrary();
}

$('#lib-filter').addEventListener('input', (e) => { state.libFilter = e.target.value; renderLibrary(); });
$('#lib-sort').addEventListener('change', (e) => { state.libSort = e.target.value; c1.settings.set({ librarySort: state.libSort }); renderLibrary(); });
$('#lib-view').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]');
  if (!b) return;
  state.libView = b.dataset.v;
  c1.settings.set({ libraryView: state.libView });
  renderLibrary();
});

async function refreshStorage() {
  const s = await c1.app.storage();
  if (!s) { $('#storage-text').textContent = 'Storage unavailable'; return; }
  $('#storage-text').textContent = `Storage: ${bytes(s.used)} / ${bytes(s.total)}`;
  $('#storage-fill').style.width = Math.min(100, (s.used / s.total) * 100).toFixed(1) + '%';
}

/* ---- Add / edit modal ---- */
const modal = $('#game-modal');
const form = $('#game-form');
let editing = null;
let pendingCover = null;
let removeCover = false;

function openGameModal(g = null) {
  editing = g;
  pendingCover = null;
  removeCover = false;
  form.reset();
  $('#game-modal-title').textContent = g ? 'Edit game' : 'Add game';
  $('#btn-delete-game').classList.toggle('hidden', !g);
  form.name.value = g?.name || '';
  form.target.value = g?.target || '';
  form.group.value = g?.group || '';
  setCoverPreview(g?.coverUrl || '');
  modal.classList.remove('hidden');
  setTimeout(() => form.name.focus(), 50);
}
function closeModal() { modal.classList.add('hidden'); }
function setCoverPreview(src) {
  $('#cover-preview').src = src || '';
  $('#cover-pick').classList.toggle('has', !!src);
}

$('#btn-add-game').addEventListener('click', () => openGameModal());
document.addEventListener('click', (e) => { if (e.target.closest('[data-add-game]')) openGameModal(); });
modal.addEventListener('mousedown', (e) => { if (e.target === modal) closeModal(); });
$$('[data-close]', modal).forEach((b) => b.addEventListener('click', closeModal));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal(); });

$('#btn-browse').addEventListener('click', async () => {
  const r = await c1.library.pickGame();
  if (!r) return;
  form.target.value = r.path;
  if (!form.name.value.trim()) form.name.value = r.name;
});
$('#cover-pick').addEventListener('click', async () => {
  const r = await c1.library.pickImage();
  if (!r) return;
  pendingCover = r.path;
  removeCover = false;
  setCoverPreview(r.preview);
});
$('#btn-delete-game').addEventListener('click', async () => {
  if (!editing) return;
  closeModal();
  removeGame(editing);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    id: editing?.id,
    name: form.name.value,
    target: form.target.value.trim(),
    group: form.group.value,
    newCoverPath: pendingCover,
    removeCover,
  };
  try {
    await c1.library.save(payload);
    closeModal();
    toast(editing ? 'Game updated' : `${payload.name.trim()} added to your library`);
    loadLibrary();
  } catch (err) {
    toast(String(err.message || err), true);
  }
});

/* ================= Settings ================= */
function fillSettings() {
  $('#set-username').value = state.settings.tiktokUsername || '';
  $('#set-autoconnect').checked = !!state.settings.autoConnect;
  $('#ov-reset-new').checked = state.settings.resetTopsOnNewStream !== false;
}
$('#set-hide-id').addEventListener('change', async (e) => {
  state.settings = await c1.settings.set({ hideIdentity: e.target.checked });
  applyIdentity();
  toast(e.target.checked ? 'Your name and picture are hidden' : 'Your name and picture are showing');
});
$('#btn-save-settings').addEventListener('click', async () => {
  state.settings = await c1.settings.set({
    tiktokUsername: $('#set-username').value.trim().replace(/^@/, ''),
    autoConnect: $('#set-autoconnect').checked,
  });
  if (state.live.status === 'disconnected') $$('[data-connect-form] input').forEach((i) => { i.value = state.settings.tiktokUsername; });
  toast('Settings saved');
});

/* ================= Monthly goals ================= */
const GOAL_DEFS = [
  { k: 'hours', label: 'Hours LIVE', icon: 'clock', c: '#7c5cff', c2: '#3d8bff',
    fmt: (v) => (v < 10 ? v.toFixed(1) : Math.floor(v)) + 'h', unit: 'h', left: (r) => `${r < 10 ? r.toFixed(1) : Math.ceil(r)}h to go` },
  { k: 'validDays', label: 'Valid days', icon: 'target', c: '#00e0c6', c2: '#2fe39a',
    fmt: (v) => String(v), unit: '', left: (r) => `${r} day${r === 1 ? '' : 's'} to go` },
  { k: 'coins', label: 'Coins', icon: 'coin', c: '#ffb547', c2: '#ff7a45',
    fmt: (v) => fmt(v), unit: '', left: (r) => `<span class="with-coin">${icon('coin', 13)}${fmt(r)}</span> to go` },
  { k: 'follows', label: 'New followers', icon: 'userplus', c: '#ff4f9a', c2: '#b45cff',
    fmt: (v) => fmt(v), unit: '', left: (r) => `${fmt(r)} to go` },
];
let goals = null;
const hm = (sec) => { const m = Math.floor(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

function goalCard(d, g) {
  const value = g[d.k] || 0;
  const goal = g.goals[d.k] || 1;
  const pct = Math.min(100, (value / goal) * 100);
  const pacePct = Math.min(100, (g.dayOfMonth / g.daysInMonth) * 100);
  const daysLeft = g.daysInMonth - g.dayOfMonth + 1;
  const remaining = Math.max(0, goal - value);
  let status, cls;
  if (value >= goal) { status = 'Goal reached!'; cls = 'done'; }
  else if (pct >= pacePct - 2) { status = 'On track'; cls = 'ok'; }
  else { status = ''; cls = 'behind'; }
  let foot = value >= goal ? 'Smashed it \u{1F389}' : d.left(d.k === 'hours' ? remaining : Math.ceil(remaining));
  if (d.k === 'validDays' && g.todaySeconds < g.validDaySeconds && value < goal) {
    foot = `Today: ${hm(g.todaySeconds)} / 1h`;
  } else if (value < goal && daysLeft > 0 && d.k !== 'validDays') {
    const per = remaining / daysLeft;
    const perTxt = d.k === 'hours' ? (per < 10 ? per.toFixed(1) : Math.ceil(per)) + 'h/day' : fmt(Math.ceil(per)) + '/day';
    foot += ` \u00b7 ${d.k === 'coins' ? `<span class="with-coin">${icon('coin', 13)}${perTxt}</span>` : perTxt}`;
  }
  return `<div class="goal ${cls}" style="--c:${d.c};--c2:${d.c2}">
    <div class="goal-top"><i>${icon(d.icon)}</i><span>${d.label}</span>${status ? `<em class="goal-badge">${status}</em>` : ''}</div>
    <div class="goal-val">${d.k === 'coins' ? icon('coin', 24) : ''}<b>${d.fmt(value)}</b><span>/ ${d.fmt(goal)}</span></div>
    <div class="goal-bar"><span style="width:${pct.toFixed(1)}%"></span><i class="pace" style="left:${pacePct.toFixed(1)}%" title="Where you should be today"></i></div>
    <div class="goal-foot"><span>${foot}</span><span>${Math.floor(pct)}%</span></div>
  </div>`;
}

let statRange = localStorage.getItem('c1-stat-range') === 'today' ? 'today' : 'month';
function todayCard(d, g) {
  const t = g.today || { hours: 0, coins: 0, follows: 0, valid: false };
  const c = `style="--c:${d.c};--c2:${d.c2}"`;
  if (d.k === 'validDays') {
    const pct = Math.min(100, (g.todaySeconds / g.validDaySeconds) * 100);
    const done = t.valid;
    return `<div class="goal ${done ? 'done' : 'ok'}" ${c}>
      <div class="goal-top"><i>${icon(d.icon)}</i><span>Valid day</span>${done ? '<em class="goal-badge">Counted!</em>' : ''}</div>
      <div class="goal-val"><b>${done ? 'Yes' : 'Not yet'}</b></div>
      <div class="goal-bar"><span style="width:${pct.toFixed(1)}%"></span></div>
      <div class="goal-foot"><span>${done ? 'Today counts as a valid day 🎉' : `${hm(g.todaySeconds)} / 1h LIVE today`}</span><span>${Math.floor(pct)}%</span></div>
    </div>`;
  }
  const value = t[d.k] || 0;
  const daily = (g.goals[d.k] || 1) / g.daysInMonth;
  const goal = d.k === 'hours' ? Math.round(daily * 10) / 10 : Math.max(1, Math.ceil(daily));
  const pct = Math.min(100, (value / goal) * 100);
  const label = { hours: 'Hours LIVE today', coins: 'Coins today', follows: 'New followers today' }[d.k] || d.label;
  const foot = value >= goal ? 'Daily target hit 🎉' : `${d.k === 'coins' ? `<span class="with-coin">${icon('coin', 13)}${fmt(Math.ceil(goal - value))}</span>` : d.k === 'hours' ? (goal - value).toFixed(1) + 'h' : fmt(Math.ceil(goal - value))} to hit today's target`;
  return `<div class="goal ${value >= goal ? 'done' : 'ok'}" ${c}>
    <div class="goal-top"><i>${icon(d.icon)}</i><span>${label}</span>${value >= goal ? '<em class="goal-badge">Done!</em>' : ''}</div>
    <div class="goal-val">${d.k === 'coins' ? icon('coin', 24) : ''}<b>${d.fmt(value)}</b><span>/ ${d.fmt(goal)}</span></div>
    <div class="goal-bar"><span style="width:${pct.toFixed(1)}%"></span></div>
    <div class="goal-foot"><span>${foot}</span><span>${Math.floor(pct)}%</span></div>
  </div>`;
}
function renderGoals(g) {
  if (!g) return;
  goals = g;
  const html = GOAL_DEFS.map((d) => (statRange === 'today' ? todayCard(d, g) : goalCard(d, g))).join('');
  $('#home-goals').innerHTML = html;
  $('#live-goals').innerHTML = html;
  const daysLeft = g.daysInMonth - g.dayOfMonth;
  const sub = statRange === 'today' ? new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
  const t = `LIVE Stats <small>${sub}</small>`;
  $('#home-goals-title').innerHTML = t;
  $('#live-goals-title').innerHTML = t;
  $$('[data-sr]').forEach((b) => b.classList.toggle('active', b.dataset.sr === statRange));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sr]'); if (!b) return;
  statRange = b.dataset.sr; localStorage.setItem('c1-stat-range', statRange);
  renderGoals(goals);
});
c1.goals.onUpdate(renderGoals);
c1.goals.get().then(renderGoals);
setInterval(() => c1.goals.get().then(renderGoals), 60000);

const goalsModal = $('#goals-modal');
const goalsForm = $('#goals-form');
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-edit-goals]')) {
    for (const k of ['hours', 'validDays', 'coins', 'follows']) goalsForm[k].value = goals?.goals[k] ?? '';
    goalsModal.classList.remove('hidden');
    setTimeout(() => goalsForm.hours.focus(), 50);
  }
  if (e.target.closest('[data-close-goals]')) goalsModal.classList.add('hidden');
});
goalsModal.addEventListener('mousedown', (e) => { if (e.target === goalsModal) goalsModal.classList.add('hidden'); });
goalsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const g = {};
  for (const k of ['hours', 'validDays', 'coins', 'follows']) g[k] = Number(String(goalsForm[k].value).replace(/[^\d.]/g, ''));
  renderGoals(await c1.goals.set(g));
  goalsModal.classList.add('hidden');
  toast('Goals saved');
});

/* ================= Overlay Customize window ================= */
const custModal = $('#cust-modal');
const custForm = $('#cust-form');
let custTarget = null;
function fillCustomize(c) {
  for (const [k, v] of Object.entries(c)) {
    const f = custForm.elements[k];
    if (!f) continue;
    if (f.type === 'checkbox') f.checked = !!v; else f.value = v;
  }
  custForm.querySelectorAll('[data-show]').forEach((o) => { o.textContent = custForm.elements[o.dataset.show].value + (o.dataset.unit || ''); });
}
function readCustomize() {
  const c = {};
  for (const k of Object.keys(CUSTOM_DEFAULTS)) {
    const f = custForm.elements[k];
    if (!f) continue;
    c[k] = f.type === 'checkbox' ? f.checked : (f.type === 'range' || f.type === 'number') ? Number(f.value) : f.value;
  }
  return c;
}
function openCustomize(o, card) {
  custTarget = { o, card, before: JSON.stringify(goalPrefs(o)) };
  $('#cust-title').textContent = `${o.name} settings`;
  fillCustomize(goalPrefs(o).custom);
  custModal.classList.remove('hidden');
}
function applyCustomize() {
  if (!custTarget) return;
  const { o, card } = custTarget;
  const p = goalPrefs(o);
  p.custom = { ...p.custom, ...readCustomize() };
  saveGoalPrefs(o, p);
  refreshGoalCard(card, o);
  $('#cust-preview').src = withPreview(goalUrl(o, true));
}
custForm.addEventListener('input', () => {
  custForm.querySelectorAll('[data-show]').forEach((o) => { o.textContent = custForm.elements[o.dataset.show].value + (o.dataset.unit || ''); });
  clearTimeout(custForm._t); custForm._t = setTimeout(applyCustomize, 150);
});
custForm.addEventListener('submit', (e) => { e.preventDefault(); applyCustomize(); custModal.classList.add('hidden'); toast('Overlay style saved'); });
$('#cust-reset').addEventListener('click', () => {
  if (!custTarget) return;
  fillCustomize({ ...CUSTOM_DEFAULTS, fill1: METRIC_FILL[custTarget.o.metric][0], fill2: METRIC_FILL[custTarget.o.metric][1] });
  applyCustomize();
});
$('#cust-test').addEventListener('click', () => {
  if (!custTarget) return;
  if (custTarget.o.metric === 'likes') for (let i = 0; i < 4; i++) setTimeout(() => c1.tiktok.simulate('like'), i * 150);
  else c1.tiktok.simulate('gift');
  $('#cust-preview').src = goalUrl(custTarget.o, true);
});
custModal.addEventListener('mousedown', (e) => { if (e.target === custModal) { applyCustomize(); custModal.classList.add('hidden'); } });
$$('[data-close-cust]').forEach((b) => b.addEventListener('click', () => {
  // Cancel: put back what it was before opening
  if (custTarget) { const { o, card, before } = custTarget; saveGoalPrefs(o, JSON.parse(before)); refreshGoalCard(card, o); }
  custModal.classList.add('hidden');
}));
const _openCustomize = openCustomize;
openCustomize = function (o, card) { _openCustomize(o, card); $('#cust-preview').src = withPreview(goalUrl(o, true)); };

/* ================= Coin Jar info ================= */
function showJar(j) { const el = $('#jar-info'); if (el && j) el.innerHTML = j.total ? `${icon('coin', 14)} ${fmt(j.total)} in the jar` : 'Jar is empty'; }
c1.jar.onUpdate(showJar);
setTimeout(() => c1.jar.get().then(showJar), 500);

/* ================= Past LIVEs ================= */
let pastLives = [];
let pastFilter = 'month';
const dur = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m`; };
const timeOf = (t) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function pastItem(p) {
  const d = new Date(p.startedAt);
  const top = p.topGifters?.[0];
  const gifters = (p.topGifters || []).map((g, i) => `
    <li><span class="rk">${i + 1}</span>${avatarHtml(g)}<span class="nm">${esc(g.name)}</span><span class="cn">${icon('coin', 14)}${fmt(g.coins)}</span></li>`).join('');
  return `<details class="past-item" data-id="${p.id}">
    <summary>
      <div class="past-date"><b>${d.getDate()}</b><span>${d.toLocaleDateString(undefined, { month: 'short' })}</span></div>
      <div class="past-main">
        <div class="past-title">${d.toLocaleDateString(undefined, { weekday: 'long' })} <span class="muted">${timeOf(p.startedAt)} \u2013 ${timeOf(p.endedAt)}</span></div>
        <div class="past-sub muted">${p.title ? esc(p.title) + ' \u00b7 ' : ''}@${esc(p.username)}</div>
      </div>
      <div class="past-stats">
        <span title="Length">${icon('clock', 15)}<b>${dur(p.seconds)}</b></span>
        <span title="Coins" class="coins">${icon('coin', 15)}<b>${fmt(p.coins)}</b></span>
        <span title="Peak viewers">${icon('eye', 15)}<b>${fmt(p.peakViewers)}</b></span>
        <span title="Likes">${icon('heart', 15)}<b>${fmt(p.likes)}</b></span>
        <span title="New followers">${icon('userplus', 15)}<b>${fmt(p.follows)}</b></span>
      </div>
      <div class="past-top">${top ? `${avatarHtml(top)}<div><span class="muted tiny">Top gifter</span><b>${esc(top.name)}</b></div>` : '<span class="muted tiny">No gifts</span>'}</div>
      <i class="past-chev">${icon('more', 16)}</i>
    </summary>
    <div class="past-detail">
      <div class="past-grid">
        <div><span>Gifts</span><b>${fmt(p.gifts)}</b></div>
        <div><span>Comments</span><b>${fmt(p.comments)}</b></div>
        <div><span>Shares</span><b>${fmt(p.shares)}</b></div>
        <div><span>Coins / hour</span><b class="with-coin">${icon('coin', 18)}${fmt(Math.round(p.coins / Math.max(p.seconds / 3600, 1 / 60)))}</b></div>
      </div>
      <div class="past-gifters">
        <div class="muted tiny">Top gifters</div>
        ${gifters ? `<ol>${gifters}</ol>` : '<div class="muted">Nobody sent gifts this stream.</div>'}
      </div>
      <div class="row-end"><button class="btn btn-ghost btn-sm danger-text" data-del-past="${p.id}">${icon('trash')}Remove</button></div>
    </div>
  </details>`;
}

function renderPast() {
  const now = new Date();
  const inMonth = (p) => { const d = new Date(p.startedAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); };
  const items = pastFilter === 'month' ? pastLives.filter(inMonth) : pastLives;
  const totS = items.reduce((a, p) => a + p.seconds, 0);
  const totC = items.reduce((a, p) => a + p.coins, 0);
  $('#past-summary').innerHTML = items.length
    ? `${items.length} stream${items.length === 1 ? '' : 's'} \u00b7 ${dur(totS)} LIVE \u00b7 <span class="with-coin">${icon('coin', 13)}${fmt(totC)}</span>`
    : '';
  $('#past-list').innerHTML = items.length ? items.map(pastItem).join('')
    : `<div class="empty-mini">${pastLives.length ? 'No streams this month yet.' : 'Your streams will show up here after you go LIVE with CreatorOne connected.'}</div>`;
}
c1.history.get().then((h) => { pastLives = h; renderPast(); });
c1.history.onUpdate((h) => { pastLives = h; renderPast(); });
$('#past-filter').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pf]');
  if (!b) return;
  pastFilter = b.dataset.pf;
  $$('#past-filter .chip').forEach((c) => c.classList.toggle('active', c === b));
  renderPast();
});
$('#past-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del-past]');
  if (!b) return;
  const id = b.dataset.delPast;
  if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.lastChild.textContent = 'Click again to remove'; return; }
  pastLives = await c1.history.remove(id);
  renderPast();
  toast('Stream removed');
});

/* ================= Tutorials ================= */
const TUT_COLORS = { 'Getting started': '#00e0c6', Overlays: '#7c5cff', Streaming: '#ff4f9a', Games: '#3d8bff', App: '#ffb547' };
let tutCat = 'All';
const tutDone = new Set((() => { try { return JSON.parse(localStorage.getItem('tutDone') || '[]'); } catch { return []; } })());
function saveTutDone() { try { localStorage.setItem('tutDone', JSON.stringify([...tutDone])); } catch {} }

function renderTutorials() {
  const cats = ['All', ...new Set(TUTORIALS.map((t) => t.cat))];
  $('#tut-cats').innerHTML = cats.map((c) => `<button class="chip ${c === tutCat ? 'active' : ''}" data-tcat="${esc(c)}">${esc(c)}</button>`).join('');
  const f = ($('#tut-filter').value || '').toLowerCase();
  const list = TUTORIALS.filter((t) => (tutCat === 'All' || t.cat === tutCat) &&
    (!f || (t.title + ' ' + t.desc + ' ' + t.steps.map((s) => s.t + ' ' + s.d).join(' ')).toLowerCase().includes(f)));
  $('#tut-grid').innerHTML = list.length ? list.map((t) => `
    <button class="tut-card" data-tut="${t.id}" style="--c:${TUT_COLORS[t.cat] || '#7c5cff'}">
      <div class="tut-top"><i>${icon(t.icon, 20)}</i><span class="tut-cat">${esc(t.cat)}</span>${tutDone.has(t.id) ? '<span class="tut-done">Done</span>' : ''}</div>
      <h3>${esc(t.title)}</h3>
      <p class="muted">${esc(t.desc)}</p>
      <div class="tut-meta"><span>${icon('clock', 14)}${t.mins} min</span><span>${t.steps.length} steps</span>${t.video ? `<span>${icon('play', 12)}Video</span>` : ''}</div>
    </button>`).join('') : `<div class="empty-mini">No tutorials match \u201c${esc(f)}\u201d</div>`;
}
function showTutList() {
  $('#tut-detail').classList.add('hidden');
  $('#tut-list').classList.remove('hidden');
  renderTutorials();
}
function openTutorial(id) {
  const t = TUTORIALS.find((x) => x.id === id);
  if (!t) return;
  const c = TUT_COLORS[t.cat] || '#7c5cff';
  $('#tut-detail').innerHTML = `
    <button class="btn btn-ghost btn-sm tut-back" data-tut-back>${icon('arrowLeft')}All tutorials</button>
    <div class="tut-hero" style="--c:${c}">
      <i>${icon(t.icon, 26)}</i>
      <div><div class="eyebrow" style="color:${c}">${esc(t.cat)} \u00b7 ${t.mins} min</div><h1>${esc(t.title)}</h1><p class="muted">${esc(t.desc)}</p></div>
    </div>
    ${t.video ? `<button class="btn btn-ghost tut-video" data-ext="${esc(t.video)}">${icon('play')}Watch the video</button>` : ''}
    <ol class="tut-steps" style="--c:${c}">
      ${t.steps.map((s, i) => `<li><span class="n">${i + 1}</span><div><b>${esc(s.t)}</b><p>${esc(s.d)}</p></div></li>`).join('')}
    </ol>
    <div class="tut-actions">
      ${t.go ? `<button class="btn btn-primary" data-nav="${t.go}">${icon('external')}Open ${esc(titles[t.go] || t.go)}</button>` : ''}
      <button class="btn btn-ghost" data-tut-done="${t.id}">${tutDone.has(t.id) ? 'Marked as done \u2713' : 'Mark as done'}</button>
    </div>`;
  $('#tut-list').classList.add('hidden');
  $('#tut-detail').classList.remove('hidden');
  $('.page[data-page="tutorials"]').scrollTop = 0;
}
$('#tut-grid').addEventListener('click', (e) => { const c = e.target.closest('[data-tut]'); if (c) openTutorial(c.dataset.tut); });
$('#tut-cats').addEventListener('click', (e) => { const c = e.target.closest('[data-tcat]'); if (c) { tutCat = c.dataset.tcat; renderTutorials(); } });
$('#tut-filter').addEventListener('input', renderTutorials);
$('#tut-detail').addEventListener('click', (e) => {
  if (e.target.closest('[data-tut-back]')) showTutList();
  const d = e.target.closest('[data-tut-done]');
  if (d) {
    const id = d.dataset.tutDone;
    tutDone.has(id) ? tutDone.delete(id) : tutDone.add(id);
    saveTutDone();
    d.textContent = tutDone.has(id) ? 'Marked as done \u2713' : 'Mark as done';
  }
});

/* ================= LIVE games (placeholders for now) ================= */
const LIVE_GAMES = [
  { id: 'drink-ocean', name: 'Drink the Ocean', emoji: '\u{1F30A}', extra: '\u{1F964}', c1: '#0b6bd3', c2: '#00d4ff', ready: false, // set back to true when the game is finished
    desc: 'Drink a whole lagoon dry with a straw. Your chat pours the water back in, fills your bladder, locks the porta-potties and resets the level.' },
  { id: 'clear-snow', name: 'Clear the Snow', emoji: '\u2744\uFE0F', extra: '\u26C4', c1: '#5b7cff', c2: '#c9e6ff',
    desc: 'Shovel away the snow until the screen is clear.' },
  { id: 'cut-grass', name: 'Cut the Grass', emoji: '\u{1F33F}', extra: '\u{1F69C}', c1: '#1f9d4c', c2: '#9be15d',
    desc: 'Mow the overgrown lawn together, row by row.' },
  { id: 'ball-pit', name: 'Clean the Ball Pit', emoji: '\u{1F534}', extra: '\u{1F7E1}', c1: '#ff4f9a', c2: '#ffb547',
    desc: 'Clear every last ball out of the ball pit.' },
];
/* gift events per game: which gift triggers what */
const GAME_EVENTS = {
  'drink-ocean': [
    { k: 'add', bad: 1, em: '💦', n: 'Add water', d: 'Pours 5% of the lagoon back in', gift: 'Doughnut' },
    { k: 'fill', bad: 1, em: '💧', n: 'Fill bladder', d: 'Bladder full straight away', gift: 'Perfume' },
    { k: 'tiny', bad: 1, em: '🤏', n: 'Tiny bladder', d: 'Bladder holds half for 30s', gift: 'Rosa' },
    { k: 'lock', bad: 1, em: '🔒', n: 'Lock porta-potties', d: 'Door shut for 30s, no peeing', gift: 'Hand Hearts' },
    { k: 'slow', bad: 1, em: '🐢', n: 'Slow sips', d: 'Drinks 3× slower for 30s', gift: 'Ice Cream Cone' },
    { k: 'downgrade', bad: 1, em: '⬇️', n: 'Downgrade straw', d: 'One straw worse for 60s', gift: 'Confetti' },
    { k: 'reset', bad: 1, em: '🔄', n: 'Reset', d: 'Lagoon back to full (or the last Save)', gift: 'Galaxy' },
    { k: 'fullreset', bad: 1, em: '💥', n: 'Full reset', d: 'Back to level 1: water, money, straws, upgrades', gift: 'TikTok Universe' },
    { k: 'jail', bad: 1, em: '⛓️', n: 'Jail', d: 'Locked in a cage for 20s: can’t move or drink', gift: 'Corgi' },
    { k: 'blind', bad: 1, em: '🙈', n: 'Blindness', d: 'Screen goes dark for 12s', gift: 'Sunglasses' },
    { k: 'drink', bad: 0, em: '🥤', n: 'Drink water', d: 'Drinks 5% of the lagoon for you', gift: 'Rose' },
    { k: 'empty', bad: 0, em: '🚽', n: 'Empty bladder', d: 'Bladder empty straight away', gift: 'TikTok' },
    { k: 'bigger', bad: 0, em: '🫙', n: 'Bigger bladder', d: 'Bladder holds double for 60s', gift: 'Finger Heart' },
    { k: 'unlock', bad: 0, em: '🔓', n: 'Unlock porta-potties', d: 'Opens a locked porta-potty', gift: 'Cap' },
    { k: 'turbo', bad: 0, em: '⚡', n: 'Turbo sips', d: 'Drinks 3× faster for 30s', gift: 'GG' },
    { k: 'upgrade', bad: 0, em: '⬆️', n: 'Upgrade straw', d: 'One straw better for 60s', gift: 'Money Gun' },
    { k: 'treasure', bad: 0, em: '💎', n: 'Treasure drop', d: '3 treasures land next to you', gift: 'Friendship Necklace' },
    { k: 'unjail', bad: 0, em: '🗝️', n: 'Unjail', d: 'Breaks you out of jail', gift: 'Hat and Mustache' },
    { k: 'save', bad: 0, em: '💾', n: 'Save', d: 'Checkpoint: a Reset only goes back to here', gift: 'Swan' },
  ],
};
function gameCfg(id) {
  const all = state.settings.gamePrefs || {};
  const saved = all[id] || {};
  const events = {};
  for (const ev of GAME_EVENTS[id] || []) events[ev.k] = saved.events && ev.k in saved.events ? saved.events[ev.k] : ev.gift;
  return { ...saved, events };
}
function saveGameCfg(id, cfg) {
  state.settings.gamePrefs = { ...(state.settings.gamePrefs || {}), [id]: cfg };
  c1.settings.set({ gamePrefs: state.settings.gamePrefs });
  syncLinks(); // an open game window picks the new gifts up by itself
}
function gameQuery(id, extra = {}) {
  const g = gameCfg(id);
  const ev = Object.entries(g.events).filter(([, gift]) => gift).map(([k, gift]) => `${k}:${gift}`).join('|');
  return { ev, ...extra };
}
function renderLiveGames() {
  $('#live-games-count').textContent = LIVE_GAMES.length;
  $('#lg-grid').innerHTML = LIVE_GAMES.map((g) => {
    return `
    <div class="lg-card ${g.ready ? 'ready' : ''}" data-game="${g.id}" style="--c1:${g.c1};--c2:${g.c2}">
      <div class="lg-art">
        <span class="lg-emoji">${g.emoji}</span><span class="lg-extra">${g.extra}</span>
        <span class="lg-soon ${g.ready ? 'new' : ''}">${g.ready ? 'Ready to play' : 'Coming soon'}</span>
      </div>
      <div class="lg-body">
        <h3>${esc(g.name)}</h3>
        <p class="muted">${esc(g.desc)}</p>
        <div class="lg-actions">
          <button class="btn btn-primary btn-sm" data-gplay ${g.ready ? '' : 'disabled'}>${icon('play')}Play</button>
          <button class="btn btn-ghost btn-sm" data-gset ${g.ready ? '' : 'disabled'}>${icon('gift')}Gift events</button>
        </div>
      </div>
    </div>`;
  }).join('');
}
$('#lg-grid').addEventListener('click', async (e) => {
  const card = e.target.closest('[data-game]');
  if (!card) return;
  const g = LIVE_GAMES.find((x) => x.id === card.dataset.game);
  if (e.target.closest('[data-gplay]')) { await c1.game.open({ id: g.id, title: g.name, query: gameQuery(g.id, { k: 'game-' + g.id }) }); toast(`${g.name} opened fullscreen. Press Esc for the menu, F11 to leave fullscreen.`); }
  if (e.target.closest('[data-gset]')) openGameEvents(g);
});
/* ---- Gift events window ---- */
const gevModal = document.createElement('div');
gevModal.className = 'modal-back hidden'; gevModal.id = 'gev-modal';
document.body.appendChild(gevModal);
let gevGame = null;
function gevRow(ev, gift) {
  const g = findGift(gift);
  return `<div class="gev-row" data-ev="${ev.k}">
    <div class="gev-name"><span class="gev-em">${ev.em}</span><div><b>${esc(ev.n)}</b><small>${esc(ev.d)}</small></div></div>
    <div class="gift-search">
      <span class="gs-icon" data-gs-icon>${gift ? giftIconHtml({ gift }) : '–'}</span>
      <input data-gs value="${esc(gift)}" placeholder="No gift" autocomplete="off" spellcheck="false">
      <span class="gs-coins">${g ? `${icon('coin', 14)}${fmt(g.coins)}` : ''}</span>
    </div>
    <button class="icon-btn" data-ev-clear title="No gift">${icon('x')}</button>
    <button class="icon-btn" data-ev-test title="Test this event" ${gift ? '' : 'disabled'}>${icon('play')}</button>
  </div>`;
}
function openGameEvents(g) {
  gevGame = g;
  const cfg = gameCfg(g.id), evs = GAME_EVENTS[g.id] || [];
  const col = (bad) => evs.filter((e) => !!e.bad === bad).map((e) => gevRow(e, cfg.events[e.k])).join('');
  gevModal.innerHTML = `<div class="modal glass gev-modal">
    <div class="modal-head"><h3>${esc(g.name)} · Gift events</h3><button type="button" class="icon-btn" data-close-gev>${icon('x')}</button></div>
    <p class="muted gev-intro">${esc(g.desc)} Pick which gift sets off each event. A gift streak sets it off once per gift.</p>
    <div class="gev-cols">
      <div class="gev-col bad"><h4>Makes it harder</h4>${col(true)}</div>
      <div class="gev-col good"><h4>Helps you</h4>${col(false)}</div>
    </div>
    <div class="modal-foot">
      <span class="muted tiny">Changes show up in the open game straight away.</span>
      <div class="spacer"></div>
      <button type="button" class="btn btn-ghost danger-text" data-greset>${icon('refresh')}Restart game</button>
      <button type="button" class="btn btn-primary" data-close-gev>Done</button>
    </div>
  </div>`;
  gevModal.classList.remove('hidden');
}
function evSet(row, gift) {
  const cfg = gameCfg(gevGame.id);
  cfg.events[row.dataset.ev] = gift;
  saveGameCfg(gevGame.id, cfg);
  const ev = GAME_EVENTS[gevGame.id].find((e) => e.k === row.dataset.ev);
  row.outerHTML = gevRow(ev, gift);
}
gevModal.addEventListener('click', async (e) => {
  if (e.target === gevModal || e.target.closest('[data-close-gev]')) { gevModal.classList.add('hidden'); return; }
  const row = e.target.closest('[data-ev]');
  if (row && e.target.closest('[data-ev-clear]')) evSet(row, '');
  if (row && e.target.closest('[data-ev-test]')) {
    const gift = gameCfg(gevGame.id).events[row.dataset.ev];
    if (gift) { const g = findGift(gift); c1.tiktok.simulate('gift', g ? g.name : gift, g ? g.coins : 1); toast(`Sent a test ${gift}`); }
  }
  const rb = e.target.closest('[data-greset]');
  if (rb) {
    if (rb.dataset.confirm !== '1') { rb.dataset.confirm = '1'; rb.lastChild.textContent = 'Click again to restart'; setTimeout(() => { rb.dataset.confirm = ''; rb.lastChild.textContent = 'Restart game'; }, 3000); return; }
    rb.dataset.confirm = ''; rb.lastChild.textContent = 'Restart game';
    await c1.game.open({ id: gevGame.id, title: gevGame.name, query: gameQuery(gevGame.id, { k: 'game-' + gevGame.id, reset: Date.now() }) });
    toast(`${gevGame.name} restarted`);
  }
});
renderLiveGames();
$('#lib-tabs').addEventListener('click', (e) => {
  const t = e.target.closest('[data-ltab]');
  if (!t) return;
  const pc = t.dataset.ltab === 'pc';
  $$('#lib-tabs .lib-tab').forEach((b) => b.classList.toggle('active', b === t));
  $('#live-games-tab').classList.toggle('hidden', pc);
  $('#pc-games-tab').classList.toggle('hidden', !pc);
  $('.page[data-page="library"] .pc-only').classList.toggle('hidden', !pc);
  if (pc) refreshStorage();
});

/* ================= Window buttons ================= */
$('#winctl').addEventListener('click', (e) => {
  const b = e.target.closest('[data-win]');
  if (!b) return;
  if (b.dataset.win === 'min') c1.win.minimize();
  if (b.dataset.win === 'max') c1.win.toggleMaximize();
  if (b.dataset.win === 'close') c1.win.close();
});
function setMaxIcon(max) {
  document.documentElement.classList.toggle('maximized', !!max);
  $('#max-ico').innerHTML = max
    ? '<rect x="1.75" y="3.75" width="6.5" height="6.5" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4 3.75V2.9c0-.6.5-1.15 1.15-1.15h4c.6 0 1.1.5 1.1 1.15v4c0 .6-.5 1.1-1.1 1.1H8.25" fill="none" stroke="currentColor" stroke-width="1.2"/>'
    : '<rect x="1.75" y="1.75" width="8.5" height="8.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.2"/>';
  $('[data-win=max]').title = max ? 'Restore' : 'Maximise';
}
c1.win.onMaximized(setMaxIcon);

// Drag the window edges to resize.
$$('#rz [data-e]').forEach((h) => {
  h.addEventListener('pointerdown', async (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    const edge = h.dataset.e;
    const sx = e.screenX, sy = e.screenY;
    const b0 = await c1.win.getBounds();
    let raf = 0, last = null;
    const move = (ev) => {
      const dx = ev.screenX - sx, dy = ev.screenY - sy;
      const b = { ...b0 };
      if (edge.includes('e')) b.width = b0.width + dx;
      if (edge.includes('s')) b.height = b0.height + dy;
      if (edge.includes('w')) { b.width = b0.width - dx; b.x = b0.x + Math.min(dx, b0.width - 1080); }
      if (edge.includes('n')) { b.height = b0.height - dy; b.y = b0.y + Math.min(dy, b0.height - 680); }
      last = b;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; c1.win.setBounds(last); });
    };
    const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
  });
});
c1.win.isMaximized().then(setMaxIcon);
$('.topbar').addEventListener('dblclick', (e) => { if (!e.target.closest('button, .user-chip, input')) c1.win.toggleMaximize(); });

/* ================= Top Gift / Top Streak + gift list ================= */
$('#ov-reset-new').addEventListener('change', async (e) => {
  state.settings = await c1.settings.set({ resetTopsOnNewStream: e.target.checked });
});
$('#btn-reset-tops').addEventListener('click', async () => { await c1.tiktok.resetTops(); toast('Top Gift and Top Streak reset'); });
function showGiftCount(info) {
  $('#gift-count').textContent = info.count
    ? `${info.count.toLocaleString()} TikTok gifts loaded`
    : 'Gift list not downloaded yet';
}
async function pollGifts(tries = 0) {
  const info = await c1.gifts.info();
  showGiftCount(info);
  if (info.count && !giftList.length) loadGiftList();
  if (!info.count && tries < 20) setTimeout(() => pollGifts(tries + 1), 1500);
}
$('#btn-refresh-gifts').addEventListener('click', async () => {
  const b = $('#btn-refresh-gifts');
  b.disabled = true; b.classList.add('loading');
  $('#gift-count').textContent = 'Updating gift list…';
  const info = await c1.gifts.refresh();
  showGiftCount(info);
  loadGiftList();
  b.disabled = false; b.classList.remove('loading');
  toast(info.count ? `Gift list updated: ${info.count.toLocaleString()} gifts` : 'Couldn\u2019t download the gift list. Check your internet.', !info.count);
  $$('#overlay-grid iframe').forEach((f) => { f.src = f.src; });
});

/* ================= In-app updates ================= */
let updHidden = false;
function renderUpdate(u = {}) {
  const bar = $('#update-bar');
  const show = (u.state === 'downloading' || u.state === 'ready') && !updHidden;
  bar.classList.toggle('hidden', !show);
  bar.classList.toggle('ready', u.state === 'ready');
  if (u.state === 'downloading') {
    $('#ub-title').textContent = `Update available: v${u.version}`;
    $('#ub-sub').textContent = `Downloading\u2026 ${u.percent || 0}%`;
    $('#ub-fill').style.width = (u.percent || 0) + '%';
  }
  if (u.state === 'ready') {
    $('#ub-title').textContent = `Update ready: v${u.version}`;
    $('#ub-sub').textContent = 'Restart CreatorOne to finish updating.';
    $('#ub-fill').style.width = '100%';
  }
  $('#btn-update-now').classList.toggle('hidden', u.state !== 'ready');
  const map = {
    unsupported: 'Automatic updates work in the installed version of CreatorOne.',
    idle: 'Updates', checking: 'Checking for updates\u2026', latest: 'You\u2019re on the latest version.',
    downloading: `Downloading v${u.version}\u2026 ${u.percent || 0}%`, ready: `v${u.version} is ready. Restart to update.`,
    error: 'Couldn\u2019t check for updates right now.',
  };
  $('#upd-status').textContent = map[u.state] || 'Updates';
  $('#btn-check-update').disabled = u.state === 'unsupported' || u.state === 'checking' || u.state === 'downloading';
}
c1.update.onStatus((u) => { if (u.state === 'ready') updHidden = false; renderUpdate(u); if (u.state === 'ready') toast(`CreatorOne v${u.version} is ready to install`); });
c1.update.get().then(renderUpdate);
$('#btn-update-now').addEventListener('click', () => c1.update.install());
$('#btn-update-hide').addEventListener('click', () => { updHidden = true; $('#update-bar').classList.add('hidden'); });
$('#btn-check-update').addEventListener('click', async () => renderUpdate(await c1.update.check()));

boot();

/* ================= Report a problem ================= */
{
  const m = $('#report-modal'), f = $('#report-form');
  c1.app.info().then((i) => $('#report-btn').classList.toggle('hidden', !i.reportsOn)); // shown once a Discord webhook is set in config.json
  $('#report-btn').addEventListener('click', () => { f.reset(); f.screenshot.checked = true; m.classList.remove('hidden'); setTimeout(() => f.text.focus(), 50); });
  $$('[data-close-report]').forEach((b) => b.addEventListener('click', () => m.classList.add('hidden')));
  m.addEventListener('mousedown', (e) => { if (e.target === m) m.classList.add('hidden'); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#report-send'); btn.disabled = true; btn.textContent = 'Sending…';
    const data = { kind: f.kind.value, text: f.text.value, screenshot: f.screenshot.checked };
    try {
      if (data.screenshot) { m.classList.add('hidden'); await new Promise((r) => setTimeout(r, 250)); } // screenshot of the app, not the form
      await c1.report.send(data);
      m.classList.add('hidden'); toast('Thanks! Your report was sent.');
    } catch (err) {
      m.classList.remove('hidden');
      toast(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
    }
    btn.disabled = false; btn.textContent = 'Send report';
  });
}
