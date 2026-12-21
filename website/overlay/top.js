// Shared code for Top Gift / Top Streak.
// Settings come from the link (set in CreatorOne → Overlays → Top Gift / Top Streak → Settings).
// The settings window also sends changes straight in (postMessage), so its preview updates instantly.
(() => {
  const P = CO.params, root = document.documentElement.style;
  const FONTS = { 'Luckiest Guy': "'Luckiest Guy'", 'Exo 2': "'Exo 2'", Fredoka: "'Fredoka'", Sora: 'Sora', Inter: 'Inter' };
  const VARS = ['--font', '--fs', '--lh', '--ls', '--tsize', '--nsize', '--csize', '--ty', '--gy', '--ny', '--cy', '--tcolor', '--ncolor', '--ccolor', '--bcolor', '--gop', '--zoom', '--rcolor'];
  const num = (k, d) => { const v = Number(P.get(k)); return P.has(k) && P.get(k) !== '' && Number.isFinite(v) ? v : d; };

  function applySettings() {
    for (const v of VARS) root.removeProperty(v);
    const px = (k, prop) => { if (P.has(k)) root.setProperty(prop, num(k, 0) + 'px'); };
    if (P.get('font')) root.setProperty('--font', FONTS[P.get('font')] || `'${P.get('font').replace(/'/g, '')}'`);
    if (P.has('fsize')) root.setProperty('--fs', String(Math.max(.2, num('fsize', 50) / 50)));
    if (P.has('lh')) root.setProperty('--lh', String(.6 + num('lh', 50) / 90));
    if (P.has('ls')) root.setProperty('--ls', ((num('ls', 50) - 50) * .006) + 'em');
    px('tsize', '--tsize'); px('nsize', '--nsize'); px('csize', '--csize');
    px('ty', '--ty'); px('gy', '--gy'); px('ny', '--ny'); px('cy', '--cy');
    for (const [k, v] of [['tcolor', '--tcolor'], ['ncolor', '--ncolor'], ['ccolor', '--ccolor'], ['bcolor', '--bcolor'], ['rcolor', '--rcolor']]) if (P.get(k)) root.setProperty(v, P.get(k));
    if (P.has('gop')) root.setProperty('--gop', String(Math.max(0, Math.min(100, num('gop', 100))) / 100));
    { const z = num('zoom', 0); if (z > 0) root.setProperty('--zoom', String(Math.max(0.1, Math.min(4, z / 100)))); }

    const t = document.getElementById('top'); if (!t) return;
    t.classList.toggle('no-border', P.get('border') === '0');
    t.classList.toggle('no-gift', P.get('gift') === '0');
    t.classList.toggle('no-coins', P.get('coins') === '0');
    t.classList.toggle('no-coin-icon', P.get('coinicon') === '0');
    t.classList.toggle('solid-coins', P.get('shine') === '0');
    t.classList.toggle('themed', P.get('theme') !== 'custom');
    t.classList.toggle('coin-after', (P.get('coinpos') || 'after') === 'after');
    for (const [id, k, w] of [['label', 'tfx', 'twave'], ['name', 'nfx', 'nwave']]) {
      const el = document.getElementById(id); if (!el) continue;
      [...el.classList].forEach((c) => { if (c.startsWith('fx-') || c === 'wave') el.classList.remove(c); });
      const f = P.get(k); if (f && f !== 'none') el.classList.add('fx-' + f);
      if (P.get(w) === '1') el.classList.add('wave');
      if (el._txt != null) TopFX.text(el, el._txt);
    }
  }
  window.TopSettings = { apply: applySettings };

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (d && d.type === 'co-swap' && window.TopCard) return TopCard.swapNow();
    if (!d || d.type !== 'co-params' || typeof d.query !== 'string') return;
    const keep = {}; for (const k of ['k', 'preview', 'port']) if (P.has(k)) keep[k] = P.get(k);
    for (const k of [...P.keys()]) P.delete(k);
    new URLSearchParams(d.query).forEach((v, k) => P.set(k, v));
    for (const [k, v] of Object.entries(keep)) P.set(k, v);
    applySettings();
    if (window.TopCard) TopCard.refresh();
  });
})();

