/* ================= Sound Alerts ================= */
(() => {
  const BASE_TRIGGERS = [
    { type: 'follow', name: 'Follow', em: '👤' },
    { type: 'share', name: 'Share', em: '↪️' },
    { type: 'anygift', name: 'Any Gift', em: '🎁' },
  ];
  const DEF = { enabled: true, simultaneous: false, maxQueue: 3, items: [] };
  const cfg = () => ({ ...DEF, ...(state.settings.soundAlerts || {}) });
  let saveT = 0;
  function save(c, now) {
    state.settings.soundAlerts = c;
    clearTimeout(saveT);
    const go = () => c1.settings.set({ soundAlerts: c });
    if (now) go(); else saveT = setTimeout(go, 300);
  }
  const uid = () => Math.random().toString(36).slice(2, 10);
  const fileUrl = (f) => 'file:///' + f.replace(/\\/g, '/').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
  const srcOf = (snd) => (snd?.file ? fileUrl(snd.file) : snd?.url || '');

  function trigHtml(t) {
    if (!t) return '<span class="muted">Choose…</span>';
    if (t.type === 'gift') {
      const g = findGift(t.gift);
      return `${g?.image ? `<img src="${esc(g.image)}" referrerpolicy="no-referrer">` : '<span class="em">🎁</span>'}<span>${esc(t.gift)} <small>(${icon('coin', 12)}${fmt(g ? g.coins : t.coins || 0)})</small></span>`;
    }
    const b = BASE_TRIGGERS.find((x) => x.type === t.type);
    return `<span class="em">${b ? b.em : '🔔'}</span><span>${esc(b ? b.name : t.type)}</span>`;
  }
  const keyLabel = (k) => (k ? k.replace(/\+/g, ' + ').replace('num', 'Num ') : 'Not set');

  function render() {
    const c = cfg(), f = ($('#snd-filter').value || '').toLowerCase();
    $('#snd-on').checked = c.enabled;
    $('#snd-sim').checked = c.simultaneous;
    $('#snd-queue').value = c.maxQueue;
    const rows = c.items.filter((it) => !f || [it.trigger?.gift, it.trigger?.type, it.sound?.name].join(' ').toLowerCase().includes(f));
    $('#snd-rows').innerHTML = rows.length ? rows.map((it) => `
      <div class="snd-row" data-sid="${it.id}">
        <span class="snd-act"><button class="icon-btn" data-s-play title="Play">${icon('play')}</button><button class="icon-btn" data-s-del title="Delete">${icon('trash')}</button></span>
        <span><label class="toggle"><input type="checkbox" data-s-on ${it.on ? 'checked' : ''}/><span class="sw"></span></label></span>
        <span><button class="snd-pick" data-s-trig>${trigHtml(it.trigger)}<i class="chev">${icon('chev')}</i></button></span>
        <span class="snd-sound"><button class="btn btn-ghost btn-sm" data-s-sound>Select Sound</button><em>${it.sound ? esc(it.sound.name) : '<span class="muted">No sound yet</span>'}</em></span>
        <span><button class="snd-key ${it.key ? 'set' : ''}" data-s-key>${esc(keyLabel(it.key))}</button></span>
        <span class="snd-vol"><input type="range" min="0" max="100" value="${it.vol}" data-s-vol><b>${it.vol}</b></span>
      </div>`).join('') : `<div class="snd-empty muted">${c.items.length ? 'No sound alerts match your search.' : 'No sound alerts yet. Press <b>Create Sound Alert</b> to add one.'}</div>`;
  }
  const item = (id) => cfg().items.find((x) => x.id === id);
  function update(id, patch, now) {
    const c = cfg();
    c.items = c.items.map((x) => (x.id === id ? { ...x, ...patch } : x));
    save(c, now);
    return c;
  }

  /* ---- playing ---- */
  const playing = new Set(); const queue = [];
  function play(it) {
    const src = srcOf(it.sound);
    if (!src) return;
    const c = cfg();
    if (!c.simultaneous && playing.size) {
      if (queue.length < Math.max(1, c.maxQueue)) queue.push(it);
      return;
    }
    const a = new Audio(src);
    a.volume = Math.max(0, Math.min(1, (it.vol ?? 80) / 100));
    playing.add(a);
    const done = () => { playing.delete(a); if (!playing.size && queue.length) play(queue.shift()); };
    a.addEventListener('ended', done); a.addEventListener('error', () => {
      // downloaded copy missing? fall back to the website
      if (it.sound.file && a.src.startsWith('file:') && it.sound.url) { playing.delete(a); play({ ...it, sound: { ...it.sound, file: '' } }); return; }
      done();
    });
    a.play().catch(done);
  }
  function stopAll() { for (const a of playing) { try { a.pause(); } catch {} } playing.clear(); queue.length = 0; }
  const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];
  c1.tiktok.onEvent((e) => {
    const c = cfg();
    if (!c.enabled || !e) return;
    const ready = c.items.filter((x) => x.on && x.sound && x.trigger);
    let cands = [];
    if (e.type === 'follow' || e.type === 'share') cands = ready.filter((x) => x.trigger.type === e.type);
    else if (e.type === 'gift') {
      const name = (e.gift?.name || '').toLowerCase();
      cands = ready.filter((x) => x.trigger.type === 'gift' && (x.trigger.gift || '').toLowerCase() === name);
      if (!cands.length) cands = ready.filter((x) => x.trigger.type === 'anygift');
    }
    if (cands.length) play(pickRandom(cands));
  });
  c1.sounds.onKey((id) => { const it = item(id); if (it && it.sound && cfg().enabled) play(it); });
  async function syncKeys() {
    const r = await c1.sounds.shortcuts(cfg().items.filter((x) => x.on && x.key && x.sound).map((x) => ({ id: x.id, key: x.key })));
    if (r?.failed?.length) toast(`Couldn't use ${r.failed.join(', ')} — another app already uses it. Pick a different key.`);
  }

  /* ---- toolbar ---- */
  $('#snd-add').addEventListener('click', () => {
    const c = cfg();
    c.items = [...c.items, { id: uid(), on: true, trigger: { type: 'follow' }, sound: null, key: '', vol: 70 }];
    save(c, true); render();
  });
  $('#snd-on').addEventListener('change', (e) => { const c = cfg(); c.enabled = e.target.checked; save(c, true); if (!c.enabled) stopAll(); });
  $('#snd-sim').addEventListener('change', (e) => { const c = cfg(); c.simultaneous = e.target.checked; save(c, true); });
  $('#snd-queue').addEventListener('input', (e) => { const c = cfg(); c.maxQueue = Math.max(1, Math.min(50, Number(e.target.value) || 1)); save(c); });
  $('#snd-filter').addEventListener('input', render);

  /* ---- row actions ---- */
  const rowsEl = $('#snd-rows');
  rowsEl.addEventListener('input', (e) => {
    const row = e.target.closest('[data-sid]'); if (!row) return;
    if (e.target.matches('[data-s-vol]')) { const v = Number(e.target.value); row.querySelector('.snd-vol b').textContent = v; update(row.dataset.sid, { vol: v }); }
  });
  rowsEl.addEventListener('change', (e) => {
    const row = e.target.closest('[data-sid]'); if (!row) return;
    if (e.target.matches('[data-s-on]')) { update(row.dataset.sid, { on: e.target.checked }, true); syncKeys(); }
    if (e.target.matches('[data-s-vol]')) { const it = item(row.dataset.sid); if (it?.sound) play(it); }
  });
  rowsEl.addEventListener('click', (e) => {
    const row = e.target.closest('[data-sid]'); if (!row) return;
    const id = row.dataset.sid, it = item(id);
    if (e.target.closest('[data-s-play]')) { if (it.sound) { stopAll(); play(it); } else toast('Pick a sound first'); }
    if (e.target.closest('[data-s-del]')) {
      const b = e.target.closest('[data-s-del]');
      if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.classList.add('danger'); b.title = 'Click again to delete'; setTimeout(() => { b.dataset.confirm = ''; b.classList.remove('danger'); }, 2500); return; }
      const c = cfg(); c.items = c.items.filter((x) => x.id !== id); save(c, true); render(); syncKeys();
    }
    if (e.target.closest('[data-s-trig]')) openTrig(e.target.closest('[data-s-trig]'), id);
    if (e.target.closest('[data-s-sound]')) openPicker(id);
    if (e.target.closest('[data-s-key]')) recordKey(e.target.closest('[data-s-key]'), id);
  });

  /* ---- key shortcut recording ---- */
  let rec = null;
  function recordKey(btn, id) {
    if (rec) rec.btn.textContent = keyLabel(item(rec.id)?.key);
    rec = { btn, id }; btn.textContent = 'Press a key… (Esc cancels, Delete clears)'; btn.classList.add('rec');
  }
  const codeKey = (e) => {
    const c = e.code;
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit\d$/.test(c)) return c.slice(5);
    if (/^F\d{1,2}$/.test(c)) return c;
    if (/^Numpad\d$/.test(c)) return 'num' + c.slice(6);
    const map = { NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec', Space: 'Space', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };
    return map[c] || '';
  };
  document.addEventListener('keydown', (e) => {
    if (!rec) return;
    e.preventDefault(); e.stopPropagation();
    const { btn, id } = rec;
    if (e.key === 'Escape') { rec = null; btn.classList.remove('rec'); btn.textContent = keyLabel(item(id)?.key); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { rec = null; update(id, { key: '' }, true); render(); syncKeys(); return; }
    const k = codeKey(e); if (!k) return; // waiting for a real key (not just Ctrl/Shift)
    const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
    if (!mods.length && /^[A-Z0-9]$|^Space$/.test(k)) { toast('Add Ctrl, Alt or Shift for letters and numbers, so typing in chat doesn’t set it off'); return; }
    rec = null;
    update(id, { key: [...mods, k].join('+') }, true); render(); syncKeys();
  }, true);

  /* ---- trigger picker (Follow / Share / Any Gift / every gift) ---- */
  const trigPop = document.createElement('div');
  trigPop.className = 'snd-trigpop hidden';
  trigPop.innerHTML = `<div class="search"><i>${icon('search')}</i><input placeholder="Search gifts…"></div><div class="list"></div>`;
  document.body.appendChild(trigPop);
  let trigFor = null;
  function trigList(q) {
    q = q.toLowerCase();
    const base = BASE_TRIGGERS.filter((b) => !q || b.name.toLowerCase().includes(q)).map((b) => `<button data-t="${b.type}"><span class="em">${b.em}</span><span>${b.name}</span></button>`);
    const gifts = (giftList.length ? giftList : FALLBACK_GIFTS).filter((g) => !q || g.name.toLowerCase().includes(q)).sort((x, y) => x.coins - y.coins || x.name.localeCompare(y.name))
      .map((g) => `<button data-t="gift" data-g="${esc(g.name)}" data-c="${g.coins}">${g.image ? `<img src="${esc(g.image)}" loading="lazy" referrerpolicy="no-referrer">` : '<span class="em">🎁</span>'}<span>${esc(g.name)} <small>${icon('coin', 12)}${fmt(g.coins)}</small></span></button>`);
    trigPop.querySelector('.list').innerHTML = [...base, ...gifts].join('') || '<div class="muted tiny" style="padding:10px">Nothing found</div>';
  }
  async function openTrig(btn, id) {
    trigFor = id;
    if (giftList.length < 50) { try { const l = await c1.gifts.list(); if (l?.length) giftList = l; } catch {} }
    const r = btn.getBoundingClientRect();
    trigPop.style.left = r.left + 'px'; trigPop.style.width = Math.max(300, r.width) + 'px';
    const below = innerHeight - r.bottom > 360;
    trigPop.style.top = below ? r.bottom + 4 + 'px' : ''; trigPop.style.bottom = below ? '' : innerHeight - r.top + 4 + 'px';
    trigPop.classList.remove('hidden');
    const inp = trigPop.querySelector('input'); inp.value = ''; trigList(''); inp.focus();
  }
  trigPop.querySelector('input').addEventListener('input', (e) => trigList(e.target.value));
  trigPop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b || !trigFor) return;
    const t = b.dataset.t === 'gift' ? { type: 'gift', gift: b.dataset.g, coins: Number(b.dataset.c) } : { type: b.dataset.t };
    update(trigFor, { trigger: t }, true); trigPop.classList.add('hidden'); trigFor = null; render();
  });
  document.addEventListener('mousedown', (e) => { if (!trigPop.contains(e.target) && !e.target.closest('[data-s-trig]')) trigPop.classList.add('hidden'); });

  /* ---- myinstants.com sound picker ---- */
  const pick = document.createElement('div');
  pick.className = 'modal-back hidden';
  pick.innerHTML = `<div class="modal glass snd-modal">
    <div class="modal-head"><h3>Select a sound <small class="muted">from myinstants.com</small></h3><button class="icon-btn" data-p-close>${icon('x')}</button></div>
    <div class="snd-psearch"><div class="search"><i>${icon('search')}</i><input placeholder="Search sounds, e.g. fahhh, bruh, airhorn…"></div></div>
    <div class="snd-results"></div>
    <div class="modal-foot"><span class="muted tiny" data-p-status></span><div class="spacer"></div><button class="btn btn-ghost" data-p-close>Cancel</button></div>
  </div>`;
  document.body.appendChild(pick);
  const res = pick.querySelector('.snd-results'), pin = pick.querySelector('input'), pstat = pick.querySelector('[data-p-status]');
  let pickFor = null, pq = '', ppage = 1, pmore = false, pbusy = false, preview = null, ptimer = 0;
  function stopPreview() { if (preview) { preview.pause(); preview = null; } res.querySelectorAll('.playing').forEach((x) => { x.classList.remove('playing'); const t = x.querySelector('[data-p-test] span'); if (t) t.textContent = 'Test'; }); }
  async function loadSounds(reset) {
    if (pbusy) return; pbusy = true;
    if (reset) { ppage = 1; res.innerHTML = '<div class="muted snd-load">Loading sounds…</div>'; }
    try {
      const r = await c1.sounds.search(pq, ppage);
      if (reset) res.innerHTML = '';
      res.querySelector('.snd-more')?.remove();
      res.insertAdjacentHTML('beforeend', r.results.map((s) => `
        <div class="snd-res" data-url="${esc(s.url)}" data-name="${esc(s.name)}">
          <button class="snd-btn" data-p-prev title="Listen" style="--c:${esc(s.color || '#7c5cff')}">${icon('play')}</button>
          <span class="nm">${esc(s.name)}</span>
          <button class="btn btn-ghost btn-sm" data-p-test>${icon('play')}<span>Test</span></button>
          <button class="btn btn-primary btn-sm" data-p-use>Use</button>
        </div>`).join(''));
      if (!res.children.length) res.innerHTML = '<div class="muted snd-load">No sounds found. Try another word.</div>';
      pmore = r.more;
      if (pmore) res.insertAdjacentHTML('beforeend', '<button class="btn btn-ghost snd-more" data-p-more>Load more</button>');
      pstat.textContent = `${fmt(r.count)} sound${r.count === 1 ? '' : 's'}`;
    } catch (err) {
      res.innerHTML = `<div class="muted snd-load">Couldn't reach myinstants.com. Check your internet and try again.<br><small>${esc(err.message || '')}</small></div>`;
    }
    pbusy = false;
  }
  function openPicker(id) {
    pickFor = id; pick.classList.remove('hidden');
    pin.value = pq; pin.focus(); loadSounds(true);
  }
  pin.addEventListener('input', () => { clearTimeout(ptimer); ptimer = setTimeout(() => { pq = pin.value.trim(); loadSounds(true); }, 350); });
  pick.addEventListener('click', async (e) => {
    if (e.target === pick || e.target.closest('[data-p-close]')) { stopPreview(); pick.classList.add('hidden'); return; }
    if (e.target.closest('[data-p-more]')) { ppage++; loadSounds(false); return; }
    const r = e.target.closest('.snd-res'); if (!r) return;
    if (e.target.closest('[data-p-prev], [data-p-test]')) {
      const was = r.classList.contains('playing');
      stopPreview(); if (was) return;
      preview = new Audio(r.dataset.url); preview.volume = Math.max(0, Math.min(1, ((item(pickFor)?.vol) ?? 80) / 100)); // same volume as this alert
      r.classList.add('playing'); const tl = r.querySelector('[data-p-test] span'); if (tl) tl.textContent = 'Stop'; preview.addEventListener('ended', stopPreview); preview.play().catch(stopPreview);
    }
    if (e.target.closest('[data-p-use]')) {
      const b = e.target.closest('[data-p-use]'); b.disabled = true; b.textContent = 'Saving…';
      try {
        const d = await c1.sounds.download(r.dataset.url, r.dataset.name);
        update(pickFor, { sound: { name: r.dataset.name, url: r.dataset.url, file: d.file } }, true);
      } catch (err) {
        // couldn't save a copy: still use it straight from the website
        update(pickFor, { sound: { name: r.dataset.name, url: r.dataset.url, file: '' } }, true);
      }
      stopPreview(); pick.classList.add('hidden'); render(); syncKeys();
      toast(`Sound set: ${r.dataset.name}`);
    }
  });

  let keysDone = false;
  window.soundsReady = (fromNav) => { render(); if (!keysDone && !fromNav) { keysDone = true; syncKeys(); } };
  render();
})();
