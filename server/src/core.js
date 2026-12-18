// Ortak çekirdek: ayarlar, veritabanı, saat, küçük yardımcılar
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');

// ---- .env (bağımlılıksız)
function loadEnv(file = path.join(ROOT, '.env')) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}
loadEnv();

const resolve = p => (p && !path.isAbsolute(p) ? path.join(ROOT, p) : p);
const config = {
  port: +process.env.PORT || 3000,
  dbPath: resolve(process.env.DB_PATH || 'data/yasya.db'),
  tz: 'Europe/Istanbul',
  apns: {
    keyId: process.env.APNS_KEY_ID,
    teamId: process.env.APNS_TEAM_ID,
    keyPath: resolve(process.env.APNS_KEY_PATH),
    bundleId: process.env.APNS_BUNDLE_ID,
  },
  fcm: { serviceAccountPath: resolve(process.env.FCM_SERVICE_ACCOUNT_PATH) },
  letterboxd: { asya: process.env.LB_ASYA || 'asyattkkk', yasin: process.env.LB_YASIN || 'moderat' },
  pushDryRun: process.env.PUSH_DRY_RUN === '1',
};

// ---- veritabanı
let _db;
function db() {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  _db = new DatabaseSync(config.dbPath);
  _db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 4000; PRAGMA foreign_keys = OFF;');
  for (const f of ['letterboxd.sql', 'widgets.sql', 'cats.sql', 'app.sql', 'together.sql', 'room.sql', 'memories.sql', 'activity.sql']) {
    const p = path.join(ROOT, 'db', f);
    if (fs.existsSync(p)) _db.exec(fs.readFileSync(p, 'utf8'));
  }
  // sonradan eklenen sütunlar (varsa hata verir, yok sayılır)
  for (const sql of ['ALTER TABLE food_logs ADD COLUMN lat REAL', 'ALTER TABLE food_logs ADD COLUMN lng REAL', 'ALTER TABLE food_logs ADD COLUMN item TEXT', "ALTER TABLE cat_profiles ADD COLUMN pose TEXT DEFAULT 'otur'", 'ALTER TABLE room_items ADD COLUMN x REAL', 'ALTER TABLE room_items ADD COLUMN y REAL', 'ALTER TABLE room_items ADD COLUMN flip INTEGER DEFAULT 0', 'ALTER TABLE room_items ADD COLUMN variant INTEGER DEFAULT 0', 'ALTER TABLE room_items ADD COLUMN placed INTEGER DEFAULT 1']) { try { _db.exec(sql); } catch {} }
  return _db;
}
const q = (sql, ...a) => db().prepare(sql).all(...a).map(r => ({ ...r }));
const q1 = (sql, ...a) => { const r = db().prepare(sql).get(...a); return r ? { ...r } : null; };
const run = (sql, ...a) => db().prepare(sql).run(...a);

// ---- zaman (İstanbul sabit UTC+3, yine de Intl ile hesaplıyoruz)
const now = () => new Date();
const iso = (d = now()) => d.toISOString();
const dayOf = (d = now()) => new Intl.DateTimeFormat('en-CA', { timeZone: config.tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const hhmmOf = (d = now()) => new Intl.DateTimeFormat('en-GB', { timeZone: config.tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
const hourOf = (d = now()) => +hhmmOf(d).slice(0, 2);
const addMin = (m, d = now()) => new Date(d.getTime() + m * 60000);
const minsSince = s => (s ? (now() - new Date(s)) / 60000 : Infinity);
const daysAgo = n => dayOf(new Date(now().getTime() - n * 86400000));

// ---- diğer
const USERS = ['asya', 'yasin'];
const partnerOf = u => (u === 'asya' ? 'yasin' : 'asya');
const NAME = { asya: 'Asya', yasin: 'Yasin' };
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const r1 = x => Math.round(x * 10) / 10;

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };

function logEvent(user, type, data) {
  run('INSERT INTO events (user, type, data, at) VALUES (?, ?, ?, ?)', user ?? null, type, data == null ? null : JSON.stringify(data), iso());
}

module.exports = {
  ROOT, config, db, q, q1, run, now, iso, dayOf, hhmmOf, hourOf, addMin, minsSince, daysAgo,
  USERS, partnerOf, NAME, sha256, clamp, r1, HttpError, fail, logEvent,
};
