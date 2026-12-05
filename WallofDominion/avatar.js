/* =========================================================================
   WALLS OF DOMINION — Hükümdar Portre Motoru (v3)
   Ortak dosya: hem index.html (online lobi) hem game.html (oyun) kullanır.
   - Eski avatar kayıtları (v2: headgear/eyes/facial karışık alanlar) otomatik
     yeni alanlara taşınır; eski portreler aynı görünür.
   - Kahvehane'deki stüdyo yaklaşımı: sekmeli kategoriler, her seçenekte
     canlı mini önizleme, hazır karakterler, mantıklı rastgele kombinasyon.
   ========================================================================= */

const AVATAR_BACKGROUNDS = {
    royal: { label: 'Kraliyet Moru', stops: ['#4c1d95', '#1e1b4b', '#090d16'], hex: '#5b21b6' },
    midnight: { label: 'Gece Mavisi', stops: ['#1d4ed8', '#0f172a', '#020617'], hex: '#1d4ed8' },
    crimson: { label: 'Kan Kızılı', stops: ['#9f1239', '#3f0d1a', '#0b0507'], hex: '#9f1239' },
    forest: { label: 'Orman Yeşili', stops: ['#166534', '#0f2a1c', '#050c08'], hex: '#15803d' },
    dawn: { label: 'Şafak Altını', stops: ['#b45309', '#3b1d0a', '#0c0703'], hex: '#c2410c' },
    frost: { label: 'Buz Turkuazı', stops: ['#0e7490', '#0c2a33', '#03080b'], hex: '#0e7490' }
};

const AVATAR_SKIN_TONES = {
    porcelain: { label: 'Porselen', fill: '#f3d9c4', shade: '#d6b297' },
    fair: { label: 'Açık Ten', fill: '#e8c5a8', shade: '#cca07e' },
    rosy: { label: 'Pembe', fill: '#e6b39c', shade: '#c78f77' },
    sand: { label: 'Kum', fill: '#c7a17a', shade: '#a88159' },
    olive: { label: 'Zeytin', fill: '#b99566', shade: '#957249' },
    warm: { label: 'Buğday', fill: '#a97d56', shade: '#875f3c' },
    bronze: { label: 'Bronz', fill: '#7c583c', shade: '#5c3e27' },
    umber: { label: 'Kahve', fill: '#6a4630', shade: '#4c301e' },
    deep: { label: 'Koyu', fill: '#5a3822', shade: '#3e2414' },
    ebony: { label: 'Abanoz', fill: '#45291a', shade: '#2c180e' }
};

const AVATAR_FACE_SHAPES = {
    oval: 'Oval',
    round: 'Yuvarlak',
    square: 'Köşeli',
    long: 'Uzun',
    heart: 'Sivri Çene'
};

const AVATAR_BODY_TYPES = {
    slim: 'Zayıf',
    standard: 'Standart',
    muscular: 'Kaslı',
    stout: 'Göbekli'
};

const AVATAR_HAIR_STYLES = {
    short: 'Kısa Kesim',
    side_part: 'Yana Taralı',
    wavy: 'Dalgalı',
    curly: 'Kıvırcık',
    messy: 'Dağınık',
    braided: 'Örgülü',
    long: 'Uzun Saç',
    ponytail: 'At Kuyruğu',
    topknot: 'Tepe Topuzu',
    bowl: 'Kâküllü Küt',
    mohawk: 'Mohikan',
    buzz: 'Asker Tıraşı',
    bald: 'Karizmatik Kel'
};

const AVATAR_HAIR_COLORS = {
    raven: { label: 'Kuzguni Siyah', hex: '#1e293b' },
    dark_brown: { label: 'Koyu Kahve', hex: '#3b2416' },
    chestnut: { label: 'Kestane', hex: '#6e3818' },
    auburn: { label: 'Kızıl Kahve', hex: '#7c2d12' },
    copper: { label: 'Bakır Turuncu', hex: '#d97706' },
    crimson: { label: 'Kızıl', hex: '#991b1b' },
    blonde: { label: 'Sarı', hex: '#c99a3e' },
    platinum: { label: 'Platin', hex: '#e7e2d3' },
    ash: { label: 'Kül Gri', hex: '#5b5f66' },
    silver: { label: 'Gümüş Gri', hex: '#94a3b8' }
};

const AVATAR_HEADGEAR = {
    none: 'Başlıksız',
    crown: 'Altın Taç',
    tiara: 'Kraliçe Tacı',
    circlet: 'İnce Diadem',
    laurel: 'Defne Tacı',
    jester_cap: 'Çıngıraklı Şapka',
    knight_helm: 'Şövalye Miğferi',
    viking_helm: 'Boynuzlu Miğfer',
    iron_cap: 'Demir Başlık',
    wizard_hat: 'Büyücü Şapkası',
    hood: 'Haydut Kapüşonu',
    feather_cap: 'Tüylü Okçu Şapkası',
    turban: 'Sarık',
    bandana: 'Korsan Bandanası'
};

const AVATAR_HAT_COLORS = {
    auto: { label: 'Kıyafetle Uyumlu', hex: 'conic-gradient(#7f1d1d, #1e3a8a, #065f46, #581c87, #7f1d1d)' },
    scarlet: { label: 'Al', hex: '#b91c1c' },
    royal_blue: { label: 'Lacivert', hex: '#1e3a8a' },
    moss: { label: 'Yosun', hex: '#3f6212' },
    plum: { label: 'Mürdüm', hex: '#6b21a8' },
    ivory: { label: 'Fildişi', hex: '#f5f0e1' },
    sable: { label: 'Samur', hex: '#292524' },
    saffron: { label: 'Safran', hex: '#ca8a04' }
};

const AVATAR_EYES = {
    sharp: 'Keskin Bakış',
    happy: 'Gülen Göz',
    stern: 'Sert Bakış',
    weary: 'Yorgun Bakış',
    wide: 'İri Göz',
    narrow: 'Kısık Göz',
    wink: 'Göz Kırpan',
    closed: 'Mutlu Kapalı'
};

const AVATAR_EYE_COLORS = {
    dark: { label: 'Kara', hex: '#0f172a' },
    brown: { label: 'Kahve', hex: '#5b3a22' },
    hazel: { label: 'Ela', hex: '#8a6a2a' },
    green: { label: 'Yeşil', hex: '#2f7a3a' },
    blue: { label: 'Mavi', hex: '#2f67b0' },
    grey: { label: 'Gri', hex: '#64748b' },
    amber: { label: 'Kehribar', hex: '#c2780f' },
    violet: { label: 'Mistik Mor', hex: '#7c3aed' }
};

const AVATAR_NOSES = {
    none: 'Sade',
    small: 'Küçük',
    hooked: 'Kemerli',
    round: 'Yuvarlak',
    broad: 'Geniş'
};

const AVATAR_MOUTHS = {
    smile: 'Özgüvenli Gülüş',
    smirk: 'Kurnaz Sırıtış',
    serious: 'Ciddi Hükümdar',
    grin: 'Dişlek Gülüş',
    laugh: 'Kahkaha',
    frown: 'Somurtkan',
    pout: 'Şaşkın'
};

const AVATAR_BEARDS = {
    none: 'Yok',
    stubble: 'Kirli Sakal',
    mustache: 'Klasik Bıyık',
    handlebar: 'Pala Bıyık',
    goatee: 'Sivri Sakal',
    king_beard: 'Kral Sakalı',
    full: 'Gür Sakal & Bıyık',
    long_beard: 'Uzun Sakal',
    braided_beard: 'Örgülü Sakal'
};

const AVATAR_EYEWEAR = {
    none: 'Yok',
    monocle: 'Altın Monokl',
    eyepatch: 'Göz Bandı',
    round_glasses: 'Bilge Gözlüğü',
    mask: 'Haydut Maskesi'
};

const AVATAR_MARKS = {
    none: 'Yok',
    scar: 'Kaş Yarası',
    cheek_scar: 'Yanak Yarası',
    face_paint: 'Yüz Boyası',
    rune_tattoo: 'Rün Dövmesi',
    freckles: 'Çil',
    blush: 'Allık',
    mole: 'Ben'
};

const AVATAR_OUTFITS = {
    royal_cloak: 'Kraliyet Kaftanı',
    noble_cape: 'Asil Pelerin',
    kaftan: 'Saray Kaftanı',
    gown: 'Saray Elbisesi',
    plate_armor: 'Plaka Zırh',
    chainmail: 'Zincir Zırh',
    tabard: 'Armalı Cüppe',
    mage_robe: 'Büyücü Cübbesi',
    rogue_leather: 'Haydut Derisi',
    archer: 'Okçu Yeleği',
    fur_mantle: 'Kürk Manto',
    tunic: 'Köylü Tuniği',
    harlequin: 'Baklava Kostüm',
    tattered: 'Yırtık Kıyafet'
};

const AVATAR_OUTFIT_COLORS = {
    slate: { label: 'Gece Laciverti', fill: '#1e293b', dark: '#0f172a' },
    charcoal: { label: 'Koyu Kül', fill: '#334155', dark: '#1e293b' },
    black: { label: 'Kuzgun Siyahı', fill: '#18181b', dark: '#09090b' },
    burgundy: { label: 'Bordo', fill: '#7f1d1d', dark: '#450a0a' },
    crimson: { label: 'Al Kırmızı', fill: '#b91c1c', dark: '#7f1d1d' },
    navy: { label: 'Kraliyet Mavisi', fill: '#1e3a8a', dark: '#172554' },
    teal: { label: 'Deniz Yeşili', fill: '#0f766e', dark: '#134e4a' },
    emerald: { label: 'Zümrüt Yeşili', fill: '#065f46', dark: '#022c22' },
    forest: { label: 'Orman', fill: '#3f6212', dark: '#1a2e05' },
    ochre: { label: 'Hardal', fill: '#a16207', dark: '#713f12' },
    purple: { label: 'Mistik Mor', fill: '#581c87', dark: '#2e1065' },
    ivory: { label: 'Fildişi', fill: '#d6d3d1', dark: '#78716c' }
};

const AVATAR_ACCESSORIES = {
    none: 'Yok',
    amulet: 'Muska Kolye',
    medallion: 'Altın Madalyon',
    earring: 'Altın Küpe',
    rose: 'Yaka Gülü',
    pauldron: 'Demir Omuzluk',
    raven: 'Omuz Kuzgunu',
    shackles: 'Demir Zincir'
};

