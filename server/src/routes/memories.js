// Anı kutusu: fotoğraf + yer (ilçe / koordinat) + not. Haritada iğne olarak görünür.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { add, raw } = require('../http');
const { q, q1, run, iso, dayOf, fail, partnerOf, NAME, USERS, logEvent, config } = require('../core');
const { notify, refreshWidgets } = require('../push');
const { districtOf, ILCELER } = require('../geo');
const stamps = require('../stamps');

const DIR = path.join(path.dirname(config.dbPath), 'anilar');
const str = (v, max) => (v == null || v === '' ? null : String(v).trim().slice(0, max));
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const isDistrict = d => ILCELER.some(i => i[0] === d);

// data/anilar/anilar.json: [{ file, title, note?, day?, district?, lat?, lng? }] — elle yüklenen başlangıç anıları
function importSeed() {
  const p = path.join(DIR, 'anilar.json');
  if (!fs.existsSync(p)) return;
  let list; try { list = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return; }
  for (const m of list) {
    if (!m.file || !fs.existsSync(path.join(DIR, m.file))) continue;
    run(`INSERT OR IGNORE INTO memories (user, file, title, note, day, district, lat, lng, seed, created_at) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      m.file, str(m.title, 80), str(m.note, 400), isDay(m.day) ? m.day : null, isDistrict(m.district) ? m.district : null,
      m.lat ?? null, m.lng ?? null, m.file, iso());
    if (isDistrict(m.district)) stamps.autoStamp(m.district);
  }
}
let seeded = false;
const view = m => ({ ...m, url: `/memories/${m.id}.jpg` });
const list = (district = null) => {
  if (!seeded) { importSeed(); seeded = true; }
  return (district ? q(`SELECT * FROM memories WHERE district = ? ORDER BY COALESCE(day, '0000') DESC, id DESC`, district)
                   : q(`SELECT * FROM memories ORDER BY COALESCE(day, '0000') DESC, id DESC`)).map(view);
};

add('GET', '/memories', ({ query }) => {
  return list(query.district ? String(query.district) : null);
});
add('GET', '/memories/:id.jpg', ({ params }) => {
  const m = q1('SELECT file FROM memories WHERE id = ?', +params.id) || fail(404, 'Anı yok');
  const p = path.join(DIR, m.file);
  if (!fs.existsSync(p)) fail(404, 'Dosya yok');
  return raw(fs.readFileSync(p), { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' });
});

// Gövde: { image: base64 JPEG, title?, note?, day?, lat?, lng?, district? }
add('POST', '/memories', async ({ user, body }) => {
  const b64 = String(body.image || '').replace(/^data:image\/\w+;base64,/, '');
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 1000 || buf[0] !== 0xFF || buf[1] !== 0xD8) fail(400, 'JPEG bekleniyor');
  const lat = body.lat == null ? null : +body.lat, lng = body.lng == null ? null : +body.lng;
  let district = isDistrict(body.district) ? body.district : null;
  if (!district && Number.isFinite(lat) && Number.isFinite(lng)) { const d = districtOf(lat, lng); if (isDistrict(d)) district = d; }
  const day = isDay(body.day) && body.day <= dayOf() ? body.day : dayOf();
  fs.mkdirSync(DIR, { recursive: true });
  const file = `${day}-${user}-${crypto.randomBytes(4).toString('hex')}.jpg`;
  fs.writeFileSync(path.join(DIR, file), buf);
  const r = run(`INSERT INTO memories (user, file, title, note, day, district, lat, lng, width, height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    user, file, str(body.title, 80), str(body.note, 400), day, district, Number.isFinite(lat) ? lat : null, Number.isFinite(lng) ? lng : null,
    body.width | 0 || null, body.height | 0 || null, iso());
  const fresh = district ? stamps.autoStamp(district) : null;
  logEvent(user, 'memory', { district });
  await notify(partnerOf(user), {
    title: `${NAME[user]} anı kutusuna fotoğraf ekledi`,
    body: [str(body.title, 80), district, fresh ? 'yeni pul' : null].filter(Boolean).join(' · ') || 'Bir bak',
    data: { type: 'memory', id: Number(r.lastInsertRowid) },
  });
  return view(q1('SELECT * FROM memories WHERE id = ?', Number(r.lastInsertRowid)));
});

add('PATCH', '/memories/:id', async ({ body, params }) => {
  const m = q1('SELECT * FROM memories WHERE id = ?', +params.id) || fail(404, 'Anı yok');
  const lat = body.lat !== undefined ? (body.lat == null ? null : +body.lat) : m.lat;
  const lng = body.lng !== undefined ? (body.lng == null ? null : +body.lng) : m.lng;
  let district = body.district !== undefined ? (isDistrict(body.district) ? body.district : null) : m.district;
  if (body.lat !== undefined && body.district === undefined && lat != null && lng != null) { const d = districtOf(lat, lng); district = isDistrict(d) ? d : district; }
  run('UPDATE memories SET title = ?, note = ?, day = ?, district = ?, lat = ?, lng = ? WHERE id = ?',
    body.title !== undefined ? str(body.title, 80) : m.title, body.note !== undefined ? str(body.note, 400) : m.note,
    body.day !== undefined && isDay(body.day) ? body.day : m.day, district, lat, lng, m.id);
  if (district) stamps.autoStamp(district);
  return view(q1('SELECT * FROM memories WHERE id = ?', m.id));
});

add('DELETE', '/memories/:id', ({ params }) => {
  const m = q1('SELECT * FROM memories WHERE id = ?', +params.id) || fail(404, 'Anı yok');
  run('DELETE FROM memories WHERE id = ?', m.id);
  if (!m.seed) fs.rmSync(path.join(DIR, m.file), { force: true });
  return { ok: true };
});

// Harita için tek istek: ilçe özetleri + anılar + gidilecek yerler
add('GET', '/map/overview', () => {
  const mems = list();
  const stampsList = q('SELECT district, first_day, note FROM district_stamps');
  const by = {};
  for (const m of mems) if (m.district) (by[m.district] ||= 0, by[m.district]++);
  return {
    stamps: stampsList,
    memoryCount: by,
    memories: mems.filter(m => m.lat != null || m.district).map(m => ({ id: m.id, title: m.title, day: m.day, district: m.district, lat: m.lat, lng: m.lng, url: m.url })),
    places: q('SELECT * FROM places ORDER BY status, id DESC'),
  };
});

module.exports = { importSeed };
