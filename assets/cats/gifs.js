// Tepki GIF'leri: kedilerden kare kare SVG üretir (rsvg + PIL ile GIF'e çevrilir)
const C = require('./yasya-cats.js'), fs = require('fs');
const LOOK = { asya: { fur: 'smokin', eyes: 'sariyesil', outfit: 'misir_kazak' }, yasin: { fur: 'sarman', eyes: 'kehribar', outfit: 'film_kapusonlu' } };
const N = 20, BG = '#FBF8F1';
const heart = (x, y, s, fill, op = 1) => `<path transform="translate(${x} ${y}) scale(${s / 10})" d="M0 3.5 C0 -1.5 -10 -2.5 -10 2 C-10 6 -3 8 0 11 C3 8 10 6 10 2 C10 -2.5 0 -1.5 0 3.5Z" fill="${fill}" opacity="${op}"/>`;
const wrap = (inner, tf = '', over = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-25 -45 280 280" width="240" height="240"><rect x="-25" y="-45" width="280" height="280" fill="${BG}"/><g transform="${tf}">${inner.replace(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" /, '<svg x="-20" y="-30" width="270" height="280" overflow="visible" ')}</g>${over}</svg>`;
const ease = t => .5 - .5 * Math.cos(t * 2 * Math.PI);   // 0→1→0
const R = { };
R.kalp = (L, i) => { const t = i / N; let o = ''; for (let k = 0; k < 3; k++) { const u = (t + k / 3) % 1; o += heart(60 + k * 55, 120 - u * 140, 8 + 6 * u, '#E24B5A', 1 - u); } const sc = 1 + .04 * ease(t); return wrap(C.render({ ...L, pose: 'kalp', expr: 'asik', fat: .3 }), `translate(110 150) scale(${sc}) translate(-110 -150)`, o); };
R.selam = (L, i) => wrap(C.render({ ...L, pose: 'selam', armAng: 18 + 36 * ease(i / N), fat: .3 }));
R.zipla = (L, i) => { const t = i / N, y = -38 * Math.sin(Math.PI * t), sq = t < .08 || t > .92 ? 'scale(1.06 .93)' : 'scale(.98 1.03)'; return wrap(C.render({ ...L, pose: 'zipla', expr: 'cok_mutlu', fat: .3 }), `translate(0 ${y.toFixed(1)}) translate(110 230) ${sq} translate(-110 -230)`); };
R.gul = (L, i) => { const t = i / N, r = 5 * Math.sin(t * 4 * Math.PI); const txt = `<text x="${172 + 4 * Math.sin(t * 6.28)}" y="${26 - 8 * ease(t)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="22" fill="#D9465A" transform="rotate(-12 180 20)">ha ha</text>`; return wrap(C.render({ ...L, expr: 'cok_mutlu', fat: .3 }), `rotate(${r.toFixed(1)} 110 200)`, txt); };
R.opucuk = (L, i) => { const t = i / N, x = 120 + 110 * t, y = 70 - 50 * t - 20 * Math.sin(t * Math.PI); return wrap(C.render({ ...L, expr: 'goz_kirp', fat: .3 }), '', heart(x, y, 6 + 12 * t, '#E24B5A', t < .9 ? 1 : (1 - t) * 10)); };
R.duygulandim = (L, i) => { const t = i / N; let o = ''; for (const [x, d] of [[86, 0], [134, .5]]) { const u = (t + d) % 1; o += `<path d="M${x} ${78 + u * 50} q-4 8 0 12 q4 -4 0 -12z" fill="#7CC4F2" opacity="${(1 - u).toFixed(2)}"/>`; } return wrap(C.render({ ...L, expr: 'agliyor', fat: .3 }), `translate(${(1.5 * Math.sin(t * 25)).toFixed(1)} 0)`, o); };
R.saril = (L, i) => { const t = i / N, sc = 1 + .05 * ease(t); let o = ''; for (let k = 0; k < 2; k++) { const u = (t + k / 2) % 1; o += heart(k ? 200 : 20, 100 - u * 110, 7 + 5 * u, '#F28A9A', 1 - u); } return wrap(C.render({ ...L, pose: 'kucak', expr: 'asik', fat: .3 }), `translate(110 230) scale(${sc}) translate(-110 -230)`, o); };
R.sok = (L, i) => { const t = i / N, y = t < .3 ? -14 * Math.sin(t / .3 * Math.PI) : 0; return wrap(C.render({ ...L, expr: 'saskin', effect: 'unlem', fat: .3 }), `translate(0 ${y.toFixed(1)})`); };
const which = process.argv[2];
for (const u of Object.keys(LOOK)) for (const k of Object.keys(R)) {
  fs.mkdirSync(`gifs/${u}-${k}`, { recursive: true });
  for (let i = 0; i < N; i++) fs.writeFileSync(`gifs/${u}-${k}/${String(i).padStart(2, '0')}.svg`, R[k]({ ...LOOK[u], hat: 'yok', face: 'yok', neck: 'yok', uid: 'g' }, i));
}
console.log(Object.keys(R).join(','));