// Alan → sözlük (sanitize ve editör bu tabloyu kullanır)
const AVATAR_FIELDS = {
    background: AVATAR_BACKGROUNDS,
    skin: AVATAR_SKIN_TONES,
    faceShape: AVATAR_FACE_SHAPES,
    bodyType: AVATAR_BODY_TYPES,
    hair: AVATAR_HAIR_STYLES,
    hairColor: AVATAR_HAIR_COLORS,
    headgear: AVATAR_HEADGEAR,
    hatColor: AVATAR_HAT_COLORS,
    eyes: AVATAR_EYES,
    eyeColor: AVATAR_EYE_COLORS,
    nose: AVATAR_NOSES,
    mouth: AVATAR_MOUTHS,
    beard: AVATAR_BEARDS,
    eyewear: AVATAR_EYEWEAR,
    mark: AVATAR_MARKS,
    outfit: AVATAR_OUTFITS,
    outfitColor: AVATAR_OUTFIT_COLORS,
    accessory: AVATAR_ACCESSORIES
};

const AVATAR_BASE = {
    background: 'royal', skin: 'warm', faceShape: 'oval', bodyType: 'standard',
    hair: 'short', hairColor: 'copper', headgear: 'none', hatColor: 'auto',
    eyes: 'sharp', eyeColor: 'dark', nose: 'none', mouth: 'smile', beard: 'none',
    eyewear: 'none', mark: 'none', outfit: 'royal_cloak', outfitColor: 'emerald', accessory: 'none'
};

// Oyundaki 6 varsayılan krallık (eski görünümleriyle birebir aynı)
const AVATAR_DEFAULT_SLOTS = [
    { ...AVATAR_BASE, skin: 'warm', bodyType: 'standard', hair: 'short', headgear: 'crown', hairColor: 'copper', eyewear: 'monocle', mouth: 'smile', beard: 'mustache', outfit: 'royal_cloak', outfitColor: 'emerald' },
    { ...AVATAR_BASE, skin: 'fair', bodyType: 'muscular', hair: 'short', headgear: 'knight_helm', hairColor: 'raven', mark: 'scar', mouth: 'serious', outfit: 'plate_armor', outfitColor: 'navy' },
    { ...AVATAR_BASE, skin: 'fair', bodyType: 'slim', hair: 'short', headgear: 'jester_cap', hairColor: 'copper', mark: 'face_paint', mouth: 'smirk', outfit: 'harlequin', outfitColor: 'purple' },
    { ...AVATAR_BASE, skin: 'sand', bodyType: 'slim', hair: 'messy', headgear: 'none', hairColor: 'dark_brown', accessory: 'shackles', mouth: 'serious', outfit: 'tattered', outfitColor: 'charcoal' },
    { ...AVATAR_BASE, skin: 'fair', bodyType: 'standard', hair: 'short', headgear: 'wizard_hat', hairColor: 'silver', mouth: 'serious', beard: 'long_beard', outfit: 'mage_robe', outfitColor: 'purple' },
    { ...AVATAR_BASE, skin: 'bronze', bodyType: 'muscular', hair: 'short', headgear: 'hood', hairColor: 'raven', eyewear: 'eyepatch', mouth: 'serious', beard: 'goatee', outfit: 'rogue_leather', outfitColor: 'burgundy' }
];

// Hazır karakterler (Kahvehane'deki "müdavimler" gibi: seç, sonra istediğin gibi değiştir)
const AVATAR_PRESETS = [
    { name: 'Aslan Kral', av: { ...AVATAR_BASE, skin: 'warm', hair: 'wavy', hairColor: 'copper', headgear: 'crown', beard: 'king_beard', mouth: 'smile', eyes: 'sharp', outfit: 'royal_cloak', outfitColor: 'burgundy', accessory: 'medallion', bodyType: 'stout', background: 'dawn' } },
    { name: 'Kraliçe Elif', av: { ...AVATAR_BASE, skin: 'porcelain', faceShape: 'heart', hair: 'long', hairColor: 'raven', headgear: 'tiara', eyes: 'wide', eyeColor: 'green', mouth: 'smile', outfit: 'gown', outfitColor: 'navy', accessory: 'amulet', bodyType: 'slim', mark: 'blush' } },
    { name: 'Demir Şövalye', av: { ...AVATAR_BASE, skin: 'fair', faceShape: 'square', hair: 'short', hairColor: 'raven', headgear: 'knight_helm', mark: 'scar', eyes: 'stern', mouth: 'serious', outfit: 'tabard', outfitColor: 'navy', accessory: 'pauldron', bodyType: 'muscular', background: 'midnight' } },
    { name: 'Kuzey Reisi', av: { ...AVATAR_BASE, skin: 'rosy', faceShape: 'square', hair: 'braided', hairColor: 'blonde', headgear: 'viking_helm', beard: 'braided_beard', eyes: 'stern', eyeColor: 'blue', mouth: 'serious', mark: 'rune_tattoo', outfit: 'fur_mantle', outfitColor: 'charcoal', bodyType: 'muscular', background: 'frost' } },
    { name: 'Okçu Ela', av: { ...AVATAR_BASE, skin: 'sand', hair: 'ponytail', hairColor: 'auburn', headgear: 'feather_cap', hatColor: 'moss', eyes: 'wink', eyeColor: 'hazel', mouth: 'smirk', mark: 'freckles', outfit: 'archer', outfitColor: 'forest', bodyType: 'slim', background: 'forest' } },
    { name: 'Bilge Büyücü', av: { ...AVATAR_BASE, skin: 'fair', faceShape: 'long', hair: 'long', hairColor: 'platinum', headgear: 'wizard_hat', eyes: 'weary', eyeColor: 'violet', nose: 'hooked', beard: 'long_beard', mouth: 'serious', eyewear: 'round_glasses', outfit: 'mage_robe', outfitColor: 'purple', accessory: 'amulet' } },
    { name: 'Gölge Haydut', av: { ...AVATAR_BASE, skin: 'bronze', hair: 'messy', hairColor: 'raven', headgear: 'hood', eyewear: 'mask', eyes: 'narrow', eyeColor: 'amber', mouth: 'smirk', beard: 'stubble', outfit: 'rogue_leather', outfitColor: 'black', accessory: 'raven', background: 'crimson' } },
    { name: 'Paşa Kemal', av: { ...AVATAR_BASE, skin: 'olive', faceShape: 'round', hair: 'short', hairColor: 'dark_brown', headgear: 'turban', hatColor: 'ivory', beard: 'handlebar', eyes: 'happy', nose: 'broad', mouth: 'smile', outfit: 'kaftan', outfitColor: 'teal', accessory: 'medallion', bodyType: 'stout', background: 'dawn' } },
    { name: 'Soytarı Zıpzıp', av: { ...AVATAR_BASE, skin: 'porcelain', hair: 'curly', hairColor: 'copper', headgear: 'jester_cap', eyes: 'closed', mouth: 'laugh', mark: 'face_paint', outfit: 'harlequin', outfitColor: 'crimson', bodyType: 'slim', nose: 'round' } },
    { name: 'Demirci Hasan', av: { ...AVATAR_BASE, skin: 'umber', faceShape: 'square', hair: 'bald', hairColor: 'dark_brown', beard: 'full', eyes: 'stern', nose: 'broad', mouth: 'grin', outfit: 'tunic', outfitColor: 'ochre', accessory: 'earring', bodyType: 'muscular', background: 'crimson' } },
    { name: 'Korsan Kaptan', av: { ...AVATAR_BASE, skin: 'deep', hair: 'long', hairColor: 'raven', headgear: 'bandana', hatColor: 'scarlet', eyewear: 'eyepatch', mark: 'cheek_scar', beard: 'goatee', mouth: 'grin', outfit: 'noble_cape', outfitColor: 'black', accessory: 'earring', background: 'midnight' } },
    { name: 'Zindan Kaçkını', av: { ...AVATAR_BASE, skin: 'sand', faceShape: 'long', hair: 'messy', hairColor: 'chestnut', beard: 'stubble', eyes: 'weary', mouth: 'frown', mark: 'cheek_scar', outfit: 'tattered', outfitColor: 'charcoal', accessory: 'shackles', bodyType: 'slim' } },
    { name: 'Şifacı Nur', av: { ...AVATAR_BASE, skin: 'ebony', faceShape: 'oval', hair: 'topknot', hairColor: 'raven', headgear: 'circlet', eyes: 'happy', eyeColor: 'amber', mouth: 'smile', outfit: 'tunic', outfitColor: 'ivory', accessory: 'amulet', bodyType: 'standard', background: 'forest' } },
    { name: 'Genç Prens', av: { ...AVATAR_BASE, skin: 'rosy', faceShape: 'oval', hair: 'side_part', hairColor: 'blonde', headgear: 'laurel', eyes: 'wide', eyeColor: 'blue', mouth: 'smirk', outfit: 'noble_cape', outfitColor: 'navy', accessory: 'rose', bodyType: 'slim', background: 'frost' } },
    { name: 'Kale Muhafızı', av: { ...AVATAR_BASE, skin: 'warm', faceShape: 'round', hair: 'buzz', hairColor: 'ash', headgear: 'iron_cap', beard: 'mustache', eyes: 'stern', mouth: 'serious', outfit: 'chainmail', outfitColor: 'slate', accessory: 'pauldron', bodyType: 'stout' } },
    { name: 'Çöl Prensesi', av: { ...AVATAR_BASE, skin: 'bronze', faceShape: 'heart', hair: 'long', hairColor: 'dark_brown', headgear: 'circlet', eyes: 'wide', eyeColor: 'amber', mouth: 'pout', mark: 'mole', outfit: 'gown', outfitColor: 'crimson', accessory: 'earring', bodyType: 'slim', background: 'dawn' } }
];

// Eski (v2) alan değerlerinin yeni alanlara taşınması
const AVATAR_LEGACY_HAIR_HEADGEAR = ['short', 'wavy', 'braided', 'messy', 'bald'];
// v2'de de bulunan alanlar (geçersizse slot varsayılanına düşer)
const AVATAR_V2_KEYS = ['skin', 'bodyType', 'headgear', 'hairColor', 'eyes', 'outfit', 'outfitColor'];
const AVATAR_LEGACY_EYE_EXTRAS = {
    monocle: { eyewear: 'monocle' },
    eyepatch: { eyewear: 'eyepatch' },
    scar: { mark: 'scar' },
    face_paint: { mark: 'face_paint' },
    shackles: { accessory: 'shackles' }
};
const AVATAR_LEGACY_FACIAL = {
    smile: { mouth: 'smile', beard: 'none' },
    smirk: { mouth: 'smirk', beard: 'none' },
    serious: { mouth: 'serious', beard: 'none' },
    mustache: { mouth: 'smile', beard: 'mustache' },
    king_beard: { mouth: 'serious', beard: 'king_beard' },
    long_beard: { mouth: 'serious', beard: 'long_beard' },
    goatee: { mouth: 'serious', beard: 'goatee' }
};

