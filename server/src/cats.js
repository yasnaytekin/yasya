// Kediler: her sayaç için ayrı kilo (film / yemek / yürüyüş), profil ve otomatik durum
const path = require('node:path');
const Cats = require(path.join(__dirname, '..', '..', 'assets', 'cats', 'yasya-cats.js'));
const { q, q1, run, iso, dayOf, daysAgo, hourOf, minsSince, clamp, r1, partnerOf, now } = require('./core');

// Yemek türleri ve kediye etkisi (porsiyon ağırlığı)
const FOOD_KINDS = {
  ev:           { ad: 'Evde/yurtta',  w: 0.8 },
  disarida:     { ad: 'Dışarıda',     w: 1.2 },
  siparis:      { ad: 'Sipariş',      w: 1.5 },
  tatli:        { ad: 'Tatlı',        w: 1.2 },
  atistirmalik: { ad: 'Atıştırmalık', w: 0.6 },
  kahve:        { ad: 'Kahve/çay',    w: 0.3 },
};

const LABELS = {
  film:  ['Yavru', 'Tosun', 'Tombik', 'Top', 'Somun'],
  food:  ['Sıska', 'Normal', 'Tombik', 'Göbekli', 'Obez'],
  steps: ['Atlet', 'Fit', 'Normal', 'Tembel', 'Koltuk patatesi'],
};
const label = (counter, fat) => LABELS[counter][Math.min(4, Math.floor(fat * 5))];

// Film kilosu: yılın diary sayısı
function filmWeight(user, year = dayOf().slice(0, 4)) {
  const n = q1(`SELECT COUNT(*) n FROM lb_diary WHERE user = ? AND watched_date LIKE ?`, user, `${year}%`).n;
  const f = Cats.fatFromFilms(n);
  return { counter: 'film', value: n, unit: 'film', fat: r1(f.fat * 100) / 100, label: f.ad, next: f.next };
}

// Yemek kilosu: son 7 günün ağırlıklı porsiyonu. ~2,3 ağırlıklı öğün/gün normal; 4+/gün obez.
function foodWeight(user) {
  const rows = q(`SELECT kind, COUNT(*) n FROM food_logs WHERE user = ? AND day > ? GROUP BY kind`, user, daysAgo(7));
  const score = rows.reduce((s, r) => s + (FOOD_KINDS[r.kind]?.w ?? 1) * r.n, 0);
  const fat = clamp((score - 8) / 22);
  return { counter: 'food', value: r1(score), unit: 'porsiyon (7 gün)', fat: r1(fat * 100) / 100, label: label('food', fat) };
}

// Yürüyüş kilosu: son 7 günün ortalama adımı. 12.000+ atlet, 2.000- koltuk patatesi.
function stepsWeight(user) {
  const rows = q(`SELECT steps FROM steps_daily WHERE user = ? AND day > ? AND day <= ?`, user, daysAgo(7), dayOf());
  const avg = rows.length ? rows.reduce((s, r) => s + r.steps, 0) / 7 : 0;
  const fat = clamp((12000 - avg) / 10000);
  return { counter: 'steps', value: Math.round(avg), unit: 'adım/gün (7 gün ort.)', fat: r1(fat * 100) / 100, label: label('steps', fat) };
}

const WEIGHTS = { film: filmWeight, food: foodWeight, steps: stepsWeight };
const weights = user => ({ film: filmWeight(user), food: foodWeight(user), steps: stepsWeight(user) });

// Profil (ayarlardan)
const PROFILE_KEYS = ['fur', 'eyes', 'outfit', 'hat', 'face', 'neck', 'pose'];
function profile(user) {
  const p = q1('SELECT fur, eyes, outfit, hat, face, neck, pose FROM cat_profiles WHERE user = ?', user);
  return p ? { ...p, pose: p.pose || 'otur' } : { ...Cats.DEFAULTS[user] };
}
function setProfile(user, patch) {
  const cur = profile(user);
  for (const k of PROFILE_KEYS) {
    if (patch[k] === undefined) continue;
    if (!(patch[k] in Cats.OPTIONS[k])) throw Object.assign(new Error(`Geçersiz ${k}: ${patch[k]}`), { status: 400 });
    cur[k] = patch[k];
  }
  run(`INSERT INTO cat_profiles (user, fur, eyes, outfit, hat, face, neck, pose, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user) DO UPDATE SET fur=excluded.fur, eyes=excluded.eyes, outfit=excluded.outfit, hat=excluded.hat, face=excluded.face, neck=excluded.neck, pose=excluded.pose, updated_at=excluded.updated_at`,
    user, cur.fur, cur.eyes, cur.outfit, cur.hat, cur.face, cur.neck, cur.pose || 'otur');
  return cur;
}

// Elle seçilen durum ("şu an ne yapıyorsun")
function setState(user, scene, minutes = 120) {
  if (!(scene in Cats.SCENES)) throw Object.assign(new Error('Geçersiz durum'), { status: 400 });
  const until = new Date(now().getTime() + minutes * 60000).toISOString();
  run(`INSERT INTO cat_state (user, scene, until, updated_at) VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(user) DO UPDATE SET scene=excluded.scene, until=excluded.until, updated_at=excluded.updated_at`, user, scene, until);
  return { scene, until };
}

