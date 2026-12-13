// Letterboxd RSS senkronu (cron: */20 * * * *)
// Yeni diary kayıtlarını, puanları, yorumları ve afişleri ekler; film gecesini algılar.
const { q, q1, run, iso, dayOf, config, USERS, NAME, partnerOf, logEvent } = require('../src/core');
const { notify, refreshWidgets } = require('../src/push');
const cats = require('../src/cats');
const pet = require('../src/pet');

const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)); return m ? m[1].trim() : null; };
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");

function parse(xml, lbUser) {
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const it = m[1];
    const title = tag(it, 'letterboxd:filmTitle'); if (!title) continue;   // liste öğelerini atla
    const link = tag(it, 'link') || '';
    const slug = (link.match(new RegExp(`/${lbUser}/film/([^/]+)/`)) || [])[1]; if (!slug) continue;
    const desc = decode(tag(it, 'description') || '');
    const poster = (desc.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null;
    let text = desc.replace(/<p>\s*<img[^>]*>\s*<\/p>/, '').replace(/<br\s*\/?>/g, '\n').replace(/<\/p>\s*<p>/g, '\n\n').replace(/<[^>]+>/g, '').trim();
    text = decode(text);
    if (/^Watched on /.test(text) || /^This review may contain spoilers/.test(text) && text.length < 60) text = '';
    text = text.replace(/^This review may contain spoilers\.\s*/, '');
    out.push({
      slug, title: decode(title), year: tag(it, 'letterboxd:filmYear'),
      date: tag(it, 'letterboxd:watchedDate'), rewatch: tag(it, 'letterboxd:rewatch') === 'Yes',
      rating: tag(it, 'letterboxd:memberRating') ? +tag(it, 'letterboxd:memberRating') : null,
      liked: tag(it, 'letterboxd:memberLike') === 'Yes', tmdb: tag(it, 'tmdb:movieId'), poster, text,
    });
  }
  return out;
}

async function syncUser(user) {
  const lb = config.letterboxd[user];
  const r = await fetch(`https://letterboxd.com/${lb}/rss/`, { headers: { 'user-agent': 'Mozilla/5.0 (Yasya; kisisel uygulama)', accept: 'application/rss+xml' } });
  if (!r.ok) throw new Error(`${user}: RSS ${r.status}`);
  const items = parse(await r.text(), lb);
  const fresh = [];
  for (const e of items) {
    run('INSERT INTO lb_films (slug, name, tmdb_id) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET tmdb_id = COALESCE(lb_films.tmdb_id, excluded.tmdb_id)', e.slug, e.year ? `${e.title} (${e.year})` : e.title, e.tmdb);
    if (e.poster) run('INSERT INTO lb_film_meta (slug, year, poster_url) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET poster_url = COALESCE(lb_film_meta.poster_url, excluded.poster_url)', e.slug, e.year ? +e.year : null, e.poster);
    const ins = run('INSERT OR IGNORE INTO lb_diary (user, slug, watched_date, rating, liked, rewatch, has_review) VALUES (?, ?, ?, ?, ?, ?, ?)',
      user, e.slug, e.date, e.rating, e.liked ? 1 : 0, e.rewatch ? 1 : 0, e.text ? 1 : 0);
    run(`INSERT INTO lb_ratings (user, slug, rating, liked) VALUES (?, ?, ?, ?)
         ON CONFLICT(user, slug) DO UPDATE SET rating = COALESCE(excluded.rating, lb_ratings.rating), liked = MAX(lb_ratings.liked, excluded.liked)`, user, e.slug, e.rating, e.liked ? 1 : 0);
    run('DELETE FROM lb_watchlist WHERE user = ? AND slug = ?', user, e.slug);
    if (e.text) run(`INSERT INTO lb_reviews (user, slug, review_date, rating, text) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user, slug, review_date) DO UPDATE SET text = excluded.text, rating = excluded.rating`, user, e.slug, e.date, e.rating, e.text);
    if (ins.changes) fresh.push(e);
  }
  return fresh;
}

async function main() {
  const fresh = {};
  for (const u of USERS) {
    try { fresh[u] = await syncUser(u); } catch (e) { console.error(e.message); fresh[u] = []; logEvent(u, 'lb_sync_error', { error: e.message }); }
  }
  const stars = r => (r ? '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '') : '');
  // film gecesi: ikiniz aynı filmi aynı gün logladıysanız
  const nights = new Set();
  for (const u of USERS) for (const e of fresh[u]) {
    const other = q1('SELECT rating FROM lb_diary WHERE user = ? AND slug = ? AND watched_date = ?', partnerOf(u), e.slug, e.date);
    if (other) nights.add(`${e.slug}|${e.date}`);
  }
  for (const key of nights) {
    const [slug, date] = key.split('|');
    const f = q1('SELECT name FROM lb_films WHERE slug = ?', slug);
    const r = Object.fromEntries(USERS.map(u => [u, q1('SELECT rating FROM lb_diary WHERE user = ? AND slug = ? AND watched_date = ?', u, slug, date)?.rating]));
    pet.apply('film_night');
    if (date === dayOf()) for (const u of USERS) cats.setState(u, 'film_gecesi', 6 * 60);
    for (const u of USERS) await notify(u, { title: `🍿 Film gecesi: ${f.name}`, body: `Asya ${stars(r.asya) || '–'} · Yasin ${stars(r.yasin) || '–'}`, data: { type: 'film_night', slug } });
  }
  // tek başına izlenen yeni filmler: diğerine haber ver
  for (const u of USERS) for (const e of fresh[u]) {
    if (nights.has(`${e.slug}|${e.date}`)) continue;
    await notify(partnerOf(u), { title: `🎬 ${NAME[u]} ${e.title} izledi`, body: e.rating ? stars(e.rating) : 'Puan vermedi', data: { type: 'film', from: u, slug: e.slug }, sound: false });
  }
  if (!nights.size && !fresh.asya.length && !fresh.yasin.length) console.log('yeni film yok');
  else { await refreshWidgets(USERS); console.log('yeni:', { asya: fresh.asya.length, yasin: fresh.yasin.length, filmGecesi: nights.size }); }
}

module.exports = { parse };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