function getDefaultAvatar(slotIndex = 0) {
    return { ...AVATAR_DEFAULT_SLOTS[Math.abs(Number(slotIndex) || 0) % AVATAR_DEFAULT_SLOTS.length] };
}

function migrateLegacyAvatar(raw) {
    const out = { ...raw };
    // v2: headgear hem saç hem şapka idi → hair + headgear
    if (typeof out.hair !== 'string') {
        if (AVATAR_LEGACY_HAIR_HEADGEAR.includes(out.headgear)) {
            out.hair = out.headgear;
            out.headgear = 'none';
        } else if (typeof out.headgear === 'string') {
            out.hair = 'short';
        }
    }
    // v2: eyes içinde aksesuarlar vardı → eyewear / mark / accessory
    const extra = AVATAR_LEGACY_EYE_EXTRAS[out.eyes];
    if (extra) {
        out.eyes = 'sharp';
        Object.keys(extra).forEach(k => { if (typeof out[k] !== 'string' || out[k] === 'none') out[k] = extra[k]; });
    }
    // v2: facial ağız + sakal karışıktı → mouth + beard
    if (typeof out.facial === 'string' && (typeof out.mouth !== 'string' || typeof out.beard !== 'string')) {
        const f = AVATAR_LEGACY_FACIAL[out.facial];
        if (f) {
            if (typeof out.mouth !== 'string') out.mouth = f.mouth;
            if (typeof out.beard !== 'string') out.beard = f.beard;
        }
    }
    delete out.facial;
    return out;
}

function sanitizeAvatar(raw, slotIndex = 0) {
    const fallback = getDefaultAvatar(slotIndex);
    if (!raw || typeof raw !== 'object') return fallback;
    const src = migrateLegacyAvatar(raw);
    const out = {};
    Object.keys(AVATAR_FIELDS).forEach(field => {
        const dict = AVATAR_FIELDS[field];
        const val = src[field];
        if (typeof val === 'string' && Object.prototype.hasOwnProperty.call(dict, val)) out[field] = val;
        else if (val === undefined && !AVATAR_V2_KEYS.includes(field)) out[field] = AVATAR_BASE[field]; // eski kayıtta olmayan yeni alan
        else out[field] = fallback[field];
    });
    return out;
}

function randomizeAvatar() {
    const pickKey = obj => {
        const keys = Object.keys(obj);
        return keys[Math.floor(Math.random() * keys.length)];
    };
    const av = {};
    Object.keys(AVATAR_FIELDS).forEach(field => { av[field] = pickKey(AVATAR_FIELDS[field]); });
    // Daha inandırıcı kombinasyonlar (Kahvehane'deki gibi): her şey aynı anda gelmesin
    if (Math.random() < 0.45) av.beard = 'none';
    if (Math.random() < 0.3) av.headgear = 'none';
    if (Math.random() < 0.65) av.eyewear = 'none';
    if (Math.random() < 0.5) av.mark = 'none';
    if (Math.random() < 0.45) av.accessory = 'none';
    if (Math.random() < 0.5) av.nose = 'none';
    if (Math.random() < 0.6) av.hatColor = 'auto';
    if (Math.random() < 0.55) av.eyeColor = 'dark';
    if (av.outfit === 'gown' && av.beard !== 'none' && Math.random() < 0.7) av.beard = 'none';
    return sanitizeAvatar(av, 0);
}

/* ------------------------------ ÇİZİM ------------------------------ */

function wodMixHex(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) + ((((pb >> 16) & 255) - ((pa >> 16) & 255)) * t));
    const g = Math.round(((pa >> 8) & 255) + ((((pb >> 8) & 255) - ((pa >> 8) & 255)) * t));
    const bl = Math.round((pa & 255) + (((pb & 255) - (pa & 255)) * t));
    return '#' + [r, g, bl].map(x => x.toString(16).padStart(2, '0')).join('');
}

const AVATAR_FACE_GEOMETRY = {
    oval: { rx: 12.8, top: 14.5, bottom: 43.5, svg: (f) => `<ellipse cx="32" cy="29" rx="12.8" ry="14.5" fill="${f}"/>` },
    round: { rx: 13.8, top: 15, bottom: 43, svg: (f) => `<ellipse cx="32" cy="29.2" rx="13.8" ry="13.9" fill="${f}"/>` },
    square: { rx: 13, top: 14.5, bottom: 43.6, svg: (f) => `<path d="M19 23 Q19 14.5 32 14.5 Q45 14.5 45 23 V34 Q45 43.6 32 43.6 Q19 43.6 19 34 Z" fill="${f}"/>` },
    long: { rx: 11.8, top: 13.6, bottom: 45, svg: (f) => `<ellipse cx="32" cy="29.4" rx="11.8" ry="15.7" fill="${f}"/>` },
    heart: { rx: 13, top: 14.5, bottom: 44, svg: (f) => `<path d="M19 26 Q19 14.5 32 14.5 Q45 14.5 45 26 Q45 35.5 32 44 Q19 35.5 19 26 Z" fill="${f}"/>` }
};

const AVATAR_HAIR_COVERING_HATS = ['knight_helm', 'iron_cap', 'viking_helm', 'hood', 'turban', 'bandana'];

