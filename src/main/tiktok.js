// TikTok LIVE connection (by @username) + live session stats.
const { EventEmitter } = require('events');

let lib = null;
function loadLib() {
  if (!lib) lib = require('tiktok-live-connector');
  return lib;
}

const img = (m) => (m && Array.isArray(m.urlList) && m.urlList[0]) || m?.url?.[0] || '';
function userOf(u = {}) {
  return {
    id: String(u.userId || u.id || u.uniqueId || u.displayId || u.nickname || Math.random()),
    handle: u.uniqueId || u.displayId || '',
    name: u.nickname || u.uniqueId || u.displayId || 'Viewer',
    avatar: u.profilePictureUrl || img(u.avatarThumb) || img(u.avatarMedium) || img(u.avatarLarge) || '',
  };
}

class TikTokSession extends EventEmitter {
  constructor() {
    super();
    this.conn = null;
    this.status = 'disconnected'; // disconnected | connecting | connected
    this.username = '';
    this.giftLookup = null; // (name, coins) -> {image} from the gift catalogue
    this.tops = { gift: null, streak: null };
    this.reset();
  }

  reset({ tops = true } = {}) {
    this.stats = { viewers: 0, likes: 0, coins: 0, gifts: 0, follows: 0, shares: 0, comments: 0, startedAt: null };
    this.gifters = new Map(); // id -> {user, coins, gifts}
    if (tops) this.tops = { gift: null, streak: null };
    this.emit('stats', this.snapshot());
    this.emit('leaderboard', this.leaderboard());
    this.emit('tops', this.tops);
  }

  // Top Gift = biggest single gift send (coins). Top Streak = longest combo of one gift.
  recordTop(user, gift, count, final) {
    let changed = false;
    const coins = gift.diamonds * count;
    if (final && (!this.tops.gift || coins > this.tops.gift.coins)) {
      this.tops.gift = { user, gift, count, coins, at: Date.now() };
      changed = true;
    }
    if (!this.tops.streak || count > this.tops.streak.count) {
      this.tops.streak = { user, gift, count, coins, at: Date.now() };
      changed = true;
    }
    if (changed) this.emit('tops', this.tops);
  }

  snapshot() {
    return { status: this.status, username: this.username, ...this.stats };
  }

  leaderboard(limit = 10) {
    return [...this.gifters.values()].sort((a, b) => b.coins - a.coins).slice(0, limit);
  }

  setStatus(s, extra = {}) {
    this.status = s;
    this.emit('status', { status: s, username: this.username, ...extra });
    this.emit('stats', this.snapshot());
  }

  async connect(username, { apiKey, resetTops = true } = {}) {
    username = String(username || '').trim().replace(/^@/, '').replace(/^.*tiktok\.com\/@/, '').split(/[/?]/)[0];
    if (!username) throw new Error('Enter a TikTok @username first.');
    await this.disconnect();
    this.username = username;
    this.reset({ tops: resetTops });
    this.setStatus('connecting');

    const { TikTokLiveConnection, WebcastEvent, ControlEvent } = loadLib();
    // Don't download TikTok's room gift list on connect: Euler Stream only signs that request on its
    // paid Business plan, and the failure stops the whole connection. Gift name/coins/picture come
    // with every gift event anyway (plus CreatorOne's own gift list).
    const opts = { enableExtendedGiftInfo: false };
    if (apiKey) opts.signApiKey = apiKey;
    const conn = new TikTokLiveConnection(username, opts);
    this.conn = conn;

    conn.on(WebcastEvent.CHAT, (d) => {
      this.stats.comments++;
      this.emit('event', { type: 'chat', user: userOf(d.user), text: d.comment || '' });
    });

    conn.on(WebcastEvent.GIFT, (d) => this.handleGift(d));

    conn.on(WebcastEvent.LIKE, (d) => {
      if (d.totalLikeCount) this.stats.likes = Number(d.totalLikeCount);
      else this.stats.likes += Number(d.likeCount || 0);
      this.emit('event', { type: 'like', user: userOf(d.user), count: Number(d.likeCount || 0) });
      this.emit('stats', this.snapshot());
    });

    conn.on(WebcastEvent.ROOM_USER, (d) => {
      this.stats.viewers = Number(d.viewerCount || 0);
      this.emit('stats', this.snapshot());
    });

    conn.on(WebcastEvent.FOLLOW, (d) => {
      this.stats.follows++;
      this.emit('event', { type: 'follow', user: userOf(d.user) });
      this.emit('stats', this.snapshot());
    });

    conn.on(WebcastEvent.SHARE, (d) => {
      this.stats.shares++;
      this.emit('event', { type: 'share', user: userOf(d.user) });
      this.emit('stats', this.snapshot());
    });

    conn.on(WebcastEvent.MEMBER, (d) => {
      this.emit('event', { type: 'join', user: userOf(d.user) });
    });

    conn.on(WebcastEvent.STREAM_END, () => {
      this.setStatus('disconnected', { reason: 'The LIVE has ended.' });
    });

    conn.on(ControlEvent.DISCONNECTED, () => {
      if (this.conn === conn && this.status !== 'disconnected') this.setStatus('disconnected', { reason: 'Disconnected from TikTok.' });
    });

    try {
      const state = await conn.connect();
      if (this.conn !== conn) return this.snapshot();
      const info = state?.roomInfo || conn.roomInfo || {};
      this.stats.startedAt = Date.now();
      const owner = info.owner || info.data?.owner || {};
      this.setStatus('connected', {
        title: info.title || info.data?.title || '',
        avatar: img(owner.avatar_thumb) || img(owner.avatarThumb) || '',
      });
      return this.snapshot();
    } catch (e) {
      if (this.conn === conn) this.conn = null;
      const name = e?.constructor?.name || '';
      let msg = e?.message || String(e);
      if (name === 'UserOfflineError' || /offline|not.*live/i.test(msg)) msg = `@${username} isn't LIVE right now. Go LIVE first, then connect.`;
      else if (/room ?id/i.test(msg)) msg = `Couldn't find a LIVE for @${username}. Check the username and make sure you're LIVE right now.`;
      else if (/business plan|requires a .*plan|pricing/i.test(msg)) msg = 'TikTok connection service refused this request. Please update CreatorOne, and if it keeps happening tell your agency.';
      else if (/rate.?limit/i.test(msg)) msg = 'Too many connection attempts. Wait a minute, or add a free Euler Stream API key in Settings.';
      this.setStatus('disconnected', { reason: msg });
      throw new Error(msg);
    }
  }

