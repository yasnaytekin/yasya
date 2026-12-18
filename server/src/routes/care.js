// Su sayacı ve pil durumu
const { add } = require('../http');
const { q1, run, iso, dayOf, fail, partnerOf, NAME, USERS, minsSince, logEvent } = require('../core');
const { notify, refreshWidgets, inQuietHours } = require('../push');

const WATER_GOAL = 8;   // bardak (250 ml)
const glasses = (u, day = dayOf()) => q1('SELECT COUNT(*) n FROM water_logs WHERE user = ? AND day = ?', u, day).n;
function waterView() {
  const out = { goal: WATER_GOAL };
  for (const u of USERS) {
    const last = q1('SELECT created_at FROM water_logs WHERE user = ? ORDER BY id DESC LIMIT 1', u)?.created_at || null;
    const nudged = q1(`SELECT at FROM events WHERE type = 'water_nudge' AND user = ? ORDER BY id DESC LIMIT 1`, partnerOf(u))?.at || null;
    out[u] = { glasses: glasses(u), last, lastAgoMin: last ? Math.round(minsSince(last)) : null, nudgedAgoMin: nudged ? Math.round(minsSince(nudged)) : null };
  }
  return out;
}

add('GET', '/water', () => waterView());
// Gövde: { delta: 1 | -1 }
add('POST', '/water', async ({ user, body }) => {
  const d = body.delta === -1 ? -1 : 1;
  if (d > 0) run('INSERT INTO water_logs (user, day, created_at) VALUES (?, ?, ?)', user, dayOf(), iso());
  else run('DELETE FROM water_logs WHERE id = (SELECT id FROM water_logs WHERE user = ? AND day = ? ORDER BY id DESC LIMIT 1)', user, dayOf());
  logEvent(user, 'activity', null);
  const n = glasses(user);
  if (d > 0 && n === WATER_GOAL) await notify(partnerOf(user), { title: `${NAME[user]} bugünkü suyunu bitirdi`, body: `${WATER_GOAL} bardak tamam`, data: { type: 'water', from: user }, sound: false });
  else await refreshWidgets(USERS);
  return waterView();
});
// Partnere "su iç" hatırlatması (yarım saatte en fazla bir kez)
add('POST', '/water/nudge', async ({ user }) => {
  const last = q1(`SELECT at FROM events WHERE type = 'water_nudge' AND user = ? ORDER BY id DESC LIMIT 1`, user);
  if (last && minsSince(last.at) < 30) fail(429, 'Az önce hatırlattın, biraz bekle');
  run(`INSERT INTO events (user, type, data, at) VALUES (?, 'water_nudge', NULL, ?)`, user, iso());
  const p = partnerOf(user);
  await notify(p, { title: `${NAME[user]}: su içmeyi unutma`, body: `Bugün ${glasses(p)}/${WATER_GOAL} bardak içtin`, data: { type: 'water_nudge', from: user } });
  return { ok: true, water: waterView() };
});

// ---------------------------------------------------------------- PİL
function batteryView() {
  const out = {};
  for (const u of USERS) {
    const r = q1('SELECT * FROM battery WHERE user = ?', u);
    out[u] = r ? { level: r.level, charging: !!r.charging, at: r.updated_at, agoMin: Math.round(minsSince(r.updated_at)) } : null;
  }
  return out;
}
add('GET', '/battery', () => batteryView());
// Gövde: { level: 0-100, charging: bool }
add('POST', '/battery', async ({ user, body }) => {
  const level = Math.round(Number(body.level));
  if (!(level >= 0 && level <= 100)) fail(400, 'Pil 0-100 olmalı');
  const charging = body.charging ? 1 : 0;
  const prev = q1('SELECT * FROM battery WHERE user = ?', user);
  let lowNotified = prev?.low_notified || 0;
  if (charging || level >= 20) lowNotified = 0;
  const goLow = !charging && level < 15 && !lowNotified;
  if (goLow) lowNotified = 1;
  run(`INSERT INTO battery (user, level, charging, low_notified, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user) DO UPDATE SET level = excluded.level, charging = excluded.charging, low_notified = excluded.low_notified, updated_at = excluded.updated_at`,
    user, level, charging, lowNotified, iso());
  if (goLow) await notify(partnerOf(user), { title: `${NAME[user]}'nın şarjı bitmek üzere`, body: `Pil %${level}. Telefonu kapanırsa haber alamayabilirsin`, data: { type: 'battery', from: user }, sound: false });
  // pil değişimi her seferinde widget yenilemesin: %5 ve üzeri fark ya da şarj durumu değişince
  else if (!prev || Math.abs(prev.level - level) >= 5 || prev.charging !== charging) await refreshWidgets([partnerOf(user)]);
  return batteryView();
});

module.exports = { waterView, batteryView, WATER_GOAL };
