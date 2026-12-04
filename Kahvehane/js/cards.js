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

  var LABEL = { skip: 'PAS', rev: 'TERS', '+2': 'CEZA', wild: 'RENK', '+4': 'BÜYÜK CEZA' };

  function drawFace(card) {
    var o = newCanvas(), ctx = o.ctx;
    var info = E.COLOR_INFO[card.c];
    var wild = card.c === 'w';
    rr(ctx, 0, 0, W, H, R); ctx.fillStyle = '#f6ecd8'; ctx.fill();
    rr(ctx, 8, 8, W - 16, H - 16, R - 7);
    var g = ctx.createLinearGradient(0, 0, W * 0.6, H);
    g.addColorStop(0, wild ? '#4a3a6a' : info.light); g.addColorStop(0.35, info.hex); g.addColorStop(1, info.dark);
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    lattice(ctx, '#ffffff', 0.13, 0, 0, W, H, 30);
    ctx.restore();
    // iç çerçeve
    rr(ctx, 14, 14, W - 28, H - 28, R - 10); ctx.strokeStyle = 'rgba(255,240,210,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    // köşe süsleri (çini yaprağı)
    [[24, 24], [W - 24, H - 24]].forEach(function (p) {
      ctx.save(); ctx.translate(p[0], p[1]);
      star8(ctx, 0, 0, 7, 0.5); ctx.fillStyle = 'rgba(255,240,210,.5)'; ctx.fill();
      ctx.restore();
    });
    // orta oval
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.42);
    if (wild) {
      quad(ctx, 58, 92);
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, 60, 94, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fbf4e6'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = info.dark; ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.translate(W / 2, H / 2);
    var big = card.v === '+4' ? '+4' : card.v === '+2' ? '+2' : card.v;
    if (card.v === 'wild') {
      ctx.font = '900 30px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = '#1b0f22'; ctx.strokeText('JOKER', 0, 2);
      ctx.fillStyle = '#fbf4e6'; ctx.fillText('JOKER', 0, 2);
    } else if (card.v === 'skip' || card.v === 'rev') {
      symbol(ctx, card.v, info.hex, 92, '#2a1608');
    } else {
      ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowOffsetY = 3; ctx.shadowBlur = 2;
      symbol(ctx, big, wild ? '#fbf4e6' : info.hex, big.length > 1 ? 74 : 104, '#2a1608');
    }
    ctx.restore();
    // köşe indeksleri
    var small = card.v === 'wild' ? '★' : card.v === 'skip' ? '⊘' : card.v === 'rev' ? '⇄' : card.v;
    [[1, 0], [-1, Math.PI]].forEach(function (k) {
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(k[1]); ctx.translate(-W / 2, -H / 2);
      ctx.font = '900 ' + (small.length > 1 ? 24 : 30) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(30,15,5,.7)'; ctx.strokeText(small, 34, 40);
      ctx.fillStyle = '#fbf4e6'; ctx.fillText(small, 34, 40);
      ctx.restore();
    });
    if (LABEL[card.v]) {
      ctx.font = '700 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,245,225,.92)'; ctx.fillText(LABEL[card.v], W / 2, H - 28);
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

  KH.Cards = { get: get, url: url, ready: ready, W: W, H: H, ASPECT: H / W };
})(typeof window !== 'undefined' ? window : globalThis);