  handleGift(d) {
    const details = d.giftDetails || {};
    const rawGift = d.gift || {};
    const ext = d.extendedGiftInfo || {};
    const giftType = details.giftType ?? rawGift.type ?? ext.type;
    const user = userOf(d.user);
    const name = details.giftName || rawGift.name || ext.name || 'Gift';
    const diamonds = Number(details.diamondCount ?? rawGift.diamondCount ?? ext.diamond_count ?? 0);
    const image = img(details.giftImage) || details.giftPictureUrl || d.giftPictureUrl || img(rawGift.image) || img(rawGift.icon) || img(ext.image) || '';
    const count = Number(d.repeatCount || 1);
    const gift = this.withImage({ name, image, diamonds });

    // Streakable gifts (type 1) fire many times; only count them when the streak ends.
    if (giftType === 1 && !d.repeatEnd) {
      this.recordTop(user, gift, count, false);
      this.emit('event', { type: 'gift-streak', user, gift, count });
      return;
    }
    this.addGift(user, gift, count);
  }

  withImage(gift) {
    if (!gift.image && this.giftLookup) {
      const g = this.giftLookup(gift.name, gift.diamonds);
      if (g) gift.image = g.image;
    }
    return gift;
  }

  addGift(user, gift, count, test = false) {
    gift = this.withImage(gift);
    this.recordTop(user, gift, count, true);
    const coins = gift.diamonds * count;
    this.stats.gifts += count;
    this.stats.coins += coins;
    const g = this.gifters.get(user.id) || { user, coins: 0, gifts: 0 };
    g.user = user; g.coins += coins; g.gifts += count;
    this.gifters.set(user.id, g);
    this.emit('event', { type: 'gift', user, gift, count, coins, test });
    this.emit('stats', this.snapshot());
    this.emit('leaderboard', this.leaderboard());
  }

  // Fake events so overlays can be tested without being LIVE.
  simulate(kind, giftName) {
    const names = ['luna.vibes', 'jaxon_88', 'mia.creates', 'kobe.aus', 'zara_xo', 'noah.gg', 'ivy.rose'];
    const n = names[Math.floor(Math.random() * names.length)];
    const user = { id: 'test_' + n, handle: n, name: n, avatar: '' };
    const gifts = [
      { name: 'Rose', diamonds: 1 }, { name: 'TikTok', diamonds: 1 }, { name: 'Finger Heart', diamonds: 5 },
      { name: 'Doughnut', diamonds: 30 }, { name: 'Hand Hearts', diamonds: 100 }, { name: 'Galaxy', diamonds: 1000 },
      { name: 'Ice Cream Cone', diamonds: 1 }, { name: 'Perfume', diamonds: 20 }, { name: 'Lion', diamonds: 29999 },
    ];
    if (kind === 'chat') {
      const lines = ['Hiii!! \u{1F44B}', 'love this stream', 'where are you from?', 'W stream', 'lets gooo \u{1F525}'];
      this.stats.comments++;
      this.emit('event', { type: 'chat', user, text: lines[Math.floor(Math.random() * lines.length)], test: true });
    } else if (kind === 'follow') {
      this.stats.follows++;
      this.emit('event', { type: 'follow', user, test: true });
    } else if (kind === 'like') {
      this.stats.likes += 15;
      this.emit('event', { type: 'like', user, count: 15, test: true });
    } else {
      const pool = giftName ? gifts.filter((x) => x.name.toLowerCase() === String(giftName).toLowerCase()) : gifts;
      const g = (pool.length ? pool : [{ name: giftName, diamonds: 1 }])[Math.floor(Math.random() * (pool.length || 1))];
      const n = g.diamonds <= 5 ? 1 + Math.floor(Math.random() * 25) : 1 + Math.floor(Math.random() * 3);
      this.addGift(user, { ...g, image: '' }, n, true);
      return;
    }
    this.emit('stats', this.snapshot());
  }

  async disconnect() {
    const c = this.conn;
    this.conn = null;
    if (c) { try { await c.disconnect(); } catch {} }
    if (this.status !== 'disconnected') this.setStatus('disconnected');
  }
}

module.exports = { TikTokSession };
