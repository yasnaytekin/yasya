// Mesafe ve semt bulma (API yok)
// data/istanbul-ilceler.geojson varsa poligonla, yoksa ilçe merkezlerine en yakın ilçe ile bulur.
const fs = require('node:fs');
const path = require('node:path');
const { ROOT } = require('./core');

function haversineKm(a, b) {
  const R = 6371, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Yaklaşık ilçe merkezleri (lat, lng)
const ILCELER = [
  ['Adalar', 40.876, 29.091], ['Arnavutköy', 41.184, 28.740], ['Ataşehir', 40.984, 29.106], ['Avcılar', 40.979, 28.721],
  ['Bağcılar', 41.039, 28.856], ['Bahçelievler', 41.000, 28.861], ['Bakırköy', 40.980, 28.872], ['Başakşehir', 41.093, 28.802],
  ['Bayrampaşa', 41.046, 28.912], ['Beşiktaş', 41.043, 29.008], ['Beykoz', 41.134, 29.092], ['Beylikdüzü', 40.982, 28.640],
  ['Beyoğlu', 41.037, 28.977], ['Büyükçekmece', 41.021, 28.585], ['Çatalca', 41.143, 28.461], ['Çekmeköy', 41.035, 29.178],
  ['Esenler', 41.044, 28.876], ['Esenyurt', 41.034, 28.680], ['Eyüpsultan', 41.048, 28.934], ['Fatih', 41.019, 28.940],
  ['Gaziosmanpaşa', 41.066, 28.912], ['Güngören', 41.022, 28.873], ['Kadıköy', 40.990, 29.029], ['Kağıthane', 41.081, 28.973],
  ['Kartal', 40.906, 29.188], ['Küçükçekmece', 41.000, 28.780], ['Maltepe', 40.935, 29.155], ['Pendik', 40.877, 29.258],
  ['Sancaktepe', 41.000, 29.231], ['Sarıyer', 41.167, 29.050], ['Silivri', 41.074, 28.247], ['Sultanbeyli', 40.960, 29.268],
  ['Sultangazi', 41.106, 28.867], ['Şile', 41.176, 29.613], ['Şişli', 41.060, 28.987], ['Tuzla', 40.816, 29.300],
  ['Ümraniye', 41.016, 29.124], ['Üsküdar', 41.023, 29.015], ['Zeytinburnu', 40.994, 28.904],
];

let polygons = null;
function loadPolygons() {
  if (polygons !== null) return polygons;
  const p = path.join(ROOT, 'data', 'istanbul-ilceler.geojson');
  polygons = [];
  // Gömülü sade sınırlar (ozanyerli/istanbul-districts-geojson'dan sadeleştirildi): [{name, rings}]
  const own = path.join(__dirname, 'istanbul-ilceler.json');
  if (!fs.existsSync(p) && fs.existsSync(own)) {
    try { for (const d of JSON.parse(fs.readFileSync(own, 'utf8'))) polygons.push({ name: d.name, polys: d.rings.map(r => [r]) }); }
    catch (e) { console.error('İlçe sınırları okunamadı', e.message); }
    return polygons;
  }
  if (fs.existsSync(p)) {
    try {
      const g = JSON.parse(fs.readFileSync(p, 'utf8'));
      for (const f of g.features || []) {
        const name = f.properties?.name || f.properties?.NAME || f.properties?.ilce_adi || f.properties?.display_name;
        const geom = f.geometry; if (!name || !geom) continue;
        const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
        polygons.push({ name, polys });
      }
    } catch (e) { console.error('GeoJSON okunamadı', e.message); }
  }
  return polygons;
}
function inRing(x, y, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function districtOf(lat, lng) {
  for (const { name, polys } of loadPolygons()) {
    for (const poly of polys) if (inRing(lng, lat, poly[0]) && !poly.slice(1).some(h => inRing(lng, lat, h))) return name;
  }
  let best = null, bd = Infinity;
  for (const [name, la, ln] of ILCELER) { const d = haversineKm({ lat, lng }, { lat: la, lng: ln }); if (d < bd) { bd = d; best = name; } }
  return bd <= 25 ? best : 'İstanbul dışı';
}

const midpoint = (a, b) => ({ lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 });

module.exports = { haversineKm, districtOf, midpoint, ILCELER };