function renderAvatarSvg(rawAvatar, size = 40, accentColor = '#f59e0b', opts = null) {
    const av = sanitizeAvatar(rawAvatar, 0);
    const o = opts || {};
    const skin = AVATAR_SKIN_TONES[av.skin] || AVATAR_SKIN_TONES.warm;
    const skinDeep = wodMixHex(skin.shade, '#1a0e08', 0.25);
    const hairC = (AVATAR_HAIR_COLORS[av.hairColor] || AVATAR_HAIR_COLORS.copper).hex;
    const hairHi = wodMixHex(hairC, '#ffffff', 0.25);
    const oc = AVATAR_OUTFIT_COLORS[av.outfitColor] || AVATAR_OUTFIT_COLORS.emerald;
    const eyeC = (AVATAR_EYE_COLORS[av.eyeColor] || AVATAR_EYE_COLORS.dark).hex;
    const bg = AVATAR_BACKGROUNDS[av.background] || AVATAR_BACKGROUNDS.royal;
    const accent = /^#[0-9a-fA-F]{3,8}$/.test(String(accentColor || '')) ? accentColor : '#f59e0b';
    const uid = 'av_' + Math.random().toString(36).slice(2, 8);
    const face = AVATAR_FACE_GEOMETRY[av.faceShape] || AVATAR_FACE_GEOMETRY.oval;
    const hatAuto = { jester_cap: oc.fill, hood: oc.dark, wizard_hat: '#312e81', feather_cap: '#166534', turban: '#f5f0e1', bandana: '#991b1b' };
    const hatC = av.hatColor !== 'auto' && AVATAR_HAT_COLORS[av.hatColor] ? AVATAR_HAT_COLORS[av.hatColor].hex : (hatAuto[av.headgear] || oc.fill);
    const hatDark = wodMixHex(hatC.startsWith('#') ? hatC : '#475569', '#000000', 0.35);

    const bodyWidth = { slim: 18, standard: 22, muscular: 25, stout: 27 }[av.bodyType] || 22;
    const shoulderL = 32 - bodyWidth;
    const shoulderR = 32 + bodyWidth;
    const shoulderY = av.bodyType === 'muscular' ? 42 : (av.bodyType === 'stout' ? 43 : 44);
    const baseBody = (fill, stroke, sw = 1.2) => `<path d="M${shoulderL} 64 C${shoulderL + 2} 46 21 ${shoulderY} 32 ${shoulderY} C43 ${shoulderY} ${shoulderR - 2} 46 ${shoulderR} 64 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;

    /* ---- Kıyafet ---- */
    let outfitSvg = '';
    switch (av.outfit) {
        case 'tattered':
            outfitSvg = `
                <path d="M${shoulderL} 64 L${shoulderL + 3} ${shoulderY + 2} L23 ${shoulderY} L28 48 L32 45 L36 49 L41 ${shoulderY} L${shoulderR - 3} ${shoulderY + 2} L${shoulderR} 64 Z" fill="${oc.fill}" stroke="${oc.dark}" stroke-width="1.2"/>
                <path d="M21 47 L29 61 M42 48 L34 62 M24 55 L39 51" stroke="${oc.dark}" stroke-width="1.6" stroke-linecap="round"/>
                <path d="M${shoulderL + 5} ${shoulderY + 3} L${shoulderR - 9} 60" stroke="#92400e" stroke-width="2.2" stroke-dasharray="3 2"/>
                <rect x="26" y="49" width="6" height="5" rx="0.8" fill="${oc.dark}" stroke="#78716c" stroke-width="0.6" transform="rotate(-10 29 51)"/>`;
            break;
        case 'harlequin':
            outfitSvg = `
                <path d="M${shoulderL} 64 C${shoulderL + 1} 47 21 ${shoulderY} 32 ${shoulderY} L32 64 Z" fill="${oc.fill}"/>
                <path d="M${shoulderR} 64 C${shoulderR - 1} 47 43 ${shoulderY} 32 ${shoulderY} L32 64 Z" fill="${accent}"/>
                <path d="M19 46 L24 52 L29 46 L35 52 L40 46 L45 52" fill="none" stroke="#fef08a" stroke-width="1.8" stroke-linejoin="round"/>
                <circle cx="24" cy="53.5" r="1.4" fill="#fbbf24"/><circle cx="35" cy="53.5" r="1.4" fill="#fbbf24"/><circle cx="45" cy="53" r="1.4" fill="#fbbf24"/>`;
            break;
        case 'plate_armor':
            outfitSvg = `
                <path d="M${shoulderL - 1} 64 C${shoulderL + 1} 46 20 ${shoulderY - 1} 32 ${shoulderY - 1} C44 ${shoulderY - 1} ${shoulderR - 1} 46 ${shoulderR + 1} 64 Z" fill="#64748b" stroke="#e2e8f0" stroke-width="1.3"/>
                <path d="M32 43 V64 M18 50 Q32 55 46 50" stroke="#cbd5e1" stroke-width="1.3" fill="none"/>
                <circle cx="${shoulderL + 6}" cy="49" r="2.2" fill="${accent}"/><circle cx="${shoulderR - 6}" cy="49" r="2.2" fill="${accent}"/>`;
            break;
        case 'chainmail':
            outfitSvg = `
                ${baseBody(oc.fill, '#94a3b8')}
                <path d="M16 49 H48 M14 54 H50 M13 59 H51" stroke="#cbd5e1" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="2 2"/>
                <path d="M22 45 Q32 51 42 45" fill="none" stroke="${accent}" stroke-width="2"/>`;
            break;
        case 'mage_robe':
            outfitSvg = `
                ${baseBody(oc.fill, '#fbbf24', 1.3)}
                <path d="M24 44 L32 62 L40 44" fill="${oc.dark}" stroke="#fbbf24" stroke-width="1"/>
                <circle cx="32" cy="53" r="2" fill="${accent}"/>`;
            break;
        case 'rogue_leather':
            outfitSvg = `
                ${baseBody(oc.fill, oc.dark)}
                <path d="M${shoulderL + 7} 45 L${shoulderR - 7} 62" stroke="#78350f" stroke-width="3.6"/>
                <rect x="29" y="51" width="6" height="4" rx="1" fill="${accent}"/>`;
            break;
        case 'noble_cape':
            outfitSvg = `
                ${baseBody(oc.fill, '#fde68a')}
                <path d="M${shoulderL + 6} 45 Q32 53 ${shoulderR - 6} 45 L${shoulderR - 9} 64 L${shoulderL + 9} 64 Z" fill="${accent}"/>
                <circle cx="23" cy="48" r="2" fill="#fbbf24"/><circle cx="41" cy="48" r="2" fill="#fbbf24"/>`;
            break;
        case 'tunic':
            outfitSvg = `
                ${baseBody(oc.fill, oc.dark)}
                <path d="M27.5 ${shoulderY} L32 53 L36.5 ${shoulderY}" fill="${skin.shade}" stroke="${oc.dark}" stroke-width="0.9"/>
                <path d="M29.3 47 L34.7 48.5 M34.7 47 L29.3 48.5 M30.3 50 L33.7 51.2 M33.7 50 L30.3 51.2" stroke="#e7e5e4" stroke-width="0.7"/>
                <path d="M${shoulderL + 4} 59.5 Q32 62 ${shoulderR - 4} 59.5" stroke="#a16207" stroke-width="2" fill="none"/>`;
            break;
        case 'fur_mantle':
            outfitSvg = `
                ${baseBody(oc.fill, oc.dark)}
                <path d="M${shoulderL - 1} 53 Q${shoulderL + 1} 45 23 43.5 Q27 47 32 46 Q37 47 41 43.5 Q${shoulderR - 1} 45 ${shoulderR + 1} 53 Q${shoulderR - 6} 49.5 41 50.5 Q37 48.5 32 50.5 Q27 48.5 23 50.5 Q${shoulderL + 6} 49.5 ${shoulderL - 1} 53 Z" fill="#d6cbb5" stroke="#a39478" stroke-width="0.8"/>
                <path d="M20 47 l1.5 2 M25 46.5 l1 2 M39 46.5 l-1 2 M44 47 l-1.5 2 M30 48 l0.6 1.8 M34 48 l-0.6 1.8" stroke="#a39478" stroke-width="0.7" stroke-linecap="round"/>
                <circle cx="32" cy="52.5" r="2" fill="${accent}" stroke="#fbbf24" stroke-width="0.9"/>`;
            break;
        case 'kaftan':
            outfitSvg = `
                ${baseBody(oc.fill, '#fbbf24', 1)}
                <path d="M26 ${shoulderY} Q32 49 38 ${shoulderY} L36.5 64 H27.5 Z" fill="${oc.dark}"/>
                <path d="M26 ${shoulderY} L27.5 64 M38 ${shoulderY} L36.5 64" stroke="#fbbf24" stroke-width="1.3"/>
                <path d="M28 50 H36 M28.2 54 H35.8 M28.4 58 H35.6" stroke="#fde68a" stroke-width="1.1" stroke-linecap="round"/>
                <path d="M${shoulderL + 3} 52 Q${shoulderL + 7} 49 ${shoulderL + 9} 53 M${shoulderR - 3} 52 Q${shoulderR - 7} 49 ${shoulderR - 9} 53" stroke="#fbbf24" stroke-width="0.8" fill="none"/>`;
            break;
        case 'gown':
            outfitSvg = `
                ${baseBody(oc.fill, oc.dark)}
                <ellipse cx="${shoulderL + 5}" cy="${shoulderY + 3}" rx="5" ry="3.6" fill="${wodMixHex(oc.fill, '#ffffff', 0.15)}"/>
                <ellipse cx="${shoulderR - 5}" cy="${shoulderY + 3}" rx="5" ry="3.6" fill="${wodMixHex(oc.fill, '#ffffff', 0.15)}"/>
                <path d="M24.5 ${shoulderY + 0.5} Q32 51.5 39.5 ${shoulderY + 0.5} L38.5 47.5 Q32 52.5 25.5 47.5 Z" fill="${skin.fill}"/>
                <path d="M25 48 Q32 53.5 39 48" stroke="#fbbf24" stroke-width="1.2" fill="none"/>
                <path d="M32 53.5 V64" stroke="${oc.dark}" stroke-width="1"/>`;
            break;
        case 'archer':
            outfitSvg = `
                <path d="M47 44 L52 30 M49.5 45 L55 32" stroke="#a16207" stroke-width="1.2"/>
                <path d="M51 31 l1-3 l1.6 2.6 Z M54 33 l1-3 l1.6 2.6 Z" fill="#dc2626"/>
                ${baseBody(oc.fill, oc.dark)}
                <path d="M${shoulderL + 3} 64 C${shoulderL + 4} 52 23 ${shoulderY + 1} 27 ${shoulderY + 1} L29 64 Z M${shoulderR - 3} 64 C${shoulderR - 4} 52 41 ${shoulderY + 1} 37 ${shoulderY + 1} L35 64 Z" fill="#5b3a1e" opacity="0.92"/>
                <path d="M${shoulderL + 6} ${shoulderY + 2} L${shoulderR - 6} 63" stroke="#3b2416" stroke-width="2.6"/>
                <circle cx="27" cy="52" r="0.9" fill="#fbbf24"/><circle cx="27" cy="56" r="0.9" fill="#fbbf24"/>`;
            break;
        case 'tabard':
            outfitSvg = `
                ${baseBody('#64748b', '#cbd5e1')}
                <path d="M16 51 H48 M14 56 H50" stroke="#e2e8f0" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="2 2"/>
                <path d="M23.5 ${shoulderY + 1} Q32 48 40.5 ${shoulderY + 1} L40 64 H24 Z" fill="${oc.fill}" stroke="#fbbf24" stroke-width="0.9"/>
                <path d="M32 49 V61 M27.5 54 H36.5" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>`;
            break;
        default: // royal_cloak
            outfitSvg = `
                ${baseBody(oc.fill, oc.dark)}
                <path d="M26 44 L32 61 L38 44 Z" fill="#f8fafc"/>
                <path d="M30.5 46 L33.5 46 L34.5 58 L32 61 L29.5 58 Z" fill="${accent}"/>
                <path d="M21 45 L27 57 L24 44 M43 45 L37 57 L40 44" fill="${oc.dark}"/>
                <circle cx="23.5" cy="52" r="1.2" fill="#fbbf24"/><circle cx="40.5" cy="52" r="1.2" fill="#fbbf24"/>`;
    }

    /* ---- Saç (arka katman) ---- */
    const hatCovers = AVATAR_HAIR_COVERING_HATS.includes(av.headgear);
    let backHairSvg = '';
    if (av.hair === 'wavy') {
        backHairSvg = `<path d="M17 25 Q13 38 15 50 L24 48 Z M47 25 Q51 38 49 50 L40 48 Z" fill="${hairC}"/>`;
    } else if (av.hair === 'braided') {
        backHairSvg = `<rect x="14" y="30" width="4.5" height="19" rx="2" fill="${hairC}"/><rect x="45.5" y="30" width="4.5" height="19" rx="2" fill="${hairC}"/>
            <path d="M14 35 h4.5 M14 40 h4.5 M45.5 35 h4.5 M45.5 40 h4.5" stroke="${wodMixHex(hairC, '#000000', 0.3)}" stroke-width="0.7"/>
            <circle cx="16.2" cy="48" r="1.4" fill="#fbbf24"/><circle cx="47.8" cy="48" r="1.4" fill="#fbbf24"/>`;
    } else if (av.hair === 'messy') {
        backHairSvg = `<path d="M15 28 L12 34 L17 36 L14 42 L21 40 Z M49 28 L52 34 L47 36 L50 42 L43 40 Z" fill="${hairC}"/>`;
    } else if (av.hair === 'long') {
        backHairSvg = `<path d="M17.5 22 Q12 38 15 56 Q19 59 24 56 L23 34 Z M46.5 22 Q52 38 49 56 Q45 59 40 56 L41 34 Z" fill="${hairC}"/>
            <path d="M16 34 Q15 45 17 53 M48 34 Q49 45 47 53" stroke="${hairHi}" stroke-width="0.8" fill="none" opacity="0.5"/>`;
    } else if (av.hair === 'ponytail') {
        backHairSvg = `<path d="M41 20 Q54 23 51 38 Q50 46 45.5 51 Q47.5 41 44 33 Z" fill="${hairC}"/>`;
    } else if (av.hair === 'curly') {
        backHairSvg = `<circle cx="17.5" cy="31" r="4" fill="${hairC}"/><circle cx="46.5" cy="31" r="4" fill="${hairC}"/><circle cx="18" cy="37.5" r="3.2" fill="${hairC}"/><circle cx="46" cy="37.5" r="3.2" fill="${hairC}"/>`;
    }

    /* ---- Baş, boyun, kulaklar ---- */
    const earX = 32 - face.rx - 0.2;
    const headSvg = `
        <rect x="27" y="38" width="10" height="9" rx="3" fill="${skin.shade}"/>
        <circle cx="${earX}" cy="30.5" r="3.3" fill="${skin.shade}"/>
        <circle cx="${64 - earX}" cy="30.5" r="3.3" fill="${skin.shade}"/>
        ${face.svg(skin.fill)}
        <ellipse cx="27" cy="21.5" rx="5" ry="2.6" fill="#ffffff" opacity="0.07"/>`;

    /* ---- Yüz detayı (iz / dövme / çil) ---- */
    let markSvg = '';
    switch (av.mark) {
        case 'scar':
            markSvg = `<path d="M35.5 23 L40.5 34" stroke="#991b1b" stroke-width="1.5" stroke-linecap="round"/>
                <path d="M36 27 L38.5 26 M37.5 30.5 L40 29.5" stroke="#991b1b" stroke-width="1"/>`;
            break;
        case 'cheek_scar':
            markSvg = `<path d="M21.5 30.5 L26.5 36" stroke="#9f1239" stroke-width="1.3" stroke-linecap="round"/>
                <path d="M22.3 33.2 L24.4 32 M23.8 35 L25.8 33.8" stroke="#9f1239" stroke-width="0.8"/>`;
            break;
        case 'face_paint':
            markSvg = `<polygon points="26.5,24 28.5,26.5 26.5,28 24.5,26.5" fill="${accent}" fill-opacity="0.75"/>
                <polygon points="37.5,24 39.5,26.5 37.5,28 35.5,26.5" fill="${accent}" fill-opacity="0.75"/>
                <path d="M22.5 33 L26.5 31 L25 35 Z M41.5 33 L37.5 31 L39 35 Z" fill="#dc2626" fill-opacity="0.8"/>`;
            break;
        case 'rune_tattoo':
            markSvg = `<path d="M30 18.5 L32 21.5 L34 18.5 M32 21.5 V23.5" stroke="#1d4ed8" stroke-width="1" fill="none" opacity="0.8" stroke-linecap="round"/>
                <path d="M22.5 30.5 V34.5 M24.6 31.2 V35.2 M40.5 30.5 L42 33 L40.5 35.5" stroke="#1d4ed8" stroke-width="0.9" fill="none" opacity="0.75" stroke-linecap="round"/>`;
            break;
        case 'freckles':
            markSvg = [[23.5, 32], [25.5, 33.2], [24.3, 34.3], [26.6, 31.6], [40.5, 32], [38.5, 33.2], [39.7, 34.3], [37.4, 31.6]]
                .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.55" fill="${skinDeep}" opacity="0.85"/>`).join('');
            break;
        case 'blush':
            markSvg = `<ellipse cx="24.3" cy="33" rx="2.8" ry="1.6" fill="#f43f5e" opacity="0.28"/><ellipse cx="39.7" cy="33" rx="2.8" ry="1.6" fill="#f43f5e" opacity="0.28"/>`;
            break;
        case 'mole':
            markSvg = `<circle cx="38" cy="35" r="0.8" fill="${skinDeep}"/>`;
            break;
    }

    /* ---- Gözler & kaşlar ---- */
    const pupil = (x, y, r = 1.9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${eyeC}"/>` +
        (av.eyeColor !== 'dark' ? `<circle cx="${x}" cy="${y}" r="${(r * 0.5).toFixed(2)}" fill="#0f172a"/>` : '') +
        `<circle cx="${x + 0.6}" cy="${y - 0.7}" r="0.6" fill="#ffffff"/>`;
    const browC = wodMixHex(hairC, '#1e293b', 0.45);
    let eyesSvg = '';
    switch (av.eyes) {
        case 'happy':
            eyesSvg = pupil(26.5, 29) + pupil(37.5, 29) + `<path d="M23.5 25.5 Q26.5 23.5 29.5 25.5 M34.5 25.5 Q37.5 23.5 40.5 25.5" stroke="${browC}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
            break;
        case 'stern':
            eyesSvg = pupil(26.5, 29) + pupil(37.5, 29) + `<path d="M23 26.5 H29.5 M34.5 26.5 H41" stroke="${browC}" stroke-width="1.7" stroke-linecap="round"/>`;
            break;
        case 'weary':
            eyesSvg = pupil(26.5, 29) + pupil(37.5, 29) + `<path d="M23 27 L29.5 25 M41 27 L34.5 25" stroke="${browC}" stroke-width="1.4" stroke-linecap="round"/>
                <path d="M24.6 30.9 Q26.5 31.8 28.4 30.9 M35.6 30.9 Q37.5 31.8 39.4 30.9" stroke="${skin.shade}" stroke-width="0.8" fill="none"/>`;
            break;
        case 'wide':
            eyesSvg = `<ellipse cx="26.5" cy="29" rx="2.9" ry="2.6" fill="#f8fafc"/><ellipse cx="37.5" cy="29" rx="2.9" ry="2.6" fill="#f8fafc"/>` +
                pupil(26.6, 29.2, 1.7) + pupil(37.6, 29.2, 1.7) +
                `<path d="M23.3 24.6 Q26.5 22.8 29.7 24.4 M34.3 24.4 Q37.5 22.8 40.7 24.6" stroke="${browC}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
            break;
        case 'narrow':
            eyesSvg = `<path d="M24.2 29.2 Q26.5 28.1 28.8 29.2 M35.2 29.2 Q37.5 28.1 39.8 29.2" stroke="${eyeC === '#0f172a' ? '#0f172a' : wodMixHex(eyeC, '#000000', 0.4)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
                <path d="M23 26 L29.5 26.8 M41 26 L34.5 26.8" stroke="${browC}" stroke-width="1.6" stroke-linecap="round"/>`;
            break;
        case 'wink':
            eyesSvg = pupil(26.5, 29) + `<path d="M35 29.3 Q37.5 31 40 29.3" stroke="#0f172a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
                <path d="M23 25.5 L29.5 26.6 M34.5 26.8 Q37.5 25.4 40.6 26.3" stroke="${browC}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
            break;
        case 'closed':
            eyesSvg = `<path d="M24 29.8 Q26.5 27.2 29 29.8 M35 29.8 Q37.5 27.2 40 29.8" stroke="#0f172a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
                <path d="M23.5 25 Q26.5 23.3 29.5 25 M34.5 25 Q37.5 23.3 40.5 25" stroke="${browC}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
            break;
        default: // sharp
            eyesSvg = pupil(26.5, 29) + pupil(37.5, 29) + `<path d="M23 25.5 L29.5 27 M41 25.5 L34.5 27" stroke="${browC}" stroke-width="1.5" stroke-linecap="round"/>`;
    }

    /* ---- Burun ---- */
    let noseSvg = '';
    switch (av.nose) {
        case 'small': noseSvg = `<path d="M32.2 30.6 Q33.8 33.2 31.6 33.9" stroke="${skin.shade}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`; break;
        case 'hooked': noseSvg = `<path d="M31.8 27.6 Q35.6 31.3 33 34.2 Q31.4 34.6 30.6 33.6" stroke="${skinDeep}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`; break;
        case 'round': noseSvg = `<ellipse cx="32" cy="32.8" rx="2.1" ry="1.7" fill="${skin.shade}"/><ellipse cx="31.4" cy="32.3" rx="0.7" ry="0.45" fill="#ffffff" opacity="0.25"/>`; break;
        case 'broad': noseSvg = `<path d="M29.2 33.2 Q30 34.6 32 34.3 Q34 34.6 34.8 33.2" stroke="${skinDeep}" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M31 30 L30.6 32.6" stroke="${skin.shade}" stroke-width="0.9" stroke-linecap="round"/>`; break;
    }

    /* ---- Sakal (alt) ve bıyık (üst) ---- */
    let beardUnder = '';
    let beardOver = '';
    const mustachePath = `<path d="M23 35.2 Q28 31.8 32 34.8 Q36 31.8 41 35.2 Q36 37.5 32 35.6 Q28 37.5 23 35.2 Z" fill="${hairC}"/>`;
    switch (av.beard) {
        case 'stubble':
            beardUnder = `<path d="M20 31.5 Q20.5 43 32 45 Q43.5 43 44 31.5 Q41 36.5 32 37 Q23 36.5 20 31.5 Z" fill="${hairC}" opacity="0.3"/>
                <path d="M26 34 Q32 32.6 38 34" stroke="${hairC}" stroke-width="1.4" opacity="0.35" fill="none"/>`;
            break;
        case 'mustache':
            beardOver = mustachePath;
            break;
        case 'handlebar':
            beardOver = `<path d="M21.5 31.8 Q23.2 36.4 28 35 Q30.5 33.4 32 34.5 Q33.5 33.4 36 35 Q40.8 36.4 42.5 31.8 Q42.4 37.8 36.4 37.1 Q33.6 36.6 32 35.9 Q30.4 36.6 27.6 37.1 Q21.6 37.8 21.5 31.8 Z" fill="${hairC}"/>`;
            break;
        case 'goatee':
            beardUnder = `<path d="M27 38 L32 46 L37 38 Q32 40 27 38 Z" fill="${hairC}"/>`;
            break;
        case 'king_beard':
            beardUnder = `<path d="M19.5 31 Q20 45 32 47 Q44 45 44.5 31 Q41 36 32 36 Q23 36 19.5 31 Z" fill="${hairC}"/>
                <path d="M25 35 Q32 33 39 35" stroke="#ffffff" stroke-opacity="0.25" stroke-width="1" fill="none"/>`;
            break;
        case 'full':
            beardUnder = `<path d="M19.5 30 Q19.5 46.5 32 48.5 Q44.5 46.5 44.5 30 Q41.5 37 32 37 Q22.5 37 19.5 30 Z" fill="${hairC}"/>
                <path d="M24 42 Q32 45.5 40 42" stroke="${hairHi}" stroke-width="0.8" fill="none" opacity="0.45"/>`;
            beardOver = mustachePath;
            break;
        case 'long_beard':
            beardUnder = `<path d="M20 32 Q22 51 32 54 Q42 51 44 32 Q38 36 32 36 Q26 36 20 32 Z" fill="${hairC}"/>
                <path d="M28 44 Q29 49 31 52 M36 44 Q35 49 33 52" stroke="${hairHi}" stroke-width="0.7" fill="none" opacity="0.45"/>`;
            break;
        case 'braided_beard':
            beardUnder = `<path d="M19.5 31 Q20 43 27.5 45.5 L29.5 55 H34.5 L36.5 45.5 Q44 43 44.5 31 Q41 36 32 36 Q23 36 19.5 31 Z" fill="${hairC}"/>
                <path d="M29.6 48.5 H34.4 M29.8 51.5 H34.2" stroke="${wodMixHex(hairC, '#000000', 0.35)}" stroke-width="0.8"/>
                <rect x="30" y="54" width="4" height="2.6" rx="0.8" fill="#fbbf24" stroke="#92400e" stroke-width="0.5"/>`;
            beardOver = mustachePath;
            break;
    }

    /* ---- Ağız ---- */
    let mouthSvg = '';
    switch (av.mouth) {
        case 'smirk': mouthSvg = `<path d="M27.5 36 Q33 38.5 38 34.2" stroke="#450a0a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`; break;
        case 'serious': mouthSvg = `<line x1="28" y1="36.2" x2="36" y2="36.2" stroke="#450a0a" stroke-width="1.5" stroke-linecap="round"/>`; break;
        case 'grin': mouthSvg = `<path d="M27 35.2 Q32 40.6 37 35.2 Z" fill="#f8fafc" stroke="#450a0a" stroke-width="1.2" stroke-linejoin="round"/><path d="M28.5 36.4 H35.5" stroke="#cbd5e1" stroke-width="0.5"/>`; break;
        case 'laugh': mouthSvg = `<path d="M26.8 34.8 Q32 42.2 37.2 34.8 Z" fill="#7f1d1d" stroke="#450a0a" stroke-width="1.1" stroke-linejoin="round"/><path d="M28 35.3 H36" stroke="#f8fafc" stroke-width="1"/><ellipse cx="32" cy="38.6" rx="2.2" ry="1.1" fill="#f87171"/>`; break;
        case 'frown': mouthSvg = `<path d="M28 37.6 Q32 34.6 36 37.6" stroke="#450a0a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`; break;
        case 'pout': mouthSvg = `<ellipse cx="32" cy="36.4" rx="1.7" ry="1.35" fill="#7f1d1d" stroke="#450a0a" stroke-width="0.7"/>`; break;
        default: mouthSvg = av.beard === 'mustache' || av.beard === 'full' || av.beard === 'braided_beard' || av.beard === 'handlebar'
            ? `<path d="M29 37.5 Q32 39 35 37.5" stroke="#450a0a" stroke-width="1.2" fill="none"/>`
            : `<path d="M27.5 35.5 Q32 39 36.5 35.5" stroke="#450a0a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    }

    /* ---- Gözlük / bant / maske ---- */
    let eyewearSvg = '';
    switch (av.eyewear) {
        case 'monocle':
            eyewearSvg = `<circle cx="37.5" cy="29" r="4.3" fill="#fef08a" fill-opacity="0.16" stroke="#fbbf24" stroke-width="1.5"/>
                <path d="M41.5 31 Q42.5 39 39.5 46" stroke="#fbbf24" stroke-width="1" stroke-dasharray="1.5 1.5" fill="none"/>`;
            break;
        case 'eyepatch':
            eyewearSvg = `<line x1="19.5" y1="24" x2="44" y2="33" stroke="#0f172a" stroke-width="1.4"/>
                <path d="M22.5 26.5 H30.5 V30.5 C30.5 33 22.5 33 22.5 30.5 Z" fill="#0f172a" stroke="#475569" stroke-width="0.7"/>`;
            break;
        case 'round_glasses':
            eyewearSvg = `<circle cx="26.5" cy="29" r="3.6" fill="#e0f2fe" fill-opacity="0.12" stroke="#a16207" stroke-width="1.1"/>
                <circle cx="37.5" cy="29" r="3.6" fill="#e0f2fe" fill-opacity="0.12" stroke="#a16207" stroke-width="1.1"/>
                <path d="M30.1 28.6 Q32 27.6 33.9 28.6 M22.9 28.4 L20 27.6 M41.1 28.4 L44 27.6" stroke="#a16207" stroke-width="0.9" fill="none"/>`;
            break;
        case 'mask':
            eyewearSvg = `<path d="M20.5 27.5 Q23 24.5 27 25.6 Q30 26.4 32 27.4 Q34 26.4 37 25.6 Q41 24.5 43.5 27.5 Q43 32.2 38 32 Q34.5 31.8 32 30.4 Q29.5 31.8 26 32 Q21 32.2 20.5 27.5 Z" fill="#111827"/>
                <ellipse cx="26.6" cy="28.8" rx="2.2" ry="1.3" fill="${av.eyes === 'closed' ? '#111827' : '#f8fafc'}"/><ellipse cx="37.4" cy="28.8" rx="2.2" ry="1.3" fill="#f8fafc"/>
                <circle cx="26.8" cy="28.9" r="0.95" fill="${eyeC}"/><circle cx="37.6" cy="28.9" r="0.95" fill="${eyeC}"/>
                <path d="M20.6 28 L17 26.2 M20.8 29 L17.4 30" stroke="#111827" stroke-width="1.1" stroke-linecap="round"/>`;
            break;
    }

    /* ---- Saç (ön katman) ---- */
    let frontHairSvg = '';
    if (!hatCovers || av.hair === 'long' || av.hair === 'braided') {
        switch (av.hair) {
            case 'short': frontHairSvg = `<path d="M19 25 Q21 13 32 13 Q43 13 45 25 Q38 19 32 20 Q26 19 19 25 Z" fill="${hairC}"/>`; break;
            case 'side_part': frontHairSvg = `<path d="M19 26 Q19 13 32 12.6 Q44.5 13 45 24.5 Q41 18.5 34.5 19.6 Q30 17.4 25.5 19.4 Q21.5 21.4 19 26 Z" fill="${hairC}"/><path d="M34.3 13.4 Q33 16.5 34.5 19.4" stroke="${wodMixHex(hairC, '#000000', 0.35)}" stroke-width="0.8" fill="none"/>`; break;
            case 'wavy': frontHairSvg = `<path d="M18.5 26 Q21 13 32 13 Q43 13 45.5 26 Q38 19 32 21 Q26 19 18.5 26 Z" fill="${hairC}"/>`; break;
            case 'braided': frontHairSvg = `<path d="M19 25 Q22 14 32 14 Q42 14 45 25 Q35 19 32 21 Q29 19 19 25 Z" fill="${hairC}"/>`; break;
            case 'messy': frontHairSvg = `<path d="M18 26 L21 14 L27 18 L32 12 L37 18 L43 14 L46 26 Q38 20 32 22 Q26 20 18 26 Z" fill="${hairC}"/>`; break;
            case 'long': frontHairSvg = `<path d="M18 28 Q18.5 12.5 32 12.5 Q45.5 12.5 46 28 Q43 20 37 19.2 Q33 21.5 28 19.4 Q21 20.5 18 28 Z" fill="${hairC}"/>`; break;
            case 'ponytail': frontHairSvg = `<path d="M19 25 Q20.5 13 32 13 Q43.5 13 45 25 Q39 18.6 32 19.6 Q25 18.6 19 25 Z" fill="${hairC}"/><path d="M42.5 18.5 L45.2 20.8" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"/>`; break;
            case 'curly':
                frontHairSvg = [[20.5, 24, 3.6], [22.8, 18.5, 4.3], [27.5, 14.6, 4.6], [33.5, 13.6, 4.8], [39.4, 15.6, 4.4], [43.2, 20.2, 4], [44.3, 25.2, 3.1]]
                    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hairC}"/>`).join('') +
                    `<path d="M25 16 Q32 12 40 15.5" stroke="${hairHi}" stroke-width="0.9" fill="none" opacity="0.5"/>`;
                break;
            case 'topknot': frontHairSvg = `<path d="M19.5 24.5 Q21 13.6 32 13.6 Q43 13.6 44.5 24.5 Q38 19.6 32 20.2 Q26 19.6 19.5 24.5 Z" fill="${hairC}"/><circle cx="32" cy="10.8" r="4.4" fill="${hairC}"/><path d="M28.5 13.6 Q32 15.2 35.5 13.6" stroke="#fbbf24" stroke-width="1.3" fill="none"/>`; break;
            case 'bowl': frontHairSvg = `<path d="M18.4 31 Q17.6 12.8 32 12.8 Q46.4 12.8 45.6 31 L43.4 24.6 Q32 22.4 20.6 24.6 Z" fill="${hairC}"/><path d="M21 24.4 Q32 22.6 43 24.4" stroke="${hairHi}" stroke-width="0.7" fill="none" opacity="0.5"/>`; break;
            case 'mohawk': frontHairSvg = `<path d="M19 25 Q21 13.5 32 13.5 Q43 13.5 45 25 Q38 20 32 20.5 Q26 20 19 25 Z" fill="${hairC}" opacity="0.28"/><path d="M28.6 21 L29.2 8.5 L32 4.5 L34.8 8.5 L35.4 21 Q32 19.6 28.6 21 Z" fill="${hairC}"/>`; break;
            case 'buzz': frontHairSvg = `<path d="M19 25 Q21 13.5 32 13.5 Q43 13.5 45 25 Q38 20 32 20.5 Q26 20 19 25 Z" fill="${hairC}" opacity="0.55"/>`; break;
            default: frontHairSvg = '';
        }
        if (hatCovers && (av.hair === 'long' || av.hair === 'braided')) frontHairSvg = '';
    }

    /* ---- Başlık ---- */
    let hatSvg = '';
    switch (av.headgear) {
        case 'crown':
            hatSvg = `<path d="M20 18 L22 9 L27.5 14 L32 7 L36.5 14 L42 9 L44 18 Z" fill="#fbbf24" stroke="#78350f" stroke-width="1" stroke-linejoin="round"/>
                <circle cx="32" cy="14" r="1.4" fill="#ef4444"/><circle cx="25.5" cy="15.5" r="1" fill="#3b82f6"/><circle cx="38.5" cy="15.5" r="1" fill="#10b981"/>`;
            break;
        case 'tiara':
            hatSvg = `<path d="M22 17 L25 11 L29 14 L32 8 L35 14 L39 11 L42 17 Z" fill="#fde68a" stroke="#b45309" stroke-width="0.9"/>
                <circle cx="32" cy="13.5" r="1.4" fill="#ec4899"/>`;
            break;
        case 'circlet':
            hatSvg = `<path d="M19.6 22.6 Q32 17.6 44.4 22.6" stroke="#fbbf24" stroke-width="1.5" fill="none"/>
                <path d="M32 17.4 L33.6 19.9 L32 22.2 L30.4 19.9 Z" fill="${accent}" stroke="#fde68a" stroke-width="0.6"/>`;
            break;
        case 'laurel': {
            const leaves = [];
            for (let i = 0; i < 6; i++) {
                const t = i / 5;
                const xl = 20 + t * 9.5, yl = 22.5 - Math.sin(t * Math.PI / 2) * 5.6;
                leaves.push(`<ellipse cx="${xl.toFixed(1)}" cy="${yl.toFixed(1)}" rx="2.3" ry="1.05" transform="rotate(${(-40 + t * 25).toFixed(0)} ${xl.toFixed(1)} ${yl.toFixed(1)})" fill="#eab308" stroke="#a16207" stroke-width="0.4"/>`);
                leaves.push(`<ellipse cx="${(64 - xl).toFixed(1)}" cy="${yl.toFixed(1)}" rx="2.3" ry="1.05" transform="rotate(${(40 - t * 25).toFixed(0)} ${(64 - xl).toFixed(1)} ${yl.toFixed(1)})" fill="#eab308" stroke="#a16207" stroke-width="0.4"/>`);
            }
            hatSvg = leaves.join('');
            break;
        }
        case 'jester_cap':
            hatSvg = `<path d="M20 20 Q13 8 9 12 Q14 20 24 18 Q32 13 40 18 Q50 20 55 12 Q51 8 44 20 Z" fill="${hatC}" stroke="#fbbf24" stroke-width="1"/>
                <path d="M24 18 Q32 10 40 18 L32 16 Z" fill="${accent}"/>
                <circle cx="9.5" cy="12.5" r="2.2" fill="#fde047"/><circle cx="54.5" cy="12.5" r="2.2" fill="#fde047"/>`;
            break;
        case 'knight_helm':
            hatSvg = `<path d="M18.5 26 C18.5 12 24 9 32 9 C40 9 45.5 12 45.5 26 L42 24 C40 18 36 17 32 17 C28 17 24 18 22 24 Z" fill="#94a3b8" stroke="#1e293b" stroke-width="1.1"/>
                <path d="M30 9 L32 5 L34 9" fill="${accent}"/><rect x="30.5" y="12" width="3" height="11" rx="1" fill="#cbd5e1"/>`;
            break;
        case 'viking_helm':
            hatSvg = `<path d="M19.6 18.5 Q12 16 10.5 6.5 Q15.5 12.5 21.5 14.6 Z M44.4 18.5 Q52 16 53.5 6.5 Q48.5 12.5 42.5 14.6 Z" fill="#f5f0dc" stroke="#78716c" stroke-width="0.8"/>
                <path d="M18.5 24.5 C18.5 12.5 24 10 32 10 C40 10 45.5 12.5 45.5 24.5 Q32 20.5 18.5 24.5 Z" fill="#94a3b8" stroke="#1e293b" stroke-width="1.1"/>
                <path d="M18.8 22.8 Q32 18.6 45.2 22.8" stroke="#a16207" stroke-width="2"/>
                <rect x="30.8" y="20.5" width="2.4" height="9" rx="0.8" fill="#cbd5e1" stroke="#475569" stroke-width="0.4"/>
                <circle cx="24" cy="21.5" r="0.7" fill="#fde68a"/><circle cx="40" cy="21.5" r="0.7" fill="#fde68a"/>`;
            break;
        case 'iron_cap':
            hatSvg = `<path d="M19 22 C19 12 25 11 32 11 C39 11 45 12 45 22 Z" fill="#64748b" stroke="#0f172a" stroke-width="1.1"/>
                <path d="M18 21 H46" stroke="#cbd5e1" stroke-width="2"/>`;
            break;
        case 'wizard_hat':
            hatSvg = `<path d="M12 19 Q32 22 52 19 Q42 16 39 15 L33 3 L25 15 Q19 16 12 19 Z" fill="${hatC}" stroke="#c084fc" stroke-width="1.1" stroke-linejoin="round"/>
                <path d="M21 17 Q32 19 43 17" stroke="#fbbf24" stroke-width="2" fill="none"/>
                <path d="M31 9 l0.7 1.4 l1.5 0.2 l-1.1 1 l0.3 1.5 l-1.4-0.7 l-1.4 0.7 l0.3-1.5 l-1.1-1 l1.5-0.2 Z" fill="#fde68a"/>`;
            break;
        case 'hood':
            hatSvg = `<path d="M16 32 C16 14 23 10 32 10 C41 10 48 14 48 32 L44 25 C41 19 37 17 32 17 C27 17 23 19 20 25 Z" fill="${hatC}" stroke="${accent}" stroke-width="1.1"/>`;
            break;
        case 'feather_cap':
            hatSvg = `<path d="M37.5 14.5 Q47 3 55 4.5 Q49 9.5 40.5 16.5 Z" fill="${accent}" stroke="${wodMixHex(accent, '#000000', 0.35)}" stroke-width="0.6"/>
                <path d="M40 15.6 Q47.5 8 53 5.4" stroke="#fef3c7" stroke-width="0.5" fill="none"/>
                <path d="M16.5 23.5 Q21 10.5 33 11 Q44 11.5 47.5 22.5 Q32 18 16.5 23.5 Z" fill="${hatC}" stroke="${hatDark}" stroke-width="0.9"/>
                <path d="M17.5 22.6 Q32 17.4 46.8 21.8" stroke="${hatDark}" stroke-width="1.4" fill="none"/>`;
            break;
        case 'turban':
            hatSvg = `<path d="M17.5 25 Q15.8 9 32 8.5 Q48.2 9 46.5 25 Q32 19.5 17.5 25 Z" fill="${hatC}" stroke="${hatDark}" stroke-width="0.9"/>
                <path d="M18.5 20.5 Q32 13.5 45.6 20.5 M20 15.5 Q32 10.5 44 15.5 M21 23 Q30 16 44 13" stroke="${hatDark}" stroke-width="0.8" fill="none" opacity="0.7"/>
                <path d="M32 9.5 Q35 4 38 4.8 Q35.5 7 34 10.5 Z" fill="${accent}"/>
                <circle cx="32" cy="15.8" r="1.9" fill="${accent}" stroke="#fbbf24" stroke-width="0.8"/>`;
            break;
        case 'bandana':
            hatSvg = `<path d="M19 24.5 Q19 13 32 13 Q45 13 45 24.5 Q32 19.6 19 24.5 Z" fill="${hatC}" stroke="${hatDark}" stroke-width="0.8"/>
                <path d="M44.5 21.5 L51.5 24.8 L48 27.2 Z M44.6 22.6 L50 30 L46.8 30.6 Z" fill="${hatC}" stroke="${hatDark}" stroke-width="0.6"/>
                <circle cx="26" cy="17.6" r="0.8" fill="#f8fafc" opacity="0.8"/><circle cx="31" cy="16" r="0.8" fill="#f8fafc" opacity="0.8"/><circle cx="36.5" cy="16.6" r="0.8" fill="#f8fafc" opacity="0.8"/><circle cx="40.5" cy="19" r="0.8" fill="#f8fafc" opacity="0.8"/>`;
            break;
    }

    /* ---- Aksesuar ---- */
    let accChest = '';
    let accTop = '';
    switch (av.accessory) {
        case 'amulet':
            accChest = `<path d="M25 44.5 Q32 52 39 44.5" stroke="#fbbf24" stroke-width="0.8" fill="none"/>
                <circle cx="32" cy="51.6" r="2" fill="${accent}" stroke="#fbbf24" stroke-width="0.9"/>`;
            break;
        case 'medallion':
            accChest = `<path d="M27 44.5 L30.5 50 M37 44.5 L33.5 50" stroke="#b91c1c" stroke-width="1.6"/>
                <circle cx="32" cy="52.5" r="3.1" fill="#fbbf24" stroke="#92400e" stroke-width="0.8"/>
                <path d="M32 50.4 l0.6 1.3 l1.4 0.2 l-1 1 l0.2 1.4 l-1.2-0.7 l-1.2 0.7 l0.2-1.4 l-1-1 l1.4-0.2 Z" fill="#92400e"/>`;
            break;
        case 'rose':
            accChest = `<path d="M22 54.5 Q20 52 22.2 50.8" stroke="#15803d" stroke-width="1" fill="none"/><ellipse cx="21" cy="53.4" rx="1.6" ry="0.8" fill="#16a34a" transform="rotate(-35 21 53.4)"/>
                <circle cx="23.4" cy="50.4" r="2.3" fill="#be123c"/><path d="M22.4 50.2 Q23.4 49 24.4 50.4 Q23.4 51.5 22.4 50.2" stroke="#fda4af" stroke-width="0.6" fill="none"/>`;
            break;
        case 'pauldron':
            accChest = `<ellipse cx="${shoulderL + 5}" cy="${shoulderY + 4}" rx="6.5" ry="4.2" fill="#94a3b8" stroke="#e2e8f0" stroke-width="0.9"/>
                <ellipse cx="${shoulderR - 5}" cy="${shoulderY + 4}" rx="6.5" ry="4.2" fill="#94a3b8" stroke="#e2e8f0" stroke-width="0.9"/>
                <path d="M${shoulderL} ${shoulderY + 5} Q${shoulderL + 5} ${shoulderY + 2} ${shoulderL + 10} ${shoulderY + 5} M${shoulderR} ${shoulderY + 5} Q${shoulderR - 5} ${shoulderY + 2} ${shoulderR - 10} ${shoulderY + 5}" stroke="#475569" stroke-width="0.8" fill="none"/>
                <circle cx="${shoulderL + 5}" cy="${shoulderY + 2.4}" r="0.7" fill="#f8fafc"/><circle cx="${shoulderR - 5}" cy="${shoulderY + 2.4}" r="0.7" fill="#f8fafc"/>`;
            break;
        case 'shackles':
            accChest = `<rect x="25.5" y="40.5" width="13" height="3.8" rx="1.2" fill="#475569" stroke="#cbd5e1" stroke-width="0.8"/>
                <ellipse cx="29" cy="47.5" rx="2.3" ry="1.5" fill="none" stroke="#94a3b8" stroke-width="1.3"/>
                <ellipse cx="25.5" cy="50.5" rx="2.3" ry="1.5" fill="none" stroke="#94a3b8" stroke-width="1.3"/>
                <ellipse cx="35" cy="47.5" rx="2.3" ry="1.5" fill="none" stroke="#94a3b8" stroke-width="1.3"/>`;
            break;
        case 'earring':
            accTop = `<circle cx="${earX - 0.3}" cy="34.6" r="1.3" fill="none" stroke="#fbbf24" stroke-width="0.9"/><circle cx="${64 - earX + 0.3}" cy="34.6" r="1.3" fill="none" stroke="#fbbf24" stroke-width="0.9"/>`;
            break;
        case 'raven':
            accTop = `<g transform="translate(-3.2 1)">
                <path d="M44 47.5 L39.5 51.5 L45.5 49.5 Z" fill="#111827"/>
                <ellipse cx="48.8" cy="44.5" rx="5.4" ry="3.6" transform="rotate(-24 48.8 44.5)" fill="#111827"/>
                <path d="M45.5 45 Q48.5 42.5 52 43.2" stroke="#334155" stroke-width="0.7" fill="none"/>
                <circle cx="52.6" cy="39.6" r="2.7" fill="#111827"/>
                <path d="M54.8 39 L58.2 39.9 L54.9 40.9 Z" fill="#f59e0b"/>
                <circle cx="53.3" cy="39" r="0.55" fill="#f8fafc"/></g>`;
            break;
    }

    const bgSvg = `<circle cx="32" cy="32" r="30" fill="url(#${uid}_bg)"/>
        <g clip-path="url(#${uid}_clip)">
            <path d="M6 52 V32 H10 V28 H13 V32 H16 V28 H19 V44 H45 V24 H48 V20 H52 V24 H56 V20 H59 V52 Z" fill="#0f172a" fill-opacity="0.52"/>
            <rect x="49" y="32" width="2" height="4" fill="#fbbf24" fill-opacity="0.35"/>
            <rect x="11" y="37" width="2" height="3" fill="#fbbf24" fill-opacity="0.3"/>`;
    const layers = `${backHairSvg}
            ${outfitSvg}
            ${accChest}
            ${headSvg}
            ${markSvg}
            ${eyesSvg}
            ${noseSvg}
            ${beardUnder}
            ${mouthSvg}
            ${beardOver}
            ${eyewearSvg}
            ${frontHairSvg}
            ${hatSvg}
            ${accTop}`;

    const viewBox = o.viewBox || '0 0 64 64';
    const rings = o.plain ? '' : `<circle cx="32" cy="32" r="30.2" fill="none" stroke="url(#${uid}_gold)" stroke-width="2.8"/>
        <circle cx="32" cy="32" r="28" fill="none" stroke="${accent}" stroke-opacity="0.6" stroke-width="1"/>`;

    return `<svg width="${size}" height="${size}" viewBox="${viewBox}" class="shrink-0 ${o.plain ? '' : 'rounded-full'} overflow-hidden" aria-hidden="true">
        <defs>
            <radialGradient id="${uid}_bg" cx="50%" cy="35%" r="70%">
                <stop offset="0%" stop-color="${bg.stops[0]}"/>
                <stop offset="55%" stop-color="${bg.stops[1]}"/>
                <stop offset="100%" stop-color="${bg.stops[2]}"/>
            </radialGradient>
            <linearGradient id="${uid}_gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#fef08a"/>
                <stop offset="50%" stop-color="#f59e0b"/>
                <stop offset="100%" stop-color="#b45309"/>
            </linearGradient>
            <clipPath id="${uid}_clip"><circle cx="32" cy="32" r="29"/></clipPath>
        </defs>
        ${bgSvg}
            ${layers}
        </g>
        ${rings}
    </svg>`;
}

