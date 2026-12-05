(function (global) {
  'use strict';

  /* BARONIA — 3/4 gölgeli patron portresi (v5)
     Eski alanlar (bgColor, skinTone, bodyType, hairStyle, hairColor, eyeStyle, mouthStyle,
     shirtColor) aynen korunur. Önceden saç+şapka, göz+gözlük, ağız+sakal tek alanda
     karışıktı; artık ayrı alanlar var (headwear, eyewear, facialHair) ve eski kayıtlar
     otomatik taşınır. Yeni alanlar: faceShape, eyeColor, suitStyle, accessory, backdrop, mark. */

  var CM = (global.CM = global.CM || {});
  var svgUidCounter = 0;

  var OPTIONS = {
    bgColors: [
      '#f59e0b', '#ef4444', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316',
      '#a3e635', '#facc15', '#f8fafc', '#94a3b8', '#c084fc', '#2dd4bf', '#fb7185', '#60a5fa',
      '#f43f5e', '#14b8a6', '#a855f7', '#eab308'
    ],
    skinTones: [
      '#fde2c4', '#f1c27d', '#d99b66', '#a56c43', '#6b4226', '#ffdbac', '#c68642',
      '#f6d3bd', '#e0ac85', '#b98257', '#8a5a36', '#4a2c18'
    ],
    faceShapes: [
      { id: 'oval', label: 'Oval' },
      { id: 'round', label: 'Yuvarlak' },
      { id: 'square', label: 'Köşeli' },
      { id: 'long', label: 'Uzun' },
      { id: 'heart', label: 'Sivri Çene' }
    ],
    bodyTypes: [
      { id: 'slim', label: 'Zayıf' },
      { id: 'normal', label: 'Standart' },
      { id: 'athletic', label: 'Kaslı' },
      { id: 'chubby', label: 'Göbekli' }
    ],
    hairStyles: [
      { id: 'classic', label: 'Patron Taraması' },
      { id: 'slick', label: 'Briyantinli' },
      { id: 'side_part', label: 'Yana Taralı' },
      { id: 'quiff', label: 'Kabarık Perçem' },
      { id: 'curly', label: 'Dalgalı' },
      { id: 'afro', label: 'Afro' },
      { id: 'bun', label: 'Şık Topuz' },
      { id: 'ponytail', label: 'At Kuyruğu' },
      { id: 'bob', label: 'Kâküllü Küt' },
      { id: 'long', label: 'Uzun Düz' },
      { id: 'wavy_long', label: 'Uzun Dalgalı' },
      { id: 'mohawk', label: 'Mohawk' },
      { id: 'buzz', label: 'Asker Tıraşı' },
      { id: 'bald', label: 'Karizmatik Kel' }
    ],
    hairColors: [
      '#1e293b', '#4a2c18', '#92400e', '#d97706', '#dc2626', '#94a3b8', '#000000', '#d4a373', '#e5e7eb',
      '#c99a3e', '#7c2d12', '#57534e'
    ],
    headwears: [
      { id: 'none', label: 'Şapkasız' },
      { id: 'cap', label: 'Lüks Şapka' },
      { id: 'beanie', label: 'Fedora Şapka' },
      { id: 'fez', label: 'İstanbul Fesi' },
      { id: 'crown', label: 'Emlak Tacı' },
      { id: 'top_hat', label: 'Silindir Şapka' },
      { id: 'flat_cap', label: 'Kasket' },
      { id: 'panama', label: 'Hasır Panama' },
      { id: 'beret', label: 'Ressam Beresi' },
      { id: 'captain', label: 'Kaptan Şapkası' },
      { id: 'hard_hat', label: 'Müteahhit Bareti' }
    ],
    eyeStyles: [
      { id: 'normal', label: 'Keskin Bakış' },
      { id: 'happy', label: 'Gülen Göz' },
      { id: 'wink', label: 'Kendinden Emin' },
      { id: 'angry', label: 'Kararlı Bakış' },
      { id: 'wide', label: 'İri Göz' },
      { id: 'narrow', label: 'Kısık Göz' },
      { id: 'side', label: 'Yan Bakış' }
    ],
    eyeColors: ['#0f172a', '#5b3a22', '#8a6a2a', '#2f7a3a', '#2f67b0', '#64748b', '#c2780f'],
    eyewears: [
      { id: 'none', label: 'Gözlüksüz' },
      { id: 'sunglasses', label: 'Patron Gözlüğü' },
      { id: 'glasses', label: 'Altın Çerçeve' },
      { id: 'monocle', label: 'Altın Monokl' },
      { id: 'aviator', label: 'Pilot Gözlüğü' },
      { id: 'round', label: 'Yuvarlak Çerçeve' },
      { id: 'reading', label: 'Okuma Gözlüğü' }
    ],
    mouthStyles: [
      { id: 'smile', label: 'Özgüvenli Gülüş' },
      { id: 'grin', label: 'Emlakçı Sırıtışı' },
      { id: 'beam', label: 'Kocaman Gülüş' },
      { id: 'smirk', label: 'Kurnaz Bakış' },
      { id: 'serious', label: 'Ciddi Patron' },
      { id: 'pout', label: 'Şaşkın' },
      { id: 'frown', label: 'Somurtkan' }
    ],
    facialHairs: [
      { id: 'none', label: 'Sinek Kaydı' },
      { id: 'stubble', label: 'Kirli Sakal' },
      { id: 'mustache', label: 'Klasik Bıyık' },
      { id: 'handlebar', label: 'Pala Bıyık' },
      { id: 'goatee', label: 'Keçi Sakal' },
      { id: 'sideburns', label: 'Favori' },
      { id: 'beard', label: 'Sakallı Patron' },
      { id: 'full', label: 'Gür Sakal & Bıyık' }
    ],
    suitStyles: [
      { id: 'classic', label: 'Takım & Kravat' },
      { id: 'double', label: 'Kruvaze Ceket' },
      { id: 'tuxedo', label: 'Smokin & Papyon' },
      { id: 'vest', label: 'Yelek & Gömlek' },
      { id: 'turtleneck', label: 'Balıkçı Yaka' },
      { id: 'trench', label: 'Trençkot & Fular' },
      { id: 'sweater', label: 'V Yaka Kazak' },
      { id: 'hoodie', label: 'Girişimci Kapüşonlu' }
    ],
    shirtColors: [
      '#0f172a', '#1e293b', '#7f1d1d', '#1e3a8a', '#064e3b', '#4c1d95', '#f1f5f9', '#0e7490',
      '#be185d', '#a16207', '#475569', '#6b21a8', '#db2777', '#059669', '#ea580c', '#2563eb',
      '#a8916b', '#3f3f46', '#14532d', '#78350f'
    ],
    accessories: [
      { id: 'none', label: 'Yok' },
      { id: 'gold_chain', label: 'Altın Zincir' },
      { id: 'nazar', label: 'Nazar Boncuğu' },
      { id: 'rose', label: 'Yaka Gülü' },
      { id: 'pin', label: 'Altın Rozet' },
      { id: 'earring', label: 'Altın Küpe' },
      { id: 'scarf', label: 'İpek Fular' }
    ],
    backdrops: [
      { id: 'skyline', label: 'Şehir Silueti' },
      { id: 'bosphorus', label: 'Boğaz Köprüsü' },
      { id: 'galata', label: 'Galata Kulesi' },
      { id: 'plain', label: 'Sade' }
    ],
    marks: [
      { id: 'none', label: 'Yok' },
      { id: 'freckles', label: 'Çil' },
      { id: 'blush', label: 'Allık' },
      { id: 'mole', label: 'Ben' },
      { id: 'scar', label: 'Yara İzi' }
    ]
  };

  // Eski sürümde varsayılan bot avatarları bu sıralarla üretiliyordu; aynı görünüm korunur.
  var LEGACY = {
    skinTones: ['#fde2c4', '#f1c27d', '#d99b66', '#a56c43', '#6b4226', '#ffdbac', '#c68642'],
    bodyTypes: ['slim', 'normal', 'athletic', 'chubby'],
    hairStyles: ['classic', 'curly', 'bun', 'cap', 'beanie', 'fez', 'crown', 'bald', 'ponytail', 'mohawk', 'afro'],
    hairColors: ['#1e293b', '#4a2c18', '#92400e', '#d97706', '#dc2626', '#94a3b8', '#000000', '#d4a373', '#e5e7eb'],
    eyeStyles: ['normal', 'happy', 'sunglasses', 'glasses', 'wink', 'star', 'angry'],
    mouthStyles: ['smile', 'grin', 'serious', 'mustache', 'surprised', 'frown'],
    shirtColors: ['#0f172a', '#1e293b', '#7f1d1d', '#1e3a8a', '#064e3b', '#4c1d95', '#f1f5f9', '#0e7490',
      '#be185d', '#a16207', '#475569', '#6b21a8', '#db2777', '#059669', '#ea580c', '#2563eb']
  };
  var LEGACY_HAT_HAIR = { cap: 1, beanie: 1, fez: 1, crown: 1 };
  var LEGACY_EYEWEAR = { sunglasses: 'sunglasses', glasses: 'glasses', star: 'monocle' };
  var LEGACY_MOUTH = { mustache: 'mustache', surprised: 'beard' };

  // Called only for NEW matches. Stable roster order breaks ties; saved states never recolor.
  function assignPlayerColors(players) {
    var palette = OPTIONS.bgColors;
    var preferred = (players || []).map(function (p, i) {
      p = p || {};
      var color = isValidHex(p.color) ? p.color : p.avatar && p.avatar.bgColor;
      return isValidHex(color) ? color.toLowerCase() : palette[i % palette.length];
    });
    var reserved = new Set(preferred);
    var used = new Set();
    var counts = {};
    return preferred.map(function (color) {
      if (used.has(color)) {
        // Do not steal a later player's distinct selection. Maximize RGB separation
        // among the remaining curated colors, with palette order breaking equal scores.
        var candidates = palette.filter(function (c) { return !used.has(c) && !reserved.has(c); });
        if (candidates.length) {
          var bestDistance = -1;
          candidates.forEach(function (candidate) {
            var rgb = hexToRgb(candidate);
            var distance = Infinity;
            used.forEach(function (other) {
              var o = hexToRgb(other);
              distance = Math.min(distance, Math.pow(rgb.r - o.r, 2) + Math.pow(rgb.g - o.g, 2) + Math.pow(rgb.b - o.b, 2));
            });
            if (distance > bestDistance) { bestDistance = distance; color = candidate; }
          });
        } else {
          // Finite, deterministic, balanced reuse beyond the palette; names remain identifiers.
          color = palette.reduce(function (best, c) {
            return (counts[c] || 0) < (counts[best] || 0) ? c : best;
          }, palette[0]);
        }
      }
      used.add(color);
      counts[color] = (counts[color] || 0) + 1;
      return color;
    });
  }

  function isValidHex(val) {
    return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val);
  }

  function pickValidOption(list, val, fallback) {
    for (var i = 0; i < list.length; i++) {
      var item = typeof list[i] === 'string' ? list[i] : list[i].id;
      if (item === val) return val;
    }
    return fallback;
  }

  function hexToRgb(hex) {
    var clean = hex.replace('#', '');
    return {
      r: parseInt(clean.substring(0, 2), 16),
      g: parseInt(clean.substring(2, 4), 16),
      b: parseInt(clean.substring(4, 6), 16)
    };
  }

  function shadeHex(hex, percent) {
    var rgb = hexToRgb(hex);
    var adjust = function (c) {
      var v = Math.round(c + (percent < 0 ? c * percent : (255 - c) * percent));
      return Math.max(0, Math.min(255, v));
    };
    var toHex = function (n) {
      var s = n.toString(16);
      return s.length === 1 ? '0' + s : s;
    };
    return '#' + toHex(adjust(rgb.r)) + toHex(adjust(rgb.g)) + toHex(adjust(rgb.b));
  }


  function hexOk(list, val) {
    return isValidHex(val) && list.some(function (c) { return c.toLowerCase() === val.toLowerCase(); });
  }

  // Eski (tek alanda karışık) değerleri yeni alanlara taşır. Girdi nesnesini değiştirmez.
  function migrateLegacyFields(av) {
    var out = {};
    Object.keys(av).forEach(function (k) { out[k] = av[k]; });
    if (LEGACY_HAT_HAIR[out.hairStyle]) {
      if (typeof out.headwear !== 'string' || out.headwear === 'none') out.headwear = out.hairStyle;
      out.hairStyle = 'classic';
    }
    if (LEGACY_EYEWEAR[out.eyeStyle]) {
      if (typeof out.eyewear !== 'string' || out.eyewear === 'none') out.eyewear = LEGACY_EYEWEAR[out.eyeStyle];
      out.eyeStyle = 'normal';
    }
    if (LEGACY_MOUTH[out.mouthStyle]) {
      if (typeof out.facialHair !== 'string' || out.facialHair === 'none') out.facialHair = LEGACY_MOUTH[out.mouthStyle];
      out.mouthStyle = 'smile';
    }
    return out;
  }

  function sanitizeAvatar(raw) {
    var av = migrateLegacyFields(raw && typeof raw === 'object' ? raw : {});
    return {
      bgColor: isValidHex(av.bgColor) ? av.bgColor : OPTIONS.bgColors[0],
      skinTone: isValidHex(av.skinTone) ? av.skinTone : OPTIONS.skinTones[1],
      faceShape: pickValidOption(OPTIONS.faceShapes, av.faceShape, 'oval'),
      bodyType: pickValidOption(OPTIONS.bodyTypes, av.bodyType, 'normal'),
      hairStyle: pickValidOption(OPTIONS.hairStyles, av.hairStyle, 'classic'),
      hairColor: isValidHex(av.hairColor) ? av.hairColor : OPTIONS.hairColors[0],
      headwear: pickValidOption(OPTIONS.headwears, av.headwear, 'none'),
      eyeStyle: pickValidOption(OPTIONS.eyeStyles, av.eyeStyle, 'normal'),
      eyeColor: isValidHex(av.eyeColor) ? av.eyeColor : OPTIONS.eyeColors[0],
      eyewear: pickValidOption(OPTIONS.eyewears, av.eyewear, 'none'),
      mouthStyle: pickValidOption(OPTIONS.mouthStyles, av.mouthStyle, 'smile'),
      facialHair: pickValidOption(OPTIONS.facialHairs, av.facialHair, 'none'),
      suitStyle: pickValidOption(OPTIONS.suitStyles, av.suitStyle, 'classic'),
      shirtColor: isValidHex(av.shirtColor) ? av.shirtColor : OPTIONS.shirtColors[0],
      accessory: pickValidOption(OPTIONS.accessories, av.accessory, 'none'),
      backdrop: pickValidOption(OPTIONS.backdrops, av.backdrop, 'skyline'),
      mark: pickValidOption(OPTIONS.marks, av.mark, 'none')
    };
  }

  function createDefaultAvatar(seedIndex) {
    var idx = Math.abs(Number(seedIndex) || 0);
    var pick = function (arr) { return arr[idx % arr.length]; };
    return sanitizeAvatar({
      bgColor: OPTIONS.bgColors[idx % OPTIONS.bgColors.length],
      skinTone: pick(LEGACY.skinTones),
      bodyType: pick(LEGACY.bodyTypes),
      hairStyle: pick(LEGACY.hairStyles),
      hairColor: pick(LEGACY.hairColors),
      eyeStyle: pick(LEGACY.eyeStyles),
      mouthStyle: pick(LEGACY.mouthStyles),
      shirtColor: pick(LEGACY.shirtColors)
    });
  }

  function randomItem(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function randomId(list) { return randomItem(list).id; }

  function createRandomAvatar(forcedBgColor) {
    var av = {
      bgColor: forcedBgColor || randomItem(OPTIONS.bgColors),
      skinTone: randomItem(OPTIONS.skinTones),
      faceShape: randomId(OPTIONS.faceShapes),
      bodyType: randomId(OPTIONS.bodyTypes),
      hairStyle: randomId(OPTIONS.hairStyles),
      hairColor: randomItem(OPTIONS.hairColors),
      headwear: randomId(OPTIONS.headwears),
      eyeStyle: randomId(OPTIONS.eyeStyles),
      eyeColor: randomItem(OPTIONS.eyeColors),
      eyewear: randomId(OPTIONS.eyewears),
      mouthStyle: randomId(OPTIONS.mouthStyles),
      facialHair: randomId(OPTIONS.facialHairs),
      suitStyle: randomId(OPTIONS.suitStyles),
      shirtColor: randomItem(OPTIONS.shirtColors),
      accessory: randomId(OPTIONS.accessories),
      backdrop: randomId(OPTIONS.backdrops),
      mark: randomId(OPTIONS.marks)
    };
    // İnandırıcı kombinasyonlar: her şey aynı anda gelmesin
    if (Math.random() < 0.5) av.headwear = 'none';
    if (Math.random() < 0.55) av.eyewear = 'none';
    if (Math.random() < 0.45) av.facialHair = 'none';
    if (Math.random() < 0.5) av.accessory = 'none';
    if (Math.random() < 0.6) av.mark = 'none';
    if (Math.random() < 0.5) av.eyeColor = OPTIONS.eyeColors[0];
    if (Math.random() < 0.45) av.suitStyle = 'classic';
    if (Math.random() < 0.5) av.backdrop = 'skyline';
    return sanitizeAvatar(av);
  }

  // Hazır patronlar: piyon/kravat rengi (bgColor) oyuncuda kalır, gerisi giydirilir.
  var PRESETS = [
    { name: 'Boğaz Kaptanı', avatar: { skinTone: '#d99b66', faceShape: 'square', bodyType: 'athletic', hairStyle: 'classic', hairColor: '#e5e7eb', headwear: 'captain', eyeStyle: 'narrow', eyewear: 'none', mouthStyle: 'smile', facialHair: 'full', suitStyle: 'double', shirtColor: '#1e3a8a', accessory: 'none', backdrop: 'bosphorus', mark: 'none' } },
    { name: 'Saray Baronu', avatar: { skinTone: '#f1c27d', faceShape: 'oval', bodyType: 'chubby', hairStyle: 'classic', hairColor: '#4a2c18', headwear: 'fez', eyeStyle: 'happy', eyewear: 'monocle', mouthStyle: 'smile', facialHair: 'handlebar', suitStyle: 'vest', shirtColor: '#7f1d1d', accessory: 'gold_chain', backdrop: 'skyline', mark: 'none' } },
    { name: 'İstanbul Efendisi', avatar: { skinTone: '#fde2c4', faceShape: 'long', bodyType: 'slim', hairStyle: 'slick', hairColor: '#94a3b8', headwear: 'none', eyeStyle: 'normal', eyewear: 'reading', mouthStyle: 'smirk', facialHair: 'mustache', suitStyle: 'tuxedo', shirtColor: '#0f172a', accessory: 'rose', backdrop: 'galata', mark: 'none' } },
    { name: 'Galata Dedektifi', avatar: { skinTone: '#c68642', faceShape: 'square', bodyType: 'normal', hairStyle: 'classic', hairColor: '#000000', headwear: 'beanie', eyeStyle: 'side', eyewear: 'none', mouthStyle: 'serious', facialHair: 'stubble', suitStyle: 'trench', shirtColor: '#a8916b', accessory: 'none', backdrop: 'galata', mark: 'scar' } },
    { name: 'Moda Galası', avatar: { skinTone: '#ffdbac', faceShape: 'heart', bodyType: 'slim', hairStyle: 'wavy_long', hairColor: '#dc2626', headwear: 'none', eyeStyle: 'wide', eyeColor: '#2f7a3a', eyewear: 'none', mouthStyle: 'beam', facialHair: 'none', suitStyle: 'turtleneck', shirtColor: '#be185d', accessory: 'earring', backdrop: 'bosphorus', mark: 'blush' } },
    { name: 'Zümrüt Yatırımcı', avatar: { skinTone: '#a56c43', faceShape: 'oval', bodyType: 'normal', hairStyle: 'side_part', hairColor: '#1e293b', headwear: 'none', eyeStyle: 'normal', eyewear: 'sunglasses', mouthStyle: 'grin', facialHair: 'goatee', suitStyle: 'classic', shirtColor: '#064e3b', accessory: 'pin', backdrop: 'skyline', mark: 'none' } },
    { name: 'Kadıköy Girişimcisi', avatar: { skinTone: '#e0ac85', faceShape: 'round', bodyType: 'slim', hairStyle: 'quiff', hairColor: '#92400e', headwear: 'none', eyeStyle: 'happy', eyewear: 'round', mouthStyle: 'smile', facialHair: 'stubble', suitStyle: 'hoodie', shirtColor: '#3f3f46', accessory: 'none', backdrop: 'plain', mark: 'freckles' } },
    { name: 'Nişantaşı Leydisi', avatar: { skinTone: '#f6d3bd', faceShape: 'oval', bodyType: 'slim', hairStyle: 'bun', hairColor: '#c99a3e', headwear: 'none', eyeStyle: 'wink', eyeColor: '#2f67b0', eyewear: 'none', mouthStyle: 'smirk', facialHair: 'none', suitStyle: 'classic', shirtColor: '#f1f5f9', accessory: 'scarf', backdrop: 'skyline', mark: 'mole' } },
    { name: 'Sahaf Dede', avatar: { skinTone: '#f1c27d', faceShape: 'long', bodyType: 'chubby', hairStyle: 'bald', hairColor: '#e5e7eb', headwear: 'none', eyeStyle: 'happy', eyewear: 'reading', mouthStyle: 'smile', facialHair: 'beard', suitStyle: 'sweater', shirtColor: '#78350f', accessory: 'nazar', backdrop: 'galata', mark: 'none' } },
    { name: 'İnşaat Ağası', avatar: { skinTone: '#8a5a36', faceShape: 'square', bodyType: 'athletic', hairStyle: 'buzz', hairColor: '#000000', headwear: 'hard_hat', eyeStyle: 'angry', eyewear: 'none', mouthStyle: 'grin', facialHair: 'handlebar', suitStyle: 'vest', shirtColor: '#ea580c', accessory: 'gold_chain', backdrop: 'skyline', mark: 'none' } },
    { name: 'Beyoğlu Ressamı', avatar: { skinTone: '#fde2c4', faceShape: 'heart', bodyType: 'slim', hairStyle: 'bob', hairColor: '#7c2d12', headwear: 'beret', eyeStyle: 'side', eyeColor: '#8a6a2a', eyewear: 'none', mouthStyle: 'pout', facialHair: 'none', suitStyle: 'turtleneck', shirtColor: '#0f172a', accessory: 'none', backdrop: 'galata', mark: 'freckles' } },
    { name: 'Karaköy Tüccarı', avatar: { skinTone: '#b98257', faceShape: 'round', bodyType: 'chubby', hairStyle: 'curly', hairColor: '#57534e', headwear: 'flat_cap', eyeStyle: 'narrow', eyewear: 'none', mouthStyle: 'beam', facialHair: 'sideburns', suitStyle: 'sweater', shirtColor: '#14532d', accessory: 'nazar', backdrop: 'bosphorus', mark: 'none' } },
    { name: 'Riviera Rantiyesi', avatar: { skinTone: '#d99b66', faceShape: 'oval', bodyType: 'normal', hairStyle: 'long', hairColor: '#d4a373', headwear: 'panama', eyeStyle: 'normal', eyewear: 'aviator', mouthStyle: 'smile', facialHair: 'none', suitStyle: 'classic', shirtColor: '#f1f5f9', accessory: 'earring', backdrop: 'bosphorus', mark: 'none' } },
    { name: 'Gökdelen Kralı', avatar: { skinTone: '#4a2c18', faceShape: 'square', bodyType: 'athletic', hairStyle: 'afro', hairColor: '#000000', headwear: 'crown', eyeStyle: 'normal', eyewear: 'sunglasses', mouthStyle: 'grin', facialHair: 'goatee', suitStyle: 'tuxedo', shirtColor: '#4c1d95', accessory: 'gold_chain', backdrop: 'skyline', mark: 'none' } }
  ];

  /* ---------------------------- ÇİZİM ---------------------------- */

  // Gövde tipine göre siluet ve göğüs referansı (klasik takım çizimi aynen korunur)
  var BODY_GEO = {
    slim: { sil: 'M23 99 C25 75, 35 70, 52 70 C68 70, 77 75, 79 99 Z', cx: 53.5, cy: 70, w: 22 },
    athletic: { sil: 'M5 99 C8 68, 22 65, 52 65 C81 65, 93 69, 96 99 Z', cx: 54.5, cy: 67, w: 36 },
    chubby: { sil: 'M8 99 C7 73, 24 67, 52 67 C80 67, 94 74, 93 99 Z', cx: 54, cy: 68, w: 34 },
    normal: { sil: 'M12 99 C15 73, 30 68, 52 68 C73 68, 86 74, 89 99 Z', cx: 54.5, cy: 69, w: 30 }
  };

  function renderSuitStyle(av, uid, suitLight, suitDark) {
    var g = BODY_GEO[av.bodyType] || BODY_GEO.normal;
    var cx = g.cx, cy = g.cy, w = g.w;
    var tie = av.bgColor;
    var tieDark = shadeHex(tie, -0.25);
    var p = function (pts) { return pts.map(function (pt) { return pt[0].toFixed(1) + ',' + pt[1].toFixed(1); }).join(' '); };
    var sil = function (fill) { return '<path d="' + g.sil + '" fill="' + fill + '"/>'; };
    switch (av.suitStyle) {
      case 'double':
        return sil('url(#' + uid + '-suit)') +
          '<polygon points="' + p([[cx - 7, cy], [cx + 7, cy], [cx + 2, cy + 13], [cx - 2, cy + 13]]) + '" fill="#f8fafc"/>' +
          '<polygon points="' + p([[cx - 1.8, cy + 1.5], [cx + 2.2, cy + 1.5], [cx + 1.4, cy + 12], [cx - 1, cy + 12]]) + '" fill="' + tie + '"/>' +
          '<polygon points="' + p([[cx - 15, cy + 1], [cx - 7, cy], [cx + 6, cy + 26], [cx - 13, cy + 14]]) + '" fill="' + suitDark + '"/>' +
          '<polygon points="' + p([[cx + 7, cy], [cx + 14, cy + 2], [cx + 10, cy + 15], [cx + 4, cy + 18]]) + '" fill="' + suitLight + '" opacity="0.75"/>' +
          '<path d="M' + (cx - 2) + ' ' + (cy + 14) + ' L' + (cx + 8) + ' 99" stroke="' + suitDark + '" stroke-width="1.2"/>' +
          [[-5, 17], [7, 17], [-5, 24], [7, 24]].map(function (b) {
            return '<circle cx="' + (cx + b[0]) + '" cy="' + (cy + b[1]) + '" r="1.7" fill="#fbbf24"/>';
          }).join('');
      case 'tuxedo':
        return sil('url(#' + uid + '-suit)') +
          '<polygon points="' + p([[cx - 9, cy + 1], [cx + 10, cy + 1], [cx + 4, 99], [cx - 4, 99]]) + '" fill="#f8fafc"/>' +
          '<polygon points="' + p([[cx - 16, cy + 2], [cx - 8, cy + 1], [cx - 3, cy + 26], [cx - 14, cy + 16]]) + '" fill="#0b0f19"/>' +
          '<polygon points="' + p([[cx + 9, cy + 1], [cx + 16, cy + 3], [cx + 12, cy + 16], [cx + 4, cy + 26]]) + '" fill="#111827"/>' +
          '<polygon points="' + p([[cx - 6, cy + 1], [cx, cy + 4], [cx - 6, cy + 7]]) + '" fill="' + tie + '"/>' +
          '<polygon points="' + p([[cx + 6, cy + 1], [cx, cy + 4], [cx + 6, cy + 7]]) + '" fill="' + tie + '"/>' +
          '<circle cx="' + cx + '" cy="' + (cy + 4) + '" r="1.6" fill="' + tieDark + '"/>' +
          '<circle cx="' + cx + '" cy="' + (cy + 12) + '" r="0.9" fill="#0f172a"/><circle cx="' + cx + '" cy="' + (cy + 18) + '" r="0.9" fill="#0f172a"/>';
      case 'vest':
        return sil('#e2e8f0') +
          '<path d="' + g.sil + '" fill="url(#' + uid + '-shirtshade)"/>' +
          '<polygon points="' + p([[cx - w + 7, cy + 6], [cx - 6, cy + 1], [cx, cy + 20], [cx + 6, cy + 1], [cx + w - 7, cy + 6], [cx + w - 5, 99], [cx - w + 5, 99]]) + '" fill="url(#' + uid + '-suit)"/>' +
          '<polygon points="' + p([[cx - 2, cy + 1.5], [cx + 2.5, cy + 1.5], [cx + 1.6, cy + 16], [cx - 1, cy + 16]]) + '" fill="' + tie + '"/>' +
          '<polygon points="' + p([[cx - 2, cy + 1.5], [cx + 2.5, cy + 1.5], [cx + 0.3, cy + 5]]) + '" fill="' + tieDark + '"/>' +
          [22, 27, 32].map(function (y) { return '<circle cx="' + cx + '" cy="' + (cy + y) + '" r="1.5" fill="#fbbf24"/>'; }).join('') +
          '<path d="M' + (cx - 12) + ' ' + (cy + 18) + ' Q' + (cx - 6) + ' ' + (cy + 24) + ' ' + (cx - 2) + ' ' + (cy + 22) + '" stroke="#fbbf24" stroke-width="0.9" fill="none"/>';
      case 'turtleneck':
        return sil('url(#' + uid + '-suit)') +
          '<rect x="' + (cx - 10) + '" y="' + (cy - 5) + '" width="20" height="9" rx="4.5" fill="' + suitLight + '"/>' +
          '<path d="M' + (cx - 7) + ' ' + (cy - 4) + ' V' + (cy + 3) + ' M' + (cx - 3) + ' ' + (cy - 4.5) + ' V' + (cy + 3.5) + ' M' + (cx + 1) + ' ' + (cy - 4.5) + ' V' + (cy + 3.5) + ' M' + (cx + 5) + ' ' + (cy - 4) + ' V' + (cy + 3) + '" stroke="' + suitDark + '" stroke-width="0.8" opacity="0.6"/>' +
          '<path d="M' + (cx - w + 10) + ' ' + (cy + 16) + ' Q' + cx + ' ' + (cy + 22) + ' ' + (cx + w - 10) + ' ' + (cy + 16) + '" stroke="' + suitDark + '" stroke-width="1" fill="none" opacity="0.5"/>' +
          '<circle cx="' + (cx - 13) + '" cy="' + (cy + 12) + '" r="2.4" fill="' + tie + '" stroke="#fbbf24" stroke-width="0.8"/>';
      case 'trench':
        return sil('url(#' + uid + '-suit)') +
          '<polygon points="' + p([[cx - 18, cy + 1], [cx - 6, cy - 1], [cx + 1, cy + 26], [cx - 16, cy + 18]]) + '" fill="' + suitDark + '"/>' +
          '<polygon points="' + p([[cx + 6, cy - 1], [cx + 18, cy + 2], [cx + 13, cy + 18], [cx + 3, cy + 26]]) + '" fill="' + suitLight + '" opacity="0.8"/>' +
          '<path d="M' + (cx - 9) + ' ' + (cy - 3) + ' Q' + cx + ' ' + (cy + 5) + ' ' + (cx + 9) + ' ' + (cy - 3) + ' L' + (cx + 5) + ' ' + (cy + 4) + ' L' + (cx + 1) + ' ' + (cy + 18) + ' L' + (cx - 3) + ' ' + (cy + 17) + ' L' + (cx - 1) + ' ' + (cy + 5) + ' Z" fill="' + tie + '"/>' +
          '<path d="M' + (cx - 5) + ' ' + (cy + 2) + ' L' + (cx + 4) + ' ' + (cy + 2) + '" stroke="' + tieDark + '" stroke-width="1"/>' +
          '<rect x="' + (cx - w + 4) + '" y="' + (cy + 21) + '" width="' + (2 * w - 8) + '" height="4" fill="' + suitDark + '"/>' +
          '<rect x="' + (cx + 4) + '" y="' + (cy + 20) + '" width="6" height="6" rx="1" fill="none" stroke="#fbbf24" stroke-width="1.1"/>';
      case 'sweater':
        return sil('url(#' + uid + '-suit)') +
          '<polygon points="' + p([[cx - 8, cy], [cx + 9, cy], [cx + 1, cy + 15]]) + '" fill="' + tie + '"/>' +
          '<polygon points="' + p([[cx - 8, cy], [cx - 3, cy], [cx - 4, cy + 4]]) + '" fill="#f8fafc"/>' +
          '<polygon points="' + p([[cx + 4, cy], [cx + 9, cy], [cx + 5, cy + 4]]) + '" fill="#f8fafc"/>' +
          '<path d="M' + (cx - 9) + ' ' + (cy - 0.5) + ' L' + (cx + 1) + ' ' + (cy + 16) + ' L' + (cx + 10) + ' ' + (cy - 0.5) + '" stroke="' + suitLight + '" stroke-width="2.2" fill="none"/>' +
          '<path d="M' + (cx - w + 12) + ' ' + (cy + 18) + ' l2 3 l2 -3 l2 3 l2 -3 M' + (cx + 4) + ' ' + (cy + 23) + ' l2 3 l2 -3 l2 3 l2 -3" stroke="' + suitLight + '" stroke-width="0.9" fill="none" opacity="0.7"/>';
      case 'hoodie':
        return '<path d="M' + (cx - 16) + ' ' + (cy + 2) + ' Q' + (cx - 18) + ' ' + (cy - 10) + ' ' + cx + ' ' + (cy - 9) + ' Q' + (cx + 18) + ' ' + (cy - 10) + ' ' + (cx + 16) + ' ' + (cy + 2) + ' Z" fill="' + suitDark + '"/>' +
          sil('url(#' + uid + '-suit)') +
          '<path d="M' + (cx - 12) + ' ' + (cy + 1) + ' Q' + cx + ' ' + (cy + 9) + ' ' + (cx + 12) + ' ' + (cy + 1) + '" stroke="' + suitDark + '" stroke-width="2.4" fill="none"/>' +
          '<path d="M' + (cx - 4) + ' ' + (cy + 5) + ' V' + (cy + 17) + ' M' + (cx + 4) + ' ' + (cy + 5) + ' V' + (cy + 15) + '" stroke="' + tie + '" stroke-width="1.5" stroke-linecap="round"/>' +
          '<circle cx="' + (cx - 4) + '" cy="' + (cy + 17.5) + '" r="1.1" fill="' + tie + '"/><circle cx="' + (cx + 4) + '" cy="' + (cy + 15.5) + '" r="1.1" fill="' + tie + '"/>' +
          '<rect x="' + (cx - 11) + '" y="' + (cy + 21) + '" width="22" height="9" rx="3" fill="none" stroke="' + suitDark + '" stroke-width="1.1"/>';
      default:
        return renderBody3Q(av.bodyType, av, uid, suitLight, suitDark);
    }
  }

  function renderBody3Q(bodyType, av, uid, suitLight, suitDark) {
    var tieDark = shadeHex(av.bgColor, -0.25);
    if (bodyType === 'slim') {
      return (
        '<path d="M23 99 C25 75, 35 70, 52 70 C68 70, 77 75, 79 99 Z" fill="url(#' + uid + '-suit)"/>' +
        '<polygon points="46,70 61,70 55,95 49,95" fill="#f8fafc"/>' +
        '<polygon points="52,72 57,72 55.8,95 53.2,95" fill="' + av.bgColor + '"/>' +
        '<polygon points="52,72 57,72 54.5,76" fill="' + tieDark + '"/>' +
        '<polygon points="39,71 47,70 52,95 39,85" fill="' + suitDark + '"/>' +
        '<polygon points="60,70 67,72 64,85 55,95" fill="' + suitLight + '" opacity="0.72"/>' +
        '<circle cx="42" cy="80" r="1.8" fill="#fbbf24"/>'
      );
    }

    if (bodyType === 'athletic') {
      return (
        '<path d="M5 99 C8 68, 22 65, 52 65 C81 65, 93 69, 96 99 Z" fill="url(#' + uid + '-suit)"/>' +
        '<path d="M18 76 Q36 86 50 82 Q67 86 84 75" stroke="' + suitDark + '" stroke-width="2.6" fill="none" opacity="0.65"/>' +
        '<polygon points="44,67 65,67 57,95 49,95" fill="#f8fafc"/>' +
        '<polygon points="52,69 59,69 57.5,95 53.5,95" fill="' + av.bgColor + '"/>' +
        '<polygon points="52,69 59,69 55.5,75" fill="' + tieDark + '"/>' +
        '<polygon points="30,68 45,67 53,95 31,84" fill="' + suitDark + '"/>' +
        '<polygon points="64,67 78,69 72,84 57,95" fill="' + suitLight + '" opacity="0.82"/>' +
        '<circle cx="36" cy="79" r="2.3" fill="#fbbf24"/>' +
        '<polygon points="18,83 28,80 26,86 17,86" fill="' + av.bgColor + '" opacity="0.95"/>'
      );
    }

    if (bodyType === 'chubby') {
      return (
        '<path d="M8 99 C7 73, 24 67, 52 67 C80 67, 94 74, 93 99 Z" fill="url(#' + uid + '-suit)"/>' +
        '<ellipse cx="52" cy="88" rx="22" ry="15" fill="' + suitLight + '" opacity="0.35"/>' +
        '<polygon points="44,68 64,68 58,86 48,86" fill="#f8fafc"/>' +
        '<polygon points="52,70 59,70 57.5,86 53.5,86" fill="' + av.bgColor + '"/>' +
        '<polygon points="52,70 59,70 55.5,75" fill="' + tieDark + '"/>' +
        '<circle cx="47" cy="86" r="1.9" fill="#fbbf24"/>' +
        '<circle cx="60" cy="86" r="1.9" fill="#fbbf24"/>' +
        '<circle cx="47" cy="93" r="1.9" fill="#fbbf24"/>' +
        '<circle cx="60" cy="93" r="1.9" fill="#fbbf24"/>' +
        '<polygon points="33,69 45,68 48,86 33,83" fill="' + suitDark + '"/>' +
        '<polygon points="63,68 74,70 69,83 58,86" fill="' + suitLight + '" opacity="0.72"/>' +
        '<polygon points="21,82 30,80 28,85 20,85" fill="' + av.bgColor + '" opacity="0.9"/>'
      );
    }

    return (
      '<path d="M12 99 C15 73, 30 68, 52 68 C73 68, 86 74, 89 99 Z" fill="url(#' + uid + '-suit)"/>' +
      '<polygon points="44,69 65,69 57,95 49,95" fill="#f8fafc"/>' +
      '<polygon points="53,71 59,71 57.5,95 54.5,95" fill="' + av.bgColor + '"/>' +
      '<polygon points="53,71 59,71 56,76" fill="' + tieDark + '"/>' +
      '<polygon points="35,70 45,69 53,95 37,84" fill="' + suitDark + '"/>' +
      '<polygon points="64,69 72,71 67,85 57,95" fill="' + suitLight + '" opacity="0.75"/>' +
      '<circle cx="40" cy="80" r="2.1" fill="#fbbf24"/>' +
      '<polygon points="24,84 32,82 30,87 23,87" fill="' + av.bgColor + '" opacity="0.9"/>'
    );
  }

  // Saç: { back: başın arkası, front: üst } — şapka varsa ön saç gizlenir (yalnızca favori kalır)
  function renderHairParts(style, hairColor, uid) {
    var dark = shadeHex(hairColor, -0.38);
    var light = shadeHex(hairColor, 0.28);
    var fill = 'url(#' + uid + '-hair)';
    var sideburn = '<path d="M31 44 L34 52 L31 53 Z" fill="' + dark + '"/>';
    switch (style) {
      case 'classic':
        return { back: '', sideburn: sideburn, front:
          '<path d="M30 39 Q53 31 74 39" stroke="rgba(0,0,0,0.16)" stroke-width="3" fill="none"/>' +
          '<path d="M27 50 C25 32, 34 20, 54 19 C69 19, 77 27, 76 38 C71 33, 61 30, 48 32 C38 33, 34 38, 33 49 L29 50 Z" fill="' + fill + '"/>' +
          '<path d="M37 28 C48 22, 62 22, 72 30" stroke="' + light + '" stroke-width="2.2" fill="none" opacity="0.7" stroke-linecap="round"/>' + sideburn };
      case 'slick':
        return { back: '', sideburn: sideburn, front:
          '<path d="M27.5 48 C26 31, 36 20.5, 55 20 C69 20, 77 27, 76 37 C70 30.5, 58 28, 45 29.5 C37 30.5, 33 37, 32 47 Z" fill="' + fill + '"/>' +
          '<path d="M36 27 C46 23, 60 22.5, 71 28 M38 30 C48 26.5, 60 26, 69 30" stroke="' + light + '" stroke-width="1.4" fill="none" opacity="0.75" stroke-linecap="round"/>' + sideburn };
      case 'side_part':
        return { back: '', sideburn: sideburn, front:
          '<path d="M27 50 C25 31, 35 20, 54 19 C70 19, 77 28, 76 40 C72 32, 65 28, 59 27.5 L52 31 C42 31.5, 35 37, 33 49 Z" fill="' + fill + '"/>' +
          '<path d="M58.5 20 Q57 24 59 27.5" stroke="' + dark + '" stroke-width="1.2" fill="none"/>' +
          '<path d="M38 27 C44 23, 52 21.5, 57 22" stroke="' + light + '" stroke-width="1.8" fill="none" opacity="0.6" stroke-linecap="round"/>' + sideburn };
      case 'quiff':
        return { back: '', sideburn: sideburn, front:
          '<path d="M27 50 C25 32, 33 22, 44 20 C46 11, 62 8, 73 17 C76 22, 77 30, 76 38 C71 33, 61 30, 48 32 C38 33, 34 38, 33 49 L29 50 Z" fill="' + fill + '"/>' +
          '<path d="M46 19 C50 13, 62 11, 70 17" stroke="' + light + '" stroke-width="2" fill="none" opacity="0.7" stroke-linecap="round"/>' + sideburn };
      case 'curly':
        return { back: '', sideburn: '', front:
          '<g fill="' + fill + '">' +
          '<circle cx="30" cy="40" r="6.5"/><circle cx="34" cy="30" r="8"/>' +
          '<circle cx="44" cy="23" r="9"/><circle cx="57" cy="22" r="9"/>' +
          '<circle cx="69" cy="27" r="8"/><circle cx="74" cy="35" r="5.5"/>' +
          '<circle cx="29" cy="48" r="4.5"/>' +
          '</g>' +
          '<path d="M39 24 Q52 17 66 25" stroke="' + light + '" stroke-width="1.9" fill="none" opacity="0.6" stroke-linecap="round"/>' };
      case 'bun':
        return { back: '<circle cx="28" cy="24" r="9.5" fill="' + dark + '"/><circle cx="29" cy="23" r="6.5" fill="' + hairColor + '"/>', sideburn: '', front:
          '<path d="M27 49 C26 27, 42 20, 58 21 C70 22, 76 30, 75 38 C67 31, 45 30, 33 42 L30 50 Z" fill="' + fill + '"/>' +
          '<path d="M36 28 Q53 23 68 31" stroke="' + light + '" stroke-width="1.8" fill="none" opacity="0.55" stroke-linecap="round"/>' };
      case 'ponytail':
        return { back: '<path d="M32 29 C20 27, 16 37, 24 43 C18 49, 16 56, 18 61 C20 68, 27 66, 32 60 C37 53, 38 47, 33 42 C30 38, 33 34, 41 32 Z" fill="' + fill + '"/>', sideburn: '', front:
          '<path d="M28 45 C27 29, 39 19, 54 19 C69 19, 77 28, 75 39 C65 34, 45 32, 32 46 L30 51 Z" fill="' + fill + '"/>' +
          '<circle cx="29" cy="39" r="2.3" fill="' + dark + '"/>' +
          '<path d="M37 28 Q53 22 68 30" stroke="' + light + '" stroke-width="2" fill="none" opacity="0.65" stroke-linecap="round"/>' };
      case 'bob':
        return { back: '<path d="M26 40 C22 50, 23 60, 28 66 L36 62 L34 44 Z" fill="' + fill + '"/>', sideburn: '', front:
          '<path d="M26 58 C22 32, 36 20, 54 20 C70 20, 78 30, 76 44 L73 40 C66 34, 52 32, 41 35 C36 39, 33 48, 34 60 Z" fill="' + fill + '"/>' +
          '<path d="M41 35 C52 32.5, 63 33, 73 40" stroke="' + dark + '" stroke-width="1.2" fill="none" opacity="0.6"/>' +
          '<path d="M36 26 Q52 20 68 27" stroke="' + light + '" stroke-width="1.8" fill="none" opacity="0.6" stroke-linecap="round"/>' };
      case 'long':
        return { back: '<path d="M27 36 C19 52, 20 72, 28 84 L40 78 C34 68, 33 54, 35 44 Z" fill="' + fill + '"/>' +
          '<path d="M26 50 C24 62, 26 72, 31 79" stroke="' + light + '" stroke-width="1.2" fill="none" opacity="0.45"/>', sideburn: '', front:
          '<path d="M27 52 C24 31, 35 19.5, 54 19 C70 19, 78 28, 76 41 C71 33, 60 29, 48 31 C39 32, 34 39, 33 52 Z" fill="' + fill + '"/>' +
          '<path d="M37 27 C48 22, 62 22, 72 29" stroke="' + light + '" stroke-width="2" fill="none" opacity="0.6" stroke-linecap="round"/>' };
      case 'wavy_long':
        return { back: '<path d="M28 34 C17 44, 24 52, 19 62 C15 71, 23 80, 30 84 C28 76, 36 72, 34 64 C32 56, 38 50, 35 42 Z" fill="' + fill + '"/>' +
          '<path d="M24 50 C21 57, 26 62, 22 70" stroke="' + light + '" stroke-width="1.2" fill="none" opacity="0.5"/>', sideburn: '', front:
          '<path d="M27 52 C23 32, 35 19, 54 19 C70 19, 79 28, 76 42 C73 36, 68 31, 62 30 C57 33, 52 29, 47 32 C40 31, 34 40, 33 52 Z" fill="' + fill + '"/>' +
          '<path d="M38 26 Q46 21 53 24 Q60 20 70 27" stroke="' + light + '" stroke-width="1.8" fill="none" opacity="0.6" stroke-linecap="round"/>' };
      case 'mohawk':
        return { back: '', sideburn: '', front:
          '<path d="M29 48 C27 34, 34 27, 44 25 L43 17 Q48 19 51 9 Q56 18 61 8 Q65 19 70 15 L68 29 C61 26, 47 28, 34 44 L31 50 Z" fill="' + fill + '"/>' +
          '<path d="M48 20 L53 12 M59 20 L62 13" stroke="' + light + '" stroke-width="1.8" fill="none" opacity="0.65" stroke-linecap="round"/>' };
      case 'afro':
        return { back: '', sideburn: '', front:
          '<path d="M27 48 C22 43, 24 35, 29 32 C27 24, 35 19, 41 21 C46 14, 56 15, 60 20 C69 17, 76 24, 73 31 C80 36, 77 45, 72 49 L68 44 C68 32, 43 29, 32 45 Z" fill="' + fill + '"/>' +
          '<circle cx="34" cy="29" r="5" fill="' + light + '" opacity="0.55"/>' +
          '<circle cx="48" cy="23" r="5" fill="' + light + '" opacity="0.45"/>' +
          '<circle cx="63" cy="27" r="5" fill="' + dark + '" opacity="0.5"/>' };
      case 'buzz':
        return { back: '', sideburn: sideburn, front:
          '<path d="M29 46 C27 31, 37 22, 55 22 C68 22, 75 29, 75 38 C69 33, 59 31, 48 32 C39 33, 34 38, 33 46 Z" fill="' + hairColor + '" opacity="0.55"/>' + sideburn };
      case 'bald':
      default:
        return { back: '', sideburn: '', front:
          '<path d="M44 27 Q57 24 65 30" stroke="rgba(255,255,255,0.45)" stroke-width="2.3" fill="none" stroke-linecap="round"/>' +
          '<path d="M28 45 L31 50 L28 51 Z" fill="' + dark + '"/>' };
    }
  }

  // Şapkalar (eski cap/fedora/fes/taç çizimleri aynen korunur)
  function renderHeadwear3Q(style, av, uid) {
    switch (style) {
      case 'cap':
        return '<path d="M27 38 C28 21, 72 20, 75 37 Z" fill="#1e3a8a"/>' +
          '<path d="M30 37 C34 24, 60 22, 72 35 Z" fill="#2563eb" opacity="0.65"/>' +
          '<path d="M26 37 L84 40 C86 42, 82 45, 72 44 L26 40 Z" fill="#0f172a"/>' +
          '<circle cx="52" cy="23" r="2.2" fill="#fbbf24"/>';
      case 'beanie':
        return '<ellipse cx="52" cy="35" rx="32" ry="6" fill="#1e293b" stroke="#fbbf24" stroke-width="1"/>' +
          '<path d="M33 35 L39 17 Q52 21 65 17 L70 35 Z" fill="#0f172a"/>' +
          '<path d="M34 31 Q52 34 69 31 L70 35 Q52 38 33 35 Z" fill="#d97706"/>';
      case 'fez':
        return '<path d="M34 35 L40 14 Q53 12 65 15 L69 35 Z" fill="url(#' + uid + '-fez)"/>' +
          '<path d="M33 33 Q52 37 70 33 L70 37 Q52 40 33 37 Z" fill="#7f1d1d"/>' +
          '<path d="M46 15 Q34 19 32 32" stroke="#fbbf24" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
          '<circle cx="32" cy="33" r="2.5" fill="#fde68a"/>';
      case 'crown':
        return '<path d="M35 28 L39 12 L47 20 L54 9 L61 20 L69 12 L70 28 Z" fill="url(#' + uid + '-gold)" stroke="#92400e" stroke-width="1.3" stroke-linejoin="round"/>' +
          '<circle cx="54" cy="20" r="2.3" fill="#ef4444"/>';
      case 'top_hat':
        return '<ellipse cx="52" cy="35" rx="29" ry="5.5" fill="#0b0f19" stroke="#334155" stroke-width="0.8"/>' +
          '<path d="M36 35 L38 8 Q52 5 67 8 L69 35 Z" fill="#111827"/>' +
          '<path d="M37.2 28 Q52 31 68.4 28 L68.8 33 Q52 36 36.8 33 Z" fill="' + av.bgColor + '"/>' +
          '<path d="M41 10 L42 26" stroke="rgba(255,255,255,0.12)" stroke-width="2.2"/>';
      case 'flat_cap':
        return '<path d="M27 41 C26 25, 43 18, 58 19 C72 20, 78 28, 76 36 L86 39 C85 43, 74 44, 65 42 L27 43 Z" fill="#57534e"/>' +
          '<path d="M33 30 Q52 24 70 29 M31 35 Q52 29 73 34" stroke="#78716c" stroke-width="1" fill="none" opacity="0.8"/>' +
          '<path d="M64 38 L86 39 C85 43, 74 44, 65 42 Z" fill="#44403c"/>' +
          '<circle cx="55" cy="20" r="1.6" fill="#44403c"/>';
      case 'panama':
        return '<ellipse cx="53" cy="35" rx="31" ry="6.2" fill="#e7dcc0" stroke="#b8a77f" stroke-width="0.8"/>' +
          '<path d="M37 35 C37 22, 46 17, 53 17 C61 17, 69 22, 69 35 Z" fill="#f1e7cf"/>' +
          '<path d="M37.4 30 Q53 33.5 68.6 30 L68.9 34 Q53 37.5 37.1 34 Z" fill="#1e293b"/>' +
          '<path d="M42 22 Q53 19 64 22" stroke="#d6c7a1" stroke-width="1" fill="none"/>';
      case 'beret':
        return '<path d="M27 39 C23 27, 39 17, 56 17 C72 17, 81 25, 77 34 C67 30, 44 31, 27 39 Z" fill="#7f1d1d"/>' +
          '<path d="M33 31 Q52 22 72 27" stroke="#991b1b" stroke-width="1.4" fill="none"/>' +
          '<path d="M55 17 L57 12" stroke="#7f1d1d" stroke-width="2.4" stroke-linecap="round"/>';
      case 'captain':
        return '<path d="M28 37 C28 25, 44 19, 55 19 C67 19, 77 25, 77 34 Z" fill="#f8fafc"/>' +
          '<path d="M28 37 Q52 31 77 34 L77 38 Q52 35 28 41 Z" fill="#0f172a"/>' +
          '<path d="M52 38 L85 39 C85 43, 74 45, 62 42 L52 41 Z" fill="#020617"/>' +
          '<path d="M60 36.5 Q68 35.5 76 36" stroke="#fbbf24" stroke-width="1" fill="none"/>' +
          '<circle cx="53" cy="29" r="3.2" fill="#fbbf24" stroke="#92400e" stroke-width="0.7"/>' +
          '<path d="M53 27 V31.5 M51.2 30.2 Q53 32 54.8 30.2" stroke="#92400e" stroke-width="0.8" fill="none"/>';
      case 'hard_hat':
        return '<path d="M28 40 C28 22, 42 16, 54 16 C67 16, 77 24, 77 38 Z" fill="#facc15"/>' +
          '<path d="M51 16.5 C49 24, 49 32, 51 39 M57 16.5 C59 24, 59 32, 57 39" stroke="#eab308" stroke-width="1.6" fill="none"/>' +
          '<path d="M24 40 H82 C82 44, 24 44, 24 40 Z" fill="#ca8a04"/>' +
          '<path d="M34 24 Q40 20 46 19" stroke="#fef9c3" stroke-width="1.6" fill="none" opacity="0.8" stroke-linecap="round"/>';
      default:
        return '';
    }
  }

  function renderEyes3Q(style, eyeColor) {
    var ec = isValidHex(eyeColor) ? eyeColor : '#0f172a';
    var dark = ec.toLowerCase() === '#0f172a';
    var eye = function (x, y, r) {
      return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + ec + '"/>' +
        (dark ? '' : '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.48).toFixed(2) + '" fill="#0f172a"/>') +
        '<circle cx="' + (x + 1.1) + '" cy="' + (y - 1.1) + '" r="1" fill="#fff"/>';
    };
    switch (style) {
      case 'happy':
        return '<path d="M41 48 Q46 43 51 48" stroke="#0f172a" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
          '<path d="M61 48 Q65 43 69 48" stroke="#0f172a" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      case 'wink':
        return eye(46, 48, 3.1) +
          '<path d="M60 48 Q65 44 70 48" stroke="#0f172a" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
      case 'angry':
        return '<path d="M39 43 L52 47 M60 47 L71 42" stroke="#1e293b" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
          eye(46, 49, 3) + eye(65, 49, 2.8);
      case 'wide':
        return '<path d="M40 40.5 Q46 37 52 40.5" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          '<path d="M60 40.5 Q65 37 70 40.5" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          '<ellipse cx="46" cy="48" rx="4.6" ry="4" fill="#f8fafc"/><ellipse cx="65" cy="48" rx="4.1" ry="3.8" fill="#f8fafc"/>' +
          eye(46.4, 48.3, 2.7) + eye(65.4, 48.3, 2.5);
      case 'narrow':
        return '<path d="M40 43 H52 M60 43 H70" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>' +
          '<path d="M42 48.5 Q46 46.6 50 48.5 M61.5 48.5 Q65 46.6 68.5 48.5" stroke="' + (dark ? '#0f172a' : shadeHex(ec, -0.35)) + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      case 'side':
        return '<path d="M40 42 Q46 39 52 42" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          '<path d="M60 41 Q65 39.5 70 42.5" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          eye(48.2, 48, 3) + eye(67.2, 48, 2.7);
      case 'normal':
      default:
        return '<path d="M40 42 Q46 39 52 42" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          '<path d="M60 42 Q65 39 70 42" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          eye(46, 48, 3.1) + eye(65, 48, 2.8);
    }
  }

  function renderEyewear3Q(style) {
    switch (style) {
      case 'sunglasses':
        return '<path d="M36 44 H55 L53 53 Q45 55 37 52 Z" fill="#090d16" stroke="#fbbf24" stroke-width="1.2"/>' +
          '<path d="M58 44 H75 L73 52 Q66 54 59 52 Z" fill="#090d16" stroke="#fbbf24" stroke-width="1.2"/>' +
          '<line x1="55" y1="46" x2="58" y2="46" stroke="#fbbf24" stroke-width="1.8"/>' +
          '<line x1="29" y1="46" x2="36" y2="46" stroke="#fbbf24" stroke-width="1.6"/>' +
          '<path d="M40 46 L46 51 M62 46 L67 51" stroke="rgba(255,255,255,0.45)" stroke-width="1.6" stroke-linecap="round"/>';
      case 'glasses':
        return '<circle cx="46" cy="48" r="7" fill="rgba(255,255,255,0.12)" stroke="#fbbf24" stroke-width="1.8"/>' +
          '<circle cx="65" cy="48" r="6.4" fill="rgba(255,255,255,0.12)" stroke="#fbbf24" stroke-width="1.8"/>' +
          '<line x1="53" y1="48" x2="58.5" y2="48" stroke="#fbbf24" stroke-width="1.8"/>';
      case 'monocle':
        return '<circle cx="65" cy="48" r="7" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="2"/>' +
          '<path d="M71 52 Q74 64 70 74" stroke="#fbbf24" stroke-width="1.2" fill="none" stroke-dasharray="2 1.5"/>';
      case 'aviator':
        return '<path d="M37 43.5 H55 Q55.5 54.5 46 54.5 Q37 54.5 37 43.5 Z" fill="#78350f" fill-opacity="0.78" stroke="#fde68a" stroke-width="1.1"/>' +
          '<path d="M58 43.5 H74 Q74 53.5 66 53.5 Q58 53.5 58 43.5 Z" fill="#78350f" fill-opacity="0.78" stroke="#fde68a" stroke-width="1.1"/>' +
          '<path d="M55 44.5 Q56.5 42.8 58 44.5 M55 43.2 H58" stroke="#fde68a" stroke-width="1" fill="none"/>' +
          '<line x1="30" y1="45" x2="37" y2="44.5" stroke="#fde68a" stroke-width="1.3"/>' +
          '<path d="M40 46 L45 51" stroke="rgba(255,255,255,0.4)" stroke-width="1.4" stroke-linecap="round"/>';
      case 'round':
        return '<circle cx="46" cy="48" r="6.4" fill="rgba(186,230,253,0.08)" stroke="#1e293b" stroke-width="1.7"/>' +
          '<circle cx="65" cy="48" r="5.9" fill="rgba(186,230,253,0.08)" stroke="#1e293b" stroke-width="1.7"/>' +
          '<path d="M52.4 47.5 Q55.8 45.5 59.1 47.5 M39.6 47 L30 45.5" stroke="#1e293b" stroke-width="1.5" fill="none"/>';
      case 'reading':
        return '<path d="M39 48.5 H53 Q53 55.5 46 55.5 Q39 55.5 39 48.5 Z" fill="rgba(255,255,255,0.1)" stroke="#fbbf24" stroke-width="1.5"/>' +
          '<path d="M59 48.5 H71 Q71 55 65 55 Q59 55 59 48.5 Z" fill="rgba(255,255,255,0.1)" stroke="#fbbf24" stroke-width="1.5"/>' +
          '<path d="M53 49 Q56 47.5 59 49 M39 48.8 L30 46.5" stroke="#fbbf24" stroke-width="1.2" fill="none"/>';
      default:
        return '';
    }
  }

  function renderMouth3Q(style, light) {
    var stroke = light ? '#f8fafc' : '#1e293b';
    switch (style) {
      case 'grin':
        return '<path d="M48 59 Q58 67 66 58 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/>';
      case 'beam':
        return '<path d="M47.5 58 Q57.5 70 67 57 Z" fill="#7f1d1d" stroke="#1e293b" stroke-width="1.4" stroke-linejoin="round"/>' +
          '<path d="M49 58.6 Q57.5 61 65.5 57.8" stroke="#f8fafc" stroke-width="1.6" fill="none"/>' +
          '<ellipse cx="57.5" cy="64" rx="3.4" ry="1.6" fill="#f87171"/>';
      case 'smirk':
        return '<path d="M50 61.5 Q58 63.5 66 57" stroke="' + stroke + '" stroke-width="2.3" fill="none" stroke-linecap="round"/>';
      case 'serious':
        return '<path d="M50 61 Q58 60 65 61" stroke="' + stroke + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
      case 'pout':
        return '<ellipse cx="57.5" cy="61" rx="2.6" ry="2.2" fill="#7f1d1d" stroke="#1e293b" stroke-width="1"/>';
      case 'frown':
        return '<path d="M49 64 Q58 57 66 64" stroke="' + stroke + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
      case 'smile':
      default:
        return '<path d="M49 59 Q58 65 65 58" stroke="' + stroke + '" stroke-width="2.3" fill="none" stroke-linecap="round"/>';
    }
  }

  // Sakal/bıyık: under = ağzın altında kalan, over = ağzın üstüne binen (bıyık)
  function renderFacialHair3Q(style, hairColor) {
    var mustache = '<path d="M44 59 Q51 54 58 58 Q64 54 70 58 Q64 61 58 59 Q51 62 44 59 Z" fill="' + hairColor + '"/>';
    var beard = '<path d="M34 56 C35 72, 48 76, 61 74 C70 72, 74 63, 73 55 C70 61, 65 63, 58 63 C48 63, 40 60, 34 56 Z" fill="' + hairColor + '" opacity="0.92"/>';
    switch (style) {
      case 'stubble':
        return { under: '<path d="M33 54 C35 71, 48 75, 61 73 C70 71, 74 62, 73 53 C69 60, 64 62, 58 62 C48 62, 40 59, 33 54 Z" fill="' + hairColor + '" opacity="0.3"/>' +
          '<path d="M46 57.5 Q52 55.5 58 57 Q64 55.5 69 57.5" stroke="' + hairColor + '" stroke-width="2" fill="none" opacity="0.35"/>', over: '', light: false };
      case 'mustache':
        return { under: '', over: mustache, light: false };
      case 'handlebar':
        return { under: '', over: '<path d="M41 54 Q43 60 49 58.5 Q54 55 58 57.5 Q62 55 66 57.5 Q71 59.5 73 54 Q74.5 61 67 61 Q62 60.5 58 59.5 Q54 60.5 49 61.2 Q41.5 62 41 54 Z" fill="' + hairColor + '"/>', light: false };
      case 'goatee':
        return { under: '<path d="M52 63.5 Q57.5 74 63 63.5 Q57.5 66 52 63.5 Z" fill="' + hairColor + '"/>', over: '', light: false };
      case 'sideburns':
        return { under: '<path d="M31.5 46 C32 56, 36 63, 42 67 L44.5 64 C39.5 60.5, 36.5 55, 35.5 46 Z" fill="' + hairColor + '" opacity="0.95"/>', over: '', light: false };
      case 'beard':
        return { under: beard, over: '', light: true };
      case 'full':
        return { under: beard, over: mustache, light: true };
      default:
        return { under: '', over: '', light: false };
    }
  }

  function renderAccessory3Q(av) {
    var g = BODY_GEO[av.bodyType] || BODY_GEO.normal;
    var cx = g.cx, cy = g.cy;
    var lx = cx - Math.min(15, g.w - 6), ly = cy + 11;
    switch (av.accessory) {
      case 'gold_chain':
        return '<path d="M' + (cx - 10) + ' ' + (cy + 1) + ' Q' + cx + ' ' + (cy + 15) + ' ' + (cx + 10) + ' ' + (cy + 1) + '" stroke="#fbbf24" stroke-width="1.7" fill="none" stroke-dasharray="2 0.8"/>' +
          '<circle cx="' + cx + '" cy="' + (cy + 9.6) + '" r="2.6" fill="#fbbf24" stroke="#92400e" stroke-width="0.7"/>' +
          '<text x="' + cx + '" y="' + (cy + 11.2) + '" font-size="4" font-weight="800" text-anchor="middle" fill="#92400e" font-family="Arial">₺</text>';
      case 'nazar':
        return '<circle cx="' + lx + '" cy="' + ly + '" r="3.4" fill="#1e40af" stroke="#fbbf24" stroke-width="0.6"/>' +
          '<circle cx="' + lx + '" cy="' + ly + '" r="2.2" fill="#f8fafc"/><circle cx="' + lx + '" cy="' + ly + '" r="1.4" fill="#60a5fa"/><circle cx="' + lx + '" cy="' + ly + '" r="0.7" fill="#0f172a"/>';
      case 'rose':
        return '<path d="M' + (lx - 1) + ' ' + (ly + 2) + ' L' + (lx - 3) + ' ' + (ly + 7) + '" stroke="#15803d" stroke-width="1.2"/>' +
          '<ellipse cx="' + (lx - 3.4) + '" cy="' + (ly + 5) + '" rx="2" ry="1" fill="#16a34a" transform="rotate(-40 ' + (lx - 3.4) + ' ' + (ly + 5) + ')"/>' +
          '<circle cx="' + lx + '" cy="' + ly + '" r="3.2" fill="#be123c"/>' +
          '<path d="M' + (lx - 1.6) + ' ' + ly + ' Q' + lx + ' ' + (ly - 2) + ' ' + (lx + 1.6) + ' ' + ly + ' Q' + lx + ' ' + (ly + 1.6) + ' ' + (lx - 1.6) + ' ' + ly + '" stroke="#fda4af" stroke-width="0.7" fill="none"/>';
      case 'pin':
        return '<path d="M' + lx + ' ' + (ly - 3.4) + ' l1 2.2 l2.4 0.3 l-1.8 1.6 l0.5 2.4 l-2.1 -1.2 l-2.1 1.2 l0.5 -2.4 l-1.8 -1.6 l2.4 -0.3 Z" fill="#fbbf24" stroke="#92400e" stroke-width="0.5"/>';
      case 'earring':
        return '<circle cx="30.5" cy="54.5" r="1.9" fill="none" stroke="#fbbf24" stroke-width="1.2"/>';
      case 'scarf':
        return '<path d="M' + (cx - 11) + ' ' + (cy - 3) + ' Q' + cx + ' ' + (cy + 6) + ' ' + (cx + 11) + ' ' + (cy - 3) + ' L' + (cx + 8) + ' ' + (cy + 3) + ' Q' + cx + ' ' + (cy + 9) + ' ' + (cx - 8) + ' ' + (cy + 3) + ' Z" fill="' + av.bgColor + '"/>' +
          '<path d="M' + (cx - 3) + ' ' + (cy + 5) + ' L' + (cx - 7) + ' ' + (cy + 19) + ' L' + (cx - 2) + ' ' + (cy + 18) + ' L' + (cx + 1) + ' ' + (cy + 6) + ' Z" fill="' + shadeHex(av.bgColor, -0.2) + '"/>' +
          '<path d="M' + (cx - 8) + ' ' + (cy + 1) + ' Q' + cx + ' ' + (cy + 6.5) + ' ' + (cx + 8) + ' ' + (cy + 1) + '" stroke="#fde68a" stroke-width="0.7" stroke-dasharray="1.5 1.5" fill="none"/>';
      default:
        return '';
    }
  }

  function renderMark3Q(style, skinShadow) {
    switch (style) {
      case 'freckles':
        return [[40, 54], [42.5, 55.6], [41, 57], [44, 53.6], [63, 54.5], [65.5, 55.8], [67.5, 54.2], [64.5, 57.2]].map(function (pt) {
          return '<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="0.75" fill="' + shadeHex(skinShadow, -0.15) + '" opacity="0.85"/>';
        }).join('');
      case 'blush':
        return '<ellipse cx="41" cy="55.5" rx="4" ry="2.4" fill="#f43f5e" opacity="0.26"/><ellipse cx="67" cy="55" rx="3.6" ry="2.3" fill="#f43f5e" opacity="0.26"/>';
      case 'mole':
        return '<circle cx="66" cy="60" r="1.05" fill="' + shadeHex(skinShadow, -0.4) + '"/>';
      case 'scar':
        return '<path d="M38 50 L43 58" stroke="#9f1239" stroke-width="1.5" stroke-linecap="round"/><path d="M38.8 53 L41.2 52 M40.4 55.6 L42.8 54.6" stroke="#9f1239" stroke-width="1"/>';
      default:
        return '';
    }
  }

  var FACE_PATHS = {
    oval: 'M30 43 C30 27, 44 24, 57 24 C69 24, 75 33, 75 46 C75 58, 69 67, 56 69 C42 70, 31 61, 30 43 Z',
    round: 'M29 45 C29 29, 43 24, 56 24 C70 24, 77 33, 77 46 C77 60, 69 69, 55 69 C40 69, 29 60, 29 45 Z',
    square: 'M30 42 C30 28, 42 24, 57 24 C69 24, 75 31, 75 42 L75 53 C75 63, 68 68, 56 69 C43 69, 31 63, 30 52 Z',
    long: 'M31 42 C31 25, 44 22, 57 22 C68 22, 74 31, 74 45 C74 60, 68 70, 56 72 C43 72, 32 62, 31 42 Z',
    heart: 'M30 41 C30 27, 44 24, 57 24 C70 24, 76 32, 75 43 C74 55, 66 65, 56 70 C45 68, 31 58, 30 41 Z'
  };

  function renderBackdrop(style) {
    var c = 'rgba(7,11,20,0.42)';
    switch (style) {
      case 'bosphorus':
        return '<path d="M4 96 V72 H96 V96 Z" fill="rgba(14,116,144,0.28)"/>' +
          '<path d="M4 70 H96" stroke="' + c + '" stroke-width="3"/>' +
          '<path d="M20 70 V36 M80 70 V36" stroke="' + c + '" stroke-width="3.2"/>' +
          '<path d="M4 46 Q20 34 20 36 Q50 66 80 36 Q80 34 96 46" stroke="' + c + '" stroke-width="1.4" fill="none"/>' +
          '<path d="M30 52 V70 M40 59 V70 M50 61 V70 M60 59 V70 M70 52 V70" stroke="' + c + '" stroke-width="0.9"/>';
      case 'galata':
        return '<path d="M4 96 V70 H12 V64 H18 V96 Z M60 96 V66 H70 V58 H80 V70 H96 V96 Z" fill="' + c + '"/>' +
          '<path d="M19 96 V46 H33 V96 Z" fill="' + c + '"/>' +
          '<path d="M17 47 H35 L26 26 Z" fill="' + c + '"/>' +
          '<rect x="22" y="52" width="2" height="4" fill="rgba(251,191,36,0.3)"/><rect x="28" y="52" width="2" height="4" fill="rgba(251,191,36,0.3)"/>';
      case 'plain':
        return '';
      case 'skyline':
      default:
        return '<path d="M4 96 V64 H13 V52 H22 V67 H31 V47 H42 V68 H68 V54 H79 V43 H88 V62 H96 V96 Z" fill="' + c + '"/>';
    }
  }

  var COVERING_HATS = { cap: 1, beanie: 1, fez: 1, top_hat: 1, flat_cap: 1, panama: 1, beret: 1, captain: 1, hard_hat: 1 };

  function renderAvatarSVG(rawAvatar, size, opts) {
    var av = sanitizeAvatar(rawAvatar);
    var px = Number(size) || 64;
    var o = opts || {};
    var uid = 'cmav' + (++svgUidCounter);

    var skinHighlight = shadeHex(av.skinTone, 0.18);
    var skinShadow = shadeHex(av.skinTone, -0.26);
    var suitLight = shadeHex(av.shirtColor, 0.22);
    var suitDark = shadeHex(av.shirtColor, -0.42);
    var hairDark = shadeHex(av.hairColor, -0.35);
    var bgDark = shadeHex(av.bgColor, -0.55);

    var hair = renderHairParts(av.hairStyle, av.hairColor, uid);
    var hatOn = av.headwear !== 'none';
    var covering = !!COVERING_HATS[av.headwear];
    var hairFront = covering ? hair.sideburn : hair.front;
    var facial = renderFacialHair3Q(av.facialHair, av.hairColor);

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (o.viewBox || '0 0 100 100') + '" width="' +
      px +
      '" height="' +
      px +
      '" role="img" aria-label="Baronia Patron Avatarı">' +
      '<defs>' +
      '<radialGradient id="' + uid + '-bg" cx="38%" cy="28%" r="75%">' +
      '<stop offset="0%" stop-color="' + av.bgColor + '" stop-opacity="0.92"/>' +
      '<stop offset="55%" stop-color="#111c33"/>' +
      '<stop offset="100%" stop-color="' + bgDark + '"/>' +
      '</radialGradient>' +
      '<linearGradient id="' + uid + '-gold" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#fde68a"/>' +
      '<stop offset="50%" stop-color="#f59e0b"/>' +
      '<stop offset="100%" stop-color="#92400e"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '-skin" x1="20%" y1="15%" x2="88%" y2="90%">' +
      '<stop offset="0%" stop-color="' + skinHighlight + '"/>' +
      '<stop offset="52%" stop-color="' + av.skinTone + '"/>' +
      '<stop offset="100%" stop-color="' + skinShadow + '"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '-suit" x1="15%" y1="0%" x2="90%" y2="100%">' +
      '<stop offset="0%" stop-color="' + suitLight + '"/>' +
      '<stop offset="55%" stop-color="' + av.shirtColor + '"/>' +
      '<stop offset="100%" stop-color="' + suitDark + '"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '-shirtshade" x1="10%" y1="0%" x2="90%" y2="100%">' +
      '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.15"/>' +
      '<stop offset="100%" stop-color="#0f172a" stop-opacity="0.35"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '-hair" x1="10%" y1="0%" x2="90%" y2="100%">' +
      '<stop offset="0%" stop-color="' + av.hairColor + '"/>' +
      '<stop offset="100%" stop-color="' + hairDark + '"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '-fez" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#ef4444"/>' +
      '<stop offset="100%" stop-color="#7f1d1d"/>' +
      '</linearGradient>' +
      '<clipPath id="' + uid + '-clip"><circle cx="50" cy="50" r="45.5"/></clipPath>' +
      '</defs>' +
      '<circle cx="50" cy="50" r="48.5" fill="url(#' + uid + '-bg)" stroke="url(#' + uid + '-gold)" stroke-width="3"/>' +
      '<g clip-path="url(#' + uid + '-clip)">' +
      renderBackdrop(av.backdrop) +
      '<circle cx="54" cy="45" r="28" fill="' + av.bgColor + '" opacity="0.24"/>' +
      '<ellipse cx="51" cy="92" rx="36" ry="12" fill="rgba(0,0,0,0.45)"/>' +
      hair.back +
      renderSuitStyle(av, uid, suitLight, suitDark) +
      '<path d="M42 61 H59 V71 Q51 75 42 71 Z" fill="' + skinShadow + '"/>' +
      (av.accessory === 'earring' ? '' : renderAccessory3Q(av)) +
      '<circle cx="30" cy="49" r="5.2" fill="' + skinShadow + '"/>' +
      '<path d="' + (FACE_PATHS[av.faceShape] || FACE_PATHS.oval) + '" fill="url(#' + uid + '-skin)"/>' +
      '<ellipse cx="44" cy="52" rx="4.5" ry="2.6" fill="rgba(255,255,255,0.14)"/>' +
      '<path d="M58 46 L61 54 L56 56" stroke="' + skinShadow + '" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      renderMark3Q(av.mark, skinShadow) +
      (av.accessory === 'earring' ? renderAccessory3Q(av) : '') +
      hairFront +
      (hatOn ? renderHeadwear3Q(av.headwear, av, uid) : '') +
      renderEyes3Q(av.eyeStyle, av.eyeColor) +
      facial.under +
      renderMouth3Q(av.mouthStyle, facial.light) +
      facial.over +
      renderEyewear3Q(av.eyewear) +
      '</g>' +
      (o.plain ? '' : '<circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>') +
      '</svg>'
    );
  }

  function renderAvatarDataURL(rawAvatar, size) {
    var svg = renderAvatarSVG(rawAvatar, size || 128);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  CM.Avatar = {
    OPTIONS: OPTIONS,
    PRESETS: PRESETS,
    assignPlayerColors: assignPlayerColors,
    sanitizeAvatar: sanitizeAvatar,
    createDefaultAvatar: createDefaultAvatar,
    createRandomAvatar: createRandomAvatar,
    renderAvatarSVG: renderAvatarSVG,
    renderAvatarDataURL: renderAvatarDataURL
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CM.Avatar;
  }
})(typeof window !== 'undefined' ? window : globalThis);