// Animated number for Top Gift / Top Streak: counts up, bumps and throws sparkles when it changes.
window.TopFX = {
  // Sets text; with the wave effect on, every letter gets its own span so it can bob.
  text(el, str) {
    str = String(str ?? '');
    el._txt = str;
    if (!el.classList.contains('wave')) { el.textContent = str; return; }
    el.innerHTML = [...str].map((c, i) => (c === ' ' ? '<span class="sp"></span>' : `<span class="ch" style="--i:${i}">${CO.esc(c)}</span>`)).join('');
  },
  set(el, n, { prefix = '', coin = false, animate = true, sparkle = true } = {}) {
    const alias = coin ? (CO.params.get('alias') || '').trim() : '';
    const sig = (coin ? 'c' : '') + '|' + alias;
    if (!el._built || el._sig !== sig) {
      el.innerHTML = (coin ? '<img class="coin" src="coin.png" alt="">' : '') + '<span class="num"></span>' + (alias ? `<span class="num alias">${CO.esc(alias)}</span>` : '');
      el._built = true; el._sig = sig; el._v = el._v || 0;
      el.querySelector('.num').textContent = prefix + CO.fmt(el._v);
    }
    const num = el.querySelector('.num');
    const from = el._v || 0, to = Number(n) || 0;
    el._v = to;
    cancelAnimationFrame(el._raf);
    if (!animate || from === to) { num.textContent = prefix + CO.fmt(to); return; }
    const t0 = performance.now(), dur = to - from > 0 ? 900 : 300;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      num.textContent = prefix + CO.fmt(Math.round(from + (to - from) * e));
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    if (sparkle) for (let i = 0; i < 14; i++) {
      const s = document.createElement('i');
      s.className = 'spark' + (i % 3 === 0 ? ' star' : '');
      const a = (i / 14) * Math.PI * 2 + Math.random() * .4, r = 55 + Math.random() * 45;
      s.style.setProperty('--x', Math.cos(a) * r * 1.6 + 'px');
      s.style.setProperty('--y', Math.sin(a) * r * .8 + 'px');
      s.style.animationDelay = Math.random() * 120 + 'ms';
      el.appendChild(s);
      setTimeout(() => s.remove(), 1100);
    }
  },
};

// Colours of a gift picture: a bright main colour, a dark one and a light highlight.
window.GiftPalette = (() => {
  const cache = new Map();
  const NEUTRAL = { c1: '#dfe6f5', c2: '#3a4258', c3: '#ffffff' };
  const BRAND = { c1: '#7c5cff', c2: '#1d1450', c3: '#c9f8ff' };
  const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;
  function load(src, viaApp) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => res(img); img.onerror = rej;
      img.src = viaApp ? `${CO.appBase}/img?u=${encodeURIComponent(src)}` : src;
    });
  }
  function read(img) {
    const N = 48, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, N, N);
    const d = x.getImageData(0, 0, N, N).data; // throws if the picture can't be read
    const buckets = Array.from({ length: 36 }, () => ({ w: 0, s: 0, hx: 0, hy: 0 }));
    let total = 0, count = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 170) continue;
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), ch = mx - mn, l = (mx + mn) / 2;
      count++;
      if (ch < .12) continue;
      let h = mx === r ? ((g - b) / ch) % 6 : mx === g ? (b - r) / ch + 2 : (r - g) / ch + 4;
      h = (h * 60 + 360) % 360;
      const s = ch / (1 - Math.abs(2 * l - 1) || 1);
      const w = ch * ch; // strong colours count most
      const bk = buckets[Math.floor(h / 10) % 36];
      bk.w += w; bk.s += s * w; bk.hx += Math.cos(h * Math.PI / 180) * w; bk.hy += Math.sin(h * Math.PI / 180) * w;
      total += w;
    }
    if (!count || total / count < .045) return NEUTRAL;
    // best hue band = a bucket plus its neighbours
    let best = 0, bw = -1;
    for (let i = 0; i < 36; i++) { const w = buckets[(i + 35) % 36].w * .5 + buckets[i].w + buckets[(i + 1) % 36].w * .5; if (w > bw) { bw = w; best = i; } }
    let hx = 0, hy = 0, sw = 0, ss = 0;
    for (const j of [best - 1, best, best + 1]) { const bk = buckets[(j + 36) % 36]; hx += bk.hx; hy += bk.hy; sw += bk.w; ss += bk.s; }
    const h = (Math.atan2(hy, hx) * 180 / Math.PI + 360) % 360, s = (ss / sw) * 100;
    return { c1: hsl(h, Math.max(72, Math.min(100, s)), 56), c2: hsl(h, Math.max(55, Math.min(90, s)), 17), c3: hsl(h, 100, 88) };
  }
  async function get(src) {
    if (!src) return BRAND;
    if (cache.has(src)) return cache.get(src);
    const local = !/^https?:/i.test(src) || new URL(src, location.href).origin === location.origin;
    const p = (async () => {
      try { return read(await load(src, !local)); } catch {}
      try { return read(await load(src, false)); } catch {}
      return BRAND;
    })();
    cache.set(src, p);
    return p;
  }
  return { get, BRAND };
})();

