// Monthly LIVE goals: hours streamed, valid days, coins, new followers.
// Saved per month in monthly.json; a new month starts from zero automatically.
const store = require('./store');

const VALID_DAY_SECONDS = 60 * 60; // a day counts once you've been LIVE 1 hour
const DEFAULT_GOALS = { hours: 40, validDays: 15, coins: 10000, follows: 500 };

const pad = (n) => String(n).padStart(2, '0');
const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const dayKey = (d = new Date()) => `${monthKey(d)}-${pad(d.getDate())}`;

let data = null;
function load() {
  if (data) return;
  data = store.readJson('monthly.json', { months: {}, goals: DEFAULT_GOALS });
  data.months = data.months || {};
  data.goals = { ...DEFAULT_GOALS, ...(data.goals || {}) };
}
let dirty = false;
let onChange = () => {};

function month() {
  load();
  const k = monthKey();
  if (!data.months[k]) data.months[k] = { seconds: 0, coins: 0, follows: 0, gifts: 0, days: {} };
  return data.months[k];
}

function save() {
  if (!dirty) return;
  dirty = false;
  try { store.writeJson('monthly.json', data); } catch {}
}

function summary() {
  const m = month();
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const validDays = Object.values(m.days).filter((s) => s >= VALID_DAY_SECONDS).length;
  const today = m.days[dayKey()] || 0;
  const td = (m.daily || {})[dayKey()] || {};
  return {
    month: monthKey(),
    monthName: now.toLocaleDateString(undefined, { month: 'long' }),
    dayOfMonth: now.getDate(),
    daysInMonth,
    hours: m.seconds / 3600,
    validDays,
    todaySeconds: today,
    coins: m.coins,
    follows: m.follows,
    gifts: m.gifts,
    goals: data.goals,
    validDaySeconds: VALID_DAY_SECONDS,
    today: { hours: today / 3600, coins: td.coins || 0, follows: td.follows || 0, gifts: td.gifts || 0, valid: today >= VALID_DAY_SECONDS },
  };
}

function changed() {
  dirty = true;
  onChange(summary());
}

function attach(session, notify) {
  load();
  onChange = notify;
  let last = Date.now();

  // Count streamed time once a second while connected to a LIVE.
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(5, (now - last) / 1000);
    last = now;
    if (session.status !== 'connected') return;
    const m = month();
    m.seconds += dt;
    const dk = dayKey();
    m.days[dk] = (m.days[dk] || 0) + dt;
    dirty = true;
  }, 1000).unref?.();

  // Push updates to the app every 15s while live (enough for the hours bar), save every 30s.
  setInterval(() => { if (session.status === 'connected') onChange(summary()); }, 15000).unref?.();
  setInterval(save, 30000).unref?.();

  session.on('event', (e) => {
    if (e.test) return; // test buttons don't count toward goals
    const m = month();
    m.daily = m.daily || {};
    const d = (m.daily[dayKey()] = m.daily[dayKey()] || { coins: 0, follows: 0, gifts: 0 });
    if (e.type === 'gift') { m.coins += e.coins || 0; m.gifts += e.count || 1; d.coins += e.coins || 0; d.gifts += e.count || 1; changed(); }
    if (e.type === 'follow') { m.follows += 1; d.follows += 1; changed(); }
  });
  session.on('status', () => onChange(summary()));
}

function setGoals(g) {
  load();
  for (const k of Object.keys(DEFAULT_GOALS)) {
    const v = Number(g?.[k]);
    if (Number.isFinite(v) && v > 0) data.goals[k] = Math.round(v);
  }
  changed();
  save();
  return summary();
}

module.exports = { attach, summary, setGoals, save };
