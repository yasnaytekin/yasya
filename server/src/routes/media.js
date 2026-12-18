// Filmler, kediler, widget özeti, statik dosyalar
const fs = require('node:fs');
const path = require('node:path');
const { add, raw } = require('../http');
const { q, q1, dayOf, fail, partnerOf, NAME, USERS, ROOT, iso } = require('../core');
const cats = require('../cats');
const pet = require('../pet');
const { locView, distanceView } = require('./life');
const { POKES } = require('./social');
const { refreshWidgets, notify } = require('../push');

const REASONS = {
  asya_sevdi: 'Asya 4+ verdi', yasin_sevdi: 'Yasin 4+ verdi', watchlist_asya: "Asya'nın listesinde", watchlist_yasin: "Yasin'in listesinde",
  top500: 'Letterboxd en iyi 500', most_fans: 'En çok hayranı olanlar', horror250: 'En iyi 250 korku', crime250: 'En iyi 250 suç',
};
const prettyReasons = r => (r || '').split(',').filter(Boolean).map(k => REASONS[k] || k);

// ================================================================ FİLMLER
function tonight(maxRuntime) {
  const rows = q(`SELECT * FROM v_tonight_pool WHERE (? IS NULL OR runtime IS NULL OR runtime <= ?)`, maxRuntime ?? null, maxRuntime ?? null);
  if (!rows.length) return null;
  const w = r => (/sevdi/.test(r.reasons) ? 4 : 0) + (/watchlist/.test(r.reasons) ? 3 : 0) + 1;
  let t = Math.random() * rows.reduce((s, r) => s + w(r), 0);
  const pick = rows.find(r => (t -= w(r)) <= 0) || rows[0];
  return { ...pick, reasons: prettyReasons(pick.reasons), poolSize: rows.length };
}
// "Senin listende, partner izlemiş": her gün farklı filmler öne çıksın (tarih tohumlu, yüksek puanlılar daha şanslı)
function crossover(owner, day = dayOf()) {
  const rows = q('SELECT * FROM v_watchlist_crossover WHERE owner = ? ORDER BY slug', owner);
  const seed = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h / 4294967296; };
  return rows.map(r => ({ r, k: seed(day + owner + r.slug) * (1 + (r.rating || 3) / 5 + (r.liked ? .4 : 0)) }))
    .sort((a, b) => b.k - a.k).map(x => x.r);
}
const lastNight = () => q1('SELECT * FROM v_last_film_night');
function race() {
  const rows = Object.fromEntries(q('SELECT * FROM v_cat_race_2026').map(r => [r.user, r]));
  const out = {};
  for (const u of USERS) out[u] = { films: rows[u]?.films || 0, lastWatch: rows[u]?.last_watch || null, ...cats.filmWeight(u) };
  out.leader = out.asya.films === out.yasin.films ? null : out.asya.films > out.yasin.films ? 'asya' : 'yasin';
  out.gap = Math.abs(out.asya.films - out.yasin.films);
  return out;
}
function randomReview(of) {
  return q1(`SELECT r.user, r.slug, f.name, r.rating, r.text, r.review_date, m.poster_url FROM lb_reviews r JOIN lb_films f USING(slug)
             LEFT JOIN lb_film_meta m ON m.slug = r.slug WHERE r.user = ? AND LENGTH(r.text) BETWEEN 8 AND 220 ORDER BY RANDOM() LIMIT 1`, of);
}

// Günün filmi: kişiye özel, gün boyunca aynı kalır (tarih tohumlu seçim), widget'ta 'Yarın yeni öneri'.
// Bakan kişinin izlediği filmler hiç gelmez: Yasin'e Asya'nın sevip onun izlemediği, Asya'ya Yasin'inki önerilir.
function todayFilm(user, day = dayOf()) {
  const rows = q(`SELECT * FROM v_tonight_pool WHERE (runtime IS NULL OR runtime <= 150)
                    AND slug NOT IN (SELECT slug FROM lb_ratings WHERE user = ?) AND slug NOT IN (SELECT slug FROM lb_diary WHERE user = ?)
                    AND reasons NOT LIKE ? ORDER BY slug`, user, user, `%${user}_sevdi%`);
  if (!rows.length) return null;
  let h = 2166136261; for (const c of 'yasya' + user + day) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  // karşı tarafın sevdiği ve senin izleme listendekiler öne çıkar
  const w = r => (r.reasons.includes(`${partnerOf(user)}_sevdi`) ? 5 : 0) + (r.reasons.includes(`watchlist_${user}`) ? 3 : /watchlist/.test(r.reasons) ? 2 : 0) + 1;
  let t = (h / 4294967296) * rows.reduce((s, r) => s + w(r), 0);
  const pick = rows.find(r => (t -= w(r)) <= 0) || rows[0];
  return { ...pick, title: pick.name.replace(/\s*\(\d{4}\)$/, ''), reasons: prettyReasons(pick.reasons), day };
}
add('GET', '/films/today', ({ user }) => todayFilm(user) || fail(404, 'Havuz boş'));
add('GET', '/films/tonight', ({ query }) => tonight(query.max ? +query.max : null) || fail(404, 'Havuz boş'));
add('GET', '/films/crossover', ({ user }) => crossover(user));
add('GET', '/films/last-night', () => lastNight());
add('GET', '/films/race', () => race());
add('GET', '/films/review', ({ user, query }) => randomReview(query.of || partnerOf(user)));
add('GET', '/films/common', () => q('SELECT * FROM v_common_films ORDER BY diff DESC LIMIT 50'));

