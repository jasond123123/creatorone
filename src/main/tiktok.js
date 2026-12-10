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

// The creator's own profile from TikTok's room info (name, @, picture, total followers)
function ownerOf(o = {}) {
  const fc = o.follow_info?.follower_count ?? o.followInfo?.followerCount ?? o.follower_count ?? o.followerCount;
  return {
    name: o.nickname || o.display_id || o.displayId || '',
    handle: o.display_id || o.displayId || o.unique_id || o.uniqueId || '',
    avatar: img(o.avatar_thumb) || img(o.avatarThumb) || img(o.avatar_medium) || img(o.avatarMedium) || '',
    followers: fc != null && !isNaN(Number(fc)) ? Number(fc) : null,
  };
}

function describe(err) {
  const t = `${err?.name || ''} ${err?.message || err || ''}`.trim();
  if (/DEVICE_BLOCKED|DeviceBlocked/i.test(t)) return 'TikTok blocked this device for a moment';
  if (/403|forbidden/i.test(t)) return 'TikTok refused the connection (403)';
  if (/ttwid/i.test(t)) return 'couldn’t get a TikTok session cookie';
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|network|fetch failed/i.test(t)) return 'network problem reaching TikTok';
  return t.slice(0, 140);
}

function isOffline(e) {
  const t = (e?.constructor?.name || '') + ' ' + (e?.message || '');
  return /HostNotOnline|UserOffline|not (currently )?live|offline|isn'?t live/i.test(t);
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
    this.giftCounts = {};     // gift name (lower case) -> how many sent this LIVE
    if (tops) this.tops = { gift: null, streak: null };
    this.emit('stats', this.snapshot());
    this.emit('leaderboard', this.leaderboard());
    this.emit('tops', this.tops);
    this.emit('giftcounts', this.giftCounts);
  }

  resetGiftCount(name) {
    const k = String(name || '').toLowerCase();
    if (k) this.giftCounts[k] = 0; else this.giftCounts = {};
    this.emit('giftcounts', this.giftCounts);
  }

  // Top Gift = most valuable single gift (its coin value). Top Streak = longest combo of one gift.
  recordTop(user, gift, count, final) {
    let changed = false;
    const coins = gift.diamonds * count;
    // Top Gift = the most valuable single gift; it shows what ONE of that gift is worth.
    const value = gift.diamonds || 0;
    if (final && (!this.tops.gift || value > this.tops.gift.coins)) {
      this.tops.gift = { user, gift, count, coins: value, at: Date.now() };
      changed = true;
    }
    if (!this.tops.streak || count > this.tops.streak.count) {
      this.tops.streak = { user, gift, count, coins, at: Date.now() };
      changed = true;
    }
    if (changed) this.emit('tops', this.tops);
  }

  snapshot() {
    const o = this.owner || null;
    return { status: this.status, username: this.username, ...this.stats, owner: o ? { name: o.name, handle: o.handle || this.username, avatar: o.avatar } : (this.username ? { name: this.username, handle: this.username, avatar: '' } : null), followers: o && o.followers != null ? o.followers + this.stats.follows : null };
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
    this.owner = null;
    this.reset({ tops: resetTops });
    this.setStatus('connecting');
    const myTry = (this.attempt = (this.attempt || 0) + 1);

    let info;
    try {
      // 1) Direct connection to TikTok (PirateTok): no Euler Stream, no API key.
      info = await this.connectDirect(username);
    } catch (e1) {
      if (myTry !== this.attempt) return this.snapshot();
      const offline = isOffline(e1);
      // 2) Backup: Euler Stream, only if an API key is saved in Settings.
      if (!offline && apiKey) {
        try { info = await this.connectEuler(username, apiKey); } catch (e2) { return this.fail(username, e2); }
      } else {
        return this.fail(username, e1);
      }
    }
    if (myTry !== this.attempt) return this.snapshot();
    this.stats.startedAt = Date.now();
    this.setStatus('connected', info || {});
    return this.snapshot();
  }

  fail(username, e) {
    const c = this.conn;
    this.conn = null;
    if (c) { try { c.disconnect(); } catch {} }
    let msg = e?.message || String(e);
    if (isOffline(e)) msg = `@${username} isn't LIVE right now. Go LIVE first, then connect.`;
    else if (/not.?found|UserNotFound|ProfileNotFound/i.test(msg + (e?.constructor?.name || ''))) msg = `Couldn't find @${username} on TikTok. Check the username.`;
    else if (/AgeRestricted|18\+/i.test(msg + (e?.constructor?.name || ''))) msg = `@${username}'s LIVE is 18+ only, so it can't be read without a TikTok login.`;
    else if (/blocked|DeviceBlocked|TikTokBlocked/i.test(msg + (e?.constructor?.name || ''))) msg = 'TikTok blocked the connection for a moment. Wait a minute and try again.';
    else if (/room ?id/i.test(msg)) msg = `Couldn't find a LIVE for @${username}. Check the username and make sure you're LIVE right now.`;
    else if (/business plan|requires a .*plan|pricing/i.test(msg)) msg = 'The backup connection needs a paid Euler Stream plan. Remove the Euler key in Settings and try again.';
    else if (/rate.?limit/i.test(msg)) msg = 'Too many connection attempts. Wait a minute and try again.';
    else if (e?.timedOut) msg = `Found your LIVE but TikTok didn't send the live data: ${msg}. Try again in a minute.`;
    else msg = `Couldn't connect to TikTok: ${msg}`;
    this.setStatus('disconnected', { reason: msg });
    throw new Error(msg);
  }

  // ---- direct connection (piratetok-live-js) ----
  async connectDirect(username) {
    const pt = await import('piratetok-live-js');
    const client = new pt.TikTokLiveClient(username).timeout(15000).maxRetries(8).staleTimeout(90000);
    const conn = { kind: 'direct', client, disconnect: () => client.disconnect() };
    this.conn = conn;
    const E = pt.EventType;
    const mine = () => this.conn === conn;

    client.on(E.chat, (d) => { if (!mine()) return; this.stats.comments++; this.emit('event', { type: 'chat', user: userOf(d.user), text: d.content || '' }); });
    client.on(E.gift, (d) => {
      if (!mine()) return;
      const g = d.gift || {};
      const combo = pt.isComboGift(d);
      this.handleGift({
        user: d.user,
        repeatCount: Number(d.repeatCount || 1),
        repeatEnd: combo ? (pt.isStreakOver(d) ? 1 : 0) : 1,
        giftDetails: { giftType: combo ? 1 : Number(g.type || 0), giftName: g.name, diamondCount: Number(g.diamondCount || 0), giftImage: g.image },
      });
    });
    client.on(E.like, (d) => {
      if (!mine()) return;
      const total = Number(d.total || 0), count = Number(d.count || 0);
      if (total) this.stats.likes = Math.max(this.stats.likes, total); else this.stats.likes += count;
      this.emit('event', { type: 'like', user: userOf(d.user), count });
      this.emit('stats', this.snapshot());
    });
    client.on(E.roomUserSeq, (d) => { if (!mine()) return; this.stats.viewers = Number(d.viewerCount || d.totalUser || 0); this.emit('stats', this.snapshot()); });
    client.on(E.follow, (d) => { if (!mine()) return; this.stats.follows++; this.emit('event', { type: 'follow', user: userOf(d.user) }); this.emit('stats', this.snapshot()); });
    client.on(E.share, (d) => { if (!mine()) return; this.stats.shares++; this.emit('event', { type: 'share', user: userOf(d.user) }); this.emit('stats', this.snapshot()); });
    client.on(E.join, (d) => { if (!mine()) return; this.emit('event', { type: 'join', user: userOf(d.user) }); });
    client.on(E.liveEnded, () => { if (mine()) this.setStatus('disconnected', { reason: 'The LIVE has ended.' }); });
    client.on(E.disconnected, () => { if (mine() && this.status !== 'disconnected') { this.conn = null; this.setStatus('disconnected', { reason: 'Disconnected from TikTok.' }); } });

    // Show progress and give up after a while instead of retrying silently for minutes.
    let lastErr = null;
    client.on('error', (err) => { lastErr = err; console.warn('[tiktok direct]', err?.name || '', err?.message || err); });
    client.on(E.reconnecting, (info) => {
      if (!mine()) return;
      const why = lastErr ? describe(lastErr) : '';
      this.emit('status', { status: 'connecting', username, detail: `Trying again (${info?.attempt || 1}/${info?.maxRetries || 8})${why ? ' · ' + why : ''}` });
    });
    this.emit('status', { status: 'connecting', username, detail: 'Found your LIVE, opening the live data link…' });
    let timer;
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(Object.assign(new Error(lastErr ? describe(lastErr) : 'TikTok did not open the live data link in time'), { timedOut: true })), 60000); });
    let roomId;
    try { roomId = await Promise.race([client.connect(), timeout]); }
    catch (e) { try { client.disconnect(); } catch {} throw e; }
    finally { clearTimeout(timer); }
    // Title and profile picture (optional extra)
    let title = '', avatar = '';
    try {
      const ri = await pt.fetchRoomInfo(roomId, 8000);
      const r = ri?.data || ri || {};
      title = r.title || '';
      this.owner = ownerOf(r.owner || {});
      avatar = this.owner.avatar;
    } catch {}
    return { title, avatar };
  }

  // ---- backup connection through Euler Stream (needs an API key) ----
  async connectEuler(username, apiKey) {
    const { TikTokLiveConnection, WebcastEvent, ControlEvent } = loadLib();
    // enableExtendedGiftInfo stays off: Euler only signs the gift-list request on its paid Business plan.
    const conn = new TikTokLiveConnection(username, { enableExtendedGiftInfo: false, signApiKey: apiKey });
    this.conn = conn;
    const mine = () => this.conn === conn;
    conn.on(WebcastEvent.CHAT, (d) => { if (!mine()) return; this.stats.comments++; this.emit('event', { type: 'chat', user: userOf(d.user), text: d.comment || '' }); });
    conn.on(WebcastEvent.GIFT, (d) => { if (mine()) this.handleGift(d); });
    conn.on(WebcastEvent.LIKE, (d) => {
      if (!mine()) return;
      if (d.totalLikeCount) this.stats.likes = Number(d.totalLikeCount); else this.stats.likes += Number(d.likeCount || 0);
      this.emit('event', { type: 'like', user: userOf(d.user), count: Number(d.likeCount || 0) });
      this.emit('stats', this.snapshot());
    });
    conn.on(WebcastEvent.ROOM_USER, (d) => { if (!mine()) return; this.stats.viewers = Number(d.viewerCount || 0); this.emit('stats', this.snapshot()); });
    conn.on(WebcastEvent.FOLLOW, (d) => { if (!mine()) return; this.stats.follows++; this.emit('event', { type: 'follow', user: userOf(d.user) }); this.emit('stats', this.snapshot()); });
    conn.on(WebcastEvent.SHARE, (d) => { if (!mine()) return; this.stats.shares++; this.emit('event', { type: 'share', user: userOf(d.user) }); this.emit('stats', this.snapshot()); });
    conn.on(WebcastEvent.MEMBER, (d) => { if (mine()) this.emit('event', { type: 'join', user: userOf(d.user) }); });
    conn.on(WebcastEvent.STREAM_END, () => { if (mine()) this.setStatus('disconnected', { reason: 'The LIVE has ended.' }); });
    conn.on(ControlEvent.DISCONNECTED, () => { if (mine() && this.status !== 'disconnected') this.setStatus('disconnected', { reason: 'Disconnected from TikTok.' }); });
    const state = await conn.connect();
    const info = state?.roomInfo || conn.roomInfo || {};
    const owner = info.owner || info.data?.owner || {};
    this.owner = ownerOf(owner);
    return { title: info.title || info.data?.title || '', avatar: img(owner.avatar_thumb) || img(owner.avatarThumb) || '' };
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
    const gk = String(gift.name || '').toLowerCase();
    if (gk) { this.giftCounts[gk] = (this.giftCounts[gk] || 0) + count; this.emit('giftcounts', this.giftCounts); }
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
  simulate(kind, giftName, giftCoins) {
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
      const g = (pool.length ? pool : [{ name: giftName, diamonds: Math.max(1, Number(giftCoins) || 1) }])[Math.floor(Math.random() * (pool.length || 1))];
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
