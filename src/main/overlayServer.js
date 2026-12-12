// Local web server for stream overlays (add the URLs as a Link/Browser source in TikTok LIVE Studio or OBS).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const DIR = path.join(__dirname, '..', 'overlays');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };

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
