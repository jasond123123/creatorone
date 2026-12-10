// Animated number for Top Gift / Top Streak: counts up, bumps and throws sparkles when it changes.
window.TopFX = {
  set(el, n, { prefix = '', coin = false, animate = true, sparkle = true } = {}) {
    if (!el._built) {
      el.innerHTML = (coin ? '<img class="coin" src="coin.png" alt="">' : '') + '<span class="num"></span>';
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
