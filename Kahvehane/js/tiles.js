/* Kahvehane — okey taşı görselleri */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};
  var W = 60, H = 84, SC = 3;
  var cache = {}, urls = {};
  var INK = { y: '#d18a00', b: '#1d5cc8', k: '#17171c', r: '#cf2a2a' };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function base(ctx) {
    rr(ctx, 1, 1, W - 2, H - 2, 8);
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#fffdf5'); g.addColorStop(0.6, '#f4ecd8'); g.addColorStop(1, '#e3d6b8');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(80,60,30,.55)'; ctx.stroke();
    rr(ctx, 4, 4, W - 8, H - 8, 6); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
  }

  function draw(tile) {
    var c = document.createElement('canvas');
    c.width = W * SC; c.height = H * SC;
    var ctx = c.getContext('2d'); ctx.scale(SC, SC);
    base(ctx);
    if (!tile) {
      // arka yüz: kabartma desen
      ctx.save(); rr(ctx, 6, 6, W - 12, H - 12, 5); ctx.clip();
      ctx.strokeStyle = 'rgba(160,130,80,.25)'; ctx.lineWidth = 1;
      for (var i = -H; i < W + H; i += 7) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke(); }
      ctx.restore();
      return c;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (tile.fake) {
      // sahte okey: yonca damgası
      ctx.fillStyle = '#1f7a3a';
      [[0, -9], [-8, 0], [8, 0]].forEach(function (p) { ctx.beginPath(); ctx.arc(W / 2 + p[0], H / 2 - 6 + p[1], 8, 0, 7); ctx.fill(); });
      ctx.fillRect(W / 2 - 2, H / 2 - 4, 4, 18);
      ctx.font = '800 9px Inter, system-ui, sans-serif'; ctx.fillStyle = '#1f7a3a'; ctx.fillText('OKEY', W / 2, H - 14);
      return c;
    }
    var ink = INK[tile.c];
    ctx.font = '900 ' + (tile.n >= 10 ? 34 : 40) + 'px Inter, "Arial Black", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillText(String(tile.n), W / 2 + 1, H / 2 - 7);
    ctx.fillStyle = ink; ctx.fillText(String(tile.n), W / 2, H / 2 - 8);
    // klasik okey taşındaki küçük kalp/daire
    ctx.beginPath(); ctx.arc(W / 2, H - 19, 5.5, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
    ctx.beginPath(); ctx.arc(W / 2 - 1.5, H - 21, 1.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill();
    return c;
  }

  function key(t) { return !t || (t.down && t.c == null && !t.fake) ? 'B' : t.fake ? 'F' : t.c + t.n; }
  function get(t) { var k = key(t); if (!cache[k]) cache[k] = draw(t); return cache[k]; }
  function url(t) { var k = key(t); if (!urls[k]) urls[k] = get(t).toDataURL('image/png'); return urls[k]; }
  function reset() { cache = {}; urls = {}; }

  KH.Tiles = { get: get, url: url, reset: reset, W: W, H: H, INK: INK };
})(typeof window !== 'undefined' ? window : globalThis);
