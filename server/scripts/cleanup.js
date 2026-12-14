// Tek seferlik temizlik: deneme kayıtlarını siler, Mısır'ı sıfırlar.
// KALIR: eşleşmeler (users, devices), Letterboxd verisi, pasaport pulları, kedi kıyafetleri,
//        ajanda (exams), anılar, film kulübü.
// Kullanım: data/temizle.flag dosyası varsa sunucu açılırken bir kez çalışır, sonra dosyayı .yapildi yapar.
const fs = require('node:fs');
const path = require('node:path');
const { db, config, iso } = require('../src/core');

function cleanup() {
  const d = db();
  const tables = ['pokes', 'statuses', 'food_logs', 'steps_daily', 'daily_photos', 'places', 'visits',
    'activity_log', 'events', 'location_history', 'locations', 'pet_log', 'room_items', 'cat_state'];
  const counts = {};
  d.exec('BEGIN');
  try {
    for (const t of tables) {
      try { counts[t] = d.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n; d.exec(`DELETE FROM ${t}`); }
      catch (e) { counts[t] = 'yok'; }
    }
    d.prepare(`UPDATE pet SET name = 'Rıfkıcan', hunger = 80, happiness = 80, energy = 80, updated_at = ? WHERE id = 1`).run(iso());
    d.exec('COMMIT');
  } catch (e) { d.exec('ROLLBACK'); throw e; }
  // günün fotoğrafı dosyaları
  const dir = path.join(path.dirname(config.dbPath), 'photos');
  let files = 0;
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) { fs.rmSync(path.join(dir, f), { force: true }); files++; }
  d.exec('VACUUM');
  // Asya'ya yeni eşleştirme kodu (eski kod deneme telefonunda kullanıldı)
  const asyaCode = require('./pair').makeCode('asya');
  return { deleted: counts, photoFiles: files, asyaCode, at: iso() };
}

function runIfFlagged() {
  const flag = path.join(path.dirname(config.dbPath), 'temizle.flag');
  if (!fs.existsSync(flag)) return null;
  const r = cleanup();
  fs.writeFileSync(flag.replace(/\.flag$/, '.yapildi'), JSON.stringify(r, null, 1));
  fs.rmSync(flag, { force: true });
  console.log('temizlik yapıldı', JSON.stringify(r));
  return r;
}

module.exports = { cleanup, runIfFlagged };
if (require.main === module) console.log(JSON.stringify(cleanup(), null, 1));
