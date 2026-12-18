// Emülatördeki widget galerisi için örnek veriyle sunucu: node scripts/demo-seed.js
// Boş bir veritabanı açar, iki kişiyi eşleştirir, örnek kayıtlar ekler, token'ları data/demo-tokens.json'a yazar
// ve sunucuyu açık bırakır (emülatör 10.0.2.2:8080'den bağlanır). Gerçek veriye dokunmaz.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.DB_PATH = path.join(os.tmpdir(), `yasya-demo-${Date.now()}.db`);
process.env.PUSH_DRY_RUN = '1';
process.env.PORT = process.env.PORT || '8080';
const server = require('../app');
const { makeCode } = require('./pair');
const { run, dayOf } = require('../src/core');
const base = `http://127.0.0.1:${process.env.PORT}`;
const call = async (tok, method, p, body) => {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
};
const FILMS = [
  ['12-angry-men', '12 Angry Men (1957)', 'https://a.ltrbxd.com/resized/film-poster/5/1/7/0/0/51700-12-angry-men-0-230-0-345-crop.jpg', 97],
  ['10-things-i-hate-about-you', '10 Things I Hate About You (1999)', 'https://a.ltrbxd.com/resized/film-poster/4/9/0/4/7/49047-10-things-i-hate-about-you-0-230-0-345-crop.jpg', 97],
  ['127-hours', '127 Hours (2010)', 'https://a.ltrbxd.com/resized/film-poster/2/1/0/5/0/21050-127-hours-0-230-0-345-crop.jpg', 94],
  ['12-years-a-slave', '12 Years a Slave (2013)', 'https://a.ltrbxd.com/resized/film-poster/6/2/6/7/1/62671-12-years-a-slave-0-230-0-345-crop.jpg', 134],
  ['17-again', '17 Again (2009)', 'https://a.ltrbxd.com/resized/film-poster/4/1/2/7/6/41276-17-again-0-230-0-345-crop.jpg', 102],
  ['12th-fail', '12th Fail (2023)', 'https://a.ltrbxd.com/resized/film-poster/1/0/4/9/2/0/6/1049206-12th-fail-0-230-0-345-crop.jpg', 146],
  ['13-going-on-30-3', '13 Going on 30 (2004)', 'https://a.ltrbxd.com/resized/sm/upload/um/45/8m/or/t0c3qxcKSaO4iBYVAzIeyPbC8I1-0-230-0-345-crop.jpg', 98],
  ['10dance', '10DANCE (2025)', 'https://a.ltrbxd.com/resized/film-poster/1/2/8/3/3/1/0/1283310-10dance-0-230-0-345-crop.jpg', 127],
];

