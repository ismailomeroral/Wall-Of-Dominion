/* Kahvehane — avatar sistemi (Canvas 2D, parçalı: arka saç / gövde / kafa / el)
   Koordinatlar: (0,0) boyun dibi. Kafa merkezi (0,-84). Omuzlar y≈12. Birim ≈ piksel (ölçek dışarıdan). */
(function (root) {
  'use strict';

  var OL = '#2a1b14'; // kontur rengi
  var LW = 3;

  // ---------- renk yardımcıları ----------
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? '0' : '') + x.toString(16); }).join('');
  }
  function mix(a, b, t) {
    var A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function shade(h, amt) { return amt < 0 ? mix(h, '#1a0e08', -amt) : mix(h, '#fff8ee', amt); }
  function rgba(h, a) { var c = hexToRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  // ---------- seçenekler ----------
  var OPTIONS = {
    body: [['normal', 'Standart'], ['zayif', 'Zayıf'], ['iri', 'Geniş Omuz'], ['gobek', 'Göbekli']],
    face: [['oval', 'Oval'], ['yuvarlak', 'Yuvarlak'], ['kare', 'Köşeli'], ['uzun', 'Uzun'], ['kalp', 'Sivri Çene'], ['genis', 'Geniş Çene']],
    skin: ['#ffe3cc', '#f8d2ae', '#efbf94', '#e2aa7c', '#cd9163', '#b67a4c', '#9a623b', '#7d4c2d', '#613a22', '#472a19'],
    eyes: [['normal', 'Normal'], ['badem', 'Badem'], ['iri', 'İri'], ['susgun', 'Süzgün'], ['kisik', 'Kısık'], ['kirpik', 'Kirpikli']],
    eyeColor: ['#5b3a22', '#2b1a10', '#7a6a2a', '#3f7a3a', '#3b6fb0', '#6f7f8c', '#8a4a1a'],
    brows: [['normal', 'Normal'], ['kalin', 'Kalın'], ['ince', 'İnce'], ['catik', 'Çatık'], ['kalkik', 'Kalkık'], ['gur', 'Gür']],
    nose: [['duz', 'Düz'], ['kemerli', 'Kemerli'], ['kalkik', 'Kalkık'], ['iri', 'İri'], ['ince', 'İnce']],
    mouth: [['gulumseme', 'Gülümseme'], ['duz', 'Ciddi'], ['sirit', 'Sırıtış'], ['kahkaha', 'Neşeli'], ['dudak', 'Dolgun Dudak'], ['somurtkan', 'Somurtkan']],
    mustache: [['yok', 'Yok'], ['kaytan', 'Kaytan'], ['pala', 'Pala'], ['firca', 'Fırça'], ['ince', 'İnce'], ['atnali', 'At Nalı']],
    beard: [['yok', 'Yok'], ['kirli', 'Kirli Sakal'], ['keci', 'Keçi Sakal'], ['kisa', 'Kısa Sakal'], ['gur', 'Gür Sakal'], ['dede', 'Dede Sakalı'], ['favori', 'Favori']],
    hair: [['kisa', 'Kısa'], ['yana', 'Yana Tarama'], ['briyantin', 'Briyantinli'], ['kivircik', 'Kıvırcık'], ['afro', 'Afro'], ['kabarik', 'Kabarık Perçem'],
      ['kakul', 'Kâküllü Küt'], ['uzun', 'Uzun Düz'], ['dalgali', 'Uzun Dalgalı'], ['topuz', 'Topuz'], ['atkuyrugu', 'At Kuyruğu'], ['orgu', 'Örgü'], ['dazlak', 'Yanlar Var'], ['kel', 'Kel']],
    hairColor: ['#1b1410', '#3b2417', '#6a4026', '#a0582c', '#c9853f', '#d9b36a', '#8d8a86', '#e8e4dc', '#6b3f8f', '#2f8c8c'],
    hat: [['yok', 'Yok'], ['kasket', 'Kasket'], ['fes', 'Fes'], ['fotr', 'Fötr'], ['takke', 'Örgü Takke'], ['bere', 'Bere'], ['yazma', 'Yazma'],
      ['kalpak', 'Kalpak'], ['hasir', 'Hasır Şapka'], ['kaptan', 'Kaptan'], ['kep', 'Kep'], ['bant', 'Saç Bandı']],
    hatColor: ['#4a3b33', '#7a2a24', '#2c3e57', '#3d5a3a', '#8a6a3a', '#b03a3a', '#d8c9a8', '#1f1f24', '#c46a2a', '#6b4b8a'],
    glasses: [['yok', 'Yok'], ['yuvarlak', 'Yuvarlak'], ['kalin', 'Kalın Çerçeve'], ['okuma', 'Okuma'], ['gunes', 'Güneş'], ['monokl', 'Monokl'], ['kedi', 'Kedi Göz']],
    outfit: [['yelek', 'Yelek & Gömlek'], ['takim', 'Takım & Kravat'], ['hirka', 'Hırka'], ['kazak', 'Desenli Kazak'], ['onluk', 'Çaycı Önlüğü'], ['aski', 'Askılı Gömlek'],
      ['deri', 'Deri Ceket'], ['esofman', 'Eşofman'], ['balikci', 'Balıkçı Yaka'], ['kaban', 'Kaban'], ['papyon', 'Papyon & Yelek'], ['tisort', 'Tişört']],
    outfitColor: ['#7a3b2e', '#2f4a6d', '#3e5b3a', '#5a4636', '#8c6a3c', '#26262b', '#a8453a', '#c9a15a', '#6b4b7a', '#2b6b6b', '#d9d1c0', '#b8662f', '#405060', '#8a2d4a', '#5d6b2f', '#1f3a5a'],
    innerColor: ['#f1ece1', '#cfe0ea', '#e8d6b0', '#d84a3a', '#2f5d8a', '#e7b33a', '#3b7a4a', '#8a3a5a', '#2a2a2e', '#c9c3d9'],
    accessory: [['yok', 'Yok'], ['saat', 'Cep Saati'], ['cicek', 'Yaka Karanfili'], ['nazar', 'Nazar Boncuğu'], ['kolye', 'Altın Kolye'], ['atki', 'Atkı'], ['kulaklik', 'Kulaklık'], ['kurdan', 'Kürdan'], ['rozet', 'Rozet']],
    handProp: [['yok', 'Yok'], ['kehribar', 'Kehribar Tespih'], ['oltu', 'Oltu Tespih'], ['turkuaz', 'Turkuaz Tespih']],
    detail: [['yok', 'Yok'], ['cil', 'Çil'], ['ben', 'Ben'], ['kirisik', 'Kırışık'], ['allik', 'Allık'], ['yara', 'Yara İzi']]
  };

  var CATEGORIES = [
    { id: 'yuz', label: 'Yüz', fields: [['face', 'Yüz Şekli'], ['skin', 'Ten'], ['eyes', 'Gözler'], ['eyeColor', 'Göz Rengi'], ['brows', 'Kaşlar'], ['nose', 'Burun'], ['mouth', 'Ağız'], ['detail', 'Detay']] },
    { id: 'sac', label: 'Saç', fields: [['hair', 'Saç Modeli'], ['hairColor', 'Saç Rengi']] },
    { id: 'biyik', label: 'Bıyık & Sakal', fields: [['mustache', 'Bıyık'], ['beard', 'Sakal']] },
    { id: 'bas', label: 'Başlık', fields: [['hat', 'Başlık'], ['hatColor', 'Başlık Rengi'], ['glasses', 'Gözlük']] },
    { id: 'kiyafet', label: 'Kıyafet', fields: [['body', 'Beden'], ['outfit', 'Kıyafet'], ['outfitColor', 'Ana Renk'], ['innerColor', 'İç Renk']] },
    { id: 'aksesuar', label: 'Aksesuar', fields: [['accessory', 'Aksesuar'], ['handProp', 'Elde']] }
  ];

  var DEFAULT = {
    body: 'normal', face: 'oval', skin: '#efbf94', eyes: 'normal', eyeColor: '#5b3a22', brows: 'normal', nose: 'duz', mouth: 'gulumseme',
    mustache: 'kaytan', beard: 'yok', hair: 'yana', hairColor: '#3b2417', hat: 'yok', hatColor: '#4a3b33', glasses: 'yok',
    outfit: 'yelek', outfitColor: '#7a3b2e', innerColor: '#f1ece1', accessory: 'saat', handProp: 'yok', detail: 'yok'
  };

  function P(o) { return Object.assign({}, DEFAULT, o); }
  var PRESETS = [
    { name: 'Çaycı Rıza', av: P({ face: 'yuvarlak', skin: '#e2aa7c', hair: 'kisa', hairColor: '#1b1410', mustache: 'pala', hat: 'kasket', hatColor: '#4a3b33', outfit: 'onluk', outfitColor: '#2f4a6d', innerColor: '#f1ece1', accessory: 'yok', body: 'gobek', mouth: 'kahkaha', brows: 'kalin' }) },
    { name: 'Muhtar Cemil', av: P({ face: 'kare', skin: '#efbf94', hair: 'briyantin', hairColor: '#8d8a86', mustache: 'kaytan', hat: 'fotr', hatColor: '#2c3e57', outfit: 'takim', outfitColor: '#405060', innerColor: '#8a3a5a', accessory: 'cicek', nose: 'kemerli', mouth: 'sirit', detail: 'kirisik' }) },
    { name: 'Nermin Hoca', av: P({ face: 'oval', skin: '#f8d2ae', hair: 'topuz', hairColor: '#8d8a86', mustache: 'yok', glasses: 'okuma', outfit: 'hirka', outfitColor: '#6b4b7a', innerColor: '#f1ece1', accessory: 'kolye', eyes: 'kirpik', mouth: 'dudak', brows: 'ince', detail: 'kirisik' }) },
    { name: 'Okeyci Hayri', av: P({ face: 'genis', skin: '#cd9163', hair: 'dazlak', hairColor: '#1b1410', mustache: 'firca', beard: 'kisa', hat: 'takke', hatColor: '#d8c9a8', outfit: 'yelek', outfitColor: '#5a4636', innerColor: '#cfe0ea', accessory: 'yok', handProp: 'kehribar', eyes: 'kisik' }) },
    { name: 'Fatma Teyze', av: P({ face: 'yuvarlak', skin: '#efbf94', hair: 'kisa', mustache: 'yok', hat: 'yazma', hatColor: '#b03a3a', outfit: 'hirka', outfitColor: '#3e5b3a', innerColor: '#e8d6b0', accessory: 'nazar', detail: 'allik', mouth: 'gulumseme', eyes: 'kirpik', body: 'gobek', handProp: 'turkuaz' }) },
    { name: 'Berber Şükrü', av: P({ face: 'uzun', skin: '#e2aa7c', hair: 'briyantin', hairColor: '#1b1410', mustache: 'ince', outfit: 'aski', outfitColor: '#26262b', innerColor: '#f1ece1', accessory: 'yok', brows: 'kalkik', mouth: 'sirit', body: 'zayif' }) },
    { name: 'Simitçi Ali', av: P({ face: 'oval', skin: '#cd9163', hair: 'kivircik', hairColor: '#3b2417', mustache: 'yok', beard: 'kirli', hat: 'kep', hatColor: '#b03a3a', outfit: 'tisort', outfitColor: '#e7b33a', innerColor: '#e7b33a', accessory: 'kurdan', mouth: 'kahkaha' }) },
    { name: 'Kaptan Yaşar', av: P({ face: 'kare', skin: '#e2aa7c', hair: 'kisa', hairColor: '#e8e4dc', mustache: 'pala', beard: 'gur', hat: 'kaptan', outfit: 'kaban', outfitColor: '#1f3a5a', innerColor: '#2a2a2e', accessory: 'yok', body: 'iri', eyes: 'kisik', detail: 'kirisik' }) },
    { name: 'Ece', av: P({ face: 'kalp', skin: '#f8d2ae', hair: 'atkuyrugu', hairColor: '#a0582c', mustache: 'yok', outfit: 'kazak', outfitColor: '#2b6b6b', innerColor: '#f1ece1', accessory: 'kulaklik', eyes: 'iri', eyeColor: '#3f7a3a', detail: 'cil', mouth: 'gulumseme', body: 'zayif', brows: 'ince' }) },
    { name: 'Profesör Turgut', av: P({ face: 'uzun', skin: '#efbf94', hair: 'dazlak', hairColor: '#e8e4dc', mustache: 'yok', beard: 'keci', glasses: 'yuvarlak', outfit: 'balikci', outfitColor: '#26262b', accessory: 'yok', nose: 'kemerli', mouth: 'duz', brows: 'gur' }) },
    { name: 'Zehra Abla', av: P({ face: 'oval', skin: '#b67a4c', hair: 'dalgali', hairColor: '#1b1410', mustache: 'yok', glasses: 'kedi', outfit: 'deri', outfitColor: '#26262b', innerColor: '#d84a3a', accessory: 'kolye', eyes: 'badem', mouth: 'dudak', brows: 'kalkik', body: 'zayif', detail: 'ben' }) },
    { name: 'Tavlacı Necmi', av: P({ face: 'yuvarlak', skin: '#e2aa7c', hair: 'kisa', hairColor: '#3b2417', mustache: 'kaytan', hat: 'fes', hatColor: '#b03a3a', outfit: 'papyon', outfitColor: '#7a2a24', innerColor: '#2a2a2e', accessory: 'saat', handProp: 'oltu', mouth: 'sirit', body: 'gobek' }) }
  ];

  function random(rng) {
    rng = rng || Math.random;
    var av = {};
    Object.keys(OPTIONS).forEach(function (k) {
      var arr = OPTIONS[k];
      var v = arr[Math.floor(rng() * arr.length)];
      av[k] = Array.isArray(v) ? v[0] : v;
    });
    // daha "inandırıcı" kombinasyonlar
    if (rng() < 0.45) av.mustache = 'yok';
    if (rng() < 0.55) av.beard = 'yok';
    if (rng() < 0.5) av.hat = 'yok';
    if (rng() < 0.6) av.glasses = 'yok';
    if (rng() < 0.6) av.handProp = 'yok';
    if (rng() < 0.5) av.detail = 'yok';
    if (av.hair === 'kel' && rng() < 0.5) av.hair = 'dazlak';
    return av;
  }

  function normalize(av) {
    var out = Object.assign({}, DEFAULT, av || {});
    Object.keys(OPTIONS).forEach(function (k) {
      var arr = OPTIONS[k];
      var ok = arr.some(function (v) { return (Array.isArray(v) ? v[0] : v) === out[k]; });
      if (!ok) out[k] = DEFAULT[k];
    });
    return out;
  }

  // ---------- geometri ----------
  var FACES = {
    oval: { top: -56, cw: 43, cy: -2, jw: 33, jy: 36, chin: 58, chw: 13 },
    yuvarlak: { top: -54, cw: 46, cy: 4, jw: 38, jy: 38, chin: 54, chw: 18 },
    kare: { top: -55, cw: 44, cy: -4, jw: 41, jy: 40, chin: 56, chw: 22 },
    uzun: { top: -60, cw: 40, cy: -4, jw: 31, jy: 42, chin: 62, chw: 12 },
    kalp: { top: -56, cw: 45, cy: -8, jw: 28, jy: 34, chin: 58, chw: 6 },
    genis: { top: -52, cw: 46, cy: 6, jw: 44, jy: 40, chin: 54, chw: 25 }
  };
  var BODIES = {
    normal: { sw: 62, belly: 0, neck: 13 },
    zayif: { sw: 53, belly: -4, neck: 11 },
    iri: { sw: 74, belly: 2, neck: 16 },
    gobek: { sw: 66, belly: 18, neck: 15 }
  };
  var HEAD_Y = -84;

  function facePath(ctx, f, grow) {
    var g = grow || 0;
    var top = f.top - g, cw = f.cw + g, jw = f.jw + g, chin = f.chin + g, chw = f.chw;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.bezierCurveTo(cw * 0.62, top, cw, f.cy - 30, cw, f.cy);
    ctx.bezierCurveTo(cw, f.cy + 18, jw + 4, f.jy - 8, jw, f.jy);
    ctx.bezierCurveTo(jw - 6, f.jy + 12, chw + 8, chin, chw, chin);
    ctx.quadraticCurveTo(0, chin + 4, -chw, chin);
    ctx.bezierCurveTo(-chw - 8, chin, -jw + 6, f.jy + 12, -jw, f.jy);
    ctx.bezierCurveTo(-jw - 4, f.jy - 8, -cw, f.cy + 18, -cw, f.cy);
    ctx.bezierCurveTo(-cw, f.cy - 30, -cw * 0.62, top, 0, top);
    ctx.closePath();
  }

  function stroke(ctx, w, col) { ctx.lineWidth = w || LW; ctx.strokeStyle = col || OL; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  function fillStroke(ctx, fill, w) { ctx.fillStyle = fill; ctx.fill(); stroke(ctx, w); }

  function vgrad(ctx, y0, y1, c0, c1) { var g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; }

  // ---------- SAÇ ----------
  function hairCapPath(ctx, f, opts) {
    opts = opts || {};
    var cw = f.cw + 4, top = f.top - (opts.lift || 7), hl = opts.hairline != null ? opts.hairline : f.top + 22;
    var sideY = opts.sideY != null ? opts.sideY : f.cy - 4;
    ctx.beginPath();
    ctx.moveTo(-cw, sideY);
    ctx.bezierCurveTo(-cw - 2, top + 8, -cw * 0.6, top, 0, top);
    ctx.bezierCurveTo(cw * 0.6, top, cw + 2, top + 8, cw, sideY);
    ctx.lineTo(cw - 7, sideY);
    ctx.bezierCurveTo(cw - 8, hl - 6, cw * 0.55, hl + 2, cw * 0.2, hl);
    ctx.quadraticCurveTo(0, hl - 3, -cw * 0.2, hl);
    ctx.bezierCurveTo(-cw * 0.55, hl + 2, -cw + 8, hl - 6, -cw + 7, sideY);
    ctx.closePath();
  }

  function hairFill(ctx, hc, y0, y1) { return vgrad(ctx, y0, y1, shade(hc, 0.12), shade(hc, -0.18)); }

  function hairStreaks(ctx, hc, pts) {
    ctx.save();
    ctx.strokeStyle = rgba(shade(hc, 0.45), 0.55);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    pts.forEach(function (p) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(p[2], p[3], p[4], p[5]); ctx.stroke(); });
    ctx.restore();
  }

  function bumpyCircle(ctx, cx, cy, r, n, amp, rot) {
    ctx.beginPath();
    for (var i = 0; i <= n; i++) {
      var a0 = (i / n) * Math.PI * 2 + (rot || 0), a1 = ((i + 0.5) / n) * Math.PI * 2 + (rot || 0);
      var x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
      if (i === 0) ctx.moveTo(x0, y0);
      else ctx.quadraticCurveTo(cx + Math.cos(a1 - Math.PI / n) * (r + amp), cy + Math.sin(a1 - Math.PI / n) * (r + amp), x0, y0);
    }
    ctx.closePath();
  }

  function drawHairBack(ctx, av, f) {
    var hc = av.hairColor;
    var h = av.hair;
    if (av.hat === 'yazma') {
      // yazmanın arkaya düşen kısmı
      ctx.beginPath();
      ctx.moveTo(-f.cw - 10, f.cy - 10);
      ctx.bezierCurveTo(-f.cw - 22, 40, -f.cw - 10, 92, -30, 104);
      ctx.lineTo(30, 104);
      ctx.bezierCurveTo(f.cw + 10, 92, f.cw + 22, 40, f.cw + 10, f.cy - 10);
      ctx.closePath();
      fillStroke(ctx, vgrad(ctx, 0, 100, shade(av.hatColor, -0.05), shade(av.hatColor, -0.3)));
      return;
    }
    if (av.hat === 'kalpak' || av.hat === 'fes' || av.hat === 'kaptan') {
      if (h === 'kel' || h === 'dazlak' || h === 'kisa' || h === 'briyantin' || h === 'yana' || h === 'kabarik' || h === 'kivircik') return;
    }
    if (h === 'afro') {
      bumpyCircle(ctx, 0, f.top + 30, f.cw + 30, 18, 7, 0.1);
      fillStroke(ctx, hairFill(ctx, hc, f.top - 30, f.top + 80));
    } else if (h === 'uzun' || h === 'dalgali' || h === 'kakul') {
      var len = h === 'kakul' ? f.jy + 6 : 96;
      ctx.beginPath();
      ctx.moveTo(-f.cw - 8, f.cy - 20);
      if (h === 'dalgali') {
        ctx.bezierCurveTo(-f.cw - 22, 20, -f.cw - 4, 50, -f.cw - 16, len);
        ctx.quadraticCurveTo(-f.cw + 6, len + 14, -f.cw + 14, len - 4);
        ctx.lineTo(f.cw - 14, len - 4);
        ctx.quadraticCurveTo(f.cw - 6, len + 14, f.cw + 16, len);
        ctx.bezierCurveTo(f.cw + 4, 50, f.cw + 22, 20, f.cw + 8, f.cy - 20);
      } else {
        ctx.bezierCurveTo(-f.cw - 14, 20, -f.cw - 12, 50, -f.cw - 10, len);
        ctx.lineTo(f.cw + 10, len);
        ctx.bezierCurveTo(f.cw + 12, 50, f.cw + 14, 20, f.cw + 8, f.cy - 20);
      }
      ctx.bezierCurveTo(f.cw + 6, f.top - 14, -f.cw - 6, f.top - 14, -f.cw - 8, f.cy - 20);
      ctx.closePath();
      fillStroke(ctx, hairFill(ctx, hc, f.top, len));
    } else if (h === 'topuz') {
      ctx.beginPath(); ctx.ellipse(0, f.top - 14, 22, 18, 0, 0, Math.PI * 2);
      fillStroke(ctx, hairFill(ctx, hc, f.top - 32, f.top + 4));
      hairStreaks(ctx, hc, [[-12, f.top - 20, 0, f.top - 28, 12, f.top - 18]]);
    } else if (h === 'atkuyrugu') {
      ctx.beginPath();
      ctx.moveTo(f.cw - 6, f.top + 10);
      ctx.bezierCurveTo(f.cw + 34, f.top + 4, f.cw + 30, 40, f.cw + 12, 78);
      ctx.bezierCurveTo(f.cw + 8, 50, f.cw + 6, 20, f.cw - 10, f.top + 22);
      ctx.closePath();
      fillStroke(ctx, hairFill(ctx, hc, f.top, 80));
    }
  }

  function drawHairFront(ctx, av, f, hatOn) {
    var hc = av.hairColor, h = av.hair;
    var fill = hairFill(ctx, hc, f.top - 10, f.cy + 10);
    if (av.hat === 'yazma') return;
    var capOnly = hatOn && (av.hat !== 'bant');
    switch (h) {
      case 'kel':
        ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(-14, f.top + 14, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        return;
      case 'dazlak':
        [-1, 1].forEach(function (s) {
          ctx.beginPath();
          ctx.moveTo(s * (f.cw + 3), f.cy + 10);
          ctx.bezierCurveTo(s * (f.cw + 6), f.cy - 14, s * (f.cw - 2), f.top + 18, s * (f.cw - 14), f.top + 12);
          ctx.quadraticCurveTo(s * (f.cw - 6), f.cy - 16, s * (f.cw - 5), f.cy + 8);
          ctx.closePath();
          fillStroke(ctx, fill, 2.5);
        });
        if (!hatOn) {
          ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.ellipse(-12, f.top + 12, 11, 5, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        return;
      case 'kisa':
        hairCapPath(ctx, f, { lift: 5, hairline: f.top + 20 });
        fillStroke(ctx, fill);
        if (!capOnly) hairStreaks(ctx, hc, [[-20, f.top + 4, -8, f.top - 2, 6, f.top + 2], [8, f.top + 2, 18, f.top, 26, f.top + 8]]);
        return;
      case 'yana':
        hairCapPath(ctx, f, { lift: 10, hairline: f.top + 22 });
        fillStroke(ctx, fill);
        if (!capOnly) {
          ctx.beginPath();
          ctx.moveTo(-f.cw * 0.25, f.top - 8);
          ctx.bezierCurveTo(f.cw * 0.2, f.top - 18, f.cw + 8, f.top - 4, f.cw + 4, f.top + 24);
          ctx.bezierCurveTo(f.cw * 0.6, f.top + 8, f.cw * 0.1, f.top + 18, -f.cw * 0.25, f.top + 18);
          ctx.closePath();
          fillStroke(ctx, hairFill(ctx, hc, f.top - 18, f.top + 20));
          ctx.beginPath(); ctx.moveTo(-f.cw * 0.25, f.top - 6); ctx.lineTo(-f.cw * 0.3, f.top + 16); stroke(ctx, 2, shade(hc, -0.4));
          hairStreaks(ctx, hc, [[-4, f.top - 6, 16, f.top - 10, 30, f.top + 4]]);
        }
        return;
      case 'briyantin':
        hairCapPath(ctx, f, { lift: 9, hairline: f.top + 18 });
        fillStroke(ctx, hairFill(ctx, hc, f.top - 10, f.cy));
        if (!capOnly) {
          ctx.save(); ctx.strokeStyle = rgba(shade(hc, -0.45), 0.7); ctx.lineWidth = 1.6;
          for (var i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 9, f.top + 16); ctx.quadraticCurveTo(i * 11, f.top - 2, i * 7, f.top - 8); ctx.stroke(); }
          ctx.restore();
          ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.ellipse(-12, f.top + 2, 14, 4, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        return;
      case 'kivircik':
        if (capOnly) { hairCapPath(ctx, f, { lift: 6 }); fillStroke(ctx, fill); return; }
        for (var k = 0; k < 13; k++) {
          var a = Math.PI + (k / 12) * Math.PI;
          var rx = Math.cos(a) * (f.cw - 2), ry = f.top + 22 + Math.sin(a) * 30;
          ctx.beginPath(); ctx.arc(rx, ry, 11, 0, Math.PI * 2);
          fillStroke(ctx, hairFill(ctx, hc, ry - 11, ry + 11), 2.2);
        }
        for (var k2 = 0; k2 < 5; k2++) {
          ctx.beginPath(); ctx.arc(-24 + k2 * 12, f.top + 12 + (k2 % 2) * 4, 10, 0, Math.PI * 2);
          fillStroke(ctx, hairFill(ctx, hc, f.top, f.top + 24), 2.2);
        }
        return;
      case 'afro':
        if (capOnly) return;
        ctx.beginPath();
        ctx.moveTo(-f.cw - 2, f.cy - 6);
        ctx.bezierCurveTo(-f.cw, f.top + 4, -f.cw * 0.4, f.top + 6, 0, f.top + 14);
        ctx.bezierCurveTo(f.cw * 0.4, f.top + 6, f.cw, f.top + 4, f.cw + 2, f.cy - 6);
        ctx.bezierCurveTo(f.cw + 10, f.top - 22, -f.cw - 10, f.top - 22, -f.cw - 2, f.cy - 6);
        ctx.closePath();
        ctx.fillStyle = hairFill(ctx, hc, f.top - 30, f.top + 80); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-f.cw - 2, f.cy - 6);
        ctx.bezierCurveTo(-f.cw, f.top + 4, -f.cw * 0.4, f.top + 6, 0, f.top + 14);
        ctx.bezierCurveTo(f.cw * 0.4, f.top + 6, f.cw, f.top + 4, f.cw + 2, f.cy - 6);
        stroke(ctx, 2.4);
        return;
      case 'kabarik':
        hairCapPath(ctx, f, { lift: 6, hairline: f.top + 20 });
        fillStroke(ctx, fill);
        if (!capOnly) {
          ctx.beginPath();
          ctx.moveTo(-f.cw + 2, f.top + 16);
          ctx.bezierCurveTo(-f.cw - 2, f.top - 26, f.cw * 0.4, f.top - 40, f.cw + 6, f.top - 10);
          ctx.bezierCurveTo(f.cw * 0.6, f.top - 6, f.cw * 0.4, f.top + 4, f.cw * 0.25, f.top + 18);
          ctx.bezierCurveTo(0, f.top + 4, -f.cw * 0.5, f.top + 8, -f.cw + 2, f.top + 16);
          ctx.closePath();
          fillStroke(ctx, hairFill(ctx, hc, f.top - 36, f.top + 18));
          hairStreaks(ctx, hc, [[-f.cw + 10, f.top - 2, 0, f.top - 30, f.cw - 4, f.top - 12], [-10, f.top + 6, 6, f.top - 14, 22, f.top - 6]]);
        }
        return;
      case 'kakul':
      case 'uzun':
      case 'dalgali':
        hairCapPath(ctx, f, { lift: 8, hairline: f.top + 22 });
        fillStroke(ctx, fill);
        if (capOnly) return;
        if (h === 'kakul') {
          ctx.beginPath();
          ctx.moveTo(-f.cw - 2, f.cy - 4);
          ctx.bezierCurveTo(-f.cw - 4, f.top - 4, f.cw + 4, f.top - 4, f.cw + 2, f.cy - 4);
          ctx.lineTo(f.cw - 4, f.top + 30);
          for (var b = 0; b < 6; b++) { var bx = f.cw - 4 - (b + 0.5) * ((2 * f.cw - 8) / 6); ctx.lineTo(bx, f.top + 34 + (b % 2) * 3); }
          ctx.lineTo(-f.cw + 4, f.top + 30);
          ctx.closePath();
          fillStroke(ctx, hairFill(ctx, hc, f.top - 6, f.top + 34));
        } else {
          // ortadan ayrılmış, yüzü çerçeveleyen tutamlar
          [-1, 1].forEach(function (s) {
            ctx.beginPath();
            ctx.moveTo(0, f.top - 6);
            ctx.bezierCurveTo(s * f.cw * 0.6, f.top - 6, s * (f.cw + 6), f.top + 10, s * (f.cw + 6), f.cy + 20);
            ctx.bezierCurveTo(s * (f.cw + 8), 40, s * (f.cw + 4), 70, s * (f.cw + (h === 'dalgali' ? 14 : 8)), 92);
            ctx.quadraticCurveTo(s * (f.cw - 2), 80, s * (f.cw - 4), f.cy + 18);
            ctx.bezierCurveTo(s * (f.cw - 6), f.top + 24, s * f.cw * 0.4, f.top + 12, 0, f.top + 14);
            ctx.closePath();
            fillStroke(ctx, hairFill(ctx, hc, f.top, 92));
          });
          hairStreaks(ctx, hc, [[-6, f.top, -f.cw * 0.6, f.top + 6, -f.cw, f.cy], [6, f.top, f.cw * 0.6, f.top + 6, f.cw, f.cy]]);
        }
        return;
      case 'topuz':
      case 'atkuyrugu':
        hairCapPath(ctx, f, { lift: 6, hairline: f.top + 20 });
        fillStroke(ctx, fill);
        if (!capOnly) hairStreaks(ctx, hc, [[-f.cw + 8, f.top + 18, -10, f.top - 6, 0, f.top - 4], [f.cw - 8, f.top + 18, 10, f.top - 6, 0, f.top - 4]]);
        return;
      case 'orgu':
        hairCapPath(ctx, f, { lift: 6, hairline: f.top + 20 });
        fillStroke(ctx, fill);
        if (capOnly) return;
        // omuzdan sarkan örgü
        for (var o = 0; o < 6; o++) {
          var oy = f.cy + 8 + o * 15, ox = f.cw + 2 - o * 1.5;
          ctx.beginPath(); ctx.ellipse(ox, oy, 10 - o * 0.5, 9, (o % 2 ? 0.4 : -0.4), 0, Math.PI * 2);
          fillStroke(ctx, hairFill(ctx, hc, oy - 9, oy + 9), 2.2);
        }
        ctx.beginPath(); ctx.ellipse(f.cw - 7, f.cy + 98, 5, 3, 0, 0, Math.PI * 2); fillStroke(ctx, '#c0392b', 2);
        return;
    }
  }

  // ---------- BAŞLIKLAR ----------
  function drawHat(ctx, av, f) {
    var c = av.hatColor, h = av.hat;
    var top = f.top;
    switch (h) {
      case 'kasket': {
        ctx.beginPath();
        ctx.moveTo(-f.cw - 6, top + 26);
        ctx.bezierCurveTo(-f.cw - 8, top - 18, f.cw + 12, top - 22, f.cw + 8, top + 22);
        ctx.quadraticCurveTo(0, top + 14, -f.cw - 6, top + 26);
        ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 20, top + 26, shade(c, 0.15), shade(c, -0.2)));
        // tüvit dokusu
        ctx.save(); ctx.clip();
        ctx.fillStyle = rgba(shade(c, 0.4), 0.35);
        for (var i = 0; i < 70; i++) { var x = -f.cw + ((i * 37) % (2 * f.cw)), y = top - 16 + ((i * 53) % 42); ctx.fillRect(x, y, 2, 2); }
        ctx.restore();
        // siper
        ctx.beginPath();
        ctx.moveTo(-f.cw + 2, top + 24);
        ctx.quadraticCurveTo(0, top + 14, f.cw + 2, top + 22);
        ctx.quadraticCurveTo(f.cw * 0.2, top + 36, -f.cw + 2, top + 24);
        ctx.closePath();
        fillStroke(ctx, shade(c, -0.3));
        ctx.beginPath(); ctx.arc(0, top - 12, 3, 0, Math.PI * 2); fillStroke(ctx, shade(c, -0.1), 2);
        break;
      }
      case 'fes': {
        ctx.beginPath();
        ctx.moveTo(-30, top + 14);
        ctx.lineTo(-24, top - 40);
        ctx.quadraticCurveTo(0, top - 46, 24, top - 40);
        ctx.lineTo(30, top + 14);
        ctx.quadraticCurveTo(0, top + 20, -30, top + 14);
        ctx.closePath();
        var g = ctx.createLinearGradient(-30, 0, 30, 0);
        g.addColorStop(0, shade(c, -0.25)); g.addColorStop(0.4, shade(c, 0.12)); g.addColorStop(1, shade(c, -0.35));
        fillStroke(ctx, g);
        ctx.beginPath(); ctx.ellipse(0, top - 41, 24, 5, 0, 0, Math.PI * 2); fillStroke(ctx, shade(c, -0.15), 2.5);
        // püskül
        ctx.beginPath(); ctx.moveTo(0, top - 41); ctx.quadraticCurveTo(20, top - 44, 28, top - 26); stroke(ctx, 2.5, '#1b1410');
        ctx.beginPath(); ctx.moveTo(26, top - 28); ctx.lineTo(23, top - 2); ctx.lineTo(35, top - 4); ctx.closePath(); fillStroke(ctx, '#1b1410', 2);
        break;
      }
      case 'fotr': {
        ctx.beginPath(); ctx.ellipse(0, top + 18, f.cw + 26, 12, 0, 0, Math.PI * 2);
        fillStroke(ctx, shade(c, -0.25));
        ctx.beginPath();
        ctx.moveTo(-f.cw + 2, top + 16);
        ctx.bezierCurveTo(-f.cw, top - 30, -10, top - 36, 0, top - 26);
        ctx.bezierCurveTo(10, top - 36, f.cw, top - 30, f.cw - 2, top + 16);
        ctx.quadraticCurveTo(0, top + 22, -f.cw + 2, top + 16);
        ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 34, top + 16, shade(c, 0.15), shade(c, -0.15)));
        ctx.beginPath(); ctx.moveTo(-f.cw + 1, top + 6); ctx.quadraticCurveTo(0, top + 12, f.cw - 1, top + 6);
        ctx.lineTo(f.cw - 1, top + 15); ctx.quadraticCurveTo(0, top + 21, -f.cw + 1, top + 15); ctx.closePath();
        fillStroke(ctx, '#1b1410', 2);
        break;
      }
      case 'takke': {
        ctx.beginPath();
        ctx.moveTo(-f.cw + 2, top + 18);
        ctx.bezierCurveTo(-f.cw, top - 14, f.cw, top - 14, f.cw - 2, top + 18);
        ctx.quadraticCurveTo(0, top + 10, -f.cw + 2, top + 18);
        ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 10, top + 18, shade(c, 0.2), shade(c, -0.1)));
        ctx.save(); ctx.clip(); ctx.strokeStyle = rgba(shade(c, -0.35), 0.6); ctx.lineWidth = 1.4;
        for (var r = 0; r < 4; r++) { ctx.beginPath(); ctx.ellipse(0, top - 4, 8 + r * 10, 4 + r * 6, 0, 0, Math.PI * 2); ctx.stroke(); }
        ctx.restore();
        break;
      }
      case 'bere': {
        ctx.beginPath();
        ctx.moveTo(-f.cw - 3, top + 20);
        ctx.bezierCurveTo(-f.cw - 4, top - 30, f.cw + 4, top - 30, f.cw + 3, top + 20);
        ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 26, top + 20, shade(c, 0.15), shade(c, -0.15)));
        ctx.save(); ctx.clip(); ctx.strokeStyle = rgba(shade(c, -0.3), 0.5); ctx.lineWidth = 2;
        for (var x2 = -f.cw; x2 < f.cw; x2 += 8) { ctx.beginPath(); ctx.moveTo(x2, top - 30); ctx.lineTo(x2 + 2, top + 20); ctx.stroke(); }
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(-f.cw - 4, top + 8); ctx.quadraticCurveTo(0, top + 2, f.cw + 4, top + 8);
        ctx.lineTo(f.cw + 4, top + 22); ctx.quadraticCurveTo(0, top + 16, -f.cw - 4, top + 22); ctx.closePath();
        fillStroke(ctx, shade(c, -0.1));
        bumpyCircle(ctx, 0, top - 26, 11, 9, 3, 0); fillStroke(ctx, shade(c, 0.35), 2.5);
        break;
      }
      case 'yazma': {
        // yüzü çerçeveleyen başörtüsü + oya kenarı
        ctx.beginPath();
        ctx.moveTo(-f.cw - 10, f.cy + 30);
        ctx.bezierCurveTo(-f.cw - 16, top - 26, f.cw + 16, top - 26, f.cw + 10, f.cy + 30);
        ctx.bezierCurveTo(f.cw + 6, f.jy + 10, f.jw + 4, f.chin + 8, 0, f.chin + 14);
        ctx.bezierCurveTo(-f.jw - 4, f.chin + 8, -f.cw - 6, f.jy + 10, -f.cw - 10, f.cy + 30);
        ctx.closePath();
        // içi boşaltılmış yüz alanı
        ctx.moveTo(0, top + 6);
        ctx.bezierCurveTo(-f.cw * 0.8, top + 6, -f.cw + 6, f.cy - 10, -f.cw + 8, f.cy + 10);
        ctx.bezierCurveTo(-f.cw + 6, f.jy, -f.jw + 2, f.chin - 2, 0, f.chin + 4);
        ctx.bezierCurveTo(f.jw - 2, f.chin - 2, f.cw - 6, f.jy, f.cw - 8, f.cy + 10);
        ctx.bezierCurveTo(f.cw - 6, f.cy - 10, f.cw * 0.8, top + 6, 0, top + 6);
        ctx.closePath();
        ctx.fillStyle = vgrad(ctx, top - 20, f.chin + 14, shade(c, 0.12), shade(c, -0.15));
        ctx.fill('evenodd');
        stroke(ctx);
        // çiçek deseni
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-f.cw - 10, f.cy + 30);
        ctx.bezierCurveTo(-f.cw - 16, top - 26, f.cw + 16, top - 26, f.cw + 10, f.cy + 30);
        ctx.lineTo(0, top + 10); ctx.closePath(); ctx.clip();
        for (var p = 0; p < 9; p++) {
          var px = -f.cw + 4 + (p % 5) * (f.cw / 2.2), py = top - 12 + Math.floor(p / 5) * 18 + (p % 2) * 6;
          ctx.fillStyle = rgba('#ffffff', 0.75);
          for (var q = 0; q < 5; q++) { var aq = q * 1.256; ctx.beginPath(); ctx.arc(px + Math.cos(aq) * 3.5, py + Math.sin(aq) * 3.5, 2.4, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        // oya kenarı
        ctx.save(); ctx.fillStyle = '#f2c94c'; ctx.strokeStyle = OL; ctx.lineWidth = 1;
        for (var t = 0; t <= 12; t++) {
          var ang = Math.PI + (t / 12) * Math.PI;
          var ox = Math.cos(ang) * (f.cw * 0.86), oy = f.cy - 8 + Math.sin(ang) * (f.cy - 8 - top - 4);
          ctx.beginPath(); ctx.arc(ox, oy, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'kalpak': {
        ctx.beginPath();
        ctx.moveTo(-f.cw - 2, top + 18);
        ctx.lineTo(-f.cw + 2, top - 34);
        ctx.quadraticCurveTo(0, top - 42, f.cw - 2, top - 34);
        ctx.lineTo(f.cw + 2, top + 18);
        ctx.quadraticCurveTo(0, top + 24, -f.cw - 2, top + 18);
        ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 40, top + 20, shade(c, 0.1), shade(c, -0.3)));
        ctx.save(); ctx.clip(); ctx.strokeStyle = rgba(shade(c, -0.5), 0.6); ctx.lineWidth = 1.5;
        for (var fy = top - 38; fy < top + 22; fy += 6) for (var fx = -f.cw; fx < f.cw; fx += 7) {
          ctx.beginPath(); ctx.moveTo(fx + ((fy * 3) % 5), fy); ctx.quadraticCurveTo(fx + 3, fy - 3, fx + 5, fy + 2); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'hasir': {
        ctx.beginPath(); ctx.ellipse(0, top + 16, f.cw + 24, 11, 0, 0, Math.PI * 2);
        fillStroke(ctx, '#d9b56a');
        ctx.beginPath();
        ctx.moveTo(-f.cw + 4, top + 14); ctx.lineTo(-f.cw + 6, top - 22);
        ctx.quadraticCurveTo(0, top - 28, f.cw - 6, top - 22); ctx.lineTo(f.cw - 4, top + 14);
        ctx.quadraticCurveTo(0, top + 20, -f.cw + 4, top + 14); ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 26, top + 16, '#f0d590', '#c9a052'));
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(120,80,30,.35)'; ctx.lineWidth = 1;
        for (var hy = top - 26; hy < top + 16; hy += 4) { ctx.beginPath(); ctx.moveTo(-f.cw, hy); ctx.lineTo(f.cw, hy + 1); ctx.stroke(); }
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(-f.cw + 5, top + 2); ctx.quadraticCurveTo(0, top + 8, f.cw - 5, top + 2);
        ctx.lineTo(f.cw - 4, top + 12); ctx.quadraticCurveTo(0, top + 18, -f.cw + 4, top + 12); ctx.closePath();
        fillStroke(ctx, c, 2);
        break;
      }
      case 'kaptan': {
        ctx.beginPath();
        ctx.moveTo(-f.cw + 2, top + 12);
        ctx.bezierCurveTo(-f.cw - 16, top - 26, f.cw + 16, top - 26, f.cw - 2, top + 12);
        ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 22, top + 12, '#ffffff', '#d8d8d2'));
        ctx.beginPath(); ctx.rect(-f.cw + 2, top + 6, 2 * f.cw - 4, 12); fillStroke(ctx, '#1b1b22', 2.5);
        ctx.beginPath(); ctx.moveTo(-f.cw + 6, top + 18); ctx.quadraticCurveTo(0, top + 34, f.cw - 6, top + 18); ctx.closePath();
        fillStroke(ctx, '#111116', 2.5);
        ctx.beginPath(); ctx.moveTo(-14, top + 6); ctx.quadraticCurveTo(0, top + 0, 14, top + 6); stroke(ctx, 2.5, '#e1b44a');
        ctx.beginPath(); ctx.arc(0, top - 4, 6, 0, Math.PI * 2); fillStroke(ctx, '#e1b44a', 2);
        break;
      }
      case 'kep': {
        ctx.beginPath();
        ctx.moveTo(-f.cw - 2, top + 20);
        ctx.bezierCurveTo(-f.cw - 4, top - 24, f.cw + 4, top - 24, f.cw + 2, top + 20);
        ctx.quadraticCurveTo(0, top + 14, -f.cw - 2, top + 20);
        ctx.closePath();
        fillStroke(ctx, vgrad(ctx, top - 20, top + 20, shade(c, 0.15), shade(c, -0.2)));
        ctx.beginPath(); ctx.moveTo(0, top - 18); ctx.lineTo(0, top + 14); stroke(ctx, 1.5, shade(c, -0.4));
        ctx.beginPath(); ctx.moveTo(-f.cw + 6, top + 18); ctx.quadraticCurveTo(-4, top + 30, f.cw + 22, top + 26);
        ctx.quadraticCurveTo(f.cw * 0.5, top + 14, -f.cw + 6, top + 18); ctx.closePath();
        fillStroke(ctx, shade(c, -0.25));
        ctx.beginPath(); ctx.arc(0, top - 18, 3.5, 0, Math.PI * 2); fillStroke(ctx, shade(c, 0.1), 2);
        break;
      }
      case 'bant': {
        ctx.beginPath(); ctx.moveTo(-f.cw - 3, f.top + 22); ctx.quadraticCurveTo(0, f.top + 4, f.cw + 3, f.top + 22);
        ctx.lineTo(f.cw + 3, f.top + 32); ctx.quadraticCurveTo(0, f.top + 14, -f.cw - 3, f.top + 32); ctx.closePath();
        fillStroke(ctx, c, 2.5);
        break;
      }
    }
  }

  // ---------- YÜZ ÖĞELERİ ----------
  function drawEye(ctx, x, y, side, av, ex) {
    var style = av.eyes, expr = ex.expr;
    var w = style === 'iri' ? 10 : style === 'kisik' ? 9 : 9;
    var h = style === 'iri' ? 8 : style === 'badem' ? 5.2 : style === 'kisik' ? 3.4 : style === 'susgun' ? 6 : 6.2;
    if (expr === 'shock') { h += 2.5; }
    var blink = ex.blink || expr === 'happy' || (ex.gest === 'wink' && side > 0);
    if (blink) {
      ctx.beginPath();
      if (expr === 'happy') { ctx.moveTo(x - w, y + 2); ctx.quadraticCurveTo(x, y - 7, x + w, y + 2); }
      else { ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + 4, x + w, y); }
      stroke(ctx, 2.8);
      return;
    }
    // göz akı
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.bezierCurveTo(x - w * 0.6, y - h * 1.3, x + w * 0.6, y - h * 1.3, x + w, y - (style === 'badem' ? side * 1.5 : 0));
    ctx.bezierCurveTo(x + w * 0.6, y + h * 1.0, x - w * 0.6, y + h * 1.0, x - w, y);
    ctx.closePath();
    ctx.fillStyle = '#fffdf8'; ctx.fill();
    ctx.save(); ctx.clip();
    var lx = (ex.lookX || 0) * 3.5, ly = (ex.lookY || 0) * 2;
    if (ex.gest === 'roll') { var rp = (ex.gp || 0) * Math.PI * 1.6; lx = Math.cos(rp + Math.PI) * 3.2; ly = -2.6 - Math.sin(rp) * 0.8; }
    if (ex.gest === 'look') { lx = (ex.lookX > 0 ? 1 : -1) * 4.2; ly = 0.6; }
    var ir = style === 'iri' ? 6.2 : 5.2;
    if (expr === 'shock') ir -= 1.2;
    ctx.beginPath(); ctx.arc(x + lx, y + ly, ir, 0, Math.PI * 2);
    ctx.fillStyle = av.eyeColor; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = shade(av.eyeColor, -0.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + lx, y + ly, ir * 0.48, 0, Math.PI * 2); ctx.fillStyle = '#120a06'; ctx.fill();
    ctx.beginPath(); ctx.arc(x + lx - 1.8, y + ly - 2, 1.7, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    // süzgün göz kapağı
    if (style === 'susgun' || expr === 'angry' || expr === 'smug') {
      ctx.beginPath();
      var tilt = expr === 'angry' ? side * 3 : 0;
      ctx.moveTo(x - w - 2, y - h - 4 - tilt);
      ctx.lineTo(x + w + 2, y - h - 4 + tilt);
      ctx.lineTo(x + w + 2, y - (expr === 'angry' ? 1 : 0.5) + tilt);
      ctx.lineTo(x - w - 2, y - (expr === 'angry' ? 1 : 0.5) - tilt);
      ctx.closePath();
      ctx.fillStyle = shade(av.skin, -0.12); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - w - 2, y - 0.5 - tilt); ctx.lineTo(x + w + 2, y - 0.5 + tilt); stroke(ctx, 2.2);
    }
    ctx.restore();
    // üst kapak çizgisi
    ctx.beginPath();
    ctx.moveTo(x - w - 1, y + 0.5);
    ctx.bezierCurveTo(x - w * 0.6, y - h * 1.35, x + w * 0.6, y - h * 1.35, x + w + 1, y - (style === 'badem' ? side * 1.5 : 0));
    stroke(ctx, style === 'kirpik' || style === 'badem' ? 3.4 : 2.6);
    if (style === 'kirpik' || style === 'badem') {
      ctx.beginPath();
      var ox = side > 0 ? x + w : x - w;
      ctx.moveTo(ox, y - 1); ctx.lineTo(ox + side * 4, y - 5);
      ctx.moveTo(ox - side * 3, y - h * 0.9); ctx.lineTo(ox - side * 1, y - h * 0.9 - 4);
      stroke(ctx, 2);
    }
    // alt çizgi (hafif)
    ctx.beginPath(); ctx.moveTo(x - w * 0.6, y + h * 0.85); ctx.quadraticCurveTo(x, y + h * 1.05, x + w * 0.6, y + h * 0.85);
    stroke(ctx, 1, rgba(OL, 0.35));
  }

  function browColor(av) {
    var hc = av.hairColor;
    if (av.hair === 'kel' && av.hairColor === '#e8e4dc') return '#b9b4aa';
    return shade(hc, -0.1);
  }

  function drawBrows(ctx, av, f, ex) {
    var style = av.brows, expr = ex.expr;
    var y = -22, col = browColor(av);
    [-1, 1].forEach(function (s) {
      var x0 = s * 8, x1 = s * 27;
      var inner = 0, outer = 0;
      if (style === 'catik' || expr === 'angry') { inner = 5; outer = -2; }
      if (style === 'kalkik') { outer = -4; inner = -1; }
      if (expr === 'shock') { inner -= 6; outer -= 5; }
      if (expr === 'sad') { inner -= 4; outer += 2; }
      if (expr === 'smug' && s > 0) { inner -= 3; outer -= 4; }
      var gw = Math.sin(Math.min(1, (ex.gp || 0) * 1.4) * Math.PI);   // hareketin şiddeti 0..1..0
      if (ex.gest === 'brow') { inner -= 7 * gw; outer -= 8 * gw; }
      if (ex.gest === 'brow1' && s > 0) { inner -= 7 * gw; outer -= 10 * gw; }
      if (ex.gest === 'frown') { inner += 6 * gw; outer -= 2 * gw; }
      if (ex.gest === 'roll') { inner -= 4; outer -= 3; }
      if (ex.gest === 'wink' && s > 0) { inner += 3; outer += 2; }
      if (ex.gest === 'look') { inner -= 3 * gw; outer -= 3 * gw; }
      var th = style === 'kalin' ? 5.5 : style === 'gur' ? 7 : style === 'ince' ? 2.6 : 4;
      ctx.beginPath();
      ctx.moveTo(x0, y + inner);
      ctx.quadraticCurveTo((x0 + x1) / 2, y - 5 + (inner + outer) / 2, x1, y + 2 + outer);
      ctx.lineCap = 'round';
      ctx.lineWidth = th + 2; ctx.strokeStyle = OL; ctx.stroke();
      ctx.lineWidth = th; ctx.strokeStyle = col; ctx.stroke();
      if (style === 'gur') {
        ctx.save(); ctx.strokeStyle = shade(col, 0.2); ctx.lineWidth = 1;
        for (var i = 0; i < 4; i++) { var xx = x0 + (x1 - x0) * (0.2 + i * 0.2); ctx.beginPath(); ctx.moveTo(xx, y - 1); ctx.lineTo(xx + s * 3, y - 5); ctx.stroke(); }
        ctx.restore();
      }
    });
  }

  function drawNose(ctx, av, f) {
    var ny = f.jy - 26, s = av.skin, dk = shade(s, -0.28);
    ctx.save();
    switch (av.nose) {
      case 'kemerli':
        ctx.beginPath(); ctx.moveTo(2, ny - 20); ctx.bezierCurveTo(8, ny - 12, 6, ny - 6, 9, ny + 4);
        ctx.quadraticCurveTo(10, ny + 10, 2, ny + 10); stroke(ctx, 2.6);
        ctx.beginPath(); ctx.ellipse(-4, ny + 8, 2.6, 1.6, 0.3, 0, Math.PI * 2); ctx.fillStyle = dk; ctx.fill();
        break;
      case 'kalkik':
        ctx.beginPath(); ctx.ellipse(0, ny + 4, 7, 5.5, 0, 0, Math.PI * 2); ctx.fillStyle = shade(s, 0.08); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-6, ny + 6); ctx.quadraticCurveTo(0, ny + 11, 6, ny + 6); stroke(ctx, 2.4);
        ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(-3, ny + 6, 1.5, 0, 7); ctx.arc(3, ny + 6, 1.5, 0, 7); ctx.fill();
        break;
      case 'iri':
        ctx.beginPath(); ctx.ellipse(1, ny + 3, 11, 9, 0, 0, Math.PI * 2);
        ctx.fillStyle = vgrad(ctx, ny - 6, ny + 12, shade(s, 0.05), shade(s, -0.15)); ctx.fill(); stroke(ctx, 2.4);
        ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(-3, ny - 1, 4, 2.5, -0.4, 0, 7); ctx.fill();
        ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(-4, ny + 8, 2.4, 1.6, 0, 0, 7); ctx.ellipse(6, ny + 8, 2.4, 1.6, 0, 0, 7); ctx.fill();
        break;
      case 'ince':
        ctx.beginPath(); ctx.moveTo(1, ny - 14); ctx.lineTo(4, ny + 6); ctx.quadraticCurveTo(3, ny + 9, -1, ny + 8); stroke(ctx, 2);
        break;
      default:
        ctx.beginPath(); ctx.moveTo(3, ny - 12); ctx.quadraticCurveTo(7, ny, 7, ny + 5); ctx.quadraticCurveTo(5, ny + 10, -1, ny + 9); stroke(ctx, 2.5);
        ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(-4, ny + 7, 2.2, 1.4, 0.2, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function drawMouth(ctx, av, f, ex) {
    var my = f.jy - 6, expr = ex.expr, style = av.mouth;
    var lip = mix(av.skin, '#b0413a', 0.55);
    var m = expr === 'normal' || expr === 'blink' ? style : expr;
    ctx.save();
    switch (m) {
      case 'happy':
      case 'kahkaha':
        ctx.beginPath(); ctx.moveTo(-13, my - 2); ctx.quadraticCurveTo(0, my - 1, 13, my - 2); ctx.quadraticCurveTo(12, my + 15, 0, my + 15); ctx.quadraticCurveTo(-12, my + 15, -13, my - 2); ctx.closePath();
        ctx.fillStyle = '#5a1e1a'; ctx.fill();
        ctx.save(); ctx.clip();
        ctx.fillStyle = '#fff'; ctx.fillRect(-13, my - 3, 26, 5);
        ctx.fillStyle = '#d0605a'; ctx.beginPath(); ctx.ellipse(0, my + 14, 8, 5, 0, 0, 7); ctx.fill();
        ctx.restore();
        stroke(ctx, 2.6);
        break;
      case 'shock':
        ctx.beginPath(); ctx.ellipse(0, my + 5, 6, 8, 0, 0, Math.PI * 2); ctx.fillStyle = '#5a1e1a'; ctx.fill(); stroke(ctx, 2.6);
        break;
      case 'angry':
      case 'somurtkan':
        ctx.beginPath(); ctx.moveTo(-10, my + 6); ctx.quadraticCurveTo(0, my - 2, 10, my + 6); stroke(ctx, 2.8);
        break;
      case 'sad':
        ctx.beginPath(); ctx.moveTo(-9, my + 6); ctx.quadraticCurveTo(0, my, 9, my + 6); stroke(ctx, 2.6);
        break;
      case 'smug':
      case 'sirit':
        ctx.beginPath(); ctx.moveTo(-10, my + 2); ctx.quadraticCurveTo(2, my + 6, 12, my - 3); stroke(ctx, 2.8);
        ctx.beginPath(); ctx.moveTo(10, my - 5); ctx.quadraticCurveTo(13, my - 2, 12, my + 1); stroke(ctx, 1.8);
        break;
      case 'duz':
        ctx.beginPath(); ctx.moveTo(-9, my + 2); ctx.lineTo(9, my + 2); stroke(ctx, 2.6);
        break;
      case 'dudak':
        ctx.beginPath(); ctx.moveTo(-12, my + 2); ctx.quadraticCurveTo(-5, my - 4, 0, my - 1); ctx.quadraticCurveTo(5, my - 4, 12, my + 2);
        ctx.quadraticCurveTo(0, my + 12, -12, my + 2); ctx.closePath();
        ctx.fillStyle = mix(lip, '#c0392b', 0.4); ctx.fill(); stroke(ctx, 2.2);
        ctx.beginPath(); ctx.moveTo(-11, my + 2); ctx.quadraticCurveTo(0, my + 4, 11, my + 2); stroke(ctx, 1.6);
        ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(3, my + 6, 3, 1.4, 0, 0, 7); ctx.fill();
        break;
      default:
        ctx.beginPath(); ctx.moveTo(-11, my); ctx.quadraticCurveTo(0, my + 9, 11, my); stroke(ctx, 2.8);
        ctx.beginPath(); ctx.moveTo(-5, my + 9); ctx.quadraticCurveTo(0, my + 11, 5, my + 9); stroke(ctx, 1.4, rgba(OL, 0.4));
    }
    ctx.restore();
  }

  function mustachePath(ctx, kind, my) {
    ctx.beginPath();
    switch (kind) {
      case 'kaytan':
        ctx.moveTo(0, my - 10);
        ctx.bezierCurveTo(8, my - 14, 18, my - 8, 22, my - 4);
        ctx.bezierCurveTo(28, my - 2, 32, my - 10, 28, my - 14);
        ctx.bezierCurveTo(34, my - 12, 34, my + 2, 24, my + 2);
        ctx.bezierCurveTo(16, my + 2, 8, my - 3, 0, my - 3);
        ctx.bezierCurveTo(-8, my - 3, -16, my + 2, -24, my + 2);
        ctx.bezierCurveTo(-34, my + 2, -34, my - 12, -28, my - 14);
        ctx.bezierCurveTo(-32, my - 10, -28, my - 2, -22, my - 4);
        ctx.bezierCurveTo(-18, my - 8, -8, my - 14, 0, my - 10);
        break;
      case 'pala':
        ctx.moveTo(0, my - 12);
        ctx.bezierCurveTo(14, my - 16, 24, my - 8, 25, my + 6);
        ctx.quadraticCurveTo(22, my + 14, 17, my + 12);
        ctx.quadraticCurveTo(12, my + 2, 0, my + 1);
        ctx.quadraticCurveTo(-12, my + 2, -17, my + 12);
        ctx.quadraticCurveTo(-22, my + 14, -25, my + 6);
        ctx.bezierCurveTo(-24, my - 8, -14, my - 16, 0, my - 12);
        break;
      case 'firca':
        ctx.moveTo(-15, my - 12); ctx.lineTo(15, my - 12); ctx.lineTo(17, my - 1); ctx.lineTo(-17, my - 1);
        break;
      case 'ince':
        ctx.moveTo(-16, my - 4); ctx.quadraticCurveTo(0, my - 11, 16, my - 4); ctx.quadraticCurveTo(0, my - 7, -16, my - 4);
        break;
      case 'atnali':
        ctx.moveTo(-14, my - 12); ctx.quadraticCurveTo(0, my - 16, 14, my - 12);
        ctx.lineTo(17, my + 22); ctx.lineTo(12, my + 22); ctx.lineTo(10, my - 3);
        ctx.quadraticCurveTo(0, my - 6, -10, my - 3); ctx.lineTo(-12, my + 22); ctx.lineTo(-17, my + 22);
        break;
    }
    ctx.closePath();
  }

  function drawMustache(ctx, av, f) {
    if (av.mustache === 'yok') return;
    var my = f.jy - 6;
    mustachePath(ctx, av.mustache, my);
    fillStroke(ctx, vgrad(ctx, my - 14, my + 10, shade(av.hairColor, 0.1), shade(av.hairColor, -0.2)), av.mustache === 'ince' ? 1.6 : 2.4);
    if (av.mustache !== 'ince' && av.mustache !== 'firca') {
      ctx.save(); ctx.strokeStyle = rgba(shade(av.hairColor, 0.4), 0.5); ctx.lineWidth = 1.2;
      [-1, 1].forEach(function (s) { for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(s * (4 + i * 5), my - 8); ctx.lineTo(s * (8 + i * 5), my - 2); ctx.stroke(); } });
      ctx.restore();
    }
  }

  function beardShape(ctx, f, kind) {
    var my = f.jy - 6;
    ctx.beginPath();
    if (kind === 'keci') {
      ctx.moveTo(-9, my + 12); ctx.quadraticCurveTo(0, my + 8, 9, my + 12);
      ctx.quadraticCurveTo(10, f.chin + 14, 0, f.chin + 18); ctx.quadraticCurveTo(-10, f.chin + 14, -9, my + 12);
    } else if (kind === 'favori') {
      ctx.moveTo(-f.cw, f.cy - 6); ctx.lineTo(-f.cw + 7, f.cy - 6);
      ctx.bezierCurveTo(-f.cw + 8, f.jy, -f.chw - 6, f.chin - 6, 0, f.chin - 5);
      ctx.bezierCurveTo(f.chw + 6, f.chin - 6, f.cw - 8, f.jy, f.cw - 7, f.cy - 6);
      ctx.lineTo(f.cw, f.cy - 6);
      ctx.bezierCurveTo(f.cw, f.cy + 18, f.jw + 4, f.jy - 8, f.jw, f.jy);
      ctx.bezierCurveTo(f.jw - 6, f.jy + 12, f.chw + 8, f.chin + 3, 0, f.chin + 4);
      ctx.bezierCurveTo(-f.chw - 8, f.chin + 3, -f.jw + 6, f.jy + 12, -f.jw, f.jy);
      ctx.bezierCurveTo(-f.jw - 4, f.jy - 8, -f.cw, f.cy + 18, -f.cw, f.cy - 6);
    } else {
      var drop = kind === 'kisa' ? 8 : kind === 'gur' ? 26 : 62;
      var sideTop = kind === 'kisa' ? f.cy + 2 : f.cy - 6;
      ctx.moveTo(-f.cw - 1, sideTop);
      ctx.lineTo(-f.cw + 8, sideTop);
      ctx.bezierCurveTo(-f.cw + 10, my + 2, -22, my - 8, -14, my - 4);
      ctx.quadraticCurveTo(0, my - 9, 14, my - 4);
      ctx.bezierCurveTo(22, my - 8, f.cw - 10, my + 2, f.cw - 8, sideTop);
      ctx.lineTo(f.cw + 1, sideTop);
      ctx.bezierCurveTo(f.cw + 2, f.jy, f.jw + 6, f.chin, kind === 'dede' ? 14 : f.chw + 4, f.chin + drop);
      ctx.quadraticCurveTo(0, f.chin + drop + (kind === 'dede' ? 14 : 6), kind === 'dede' ? -14 : -f.chw - 4, f.chin + drop);
      ctx.bezierCurveTo(-f.jw - 6, f.chin, -f.cw - 2, f.jy, -f.cw - 1, sideTop);
      // ağız boşluğu
      ctx.moveTo(-12, my + 1); ctx.quadraticCurveTo(0, my + 14, 12, my + 1); ctx.quadraticCurveTo(0, my + 6, -12, my + 1);
    }
    ctx.closePath();
  }

  function drawBeard(ctx, av, f) {
    var k = av.beard;
    if (k === 'yok') return;
    var hc = av.hairColor;
    if (k === 'kirli') {
      ctx.save(); facePath(ctx, f); ctx.clip();
      ctx.fillStyle = rgba(shade(hc, -0.1), 0.22);
      ctx.beginPath(); ctx.moveTo(-f.cw, f.cy + 8); ctx.bezierCurveTo(-f.cw + 6, f.jy - 18, -16, f.jy - 16, 0, f.jy - 18);
      ctx.bezierCurveTo(16, f.jy - 16, f.cw - 6, f.jy - 18, f.cw, f.cy + 8); ctx.lineTo(f.cw, f.chin + 10); ctx.lineTo(-f.cw, f.chin + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(shade(hc, -0.2), 0.55);
      for (var i = 0; i < 160; i++) {
        var x = -f.cw + ((i * 47) % (2 * f.cw)), y = f.jy - 18 + ((i * 29) % (f.chin - f.jy + 22));
        ctx.fillRect(x, y, 1.4, 1.4);
      }
      ctx.restore();
      return;
    }
    beardShape(ctx, f, k);
    ctx.fillStyle = vgrad(ctx, f.cy, f.chin + 60, shade(hc, 0.06), shade(hc, -0.22));
    ctx.fill('evenodd'); stroke(ctx, 2.4);
    ctx.save(); beardShape(ctx, f, k); ctx.clip('evenodd');
    ctx.strokeStyle = rgba(shade(hc, 0.4), 0.45); ctx.lineWidth = 1.3;
    for (var j = 0; j < 14; j++) {
      var bx = -f.cw + 6 + j * (2 * f.cw - 12) / 13, by = f.jy + (j % 3) * 7;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 2, by + 8, bx - 1, by + 14); ctx.stroke();
    }
    ctx.restore();
  }

  function drawGlasses(ctx, av, f) {
    var g = av.glasses, y = -6;
    if (g === 'yok') return;
    ctx.save();
    if (g === 'yuvarlak') {
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(s * 17, y, 11, 0, Math.PI * 2); ctx.fillStyle = 'rgba(200,230,255,.18)'; ctx.fill(); stroke(ctx, 2.2, '#8a6a2a'); });
      ctx.beginPath(); ctx.moveTo(-6, y - 2); ctx.quadraticCurveTo(0, y - 6, 6, y - 2); stroke(ctx, 2.2, '#8a6a2a');
      ctx.beginPath(); ctx.moveTo(-28, y - 2); ctx.lineTo(-f.cw, y - 4); ctx.moveTo(28, y - 2); ctx.lineTo(f.cw, y - 4); stroke(ctx, 2, '#8a6a2a');
    } else if (g === 'kalin' || g === 'gunes' || g === 'kedi') {
      var col = g === 'kedi' ? '#b0303a' : '#17120f';
      [-1, 1].forEach(function (s) {
        ctx.beginPath();
        if (g === 'kedi') {
          ctx.moveTo(s * 5, y - 7); ctx.lineTo(s * 30, y - 11); ctx.quadraticCurveTo(s * 30, y + 9, s * 17, y + 9); ctx.quadraticCurveTo(s * 5, y + 9, s * 5, y - 7);
        } else if (g === 'gunes') {
          ctx.moveTo(s * 5, y - 8); ctx.lineTo(s * 29, y - 9); ctx.quadraticCurveTo(s * 30, y + 12, s * 17, y + 12); ctx.quadraticCurveTo(s * 5, y + 10, s * 5, y - 8);
        } else {
          ctx.rect(s > 0 ? 5 : -29, y - 9, 24, 17);
        }
        ctx.closePath();
        if (g === 'gunes') { ctx.fillStyle = vgrad(ctx, y - 9, y + 12, '#3a3f52', '#101218'); ctx.fill(); }
        else { ctx.fillStyle = 'rgba(200,230,255,.16)'; ctx.fill(); }
        ctx.lineWidth = g === 'gunes' ? 2.4 : 4; ctx.strokeStyle = col; ctx.lineJoin = 'round'; ctx.stroke();
        if (g === 'gunes') { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(s * 13, y - 3, 5, 2, -0.5, 0, 7); ctx.fill(); }
      });
      ctx.beginPath(); ctx.moveTo(-5, y - 3); ctx.lineTo(5, y - 3); stroke(ctx, 3, col);
      ctx.beginPath(); ctx.moveTo(-29, y - 5); ctx.lineTo(-f.cw, y - 6); ctx.moveTo(29, y - 5); ctx.lineTo(f.cw, y - 6); stroke(ctx, 2.5, col);
    } else if (g === 'okuma') {
      var yy = y + 7;
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 6, yy - 3); ctx.lineTo(s * 28, yy - 3); ctx.quadraticCurveTo(s * 27, yy + 8, s * 17, yy + 8); ctx.quadraticCurveTo(s * 7, yy + 8, s * 6, yy - 3); ctx.closePath(); ctx.fillStyle = 'rgba(200,230,255,.2)'; ctx.fill(); stroke(ctx, 2, '#b08a3a'); });
      ctx.beginPath(); ctx.moveTo(-6, yy - 3); ctx.quadraticCurveTo(0, yy - 7, 6, yy - 3); stroke(ctx, 2, '#b08a3a');
      ctx.beginPath(); ctx.moveTo(-28, yy - 3); ctx.lineTo(-f.cw, y - 4); ctx.moveTo(28, yy - 3); ctx.lineTo(f.cw, y - 4); stroke(ctx, 1.6, '#b08a3a');
    } else if (g === 'monokl') {
      ctx.beginPath(); ctx.arc(17, y, 12, 0, Math.PI * 2); ctx.fillStyle = 'rgba(200,230,255,.2)'; ctx.fill(); stroke(ctx, 2.6, '#c9a23a');
      ctx.beginPath(); ctx.moveTo(27, y + 7); ctx.bezierCurveTo(40, 30, 30, 60, 18, 80); stroke(ctx, 1.3, '#c9a23a');
    }
    ctx.restore();
  }

  function drawDetail(ctx, av, f, ex) {
    var d = av.detail;
    ctx.save();
    if (d === 'allik' || ex.expr === 'happy') {
      ctx.fillStyle = rgba('#ff6a5a', d === 'allik' ? 0.28 : 0.16);
      ctx.beginPath(); ctx.ellipse(-24, 12, 9, 5, 0, 0, 7); ctx.ellipse(24, 12, 9, 5, 0, 0, 7); ctx.fill();
    }
    if (d === 'cil') {
      ctx.fillStyle = rgba(shade(av.skin, -0.45), 0.7);
      [[-26, 6], [-21, 10], [-29, 12], [-17, 6], [26, 6], [21, 10], [29, 12], [17, 6], [-8, 2], [8, 2]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 1.3, 0, 7); ctx.fill(); });
    }
    if (d === 'ben') { ctx.fillStyle = '#2a1810'; ctx.beginPath(); ctx.arc(16, f.jy - 10, 2, 0, 7); ctx.fill(); }
    if (d === 'kirisik') {
      ctx.strokeStyle = rgba(shade(av.skin, -0.4), 0.7); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-14, -34); ctx.quadraticCurveTo(0, -37, 14, -34); ctx.moveTo(-10, -39); ctx.quadraticCurveTo(0, -42, 10, -39); ctx.stroke();
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 30, -8); ctx.lineTo(s * 35, -11); ctx.moveTo(s * 30, -4); ctx.lineTo(s * 35, -3); ctx.moveTo(s * 13, f.jy - 18); ctx.quadraticCurveTo(s * 18, f.jy - 10, s * 16, f.jy - 2); ctx.stroke(); });
    }
    if (d === 'yara') {
      ctx.strokeStyle = rgba('#8a3a2a', 0.7); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-24, -26); ctx.lineTo(-14, -6); ctx.stroke();
      ctx.lineWidth = 1.4; for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-25 + i * 4, -20 + i * 6); ctx.lineTo(-18 + i * 4, -22 + i * 6); ctx.stroke(); }
    }
    ctx.restore();
  }

  // ---------- KAFA ----------
  function drawEars(ctx, av, f) {
    [-1, 1].forEach(function (s) {
      ctx.beginPath(); ctx.ellipse(s * (f.cw - 1), f.cy + 2, 9, 13, s * 0.15, 0, Math.PI * 2);
      fillStroke(ctx, shade(av.skin, -0.04), 2.6);
      ctx.beginPath(); ctx.ellipse(s * (f.cw + 1), f.cy + 3, 4, 7, s * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = shade(av.skin, -0.2); ctx.fill();
    });
  }

  function drawBack(ctx, av, opt) {
    opt = opt || {};
    av = normalize(av);
    var f = FACES[av.face];
    ctx.save();
    ctx.translate(opt.hx || 0, HEAD_Y + (opt.hy || 0));
    if (opt.tilt) ctx.rotate(opt.tilt);
    drawHairBack(ctx, av, f);
    ctx.restore();
  }

  function drawHead(ctx, av, opt) {
    opt = opt || {};
    av = normalize(av);
    var f = FACES[av.face];
    var ex = { expr: opt.expr || 'normal', blink: !!opt.blink, lookX: opt.lookX || 0, lookY: opt.lookY || 0, gest: opt.gest || null, gp: opt.gp || 0 };
    ctx.save();
    ctx.translate(opt.hx || 0, HEAD_Y + (opt.hy || 0));
    if (opt.tilt) ctx.rotate(opt.tilt);
    var hatOn = av.hat !== 'yok';
    if (av.hat !== 'yazma') drawEars(ctx, av, f);
    // yüz
    facePath(ctx, f);
    var g = ctx.createRadialGradient(-14, -16, 8, 0, 0, f.cw * 1.5);
    g.addColorStop(0, shade(av.skin, 0.1)); g.addColorStop(0.7, av.skin); g.addColorStop(1, shade(av.skin, -0.14));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = rgba(shade(av.skin, -0.35), 0.18);
    ctx.beginPath(); ctx.ellipse(f.cw + 6, f.cy + 10, 18, 60, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    facePath(ctx, f); stroke(ctx);
    drawDetail(ctx, av, f, ex);
    drawBeard(ctx, av, f);
    drawEye(ctx, -17, -6, -1, av, ex);
    drawEye(ctx, 17, -6, 1, av, ex);
    drawNose(ctx, av, f);
    drawMouth(ctx, av, f, ex);
    drawMustache(ctx, av, f);
    if (av.accessory === 'kurdan') {
      ctx.beginPath(); ctx.moveTo(8, f.jy - 3); ctx.lineTo(26, f.jy - 9); stroke(ctx, 4.5); ctx.beginPath(); ctx.moveTo(8, f.jy - 3); ctx.lineTo(26, f.jy - 9); stroke(ctx, 2.4, '#e8cf97');
    }
    drawHairFront(ctx, av, f, hatOn);
    drawBrows(ctx, av, f, ex);
    drawHat(ctx, av, f);
    drawGlasses(ctx, av, f);
    if (ex.gest === 'shh' || ex.gest === 'nose') drawFinger(ctx, av, f, ex);
    ctx.restore();
  }
  // "şşş" (parmak dudakta) ve burun kaşıma için işaret parmağı
  function drawFinger(ctx, av, f, ex) {
    var skin = av.skin, nose = ex.gest === 'nose';
    var wig = nose ? Math.sin((ex.gp || 0) * 40) * 2.5 : 0;
    var x = nose ? 9 + wig : 0, y = nose ? 4 : f.jy - 16;
    ctx.save();
    // yumruk
    ctx.beginPath(); ctx.ellipse(x + (nose ? 10 : 0), y + 24, 12, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill(); stroke(ctx, 2.4);
    // parmak
    ctx.beginPath(); ctx.moveTo(x - 4, y + 18); ctx.lineTo(x - 4, y - 6); ctx.quadraticCurveTo(x, y - 12, x + 4, y - 6); ctx.lineTo(x + 4, y + 18); ctx.closePath();
    ctx.fillStyle = skin; ctx.fill(); stroke(ctx, 2.4);
    ctx.beginPath(); ctx.moveTo(x - 2.4, y - 5); ctx.quadraticCurveTo(x, y - 8, x + 2.4, y - 5); stroke(ctx, 1.2, rgba(OL, 0.4));
    ctx.restore();
  }

  // ---------- GÖVDE ----------
  function torsoPath(ctx, b) {
    var sw = b.sw, bl = b.belly;
    ctx.beginPath();
    ctx.moveTo(-b.neck - 4, -6);
    ctx.bezierCurveTo(-sw * 0.6, -2, -sw - 4, 2, -sw, 28);
    ctx.bezierCurveTo(-sw - 2 - bl * 0.6, 80, -sw + 2 - bl, 130, -sw + 4, 190);
    ctx.lineTo(sw - 4, 190);
    ctx.bezierCurveTo(sw - 2 + bl, 130, sw + 2 + bl * 0.6, 80, sw, 28);
    ctx.bezierCurveTo(sw + 4, 2, sw * 0.6, -2, b.neck + 4, -6);
    ctx.closePath();
  }

  function sleeveInfo(av) {
    av = normalize(av);
    switch (av.outfit) {
      case 'yelek': case 'aski': case 'papyon': case 'onluk': return { color: av.outfit === 'onluk' || av.outfit === 'aski' || av.outfit === 'papyon' ? av.innerColor : av.innerColor, cuff: shade(av.innerColor, -0.12), rolled: av.outfit === 'onluk' || av.outfit === 'aski' };
      case 'tisort': return { color: av.outfitColor, cuff: shade(av.outfitColor, -0.15), short: true };
      case 'esofman': return { color: av.outfitColor, cuff: shade(av.outfitColor, -0.2), stripe: '#f4f1ea' };
      default: return { color: av.outfitColor, cuff: shade(av.outfitColor, -0.2) };
    }
  }

  function shoulders(av) {
    av = normalize(av);
    var b = BODIES[av.body];
    return { l: { x: -b.sw + 8, y: 22 }, r: { x: b.sw - 8, y: 22 }, width: b.sw };
  }

  function button(ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); fillStroke(ctx, col || '#d9c79a', 1.5); }

  function drawTorso(ctx, av, opt) {
    opt = opt || {};
    av = normalize(av);
    var b = BODIES[av.body];
    var oc = av.outfitColor, ic = av.innerColor, sk = av.skin;
    ctx.save();
    if (opt.breath) ctx.translate(0, opt.breath);
    // boyun
    ctx.beginPath();
    ctx.moveTo(-b.neck, -40); ctx.lineTo(-b.neck, 2); ctx.quadraticCurveTo(0, 10, b.neck, 2); ctx.lineTo(b.neck, -40); ctx.closePath();
    fillStroke(ctx, shade(sk, -0.08));
    ctx.save(); ctx.beginPath(); ctx.rect(-b.neck, -40, b.neck * 2, 50); ctx.clip();
    ctx.fillStyle = rgba(shade(sk, -0.5), 0.25); ctx.beginPath(); ctx.ellipse(0, -30, b.neck + 4, 12, 0, 0, 7); ctx.fill(); ctx.restore();

    var base = function (col) {
      torsoPath(ctx, b);
      var g = ctx.createLinearGradient(-b.sw, 0, b.sw, 0);
      g.addColorStop(0, shade(col, 0.08)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, -0.22));
      fillStroke(ctx, g);
    };
    var vneck = function (col, depth, w) {
      ctx.beginPath(); ctx.moveTo(-w, -4); ctx.lineTo(0, depth); ctx.lineTo(w, -4); ctx.quadraticCurveTo(0, 4, -w, -4); ctx.closePath(); fillStroke(ctx, col, 2.4);
    };
    var collar = function (col) {
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(s * (b.neck + 6), -8); ctx.lineTo(s * (b.neck + 12), 6); ctx.lineTo(s * 4, 18); ctx.closePath(); fillStroke(ctx, shade(col, 0.1), 2.2); });
    };
    switch (av.outfit) {
      case 'yelek': {
        base(ic); collar(ic);
        [-1, 1].forEach(function (s) {
          ctx.beginPath(); ctx.moveTo(s * (b.neck + 4), -4); ctx.lineTo(s * 3, 70); ctx.lineTo(s * 4, 190); ctx.lineTo(s * (b.sw - 4), 190);
          ctx.bezierCurveTo(s * (b.sw - 6 + b.belly), 120, s * (b.sw - 10), 60, s * (b.sw - 16), 26);
          ctx.quadraticCurveTo(s * (b.sw * 0.5), 6, s * (b.neck + 4), -4); ctx.closePath();
          fillStroke(ctx, vgrad(ctx, 0, 190, shade(oc, 0.1), shade(oc, -0.2)));
        });
        for (var i = 0; i < 4; i++) button(ctx, -1, 84 + i * 22, 3);
        ctx.beginPath(); ctx.moveTo(-b.sw + 22, 100); ctx.lineTo(-b.sw + 40, 100); stroke(ctx, 2, shade(oc, -0.4));
        break;
      }
      case 'takim': {
        base(oc);
        vneck('#f4f1ea', 74, b.neck + 8);
        // kravat
        ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(6, 4); ctx.lineTo(4, 14); ctx.lineTo(-4, 14); ctx.closePath(); fillStroke(ctx, shade(ic, 0.05), 2);
        ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(4, 14); ctx.lineTo(9, 70); ctx.lineTo(0, 82); ctx.lineTo(-9, 70); ctx.closePath(); fillStroke(ctx, vgrad(ctx, 14, 82, ic, shade(ic, -0.2)), 2);
        ctx.save(); ctx.strokeStyle = rgba(shade(ic, 0.35), 0.6); ctx.lineWidth = 2; for (var d = 0; d < 4; d++) { ctx.beginPath(); ctx.moveTo(-7, 26 + d * 14); ctx.lineTo(7, 20 + d * 14); ctx.stroke(); } ctx.restore();
        // yakalar
        [-1, 1].forEach(function (s) {
          ctx.beginPath(); ctx.moveTo(s * (b.neck + 6), -6); ctx.lineTo(s * (b.neck + 18), 24); ctx.lineTo(s * (b.neck + 10), 34); ctx.lineTo(s * 2, 90); ctx.lineTo(s * 12, 90); ctx.lineTo(s * (b.neck + 26), 30); ctx.lineTo(s * (b.neck + 16), -2); ctx.closePath();
          fillStroke(ctx, shade(oc, -0.12), 2.2);
        });
        button(ctx, 4, 112, 3.5, shade(oc, -0.4)); button(ctx, 4, 138, 3.5, shade(oc, -0.4));
        if (av.accessory !== 'cicek') { ctx.beginPath(); ctx.moveTo(b.sw - 34, 52); ctx.lineTo(b.sw - 22, 50); ctx.lineTo(b.sw - 24, 58); ctx.closePath(); fillStroke(ctx, '#f4f1ea', 1.6); }
        break;
      }
      case 'hirka': {
        base(ic);
        ctx.beginPath(); ctx.arc(0, -4, b.neck + 4, 0.1, Math.PI - 0.1); stroke(ctx, 3, shade(ic, -0.25));
        [-1, 1].forEach(function (s) {
          ctx.beginPath(); ctx.moveTo(s * (b.neck + 4), -6); ctx.bezierCurveTo(s * 12, 40, s * 14, 100, s * 16, 190); ctx.lineTo(s * (b.sw - 4), 190);
          ctx.bezierCurveTo(s * (b.sw + b.belly), 120, s * (b.sw + 2), 60, s * b.sw, 28); ctx.bezierCurveTo(s * (b.sw + 4), 2, s * b.sw * 0.6, -2, s * (b.neck + 4), -6); ctx.closePath();
          fillStroke(ctx, vgrad(ctx, 0, 190, shade(oc, 0.08), shade(oc, -0.2)));
          ctx.save(); ctx.clip(); ctx.strokeStyle = rgba(shade(oc, -0.35), 0.35); ctx.lineWidth = 1.5;
          for (var y = 0; y < 190; y += 6) { ctx.beginPath(); ctx.moveTo(-b.sw - 10, y); ctx.lineTo(b.sw + 10, y); ctx.stroke(); } ctx.restore();
          ctx.beginPath(); ctx.moveTo(s * (b.neck + 4), -6); ctx.bezierCurveTo(s * 12, 40, s * 14, 100, s * 16, 190); stroke(ctx, 6, shade(oc, -0.12)); ctx.beginPath(); ctx.moveTo(s * (b.neck + 4), -6); ctx.bezierCurveTo(s * 12, 40, s * 14, 100, s * 16, 190); stroke(ctx, 1.5);
        });
        for (var bt = 0; bt < 4; bt++) button(ctx, -16 - bt * 0.5, 60 + bt * 30, 3.4, '#e8d9b0');
        break;
      }
      case 'kazak': {
        base(oc);
        ctx.save(); torsoPath(ctx, b); ctx.clip();
        ctx.fillStyle = ic; ctx.fillRect(-b.sw - 10, 36, 2 * b.sw + 20, 26);
        ctx.fillStyle = shade(oc, -0.1);
        for (var z = -b.sw - 10; z < b.sw + 10; z += 12) {
          ctx.beginPath(); ctx.moveTo(z, 62); ctx.lineTo(z + 6, 46); ctx.lineTo(z + 12, 62); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(z, 36); ctx.lineTo(z + 6, 44); ctx.lineTo(z + 12, 36); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = rgba(shade(ic, 0), 0.9);
        for (var dz = -b.sw; dz < b.sw; dz += 24) { ctx.beginPath(); ctx.arc(dz + 6, 80, 2.4, 0, 7); ctx.fill(); }
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(-b.neck - 6, -6); ctx.quadraticCurveTo(0, 14, b.neck + 6, -6); ctx.lineTo(b.neck + 2, -12); ctx.quadraticCurveTo(0, 4, -b.neck - 2, -12); ctx.closePath();
        fillStroke(ctx, shade(oc, -0.1), 2.2);
        break;
      }
      case 'onluk': {
        base(ic); collar(ic);
        ctx.beginPath(); ctx.moveTo(-b.sw * 0.55, 30); ctx.lineTo(b.sw * 0.55, 30); ctx.lineTo(b.sw * 0.68 + b.belly * 0.5, 190); ctx.lineTo(-b.sw * 0.68 - b.belly * 0.5, 190); ctx.closePath();
        fillStroke(ctx, vgrad(ctx, 30, 190, shade(oc, 0.12), shade(oc, -0.15)));
        [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * b.sw * 0.5, 32); ctx.lineTo(s * (b.neck + 2), -4); stroke(ctx, 6, shade(oc, -0.1)); ctx.beginPath(); ctx.moveTo(s * b.sw * 0.5, 32); ctx.lineTo(s * (b.neck + 2), -4); stroke(ctx, 1.4); });
        ctx.beginPath(); ctx.rect(-22, 100, 44, 30); fillStroke(ctx, shade(oc, -0.1), 2);
        // cebe sıkışmış çay kaşığı
        ctx.beginPath(); ctx.moveTo(10, 104); ctx.lineTo(14, 84); stroke(ctx, 2.6, '#c8c8c8'); ctx.beginPath(); ctx.ellipse(14.5, 82, 2.4, 3.4, 0.2, 0, 7); fillStroke(ctx, '#d8d8d8', 1.2);
        break;
      }
      case 'aski': {
        base(ic); collar(ic);
        [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * (b.sw - 22), 2); ctx.bezierCurveTo(s * (b.sw - 24), 60, s * 22, 120, s * 20, 190); stroke(ctx, 8, oc); ctx.beginPath(); ctx.moveTo(s * (b.sw - 22), 2); ctx.bezierCurveTo(s * (b.sw - 24), 60, s * 22, 120, s * 20, 190); stroke(ctx, 1.2, shade(oc, -0.5)); });
        for (var a2 = 0; a2 < 4; a2++) button(ctx, 0, 40 + a2 * 26, 2.6, '#eee');
        break;
      }
      case 'deri': {
        base(oc);
        vneck(ic, 50, b.neck + 4);
        [-1, 1].forEach(function (s) {
          ctx.beginPath(); ctx.moveTo(s * (b.neck + 2), -8); ctx.lineTo(s * (b.neck + 26), 8); ctx.lineTo(s * (b.neck + 22), 44); ctx.lineTo(s * 6, 60); ctx.closePath();
          fillStroke(ctx, shade(oc, 0.08), 2.4);
        });
        ctx.beginPath(); ctx.moveTo(4, 60); ctx.lineTo(6, 190); stroke(ctx, 2.6, '#9a9a9a');
        ctx.save(); torsoPath(ctx, b); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.16)';
        ctx.beginPath(); ctx.ellipse(-b.sw * 0.5, 80, 8, 40, 0.1, 0, 7); ctx.fill(); ctx.restore();
        break;
      }
      case 'esofman': {
        base(oc);
        [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * (b.sw - 6), 20); ctx.lineTo(s * (b.sw - 4), 190); stroke(ctx, 5, '#f4f1ea'); });
        ctx.beginPath(); ctx.moveTo(-b.neck - 4, -10); ctx.lineTo(-b.neck - 2, 6); ctx.quadraticCurveTo(0, 12, b.neck + 2, 6); ctx.lineTo(b.neck + 4, -10); ctx.closePath(); fillStroke(ctx, shade(oc, -0.1), 2.2);
        ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 190); stroke(ctx, 2.2, '#cfcfcf');
        ctx.beginPath(); ctx.rect(-3, 24, 6, 10); fillStroke(ctx, '#d0d0d0', 1.4);
        break;
      }
      case 'balikci': {
        base(oc);
        ctx.beginPath(); ctx.moveTo(-b.neck - 6, -34); ctx.lineTo(-b.neck - 8, 4); ctx.quadraticCurveTo(0, 14, b.neck + 8, 4); ctx.lineTo(b.neck + 6, -34); ctx.quadraticCurveTo(0, -28, -b.neck - 6, -34); ctx.closePath();
        fillStroke(ctx, vgrad(ctx, -34, 10, shade(oc, 0.1), shade(oc, -0.1)));
        ctx.save(); ctx.clip(); ctx.strokeStyle = rgba(shade(oc, -0.4), 0.45); ctx.lineWidth = 1.4; for (var rb = -b.neck - 6; rb < b.neck + 8; rb += 5) { ctx.beginPath(); ctx.moveTo(rb, -34); ctx.lineTo(rb, 10); ctx.stroke(); } ctx.restore();
        break;
      }
      case 'kaban': {
        base(oc);
        [-1, 1].forEach(function (s) {
          ctx.beginPath(); ctx.moveTo(s * (b.neck - 2), -16); ctx.lineTo(s * (b.sw - 6), 10); ctx.lineTo(s * (b.neck + 14), 56); ctx.lineTo(s * 2, 40); ctx.closePath();
          fillStroke(ctx, shade(oc, 0.1), 2.4);
        });
        for (var r2 = 0; r2 < 3; r2++) { button(ctx, -18, 80 + r2 * 32, 4.2, '#2a2a2a'); button(ctx, 22, 80 + r2 * 32, 4.2, '#2a2a2a'); }
        break;
      }
      case 'papyon': {
        base('#f4f1ea'); collar('#f4f1ea');
        [-1, 1].forEach(function (s) {
          ctx.beginPath(); ctx.moveTo(s * (b.neck + 6), -2); ctx.lineTo(s * 4, 54); ctx.lineTo(s * 4, 190); ctx.lineTo(s * (b.sw - 4), 190);
          ctx.bezierCurveTo(s * (b.sw - 6 + b.belly), 120, s * (b.sw - 10), 60, s * (b.sw - 18), 26); ctx.quadraticCurveTo(s * b.sw * 0.5, 6, s * (b.neck + 6), -2); ctx.closePath();
          fillStroke(ctx, vgrad(ctx, 0, 190, shade(oc, 0.12), shade(oc, -0.2)));
        });
        for (var pb = 0; pb < 4; pb++) button(ctx, 0, 70 + pb * 22, 3, '#e1b44a');
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-16, 4); ctx.lineTo(-16, 22); ctx.closePath(); fillStroke(ctx, ic, 2);
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(16, 4); ctx.lineTo(16, 22); ctx.closePath(); fillStroke(ctx, ic, 2);
        ctx.beginPath(); ctx.arc(0, 12, 4, 0, 7); fillStroke(ctx, shade(ic, -0.1), 2);
        break;
      }
      case 'tisort': {
        base(oc);
        ctx.beginPath(); ctx.arc(0, -6, b.neck + 4, 0.15, Math.PI - 0.15); stroke(ctx, 3.5, shade(oc, -0.2));
        // göğüste çay bardağı baskısı
        ctx.save(); ctx.translate(0, 70);
        ctx.beginPath(); ctx.moveTo(-9, -14); ctx.quadraticCurveTo(-4, 0, -9, 14); ctx.lineTo(9, 14); ctx.quadraticCurveTo(4, 0, 9, -14); ctx.closePath();
        fillStroke(ctx, 'rgba(255,255,255,.85)', 2); ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-3, 2, -8, 13); ctx.lineTo(8, 13); ctx.quadraticCurveTo(3, 2, 6, -4); ctx.closePath(); ctx.fillStyle = '#b8401f'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 17, 16, 3.5, 0, 0, 7); fillStroke(ctx, 'rgba(255,255,255,.85)', 2);
        ctx.restore();
        break;
      }
    }
    // aksesuarlar
    var acc = av.accessory;
    if (acc === 'saat' && (av.outfit === 'yelek' || av.outfit === 'papyon' || av.outfit === 'takim' || av.outfit === 'kaban')) {
      ctx.beginPath(); ctx.moveTo(0, 98); ctx.quadraticCurveTo(-18, 118, -b.sw + 30, 104); stroke(ctx, 2.2, '#e1b44a');
      ctx.beginPath(); ctx.arc(-b.sw + 28, 104, 5, 0, 7); fillStroke(ctx, '#e1b44a', 1.6);
    } else if (acc === 'saat') {
      ctx.beginPath(); ctx.arc(-b.sw * 0.45, 60, 7, 0, 7); fillStroke(ctx, '#e1b44a', 2); ctx.beginPath(); ctx.arc(-b.sw * 0.45, 60, 4.5, 0, 7); ctx.fillStyle = '#fffbe8'; ctx.fill();
    }
    if (acc === 'cicek') {
      var cx = b.sw * 0.45, cy = 44;
      ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx - 4, cy + 18); stroke(ctx, 2.4, '#3d6b2a');
      for (var pe = 0; pe < 7; pe++) { var pa = pe / 7 * Math.PI * 2; ctx.beginPath(); ctx.arc(cx + Math.cos(pa) * 5, cy + Math.sin(pa) * 4, 4, 0, 7); ctx.fillStyle = pe % 2 ? '#d22d3a' : '#e8505a'; ctx.fill(); }
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); stroke(ctx, 1.4);
    }
    if (acc === 'nazar') {
      var nx = b.sw * 0.42, ny = 48;
      [['#1d4fa8', 8], ['#ffffff', 5.4], ['#7ec4f0', 3.6], ['#111', 1.8]].forEach(function (c, i) { ctx.beginPath(); ctx.arc(nx, ny, c[1], 0, 7); ctx.fillStyle = c[0]; ctx.fill(); if (i === 0) stroke(ctx, 1.6); });
    }
    if (acc === 'kolye') {
      ctx.beginPath(); ctx.moveTo(-b.neck - 2, -2); ctx.quadraticCurveTo(0, 34, b.neck + 2, -2); stroke(ctx, 2, '#e1b44a');
      ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(-5, 26); ctx.lineTo(0, 34); ctx.lineTo(5, 26); ctx.closePath(); fillStroke(ctx, '#e1b44a', 1.4);
    }
    if (acc === 'rozet') {
      ctx.beginPath(); ctx.arc(-b.sw * 0.42, 50, 9, 0, 7); fillStroke(ctx, '#d64236', 2);
      ctx.fillStyle = '#fff'; ctx.beginPath();
      for (var st = 0; st < 10; st++) { var ra = st % 2 ? 2.4 : 5.6, an = -Math.PI / 2 + st * Math.PI / 5; ctx.lineTo(-b.sw * 0.42 + Math.cos(an) * ra, 50 + Math.sin(an) * ra); }
      ctx.closePath(); ctx.fill();
    }
    if (acc === 'atki') {
      ctx.beginPath(); ctx.moveTo(-b.neck - 10, -14); ctx.quadraticCurveTo(0, 22, b.neck + 10, -14); ctx.lineTo(b.neck + 14, 4); ctx.quadraticCurveTo(0, 34, -b.neck - 14, 4); ctx.closePath();
      fillStroke(ctx, ic);
      ctx.beginPath(); ctx.moveTo(8, 16); ctx.lineTo(22, 16); ctx.lineTo(26, 100); ctx.lineTo(10, 100); ctx.closePath(); fillStroke(ctx, ic);
      ctx.save(); ctx.clip(); ctx.fillStyle = shade(ic, -0.25); for (var sy = 24; sy < 100; sy += 16) ctx.fillRect(0, sy, 40, 6); ctx.restore();
      ctx.save(); ctx.strokeStyle = OL; ctx.lineWidth = 1.5; for (var fr = 0; fr < 5; fr++) { ctx.beginPath(); ctx.moveTo(11 + fr * 3.5, 100); ctx.lineTo(11 + fr * 3.5, 108); ctx.stroke(); } ctx.restore();
    }
    if (acc === 'kulaklik') {
      ctx.beginPath(); ctx.moveTo(-b.neck - 12, 0); ctx.quadraticCurveTo(0, 28, b.neck + 12, 0); stroke(ctx, 6, '#2a2a30');
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.ellipse(s * (b.neck + 12), -2, 9, 12, 0, 0, 7); fillStroke(ctx, '#2a2a30', 2); ctx.beginPath(); ctx.ellipse(s * (b.neck + 12), -2, 4, 6, 0, 0, 7); ctx.fillStyle = '#e74c3c'; ctx.fill(); });
    }
    ctx.restore();
  }

  // ---------- EL ----------
  var BEAD = { kehribar: ['#e8a33a', '#b8661a'], oltu: ['#2a2a2e', '#0c0c10'], turkuaz: ['#3cc0c0', '#1a7f86'] };
  function drawHand(ctx, av, x, y, ang, s, opt) {
    opt = opt || {};
    av = normalize(av);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang || 0); ctx.scale(s, s);
    var sk = av.skin;
    if (opt.prop && av.handProp !== 'yok' && BEAD[av.handProp]) {
      var cols = BEAD[av.handProp];
      var sw = opt.swing || 0;
      for (var i = 0; i < 11; i++) {
        var t = i / 10;
        var bx = -4 + Math.sin(t * Math.PI) * (10 + sw * 4) , by = 6 + t * 30;
        ctx.beginPath(); ctx.arc(bx, by, 3, 0, 7); ctx.fillStyle = i % 2 ? cols[0] : cols[1]; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = OL; ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-4, 36); ctx.lineTo(-4, 46); stroke(ctx, 2, cols[1]);
      ctx.beginPath(); ctx.arc(-4, 48, 3, 0, 7); ctx.fillStyle = '#f2c94c'; ctx.fill();
    }
    // avuç + parmaklar (eldivensi, sevimli)
    ctx.beginPath();
    ctx.moveTo(-9, -6);
    ctx.bezierCurveTo(-12, 6, -10, 14, -2, 15);
    ctx.bezierCurveTo(6, 16, 12, 10, 11, 0);
    ctx.bezierCurveTo(10, -8, 4, -11, -2, -11);
    ctx.bezierCurveTo(-6, -11, -8, -9, -9, -6);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, -11, 16, shade(sk, 0.08), shade(sk, -0.12)); ctx.fill(); stroke(ctx, 2.4);
    if (opt.open) {
      for (var f = 0; f < 4; f++) {
        ctx.beginPath(); ctx.ellipse(-6 + f * 5, 18, 2.6, 6, 0, 0, 7); ctx.fillStyle = sk; ctx.fill(); stroke(ctx, 1.6);
      }
    } else {
      ctx.save(); ctx.strokeStyle = rgba(shade(sk, -0.5), 0.6); ctx.lineWidth = 1.4;
      for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-6 + k * 5, 8); ctx.lineTo(-6 + k * 5, 14); ctx.stroke(); }
      ctx.restore();
    }
    // başparmak
    ctx.beginPath(); ctx.ellipse(-10, -2, 4, 7, -0.6, 0, 7); ctx.fillStyle = shade(sk, 0.02); ctx.fill(); stroke(ctx, 2);
    ctx.restore();
  }

  // ---------- TAM PORTRE (önizleme / lobi) ----------
  function drawFull(ctx, av, opt) {
    opt = opt || {};
    av = normalize(av);
    var sh = shoulders(av), sl = sleeveInfo(av);
    drawBack(ctx, av, opt);
    drawTorso(ctx, av, opt);
    if (opt.arms !== false) {
      // dinlenen kollar (önizleme için)
      [-1, 1].forEach(function (s) {
        var p0 = s < 0 ? sh.l : sh.r;
        var hx = s * (sh.width * 0.42), hy = 132;
        drawArm(ctx, av, p0.x, p0.y + (opt.breath || 0), p0.x + s * 18, 92, hx, hy, 1);
        drawHand(ctx, av, hx, hy, s * 0.5, 1, { prop: s > 0 });
      });
    }
    drawHead(ctx, av, opt);
  }

  // kol: omuz -> dirsek -> bilek (canvas koordinatlarında). k = ölçek
  function drawArm(ctx, av, sx, sy, ex, ey, hx, hy, k) {
    var sl = sleeveInfo(av);
    k = k || 1;
    var w1 = 24 * k, w2 = 19 * k;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // kontur
    ctx.strokeStyle = OL;
    ctx.lineWidth = w1 + 5 * k; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.lineWidth = w2 + 5 * k; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    // kol
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    if (sl.short) {
      var mx = sx + (ex - sx) * 0.55, my = sy + (ey - sy) * 0.55;
      ctx.strokeStyle = OL; ctx.lineWidth = w2 * 0.85 + 4 * k; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = av.skin; ctx.lineWidth = w2 * 0.85; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = sl.color; ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.stroke();
    } else {
      ctx.strokeStyle = sl.color; ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
      // gölge
      ctx.strokeStyle = rgba(shade(sl.color, -0.5), 0.22); ctx.lineWidth = w2 * 0.35;
      ctx.beginPath(); ctx.moveTo(sx + 5 * k, sy + 2 * k); ctx.lineTo(ex + 4 * k, ey + 2 * k); ctx.lineTo(hx + 3 * k, hy); ctx.stroke();
      if (sl.stripe) { ctx.strokeStyle = sl.stripe; ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke(); }
      // manşet
      var dx = hx - ex, dy = hy - ey, L = Math.sqrt(dx * dx + dy * dy) || 1;
      var cx = hx - dx / L * 7 * k, cy = hy - dy / L * 7 * k;
      ctx.strokeStyle = OL; ctx.lineWidth = w2 + 7 * k; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(hx - dx / L * 2 * k, hy - dy / L * 2 * k); ctx.stroke();
      ctx.strokeStyle = sl.rolled ? shade(sl.color, -0.06) : sl.cuff; ctx.lineWidth = w2 + 2 * k; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(hx - dx / L * 2 * k, hy - dy / L * 2 * k); ctx.stroke();
      if (sl.rolled) {
        ctx.strokeStyle = OL; ctx.lineWidth = w2 * 0.8 + 4 * k; ctx.beginPath(); ctx.moveTo(hx - dx / L * 2 * k, hy - dy / L * 2 * k); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.strokeStyle = av.skin; ctx.lineWidth = w2 * 0.8; ctx.beginPath(); ctx.moveTo(hx - dx / L * 1 * k, hy - dy / L * 1 * k); ctx.lineTo(hx, hy); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // İki kemikli basit IK: omuz s, el h, uzunluklar l1 l2, dirsek dışa doğru (bend: +1/-1)
  function solveElbow(sx, sy, hx, hy, l1, l2, bend) {
    var dx = hx - sx, dy = hy - sy;
    var d = Math.sqrt(dx * dx + dy * dy);
    d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, d));
    var a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    var h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    var ux = dx / (Math.sqrt(dx * dx + dy * dy) || 1), uy = dy / (Math.sqrt(dx * dx + dy * dy) || 1);
    var px = sx + ux * a, py = sy + uy * a;
    return { x: px - uy * h * bend, y: py + ux * h * bend };
  }

  function label(field, val) {
    var arr = OPTIONS[field];
    for (var i = 0; i < arr.length; i++) if (Array.isArray(arr[i]) && arr[i][0] === val) return arr[i][1];
    return val;
  }

  var Avatar = {
    OPTIONS: OPTIONS, CATEGORIES: CATEGORIES, DEFAULT: DEFAULT, PRESETS: PRESETS, HEAD_Y: HEAD_Y,
    random: random, normalize: normalize, drawBack: drawBack, drawHead: drawHead, drawTorso: drawTorso,
    drawHand: drawHand, drawArm: drawArm, drawFull: drawFull, shoulders: shoulders, sleeveInfo: sleeveInfo,
    solveElbow: solveElbow, label: label, shade: shade, mix: mix, rgba: rgba
  };
  root.KH = root.KH || {};
  root.KH.Avatar = Avatar;
})(typeof window !== 'undefined' ? window : globalThis);
