// Rıfkıcan'ın odası: eşyalar, temalar ve odada dolaşan, eşyalarla oynayan, konuşan kedi.
// Node:      const PetRoom = require('./yasya-petroom.js'); PetRoom.CATALOG (fiyatlar, sunucu doğrulaması)
// Tarayıcı:  yasya-cats.js'ten sonra yükle -> window.PetRoom.boot()
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PetRoom = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 400, H = 440, WALL = 250, FY0 = 276, FY1 = 428;
  const r1 = n => Math.round(n * 10) / 10;
  const shade = (hex, k) => {
    const v = parseInt(hex.slice(1), 16); const r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    const f = c => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k));
    return '#' + [f(r), f(g), f(b)].map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('');
  };
  const depth = y => 0.74 + 0.26 * Math.max(0, Math.min(1, (y - FY0) / (FY1 - FY0)));
  const shadow = (rx, ry = 5) => `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#3A2418" opacity=".16"/>`;
  const heart = (x, y, s, fill) => `<path d="M${x} ${r1(y + s * .35)} C${x} ${r1(y - s * .15)} ${r1(x - s)} ${r1(y - s * .25)} ${r1(x - s)} ${r1(y + s * .2)} C${r1(x - s)} ${r1(y + s * .6)} ${r1(x - s * .3)} ${r1(y + s * .8)} ${x} ${r1(y + s * 1.1)} C${r1(x + s * .3)} ${r1(y + s * .8)} ${r1(x + s)} ${r1(y + s * .6)} ${r1(x + s)} ${r1(y + s * .2)} C${r1(x + s)} ${r1(y - s * .25)} ${x} ${r1(y - s * .15)} ${x} ${r1(y + s * .35)}Z" fill="${fill}"/>`;
  const rope = (x, y1, y2, w) => {
    let s = `<rect x="${x - w / 2}" y="${y2}" width="${w}" height="${y1 - y2}" rx="2" fill="#DDBE8C"/>`;
    for (let y = y2 + 4; y < y1; y += 5) s += `<path d="M${x - w / 2} ${y} l${w} -2" stroke="#B48C58" stroke-width="1.3"/>`;
    return s + `<rect x="${x + w / 2 - 3}" y="${y2}" width="3" height="${y1 - y2}" fill="#000" opacity=".08"/>`;
  };
  const plank = (x1, x2, y, c, h = 10) => `<rect x="${x1}" y="${y - h}" width="${x2 - x1}" height="${h}" rx="4" fill="${c}"/><rect x="${x1}" y="${y - 3}" width="${x2 - x1}" height="3" rx="1.5" fill="${shade(c, -.18)}"/>`;

  // ================================================================ EŞYALAR
  // place: floor (x,y = taban orta noktası) | wall (x,y = orta) | rug (yerde düz, en altta)
  // use.kind: perch (üstüne çıkar), inside (içine girer), beside (yanında oynar), özel: roll, chase, laser, tunnel, wand, lamp, wallperch, look
  const ITEMS = [
    // -------- mobilya
    { key: 'kedi_agaci', name: 'Kedi ağacı', price: 0, cat: 'mobilya', place: 'floor', w: 96, h: 172, def: [58, 300],
      variants: ['#D8C3A5', '#C9B6E0', '#BFD8C8', '#F2B8B0'],
      draw(v) {
        const c = this.variants[v];
        let s = shadow(48) + plank(-46, 46, 0, c, 12);
        s += rope(-28, -12, -76, 14) + rope(20, -12, -126, 14) + rope(-14, -84, -150, 12);
        s += plank(-46, 6, -76, c) + plank(-6, 46, -126, c);
        s += `<path d="M-44 -150 Q-44 -132 -16 -132 Q12 -132 12 -150Z" fill="${c}"/><ellipse cx="-16" cy="-150" rx="28" ry="6" fill="${shade(c, -.1)}"/><ellipse cx="-16" cy="-150" rx="22" ry="3.6" fill="${shade(c, -.28)}"/>`;
        s += `<g class="pr-swing"><path d="M38 -116 v26" stroke="#8A5A3B" stroke-width="1.5"/><circle cx="38" cy="-86" r="6" fill="#E85A6A"/><path d="M33 -88 q5 -4 10 0" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/></g>`;
        return s;
      },
      use: { kind: 'perch', dx: -16, dy: -150, look: { expr: 'goz_kirp' }, dur: [7, 12],
        say: ['Buradan bütün odayı görüyorum!', 'Kral benim, burası da tahtım.', 'Yukarısı daha serin, bilginize.', 'Aşağı inmiyorum. Belki inerim. İnmem.'] } },
    { key: 'tirmalama', name: 'Tırmalama direği', price: 25, cat: 'mobilya', place: 'floor', w: 52, h: 96, def: [330, 292],
      variants: ['#C9B6E0', '#F2B8B0', '#BFD8C8'],
      draw(v) {
        const c = this.variants[v];
        return shadow(26) + plank(-25, 25, 0, c, 9) + rope(0, -9, -86, 18) +
          `<ellipse cx="0" cy="-88" rx="16" ry="6" fill="${c}"/><g class="pr-swing"><path d="M10 -86 v18" stroke="#8A5A3B" stroke-width="1.3"/><ellipse cx="10" cy="-64" rx="6" ry="4" fill="#9A9AA6"/><circle cx="15" cy="-65" r="1.4" fill="#F4A0B0"/></g>`;
      },
      use: { kind: 'beside', dx: -30, dy: 3, face: 1, look: { pose: 'kucak', expr: 'odakli' }, anim: 'pr-scratch', dur: [4, 7],
        say: ['Tırmık tırmık tırmık!', 'Tırnak bakımı çok önemli.', 'Koltuğu değil bunu tırmalıyorum, aferin bana.'] } },
    { key: 'yatak', name: 'Kedi yatağı', price: 0, cat: 'mobilya', place: 'floor', w: 124, h: 46, def: [100, 412],
      variants: ['#E8A0A8', '#9CC3E0', '#F2C230', '#A8C69A', '#B9A6E8'],
      draw(v) {
        const c = this.variants[v];
        return shadow(62, 7) + `<ellipse cx="0" cy="-20" rx="60" ry="20" fill="${shade(c, -.12)}"/><ellipse cx="0" cy="-17" rx="48" ry="13" fill="${shade(c, .45)}"/>`;
      },
      front(v) {
        const c = this.variants[v];
        return `<path d="M-60 -20 Q-60 3 0 3 Q60 3 60 -20 Q52 -9 0 -9 Q-52 -9 -60 -20Z" fill="${c}"/><path d="M-40 -4 q40 7 80 0" stroke="${shade(c, .35)}" stroke-width="2" fill="none" stroke-dasharray="3 4"/>`;
      },
      use: { kind: 'inside', dx: 0, dy: -2, sleep: true, look: { expr: 'uyuyor', effect: 'zzz' }, dur: [12, 20],
        say: ['Beş dakika daha...', 'Zzz... ton balığı... zzz', 'En sevdiğim yer burası.'] } },
    { key: 'minder', name: 'Minder', price: 0, cat: 'mobilya', place: 'floor', w: 74, h: 24, def: [212, 318],
      variants: ['#F2C230', '#E8A0A8', '#9CC3E0', '#A8C69A'],
      draw(v) {
        const c = this.variants[v];
        return shadow(36) + `<rect x="-36" y="-22" width="72" height="22" rx="10" fill="${c}"/><rect x="-36" y="-8" width="72" height="8" rx="4" fill="${shade(c, -.15)}"/>` +
          `<circle cx="-18" cy="-13" r="2" fill="${shade(c, -.3)}"/><circle cx="0" cy="-13" r="2" fill="${shade(c, -.3)}"/><circle cx="18" cy="-13" r="2" fill="${shade(c, -.3)}"/>`;
      },
      use: { kind: 'perch', dx: 0, dy: -16, look: { expr: 'goz_kirp' }, anim: 'pr-knead', dur: [6, 10],
        say: ['Hamur yoğuruyorum, ekmek yapacağım.', 'Bu minder tam benim boyumda.', 'Mırr... yumuşacık.'] } },
    { key: 'puf', name: 'Puf', price: 20, cat: 'mobilya', place: 'floor', w: 58, h: 36, def: [150, 300],
      variants: ['#7FA7C9', '#D9465A', '#E8B830', '#8A6FB8'],
      draw(v) {
        const c = this.variants[v];
        return shadow(30) + `<path d="M-28 -6 Q-30 -34 0 -34 Q30 -34 28 -6 Q28 0 0 0 Q-28 0 -28 -6Z" fill="${c}"/><ellipse cx="0" cy="-30" rx="24" ry="5" fill="${shade(c, .25)}"/><path d="M-20 -24 v18 M0 -28 v26 M20 -24 v18" stroke="${shade(c, -.2)}" stroke-width="1.5"/>`;
      },
      use: { kind: 'perch', dx: 0, dy: -32, look: { expr: 'mutlu' }, dur: [5, 9], say: ['Puf! Ne güzel isim.', 'Buradan herkes beni görüyor.'] } },
    { key: 'hamak', name: 'Hamak', price: 80, cat: 'mobilya', place: 'floor', w: 124, h: 92, def: [290, 302],
      variants: ['#E85A6A', '#5C86C4', '#9CB98A'],
      draw(v) {
        const c = this.variants[v];
        return shadow(60) + `<path d="M-60 0 L-52 -86 M-44 0 L-52 -86 M60 0 L52 -86 M44 0 L52 -86" stroke="#9A6B43" stroke-width="6" stroke-linecap="round"/>` +
          `<path d="M-52 -82 Q0 -20 52 -82" fill="none" stroke="${shade(c, -.25)}" stroke-width="3"/><path d="M-50 -78 Q0 -28 50 -78 Q0 -50 -50 -78Z" fill="${shade(c, -.15)}"/>`;
      },
      front(v) {
        const c = this.variants[v];
        let s = `<path d="M-50 -76 Q0 -22 50 -76 Q0 -38 -50 -76Z" fill="${c}"/>`;
        for (const x of [-30, -10, 10, 30]) s += `<path d="M${x} ${-52 + Math.abs(x) / 2.2} v8" stroke="#fff" stroke-width="4" opacity=".55"/>`;
        return `<g class="pr-rock">${s}</g>`;
      },
      use: { kind: 'inside', dx: 0, dy: -44, sleep: true, look: { expr: 'uyuyor', effect: 'zzz' }, anim: 'pr-rockcat', dur: [10, 16],
        say: ['Sallan sallan...', 'Hamak = mutluluk.', 'Burada uyuyunca rüyalar daha güzel.'] } },
    { key: 'kitaplik', name: 'Kitaplık', price: 90, cat: 'mobilya', place: 'floor', w: 80, h: 134, def: [372, 296],
      variants: ['#A9744A', '#E9E0D0', '#5B7B6A'],
      draw(v) {
        const c = this.variants[v];
        let s = shadow(40) + `<rect x="-38" y="-132" width="76" height="132" rx="4" fill="${c}"/><rect x="-32" y="-126" width="64" height="122" fill="${shade(c, -.3)}"/>`;
        const cs = ['#D9465A', '#4E9AD6', '#F2C230', '#6F9A5A', '#B9A6E8', '#E8913A', '#2F4A7A'];
        let k = 0;
        for (const y of [-92, -50, -8]) {
          s += `<rect x="-34" y="${y}" width="68" height="5" fill="${c}"/>`;
          let x = -30;
          while (x < 22) { const w = 6 + (k * 5) % 6, h = 26 + (k * 7) % 10; s += `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="1" fill="${cs[k % 7]}"/>`; x += w + 1; k++; }
        }
        return s + `<rect x="-38" y="-134" width="76" height="6" rx="3" fill="${shade(c, .15)}"/>`;
      },
      use: { kind: 'perch', dx: 0, dy: -134, look: { expr: 'odakli' }, dur: [6, 10],
        say: ['Kitap okuyorum. Yani üstünde oturuyorum, aynı şey.', 'Bilgili bir kedi olacağım.', 'Bu kitapların hepsi balık hakkında mı?'] } },
    { key: 'kale', name: 'Karton kale', price: 110, cat: 'mobilya', place: 'floor', w: 104, h: 112, def: [300, 360],
      variants: ['#D2A06A', '#C9B6E0'],
      draw(v) {
        const c = this.variants[v], d = shade(c, -.2);
        let s = shadow(52) + `<rect x="-36" y="-70" width="72" height="70" fill="${c}"/>`;
        for (const x of [-50, 34]) s += `<rect x="${x}" y="-96" width="16" height="96" fill="${shade(c, .1)}"/><path d="M${x - 3} -96 l11 -16 l11 16z" fill="#D9465A"/><path d="M${x + 8} -112 v-10 l8 3 l-8 3" fill="#F2C230" stroke="#8A5A3B" stroke-width="1"/>`;
        for (let x = -36; x < 36; x += 12) s += `<rect x="${x}" y="-78" width="8" height="8" fill="${c}"/>`;
        s += `<path d="M-14 0 V-28 Q0 -42 14 -28 V0Z" fill="${shade(c, -.45)}"/><circle cx="-22" cy="-52" r="5" fill="${d}"/><circle cx="22" cy="-52" r="5" fill="${d}"/>`;
        return s;
      },
      use: { kind: 'perch', dx: 0, dy: -78, look: { expr: 'cok_mutlu', hat: 'tac' }, dur: [6, 10],
        say: ['Bu kalenin hükümdarı benim!', 'Ey ahali! Mama getirin!', 'Kral Rıfkıcan der ki: sevin beni.'] } },

    // -------- yuvalar
    { key: 'kutu', name: 'Karton kutu', price: 10, cat: 'yuva', place: 'floor', w: 74, h: 50, def: [222, 404],
      variants: ['#C9935A', '#D9B98A'],
      draw(v) {
        const c = this.variants[v];
        return shadow(38) + `<path d="M-34 -44 L-46 -60 L-6 -54 Z" fill="${shade(c, .1)}"/><path d="M34 -44 L48 -58 L8 -54Z" fill="${shade(c, -.05)}"/><rect x="-34" y="-46" width="68" height="10" fill="${shade(c, -.45)}"/>`;
      },
      front(v) {
        const c = this.variants[v];
        return `<rect x="-36" y="-38" width="72" height="38" fill="${c}"/><rect x="-36" y="-38" width="72" height="4" fill="${shade(c, -.2)}"/><rect x="-5" y="-38" width="10" height="38" fill="${shade(c, .25)}" opacity=".7"/>` +
          `<path d="M-26 -22 l8 0 M-22 -26 l0 8" stroke="${shade(c, -.35)}" stroke-width="1.6"/><text x="14" y="-12" font-size="7" font-weight="700" fill="${shade(c, -.4)}" font-family="system-ui">MIRR</text>`;
      },
      use: { kind: 'inside', dx: 0, dy: 2, look: { expr: 'saskin' }, dur: [6, 11],
        say: ['Kutu! KUTU!', 'Beni görmüyorsunuz. Görünmezim.', 'Bu kutu benim kalem.', 'Sürpriz! ...Hâlâ buradayım.'] } },
    { key: 'cadir', name: 'Kedi çadırı', price: 60, cat: 'yuva', place: 'floor', w: 88, h: 96, def: [140, 340],
      variants: ['#F2E3C6', '#BFD8F2', '#F4C7CF'],
      draw(v) {
        const c = this.variants[v];
        return shadow(44) + `<path d="M0 -94 L-42 0 L42 0Z" fill="${shade(c, -.35)}"/><path d="M-6 -98 L0 -90 L6 -98" stroke="#8A5A3B" stroke-width="2.4" fill="none"/>`;
      },
      front(v) {
        const c = this.variants[v];
        let s = `<path d="M0 -92 L-44 0 L-14 0 Q-4 -40 0 -92Z" fill="${c}"/><path d="M0 -92 L44 0 L14 0 Q4 -40 0 -92Z" fill="${shade(c, -.06)}"/>`;
        for (const y of [-60, -32]) s += `<path d="M${-y * .45 - 8} ${y} l6 0" stroke="#D9465A" stroke-width="3"/><path d="M${y * .45 + 2} ${y} l6 0" stroke="#D9465A" stroke-width="3"/>`;
        return s;
      },
      use: { kind: 'inside', dx: 0, dy: -2, look: { expr: 'goz_kirp' }, dur: [8, 14],
        say: ['Kamp yapıyorum!', 'Çadırıma izinsiz girmek yasak. Sevmek serbest.', 'Burası benim gizli üssüm.'] } },
    { key: 'tunel', name: 'Oyun tüneli', price: 45, cat: 'oyuncak', place: 'floor', w: 134, h: 44, def: [176, 378],
      variants: ['#6FC3E8', '#E85A6A', '#9CB98A'],
      draw(v) {
        const c = this.variants[v];
        let s = shadow(66, 6) + `<rect x="-62" y="-40" width="124" height="40" rx="20" fill="${c}"/>`;
        for (let x = -48; x <= 48; x += 12) s += `<path d="M${x} -39 v38" stroke="${shade(c, -.18)}" stroke-width="2"/>`;
        return s + `<ellipse cx="-62" cy="-20" rx="10" ry="20" fill="${shade(c, -.1)}"/><ellipse cx="-62" cy="-20" rx="7" ry="16" fill="#2E2424"/><ellipse cx="62" cy="-20" rx="10" ry="20" fill="${shade(c, -.1)}"/><ellipse cx="62" cy="-20" rx="7" ry="16" fill="#2E2424"/>`;
      },
      use: { kind: 'tunnel', say: ['Vıııın!', 'Tünelden geçen kedi hızlı olur.', 'Kim attı beni buraya? Ben attım.'] } },

    // -------- mama
    { key: 'mama_kabi', name: 'Mama kabı', price: 0, cat: 'mama', place: 'floor', w: 46, h: 20, def: [334, 410],
      variants: ['#D9465A', '#4E9AD6', '#F2C230'],
      draw(v) {
        const c = this.variants[v];
        return shadow(24, 4) + `<path d="M-22 -14 L-17 0 H17 L22 -14Z" fill="${c}"/><ellipse cx="0" cy="-14" rx="22" ry="5" fill="${shade(c, -.25)}"/><g class="pr-food"><ellipse cx="0" cy="-16" rx="16" ry="4" fill="#B5733F"/><circle cx="-6" cy="-18" r="2.4" fill="#9A5C2F"/><circle cx="3" cy="-19" r="2.4" fill="#C9874F"/><circle cx="8" cy="-17" r="2.2" fill="#9A5C2F"/></g>` +
          `<path d="M-6 -7 q6 -5 12 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7"/>`;
      },
      use: { kind: 'eat', dx: 0, dy: -4, look: { expr: 'cok_mutlu' }, anim: 'pr-nom', dur: [4, 6], say: ['Nyam nyam nyam.', 'En sevdiğim! Yani hepsi en sevdiğim.', 'Bir kap daha olsa fena olmaz.'] } },
    { key: 'su_kabi', name: 'Su pınarı', price: 35, cat: 'mama', place: 'floor', w: 44, h: 40, def: [378, 412],
      variants: ['#BFD8F2', '#F4C7CF'],
      draw(v) {
        const c = this.variants[v];
        return shadow(22, 4) + `<path d="M-20 -14 L-16 0 H16 L20 -14Z" fill="${shade(c, -.15)}"/><ellipse cx="0" cy="-14" rx="20" ry="5" fill="#7CC4F2"/><rect x="-4" y="-30" width="8" height="16" rx="3" fill="${c}"/>` +
          `<path class="pr-water" d="M0 -30 Q8 -40 14 -16 M0 -30 Q-8 -40 -14 -16" stroke="#7CC4F2" stroke-width="2.4" fill="none" stroke-dasharray="4 4"/>`;
      },
      use: { kind: 'eat', dx: 0, dy: -4, look: { expr: 'goz_kirp' }, anim: 'pr-nom', dur: [3, 5], say: ['Şıpır şıpır.', 'Su içmek önemli, {ME} sen de iç!', 'Akan su daha lezzetli, bilimsel gerçek.'] } },

    // -------- oyuncaklar
    { key: 'top', name: 'Yün yumağı', price: 10, cat: 'oyuncak', place: 'floor', w: 26, h: 24, def: [262, 360],
      variants: ['#E85A6A', '#B9A6E8', '#F2C230', '#6FC3E8'],
      draw(v) {
        const c = this.variants[v];
        return shadow(12, 3) + `<g class="pr-ball"><circle cx="0" cy="-11" r="11" fill="${c}"/><path d="M-9 -16 q9 6 18 0 M-10 -9 q10 6 20 0 M-6 -20 q4 10 2 18 M4 -21 q-4 10 0 19" stroke="${shade(c, -.25)}" stroke-width="1.3" fill="none"/></g><path d="M10 -6 q10 4 6 6" stroke="${c}" stroke-width="1.5" fill="none"/>`;
      },
      use: { kind: 'roll', say: ['Yakaladım! Kaçtı.', 'Bu yumak bana meydan okuyor.', 'Pat pat pat!'] } },
    { key: 'fare', name: 'Oyuncak fare', price: 15, cat: 'oyuncak', place: 'floor', w: 30, h: 14, def: [300, 392],
      variants: ['#9A9AA6', '#D8C3A5'],
      draw(v) {
        const c = this.variants[v];
        return shadow(12, 3) + `<path d="M12 -4 q12 2 10 -6" stroke="#E8A0A8" stroke-width="1.6" fill="none"/><ellipse cx="0" cy="-6" rx="12" ry="7" fill="${c}"/><circle cx="-8" cy="-11" r="4" fill="${shade(c, .2)}"/><circle cx="-8" cy="-11" r="2" fill="#F4B5BA"/><circle cx="-12" cy="-6" r="1.6" fill="#F4A0B0"/><circle cx="-7" cy="-7" r="1.1" fill="#2A1F1D"/>`;
      },
      use: { kind: 'chase', say: ['Fare! Gerçek mi bu? Değil. Olsun!', 'Kaçamazsın!', 'Avcı Rıfkıcan iş başında.'] } },
    { key: 'olta', name: 'Tüylü olta', price: 20, cat: 'oyuncak', place: 'floor', w: 64, h: 112, def: [30, 372],
      variants: ['#E85A6A', '#6FC3E8', '#F2C230'],
      draw(v) {
        const c = this.variants[v];
        return shadow(14, 3) + `<rect x="-14" y="-8" width="28" height="8" rx="3" fill="#8A5A3B"/><path d="M0 -8 L18 -100" stroke="#C9A27A" stroke-width="3" stroke-linecap="round"/>` +
          `<g class="pr-swing"><path d="M18 -100 Q26 -80 22 -60" stroke="#6E6E78" stroke-width="1" fill="none"/><g transform="translate(22 -58)"><path d="M0 0 q-8 10 0 22 q8 -12 0 -22" fill="${c}"/><path d="M0 2 q-5 10 2 18" stroke="${shade(c, -.3)}" stroke-width="1" fill="none"/><path d="M0 0 q6 8 6 16 q-4 -2 -6 -16" fill="${shade(c, .3)}"/></g></g>`;
      },
      use: { kind: 'wand', dx: 24, say: ['Tüy! Tüüüy!', 'Hop! Hop! Neredeyse!', 'Bu tüy beni kızdırıyor ama çok seviyorum.'] } },
    { key: 'lazer', name: 'Lazer', price: 40, cat: 'oyuncak', place: 'floor', w: 22, h: 14, def: [22, 420],
      variants: ['#2F2F35', '#D9465A'],
      draw(v) {
        const c = this.variants[v];
        return shadow(10, 3) + `<rect x="-10" y="-10" width="20" height="10" rx="4" fill="${c}"/><circle cx="10" cy="-5" r="2.4" fill="#FF3B3B"/><rect x="-4" y="-13" width="6" height="3" rx="1" fill="${shade(c, .4)}"/>`;
      },
      use: { kind: 'laser', say: ['KIRMIZI NOKTA!', 'Bu sefer yakalayacağım!', 'Nereye gitti? Neredesin noktacık?'] } },
    { key: 'kedi_otu', name: 'Kedi otu', price: 50, cat: 'bitki', place: 'floor', w: 40, h: 44, def: [176, 294],
      variants: ['#C9734B', '#E9E0D0'],
      draw(v) {
        const c = this.variants[v];
        let s = shadow(18, 4) + `<path d="M-16 -18 L-12 0 H12 L16 -18Z" fill="${c}"/><rect x="-18" y="-22" width="36" height="6" rx="2" fill="${shade(c, -.15)}"/><g class="pr-sway">`;
        for (let i = -12; i <= 12; i += 4) s += `<path d="M${i} -22 q${i / 3} -14 ${i / 2 + 2} -22" stroke="#5FA84A" stroke-width="3" stroke-linecap="round" fill="none"/>`;
        return s + `</g>`;
      },
      use: { kind: 'beside', dx: -24, dy: 2, face: 1, look: { expr: 'cok_mutlu', effect: 'parilti' }, anim: 'pr-spin', dur: [4, 6],
        say: ['Vay vay vaaay! Her şey parlıyor!', 'Hahahaha neden gülüyorum bilmiyorum!', 'Kedi otu... en iyi arkadaşım.'] } },
    { key: 'saksi', name: 'Saksı', price: 40, cat: 'bitki', place: 'floor', w: 48, h: 76, def: [390, 286],
      variants: ['#C9734B', '#4E9AD6', '#F2E3C6'],
      draw(v) {
        const c = this.variants[v];
        let s = shadow(20, 4) + `<path d="M-16 -26 L-12 0 H12 L16 -26Z" fill="${c}"/><rect x="-18" y="-30" width="36" height="6" rx="2" fill="${shade(c, -.15)}"/><g class="pr-sway">`;
        for (const [a, l, cc] of [[-40, 40, '#4F7A4A'], [-14, 50, '#5F8F55'], [12, 46, '#4F7A4A'], [36, 36, '#6FA05E']]) {
          const rad = a * Math.PI / 180, ex = Math.sin(rad) * l, ey = -30 - Math.cos(rad) * l;
          s += `<path d="M0 -30 Q${r1(ex * .4)} ${r1(-30 - Math.cos(rad) * l * .6)} ${r1(ex)} ${r1(ey)}" stroke="#3F6A3A" stroke-width="2" fill="none"/><ellipse cx="${r1(ex)}" cy="${r1(ey)}" rx="10" ry="5.5" fill="${cc}" transform="rotate(${a - 90} ${r1(ex)} ${r1(ey)})"/>`;
        }
        return s + `</g>`;
      },
      use: { kind: 'beside', dx: -26, dy: 3, face: 1, look: { expr: 'saskin', effect: 'soru' }, dur: [3, 5],
        say: ['Bu yeşil şey yenir mi?', 'Yaprağı biraz ısırsam kimse fark etmez.', 'Merhaba bitki. Konuşmuyor.'] } },
    { key: 'akvaryum', name: 'Akvaryum', price: 120, cat: 'mobilya', place: 'floor', w: 86, h: 104, def: [354, 336],
      variants: ['#A9744A', '#E9E0D0'],
      draw(v) {
        const c = this.variants[v];
        let s = shadow(44) + `<rect x="-40" y="-40" width="80" height="40" rx="3" fill="${c}"/><rect x="-34" y="-34" width="32" height="28" rx="2" fill="${shade(c, -.12)}"/><rect x="2" y="-34" width="32" height="28" rx="2" fill="${shade(c, -.12)}"/>`;
        s += `<rect x="-42" y="-102" width="84" height="62" rx="5" fill="#BFE3F2" opacity=".9"/><rect x="-40" y="-92" width="80" height="50" fill="#7CC4E6"/><path d="M-40 -46 q20 -6 40 0 t40 0 V-42 H-40Z" fill="#E9D2A0"/>`;
        s += `<g class="pr-sway"><path d="M-26 -44 q-6 -14 0 -26 q6 -10 -2 -20" stroke="#3E8A4A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M28 -44 q4 -10 -2 -20" stroke="#5FA84A" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
        const fish = (cls, y, col) => `<g class="${cls}"><g transform="translate(0 ${y})"><ellipse cx="0" cy="0" rx="8" ry="5" fill="${col}"/><path d="M7 0 l7 -5 v10z" fill="${col}"/><circle cx="-4" cy="-1" r="1.3" fill="#1A1A1A"/></g></g>`;
        s += fish('pr-fish1', -74, '#F2913A') + fish('pr-fish2', -58, '#F2C230');
        s += `<circle class="pr-bub" cx="18" cy="-50" r="2" fill="#fff" opacity=".8"/><circle class="pr-bub pr-d1" cx="22" cy="-50" r="1.5" fill="#fff" opacity=".8"/>`;
        return s + `<rect x="-44" y="-104" width="88" height="6" rx="3" fill="#5B6B78"/>`;
      },
      use: { kind: 'beside', dx: -54, dy: 6, face: 1, look: { expr: 'odakli' }, paw: true, dur: [6, 10],
        say: ['Balık! Balık! İki tane!', 'Sadece bakıyorum. Yemeyeceğim. Belki.', 'Turuncu olanın adı Mandalina olsun.'] } },
    { key: 'projeksiyon', name: 'Projeksiyon', price: 200, cat: 'mobilya', place: 'floor', w: 140, h: 210, def: [214, 292],
      variants: ['#2F2F35', '#E9E0D0'],
      backdrop() {
        let s = `<path d="M0 -40 L-62 -150 H62Z" fill="#FFF3C4" opacity=".18" class="pr-beam"/>`;
        s += `<rect x="-66" y="-208" width="132" height="70" rx="3" fill="#F7F5EE" stroke="#D3CABA" stroke-width="2"/><rect x="-60" y="-202" width="120" height="58" fill="#26222E"/>`;
        s += `<g class="pr-flick"><rect x="-60" y="-202" width="120" height="58" fill="#3D5A8A"/><circle cx="34" cy="-186" r="9" fill="#F2E6A8"/><path d="M-60 -150 l30 -24 l20 14 l26 -20 l44 30 V-144 H-60Z" fill="#2E4A3A"/>${heart(-30, -194, 6, '#E85A6A')}</g>`;
        return s + `<rect x="-70" y="-212" width="140" height="6" rx="3" fill="#8A5A3B"/>`;
      },
      draw(v) {
        const c = this.variants[v];
        let s = shadow(24, 4) + `<path d="M-16 0 L-12 -26 M16 0 L12 -26" stroke="#8A5A3B" stroke-width="3"/><rect x="-22" y="-42" width="44" height="18" rx="5" fill="${c}"/><circle cx="0" cy="-33" r="6" fill="${shade(c, .3)}"/><circle cx="0" cy="-33" r="3" fill="#FFF3C4"/>`;
        return s;
      },
      use: { kind: 'beside', dx: 0, dy: 26, face: 0, look: { prop: 'misir', face: 'uc_boyut', expr: 'cok_mutlu' }, dur: [10, 16],
        say: ['Film gecesi! Mısırlar benden.', 'Bu sahnede ağlayacağım, haberiniz olsun.', '{FILM} gibisi yok ama bu da güzel.', 'Sessiz olun, en heyecanlı yeri!'] } },
    { key: 'plak', name: 'Pikap', price: 70, cat: 'mobilya', place: 'floor', w: 64, h: 56, def: [110, 300],
      variants: ['#A9744A', '#D9465A'],
      draw(v) {
        const c = this.variants[v];
        return shadow(30) + `<path d="M-24 0 L-20 -30 M24 0 L20 -30" stroke="#8A5A3B" stroke-width="3"/>` + plank(-30, 30, -30, c, 16) +
          `<ellipse cx="-4" cy="-48" rx="20" ry="5" fill="#1F1F24"/><g class="pr-spin2"><ellipse cx="-4" cy="-48" rx="6" ry="1.8" fill="#E85A6A"/></g><path d="M20 -50 L8 -46" stroke="#B8BCC6" stroke-width="2.4" stroke-linecap="round"/>` +
          `<g class="pr-notes"><path d="M14 -66 v-12 l6 2" stroke="#7F77DD" stroke-width="2" fill="none"/><circle cx="12" cy="-66" r="3" fill="#7F77DD"/></g>`;
      },
      use: { kind: 'beside', dx: 38, dy: 4, face: -1, look: { effect: 'notalar', expr: 'goz_kirp', hat: 'kulaklik' }, anim: 'pr-dance', dur: [6, 10],
        say: ['Bu şarkı {ME} ile {PARTNER} şarkısı!', 'Dans eden kedi gördünüz mü? Şimdi gördünüz.', 'Miyav miyav, bas gitar giriyor!'] } },
    { key: 'lamba', name: 'Ayaklı lamba', price: 25, cat: 'mobilya', place: 'floor', w: 46, h: 146, def: [14, 292],
      variants: ['#F2C9A8', '#BFD8C8', '#F4C7CF'],
      draw(v) {
        const c = this.variants[v];
        return `<circle class="pr-glow" cx="0" cy="-118" r="46" fill="#FFE9B0" opacity=".45"/>` + shadow(18, 4) + `<ellipse cx="0" cy="-3" rx="16" ry="4" fill="#8A5A3B"/><rect x="-2" y="-120" width="4" height="118" fill="#8A5A3B"/>` +
          `<path d="M-22 -112 L-14 -144 H14 L22 -112Z" fill="${c}"/><path d="M8 -112 v16" stroke="#8A5A3B" stroke-width="1"/><circle cx="8" cy="-95" r="2" fill="#F2C230"/>`;
      },
      use: { kind: 'lamp', dx: 16, say: ['Işık açık! Işık kapalı! Işık açık!', 'Bu ipi çekmek çok eğlenceli.'] } },
    { key: 'hali', name: 'Halı', price: 30, cat: 'mobilya', place: 'rug', w: 176, h: 40, def: [210, 372],
      variants: ['#E6C9A8', '#C9D9E8', '#E8B4BC', '#C8D8B0'],
      draw(v) {
        const c = this.variants[v];
        return `<ellipse cx="0" cy="-18" rx="86" ry="20" fill="${c}"/><ellipse cx="0" cy="-18" rx="74" ry="14" fill="none" stroke="${shade(c, -.25)}" stroke-width="2" stroke-dasharray="6 5"/><ellipse cx="0" cy="-18" rx="40" ry="7" fill="${shade(c, -.1)}"/>`;
      },
      use: { kind: 'beside', dx: 0, dy: -12, face: 0, look: { expr: 'cok_mutlu', pose: 'zipla' }, anim: 'pr-wiggle', dur: [3, 5],
        say: ['Halıda yuvarlanmak hayatın anlamı.', 'Biraz tüy bıraktım, hediyem olsun.'] } },

    // -------- duvar
    { key: 'pencere', name: 'Pencere', price: 0, cat: 'duvar', place: 'wall', w: 120, h: 124, def: [92, 108],
      variants: ['#F7F5EE', '#8A5A3B'],
      draw(v, ctx) {
        const c = this.variants[v], night = ctx && ctx.night;
        let s = `<rect x="-58" y="-58" width="116" height="104" rx="6" fill="${c}"/>`;
        s += `<rect x="-52" y="-52" width="104" height="92" fill="${night ? '#1F2A55' : '#A8DAF2'}"/>`;
        if (night) s += `<circle cx="26" cy="-30" r="10" fill="#FFF6D6"/><circle cx="31" cy="-33" r="9" fill="#1F2A55"/><circle cx="-30" cy="-34" r="1.4" fill="#fff"/><circle cx="-6" cy="-20" r="1.2" fill="#fff"/><circle cx="12" cy="6" r="1.3" fill="#fff"/>`;
        else s += `<circle cx="28" cy="-30" r="11" fill="#FFE27A"/><g class="pr-cloud"><ellipse cx="-20" cy="-26" rx="16" ry="7" fill="#fff"/><ellipse cx="-10" cy="-30" rx="10" ry="7" fill="#fff"/></g>` +
          `<g class="pr-bird"><path d="M-6 -6 q5 -5 10 0 q5 -5 10 0" stroke="#3A3A44" stroke-width="2" fill="none"/></g>`;
        s += `<path d="M-52 26 q26 -14 52 -4 t52 -6 V40 H-52Z" fill="${night ? '#2A3A3A' : '#7DB86A'}"/><rect x="-2" y="-52" width="4" height="92" fill="${c}"/><rect x="-52" y="-8" width="104" height="4" fill="${c}"/>`;
        s += `<path d="M-62 -62 Q-46 -10 -64 46 H-48 Q-38 -10 -42 -62Z" fill="#D9465A" opacity=".92"/><path d="M62 -62 Q46 -10 64 46 H48 Q38 -10 42 -62Z" fill="#D9465A" opacity=".92"/><rect x="-68" y="-66" width="136" height="6" rx="3" fill="#8A5A3B"/>`;
        return s + `<rect x="-62" y="44" width="124" height="8" rx="3" fill="${shade(c, -.1)}"/>`;
      },
      use: { kind: 'look', look: { expr: 'odakli', effect: 'unlem' }, dur: [6, 10],
        say: ['Kuş! KUŞ! Orada bir kuş var!', 'Dışarısı güzel ama içerisi daha güzel, çünkü siz varsınız.', 'Bulutlar mama gibi görünüyor.', 'Yağmur mu yağacak? Ben ıslanmam.'] } },
    { key: 'cerceve', name: 'Fotoğraf çerçevesi', price: 0, cat: 'duvar', place: 'wall', w: 60, h: 70, def: [306, 62],
      variants: ['#8A5A3B', '#E8B830', '#F7F5EE'],
      draw(v, ctx) {
        const c = this.variants[v];
        let s = `<path d="M0 -44 L-14 -34 M0 -44 L14 -34" stroke="#6E6E78" stroke-width="1.2"/><circle cx="0" cy="-44" r="2" fill="#6E6E78"/><rect x="-28" y="-33" width="56" height="66" rx="3" fill="${c}"/><rect x="-23" y="-28" width="46" height="56" fill="#FBF8F1"/>`;
        s += heart(0, -8, 12, '#D9465A');
        if (ctx && ctx.cover) s += `<image href="${ctx.cover}" x="-21" y="-26" width="42" height="52" preserveAspectRatio="xMidYMid slice" onerror="this.remove()"/>`;
        return s;
      },
      use: { kind: 'look', look: { expr: 'asik', effect: 'kalpler' }, dur: [4, 6], say: ['Bunlar siz misiniz? Ne tatlısınız!', 'İlk randevunuz... Ben yoktum ama biliyorum.', '{ME} ve {PARTNER}. En güzel fotoğraf.'] } },
    { key: 'saat', name: 'Duvar saati', price: 20, cat: 'duvar', place: 'wall', w: 52, h: 52, def: [366, 44],
      variants: ['#F2C230', '#E85A6A', '#7FA7C9'],
      draw(v) {
        const c = this.variants[v];
        let s = `<circle r="25" fill="${c}"/><circle r="20" fill="#FBF8F1"/>`;
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += `<circle cx="${r1(Math.sin(a) * 16)}" cy="${r1(-Math.cos(a) * 16)}" r="${i % 3 ? 1 : 1.8}" fill="#4A3530"/>`; }
        return s + `<path class="pr-hh" d="M0 0 V-10" stroke="#4A3530" stroke-width="3" stroke-linecap="round"/><path class="pr-mh" d="M0 0 V-15" stroke="#4A3530" stroke-width="2" stroke-linecap="round"/><circle r="2.2" fill="#D9465A"/>`;
      },
      use: { kind: 'look', look: { expr: 'saskin', effect: 'soru' }, dur: [3, 5], say: ['Saat {SAAT}! Mama saati mi?', 'Tik tak tik tak... uykum geldi.', 'Akrep mi yelkovan mı? İkisini de yakalarım.'] } },
    { key: 'raf', name: 'Duvar rafı', price: 35, cat: 'duvar', place: 'wall', w: 96, h: 40, def: [196, 192],
      variants: ['#A9744A', '#F7F5EE', '#5B7B6A'],
      draw(v) {
        const c = this.variants[v];
        return `<rect x="-46" y="0" width="92" height="8" rx="3" fill="${c}"/><path d="M-34 8 l0 10 l10 -10 M34 8 l0 10 l-10 -10" stroke="${shade(c, -.25)}" stroke-width="3" fill="none"/>` +
          `<path d="M24 0 l-3 -12 h14 l-3 12z" fill="#C9734B"/><path d="M28 -12 q-6 -10 -2 -16 M28 -12 q4 -10 8 -12" stroke="#5FA84A" stroke-width="3" fill="none" stroke-linecap="round"/>` +
          `<rect x="-40" y="-16" width="6" height="16" fill="#4E9AD6"/><rect x="-33" y="-19" width="6" height="19" fill="#E85A6A"/><rect x="-26" y="-14" width="6" height="14" fill="#F2C230"/>`;
      },
      use: { kind: 'wallperch', dx: -2, dy: 0, look: { expr: 'goz_kirp' }, dur: [6, 10], say: ['Yukarıdan her şey daha güzel.', 'Raftaki kitaplara dokunmadım. Biraz dokundum.', 'Hop diye zıpladım, gördünüz mü?'] } },
    { key: 'poster', name: 'Film afişi', price: 30, cat: 'duvar', place: 'wall', w: 70, h: 98, def: [330, 150],
      variants: ['#F7F5EE', '#2F2F35'],
      draw(v, ctx) {
        const c = this.variants[v];
        let s = `<rect x="-34" y="-48" width="68" height="96" rx="2" fill="${c}"/>`;
        s += `<rect x="-30" y="-44" width="60" height="88" fill="#3D2A4A"/><path d="M-18 -10 h36 v26 h-36z" fill="#F7F5EE"/><path d="M-18 -10 l6 -10 h36 l-6 10" fill="#2A1F1D"/><text x="0" y="34" text-anchor="middle" font-size="9" font-weight="800" fill="#F2C230" font-family="system-ui">YASYA</text>`;
        if (ctx && ctx.poster) s += `<image href="${ctx.poster}" x="-30" y="-44" width="60" height="88" preserveAspectRatio="xMidYMid slice" onerror="this.remove()"/>`;
        return s + `<circle cx="-28" cy="-42" r="2" fill="#D9465A"/><circle cx="28" cy="-42" r="2" fill="#D9465A"/>`;
      },
      use: { kind: 'look', look: { expr: 'odakli' }, dur: [3, 5], say: ['{FILM}! Bu filmi beraber izlemiştiniz.', 'Ben de bir filmde oynamak istiyorum. Baş kedi rolü.'] } },
    { key: 'isiklar', name: 'Cep ışıkları', price: 25, cat: 'duvar', place: 'wall', w: 340, h: 36, def: [200, 22],
      variants: ['#F2C230', '#E85A6A', '#7CC4F2'],
      draw(v) {
        const c = this.variants[v];
        let s = `<path d="M-168 -12 Q-84 18 0 -6 Q84 18 168 -12" stroke="#4A5A3A" stroke-width="1.4" fill="none"/>`;
        for (let i = 0; i <= 16; i++) {
          const t = i / 16, x = -168 + 336 * t, y = (t < .5 ? -12 + (24) * Math.sin(t * 2 * Math.PI) * .9 : -6 + 24 * Math.sin((t - .5) * 2 * Math.PI) * .9);
          const col = [c, '#fff6c4', shade(c, .3)][i % 3];
          s += `<circle class="pr-tw pr-d${i % 3}" cx="${r1(x)}" cy="${r1(y + 5)}" r="3.4" fill="${col}"/>`;
        }
        return s;
      },
      use: null },
    { key: 'bayrak', name: 'Süs bayrakları', price: 15, cat: 'duvar', place: 'wall', w: 300, h: 40, def: [200, 40],
      variants: ['#E85A6A', '#9CB98A'],
      draw(v) {
        const cs = v ? ['#9CB98A', '#F2E3C6', '#6F9A5A'] : ['#E85A6A', '#F2C230', '#6FC3E8', '#9CB98A'];
        let s = `<path d="M-148 -14 Q0 6 148 -14" stroke="#8A5A3B" stroke-width="1.4" fill="none"/>`;
        for (let i = 0; i < 12; i++) { const x = -140 + i * 25, y = -14 + 20 * Math.sin(Math.PI * (i + .5) / 12) * .9; s += `<path d="M${r1(x)} ${r1(y - 4)} h18 l-9 18z" fill="${cs[i % cs.length]}"/>`; }
        return s;
      },
      use: null },
    { key: 'tablo', name: 'Balık tablosu', price: 25, cat: 'duvar', place: 'wall', w: 74, h: 58, def: [52, 34],
      variants: ['#8A5A3B', '#E8B830'],
      draw(v) {
        const c = this.variants[v];
        return `<rect x="-36" y="-28" width="72" height="56" rx="3" fill="${c}"/><rect x="-30" y="-22" width="60" height="44" fill="#BFE3F2"/><ellipse cx="-2" cy="0" rx="16" ry="9" fill="#F2913A"/><path d="M12 0 l10 -8 v16z" fill="#F2913A"/><circle cx="-10" cy="-2" r="2" fill="#1A1A1A"/><circle cx="-22" cy="-10" r="2" fill="#fff"/><circle cx="-25" cy="-16" r="1.4" fill="#fff"/>`;
      },
      use: { kind: 'look', look: { expr: 'ac', effect: 'unlem' }, dur: [3, 5], say: ['Bu balık resim ama yine de acıktım.', 'Sanat eseri. Lezzetli bir sanat eseri.'] } },
  ];
  const BY = Object.fromEntries(ITEMS.map(i => [i.key, i]));

  // ================================================================ TEMALAR
  const WALLS = {
    yesil: { name: 'Yeşil çizgili', price: 0, draw() { let s = `<rect width="${W}" height="${WALL}" fill="#E4EBD6"/>`; for (let x = 10; x < W; x += 24) s += `<rect x="${x}" width="9" height="${WALL}" fill="#D3DEC4" opacity=".6"/>`; return s; } },
    krem: { name: 'Krem', price: 0, draw() { let s = `<rect width="${W}" height="${WALL}" fill="#F3EADB"/>`; for (let y = 16; y < WALL; y += 30) for (let x = (y / 30 % 2) * 20 + 10; x < W; x += 40) s += `<circle cx="${x}" cy="${y}" r="1.6" fill="#E2D3BA"/>`; return s; } },
    pembe: { name: 'Pembe benekli', price: 30, draw() { let s = `<rect width="${W}" height="${WALL}" fill="#F8DCE0"/>`; for (let y = 14; y < WALL; y += 26) for (let x = (Math.round(y / 26) % 2) * 13 + 8; x < W; x += 26) s += `<circle cx="${x}" cy="${y}" r="3.6" fill="#F1BFC7"/>`; return s; } },
    gece: { name: 'Yıldızlı gece', price: 40, draw() { let s = `<rect width="${W}" height="${WALL}" fill="#2B3260"/>`; let k = 7; for (let i = 0; i < 40; i++) { k = (k * 9301 + 49297) % 233280; const x = k % W; k = (k * 9301 + 49297) % 233280; const y = k % (WALL - 20); s += `<circle class="pr-tw pr-d${i % 3}" cx="${x}" cy="${y}" r="${i % 4 ? 1.2 : 2}" fill="#FFF6D6"/>`; } return s; } },
    tugla: { name: 'Tuğla', price: 50, draw() { let s = `<rect width="${W}" height="${WALL}" fill="#C8735A"/>`; for (let y = 0, r = 0; y < WALL; y += 18, r++) { s += `<path d="M0 ${y} H${W}" stroke="#E8D5C4" stroke-width="2"/>`; for (let x = (r % 2) * 22; x < W; x += 44) s += `<path d="M${x} ${y} v18" stroke="#E8D5C4" stroke-width="2"/>`; } return s; } },
    ahsap: { name: 'Ahşap', price: 40, draw() { let s = `<rect width="${W}" height="${WALL}" fill="#D9B48A"/>`; for (let x = 0; x < W; x += 30) s += `<rect x="${x}" width="2" height="${WALL}" fill="#B98F63"/><path d="M${x + 12} 20 q4 30 0 60" stroke="#C9A076" stroke-width="1.4" fill="none"/>`; return s; } },
  };
  const FLOORS = {
    parke: { name: 'Parke', price: 0, draw() { let s = `<rect y="${WALL}" width="${W}" height="${H - WALL}" fill="#C99C70"/>`; let i = 0; for (let y = WALL + 10, g = 10; y < H; g += 1.4, y += g, i++) { s += `<path d="M0 ${r1(y)} H${W}" stroke="#A87C52" stroke-width="1" opacity=".55"/>`; for (let x = (i % 2) * 40 + 20; x < W; x += 80) s += `<path d="M${x} ${r1(y - g)} v${r1(g)}" stroke="#A87C52" stroke-width="1" opacity=".45"/>`; } return s; } },
    karo: { name: 'Damalı karo', price: 30, draw() { let s = `<rect y="${WALL}" width="${W}" height="${H - WALL}" fill="#F4EEE4"/>`; let y = WALL, g = 14, r = 0; while (y < H) { for (let x = (r % 2) * 25; x < W; x += 50) s += `<rect x="${x}" y="${r1(y)}" width="25" height="${r1(g)}" fill="#D9CBB6"/>`; y += g; g += 3; r++; } return s; } },
    pembe_hali: { name: 'Pembe halı', price: 40, draw() { let s = `<rect y="${WALL}" width="${W}" height="${H - WALL}" fill="#EBB7BF"/>`; for (let y = WALL + 8; y < H; y += 7) s += `<path d="M0 ${y} H${W}" stroke="#E2A6AF" stroke-width="2" opacity=".6"/>`; return s; } },
    cim: { name: 'Çim bahçe', price: 50, draw() { let s = `<rect y="${WALL}" width="${W}" height="${H - WALL}" fill="#8CC56E"/>`; let k = 3; for (let i = 0; i < 160; i++) { k = (k * 9301 + 49297) % 233280; const x = k % W; k = (k * 9301 + 49297) % 233280; const y = WALL + 6 + k % (H - WALL - 6); s += `<path d="M${x} ${y} l-2 -6 M${x} ${y} l2 -7" stroke="#6FA84F" stroke-width="1.4"/>`; } for (const [x, y, c] of [[40, 300, '#F2C230'], [360, 330, '#fff'], [90, 420, '#E85A6A'], [310, 410, '#fff']]) s += `<circle cx="${x}" cy="${y}" r="3" fill="${c}"/>`; return s; } },
  };

  // satış listesi (sunucu fiyatları buradan okur)
  const CATALOG = [
    ...ITEMS.map(i => ({ key: i.key, name: i.name, price: i.price, cat: i.cat, place: i.place, variants: i.variants.length, def: i.def })),
    ...Object.entries(WALLS).map(([k, t]) => ({ key: 'duvar_' + k, name: t.name, price: t.price, cat: 'tema', theme: 'wall', value: k })),
    ...Object.entries(FLOORS).map(([k, t]) => ({ key: 'zemin_' + k, name: t.name, price: t.price, cat: 'tema', theme: 'floor', value: k })),
  ];
  const FREE = CATALOG.filter(c => c.price === 0).map(c => c.key);

  // ================================================================ KONUŞMALAR
  const LINES = {
    sabah: ['Günaydın {ME}! Mama kabım seni bekliyor.', 'Sabah sabah sizi görmek ne güzel.', '{PARTNER} uyandı mı acaba?', 'Esneee... Günaydın!'],
    ogle: ['Öğle şekerlemesi vakti geldi bence.', '{ME}! Bugün ne yaptın, anlat bakalım.', 'Güneş tam patilerime vuruyor.'],
    aksam: ['Akşam oldu, film gecesi mi yapıyoruz?', '{PARTNER} seni özlemiştir, bir dürt bence.', 'Akşam yemeğinde ne var? Bana da var mı?'],
    gece: ['Bu saatte uyumuyor musun {ME}?', 'Gece gece beni mi düşündün? Mırr.', 'Rüyamda kocaman bir balık vardı...', 'Şşş, {PARTNER} uyuyor olabilir.'],
    ac: ['Karnım guruldadı...', 'Mama mama mama!', 'Biri mama mı dedi? Kimse demedi. Ben diyorum.', '{ME}, kabıma bir bakar mısın? Boş.', 'Açlıktan bayılacağım. Biraz abartıyorum ama.'],
    uykulu: ['Gözlerim kapanıyor...', 'Bir şekerleme yapsam kimse kızmaz değil mi?', 'Esneeee... Pardon.', 'Uyut beni {ME}, lütfen.'],
    kuskun: ['Bana kimse oynamıyor...', 'Küstüm. Belki biraz sevilirsem barışırım.', '{PARTNER} olsa benimle oynardı.', 'Hıh.'],
    mutlu: ['Bugün dünyanın en mutlu kedisiyim!', 'Siz ikiniz varsınız ya, bana yeter.', 'Mırr mırr mırr.', '{ME} ve {PARTNER}: en sevdiğim insanlar.', 'Kuyruğum kendi kendine sallanıyor, çok mutluyum.'],
    rastgele: ['Kuyruğumu yakaladım sandım, kendi kuyruğummuş.', 'Neden insanların kuyruğu yok? Çok yazık.', 'Bugün 37 kere esnedim. Rekor.', 'Bazen boşluğa bakıyorum. Orada bir şey var.',
      '{PARTNER} buraya ne zaman gelecek?', 'Pati biriktirin, bana yeni eşya alın. Şaka. Ciddiyim.', 'Ben aslında bir aslanım. Küçük bir aslan.', 'Halıya biraz tüy bıraktım, hediye.',
      'Bir sinek gördüm. Sonra görmedim.', 'Ayaklarım çok yumuşak, dokunmak ister misin?', 'Bugün çok çalıştım. Üç kere uyudum.', 'Odamı çok seviyorum, teşekkürler!',
      'Miyav. Bu kedi dilinde "sizi seviyorum" demek.', '{ME}, {PARTNER} sana bir şey söyledi mi? Bana söyledi: seni seviyormuş.'],
    sev: ['Mırrrr...', 'Kulağımın arkası! Evet, orası!', 'Bir daha, bir daha!', 'Seni seviyorum {ME}.', 'Patimi de sev bari.', 'Tamam tamam, yeter... Yok yetmez.', 'Mırr mırr, motor çalıştı.'],
    sevCok: ['Saçımı bozdun!', 'Ay gıdıklanıyorum!', 'Tamam, artık senin kedinim. Zaten öyleydim.'],
    git: ['Geliyorum!', 'Oraya mı? Tamam.', 'Bakalım orada ne var.', 'Pıtı pıtı pıtı...'],
    yeni: ['Yeni eşya! Hemen koklamam lazım.', 'Bu benim mi? Teşekkürler!!', 'Vay, odam güzelleşiyor!'],
    besle: ['Nyam nyam nyam.', 'En sevdiğim! Yani hepsi en sevdiğim.', '{ME}, sen bir harikasın.', 'Doydum. Yani biraz daha yerim.'],
    uyu: ['İyi geceler... zzz', 'Beni uyandırmayın, rüyamda ton balığı var.', 'Biraz kestireyim...'],
    oyna: ['Oyun vakti!', 'Hadi hadi hadi!', 'Kim kazanacak? Ben tabii.'],
    duzen: ['Odamı mı düzenliyorsunuz? Ben köşede beklerim.', 'Şunu oraya koyun... yok, şuraya.', 'Mimar Rıfkıcan onaylıyor.'],
  };

  // ================================================================ TARAYICI: ODA
  function boot() {
    const qs = new URLSearchParams(location.search);
    const token = qs.get('t');
    const base = location.pathname.replace(/pet\/room\.html$/, '');
    const api = async (method, path, body) => {
      const r = await fetch(base + path.replace(/^\//, ''), { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Bağlantı sorunu');
      return j;
    };
    const app = document.getElementById('app');
    const load = () => api('GET', '/pet/room/state').then(st => mount(app, st, { api, base, token })).catch(e => { app.innerHTML = `<p class="err">Oda yüklenemedi: ${e.message}<br><button onclick="location.reload()">Tekrar dene</button></p>`; });
    load();
  }

  function native(msg) {
    const s = JSON.stringify(msg);
    try { window.webkit.messageHandlers.yasya.postMessage(s); } catch (e) {}
    try { window.YasyaNative.post(s); } catch (e) {}
  }

  function mount(app, st, io) {
    const Cats = window.YasyaCats;
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const rand = (a, b) => a + Math.random() * (b - a);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const hour = () => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }).format(new Date()) % 24;
    const ctx = { cover: st.cover ? io.base + st.cover.replace(/^\//, '') + '?t=' + encodeURIComponent(io.token) : null, poster: st.facts && st.facts.poster, night: hour() >= 20 || hour() < 6 };
    let room = st.room, pet = st.pet;
    const fill = t => t.replace(/\{ME\}/g, st.names.me).replace(/\{PARTNER\}/g, st.names.partner).replace(/\{FILM\}/g, (st.facts && st.facts.film) || 'Son izlediğiniz film')
      .replace(/\{SAAT\}/g, new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date()));

    // ------------------------------------------------ iskelet
    app.innerHTML = `
      <div class="scene"><svg id="sv" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><g id="gWall"></g><g id="gFloor"></g><g id="gRug"></g><g id="gWallItems"></g><g id="gItems"></g><g id="gFx"></g></svg>
        <div id="bubble" class="bubble"></div><div id="toast" class="toast"></div><div id="editHint" class="edithint">Eşyaları sürükle · dokununca seçilir</div></div>
      <div class="acts" id="acts">
        <button data-a="feed"><i>🍗</i>Mama ver</button><button data-a="play"><i>🧶</i>Oyna</button><button data-a="pet"><i>💗</i>Sev</button><button data-a="sleep"><i>🌙</i>Uyut</button><button data-a="edit" class="dark"><i>✏️</i>Düzenle</button>
      </div>
      <div class="stats" id="stats"></div>
      <div class="panel" id="edit" hidden>
        <div class="row"><b>Odayı düzenle</b><span class="sp"></span><button class="pill dark" id="done">Bitti</button></div>
        <div id="selbar" class="selbar" hidden></div>
        <div class="sub">Depodaki eşyalar</div><div class="strip" id="store"></div>
        <div class="sub">Duvar</div><div class="strip" id="walls"></div>
        <div class="sub">Zemin</div><div class="strip" id="floors"></div>
      </div>
      <div class="panel">
        <div class="row"><b>Dükkân</b><span class="sp"></span><span class="pati" id="pati"></span></div><div class="muted" style="margin-top:2px">Pati ikinizin ortak kesesi</div>
        <div class="chips" id="chips"></div>
        <div class="grid" id="shop"></div>
        <p class="muted small" id="earn"></p>
      </div>`;
    const $ = id => document.getElementById(id);
    const sv = $('sv'), gItems = $('gItems'), gWallItems = $('gWallItems'), gRug = $('gRug'), gFx = $('gFx');
    const NS = 'http://www.w3.org/2000/svg';
    const el = (tag, attrs = {}, html = '') => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; };
    const toSvg = ev => { const p = sv.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(sv.getScreenCTM().inverse()); };

    // ------------------------------------------------ yerleşim
    let placed = [];   // {key, x, y, flip, variant, def, g, back, front}
    const ownedKeys = () => new Set(room.items.filter(i => i.owned).map(i => i.key));
    function buildLayout() {
      placed = room.items.filter(i => i.owned && i.placed && BY[i.key]).map(i => ({ key: i.key, def: BY[i.key], x: i.x ?? BY[i.key].def[0], y: i.y ?? BY[i.key].def[1], flip: !!i.flip, variant: Math.min(i.variant || 0, BY[i.key].variants.length - 1) }));
      drawTheme(); drawItems();
    }
    function drawTheme() {
      const wk = (room.style && room.style.wall) || 'yesil', fk = (room.style && room.style.floor) || 'parke';
      $('gWall').innerHTML = (WALLS[wk] || WALLS.yesil).draw() + `<rect y="${WALL - 12}" width="${W}" height="12" fill="#F7F5EE"/><rect y="${WALL - 13}" width="${W}" height="2" fill="#C9C2B2"/>`;
      $('gFloor').innerHTML = (FLOORS[fk] || FLOORS.parke).draw() + `<rect y="${WALL}" width="${W}" height="6" fill="#000" opacity=".06"/>`;
    }
    function itemTransform(p) {
      const sc = p.def.place === 'wall' ? 1 : depth(p.y);
      return `translate(${r1(p.x)} ${r1(p.y)}) scale(${p.flip ? -sc : sc} ${sc})`;
    }
    function drawItems() {
      gItems.innerHTML = ''; gWallItems.innerHTML = ''; gRug.innerHTML = '';
      for (const p of placed) {
        const g = el('g', { class: 'item' + (editing ? ' editing' : ''), 'data-key': p.key, transform: itemTransform(p) }, p.def.draw(p.variant, ctx));
        p.g = g; p.front = null;
        if (p.def.backdrop) { p.back = el('g', { class: 'item', 'data-key': p.key, transform: `translate(${r1(p.x)} ${r1(p.y)}) scale(${p.flip ? -1 : 1} 1)` }, p.def.backdrop(p.variant, ctx)); gWallItems.appendChild(p.back); }
        if (p.def.place === 'wall') gWallItems.appendChild(g);
        else if (p.def.place === 'rug') gRug.appendChild(g);
        else {
          gItems.appendChild(g);
          if (p.def.front) { p.front = el('g', { class: 'item front', 'data-key': p.key, transform: itemTransform(p) }, p.def.front(p.variant, ctx)); gItems.appendChild(p.front); }
        }
        if (editing && p.key === selected) g.classList.add('sel');
      }
      tickClock();
      sortDepth();
    }
    // derinliğe göre sırala: eşya arkası, kedi, eşya önü
    function sortDepth() {
      const nodes = [];
      for (const p of placed) if (p.def.place === 'floor') { nodes.push([p.y, 0, p.g]); if (p.front) nodes.push([p.y, 2, p.front]); }
      if (cat.node) nodes.push([cat.onWall ? 1e4 : cat.inside ? cat.inside.y : cat.y + .5, cat.inside ? 1 : 3, cat.node]);
      nodes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let prev = null;
      for (const [, , n] of nodes) { if (prev ? prev.nextSibling !== n : gItems.firstChild !== n) gItems.insertBefore(n, prev ? prev.nextSibling : gItems.firstChild); prev = n; }
    }
    function tickClock() {
      const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
      document.querySelectorAll('.pr-hh').forEach(h => h.setAttribute('transform', `rotate(${(d.getHours() % 12) * 30 + d.getMinutes() / 2})`));
      document.querySelectorAll('.pr-mh').forEach(h => h.setAttribute('transform', `rotate(${d.getMinutes() * 6})`));
    }
    setInterval(tickClock, 30000);

    // ------------------------------------------------ kedi
    const CW = 122, CH = CW * 280 / 270, AX = 130 / 270, AY = 240 / 280;
    const cat = { x: 200, y: 372, lift: 0, face: 1, look: '', node: null, inside: null, hidden: false };
    cat.node = el('g', { class: 'pcat' });
    cat.node.innerHTML = `<g class="pc-pos"><g class="pc-flip"><g class="pc-anim"><g class="pc-art"></g></g></g></g>`;
    const cPos = cat.node.querySelector('.pc-pos'), cFlip = cat.node.querySelector('.pc-flip'), cAnim = cat.node.querySelector('.pc-anim'), cArt = cat.node.querySelector('.pc-art');
    gItems.appendChild(cat.node);
    const fat = () => Math.max(0, Math.min(1, pet.hunger / 100)) * 0.35;
    function setLook(l = {}) {
      const o = Object.assign({ fur: pet.fur, eyes: pet.eyes, expr: 'mutlu', pose: 'otur', effect: 'yok', prop: 'yok', hat: 'yok', face: 'yok' }, l);
      const key = JSON.stringify(o) + fat().toFixed(2);
      if (key === cat.look) return; cat.look = key;
      let s = Cats.render({ ...o, fat: fat(), anim: true, uid: 'rc' });
      s = s.replace('<svg ', `<svg x="${r1(-AX * CW)}" y="${r1(-AY * CH)}" width="${CW}" height="${r1(CH)}" overflow="visible" `);
      cArt.innerHTML = s;
    }
    function setAnim(cls) { cAnim.setAttribute('class', 'pc-anim' + (cls ? ' ' + cls : '')); }
    function placeCat() {
      const sc = depth(cat.y) * (cat.perchScale || 1);
      cPos.setAttribute('transform', `translate(${r1(cat.x)} ${r1(cat.y + cat.lift)}) scale(${r1(sc * 100) / 100})`);
      cFlip.setAttribute('transform', `scale(${cat.face < 0 ? -1 : 1} 1)`);
      cat.node.style.opacity = cat.hidden ? 0 : 1;
      if (bubbleOn) placeBubble();
    }

    // ------------------------------------------------ konuşma balonu
    const bubble = $('bubble'); let bubbleOn = false, bubbleT = 0;
    function placeBubble() {
      const r = sv.getBoundingClientRect(), k = r.width / W, sc = depth(cat.y) * (cat.perchScale || 1);
      const hx = cat.x, hy = cat.y + cat.lift - CH * AY * sc * 0.92;
      bubble.style.left = Math.max(70, Math.min(r.width - 70, hx * k)) + 'px';
      bubble.style.top = Math.max(4, hy * k) + 'px';
    }
    function say(t, ms) {
      if (!t) return;
      bubble.textContent = fill(t); bubble.classList.add('on'); bubbleOn = true; placeBubble();
      clearTimeout(bubbleT); bubbleT = setTimeout(() => { bubble.classList.remove('on'); bubbleOn = false; }, ms || Math.max(2600, t.length * 70));
    }
    let lastTalk = 0;
    const maybeSay = (arr, p = 0.5) => { if (arr && Math.random() < p && Date.now() - lastTalk > 4000) { lastTalk = Date.now(); say(pick(arr)); } };

    // ------------------------------------------------ hareket ilkelleri (iptal edilebilir)
    let gen = 0; const ABORT = {};
    const live = my => { if (my !== gen) throw ABORT; };
    const sleepMs = async (my, ms) => { const end = Date.now() + ms; while (Date.now() < end) { live(my); await wait(Math.min(120, end - Date.now())); } };
    function anim(my, dur, step) {
      return new Promise((res, rej) => {
        const t0 = performance.now();
        const f = now => { if (my !== gen) return rej(ABORT); const t = Math.min(1, (now - t0) / dur); step(t); if (t < 1) requestAnimationFrame(f); else res(); };
        requestAnimationFrame(f);
      });
    }
    const clampFloor = (x, y) => [Math.max(24, Math.min(W - 24, x)), Math.max(FY0 + 4, Math.min(FY1, y))];
    async function hopDown(my) {
      if (!cat.lift && !cat.inside) return;
      const out = cat.inside; cat.inside = null; cat.onWall = false; sortDepth();
      const l0 = cat.lift, ps0 = cat.perchScale || 1, y0 = cat.y, y1 = out ? Math.max(FY0 + 4, Math.min(FY1, out.y + 14)) : cat.y;
      setLook({ pose: 'zipla', expr: 'cok_mutlu' });
      await anim(my, 420, t => { cat.lift = l0 * (1 - t) - Math.sin(t * Math.PI) * 18; cat.perchScale = ps0 + (1 - ps0) * t; cat.y = y0 + (y1 - y0) * t; placeCat(); });
      cat.lift = 0; cat.perchScale = 1; placeCat(); sortDepth();
    }
    async function walkTo(my, x, y, run) {
      await hopDown(my);
      [x, y] = clampFloor(x, y);
      const dx = x - cat.x, dy = y - cat.y, dist = Math.hypot(dx, dy);
      if (dist < 3) return;
      if (Math.abs(dx) > 2) cat.face = dx > 0 ? 1 : -1;
      setLook({ expr: run ? 'cok_mutlu' : 'mutlu' }); setAnim(run ? 'pr-run' : 'pr-walk');
      const x0 = cat.x, y0 = cat.y, speed = run ? 160 : 82;
      await anim(my, dist / speed * 1000, t => { cat.x = x0 + dx * t; cat.y = y0 + dy * t; placeCat(); sortDepth(); });
      setAnim('');
    }
    async function jumpUp(my, lift, scale) {
      setLook({ pose: 'zipla', expr: 'cok_mutlu' });
      const l0 = cat.lift, s0 = cat.perchScale || 1;
      await anim(my, 480, t => { cat.lift = l0 + (lift - l0) * t - Math.sin(t * Math.PI) * 26; cat.perchScale = s0 + ((scale || 1) - s0) * t; placeCat(); });
      cat.lift = lift; placeCat();
    }
    const spotOf = (p, u) => ({ x: p.x + (p.flip ? -1 : 1) * (u.dx || 0) * depth(p.y), y: p.y + (u.dy || 0) });

    // ------------------------------------------------ eşya kullanma
    async function useItem(my, p, fromUser) {
      const u = p.def.use; if (!u) return;
      if (fromUser) io.api('POST', '/room/play', { key: p.key }).then(v => { if (v && v.pet) { pet = v.pet; renderStats(); } }).catch(() => {});
      const sayU = (pr = .7) => maybeSay(u.say, fromUser ? 1 : pr);
      const dur = () => rand(u.dur ? u.dur[0] : 4, u.dur ? u.dur[1] : 6) * 1000;
      const k = u.kind;
      if (k === 'perch') {
        const s = spotOf(p, u);
        await walkTo(my, s.x + 18 * (cat.x < s.x ? -1 : 1), p.y + 2);
        cat.face = s.x > cat.x ? 1 : -1;
        const x0 = cat.x; cat.y = p.y + 0.6;
        const target = u.dy * depth(p.y);
        setLook({ pose: 'zipla', expr: 'cok_mutlu' });
        await anim(my, 520, t => { cat.x = x0 + (s.x - x0) * t; cat.lift = target * t - Math.sin(t * Math.PI) * 30; placeCat(); });
        cat.lift = target; cat.x = s.x; placeCat(); sortDepth();
        setLook(u.look); setAnim(u.anim || ''); sayU();
        await sleepMs(my, dur()); setAnim('');
      } else if (k === 'inside') {
        const s = spotOf(p, { dx: u.dx, dy: 14 });
        await walkTo(my, s.x, s.y);
        cat.inside = p; const y0 = cat.y, l1 = u.dy * depth(p.y);
        setLook({ pose: 'zipla', expr: 'cok_mutlu' });
        await anim(my, 460, t => { cat.y = y0 + (p.y - y0) * t; cat.lift = l1 * t - Math.sin(t * Math.PI) * 24; placeCat(); if (t > .5) sortDepth(); });
        cat.y = p.y; cat.lift = l1; placeCat(); sortDepth();
        setLook(u.look); setAnim(u.anim || ''); sayU(u.sleep ? .4 : .7);
        await sleepMs(my, dur()); setAnim('');
      } else if (k === 'beside' || k === 'eat') {
        const s = spotOf(p, u);
        await walkTo(my, s.x, s.y);
        if (u.face !== undefined) cat.face = u.face === 0 ? cat.face : (p.flip ? -u.face : u.face); else cat.face = p.x > cat.x ? 1 : -1;
        placeCat();
        const look = k === 'eat' && pet.hunger < 30 && !fromUser ? { expr: 'ac', effect: 'unlem' } : u.look;
        setLook(look); setAnim(look === u.look ? (u.anim || '') : ''); placeCat();
        if (look !== u.look) maybeSay(LINES.ac, 1); else sayU();
        if (u.paw) { await sleepMs(my, 1800); setLook({ ...u.look, pose: 'selam' }); await sleepMs(my, 1400); setLook(u.look); }
        await sleepMs(my, dur()); setAnim('');
      } else if (k === 'look') {
        const x = p.x + rand(-20, 20), y = FY0 + rand(8, 30);
        await walkTo(my, x, y);
        setLook(u.look); sayU(); await sleepMs(my, dur());
      } else if (k === 'wallperch') {
        await walkTo(my, p.x + rand(-30, 30), FY0 + 8);
        cat.face = p.x > cat.x ? 1 : -1;
        const x0 = cat.x, fy = cat.y, tx = p.x + (u.dx || 0), lift = (p.y - 2) - fy;
        setLook({ pose: 'zipla', expr: 'cok_mutlu' }); cat.onWall = true; sortDepth();
        await anim(my, 620, t => { cat.x = x0 + (tx - x0) * t; cat.lift = lift * t - Math.sin(t * Math.PI) * 30; cat.perchScale = 1 - .12 * t; placeCat(); });
        cat.x = tx; cat.lift = lift; cat.perchScale = .88; cat.onWall = true; placeCat(); sortDepth();
        setLook(u.look); sayU(); await sleepMs(my, dur());
      } else if (k === 'roll') {
        for (let i = 0; i < 3; i++) {
          await walkTo(my, p.x - 20 * (cat.x < p.x ? 1 : -1), p.y + 2, i > 0);
          cat.face = p.x > cat.x ? 1 : -1; setLook({ pose: 'selam', expr: 'cok_mutlu' }); placeCat();
          if (i === 0) sayU(1);
          await sleepMs(my, 380);
          const [nx, ny] = clampFloor(p.x + cat.face * rand(60, 120), p.y + rand(-40, 40));
          const x0 = p.x, y0 = p.y; p.g.classList.add('rolling');
          await anim(my, 700, t => { const e = 1 - Math.pow(1 - t, 3); p.x = x0 + (nx - x0) * e; p.y = y0 + (ny - y0) * e; p.g.setAttribute('transform', itemTransform(p)); });
          p.g.classList.remove('rolling'); sortDepth();
        }
        setLook({ expr: 'cok_mutlu', effect: 'parilti' }); await sleepMs(my, 1600);
      } else if (k === 'chase') {
        sayU(1);
        for (let i = 0; i < 4; i++) {
          const [nx, ny] = clampFloor(rand(40, 360), rand(FY0 + 10, FY1));
          const x0 = p.x, y0 = p.y; p.flip = nx > x0;
          await anim(my, 600, t => { p.x = x0 + (nx - x0) * t; p.y = y0 + (ny - y0) * t; p.g.setAttribute('transform', itemTransform(p)); });
          sortDepth();
          await walkTo(my, p.x - 18 * (p.x > cat.x ? 1 : -1), p.y + 1, true);
        }
        cat.face = p.x > cat.x ? 1 : -1; setLook({ pose: 'zipla', expr: 'cok_mutlu', effect: 'parilti' }); placeCat(); say('Yakaladım!'); await sleepMs(my, 1800);
      } else if (k === 'laser') {
        const dot = el('circle', { r: 3.4, fill: '#FF3B3B', class: 'pr-dot' }); gFx.appendChild(dot);
        sayU(1);
        try {
          for (let i = 0; i < 5; i++) {
            const [nx, ny] = clampFloor(rand(40, 360), rand(FY0 + 10, FY1));
            dot.setAttribute('cx', nx); dot.setAttribute('cy', ny);
            await sleepMs(my, 250);
            await walkTo(my, nx, ny + 2, true);
            setLook({ pose: 'zipla', expr: 'saskin', effect: 'unlem' }); await sleepMs(my, 400);
          }
        } finally { dot.remove(); }
        setLook({ expr: 'saskin', effect: 'soru' }); say('Nereye kayboldu?'); await sleepMs(my, 2000);
      } else if (k === 'tunnel') {
        const ends = [p.x - 70 * depth(p.y), p.x + 70 * depth(p.y)];
        const near = Math.abs(cat.x - ends[0]) < Math.abs(cat.x - ends[1]) ? 0 : 1;
        await walkTo(my, ends[near], p.y + 1);
        cat.face = near === 0 ? 1 : -1; placeCat(); sayU(1);
        cat.hidden = true; placeCat(); await sleepMs(my, 300);
        const x0 = cat.x; await anim(my, 900, t => { cat.x = x0 + (ends[1 - near] - x0) * t; placeCat(); });
        cat.hidden = false; setLook({ pose: 'zipla', expr: 'cok_mutlu' }); placeCat();
        await walkTo(my, cat.x + cat.face * 30, cat.y, true);
        setLook({ expr: 'cok_mutlu', effect: 'parilti' }); await sleepMs(my, 1500);
      } else if (k === 'wand') {
        const s = spotOf(p, u); await walkTo(my, s.x, p.y + 4);
        cat.face = p.flip ? 1 : -1; placeCat(); sayU(1);
        for (let i = 0; i < 4; i++) { setLook({ pose: 'zipla', expr: 'cok_mutlu' }); await anim(my, 520, t => { cat.lift = -Math.sin(t * Math.PI) * 34; placeCat(); }); setLook({ pose: 'selam', expr: 'odakli' }); await sleepMs(my, 500); }
      } else if (k === 'lamp') {
        const s = spotOf(p, u); await walkTo(my, s.x, p.y + 4);
        cat.face = p.x > cat.x ? 1 : -1; setLook({ pose: 'selam', expr: 'goz_kirp' }); placeCat(); sayU(1);
        for (let i = 0; i < 3; i++) { await sleepMs(my, 700); p.g.classList.toggle('off'); }
        await sleepMs(my, 900);
      }
      setAnim('');
    }

    // ------------------------------------------------ beyin
    let busy = false, editing = false, selected = null, petCount = 0, petT = 0;
    const usable = () => placed.filter(p => p.def.use);
    const beds = () => placed.filter(p => p.def.use && p.def.use.sleep || ['kutu', 'cadir', 'minder'].includes(p.key));
    async function idle(my) {
      const r = Math.random();
      if (r < .35) { setLook({ pose: 'esne', expr: 'uykulu' }); await sleepMs(my, 1800); }
      else if (r < .6) { setLook({ expr: 'goz_kirp', pose: 'kalp', effect: pet.happiness > 60 ? 'kalpler' : 'yok' }); }
      else setLook({ expr: pick(['mutlu', 'goz_kirp', 'odakli']) });
      await sleepMs(my, rand(2500, 5000));
    }
    async function brain() {
      while (true) {
        const my = gen;
        try {
          if (editing || cmdGen !== -1) { await wait(400); continue; }
          const h = hour();
          if (pet.hunger < 30 && Math.random() < .5) { const b = placed.find(p => p.key === 'mama_kabi'); if (b) await useItem(my, b); else { setLook({ expr: 'ac', effect: 'unlem' }); maybeSay(LINES.ac, 1); await sleepMs(my, 4000); } }
          else if ((pet.energy < 25 || h < 7) && Math.random() < .6) { const b = pick(beds()); if (b) await useItem(my, b); else { setLook({ expr: 'uyuyor', effect: 'zzz' }); await sleepMs(my, 10000); } }
          else {
            const r = Math.random();
            if (r < .42 && usable().length) await useItem(my, pick(usable()));
            else if (r < .72) { await walkTo(my, rand(30, 370), rand(FY0 + 6, FY1)); setLook({ expr: 'mutlu' }); await sleepMs(my, rand(600, 1600)); }
            else {
              if (Math.random() < .55) maybeSay(pet.happiness < 30 ? LINES.kuskun : pet.energy < 30 ? LINES.uykulu : Math.random() < .4 ? LINES.mutlu : facts().concat(LINES.rastgele), 1);
              await idle(my);
            }
          }
        } catch (e) { if (e !== ABORT) console.error(e); }
        await wait(300);
      }
    }
    function facts() {
      const f = [], F = st.facts || {};
      if (F.stepsMe > 0) f.push(`{ME}, bugün ${F.stepsMe.toLocaleString('tr-TR')} adım atmışsın! Ben 12 adım attım.`);
      if (F.stepsPartner > 0) f.push(`{PARTNER} bugün ${F.stepsPartner.toLocaleString('tr-TR')} adım atmış, haberin olsun.`);
      if (F.film) f.push('En son {FILM} izlemişsiniz. Ben uyumuştum ama güzeldi.');
      if (F.days) f.push(`${F.days} gündür sevgilisiniz! Ben de ailenin bir parçasıyım.`);
      return f;
    }
    // kullanıcı bir şey yaptırınca: mevcut işi kes, yenisini yap
    let cmdGen = -1;
    function command(fn) {
      gen++; const my = gen; cmdGen = my; setAnim('');
      Promise.resolve().then(() => fn(my)).catch(e => { if (e !== ABORT) console.error(e); }).finally(() => { if (cmdGen === my) cmdGen = -1; });
    }

    // ------------------------------------------------ dokunma
    function hit(ev) { let n = ev.target; while (n && n !== sv) { if (n === cat.node) return { cat: true }; if (n.dataset && n.dataset.key) return { item: placed.find(p => p.key === n.dataset.key) }; n = n.parentNode; } return {}; }
    let drag = null;
    sv.addEventListener('pointerdown', ev => {
      const h = hit(ev), pt = toSvg(ev);
      if (editing) {
        if (h.item) { select(h.item.key); drag = { p: h.item, ox: pt.x - h.item.x, oy: pt.y - h.item.y, moved: false }; sv.setPointerCapture(ev.pointerId); ev.preventDefault(); }
        else select(null);
        return;
      }
      if (h.cat) { petCat(); return; }
      if (h.item && h.item.def.use) { native({ type: 'sound', name: 'tap' }); command(my => useItem(my, h.item, true)); return; }
      if (pt.y > WALL) { maybeSay(LINES.git, .5); command(async my => { await walkTo(my, pt.x, pt.y); setLook({ expr: 'mutlu' }); await sleepMs(my, 1500); }); }
    });
    sv.addEventListener('pointermove', ev => {
      if (!drag) return;
      const pt = toSvg(ev), p = drag.p; drag.moved = true;
      let x = pt.x - drag.ox, y = pt.y - drag.oy;
      const half = Math.min(p.def.w / 2, 60);
      x = Math.max(half * .5, Math.min(W - half * .5, x));
      y = p.def.place === 'wall' ? Math.max(p.def.h / 2 - 10, Math.min(WALL - p.def.h / 2 + 10, y)) : Math.max(FY0 - 6, Math.min(FY1 + 6, y));
      p.x = x; p.y = y; p.g.setAttribute('transform', itemTransform(p)); if (p.front) p.front.setAttribute('transform', itemTransform(p));
      if (p.back) p.back.setAttribute('transform', `translate(${r1(p.x)} ${r1(p.y)}) scale(${p.flip ? -1 : 1} 1)`);
      sortDepth();
    });
    sv.addEventListener('pointerup', () => { if (drag && drag.moved) saveLayout(); drag = null; });
    function petCat() {
      native({ type: 'sound', name: 'pop' });
      clearTimeout(petT); petCount++; petT = setTimeout(() => { petCount = 0; }, 4000);
      command(async my => {
        setLook({ expr: petCount > 4 ? 'saskin' : 'asik', effect: 'kalpler', pose: petCount % 2 ? 'kalp' : 'otur' }); setAnim('pr-purr');
        hearts(); say(pick(petCount > 4 ? LINES.sevCok : LINES.sev));
        await sleepMs(my, 2600); setAnim('');
      });
      if (petCount === 1) io.api('POST', '/pet/pet').then(v => { pet = v; renderStats(); native({ type: 'changed' }); }).catch(() => {});
    }
    function hearts() {
      const sc = depth(cat.y);
      for (let i = 0; i < 5; i++) {
        const g = el('g', { class: 'pr-heart', style: `animation-delay:${i * 90}ms` }, heart(0, 0, 6 + Math.random() * 4, ['#E85A6A', '#F28AA0', '#D9465A'][i % 3]));
        g.setAttribute('transform', `translate(${r1(cat.x + rand(-30, 30) * sc)} ${r1(cat.y + cat.lift - CH * .7 * sc)})`);
        gFx.appendChild(g); setTimeout(() => g.remove(), 1600);
      }
    }

    // ------------------------------------------------ butonlar
    $('acts').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const a = b.dataset.a; native({ type: 'sound', name: 'tap' });
      if (a === 'edit') return setEditing(!editing);
      if (a === 'pet') return petCat();
      if (a === 'feed') {
        command(async my => {
          const bowl = placed.find(p => p.key === 'mama_kabi');
          if (bowl) { bowl.g.classList.add('full'); await walkTo(my, bowl.x, bowl.y - 4, true); cat.face = 1; setLook({ expr: 'cok_mutlu' }); setAnim('pr-nom'); placeCat(); }
          else { setLook({ expr: 'cok_mutlu', prop: 'pizza' }); }
          say(pick(LINES.besle)); await sleepMs(my, 4200); setAnim('');
        });
        io.api('POST', '/pet/feed').then(v => { pet = v; renderStats(); native({ type: 'changed' }); }).catch(e => toast(e.message));
      }
      if (a === 'play') {
        const toys = placed.filter(p => p.def.use && ['roll', 'chase', 'laser', 'wand', 'tunnel'].includes(p.def.use.kind));
        if (toys.length) command(my => useItem(my, pick(toys), false));
        else command(async my => { say(pick(LINES.oyna)); setLook({ pose: 'zipla', expr: 'cok_mutlu', effect: 'konfeti' }); await sleepMs(my, 3000); });
        io.api('POST', '/pet/play').then(v => { pet = v; renderStats(); native({ type: 'changed' }); }).catch(e => toast(e.message));
      }
      if (a === 'sleep') {
        const b2 = beds().sort((p, q) => (q.def.use && q.def.use.sleep ? 1 : 0) - (p.def.use && p.def.use.sleep ? 1 : 0))[0];
        command(async my => {
          if (b2) { await useItem(my, b2); }
          setLook({ expr: 'uyuyor', effect: 'zzz' }); say(pick(LINES.uyu)); await sleepMs(my, 15000);
        });
        io.api('POST', '/pet/sleep').then(v => { pet = v; renderStats(); native({ type: 'changed' }); }).catch(e => toast(e.message));
      }
    });
    function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2600); }

    // ------------------------------------------------ istatistik
    function renderStats() {
      const bar = (t, v, c) => `<div class="st"><div class="row"><b>${t}</b><span class="sp"></span><b>${Math.round(v)}</b></div><div class="bar"><i style="width:${Math.max(2, v)}%;background:${c}"></i></div></div>`;
      $('stats').innerHTML = `<div class="bars">${bar('Tokluk', pet.hunger, '#9A6B43')}${bar('Mutluluk', pet.happiness, '#7B1E3A')}${bar('Enerji', pet.energy, '#4F7A4A')}</div><div class="mood">${pet.mood || ''}</div>`;
      $('pati').innerHTML = `🐾 ${room.pati}`;
      cat.look = ''; // kilo değişmiş olabilir
    }

    // ------------------------------------------------ düzenleme
    function setEditing(on) {
      editing = on; selected = null;
      $('edit').hidden = !on; document.body.classList.toggle('editing', on);
      document.querySelector('[data-a="edit"]').innerHTML = on ? '<i>✔️</i>Bitti' : '<i>✏️</i>Düzenle';
      drawItems(); renderEdit();
      if (on) { command(async my => { await walkTo(my, 380, FY1 - 6); cat.face = -1; setLook({ expr: 'odakli', effect: 'soru' }); say(pick(LINES.duzen)); }); }
      else { gen++; saveLayout(); }
    }
    $('done').onclick = () => setEditing(false);
    function select(key) {
      selected = key;
      document.querySelectorAll('.item').forEach(g => g.classList.toggle('sel', g.dataset.key === key));
      renderSel();
    }
    function renderSel() {
      const bar = $('selbar'), p = placed.find(q => q.key === selected);
      bar.hidden = !p; if (!p) return;
      bar.innerHTML = `<b>${p.def.name}</b><span class="sp"></span>` +
        (p.def.variants.length > 1 ? `<button class="pill" data-s="color"><span class="sw" style="background:${p.def.variants[p.variant]}"></span>Renk</button>` : '') +
        `<button class="pill" data-s="flip">↔︎ Çevir</button><button class="pill" data-s="store">Depoya</button>`;
    }
    $('selbar').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return; const p = placed.find(q => q.key === selected); if (!p) return;
      if (b.dataset.s === 'flip') p.flip = !p.flip;
      if (b.dataset.s === 'color') p.variant = (p.variant + 1) % p.def.variants.length;
      if (b.dataset.s === 'store') { placed = placed.filter(q => q !== p); selected = null; }
      native({ type: 'sound', name: 'tap' });
      drawItems(); renderSel(); renderEdit(); saveLayout();
    });
    function thumb(def, v = 0) {
      const pad = 6, w = Math.min(def.w, 170) + pad * 2, h = def.h + pad * 2;
      const vb = def.place === 'wall' ? `${-w / 2} ${-h / 2} ${w} ${h}` : `${-w / 2} ${-def.h - pad} ${w} ${h}`;
      return `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${def.backdrop ? def.backdrop(v, ctx) : ''}${def.draw(v, ctx)}${def.front ? def.front(v, ctx) : ''}</svg>`;
    }
    function renderEdit() {
      if (!editing) return;
      const own = ownedKeys(), inRoom = new Set(placed.map(p => p.key));
      const store = ITEMS.filter(i => own.has(i.key) && !inRoom.has(i.key));
      $('store').innerHTML = store.length ? store.map(i => `<button class="card small" data-put="${i.key}">${thumb(i)}<b>${i.name}</b><span class="tag ok">Koy</span></button>`).join('') : '<span class="muted">Bütün eşyalar odada.</span>';
      const theme = (list, kind, cur) => Object.entries(list).map(([k, t]) => {
        const key = (kind === 'wall' ? 'duvar_' : 'zemin_') + k, ownd = own.has(key);
        const prev = kind === 'wall' ? `<svg viewBox="0 0 ${W} ${WALL}" preserveAspectRatio="xMidYMid slice">${t.draw()}</svg>` : `<svg viewBox="0 ${WALL} ${W} ${H - WALL}" preserveAspectRatio="xMidYMid slice">${t.draw()}</svg>`;
        return `<button class="card theme ${cur === k ? 'cur' : ''}" data-theme="${key}">${prev}<b>${t.name}</b><span class="tag ${ownd ? 'ok' : ''}">${cur === k ? 'Seçili' : ownd ? 'Seç' : t.price + ' pati'}</span></button>`;
      }).join('');
      $('walls').innerHTML = theme(WALLS, 'wall', (room.style && room.style.wall) || 'yesil');
      $('floors').innerHTML = theme(FLOORS, 'floor', (room.style && room.style.floor) || 'parke');
    }
    $('edit').addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.put) {
        const def = BY[b.dataset.put];
        placed.push({ key: def.key, def, x: def.def[0], y: def.def[1], flip: false, variant: 0 });
        native({ type: 'sound', name: 'pop' }); drawItems(); select(def.key); renderEdit(); saveLayout();
      }
      if (b.dataset.theme) {
        const key = b.dataset.theme, c = CATALOG.find(x => x.key === key);
        try {
          if (!ownedKeys().has(key)) { if (!confirmBuy(b, c)) return; room = await io.api('POST', '/room/buy', { key }); toast(`${c.name} alındı`); }
          room = await io.api('POST', '/room/style', { [c.theme]: c.value });
          native({ type: 'sound', name: 'chime' }); drawTheme(); renderEdit(); renderShop(); renderStats();
        } catch (e) { toast(e.message); }
      }
    });
    let pendingBuy = null;
    function confirmBuy(btn, c) {
      if (pendingBuy === c.key) { pendingBuy = null; return true; }
      if (room.pati < c.price) { toast(`${c.price - room.pati} pati daha lazım`); return false; }
      pendingBuy = c.key; btn.querySelector('.tag').textContent = 'Emin misin?'; btn.classList.add('ask');
      setTimeout(() => { if (pendingBuy === c.key) { pendingBuy = null; renderShop(); renderEdit(); } }, 3500);
      return false;
    }
    let saveT = 0;
    function saveLayout() {
      clearTimeout(saveT);
      saveT = setTimeout(() => {
        const inRoom = new Map(placed.map(p => [p.key, p]));
        const items = room.items.filter(i => i.owned && BY[i.key]).map(i => { const p = inRoom.get(i.key); return p ? { key: i.key, x: r1(p.x), y: r1(p.y), flip: p.flip ? 1 : 0, variant: p.variant, placed: 1 } : { key: i.key, placed: 0 }; });
        io.api('POST', '/room/layout', { items }).then(r => { room = r; native({ type: 'changed' }); }).catch(e => toast(e.message));
      }, 500);
    }

    // ------------------------------------------------ dükkân
    const CATS = [['hepsi', 'Hepsi'], ['mobilya', 'Mobilya'], ['yuva', 'Yuva'], ['oyuncak', 'Oyuncak'], ['mama', 'Mama'], ['bitki', 'Bitki'], ['duvar', 'Duvar']];
    let shopCat = 'hepsi';
    $('chips').innerHTML = CATS.map(([k, t]) => `<button data-c="${k}" class="${k === shopCat ? 'on' : ''}">${t}</button>`).join('');
    $('chips').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; shopCat = b.dataset.c; document.querySelectorAll('#chips button').forEach(x => x.classList.toggle('on', x === b)); renderShop(); });
    function renderShop() {
      const own = ownedKeys();
      const list = ITEMS.filter(i => shopCat === 'hepsi' || i.cat === shopCat).sort((a, b) => (own.has(a.key) - own.has(b.key)) || a.price - b.price);
      $('shop').innerHTML = list.map(i => {
        const o = own.has(i.key);
        return `<button class="card ${o ? 'owned' : ''}" data-buy="${i.key}">${thumb(i)}<b>${i.name}</b><span class="tag ${o ? 'ok' : ''}">${o ? 'Sende' : i.price + ' pati'}</span></button>`;
      }).join('');
      $('earn').textContent = 'Pati kazan: ' + (room.earn || '');
    }
    $('shop').addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const key = b.dataset.buy, def = BY[key];
      if (ownedKeys().has(key)) {
        const p = placed.find(q => q.key === key);
        if (p && p.def.use) { window.scrollTo({ top: 0, behavior: 'smooth' }); command(my => useItem(my, p, true)); }
        else if (!p) { setEditing(true); }
        return;
      }
      if (!confirmBuy(b, def)) return;
      try {
        room = await io.api('POST', '/room/buy', { key });
        native({ type: 'sound', name: 'chime' }); native({ type: 'changed' });
        placed.push({ key, def, x: def.def[0], y: def.def[1], flip: false, variant: 0 });
        drawItems(); renderShop(); renderStats(); renderEdit();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        const p = placed.find(q => q.key === key);
        command(async my => { say(pick(LINES.yeni)); setLook({ expr: 'saskin', effect: 'unlem' }); await sleepMs(my, 1200); if (p.def.use) await useItem(my, p); });
      } catch (e) { toast(e.message); }
    });

    // ------------------------------------------------ başla
    buildLayout(); renderStats(); renderShop();
    setLook({ expr: 'cok_mutlu', pose: 'selam' }); placeCat(); sortDepth();
    const h = hour();
    setTimeout(() => say(pick(pet.hunger < 30 ? LINES.ac : pet.energy < 25 ? LINES.uykulu : h >= 6 && h < 12 ? LINES.sabah : h < 18 ? LINES.ogle : h < 23 ? LINES.aksam : LINES.gece)), 500);
    setTimeout(brain, 3200);
    window.addEventListener('resize', () => bubbleOn && placeBubble());
    window.PetRoomDebug = { cat, placed, useItem: k => command(my => useItem(my, placed.find(p => p.key === k), true)), setEditing };
  }

  // ================================================================ SAYFA
  const CSS = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;background:#F6F1E7;color:#2A1F1D;font-family:Poppins,ui-rounded,-apple-system,system-ui,sans-serif;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#app{padding:0 14px 40px}
.scene{position:relative;border-radius:24px;overflow:hidden;box-shadow:0 1px 0 #E3DCCD;touch-action:manipulation}
.scene svg{display:block;width:100%;height:auto}
body.editing .scene svg{touch-action:none}
.bubble{position:absolute;transform:translate(-50%,-100%) scale(.6);opacity:0;transition:opacity .2s,transform .2s;background:#fff;border:2px solid #2A1F1D;border-radius:16px;padding:7px 11px;font-size:13px;font-weight:700;line-height:1.25;max-width:210px;text-align:center;pointer-events:none;z-index:3}
.bubble:after{content:'';position:absolute;left:50%;bottom:-8px;width:12px;height:12px;background:#fff;border-right:2px solid #2A1F1D;border-bottom:2px solid #2A1F1D;transform:translateX(-50%) rotate(45deg)}
.bubble.on{opacity:1;transform:translate(-50%,calc(-100% - 10px)) scale(1)}
.pati{background:#EFE3CC;color:#8A5A3B;font-weight:800;font-size:13px;border-radius:99px;padding:5px 11px}
.toast{position:absolute;left:50%;top:10px;transform:translate(-50%,-60px);background:#2A1F1D;color:#fff;font-weight:700;font-size:13px;border-radius:99px;padding:8px 14px;transition:transform .25s;white-space:nowrap;z-index:4}
.toast.on{transform:translate(-50%,0)}
.edithint{position:absolute;left:10px;bottom:10px;background:rgba(42,31,29,.82);color:#fff;font-size:11px;font-weight:700;border-radius:99px;padding:5px 10px;display:none}
body.editing .edithint{display:block}
.acts{display:flex;gap:6px;margin:12px 0 4px}
.acts button{flex:1;border:1.5px solid #2A1F1D;background:#fff;border-radius:16px;padding:7px 2px 6px;font-family:inherit;font-weight:700;font-size:11px;line-height:1.1;color:#2A1F1D;display:flex;flex-direction:column;align-items:center;gap:3px}
.acts button i{font-style:normal;font-size:18px}
.acts button:active{transform:scale(.95)}
.acts button.dark{background:#2A1F1D;color:#fff}
.stats{margin:10px 0 4px}.bars{display:flex;gap:10px}.st{flex:1;font-size:11px}
.row{display:flex;align-items:center;gap:6px}.sp{flex:1}
.bar{height:8px;border-radius:9px;background:#EFE3CC;overflow:hidden;margin-top:3px}.bar i{display:block;height:100%;border-radius:9px;transition:width .5s}
.mood{color:#7B1E3A;font-weight:800;font-size:13px;margin-top:6px}
.panel{background:#fff;border-radius:20px;padding:12px;margin-top:12px}
.panel b{font-size:15px}
.muted{color:#8C8073;font-size:11px}.small{margin:10px 2px 0}
.sub{font-size:12px;font-weight:800;margin:12px 0 6px;color:#5A4A40}
.chips{display:flex;gap:6px;overflow-x:auto;margin:10px -12px 10px;padding:0 12px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.chips button{border:1.5px solid #E3DCCD;background:#fff;border-radius:99px;padding:6px 12px;font-family:inherit;font-weight:700;font-size:12px;color:#2A1F1D;white-space:nowrap}
.chips button.on{background:#2A1F1D;color:#fff;border-color:#2A1F1D}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.strip{display:flex;gap:8px;overflow-x:auto;margin:0 -12px;padding:2px 12px 4px;scrollbar-width:none}.strip::-webkit-scrollbar{display:none}
.card{border:1.5px solid #E3DCCD;background:#FBF8F1;border-radius:16px;padding:6px 4px 7px;display:flex;flex-direction:column;align-items:center;gap:2px;font-family:inherit;color:#2A1F1D;min-width:0}
.strip .card{width:96px;flex:none}
.card svg{width:100%;height:58px;display:block}
.card.theme svg{height:46px;border-radius:10px}
.card b{font-size:11px!important;line-height:1.15;text-align:center;min-height:25px;display:flex;align-items:center}
.card .tag{font-size:10.5px;font-weight:800;color:#8A5A3B;background:#EFE3CC;border-radius:99px;padding:2px 8px}
.card .tag.ok{color:#2F5A2C;background:#DCE8D6}
.card.owned{border-color:#9CB98A}.card.cur{border:2px solid #4F7A4A}
.card.ask{border:2px solid #7B1E3A}.card.ask .tag{background:#7B1E3A;color:#fff}
.card:active{transform:scale(.96)}
.pill{border:1.5px solid #2A1F1D;background:#fff;border-radius:99px;padding:6px 11px;font-family:inherit;font-weight:700;font-size:12px;color:#2A1F1D;display:inline-flex;align-items:center;gap:5px}
.pill.dark{background:#2A1F1D;color:#fff}
.sw{width:12px;height:12px;border-radius:50%;display:inline-block;border:1px solid rgba(0,0,0,.2)}
.selbar[hidden]{display:none}.selbar{display:flex;align-items:center;gap:6px;margin-top:10px;background:#F6F1E7;border-radius:14px;padding:8px;flex-wrap:wrap}
.err{padding:40px 10px;text-align:center;font-weight:700}
.item.editing{cursor:grab}
.item.editing:not(.front){filter:drop-shadow(0 0 1.5px rgba(123,30,58,.55))}
.item.sel:not(.front){filter:drop-shadow(0 0 2px #7B1E3A) drop-shadow(0 0 4px #7B1E3A)}
.item.off .pr-glow{opacity:0}
.item .pr-food{opacity:.25}.item.full .pr-food{opacity:1}
.pr-dot{filter:drop-shadow(0 0 3px #FF3B3B)}
[class^=pr-],[class*=" pr-"]{transform-box:fill-box}
.pr-swing{transform-origin:50% 0;animation:prSwing 2.6s ease-in-out infinite}
.pr-sway{transform-origin:50% 100%;animation:prSway 4s ease-in-out infinite}
.pr-fish1{animation:prFish 7s ease-in-out infinite}.pr-fish2{animation:prFish 9s ease-in-out infinite reverse}
.pr-bub{animation:prBub 2.6s ease-in infinite}.pr-d1{animation-delay:1.1s}.pr-d2{animation-delay:.7s}
.pr-bird{animation:prBird 9s linear infinite}.pr-cloud{animation:prCloud 14s ease-in-out infinite}
.pr-flick{animation:prFlick 3s steps(1) infinite}.pr-beam{animation:prBeam 2s ease-in-out infinite}
.pr-spin2{transform-origin:50% 50%;animation:prSpin 1.6s linear infinite}
.pr-notes{animation:prNote 2.2s ease-out infinite}
.pr-water{animation:prWater .8s linear infinite}
.pr-tw{animation:prTw 2.4s ease-in-out infinite}
.pr-glow{transition:opacity .2s;animation:prGlow 4s ease-in-out infinite}
.pr-rock{transform-origin:50% 0;animation:prRock 3.2s ease-in-out infinite}
.rolling .pr-ball{transform-origin:50% 50%;animation:prSpin .35s linear infinite}
.pr-heart{animation:prHeart 1.5s ease-out forwards}
.pc-anim{transform-box:fill-box;transform-origin:50% 100%}
.pc-anim.pr-walk{animation:prWalk .34s ease-in-out infinite}
.pc-anim.pr-run{animation:prWalk .2s ease-in-out infinite}
.pc-anim.pr-scratch{animation:prScratch .22s ease-in-out infinite}
.pc-anim.pr-knead{animation:prKnead .6s ease-in-out infinite}
.pc-anim.pr-nom{animation:prNom .5s ease-in-out infinite}
.pc-anim.pr-dance{animation:prDance .8s ease-in-out infinite}
.pc-anim.pr-spin{transform-origin:50% 60%;animation:prWhirl 1.2s ease-in-out infinite}
.pc-anim.pr-wiggle{animation:prWiggle .5s ease-in-out infinite}
.pc-anim.pr-purr{animation:prPurr .18s linear infinite}
.pc-anim.pr-rockcat{animation:prRockCat 3.2s ease-in-out infinite;transform-origin:50% -40%}
@keyframes prSwing{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
@keyframes prSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes prFish{0%{transform:translateX(-22px) scaleX(1)}45%{transform:translateX(22px) scaleX(1)}50%{transform:translateX(22px) scaleX(-1)}95%{transform:translateX(-22px) scaleX(-1)}100%{transform:translateX(-22px) scaleX(1)}}
@keyframes prBub{0%{transform:translateY(0);opacity:.9}100%{transform:translateY(-40px);opacity:0}}
@keyframes prBird{0%{transform:translate(-60px,10px)}50%{transform:translate(0,-6px)}100%{transform:translate(60px,4px)}}
@keyframes prCloud{0%,100%{transform:translateX(0)}50%{transform:translateX(22px)}}
@keyframes prFlick{0%,100%{opacity:1}33%{opacity:.85}66%{opacity:.95}}
@keyframes prBeam{0%,100%{opacity:.14}50%{opacity:.24}}
@keyframes prSpin{to{transform:rotate(360deg)}}
@keyframes prNote{0%{transform:translate(0,0);opacity:0}20%{opacity:1}100%{transform:translate(8px,-18px);opacity:0}}
@keyframes prWater{to{stroke-dashoffset:-8}}
@keyframes prTw{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes prGlow{0%,100%{opacity:.4}50%{opacity:.55}}
@keyframes prRock{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes prHeart{0%{transform:translateY(0) scale(.4);opacity:0}20%{opacity:1}100%{transform:translateY(-46px) scale(1.1);opacity:0}}
@keyframes prWalk{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-5px) rotate(2deg)}}
@keyframes prScratch{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-3px) scaleY(1.03)}}
@keyframes prKnead{0%,100%{transform:scale(1,1)}50%{transform:scale(1.03,.97)}}
@keyframes prNom{0%,100%{transform:rotate(0) translateY(0)}50%{transform:rotate(3deg) translateY(3px)}}
@keyframes prDance{0%,100%{transform:rotate(-7deg) translateY(0)}25%{transform:translateY(-6px)}50%{transform:rotate(7deg) translateY(0)}75%{transform:translateY(-6px)}}
@keyframes prWhirl{0%{transform:rotate(0)}50%{transform:rotate(-14deg) scale(1.05)}100%{transform:rotate(0)}}
@keyframes prWiggle{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
@keyframes prPurr{0%,100%{transform:translateX(0)}50%{transform:translateX(.8px)}}
@keyframes prRockCat{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@media (prefers-reduced-motion:reduce){.pr-bird,.pr-cloud,.pr-fish1,.pr-fish2{animation:none}}
`;
  function page(catsJs, selfJs) {
    const safe = js => js.replace(/<\/script/gi, '<\\/script');
    catsJs = safe(catsJs); selfJs = safe(selfJs);
    return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Oda</title><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;800&display=swap" rel="stylesheet"><style>${CSS}</style></head><body><div id="app"><p class="err">Oda hazırlanıyor…</p></div><script>${catsJs}</script><script>${selfJs}</script><script>PetRoom.boot()</script></body></html>`;
  }

  return { W, H, ITEMS: ITEMS.map(i => ({ key: i.key, name: i.name, price: i.price, cat: i.cat, place: i.place })), CATALOG, FREE, WALLS: Object.keys(WALLS), FLOORS: Object.keys(FLOORS), LINES, boot, mount, page, CSS };
});
