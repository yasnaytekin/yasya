// Birlikte: günün fotoğrafı + aylık albüm, semt pasaportu, film kulübü
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { add, raw } = require('../http');
const { q, q1, run, iso, dayOf, fail, partnerOf, NAME, USERS, ROOT, logEvent, config } = require('../core');
const { notify, refreshWidgets } = require('../push');
const stamps = require('../stamps');

const str = (v, max) => (v == null || v === '' ? null : String(v).trim().slice(0, max));
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const isMonth = m => /^\d{4}-\d{2}$/.test(m || '');
const PHOTO_DIR = path.join(path.dirname(config.dbPath), 'photos');

// ------------------------------------------------------------------ GÜNÜN FOTOĞRAFI
// Gövde: { image: "<base64 JPEG>", caption?, width?, height?, day? }  (uygulama 1600 px'e küçültüp yollar)
add('POST', '/photos', async ({ user, body }) => {
  const day = body.day || dayOf();
  if (!isDay(day) || day > dayOf()) fail(400, 'Gün geçersiz');
  const b64 = String(body.image || '').replace(/^data:image\/\w+;base64,/, '');
  if (!b64) fail(400, 'Fotoğraf gerekli');
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 1000 || buf[0] !== 0xFF || buf[1] !== 0xD8) fail(400, 'JPEG bekleniyor');
  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  const file = `${day}-${user}-${crypto.randomBytes(4).toString('hex')}.jpg`;
  fs.writeFileSync(path.join(PHOTO_DIR, file), buf);
  const first = !q1('SELECT 1 FROM daily_photos WHERE user = ? AND day = ?', user, day);
  const caption = str(body.caption, 120), w = body.width | 0 || null, h = body.height | 0 || null;
  // Günün ilki "günün fotoğrafı" olur (kolaj kuralı onunla işler); sonrakiler anlık fotoğraf olarak eklenir, hiçbiri silinmez
  if (first) run(`INSERT INTO daily_photos (user, day, file, caption, width, height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, user, day, file, caption, w, h, iso());
  else run(`INSERT INTO photo_moments (user, day, file, caption, width, height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, user, day, file, caption, w, h, iso());
  logEvent(user, 'activity', null);
  const partner = partnerOf(user);
  const both = !!q1('SELECT 1 FROM daily_photos WHERE user = ? AND day = ?', partner, day);
  await notify(partner, first
    ? (both ? { title: 'Günün kolajı tamam', body: `${NAME[user]} de fotoğrafını attı, ikisi yan yana`, data: { type: 'photo', day } }
            : { title: `${NAME[user]} günün fotoğrafını attı`, body: 'Seninki görünmeden onunki açılmaz', data: { type: 'photo', day } })
    : { title: `${NAME[user]} yeni bir an paylaştı`, body: caption || (both ? 'Günün fotoğraflarına eklendi' : 'Görmek için sen de bir fotoğraf at'), data: { type: 'photo', day } });
  return dayView(day, user);
});

