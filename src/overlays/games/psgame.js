// Shared engine for the CreatorOne cleaning games (first person, 5 levels, gift events).
// A game calls createGame({...}) with its world builder and hooks; the engine does the player,
// HUD, menus, levels, SAVE?/reset, jail, effects, Lucky Wheel and the link to CreatorOne.
import * as THREE from './vendor/three.module.js';
export { THREE };
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import * as SkeletonUtils from './vendor/utils/SkeletonUtils.js';
const _gltf = new GLTFLoader(), _models = {};
// Blender-made models live in ./models/<name>.glb. Returns a fresh clone each call (null if it fails to load).
export function loadModel(name) {
  if (!_models[name]) _models[name] = _gltf.loadAsync(`models/${name}.glb`).then((g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g.scene; }).catch((e) => { console.warn('model', name, e && e.message); return null; });
  return _models[name].then((s) => { if (!s) return null; let skinned = false; s.traverse((o) => { if (o.isSkinnedMesh) skinned = true; }); return skinned ? SkeletonUtils.clone(s) : s.clone(true); });
}
// Put a Blender model into an existing group, replacing the placeholder that is already there.
// A Blender map: unique geometry plus empties tagged {asset} that get the shared asset_<name>.glb models.
export function loadMap(name) {
  return _gltf.loadAsync(`models/${name}.glb`).then((g) => {
    const root = g.scene, spots = [];
    root.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !/ground|yard|road|walk|patio|hill|mountain/.test(o.name); } if (o.userData && o.userData.asset) spots.push(o); });
    for (const o of spots) loadModel('asset_' + o.userData.asset).then((m) => { if (m) o.add(m); });
    return root;
  }).catch((e) => { console.warn('map', name, e && e.message); return null; });
}
export function swapModel(group, name) { loadModel(name).then((m) => { if (!m) return; group.clear(); group.add(m); }); return group; }

const CO = window.CO;
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const nf = (n) => Math.round(n).toLocaleString('en-US');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const rand = (a, b) => a + Math.random() * (b - a);

const CSS = `
@font-face { font-family: 'Luckiest Guy'; src: url(../fonts/luckiest-guy-latin-400-normal.woff2) format('woff2'); }
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000;user-select:none;font-family:'Luckiest Guy',Sora,sans-serif;color:#fff}
#view{position:fixed;inset:0;width:100%;height:100%;display:block}
.ol{-webkit-text-stroke:0;text-shadow:0 3px 0 var(--o),2px 0 0 var(--o),-2px 0 0 var(--o),0 -2px 0 var(--o),2px 2px 0 var(--o),-2px 2px 0 var(--o),2px -2px 0 var(--o),-2px -2px 0 var(--o),0 8px 14px rgba(0,0,0,.25)}
:root{--o:#123;--accent:#5fd0ff;--save:#ff4d4d}
.hud{position:fixed;z-index:3;pointer-events:none}
#hTL{left:16px;top:12px;transform-origin:0 0}
#hTL .lv{font-size:30px;line-height:1}#hTL .tool{font-size:19px;color:var(--accent);margin-top:3px}#hTL .extra{font-size:17px;margin-top:3px}#hTL .fol{font-size:17px;color:#7dff8f;margin-top:3px}#hTL .fol.off{color:#ff6b6b}
#hTop{left:50%;top:10px;transform:translateX(-50%);transform-origin:50% 0;text-align:center;min-width:300px}
#hTop .k{font-size:20px;line-height:1}#hTop .v{font-size:62px;line-height:1.05;transition:color .3s}#hTop .v.up{color:#ff6363}
#pops{display:flex;flex-direction:column;align-items:center;gap:2px;margin-top:2px}
.pop{animation:pin .35s cubic-bezier(.2,1.6,.4,1);transition:opacity .5s,transform .5s;text-align:center}.pop b{display:block;font-size:30px;line-height:1}.pop small{display:block;font-size:14px;color:#fff;margin-top:2px}.pop.out{opacity:0;transform:translateY(-10px)}
@keyframes pin{from{transform:scale(.4);opacity:0}}
#saveCard{display:none;text-align:center;margin-top:4px}#saveCard .t{font-size:46px;color:var(--save)}#saveCard .ic{width:64px;height:64px;margin:4px auto;display:grid;place-items:center}#saveCard .ic img{width:64px;height:64px;object-fit:contain}
#saveCard .cd{font-size:40px;color:var(--save)}#saveCard .by{display:flex;align-items:center;justify-content:center;gap:8px;font-size:18px;margin-top:2px}
.av{width:30px;height:30px;border-radius:50%;object-fit:cover;background:#fff;color:#333;display:grid;place-items:center;font-size:14px;box-shadow:0 0 0 2px var(--save)}
#hMsgs{left:16px;bottom:14px;display:flex;flex-direction:column;gap:2px;transform-origin:0 100%}
.msg{font-size:22px;color:#c8ff7d;animation:pin .3s;transition:opacity .6s}.msg.y{color:#ffd23d}.msg.r{color:#ff6b6b}.msg.w{color:#fff}.msg.out{opacity:0}
#hHint{right:14px;bottom:10px;font:600 11px Sora,sans-serif;color:rgba(255,255,255,.75);text-shadow:0 1px 2px #000}
#hCenter{left:50%;top:36%;transform:translate(-50%,-50%);text-align:center}
#hCenter .k{font-size:44px}#hCenter .n{font-size:200px;line-height:.9;color:rgba(255,255,255,.85)}
#jailCard{left:50%;top:52%;transform:translate(-50%,-50%);text-align:center;display:none}
#jailCard .t{font-size:44px;color:#ffd23d}#jailCard .n{font-size:84px;line-height:1}#jailCard .by{display:inline-block;margin-top:6px;font:800 16px Sora,sans-serif;background:rgba(0,0,0,.55);padding:6px 14px;border-radius:99px;text-shadow:none}
#titleCard{left:50%;top:34%;transform:translate(-50%,-50%);text-align:center;display:none}#titleCard .a{font-size:26px;color:#ffd23d}#titleCard .b{font-size:64px;line-height:1}#titleCard .c{font-size:20px}
#blind{position:fixed;inset:0;background:#000;z-index:2;display:none}#blindTxt{left:50%;top:48%;transform:translate(-50%,-50%);text-align:center;display:none}#blindTxt .t{font-size:56px;color:#c9b8ff}#blindTxt .n{font-size:44px}#blindTxt .by{font-size:22px}
#bigEv{left:50%;top:24%;transform:translateX(-50%);text-align:center;display:none}#bigEv .t{font-size:58px}#bigEv .by{display:flex;align-items:center;justify-content:center;gap:8px;font-size:20px;margin-top:4px}#bigEv .s{font-size:24px;margin-top:4px}
body.inmenu .hud{display:none!important}
#cross{left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.35)}
.panel{position:fixed;inset:0;z-index:10;display:none;place-items:center;background:rgba(0,0,0,.25);backdrop-filter:blur(8px)}
.panel.on{display:grid}
.card{position:relative;width:420px;background:var(--panelBg,linear-gradient(180deg,#2f7fd8,#1d5fb0));border:5px solid var(--panelLine,#bfe6ff);border-radius:22px;padding:56px 28px 26px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.card .hd{position:absolute;left:50%;top:-30px;transform:translateX(-50%);background:var(--headBg,linear-gradient(#fff,#cfeaff));border:4px solid var(--panelLine,#8ccaf5);border-radius:14px;padding:6px 34px;font-size:40px;color:#fff;white-space:nowrap}
.bt{display:flex;align-items:center;gap:14px;width:100%;margin:10px 0;padding:12px 18px;border:0;border-radius:18px;font:400 24px 'Luckiest Guy',Sora;color:#fff;cursor:pointer;box-shadow:inset 0 -6px 0 rgba(0,0,0,.22),0 4px 0 rgba(0,0,0,.25);text-shadow:0 2px 0 rgba(0,0,0,.35);transition:transform .1s}
.bt:hover{transform:scale(1.03)}.bt:active{transform:scale(.98)}.bt span{flex:1;text-align:center;margin-right:30px}.bt svg{width:28px;height:28px}
.g{background:linear-gradient(#7be04a,#3fae22)}.b{background:linear-gradient(#45a8ff,#1e6fe0)}.o{background:linear-gradient(#ffc23d,#f08c12)}.p{background:linear-gradient(#a776ff,#7a3ef0)}.r{background:linear-gradient(#ff6a5c,#e0302c)}.s{background:linear-gradient(#93a3b8,#5d6b80)}
#menuMain{background:none;backdrop-filter:none}#menuMain .wrap{text-align:center;margin-top:-8vh}#menuMain .logo{font-size:84px;line-height:.95;margin-bottom:26px}#menuMain .logo small{display:block;font-size:46px}#menuMain .bt{width:380px;margin:12px auto}
.set{max-height:56vh;overflow:auto;padding-right:6px}.set .row{display:flex;align-items:center;justify-content:space-between;gap:12px;background:rgba(0,30,70,.35);border-radius:12px;padding:10px 14px;margin:8px 0;font-size:19px}
.set input[type=range]{width:140px;accent-color:#9fe0ff}.set select{font:400 16px 'Luckiest Guy';background:#0d3466;color:#fff;border:0;border-radius:8px;padding:6px 10px}.set .v{width:48px;text-align:right}
.tg{width:56px;height:30px;border-radius:99px;background:#0d3466;position:relative;cursor:pointer;border:0}.tg::after{content:'';position:absolute;left:4px;top:4px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}.tg.on{background:#43b4ff}.tg.on::after{transform:translateX(26px)}
#win .card{width:560px;text-align:center;background:none;border:0;box-shadow:none}#win .t1{font-size:56px}#win .t2{font-size:92px;line-height:.9}#win .sub{font-size:24px;margin:14px 0}#win .stats{display:flex;gap:40px;justify-content:center;margin:10px 0 20px}#win .stats b{display:block;font-size:34px;color:#ffd23d}#win .stats small{font-size:14px}#win .bt{width:380px;margin:10px auto}#win .ghost{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font-size:120px;opacity:.35;white-space:nowrap;z-index:-1}
#wheelBox{position:fixed;right:30px;top:50%;transform:translateY(-50%);z-index:4;display:none;text-align:center}#wheelBox canvas{filter:drop-shadow(0 10px 20px rgba(0,0,0,.5))}#wheelBox .t{font-size:30px;margin-bottom:6px}#wheelBox .r{font-size:30px;margin-top:6px;color:#ffd23d}
`;

