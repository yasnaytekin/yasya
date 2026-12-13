// Semt pasaportu: 39 ilçe, ilk buluşmada damga
const { q, q1, run, dayOf } = require('./core');
const { ILCELER } = require('./geo');

/** Onaylanmış bir buluşmanın ilçesi daha önce damgalanmadıysa damgala. Yeni damga ise ilçe adını döner. */
function autoStamp(district, visitId = null) {
  if (!district || !ILCELER.some(i => i[0] === district)) return null;
  const r = run(`INSERT OR IGNORE INTO district_stamps (district, first_day, visit_id, source) VALUES (?, ?, ?, 'auto')`, district, dayOf(), visitId);
  return r.changes ? district : null;
}

function passport() {
  const st = Object.fromEntries(q('SELECT * FROM district_stamps').map(s => [s.district, s]));
  const list = ILCELER.map(([name, lat, lng]) => ({
    district: name, lat, lng,
    stamped: !!st[name], firstDay: st[name]?.first_day || null, note: st[name]?.note || null,
    visits: st[name] ? q1('SELECT COUNT(*) n FROM visits WHERE confirmed = 1 AND district = ?', name).n : 0,
  }));
  list.sort((a, b) => (b.stamped - a.stamped) || ((b.note === 'İlk randevu') - (a.note === 'İlk randevu')) || (a.firstDay || '').localeCompare(b.firstDay || '') || a.district.localeCompare(b.district, 'tr'));
  return { total: ILCELER.length, stamped: list.filter(d => d.stamped).length, districts: list };
}

module.exports = { autoStamp, passport };
