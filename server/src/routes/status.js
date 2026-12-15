// Haber ver: kısa durum + o anki semt, karşı tarafa bildirim, kedi de duruma bürünür
const { add } = require('../http');
const { q, q1, run, iso, fail, partnerOf, NAME, USERS, minsSince, logEvent } = require('../core');
const { notify, inQuietHours } = require('../push');
const { districtOf } = require('../geo');
const cats = require('../cats');

// e: emoji, t: bildirim cümlesi, s: kedi sahnesi ve kaç dakika sürdüğü
const STATUSES = {
  uyuyorum:          { e: '😴', ad: 'Uyuyorum',           t: n => `${n} uyuyor`,             s: ['uyku', 540] },
  uyandim:           { e: '☀️', ad: 'Uyandım',            t: n => `${n} uyandı`,             s: ['uyaniyor', 60] },
  okula_gidiyorum:   { e: '🎒', ad: 'Okula gidiyorum',    t: n => `${n} okula gidiyor`,      s: ['ders', 240] },
  okuldan_donuyorum: { e: '🏠', ad: 'Okuldan dönüyorum',  t: n => `${n} okuldan dönüyor`,    s: ['muzik', 90] },
  eve_geldim:        { e: '🏡', ad: 'Eve/yurda geldim',   t: n => `${n} eve/yurda vardı`,    s: ['kahve_molasi', 60] },
  yemek:             { e: '🍽️', ad: 'Yemek yiyeceğim',    t: n => `${n} yemek yiyecek`,      s: ['yemek', 60] },
  film:              { e: '🎬', ad: 'Film izliyorum',     t: n => `${n} film izliyor`,       s: ['film_gecesi', 180] },
  diger:             { e: '💬', ad: 'Diğer',              t: n => `${n}`,                    s: null },
};

// Türkçe bulunma eki: Avcılar'da, Kadıköy'de, Beşiktaş'ta, Sancaktepe'de
function locative(w) {
  const v = [...w.toLocaleLowerCase('tr')].reverse().find(c => 'aıoueiöü'.includes(c)) || 'a';
  const back = 'aıou'.includes(v);
  const hard = 'fstkçşhp'.includes(w.toLocaleLowerCase('tr').slice(-1));
  return `${w}'${hard ? 't' : 'd'}${back ? 'a' : 'e'}`;
}

function view(u) {
  const r = q1('SELECT * FROM statuses WHERE user = ? ORDER BY id DESC LIMIT 1', u);
  if (!r) return null;
  const k = STATUSES[r.kind] || STATUSES.diger;
  const ago = Math.round(minsSince(r.created_at));
  return { user: u, kind: r.kind, emoji: k.e, label: r.kind === 'diger' ? r.text : k.ad, text: r.text, district: r.district, at: r.created_at, agoMin: ago, fresh: ago < 12 * 60 };
}

add('GET', '/status/kinds', () => Object.fromEntries(Object.entries(STATUSES).map(([k, v]) => [k, v.ad])), { auth: false });
add('GET', '/status', ({ user }) => ({ me: view(user), partner: view(partnerOf(user)), history: q('SELECT kind, text, district, created_at FROM statuses WHERE user IN (?, ?) ORDER BY id DESC LIMIT 30', ...USERS) }));

// Gövde: { kind, text? (diğer için zorunlu), lat?, lng? }
add('POST', '/status', async ({ user, body }) => {
  const kind = String(body.kind || '');
  const k = STATUSES[kind];
  if (!k) fail(400, 'Geçersiz durum');
  const text = body.text == null ? null : String(body.text).trim().slice(0, 80) || null;
  if (kind === 'diger' && !text) fail(400, 'Ne yaptığını yaz');
  const last = q1('SELECT created_at FROM statuses WHERE user = ? ORDER BY id DESC LIMIT 1', user);
  if (last && minsSince(last.created_at) < 3 / 60) fail(429, 'Biraz yavaş 🙂');

  // Konum: telefon gönderdiyse onu kullan, yoksa son bilinen (gizli değilse ve 2 saatten yeniyse)
  let lat = Number(body.lat), lng = Number(body.lng), district = null;
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    district = districtOf(lat, lng);
    run(`INSERT INTO locations (user, lat, lng, accuracy, district, updated_at) VALUES (?, ?, ?, NULL, ?, ?)
         ON CONFLICT(user) DO UPDATE SET lat=excluded.lat, lng=excluded.lng, district=excluded.district, updated_at=excluded.updated_at`, user, lat, lng, district, iso());
  } else {
    lat = lng = null;
    const l = q1('SELECT * FROM locations WHERE user = ?', user);
    const hidden = l?.hidden_until && new Date(l.hidden_until) > new Date();
    if (l && !hidden && minsSince(l.updated_at) < 120) district = l.district;
  }
  run('INSERT INTO statuses (user, kind, text, district, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', user, kind, text, district, lat, lng, iso());
  if (k.s) cats.setState(user, k.s[0], k.s[1]);
  logEvent(user, 'activity', null);

  const to = partnerOf(user);
  const quiet = inQuietHours(q1('SELECT * FROM users WHERE id = ?', to));
  const title = kind === 'diger' ? `${k.e} ${NAME[user]}: ${text}` : `${k.e} ${k.t(NAME[user])}`;
  const bodyText = [district && `Şu an ${locative(district)}`, kind !== 'diger' && text].filter(Boolean).join(' · ') || 'Yasya';
  await notify(to, { title, body: bodyText, sound: !quiet && kind !== 'uyuyorum', data: { type: 'status', kind, from: user } });
  return { me: view(user), partner: view(to) };
});

module.exports = { STATUSES, statusView: view };
