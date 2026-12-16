// Yasya maskot kedileri: katmanlı SVG çizim motoru
// Node:   const Cats = require('./yasya-cats.js'); Cats.render({...})
// Tarayıcı: script etiketiyle yükle -> window.YasyaCats
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YasyaCats = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  // ---------------------------------------------------------------- KÜRKLER
  const FURS = {
    sarman:     { ad: 'Sarman',      fur: '#EFA35A', stripe: '#C9772F', belly: '#FBD9B0', ear: '#F7B8B0', pattern: 'tabby',  eye: 'kehribar' },
    tekir:      { ad: 'Tekir',       fur: '#A89C8A', stripe: '#5F564A', belly: '#E3DACB', ear: '#E9B1AE', pattern: 'tabby',  eye: 'yesil' },
    smokin:     { ad: 'Smokin',      fur: '#2B2B30', belly: '#FFFFFF', paw: '#FFFFFF',    ear: '#E9A3A8', pattern: 'tuxedo', eye: 'sariyesil' },
    kara:       { ad: 'Kara',        fur: '#232327', belly: '#34343B', ear: '#C98A90',    pattern: 'solid',  eye: 'bakir' },
    pamuk:      { ad: 'Pamuk',       fur: '#FBFAF7', belly: '#FFFFFF', ear: '#F4B5BA',    pattern: 'solid',  eye: 'mavi', outline: true },
    duman:      { ad: 'Duman',       fur: '#8F9AA8', belly: '#AEB8C4', ear: '#D9A9AE',    pattern: 'solid',  eye: 'bakir' },
    calico:     { ad: 'Üç renkli',    fur: '#FFF6EC', p1: '#E8913A', p2: '#2F2F33', belly: '#FFFFFF', ear: '#F2B0B0', pattern: 'calico', eye: 'ela', outline: true },
    kaplumbaga: { ad: 'Kaplumbağa',  fur: '#2E2A2B', p1: '#C9732F', p2: '#8A4B22', belly: '#3A3436', ear: '#D59A9A', pattern: 'tortie', eye: 'bakir' },
    siyam:      { ad: 'Siyam',       fur: '#F2E6D3', point: '#5B4436', belly: '#FAF3E8', ear: '#5B4436', pattern: 'point', eye: 'mavi' },
    van:        { ad: 'Van',         fur: '#FFFDF8', p1: '#D98A45', belly: '#FFFFFF', ear: '#F4B5BA', pattern: 'van', eye: 'heterokrom', outline: true },
  };

  // ---------------------------------------------------------------- GÖZLER
  const EYES = {
    kehribar:   { ad: 'Kehribar', c: ['#D98A00', '#D98A00'] },
    yesil:      { ad: 'Yeşil', c: ['#5FA84A', '#5FA84A'] },
    sariyesil:  { ad: 'Sarı yeşil', c: ['#A9C23A', '#A9C23A'] },
    mavi:       { ad: 'Mavi', c: ['#4E9AD6', '#4E9AD6'] },
    ela:        { ad: 'Ela', c: ['#8B7A3A', '#8B7A3A'] },
    bakir:      { ad: 'Bakır', c: ['#C8692A', '#C8692A'] },
    gri:        { ad: 'Gri', c: ['#8A97A3', '#8A97A3'] },
    heterokrom: { ad: 'Heterokrom', c: ['#4E9AD6', '#D9A400'] },
  };

  // ---------------------------------------------------------------- KIYAFETLER
  // shape: top = üst gövde, full = tüm gövde, apron = önlük
  const OUTFITS = {
    yok:            { ad: 'Yok' },
    film_kapusonlu: { ad: 'Film kapüşonlu',  c: '#E8B830', d: '#B88A12', pat: 'film',    shape: 'top', hood: true },
    misir_kazak:    { ad: 'Mısırlı kazak',   c: '#B9A6E8', d: '#8C77C9', pat: 'popcorn', shape: 'top' },
    cizgili:        { ad: 'Çizgili tişört',  c: '#F7F7F2', d: '#2F4A7A', pat: 'stripes', shape: 'top' },
    kalpli:         { ad: 'Kalpli kazak',    c: '#F3E4D8', d: '#D9465A', pat: 'hearts',  shape: 'top' },
    pijama:         { ad: 'Pijama',          c: '#BFD8F2', d: '#6E8FC2', pat: 'moon',    shape: 'full' },
    yagmurluk:      { ad: 'Yağmurluk',       c: '#F2C230', d: '#C9971A', pat: 'buttons', shape: 'full', hood: true },
    forma:          { ad: 'Forma',           c: '#3E9A5A', d: '#FFFFFF', pat: 'number',  shape: 'top' },
    onluk:          { ad: 'Aşçı önlüğü',     c: '#FFFFFF', d: '#D9D4CC', pat: 'apron',   shape: 'apron', noSleeve: true },
    cubbe:          { ad: 'Mezuniyet cübbesi', c: '#1F2230', d: '#E8B830', pat: 'gown',  shape: 'full' },
    yilbasi:        { ad: 'Yılbaşı kazağı',  c: '#C8323C', d: '#FFFFFF', pat: 'snow',    shape: 'top' },
    tulum:          { ad: 'Kot tulum',       c: '#5C86C4', d: '#3D649E', pat: 'overall', shape: 'apron', noSleeve: true },
    hirka:          { ad: 'Örgü hırka',      c: '#9CB98A', d: '#6F8F5E', pat: 'cardigan', shape: 'top' },
    gelinlik:       { ad: 'Gelinlik',        c: '#FFF9F0', d: '#D8C3A3', pat: 'lace',    shape: 'full' },
    damatlik:       { ad: 'Damatlık',        c: '#26262E', d: '#FFFFFF', pat: 'tux',     shape: 'top' },
  };

  const HATS = {
    yok: 'Yok', bere: 'Örgü bere', yonetmen: 'Yönetmen beresi', kep: 'Kep', mezuniyet: 'Mezuniyet kepi',
    parti: 'Parti şapkası', tac: 'Taç', asci: 'Aşçı şapkası', noel: 'Noel şapkası', cicek: 'Çiçek tacı',
    gece: 'Gece başlığı', kulaklik: 'Kulaklık', duvak: 'Gelin duvağı',
  };
  const FACES = { yok: 'Yok', gozluk: 'Gözlük', gunes: 'Güneş gözlüğü', uc_boyut: '3D gözlük' };
  const NECKS = { yok: 'Yok', papyon: 'Papyon', atki: 'Atkı', kolye: 'Kalp kolye', tasma: 'Çıngıraklı tasma', kravat: 'Kravat' };
  const PROPS = {
    yok: 'Yok', misir: 'Patlamış mısır', kitap: 'Kitap', laptop: 'Laptop', kahve: 'Kahve', pizza: 'Pizza',
    mama: 'Mama kabı', telefon: 'Telefon', kalp: 'Kalp', klaket: 'Klaket', kumanda: 'Kumanda',
    balon: 'Balon', karne: 'Sınav kağıdı', kutu: 'Hediye kutusu', mendil: 'Mendil',
  };
  const EXPRS = {
    mutlu: 'Mutlu', cok_mutlu: 'Çok mutlu', uykulu: 'Uykulu', uyuyor: 'Uyuyor', saskin: 'Şaşkın', asik: 'Aşık',
    kizgin: 'Kızgın', uzgun: 'Üzgün', agliyor: 'Ağlıyor', goz_kirp: 'Göz kırpıyor', odakli: 'Odaklı',
    yorgun: 'Yorgun', ac: 'Aç',
  };
  // Pozlar: kolların duruşu (ana sayfada hareketli)
  const POSES = { otur: 'Oturuyor', selam: 'El sallıyor', kucak: 'Sarılmak istiyor', kalp: 'Kalp yapıyor', esne: 'Gerinip esniyor', zipla: 'Zıplıyor' };
  const EFFECTS = {
    yok: 'Yok', zzz: 'Zzz', kalpler: 'Kalpler', konfeti: 'Konfeti', notalar: 'Notalar', ter: 'Ter damlası',
    ampul: 'Ampul', soru: 'Soru işareti', unlem: 'Ünlem', parilti: 'Parıltı', kar: 'Kar',
  };

  // ---------------------------------------------------------------- DURUMLAR
  const SCENES = {
    normal:        { ad: 'Normal' },
    film_gecesi:   { ad: 'Film gecesi',     prop: 'misir', face: 'uc_boyut', expr: 'cok_mutlu' },
    film_agladi:   { ad: 'Film ağlattı',    prop: 'mendil', expr: 'agliyor' },
    film_secimi:   { ad: 'Ne izlesek?',     prop: 'kumanda', expr: 'odakli', effect: 'soru' },
    cekim:         { ad: 'Yönetmen',        hat: 'yonetmen', prop: 'klaket', expr: 'goz_kirp' },
    ders:          { ad: 'Ders çalışıyor',  prop: 'kitap', face: 'gozluk', expr: 'odakli' },
    final_haftasi: { ad: 'Final haftası',   prop: 'laptop', face: 'gozluk', expr: 'yorgun', effect: 'ter' },
    fikir:         { ad: 'Aklına geldi',    prop: 'kitap', expr: 'saskin', effect: 'ampul' },
    sinav_bitti:   { ad: 'Sınav bitti',     hat: 'mezuniyet', prop: 'karne', expr: 'cok_mutlu', effect: 'konfeti' },
    mezuniyet:     { ad: 'Mezuniyet',       outfit: 'cubbe', hat: 'mezuniyet', expr: 'cok_mutlu', effect: 'parilti' },
    kahve_molasi:  { ad: 'Kahve molası',    prop: 'kahve', expr: 'mutlu' },
    uyku:          { ad: 'Uyuyor',          outfit: 'pijama', hat: 'gece', expr: 'uyuyor', effect: 'zzz' },
    uyaniyor:      { ad: 'Yeni uyandı',     outfit: 'pijama', hat: 'gece', expr: 'uykulu', prop: 'kahve' },
    ac:            { ad: 'Acıktı',          prop: 'mama', expr: 'ac', effect: 'unlem' },
    yemek:         { ad: 'Yemek yiyor',     prop: 'pizza', expr: 'cok_mutlu' },
    asci:          { ad: 'Mutfakta',        outfit: 'onluk', hat: 'asci', expr: 'goz_kirp', effect: 'parilti' },
    ozledim:       { ad: 'Özledim',         pose: 'kucak', expr: 'asik', effect: 'kalpler' },
    mesaj:         { ad: 'Mesaj atıyor',    prop: 'telefon', expr: 'mutlu', effect: 'kalpler' },
    kutlama:       { ad: 'Kutlama',         hat: 'parti', prop: 'balon', pose: 'zipla', expr: 'cok_mutlu', effect: 'konfeti' },
    dogum_gunu:    { ad: 'Doğum günü',      hat: 'parti', prop: 'kutu', expr: 'cok_mutlu', effect: 'konfeti' },
    muzik:         { ad: 'Müzik dinliyor',  hat: 'kulaklik', expr: 'goz_kirp', effect: 'notalar' },
    kizgin:        { ad: 'Kızgın',          expr: 'kizgin' },
    kuskun:        { ad: 'Küskün',          expr: 'uzgun' },
    saskin:        { ad: 'Şaşkın',          expr: 'saskin', effect: 'unlem' },
    yilbasi:       { ad: 'Yılbaşı',         outfit: 'yilbasi', hat: 'noel', prop: 'kutu', expr: 'cok_mutlu', effect: 'kar' },
    kral:          { ad: 'Yarışı önde',     hat: 'tac', pose: 'selam', expr: 'goz_kirp', effect: 'parilti' },
    bahar:         { ad: 'Bahar',           hat: 'cicek', expr: 'mutlu', effect: 'parilti' },
    yagmur:        { ad: 'Yağmurlu gün',    outfit: 'yagmurluk', expr: 'uzgun' },
  };

  const DEFAULTS = {
    yasin: { fur: 'sarman', eyes: 'kehribar',  outfit: 'film_kapusonlu', hat: 'yok', face: 'yok', neck: 'yok', pose: 'otur' },
    asya:  { fur: 'smokin', eyes: 'sariyesil', outfit: 'misir_kazak',    hat: 'yok', face: 'yok', neck: 'yok', pose: 'otur' },
  };

  // ---------------------------------------------------------------- SEVİYELER
  const LEVELS = [
    { key: 'yavru',  ad: 'Yavru',  min: 0,   fat: 0 },
    { key: 'tosun',  ad: 'Tosun',  min: 25,  fat: 0.25 },
    { key: 'tombik', ad: 'Tombik', min: 75,  fat: 0.5 },
    { key: 'top',    ad: 'Top',    min: 150, fat: 0.75 },
    { key: 'somun',  ad: 'Somun',  min: 250, fat: 1 },
  ];
  function fatFromFilms(n) {
    n = Math.max(0, n | 0);
    for (let i = LEVELS.length - 1; i >= 0; i--) {
      if (n >= LEVELS[i].min) {
        const nx = LEVELS[i + 1];
        if (!nx) return { level: LEVELS[i].key, ad: LEVELS[i].ad, fat: 1, next: null };
        const t = (n - LEVELS[i].min) / (nx.min - LEVELS[i].min);
        return { level: LEVELS[i].key, ad: LEVELS[i].ad, fat: LEVELS[i].fat + t * (nx.fat - LEVELS[i].fat), next: { level: nx.key, kalan: nx.min - n } };
      }
    }
  }

  // ---------------------------------------------------------------- YARDIMCILAR
  const r1 = n => Math.round(n * 10) / 10;
  const lum = hex => { const v = parseInt(hex.slice(1), 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; };
  const heart = (x, y, s, fill, extra = '') =>
    `<path d="M${r1(x)} ${r1(y + s * 0.35)} C${r1(x)} ${r1(y - s * 0.15)} ${r1(x - s)} ${r1(y - s * 0.25)} ${r1(x - s)} ${r1(y + s * 0.2)} C${r1(x - s)} ${r1(y + s * 0.6)} ${r1(x - s * 0.3)} ${r1(y + s * 0.8)} ${r1(x)} ${r1(y + s * 1.1)} C${r1(x + s * 0.3)} ${r1(y + s * 0.8)} ${r1(x + s)} ${r1(y + s * 0.6)} ${r1(x + s)} ${r1(y + s * 0.2)} C${r1(x + s)} ${r1(y - s * 0.25)} ${r1(x)} ${r1(y - s * 0.15)} ${r1(x)} ${r1(y + s * 0.35)} Z" fill="${fill}" ${extra}/>`;
  const star4 = (x, y, s, fill) =>
    `<path d="M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s} Z" fill="${fill}"/>`;
  const HOLD = new Set(['misir', 'kitap', 'laptop', 'kahve', 'pizza', 'telefon', 'kalp', 'klaket', 'kumanda', 'karne', 'kutu', 'mendil']);

  // ---------------------------------------------------------------- ÇİZİM
  function render(opts = {}) {
    const o = Object.assign({ fur: 'sarman', eyes: null, outfit: 'yok', hat: 'yok', face: 'yok', neck: 'yok', prop: 'yok', expr: 'mutlu', effect: 'yok', fat: 0, bg: null, pose: 'otur', anim: false, uid: 'k' }, opts);
    if (!(o.pose in POSES)) o.pose = 'otur';
    if (o.pose === 'esne' && o.expr === 'mutlu') o.expr = 'uykulu';
    const F = FURS[o.fur] || FURS.sarman;
    const E = EYES[o.eyes || F.eye] || EYES.kehribar;
    const O = OUTFITS[o.outfit] || OUTFITS.yok;
    const f = Math.min(1, Math.max(0, +o.fat || 0));
    const dark = lum(F.fur) < 0.4;
    const ink = dark ? '#ECECF0' : '#4A3530';
    const st = F.outline ? ' stroke="#E2DACD" stroke-width="1.6"' : '';
    const pawC = F.paw || (F.pattern === 'point' ? F.point : F.fur);

    const cy = 150, by = 40 + f * 20, bx = 46 + f * 34, hy = cy - by - 14, hr = 46 + f * 8, hry = 40 + f * 4;
    const hT = hy - hry, ey = hy + 2, my = hy + 20, nY = hy + hry - 3;
    const floorY = cy + by + 14;
    const holding = HOLD.has(o.prop);
    const pose = holding ? 'otur' : o.pose;
    const U = o.uid;   // aynı sayfada iki kedi olunca id çakışmasın
    const sleeve = O.c && !O.noSleeve ? O.c : F.fur;

    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -30 270 280">`;
    // hacim: üstten ışık, alttan gölge (düz "boya" görüntüsü yerine)
    s += `<defs><radialGradient id="${U}hl" cx="38%" cy="28%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></radialGradient></defs>`;
    if (o.anim) s += animStyle(pose);
    s += `<g class="cat">`;
    if (o.bg) s += `<rect x="-20" y="-30" width="270" height="280" rx="36" fill="${o.bg}"/>`;
    s += `<ellipse cx="110" cy="${r1(floorY + 6)}" rx="${r1(bx + 12)}" ry="6" fill="rgba(0,0,0,.08)"/>`;

    // kuyruk
    s += `<g class="tail">`;
    const tx = 110 + bx;
    const tailC = F.pattern === 'point' ? F.point : F.pattern === 'van' ? F.p1 : F.pattern === 'calico' ? F.p2 : F.fur;
    const tailD = `M${r1(tx - 8)} ${cy + 20} Q${r1(tx + 40)} ${cy} ${r1(tx + 26)} ${cy - 44}`;
    if (F.outline && tailC === F.fur) s += `<path d="${tailD}" fill="none" stroke="#E2DACD" stroke-width="16" stroke-linecap="round"/>`;
    s += `<path d="${tailD}" fill="none" stroke="${tailC}" stroke-width="13" stroke-linecap="round"/>`;
    if (F.pattern === 'tabby' || F.pattern === 'van') {
      const sc = F.pattern === 'van' ? '#B86E30' : F.stripe;
      s += `<path d="M${r1(tx + 28)} ${cy - 8} l10 -4 M${r1(tx + 31)} ${cy - 24} l10 -2" stroke="${sc}" stroke-width="4" stroke-linecap="round"/>`;
    }
    if (F.pattern === 'tuxedo') s += `<circle cx="${r1(tx + 26)}" cy="${cy - 44}" r="6.5" fill="#fff"/>`;
    s += `</g>`;

    if (o.hat === 'duvak') {
      // tül: başın ve gövdenin arkasından iner (yarı saydam, kenarında ince dantel)
      const v = `M${r1(110 - hr * .55)} ${r1(hT + 6)} Q${r1(110 - hr - 34)} ${r1(hy + 10)} ${r1(110 - hr - 26)} ${r1(cy + by - 6)} Q110 ${r1(cy + by + 6)} ${r1(110 + hr + 26)} ${r1(cy + by - 6)} Q${r1(110 + hr + 34)} ${r1(hy + 10)} ${r1(110 + hr * .55)} ${r1(hT + 6)} Z`;
      s += `<path d="${v}" fill="#FFFFFF" opacity=".55"/><path d="${v}" fill="none" stroke="#EFE6D8" stroke-width="1.6" stroke-dasharray="2 3" opacity=".9"/>`;
    }
    // gövde
    s += `<ellipse cx="110" cy="${cy + 18}" rx="${r1(bx)}" ry="${r1(by)}" fill="${F.fur}"${st}/>`;
    // gövde deseni (alt kısım)
    if (F.pattern === 'tabby') {
      s += `<path d="M${r1(110 - bx + 8)} ${cy + 22} q10 4 14 14 M${r1(110 - bx + 6)} ${cy + 38} q10 2 13 12 M${r1(110 + bx - 8)} ${cy + 22} q-10 4 -14 14 M${r1(110 + bx - 6)} ${cy + 38} q-10 2 -13 12" fill="none" stroke="${F.stripe}" stroke-width="4" stroke-linecap="round"/>`;
    }
    if (F.pattern === 'calico') {
      s += `<ellipse cx="${r1(110 - bx * 0.6)}" cy="${cy + 34}" rx="${r1(bx * 0.32)}" ry="${r1(by * 0.38)}" fill="${F.p1}"/><ellipse cx="${r1(110 + bx * 0.55)}" cy="${cy + 40}" rx="${r1(bx * 0.28)}" ry="${r1(by * 0.3)}" fill="${F.p2}"/>`;
    }
    if (F.pattern === 'tortie') {
      s += `<ellipse cx="${r1(110 - bx * 0.55)}" cy="${cy + 36}" rx="${r1(bx * 0.3)}" ry="${r1(by * 0.25)}" fill="${F.p1}"/><ellipse cx="${r1(110 + bx * 0.5)}" cy="${cy + 30}" rx="${r1(bx * 0.22)}" ry="${r1(by * 0.3)}" fill="${F.p2}"/><ellipse cx="${r1(110 + bx * 0.2)}" cy="${cy + 52}" rx="${r1(bx * 0.25)}" ry="${r1(by * 0.15)}" fill="${F.p1}"/>`;
    }
    if (!O.c || O.shape === 'apron') {
      s += `<ellipse cx="110" cy="${cy + 26}" rx="${r1(bx * 0.58)}" ry="${r1(by * 0.66)}" fill="${F.belly}"/>`;
    } else if (F.pattern === 'tuxedo') {
      s += `<ellipse cx="110" cy="${r1(cy + by - 4)}" rx="${r1(bx * 0.45)}" ry="${r1(by * 0.35)}" fill="#fff"/>`;
    }

    // kıyafet
    if (O.c) s += outfit(O, bx, by, cy, f);
    s += `<ellipse cx="110" cy="${cy + 18}" rx="${r1(bx)}" ry="${r1(by)}" fill="url(#${U}hl)"/>`;
    if (O.c && lum(O.c) > 0.85) s += `<ellipse cx="110" cy="${cy + 18}" rx="${r1(bx - .8)}" ry="${r1(by - .8)}" fill="none" stroke="${O.d}" stroke-width="1.6" opacity=".8"/>`;

    // kollar
    // ---- bacaklar ve kollar
    // Oturan kedi: arkada iki kalça + ayak, önde iki ön bacak (kol). Kıyafet yalnız omuz kısmını (kısa kol)
    // ya da tam boy kıyafette bileğe kadar (uzun kol) kaplar; pati ve bacağın geri kalanı hep kürk rengi.
    const hasSleeve = !!(O.c && !O.noSleeve);
    const longSleeve = O.shape === 'full';
    const legC = F.pattern === 'point' ? F.point : F.fur;
    const lerp = (a, b, t) => a + (b - a) * t;
    const limb = (cls, x0, y0, x1, y1, w, pr, frac) => {
      let g = `<g class="${cls}">`;
      if (F.outline) g += `<path d="M${r1(x0)} ${r1(y0)} L${r1(x1)} ${r1(y1)}" stroke="#E2DACD" stroke-width="${r1(w + 3)}" stroke-linecap="round"/>`;
      g += `<path d="M${r1(x0)} ${r1(y0)} L${r1(x1)} ${r1(y1)}" stroke="${legC}" stroke-width="${r1(w)}" stroke-linecap="round"/>`;
      if (F.pattern === 'tabby') {
        for (const t of [.55, .72]) g += `<path d="M${r1(lerp(x0, x1, t) - w * .42)} ${r1(lerp(y0, y1, t))} h${r1(w * .3)} M${r1(lerp(x0, x1, t) + w * .12)} ${r1(lerp(y0, y1, t))} h${r1(w * .3)}" stroke="${F.stripe}" stroke-width="2.6" stroke-linecap="round"/>`;
      }
      if (hasSleeve) {
        const ex = lerp(x0, x1, frac), ey = lerp(y0, y1, frac), cx = lerp(x0, x1, frac - .06), cy2 = lerp(y0, y1, frac - .06);
        g += `<path d="M${r1(x0)} ${r1(y0)} L${r1(ex)} ${r1(ey)}" stroke="${O.c}" stroke-width="${r1(w + 2)}" stroke-linecap="round"/>`;
        g += `<path d="M${r1(cx)} ${r1(cy2)} L${r1(ex)} ${r1(ey)}" stroke="${O.d}" stroke-width="${r1(w + 2)}" stroke-linecap="butt" opacity=".5"/>`;
      }
      // pati + parmak çizgileri
      const ang = Math.atan2(y1 - y0, x1 - x0), ux = Math.cos(ang), uy = Math.sin(ang);
      const px = x1 + ux * pr * .35, py = y1 + uy * pr * .35;
      g += `<circle cx="${r1(px)}" cy="${r1(py)}" r="${r1(pr)}" fill="${pawC}"${st}/>`;
      const nx = -uy, ny = ux;
      for (const k of [-.45, 0, .45]) g += `<path d="M${r1(px + ux * pr * .35 + nx * pr * k)} ${r1(py + uy * pr * .35 + ny * pr * k)} l${r1(ux * pr * .45)} ${r1(uy * pr * .45)}" stroke="rgba(0,0,0,.16)" stroke-width="1.3" stroke-linecap="round"/>`;
      return g + `</g>`;
    };
    const lw = 13 + 5 * f, pr = 9 + 2.5 * f;
    // kalçalar (gövdenin alt yanları) + arka ayaklar
    const thighC = O.c && O.shape === 'full' ? O.c : F.fur;
    for (const side of [-1, 1]) {
      const tx2 = 110 + side * (bx - 9), ty2 = cy + by - 6;
      s += `<ellipse cx="${r1(tx2)}" cy="${r1(ty2)}" rx="${r1(14 + 7 * f)}" ry="${r1(18 + 5 * f)}" fill="${thighC}"${F.outline ? st : ''}/>`;
      s += `<ellipse cx="${r1(tx2)}" cy="${r1(ty2)}" rx="${r1(14 + 7 * f)}" ry="${r1(18 + 5 * f)}" fill="url(#${U}hl)"/>`;
    }
    s += `<ellipse cx="${r1(110 - bx * 0.62)}" cy="${r1(cy + by + 12)}" rx="16" ry="9" fill="${pawC}"${st}/><ellipse cx="${r1(110 + bx * 0.62)}" cy="${r1(cy + by + 12)}" rx="16" ry="9" fill="${pawC}"${st}/>`;
    const frontLeg = side => limb(side < 0 ? 'armL' : 'armR', 110 + side * (17 + 10 * f), cy - 2, 110 + side * (19 + 12 * f), cy + by + 2, lw, pr, longSleeve ? .8 : .4);
    // kaldırılmış kol: omuzdan yukarı-dışarı (ang: dikeyden derece, dışa doğru)
    const armUp = (side, ang, len = 36) => {
      const sx = 110 + side * (bx - 16), sy = cy + 2, a = ang * Math.PI / 180;
      return limb(side < 0 ? 'armL' : 'armR', sx, sy, sx + side * Math.sin(a) * len, sy - Math.cos(a) * len, lw, pr + .5, longSleeve ? .75 : .45);
    };
    let poseFx = '';
    if (!holding) {
      switch (pose) {
        case 'selam': s += frontLeg(-1) + armUp(1, o.armAng ?? 38); break;
        case 'kucak': s += armUp(-1, 58) + armUp(1, 58); break;
        case 'esne': s += armUp(-1, 14, 42) + armUp(1, 14, 42); break;
        case 'zipla': s += armUp(-1, 70, 32) + armUp(1, 70, 32); break;
        case 'kalp':
          // iki pati göğüste birleşir, önünde kalp
          for (const side of [-1, 1]) s += limb(side < 0 ? 'armL' : 'armR', 110 + side * (bx - 16), cy - 2, 110 + side * 18, cy + 12, lw, pr, longSleeve ? .7 : .45);
          poseFx = `<g class="heartfx">${heart(110, cy - 8, 19, '#E24B5A', 'stroke="#B23246" stroke-width="2"')}<path d="M97 ${cy - 2} q0 -8 8 -10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/></g>`;
          break;
        default: s += frontLeg(-1) + frontLeg(1);
      }
    }
    else {
      for (const side of [-1, 1]) s += limb(side < 0 ? 'armL' : 'armR', 110 + side * (bx - 16), cy - 2, 110 + side * 28, cy + 20, lw, 0.01, longSleeve ? .7 : .45);
    }

    // eşya
    if (o.prop !== 'yok') { const pr = prop(o.prop, 110, cy + 18, { bx, floorY, hy, cy }); s += holding ? `<g transform="translate(110 ${cy + 18}) scale(1.32) translate(-110 ${-(cy + 18)})">${pr}</g>` : pr; }
    if (holding) s += `<circle cx="80" cy="${cy + 22}" r="10" fill="${pawC}"${st}/><circle cx="140" cy="${cy + 22}" r="10" fill="${pawC}"${st}/>`;
    s += poseFx;

    s += `<g class="head">`;
    // kapüşon (kafanın arkasında)
    // kapüşon: başın arkasında yumuşak bir kumaş; başın kenarında iç gölge, dışta ince dikiş
    if (O.hood) {
      const hood = `M${r1(110 - hr - 7)} ${r1(hy + 16)} Q${r1(110 - hr - 11)} ${r1(hy - hry - 2)} 110 ${r1(hy - hry - 8)} Q${r1(110 + hr + 11)} ${r1(hy - hry - 2)} ${r1(110 + hr + 7)} ${r1(hy + 16)} Q110 ${r1(hy + hry + 20)} ${r1(110 - hr - 7)} ${r1(hy + 16)} Z`;
      s += `<path d="${hood}" fill="${O.c}"/><path d="${hood}" fill="url(#${U}hl)"/>`;
      s += `<ellipse cx="110" cy="${r1(hy + 1)}" rx="${r1(hr + 3)}" ry="${r1(hry + 3)}" fill="${O.d}" opacity=".45"/>`;
      s += `<path d="${hood}" fill="none" stroke="${O.d}" stroke-width="1.4" stroke-dasharray="3 3" opacity=".7" transform="translate(110 ${r1(hy + 4)}) scale(.94) translate(-110 ${r1(-hy - 4)})"/>`;
    }

    // kulaklar
    const earC = F.pattern === 'point' ? F.point : F.fur;
    const earL = F.pattern === 'calico' ? F.p2 : F.pattern === 'van' ? F.p1 : earC;
    const earR = F.pattern === 'calico' ? F.p1 : F.pattern === 'tortie' ? F.p1 : earC;
    s += `<path d="M${r1(110 - hr * 0.9)} ${r1(hy - 6)} L${r1(110 - hr * 0.78)} ${r1(hy - 56)} L102 ${r1(hy - 34)} Z" fill="${earL}"${st}/>`;
    s += `<path d="M${r1(110 + hr * 0.9)} ${r1(hy - 6)} L${r1(110 + hr * 0.78)} ${r1(hy - 56)} L118 ${r1(hy - 34)} Z" fill="${earR}"${st}/>`;
    s += `<path d="M${r1(110 - hr * 0.74)} ${r1(hy - 14)} L${r1(110 - hr * 0.68)} ${r1(hy - 42)} L96 ${r1(hy - 30)} Z" fill="${F.pattern === 'point' ? '#7A5E4C' : F.ear}"/>`;
    s += `<path d="M${r1(110 + hr * 0.74)} ${r1(hy - 14)} L${r1(110 + hr * 0.68)} ${r1(hy - 42)} L124 ${r1(hy - 30)} Z" fill="${F.pattern === 'point' ? '#7A5E4C' : F.ear}"/>`;

    // kafa
    s += `<ellipse cx="110" cy="${r1(hy)}" rx="${r1(hr)}" ry="${r1(hry)}" fill="${F.fur}"${st}/>`;
    s += headPattern(F, hy, hr, hry);
    s += `<ellipse cx="110" cy="${r1(hy)}" rx="${r1(hr)}" ry="${r1(hry)}" fill="url(#${U}hl)"/>`;

    // yüz
    s += face(o.expr, F, E, ey, my, hy, dark, ink);

    // yüz aksesuarı
    if (o.face !== 'yok') s += faceAcc(o.face, ey);
    // şapka
    if (o.hat !== 'yok') s += hat(o.hat, hT, hr, hy);
    s += `</g>`;
    // boyun
    if (o.neck !== 'yok') s += neckAcc(o.neck, nY, hr);
    // efekt
    if (o.effect !== 'yok') s += effect(o.effect, hy, hT, hr);

    return s + `</g></svg>`;
  }

  // Hareketler: nefes, kuyruk, kafa, göz kırpma ve pozun kendi hareketi (CSS, WebView'de oynar)
  function animStyle(pose) {
    const extra = {
      selam: `.armR{animation:wave 1.1s ease-in-out infinite;transform-origin:15% 85%}@keyframes wave{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(22deg)}}`,
      kucak: `.armL{animation:hugL 2.4s ease-in-out infinite;transform-origin:85% 85%}.armR{animation:hugR 2.4s ease-in-out infinite;transform-origin:15% 85%}@keyframes hugL{0%,100%{transform:rotate(0)}50%{transform:rotate(-12deg)}}@keyframes hugR{0%,100%{transform:rotate(0)}50%{transform:rotate(12deg)}}`,
      kalp: `.heartfx{animation:beat 1.2s ease-in-out infinite;transform-origin:50% 50%}@keyframes beat{0%,100%{transform:scale(1)}15%{transform:scale(1.18)}30%{transform:scale(1)}45%{transform:scale(1.12)}}`,
      esne: `.armL,.armR{animation:stretch 3.2s ease-in-out infinite}.armL{transform-origin:85% 90%}.armR{transform-origin:15% 90%}@keyframes stretch{0%,100%{transform:rotate(0)}50%{transform:rotate(0) translateY(-4px)}}`,
      zipla: `.cat{animation:jump 1.4s cubic-bezier(.3,0,.4,1) infinite!important;transform-origin:50% 100%}@keyframes jump{0%,100%{transform:translateY(0) scale(1,1)}10%{transform:translateY(0) scale(1.06,.93)}40%{transform:translateY(-26px) scale(.97,1.04)}60%{transform:translateY(-26px)}88%{transform:translateY(0) scale(1.05,.95)}}`,
    }[pose] || '';
    return `<style>
.cat{transform-box:fill-box;animation:breathe 3.6s ease-in-out infinite;transform-origin:50% 100%}
.cat *{transform-box:fill-box}
.tail{animation:tail 2.8s ease-in-out infinite;transform-origin:0% 100%}
.head{animation:tilt 7s ease-in-out infinite;transform-origin:50% 95%}
.eyes{animation:blink 5.2s infinite;transform-origin:50% 50%}
.hop .cat{animation:hop .7s cubic-bezier(.3,0,.4,1) 1!important}
@keyframes breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.022)}}
@keyframes tail{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}
@keyframes tilt{0%,62%,100%{transform:rotate(0)}70%,86%{transform:rotate(-5deg)}}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
@keyframes hop{0%{transform:translateY(0)}35%{transform:translateY(-22px) scale(.98,1.03)}70%{transform:translateY(0) scale(1.04,.96)}100%{transform:none}}
${extra}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;
  }

  // Kıyafet: gövde elipsine kırpılır, boy ve desenler kiloyla büyür
  function outfit(O, bx, by, cy, f) {
    let s = '';
    const L = 110 - bx, R = 110 + bx, bcy = cy + 18, top = bcy - by, bottom = bcy + by;
    const id = `yb${Math.round(bx * 10)}_${Math.round(by * 10)}`;
    s += `<defs><clipPath id="${id}"><ellipse cx="110" cy="${r1(bcy)}" rx="${r1(bx)}" ry="${r1(by)}"/></clipPath></defs>`;
    const hem = bcy + by * 0.42;
    let shape = '';
    if (O.shape === 'top') {
      shape += `<path d="M${r1(L - 4)} ${r1(top - 4)} H${r1(R + 4)} V${r1(hem)} Q110 ${r1(hem + 8 + 8 * f)} ${r1(L - 4)} ${r1(hem)} Z" fill="${O.c}"/>`;
      shape += `<path d="M${r1(L - 4)} ${r1(hem)} Q110 ${r1(hem + 8 + 8 * f)} ${r1(R + 4)} ${r1(hem)}" fill="none" stroke="${O.d}" stroke-width="${r1(4 + 2 * f)}" opacity=".7"/>`;
    } else if (O.shape === 'full') {
      shape += `<rect x="${r1(L - 4)}" y="${r1(top - 4)}" width="${r1(2 * bx + 8)}" height="${r1(2 * by + 8)}" fill="${O.c}"/>`;
    }
    if (shape) s += `<g clip-path="url(#${id})">${shape}</g>`;
    if (O.shape === 'apron') {
      s += `<path d="M92 ${r1(cy - by + 8)} L128 ${r1(cy - by + 8)} L${r1(110 + bx * 0.62)} ${r1(cy + by - 2)} Q110 ${r1(cy + by + 8)} ${r1(110 - bx * 0.62)} ${r1(cy + by - 2)} Z" fill="${O.c}" stroke="${O.d}" stroke-width="1.5"/>`;
      s += `<path d="M92 ${r1(cy - by + 8)} L${r1(L + 14)} ${cy} M128 ${r1(cy - by + 8)} L${r1(R - 14)} ${cy}" stroke="${O.d}" stroke-width="5" stroke-linecap="round"/>`;
    }
    // desenler: zayıf kedi ölçülerinde çizilip kıyafetin ortasına ölçeklenir
    const a = 1 + 0.55 * f;
    const mid = O.shape === 'top' ? (top + by * 0.45 + hem) / 2 : O.shape === 'full' ? bcy - 2 : cy + 12 + 10 * f;
    const pat = patternBase(O, cy);
    if (pat) s += `<g clip-path="url(#${id})"><g transform="translate(110 ${r1(mid)}) scale(${r1(a * 100) / 100}) translate(-110 ${-(cy + 12)})">${pat}</g></g>`;
    return s;
  }

  function patternBase(O, cy) {
    let s = '';
    const bx = 46, by = 40, L = 110 - bx - 30, R = 110 + bx + 30;
    const y0 = cy + 12;
    switch (O.pat) {
      case 'film':
        for (let i = -2; i <= 2; i++) s += `<rect x="${104 + i * 18}" y="${cy + 8}" width="11" height="9" rx="2" fill="${O.d}"/>`;
        s += `<rect x="${r1(L + 8)}" y="${cy + 20}" width="${r1(2 * bx + 44)}" height="3" fill="${O.d}"/><rect x="${r1(L + 8)}" y="${cy + 3}" width="${r1(2 * bx + 44)}" height="3" fill="${O.d}"/>`;
        s += `<path d="M102 ${r1(cy - by + 6)} l-3 22 M118 ${r1(cy - by + 6)} l3 22" stroke="#FFF4D0" stroke-width="2.4" stroke-linecap="round"/>`;
        break;
      case 'popcorn':
        for (let i = -2; i <= 2; i++) { const x = 110 + i * 17, y = y0 + (i % 2 ? 6 : 0); s += `<circle cx="${x}" cy="${y}" r="4" fill="#FFF8E6"/><circle cx="${x + 4}" cy="${y - 3}" r="3.2" fill="#FFF8E6"/><circle cx="${x - 3}" cy="${y - 3}" r="3" fill="#FFF8E6"/>`; }
        break;
      case 'stripes':
        for (let k = 0; k < 4; k++) s += `<rect x="${r1(L + 6)}" y="${r1(cy - 10 + k * 9)}" width="${r1(2 * bx + 48)}" height="4" fill="${O.d}" opacity=".9"/>`;
        break;
      case 'hearts':
        for (let i = -2; i <= 2; i++) s += heart(110 + i * 17, y0 - 6 + (i % 2 ? 6 : 0), 5, O.d);
        break;
      case 'moon':
        s += `<path d="M96 ${cy + 4} a10 10 0 1 0 10 14 a8 8 0 1 1 -10 -14 Z" fill="#FFE27A"/>`;
        for (const [dx, dy] of [[-28, 22], [22, 0], [30, 30], [0, 38], [-38, 2]]) s += star4(110 + dx, cy + dy, 4, '#FFFFFF');
        break;
      case 'buttons':
        for (let k = 0; k < 3; k++) s += `<circle cx="110" cy="${cy - 2 + k * 14}" r="3" fill="${O.d}"/>`;
        s += `<path d="M110 ${r1(cy - by + 6)} L110 ${r1(cy + by - 6)}" stroke="${O.d}" stroke-width="1.5"/>`;
        break;
      case 'number':
        s += `<text x="110" y="${cy + 26}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="24" fill="${O.d}">10</text>`;
        s += `<rect x="${r1(L + 6)}" y="${cy - 6}" width="${r1(2 * bx + 48)}" height="3" fill="${O.d}" opacity=".8"/>`;
        break;
      case 'apron':
        s += `<rect x="98" y="${cy + 14}" width="24" height="14" rx="3" fill="none" stroke="${O.d}" stroke-width="1.6"/>`;
        break;
      case 'overall':
        s += `<rect x="98" y="${cy + 6}" width="24" height="16" rx="3" fill="${O.d}"/><circle cx="96" cy="${r1(cy - by + 14)}" r="3" fill="#E8B830"/><circle cx="124" cy="${r1(cy - by + 14)}" r="3" fill="#E8B830"/>`;
        break;
      case 'gown':
        s += `<path d="M96 ${r1(cy - by + 6)} L110 ${cy + 10} L124 ${r1(cy - by + 6)}" fill="none" stroke="${O.d}" stroke-width="5" stroke-linejoin="round"/>`;
        break;
      case 'snow':
        for (let i = -2; i <= 2; i++) { const x = 110 + i * 17, y = y0 + (i % 2 ? 4 : -2); s += `<path d="M${x - 5} ${y} h10 M${x} ${y - 5} v10 M${x - 3.5} ${y - 3.5} l7 7 M${x + 3.5} ${y - 3.5} l-7 7" stroke="${O.d}" stroke-width="1.6" stroke-linecap="round"/>`; }
        s += `<path d="M${r1(L)} ${cy + 24} l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6" fill="none" stroke="${O.d}" stroke-width="2" opacity=".85"/>`;
        break;
      case 'lace':
        // dantel: göğüste kalp yaka çizgisi, belde inci dizisi, etekte fistolar ve çiçek
        s += `<path d="M90 ${r1(cy - by + 10)} Q100 ${r1(cy - by + 2)} 110 ${r1(cy - by + 12)} Q120 ${r1(cy - by + 2)} 130 ${r1(cy - by + 10)}" fill="none" stroke="${O.d}" stroke-width="2"/>`;
        for (let i = -5; i <= 5; i++) s += `<circle cx="${110 + i * 6}" cy="${cy + 6}" r="1.8" fill="#F3EBDD" stroke="${O.d}" stroke-width=".6"/>`;
        for (let i = -4; i <= 4; i++) s += `<path d="M${102 + i * 13 - 6} ${cy + 34} q6.5 8 13 0" fill="none" stroke="${O.d}" stroke-width="1.6"/><circle cx="${102 + i * 13 + .5}" cy="${cy + 38}" r="1.2" fill="${O.d}"/>`;
        for (const [x, y] of [[92, cy + 18], [128, cy + 22], [110, cy + 26], [84, cy - 6], [136, cy - 4]]) s += `<path d="M${x - 3} ${y} q3 -4 6 0 q-3 4 -6 0" fill="none" stroke="${O.d}" stroke-width="1"/>`;
        s += `<circle cx="96" cy="${cy + 8}" r="3.4" fill="#F7D6DE"/><circle cx="91" cy="${cy + 10}" r="3" fill="#F7D6DE"/><circle cx="94" cy="${cy + 13}" r="3" fill="#F7D6DE"/><circle cx="94" cy="${cy + 10}" r="1.6" fill="#E8A9B8"/><ellipse cx="99" cy="${cy + 13}" rx="3.5" ry="1.6" fill="#9CB98A" transform="rotate(30 99 ${cy + 13})"/>`;
        break;
      case 'tux':
        // smokin ceket: beyaz gömlek V'si, saten yakalar, papyon, düğmeler, cep mendili
        s += `<path d="M98 ${r1(cy - by + 2)} L110 ${cy + 20} L122 ${r1(cy - by + 2)} Z" fill="#FFFFFF"/>`;
        s += `<path d="M110 ${r1(cy - by + 14)} V${cy + 16}" stroke="#E6E2DA" stroke-width="1"/>`;
        for (const y of [cy - 18, cy - 8, cy + 2]) s += `<circle cx="110" cy="${y}" r="1.4" fill="#C9C4BA"/>`;
        s += `<path d="M98 ${r1(cy - by + 2)} L110 ${cy + 20} L101 ${cy + 4} L90 ${r1(cy - by + 8)} Z M122 ${r1(cy - by + 2)} L110 ${cy + 20} L119 ${cy + 4} L130 ${r1(cy - by + 8)} Z" fill="#3B3B47"/>`;
        s += `<path d="M110 ${r1(cy - by + 7)} L101 ${r1(cy - by + 2)} L101 ${r1(cy - by + 12)} Z M110 ${r1(cy - by + 7)} L119 ${r1(cy - by + 2)} L119 ${r1(cy - by + 12)} Z" fill="#15151A"/><circle cx="110" cy="${r1(cy - by + 7)}" r="2.2" fill="#15151A"/>`;
        for (const y of [cy + 24, cy + 32]) s += `<circle cx="110" cy="${y}" r="2" fill="#15151A" stroke="#4A4A56" stroke-width=".6"/>`;
        s += `<path d="M124 ${cy + 4} h12 v3 h-12z" fill="#3B3B47"/><path d="M126 ${cy + 4} l3 -5 l2 4 l2 -4 l2 5z" fill="#FFFFFF"/>`;
        break;
      case 'cardigan':
        s += `<path d="M110 ${r1(cy - by + 2)} L110 ${cy + 32}" stroke="${O.d}" stroke-width="2.5"/>`;
        for (let k = 0; k < 3; k++) s += `<circle cx="114" cy="${cy - 2 + k * 12}" r="2.6" fill="#F3E4D8"/>`;
        for (const x of [84, 136]) s += `<path d="M${x} ${cy - 6} l-4 6 l4 6 l-4 6 l4 6" fill="none" stroke="${O.d}" stroke-width="2"/>`;
        break;
    }
    return s;
  }

  function headPattern(F, hy, hr, hry) {
    let s = '';
    switch (F.pattern) {
      case 'tabby':
        s += `<path d="M100 ${r1(hy - 38)} L104 ${r1(hy - 24)} M110 ${r1(hy - 40)} L110 ${r1(hy - 25)} M120 ${r1(hy - 38)} L116 ${r1(hy - 24)}" stroke="${F.stripe}" stroke-width="4" stroke-linecap="round"/>`;
        s += `<path d="M${r1(110 - hr + 2)} ${r1(hy - 4)} l12 3 M${r1(110 - hr + 3)} ${r1(hy + 6)} l11 1 M${r1(110 + hr - 2)} ${r1(hy - 4)} l-12 3 M${r1(110 + hr - 3)} ${r1(hy + 6)} l-11 1" stroke="${F.stripe}" stroke-width="3.5" stroke-linecap="round"/>`;
        s += `<ellipse cx="110" cy="${r1(hy + 22)}" rx="22" ry="13" fill="${F.belly}"/>`;
        break;
      case 'tuxedo':
        s += `<path d="M110 ${r1(hy - 10)} Q118 ${r1(hy + 4)} 134 ${r1(hy + 16)} Q130 ${r1(hy + 38)} 110 ${r1(hy + 39)} Q90 ${r1(hy + 38)} 86 ${r1(hy + 16)} Q102 ${r1(hy + 4)} 110 ${r1(hy - 10)} Z" fill="#FFFFFF"/>`;
        break;
      case 'calico':
        s += `<path d="M${r1(110 - hr + 4)} ${r1(hy - 10)} Q${r1(110 - hr + 12)} ${r1(hy - 38)} 104 ${r1(hy - 38)} Q96 ${r1(hy - 18)} ${r1(110 - hr + 8)} ${r1(hy + 6)} Z" fill="${F.p2}"/>`;
        s += `<path d="M${r1(110 + hr - 4)} ${r1(hy - 8)} Q${r1(110 + hr - 10)} ${r1(hy - 38)} 116 ${r1(hy - 38)} Q124 ${r1(hy - 18)} ${r1(110 + hr - 6)} ${r1(hy + 8)} Z" fill="${F.p1}"/>`;
        break;
      case 'tortie':
        s += `<path d="M${r1(110 - hr + 6)} ${r1(hy - 6)} Q${r1(110 - hr + 14)} ${r1(hy - 34)} 100 ${r1(hy - 36)} Q98 ${r1(hy - 20)} ${r1(110 - hr + 10)} ${r1(hy + 2)} Z" fill="${F.p1}"/>`;
        s += `<ellipse cx="${r1(110 + hr * 0.55)}" cy="${r1(hy + 6)}" rx="10" ry="8" fill="${F.p2}"/><ellipse cx="114" cy="${r1(hy - 26)}" rx="7" ry="5" fill="${F.p1}"/>`;
        break;
      case 'point':
        s += `<ellipse cx="110" cy="${r1(hy + 14)}" rx="26" ry="22" fill="${F.point}" opacity=".85"/>`;
        break;
      case 'van':
        s += `<path d="M${r1(110 - hr * 0.8)} ${r1(hy - 16)} Q${r1(110 - hr * 0.7)} ${r1(hy - 38)} 102 ${r1(hy - 38)} Q100 ${r1(hy - 24)} ${r1(110 - hr * 0.55)} ${r1(hy - 10)} Z" fill="${F.p1}"/>`;
        s += `<path d="M${r1(110 + hr * 0.8)} ${r1(hy - 16)} Q${r1(110 + hr * 0.7)} ${r1(hy - 38)} 118 ${r1(hy - 38)} Q120 ${r1(hy - 24)} ${r1(110 + hr * 0.55)} ${r1(hy - 10)} Z" fill="${F.p1}"/>`;
        break;
      case 'solid':
        if (F.belly !== F.fur) s += `<ellipse cx="110" cy="${r1(hy + 22)}" rx="20" ry="12" fill="${F.belly}" opacity=".7"/>`;
        break;
    }
    return s;
  }

  function face(expr, F, E, ey, my, hy, dark, ink) {
    let s = '';
    const lid = F.pattern === 'point' ? F.point : F.fur;
    const openEye = (x, c, big) => {
      const rx = big ? 11 : 9, ry = big ? 12 : 10, ir = big ? 6 : 6.5, pr = big ? 2.2 : 3.2;
      return `<ellipse cx="${x}" cy="${r1(ey)}" rx="${rx}" ry="${ry}" fill="#fff"/><circle cx="${x + 1}" cy="${r1(ey + 1)}" r="${ir}" fill="${c}"/><circle cx="${x + 1}" cy="${r1(ey + 2)}" r="${pr}" fill="#222"/><circle cx="${x + 3}" cy="${r1(ey - 2)}" r="1.8" fill="#fff"/>`;
    };
    const arcUp = x => `<path d="M${x - 8} ${r1(ey + 3)} Q${x} ${r1(ey - 8)} ${x + 8} ${r1(ey + 3)}" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
    const arcDown = x => `<path d="M${x - 8} ${r1(ey - 1)} Q${x} ${r1(ey + 7)} ${x + 8} ${r1(ey - 1)}" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
    const lidHalf = (x, frac) => `<path d="M${x - 10} ${r1(ey + 1 - 10 * (1 - frac * 2))} L${x - 10} ${r1(ey - 12)} L${x + 10} ${r1(ey - 12)} L${x + 10} ${r1(ey + 1 - 10 * (1 - frac * 2))} Z" fill="${lid}"/><path d="M${x - 9} ${r1(ey + 1 - 10 * (1 - frac * 2))} L${x + 9} ${r1(ey + 1 - 10 * (1 - frac * 2))}" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`;
    const L = 92, R = 128, [cL, cR] = E.c;
    const blush = (a, big) => `<ellipse cx="80" cy="${r1(hy + 18)}" rx="${big ? 10 : 8}" ry="${big ? 5.5 : 4.5}" fill="#F5A5A0" opacity="${a}"/><ellipse cx="140" cy="${r1(hy + 18)}" rx="${big ? 10 : 8}" ry="${big ? 5.5 : 4.5}" fill="#F5A5A0" opacity="${a}"/>`;
    const browC = dark ? '#ECECF0' : '#5A3A2A';
    const brows = (kind) => kind === 'angry'
      ? `<path d="M82 ${r1(ey - 15)} L100 ${r1(ey - 9)} M138 ${r1(ey - 15)} L120 ${r1(ey - 9)}" stroke="${browC}" stroke-width="3.2" stroke-linecap="round"/>`
      : `<path d="M83 ${r1(ey - 10)} L99 ${r1(ey - 15)} M137 ${r1(ey - 10)} L121 ${r1(ey - 15)}" stroke="${browC}" stroke-width="2.6" stroke-linecap="round"/>`;

    // gözler (açık gözler kırpılabilsin diye grupta)
    s += `<g class="eyes">`;
    switch (expr) {
      case 'cok_mutlu': s += arcUp(L) + arcUp(R); break;
      case 'uyuyor': s += arcDown(L) + arcDown(R); break;
      case 'uykulu': s += openEye(L, cL) + openEye(R, cR) + lidHalf(L, 0.55) + lidHalf(R, 0.55); break;
      case 'yorgun': s += openEye(L, cL) + openEye(R, cR) + lidHalf(L, 0.4) + lidHalf(R, 0.4) +
        `<path d="M${L - 7} ${r1(ey + 12)} Q${L} ${r1(ey + 16)} ${L + 7} ${r1(ey + 12)} M${R - 7} ${r1(ey + 12)} Q${R} ${r1(ey + 16)} ${R + 7} ${r1(ey + 12)}" fill="none" stroke="#8A6F9E" stroke-width="2" opacity=".7"/>`; break;
      case 'odakli': s += openEye(L, cL) + openEye(R, cR) + lidHalf(L, 0.3) + lidHalf(R, 0.3); break;
      case 'saskin': s += openEye(L, cL, true) + openEye(R, cR, true); break;
      case 'asik': s += heart(L, ey - 8, 9, '#E24B5A') + heart(R, ey - 8, 9, '#E24B5A'); break;
      case 'goz_kirp': s += openEye(L, cL) + arcUp(R); break;
      case 'kizgin': s += openEye(L, cL) + openEye(R, cR) + brows('angry'); break;
      case 'uzgun': case 'agliyor': s += openEye(L, cL) + openEye(R, cR) + brows('sad'); break;
      case 'ac': s += openEye(L, cL, true) + openEye(R, cR, true); break;
      default: s += openEye(L, cL) + openEye(R, cR);
    }
    if (expr === 'agliyor') s += `<path d="M${L - 2} ${r1(ey + 10)} q-3 10 0 18 q3 -8 0 -18 Z M${R + 2} ${r1(ey + 10)} q-3 10 0 18 q3 -8 0 -18 Z" fill="#7CC4F2"/><ellipse cx="${L - 4}" cy="${r1(ey + 12)}" rx="5" ry="2.5" fill="#7CC4F2" opacity=".8"/><ellipse cx="${R + 4}" cy="${r1(ey + 12)}" rx="5" ry="2.5" fill="#7CC4F2" opacity=".8"/>`;

    s += `</g>`;
    // yanak
    s += blush(expr === 'asik' || expr === 'cok_mutlu' ? 0.85 : 0.55, expr === 'asik');
    // burun
    s += `<path d="M106 ${r1(hy + 15)} L114 ${r1(hy + 15)} L110 ${r1(hy + 20)} Z" fill="#E07C84"/>`;
    // ağız
    const mouthC = dark && (F.pattern !== 'tuxedo') ? '#ECECF0' : '#6B4A40';
    switch (expr) {
      case 'cok_mutlu': case 'ac':
        s += `<path d="M100 ${r1(my + 1)} Q110 ${r1(my + 14)} 120 ${r1(my + 1)} Z" fill="#9E3B45"/><ellipse cx="110" cy="${r1(my + 7)}" rx="5" ry="3" fill="#F28A9A"/>`;
        if (expr === 'ac') s += `<path d="M118 ${r1(my + 4)} q2 6 0 10 q-3 -4 0 -10 Z" fill="#9FD8F7"/>`;
        break;
      case 'saskin': s += `<ellipse cx="110" cy="${r1(my + 5)}" rx="4" ry="5" fill="#9E3B45"/>`; break;
      case 'kizgin': case 'uzgun': case 'agliyor':
        s += `<path d="M102 ${r1(my + 7)} Q110 ${r1(my + 1)} 118 ${r1(my + 7)}" fill="none" stroke="${mouthC}" stroke-width="1.8" stroke-linecap="round"/>`; break;
      case 'odakli': case 'yorgun': case 'uykulu':
        s += `<path d="M104 ${r1(my + 4)} L116 ${r1(my + 4)}" stroke="${mouthC}" stroke-width="1.8" stroke-linecap="round"/>`; break;
      case 'goz_kirp':
        s += `<path d="M110 ${r1(my)} Q104 ${r1(my + 7)} 99 ${r1(my + 3)} M110 ${r1(my)} Q116 ${r1(my + 7)} 121 ${r1(my + 3)}" fill="none" stroke="${mouthC}" stroke-width="1.6" stroke-linecap="round"/><path d="M112 ${r1(my + 4)} q3 7 7 2 Z" fill="#F28A9A"/>`; break;
      default:
        s += `<path d="M110 ${r1(my)} Q104 ${r1(my + 7)} 99 ${r1(my + 3)} M110 ${r1(my)} Q116 ${r1(my + 7)} 121 ${r1(my + 3)}" fill="none" stroke="${mouthC}" stroke-width="1.6" stroke-linecap="round"/>`;
    }
    if (expr === 'kizgin') s += `<path d="M140 ${r1(hy - 34)} l6 6 M146 ${r1(hy - 34)} l-6 6 M150 ${r1(hy - 26)} l6 6 M156 ${r1(hy - 26)} l-6 6" stroke="#E24B4A" stroke-width="2.4" stroke-linecap="round"/>`;
    // bıyık
    const wh = dark ? '#E9E9EE' : '#8A6A55';
    s += `<path d="M88 ${r1(hy + 18)} L62 ${r1(hy + 14)} M88 ${r1(hy + 22)} L62 ${r1(hy + 24)} M132 ${r1(hy + 18)} L158 ${r1(hy + 14)} M132 ${r1(hy + 22)} L158 ${r1(hy + 24)}" stroke="${wh}" stroke-opacity=".7" stroke-width="1.1"/>`;
    return s;
  }

  function faceAcc(k, ey) {
    switch (k) {
      case 'gozluk':
        return `<circle cx="92" cy="${r1(ey)}" r="13" fill="rgba(255,255,255,.18)" stroke="#3A2A25" stroke-width="2.6"/><circle cx="128" cy="${r1(ey)}" r="13" fill="rgba(255,255,255,.18)" stroke="#3A2A25" stroke-width="2.6"/><path d="M105 ${r1(ey - 1)} Q110 ${r1(ey - 5)} 115 ${r1(ey - 1)} M79 ${r1(ey - 3)} L68 ${r1(ey - 7)} M141 ${r1(ey - 3)} L152 ${r1(ey - 7)}" fill="none" stroke="#3A2A25" stroke-width="2.6"/>`;
      case 'gunes':
        return `<rect x="77" y="${r1(ey - 10)}" width="29" height="20" rx="8" fill="#1E1E24"/><rect x="114" y="${r1(ey - 10)}" width="29" height="20" rx="8" fill="#1E1E24"/><path d="M106 ${r1(ey - 3)} L114 ${r1(ey - 3)} M77 ${r1(ey - 5)} L66 ${r1(ey - 9)} M143 ${r1(ey - 5)} L154 ${r1(ey - 9)}" stroke="#1E1E24" stroke-width="3"/><path d="M82 ${r1(ey - 5)} l8 0 M119 ${r1(ey - 5)} l8 0" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>`;
      case 'uc_boyut':
        return `<rect x="74" y="${r1(ey - 11)}" width="72" height="22" rx="4" fill="#FFFFFF" stroke="#333" stroke-width="1.5"/><rect x="79" y="${r1(ey - 7)}" width="26" height="14" rx="3" fill="#E24B4A" opacity=".88"/><rect x="115" y="${r1(ey - 7)}" width="26" height="14" rx="3" fill="#378ADD" opacity=".88"/><path d="M74 ${r1(ey - 5)} L64 ${r1(ey - 9)} M146 ${r1(ey - 5)} L156 ${r1(ey - 9)}" stroke="#FFFFFF" stroke-width="3"/>`;
    }
    return '';
  }

  function hat(k, hT, hr, hy) {
    const w = hr;
    switch (k) {
      case 'bere':
        return `<path d="M${r1(110 - w * 0.72)} ${r1(hT + 12)} Q110 ${r1(hT - 40)} ${r1(110 + w * 0.72)} ${r1(hT + 12)} Z" fill="#E85A6A"/>` +
          `<path d="M98 ${r1(hT - 10)} l-2 18 M110 ${r1(hT - 13)} l0 20 M122 ${r1(hT - 10)} l2 18" stroke="#C9404F" stroke-width="2" opacity=".6"/>` +
          `<rect x="${r1(110 - w * 0.76)}" y="${r1(hT + 4)}" width="${r1(w * 1.52)}" height="13" rx="6" fill="#C9404F"/><circle cx="110" cy="${r1(hT - 24)}" r="10" fill="#FFF6EC"/>`;
      case 'yonetmen':
        return `<ellipse cx="104" cy="${r1(hT + 4)}" rx="${r1(w * 0.82)}" ry="13" fill="#8E2B3A" transform="rotate(-10 104 ${r1(hT + 4)})"/><rect x="101" y="${r1(hT - 14)}" width="5" height="8" rx="2" fill="#8E2B3A"/>`;
      case 'kep':
        return `<path d="M${r1(110 - w * 0.66)} ${r1(hT + 14)} Q110 ${r1(hT - 40)} ${r1(110 + w * 0.66)} ${r1(hT + 14)} Z" fill="#3A6FD0"/><ellipse cx="110" cy="${r1(hT + 15)}" rx="${r1(w * 0.8)}" ry="7" fill="#2F5BB0"/><circle cx="110" cy="${r1(hT - 15)}" r="3.5" fill="#2F5BB0"/><path d="M110 ${r1(hT - 12)} L110 ${r1(hT + 10)}" stroke="#2F5BB0" stroke-width="1.5"/>`;
      case 'mezuniyet':
        return `<path d="M84 ${r1(hT + 4)} L136 ${r1(hT + 4)} L132 ${r1(hT + 17)} L88 ${r1(hT + 17)} Z" fill="#1F2230"/><path d="M62 ${r1(hT - 2)} L110 ${r1(hT - 16)} L158 ${r1(hT - 2)} L110 ${r1(hT + 10)} Z" fill="#2A2E40"/><circle cx="110" cy="${r1(hT - 3)}" r="3" fill="#E8B830"/><path d="M110 ${r1(hT - 3)} L146 ${r1(hT + 2)} L146 ${r1(hT + 22)}" fill="none" stroke="#E8B830" stroke-width="2.4"/><rect x="142" y="${r1(hT + 20)}" width="8" height="10" rx="2" fill="#E8B830"/>`;
      case 'parti':
        return `<g transform="rotate(12 110 ${r1(hT + 8)})"><path d="M90 ${r1(hT + 10)} L130 ${r1(hT + 10)} L110 ${r1(hT - 44)} Z" fill="#6FC3E8"/><path d="M96 ${r1(hT - 6)} L124 ${r1(hT - 6)} M101 ${r1(hT - 22)} L119 ${r1(hT - 22)}" stroke="#F2C230" stroke-width="5"/><circle cx="110" cy="${r1(hT - 46)}" r="6" fill="#E85A6A"/></g>`;
      case 'tac':
        return `<path d="M84 ${r1(hT + 10)} L84 ${r1(hT - 12)} L96 ${r1(hT - 2)} L110 ${r1(hT - 20)} L124 ${r1(hT - 2)} L136 ${r1(hT - 12)} L136 ${r1(hT + 10)} Z" fill="#F2C230" stroke="#C9971A" stroke-width="1.6" stroke-linejoin="round"/><circle cx="110" cy="${r1(hT + 2)}" r="4" fill="#E24B5A"/><circle cx="95" cy="${r1(hT + 4)}" r="3" fill="#378ADD"/><circle cx="125" cy="${r1(hT + 4)}" r="3" fill="#378ADD"/>`;
      case 'asci':
        return `<circle cx="94" cy="${r1(hT - 14)}" r="15" fill="#fff" stroke="#DDD8CF" stroke-width="1.5"/><circle cx="126" cy="${r1(hT - 14)}" r="15" fill="#fff" stroke="#DDD8CF" stroke-width="1.5"/><circle cx="110" cy="${r1(hT - 24)}" r="17" fill="#fff" stroke="#DDD8CF" stroke-width="1.5"/><rect x="84" y="${r1(hT - 6)}" width="52" height="16" rx="3" fill="#fff" stroke="#DDD8CF" stroke-width="1.5"/>`;
      case 'noel':
        return `<path d="M${r1(110 - w * 0.7)} ${r1(hT + 10)} L${r1(110 + w * 0.68)} ${r1(hT + 10)} Q${r1(110 + w * 0.4)} ${r1(hT - 34)} ${r1(110 + w * 1.12)} ${r1(hT - 16)} Q${r1(110 - w * 0.1)} ${r1(hT - 40)} ${r1(110 - w * 0.7)} ${r1(hT + 10)} Z" fill="#D7333F"/><rect x="${r1(110 - w * 0.78)}" y="${r1(hT + 2)}" width="${r1(w * 1.56)}" height="14" rx="7" fill="#FFFFFF"/><circle cx="${r1(110 + w * 1.12)}" cy="${r1(hT - 14)}" r="8" fill="#FFFFFF"/>`;
      case 'gece':
        return `<path d="M${r1(110 + w * 0.7)} ${r1(hT + 10)} L${r1(110 - w * 0.68)} ${r1(hT + 10)} Q${r1(110 - w * 0.4)} ${r1(hT - 34)} ${r1(110 - w * 1.12)} ${r1(hT - 6)} Q${r1(110 + w * 0.1)} ${r1(hT - 40)} ${r1(110 + w * 0.7)} ${r1(hT + 10)} Z" fill="#6E8FC2"/>` + star4(104, hT - 6, 4, '#FFE27A') + star4(120, hT - 2, 3, '#FFE27A') +
          `<rect x="${r1(110 - w * 0.78)}" y="${r1(hT + 2)}" width="${r1(w * 1.56)}" height="12" rx="6" fill="#4E6FA8"/><circle cx="${r1(110 - w * 1.12)}" cy="${r1(hT - 4)}" r="7" fill="#FFE27A"/>`;
      case 'cicek': {
        let s = '';
        const cols = ['#F49AC1', '#FFFFFF', '#F7D04A', '#B9A6E8', '#F49AC1'];
        for (let i = -2; i <= 2; i++) {
          const x = 110 + i * 15, y = hT + 6 + Math.abs(i) * 4;
          s += `<ellipse cx="${x - 6}" cy="${r1(y + 5)}" rx="5" ry="2.5" fill="#6FA84A" transform="rotate(-25 ${x - 6} ${r1(y + 5)})"/>`;
          for (let p = 0; p < 5; p++) { const a = p * 72 * Math.PI / 180; s += `<circle cx="${r1(x + Math.cos(a) * 5)}" cy="${r1(y + Math.sin(a) * 5)}" r="4" fill="${cols[i + 2]}"/>`; }
          s += `<circle cx="${x}" cy="${r1(y)}" r="3" fill="#F2A900"/>`;
        }
        return s;
      }
      case 'duvak': {
        // inci taç + küçük çiçekler (tül arkada çizildi)
        let t = `<path d="M${r1(110 - w * .62)} ${r1(hT + 12)} Q110 ${r1(hT - 6)} ${r1(110 + w * .62)} ${r1(hT + 12)}" fill="none" stroke="#E8D9B0" stroke-width="3" stroke-linecap="round"/>`;
        for (let i = -4; i <= 4; i++) { const x = 110 + i * w * .14, y = hT + 4 + Math.abs(i) * Math.abs(i) * .55; t += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${i === 0 ? 4.2 : 2.6}" fill="#FFFDF5" stroke="#E2D3AE" stroke-width=".8"/>`; }
        for (const dx of [-22, 22]) t += `<circle cx="${110 + dx}" cy="${r1(hT + 8)}" r="4" fill="#F7D6DE"/><circle cx="${110 + dx}" cy="${r1(hT + 8)}" r="1.8" fill="#E8A9B8"/>`;
        return t;
      }
      case 'kulaklik':
        return `<path d="M${r1(110 - w - 1)} ${r1(hy - 2)} Q110 ${r1(hT - 30)} ${r1(110 + w + 1)} ${r1(hy - 2)}" fill="none" stroke="#3A3D45" stroke-width="7" stroke-linecap="round"/><rect x="${r1(110 - w - 10)}" y="${r1(hy - 14)}" width="16" height="28" rx="7" fill="#E85A6A"/><rect x="${r1(110 + w - 6)}" y="${r1(hy - 14)}" width="16" height="28" rx="7" fill="#E85A6A"/>`;
    }
    return '';
  }

  function neckAcc(k, nY, hr) {
    switch (k) {
      case 'papyon':
        return `<path d="M110 ${r1(nY)} L94 ${r1(nY - 9)} L94 ${r1(nY + 9)} Z M110 ${r1(nY)} L126 ${r1(nY - 9)} L126 ${r1(nY + 9)} Z" fill="#D9465A" stroke="#B23246" stroke-width="1.5" stroke-linejoin="round"/><circle cx="110" cy="${r1(nY)}" r="4.5" fill="#B23246"/>`;
      case 'atki':
        return `<rect x="${r1(110 - hr * 0.74)}" y="${r1(nY - 8)}" width="${r1(hr * 1.48)}" height="16" rx="8" fill="#2F8F6A"/><path d="M${r1(110 - hr * 0.5)} ${r1(nY - 8)} v16 M${r1(110 - hr * 0.2)} ${r1(nY - 8)} v16 M${r1(110 + hr * 0.1)} ${r1(nY - 8)} v16 M${r1(110 + hr * 0.4)} ${r1(nY - 8)} v16" stroke="#F3E4D8" stroke-width="3"/><path d="M118 ${r1(nY)} l-4 34 l15 2 l3 -34 Z" fill="#2F8F6A"/><path d="M115 ${r1(nY + 20)} l15 2 M116 ${r1(nY + 10)} l15 2" stroke="#F3E4D8" stroke-width="3"/>`;
      case 'kolye':
        return `<path d="M${r1(110 - hr * 0.55)} ${r1(nY - 6)} Q110 ${r1(nY + 10)} ${r1(110 + hr * 0.55)} ${r1(nY - 6)}" fill="none" stroke="#E8B830" stroke-width="1.8"/>` + heart(110, nY + 3, 6, '#E24B5A', 'stroke="#B23246" stroke-width="1"');
      case 'tasma':
        return `<rect x="${r1(110 - hr * 0.7)}" y="${r1(nY - 5)}" width="${r1(hr * 1.4)}" height="10" rx="5" fill="#D9465A"/><circle cx="110" cy="${r1(nY + 8)}" r="6" fill="#F2C230" stroke="#C9971A" stroke-width="1.4"/><path d="M106 ${r1(nY + 9)} h8" stroke="#8A6A10" stroke-width="1.4"/>`;
      case 'kravat':
        return `<path d="M104 ${r1(nY - 6)} L116 ${r1(nY - 6)} L113 ${r1(nY + 2)} L107 ${r1(nY + 2)} Z" fill="#23345E"/><path d="M107 ${r1(nY + 2)} L113 ${r1(nY + 2)} L117 ${r1(nY + 34)} L110 ${r1(nY + 42)} L103 ${r1(nY + 34)} Z" fill="#2F4A7A"/><path d="M106 ${r1(nY + 14)} l8 -4 M105 ${r1(nY + 24)} l10 -5" stroke="#E8B830" stroke-width="2"/>`;
    }
    return '';
  }

  function prop(k, px, py, g) {
    switch (k) {
      case 'misir': {
        let s = `<path d="M${px - 24} ${py - 16} L${px + 24} ${py - 16} L${px + 18} ${py + 24} L${px - 18} ${py + 24} Z" fill="#FFFFFF"/>`;
        for (const dx of [-16, 0, 16]) s += `<path d="M${px + dx - 4} ${py - 16} L${px + dx + 4} ${py - 16} L${px + dx * 0.75 + 3} ${py + 24} L${px + dx * 0.75 - 3} ${py + 24} Z" fill="#E0403F"/>`;
        for (const [dx, dy, r] of [[-18, -18, 7], [-7, -24, 8], [6, -22, 8], [17, -18, 7], [0, -30, 6], [-12, -29, 5], [12, -29, 5]]) s += `<circle cx="${px + dx}" cy="${py + dy}" r="${r}" fill="#FFF3C8" stroke="#E8C45A" stroke-width="1.2"/>`;
        return s;
      }
      case 'kitap':
        return `<path d="M${px - 34} ${py - 16} L${px} ${py - 12} L${px + 34} ${py - 16} L${px + 34} ${py + 20} L${px} ${py + 24} L${px - 34} ${py + 20} Z" fill="#B0413E"/>` +
          `<path d="M${px - 31} ${py - 18} L${px} ${py - 13} L${px} ${py + 19} L${px - 31} ${py + 15} Z" fill="#FFFDF5" stroke="#D8CFBF"/><path d="M${px + 31} ${py - 18} L${px} ${py - 13} L${px} ${py + 19} L${px + 31} ${py + 15} Z" fill="#FFFDF5" stroke="#D8CFBF"/>` +
          `<path d="M${px - 26} ${py - 9} l20 3 M${px - 26} ${py - 2} l20 3 M${px - 26} ${py + 5} l20 3 M${px + 26} ${py - 9} l-20 3 M${px + 26} ${py - 2} l-20 3 M${px + 26} ${py + 5} l-20 3" stroke="#C9C0AE" stroke-width="1.4"/>`;
      case 'laptop':
        return `<rect x="${px - 34}" y="${py - 26}" width="68" height="42" rx="5" fill="#C9CDD4"/><rect x="${px - 40}" y="${py + 14}" width="80" height="7" rx="3" fill="#A9AEB7"/>` + heart(px, py - 10, 6, '#E85A6A') +
          `<circle cx="${px - 20}" cy="${py - 16}" r="4" fill="#F2C230"/><rect x="${px + 12}" y="${py}" width="14" height="8" rx="2" fill="#6FC3E8"/>`;
      case 'kahve':
        return `<rect x="${px - 15}" y="${py - 12}" width="30" height="32" rx="5" fill="#FFFFFF" stroke="#D8CFBF" stroke-width="1.5"/><path d="M${px + 15} ${py - 4} q12 0 12 9 q0 9 -12 9" fill="none" stroke="#D8CFBF" stroke-width="4"/><ellipse cx="${px}" cy="${py - 10}" rx="12" ry="3.5" fill="#7A4A2A"/>` +
          heart(px, py + 1, 5, '#E85A6A') +
          `<path d="M${px - 6} ${py - 18} q-4 -6 0 -12 q4 -6 0 -12 M${px + 6} ${py - 18} q-4 -6 0 -12 q4 -6 0 -12" fill="none" stroke="#CFCFCF" stroke-width="2.2" stroke-linecap="round"/>`;
      case 'pizza':
        return `<path d="M${px - 24} ${py - 16} L${px + 24} ${py - 16} L${px} ${py + 26} Z" fill="#F6C552"/><path d="M${px - 26} ${py - 16} Q${px} ${py - 26} ${px + 26} ${py - 16}" fill="none" stroke="#D99A3A" stroke-width="7" stroke-linecap="round"/>` +
          `<circle cx="${px - 8}" cy="${py - 6}" r="4.5" fill="#D2463A"/><circle cx="${px + 9}" cy="${py - 4}" r="4.5" fill="#D2463A"/><circle cx="${px}" cy="${py + 8}" r="4" fill="#D2463A"/>`;
      case 'mama': {
        const y = g.floorY - 4;
        return `<path d="M${px - 30} ${y - 10} L${px + 30} ${y - 10} L${px + 24} ${y + 6} L${px - 24} ${y + 6} Z" fill="#5B8DD6"/><ellipse cx="${px}" cy="${y - 10}" rx="30" ry="5" fill="#3D6DB8"/><path d="M${px - 8} ${y - 2} l5 -3 l6 3 l-6 3 Z M${px + 5} ${y - 2} l3 -3 v6 Z" fill="#FFFFFF" opacity=".9"/>`;
      }
      case 'telefon':
        return `<rect x="${px - 15}" y="${py - 26}" width="30" height="48" rx="6" fill="#2D2F36"/><rect x="${px - 12}" y="${py - 21}" width="24" height="36" rx="3" fill="#BFE3FF"/>` + heart(px, py - 10, 6, '#E85A6A');
      case 'kalp':
        return heart(px, py - 20, 26, '#E24B5A', 'stroke="#B23246" stroke-width="2"') + `<path d="M${px - 14} ${py - 10} q-2 -8 6 -10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>`;
      case 'klaket':
        return `<rect x="${px - 28}" y="${py - 8}" width="56" height="32" rx="3" fill="#2B2B30"/><path d="M${px - 22} ${py + 4} h44 M${px - 22} ${py + 12} h30" stroke="#fff" stroke-width="2" opacity=".7"/>` +
          `<g transform="rotate(-14 ${px - 28} ${py - 8})"><rect x="${px - 28}" y="${py - 20}" width="56" height="11" rx="2" fill="#2B2B30"/><path d="M${px - 20} ${py - 20} l-6 11 M${px - 6} ${py - 20} l-6 11 M${px + 8} ${py - 20} l-6 11 M${px + 22} ${py - 20} l-6 11" stroke="#fff" stroke-width="4"/></g>`;
      case 'kumanda':
        return `<rect x="${px - 9}" y="${py - 24}" width="18" height="46" rx="7" fill="#3A3D45"/><circle cx="${px}" cy="${py - 15}" r="3.5" fill="#E24B4A"/><circle cx="${px - 3.5}" cy="${py - 4}" r="2.2" fill="#B8BCC6"/><circle cx="${px + 3.5}" cy="${py - 4}" r="2.2" fill="#B8BCC6"/><circle cx="${px - 3.5}" cy="${py + 4}" r="2.2" fill="#B8BCC6"/><circle cx="${px + 3.5}" cy="${py + 4}" r="2.2" fill="#B8BCC6"/>`;
      case 'balon': {
        const bx = 110 + g.bx + 22, byy = g.hy - 30, hx = 110 + g.bx - 10, hy2 = g.cy + 32;
        return `<path d="M${r1(hx)} ${hy2} Q${r1(bx - 14)} ${r1((hy2 + byy) / 2)} ${r1(bx)} ${r1(byy + 26)}" fill="none" stroke="#878787" stroke-width="1.4"/><ellipse cx="${r1(bx)}" cy="${r1(byy)}" rx="20" ry="25" fill="#E85A6A"/><path d="M${r1(bx - 4)} ${r1(byy + 25)} l4 5 l4 -5 Z" fill="#C9404F"/><ellipse cx="${r1(bx - 7)}" cy="${r1(byy - 9)}" rx="4" ry="7" fill="#fff" opacity=".45"/>`;
      }
      case 'karne':
        return `<rect x="${px - 23}" y="${py - 28}" width="46" height="54" rx="3" fill="#FFFFFF" stroke="#D8CFBF" stroke-width="1.5"/><path d="M${px - 16} ${py + 8} h32 M${px - 16} ${py + 15} h24" stroke="#C9C0AE" stroke-width="1.6"/>` +
          `<text x="${px}" y="${py + 1}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="20" fill="#D2463A">AA</text><circle cx="${px}" cy="${py - 6}" r="16" fill="none" stroke="#D2463A" stroke-width="2"/>`;
      case 'kutu':
        return `<rect x="${px - 24}" y="${py - 12}" width="48" height="36" rx="3" fill="#E95A8A"/><rect x="${px - 26}" y="${py - 18}" width="52" height="10" rx="2" fill="#D44776"/><rect x="${px - 4}" y="${py - 18}" width="8" height="42" fill="#FFD45A"/>` +
          `<path d="M${px} ${py - 18} q-16 -14 -18 -2 q2 6 18 2 Z M${px} ${py - 18} q16 -14 18 -2 q-2 6 -18 2 Z" fill="#FFD45A"/>`;
      case 'mendil':
        return `<path d="M${px - 20} ${py - 10} Q${px - 8} ${py - 26} ${px + 4} ${py - 14} Q${px + 20} ${py - 22} ${px + 22} ${py - 4} Q${px + 26} ${py + 14} ${px + 8} ${py + 18} Q${px - 10} ${py + 26} ${px - 20} ${py + 10} Q${px - 28} ${py} ${px - 20} ${py - 10} Z" fill="#FFFFFF" stroke="#DCE6EE" stroke-width="1.5"/><path d="M${px - 8} ${py - 4} q6 6 14 2" fill="none" stroke="#DCE6EE" stroke-width="1.5"/>`;
    }
    return '';
  }

  function effect(k, hy, hT, hr) {
    const x0 = 110 + hr + 8, y0 = hT;
    switch (k) {
      case 'zzz':
        return `<text x="${r1(x0)}" y="${r1(y0 + 10)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="20" fill="#6E8FC2">Z</text><text x="${r1(x0 + 16)}" y="${r1(y0 - 6)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="15" fill="#6E8FC2" opacity=".8">z</text><text x="${r1(x0 + 28)}" y="${r1(y0 - 18)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="11" fill="#6E8FC2" opacity=".6">z</text>`;
      case 'kalpler':
        return heart(x0, y0 - 4, 8, '#E24B5A') + heart(x0 + 20, y0 - 22, 6, '#F28A9A') + heart(110 - hr - 12, y0 + 2, 6, '#F28A9A');
      case 'konfeti': {
        let s = ''; const cs = ['#E85A6A', '#F2C230', '#6FC3E8', '#9CB98A', '#B9A6E8'];
        const pts = [[-70, -10], [-52, -28], [-30, -40], [30, -42], [52, -26], [72, -8], [-80, 20], [84, 22], [-60, 6], [64, 4], [0, -50], [-12, -44], [14, -46]];
        pts.forEach(([dx, dy], i) => { const x = 110 + dx, y = hT + dy; s += i % 2 ? `<rect x="${x}" y="${r1(y)}" width="6" height="10" rx="1.5" fill="${cs[i % 5]}" transform="rotate(${i * 37} ${x} ${r1(y)})"/>` : `<circle cx="${x}" cy="${r1(y)}" r="3.5" fill="${cs[i % 5]}"/>`; });
        return s;
      }
      case 'notalar': {
        const note = (x, y, c) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="5" ry="4" fill="${c}" transform="rotate(-20 ${r1(x)} ${r1(y)})"/><path d="M${r1(x + 4)} ${r1(y - 1)} V${r1(y - 22)} q6 2 8 8" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
        return note(x0, y0 + 6, '#7F77DD') + note(x0 + 20, y0 - 14, '#D4537E') + note(110 - hr - 18, y0 + 2, '#1D9E75');
      }
      case 'ter':
        return `<path d="M${r1(110 + hr - 6)} ${r1(hy - 26)} q-7 12 0 16 q7 -4 0 -16 Z" fill="#7CC4F2"/>`;
      case 'ampul':
        return `<circle cx="110" cy="${r1(hT - 30)}" r="13" fill="#FFE27A" stroke="#E8B830" stroke-width="2"/><rect x="104" y="${r1(hT - 19)}" width="12" height="8" rx="2" fill="#B8BCC6"/><path d="M110 ${r1(hT - 52)} v-6 M88 ${r1(hT - 40)} l-5 -4 M132 ${r1(hT - 40)} l5 -4" stroke="#E8B830" stroke-width="2.4" stroke-linecap="round"/>`;
      case 'soru':
        return `<text x="${r1(x0 + 2)}" y="${r1(y0 + 4)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="30" fill="#7F77DD">?</text>`;
      case 'unlem':
        return `<text x="${r1(x0 + 4)}" y="${r1(y0 + 4)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="30" fill="#E24B4A">!</text>`;
      case 'parilti':
        return star4(x0, y0 - 2, 8, '#F2C230') + star4(x0 + 18, y0 + 20, 5, '#F2C230') + star4(110 - hr - 12, y0 + 6, 6, '#F2C230');
      case 'kar': {
        let s = '';
        for (const [dx, dy, r] of [[-72, -6, 5], [-44, -34, 4], [40, -38, 5], [70, -10, 4], [-84, 30, 4], [86, 26, 5], [0, -52, 4]]) {
          const x = 110 + dx, y = hT + dy;
          s += `<path d="M${x - r} ${r1(y)} h${2 * r} M${x} ${r1(y - r)} v${2 * r} M${x - r * 0.7} ${r1(y - r * 0.7)} l${r * 1.4} ${r * 1.4} M${x + r * 0.7} ${r1(y - r * 0.7)} l${-r * 1.4} ${r * 1.4}" stroke="#8FB8E0" stroke-width="1.6" stroke-linecap="round"/>`;
        }
        return s;
      }
    }
    return '';
  }

  // profil + durum + film sayısı -> SVG
  function scene(profile, sceneKey = 'normal', films = 0) {
    const sc = SCENES[sceneKey] || SCENES.normal;
    const { ad, ...over } = sc;
    return render(Object.assign({}, profile, over, { fat: fatFromFilms(films).fat }));
  }

  const label = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : v.ad]));
  const OPTIONS = {
    fur: label(FURS), eyes: label(EYES), outfit: label(OUTFITS), hat: HATS, face: FACES, neck: NECKS,
    prop: PROPS, expr: EXPRS, effect: EFFECTS, scene: label(SCENES), pose: POSES,
  };

  return { render, scene, fatFromFilms, LEVELS, DEFAULTS, OPTIONS, FURS, EYES, OUTFITS, SCENES, POSES };
});
