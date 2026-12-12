/* LIVE game pages: Overview, Gifts & Events, Customize, Lucky Wheel, Settings.
   Data per game lives in settings.gameConfigs[id] and is pushed live to an open game window. */
(function () {
  const GAMES = window.PSGAMES || [];
  const TRIG = Object.fromEntries(window.PSTRIGGERS || []);
  // install state of each game's 3D pack (downloaded separately, like PlayShift's Install button)
  let packs = {}, packsDev = false, prog = {};
  const mb = (b) => `${Math.max(1, Math.round((b || 0) / 1048576))} MB`;
  const pk = (id) => packs[id] || {};
  const canPlay = (id) => packsDev || pk(id).installed;
  // The LIVE games aren't out yet: everyone sees "Coming soon" and nothing can be installed or played.
  // Set to true when the games are ready to release. (Running CreatorOne from the source code still shows them.)
  const GAMES_RELEASED = false;
  async function refreshPacks() {
    try { const s = await c1.games.status(); packsDev = !!s.dev; packs = GAMES_RELEASED || packsDev ? s.packs || {} : {}; } catch {}
    redrawButtons();
  }
  c1.games.onProgress((p) => { prog[p.id] = p.done ? null : p; redrawButtons(); });
  function badge(id) { const p = pk(id); return canPlay(id) ? (p.update ? ['Update ready', 'new'] : ['Installed', 'new']) : p.available ? ['Beta · not installed', ''] : ['Coming soon', '']; }
  function actionBtn(id, cls = 'btn-sm') {
    const p = pk(id), g = prog[id];
    if (g) return `<button class="btn btn-primary ${cls} gp-inst busy" disabled><span class="gp-ibar"><i style="width:${g.total ? Math.round(g.got / g.total * 100) : 0}%"></i></span>Installing ${g.total ? Math.round(g.got / g.total * 100) : 0}%</button>`;
    if (canPlay(id) && p.update) return `<button class="btn btn-primary ${cls}" data-ginstall="${id}">${ic('download', 14)}Update · ${mb(p.size)}</button>`;
    if (canPlay(id)) return `<button class="btn btn-primary ${cls}" data-gplay2 data-gp-play>${ic("play", 13)}Play</button>`;
    if (p.available) return `<button class="btn btn-primary ${cls}" data-ginstall="${id}">${ic('download', 14)}Install · ${mb(p.size)}</button>`;
    return `<button class="btn btn-primary ${cls}" disabled>${ic('play', 13)}Play</button>`;
  }
  function redrawButtons() {
    document.querySelectorAll('[data-gact]').forEach((el) => { el.innerHTML = actionBtn(el.dataset.gact, el.dataset.cls || 'btn-sm'); });
    document.querySelectorAll('[data-gbadge]').forEach((el) => { const [t, c] = badge(el.dataset.gbadge); el.textContent = t; el.className = `lg-soon ${c}`; });
    document.querySelectorAll('[data-gsub]').forEach((el) => { const [t] = badge(el.dataset.gsub); el.textContent = t; });
    document.querySelectorAll('[data-guninst]').forEach((el) => { el.style.display = pk(el.dataset.guninst).installed && !prog[el.dataset.guninst] ? '' : 'none'; });
  }
  async function installGame(id) {
    const g = GAMES.find((x) => x.id === id); prog[id] = { id, got: 0, total: pk(id).size || 0 }; redrawButtons();
    const r = await c1.games.install(id); prog[id] = null;
    if (r && r.ok) toast(`${g.name} installed`); else toast(`Couldn't install ${g.name}: ${(r && r.error) || 'unknown error'}`);
    refreshPacks();
  }
  window.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ginstall]'); if (b) { e.stopImmediatePropagation(); e.preventDefault(); installGame(b.dataset.ginstall); return; }
    const u = e.target.closest('[data-guninst]'); if (u) { e.stopImmediatePropagation(); e.preventDefault(); const id = u.dataset.guninst; c1.games.uninstall(id).then(() => { toast('Uninstalled'); refreshPacks(); }); }
  }, true);
  const SVG = {
    minus: '<path d="M5 12h14"/>', plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="M7 14l5-5 5 5"/>', down: '<path d="M7 10l5 5 5-5"/>',
    zap: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c5 0 9 6 9 6a17 17 0 01-3 3.5M6.5 7.5A17 17 0 003 12s4 6 9 6a9 9 0 004.5-1.2"/>',
    refresh: '<path d="M4 12a8 8 0 0114-5l2 2M20 12a8 8 0 01-14 5l-2-2"/><path d="M20 4v5h-5M4 20v-5h5"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    shuffle: '<path d="M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M18 4l2 3-2 3M18 14l2 3-2 3"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>', heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.3 11l7.4-3.8M8.3 13l7.4 3.8"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6-.5 6-3S14 5 12 9"/>',
    userplus: '<circle cx="10" cy="8" r="4"/><path d="M3 21c1-4 3.5-6 7-6M18 14v6M15 17h6"/>', thumb: '<path d="M7 11v9H4v-9zM7 11l4-8c2 0 3 1 3 3v3h5a2 2 0 012 2l-2 7a2 2 0 01-2 1H7"/>',
    wheel: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    pencil: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>', chevL: '<path d="M15 6l-6 6 6 6"/>', chevD: '<path d="M6 9l6 6 6-6"/>', chevU: '<path d="M6 15l6-6 6 6"/>', chevR: '<path d="M9 6l6 6-6 6"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0"/>', check: '<path d="M5 12l5 5 9-10"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  };
  const ic = (n, s = 16) => `<svg class="gpi" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVG[n] || SVG.star}</svg>`;
  const trigIcon = { follow: 'userplus', share: 'share', subscribe: 'star', like: 'heart', gift: 'gift' };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const nf = (n) => Number(n).toLocaleString('en-US');

  /* ---------- config ---------- */
  function cfgOf(id) {
    const g = GAMES.find((x) => x.id === id);
    const all = state.settings.gameConfigs || {};
    const c = all[id] || {};
    const cust = { ...Object.fromEntries(g.customize.map((f) => [f.k, f.def])), ...(c.customize || {}) };
    const set = { ...Object.fromEntries(g.settings.flatMap((s) => s.items).map((f) => [f.k, f.type === 'layout' ? { x: 0, y: 0, s: f.def } : f.def])), ...(c.settings || {}) };
    return { mappings: c.mappings || [], presets: c.presets || [], wheels: c.wheels || [], customize: cust, settings: set, playedMs: c.playedMs || 0, lastPlayed: c.lastPlayed || 0 };
  }
  function saveCfg(id, cfg) {
    state.settings.gameConfigs = { ...(state.settings.gameConfigs || {}), [id]: cfg };
    c1.settings.set({ gameConfigs: state.settings.gameConfigs });
    const s = $('#gp-saved'); if (s) { s.classList.add('on'); clearTimeout(s._t); s._t = setTimeout(() => s.classList.remove('on'), 1600); }
  }
  const evOf = (g, k) => g.events.find((e) => e.k === k);
  const optsSummary = (ev, opts) => (ev && ev.opts && ev.opts.length ? ev.opts.map((o) => `${o.label}: ${o.type === 'toggle' ? ((opts && o.k in opts ? opts[o.k] : o.def) ? 'On' : 'Off') : nf(opts && o.k in opts ? opts[o.k] : o.def)}${o.unit && o.type !== 'toggle' ? ' ' + o.unit : ''}`).join('  ·  ') : 'No settings');

  /* ---------- library cards ---------- */
  window.renderLiveGames = function () {
    $('#live-games-count').textContent = GAMES.length;
    $('#lg-grid').innerHTML = GAMES.map((g) => `
      <div class="lg-card ${canPlay(g.id) ? 'ready' : ''}" data-gpage="${g.id}" style="--c1:${g.c1};--c2:${g.c2}">
        <div class="lg-art"><span class="lg-emoji">${g.emoji}</span>
          <span data-gbadge="${g.id}" class="lg-soon ${badge(g.id)[1]}">${badge(g.id)[0]}</span></div>
        <div class="lg-body"><h3>${esc(g.name)}</h3><p class="muted">${esc(g.desc)}</p>
          <div class="lg-actions"><span data-gact="${g.id}">${actionBtn(g.id)}</span>
          <button class="btn btn-ghost btn-sm lg-set" title="Gifts & settings">${ic('sliders', 14)}<span>Gifts & settings</span></button></div></div>
      </div>`).join('');
    if (!renderLiveGames.loaded) { renderLiveGames.loaded = 1; refreshPacks(); }
  };
  $('#lg-grid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-gpage]');
    if (!card) return;
    e.stopImmediatePropagation();
    if (e.target.closest('[data-gplay2]')) return playGame(card.dataset.gpage);
    openPage(card.dataset.gpage);
  }, true);

  /* ---------- page ---------- */
  let cur = null, tab = 'overview', evFilter = 'all', evSearch = '', running = new Set();
  const host = document.createElement('div');
  host.id = 'game-page'; host.className = 'gp hidden';
  $('#live-games-tab').after(host);
  async function playGame(id) {
    const g = GAMES.find((x) => x.id === id);
    if (!canPlay(id)) { if (pk(id).available) return installGame(id); return toast(`${g.name} is coming soon`); }
    const cfg = cfgOf(id); cfg.lastPlayed = Date.now(); saveCfg(id, cfg);
    const r = await c1.game.open({ id, title: g.name, query: { k: 'game-' + id } });
    if (r && r.error === 'not-installed') { toast(`Install ${g.name} first`); return refreshPacks(); }
    pollRunning();
  }
  async function pollRunning() {
    try { running = new Set(await c1.game.running()); } catch {}
    const s = $('#gp-status');
    if (s && cur) { const on = running.has(cur.id); s.classList.toggle('on', on); s.innerHTML = on ? `<i></i><div><b>Playing ${esc(cur.name)}</b><span>Gifts go straight into the game.</span></div>` : `<i></i><div><b>${esc(cur.name)} isn't running</b><span>Press Play and gifts flow straight in.</span></div>`; }
  }
  setInterval(() => { if (cur) pollRunning(); }, 3000);
  function openPage(id, t) {
    cur = GAMES.find((x) => x.id === id); tab = t || 'overview'; evFilter = 'all'; evSearch = '';
    $('#lg-grid').classList.add('hidden'); $('.lg-intro')?.classList.add('hidden'); host.classList.remove('hidden');
    render(); pollRunning();
    $('.page[data-page="library"]').scrollTop = 0;
  }
  function closePage() { cur = null; host.classList.add('hidden'); $('#lg-grid').classList.remove('hidden'); $('.lg-intro')?.classList.remove('hidden'); }
  window.closeGamePage = closePage;

  function render() {
    const g = cur, cfg = cfgOf(g.id);
    const tabs = [['overview', 'gamepad', 'Overview'], ['events', 'gift', 'Gifts & Events'], ['customize', 'pencil', 'Customize'], ['wheel', 'wheel', 'Lucky Wheel'], ['settings', 'sliders', 'Settings']];
    host.style.setProperty('--c1', g.c1); host.style.setProperty('--c2', g.c2);
    host.innerHTML = `
      <button class="btn btn-ghost btn-sm gp-back" data-gp-back>${ic('chevL', 14)}Library</button>
      <div class="gp-hero">
        <div class="gp-art"><span>${g.emoji}</span><b>${esc(g.name)}</b></div>
        <div class="gp-title"><h1>${esc(g.name)}</h1><div class="muted gp-sub">${icon('gamepad')}LIVE game · <span class="ok" data-gsub="${g.id}">${badge(g.id)[0]}</span></div></div>
        <div class="gp-acts"><button class="btn btn-ghost btn-sm" data-guninst="${g.id}" style="display:${pk(g.id).installed ? '' : 'none'}">${ic('trash', 14)}Uninstall</button><span data-gact="${g.id}" data-cls="gp-play">${actionBtn(g.id, 'gp-play')}</span></div>
      </div>
      <div class="gp-tabs">${tabs.map(([k, i, n]) => `<button class="${tab === k ? 'on' : ''}" data-gp-tab="${k}">${i === 'gamepad' ? icon('gamepad') : ic(i, 15)}${n}</button>`).join('')}<span id="gp-saved" class="gp-saved">${ic('check', 13)}Saved</span></div>
      <div class="gp-body">${({ overview: renderOverview, events: renderEvents, customize: renderCustomize, wheel: renderWheel, settings: renderSettings })[tab](g, cfg)}</div>`;
    pollRunning();
  }
  const statusCard = () => `<div class="gp-status" id="gp-status"></div>`;

  function renderOverview(g, cfg) {
    const n = cfg.mappings.length;
    return `<div class="gp-ov">
      <div class="gp-card"><div class="gp-card-h"><h3>${ic('gift')}Gifts & Events</h3><button class="link" data-gp-tab="events">Manage ${ic('chevR', 13)}</button></div>
        <p class="muted">${n ? `${n} event${n === 1 ? '' : 's'} set up: ${cfg.mappings.slice(0, 4).map((m) => esc(trigName(m)) + ' → ' + esc(evOf(g, m.ev)?.n || m.ev)).join(', ')}${n > 4 ? '…' : ''}` : 'Nothing set up yet. Open Gifts & Events to choose which gifts and LIVE moments set off what happens in the game.'}</p>
        <p class="gp-desc">${esc(g.desc)}</p></div>
      <div class="gp-card gp-about"><h3>${ic('star')}About</h3>
        <dl><dt>Last played</dt><dd>${cfg.lastPlayed ? new Date(cfg.lastPlayed).toLocaleString() : 'Never'}</dd>
        <dt>Game events</dt><dd>${g.events.length}</dd><dt>Levels</dt><dd>5</dd><dt>Version</dt><dd>Latest</dd></dl></div>
    </div>${statusCard()}`;
  }

  /* ---------- Gifts & Events ---------- */
  const trigName = (m) => (m.trig === 'gift' ? m.gift : m.trig === 'like' ? `${nf(m.likes || 100)} likes` : TRIG[m.trig] || m.trig);
  function trigCell(m) {
    if (m.trig === 'gift') { const gg = findGift(m.gift); return `<div class="gp-trig"><span class="gp-gimg">${gg?.image ? `<img src="${esc(gg.image)}" referrerpolicy="no-referrer">` : '🎁'}</span><div><b>${esc(m.gift)}</b><small>${icon('coin', 11)}${nf(gg ? gg.coins : m.coins || 1)}</small></div></div>`; }
    return `<div class="gp-trig"><span class="gp-gimg t">${ic(trigIcon[m.trig], 18)}</span><div><b>${esc(TRIG[m.trig])}</b><small>${m.trig === 'like' ? `Every <input class="gp-likes" data-likes type="number" min="1" value="${m.likes || 100}"> likes` : 'LIVE moment'}</small></div></div>`;
  }
  function renderEvents(g, cfg) {
    const cats = { help: 0, hard: 0, random: 0 };
    cfg.mappings.forEach((m) => { const e = evOf(g, m.ev); if (e) cats[e.cat]++; });
    const q = evSearch.toLowerCase();
    const rows = cfg.mappings.filter((m) => { const e = evOf(g, m.ev); if (evFilter !== 'all' && e?.cat !== evFilter) return false; return !q || (trigName(m) + ' ' + (e?.n || '')).toLowerCase().includes(q); });
    return `<div class="gp-card gp-ev">
      <div class="gp-card-h"><div class="gp-ht"><span class="gp-hic">${ic('gift', 22)}</span><div><h3>Gifts & Events</h3><p class="muted">Pick which gifts and LIVE moments set off what happens in the game.</p></div></div>
        <div class="gp-tools">
          <div class="gp-dd"><button class="btn btn-ghost btn-sm" data-presets>${ic('list', 14)}Presets ${ic('chevD', 12)}</button></div>
          <button class="btn btn-ghost btn-sm" data-import>${ic('download', 14)}Import</button>
          <button class="btn btn-ghost btn-sm" data-export ${cfg.mappings.length ? '' : 'disabled'}>${ic('upload', 14)}Export</button>
          <div class="gp-dd"><button class="btn btn-primary btn-sm" data-addev>${ic('plus', 14)}Add Event</button></div>
        </div></div>
      <div class="gp-filters"><label class="gp-search">${ic('search', 14)}<input data-evsearch placeholder="Search gift mappings..." value="${esc(evSearch)}"></label>
        ${[['all', 'All', cfg.mappings.length, ''], ['help', 'Helpful', cats.help, 'shield'], ['hard', 'Harder', cats.hard, 'zap'], ['random', 'Random', cats.random, 'star']].map(([k, n, c, i]) => `<button class="gp-chip ${evFilter === k ? 'on' : ''} ${k}" data-evf="${k}">${i ? ic(i, 13) : ''}${n} <em>(${c})</em></button>`).join('')}</div>
      <div class="gp-table">
        <div class="gp-tr gp-th"><span>Gift / moment</span><span>Game event</span><span>Settings</span><span>Test</span><span>On</span><span></span></div>
        ${rows.length ? rows.map((m) => { const e = evOf(g, m.ev); return `<div class="gp-tr ${m.on === false ? 'off' : ''} ${e?.cat || ''}" data-mid="${m.id}">
          ${trigCell(m)}
          <button class="gp-evbtn" data-pickev><span class="gp-eic ${e?.cat}">${ic(e?.icon, 15)}</span><b>${esc(e?.n || 'Pick an event')}</b>${ic('chevD', 12)}</button>
          <button class="gp-opts" data-mopts ${e?.opts?.length ? '' : 'disabled'}>${esc(optsSummary(e, m.opts))}</button>
          <button class="icon-btn" data-mtest title="Test in the game">${ic('play', 13)}</button>
          <label class="gp-sw"><input type="checkbox" data-mon ${m.on === false ? '' : 'checked'}><i></i></label>
          <button class="icon-btn" data-mdel title="Remove">${ic('trash', 15)}</button></div>`; }).join('')
        : `<div class="gp-empty">${cfg.mappings.length ? 'No mappings match.' : 'Nothing set up yet. Press Add Event, pick a gift or a LIVE moment, then choose what it does in the game.'}</div>`}
        <div class="gp-tfoot"><span class="muted">${cfg.mappings.length ? `Showing ${rows.length} of ${cfg.mappings.length} event mapping${cfg.mappings.length === 1 ? '' : 's'}` : ''}</span><button class="link" data-presets>${ic('gear', 13)}Manage Presets</button></div>
      </div></div>${statusCard()}`;
  }

  /* ---------- Customize ---------- */
  function field(f, v, scope) {
    const row = (inner, wide) => `<div class="gp-f ${wide ? 'wide' : ''}" data-fk="${f.k}" data-scope="${scope}"><div class="gp-fl"><b>${esc(f.label || '')}</b>${f.d ? `<small>${esc(f.d)}</small>` : ''}</div><div class="gp-fc">${inner}</div></div>`;
    if (f.type === 'toggle') return row(`<label class="gp-sw"><input type="checkbox" data-fv ${v ? 'checked' : ''}><i></i></label>`);
    if (f.type === 'num') return row(`<input class="gp-num" type="number" data-fv value="${v}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} step="${f.step || 1}"><span class="muted">${esc(f.unit || '')}</span>`);
    if (f.type === 'select') return row(`<select class="gp-sel" data-fv>${f.options.map(([k, n]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`);
    if (f.type === 'choice') return row(`<div class="gp-seg">${f.options.map(([k, n]) => `<button class="${v === k ? 'on' : ''}" data-fchoice="${k}">${esc(n)}</button>`).join('')}</div>`, true);
    if (f.type === 'levels') return row(`<div class="gp-levels">${v.map((n, i) => `<label><b>Level ${i + 1}</b><input class="gp-num" type="number" min="1" data-lvl="${i}" value="${n}"><span class="muted">${esc(f.unit)}</span><em>${short(n)}</em></label>`).join('')}</div>`, true);
    if (f.type === 'shoplist') return row(`<div class="gp-levels">${v.map(([n, price, on], i) => `<label><b>${esc(n)}</b><span class="gp-sw sm"><input type="checkbox" data-shopon="${i}" ${on === false ? '' : 'checked'}><i></i></span><input class="gp-num" type="number" min="0" data-shop="${i}" value="${price}"><span class="muted">${esc(f.unit)}</span></label>`).join('')}</div>`, true);
    if (f.type === 'counterstyle') return `<div class="gp-f wide" data-fk="${f.k}" data-scope="${scope}"><details class="gp-cs"><summary class="btn btn-ghost btn-sm">${ic('pencil', 13)}Counter style</summary>
      <div class="gp-csb"><label>Font<select class="gp-sel" data-cs="font"><option value="">The game's own</option>${['Luckiest Guy', 'Sora', 'Bangers', 'Impact', 'Arial Black', 'Comic Sans MS'].map((x) => `<option ${v.font === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>Colour<input type="color" data-cs="colour" value="${esc(v.colour || '#ffffff')}"></label>
      <label>Logo<button class="btn btn-ghost btn-sm" data-cslogo>${ic('upload', 13)}${v.logo ? 'Change logo' : 'Add your logo'}</button>${v.logo ? `<img src="${esc(v.logo)}" class="gp-logo"><button class="link" data-csclear>Remove</button>` : ''}</label>
      <small class="muted">PNG, JPEG or WebP for the logo. Files stay on this PC.</small></div></details></div>`;
    if (f.type === 'difficulty') return `<div class="gp-f wide" data-fk="${f.k}" data-scope="${scope}"><div class="gp-diff">${f.options.map(([k, n, d]) => `<button class="${v === k ? 'on' : ''}" data-diff="${k}"><b>${esc(n)}</b><small>${esc(d)}</small></button>`).join('')}</div>${v === 'custom' ? '<small class="muted gp-custom">Custom: you changed some of the Normal settings below.</small>' : ''}</div>`;
    return '';
  }
  const short = (n) => (n >= 1e6 ? +(n / 1e6).toFixed(2) + ' million' : n >= 1e3 ? +(n / 1e3).toFixed(1) + 'K' : String(n));
  function renderCustomize(g, cfg) {
    return `<div class="gp-card"><div class="gp-card-h"><h3>${ic('pencil')}Customize</h3><span class="muted">Pick how hard the game is. Changes go straight into the game.</span></div>
      <div class="gp-form">${g.customize.map((f) => field(f, cfg.customize[f.k], 'customize')).join('')}</div>
      <div class="gp-foot"><button class="btn btn-ghost btn-sm" data-cust-reset>${ic('refresh', 13)}Reset to default</button></div></div>`;
  }
  /* ---------- Settings ---------- */
  let setSec = '', setQ = '';
  function renderSettings(g, cfg) {
    const q = setQ.toLowerCase();
    return `<div class="gp-card"><div class="gp-card-h"><h3>${ic('sliders')}${esc(g.name)} settings</h3></div>
      <div class="gp-filters"><label class="gp-search">${ic('search', 14)}<input data-setq placeholder="Find a setting..." value="${esc(setQ)}"></label>
      ${g.settings.map((s) => `<button class="link ${setSec === s.sec ? 'on' : ''}" data-setsec="${esc(s.sec)}">${esc(s.sec)}</button>`).join('')}</div>
      ${g.settings.map((s) => { const items = s.items.filter((f) => !q || (f.label + ' ' + f.d).toLowerCase().includes(q)); if (!items.length) return '';
        return `<details class="gp-sec" open data-sec="${esc(s.sec)}"><summary>${ic('chevD', 13)}${esc(s.sec)} <em>${items.length}</em></summary>
        ${items.map((f) => (f.type === 'layout' ? layoutRow(f, cfg.settings[f.k]) : field(f, cfg.settings[f.k], 'settings'))).join('')}</details>`; }).join('')}
      <div class="gp-foot"><button class="btn btn-ghost btn-sm" data-set-reset>${ic('refresh', 13)}Reset all to default</button></div></div>`;
  }
  function layoutRow(f, v) {
    v = v || { x: 0, y: 0, s: f.def };
    return `<div class="gp-f gp-lay" data-fk="${f.k}" data-scope="settings"><div class="gp-fl"><b>${esc(f.label)}</b><small>${esc(f.d)}</small></div>
      <div class="gp-pad"><button data-nudge="0,-1">${ic('chevU', 13)}</button><button data-nudge="-1,0">${ic('chevL', 13)}</button><button class="rs" data-layreset>Reset</button><button data-nudge="1,0">${ic('chevR', 13)}</button><button data-nudge="0,1">${ic('chevD', 13)}</button></div>
      <div class="gp-scale"><button data-scale="-5">-</button><b>${v.s}%</b><button data-scale="5">+</button></div></div>`;
  }

  /* ---------- Lucky Wheel ---------- */
  function renderWheel(g, cfg) {
    const w = cfg.wheels;
    return `<div class="gp-card"><div class="gp-card-h"><h3>${ic('wheel')}Lucky Wheel</h3></div>
      <p class="muted">Viewers spin a wheel and it lands on a random in-game effect. No prizes.</p>
      <div class="gp-wl">
        <div class="gp-wside"><div class="tiny muted gp-wlab">SAVED WHEELS <em>${w.length}</em></div>
          ${w.length ? w.map((x) => `<div class="gp-witem ${x.on === false ? 'off' : ''}" data-wid="${x.id}"><span class="gp-wdot" style="--a:${g.c1}"></span><div><b>${esc(x.name)}</b><small>${x.cards.length} cards · ${({ circle: 'Circular wheel', strip: 'Horizontal strip', tower: 'Vertical tower' })[x.look]}</small></div>
            <button class="icon-btn" data-wtest title="Spin in the game">${ic('play', 13)}</button><button class="icon-btn" data-wedit title="Edit">${ic('pencil', 14)}</button><label class="gp-sw sm"><input type="checkbox" data-won ${x.on === false ? '' : 'checked'}><i></i></label><button class="icon-btn" data-wdel title="Delete">${ic('trash', 14)}</button></div>`).join('') : '<p class="muted tiny">No wheels yet.</p>'}
          <button class="btn btn-primary btn-sm" data-wnew>${ic('plus', 13)}New wheel</button>
          <button class="btn btn-ghost btn-sm" data-wimport>${ic('download', 13)}Import a wheel file</button></div>
        <div class="gp-wmain">${w.length ? wheelPreview(g, w[0]) : `<div class="gp-wempty">${ic('wheel', 40)}<h3>Make your first wheel</h3><p class="muted">It takes about a minute: pick a starting point, the cards and the look. Viewers then spin it on your LIVE.</p><button class="btn btn-primary" data-wnew>${ic('plus', 14)}Create a wheel</button></div>`}</div>
      </div></div>`;
  }
  const PAL = ['#ff4d6d', '#ffb703', '#3ddc97', '#4cc9f0', '#9b5de5', '#f15bb5', '#00bbf9', '#fee440'];
  function wheelPreview(g, w) {
    const n = w.cards.length || 1, seg = 360 / n;
    const stops = w.cards.map((_, i) => `${PAL[i % PAL.length]} ${i * seg}deg ${(i + 1) * seg}deg`).join(',');
    return `<div class="gp-wprev"><div class="gp-wheel" style="background:conic-gradient(${stops})">${w.cards.map((k, i) => `<span style="transform:rotate(${i * seg + seg / 2}deg)"><em>${esc(evOf(g, k)?.n || k)}</em></span>`).join('')}<i></i></div>
      <div><h3>${esc(w.name)}</h3><p class="muted">Spins on: ${actText(w.act) || 'nothing yet (use the Test button)'}</p><ul class="gp-wcards">${w.cards.map((k) => `<li class="${evOf(g, k)?.cat}">${esc(evOf(g, k)?.n || k)} <em>${(100 / n).toFixed(1)}%</em></li>`).join('')}</ul></div></div>`;
  }
  const actText = (a = {}) => [a.follow && 'each new follower', a.like && `every ${nf(a.likes || 100)} likes`, a.share && 'each share', a.subscribe && 'each new subscriber', ...(a.gifts || []).map((x) => `a ${x}`)].filter(Boolean).join(', ');

  /* ---------- modals ---------- */
  const modal = document.createElement('div');
  modal.className = 'modal-back hidden gp-modal-back';
  document.body.appendChild(modal);
  const closeModal = () => { modal.classList.add('hidden'); modal.innerHTML = ''; modal.onclick = null; modal.oninput = null; };
  function showModal(html, onClick, onInput) {
    modal.innerHTML = `<div class="modal glass gp-modal">${html}</div>`; modal.classList.remove('hidden');
    modal.onclick = (e) => { if (e.target === modal || e.target.closest('[data-mclose]')) return closeModal(); onClick && onClick(e); };
    modal.oninput = onInput || null;
  }
  // gift picker
  function pickGift(title, done) {
    let q = '', band = 'all';
    const list = () => (giftList || []).filter((x) => (!q || x.name.toLowerCase().includes(q)) && (band === 'all' || (band === 'u100' ? x.coins < 100 : band === 'h' ? x.coins >= 100 && x.coins < 1000 : band === 'k' ? x.coins >= 1000 && x.coins < 10000 : x.coins >= 10000))).sort((a, b) => a.coins - b.coins || a.name.localeCompare(b.name));
    const grid = () => { const l = list(); return l.length ? l.slice(0, 400).map((x) => `<button class="gp-gift" data-gname="${esc(x.name)}">${x.image ? `<img src="${esc(x.image)}" referrerpolicy="no-referrer">` : '🎁'}<b>${esc(x.name)}</b><small>${icon('coin', 11)}${nf(x.coins)}</small></button>`).join('') : '<p class="muted">No gifts found. Connect to TikTok once so the gift list can load.</p>'; };
    showModal(`<div class="modal-head"><div class="gp-mh"><span class="gp-hic">${ic('gift', 20)}</span><div><h3>Add a gift</h3><small class="muted">${esc(title)}</small></div></div><button class="icon-btn" data-mclose>${icon('x')}</button></div>
      <div class="gp-filters"><label class="gp-search">${ic('search', 14)}<input data-gq placeholder="Search gifts..." autofocus></label>
      ${[['all', 'All'], ['u100', 'Under 100'], ['h', '100-999'], ['k', '1K-10K'], ['b', '10K+']].map(([k, n]) => `<button class="gp-chip ${k === 'all' ? 'on' : ''}" data-band="${k}">${n}</button>`).join('')}</div>
      <div class="gp-ggrid">${grid()}</div><p class="tiny muted">${nf((giftList || []).length)} TikTok gifts. Gifts seen on your LIVE are added too.</p>`,
    (e) => {
      const b = e.target.closest('[data-band]'); if (b) { band = b.dataset.band; modal.querySelectorAll('[data-band]').forEach((x) => x.classList.toggle('on', x === b)); modal.querySelector('.gp-ggrid').innerHTML = grid(); }
      const gb = e.target.closest('[data-gname]'); if (gb) { const x = findGift(gb.dataset.gname); closeModal(); done(x); }
    }, (e) => { if (e.target.matches('[data-gq]')) { q = e.target.value.trim().toLowerCase(); modal.querySelector('.gp-ggrid').innerHTML = grid(); } });
    setTimeout(() => modal.querySelector('[data-gq]')?.focus(), 30);
  }
  // event chooser
  function pickEvent(g, who, curKey, done) {
    let q = '', cat = 'all';
    const counts = { help: 0, hard: 0, random: 0 }; g.events.forEach((e) => counts[e.cat]++);
    const body = () => {
      const evs = g.events.filter((e) => (cat === 'all' || e.cat === cat) && (!q || (e.n + ' ' + e.d + ' ' + e.group).toLowerCase().includes(q)));
      return [['help', 'Help the player'], ['hard', 'Make it harder'], ['random', 'Random']].map(([c, title]) => {
        const es = evs.filter((e) => e.cat === c); if (!es.length) return '';
        const groups = [...new Set(es.map((e) => e.group))];
        return `<div class="gp-ecat ${c}"><h4><i></i>${title}</h4>${groups.map((gr) => `<div class="gp-egroup"><h5>${esc(gr)}</h5><div class="gp-egrid">${es.filter((e) => e.group === gr).map((e) => `<button class="gp-eopt ${e.k === curKey ? 'on' : ''}" data-ek="${e.k}"><span class="gp-eic ${c}">${ic(e.icon, 15)}</span><div><b>${esc(e.n)}</b><small>${esc(e.d)}</small></div>${e.k === curKey ? ic('check', 14) : ''}</button>`).join('')}</div></div>`).join('')}</div>`;
      }).join('') || '<p class="muted">No events match.</p>';
    };
    showModal(`<div class="modal-head"><div><h3>Choose a game event</h3><small class="muted">What ${esc(who)} does in ${esc(g.name)}.</small></div><button class="icon-btn" data-mclose>${icon('x')}</button></div>
      <div class="gp-filters"><label class="gp-search">${ic('search', 14)}<input data-eq placeholder="Search events..."></label>
      ${[['all', 'All', g.events.length], ['help', 'Helpful', counts.help], ['hard', 'Harder', counts.hard], ['random', 'Random', counts.random]].filter((x) => x[2]).map(([k, n, c]) => `<button class="gp-chip ${k === 'all' ? 'on' : ''} ${k}" data-ec="${k}">${n} <em>(${c})</em></button>`).join('')}</div>
      <div class="gp-elist">${body()}</div>`,
    (e) => {
      const c = e.target.closest('[data-ec]'); if (c) { cat = c.dataset.ec; modal.querySelectorAll('[data-ec]').forEach((x) => x.classList.toggle('on', x === c)); modal.querySelector('.gp-elist').innerHTML = body(); }
      const b = e.target.closest('[data-ek]'); if (b) { closeModal(); done(b.dataset.ek); }
    }, (e) => { if (e.target.matches('[data-eq]')) { q = e.target.value.trim().toLowerCase(); modal.querySelector('.gp-elist').innerHTML = body(); } });
    setTimeout(() => modal.querySelector('[data-eq]')?.focus(), 30);
  }
  // per-mapping event settings
  function editOpts(g, m, done) {
    const ev = evOf(g, m.ev); const v = { ...Object.fromEntries((ev.opts || []).map((o) => [o.k, o.def])), ...(m.opts || {}) };
    showModal(`<div class="modal-head"><div><h3>${esc(ev.n)} settings</h3><small class="muted">${esc(ev.d)}</small></div><button class="icon-btn" data-mclose>${icon('x')}</button></div>
      <div class="gp-form">${ev.opts.map((o) => field(o, v[o.k], 'opt')).join('')}</div>
      <div class="modal-foot"><button class="btn btn-ghost" data-odef>Defaults</button><div class="spacer"></div><button class="btn btn-primary" data-osave>Save</button></div>`,
    (e) => {
      if (e.target.closest('[data-odef]')) { closeModal(); done({}); }
      if (e.target.closest('[data-osave]')) {
        const out = {}; modal.querySelectorAll('[data-fk]').forEach((r) => { const inp = r.querySelector('[data-fv]'); out[r.dataset.fk] = inp.type === 'checkbox' ? inp.checked : Number(inp.value); });
        closeModal(); done(out);
      }
    });
  }
  // dropdown menu
  const dd = document.createElement('div'); dd.className = 'gp-ddmenu hidden'; document.body.appendChild(dd);
  function menu(anchor, items, onPick) {
    const r = anchor.getBoundingClientRect();
    dd.innerHTML = items.map((x) => (x === '-' ? '<hr>' : x.note ? `<p class="tiny muted">${esc(x.note)}</p>` : `<button data-mi="${esc(x.k)}" ${x.dis ? 'disabled' : ''}>${x.ic ? ic(x.ic, 14) : ''}${esc(x.n)}${x.del ? `<i data-midel="${esc(x.k)}">${ic('trash', 13)}</i>` : ''}</button>`)).join('');
    dd.style.top = `${r.bottom + 6}px`; dd.style.left = `${Math.min(r.right - 220, window.innerWidth - 240)}px`;
    dd.classList.remove('hidden');
    dd.onclick = (e) => { const d = e.target.closest('[data-midel]'); if (d) { dd.classList.add('hidden'); return onPick(d.dataset.midel, true); } const b = e.target.closest('[data-mi]'); if (b) { dd.classList.add('hidden'); onPick(b.dataset.mi); } };
  }
  document.addEventListener('mousedown', (e) => { if (!dd.contains(e.target)) dd.classList.add('hidden'); });

  // wheel wizard
  const TEMPL = { balanced: ['Balanced', 'Helpful and punishing effects, mixed', '⚖️'], helpful: ['Helpful only', 'Helps the streamer move forward', '💚'], punish: ['Punishment only', 'Makes the game harder', '🔥'], custom: ['Custom', 'Pick every card yourself', '✏️'] };
  function wheelWizard(g, existing) {
    const helps = g.events.filter((e) => e.cat === 'help'), hards = g.events.filter((e) => e.cat !== 'help');
    const pick = (arr, n) => arr.filter((e) => !/custom/.test(e.k)).slice(0, n).map((e) => e.k);
    const W = existing ? JSON.parse(JSON.stringify(existing)) : { id: uid(), name: `${g.name} wheel`, template: 'balanced', cards: [...pick(helps, 3), ...pick(hards.filter((e) => /add|spill|grow|reset|jail/.test(e.k)), 3)], look: 'circle', act: { follow: true }, on: true };
    let step = existing ? 2 : 1;
    const draw = () => {
      const steps = ['Template', 'Cards', 'Look', 'Activation'];
      let body = '';
      if (step === 1) body = `<p class="muted">Choose a starting point. You can change every card afterwards.</p><div class="gp-tmpl">${Object.entries(TEMPL).map(([k, [n, d, e]]) => `<button class="${W.template === k ? 'on' : ''}" data-tmpl="${k}"><span>${e}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>`;
      if (step === 2) body = `<label class="gp-wname">Name<input data-wname value="${esc(W.name)}"></label><p class="muted">${W.cards.length} cards picked. Each has the same chance: ${W.cards.length ? (100 / W.cards.length).toFixed(1) : 0}%.</p>
        ${[['help', 'Helpful', helps], ['hard', 'Punishment', hards]].map(([c, n, arr]) => `<h5 class="gp-wh ${c}">${n}</h5><div class="gp-wpick">${arr.filter((e) => !/custom/.test(e.k)).map((e) => `<button class="${W.cards.includes(e.k) ? 'on' : ''} ${c}" data-wcard="${e.k}">${ic(e.icon, 12)}${esc(e.n)}</button>`).join('')}</div>`).join('')}`;
      if (step === 3) body = `<p class="muted">How should it look on stream?</p><div class="gp-tmpl">${[['circle', 'Circular wheel', 'A round wheel that spins', '🎡'], ['strip', 'Horizontal strip', 'Cards slide past a pointer', '🎞️'], ['tower', 'Vertical tower', 'Cards scroll up or down', '🗼']].map(([k, n, d, e]) => `<button class="${W.look === k ? 'on' : ''}" data-look="${k}"><span>${e}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>`;
      if (step === 4) body = `<p class="muted">What spins the wheel? Pick any, or none and use the Test button.</p>
        <div class="gp-acts4">${[['follow', 'New follower', 'Each new follower spins it'], ['like', 'Likes', 'Every few likes spin it'], ['share', 'Share', 'Each share of the LIVE spins it'], ['subscribe', 'Subscriber', 'Each new subscriber spins it']].map(([k, n, d]) => `<label class="${W.act[k] ? 'on' : ''}"><input type="checkbox" data-act="${k}" ${W.act[k] ? 'checked' : ''}><b>${n}</b><small>${d}</small>${k === 'like' ? `<span>Every <input type="number" min="1" data-actlikes value="${W.act.likes || 100}"> likes</span>` : ''}</label>`).join('')}</div>
        <div class="gp-giftspin"><b>Gift spins</b><div>${(W.act.gifts || []).map((x) => `<span class="gp-gtag">${esc(x)}<i data-ungift="${esc(x)}">${icon('x')}</i></span>`).join('')}<button class="btn btn-ghost btn-sm" data-addgiftspin>${ic('plus', 12)}Add a gift</button></div></div>
        <div class="gp-how"><b>How it works</b><p class="muted">When one of these happens on your LIVE, the wheel shows in the game, spins and lands on one card at random. That card's effect then really happens in the game.</p>
        ${W.cards.map((k) => `<div class="${evOf(g, k)?.cat}"><span>${esc(evOf(g, k)?.n)}</span><em>${(100 / W.cards.length).toFixed(1)}%</em></div>`).join('')}
        <p class="tiny muted">These are random in-game effects only. There are no prizes, no cash, nothing to win, redeem or trade.</p></div>`;
      showModal(`<div class="modal-head"><h3>${existing ? 'Edit wheel' : 'Create a wheel'}</h3><button class="btn btn-ghost btn-sm" data-mclose>${icon('x')}Close</button></div>
        <div class="gp-steps">${steps.map((s, i) => `<button class="${step === i + 1 ? 'on' : ''} ${step > i + 1 ? 'done' : ''}" data-step="${i + 1}"><em>${i + 1}</em>${s}</button>`).join('')}</div>
        <div class="gp-wbody">${body}</div>
        <div class="modal-foot">${step > 1 ? '<button class="btn btn-ghost" data-wback>Back</button>' : '<button class="btn btn-ghost" data-wskip>Skip, set it up myself</button>'}<div class="spacer"></div>
        ${step < 4 ? '<button class="btn btn-primary" data-wnext>Next</button>' : `<button class="btn btn-primary" data-wsave ${W.cards.length < 2 ? 'disabled' : ''}>${ic('check', 14)}${existing ? 'Save wheel' : 'Create wheel'}</button>`}</div>`,
      (e) => {
        const t = e.target.closest('[data-tmpl]'); if (t) { W.template = t.dataset.tmpl; W.cards = t.dataset.tmpl === 'helpful' ? pick(helps, 6) : t.dataset.tmpl === 'punish' ? pick(hards, 6) : t.dataset.tmpl === 'custom' ? [] : [...pick(helps, 3), ...pick(hards.filter((e2) => /add|spill|grow|reset|jail/.test(e2.k)), 3)]; draw(); }
        const c = e.target.closest('[data-wcard]'); if (c) { const k = c.dataset.wcard; W.cards = W.cards.includes(k) ? W.cards.filter((x) => x !== k) : [...W.cards, k]; draw(); }
        const l = e.target.closest('[data-look]'); if (l) { W.look = l.dataset.look; draw(); }
        const s = e.target.closest('[data-step]'); if (s) { step = +s.dataset.step; draw(); }
        if (e.target.closest('[data-wnext]')) { step++; draw(); }
        if (e.target.closest('[data-wback]')) { step--; draw(); }
        if (e.target.closest('[data-wskip]')) { W.template = 'custom'; W.cards = []; step = 2; draw(); }
        const ug = e.target.closest('[data-ungift]'); if (ug) { W.act.gifts = (W.act.gifts || []).filter((x) => x !== ug.dataset.ungift); draw(); }
        if (e.target.closest('[data-addgiftspin]')) pickGift('Pick the gift that spins the wheel.', (x) => { if (x) { W.act.gifts = [...new Set([...(W.act.gifts || []), x.name])]; } wheelWizardResume(); });
        if (e.target.closest('[data-wsave]')) { const cfg = cfgOf(g.id); const i = cfg.wheels.findIndex((x) => x.id === W.id); if (i >= 0) cfg.wheels[i] = W; else cfg.wheels.push(W); saveCfg(g.id, cfg); closeModal(); render(); toast(existing ? 'Wheel saved' : 'Wheel created'); }
      },
      (e) => {
        if (e.target.matches('[data-wname]')) W.name = e.target.value;
        if (e.target.matches('[data-act]')) { W.act[e.target.dataset.act] = e.target.checked; e.target.closest('label').classList.toggle('on', e.target.checked); }
        if (e.target.matches('[data-actlikes]')) W.act.likes = Math.max(1, +e.target.value || 100);
      });
    };
    const wheelWizardResume = () => draw();
    draw();
  }

  /* ---------- page events ---------- */
  host.addEventListener('click', (e) => {
    if (!cur) return;
    const g = cur, cfg = cfgOf(g.id);
    if (e.target.closest('[data-gp-back]')) return closePage();
    const t = e.target.closest('[data-gp-tab]'); if (t) { tab = t.dataset.gpTab; return render(); }
    if (e.target.closest('[data-gp-play]')) return playGame(g.id);
    // events tab
    const f = e.target.closest('[data-evf]'); if (f) { evFilter = f.dataset.evf; return render(); }
    const add = e.target.closest('[data-addev]');
    if (add) return menu(add, window.PSTRIGGERS.map(([k, n]) => ({ k, n, ic: trigIcon[k] })), (k) => {
      const finish = (m) => pickEvent(g, trigName(m), null, (ev) => { m.ev = ev; const c = cfgOf(g.id); c.mappings.push(m); saveCfg(g.id, c); render(); });
      const m = { id: uid(), trig: k, ev: '', opts: {}, on: true };
      if (k === 'gift') pickGift(`Pick the TikTok gift for ${g.name}.`, (x) => { if (!x) return; m.gift = x.name; m.coins = x.coins; finish(m); });
      else { if (k === 'like') m.likes = 100; finish(m); }
    });
    const pr = e.target.closest('[data-presets]');
    if (pr) return menu(pr, [{ note: "Save this game's rows as a preset to switch between setups in one click." }, ...cfg.presets.map((p) => ({ k: 'load:' + p.name, n: `${p.name} (${p.mappings.length})`, ic: 'list', del: true })), ...(cfg.presets.length ? ['-'] : []), { k: 'save', n: 'Save current setup as preset', ic: 'plus', dis: !cfg.mappings.length }], (k, del) => {
      const c = cfgOf(g.id);
      if (del) { c.presets = c.presets.filter((p) => 'load:' + p.name !== k); saveCfg(g.id, c); return toast('Preset deleted'); }
      if (k === 'save') { const name = prompt('Preset name', `Preset ${c.presets.length + 1}`); if (!name) return; c.presets = [...c.presets.filter((p) => p.name !== name), { name, mappings: JSON.parse(JSON.stringify(c.mappings)) }]; saveCfg(g.id, c); return toast(`Saved preset "${name}"`); }
      const p = c.presets.find((x) => 'load:' + x.name === k); if (p) { c.mappings = JSON.parse(JSON.stringify(p.mappings)).map((m) => ({ ...m, id: uid() })); saveCfg(g.id, c); render(); toast(`Loaded "${p.name}"`); }
    });
    if (e.target.closest('[data-export]')) { const blob = new Blob([JSON.stringify({ game: g.id, mappings: cfg.mappings }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${g.id}-gift-events.json`; a.click(); return; }
    if (e.target.closest('[data-import]')) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json'; inp.onchange = async () => { try { const d = JSON.parse(await inp.files[0].text()); const ms = (d.mappings || []).filter((m) => evOf(g, m.ev)); const c = cfgOf(g.id); c.mappings = [...c.mappings, ...ms.map((m) => ({ ...m, id: uid() }))]; saveCfg(g.id, c); render(); toast(`Imported ${ms.length} event${ms.length === 1 ? '' : 's'}`); } catch { toast('That file could not be read', true); } }; inp.click(); return; }
    const row = e.target.closest('[data-mid]');
    if (row) {
      const c = cfgOf(g.id), m = c.mappings.find((x) => x.id === row.dataset.mid); if (!m) return;
      if (e.target.closest('[data-pickev]')) return pickEvent(g, trigName(m), m.ev, (ev) => { m.ev = ev; m.opts = {}; saveCfg(g.id, c); render(); });
      if (e.target.closest('[data-mopts]')) return editOpts(g, m, (o) => { m.opts = o; saveCfg(g.id, c); render(); });
      if (e.target.closest('[data-mdel]')) { c.mappings = c.mappings.filter((x) => x !== m); saveCfg(g.id, c); return render(); }
      if (e.target.closest('[data-mtest]')) { const gg = m.trig === 'gift' ? findGift(m.gift) : null; c1.game.test(g.id, { event: m.ev, opts: m.opts || {}, count: 1, user: { name: 'test', avatar: '' }, gift: gg ? { name: gg.name, image: gg.image } : null }).then((on) => toast(on ? `Sent ${evOf(g, m.ev)?.n} to the game` : `${g.name} isn't running. Press Play first.`, !on)); return; }
    }
    // customize / settings fields
    const fr = e.target.closest('[data-fk]');
    if (fr) {
      const scope = fr.dataset.scope, k = fr.dataset.fk; if (scope === 'opt') return;
      const c = cfgOf(g.id);
      const ch = e.target.closest('[data-fchoice]'); if (ch) { c[scope][k] = ch.dataset.fchoice; if (scope === 'customize') c.customize.difficulty = 'custom'; saveCfg(g.id, c); return render(); }
      const df = e.target.closest('[data-diff]'); if (df) { const f2 = g.customize.find((x) => x.type === 'difficulty'); const lv = g.customize.find((x) => x.type === 'levels'); const mul = f2.options.find((o) => o[0] === df.dataset.diff)[3]; c.customize.difficulty = df.dataset.diff; if (lv) c.customize.levels = lv.def.map((n) => Math.round(n * mul)); saveCfg(g.id, c); return render(); }
      const nd = e.target.closest('[data-nudge]'); if (nd) { const [dx, dy] = nd.dataset.nudge.split(',').map(Number); const v = { ...c.settings[k] }; v.x += dx * 10; v.y += dy * 10; c.settings[k] = v; saveCfg(g.id, c); return render(); }
      const sc = e.target.closest('[data-scale]'); if (sc) { const v = { ...c.settings[k] }; v.s = Math.max(20, Math.min(300, v.s + Number(sc.dataset.scale))); c.settings[k] = v; saveCfg(g.id, c); return render(); }
      if (e.target.closest('[data-layreset]')) { const f2 = g.settings.flatMap((s) => s.items).find((x) => x.k === k); c.settings[k] = { x: 0, y: 0, s: f2.def }; saveCfg(g.id, c); return render(); }
      if (e.target.closest('[data-cslogo]')) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp'; inp.onchange = () => { const fl = inp.files[0]; if (!fl || fl.size > 1.5e6) return toast('Pick an image under 1.5 MB', true); const r = new FileReader(); r.onload = () => { const c2 = cfgOf(g.id); c2.customize.counterStyle = { ...c2.customize.counterStyle, logo: r.result }; saveCfg(g.id, c2); render(); }; r.readAsDataURL(fl); }; inp.click(); return; }
      if (e.target.closest('[data-csclear]')) { c.customize.counterStyle = { ...c.customize.counterStyle, logo: '' }; saveCfg(g.id, c); return render(); }
    }
    if (e.target.closest('[data-cust-reset]')) { const b = e.target.closest('[data-cust-reset]'); if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.lastChild.textContent = 'Click again to reset'; return; } const c = cfgOf(g.id); c.customize = {}; saveCfg(g.id, c); return render(); }
    if (e.target.closest('[data-set-reset]')) { const b = e.target.closest('[data-set-reset]'); if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.lastChild.textContent = 'Click again to reset'; return; } const c = cfgOf(g.id); c.settings = {}; saveCfg(g.id, c); return render(); }
    const ss = e.target.closest('[data-setsec]'); if (ss) { const d = host.querySelector(`[data-sec="${CSS.escape(ss.dataset.setsec)}"]`); d && d.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    // wheels
    if (e.target.closest('[data-wnew]')) return wheelWizard(g);
    if (e.target.closest('[data-wimport]')) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json'; inp.onchange = async () => { try { const w = JSON.parse(await inp.files[0].text()); w.id = uid(); w.cards = (w.cards || []).filter((k) => evOf(g, k)); const c = cfgOf(g.id); c.wheels.push(w); saveCfg(g.id, c); render(); } catch { toast('That file could not be read', true); } }; inp.click(); return; }
    const wi = e.target.closest('[data-wid]');
    if (wi) {
      const c = cfgOf(g.id), w = c.wheels.find((x) => x.id === wi.dataset.wid);
      if (e.target.closest('[data-wedit]')) return wheelWizard(g, w);
      if (e.target.closest('[data-wdel]')) { c.wheels = c.wheels.filter((x) => x !== w); saveCfg(g.id, c); return render(); }
      if (e.target.closest('[data-wtest]')) { c1.game.test(g.id, { wheel: w.id, user: { name: 'test', avatar: '' } }).then((on) => toast(on ? 'Spinning the wheel in the game' : `${g.name} isn't running. Press Play first.`, !on)); return; }
      if (!e.target.closest('label')) { c.wheels = [w, ...c.wheels.filter((x) => x !== w)]; saveCfg(g.id, c); return render(); }
    }
  });
  host.addEventListener('change', (e) => {
    if (!cur) return;
    const g = cur, c = cfgOf(g.id);
    const row = e.target.closest('[data-mid]');
    if (row) { const m = c.mappings.find((x) => x.id === row.dataset.mid); if (e.target.matches('[data-mon]')) m.on = e.target.checked; if (e.target.matches('[data-likes]')) m.likes = Math.max(1, +e.target.value || 100); saveCfg(g.id, c); row.classList.toggle('off', m.on === false); return; }
    const wi = e.target.closest('[data-wid]'); if (wi && e.target.matches('[data-won]')) { const w = c.wheels.find((x) => x.id === wi.dataset.wid); w.on = e.target.checked; saveCfg(g.id, c); return; }
    const fr = e.target.closest('[data-fk]'); if (!fr || fr.dataset.scope === 'opt') return;
    const scope = fr.dataset.scope, k = fr.dataset.fk;
    if (e.target.matches('[data-fv]')) c[scope][k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? Number(e.target.value) : e.target.value;
    if (e.target.matches('[data-lvl]')) { const a = [...c.customize[k]]; a[+e.target.dataset.lvl] = Math.max(1, +e.target.value || 1); c.customize[k] = a; c.customize.difficulty = 'custom'; }
    if (e.target.matches('[data-shop]')) { const a = c.customize[k].map((x) => [...x]); a[+e.target.dataset.shop][1] = Math.max(0, +e.target.value || 0); c.customize[k] = a; }
    if (e.target.matches('[data-shopon]')) { const a = c.customize[k].map((x) => [...x]); a[+e.target.dataset.shopon][2] = e.target.checked; c.customize[k] = a; }
    if (e.target.matches('[data-cs]')) c.customize[k] = { ...c.customize[k], [e.target.dataset.cs]: e.target.value };
    if (scope === 'customize' && /^(walk|shields)$/.test(k) === false && k !== 'difficulty' && !e.target.matches('[data-cs]') && g.customize.some((f) => f.type === 'difficulty')) { /* any other tweak keeps the preset label unless levels changed */ }
    saveCfg(g.id, c);
    if (e.target.matches('[data-lvl]')) render();
  });
  host.addEventListener('input', (e) => {
    if (e.target.matches('[data-evsearch]')) { evSearch = e.target.value; const p = e.target.selectionStart; render(); const i = host.querySelector('[data-evsearch]'); i.focus(); i.setSelectionRange(p, p); }
    if (e.target.matches('[data-setq]')) { setQ = e.target.value; const p = e.target.selectionStart; render(); const i = host.querySelector('[data-setq]'); i.focus(); i.setSelectionRange(p, p); }
  });

  window.renderLiveGames();
})();
