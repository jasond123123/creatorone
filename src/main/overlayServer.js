// Local web server for stream overlays (add the URLs as a Link/Browser source in TikTok LIVE Studio or OBS).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const DIR = path.join(__dirname, '..', 'overlays');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };

// Only pictures from TikTok's image servers and the gift catalogue site are passed through.
const IMG_HOSTS = /(^|\.)(tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com|tiktokv\.com|byteimg\.com|ibyteimg\.com|muscdn\.com|streamtoearn\.io)$/i;
const imgCache = new Map(); // url -> { type, body }
async function proxyImage(u, res) {
  let target;
  try { target = new URL(u); } catch { res.writeHead(400); return res.end(); }
  if (target.protocol !== 'https:' || !IMG_HOSTS.test(target.hostname)) { res.writeHead(403); return res.end(); }
  const send = (c) => { res.writeHead(200, { 'Content-Type': c.type, 'Cache-Control': 'max-age=86400' }); res.end(c.body); };
  if (imgCache.has(target.href)) return send(imgCache.get(target.href));
  try {
    const r = await fetch(target.href, { signal: AbortSignal.timeout(8000) });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) { res.writeHead(502); return res.end(); }
    const body = Buffer.from(await r.arrayBuffer());
    if (body.length > 5e6) { res.writeHead(413); return res.end(); }
    const c = { type, body };
    imgCache.set(target.href, c);
    if (imgCache.size > 300) imgCache.delete(imgCache.keys().next().value);
    send(c);
  } catch { res.writeHead(502); res.end(); }
}

function start({ port, session, getExtra, getGifts, findModel }) {
  const server = http.createServer((req, res) => {
    // Hosted overlay pages (https://...github.io) read from this local server.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/gifts.json') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(getGifts ? getGifts() : { gifts: [] }));
    }
    // Gift pictures passed through this server so the overlays may read their colours
    // (TikTok's servers don't allow pages to read the pixels directly).
    if (url.pathname === '/img') return proxyImage(url.searchParams.get('u'), res);
    let p = url.pathname.replace(/^\/+/, '') || 'index.html';
    if (p.startsWith('overlay/')) p = p.slice(8);
    if (!path.extname(p)) p += '.html';
    // installed game packs (3D models for the LIVE games)
    if (p.startsWith('games/models/') && findModel) {
      const f = findModel(decodeURIComponent(p.slice('games/models/'.length)));
      if (!f) { res.writeHead(404); return res.end('Game not installed'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      return fs.createReadStream(f).pipe(res);
    }
    const full = path.normalize(path.join(DIR, p));
    if (!full.startsWith(DIR)) { res.writeHead(403); return res.end(); }
    fs.readFile(full, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });

  const wss = new WebSocketServer({ server, path: '/ws' });
  const send = (ws, msg) => { try { ws.send(JSON.stringify(msg)); } catch {} };
  const broadcast = (msg) => { for (const ws of wss.clients) send(ws, msg); };

  wss.on('connection', (ws) => {
    send(ws, { type: 'snapshot', stats: session.snapshot(), leaderboard: session.leaderboard(), tops: session.tops, giftCounts: session.giftCounts, ...(getExtra ? getExtra() : {}) });
  });

  session.on('event', (e) => broadcast({ type: 'event', event: e }));
  session.on('stats', (s) => broadcast({ type: 'stats', stats: s }));
  session.on('leaderboard', (l) => broadcast({ type: 'leaderboard', leaderboard: l }));
  session.on('tops', (t) => broadcast({ type: 'tops', tops: t }));
  session.on('giftcounts', (c) => broadcast({ type: 'giftcounts', giftCounts: c }));

  return new Promise((resolve) => {
    server.on('error', (e) => {
      console.error('Overlay server error:', e.message);
      resolve({ ok: false, error: e.message, broadcast });
    });
    server.listen(port, '127.0.0.1', () => resolve({ ok: true, port, broadcast }));
  });
}

module.exports = { start };
