// Builds one .c1pack per LIVE game from src/overlays/games/models + a packs.json manifest.
// Usage: node tools/build-packs.js <outDir>
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const MODELS = path.join(__dirname, '..', 'src', 'overlays', 'games', 'models');
const GAMES = path.join(__dirname, '..', 'src', 'overlays', 'games');
const out = process.argv[2] || path.join(__dirname, '..', 'dist-packs'); fs.mkdirSync(out, { recursive: true });
const PREFIX = { 'clear-snow': ['map_snow_', 'pusher_', 'tex/snowfield'], 'cut-grass': ['map_grass_', 'trimmer_'], 'clean-skyscraper': ['map_sky_', 'tool_', 'tex/dirtmask'], 'vacuum-marshmallows': ['map_marsh_', 'vac_'], 'drain-volcano': ['map_volcano_', 'cannon_'], 'drink-water': ['map_island_', 'straw_', 'kraken', 'tex/sky_', 'tex/straw_stripes', 'tex/k'] };
const all = (d, base = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(path.join(d, e.name), base + e.name + '/') : [base + e.name]));
const files = all(MODELS);
function glbAssets(file) { // asset names referenced by map empties (glTF extras)
  const d = fs.readFileSync(path.join(MODELS, file)); const l = d.readUInt32LE(12); const j = JSON.parse(d.slice(20, 20 + l).toString());
  return (j.nodes || []).map((n) => n.extras && n.extras.asset).filter(Boolean).map((a) => `asset_${a}.glb`);
}
const manifest = { packs: {}, built: new Date().toISOString() };
for (const [id, pre] of Object.entries(PREFIX)) {
  const set = new Set(files.filter((f) => pre.some((p) => f.startsWith(p))));
  for (const f of [...set]) if (f.startsWith('map_')) glbAssets(f).forEach((a) => set.add(a));
  const html = fs.readFileSync(path.join(GAMES, id + '.html'), 'utf8');
  for (const m of html.matchAll(/['"`](asset_[a-z0-9_]+)['"`]/g)) set.add(m[1] + '.glb');
  for (const m of html.matchAll(/loadModel\('([a-z0-9_]+)'/g)) set.add(m[1] + '.glb');
  const list = [...set].filter((f) => fs.existsSync(path.join(MODELS, f))).sort();
  const missing = [...set].filter((f) => !fs.existsSync(path.join(MODELS, f)));
  const header = Buffer.from(JSON.stringify({ id, files: list.map((n) => ({ n, s: fs.statSync(path.join(MODELS, n)).size })) }));
  const head = Buffer.alloc(8); head.write('C1PK', 0, 'ascii'); head.writeUInt32LE(header.length, 4);
  const parts = [head, header, ...list.map((n) => fs.readFileSync(path.join(MODELS, n)))];
  const buf = Buffer.concat(parts), sha = crypto.createHash('sha256').update(buf).digest('hex');
  fs.writeFileSync(path.join(out, id + '.c1pack'), buf);
  manifest.packs[id] = { file: id + '.c1pack', size: buf.length, sha256: sha, version: sha.slice(0, 12), files: list.length };
  console.log(id, list.length, 'files', (buf.length / 1048576).toFixed(1) + ' MB', missing.length ? 'MISSING ' + missing.join(',') : '');
}
fs.writeFileSync(path.join(out, 'packs.json'), JSON.stringify(manifest, null, 2));
