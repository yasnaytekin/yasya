// Yasya salonu: arka plan + koltuk + iki kedi tek sahnede (400 x 230)
// Katmanlar: arka plan → koltuğun arkası → kediler → koltuğun önü (kolçaklar, minder ağzı)
// Hareketler CSS ile (WebView'de oynar; statik çizicilerde sahne olduğu gibi durur)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YasyaRoom = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 400, H = 230, FLOOR = 200, SEAT = 166;
  const r1 = n => Math.round(n * 10) / 10;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // renk aç/koyulaştır
  const shade = (hex, k) => {
    const v = parseInt(hex.slice(1), 16); let r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    const f = c => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k));
    return '#' + [f(r), f(g), f(b)].map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('');
  };
  const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const rg = (id, stops, cx = .5, cy = .5, r = .5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  const heart = (x, y, s, fill) => `<path d="M${x} ${r1(y + s * .35)} C${x} ${r1(y - s * .15)} ${r1(x - s)} ${r1(y - s * .25)} ${r1(x - s)} ${r1(y + s * .2)} C${r1(x - s)} ${r1(y + s * .6)} ${r1(x - s * .3)} ${r1(y + s * .8)} ${x} ${r1(y + s * 1.1)} C${r1(x + s * .3)} ${r1(y + s * .8)} ${r1(x + s)} ${r1(y + s * .6)} ${r1(x + s)} ${r1(y + s * .2)} C${r1(x + s)} ${r1(y - s * .25)} ${x} ${r1(y - s * .15)} ${x} ${r1(y + s * .35)}Z" fill="${fill}"/>`;
  const floorShadow = (cx, w, y = 212) => `<ellipse cx="${cx}" cy="${y}" rx="${w}" ry="7" fill="url(#rShadow)"/>`;

  // ================================================================ ARKA PLANLAR
  // Her biri: { ad, draw() } → duvar + zemin + süs. Zemin çizgisi FLOOR (200).
  const BACKGROUNDS = {
    salon: { ad: 'Salon', draw() {
      let s = `<defs>${lg('rWall', [[0, '#EEF2E4'], [1, '#DDE6CF']])}${lg('rFloor', [[0, '#CFA57C'], [1, '#B98B60']])}${rg('rLamp', [[0, '#FFE9B0', .75], [1, '#FFE9B0', 0]])}</defs>`;
      s += `<rect width="${W}" height="${FLOOR}" fill="url(#rWall)"/>`;
      for (let x = 12; x < W; x += 24) s += `<rect x="${x}" y="0" width="8" height="${FLOOR}" fill="#D3DEC4" opacity=".45"/>`;
      // süpürgelik
      s += `<rect y="${FLOOR - 12}" width="${W}" height="12" fill="#F7F5EE"/><rect y="${FLOOR - 13}" width="${W}" height="2" fill="#C9C2B2"/>`;
      // parke
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#rFloor)"/>`;
      for (let y = FLOOR + 8, i = 0; y < H; y += 9, i++) { s += `<path d="M0 ${y} H${W}" stroke="#A87C52" stroke-width=".8" opacity=".6"/>`; for (let x = (i % 2) * 40 + 20; x < W; x += 80) s += `<path d="M${x} ${y - 9} v9" stroke="#A87C52" stroke-width=".8" opacity=".5"/>`; }
      // halı
      s += `<ellipse cx="200" cy="222" rx="170" ry="14" fill="#E6C9A8"/><ellipse cx="200" cy="222" rx="158" ry="10" fill="none" stroke="#C98E6B" stroke-width="2" stroke-dasharray="6 5"/>`;
      // çerçeveler (kafaların üstünde kalan duvar)
      const frame = (x, y, w, h, inner) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#8A5A3B"/><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" fill="#FBF8F1"/>${inner}`;
      s += frame(150, 8, 34, 26, heart(167, 14, 7, '#D9465A'));
      s += frame(192, 4, 22, 30, `<circle cx="203" cy="16" r="5" fill="#F2C230"/><path d="M196 30 l5 -8 l4 5 l3 -3 l3 6z" fill="#6F9A5A"/>`);
      s += frame(222, 10, 30, 22, `<path d="M227 27 q5 -10 10 0 q5 -10 10 0" fill="none" stroke="#4E6FA8" stroke-width="2"/>`);
      // duvar lambası (sol) ve saksı (sağ)
      s += `<circle cx="22" cy="70" r="40" fill="url(#rLamp)" class="glow"/><path d="M8 54 h28 l-6 -18 h-16z" fill="#F2C9A8"/><rect x="20" y="54" width="4" height="40" fill="#8A5A3B"/><rect x="12" y="94" width="20" height="4" rx="2" fill="#8A5A3B"/>`;
      s += `<path d="M366 ${FLOOR + 6} l4 -34 h24 l4 34z" fill="#C9734B"/><rect x="368" y="${FLOOR - 30}" width="28" height="5" rx="2" fill="#A85A38"/>`;
      s += `<g class="sway" style="transform-origin:382px ${FLOOR - 30}px">`;
      for (const [a, l, c] of [[-38, 46, '#4F7A4A'], [-12, 58, '#5F8F55'], [14, 52, '#4F7A4A'], [36, 40, '#6FA05E'], [-60, 34, '#5F8F55']]) {
        const rad = a * Math.PI / 180, ex = 382 + Math.sin(rad) * l, ey = FLOOR - 30 - Math.cos(rad) * l;
        s += `<path d="M382 ${FLOOR - 30} Q${r1(382 + Math.sin(rad) * l * .4 - 6)} ${r1(FLOOR - 30 - Math.cos(rad) * l * .6)} ${r1(ex)} ${r1(ey)}" stroke="#3F6A3A" stroke-width="2" fill="none"/>`;
        s += `<ellipse cx="${r1(ex)}" cy="${r1(ey)}" rx="11" ry="6" fill="${c}" transform="rotate(${a - 90} ${r1(ex)} ${r1(ey)})"/>`;
      }
      return s + `</g>`;
    } },

    gece: { ad: 'Gece penceresi', draw() {
      let s = `<defs>${lg('rNight', [[0, '#141B3A'], [.7, '#2D3A6B'], [1, '#5B5A86']])}${lg('rNWall', [[0, '#2E2C44'], [1, '#26243A']])}${rg('rMoon', [[0, '#FFF6D6', .9], [.4, '#FFF6D6', .25], [1, '#FFF6D6', 0]])}${rg('rWarm', [[0, '#FFC979', .55], [1, '#FFC979', 0]])}${lg('rNFloor', [[0, '#4A3A35'], [1, '#3A2D29']])}</defs>`;
      s += `<rect width="${W}" height="${FLOOR}" fill="url(#rNWall)"/>`;
      // kemerli pencere
      const wx = 108, ww = 184, wt = 4, wb = 112;
      const arch = `M${wx} ${wb} V${wt + 60} Q${wx} ${wt} ${wx + ww / 2} ${wt} Q${wx + ww} ${wt} ${wx + ww} ${wt + 60} V${wb}Z`;
      s += `<path d="${arch}" fill="#F3E9DA"/>`;
      s += `<clipPath id="rWin"><path d="M${wx + 7} ${wb} V${wt + 62} Q${wx + 7} ${wt + 8} ${wx + ww / 2} ${wt + 8} Q${wx + ww - 7} ${wt + 8} ${wx + ww - 7} ${wt + 62} V${wb}Z"/></clipPath>`;
      s += `<g clip-path="url(#rWin)"><rect x="${wx}" y="0" width="${ww}" height="${wb}" fill="url(#rNight)"/>`;
      const R = rng(7);
      for (let i = 0; i < 26; i++) { const x = wx + 10 + R() * (ww - 20), y = wt + 10 + R() * 52, r = .6 + R() * 1.3; s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#FFF" class="tw${i % 3}" opacity="${r1(.5 + R() * .5)}"/>`; }
      s += `<circle cx="252" cy="34" r="28" fill="url(#rMoon)"/><circle cx="252" cy="34" r="11" fill="#FFF3C9"/><circle cx="248" cy="31" r="2" fill="#EADFB4"/><circle cx="255" cy="38" r="1.5" fill="#EADFB4"/>`;
      // İstanbul silueti (pencerenin alt yarısı, koltuğun üstünde kalır): Galata Kulesi, cami, minareler
      s += `<g transform="translate(0 -46)">`;
      const sil = '#151A31';
      s += `<path d="M${wx} 132 h20 v-10 h14 v12 h10 v-16 h12 v20 h8 v-8 h16 v14 h10 v-22 h14 v22 h12 v-12 h18 v16 h14 v-10 h20 v-6 h14 v20 V160 H${wx}Z" fill="#1C2342"/>`;
      s += `<path d="M150 160 V102 h-4 l12 -26 l12 26 h-4 V160Z" fill="${sil}"/><rect x="149" y="100" width="18" height="3" fill="${sil}"/>`;
      for (const y of [108, 118, 128]) s += `<rect x="155" y="${y}" width="3" height="5" rx="1" fill="#F7D98A" class="tw1"/>`;
      s += `<path d="M218 160 V126 Q240 98 262 126 V160Z" fill="${sil}"/><path d="M206 160 V132 Q216 122 226 132 V160Z M254 160 V132 Q264 122 274 132 V160Z" fill="${sil}"/>`;
      for (const x of [200, 280]) s += `<path d="M${x} 160 V96 l2 -10 l2 10 V160Z" fill="${sil}"/><rect x="${x - 1}" y="108" width="6" height="2" fill="${sil}"/>`;
      s += `<path d="M240 102 v-6" stroke="${sil}" stroke-width="1.5"/>`;
      s += `<rect x="${wx}" y="146" width="${ww}" height="14" fill="#22305A"/>`;
      for (let i = 0; i < 7; i++) s += `<path d="M${wx + 14 + i * 26} ${150 + (i % 3) * 3} h${10 + (i % 2) * 6}" stroke="#F7D98A" stroke-width="1.4" opacity=".6" class="tw${i % 3}"/>`;
      s += `</g>`;
      s += `</g>`;
      // kayıtlar
      s += `<path d="M${wx + ww / 2} ${wt + 8} V${wb} M${wx + 7} 64 H${wx + ww - 7}" stroke="#F3E9DA" stroke-width="5"/>`;
      s += `<rect x="${wx - 6}" y="${wb - 2}" width="${ww + 12}" height="8" rx="2" fill="#E2D5C1"/>`;
      // perdeler
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? wx - 34 : wx + ww + 34;
        const xi = side < 0 ? wx + 14 : wx + ww - 14;
        s += `<path d="M${x0} 0 H${xi} Q${xi + side * -8} 60 ${xi + side * -24} 96 Q${xi + side * -30} 150 ${x0 + side * -6} ${FLOOR} H${x0 + side * 10} Z" fill="#7C3B55"/>`;
        s += `<path d="M${x0 + side * -10} 0 Q${x0 + side * -16} 100 ${x0 + side * -4} ${FLOOR} M${(x0 + xi) / 2} 0 Q${(x0 + xi) / 2 + side * -10} 70 ${(x0 + xi) / 2 + side * -24} 140" stroke="#5E2A40" stroke-width="3" fill="none" opacity=".6"/>`;
      }
      s += `<rect x="70" y="2" width="260" height="5" rx="2.5" fill="#B89A6A"/>`;
      // sıcak abajur ışığı
      s += `<circle cx="28" cy="120" r="70" fill="url(#rWarm)" class="glow"/><path d="M14 98 h28 l-5 -20 h-18z" fill="#F4C27A"/><rect x="26" y="98" width="3" height="${FLOOR - 98}" fill="#8A6A4A"/><ellipse cx="27.5" cy="${FLOOR}" rx="10" ry="3" fill="#8A6A4A"/>`;
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#rNFloor)"/><ellipse cx="200" cy="222" rx="170" ry="14" fill="#5B4A6B"/><ellipse cx="200" cy="222" rx="160" ry="10" fill="none" stroke="#8C7AA8" stroke-width="1.5" stroke-dasharray="3 4"/>`;
      return s;
    } },

    sinema: { ad: 'Sinema salonu', draw() {
      let s = `<defs>${lg('rCurt', [[0, '#9E2436'], [.5, '#C2384A'], [1, '#8A1E2E']], 1, 0)}${rg('rBeam', [[0, '#EAF2FF', .55], [1, '#EAF2FF', 0]], .5, 0, .9)}${lg('rScreen', [[0, '#DCE8F7'], [1, '#A9BBD6']])}</defs>`;
      s += `<rect width="${W}" height="${H}" fill="#1A1420"/>`;
      // perde (ekran)
      s += `<rect x="60" y="14" width="280" height="132" rx="4" fill="#0E0B12"/><rect x="66" y="20" width="268" height="120" fill="url(#rScreen)" class="flick"/>`;
      // ekrandaki sahne: iki küçük kalp ve yazı
      s += `<g opacity=".55">${heart(186, 60, 12, '#D9465A')}${heart(214, 60, 12, '#D9465A')}</g><text x="200" y="118" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="15" fill="#4A5A78" opacity=".7">Yasin &amp; Asya</text>`;
      s += `<path d="M200 0 L60 140 H340 Z" fill="url(#rBeam)" opacity=".35" class="flick"/>`;
      // yan perdeler (kıvrımlı)
      for (const side of [-1, 1]) {
        const g = side < 0 ? '' : ` transform="translate(${W} 0) scale(-1 1)"`;
        s += `<g${g}><path d="M0 0 H70 Q62 60 46 100 Q34 150 40 ${FLOOR} H0Z" fill="url(#rCurt)"/>`;
        for (const x of [14, 30, 48]) s += `<path d="M${x} 0 Q${x - 4} 100 ${x - 10 + (x / 6)} ${FLOOR}" stroke="#6E1522" stroke-width="2.5" fill="none" opacity=".6"/>`;
        s += `<path d="M40 104 q14 6 28 -2" stroke="#E8B830" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="68" cy="103" r="4" fill="#E8B830"/></g>`;
      }
      s += `<path d="M0 0 H${W} V18 Q${W * .75} 30 ${W / 2} 20 Q${W * .25} 30 0 18Z" fill="#8A1E2E"/><path d="M0 18 Q${W * .25} 30 ${W / 2} 20 Q${W * .75} 30 ${W} 18" stroke="#E8B830" stroke-width="2" fill="none"/>`;
      // zemin ve ön sıra koltuk sırtları
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="#2A1E26"/>`;
      for (let i = 0; i < 4; i++) s += `<circle cx="${i < 2 ? 8 + i * 10 : W - 8 - (i - 2) * 10}" cy="${FLOOR + 22}" r="2" fill="#F2C230" class="tw${i % 3}"/>`;
      return s;
    } },

    bahce: { ad: 'Bahar bahçesi', draw() {
      let s = `<defs>${lg('rSky', [[0, '#9FD3F2'], [1, '#E3F4F7']])}${lg('rGrass', [[0, '#8CC06A'], [1, '#6FA455']])}${rg('rSun', [[0, '#FFF1A8'], [.45, '#FFE27A', .7], [1, '#FFE27A', 0]])}</defs>`;
      s += `<rect width="${W}" height="${H}" fill="url(#rSky)"/><circle cx="340" cy="34" r="34" fill="url(#rSun)" class="glow"/>`;
      const cloud = (x, y, k, cls) => `<g class="${cls}"><ellipse cx="${x}" cy="${y}" rx="${22 * k}" ry="${9 * k}" fill="#fff"/><circle cx="${x - 8 * k}" cy="${y - 5 * k}" r="${10 * k}" fill="#fff"/><circle cx="${x + 7 * k}" cy="${y - 7 * k}" r="${12 * k}" fill="#fff"/></g>`;
      s += cloud(70, 34, 1, 'drift') + cloud(220, 22, .8, 'drift2');
      s += `<path d="M0 150 Q80 112 170 140 Q260 108 400 136 V${H} H0Z" fill="#B7DB93"/><path d="M0 170 Q120 140 240 164 Q330 150 400 160 V${H} H0Z" fill="#9FCB7A"/>`;
      // ağaç (sol) — gövde ve tepeler bitişik
      s += `<path d="M30 ${FLOOR} q4 -40 0 -78 h12 q-4 38 2 78z" fill="#8A5A3B"/>`;
      for (const [x, y, r, c] of [[18, 104, 24, '#6FA455'], [44, 92, 28, '#7DB35E'], [30, 74, 24, '#8CC06A'], [58, 112, 20, '#6FA455']]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
      for (const [x, y] of [[26, 84], [48, 78], [40, 104], [60, 104], [16, 98]]) s += `<circle cx="${x}" cy="${y}" r="3" fill="#F49AC1"/>`;
      // çit
      for (let x = 74; x < 400; x += 16) s += `<path d="M${x} ${FLOOR} V${FLOOR - 52} l6 -8 l6 8 V${FLOOR}Z" fill="#FBF8F1" stroke="#E2D8C6" stroke-width="1"/>`;
      s += `<rect x="70" y="${FLOOR - 40}" width="330" height="6" fill="#F1EADC"/><rect x="70" y="${FLOOR - 18}" width="330" height="6" fill="#F1EADC"/>`;
      // çiçekler
      const R = rng(3);
      for (let i = 0; i < 16; i++) { const x = 8 + R() * 384, y = FLOOR + 4 + R() * 24, c = ['#F49AC1', '#FFFFFF', '#F7D04A', '#B9A6E8'][i % 4]; s += `<path d="M${r1(x)} ${r1(y)} v6" stroke="#4F7A4A" stroke-width="1.4"/>`; for (let p = 0; p < 5; p++) { const a = p * 1.2566; s += `<circle cx="${r1(x + Math.cos(a) * 3)}" cy="${r1(y + Math.sin(a) * 3)}" r="2.4" fill="${c}"/>`; } s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="1.6" fill="#F2A900"/>`; }
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#rGrass)" opacity=".85"/>`;
      // kelebek
      s += `<g class="flutter"><path d="M300 70 q-8 -10 -12 0 q4 8 12 0 q8 -10 12 0 q-4 8 -12 0z" fill="#F49AC1"/><path d="M300 66 v8" stroke="#5A3A2A" stroke-width="1.2"/></g>`;
      return s;
    } },

    yilbasi: { ad: 'Yılbaşı', draw() {
      let s = `<defs>${lg('rXWall', [[0, '#F4E8DA'], [1, '#EAD9C4']])}${lg('rXSky', [[0, '#3A4E7A'], [1, '#6D84B0']])}${lg('rXFloor', [[0, '#A8734C'], [1, '#8E5E3C']])}${rg('rTreeGlow', [[0, '#FFE9A8', .5], [1, '#FFE9A8', 0]])}</defs>`;
      s += `<rect width="${W}" height="${FLOOR}" fill="url(#rXWall)"/>`;
      for (let y = 10; y < FLOOR; y += 22) for (let x = (y / 22 % 2) * 14; x < W; x += 28) s += `<path d="M${x} ${y} l2 4 l4 0 l-3 3 l1 4 l-4 -2 l-4 2 l1 -4 l-3 -3 l4 0z" fill="#E3CDB3" opacity=".5"/>`;
      // kar yağan pencere (sol)
      s += `<rect x="6" y="26" width="74" height="96" rx="4" fill="#FBF8F1"/><rect x="12" y="32" width="62" height="84" fill="url(#rXSky)"/>`;
      s += `<clipPath id="rXw"><rect x="12" y="32" width="62" height="84"/></clipPath><g clip-path="url(#rXw)"><path d="M12 104 q20 -10 34 -2 q16 -8 28 0 V116 H12z" fill="#fff"/><g class="snow">`;
      const R = rng(11);
      for (let i = 0; i < 18; i++) s += `<circle cx="${r1(14 + R() * 58)}" cy="${r1(20 + R() * 100)}" r="${r1(.8 + R() * 1.2)}" fill="#fff"/>`;
      s += `</g></g><path d="M43 32 V116 M12 72 H74" stroke="#FBF8F1" stroke-width="4"/><rect x="2" y="120" width="82" height="6" rx="2" fill="#E2D5C1"/>`;
      // ağaç (sağ)
      s += `<circle cx="368" cy="120" r="60" fill="url(#rTreeGlow)"/><rect x="362" y="176" width="12" height="20" fill="#7A4A2C"/>`;
      for (const [y, w] of [[176, 40], [146, 33], [118, 25], [92, 17]]) s += `<path d="M${368 - w} ${y} L368 ${y - 40} L${368 + w} ${y} Q368 ${y + 6} ${368 - w} ${y}Z" fill="#2F7A54"/>`;
      s += `<path d="M368 40 l3 7 l7 .5 l-5.5 4.5 l2 7 l-6.5 -4 l-6.5 4 l2 -7 l-5.5 -4.5 l7 -.5z" fill="#F2C230" class="glow"/>`;
      const balls = [[352, 120, '#D9465A'], [382, 132, '#F2C230'], [360, 158, '#6FC3E8'], [380, 166, '#D9465A'], [346, 168, '#F2C230'], [372, 100, '#B9A6E8'], [364, 140, '#fff']];
      balls.forEach(([x, y, c], i) => s += `<circle cx="${x}" cy="${y}" r="3.6" fill="${c}" class="tw${i % 3}"/>`);
      s += `<rect x="340" y="${FLOOR - 12}" width="18" height="14" rx="2" fill="#D9465A"/><rect x="347" y="${FLOOR - 12}" width="4" height="14" fill="#F2C230"/><rect x="374" y="${FLOOR - 9}" width="16" height="11" rx="2" fill="#4E9AD6"/><rect x="380" y="${FLOOR - 9}" width="4" height="11" fill="#fff"/>`;
      // girland + ışıklar
      s += `<path d="M90 8 Q145 34 200 12 Q255 34 310 8" stroke="#2F7A54" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      const bulbs = ['#F2C230', '#D9465A', '#6FC3E8', '#9CD37A'];
      for (let i = 0; i <= 12; i++) { const t = i / 12, seg = t < .5 ? t * 2 : (t - .5) * 2, x0 = t < .5 ? 90 : 200, x = x0 + seg * 110, y = 8 + 2 * seg * (1 - seg) * 26 + (t < .5 ? 4 * seg : 4 * (1 - seg)); s += `<circle cx="${r1(x)}" cy="${r1(y + 4)}" r="3" fill="${bulbs[i % 4]}" class="tw${i % 3}"/>`; }
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#rXFloor)"/><ellipse cx="200" cy="222" rx="172" ry="14" fill="#B8323C"/><ellipse cx="200" cy="222" rx="162" ry="10" fill="none" stroke="#F4E8DA" stroke-width="1.6" stroke-dasharray="2 5"/>`;
      return s;
    } },

    bogaz: { ad: 'Boğaz manzarası', draw() {
      let s = `<defs>${lg('rSun2', [[0, '#5E6FB0'], [.45, '#E9928A'], [.8, '#F7C47E'], [1, '#FBE3A8']])}${lg('rSea', [[0, '#5B7FB4'], [1, '#2E4A7A']])}${rg('rSunDisk', [[0, '#FFF3C4'], [.35, '#FFD27A', .8], [1, '#FFB36A', 0]])}${lg('rTerr', [[0, '#D9B99A'], [1, '#C4A07E']])}</defs>`;
      s += `<rect width="${W}" height="${FLOOR}" fill="url(#rSun2)"/><circle cx="350" cy="54" r="40" fill="url(#rSunDisk)" class="glow"/><circle cx="350" cy="54" r="13" fill="#FFF1C2"/>`;
      s += `<g transform="translate(0 -44)">`;
      // Asya yakası tepeleri
      s += `<path d="M0 124 Q40 110 90 118 Q150 104 220 116 Q300 102 400 114 V140 H0Z" fill="#7A6A9A"/>`;
      // köprü
      s += `<path d="M0 108 Q120 118 200 108 Q280 98 400 104" stroke="#3D3554" stroke-width="2" fill="none"/>`;
      for (const x of [70, 300]) s += `<path d="M${x - 3} 128 V60 h6 V128" fill="#3D3554"/><rect x="${x - 5}" y="74" width="10" height="3" fill="#3D3554"/>`;
      s += `<path d="M0 74 Q35 100 67 62 Q185 118 297 62 Q340 98 400 70" stroke="#3D3554" stroke-width="1.6" fill="none"/>`;
      for (let x = 80; x < 296; x += 10) { const t = (x - 67) / 230, yc = 62 + 4 * t * (1 - t) * 50; s += `<path d="M${x} ${r1(yc)} V${r1(112 - Math.abs(x - 200) / 40)}" stroke="#3D3554" stroke-width=".6" opacity=".8"/>`; }
      s += `<path d="M0 116 Q200 104 400 110" stroke="#3D3554" stroke-width="4" fill="none"/>`;
      for (let x = 10; x < 400; x += 18) s += `<circle cx="${x}" cy="${r1(116 - Math.sin(x / 400 * Math.PI) * 9)}" r="1.1" fill="#FFE9A8" class="tw${(x / 18 | 0) % 3}"/>`;
      // deniz
      s += `<rect y="128" width="${W}" height="${FLOOR - 84}" fill="url(#rSea)"/>`;
      for (let i = 0; i < 12; i++) s += `<path d="M${(i * 37) % 380 + 6} ${136 + (i % 5) * 9} h${14 + (i % 3) * 8}" stroke="#F7C47E" stroke-width="1.6" opacity=".7" class="tw${i % 3}"/>`;
      // vapur
      s += `<g class="drift2"><path d="M170 142 h40 l-5 7 h-30z" fill="#F7F2E8"/><rect x="178" y="135" width="22" height="7" fill="#F7F2E8"/><rect x="186" y="129" width="5" height="6" fill="#D9465A"/></g>`;
      s += `</g>`;
      // martılar
      s += `<g class="gull"><path d="M180 44 q6 -6 10 0 q4 -6 10 0" stroke="#3D3554" stroke-width="1.6" fill="none" stroke-linecap="round"/></g><g class="gull g2"><path d="M220 30 q5 -5 8 0 q3 -5 8 0" stroke="#3D3554" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>`;
      // balkon korkuluğu
      s += `<rect y="${FLOOR - 58}" width="${W}" height="6" rx="2" fill="#F3EDE2"/>`;
      for (let x = 6; x < W; x += 14) s += `<rect x="${x}" y="${FLOOR - 52}" width="4" height="52" fill="#F3EDE2" opacity=".95"/>`;
      // saksı çiçekler
      for (const x of [16, 384]) s += `<path d="M${x - 12} ${FLOOR} l3 -22 h18 l3 22z" fill="#C9734B"/><circle cx="${x - 6}" cy="${FLOOR - 28}" r="7" fill="#E85A6A"/><circle cx="${x + 6}" cy="${FLOOR - 30}" r="7" fill="#F49AC1"/><circle cx="${x}" cy="${FLOOR - 38}" r="7" fill="#E85A6A"/><circle cx="${x}" cy="${FLOOR - 30}" r="3" fill="#F2C230"/>`;
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#rTerr)"/>`;
      for (let x = 0; x < W; x += 30) s += `<path d="M${x} ${FLOOR} l-14 30" stroke="#B48F6C" stroke-width=".8"/>`;
      s += `<path d="M0 ${FLOOR + 14} H${W}" stroke="#B48F6C" stroke-width=".8"/>`;
      return s;
    } },

    kitaplik: { ad: 'Kitaplık', draw() {
      let s = `<defs>${lg('rWood', [[0, '#8E5A3A'], [1, '#6E4128']])}${lg('rKFloor', [[0, '#6E4A34'], [1, '#5A3B29']])}${rg('rKLamp', [[0, '#FFD98A', .6], [1, '#FFD98A', 0]])}</defs>`;
      s += `<rect width="${W}" height="${FLOOR}" fill="#5E3A26"/>`;
      const R = rng(5), cols = ['#B0413E', '#2F4A7A', '#3E8A5A', '#E8B830', '#8C77C9', '#D9732F', '#F3E4D8', '#5C86C4', '#7A3B55', '#2B2B30'];
      for (let row = 0; row < 4; row++) {
        const y = 6 + row * 48;
        s += `<rect x="0" y="${y + 40}" width="${W}" height="7" fill="url(#rWood)"/><rect x="0" y="${y + 40}" width="${W}" height="1.5" fill="#A87050"/>`;
        let x = 4;
        while (x < W - 4) {
          const w = 6 + R() * 9, h = 24 + R() * 15, c = cols[(R() * cols.length) | 0];
          if (R() < .07 && row < 2) { x += 14; continue; }
          if (R() < .1) { s += `<rect x="${r1(x)}" y="${r1(y + 40 - w * 1.0)}" width="${r1(h)}" height="${r1(w)}" rx="1" fill="${c}"/>`; x += h + 1; continue; }
          s += `<rect x="${r1(x)}" y="${r1(y + 40 - h)}" width="${r1(w)}" height="${r1(h)}" rx="1" fill="${c}"/><rect x="${r1(x + 1)}" y="${r1(y + 44 - h)}" width="${r1(w - 2)}" height="2" fill="#fff" opacity=".25"/>`;
          x += w + .6;
        }
      }
      for (const x of [0, 132, 266, 396]) s += `<rect x="${x}" y="0" width="5" height="${FLOOR}" fill="url(#rWood)"/>`;
      // merdiven
      s += `<path d="M340 0 L364 ${FLOOR} M372 0 L392 ${FLOOR}" stroke="#A87050" stroke-width="4"/>`;
      for (let y = 20; y < FLOOR; y += 26) s += `<path d="M${r1(342 + y * .12)} ${y} H${r1(372 + y * .1)}" stroke="#A87050" stroke-width="3"/>`;
      s += `<circle cx="40" cy="150" r="80" fill="url(#rKLamp)" class="glow"/>`;
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#rKFloor)"/><ellipse cx="200" cy="222" rx="170" ry="14" fill="#2F4A7A"/><ellipse cx="200" cy="222" rx="160" ry="10" fill="none" stroke="#E8B830" stroke-width="1.4"/>`;
      return s;
    } },

    cati: { ad: 'Çatı katı', draw() {
      let s = `<defs>${lg('rAttic', [[0, '#E9D6BC'], [1, '#DCC3A2']])}${lg('rBeam', [[0, '#9A6A44'], [1, '#7E5333']])}${lg('rAFloor', [[0, '#B98B60'], [1, '#A07650']])}${lg('rANight', [[0, '#1E2A52'], [1, '#3F4F86']])}</defs>`;
      s += `<rect width="${W}" height="${FLOOR}" fill="url(#rAttic)"/>`;
      // eğimli tavan
      s += `<path d="M0 0 H${W} V40 L200 -10 L0 40Z" fill="#CDB08C"/><path d="M0 40 L200 -10 L400 40" stroke="url(#rBeam)" stroke-width="12" fill="none"/>`;
      for (const x of [60, 340]) s += `<path d="M${x} ${x < 200 ? 25 : 25} V${FLOOR}" stroke="url(#rBeam)" stroke-width="10"/>`;
      // yuvarlak pencere
      s += `<circle cx="200" cy="58" r="30" fill="#8A5A3B"/><circle cx="200" cy="58" r="25" fill="url(#rANight)"/><path d="M175 58 H225 M200 33 V83" stroke="#8A5A3B" stroke-width="3"/><circle cx="210" cy="48" r="5" fill="#FFF3C9"/>`;
      for (const [x, y] of [[186, 44], [192, 68], [214, 70], [184, 62]]) s += `<circle cx="${x}" cy="${y}" r="1" fill="#fff" class="tw${(x + y) % 3}"/>`;
      // ip ışıklar
      const swag = (x0, x1, y0, sag, n) => {
        let t = `<path d="M${x0} ${y0} Q${(x0 + x1) / 2} ${y0 + sag * 2} ${x1} ${y0}" stroke="#5A4636" stroke-width="1.2" fill="none"/>`;
        for (let i = 1; i < n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + 2 * sag * 2 * u * (1 - u); t += `<path d="M${r1(x)} ${r1(y)} v3" stroke="#5A4636" stroke-width="1"/><ellipse cx="${r1(x)}" cy="${r1(y + 6)}" rx="2.6" ry="3.6" fill="#FFE39A" class="tw${i % 3}"/>`; }
        return t;
      };
      s += swag(0, 150, 46, 14, 8) + swag(250, 400, 46, 14, 8) + swag(66, 334, 18, 22, 14);
      // asılı sarmaşık ve yastık
      s += `<path d="M6 30 q6 30 -2 60 q8 26 0 50" stroke="#5F8F55" stroke-width="2" fill="none"/>`;
      for (const [x, y] of [[8, 44], [2, 64], [8, 84], [4, 106], [8, 126]]) s += `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.4" fill="#6FA05E" transform="rotate(-30 ${x} ${y})"/>`;
      s += `<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#rAFloor)"/>`;
      for (let x = 0; x < W; x += 26) s += `<path d="M${x} ${FLOOR} V${H}" stroke="#94693F" stroke-width=".8"/>`;
      s += `<ellipse cx="200" cy="222" rx="168" ry="14" fill="#F3E4D8"/><ellipse cx="200" cy="222" rx="158" ry="10" fill="none" stroke="#D9A2A8" stroke-width="2"/>`;
      return s;
    } },
  };

  // ================================================================ KOLTUKLAR
  // Her biri: { ad, back(), front() } — arkası kedilerden önce, önü kedilerden sonra çizilir.
  // Ortak ölçüler: oturak üstü SEAT (166), ayak ucu 212.
  const tuft = (cx, cy, c) => `<circle cx="${cx}" cy="${cy}" r="2.4" fill="${shade(c, -.35)}"/><circle cx="${cx - .6}" cy="${cy - .6}" r="1" fill="${shade(c, .35)}"/>`;
  const legs = (xs, c, h = 12, top = 198) => xs.map(x => `<path d="M${x - 4} ${top} h8 l-1.5 ${h} h-5z" fill="${c}"/>`).join('');

  const SOFAS = {
    kadife: { ad: 'Kadife kanepe', c: '#8E2B45', back(c = this.c) {
      let s = `<defs>${lg('sBack', [[0, shade(c, .12)], [1, shade(c, -.12)]])}${lg('sSeat', [[0, shade(c, .18)], [.35, c], [1, shade(c, -.25)]])}${lg('sArm', [[0, shade(c, .05)], [1, shade(c, -.3)]])}</defs>`;
      s += floorShadow(200, 186);
      s += legs([52, 348], '#5A3A26');
      s += `<path d="M44 172 V118 Q44 92 76 90 H324 Q356 92 356 118 V172Z" fill="url(#sBack)"/>`;
      s += `<path d="M60 100 Q200 88 340 100" stroke="${shade(c, .3)}" stroke-width="3" fill="none" opacity=".5"/>`;
      for (const x of [92, 146, 200, 254, 308]) { s += tuft(x, 128, c); s += `<path d="M${x} 136 v24" stroke="${shade(c, -.25)}" stroke-width="1.4" opacity=".55"/>`; }
      // oturak minderleri
      s += `<rect x="36" y="${SEAT - 8}" width="328" height="36" rx="16" fill="url(#sSeat)"/>`;
      s += `<path d="M200 ${SEAT - 6} v34" stroke="${shade(c, -.3)}" stroke-width="1.6"/>`;
      return s;
    }, front(c = this.c) {
      let s = `<rect x="38" y="${SEAT + 14}" width="324" height="16" rx="8" fill="${shade(c, -.22)}"/>`;
      for (const side of [-1, 1]) {
        const x = side < 0 ? 14 : 344;
        s += `<rect x="${x}" y="122" width="42" height="78" rx="18" fill="url(#sArm)"/><path d="M${x + 6} 132 Q${x + 21} 120 ${x + 36} 132" stroke="${shade(c, .3)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>`;
      }
      return s;
    } },

    chester: { ad: 'Chesterfield deri', c: '#7A4A2C', back(c = this.c) {
      let s = `<defs>${lg('sBack', [[0, shade(c, .15)], [1, shade(c, -.15)]])}${lg('sSeat', [[0, shade(c, .22)], [.4, c], [1, shade(c, -.3)]])}${lg('sArm', [[0, shade(c, .1)], [1, shade(c, -.32)]], 1, 0)}</defs>`;
      s += floorShadow(200, 190);
      s += legs([50, 350], '#3A2416', 10, 200);
      s += `<path d="M40 176 V96 Q40 86 52 86 H348 Q360 86 360 96 V176Z" fill="url(#sBack)"/>`;
      s += `<rect x="40" y="84" width="320" height="10" rx="5" fill="${shade(c, .1)}"/>`;
      // elmas kapitone
      for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
        const x = 64 + i * 34 + (row % 2) * 17, y = 104 + row * 20;
        if (x > 344) continue;
        s += tuft(x, y, c);
        if (row < 2) s += `<path d="M${x} ${y} L${x + 17} ${y + 20} M${x} ${y} L${x - 17} ${y + 20}" stroke="${shade(c, -.3)}" stroke-width=".9" opacity=".6"/>`;
      }
      s += `<rect x="40" y="${SEAT - 8}" width="320" height="34" rx="8" fill="url(#sSeat)"/>`;
      s += `<path d="M146 ${SEAT - 6} v30 M254 ${SEAT - 6} v30" stroke="${shade(c, -.35)}" stroke-width="1.4"/>`;
      return s;
    }, front(c = this.c) {
      let s = `<rect x="40" y="${SEAT + 16}" width="320" height="16" rx="4" fill="${shade(c, -.25)}"/>`;
      for (let x = 46; x < 356; x += 8) s += `<circle cx="${x}" cy="${SEAT + 28}" r="1.2" fill="#D9B27A"/>`;
      for (const side of [-1, 1]) {
        const x = side < 0 ? 10 : 342;
        s += `<path d="M${x} 200 V128 Q${x} 112 ${x + 24} 112 Q${x + 48} 112 ${x + 48} 128 V200Z" fill="url(#sArm)"/>`;
        // kıvrık kol başı
        s += `<circle cx="${x + 24}" cy="130" r="17" fill="${shade(c, .06)}"/><circle cx="${x + 24}" cy="130" r="11" fill="none" stroke="${shade(c, -.3)}" stroke-width="1.4"/><circle cx="${x + 24}" cy="130" r="5" fill="none" stroke="${shade(c, -.3)}" stroke-width="1.2"/>`;
        for (let y = 154; y < 196; y += 8) s += `<circle cx="${x + 24}" cy="${y}" r="1.2" fill="#D9B27A"/>`;
      }
      return s;
    } },

    iskandinav: { ad: 'İskandinav', c: '#B7BCC2', back(c = this.c) {
      let s = `<defs>${lg('sSeat', [[0, shade(c, .2)], [1, shade(c, -.18)]])}${lg('sPil', [[0, shade(c, .15)], [1, shade(c, -.1)]])}</defs>`;
      s += floorShadow(200, 176);
      // eğik ahşap ayaklar
      for (const [x, d] of [[60, -6], [340, 6], [110, -3], [290, 3]]) s += `<path d="M${x - 3} 194 L${x + 3} 194 L${x + 3 + d} 212 L${x + d - 1} 212Z" fill="#C8955E"/>`;
      s += `<rect x="44" y="96" width="312" height="80" rx="10" fill="${shade(c, -.06)}"/>`;
      // iki sırt yastığı
      for (const x of [56, 204]) s += `<rect x="${x}" y="100" width="140" height="64" rx="14" fill="url(#sPil)"/><path d="M${x + 14} 106 Q${x + 70} 98 ${x + 126} 106" stroke="#fff" stroke-width="2" fill="none" opacity=".35"/>`;
      // dekoratif yastıklar
      s += `<rect x="64" y="128" width="40" height="36" rx="9" fill="#E8B830" transform="rotate(-10 84 146)"/><path d="M70 136 l28 20 M98 136 l-28 20" stroke="#C9971A" stroke-width="1.2" transform="rotate(-10 84 146)"/>`;
      s += `<rect x="296" y="128" width="40" height="36" rx="9" fill="#4E7A8A" transform="rotate(10 316 146)"/><circle cx="316" cy="146" r="8" fill="none" stroke="#F3EDE2" stroke-width="2" transform="rotate(10 316 146)"/>`;
      s += `<rect x="44" y="${SEAT - 6}" width="312" height="30" rx="8" fill="url(#sSeat)"/><path d="M200 ${SEAT - 4} v26" stroke="${shade(c, -.25)}" stroke-width="1.4"/>`;
      return s;
    }, front(c = this.c) {
      let s = `<rect x="44" y="${SEAT + 16}" width="312" height="14" rx="5" fill="${shade(c, -.28)}"/>`;
      for (const x of [28, 348]) s += `<rect x="${x}" y="126" width="24" height="70" rx="8" fill="${shade(c, -.1)}"/><rect x="${x}" y="126" width="24" height="8" rx="4" fill="${shade(c, .15)}"/>`;
      return s;
    } },

    retro: { ad: 'Retro hardal', c: '#D9A23A', back(c = this.c) {
      let s = `<defs>${lg('sCh', [[0, shade(c, .2)], [.5, c], [1, shade(c, -.2)]], 1, 0)}${lg('sSeat', [[0, shade(c, .2)], [1, shade(c, -.22)]])}</defs>`;
      s += floorShadow(200, 172);
      // firkete ayaklar
      for (const x of [70, 330]) s += `<path d="M${x - 6} 194 L${x - 2} 214 M${x + 6} 194 L${x + 2} 214 M${x - 4} 204 H${x + 4}" stroke="#2B2B30" stroke-width="2" stroke-linecap="round"/>`;
      s += `<rect x="46" y="98" width="308" height="76" rx="18" fill="${shade(c, -.2)}"/>`;
      // dikey kanal kapitone
      for (let i = 0; i < 9; i++) s += `<rect x="${52 + i * 33.4}" y="102" width="30" height="66" rx="13" fill="url(#sCh)"/>`;
      s += `<rect x="40" y="${SEAT - 6}" width="320" height="30" rx="12" fill="url(#sSeat)"/>`;
      return s;
    }, front(c = this.c) {
      let s = `<rect x="40" y="${SEAT + 14}" width="320" height="14" rx="7" fill="${shade(c, -.3)}"/>`;
      for (const x of [26, 350]) s += `<rect x="${x}" y="136" width="24" height="56" rx="10" fill="${shade(c, -.08)}"/><rect x="${x + 3}" y="139" width="18" height="6" rx="3" fill="${shade(c, .25)}" opacity=".7"/>`;
      return s;
    } },

    bulut: { ad: 'Pembe bulut', c: '#F2B8C6', back(c = this.c) {
      let s = `<defs>${rg('sPuff', [[0, shade(c, .35)], [.7, c], [1, shade(c, -.12)]], .4, .3, .7)}</defs>`;
      s += floorShadow(200, 190, 210);
      // kabarık sırt: üst üste daireler, tek şekil gibi
      const puffs = [[62, 120, 30], [110, 104, 36], [162, 98, 38], [216, 98, 38], [268, 102, 36], [316, 112, 32], [346, 134, 26], [54, 140, 26]];
      s += `<rect x="40" y="110" width="320" height="70" fill="${c}"/>`;
      for (const [x, y, r] of puffs) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#sPuff)"/>`;
      s += `<rect x="36" y="${SEAT - 10}" width="328" height="40" rx="20" fill="url(#sPuff)"/>`;
      return s;
    }, front(c = this.c) {
      let s = '';
      for (const x of [26, 374]) s += `<circle cx="${x}" cy="168" r="26" fill="url(#sPuff)"/><circle cx="${x}" cy="190" r="20" fill="url(#sPuff)"/>`;
      s += `<path d="M40 ${SEAT + 20} Q120 ${SEAT + 34} 200 ${SEAT + 22} Q280 ${SEAT + 34} 360 ${SEAT + 20} V${SEAT + 34} Q200 ${SEAT + 44} 40 ${SEAT + 34}Z" fill="${shade(c, -.1)}"/>`;
      return s;
    } },

    zumrut: { ad: 'Zümrüt deniz kabuğu', c: '#2F6B57', back(c = this.c) {
      let s = `<defs>${lg('sCh', [[0, shade(c, .22)], [.5, c], [1, shade(c, -.22)]], 1, 0)}${lg('sSeat', [[0, shade(c, .2)], [1, shade(c, -.25)]])}</defs>`;
      s += floorShadow(200, 180);
      for (const x of [56, 344]) s += `<path d="M${x - 2} 192 L${x + 2} 192 L${x + 1} 212 h-2z" fill="#D9B24A"/><circle cx="${x}" cy="212" r="2" fill="#D9B24A"/>`;
      // istiridye kabuğu sırt: dilimler
      const n = 9, cx0 = 200, base = 176;
      s += `<path d="M${cx0 - 158} ${base} A158 94 0 0 1 ${cx0 + 158} ${base}Z" fill="${shade(c, -.28)}"/>`;
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI + i * Math.PI / n, a1 = Math.PI + (i + 1) * Math.PI / n, R = 160, Ry = 96;
        const p = (a, k = 1) => `${r1(cx0 + Math.cos(a) * R * k)} ${r1(base + Math.sin(a) * Ry * k)}`;
        s += `<path d="M${p(a0, .2)} L${p(a0)} Q${p((a0 + a1) / 2, 1.08)} ${p(a1)} L${p(a1, .2)}Z" fill="url(#sCh)"/>`;
      }
      s += `<path d="M${cx0 - 160} ${base} A160 96 0 0 1 ${cx0 + 160} ${base}" stroke="#D9B24A" stroke-width="2" fill="none" opacity=".8"/>`;
      s += `<rect x="40" y="${SEAT - 6}" width="320" height="32" rx="16" fill="url(#sSeat)"/>`;
      return s;
    }, front(c = this.c) {
      return `<rect x="42" y="${SEAT + 14}" width="316" height="16" rx="8" fill="${shade(c, -.3)}"/><path d="M50 ${SEAT + 29} H350" stroke="#D9B24A" stroke-width="1.6"/>`;
    } },

    puf: { ad: 'Armut puflar', c: '#E8B830', back() {
      let s = `<defs>${rg('sP1', [[0, '#F7D46A'], [.7, '#E8B830'], [1, '#C9971A']], .4, .3, .7)}${rg('sP2', [[0, '#7FC7C0'], [.7, '#4FA39A'], [1, '#367F77']], .4, .3, .7)}</defs>`;
      for (const [x, g] of [[118, 'sP1'], [282, 'sP2']]) {
        s += floorShadow(x, 80, 212);
        s += `<path d="M${x - 76} 206 Q${x - 84} 150 ${x - 46} 112 Q${x} 76 ${x + 46} 112 Q${x + 84} 150 ${x + 76} 206 Q${x} 220 ${x - 76} 206Z" fill="url(#${g})"/>`;
        s += `<path d="M${x - 30} 104 Q${x} 92 ${x + 30} 104" stroke="#fff" stroke-width="3" fill="none" opacity=".3" stroke-linecap="round"/>`;
      }
      return s;
    }, front() {
      let s = '';
      for (const [x, c] of [[118, '#C9971A'], [282, '#367F77']]) s += `<path d="M${x - 74} 182 Q${x} 168 ${x + 74} 182 Q${x + 80} 200 ${x + 72} 207 Q${x} 220 ${x - 72} 207 Q${x - 80} 200 ${x - 74} 182Z" fill="${c}"/><path d="M${x - 50} 178 Q${x} 168 ${x + 50} 178" stroke="#fff" stroke-width="2.4" fill="none" opacity=".25" stroke-linecap="round"/>`;
      return s;
    } },

    salincak: { ad: 'Bahçe salıncağı', c: '#B98B60', swing: true, back(c = this.c) {
      let s = `<defs>${lg('sSl', [[0, shade(c, .18)], [1, shade(c, -.15)]])}</defs>`;
      // ipler
      for (const x of [56, 344]) s += `<path d="M${x} -6 V178" stroke="#8A6A4A" stroke-width="3"/><path d="M${x} -6 V178" stroke="#C9A97A" stroke-width="1" stroke-dasharray="3 3"/>`;
      // çıtalı sırt
      for (let i = 0; i < 5; i++) s += `<rect x="50" y="${98 + i * 14}" width="300" height="10" rx="4" fill="url(#sSl)"/>`;
      s += `<rect x="44" y="92" width="312" height="8" rx="4" fill="${shade(c, -.1)}"/>`;
      // minder
      s += `<rect x="54" y="${SEAT - 6}" width="292" height="22" rx="10" fill="#F3E4D8"/>`;
      for (let x = 70; x < 340; x += 22) s += `<path d="M${x} ${SEAT - 4} v18" stroke="#E2C9B8" stroke-width="6" opacity=".6"/>`;
      return s;
    }, front(c = this.c) {
      let s = `<rect x="42" y="${SEAT + 12}" width="316" height="12" rx="5" fill="${shade(c, -.2)}"/>`;
      for (const x of [44, 344]) s += `<rect x="${x}" y="120" width="12" height="64" rx="5" fill="${shade(c, -.05)}"/><rect x="${x - 4}" y="116" width="20" height="8" rx="4" fill="${shade(c, .1)}"/>`;
      return s;
    } },
  };

  // ================================================================ SAHNE
  const STYLE = `<style>
.tw0{animation:tw 2.6s ease-in-out infinite}.tw1{animation:tw 3.4s ease-in-out .8s infinite}.tw2{animation:tw 2.1s ease-in-out 1.5s infinite}
@keyframes tw{0%,100%{opacity:1}50%{opacity:.3}}
.glow{animation:glow 4s ease-in-out infinite}@keyframes glow{0%,100%{opacity:1}50%{opacity:.72}}
.flick{animation:flick 3s steps(1) infinite}@keyframes flick{0%,100%{opacity:1}20%{opacity:.86}24%{opacity:1}61%{opacity:.9}64%{opacity:1}}
.drift{animation:drift 26s linear infinite}.drift2{animation:drift 38s linear infinite reverse}
@keyframes drift{0%{transform:translateX(-30px)}50%{transform:translateX(30px)}100%{transform:translateX(-30px)}}
.snow{animation:snow 7s linear infinite}@keyframes snow{0%{transform:translateY(-40px)}100%{transform:translateY(40px)}}
.sway{animation:sway 5s ease-in-out infinite}@keyframes sway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
.swing{animation:swing 4.5s ease-in-out infinite;transform-origin:200px -20px}@keyframes swing{0%,100%{transform:rotate(-1.6deg)}50%{transform:rotate(1.6deg)}}
.gull{animation:gull 9s ease-in-out infinite}.g2{animation-duration:12s}@keyframes gull{0%,100%{transform:translate(0,0)}50%{transform:translate(26px,-6px)}}
.flutter{animation:flut 6s ease-in-out infinite}@keyframes flut{0%,100%{transform:translate(0,0)}25%{transform:translate(-14px,8px)}50%{transform:translate(-30px,-4px)}75%{transform:translate(-10px,-10px)}}
.catslot{cursor:pointer}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

  /**
   * cats: [{ svg, fat, user }] — soldan sağa (Asya solda, Yasin sağda)
   * Kedi SVG'si yasya-cats render() çıktısı (viewBox -20 -30 270 280)
   */
  function render({ sofa = 'kadife', bg = 'salon', cats = [], anim = true } = {}) {
    const S = SOFAS[sofa] || SOFAS.kadife;
    const B = BACKGROUNDS[bg] || BACKGROUNDS.salon;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`;
    s += `<defs>${rg('rShadow', [[0, '#000', .22], [1, '#000', 0]])}</defs>`;
    if (anim) s += STYLE;
    s += B.draw();
    s += `<g${S.swing ? ' class="swing"' : ''}>`;
    s += S.back();
    const xs = [116, 284], CW = 172, sc = CW / 270;
    cats.forEach((c, i) => {
      if (!c) return;
      // ayak ucu kedinin kendi koordinatında ≈ 211 + 20·kilo; oturağa 8 birim gömülsün
      const feet = 211 + 20 * (c.fat || 0);
      const y = SEAT + 10 - (feet + 30) * sc, x = xs[i] - (110 + 20) * sc;
      const inner = c.svg.replace(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" /, `<svg x="${r1(x)}" y="${r1(y)}" width="${CW}" height="${r1(280 * sc)}" overflow="visible" `);
      s += `<g class="catslot" data-user="${c.user || ''}">${inner}</g>`;
    });
    s += S.front();
    s += `</g>`;
    return s + `</svg>`;
  }

  const label = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.ad]));
  const OPTIONS = { sofa: label(SOFAS), bg: label(BACKGROUNDS) };
  const DEFAULT = { sofa: 'kadife', bg: 'salon' };
  return { render, OPTIONS, DEFAULT, SOFAS, BACKGROUNDS, W, H };
});