/* ------------------------ PORTRE ATÖLYESİ (EDİTÖR) ------------------------ */

const AVATAR_EDITOR_TABS = [
    { id: 'presets', label: '⭐ Hazır' },
    { id: 'face', label: '🙂 Yüz', fields: [['skin', 'Ten Rengi'], ['faceShape', 'Yüz Şekli'], ['eyes', 'Gözler & Kaşlar'], ['eyeColor', 'Göz Rengi'], ['nose', 'Burun'], ['mouth', 'Ağız & İfade'], ['mark', 'Yüz Detayı']] },
    { id: 'hair', label: '💇 Saç & Sakal', fields: [['hair', 'Saç Modeli'], ['hairColor', 'Saç / Sakal Rengi'], ['beard', 'Sakal & Bıyık']] },
    { id: 'head', label: '👑 Başlık', fields: [['headgear', 'Başlık'], ['hatColor', 'Kumaş Başlık Rengi'], ['eyewear', 'Gözlük & Maske']] },
    { id: 'outfit', label: '🛡️ Kıyafet', fields: [['bodyType', 'Beden'], ['outfit', 'Kıyafet'], ['outfitColor', 'Kıyafet Rengi']] },
    { id: 'extra', label: '💎 Aksesuar', fields: [['accessory', 'Aksesuar'], ['background', 'Portre Arka Planı']] }
];