// Otomatik durum: öncelik sırasıyla kurallar
function autoScene(user, counter = 'film') {
  const st = q1('SELECT scene, until FROM cat_state WHERE user = ?', user);
  if (st && st.until && new Date(st.until) > now()) return { scene: st.scene, why: 'elle_secildi' };

  const lastEat = q1('SELECT created_at FROM food_logs WHERE user = ? ORDER BY id DESC LIMIT 1', user);
  const lastPokeIn = q1('SELECT created_at, kind FROM pokes WHERE to_user = ? ORDER BY id DESC LIMIT 1', user);
  const lastAct = q1(`SELECT at FROM events WHERE user = ? AND type IN ('activity') ORDER BY id DESC LIMIT 1`, user);
  const stepsToday = q1('SELECT steps FROM steps_daily WHERE user = ? AND day = ?', user, dayOf())?.steps || 0;
  const examSoon = q1(`SELECT title, at FROM exams WHERE user = ? AND at > ? ORDER BY at LIMIT 1`, user, iso());
  const h = hourOf();

  if (counter === 'food') {
    if (lastEat && minsSince(lastEat.created_at) < 60) return { scene: 'yemek', why: 'yeni_yedi' };
    if (!lastEat || minsSince(lastEat.created_at) > 8 * 60) return { scene: 'ac', why: 'uzun_suredir_yemedi' };
    return { scene: 'normal', why: 'varsayilan' };
  }
  if (counter === 'steps') {
    if (stepsToday >= 12000) return { scene: 'kral', why: 'adim_rekoru' };
    if (stepsToday < 2000 && h >= 18) return { scene: 'kuskun', why: 'az_yurudu' };
    return { scene: 'normal', why: 'varsayilan' };
  }
  // film / genel avatar
  if ((h >= 1 && h < 7) && minsSince(lastAct?.at) > 60) return { scene: 'uyku', why: 'gece' };
  if (lastPokeIn && minsSince(lastPokeIn.created_at) < 10) return { scene: 'ozledim', why: 'durtuldu' };
  if (examSoon && (new Date(examSoon.at) - now()) < 3 * 86400000) return { scene: 'final_haftasi', why: 'sinav_yakin', exam: examSoon.title };
  if (lastEat && minsSince(lastEat.created_at) < 45) return { scene: 'yemek', why: 'yeni_yedi' };
  if (stepsToday >= 12000) return { scene: 'kral', why: 'adim_rekoru' };
  return { scene: 'normal', why: 'varsayilan' };
}

function render(user, counter = 'film', sceneKey, extra = {}) {
  const w = WEIGHTS[counter] ? WEIGHTS[counter](user) : filmWeight(user);
  const sc = sceneKey && sceneKey in Cats.SCENES ? sceneKey : autoScene(user, counter).scene;
  const { ad, ...over } = Cats.SCENES[sc];
  return Cats.render({ ...profile(user), ...over, fat: w.fat, ...extra });
}

// ---------------------------------------------------------------- SALON (koltuk + arka plan + iki kedi)
const Room = require(path.join(__dirname, '..', '..', 'assets', 'cats', 'yasya-room.js'));
const homeStyle = () => { const r = q1('SELECT sofa, bg, updated_by, updated_at FROM home_style WHERE id = 1'); return r || { ...Room.DEFAULT }; };
function setHomeStyle(user, patch) {
  const cur = homeStyle();
  if (patch.sofa !== undefined) { if (!(patch.sofa in Room.OPTIONS.sofa)) throw Object.assign(new Error('Geçersiz koltuk'), { status: 400 }); cur.sofa = patch.sofa; }
  if (patch.bg !== undefined) { if (!(patch.bg in Room.OPTIONS.bg)) throw Object.assign(new Error('Geçersiz arka plan'), { status: 400 }); cur.bg = patch.bg; }
  run(`INSERT INTO home_style (id, sofa, bg, updated_by, updated_at) VALUES (1, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET sofa=excluded.sofa, bg=excluded.bg, updated_by=excluded.updated_by, updated_at=excluded.updated_at`,
    cur.sofa, cur.bg, user, iso());
  return homeStyle();
}
/** Asya solda, Yasin sağda; anim=false iken hareketsiz (widget/çizici için) */
function renderHome({ sofa, bg, anim = true } = {}) {
  const st = homeStyle();
  const cat = u => ({ user: u, fat: filmWeight(u).fat, svg: render(u, 'film', null, { anim, uid: u[0] }) });
  return Room.render({ sofa: sofa || st.sofa, bg: bg || st.bg, anim, cats: [cat('asya'), cat('yasin')] });
}

module.exports = { Cats, Room, homeStyle, setHomeStyle, renderHome, FOOD_KINDS, weights, filmWeight, foodWeight, stepsWeight, profile, setProfile, setState, autoScene, render, partnerOf };
