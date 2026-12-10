// Coin Jar: every gift drops into the jar. Keeps its contents (and total) until reset.
// Test-button gifts are included so the overlay can be tried out.
const store = require('./store');

const MAX_ITEMS = 170;   // pieces kept in the jar
const MAX_PER_GIFT = 12; // a 99x Rose combo drops 12 roses, not 99

let jar = null;
let onChange = () => {};

function load() {
  if (jar) return;
  jar = store.readJson('jar.json', null) || { total: 0, items: [], gifters: {} };
  jar.items = jar.items || [];
  jar.gifters = jar.gifters || {};
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { store.writeJson('jar.json', jar); } catch {} }, 2000);
}

function top() {
  let best = null;
  for (const [id, g] of Object.entries(jar.gifters)) if (!best || g.coins > best.coins) best = { id, ...g };
  return best;
}

function leaders(n = 10) {
  return Object.entries(jar.gifters).map(([id, g]) => ({ id, ...g })).sort((a, b) => b.coins - a.coins).slice(0, n);
}

function snapshot() {
  load();
  return { total: jar.total, items: jar.items, top: top(), leaders: leaders() };
}

function add(e) {
  load();
  const n = Math.max(1, Math.min(MAX_PER_GIFT, e.count || 1));
  const each = e.gift?.diamonds || 1;
  const added = [];
  for (let i = 0; i < n; i++) {
    const item = { img: e.gift?.image || '', c: each, n: e.gift?.name || 'Gift' };
    jar.items.push(item);
    added.push(item);
  }
  if (jar.items.length > MAX_ITEMS) jar.items.splice(0, jar.items.length - MAX_ITEMS);
  jar.total += e.coins || 0;
  const g = jar.gifters[e.user.id] || { name: e.user.name, avatar: e.user.avatar || '', coins: 0 };
  g.name = e.user.name; if (e.user.avatar) g.avatar = e.user.avatar;
  g.coins += e.coins || 0;
  jar.gifters[e.user.id] = g;
  save();
  onChange({ type: 'jar-add', items: added, total: jar.total, top: top(), leaders: leaders(),
    by: { name: e.user.name, avatar: e.user.avatar || '', gift: e.gift?.name || 'Gift', img: e.gift?.image || '', count: e.count || 1, coins: e.coins || 0 } });
}

function reset() {
  load();
  jar = { total: 0, items: [], gifters: {} };
  save();
  onChange({ type: 'jar-reset', total: 0, items: [], top: null, leaders: [] });
  return snapshot();
}

function attach(session, notify) {
  load();
  onChange = notify;
  session.on('event', (e) => { if (e.type === 'gift') add(e); });
}

module.exports = { attach, snapshot, reset };
