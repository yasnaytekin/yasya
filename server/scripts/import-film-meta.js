// Kullanım: node server/scripts/import-film-meta.js server/data/yasya-film-meta.json
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const dump = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const db = new DatabaseSync(path.join(__dirname, '../data/yasya.db'));
db.exec(fs.readFileSync(path.join(__dirname, '../db/letterboxd.sql'), 'utf8'));
db.exec(fs.readFileSync(path.join(__dirname, '../db/widgets.sql'), 'utf8'));

const film = db.prepare('INSERT INTO lb_films (slug, name) VALUES (?, ?) ON CONFLICT(slug) DO NOTHING');
const meta = db.prepare(`INSERT INTO lb_film_meta (slug, year, runtime, poster_url, directors) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(slug) DO UPDATE SET year=excluded.year, runtime=excluded.runtime, poster_url=excluded.poster_url, directors=excluded.directors`);
const item = db.prepare('INSERT OR REPLACE INTO lb_list_items (list, slug, position) VALUES (?, ?, ?)');

db.exec('BEGIN');
for (const [slug, f] of Object.entries(dump.films)) {
  if (f.err) continue;
  film.run(slug, f.year ? `${f.name} (${f.year})` : f.name);
  meta.run(slug, f.year ?? null, f.runtime ?? null, f.poster ?? null, (f.directors || []).join(', '));
}
for (const [list, slugs] of Object.entries(dump.lists)) {
  if (!Array.isArray(slugs)) continue;
  slugs.forEach((s, i) => item.run(list, s, i + 1));
}
db.exec('COMMIT');

const one = s => db.prepare(s).get().n;
console.log({
  films: one('SELECT COUNT(*) n FROM lb_films'),
  withPoster: one('SELECT COUNT(*) n FROM lb_film_meta WHERE poster_url IS NOT NULL'),
  listItems: one('SELECT COUNT(*) n FROM lb_list_items'),
});
