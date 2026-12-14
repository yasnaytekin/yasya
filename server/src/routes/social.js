// Giriş, cihazlar, dürtme, sessiz saatler, sınavlar
const crypto = require('node:crypto');
const { add } = require('../http');
const { q, q1, run, iso, sha256, fail, partnerOf, NAME, logEvent, minsSince } = require('../core');
const { notify, inQuietHours } = require('../push');
const pet = require('../pet');

// ---- eşleştirme: scripts/pair.js ile üretilen kod -> kalıcı token
add('POST', '/auth/pair', ({ body }) => {
  const code = String(body.code || '').trim().toUpperCase();
  if (!code) fail(400, 'Kod gerekli');
  const u = q1('SELECT id FROM users WHERE pair_code = ?', code);
  if (!u) fail(403, 'Kod geçersiz ya da kullanılmış');
  const token = crypto.randomBytes(32).toString('base64url');
  run('UPDATE users SET token_hash = ?, pair_code = NULL WHERE id = ?', sha256(token), u.id);
  logEvent(u.id, 'paired', null);
  return { user: u.id, name: NAME[u.id], partner: partnerOf(u.id), token };
}, { auth: false });

add('GET', '/me', ({ user }) => {
  const u = q1('SELECT id, name, quiet_on, quiet_start, quiet_end FROM users WHERE id = ?', user);
  return { ...u, partner: partnerOf(user), devices: q('SELECT kind, env, updated_at FROM devices WHERE user = ?', user) };
});

// ---- push adresi kaydı
add('POST', '/devices', ({ user, body }) => {
  const { token, kind, env = 'production' } = body;
  if (!token || !['apns', 'apns_widget', 'fcm'].includes(kind)) fail(400, 'token ve kind (apns | apns_widget | fcm) gerekli');
  if (!['production', 'sandbox'].includes(env)) fail(400, 'env production ya da sandbox olmalı');
  run(`INSERT INTO devices (token, user, kind, env, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(token) DO UPDATE SET user=excluded.user, kind=excluded.kind, env=excluded.env, updated_at=excluded.updated_at`, String(token), user, kind, env, iso());
  return { ok: true };
});
add('DELETE', '/devices/:token', ({ user, params }) => { run('DELETE FROM devices WHERE token = ? AND user = ?', params.token, user); return { ok: true }; });

// ---- uygulama açıldıkça/ön plana geldikçe (uyku durumunu doğru hesaplamak için)
// (eski POST /activity buradaydı; artık routes/activity.js hem son görülmeyi hem etkinlikleri kaydediyor)

// ---- sessiz saatler
add('PUT', '/me/quiet', ({ user, body }) => {
  const hm = v => (v === undefined ? undefined : /^\d{2}:\d{2}$/.test(v) ? v : fail(400, 'Saat HH:MM olmalı'));
  const cur = q1('SELECT quiet_on, quiet_start, quiet_end FROM users WHERE id = ?', user);
  const on = body.on === undefined ? cur.quiet_on : body.on ? 1 : 0;
  run('UPDATE users SET quiet_on = ?, quiet_start = ?, quiet_end = ? WHERE id = ?', on, hm(body.start) ?? cur.quiet_start, hm(body.end) ?? cur.quiet_end, user);
  return q1('SELECT quiet_on, quiet_start, quiet_end FROM users WHERE id = ?', user);
});

// ---- dürtme
const POKES = {
  durt:    { e: '👉', t: n => `${n} seni dürttü` },
  op:      { e: '💋', t: n => `${n} öpücük yolladı` },
  saril:   { e: '🤗', t: n => `${n} sana sarıldı` },
  ozledim: { e: '🥺', t: n => `${n} seni özledi` },
  aciktim: { e: '🍕', t: n => `${n} acıktı` },
  seviyorum: { e: '', t: n => `${n}: seni seviyorum` },
  eve_gel: { e: '🏠', t: n => `${n}: eve gel` },
};
add('GET', '/poke/kinds', () => Object.fromEntries(Object.entries(POKES).map(([k, v]) => [k, `${v.e} ${v.t('').trim()}`])), { auth: false });

add('POST', '/poke', async ({ user, body }) => {
  const kind = body.kind || 'durt';
  if (!POKES[kind]) fail(400, 'Geçersiz dürtme');
  const last = q1('SELECT created_at FROM pokes WHERE from_user = ? ORDER BY id DESC LIMIT 1', user);
  if (last && minsSince(last.created_at) < 2 / 60) fail(429, 'Biraz yavaş 🙂');
  const to = partnerOf(user);
  const toRow = q1('SELECT * FROM users WHERE id = ?', to);
  const held = inQuietHours(toRow) ? 1 : 0;
  const info = run('INSERT INTO pokes (from_user, to_user, kind, held, created_at) VALUES (?, ?, ?, ?, ?)', user, to, kind, held, iso());
  pet.apply('poke', user);
  logEvent(user, 'activity', null);
  const p = POKES[kind];
  const data = { type: 'poke', kind, from: user, id: Number(info.lastInsertRowid) };
  if (held) await notify(to, { data, refresh: true });                         // sessiz: sadece widget
  else await notify(to, { title: `${p.e} ${p.t(NAME[user])}`, body: 'Yasya', data, category: 'POKE' });
  return { ok: true, held: !!held, kind };
});

add('GET', '/pokes', ({ user, query }) => {
  const limit = Math.min(100, +query.limit || 30);
  const items = q('SELECT id, from_user, to_user, kind, held, created_at, seen_at FROM pokes WHERE from_user = ? OR to_user = ? ORDER BY id DESC LIMIT ?', user, user, limit);
  const today = q1(`SELECT COUNT(*) n FROM pokes WHERE to_user = ? AND created_at >= ?`, user, new Date(Date.now() - 86400000).toISOString()).n;
  return { unseen: q1('SELECT COUNT(*) n FROM pokes WHERE to_user = ? AND seen_at IS NULL', user).n, last24h: today, items };
});
add('POST', '/pokes/seen', ({ user }) => { run('UPDATE pokes SET seen_at = ? WHERE to_user = ? AND seen_at IS NULL', iso(), user); return { ok: true }; });

// ---- sınavlar (final haftası durumu)
add('GET', '/exams', ({ user, query }) => q('SELECT * FROM exams WHERE (? = 1 OR user = ?) AND at > ? ORDER BY at', query.all ? 1 : 0, user, new Date(Date.now() - 86400000).toISOString()));
add('POST', '/exams', ({ user, body }) => {
  if (!body.title || !body.at || isNaN(Date.parse(body.at))) fail(400, 'title ve at (tarih-saat) gerekli');
  const r = run('INSERT INTO exams (user, title, at) VALUES (?, ?, ?)', user, String(body.title).slice(0, 80), new Date(body.at).toISOString());
  return { id: Number(r.lastInsertRowid) };
});
add('DELETE', '/exams/:id', ({ user, params }) => { run('DELETE FROM exams WHERE id = ?', +params.id); return { ok: true }; });

module.exports = { POKES };
