// Periyodik işler (cron: */10 * * * *)
// - sessiz saatte biriken dürtmeleri sabah tek bildirimle özetler
// - yavru acıkınca/küsünce (6 saatte bir) haber verir
// - sınavdan bir gün önce hatırlatır
const { q, q1, run, iso, USERS, NAME, partnerOf, minsSince } = require('../src/core');
const { notify, inQuietHours } = require('../src/push');
const { POKES } = require('../src/routes/social');
const pet = require('../src/pet');

async function main() {
  // 1) birikmiş dürtmeler
  for (const u of USERS) {
    const row = q1('SELECT * FROM users WHERE id = ?', u);
    if (inQuietHours(row)) continue;
    const held = q('SELECT kind FROM pokes WHERE to_user = ? AND held = 1', u);
    if (!held.length) continue;
    run('UPDATE pokes SET held = 0 WHERE to_user = ? AND held = 1', u);
    const kinds = [...new Set(held.map(h => POKES[h.kind]?.e || '👉'))].join(' ');
    await notify(u, { title: `🌙 Gece ${held.length} dürtme geldi`, body: `${NAME[partnerOf(u)]}: ${kinds}`, data: { type: 'poke_digest', n: held.length } });
  }
  // 2) yavru
  const v = pet.view();
  const lastWarn = q1(`SELECT at FROM pet_log WHERE action = 'notify' ORDER BY id DESC LIMIT 1`);
  if ((v.hunger < 25 || v.happiness < 25) && minsSince(lastWarn?.at) > 6 * 60) {
    run(`INSERT INTO pet_log (user, action, at) VALUES (NULL, 'notify', ?)`, iso());
    const title = v.hunger < 25 ? `🥺 ${v.name} acıktı` : `😿 ${v.name} size küstü`;
    for (const u of USERS) {
      if (inQuietHours(q1('SELECT * FROM users WHERE id = ?', u))) continue;
      await notify(u, { title, body: 'Bir mama ya da biraz sevgi iyi gelir', data: { type: 'pet' }, sound: false });
    }
  }
  // 3) sınav hatırlatma (24 saat kala, bir kez)
  for (const e of q(`SELECT * FROM exams WHERE at BETWEEN ? AND ?`, iso(), new Date(Date.now() + 24 * 3600000).toISOString())) {
    if (q1(`SELECT 1 FROM events WHERE type = 'exam_reminded' AND data = ?`, JSON.stringify({ id: e.id }))) continue;
    run(`INSERT INTO events (user, type, data, at) VALUES (?, 'exam_reminded', ?, ?)`, e.user, JSON.stringify({ id: e.id }), iso());
    await notify(partnerOf(e.user), { title: `📚 ${NAME[e.user]}'nın yarın sınavı var`, body: `${e.title} · bir "başarılar" dürtmesi iyi gider`, data: { type: 'exam', id: e.id } });
  }
}

// Sunucuyu sıcak tut: cPanel (Passenger) boşta kalan uygulamayı kapatıyor, sabah ilk açılış yavaş oluyordu.
// Cron her 10 dakikada bir uygulamaya küçük bir istek atar, süreç uyumaz.
async function keepWarm() {
  if (process.env.PUSH_DRY_RUN) return;
  const url = (process.env.PUBLIC_URL || 'https://manifambirds.com.tr/yasya') + '/status/kinds';
  try { await fetch(url, { signal: AbortSignal.timeout(8000) }); } catch {}
}

if (require.main === module) main().then(keepWarm).then(() => console.log('tick ok')).catch(e => { console.error(e); process.exit(1); });
module.exports = { main };
