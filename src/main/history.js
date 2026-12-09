// Past LIVEs: one record per stream CreatorOne was connected to.
// Saved in history.json (newest first, last 300 streams). Test-button events are ignored.
const crypto = require('crypto');
const store = require('./store');

const MAX = 300;
const MIN_SECONDS = 60; // ignore connections shorter than a minute

let list = null;
let cur = null; // stream in progress
let gifters = new Map();
let onChange = () => {};

function load() {
  if (list) return;
  list = store.readJson('history.json', []);
  if (!Array.isArray(list)) list = [];
  // A stream left open by a crash or power cut: close it at its last save.
  const open = list.find((s) => s.open);
  if (open) { delete open.open; if (open.seconds < MIN_SECONDS) list = list.filter((s) => s !== open); }
}

function save() {
  try { store.writeJson('history.json', list.slice(0, MAX)); } catch {}
}

function topGifters(n = 5) {
  return [...gifters.values()].sort((a, b) => b.coins - a.coins).slice(0, n);
}

function snapshot() {
  if (!cur) return;
  cur.endedAt = Date.now();
  cur.seconds = Math.round((cur.endedAt - cur.startedAt) / 1000);
  cur.topGifters = topGifters();
}

function start(session, info = {}) {
  load();
  finish();
  gifters = new Map();
  cur = {
    id: crypto.randomUUID(), open: true, username: session.username, title: info.title || '',
    startedAt: Date.now(), endedAt: Date.now(), seconds: 0,
    coins: 0, gifts: 0, follows: 0, shares: 0, comments: 0, likes: 0, peakViewers: 0, topGifters: [],
  };
  list.unshift(cur);
}

function finish() {
  if (!cur) return;
  snapshot();
  delete cur.open;
  if (cur.seconds < MIN_SECONDS) list = list.filter((s) => s !== cur);
  cur = null;
  save();
  onChange(get());
}

function attach(session, notify) {
  load();
  onChange = notify;

  session.on('status', (s) => {
    if (s.status === 'connected') start(session, s);
    else if (s.status === 'disconnected') finish();
  });

  session.on('stats', (st) => {
    if (!cur) return;
    if (st.viewers > cur.peakViewers) cur.peakViewers = st.viewers;
    if (st.likes > cur.likes) cur.likes = st.likes;
  });

  session.on('event', (e) => {
    if (!cur || e.test) return;
    if (e.type === 'gift') {
      cur.coins += e.coins || 0;
      cur.gifts += e.count || 1;
      const g = gifters.get(e.user.id) || { name: e.user.name, avatar: e.user.avatar || '', coins: 0 };
      g.coins += e.coins || 0;
      gifters.set(e.user.id, g);
    }
    if (e.type === 'follow') cur.follows++;
    if (e.type === 'share') cur.shares++;
    if (e.type === 'chat') cur.comments++;
  });

  // Save the stream in progress every 30s so a crash doesn't lose it.
  setInterval(() => { if (cur) { snapshot(); save(); } }, 30000).unref?.();
}

function get() {
  load();
  return list.filter((s) => !s.open).slice(0, MAX);
}

function remove(id) {
  load();
  list = list.filter((s) => s.id !== id || s.open);
  save();
  return get();
}

module.exports = { attach, get, remove, finish };