const AVATAR_COLOR_FIELDS = ['skin', 'hairColor', 'eyeColor', 'outfitColor', 'hatColor', 'background'];
const AVATAR_FACE_CROP_FIELDS = ['faceShape', 'eyes', 'nose', 'mouth', 'mark', 'eyewear'];
const AVATAR_HEAD_CROP_FIELDS = ['hair', 'headgear', 'beard'];

function ensureAvatarEditorStyles() {
    if (document.getElementById('wod-avatar-editor-css')) return;
    const st = document.createElement('style');
    st.id = 'wod-avatar-editor-css';
    st.textContent = `
        .wav-tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 10px; }
        .wav-tab { padding: 5px 10px; border-radius: 9px; font-size: 11px; font-weight: 700; color: #cbd5e1;
            background: rgba(15,23,42,.9); border: 1px solid rgba(71,85,105,.7); transition: all .14s ease; }
        .wav-tab:hover { border-color: rgba(251,191,36,.55); color: #fef3c7; }
        .wav-tab.on { border-color: #fbbf24; background: rgba(245,158,11,.18); color: #fde68a; box-shadow: 0 0 10px rgba(245,158,11,.22); }
        .wav-sec + .wav-sec { margin-top: 12px; }
        .wav-sec h5 { font-size: 10px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #94a3b8; margin-bottom: 6px; }
        .wav-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(66px, 1fr)); gap: 6px; }
        .wav-opt { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 4px 3px 5px; border-radius: 10px;
            background: rgba(15,23,42,.9); border: 1px solid rgba(71,85,105,.6); color: #cbd5e1; font-size: 10px; font-weight: 600;
            line-height: 1.15; text-align: center; transition: all .14s ease; }
        .wav-opt:hover { border-color: rgba(251,191,36,.6); color: #fef3c7; transform: translateY(-1px); }
        .wav-opt.on { border-color: #fbbf24; background: rgba(245,158,11,.16); color: #fde68a; box-shadow: 0 0 10px rgba(245,158,11,.25); }
        .wav-opt svg { border-radius: 8px; background: rgba(2,6,23,.55); }
        .wav-sw { width: 26px; height: 26px; border-radius: 9999px; border: 2px solid rgba(255,255,255,.25); transition: transform .14s ease, box-shadow .14s ease; }
        .wav-sw:hover { transform: scale(1.1); }
        .wav-sw.on { transform: scale(1.12); border-color: #fff; box-shadow: 0 0 0 2px #0f172a, 0 0 0 4px #fbbf24; }
        .wav-sws { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .wav-presets { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 7px; }
        .wav-preset { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 4px; border-radius: 12px;
            background: rgba(15,23,42,.9); border: 1px solid rgba(71,85,105,.6); color: #e2e8f0; font-size: 10.5px; font-weight: 700; transition: all .14s ease; }
        .wav-preset:hover { border-color: #fbbf24; color: #fde68a; transform: translateY(-1px); }
        .wav-hint { font-size: 11px; color: #94a3b8; margin-bottom: 8px; }
    `;
    document.head.appendChild(st);
}

