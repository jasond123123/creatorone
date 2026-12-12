// Game packs: each LIVE game's 3D content (Blender maps, models, textures) is downloaded on demand,
// like PlayShift's "Install" button. Packs live in a GitHub release (tag "game-packs") as <id>.c1pack
// plus a packs.json manifest, and install into <userData>/games/<id>/.
//
// .c1pack format: "C1PK" | uint32 LE header length | JSON header {version, files:[{n, s}]} | file bytes in order.
const { app, net } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const OWNER = 'jasond123123', REPO = 'creatorone', TAG = 'game-packs';
const BASE = `https://github.com/${OWNER}/${REPO}/releases/download/${TAG}`;
const BUNDLED = path.join(__dirname, '..', 'overlays', 'games', 'models'); // only present in development copies
const root = () => path.join(app.getPath('userData'), 'games');
const safeId = (id) => /^[a-z0-9-]+$/.test(id || '');

let manifest = null, manifestAt = 0;
const busy = new Map(); // id -> {got, total}

async function getManifest(force) {
  if (manifest && !force && Date.now() - manifestAt < 10 * 60 * 1000) return manifest;
  try {
    const r = await net.fetch(`${BASE}/packs.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    manifest = await r.json(); manifestAt = Date.now();
  } catch (e) { if (!manifest) manifest = { packs: {}, error: e.message }; }
  return manifest;
}

function installedInfo(id) {
  try { return JSON.parse(fs.readFileSync(path.join(root(), id, 'pack.json'), 'utf8')); } catch { return null; }
}
const devMode = () => !app.isPackaged && fs.existsSync(BUNDLED);

async function status() {
  const m = await getManifest();
  const out = {};
  for (const [id, p] of Object.entries(m.packs || {})) {
    const inst = installedInfo(id);
    out[id] = { available: true, size: p.size, version: p.version, installed: !!inst, installedVersion: inst && inst.version, update: !!inst && inst.version !== p.version, busy: busy.get(id) || null };
  }
  // packs installed earlier that are no longer listed still count as installed
  try { for (const id of fs.readdirSync(root())) if (!out[id] && installedInfo(id)) out[id] = { available: false, installed: true, installedVersion: installedInfo(id).version }; } catch {}
  return { packs: out, dev: devMode(), error: m.error || null };
}
const isInstalled = (id) => devMode() || !!installedInfo(id);

async function install(id, onProgress) {
  if (!safeId(id)) throw new Error('Bad game id');
  if (busy.has(id)) throw new Error('Already installing');
  const m = await getManifest(true), p = (m.packs || {})[id];
  if (!p) throw new Error('This game is not available to install yet');
  busy.set(id, { got: 0, total: p.size });
  const tmpFile = path.join(root(), `${id}.download`), tmpDir = path.join(root(), `${id}.new`), dest = path.join(root(), id);
  try {
    fs.mkdirSync(root(), { recursive: true });
    const r = await net.fetch(`${BASE}/${p.file || id + '.c1pack'}`);
    if (!r.ok) throw new Error(`Download failed (HTTP ${r.status})`);
    const total = +r.headers.get('content-length') || p.size || 0;
    const out = fs.createWriteStream(tmpFile), hash = crypto.createHash('sha256');
    const reader = r.body.getReader(); let got = 0, last = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      const buf = Buffer.from(value); hash.update(buf); got += buf.length;
      if (!out.write(buf)) await new Promise((res) => out.once('drain', res));
      busy.set(id, { got, total });
      if (Date.now() - last > 120) { last = Date.now(); onProgress && onProgress({ id, got, total }); }
    }
    await new Promise((res, rej) => out.end((e) => (e ? rej(e) : res())));
    if (p.sha256 && hash.digest('hex') !== p.sha256) throw new Error('The download was damaged, please try again');
    unpack(tmpFile, tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'pack.json'), JSON.stringify({ id, version: p.version, installedAt: Date.now() }));
    fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(tmpDir, dest);
    onProgress && onProgress({ id, got: total, total, done: true });
    return true;
  } finally {
    busy.delete(id);
    fs.rmSync(tmpFile, { force: true }); fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function unpack(file, dir) {
  const fd = fs.openSync(file, 'r');
  try {
    const head = Buffer.alloc(8); fs.readSync(fd, head, 0, 8, 0);
    if (head.toString('ascii', 0, 4) !== 'C1PK') throw new Error('Not a CreatorOne game pack');
    const hl = head.readUInt32LE(4), hb = Buffer.alloc(hl); fs.readSync(fd, hb, 0, hl, 8);
    const header = JSON.parse(hb.toString('utf8'));
    let pos = 8 + hl;
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    for (const f of header.files) {
      const target = path.normalize(path.join(dir, f.n));
      if (!target.startsWith(dir + path.sep)) throw new Error('Bad file in pack');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const buf = Buffer.alloc(f.s); fs.readSync(fd, buf, 0, f.s, pos); pos += f.s;
      fs.writeFileSync(target, buf);
    }
  } finally { fs.closeSync(fd); }
}

function uninstall(id) {
  if (!safeId(id)) return false;
  fs.rmSync(path.join(root(), id), { recursive: true, force: true });
  return true;
}

// The game pages ask for models/<name>; look in every installed pack, then the development copy.
function findModel(rel) {
  const clean = path.normalize(rel).replace(/^([/\\])+/, '');
  if (clean.startsWith('..')) return null;
  try {
    for (const id of fs.readdirSync(root())) {
      const f = path.join(root(), id, clean);
      if (f.startsWith(path.join(root(), id) + path.sep) && fs.existsSync(f)) return f;
    }
  } catch {}
  const d = path.join(BUNDLED, clean);
  return d.startsWith(BUNDLED + path.sep) && fs.existsSync(d) ? d : null;
}

module.exports = { status, install, uninstall, isInstalled, findModel, getManifest };
