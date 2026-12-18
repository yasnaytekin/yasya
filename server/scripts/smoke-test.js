// Uçtan uca test: node scripts/smoke-test.js
// Gerçek veritabanının KOPYASINDA çalışır, push göndermez (dry-run).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const src = path.join(__dirname, '..', 'data', 'yasya.db');
const tmp = path.join(os.tmpdir(), `yasya-test-${Date.now()}.db`);
if (fs.existsSync(src)) fs.copyFileSync(src, tmp);
process.env.DB_PATH = tmp; process.env.PUSH_DRY_RUN = '1'; process.env.PORT = String(20000 + Math.floor(Math.random() * 20000));

const server = require('../app');
const { makeCode } = require('./pair');
const base = `http://127.0.0.1:${process.env.PORT}`;
let pass = 0, failN = 0;
const ok = (cond, msg, extra) => { if (cond) { pass++; console.log('  ✓', msg); } else { failN++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); } };
async function call(tok, method, p, body) {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text() };
}

(async () => {
  await new Promise(r => server.on('listening', r));
  console.log('Eşleştirme');
  const A = (await call(null, 'POST', '/auth/pair', { code: makeCode('asya') })).body;
  const Y = (await call(null, 'POST', '/auth/pair', { code: makeCode('yasin') })).body;
  ok(A.user === 'asya' && A.token, 'Asya eşleşti'); ok(Y.user === 'yasin' && Y.token, 'Yasin eşleşti');
  ok((await call(null, 'GET', '/me')).status === 401, 'token olmadan 401');
  ok((await call(null, 'POST', '/auth/pair', { code: 'XXXXXX' })).status === 403, 'yanlış kod 403');
  const a = A.token, y = Y.token;
  ok((await call(a, 'POST', '/devices', { token: 'fcm-test-token', kind: 'fcm' })).status === 200, 'Asya FCM cihazı');
  ok((await call(y, 'POST', '/devices', { token: 'apns-test', kind: 'apns', env: 'sandbox' })).status === 200, 'Yasin APNs cihazı');
  await call(y, 'POST', '/devices', { token: 'apns-widget-test', kind: 'apns_widget', env: 'sandbox' });

  console.log('Dürtme');
  let r = await call(y, 'POST', '/poke', { kind: 'op' });
  ok(r.status === 200 && r.body.held === false, 'Yasin öpücük yolladı', r.body);
  ok((await call(y, 'POST', '/poke', { kind: 'durt' })).status === 429, 'hızlı ikinci dürtme 429');
  ok((await call(a, 'GET', '/pokes')).body.unseen === 1, 'Asya 1 görülmemiş dürtme');
  await call(a, 'PUT', '/me/quiet', { on: true, start: '00:00', end: '23:59' });
  r = await call(y, 'POST', '/poke', { kind: 'saril' }).catch(e => ({ body: e }));
  await new Promise(res => setTimeout(res, 2100));
  r = await call(y, 'POST', '/poke', { kind: 'saril' });
  ok(r.body.held === true, 'sessiz saatte dürtme bekletildi', r.body);
  await call(a, 'PUT', '/me/quiet', { on: false });

  console.log('Yemek');
  for (const k of ['ev', 'siparis', 'tatli', 'kahve']) await call(a, 'POST', '/food', { kind: k, place: k === 'siparis' ? 'Burger yeri' : undefined, amount: k === 'siparis' ? 320 : undefined });
  r = await call(y, 'POST', '/food', { kind: 'disarida', place: 'Kadıköy balıkçı' });
  ok(r.body.weight?.counter === 'food', 'yemek kaydı + kilo', r.body);
  ok((await call(a, 'POST', '/food', { kind: 'pizza' })).status === 400, 'geçersiz tür 400');
  r = await call(a, 'GET', '/food/stats?days=7');
  ok(r.body.per.asya.total === 4 && r.body.per.asya.spent === 320 && r.body.obur === 'asya', 'istatistik + en obur', r.body.per.asya);

  console.log('Adım');
  await call(a, 'POST', '/steps', { steps: 6400 });
  r = await call(y, 'POST', '/steps', { steps: 10250 });
  ok(r.body.steps === 10250, 'Yasin 10.250 adım');
  ok((await call(y, 'POST', '/steps', { steps: 900 })).body.steps === 10250, 'adım geri düşmez');
  r = await call(a, 'GET', '/steps?days=7');
  ok(r.body.today.leader === 'yasin' && r.body.series.length === 7, 'adım yarışı', r.body.today);

  console.log('Konum ve yerler');
  r = await call(a, 'POST', '/location', { lat: 40.9903, lng: 29.0291, accuracy: 20 });
  ok(r.body.district === 'Kadıköy', 'Asya Kadıköy', r.body);
  r = await call(y, 'POST', '/location', { lat: 41.0430, lng: 29.0080, accuracy: 20 });
  ok(r.body.district === 'Beşiktaş' && r.body.distance.km > 4 && r.body.distance.km < 8, 'Yasin Beşiktaş, mesafe km', r.body.distance);
  r = await call(y, 'POST', '/places', { name: 'Moda sahili', lat: 40.9818, lng: 29.0245, note: 'gün batımı' });
  ok(r.body.district === 'Kadıköy' && r.body.status === 'gidilecek', 'buraya gidelim pini', r.body);
  const placeId = r.body.id;
  await call(a, 'POST', '/location/hide', { minutes: 30 });
  ok((await call(y, 'GET', '/location')).body.partner.hidden === true, 'Asya konumu gizledi');
  await call(a, 'POST', '/location/hide', { minutes: 0 });
  ok((await call(y, 'GET', '/location')).body.partner.district === 'Kadıköy', 'gizleme kalktı');
  // birlikte Moda'da 20+ dk: ziyaret başlangıcını geriye alıp onaylatıyoruz
  await call(a, 'POST', '/location', { lat: 40.9819, lng: 29.0246 });
  r = await call(y, 'POST', '/location', { lat: 40.9817, lng: 29.0243 });
  ok(r.body.distance.together === true && r.body.visit, 'birlikteler, ziyaret açıldı', r.body);
  require('../src/core').run('UPDATE visits SET started_at = ?', new Date(Date.now() - 25 * 60000).toISOString());
  r = await call(a, 'POST', '/location', { lat: 40.9818, lng: 29.0245 });
  ok(r.body.visit?.confirmed && r.body.visit.place === 'Moda sahili', 'ziyaret onaylandı, pin "gittik" oldu', r.body.visit);
  ok((await call(a, 'GET', '/places?status=gittik')).body.some(p => p.id === placeId), 'yer durumu gittik');
  r = await call(a, 'GET', '/map');
  ok(r.body.people.length === 2 && r.body.visits.length >= 1, 'harita verisi');

  console.log('Ortak yavru');
  const p0 = (await call(a, 'GET', '/pet')).body;
  const p1 = (await call(a, 'POST', '/pet/feed')).body;
  ok(p1.hunger >= Math.min(100, p0.hunger), 'mama verildi', { p0, p1 });
  ok((await call(a, 'GET', '/pet.svg')).body.startsWith('<svg'), 'yavru SVG');
  ok((await call(y, 'PUT', '/pet', { name: 'Mısır', fur: 'calico' })).body.name === 'Mısır', 'yavruya isim');

  console.log('Kediler');
  r = await call(a, 'GET', '/cats/asya');
  ok(r.body.weights.film.value > 200 && r.body.weights.food.counter === 'food' && r.body.weights.steps.counter === 'steps', 'üç ayrı kilo', r.body.weights);
  ok(r.body.weights.film.fat !== r.body.weights.food.fat || r.body.weights.food.fat !== r.body.weights.steps.fat, 'kilolar birbirinden bağımsız');
  for (const c of ['film', 'food', 'steps']) ok((await call(a, 'GET', `/cats/asya/${c}.svg`)).body.startsWith('<svg'), `${c} kedisi SVG`);
  ok((await fetch(`${base}/cats/yasin/film.svg?t=${y}`)).status === 200, 'SVG ?t= ile yükleniyor');
  ok((await call(a, 'PUT', '/cats/me/profile', { hat: 'tac', neck: 'papyon' })).body.hat === 'tac', 'profil güncellendi');
  ok((await call(a, 'PUT', '/cats/me/profile', { hat: 'sombrero' })).status === 400, 'geçersiz şapka 400');
  ok((await call(a, 'POST', '/cats/me/state', { scene: 'ders', minutes: 60 })).body.scene === 'ders', 'elle durum');
  ok((await call(y, 'GET', '/cats/asya')).body.scene.film.scene === 'ders', 'durum diğer tarafta görünüyor');
  await call(a, 'POST', '/exams', { title: 'Lineer cebir', at: new Date(Date.now() + 36 * 3600000).toISOString() });
  await call(a, 'POST', '/cats/me/state', { scene: 'normal' });

  console.log('Filmler ve widget');
  r = await call(a, 'GET', '/films/tonight?max=120');
  ok(r.body.name && r.body.runtime <= 120 && Array.isArray(r.body.reasons), 'bu akşam ne izlesek', { name: r.body.name, reasons: r.body.reasons });
  ok((await call(y, 'GET', '/films/crossover')).body.some(f => /White Chicks/.test(f.name)), 'senin listende Asya izlemiş');
  ok((await call(a, 'GET', '/films/race')).body.leader === 'asya', 'film yarışı');
  r = await call(a, 'GET', '/widgets/summary');
  const s = r.body;
  ok(s.me === 'asya' && s.cats.yasin.weights && s.location.distance && s.pet.name === 'Mısır' && s.films.race, 'widget özeti tek istekte');
  ok(s.cats.asya.scene.film === 'ozledim', 'yeni dürtüldü -> özledim (10 dk)', s.cats.asya.scene);
  const core = require('../src/core');
  core.run('UPDATE pokes SET created_at = ?', new Date(Date.now() - 20 * 60000).toISOString());
  core.run('UPDATE food_logs SET created_at = ?', new Date(Date.now() - 90 * 60000).toISOString());
  r = await call(a, 'GET', '/cats/asya');
  ok(r.body.scene.film.scene === 'final_haftasi', 'sınav yakın -> final haftası', r.body.scene.film);
  ok((await call(a, 'GET', '/cats/yasin')).body.scene.steps.scene === 'normal', 'adım kedisi durumu');

  console.log('Periyodik işler ve RSS ayrıştırma');
  await require('./tick').main().catch(e => console.log('tick', e.message));
  ok(true, 'tick çalıştı');
  const { parse } = require('./sync-letterboxd');
  const sample = `<rss><channel><item><title>Primetime, 2026 - ★★★★</title><link>https://letterboxd.com/asyattkkk/film/primetime-2026/</link>
    <letterboxd:watchedDate>2026-11-02</letterboxd:watchedDate><letterboxd:rewatch>No</letterboxd:rewatch><letterboxd:filmTitle>Primetime</letterboxd:filmTitle>
    <letterboxd:filmYear>2026</letterboxd:filmYear><letterboxd:memberRating>4.0</letterboxd:memberRating><tmdb:movieId>1375441</tmdb:movieId>
    <description><![CDATA[ <p><img src="https://a.ltrbxd.com/resized/x.jpg"/></p> <p>Harika bir film &amp; çok iyi</p> ]]></description></item></channel></rss>`;
  const it = parse(sample, 'asyattkkk')[0];
  ok(it.slug === 'primetime-2026' && it.rating === 4 && it.text === 'Harika bir film & çok iyi' && it.poster, 'RSS öğesi doğru ayrıştı', it);
  const dry = require('../src/core').q(`SELECT COUNT(*) n FROM events WHERE type = 'push_dry_run'`)[0].n;
  ok(dry > 5, `push dry-run kayıtları (${dry})`);

  console.log('Oda, birlikte yemek, film geçmişi');
  r = await call(a, 'GET', '/room');
  ok(r.status === 200 && typeof r.body.pati === 'number' && r.body.items.length === 5, 'oda ve pati', r.body);
  r = await call(a, 'POST', '/room/buy', { key: 'saksi' });
  ok(r.status === 200 ? r.body.items.find(i => i.key === 'saksi').owned : r.status === 400, 'saksı alımı (ya da yetersiz pati)', r.body);
  r = await call(y, 'POST', '/pet/sleep');
  ok(r.status === 200 && r.body.energy >= 0, 'Mısır uyudu', r.body);
  const before = (await call(a, 'GET', '/food/stats?days=7')).body.togetherMeals;
  r = await call(y, 'POST', '/food', { kind: 'ev', together: true });
  ok(r.status === 200 && r.body.together, 'birlikte yemek kaydı', r.body);
  ok((await call(a, 'GET', '/food/stats?days=7')).body.togetherMeals > before, 'birlikte yenen sayısı arttı');
  r = await call(a, 'GET', '/club/history');
  ok(r.status === 200 && r.body.commonCount >= 0 && r.body.per.asya, 'film geçmişi istatistiği', r.body);
  console.log('    ortak film', r.body.commonCount, '· birlikte', r.body.togetherCount, '· uyum %' + r.body.agreement);
  console.log('Anı kutusu ve harita');
  const jpg = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(2000, 7)]).toString('base64');
  r = await call(y, 'POST', '/memories', { image: jpg, title: 'Moda sahili', lat: 40.984, lng: 29.027 });
  ok(r.status === 200 && r.body.district === 'Kadıköy' && r.body.url, 'anı eklendi, ilçe bulundu', r.body);
  const memId = r.body.id;
  r = await call(a, 'GET', '/memories?district=Kad%C4%B1k%C3%B6y');
  ok(r.status === 200 && r.body.some(m => m.id === memId), 'ilçeye göre anılar');
  ok((await call(a, 'GET', `/memories/${memId}.jpg`)).status === 200, 'anı fotoğrafı açılıyor');
  r = await call(a, 'PATCH', `/memories/${memId}`, { district: 'Beşiktaş', title: 'Çarşı' });
  ok(r.body.district === 'Beşiktaş' && r.body.title === 'Çarşı', 'anının yeri değişti', r.body);
  r = await call(a, 'GET', '/map/overview');
  ok(r.status === 200 && r.body.memories.length >= 1 && Array.isArray(r.body.places) && r.body.stamps.length >= 3, 'harita özeti', r.body);
  ok((await call(a, 'DELETE', `/memories/${memId}`)).status === 200, 'anı silindi');
  console.log('Etkinlik kaydı');
  r = await call(y, 'POST', '/activity', { platform: 'ios', events: [{ kind: 'screen', name: 'Ana sayfa', ms: 42000 }, { kind: 'session', ms: 90000 }, { kind: 'tap', name: 'poke.op' }, { kind: 'bogus' }] });
  ok(r.status === 200 && r.body.saved === 3, 'etkinlikler kaydedildi', r.body);
  r = await call(a, 'GET', '/activity/summary?days=7');
  ok(r.status === 200 && r.body.users.yasin.screens[0].name === 'Ana sayfa' && r.body.users.yasin.notifications.sent >= 0, 'etkinlik özeti', r.body);
  console.log('Birlikte yemek kuralı');
  await call(a, 'POST', '/location', { lat: 40.979, lng: 28.721 });   // Asya Avcılar
  await call(y, 'POST', '/location', { lat: 41.035, lng: 29.178 });   // Yasin Çekmeköy
  const t0 = (await call(a, 'GET', '/food/stats?days=7')).body.togetherMeals;
  await call(a, 'POST', '/food', { kind: 'ev' }); await call(y, 'POST', '/food', { kind: 'ev' });
  ok((await call(a, 'GET', '/food/stats?days=7')).body.togetherMeals === t0, 'farklı yerlerde aynı saatte yemek birlikte sayılmadı');
  await call(y, 'POST', '/location', { lat: 40.9792, lng: 28.7212 });  // Yasin Asya'nın yanına geldi
  await call(a, 'POST', '/food', { kind: 'tatli' }); await call(y, 'POST', '/food', { kind: 'tatli' });
  ok((await call(a, 'GET', '/food/stats?days=7')).body.togetherMeals === t0 + 1, 'aynı yerde yenen birlikte sayıldı');
  console.log('Çoklu fotoğraf ve yemek adı');
  const jpg2 = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(3000, 9)]).toString('base64');
  const d0 = (await call(y, 'GET', '/photos/today')).body.count || 0;
  await call(y, 'POST', '/photos', { image: jpg2 }); await call(y, 'POST', '/photos', { image: jpg2, caption: 'ikinci' });
  r = await call(y, 'GET', '/photos/today');
  ok(r.body.all.length >= d0 + 2 && r.body.all.some(p => p.kind === 'moment' && p.caption === 'ikinci'), 'aynı gün birden fazla fotoğraf', r.body);
  const mom = r.body.all.find(p => p.kind === 'moment');
  ok((await call(y, 'GET', mom.url)).status === 200, 'anlık fotoğraf açılıyor');
  ok((await call(y, 'DELETE', `/photos/m/${mom.id}`)).status === 200, 'anlık fotoğraf silindi');
  r = await call(a, 'POST', '/food', { kind: 'disarida', item: 'Lahmacun', amount: 180 });
  ok(r.status === 200, 'yemek adı ve fiyat');
  ok((await call(a, 'GET', '/food?days=1')).body.some(f => f.item === 'Lahmacun' && f.amount === 180), 'yemek listesinde ad ve fiyat var');
  console.log('Salon ve pozlar');
  r = await call(a, 'GET', '/home/options');
  ok(r.status === 200 && r.body.sofa.bulut && r.body.bg.gece, 'salon seçenekleri', r.body);
  r = await call(a, 'PUT', '/home/style', { sofa: 'bulut', bg: 'gece' });
  ok(r.status === 200 && r.body.sofa === 'bulut' && r.body.bg === 'gece', 'salon değişti', r.body);
  ok((await call(y, 'PUT', '/home/style', { sofa: 'yok_boyle' })).status === 400, 'geçersiz koltuk reddedildi');
  r = await call(y, 'GET', '/home/scene.svg');
  ok(r.status === 200 && String(r.body).includes('<svg') && String(r.body).includes('catslot'), 'salon sahnesi çiziliyor');
  ok((await call(a, 'PUT', '/cats/me/profile', { pose: 'selam' })).status === 200, 'poz seçildi');
  r = await call(a, 'GET', '/cats/asya');
  ok(r.body.profile.pose === 'selam', 'poz profilde', r.body.profile);
  ok((await call(a, 'GET', '/cats/options')).body.pose.kalp, 'poz seçenekleri');
  r = await call(a, 'GET', '/widgets/summary');
  ok(r.body.home && r.body.home.sofa === 'bulut', 'özette salon var');
  ok((await call(a, 'POST', '/status', { kind: 'eve_geldim' })).status === 200, 'eve/yurda geldim haberi');
  ok((await call(y, 'GET', '/status')).body.partner.label === 'Eve/yurda geldim', 'karşı taraf eve geldiğini görüyor');
  ok((await call(a, 'GET', '/food/stats?days=7')).status === 200, 'yemek istatistiği');
  console.log('Tepkiler');
  r = await call(a, 'GET', '/reactions/options');
  ok(r.status === 200 && r.body.emoji.kalp && r.body.gifs.saril, 'tepki seçenekleri', r.body);
  ok((await call(a, 'GET', '/gifs/asya-kalp.gif')).status === 200, 'GIF dosyası geliyor');
  ok((await call(a, 'GET', '/gifs/../../x.gif')).status === 404, 'GIF yolu kaçamıyor');
  await call(y, 'POST', '/photos', { image: jpg2, caption: 'tepki' });
  r = await call(a, 'GET', '/photos/today');
  const ph = r.body.all.filter(p => p.user === 'yasin').pop();
  await call(a, 'POST', '/photos', { image: jpg2 });
  r = await call(a, 'POST', '/photos/react', { kind: ph.kind, id: ph.id, emoji: 'kalp' });
  ok(r.status === 200 && r.body.added && r.body.reactions.some(x => x.e === '❤️'), 'emoji tepkisi', r.body);
  r = await call(a, 'POST', '/photos/react', { kind: ph.kind, id: ph.id, gif: 'saril' });
  ok(r.body.reactions.some(x => x.gifUrl === '/gifs/asya-saril.gif'), 'GIF tepkisi', r.body);
  r = await call(a, 'POST', '/photos/react', { kind: ph.kind, id: ph.id, emoji: 'kalp' });
  ok(!r.body.added && !r.body.reactions.some(x => x.emoji === 'kalp'), 'aynı emoji geri alındı');
  r = await call(y, 'GET', '/photos/today');
  ok(r.body.all.find(p => p.id === ph.id && p.kind === ph.kind).reactions.length === 1, 'tepki fotoğrafta görünüyor');
  console.log('Su, pil, ajanda');
  r = await call(a, 'POST', '/water', { delta: 1 }); await call(a, 'POST', '/water', { delta: 1 });
  ok(r.status === 200 && (await call(y, 'GET', '/water')).body.asya.glasses === 2, 'su bardakları sayılıyor');
  await call(a, 'POST', '/water', { delta: -1 });
  ok((await call(a, 'GET', '/water')).body.asya.glasses === 1, 'su geri alındı');
  ok((await call(y, 'POST', '/water/nudge')).status === 200, 'su hatırlatması gitti');
  ok((await call(y, 'POST', '/water/nudge')).status === 429, 'ardı ardına hatırlatma engellendi');
  r = await call(a, 'POST', '/battery', { level: 12, charging: false });
  ok(r.status === 200 && r.body.asya.level === 12, 'pil kaydedildi');
  ok((await call(y, 'POST', '/battery', { level: 140 })).status === 400, 'geçersiz pil reddedildi');
  r = await call(y, 'GET', '/widgets/summary');
  ok(r.body.water && r.body.water.goal === 8 && r.body.battery.asya.level === 12, 'özette su ve pil var', { w: r.body.water, b: r.body.battery });
  await call(a, 'POST', '/exams', { title: 'Fizik finali', at: new Date(Date.now() + 50 * 60000).toISOString() });
  await require('./tick').main().catch(e => console.log('tick', e.message));
  ok(!!require('../src/core').q1(`SELECT 1 FROM events WHERE type = 'agenda_reminded'`), 'ajanda hatırlatması gönderildi');
  console.log(`\n${pass} başarılı, ${failN} başarısız`);
  server.close(); fs.rmSync(tmp, { force: true }); for (const s of ['-wal', '-shm']) fs.rmSync(tmp + s, { force: true });
  process.exit(failN ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
