// Mısır'ın odası (pati ekonomisi) + eski filmlerden kulüp istatistikleri
const { add, raw } = require('../http');
const { q, q1, run, iso, fail, NAME, USERS, logEvent } = require('../core');
const { refreshWidgets } = require('../push');

// ---------------------------------------------------------------- ODA
// Pati, birlikte yaptığınız her şeyden kazanılır; ikinizin ortak kesesi.
const fs = require('node:fs');
const path = require('node:path');
const CATS_DIR = path.join(__dirname, '..', '..', '..', 'assets', 'cats');
const PetRoom = require(path.join(CATS_DIR, 'yasya-petroom.js'));
const pet = require('../pet');
const { dayOf, partnerOf } = require('../core');
const CATALOG = PetRoom.CATALOG;
const BYKEY = Object.fromEntries(CATALOG.map(c => [c.key, c]));
const EARN = 'dürt +1 · yemek +2 · 10.000 adım +10 · film gecesi +20 · günün fotoğrafı +5';

function earned() {
  const n = (sql, ...a) => q1(sql, ...a).n || 0;
  return n('SELECT COUNT(*) n FROM pokes')
    + 2 * n('SELECT COUNT(*) n FROM food_logs')
    + 10 * n('SELECT COUNT(*) n FROM steps_daily WHERE steps >= 10000')
    + 20 * n(`SELECT COUNT(*) n FROM v_watched_together WHERE watched_date >= '2026-10-21'`)
    + 5 * n('SELECT COUNT(*) n FROM daily_photos');
}
function roomView() {
  const rows = Object.fromEntries(q('SELECT * FROM room_items').map(r => [r.key, r]));
  const owned = k => k in rows || BYKEY[k].price === 0;
  const spent = CATALOG.filter(c => c.key in rows).reduce((s, c) => s + c.price, 0);
  const total = earned();
  const st = q1('SELECT wall, floor FROM room_style WHERE id = 1') || {};
  return {
    pati: Math.max(0, total - spent), earned: total, earn: EARN,
    style: { wall: st.wall || 'yesil', floor: st.floor || 'parke' },
    items: CATALOG.map(c => {
      const r = rows[c.key];
      return { key: c.key, name: c.name, price: c.price, cat: c.cat, owned: owned(c.key),
        placed: r ? r.placed !== 0 : true, x: r?.x ?? null, y: r?.y ?? null, flip: r?.flip ? 1 : 0, variant: r?.variant || 0 };
    }),
  };
}
add('GET', '/room', () => roomView());
add('POST', '/room/buy', async ({ user, body }) => {
  const item = BYKEY[body.key]; if (!item) fail(404, 'Böyle bir eşya yok');
  const v = roomView();
  if (v.items.find(i => i.key === item.key).owned && (item.price === 0 || q1('SELECT key FROM room_items WHERE key = ?', item.key))) return v;
  if (v.pati < item.price) fail(400, `${item.price - v.pati} pati daha lazım`);
  run('INSERT OR IGNORE INTO room_items (key, bought_by, bought_at) VALUES (?, ?, ?)', item.key, user, iso());
  logEvent(user, 'room_buy', { key: item.key });
  await refreshWidgets(USERS);
  return roomView();
});
// eşyaların yeri, yönü, rengi; depoya kaldırma
add('POST', '/room/layout', ({ body }) => {
  const list = Array.isArray(body.items) ? body.items.slice(0, 100) : fail(400, 'items listesi gerekli');
  const v = roomView(); const own = new Set(v.items.filter(i => i.owned).map(i => i.key));
  const num = (x, a, b) => (typeof x === 'number' && isFinite(x) ? Math.max(a, Math.min(b, x)) : null);
  for (const it of list) {
    const c = BYKEY[it.key]; if (!c || c.theme || !own.has(it.key)) continue;
    run('INSERT OR IGNORE INTO room_items (key, bought_by, bought_at) VALUES (?, NULL, ?)', it.key, iso());
    run('UPDATE room_items SET x = ?, y = ?, flip = ?, variant = ?, placed = ? WHERE key = ?',
      num(it.x, 0, 400), num(it.y, 0, 440), it.flip ? 1 : 0, Math.max(0, Math.min((c.variants || 1) - 1, it.variant | 0)), it.placed === 0 ? 0 : 1, it.key);
  }
  return roomView();
});
add('POST', '/room/style', ({ body }) => {
  const v = roomView(); const own = new Set(v.items.filter(i => i.owned).map(i => i.key));
  let { wall, floor } = v.style;
  if (body.wall) { if (!own.has('duvar_' + body.wall)) fail(400, 'Bu duvar sende yok'); wall = body.wall; }
  if (body.floor) { if (!own.has('zemin_' + body.floor)) fail(400, 'Bu zemin sende yok'); floor = body.floor; }
  run('INSERT INTO room_style (id, wall, floor) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET wall = excluded.wall, floor = excluded.floor', wall, floor);
  return roomView();
});
// eşyayla oynayınca biraz mutluluk (2 dakikada bir)
add('POST', '/room/play', ({ user, body }) => {
  if (!BYKEY[body.key]) fail(404, 'Böyle bir eşya yok');
  const last = q1(`SELECT at FROM pet_log WHERE action = 'toy' ORDER BY id DESC LIMIT 1`);
  if (last && (Date.now() - new Date(last.at)) < 120000) return { pet: pet.view(), counted: false };
  return { pet: pet.apply('toy', user), counted: true };
});