// The card: title, a picture slot that swaps between the viewer's profile picture and their gift
// (through a burst of light rays), the username and the value.
window.TopCard = (() => {
  let cur = null, timer = 0, showing = 'gift', gen = 0, valueOpts = {};
  const $ = (id) => document.getElementById(id);
  function build() {
    $('art').innerHTML = '<div class="rays"></div><div class="halo"></div><div class="face f-av"></div><div class="face f-gift"></div>';
  }
  function swapEvery() { const v = Number(CO.params.get('swap')); return CO.params.has('swap') && Number.isFinite(v) ? Math.max(0, v) : 3; }
  async function theme(src) {
    const t = $('top'), my = ++gen;
    const pal = CO.params.get('theme') === 'custom' ? null : await GiftPalette.get(src);
    if (my !== gen) return;
    for (const k of ['c1', 'c2', 'c3']) { if (pal) t.style.setProperty('--' + k, pal[k]); else t.style.removeProperty('--' + k); }
  }
  function show(which, animate = true) {
    const art = $('art'), av = art.querySelector('.f-av'), gf = art.querySelector('.f-gift');
    const on = which === 'av' ? av : gf, off = which === 'av' ? gf : av;
    showing = which;
    if (!animate) { off.classList.remove('show', 'out'); on.classList.add('show'); return; }
    off.classList.remove('show'); off.classList.add('out');
    art.classList.remove('burst'); void art.offsetWidth; art.classList.add('burst');
    setTimeout(() => { on.classList.remove('out'); on.classList.add('show'); }, 260);
    setTimeout(() => off.classList.remove('out'), 700);
  }
  function loop() {
    clearInterval(timer);
    const s = swapEvery();
    if (!s || !cur) return;
    timer = setInterval(() => show(showing === 'av' ? 'gift' : 'av'), s * 1000);
  }
  // data: { user, giftImage, value, newHolder, changed }
  function set(data, opts) {
    const first = !cur;
    const sameUser = cur && cur.user.id === data.user.id;
    const giftChanged = !cur || cur.giftImage !== data.giftImage;
    cur = data; valueOpts = opts;
    const art = $('art');
    if (!art.querySelector('.face')) build();
    if (!sameUser || first) art.querySelector('.f-av').innerHTML = CO.avatar(data.user, 'pic');
    if (giftChanged) {
      art.querySelector('.f-gift').innerHTML = data.giftImage ? `<img src="${CO.esc(data.giftImage)}" referrerpolicy="no-referrer" alt="">` : '<div class="none">🎁</div>';
      theme(data.giftImage);
    }
    TopFX.text($('name'), data.user.name);
    TopFX.set($('value'), data.value, { ...opts, sparkle: opts.sparkle && sameUser });
    if (first) show('gift', false);
    else if (!sameUser) { show('gift'); }
    if (!sameUser || first) loop();
    if (data.newHolder) { const el = $('top'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }
  function refresh() {
    TopFX.text($('label'), CO.str('title', $('label')._def || ''));
    if (!cur) return;
    $('value')._built = false;
    TopFX.set($('value'), cur.value, { ...valueOpts, animate: false });
    theme(cur.giftImage);
    loop();
  }
  return { set, refresh, swapNow: () => cur && show(showing === 'av' ? 'gift' : 'av') };
})();

TopSettings.apply(); // top.js is loaded after the overlay's HTML, so the elements already exist

// Gift pictures for test gifts (which come without one) from the gift catalogue.
window.giftImageFor = async (gift) => {
  if (gift && gift.image) return gift.image;
  const all = await CO.loadGifts();
  const g = gift && all.find((x) => x.name.toLowerCase() === String(gift.name || '').toLowerCase());
  return g ? g.image : '';
};
