// TikTok gift catalogue, downloaded from streamtoearn.io/gifts and cached for 24 hours.
const fs = require('fs');
const path = require('path');
const { app, net } = require('electron');

const SOURCE = 'https://streamtoearn.io/gifts';
const MAX_AGE = 24 * 60 * 60 * 1000;
let catalog = { fetchedAt: 0, gifts: [] };
let byKey = new Map();
let byName = new Map();
let loading = null;

const cacheFile = () => path.join(app.getPath('userData'), 'gifts.json');

const decode = (s) => String(s)
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/\s+/g, ' ').trim();

function index() {
  byKey = new Map();
  byName = new Map();
  for (const g of catalog.gifts) {
    const n = g.name.toLowerCase();
    byKey.set(n + '|' + g.coins, g);
    const prev = byName.get(n);
    if (!prev || g.coins < prev.coins) byName.set(n, g); // most common (cheapest) version
  }
}

function parse(html) {
  const out = [];
  const seen = new Set();
  const re = /<div class="gift"[^>]*>([\s\S]*?)<p class="gift-price">\s*([\d.,\s]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const block = m[1];
    const img = /<img[^>]*\ssrc="([^"]+)"/.exec(block);
    const nameTag = /<p class="gift-name">([\s\S]*?)<\/p>/.exec(block);
    const alt = /\salt="([^"]*)"/.exec(block);
    const name = decode(nameTag ? nameTag[1] : (alt ? alt[1].replace(/ TikTok gift$/i, '') : ''));
    const coins = parseInt(m[2].replace(/\D/g, ''), 10) || 0;
    if (!name || !img) continue;
    let image = decode(img[1]);
    if (image.startsWith('/')) image = 'https://streamtoearn.io' + image;
    const key = name.toLowerCase() + '|' + coins;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, coins, image });
  }
  return out;
}

function loadCache() {
  try {
    const c = JSON.parse(fs.readFileSync(cacheFile(), 'utf8'));
    if (Array.isArray(c.gifts) && c.gifts.length) { catalog = c; index(); }
  } catch {}
}

async function refresh(force = false) {
  if (loading) return loading;
  if (!force && catalog.gifts.length && Date.now() - catalog.fetchedAt < MAX_AGE) return catalog;
  loading = (async () => {
    try {
      // net.fetch uses Chrome's own network stack, so the site sees a normal browser.
      const res = await (net?.fetch || fetch)(SOURCE, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', Accept: 'text/html' },
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const gifts = parse(await res.text());
      if (gifts.length < 50) throw new Error('Gift list looked empty');
      catalog = { fetchedAt: Date.now(), source: SOURCE, gifts };
      index();
      fs.mkdirSync(app.getPath('userData'), { recursive: true });
      fs.writeFileSync(cacheFile(), JSON.stringify(catalog));
    } catch (e) {
      console.warn('Gift catalogue update failed:', e.message);
    } finally {
      loading = null;
    }
    return catalog;
  })();
  return loading;
}

function find(name, coins) {
  if (!name) return null;
  const n = String(name).toLowerCase();
  return byKey.get(n + '|' + coins) || byName.get(n) || null;
}

function init() {
  loadCache();
  refresh();
  setInterval(() => refresh(), MAX_AGE).unref?.();
}

module.exports = {
  init, refresh, find, parse,
  get: () => catalog,
  count: () => catalog.gifts.length,
};
