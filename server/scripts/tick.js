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
  // 3) ajanda: etkinlik yaklaşınca ikinize de haber (1 gün ve 1 saat kala, her biri bir kez)
  const STEPS = [{ k: 'gun', ms: 24 * 3600000, when: 'Yarın' }, { k: 'saat', ms: 3600000, when: '1 saat sonra' }];
  for (const e of q(`SELECT * FROM exams WHERE at BETWEEN ? AND ?`, iso(), new Date(Date.now() + 24 * 3600000 + 600000).toISOString())) {
    const left = new Date(e.at) - Date.now();
    for (const st of STEPS) {
      if (left > st.ms) continue;
      if (st.k === 'gun' && left < 2 * 3600000) continue;              // son 2 saatte eklendiyse "yarın" değil, saat hatırlatması yeter
      const key = JSON.stringify({ id: e.id, k: st.k });
      if (q1(`SELECT 1 FROM events WHERE type = 'agenda_reminded' AND data = ?`, key)) continue;
      run(`INSERT INTO events (user, type, data, at) VALUES (?, 'agenda_reminded', ?, ?)`, e.user, key, iso());
      const time = new Date(e.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
      for (const u of USERS) {
        const mine = u === e.user;
        await notify(u, {
          title: `${st.when}: ${e.title}`,
          body: mine ? `Saat ${time}` : `${NAME[e.user]} için, saat ${time} · bir "başarılar" iyi gider`,
          data: { type: 'exam', id: e.id },
        });
      }
    }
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
