// Yemek, adım, konum, harita, yerler, ortak yavru
const { add, raw } = require('../http');
const { q, q1, run, iso, dayOf, daysAgo, fail, partnerOf, NAME, USERS, logEvent, minsSince, r1 } = require('../core');
const { notify, refreshWidgets } = require('../push');
const { FOOD_KINDS, weights } = require('../cats');
const { haversineKm, districtOf, midpoint } = require('../geo');
const pet = require('../pet');

const num = (v, lo, hi, name) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) fail(400, `${name} geçersiz`); return n; };
const str = (v, max) => (v == null || v === '' ? null : String(v).slice(0, max));
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d);

// ================================================================ YEMEK
add('GET', '/food/kinds', () => Object.fromEntries(Object.entries(FOOD_KINDS).map(([k, v]) => [k, v.ad])), { auth: false });

add('POST', '/food', async ({ user, body }) => {
  const kind = body.kind;
  if (!FOOD_KINDS[kind]) fail(400, 'Geçersiz yemek türü');
  const amount = body.amount == null || body.amount === '' ? null : num(body.amount, 0, 100000, 'Tutar');
  const at = iso();
  // yerken neredeydin: son 30 dakikadaki konum (birlikte mi yediniz kararı için)
  const here = q1('SELECT lat, lng, updated_at FROM locations WHERE user = ?', user);
  const fresh = here?.lat != null && minsSince(here.updated_at) <= 30;
  const item = str(body.item, 80);   // "ne yedin?" cevabı
  const r = run('INSERT INTO food_logs (user, kind, place, amount, note, day, created_at, lat, lng, item) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    user, kind, str(body.place, 80), amount, str(body.note, 200), dayOf(), at, fresh ? here.lat : null, fresh ? here.lng : null, item);
  pet.apply('food_log', user);
  // "Birlikte yedik": diğerine de aynı anda kayıt düşer, böylece birlikte yenen öğün sayılır
  if (body.together) {
    run('INSERT INTO food_logs (user, kind, place, amount, note, day, created_at, item) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      partnerOf(user), kind, str(body.place, 80), null, 'birlikte', dayOf(), at, item);
    pet.apply('together', user);
    await notify(partnerOf(user), { title: `${NAME[user]} birlikte yediğinizi yazdı`, body: 'Sana da bir porsiyon eklendi', data: { type: 'food', kind, from: user } });
    return { id: Number(r.lastInsertRowid), weight: weights(user).food, together: true };
  }
  logEvent(user, 'activity', null);
  // her yemek kaydı partnere haber verir (sipariş sesli, diğerleri sessiz)
  const kindAd = FOOD_KINDS[kind]?.ad || kind;
  const what = [item, body.place ? String(body.place).slice(0, 60) : null].filter(Boolean).join(' · ');
  await notify(partnerOf(user), kind === 'siparis'
    ? { title: `${NAME[user]} sipariş verdi`, body: what || 'Kedisi biraz daha tombullaştı', data: { type: 'food', kind, from: user } }
    : { title: `${NAME[user]} yemek yedi`, body: what ? `${kindAd}: ${what}` : kindAd, data: { type: 'food', kind, from: user }, sound: false });
  return { id: Number(r.lastInsertRowid), weight: weights(user).food };
});

add('DELETE', '/food/:id', async ({ user, params }) => {
  const r = run('DELETE FROM food_logs WHERE id = ? AND user = ?', +params.id, user);
  if (!r.changes) fail(404, 'Kayıt yok');
  await refreshWidgets(USERS);
  return { ok: true };
});

add('GET', '/food', ({ query }) => {
  const days = Math.min(90, +query.days || 7);
  return q('SELECT id, user, kind, place, amount, note, item, day, created_at FROM food_logs WHERE day > ? ORDER BY id DESC', daysAgo(days));
});

// Birlikte yenen öğün: "Birlikte yiyoruz" ile girilenler ya da yarım saat içinde girilip
// o anki konumları 300 metreden yakın olanlar. Aynı saatte farklı yerlerde yemek sayılmaz.
function togetherMeals(since) {
  const a = q(`SELECT * FROM food_logs WHERE user = 'asya' AND day > ?`, since);
  const y = q(`SELECT * FROM food_logs WHERE user = 'yasin' AND day > ?`, since);
  const used = new Set(); let n = 0;
  for (const f of a) {
    const t = Date.parse(f.created_at);
    const m = y.find(g => !used.has(g.id) && g.day === f.day && Math.abs(Date.parse(g.created_at) - t) < 30 * 60000 && (
      (f.note === 'birlikte' || g.note === 'birlikte') && Math.abs(Date.parse(g.created_at) - t) < 5000 ||
      (f.lat != null && g.lat != null && haversineKm(f, g) < 0.3)));
    if (m) { used.add(m.id); n++; }
  }
  return n;
}

add('GET', '/food/stats', ({ query }) => {
  const days = Math.min(365, +query.days || 7), since = daysAgo(days);
  const per = {};
  for (const u of USERS) {
    const rows = q('SELECT kind, COUNT(*) n, SUM(amount) tl FROM food_logs WHERE user = ? AND day > ? GROUP BY kind', u, since);
    const by = Object.fromEntries(rows.map(r => [r.kind, r.n]));
    const score = rows.reduce((s, r) => s + (FOOD_KINDS[r.kind]?.w ?? 1) * r.n, 0);
    const topPlace = q1(`SELECT place, COUNT(*) n FROM food_logs WHERE user = ? AND day > ? AND place IS NOT NULL GROUP BY place ORDER BY n DESC LIMIT 1`, u, since);
    per[u] = {
      total: rows.reduce((s, r) => s + r.n, 0), byKind: by, score: r1(score),
      spent: Math.round(rows.reduce((s, r) => s + (r.tl || 0), 0)),
      topPlace: topPlace?.place || null,
      orderDays: q1(`SELECT COUNT(DISTINCT day) n FROM food_logs WHERE user = ? AND day > ? AND kind = 'siparis'`, u, since).n,
      weight: weights(u).food,
    };
  }
  const series = [];
  for (let i = days - 1; i >= 0 && series.length < 31; i--) {
    const d = daysAgo(i);
    const row = { day: d };
    for (const u of USERS) row[u] = q1('SELECT COUNT(*) n FROM food_logs WHERE user = ? AND day = ?', u, d).n;
    series.push(row);
  }
  const [a, y] = [per.asya.score, per.yasin.score];
  const obur = a === y ? null : a > y ? 'asya' : 'yasin';
  const together = togetherMeals(since);
  return { days, per, obur, oburText: obur ? `${NAME[obur]}'nın kedisi daha tombul 🐷` : 'Berabere', togetherMeals: together, series };
});

// ================================================================ ADIM
add('POST', '/steps', async ({ user, body }) => {
  const day = body.day || dayOf();
  if (!isDay(day) || day > dayOf()) fail(400, 'Gün geçersiz');
  const steps = Math.round(num(body.steps, 0, 150000, 'Adım'));
  const prev = q1('SELECT steps FROM steps_daily WHERE user = ? AND day = ?', user, day)?.steps || 0;
  const next = body.force ? steps : Math.max(prev, steps);
  run(`INSERT INTO steps_daily (user, day, steps, source, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user, day) DO UPDATE SET steps = excluded.steps, source = excluded.source, updated_at = excluded.updated_at`, user, day, next, str(body.source, 30), iso());
  const k = Math.floor(next / 1000) - Math.floor(prev / 1000);
  if (k > 0 && day === dayOf()) pet.apply('walk_1k', user, k);
  if (prev < 10000 && next >= 10000 && day === dayOf()) await notify(partnerOf(user), { title: `🏃 ${NAME[user]} 10.000 adımı geçti`, body: 'Kedisi incelmeye başladı', data: { type: 'steps', from: user } });
  else if (k > 0) await refreshWidgets(USERS);
  return { day, steps: next, weight: weights(user).steps };
});

add('GET', '/steps', ({ query }) => {
  const days = Math.min(60, +query.days || 7);
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = daysAgo(i), row = { day: d };
    for (const u of USERS) row[u] = q1('SELECT steps FROM steps_daily WHERE user = ? AND day = ?', u, d)?.steps || 0;
    series.push(row);
  }
  const today = series[series.length - 1];
  const total = u => series.reduce((s, r) => s + r[u], 0);
  const leader = today.asya === today.yasin ? null : today.asya > today.yasin ? 'asya' : 'yasin';
  return {
    today: { asya: today.asya, yasin: today.yasin, leader, gap: Math.abs(today.asya - today.yasin) },
    total: { asya: total('asya'), yasin: total('yasin') },
    weight: { asya: weights('asya').steps, yasin: weights('yasin').steps },
    series,
  };
});

// ================================================================ KONUM
function locView(u) {
  const l = q1('SELECT * FROM locations WHERE user = ?', u);
  if (!l || l.lat == null) return { user: u, known: false };
  const hidden = l.hidden_until && new Date(l.hidden_until) > new Date();
  return {
    user: u, known: true, hidden: !!hidden,
    lat: hidden ? null : l.lat, lng: hidden ? null : l.lng, accuracy: hidden ? null : l.accuracy,
    district: hidden ? null : l.district,
    updatedAgoMin: Math.round(minsSince(l.updated_at)),
    live: !!(l.live_until && new Date(l.live_until) > new Date()),
    liveUntil: l.live_until,
  };
}
function distanceView() {
  const a = q1('SELECT * FROM locations WHERE user = ?', 'asya'), y = q1('SELECT * FROM locations WHERE user = ?', 'yasin');
  if (!a?.lat || !y?.lat) return null;
  const hidden = [a, y].some(l => l.hidden_until && new Date(l.hidden_until) > new Date());
  if (hidden) return { km: null, hidden: true };
  const km = haversineKm(a, y);
  return { km: km < 10 ? r1(km) : Math.round(km), meters: Math.round(km * 1000), together: km < 0.15, hidden: false };
}

// Birlikte bulunulan yeri tespit et: ikisi de 15 dk içinde konum göndermiş ve 150 m'den yakınsa
async function detectVisit() {
  const a = q1('SELECT * FROM locations WHERE user = ?', 'asya'), y = q1('SELECT * FROM locations WHERE user = ?', 'yasin');
  if (!a?.lat || !y?.lat || minsSince(a.updated_at) > 15 || minsSince(y.updated_at) > 15) return null;
  if (haversineKm(a, y) > 0.15) return null;
  const m = midpoint(a, y);
  const open = q('SELECT * FROM visits WHERE last_seen > ? ORDER BY id DESC', new Date(Date.now() - 30 * 60000).toISOString())
    .find(v => haversineKm(v, m) < 0.2);
  if (!open) {
    const r = run('INSERT INTO visits (lat, lng, district, started_at, last_seen) VALUES (?, ?, ?, ?, ?)', m.lat, m.lng, districtOf(m.lat, m.lng), iso(), iso());
    return { id: Number(r.lastInsertRowid), new: true };
  }
  run('UPDATE visits SET last_seen = ? WHERE id = ?', iso(), open.id);
  if (!open.confirmed && minsSince(open.started_at) >= 20) {
    const place = q(`SELECT * FROM places WHERE status = 'gidilecek'`).find(p => haversineKm(p, open) < 0.15);
    run('UPDATE visits SET confirmed = 1, place_id = ?, name = COALESCE(name, ?) WHERE id = ?', place?.id ?? null, place?.name ?? null, open.id);
    pet.apply('together');
    const stamped = require('../stamps').autoStamp(open.district, open.id);
    if (stamped) for (const u of USERS) await notify(u, { title: `🛂 Yeni damga: ${stamped}`, body: 'Pasaportunuza yeni bir semt eklendi', data: { type: 'stamp', district: stamped } });
    if (place) {
      run(`UPDATE places SET status = 'gittik', visited_at = ? WHERE id = ?`, iso(), place.id);
      for (const u of USERS) await notify(u, { title: `🎉 ${place.name}`, body: 'Listedeki yere sonunda gittiniz!', data: { type: 'place_visited', id: place.id } });
    } else await refreshWidgets(USERS);
    return { id: open.id, confirmed: true, place: place?.name };
  }
  return { id: open.id };
}

add('POST', '/location', async ({ user, body }) => {
  const lat = num(body.lat, -90, 90, 'lat'), lng = num(body.lng, -180, 180, 'lng');
  const acc = body.accuracy == null ? null : num(body.accuracy, 0, 100000, 'accuracy');
  const prev = q1('SELECT * FROM locations WHERE user = ?', user);
  const district = districtOf(lat, lng);
  run(`INSERT INTO locations (user, lat, lng, accuracy, district, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user) DO UPDATE SET lat=excluded.lat, lng=excluded.lng, accuracy=excluded.accuracy, district=excluded.district, updated_at=excluded.updated_at`,
    user, lat, lng, acc, district, iso());
  run('INSERT INTO location_history (user, lat, lng, at) VALUES (?, ?, ?, ?)', user, lat, lng, iso());
  if (Math.random() < 0.01) run('DELETE FROM location_history WHERE at < ?', new Date(Date.now() - 400 * 86400000).toISOString());
  const visit = await detectVisit();
  const partner = partnerOf(user);
  const moved = !prev?.lat || haversineKm(prev, { lat, lng }) > 0.5;
  if (!visit?.confirmed && (prev?.district !== district || moved)) await notify(partner, { data: { type: 'location' }, refresh: true });
  const pl = q1('SELECT live_until FROM locations WHERE user = ?', partner);
  return { district, distance: distanceView(), visit, partnerWantsLive: !!(pl?.live_until && new Date(pl.live_until) > new Date()) };
});

add('POST', '/location/hide', async ({ user, body }) => {
  const minutes = num(body.minutes ?? 60, 0, 7 * 24 * 60, 'Dakika');
  run(`INSERT INTO locations (user, hidden_until) VALUES (?, ?) ON CONFLICT(user) DO UPDATE SET hidden_until = excluded.hidden_until`,
    user, minutes ? new Date(Date.now() + minutes * 60000).toISOString() : null);
  await refreshWidgets(partnerOf(user));
  return locView(user);
});

add('POST', '/location/live', async ({ user, body }) => {
  const minutes = num(body.minutes ?? 45, 0, 240, 'Dakika');
  run(`INSERT INTO locations (user, live_until) VALUES (?, ?) ON CONFLICT(user) DO UPDATE SET live_until = excluded.live_until`,
    user, minutes ? new Date(Date.now() + minutes * 60000).toISOString() : null);
  if (minutes) await notify(partnerOf(user), { title: `🚶 ${NAME[user]} yola çıktı`, body: `${minutes} dakika boyunca canlı konum`, data: { type: 'live', from: user } });
  return locView(user);
});

add('GET', '/location', ({ user }) => ({ me: locView(user), partner: locView(partnerOf(user)), distance: distanceView() }));

// ================================================================ YERLER ("buraya gidelim")
add('GET', '/places', ({ query }) => {
  const st = query.status;
  return st ? q('SELECT * FROM places WHERE status = ? ORDER BY id DESC', st) : q('SELECT * FROM places ORDER BY status, id DESC');
});
add('POST', '/places', async ({ user, body }) => {
  const name = str(body.name, 80) || fail(400, 'İsim gerekli');
  const lat = num(body.lat, -90, 90, 'lat'), lng = num(body.lng, -180, 180, 'lng');
  const district = districtOf(lat, lng);
  const r = run('INSERT INTO places (created_by, name, lat, lng, district, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', user, name, lat, lng, district, str(body.note, 300), iso());
  await notify(partnerOf(user), { title: `📍 ${NAME[user]}: buraya gidelim`, body: `${name} · ${district}`, data: { type: 'place', id: Number(r.lastInsertRowid) } });
  return q1('SELECT * FROM places WHERE id = ?', Number(r.lastInsertRowid));
});
add('PATCH', '/places/:id', async ({ params, body }) => {
  const p = q1('SELECT * FROM places WHERE id = ?', +params.id) || fail(404, 'Yer yok');
  const status = body.status ?? p.status;
  if (!['gidilecek', 'gittik', 'begenmedik'].includes(status)) fail(400, 'Durum geçersiz');
  run('UPDATE places SET name = ?, note = ?, status = ?, visited_at = ? WHERE id = ?',
    str(body.name, 80) ?? p.name, body.note !== undefined ? str(body.note, 300) : p.note, status, status !== 'gidilecek' ? p.visited_at || iso() : null, p.id);
  await refreshWidgets(USERS);
  return q1('SELECT * FROM places WHERE id = ?', p.id);
});
add('DELETE', '/places/:id', ({ params }) => { run('DELETE FROM places WHERE id = ?', +params.id); return { ok: true }; });

add('GET', '/visits', ({ query }) => q('SELECT * FROM visits WHERE confirmed = 1 ORDER BY id DESC LIMIT ?', Math.min(500, +query.limit || 100)));
add('PATCH', '/visits/:id', ({ params, body }) => { run('UPDATE visits SET name = ? WHERE id = ?', str(body.name, 80), +params.id); return q1('SELECT * FROM visits WHERE id = ?', +params.id); });

// Harita ekranı için hepsi bir arada
add('GET', '/map', () => ({
  people: USERS.map(locView), distance: distanceView(),
  places: q('SELECT * FROM places ORDER BY id DESC'),
  visits: q('SELECT id, lat, lng, district, name, started_at, last_seen FROM visits WHERE confirmed = 1 ORDER BY id DESC LIMIT 300'),
  center: { lat: 41.015, lng: 28.98, zoom: 10 },
}));

// ================================================================ ORTAK YAVRU
add('GET', '/pet', () => pet.view());
add('GET', '/pet.svg', () => raw(pet.svg(), { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }));
add('POST', '/pet/:action', async ({ user, params }) => {
  if (!['feed', 'play', 'pet', 'sleep'].includes(params.action)) fail(400, 'Eylem feed, play, pet ya da sleep olmalı');
  const v = pet.apply(params.action, user);
  logEvent(user, 'activity', null);
  await refreshWidgets(partnerOf(user));
  return v;
});
add('PUT', '/pet', ({ body }) => pet.rename(body.name, body.fur, body.eyes));

module.exports = { locView, distanceView };
