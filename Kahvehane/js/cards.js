/* Kahvehane — kart görselleri (Canvas ile çizilir, önbelleğe alınır) */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};
  var E = KH.Engine;
  var W = 180, H = 270, R = 18, SC = 2;
  var cache = {};
  var FONT = "'Cinzel', 'Trajan Pro', Georgia, 'Times New Roman', serif";

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function star8(ctx, cx, cy, r, inner) {
    ctx.beginPath();
    for (var i = 0; i < 16; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 8;
      var rr2 = i % 2 ? r * (inner || 0.62) : r;
      ctx.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2);
    }
    ctx.closePath();
  }

  function lattice(ctx, col, alpha, x0, y0, w, h, step) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    for (var y = y0; y < y0 + h + step; y += step) {
      for (var x = x0 + ((y / step) % 2 ? step / 2 : 0); x < x0 + w + step; x += step) {
        star8(ctx, x, y, step * 0.32, 0.55); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function newCanvas() {
    var c = document.createElement('canvas');
    c.width = W * SC; c.height = H * SC;
    var ctx = c.getContext('2d');
    ctx.scale(SC, SC);
    return { c: c, ctx: ctx };
  }

  function drawBack() {
    var o = newCanvas(), ctx = o.ctx;
    rr(ctx, 0, 0, W, H, R); ctx.fillStyle = '#f3e7cf'; ctx.fill();
    rr(ctx, 7, 7, W - 14, H - 14, R - 6);
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#3a1d2e'); g.addColorStop(1, '#1b0f22');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    lattice(ctx, '#e1b44a', 0.22, 0, 0, W, H, 34);
    ctx.restore();
    rr(ctx, 13, 13, W - 26, H - 26, R - 9); ctx.strokeStyle = '#e1b44a'; ctx.lineWidth = 2; ctx.stroke();
    // madalyon
    ctx.save(); ctx.translate(W / 2, H / 2);
    star8(ctx, 0, 0, 58, 0.78); ctx.fillStyle = '#2a1424'; ctx.fill(); ctx.strokeStyle = '#e1b44a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fillStyle = '#f3e7cf'; ctx.fill(); ctx.strokeStyle = '#e1b44a'; ctx.lineWidth = 3; ctx.stroke();
    // çay bardağı
    ctx.beginPath(); ctx.moveTo(-13, -24); ctx.quadraticCurveTo(-5, -2, -13, 20); ctx.lineTo(13, 20); ctx.quadraticCurveTo(5, -2, 13, -24); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill(); ctx.strokeStyle = '#3a1d2e'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9.5, -8); ctx.quadraticCurveTo(-4.5, 4, -11.5, 18); ctx.lineTo(11.5, 18); ctx.quadraticCurveTo(4.5, 4, 9.5, -8); ctx.closePath();
    ctx.fillStyle = '#b5401c'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 25, 22, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#3a1d2e'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#e1b44a'; ctx.font = '700 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('KAHVEHANE', W / 2, H / 2 + 86);
    ctx.save(); ctx.translate(W / 2, H / 2 - 86); ctx.fillText('✦  ✦  ✦', 0, 0); ctx.restore();
    return o.c;
  }

  function symbol(ctx, v, col, size, stroke) {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (v === 'skip') {
      ctx.lineWidth = size * 0.16; ctx.strokeStyle = stroke; ctx.beginPath(); ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-size * 0.35, size * 0.35); ctx.lineTo(size * 0.35, -size * 0.35); ctx.stroke();
      ctx.lineWidth = size * 0.1; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-size * 0.35, size * 0.35); ctx.lineTo(size * 0.35, -size * 0.35); ctx.stroke();
    } else if (v === 'rev') {
      [1, -1].forEach(function (s) {
        ctx.save(); ctx.scale(s, s);
        ctx.beginPath(); ctx.moveTo(-size * 0.45, size * 0.12); ctx.quadraticCurveTo(-size * 0.42, -size * 0.38, size * 0.1, -size * 0.34);
        ctx.lineWidth = size * 0.17; ctx.strokeStyle = stroke; ctx.stroke(); ctx.lineWidth = size * 0.1; ctx.strokeStyle = col; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(size * 0.06, -size * 0.55); ctx.lineTo(size * 0.36, -size * 0.33); ctx.lineTo(size * 0.06, -size * 0.12); ctx.closePath();
        ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = size * 0.04; ctx.strokeStyle = stroke; ctx.stroke();
        ctx.restore();
      });
    } else {
      var txt = E.isNum(v) ? v : v;
      ctx.font = '900 ' + size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = size * 0.12; ctx.strokeStyle = stroke; ctx.strokeText(txt, 0, size * 0.04);
      ctx.fillStyle = col; ctx.fillText(txt, 0, size * 0.04);
      if (v === '6' || v === '9') { ctx.fillRect(-size * 0.22, size * 0.42, size * 0.44, size * 0.06); }
    }
    ctx.restore();
  }

  function quad(ctx, rx, ry) {
    var cols = ['r', 'b', 'y', 'g'];
    for (var i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.ellipse(0, 0, rx, ry, 0, -Math.PI / 2 + i * Math.PI / 2, i * Math.PI / 2); ctx.closePath();
      ctx.fillStyle = E.COLOR_INFO[cols[i]].hex; ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#f3e7cf'; ctx.stroke();
  }

  var LABEL = { skip: 'PAS', rev: 'TERS', '+2': 'CEZA', wild: 'JOKER', '+4': 'BÜYÜK CEZA' };

  // ---- takım simgeleri (iskambildeki maça/kupa gibi) ----
  function suit(ctx, c, x, y, sz) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sz / 20, sz / 20);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    var OL = '#2a1608';
    if (c === 'r') { // Nar
      ctx.beginPath(); ctx.arc(0, 2, 8.5, 0, Math.PI * 2);
      var g = ctx.createRadialGradient(-3, -1, 1, 0, 2, 9); g.addColorStop(0, '#ff8a7a'); g.addColorStop(1, '#b8261b');
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OL; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(-3.5, -10); ctx.lineTo(-1.5, -7.5); ctx.lineTo(0, -10.5); ctx.lineTo(1.5, -7.5); ctx.lineTo(3.5, -10); ctx.lineTo(4, -5); ctx.closePath();
      ctx.fillStyle = '#8f2018'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-3.5, -0.5, 2, 1.2, -0.6, 0, 7); ctx.fill();
    } else if (c === 'b') { // Nazar boncuğu
      [['#1d4fa8', 9.5], ['#ffffff', 6.4], ['#7ec4f0', 4.2], ['#111', 2.1]].forEach(function (k, i) {
        ctx.beginPath(); ctx.arc(0, 0, k[1], 0, Math.PI * 2); ctx.fillStyle = k[0]; ctx.fill();
        if (i === 0) { ctx.lineWidth = 1.4; ctx.strokeStyle = OL; ctx.stroke(); }
      });
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(-4.5, -4.5, 1.4, 0, 7); ctx.fill();
    } else if (c === 'g') { // Fıstık
      ctx.save(); ctx.rotate(-0.5);
      ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 10, 0, 0, Math.PI * 2); ctx.fillStyle = '#e9dcc0'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OL; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(1.2, -1, 3.6, 7.4, 0.12, 0, Math.PI * 2); ctx.fillStyle = '#5fae3e'; ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(0, -4, 1.2, 2.6, 0.1, 0, 7); ctx.fill();
      ctx.restore();
    } else if (c === 'y') { // Safran çiçeği
      for (var i = 0; i < 6; i++) {
        ctx.save(); ctx.rotate(i * Math.PI / 3);
        ctx.beginPath(); ctx.ellipse(0, -5.6, 3.4, 5.6, 0, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? '#f2b631' : '#e89a12'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = OL; ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fillStyle = '#c0392b'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = OL; ctx.stroke();
    } else { // joker yıldızı
      star8(ctx, 0, 0, 10, 0.5); ctx.fillStyle = '#e1b44a'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OL; ctx.stroke();
    }
    ctx.restore();
  }

  function idxText(card) {
    if (card.v === 'skip') return '⊘';
    if (card.v === 'rev') return '⇄';
    if (card.v === 'wild') return 'J';
    return card.v;
  }

  function corner(ctx, card, ink) {
    var t = idxText(card);
    ctx.save();
    if (card.v === 'skip' || card.v === 'rev') {
      ctx.save(); ctx.translate(25, 33); symbol(ctx, card.v, ink, 24, 'rgba(0,0,0,0)'); ctx.restore();
    } else {
      ctx.font = '900 ' + (t.length > 1 ? 25 : 32) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = ink; ctx.fillText(t, 25, 33);
    }
    if (card.v === '6' || card.v === '9') ctx.fillRect(17, 50, 16, 2.5);
    suit(ctx, card.c, 25, 64, 17);
    ctx.restore();
  }

  function paper(ctx) {
    rr(ctx, 0, 0, W, H, R);
    var g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#fffdf7'); g.addColorStop(1, '#f1e8d6');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(60,35,15,.35)'; ctx.stroke();
  }

  function portrait(ctx, presetName, expr, cx, cy, r) {
    var A = KH.Avatar; if (!A) return;
    var p = A.PRESETS.filter(function (x) { return x.name === presetName; })[0] || A.PRESETS[0];
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#2b1d3a'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.translate(cx, cy + r * 1.25); var k = r / 72; ctx.scale(k, k);
    A.drawBack(ctx, p.av); A.drawTorso(ctx, p.av); A.drawHead(ctx, p.av, { expr: expr });
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = '#e1b44a'; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#2a1608'; ctx.stroke();
  }

  function drawFace(card) {
    var o = newCanvas(), ctx = o.ctx;
    var info = E.COLOR_INFO[card.c];
    var wild = card.c === 'w';
    var ink = wild ? '#2b2140' : info.dark;
    paper(ctx);
    // iskambil çerçevesi (çift çizgi)
    rr(ctx, 9, 9, W - 18, H - 18, 11); ctx.lineWidth = 2.4; ctx.strokeStyle = wild ? '#b8902f' : info.hex; ctx.stroke();
    rr(ctx, 13, 13, W - 26, H - 26, 8); ctx.lineWidth = 0.8; ctx.strokeStyle = wild ? 'rgba(184,144,47,.6)' : E.COLOR_INFO[card.c].light; ctx.stroke();
    // zemin deseni: soluk takım simgeleri
    ctx.save(); rr(ctx, 14, 14, W - 28, H - 28, 8); ctx.clip(); ctx.globalAlpha = 0.07;
    for (var yy = 24; yy < H; yy += 30) for (var xx = ((yy / 30) % 2 ? 30 : 15); xx < W; xx += 30) suit(ctx, wild ? 'w' : card.c, xx, yy, 11);
    ctx.restore();

    if (wild) {
      // saray kartı: dört renk zemin + portre
      var cols = ['r', 'b', 'y', 'g'];
      ctx.save(); ctx.translate(W / 2, H / 2);
      for (var i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.ellipse(0, 0, 62, 96, 0, -Math.PI / 2 + i * Math.PI / 2, i * Math.PI / 2); ctx.closePath();
        ctx.fillStyle = E.COLOR_INFO[cols[i]].hex; ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(0, 0, 62, 96, 0, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#fbf4e6'; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#2a1608'; ctx.stroke();
      ctx.restore();
      if (card.v === 'wild') portrait(ctx, 'Tavlacı Necmi', 'happy', W / 2, H / 2 - 8, 40);
      else portrait(ctx, 'Muhtar Cemil', 'smug', W / 2, H / 2 - 14, 38);
      if (card.v === '+4') {
        ctx.font = '900 40px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 7; ctx.strokeStyle = '#2a1608'; ctx.strokeText('+4', W / 2, H / 2 + 52);
        ctx.fillStyle = '#fbf4e6'; ctx.fillText('+4', W / 2, H / 2 + 52);
      }
      // dört takım
      [['r', -1, -1], ['b', 1, -1], ['y', -1, 1], ['g', 1, 1]].forEach(function (k) { suit(ctx, k[0], W / 2 + k[1] * 50, H / 2 + k[2] * 86, 15); });
    } else {
      // UNO usulü eğik oval + büyük sayı
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.38);
      ctx.beginPath(); ctx.ellipse(0, 0, 56, 90, 0, 0, Math.PI * 2);
      var g = ctx.createLinearGradient(-50, -90, 50, 90); g.addColorStop(0, info.light); g.addColorStop(0.45, info.hex); g.addColorStop(1, info.dark);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#fbf4e6'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 50, 84, 0, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.translate(W / 2, H / 2 - 4);
      if (card.v === 'skip' || card.v === 'rev') symbol(ctx, card.v, '#fbf4e6', 84, '#2a1608');
      else {
        ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowOffsetY = 3; ctx.shadowBlur = 3;
        symbol(ctx, card.v, '#fbf4e6', card.v.length > 1 ? 66 : 96, '#2a1608');
      }
      ctx.restore();
      // sayı kartlarında oval içinde küçük takım simgesi
      if (E.isNum(card.v)) suit(ctx, card.c, W / 2 + 26, H / 2 + 50, 18);
    }
    // köşe indeksleri
    corner(ctx, card, ink);
    ctx.save(); ctx.translate(W, H); ctx.rotate(Math.PI); corner(ctx, card, ink); ctx.restore();
    if (LABEL[card.v]) {
      ctx.font = '700 11px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = ink; ctx.fillText(LABEL[card.v], W / 2, H - 24);
    }
    return o.c;
  }

  function key(card) { return card ? card.c + card.v : 'back'; }

  function get(card) {
    var k = key(card);
    if (!cache[k]) cache[k] = card ? drawFace(card) : drawBack();
    return cache[k];
  }

  var urlCache = {};
  function url(card) {
    var k = key(card);
    if (!urlCache[k]) urlCache[k] = get(card).toDataURL('image/png');
    return urlCache[k];
  }

  function reset() { cache = {}; urlCache = {}; }

  function ready() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([
      Promise.all([document.fonts.load('900 40px Cinzel'), document.fonts.load('700 20px Cinzel')]),
      new Promise(function (r) { setTimeout(r, 1500); })
    ]).then(function () { reset(); });
  }

  // Kartla aynı tasarımda özel kart (Kule kartları): o = { c, sym: 'skip'|'rev'|metin, emoji, corner, label }
  function drawCustom(o) {
    var cv = newCanvas(), ctx = cv.ctx;
    var wild = o.c === 'w', info = E.COLOR_INFO[o.c] || E.COLOR_INFO.w;
    var ink = wild ? '#2b2140' : info.dark;
    paper(ctx);
    rr(ctx, 9, 9, W - 18, H - 18, 11); ctx.lineWidth = 2.4; ctx.strokeStyle = wild ? '#b8902f' : info.hex; ctx.stroke();
    rr(ctx, 13, 13, W - 26, H - 26, 8); ctx.lineWidth = 0.8; ctx.strokeStyle = wild ? 'rgba(184,144,47,.6)' : info.light; ctx.stroke();
    ctx.save(); rr(ctx, 14, 14, W - 28, H - 28, 8); ctx.clip(); ctx.globalAlpha = 0.07;
    for (var yy = 24; yy < H; yy += 30) for (var xx = ((yy / 30) % 2 ? 30 : 15); xx < W; xx += 30) suit(ctx, o.c, xx, yy, 11);
    ctx.restore();
    // eğik oval (joker: dört renk)
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(wild ? 0 : -0.38);
    if (wild) {
      var cols = ['r', 'b', 'y', 'g'];
      for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.ellipse(0, 0, 62, 96, 0, -Math.PI / 2 + i * Math.PI / 2, i * Math.PI / 2); ctx.closePath(); ctx.fillStyle = E.COLOR_INFO[cols[i]].hex; ctx.fill(); }
      ctx.beginPath(); ctx.ellipse(0, 0, 62, 96, 0, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#fbf4e6'; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, 56, 90, 0, 0, Math.PI * 2);
      var g = ctx.createLinearGradient(-50, -90, 50, 90); g.addColorStop(0, info.light); g.addColorStop(0.45, info.hex); g.addColorStop(1, info.dark);
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fbf4e6'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 50, 84, 0, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke();
    }
    ctx.restore();
    // ortadaki işaret
    ctx.save(); ctx.translate(W / 2, H / 2 - 4);
    if (o.sym === 'skip' || o.sym === 'rev') symbol(ctx, o.sym, '#fbf4e6', 84, '#2a1608');
    else if (o.sym) { ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowOffsetY = 3; ctx.shadowBlur = 3; symbol(ctx, o.sym, '#fbf4e6', o.sym.length > 1 ? 70 : 96, '#2a1608'); }
    else if (o.emoji) {
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fillStyle = 'rgba(251,244,230,.92)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2a1608'; ctx.stroke();
      ctx.font = '52px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(o.emoji, 0, 3);
    }
    ctx.restore();
    // köşeler: kısa işaret + takım simgesi
    var cornerFn = function () {
      ctx.save();
      if (o.sym === 'skip' || o.sym === 'rev') { ctx.save(); ctx.translate(25, 33); symbol(ctx, o.sym, ink, 24, 'rgba(0,0,0,0)'); ctx.restore(); }
      else if (o.corner) { ctx.font = '900 ' + (o.corner.length > 1 ? 22 : 30) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.fillText(o.corner, 25, 33); }
      else if (o.emoji) { ctx.font = '20px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.emoji, 25, 33); }
      suit(ctx, o.c, 25, 62, 16);
      ctx.restore();
    };
    cornerFn();
    ctx.save(); ctx.translate(W, H); ctx.rotate(Math.PI); cornerFn(); ctx.restore();
    if (o.label) {
      var lb = o.label.toLocaleUpperCase('tr-TR');
      var fs = lb.length > 14 ? 10 : 11.5;
      ctx.font = '700 ' + fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = ink; ctx.fillText(lb, W / 2, H - 24);
    }
    return cv.c;
  }

  KH.Cards = { suit: suit, get: get, url: url, ready: ready, custom: drawCustom, W: W, H: H, ASPECT: H / W };
})(typeof window !== 'undefined' ? window : globalThis);
