// Shared overlay client: connects to CreatorOne and receives live data.
(function () {
  const params = new URLSearchParams(location.search);
  // Size: draws the overlay bigger/smaller itself, so text stays sharp (shrinking it in LIVE Studio makes it pixelated)
  { const z = Number(params.get('zoom')); if (z > 0) document.documentElement.style.setProperty('--zoom', String(Math.max(0.1, Math.min(4, z / 100)))); }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => {
    n = Number(n) || 0;
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return n.toLocaleString();
  };
  const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const initials = (s) => String(s || '?').replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  const avatar = (u, cls = 'av') => {
    const h = hue(u?.name || '');
    const fb = `<div class="${cls}" style="background:linear-gradient(135deg,hsl(${h} 70% 55%),hsl(${(h + 50) % 360} 70% 45%))">${esc(initials(u?.name))}</div>`;
    return u?.avatar ? `<img class="${cls}" src="${esc(u.avatar)}" referrerpolicy="no-referrer" alt="" data-fb="${esc(initials(u.name))}">` : fb;
  };
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.dataset.fb) {
      const d = document.createElement('div'); d.className = img.className; d.textContent = img.dataset.fb;
      d.style.background = 'linear-gradient(135deg,#7c5cff,#00e0c6)'; img.replaceWith(d);
    }
  }, true);

  // Live settings: links carry ?k=<overlay>. When the settings for that overlay change in CreatorOne,
  // the page reloads itself with the new settings, so links added to TikTok LIVE Studio never need re-copying.
  const myKey = params.get('k');
  const KEEP = ['k', 'preview', 'port', 'reset', 'debug'];
  const norm = (sp) => { const a = []; sp.forEach((v, k) => { if (!KEEP.includes(k)) a.push([k, v]); }); a.sort((x, y) => (x[0] + '=' + x[1]).localeCompare(y[0] + '=' + y[1])); return new URLSearchParams(a).toString(); };
  function applyConfig(links) {
    if (!myKey || !links || typeof links[myKey] !== 'string') return;
    const want = new URLSearchParams(links[myKey]);
    if (norm(want) === norm(params)) return;
    for (const k of KEEP) if (params.has(k)) want.set(k, params.get(k));
    location.replace(location.pathname + '?' + want.toString());
  }

  const handlers = {};
  let lastCfg = null; // the last game settings, for scripts that start later
  function on(type, fn) { (handlers[type] = handlers[type] || []).push(fn); if (type === 'gamecfg' && lastCfg) fn(lastCfg); }
  function emit(type, data) { if (type === 'gamecfg') lastCfg = data; (handlers[type] || []).forEach((fn) => fn(data)); }

  // Hosted on the web (https) or served by the app itself: either way the live data comes from
  // the CreatorOne app running on this PC.
  const isLocal = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const PORT = params.get('port') || (isLocal ? location.port : '21213') || '21213';
  const APP = `127.0.0.1:${PORT}`;
  const hosts = isLocal ? [location.host] : [APP, `localhost:${PORT}`];
  let attempt = 0;
  const game = (/\/games\/([a-z0-9-]+)(\.html)?$/i.exec(location.pathname) || [])[1]; // a LIVE game tells the app which one it is

  function connect() {
    const ws = new WebSocket(`ws://${hosts[attempt++ % hosts.length]}/ws${game ? '?game=' + game : ''}`);
    ws.onmessage = (m) => {
      let msg; try { msg = JSON.parse(m.data); } catch { return; }
      if (msg.type === 'snapshot') { emit('stats', msg.stats); emit('leaderboard', msg.leaderboard); emit('tops', msg.tops || {}); }
      if (msg.type === 'tops') emit('tops', msg.tops || {});
      if (msg.type === 'snapshot') emit('giftcounts', msg.giftCounts || {});
      if (msg.type === 'giftcounts') emit('giftcounts', msg.giftCounts || {});
      if (msg.type === 'snapshot' && msg.jar) emit('jar-snapshot', msg.jar);
      if (msg.type === 'jar-add') emit('jar-add', msg);
      if (msg.type === 'snapshot' && msg.config) applyConfig(msg.config.links);
      if (msg.type === 'config') applyConfig(msg.links);
      if (msg.type === 'snapshot' && msg.config) emit('links', msg.config.links || {});
      if (msg.type === 'config') emit('links', msg.links || {});
      if (msg.type === 'snapshot' && msg.config && msg.config.games) emit('gamecfg', msg.config.games);
      if (msg.type === 'gamecfg') emit('gamecfg', msg.games || {});
      if (msg.type === 'gametest') emit('gametest', msg);
      if (msg.type === 'jar-reset') emit('jar-reset', msg);
      if (msg.type === 'stats') emit('stats', msg.stats);
      if (msg.type === 'leaderboard') emit('leaderboard', msg.leaderboard);
      if (msg.type === 'event') emit(msg.event.type, msg.event);
    };
    ws.onclose = () => setTimeout(connect, 1500);
  }
  connect();

  const SAMPLE_USERS = ['luna.vibes', 'jaxon_88', 'mia.creates', 'kobe.aus', 'zara_xo'].map((n) => ({ id: n, name: n, avatar: '' }));

  let giftsPromise = null;
  const loadGifts = () => (giftsPromise = giftsPromise || fetch(`http://${isLocal ? location.host : APP}/gifts.json`).then((r) => r.json()).then((d) => d.gifts || []).catch(() => []));

  window.CO = {
    loadGifts,
    appBase: `http://${isLocal ? location.host : APP}`,
    params, esc, fmt, avatar, on,
    preview: params.get('preview') === '1',
    SAMPLE_USERS,
    num: (k, d) => { const v = Number(params.get(k)); return Number.isFinite(v) && params.has(k) ? v : d; },
    str: (k, d) => params.get(k) || d,
  };
})();
