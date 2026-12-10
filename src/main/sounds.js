// Sound Alerts: search myinstants.com, keep picked sounds on this PC, global key shortcuts.
const fs = require('fs');
const path = require('path');
const { net, globalShortcut } = require('electron');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const API = 'https://www.myinstants.com/api/v1/instants/';

function create({ dir, onKey }) {
  fs.mkdirSync(dir, { recursive: true });

  async function search(query = '', page = 1) {
    const u = new URL(API);
    u.searchParams.set('format', 'json');
    if (query) u.searchParams.set('name', query);
    if (page > 1) u.searchParams.set('page', String(page));
    const res = await net.fetch(u.toString(), { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`myinstants.com answered ${res.status}`);
    const j = await res.json();
    const results = (j.results || [])
      .filter((r) => r && r.sound)
      .map((r) => ({ name: String(r.name || 'Sound').trim(), url: String(r.sound), slug: String(r.slug || ''), color: r.color ? '#' + String(r.color).replace('#', '') : '' }));
    return { results, more: !!j.next, count: j.count || results.length };
  }

  // Save the mp3 next to the app so it still plays if the site is slow or down.
  async function download(url, name) {
    if (!/^https:\/\/(www\.)?myinstants\.com\//i.test(url)) throw new Error('Only myinstants.com sounds can be downloaded');
    const base = (path.basename(new URL(url).pathname) || 'sound.mp3').replace(/[^\w.\-]+/g, '_');
    const file = path.join(dir, base.endsWith('.mp3') ? base : base + '.mp3');
    if (!fs.existsSync(file)) {
      const res = await net.fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://www.myinstants.com/' } });
      if (!res.ok) throw new Error(`Couldn't download the sound (${res.status})`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 200) throw new Error('The sound file was empty');
      fs.writeFileSync(file, buf);
    }
    return { file, name };
  }

  // Global keyboard shortcuts (work even when CreatorOne isn't focused, e.g. while in TikTok LIVE Studio)
  let registered = [];
  function setShortcuts(list = []) {
    for (const a of registered) { try { globalShortcut.unregister(a); } catch {} }
    registered = [];
    const failed = [];
    const byKey = {};
    for (const { id, key } of list) if (key) (byKey[key] = byKey[key] || []).push(id);
    for (const [key, ids] of Object.entries(byKey)) {
      try {
        const ok = globalShortcut.register(key, () => onKey(ids[Math.floor(Math.random() * ids.length)]));
        if (ok) registered.push(key); else failed.push(key);
      } catch { failed.push(key); }
    }
    return { failed };
  }

  return { search, download, setShortcuts };
}

module.exports = { create };
