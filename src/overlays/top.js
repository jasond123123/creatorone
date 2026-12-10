// Settings from the link (set in CreatorOne → Overlays → Top Gift / Top Streak → Settings)
(() => {
  const P = CO.params, r = document.documentElement.style, top = () => document.getElementById('top');
  const num = (k, d) => { const v = Number(P.get(k)); return P.has(k) && Number.isFinite(v) ? v : d; };
  const px = (k, prop) => { if (P.has(k)) r.setProperty(prop, num(k, 0) + 'px'); };
  const FONTS = { 'Luckiest Guy': "'Luckiest Guy'", 'Exo 2': "'Exo 2'", Sora: 'Sora', Inter: 'Inter' };
  if (P.get('font')) r.setProperty('--font', FONTS[P.get('font')] || `'${P.get('font').replace(/'/g, '')}'`);
  if (P.has('fsize')) r.setProperty('--fs', String(Math.max(.2, num('fsize', 50) / 50)));
  if (P.has('lh')) r.setProperty('--lh', String(.6 + num('lh', 50) / 90));
  if (P.has('ls')) r.setProperty('--ls', ((num('ls', 50) - 50) * .006) + 'em');
  px('tsize', '--tsize'); px('nsize', '--nsize'); px('csize', '--csize');
  px('ty', '--ty'); px('gy', '--gy'); px('ny', '--ny'); px('cy', '--cy');
  for (const [k, v] of [['tcolor', '--tcolor'], ['ncolor', '--ncolor'], ['ccolor', '--ccolor'], ['bcolor', '--bcolor']]) if (P.get(k)) r.setProperty(v, P.get(k));
  if (P.has('gop')) r.setProperty('--gop', String(Math.max(0, Math.min(100, num('gop', 100))) / 100));
  const apply = () => {
    const t = top(); if (!t) return;
    t.classList.toggle('no-border', P.get('border') === '0');
    t.classList.toggle('no-gift', P.get('gift') === '0');
    t.classList.toggle('no-coins', P.get('coins') === '0');
    t.classList.toggle('solid-coins', P.get('shine') === '0');
    const fx = (el, k, w) => { if (!el) return; const f = P.get(k); if (f && f !== 'none') el.classList.add('fx-' + f); if (P.get(w) === '1') el.classList.add('wave'); };
    fx(document.getElementById('label'), 'tfx', 'twave');
    fx(document.getElementById('name'), 'nfx', 'nwave');
  };
  apply(); // top.js is loaded after the overlay's HTML, so the elements already exist
})();

// Animated number for Top Gift / Top Streak: counts up, bumps and throws sparkles when it changes.
window.TopFX = {
  // Sets text; with the wave effect on, every letter gets its own span so it can bob.
  text(el, str) {
    str = String(str ?? '');
    if (!el.classList.contains('wave')) { el.textContent = str; return; }
    el.innerHTML = [...str].map((c, i) => (c === ' ' ? '<span class="sp"></span>' : `<span class="ch" style="--i:${i}">${CO.esc(c)}</span>`)).join('');
  },
  set(el, n, { prefix = '', coin = false, animate = true, sparkle = true } = {}) {
    if (!el._built) {
      const alias = coin ? (CO.params.get('alias') || '').trim() : '';
      el.innerHTML = (coin ? '<img class="coin" src="coin.png" alt="">' : '') + '<span class="num"></span>' + (alias ? `<span class="alias">${CO.esc(alias)}</span>` : '');
      el._built = true; el._v = 0;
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
