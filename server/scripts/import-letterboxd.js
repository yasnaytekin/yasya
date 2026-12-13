// Kullanım: node server/scripts/import-letterboxd.js server/data/yasya-letterboxd.json [server/data/yasya.db]
// Node 22.5+ yerleşik SQLite modülünü kullanır (native derleme gerekmez).
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const [jsonPath, dbPath = path.join(__dirname, '../data/yasya.db')] = process.argv.slice(2);
if (!jsonPath) { console.error('JSON dosya yolu gerekli'); process.exit(1); }

const dump = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const db = new DatabaseSync(dbPath);
db.exec(fs.readFileSync(path.join(__dirname, '../db/letterboxd.sql'), 'utf8'));

const USERS = { asyattkkk: 'asya', moderat: 'yasin' };
const film = db.prepare('INSERT INTO lb_films (slug, name) VALUES (?, ?) ON CONFLICT(slug) DO NOTHING');
const rating = db.prepare(`INSERT INTO lb_ratings (user, slug, rating, liked) VALUES (?, ?, ?, ?)
  ON CONFLICT(user, slug) DO UPDATE SET rating = excluded.rating, liked = excluded.liked`);
const diary = db.prepare(`INSERT OR IGNORE INTO lb_diary (user, slug, watched_date, rating, liked, rewatch, has_review)
  VALUES (?, ?, ?, ?, ?, ?, ?)`);
const watch = db.prepare('INSERT OR IGNORE INTO lb_watchlist (user, slug) VALUES (?, ?)');
const review = db.prepare(`INSERT INTO lb_reviews (user, slug, review_date, rating, text) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(user, slug, review_date) DO UPDATE SET text = excluded.text, rating = excluded.rating`);

const b = v => (v ? 1 : 0);
db.exec('BEGIN');
for (const [lbUser, d] of Object.entries(dump.data)) {
  const u = USERS[lbUser] || lbUser;
  for (const f of d.films || []) { film.run(f.slug, f.name); rating.run(u, f.slug, f.rating ?? null, b(f.liked)); }
  for (const e of d.diary || []) { if (!e.slug) continue; film.run(e.slug, e.name); diary.run(u, e.slug, e.date, e.rating ?? null, b(e.liked), b(e.rewatch), b(e.hasReview)); }
  for (const f of Array.isArray(d.watchlist) ? d.watchlist : []) { film.run(f.slug, f.name); watch.run(u, f.slug); }
  for (const r of d.reviews || []) { if (!r.slug) continue; film.run(r.slug, `${r.name} (${r.year})`); review.run(u, r.slug, r.date, r.rating ?? null, r.text ?? null); }
}
db.exec('COMMIT');

const one = sql => db.prepare(sql).get();
console.log({
  films: one('SELECT COUNT(*) n FROM lb_films').n,
  ratings: one('SELECT COUNT(*) n FROM lb_ratings').n,
  diary: one('SELECT COUNT(*) n FROM lb_diary').n,
  watchlist: one('SELECT COUNT(*) n FROM lb_watchlist').n,
  reviews: one('SELECT COUNT(*) n FROM lb_reviews').n,
  common: one('SELECT COUNT(*) n FROM v_common_films').n,
  together: one('SELECT COUNT(*) n FROM v_watched_together').n,
});