const ICONS = {
  play: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4l13 8-13 8z"/></svg>', gear: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  quit: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M9 4H5v16h4M14 8l4 4-4 4M18 12H9"/></svg>', back: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M15 5l-7 7 7 7"/></svg>',
  redo: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M20 12a8 8 0 11-3-6.2M20 4v5h-5"/></svg>', cart: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M3 4h3l2 11h11l2-8H7"/><circle cx="10" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></svg>',
};

export function createGame(def) {
  const P = CO.params;
  const PREF_KEY = `psg-${def.id}`;
  const prefs = Object.assign({ graphics: 'high', sens: 1, fov: 75, bob: true, smooth: true, controls: true, vol: 80, night: false }, JSON.parse(localStorage.getItem(PREF_KEY) || '{}'));
  const savePrefs = () => localStorage.setItem(PREF_KEY, JSON.stringify(prefs));

  // ---------- DOM ----------
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}${def.css || ''}</style>`);
  document.body.insertAdjacentHTML('beforeend', `
    <canvas id="view"></canvas><div id="blind"></div>
    <div class="hud ol" id="hTL"><div class="lv"></div><div class="tool"></div><div class="extra"></div><div class="fol" style="display:none"></div></div>
    <div class="hud ol" id="hTop"><div class="k">${esc(def.counter.toUpperCase())} LEFT</div><div class="v">0</div><div id="pops"></div>
      <div id="saveCard"><div class="t">SAVE?</div><div class="ic"></div><div class="cd">00:60</div><div class="by"></div></div></div>
    <div class="hud ol" id="hCenter" style="display:none"><div class="k"></div><div class="n"></div></div>
    <div class="hud ol" id="titleCard"><div class="a"></div><div class="b"></div><div class="c"></div></div>
    <div class="hud ol" id="bigEv"><div class="t"></div><div class="by"></div><div class="s"></div></div>
    <div class="hud ol" id="jailCard"><div class="t">IN JAIL</div><div class="n">0:00</div><div class="by"></div></div>
    <div class="hud ol" id="blindTxt"><div class="t">BLIND!</div><div class="n"></div><div class="by"></div></div>
    <div class="hud" id="cross"></div>
    <div class="hud ol" id="hMsgs"></div><div class="hud" id="hHint">Click to play · Hold mouse or F to work · WASD move · Shift run · Space jump · Esc pause</div>
    <div id="wheelBox" class="ol"><div class="t">LUCKY WHEEL</div><canvas width="300" height="300"></canvas><div class="r"></div></div>
    <div class="panel" id="menuMain"><div class="wrap"><div class="logo ol">${def.logoHtml || esc(def.name)}</div>
      <button class="bt g" data-a="play">${ICONS.play}<span>PLAY</span></button><button class="bt b" data-a="settings">${ICONS.gear}<span>SETTINGS</span></button><button class="bt r" data-a="quit">${ICONS.quit}<span>QUIT GAME</span></button></div></div>
    <div class="panel" id="menuPause"><div class="card"><div class="hd ol">PAUSED</div>
      <button class="bt g" data-a="resume">${ICONS.play}<span>RESUME</span></button>${def.shop ? `<button class="bt b" data-a="shop">${ICONS.cart}<span>SHOP</span></button>` : ''}<button class="bt o" data-a="settings">${ICONS.gear}<span>SETTINGS</span></button>
      <button class="bt p" data-a="restart">${ICONS.redo}<span>RESTART LEVEL</span></button><button class="bt r" data-a="quit">${ICONS.quit}<span>QUIT GAME</span></button></div></div>
    <div class="panel" id="menuSet"><div class="card"><div class="hd ol">SETTINGS</div><div class="set"></div><button class="bt s" data-a="back">${ICONS.back}<span>BACK</span></button></div></div>
    <div class="panel" id="win"><div class="card"><div class="ghost ol">${esc(def.winGhost || 'ALL CLEAR!')}</div><div class="t1 ol">YOU BEAT</div><div class="t2 ol">THE GAME!</div><div class="sub ol">${esc(def.winText || '')}</div>
      <div class="stats ol"><div><b class="wl">5/5</b><small>LEVELS</small></div><div><b class="wc">0</b><small>${esc(def.counter.toUpperCase())} CLEARED</small></div></div>
      <button class="bt g" data-a="again">${ICONS.redo}<span>PLAY AGAIN</span></button><button class="bt b" data-a="mainmenu">${ICONS.play}<span>MAIN MENU</span></button><button class="bt r" data-a="quit">${ICONS.quit}<span>QUIT GAME</span></button></div></div>`);

  // ---------- three ----------
  const canvas = $('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(prefs.fov, innerWidth / innerHeight, 0.05, 2000);
  const hemi = new THREE.HemisphereLight(0xdfefff, 0x8a8f9a, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 300 }); sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const toolHolder = new THREE.Group(); camera.add(toolHolder); scene.add(camera);
  // soft studio environment so metal and glass from the Blender models reflect something instead of rendering black
  { const env = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), c = [], p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50, k = Math.max(0, y); c.push(0.55 + 0.45 * k, 0.58 + 0.42 * k, 0.62 + 0.38 * k); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    env.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.04).texture; scene.environmentIntensity = 0.55; pm.dispose(); }

  // ---------- state ----------
  const S = {
    level: 0, total: 1, left: 1, cleared: 0, state: 'menu', paused: true,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: -0.25, onGround: true, roll: 0, shake: 0,
    fx: {}, shields: 0, reset: null, jail: 0, jailMax: 0, jailBy: null, blind: 0, follows: true, endTimer: 0,
    working: false, toolScale: 1, cfg: { mappings: [], customize: {}, settings: {}, wheels: [] },
  };
  const G = { THREE, scene, camera, renderer, sun, hemi, toolHolder, S, prefs, nf, esc, rand, clamp };
  window.__psg = G;

  // ---------- config from CreatorOne ----------
  const DATA = (window.PSGAMES || []).find((x) => x.id === def.id) || { events: [], customize: [], settings: [] };
  const custDef = Object.fromEntries((DATA.customize || []).map((f) => [f.k, f.def]));
  const setDef = Object.fromEntries((DATA.settings || []).flatMap((s) => s.items).map((f) => [f.k, f.type === 'layout' ? { x: 0, y: 0, s: f.def } : f.def]));
  G.cust = (k) => (k in (S.cfg.customize || {}) ? S.cfg.customize[k] : custDef[k]);
  G.set = (k) => (k in (S.cfg.settings || {}) ? S.cfg.settings[k] : setDef[k]);
  G.evDef = (k) => DATA.events.find((e) => e.k === k);
  G.diffMult = () => { const f = (DATA.customize || []).find((x) => x.k === 'difficulty'); const o = f && f.options.find((x) => x[0] === G.cust('difficulty')); return (o && +o[3]) || 1; };
  function applyCfg(all) {
    const c = (all || {})[def.id] || {};
    S.cfg = { mappings: c.mappings || [], customize: c.customize || {}, settings: c.settings || {}, wheels: c.wheels || [] };
    applyLayout();
    if (def.onConfig) def.onConfig(G);
  }
  function applyLayout() {
    const L = (k, el, origin) => { const v = G.set(k) || { x: 0, y: 0, s: 100 }; el.style.translate = `${v.x}px ${v.y}px`; el.style.scale = v.s / 100; if (origin) el.style.transformOrigin = origin; };
    L('pos_counter', $('#hTop')); L('pos_level', $('#hTL')); L('pos_msgs', $('#hMsgs'));
    L('pos_timer', $('#hCenter')); L('pos_jail', $('#jailCard'));
    const cs = G.cust('counterStyle') || {}; const v = $('#hTop .v');
    v.style.fontFamily = cs.font || ''; v.style.color = cs.colour && cs.colour !== '#ffffff' ? cs.colour : '';
    let lg = $('#hTop .logo'); if (cs.logo) { if (!lg) { lg = document.createElement('img'); lg.className = 'logo'; lg.style.cssText = 'height:54px;display:block;margin:0 auto 2px'; $('#hTop').prepend(lg); } lg.src = cs.logo; } else if (lg) lg.remove();
  }
  CO.on('gamecfg', applyCfg);

  // ---------- HUD helpers ----------
  const av = (u) => (u && u.avatar ? `<img class="av" src="${esc(u.avatar)}" referrerpolicy="no-referrer">` : `<span class="av">${esc(((u && u.name) || '?')[0].toUpperCase())}</span>`);
  G.pop = (text, color = '#fff', who = '') => {
    const d = document.createElement('div'); d.className = 'pop';
    d.innerHTML = `<b style="color:${color}">${esc(text)}</b>${who ? `<small>${esc(who)}</small>` : ''}`;
    $('#pops').prepend(d); while ($('#pops').children.length > 3) $('#pops').lastChild.remove();
    setTimeout(() => d.classList.add('out'), 2600); setTimeout(() => d.remove(), 3200);
  };
  G.msg = (text, cls = '') => {
    const d = document.createElement('div'); d.className = `msg ${cls}`; d.textContent = text;
    $('#hMsgs').append(d); while ($('#hMsgs').children.length > 5) $('#hMsgs').firstChild.remove();
    setTimeout(() => d.classList.add('out'), 5000); setTimeout(() => d.remove(), 5700);
  };
  G.big = (title, color, user, sub, ms = 3500) => {
    const b = $('#bigEv'); b.style.display = 'block';
    b.querySelector('.t').innerHTML = `<span style="color:${color}">${esc(title)}</span>`;
    b.querySelector('.by').innerHTML = user ? `${av(user)}<span>${esc(sub && sub.verb || 'BY')} @${esc(user.name)}</span>` : '';
    b.querySelector('.s').textContent = (sub && sub.line) || '';
    clearTimeout(b._t); b._t = setTimeout(() => (b.style.display = 'none'), ms);
  };
  G.setExtra = (html) => { $('#hTL .extra').innerHTML = html || ''; };
  G.setTool = (name) => { $('#hTL .tool').textContent = name.toUpperCase(); };
  let shown = -1;
  function drawCounter() {
    const v = Math.max(0, Math.round(S.left));
    if (v !== shown) { const el = $('#hTop .v'); el.classList.toggle('up', v > shown && shown >= 0 && S.state === 'play'); shown = v; el.textContent = nf(v); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('up'), 700); }
  }

  // ---------- input ----------
  const keys = {};
  let locked = false;
  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Escape' && S.state === 'play') pause();
    if (def.onKey) def.onKey(G, e.code);
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  let mouseDown = false;
  canvas.addEventListener('mousedown', (e) => { if (S.state !== 'play') return; if (!locked) canvas.requestPointerLock(); if (e.button === 0) mouseDown = true; });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (!locked && S.state === 'play' && !S.noPauseOnUnlock) pause(); S.noPauseOnUnlock = false; });
  addEventListener('mousemove', (e) => {
    if (!locked || S.state !== 'play') return;
    const k = 0.0022 * prefs.sens;
    S.yaw -= e.movementX * k; S.pitch = clamp(S.pitch - e.movementY * k, -1.45, 1.35);
  });

  // ---------- menus ----------
  const show = (id) => { for (const p of document.querySelectorAll('.panel')) p.classList.toggle('on', p.id === id); document.body.classList.toggle('inmenu', id === 'menuMain' || id === 'win'); };
  let setBack = 'menuMain';
  function settingsPanel(from) {
    setBack = from;
    const row = (label, inner) => `<div class="row"><span>${label}</span>${inner}</div>`;
    const tg = (k) => `<button class="tg ${prefs[k] ? 'on' : ''}" data-tg="${k}"></button>`;
    $('#menuSet .set').innerHTML = [
      row('GRAPHICS', `<select data-sel="graphics">${['low', 'medium', 'high'].map((x) => `<option ${prefs.graphics === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`),
      row('MOUSE SENSITIVITY', `<input type="range" min="0.2" max="3" step="0.05" data-rg="sens" value="${prefs.sens}"><b class="v">${prefs.sens.toFixed(2)}</b>`),
      row('FIELD OF VIEW', `<input type="range" min="55" max="110" step="1" data-rg="fov" value="${prefs.fov}"><b class="v">${prefs.fov}°</b>`),
      ...(def.nightMode ? [row('NIGHT MODE', tg('night'))] : []),
      row('HEAD BOB', tg('bob')), row('SMOOTH MOUSE LOOK', tg('smooth')), row('SHOW CONTROLS', tg('controls')),
      row('MASTER VOLUME', `<input type="range" min="0" max="100" step="1" data-rg="vol" value="${prefs.vol}"><b class="v">${prefs.vol}%</b>`),
    ].join('');
    show('menuSet');
  }
  $('#menuSet').addEventListener('input', (e) => {
    const r = e.target.closest('[data-rg]'); if (r) { prefs[r.dataset.rg] = +r.value; r.nextElementSibling.textContent = r.dataset.rg === 'fov' ? r.value + '°' : r.dataset.rg === 'vol' ? r.value + '%' : (+r.value).toFixed(2); applyPrefs(); }
    const s = e.target.closest('[data-sel]'); if (s) { prefs[s.dataset.sel] = s.value; applyPrefs(); }
  });
  $('#menuSet').addEventListener('click', (e) => { const t = e.target.closest('[data-tg]'); if (t) { prefs[t.dataset.tg] = !prefs[t.dataset.tg]; t.classList.toggle('on'); applyPrefs(); } });
  function applyPrefs() {
    savePrefs(); camera.fov = prefs.fov; camera.updateProjectionMatrix();
    renderer.setPixelRatio(prefs.graphics === 'low' ? 0.75 : prefs.graphics === 'medium' ? 1 : Math.min(devicePixelRatio, 1.5)); resize();
    renderer.shadowMap.enabled = prefs.graphics !== 'low';
    $('#hHint').style.display = prefs.controls ? '' : 'none';
    if (def.onNight) def.onNight(G, !!(prefs.night || G.set('night')));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.panel [data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'play') startRun();
    if (a === 'settings') settingsPanel(S.state === 'menu' ? 'menuMain' : 'menuPause');
    if (a === 'back') show(setBack);
    if (a === 'resume') resume();
    if (a === 'restart') { startLevel(S.level); resume(); G.msg('Level restarted', 'w'); }
    if (a === 'quit') { if (window.c1game) window.c1game.close(); else window.close(); }
    if (a === 'again') startRun();
    if (a === 'mainmenu') { S.state = 'menu'; show('menuMain'); }
    if (a === 'shop' && def.shop) { show(''); def.shop(G); }
  });
  function pause() { if (S.state !== 'play') return; S.state = 'paused'; mouseDown = false; show('menuPause'); if (document.pointerLockElement) document.exitPointerLock(); }
  function resume() { S.state = 'play'; show(''); canvas.requestPointerLock()?.catch?.(() => {}); }
  G.pause = pause; G.resume = resume; G.show = show;

  // ---------- levels ----------
  const levelsCfg = () => { const a = G.cust('levels'); return Array.isArray(a) && a.length ? a : def.levels.map((l) => l.amount); };
  function startRun() { S.level = 0; S.shields = 0; S.cleared = 0; if (def.onNewRun) def.onNewRun(G); startLevel(0); resume(); }
  function startLevel(i) {
    S.level = i; const L = def.levels[i];
    S.total = (levelsCfg()[i] || L.amount) * G.diffMult(); S.endTimer = 0; S.reset = null; $('#saveCard').style.display = 'none';
    S.fx = {}; S.jail = 0; S.blind = 0; S.toolScale = 1; S.roll = 0; S.vel.set(0, 0, 0);
    $('#hTL .lv').textContent = `LEVEL ${i + 1}/${def.levels.length}`;
    def.buildLevel(G, i);
    S.left = S.total; shown = -1; drawCounter();
    const sp = def.spawn(G, i); S.pos.copy(sp.pos); S.yaw = sp.yaw || 0; S.pitch = sp.pitch ?? -0.2;
    $('#hCenter').style.display = 'none';
    if (L.title) { const t = $('#titleCard'); t.style.display = 'block'; t.querySelector('.a').textContent = `LEVEL ${i + 1} OF ${def.levels.length}`; t.querySelector('.b').textContent = L.name.toUpperCase(); t.querySelector('.c').textContent = `${nf(S.total)} ${def.counter.toUpperCase()} TO ${def.verb || 'CLEAR'}`; clearTimeout(t._t); t._t = setTimeout(() => (t.style.display = 'none'), 3200); }
  }
  G.startLevel = startLevel;
  G.levelsCount = () => def.levels.length;
  function levelDone() {
    S.endTimer = 10; S.state = 'play';
    const last = S.level >= def.levels.length - 1;
    $('#hCenter').style.display = 'block'; $('#hCenter .k').textContent = last ? 'FINISHING IN' : 'NEXT LEVEL IN';
    G.confetti && G.confetti();
    if (def.onLevelDone) def.onLevelDone(G, S.level);
  }
  G.nextLevel = () => {
    if (S.level >= def.levels.length - 1) { win(); return; }
    const n = S.level + 1; startLevel(n);
    G.msg('Level complete!'); G.msg(`Level ${n + 1}: ${def.levels[n].name}`);
    const t = def.levels[n].tool; if (t) G.msg(`${t} equipped`, 'y');
  };
  function win() {
    S.state = 'win'; if (document.pointerLockElement) document.exitPointerLock();
    $('#win .wl').textContent = `${def.levels.length}/${def.levels.length}`; $('#win .wc').textContent = nf(S.cleared);
    show('win');
  }

  // ---------- amounts ----------
  const maxPer = () => Math.max(1, +G.set('maxPer') || 1e6);
  G.changeAmount = (delta, user, opts = {}) => { // delta < 0 removes, > 0 adds (world updated by the game)
    const d = Math.sign(delta) * Math.min(Math.abs(delta), maxPer());
    const applied = def.applyAmount ? def.applyAmount(G, d) : d;
    if (!opts.silent) G.pop(`${d < 0 ? '-' : '+'}${nf(Math.abs(applied ?? d))}`, d < 0 ? (def.removeColor || '#6fd3ff') : '#ff5a5a', user ? user.name.toUpperCase() : '');
    return applied;
  };
  G.addCleared = (n) => { S.cleared += n; };
  G.setLeft = (v) => { S.left = Math.max(0, v); };

  // ---------- effects ----------
  const now = () => performance.now() / 1000;
  const fxOn = (k) => (S.fx[k] || 0) > now();
  const fxAdd = (k, secs) => { S.fx[k] = Math.max(now(), S.fx[k] || 0) + secs; };
  G.fxOn = fxOn; G.fxAdd = fxAdd;
  // jail cage
  const cage = new THREE.Group(); scene.add(cage); cage.visible = false;
  function buildCage() {
    cage.clear();
    const look = G.set('cage') || 'iron';
    const mat = new THREE.MeshStandardMaterial({ color: { iron: 0x3a3f46, gold: 0xe7b53b, ice: 0xbfe9ff, wood: 0x8a5a2b }[look], metalness: look === 'iron' || look === 'gold' ? 0.8 : 0, roughness: 0.4, transparent: look === 'ice', opacity: look === 'ice' ? 0.55 : 1 });
    const R = 1.25, H = 2.6;
    if (look === 'ice' || look === 'wood') {
      for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(2 * R, H, 0.12), mat); const a = (i * Math.PI) / 2; w.position.set(Math.sin(a) * R, H / 2, Math.cos(a) * R); w.rotation.y = a; if (look === 'wood') { w.scale.y = 0.3; for (let j = 0; j < 3; j++) { const p = w.clone(); p.position.y = 0.4 + j * 0.9; cage.add(p); } } else cage.add(w); }
    } else {
      const bar = new THREE.CylinderGeometry(0.045, 0.045, H, 8);
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const m = new THREE.Mesh(bar, mat); m.position.set(Math.sin(a) * R, H / 2, Math.cos(a) * R); cage.add(m); }
      for (const y of [0.05, H / 2, H]) { const r = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 8, 40), mat); r.rotation.x = Math.PI / 2; r.position.y = y; cage.add(r); }
    }
  }
  function jail(secs, user) {
    if (!S.jail) buildCage();
    S.jail = Math.max(0, S.jail) + secs; S.jailMax = S.jail; S.jailBy = user; cage.visible = true; cage.position.set(S.pos.x, S.groundY || 0, S.pos.z);
    const jc = $('#jailCard'); jc.style.display = G.set('jailCard') === false ? 'none' : 'block'; jc.querySelector('.by').textContent = `Locked up by ${user ? user.name : 'chat'}`;
  }
  // tornado
  let tornado = null;
  function makeTornado(color = 0xffffff) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(4 - i * 0.4, 0.6 + i * 0.1, 18, 24, 1, true), mat); c.position.y = 9; c.userData.spin = 2 + i; g.add(c); }
    const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: def.debrisColor || 0xffffff }), 60);
    g.add(bits); g.userData.bits = bits; return g;
  }
  // wheel
  const wheelQ = [];
  let wheelRun = null;
  function spinWheel(w, user) {
    if (!w || !w.cards || w.cards.length < 1) return;
    wheelQ.push({ w, user }); if (!wheelRun) nextWheel();
  }
  function nextWheel() {
    const it = wheelQ.shift(); if (!it) { wheelRun = null; $('#wheelBox').style.display = 'none'; return; }
    const { w, user } = it, n = w.cards.length, pick = Math.floor(Math.random() * n);
    const seg = (Math.PI * 2) / n, end = Math.PI * 2 * 6 + (Math.PI * 2 - (pick + 0.5) * seg) - Math.PI / 2;
    wheelRun = { w, user, pick, t: 0, dur: 4.2, end, n };
    $('#wheelBox').style.display = 'block'; $('#wheelBox .r').textContent = '';
  }
  const PAL = ['#ff4d6d', '#ffb703', '#3ddc97', '#4cc9f0', '#9b5de5', '#f15bb5', '#00bbf9', '#fee440'];
  function drawWheel(a) {
    const cv = $('#wheelBox canvas'), x = cv.getContext('2d'), { w, n } = wheelRun, R = 140, seg = (Math.PI * 2) / n;
    x.clearRect(0, 0, 300, 300); x.save(); x.translate(150, 150);
    for (let i = 0; i < n; i++) {
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, a + i * seg, a + (i + 1) * seg); x.fillStyle = PAL[i % PAL.length]; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke();
      x.save(); x.rotate(a + (i + 0.5) * seg); x.fillStyle = '#fff'; x.font = '15px "Luckiest Guy"'; x.textAlign = 'right'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 3; x.fillText((G.evDef(w.cards[i])?.n || '').toUpperCase().slice(0, 16), R - 10, 5); x.restore();
    }
    x.beginPath(); x.arc(0, 0, 18, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.restore();
    x.beginPath(); x.moveTo(150, 4); x.lineTo(138, 26); x.lineTo(162, 26); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#333'; x.stroke();
  }

  // ---------- reset / save ----------
  function startReset(kind, user, secs, gift) {
    if (S.shields > 0) { S.shields--; G.big('SHIELD!', '#5fd0ff', user, { verb: 'BLOCKED FOR', line: 'A saved shield stopped the reset' }); updateShields(); return; }
    if (S.reset) return;
    if (!secs) return doReset(kind);
    S.reset = { kind, t: secs, by: user };
    const sc = $('#saveCard'); sc.style.display = 'block';
    const saveMap = S.cfg.mappings.find((m) => m.ev === 'save' && m.on !== false && m.trig === 'gift');
    sc.querySelector('.ic').innerHTML = saveMap && saveMap._img ? `<img src="${esc(saveMap._img)}" referrerpolicy="no-referrer">` : '<svg viewBox="0 0 24 24" width="64" height="64"><path d="M12 2l8 3v6c0 5.5-3.4 9.5-8 11-4.6-1.5-8-5.5-8-11V5z" fill="#29b34a" stroke="#0e5a22" stroke-width="1.2"/><path d="M8 12l3 3 5-6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
    sc.querySelector('.by').innerHTML = `${av(user)}<span>${def.resetBy || 'RESET BY'} @${esc((user && user.name) || 'chat')}</span>`;
    if (def.onResetStart) def.onResetStart(G, kind, user);
  }
  function doReset(kind) {
    S.reset = null; $('#saveCard').style.display = 'none';
    if (def.onResetEnd) def.onResetEnd(G, false);
    if (kind === 'full') { if (def.onNewRun) def.onNewRun(G); startLevel(0); G.msg('Full reset! Back to level 1', 'r'); }
    else { startLevel(S.level); G.msg('Level reset!', 'r'); }
  }
  function save(user, gift) {
    if (S.reset) {
      S.reset = null; $('#saveCard').style.display = 'none';
      if (def.onResetEnd) def.onResetEnd(G, true, user);
      G.big(def.savedTitle || 'SAVED!', '#5fd0ff', user, { verb: 'SAVED BY', line: def.savedLine || '' });
    } else if (G.cust('shields') !== false) { S.shields++; updateShields(); G.pop('SHIELD +1', '#5fd0ff', user ? user.name.toUpperCase() : ''); }
  }
  function updateShields() { const el = $('#hTL .extra'); el.dataset.sh = S.shields; if (def.drawExtra) def.drawExtra(G); else el.innerHTML = S.shields ? `<span style="color:#5fd0ff">SAVES: ${S.shields}</span>` : ''; }
  G.updateShields = updateShields;

  // ---------- events ----------
  const COMMON = {
    jail: (n, o, u) => jail((o.duration || 10) * n, u),
    unjail: () => { if (S.jail > 0) { S.jail = 0.01; G.pop('FREE!', '#7dff8f'); } },
    lessjail: (n, o, u) => { if (S.jail > 0) { const j = (S.cfg.mappings.find((m) => m.ev === 'jail')?.opts?.duration) || 10; S.jail = Math.max(0.01, S.jail - j * n); } },
    save: (n, o, u, e) => save(u, e && e.gift),
    reset: (n, o, u) => startReset('level', u, o.countdown ?? G.set('saveTimer') ?? 60),
    fullreset: (n, o, u) => startReset('full', u, o.countdown ?? G.set('saveTimer') ?? 60),
    instreset: (n, o, u) => { if (S.shields > 0) return startReset('level', u, 0); doReset('level'); },
    instfull: (n, o, u) => { if (S.shields > 0) return startReset('full', u, 0); doReset('full'); },
    blind: (n, o, u) => { S.blind = Math.max(S.blind, 0) + (o.duration || 5) * n; S.blindBy = u; },
    blackout: (n, o) => fxAdd('blackout', (o.duration || 15) * n),
    quake: (n, o) => { fxAdd('quake', (o.duration || 6) * n); S.quakeI = o.intensity || 0.6; },
    tornado: (n, o) => { fxAdd('tornado', (o.duration || 10) * n); S.tornadoPull = o.pull || 4; if (!tornado) { tornado = makeTornado(def.tornadoColor); scene.add(tornado); const a = rand(0, 6.28); tornado.position.set(S.pos.x + Math.cos(a) * 9, S.groundY || 0, S.pos.z + Math.sin(a) * 9); } },
    teleport: () => { const p = def.randomSpot ? def.randomSpot(G) : null; if (p) { S.pos.copy(p); S.vel.set(0, 0, 0); } },
    ragdoll: (n, o) => { S.ragdoll = { t: 0, dur: o.duration || 2.5, side: Math.random() < 0.5 ? -1 : 1 }; },
    fling: (n, o) => { const s = o.strength || 1; const a = rand(0, 6.28); S.vel.set(Math.cos(a) * 7 * s, 11 * s, Math.sin(a) * 7 * s); S.onGround = false; },
    flingrag: (n, o) => { COMMON.fling(n, o); S.ragdoll = { t: -1.2, dur: 3, side: 1 }; },
    knockback: (n, o) => { const s = o.strength || 1; S.vel.x += Math.sin(S.yaw) * 10 * s; S.vel.z += Math.cos(S.yaw) * 10 * s; S.vel.y = 3; S.onGround = false; },
    slap: () => { S.slap = 1; S.yaw += rand(-0.6, 0.6); },
    lowgrav: (n, o) => fxAdd('lowgrav', (o.duration || 20) * n), highgrav: (n, o) => fxAdd('highgrav', (o.duration || 20) * n),
    speed: (n, o) => fxAdd('speed', (o.duration || 20) * n), jump: (n, o) => fxAdd('jump', (o.duration || 20) * n),
    slow: (n, o) => fxAdd('slow', (o.duration || 15) * n), reverse: (n, o) => fxAdd('reverse', (o.duration || 15) * n),
    giant: (n, o) => { fxAdd('giant', (o.duration || 20) * n); S.giantSize = o.size || 2; S.fx.tiny = 0; },
    tiny: (n, o) => { fxAdd('tiny', (o.duration || 20) * n); S.tinySize = o.size || 0.5; S.fx.giant = 0; },
    follows: () => { S.follows = !S.follows; const f = $('#hTL .fol'); f.style.display = 'block'; f.textContent = S.follows ? 'FOLLOWS ON' : 'FOLLOWS OFF'; f.classList.toggle('off', !S.follows); },
    mystery: (n, o, u, e) => { const pool = S.cfg.mappings.filter((m) => m.on !== false && m.ev && m.ev !== 'mystery').map((m) => m.ev); const list = pool.length ? pool : DATA.events.filter((x) => x.k !== 'mystery' && !/custom/.test(x.k)).map((x) => x.k); const k = list[Math.floor(Math.random() * list.length)]; G.pop('MYSTERY!', '#b59cff', u ? u.name.toUpperCase() : ''); setTimeout(() => runEvent(k, {}, n, u, e), 700); },
  };
  const LABEL = { blackout: ['BLACKOUT!', '#ff5a5a'], quake: ['EARTHQUAKE!', '#ff5a5a'], tornado: [def.tornadoName || 'TORNADO!', '#ff5a5a'], teleport: ['TELEPORT!', '#b59cff'], ragdoll: ['RAGDOLL!', '#ff5a5a'], fling: ['FLING!', '#ff5a5a'], flingrag: ['FLING!', '#ff5a5a'], knockback: ['KNOCKBACK!', '#ff5a5a'], slap: ['SLAP!', '#ff5a5a'], lowgrav: ['LOW GRAVITY!', '#7dff8f'], highgrav: ['HIGH GRAVITY!', '#ff5a5a'], speed: ['SUPER SPEED!', '#7dff8f'], jump: ['SUPER JUMP!', '#7dff8f'], slow: ['SLOW WALK!', '#ff5a5a'], reverse: ['REVERSED!', '#ff5a5a'], giant: ['GIANT!', '#7dff8f'], tiny: ['TINY!', '#ff5a5a'] };
  function runEvent(key, opts, n, user, e) {
    if (S.state !== 'play' && S.state !== 'paused') return;
    const ev = G.evDef(key); if (!ev) return;
    const o = { ...Object.fromEntries((ev.opts || []).map((x) => [x.k, x.def])), ...(opts || {}) };
    n = Math.max(1, Math.min(50, n || 1));
    if (def.events && def.events[key]) return def.events[key](G, n, o, user, e);
    if (ev.amount || /_custom$/.test(key)) { const amt = (ev.amount || o.amount || 0) * n; const remove = ev.cat === 'help'; G.changeAmount(remove ? -amt : amt, user); return; }
    if (COMMON[key]) { COMMON[key](n, o, user, e); const l = LABEL[key]; if (l) G.pop(l[0], l[1], user ? user.name.toUpperCase() : ''); return; }
  }
  G.runEvent = runEvent;
  function fire(m, user, count, e) {
    const spread = +G.set('spread') || 0;
    if (m.gift && e && e.gift) m._img = e.gift.image;
    if (spread > 0 && count > 1 && /_\d+$|_custom$/.test(m.ev)) { for (let i = 0; i < count; i++) setTimeout(() => runEvent(m.ev, m.opts, 1, user, e), (i * spread * 1000) / count); }
    else runEvent(m.ev, m.opts, count, user, e);
  }
  const likeAcc = {};
  function onLive(type, e) {
    for (const m of S.cfg.mappings) {
      if (m.on === false || !m.ev) continue;
      if (m.trig === 'gift' && type === 'gift' && (m.gift || '').toLowerCase() === (e.gift.name || '').toLowerCase()) fire(m, e.user, e.count || 1, e);
      if (m.trig === type && (type === 'follow' || type === 'share' || type === 'subscribe')) { if (type === 'follow' && !S.follows) continue; fire(m, e.user, 1, e); }
      if (m.trig === 'like' && type === 'like') { likeAcc[m.id] = (likeAcc[m.id] || 0) + (e.count || 1); const every = m.likes || 100; while (likeAcc[m.id] >= every) { likeAcc[m.id] -= every; fire(m, e.user, 1, e); } }
    }
    for (const w of S.cfg.wheels) {
      if (w.on === false) continue; const a = w.act || {};
      if ((type === 'follow' && a.follow && S.follows) || (type === 'share' && a.share) || (type === 'subscribe' && a.subscribe)) spinWheel(w, e.user);
      if (type === 'gift' && (a.gifts || []).some((x) => x.toLowerCase() === (e.gift.name || '').toLowerCase())) spinWheel(w, e.user);
      if (type === 'like' && a.like) { const k = 'w' + w.id; likeAcc[k] = (likeAcc[k] || 0) + (e.count || 1); while (likeAcc[k] >= (a.likes || 100)) { likeAcc[k] -= a.likes || 100; spinWheel(w, e.user); } }
    }
  }
  for (const t of ['gift', 'follow', 'share', 'subscribe', 'like']) CO.on(t, (e) => onLive(t, e));
  CO.on('gametest', (m) => {
    if (m.game !== def.id) return;
    if (S.state === 'menu') { startRun(); }
    const u = m.user || { name: 'test' };
    if (m.wheel) return spinWheel(S.cfg.wheels.find((w) => w.id === m.wheel), u);
    runEvent(m.event, m.opts, m.count || 1, u, { gift: m.gift || {} });
  });

  // ---------- confetti ----------
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: false }), 300);
  conf.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(900), 3); conf.visible = false; scene.add(conf);
  const confP = Array.from({ length: 300 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), s: rand(2, 6) }));
  let confT = 0;
  G.confetti = () => { conf.visible = true; confT = 6; const c = new THREE.Color(); confP.forEach((q, i) => { q.p.set(S.pos.x + rand(-6, 6), S.pos.y + rand(3, 9), S.pos.z + rand(-6, 6)); q.v.set(rand(-1, 1), rand(-1.5, -0.5), rand(-1, 1)); c.setHSL(Math.random(), 0.9, 0.6); conf.setColorAt(i, c); }); conf.instanceColor.needsUpdate = true; };
  const dummy = new THREE.Object3D();

  // ---------- main loop ----------
  const clock = new THREE.Timer();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  function loop() {
    requestAnimationFrame(loop);
    clock.update(); const dt = Math.min(0.05, clock.getDelta()), t = now();
    const playing = S.state === 'play';
    if (playing) {
      // timers
      if (S.jail > 0) { S.jail -= dt; const s = Math.max(0, Math.ceil(S.jail)); $('#jailCard .n').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (S.jail <= 0) { S.jail = 0; cage.visible = false; $('#jailCard').style.display = 'none'; G.pop('FREE!', '#7dff8f'); } }
      if (S.blind > 0) { S.blind -= dt; $('#blind').style.display = 'block'; const bt = $('#blindTxt'); bt.style.display = 'block'; bt.querySelector('.n').textContent = `0:${String(Math.max(0, Math.ceil(S.blind))).padStart(2, '0')}`; bt.querySelector('.by').textContent = `BY ${(S.blindBy && S.blindBy.name || 'chat').toUpperCase()}`; if (S.blind <= 0) { $('#blind').style.display = 'none'; bt.style.display = 'none'; } }
      if (S.reset) {
        S.reset.t -= dt; const s = Math.max(0, Math.ceil(S.reset.t));
        $('#saveCard .cd').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
        if (S.reset.t <= 0) { const extra = G.cust('delayComp') ? (G.cust('delaySecs') ?? 10) : 0; if (S.reset.t <= -extra) doReset(S.reset.kind); else $('#saveCard .cd').textContent = 'AWAITING FINAL RESCUE...'; }
      }
      if (S.endTimer > 0) { S.endTimer -= dt; $('#hCenter .n').textContent = Math.max(0, Math.ceil(S.endTimer)); if (S.endTimer <= 0) { $('#hCenter').style.display = 'none'; G.nextLevel(); } }
      // movement
      const walkMul = { slower: 0.7, normal: 1, faster: 1.4 }[G.cust('walk')] || 1;
      let sp = (keys.ShiftLeft || keys.ShiftRight ? 7.5 : 4.4) * walkMul * (def.speedMul || 1);
      if (fxOn('speed')) sp *= 1.9; if (fxOn('slow')) sp *= 0.3; if (fxOn('highgrav')) sp *= 0.7;
      const rev = fxOn('reverse') ? -1 : 1;
      let mx = ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) * rev, mz = ((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)) * rev;
      const canMove = S.jail <= 0 && !S.ragdoll && !(def.lockMove && def.lockMove(G));
      if (!canMove) { mx = 0; mz = 0; }
      fwd.set(-Math.sin(S.yaw), 0, -Math.cos(S.yaw)); right.set(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
      const len = Math.hypot(mx, mz) || 1;
      const tx = (fwd.x * mz + right.x * mx) / len * sp, tz = (fwd.z * mz + right.z * mx) / len * sp;
      const k = S.onGround ? 12 : 2;
      S.vel.x += (tx - S.vel.x) * Math.min(1, k * dt); S.vel.z += (tz - S.vel.z) * Math.min(1, k * dt);
      const grav = fxOn('lowgrav') ? 7 : fxOn('highgrav') ? 30 : 20;
      if (keys.Space && S.onGround && canMove) { S.vel.y = fxOn('jump') ? 16 : fxOn('lowgrav') ? 8 : fxOn('highgrav') ? 4 : 6.5; S.onGround = false; }
      if (!(def.customMove && def.customMove(G, dt))) {
        S.vel.y -= grav * dt;
        if (fxOn('tornado') && tornado) { const dx = tornado.position.x - S.pos.x, dz = tornado.position.z - S.pos.z, d = Math.hypot(dx, dz) || 1; const pull = S.tornadoPull || 4; S.vel.x += (dx / d * pull * 0.6 + (-dz / d) * pull) * dt * 3; S.vel.z += (dz / d * pull * 0.6 + (dx / d) * pull) * dt * 3; }
        S.pos.addScaledVector(S.vel, dt);
        const gy = def.groundAt ? def.groundAt(G, S.pos.x, S.pos.z) : 0; S.groundY = gy;
        if (S.pos.y <= gy) { S.pos.y = gy; S.vel.y = 0; S.onGround = true; } else S.onGround = S.pos.y - gy < 0.02;
        if (def.bounds) { const b = def.bounds(G); S.pos.x = clamp(S.pos.x, b[0], b[1]); S.pos.z = clamp(S.pos.z, b[2], b[3]); }
      }
      // work
      S.working = (mouseDown || keys.KeyF) && S.jail <= 0 && !S.ragdoll && S.endTimer <= 0 && !(def.lockWork && def.lockWork(G));
      S.toolScale = fxOn('giant') ? S.giantSize || 2 : fxOn('tiny') ? S.tinySize || 0.5 : 1;
    }
    if (def.update) def.update(G, playing ? dt : 0, t);
    // camera
    const eye = def.eyeHeight || 1.65;
    let bob = 0; if (prefs.bob && S.onGround && playing) { const v = Math.hypot(S.vel.x, S.vel.z); bob = Math.sin(t * 9) * 0.04 * Math.min(1, v / 4); }
    camera.position.set(S.pos.x, S.pos.y + eye + bob, S.pos.z);
    let roll = 0, pitchAdd = 0, eyeDrop = 0;
    if (S.ragdoll) { S.ragdoll.t += dt; const r = S.ragdoll, f = r.t < 0 ? 0 : r.t < 0.4 ? r.t / 0.4 : r.t > r.dur - 0.5 ? Math.max(0, (r.dur - r.t) / 0.5) : 1; roll = f * 1.35 * r.side; eyeDrop = f * (eye - 0.25); pitchAdd = f * 0.25; if (r.t > r.dur) S.ragdoll = null; }
    if (S.slap) { S.slap = Math.max(0, S.slap - dt * 2.5); roll += Math.sin(S.slap * 12) * 0.25 * S.slap; }
    camera.position.y -= eyeDrop; roll += S.extraRoll || 0;
    if (fxOn('quake') && playing) { const q = (S.quakeI || 0.6) * 0.12; camera.position.x += rand(-q, q); camera.position.y += rand(-q, q) * 0.6; roll += rand(-0.03, 0.03) * (S.quakeI || 0.6); }
    camera.rotation.set(0, 0, 0, 'YXZ'); camera.rotation.order = 'YXZ'; camera.rotation.y = S.yaw; camera.rotation.x = S.pitch + pitchAdd; camera.rotation.z = roll;
    if (S.jail > 0) cage.position.set(S.pos.x, S.groundY || 0, S.pos.z);
    // tornado anim
    if (tornado) { const on = fxOn('tornado'); tornado.children.forEach((c) => { if (c.userData.spin) c.rotation.y += c.userData.spin * dt; }); const b = tornado.userData.bits; for (let i = 0; i < 60; i++) { const a = t * (2 + (i % 5)) + i, r = 1 + (i % 7) * 0.5, y = (i * 0.3) % 16; dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dummy.rotation.set(a, a * 0.7, 0); dummy.updateMatrix(); b.setMatrixAt(i, dummy.matrix); } b.instanceMatrix.needsUpdate = true; tornado.position.x += Math.sin(t * 0.7) * dt * 2; tornado.position.z += Math.cos(t * 0.5) * dt * 2; if (!on) { scene.remove(tornado); tornado = null; } }
    // blackout / sun follow
    const dark = fxOn('blackout') ? 0.12 : 1; hemi.intensity += ((def.hemiI ?? 1.1) * dark - hemi.intensity) * Math.min(1, dt * 3); sun.intensity += ((def.sunI ?? 2.2) * dark - sun.intensity) * Math.min(1, dt * 3);
    sun.position.set(S.pos.x + 30, S.pos.y + 60, S.pos.z + 20); sun.target.position.set(S.pos.x, S.pos.y, S.pos.z);
    // confetti
    if (confT > 0) { confT -= dt; confP.forEach((q, i) => { q.p.addScaledVector(q.v, dt); q.r.x += dt * q.s; q.r.y += dt * q.s * 0.7; dummy.position.copy(q.p); dummy.rotation.copy(q.r); dummy.updateMatrix(); conf.setMatrixAt(i, dummy.matrix); }); conf.instanceMatrix.needsUpdate = true; if (confT <= 0) conf.visible = false; }
    // wheel
    if (wheelRun) { const w = wheelRun; w.t += dt; const f = Math.min(1, w.t / w.dur), e = 1 - Math.pow(1 - f, 3); drawWheel(e * w.end); if (f >= 1 && !w.done) { w.done = true; const k = w.w.cards[w.pick]; $('#wheelBox .r').textContent = (G.evDef(k)?.n || '').toUpperCase(); runEvent(k, {}, 1, w.user); setTimeout(nextWheel, 2200); } }
    drawCounter();
    // level done
    if (playing && S.endTimer <= 0 && S.left <= 0.5 && S.state === 'play' && !S.reset) levelDone();
    renderer.render(scene, camera);
  }

  // ---------- boot ----------
  G.start = () => {
    applyPrefs();
    if (def.init) def.init(G);
    startLevel(0); S.state = 'menu'; show('menuMain');
    if (def.menuCam) def.menuCam(G);
    loop();
  };
  return G;
}

// ---------- shared helpers for building worlds ----------
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.85, metalness: o.m ?? 0, ...o.x });
export function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; }
export function noise2(x, y) { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); }
export function smoothNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = noise2(xi, yi), b = noise2(xi + 1, yi), c = noise2(xi, yi + 1), d = noise2(xi + 1, yi + 1);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