(async () => {
  await new Promise(r => server.on('listening', r));
  const A = await call(null, 'POST', '/auth/pair', { code: makeCode('asya') });
  const Y = await call(null, 'POST', '/auth/pair', { code: makeCode('yasin') });
  const a = A.token, y = Y.token;
  // filmler: ikisinin de izledikleri, izleme listeleri, bir film gecesi
  const d = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  FILMS.forEach(([slug, name, poster, rt]) => { run('INSERT OR IGNORE INTO lb_films (slug, name) VALUES (?, ?)', slug, name); run('INSERT OR REPLACE INTO lb_film_meta (slug, year, runtime, poster_url) VALUES (?, ?, ?, ?)', slug, +name.match(/\((\d{4})\)/)[1], rt, poster); });
  const watch = (u, slug, rating, days) => { run('INSERT INTO lb_diary (user, slug, watched_date, rating, liked) VALUES (?, ?, ?, ?, 1)', u, slug, d(days), rating); run('INSERT OR REPLACE INTO lb_ratings (user, slug, rating, liked) VALUES (?, ?, ?, 1)', u, slug, rating); };
  watch('asya', '12-angry-men', 4.5, 2); watch('yasin', '12-angry-men', 5, 2);
  watch('asya', '10-things-i-hate-about-you', 4, 5); watch('asya', '127-hours', 4, 8); watch('asya', '17-again', 3.5, 9);
  watch('yasin', '12-years-a-slave', 4.5, 4); watch('yasin', '12th-fail', 4, 6);
  for (const s of ['10-things-i-hate-about-you', '127-hours', '17-again', '10dance']) run('INSERT OR IGNORE INTO lb_watchlist (user, slug) VALUES (?, ?)', 'yasin', s);
  for (const s of ['12-years-a-slave', '12th-fail', '13-going-on-30-3']) run('INSERT OR IGNORE INTO lb_watchlist (user, slug) VALUES (?, ?)', 'asya', s);
  // gün içi kayıtlar
  for (const k of ['ev', 'kahve']) await call(a, 'POST', '/food', { kind: k, item: k === 'ev' ? 'Mercimek çorbası' : 'Latte' });
  await call(y, 'POST', '/food', { kind: 'siparis', item: 'Lahmacun', amount: 180 });
  await call(a, 'POST', '/steps', { steps: 7420 }); await call(y, 'POST', '/steps', { steps: 11260 });
  for (let i = 0; i < 5; i++) await call(a, 'POST', '/water', { delta: 1 });
  for (let i = 0; i < 2; i++) await call(y, 'POST', '/water', { delta: 1 });
  await call(a, 'POST', '/battery', { level: 23, charging: false }); await call(y, 'POST', '/battery', { level: 81, charging: true });
  await call(a, 'POST', '/status', { kind: 'okula_gidiyorum' });
  await call(a, 'POST', '/poke', { kind: 'seviyorum' });
  await call(a, 'POST', '/exams', { title: 'Fizik finali', at: new Date(Date.now() + 2 * 86400000).toISOString() });
  for (const act of ['feed', 'play']) await call(a, 'POST', `/pet/${act}`);
  for (let i = 0; i < 6; i++) run(`INSERT INTO lb_diary (user, slug, watched_date, rating) VALUES ('yasin', '17-again', ?, 3)`, d(20 + i));
  // fotoğraflar (yapay resimler): günün fotoğrafları + anlık + tepkiler
  const img = n => fs.readFileSync(path.join(__dirname, 'demo-photos', `demo${n}.jpg`)).toString('base64');
  await call(a, 'POST', '/photos', { image: img(1), caption: 'Okul yolunda gün doğumu', width: 900, height: 1200 });
  await call(y, 'POST', '/photos', { image: img(2), caption: 'Boğaz bugün çok güzel', width: 900, height: 1200 });
  await call(a, 'POST', '/photos', { image: img(4), caption: 'Kahve molası', width: 900, height: 1200 });
  await call(y, 'POST', '/photos', { image: img(3), width: 900, height: 1200 });
  const today = await call(y, 'GET', '/photos/today');
  const ap = today.all.filter(p => p.user === 'asya');
  if (ap[0]) { await call(y, 'POST', '/photos/react', { kind: ap[0].kind, id: ap[0].id, emoji: 'kalp' }); await call(y, 'POST', '/photos/react', { kind: ap[0].kind, id: ap[0].id, gif: 'saril' }); }
  await call(a, 'POST', '/location', { lat: 40.9903, lng: 29.0290, accuracy: 30 });
  await call(y, 'POST', '/location', { lat: 41.0430, lng: 29.0070, accuracy: 30 });
  await call(a, 'POST', '/places', { name: 'Moda sahili', lat: 40.9817, lng: 29.0254 });
  await call(y, 'POST', '/memories', { image: img(2), title: 'İlk vapur yolculuğu', district: 'Kadıköy', day: d(30) });
  await call(a, 'POST', '/memories', { image: img(1), title: 'Moda gün batımı', district: 'Kadıköy', day: d(12) });
  // dünün kolajı (takvimde görünsün)
  await call(a, 'POST', '/photos', { image: img(3), day: d(1) }); await call(y, 'POST', '/photos', { image: img(1), day: d(1) });
  fs.mkdirSync(path.join(__dirname, '..', 'data'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'demo-tokens.json'), JSON.stringify({ asya: a, yasin: y, day: dayOf() }));
  console.log('demo hazır', base);
})().catch(e => { console.error(e); process.exit(1); });