// ================================================================ KEDİLER
add('GET', '/cats/options', () => cats.Cats.OPTIONS, { auth: false });
add('GET', '/cats/:who', ({ params }) => {
  if (!USERS.includes(params.who)) fail(404, 'Kedi yok');
  return { profile: cats.profile(params.who), weights: cats.weights(params.who), scene: { film: cats.autoScene(params.who, 'film'), food: cats.autoScene(params.who, 'food'), steps: cats.autoScene(params.who, 'steps') } };
});
// /cats/asya/film.svg  /cats/yasin/food.svg?scene=uyku
add('GET', '/cats/:who/:file', ({ params, query }) => {
  const m = params.file.match(/^(film|food|steps)\.svg$/);
  if (!USERS.includes(params.who) || !m) fail(404, 'Resim yok');
  return raw(cats.render(params.who, m[1], query.scene, query.anim === '1' ? { anim: true, uid: 'p' } : {}), { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
});
// Salon: ortak koltuk ve arka plan
add('GET', '/home/options', () => cats.Room.OPTIONS, { auth: false });
add('GET', '/home/style', () => cats.homeStyle());
add('PUT', '/home/style', async ({ user, body }) => {
  const before = cats.homeStyle();
  const st = cats.setHomeStyle(user, body || {});
  const changed = st.sofa !== before.sofa ? `Yeni koltuk: ${cats.Room.OPTIONS.sofa[st.sofa]}` : st.bg !== before.bg ? `Yeni arka plan: ${cats.Room.OPTIONS.bg[st.bg]}` : null;
  if (changed) await notify(partnerOf(user), { title: `${NAME[user]} salonu değiştirdi`, body: changed, data: { type: 'home' }, sound: false });
  await refreshWidgets(USERS);
  return st;
});
// /home/scene.svg?anim=0&sofa=bulut&bg=gece (önizleme için sofa/bg verilebilir)
add('GET', '/home/scene.svg', ({ query }) => raw(cats.renderHome({ sofa: query.sofa, bg: query.bg, anim: query.anim !== '0' }), { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }), { auth: false });
add('PUT', '/cats/me/profile', async ({ user, body }) => { const p = cats.setProfile(user, body); await refreshWidgets(USERS); return p; });
add('POST', '/cats/me/state', async ({ user, body }) => {
  const minutes = Math.min(24 * 60, Math.max(1, +body.minutes || 120));
  const s = cats.setState(user, body.scene || 'normal', body.scene === 'normal' ? 0 : minutes);
  await refreshWidgets(USERS);
  return s;
});

// ================================================================ WIDGET ÖZETİ (tek istek)
add('GET', '/widgets/summary', ({ user }) => {
  const partner = partnerOf(user);
  const catOf = u => ({
    name: NAME[u], profile: cats.profile(u), weights: cats.weights(u),
    scene: { film: cats.autoScene(u, 'film').scene, food: cats.autoScene(u, 'food').scene, steps: cats.autoScene(u, 'steps').scene },
    images: { film: `/cats/${u}/film.svg`, food: `/cats/${u}/food.svg`, steps: `/cats/${u}/steps.svg` },
  });
  const lastIn = q1('SELECT kind, created_at, seen_at FROM pokes WHERE to_user = ? ORDER BY id DESC LIMIT 1', user);
  const stepsToday = Object.fromEntries(USERS.map(u => [u, q1('SELECT steps FROM steps_daily WHERE user = ? AND day = ?', u, dayOf())?.steps || 0]));
  const foodToday = Object.fromEntries(USERS.map(u => [u, q('SELECT kind, COUNT(*) n FROM food_logs WHERE user = ? AND day = ? GROUP BY kind', u, dayOf())]));
  const nextPlace = q1(`SELECT id, name, district, created_by FROM places WHERE status = 'gidilecek' ORDER BY id DESC LIMIT 1`);
  return {
    generatedAt: iso(), me: user, partner,
    cats: { [user]: catOf(user), [partner]: catOf(partner) },
    poke: { lastIn: lastIn ? { ...lastIn, text: (POKES[lastIn.kind]?.t(NAME[partner]) || '').trim() } : null, unseen: q1('SELECT COUNT(*) n FROM pokes WHERE to_user = ? AND seen_at IS NULL', user).n },
    location: { partner: locView(partner), distance: distanceView() },
    steps: { today: stepsToday, leader: stepsToday.asya === stepsToday.yasin ? null : stepsToday.asya > stepsToday.yasin ? 'asya' : 'yasin' },
    food: { today: foodToday },
    pet: { ...pet.view(), image: '/pet.svg' },
    home: { ...cats.homeStyle(), image: '/home/scene.svg' },
    water: require('./care').waterView(),
    battery: require('./care').batteryView(),
    places: { next: nextPlace, count: q1(`SELECT COUNT(*) n FROM places WHERE status = 'gidilecek'`).n },
    photos: require('./together').dayView(dayOf(), user),
    status: { me: require('./status').statusView(user), partner: require('./status').statusView(partner) },
    films: { lastNight: lastNight(), crossover: crossover(user).slice(0, 4), race: race(), tonight: tonight(150), today: todayFilm(user), review: randomReview(partner) },
  };
});

// ================================================================ STATİK (kedi stüdyosu)
const STATIC = {
  '/studio': ['assets/cats/studio.html', 'text/html; charset=utf-8'],
  '/yasya-cats.js': ['assets/cats/yasya-cats.js', 'text/javascript; charset=utf-8'],
};
for (const [url, [file, type]] of Object.entries(STATIC)) {
  add('GET', url, () => {
    const p = path.join(ROOT, '..', file);
    if (!fs.existsSync(p)) fail(404, 'Dosya yok');
    return raw(fs.readFileSync(p), { 'Content-Type': type });
  }, { auth: false });
}
add('GET', '/', () => ({ app: 'yasya', ok: true }), { auth: false });
