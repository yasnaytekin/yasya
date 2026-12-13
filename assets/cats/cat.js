// Geriye dönük uyumluluk: eski cat.js çağrıları yeni motora yönlenir.
// Yeni kod için yasya-cats.js kullan.
const C = require('./yasya-cats.js');
const catSvg = (who, fat, extra = {}) => C.render({ ...C.DEFAULTS[who], ...extra, fat });
module.exports = { catSvg, fatFromFilms: C.fatFromFilms, LEVELS: C.LEVELS, ...C };

// node cat.js -> seviyeler/ ve durumlar/ klasörlerine SVG üretir
if (require.main === module) {
  const fs = require('node:fs'), path = require('node:path');
  const films = { asya: +(process.argv[2] || 251), yasin: +(process.argv[3] || 172) };
  for (const d of ['seviyeler', 'durumlar']) fs.mkdirSync(path.join(__dirname, d), { recursive: true });
  for (const who of ['yasin', 'asya']) {
    for (const l of C.LEVELS) fs.writeFileSync(path.join(__dirname, 'seviyeler', `${who}-${l.key}.svg`), C.render({ ...C.DEFAULTS[who], fat: l.fat }));
    for (const s of Object.keys(C.SCENES)) fs.writeFileSync(path.join(__dirname, 'durumlar', `${who}-${s}.svg`), C.scene(C.DEFAULTS[who], s, films[who]));
  }
  console.log('ok', films);
}