function wodEscapeAttr(v) {
    return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/**
 * Sekmeli portre atölyesini bir kapsayıcıya çizer.
 * @param {HTMLElement} container
 * @param {object} avatar  mevcut avatar
 * @param {{accent?: string, onChange: function(object): void}} opts
 */
function renderWodAvatarEditor(container, avatar, opts = {}) {
    if (!container) return;
    ensureAvatarEditorStyles();
    const av = sanitizeAvatar(avatar, 0);
    const accent = opts.accent || '#f59e0b';
    const tab = container._wavTab || 'presets';
    container._wavOpts = opts;
    container._wavAvatar = av;

    const tabsHtml = `<div class="wav-tabs" role="tablist">${AVATAR_EDITOR_TABS.map(t =>
        `<button type="button" role="tab" class="wav-tab${t.id === tab ? ' on' : ''}" data-wav-tab="${t.id}">${t.label}</button>`).join('')}</div>`;

    let bodyHtml = '';
    if (tab === 'presets') {
        bodyHtml = `<div class="wav-hint">Bir karakter seç, sonra diğer sekmelerden istediğin gibi değiştir.</div>
            <div class="wav-presets">${AVATAR_PRESETS.map((p, i) =>
                `<button type="button" class="wav-preset" data-wav-preset="${i}" title="${wodEscapeAttr(p.name)}">${renderAvatarSvg(p.av, 54, accent)}<span>${p.name}</span></button>`).join('')}</div>`;
    } else {
        const tabDef = AVATAR_EDITOR_TABS.find(t => t.id === tab) || AVATAR_EDITOR_TABS[1];
        bodyHtml = tabDef.fields.map(([field, label]) => {
            const dict = AVATAR_FIELDS[field];
            if (AVATAR_COLOR_FIELDS.includes(field)) {
                const sws = Object.entries(dict).map(([k, v]) => {
                    const bgCss = v.fill || v.hex;
                    return `<button type="button" class="wav-sw${av[field] === k ? ' on' : ''}" style="background:${bgCss}" data-wav-field="${field}" data-wav-val="${k}" title="${wodEscapeAttr(v.label)}" aria-label="${wodEscapeAttr(v.label)}"></button>`;
                }).join('');
                return `<div class="wav-sec"><h5>${label}</h5><div class="wav-sws">${sws}</div></div>`;
            }
            const crop = AVATAR_FACE_CROP_FIELDS.includes(field) ? '15 13 34 34' : (AVATAR_HEAD_CROP_FIELDS.includes(field) ? '6 0 52 52' : null);
            const opts2 = Object.entries(dict).map(([k, txt]) => {
                const preview = { ...av, [field]: k };
                if (field === 'hair') preview.headgear = 'none';
                const thumb = crop
                    ? renderAvatarSvg(preview, 46, accent, { viewBox: crop, plain: true })
                    : renderAvatarSvg(preview, 46, accent);
                return `<button type="button" class="wav-opt${av[field] === k ? ' on' : ''}" data-wav-field="${field}" data-wav-val="${k}">${thumb}<span>${txt}</span></button>`;
            }).join('');
            return `<div class="wav-sec"><h5>${label}</h5><div class="wav-grid">${opts2}</div></div>`;
        }).join('');
    }

    const scrollEl = container.closest('[data-wav-scroll]') || container;
    const keepScroll = scrollEl.scrollTop;
    container.innerHTML = tabsHtml + `<div class="wav-body">${bodyHtml}</div>`;
    scrollEl.scrollTop = keepScroll;

    if (!container._wavBound) {
        container._wavBound = true;
        container.addEventListener('click', (e) => {
            const tabBtn = e.target.closest('button[data-wav-tab]');
            const cur = container._wavAvatar;
            const o = container._wavOpts || {};
            if (tabBtn) {
                container._wavTab = tabBtn.dataset.wavTab;
                renderWodAvatarEditor(container, cur, o);
                const sc = container.closest('[data-wav-scroll]');
                if (sc) sc.scrollTop = 0;
                return;
            }
            const presetBtn = e.target.closest('button[data-wav-preset]');
            if (presetBtn) {
                const pr = AVATAR_PRESETS[+presetBtn.dataset.wavPreset];
                if (pr && typeof o.onChange === 'function') o.onChange(sanitizeAvatar(pr.av, 0), { preset: pr });
                return;
            }
            const optBtn = e.target.closest('button[data-wav-field]');
            if (optBtn && typeof o.onChange === 'function') {
                o.onChange(sanitizeAvatar({ ...cur, [optBtn.dataset.wavField]: optBtn.dataset.wavVal }, 0), {});
            }
        });
    }
}
