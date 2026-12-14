// Mısır'ın odası (pati ekonomisi) + eski filmlerden kulüp istatistikleri
const { add } = require('../http');
const { q, q1, run, iso, fail, NAME, USERS, logEvent } = require('../core');
const { refreshWidgets } = require('../push');

// ---------------------------------------------------------------- ODA
// Pati, birlikte yaptığınız her şeyden kazanılır; ikinizin ortak kesesi.
const ITEMS = [
  { key: 'kedi_agaci', name: 'Kedi ağacı', price: 0 },
  { key: 'saksi', name: 'Saksı', price: 40 },
  { key: 'hamak', name: 'Hamak', price: 80 },
  { key: 'akvaryum', name: 'Akvaryum', price: 120 },
  { key: 'projeksiyon', name: 'Projeksiyon', price: 200 },
];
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
  const owned = new Set(q('SELECT key FROM room_items').map(r => r.key));
  owned.add('kedi_agaci');
  const spent = ITEMS.filter(i => owned.has(i.key)).reduce((s, i) => s + i.price, 0);
  const total = earned();
  return { pati: Math.max(0, total - spent), earned: total, earn: EARN, items: ITEMS.map(i => ({ ...i, owned: owned.has(i.key) })) };
}
add('GET', '/room', () => roomView());
add('POST', '/room/buy', async ({ user, body }) => {
  const item = ITEMS.find(i => i.key === body.key); if (!item) fail(404, 'Böyle bir eşya yok');
  const v = roomView();
  if (v.items.find(i => i.key === item.key).owned) return v;
  if (v.pati < item.price) fail(400, `${item.price - v.pati} pati daha lazım`);
  run('INSERT INTO room_items (key, bought_by, bought_at) VALUES (?, ?, ?)', item.key, user, iso());
  logEvent(user, 'room_buy', { key: item.key });
  await refreshWidgets(USERS);
  return roomView();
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
