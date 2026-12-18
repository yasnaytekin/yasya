// Ortak yavru: puanlar zamanla azalır, sizin hareketlerinizle dolar. Asla ölmez.
const { q1, run, iso, hourOf, clamp, minsSince, logEvent } = require('./core');
const { Cats } = require('./cats');

const DECAY = { hunger: 4, happiness: 2, energy: 3 };   // saatte
const NIGHT_ENERGY = 6;                                    // gece 00-08 arası saatte dolan enerji

function load() {
  const p = q1('SELECT * FROM pet WHERE id = 1');
  const hours = Math.max(0, minsSince(p.updated_at) / 60);
  if (hours > 0) {
    p.hunger = clamp(p.hunger - DECAY.hunger * hours, 0, 100);
    p.happiness = clamp(p.happiness - DECAY.happiness * hours, 0, 100);
    const nightFrac = [0, 1, 2, 3, 4, 5, 6, 7].includes(hourOf()) ? 1 : 0;
    p.energy = clamp(p.energy - DECAY.energy * hours * (1 - nightFrac) + NIGHT_ENERGY * hours * nightFrac, 0, 100);
  }
  return p;
}
function save(p) {
  run('UPDATE pet SET hunger = ?, happiness = ?, energy = ?, updated_at = ?, name = ?, fur = ?, eyes = ? WHERE id = 1',
    Math.round(p.hunger * 10) / 10, Math.round(p.happiness * 10) / 10, Math.round(p.energy * 10) / 10, iso(), p.name, p.fur, p.eyes);
  return p;
}

// Olaylar -> etkiler
const EFFECTS = {
  feed:         { hunger: +25 },            // uygulamadan mama ver
  play:         { happiness: +20, energy: -6 },
  pet:          { happiness: +6 },          // sev
  sleep:        { energy: +30, happiness: +2 }, // uyut
  food_log:     { hunger: +10 },            // biriniz yemek girince yavruya da bir lokma
  poke:         { happiness: +2 },
  film_night:   { happiness: +30, energy: -5 },
  walk_1k:      { energy: +2, happiness: +1 }, // her 1000 adımda
  together:     { happiness: +25 },         // birlikte bir yerde 20+ dk
  toy:          { happiness: +3, energy: -1 }, // odadaki eşyayla oyna
};
function apply(action, user = null, times = 1) {
  const e = EFFECTS[action]; if (!e) throw Object.assign(new Error('Geçersiz eylem'), { status: 400 });
  const p = load();
  for (const k of Object.keys(e)) p[k] = clamp(p[k] + e[k] * times, 0, 100);
  save(p);
  run('INSERT INTO pet_log (user, action, at) VALUES (?, ?, ?)', user, action, iso());
  return view(p);
}

function mood(p) {
  if (p.hunger < 30) return { scene: 'ac', text: 'Karnı aç' };
  if (p.energy < 25) return { scene: 'uykulu', text: 'Uykusu var' };
  if (p.happiness < 30) return { scene: 'kuskun', text: 'Size küstü' };
  if (p.hunger > 70 && p.happiness > 70 && p.energy > 50) return { scene: 'kutlama', text: 'Çok mutlu' };
  return { scene: 'normal', text: 'Keyfi yerinde' };
}
function view(p = load()) {
  const m = mood(p);
  return { name: p.name, fur: p.fur, hunger: Math.round(p.hunger), happiness: Math.round(p.happiness), energy: Math.round(p.energy), mood: m.text, scene: m.scene };
}
function svg() {
  const p = load(); const m = mood(p);
  const { ad, ...over } = Cats.SCENES[m.scene] || {};
  // yavru küçük kalır, tokken biraz göbeklenir
  return Cats.render({ fur: p.fur, eyes: p.eyes, ...over, hat: m.scene === 'kutlama' ? 'yok' : over.hat || 'yok', prop: m.scene === 'kutlama' ? 'yok' : over.prop || 'yok', fat: clamp(p.hunger / 100) * 0.35 });
}
function rename(name, fur, eyes) {
  const p = load();
  if (name) p.name = String(name).slice(0, 24);
  if (fur) { if (!(fur in Cats.OPTIONS.fur)) throw Object.assign(new Error('Geçersiz kürk'), { status: 400 }); p.fur = fur; }
  if (eyes) { if (!(eyes in Cats.OPTIONS.eyes)) throw Object.assign(new Error('Geçersiz göz'), { status: 400 }); p.eyes = eyes; }
  save(p); logEvent(null, 'pet_rename', { name: p.name, fur: p.fur });
  return view(p);
}

module.exports = { load, apply, view, svg, rename, mood, EFFECTS };