// Odanın sayfası (iki uygulamada da WebView içinde açılır)
let PAGE = null;
function page() {
  if (!PAGE || process.env.NODE_ENV === 'development') {
    PAGE = PetRoom.page(fs.readFileSync(path.join(CATS_DIR, 'yasya-cats.js'), 'utf8'), fs.readFileSync(path.join(CATS_DIR, 'yasya-petroom.js'), 'utf8'));
  }
  return PAGE;
}
add('GET', '/pet/room.html', () => raw(page(), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }));
add('GET', '/pet/room/state', ({ user }) => {
  const p = q1('SELECT fur, eyes FROM pet WHERE id = 1') || {};
  const partner = partnerOf(user), today = dayOf();
  const steps = u => (q1('SELECT steps FROM steps_daily WHERE user = ? AND day = ?', u, today) || {}).steps || 0;
  const film = q1(`SELECT c.name, m.poster_url FROM v_watched_together c LEFT JOIN lb_film_meta m ON m.slug = c.slug ORDER BY c.watched_date DESC LIMIT 1`);
  const days = Math.floor((new Date(today + 'T12:00:00Z') - new Date('2026-10-21T12:00:00Z')) / 86400000);
  return {
    room: roomView(),
    pet: { ...pet.view(), fur: p.fur || 'sarman', eyes: p.eyes || null },
    names: { me: NAME[user], partner: NAME[partner] },
    cover: '/cover.jpg',
    facts: { stepsMe: steps(user), stepsPartner: steps(partner), film: film?.name || null, poster: film?.poster_url || null, days: days > 0 ? days : null },
  };
});

// ---------------------------------------------------------------- FİLM GEÇMİŞİ
const META = `LEFT JOIN lb_film_meta m ON m.slug = c.slug`;
add('GET', '/club/history', () => {
  const common = q(`SELECT c.slug, c.name, c.asya, c.yasin, c.diff, m.year, m.poster_url FROM v_common_films c ${META} WHERE c.asya IS NOT NULL AND c.yasin IS NOT NULL`);
  const together = q(`SELECT c.slug, c.name, c.watched_date, c.asya, c.yasin, m.year, m.poster_url, m.runtime FROM v_watched_together c ${META} ORDER BY c.watched_date DESC`);
  const per = Object.fromEntries(USERS.map(u => {
    const r = q1('SELECT COUNT(*) n, AVG(rating) avg, SUM(liked) liked FROM lb_ratings WHERE user = ?', u);
    const y = q1(`SELECT COUNT(*) n FROM lb_diary WHERE user = ? AND watched_date LIKE '2026-%'`, u).n;
    const fives = q1('SELECT COUNT(*) n FROM lb_ratings WHERE user = ? AND rating = 5', u).n;
    const dir = q1(`SELECT m.directors d, COUNT(*) n FROM lb_ratings r JOIN lb_film_meta m ON m.slug = r.slug WHERE r.user = ? AND m.directors IS NOT NULL AND m.directors != '' GROUP BY m.directors ORDER BY n DESC LIMIT 1`, u);
    return [u, { films: r.n, avg: r.avg == null ? null : Math.round(r.avg * 100) / 100, liked: r.liked || 0, year: y, fives, director: dir ? { name: dir.d, n: dir.n } : null }];
  }));
  const card = f => ({ slug: f.slug, name: f.name, year: f.year, poster_url: f.poster_url, asya: f.asya, yasin: f.yasin, watched_date: f.watched_date || null });
  const meanDiff = common.length ? common.reduce((s, f) => s + f.diff, 0) / common.length : null;
  const same = common.filter(f => f.diff === 0).length;
  return {
    commonCount: common.length,
    togetherCount: together.length,
    togetherMinutes: together.reduce((s, f) => s + (f.runtime || 0), 0),
    agreement: meanDiff == null ? null : Math.round(Math.max(0, 100 - meanDiff * 25)),   // 0 fark = %100, 4 yıldız fark = %0
    sameRating: same,
    bothLoved: common.filter(f => f.asya >= 4 && f.yasin >= 4).sort((a, b) => (b.asya + b.yasin) - (a.asya + a.yasin)).slice(0, 6).map(card),
    fights: [...common].sort((a, b) => b.diff - a.diff).filter(f => f.diff >= 1.5).slice(0, 6).map(card),
    together: together.slice(0, 12).map(card),
    per,
    generous: per.asya.avg == null || per.yasin.avg == null || per.asya.avg === per.yasin.avg ? null : per.asya.avg > per.yasin.avg ? 'asya' : 'yasin',
  };
});

module.exports = { roomView };