add('DELETE', '/photos/:day', ({ user, params }) => {
  const old = q1('SELECT file FROM daily_photos WHERE user = ? AND day = ?', user, params.day);
  if (old) { fs.rmSync(path.join(PHOTO_DIR, old.file), { force: true }); run('DELETE FROM daily_photos WHERE user = ? AND day = ?', user, params.day); }
  // anlık fotoğraf varsa en eskisi günün fotoğrafı olur
  const next = q1('SELECT * FROM photo_moments WHERE user = ? AND day = ? ORDER BY id LIMIT 1', user, params.day);
  if (old && next) {
    run(`INSERT INTO daily_photos (user, day, file, caption, width, height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, user, next.day, next.file, next.caption, next.width, next.height, next.created_at);
    run('DELETE FROM photo_moments WHERE id = ?', next.id);
  }
  return { ok: true };
});
add('DELETE', '/photos/m/:id', ({ user, params }) => {
  const m = q1('SELECT * FROM photo_moments WHERE id = ? AND user = ?', +params.id, user) || fail(404, 'Fotoğraf yok');
  fs.rmSync(path.join(PHOTO_DIR, m.file), { force: true });
  run('DELETE FROM photo_moments WHERE id = ?', m.id);
  return { ok: true };
});
add('GET', '/photos/m/:id.jpg', ({ user, params }) => {
  const r = q1('SELECT * FROM photo_moments WHERE id = ?', +params.id) || fail(404, 'Fotoğraf yok');
  const mine = !!q1('SELECT 1 FROM daily_photos WHERE user = ? AND day = ?', user, r.day);
  if (r.user !== user && !mine && r.day >= dayOf()) fail(403, 'Önce kendi fotoğrafını at');
  const p = path.join(PHOTO_DIR, r.file);
  if (!fs.existsSync(p)) fail(404, 'Dosya yok');
  return raw(fs.readFileSync(p), { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' });
});

// Kolaj kuralı: ikisi de atana kadar karşı tarafın fotoğrafı kilitli (sadece "attı" bilgisi görünür)
// ------------------------------------------------------------------ TEPKİLER (emoji + kedili GIF)
const EMOJIS = { kalp: { e: '❤️', ad: 'kalp' }, ask: { e: '😍', ad: 'aşk' }, gul: { e: '😂', ad: 'kahkaha' }, duygu: { e: '🥹', ad: 'duygulanma' }, ates: { e: '🔥', ad: 'ateş' }, opucuk: { e: '😘', ad: 'öpücük' } };
const GIFS = { kalp: 'Kalp', saril: 'Sarıl', opucuk: 'Öpücük', selam: 'Selam', zipla: 'Zıpla', gul: 'Kahkaha', duygulandim: 'Duygulandım', sok: 'Şok' };
const GIF_DIR = path.join(ROOT, '..', 'assets', 'gifs');
const reactionsOf = (kind, id) => q('SELECT user, emoji, gif, created_at FROM photo_reactions WHERE kind = ? AND photo_id = ? ORDER BY id', kind, id)
  .map(r => ({ user: r.user, emoji: r.emoji, e: r.emoji ? EMOJIS[r.emoji]?.e : null, gif: r.gif, gifUrl: r.gif ? `/gifs/${r.user}-${r.gif}.gif` : null, at: r.created_at }));
add('GET', '/reactions/options', () => ({
  emoji: Object.fromEntries(Object.entries(EMOJIS).map(([k, v]) => [k, v.e])),
  gifs: Object.fromEntries(Object.entries(GIFS).map(([k, ad]) => [k, { ad, asya: `/gifs/asya-${k}.gif`, yasin: `/gifs/yasin-${k}.gif` }])),
}), { auth: false });
add('GET', '/gifs/:file', ({ params }) => {
  if (!/^(asya|yasin)-[a-z]+\.gif$/.test(params.file)) fail(404, 'Yok');
  const p = path.join(GIF_DIR, params.file);
  if (!fs.existsSync(p)) fail(404, 'Yok');
  return raw(fs.readFileSync(p), { 'Content-Type': 'image/gif', 'Cache-Control': 'public, max-age=604800' });
}, { auth: false });
// Gövde: { kind: 'daily'|'moment', id, emoji? , gif? } — aynı emoji tekrar basılınca geri alınır; GIF her seferinde yenisinin yerine geçer
add('POST', '/photos/react', async ({ user, body }) => {
  const kind = body.kind === 'moment' ? 'moment' : 'daily', id = body.id | 0;
  const ph = q1(`SELECT * FROM ${kind === 'moment' ? 'photo_moments' : 'daily_photos'} WHERE id = ?`, id) || fail(404, 'Fotoğraf yok');
  const emoji = body.emoji ? String(body.emoji) : null, gif = body.gif ? String(body.gif) : null;
  if (emoji && !EMOJIS[emoji]) fail(400, 'Geçersiz emoji');
  if (gif && !GIFS[gif]) fail(400, 'Geçersiz GIF');
  if (!emoji && !gif) fail(400, 'Emoji ya da GIF gerekli');
  let added = true;
  if (emoji) {
    const had = q1('SELECT id FROM photo_reactions WHERE kind = ? AND photo_id = ? AND user = ? AND emoji = ?', kind, id, user, emoji);
    if (had) { run('DELETE FROM photo_reactions WHERE id = ?', had.id); added = false; }
    else run('INSERT INTO photo_reactions (kind, photo_id, user, emoji, created_at) VALUES (?, ?, ?, ?, ?)', kind, id, user, emoji, iso());
  } else {
    run('DELETE FROM photo_reactions WHERE kind = ? AND photo_id = ? AND user = ? AND gif IS NOT NULL', kind, id, user);
    run('INSERT INTO photo_reactions (kind, photo_id, user, gif, created_at) VALUES (?, ?, ?, ?, ?)', kind, id, user, gif, iso());
  }
  logEvent(user, 'activity', null);
  if (added && ph.user !== user) {
    const what = emoji ? `${EMOJIS[emoji].ad} bıraktı` : `"${GIFS[gif]}" kedisini gönderdi`;
    await notify(ph.user, { title: `${NAME[user]} fotoğrafına tepki verdi`, body: `${NAME[user]} ${what}${ph.caption ? ` · ${ph.caption}` : ''}`, data: { type: 'photo', day: ph.day }, sound: false });
  }
  return { added, reactions: reactionsOf(kind, id) };
});

function dayView(day, viewer) {
  const rows = Object.fromEntries(q('SELECT * FROM daily_photos WHERE day = ?', day).map(r => [r.user, r]));
  const both = USERS.every(u => rows[u]);
  const one = u => {
    const r = rows[u];
    if (!r) return null;
    const open = both || u === viewer || day < dayOf();
    return { id: r.id, posted: true, locked: !open, caption: open ? r.caption : null, url: open ? `/photos/${r.id}.jpg` : null, width: r.width, height: r.height, at: r.created_at };
  };
  // Günün bütün fotoğrafları (ilkler + anlıklar), eskiden yeniye. Karşı tarafınkiler, sen bir tane atana kadar kilitli.
  const iPosted = !!rows[viewer];
  const canSee = u => u === viewer || iPosted || day < dayOf();
  const all = [
    ...Object.values(rows).map(r => ({ id: r.id, kind: 'daily', user: r.user, file: `/photos/${r.id}.jpg`, caption: r.caption, at: r.created_at, width: r.width, height: r.height })),
    ...q('SELECT * FROM photo_moments WHERE day = ?', day).map(r => ({ id: r.id, kind: 'moment', user: r.user, file: `/photos/m/${r.id}.jpg`, caption: r.caption, at: r.created_at, width: r.width, height: r.height })),
  ].sort((a, b) => a.at.localeCompare(b.at)).map(p => {
    const open = canSee(p.user);
    return { id: p.id, kind: p.kind, user: p.user, locked: !open, url: open ? p.file : null, caption: open ? p.caption : null, at: p.at, width: p.width, height: p.height,
      reactions: open ? reactionsOf(p.kind, p.id) : [] };
  });
  return { day, complete: both, asya: one('asya'), yasin: one('yasin'), all, count: all.length };
}
add('GET', '/photos/today', ({ user }) => dayView(dayOf(), user));
add('GET', '/photos/day/:day', ({ user, params }) => { if (!isDay(params.day)) fail(400, 'Gün geçersiz'); return dayView(params.day, user); });
add('GET', '/photos/:id.jpg', ({ user, params }) => {
  const r = q1('SELECT * FROM daily_photos WHERE id = ?', +params.id);
  if (!r) fail(404, 'Fotoğraf yok');
  const both = q1('SELECT COUNT(*) n FROM daily_photos WHERE day = ?', r.day).n === 2;
  if (r.user !== user && !both && r.day >= dayOf()) fail(403, 'Önce kendi fotoğrafını at');
  const p = path.join(PHOTO_DIR, r.file);
  if (!fs.existsSync(p)) fail(404, 'Dosya yok');
  return raw(fs.readFileSync(p), { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' });
});

// ------------------------------------------------------------------ AYLIK ALBÜM "Bu ay neler yaptık"
// Polaroid yedeği: günün fotoğrafı yoksa ilk randevu fotoğrafı (data/cover.jpg)
add('GET', '/cover.jpg', () => {
  const p = path.join(path.dirname(config.dbPath), 'cover.jpg');
  if (!fs.existsSync(p)) fail(404, 'Kapak yok');
  return raw(fs.readFileSync(p), { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' });
});

add('GET', '/album/:month', ({ user, params }) => {
  const m = params.month;
  if (!isMonth(m)) fail(400, 'Ay YYYY-AA olmalı');
  const like = `${m}-%`;
  const days = [...new Set(q('SELECT day FROM daily_photos WHERE day LIKE ? ORDER BY day', like).map(r => r.day))].map(d => dayView(d, user));
  const perUser = (sql) => Object.fromEntries(USERS.map(u => [u, q1(sql, u, like)?.n || 0]));
  const stats = {
    photos: { days: days.length, complete: days.filter(d => d.complete).length },
    films: perUser('SELECT COUNT(*) n FROM lb_diary WHERE user = ? AND watched_date LIKE ?'),
    steps: perUser('SELECT SUM(steps) n FROM steps_daily WHERE user = ? AND day LIKE ?'),
    food: perUser('SELECT COUNT(*) n FROM food_logs WHERE user = ? AND day LIKE ?'),
    orders: perUser(`SELECT COUNT(*) n FROM food_logs WHERE user = ? AND kind = 'siparis' AND day LIKE ?`),
    pokes: perUser('SELECT COUNT(*) n FROM pokes WHERE from_user = ? AND substr(created_at, 1, 7) = substr(?, 1, 7)'),
    meetups: q1('SELECT COUNT(*) n FROM visits WHERE confirmed = 1 AND substr(started_at, 1, 7) = ?', m).n,
    newDistricts: q('SELECT district, note FROM district_stamps WHERE first_day LIKE ? ORDER BY first_day', like),
    club: q('SELECT p.title, p.picker, (SELECT AVG(rating) FROM club_ratings WHERE pick_id = p.id) avg FROM club_picks p WHERE p.week LIKE ? ORDER BY p.week', like),
  };
  const common = q(`SELECT a.slug, f.name FROM lb_diary a JOIN lb_diary b ON a.slug = b.slug AND a.user = 'asya' AND b.user = 'yasin'
                    JOIN lb_films f ON f.slug = a.slug WHERE a.watched_date LIKE ? AND b.watched_date LIKE ? GROUP BY a.slug`, like, like);
  return { month: m, days, stats: { ...stats, commonFilms: common } };
});

// ------------------------------------------------------------------ SEMT PASAPORTU
add('GET', '/passport', () => stamps.passport());
add('POST', '/passport', async ({ body }) => {
  const d = String(body.district || '');
  const day = body.day || dayOf();
  if (!isDay(day)) fail(400, 'Gün geçersiz');
  const ok = require('../geo').ILCELER.some(i => i[0] === d);
  if (!ok) fail(400, 'İlçe bulunamadı');
  run(`INSERT INTO district_stamps (district, first_day, note, source) VALUES (?, ?, ?, 'manual')
       ON CONFLICT(district) DO UPDATE SET note = COALESCE(excluded.note, note), first_day = MIN(first_day, excluded.first_day)`, d, day, str(body.note, 40));
  await refreshWidgets(USERS);
  return stamps.passport();
});
add('DELETE', '/passport/:district', ({ params }) => { run(`DELETE FROM district_stamps WHERE district = ? AND source = 'manual'`, params.district); return stamps.passport(); });

// ------------------------------------------------------------------ FİLM KULÜBÜ
const FIRST_WEEK = '2026-12-14';            // ilk kulüp haftası (pazartesi), ilk seçen Asya
function weekOf(day = dayOf()) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function pickerOf(week) {
  const n = Math.round((new Date(week + 'T12:00:00Z') - new Date(FIRST_WEEK + 'T12:00:00Z')) / (7 * 86400000));
  return ((n % 2) + 2) % 2 === 0 ? 'asya' : 'yasin';
}
function pickView(p, viewer) {
  if (!p) return null;
  const rs = Object.fromEntries(q('SELECT * FROM club_ratings WHERE pick_id = ?', p.id).map(r => [r.user, r]));
  const both = USERS.every(u => rs[u]);
  const one = u => {
    const r = rs[u];
    if (!r) return { rated: false };
    const open = both || u === viewer;
    return { rated: true, locked: !open, rating: open ? r.rating : null, review: open ? r.review : null, cried: open ? !!r.cried : null };
  };
  const avg = both ? (rs.asya.rating + rs.yasin.rating) / 2 : null;
  return { ...p, revealed: both, avg, diff: both ? Math.abs(rs.asya.rating - rs.yasin.rating) : null, asya: one('asya'), yasin: one('yasin') };
}

add('GET', '/club', ({ user }) => {
  const week = weekOf();
  const picker = pickerOf(week);
  const cur = q1('SELECT * FROM club_picks WHERE week = ?', week);
  const nextWeek = weekOf(new Date(new Date(week + 'T12:00:00Z').getTime() + 7 * 86400000).toISOString().slice(0, 10));
  return {
    week, picker, myTurn: picker === user, current: pickView(cur, user),
    next: { week: nextWeek, picker: pickerOf(nextWeek) },
    history: q('SELECT * FROM club_picks WHERE week < ? ORDER BY week DESC LIMIT 52', week).map(p => pickView(p, user)),
  };
});

// Seçim için film arama: Letterboxd verisinden (ikinizin watchlist'i önce)
add('GET', '/club/search', ({ query }) => {
  const s = String(query.q || '').trim();
  if (s.length < 2) return [];
  return q(`SELECT f.slug, f.name, m.year, m.poster_url,
              (SELECT GROUP_CONCAT(user) FROM lb_watchlist w WHERE w.slug = f.slug) watchlist,
              (SELECT GROUP_CONCAT(user) FROM lb_ratings r WHERE r.slug = f.slug) seen
            FROM lb_films f LEFT JOIN lb_film_meta m ON m.slug = f.slug
            WHERE f.name LIKE ? ORDER BY (watchlist IS NOT NULL) DESC, m.year DESC LIMIT 20`, `%${s}%`);
});

add('POST', '/club/pick', async ({ user, body }) => {
  const week = weekOf();
  if (pickerOf(week) !== user) fail(403, `Bu hafta seçme sırası ${NAME[pickerOf(week)]}'da`);
  if (q1('SELECT 1 FROM club_ratings r JOIN club_picks p ON p.id = r.pick_id WHERE p.week = ?', week)) fail(409, 'Puan verilmiş bir film değiştirilemez');
  let slug = str(body.slug, 120);
  const m = String(body.url || '').match(/letterboxd\.com\/(?:[^/]+\/)?film\/([^/]+)/);
  if (m) slug = m[1];
  const f = slug ? q1('SELECT f.slug, f.name, m.year, m.poster_url FROM lb_films f LEFT JOIN lb_film_meta m ON m.slug = f.slug WHERE f.slug = ?', slug) : null;
  const title = f ? f.name.replace(/\s*\(\d{4}\)$/, '') : str(body.title, 120);
  if (!title) fail(400, 'Film seç ya da adını yaz');
  run(`INSERT INTO club_picks (week, picker, slug, title, year, poster_url, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(week) DO UPDATE SET slug = excluded.slug, title = excluded.title, year = excluded.year, poster_url = excluded.poster_url, note = excluded.note, created_at = excluded.created_at`,
    week, user, slug, title, f?.year ?? (body.year | 0 || null), f?.poster_url ?? null, str(body.note, 200), iso());
  await notify(partnerOf(user), { title: `🎬 Film kulübü: ${title}`, body: `${NAME[user]} bu haftanın filmini seçti`, data: { type: 'club', week } });
  return pickView(q1('SELECT * FROM club_picks WHERE week = ?', week), user);
});

add('POST', '/club/:id/rate', async ({ user, params, body }) => {
  const p = q1('SELECT * FROM club_picks WHERE id = ?', +params.id);
  if (!p) fail(404, 'Seçim yok');
  const rating = Math.round(Number(body.rating) * 2) / 2;
  if (!(rating >= 0.5 && rating <= 5)) fail(400, 'Puan 0,5 ile 5 arasında olmalı');
  const before = q1('SELECT COUNT(*) n FROM club_ratings WHERE pick_id = ?', p.id).n;
  const had = !!q1('SELECT 1 FROM club_ratings WHERE pick_id = ? AND user = ?', p.id, user);
  run(`INSERT INTO club_ratings (pick_id, user, rating, review, cried, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(pick_id, user) DO UPDATE SET rating = excluded.rating, review = excluded.review, cried = excluded.cried, created_at = excluded.created_at`,
    p.id, user, rating, str(body.review, 280), body.cried ? 1 : 0, iso());
  const partner = partnerOf(user);
  if (!had && before === 0) await notify(partner, { title: `⭐ ${NAME[user]} ${p.title} için puanını verdi`, body: 'Sen de verince ikisi birden açılacak', data: { type: 'club', id: p.id } });
  if (!had && before === 1) for (const u of USERS) await notify(u, { title: `🍿 Puanlar açıldı: ${p.title}`, body: 'Kim kaç verdi, gel bak', data: { type: 'club', id: p.id } });
  return pickView(q1('SELECT * FROM club_picks WHERE id = ?', p.id), user);
});

// Yıl sonu: Yasya ödülleri (sadece iki puanı da açılmış filmler)
add('GET', '/club/awards', ({ user, query }) => {
  const year = /^\d{4}$/.test(query.year || '') ? query.year : dayOf().slice(0, 4);
  const picks = q('SELECT * FROM club_picks WHERE week LIKE ? ORDER BY week', `${year}-%`).map(p => pickView(p, user)).filter(p => p.revealed);
  const best = (f, dir = 1) => picks.length ? picks.reduce((a, b) => (f(b) - f(a)) * dir > 0 ? b : a) : null;
  const card = p => p && { id: p.id, title: p.title, year: p.year, poster_url: p.poster_url, picker: p.picker, asya: p.asya.rating, yasin: p.yasin.rating, avg: p.avg };
  const cried = p => (p.asya.cried ? 1 : 0) + (p.yasin.cried ? 1 : 0);
  const mean = u => picks.length ? picks.reduce((s, p) => s + p[u].rating, 0) / picks.length : null;
  const pickerAvg = u => { const ps = picks.filter(p => p.picker === u); return ps.length ? ps.reduce((s, p) => s + p.avg, 0) / ps.length : null; };
  return {
    year, count: picks.length,
    awards: {
      enCokAglatan: card(picks.filter(p => cried(p) > 0).sort((a, b) => cried(b) - cried(a) || b.avg - a.avg)[0] || null),
      enCokTartisilan: card(best(p => p.diff)),
      enIyiSecim: card(best(p => p.avg)),
      enKotuSecim: card(best(p => p.avg, -1)),
    },
    people: Object.fromEntries(USERS.map(u => [u, { meanGiven: mean(u), pickAvg: pickerAvg(u), picks: picks.filter(p => p.picker === u).length, cried: picks.filter(p => p[u].cried).length }])),
    comert: mean('asya') == null ? null : mean('asya') === mean('yasin') ? null : mean('asya') > mean('yasin') ? 'asya' : 'yasin',
  };
});

module.exports = { weekOf, pickerOf, dayView };
