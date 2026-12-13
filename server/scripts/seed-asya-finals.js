// Asya'nın Aralık 2026 final takvimi -> exams tablosu (tekrar çalıştırılırsa çift kayıt açmaz)
const { db } = require('../src/core');
const d = db();
const list = [
  ['2026-12-21T09:30', 'Micro · M2'],
  ['2026-12-21T12:30', 'Anayasa · UB1'],
  ['2026-12-22T09:30', 'Siyaset Bilimi · M3'],
  ['2026-12-23T11:00', 'Hukukun Temel Kavramları'],
  ['2026-12-24T09:30', 'İktisat Tarihi'],
  ['2026-12-28T11:00', 'Türkçe'],
  ['2026-12-29T09:30', 'Political History'],
  ['2026-12-29T15:30', 'Volunteering Studies'],
  ['2026-12-31T11:00', 'Research Methods'],
];
let n = 0;
for (const [t, title] of list) {
  const at = new Date(t + ':00+03:00').toISOString();
  if (d.prepare('SELECT 1 FROM exams WHERE user = ? AND at = ? AND title = ?').get('asya', at, title)) continue;
  d.prepare('INSERT INTO exams (user, title, at) VALUES (?, ?, ?)').run('asya', title, at); n++;
}
console.log(`${n} sınav eklendi`);
