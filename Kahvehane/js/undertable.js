/* Kahvehane — masa altı görünümü (ayak altı mini oyunu) */
(function (root) {
  'use strict';
  var KH = root.KH, A = KH.Avatar, T = KH.Tiles;
  var TAU = Math.PI * 2;

  function UnderTable(canvas, opts) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.opts = opts;               // { me, players:[{id,name,avatar}], onMove(a,r), onRet(tileId) }
    this.state = null;              // son 'under' mesajı
    this.open = false;
    this.myFoot = null; this.target = null;
    this.lastSend = 0;
    var self = this;
    this.cv.addEventListener('pointermove', function (e) { self.pointer(e); });
    this.cv.addEventListener('pointerdown', function (e) { self.pointer(e); self.click(e); });
    this._loop = function (t) { if (!self.open) return; self.frame(t); requestAnimationFrame(self._loop); };
  }

  UnderTable.prototype.setPlayers = function (players, meIdx) { this.players = players; this.meIdx = meIdx; this.n = players.length; };

  UnderTable.prototype.show = function (role, info) {
    this.role = role; this.info = info || {};
    this.until = performance.now() + (info && info.ms ? info.ms : 9000);
    this.retTile = null;
    if (!this.open) {
      this.open = true;
      var r = this.cv.getBoundingClientRect(), d = Math.min(2, root.devicePixelRatio || 1);
      this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d); this.d = d;
      this.W = r.width; this.H = r.height;
      var me = this.footOf(this.opts.me);
      this.myFoot = me ? { x: me.x, z: me.z } : { x: 0, z: 1 };
      this.target = { x: this.myFoot.x, z: this.myFoot.z };
      requestAnimationFrame(this._loop);
    }
  };
  UnderTable.prototype.hide = function () { this.open = false; };

  UnderTable.prototype.update = function (msg) { this.state = msg; };

  // kanonik kutupsal -> yerel zemin (ben önde)
  UnderTable.prototype.local = function (a, r) {
    var u = a - this.meIdx * TAU / this.n;
    return { x: Math.cos(u) * r, z: Math.sin(u) * r };
  };
  UnderTable.prototype.canon = function (x, z) {
    var u = Math.atan2(z, x), r = Math.sqrt(x * x + z * z);
    return { a: u + this.meIdx * TAU / this.n, r: r };
  };
  UnderTable.prototype.footOf = function (pid) {
    if (!this.state) return null;
    var f = this.state.feet.filter(function (x) { return x.pid === pid; })[0];
    return f ? this.local(f.a, f.r) : null;
  };

  // perspektif: kamera önde, alçakta
  // alçak kamera: uzaktaki ayaklar ortada, benimki ekranın altında; bacaklar masanın altından iner
  var CAMZ = 2.2, CAMY = 0.55, HOR = 0.4;
  UnderTable.prototype.fl = function () { return Math.min(this.W * 0.5, this.H * 0.9); };
  UnderTable.prototype.proj = function (x, z, y) {
    var f = this.fl(), d = Math.max(0.25, CAMZ - z), hy = CAMY - (y || 0);
    return { x: this.W / 2 + x * f / d, y: this.H * HOR + hy * f / d, s: f / d * 0.45 };
  };
  UnderTable.prototype.unproj = function (sx, sy) {
    var f = this.fl();
    var d = CAMY * f / Math.max(8, sy - this.H * HOR);
    var z = CAMZ - d, x = (sx - this.W / 2) * d / f;
    var r = Math.sqrt(x * x + z * z); if (r > 1.2) { x *= 1.2 / r; z *= 1.2 / r; }
    return { x: x, z: z };
  };

  UnderTable.prototype.pointer = function (e) {
    if (!this.open || this.role === 'watch') return;
    var r = this.cv.getBoundingClientRect();
    this.target = this.unproj(e.clientX - r.left, e.clientY - r.top);
  };
  UnderTable.prototype.click = function (e) {
    if (!this.open || !this.rackBoxes) return;
    var r = this.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    var self = this;
    this.rackBoxes.forEach(function (b) { if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) { self.retTile = b.id; self.opts.onRet(b.id); } });
  };

  UnderTable.prototype.frame = function (t) {
    var ctx = this.ctx, W = this.W, H = this.H, self = this;
    ctx.setTransform(this.d, 0, 0, this.d, 0, 0);
    // kendi ayağımı hedefe doğru yürüt (ışınlanma yok: beceri gerekir)
    if (this.myFoot && this.target && this.role !== 'watch') {
      var dt = Math.min(0.05, (t - (this.lastT || t)) / 1000);
      var dx = this.target.x - this.myFoot.x, dz = this.target.z - this.myFoot.z, L = Math.sqrt(dx * dx + dz * dz);
      var mv = Math.min(L, 1.5 * dt);
      if (L > 1e-4) { this.myFoot.x += dx / L * mv; this.myFoot.z += dz / L * mv; }
      if (t - this.lastSend > 66) { this.lastSend = t; var c = this.canon(this.myFoot.x, this.myFoot.z); this.opts.onMove(c.a, c.r); }
    }
    this.lastT = t;
    // arka plan
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c0705'); g.addColorStop(0.35, '#1d120b'); g.addColorStop(1, '#2c1c12');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // zemin karoları
    ctx.strokeStyle = 'rgba(217,176,122,.09)'; ctx.lineWidth = 1;
    for (var i = -8; i <= 8; i++) { var a1 = this.proj(i * 0.4, -1.6), b1 = this.proj(i * 0.4, 1.7); ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke(); }
    for (var j = -4; j <= 4; j++) { var a2 = this.proj(-4, j * 0.4), b2 = this.proj(4, j * 0.4); ctx.beginPath(); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); ctx.stroke(); }
    // masanın alt yüzü ve ayağı
    ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.ellipse(W / 2, -H * 0.1, W * 0.75, H * 0.28, 0, 0, TAU); ctx.fill();
    var lg = this.proj(0, 0), lt = this.proj(0, 0, 1.25);
    ctx.fillStyle = '#2a170c'; ctx.fillRect(lg.x - 14 * lg.s / 300, lt.y, 28 * lg.s / 300, lg.y - lt.y);
    ctx.beginPath(); ctx.ellipse(lg.x, lg.y, 60 * lg.s / 300, 14 * lg.s / 300, 0, 0, TAU); ctx.fill();
    // ışık hüzmesi
    var rg = ctx.createRadialGradient(W / 2, H * 0.75, 20, W / 2, H * 0.75, W * 0.6);
    rg.addColorStop(0, 'rgba(255,200,120,.08)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    if (!this.state || !this.players) { this.text('Masanın altı…', W / 2, H / 2); return; }
    var st = this.state, me = this.opts.me;
    var carriers = {}, partners = {};
    st.games.forEach(function (gm) { carriers[gm.pid] = gm; partners[gm.partner] = gm; });
    var peek = {}; (st.peek || []).forEach(function (p) { peek[p] = 1; });
    // kedi
    var cpos = this.local(st.cat.a, st.cat.r), cp = this.proj(cpos.x, cpos.z);
    this.drawCat(ctx, cp, t);
    // ayaklar: uzaktan yakına
    var feet = st.feet.map(function (f, i) {
      var l = f.pid === me && self.myFoot ? self.myFoot : self.local(f.a, f.r);
      var pi = self.players.findIndex(function (p) { return p.id === f.pid; });
      var home = self.local(Math.PI / 2 + pi * TAU / self.n, 1.05);
      return { pid: f.pid, x: l.x, z: l.z, home: home, pi: pi };
    }).sort(function (a, b) { return a.z - b.z; });
    feet.forEach(function (f) {
      var p = self.players[f.pi]; if (!p) return;
      var av = A.normalize(p.avatar);
      var sock = av.outfitColor, shoe = av.body === 'iri' ? '#2a2a30' : av.outfit === 'esofman' || av.outfit === 'tisort' ? '#e8e4dc' : '#3a2416';
      var hp = self.proj(f.home.x, f.home.z, 1.25), hk = hp.s / 300;
      // sabit ayak
      var still = self.proj(f.home.x * 0.95 - 0.16, f.home.z * 0.95);
      if (f.pid === me) { ctx.save(); ctx.globalAlpha = 0.55; }
      self.leg(ctx, hp.x - 34 * hk, hp.y, still, sock, shoe, false, hk);
      var fp = self.proj(f.x, f.z);
      var active = carriers[f.pid] || partners[f.pid] || peek[f.pid] || f.pid === me;
      self.leg(ctx, hp.x + 34 * hk, hp.y, fp, sock, shoe, active, hk);
      if (f.pid === me) ctx.restore();
      if (carriers[f.pid]) { var tk = fp.s / 300; ctx.save(); ctx.translate(fp.x + 22 * tk, fp.y - 14 * tk); ctx.rotate(-0.3); ctx.drawImage(T.get(null), -10 * tk, -14 * tk, 20 * tk, 28 * tk); ctx.restore(); }
      // etiket
      var lbl = (f.pid === me ? 'Sen' : p.name.split(' ').slice(-1)[0]) + (carriers[f.pid] ? ' · taş' : '') + (partners[f.pid] ? ' · eş' : '') + (peek[f.pid] ? ' 👀' : '');
      self.tag(ctx, lbl, fp.x, fp.y + 26 * fp.s / 300, f.pid === me ? '#ffd98a' : carriers[f.pid] || partners[f.pid] ? '#ff8fcf' : '#d9c6a2');
      if (f.pid === me) { ctx.save(); ctx.strokeStyle = 'rgba(255,214,120,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(fp.x, fp.y + 6, 46 * fp.s / 300, 14 * fp.s / 300, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    });
    // başlık / talimat
    var left = Math.max(0, this.until - performance.now()) / 1000;
    var msg = this.role === 'carrier' ? 'Taş ayak parmaklarının arasında! Eşinin ayağına değ ve bekle.' :
      this.role === 'partner' ? 'Eşin taş uzatıyor! Ayağınla karşıla. Aşağıdan vereceğin taşı seçebilirsin.' :
      this.role === 'peek' ? 'Masanın altındasın: taşı taşıyan ayağa çarp, düşür!' : 'Masanın altı';
    U.rrFill(ctx, W / 2 - Math.min(W * 0.45, 330), 14, Math.min(W * 0.9, 660), 56, 'rgba(20,10,5,.85)');
    this.text(msg, W / 2, 34, '#f6ead2', 15);
    this.text('Fareyi oynat → ayağın yürür · ' + left.toFixed(1) + ' sn', W / 2, 56, '#d9c6a2', 12);
    // eşin vereceği taş seçimi
    this.rackBoxes = null;
    if (this.role === 'partner' && this.opts.myHand) {
      var hand = this.opts.myHand(), tw = Math.min(30, (W - 40) / Math.max(1, hand.length)), th = tw * 1.4, x0 = W / 2 - hand.length * tw / 2, y0 = H - th - 14;
      this.rackBoxes = [];
      U.rrFill(ctx, x0 - 10, y0 - 26, hand.length * tw + 20, th + 36, 'rgba(20,10,5,.8)');
      this.text('Karşılığında vereceğin taş (seçmezsen en kötüsü gider):', W / 2, y0 - 13, '#ffd98a', 11);
      hand.forEach(function (tl, i) {
        var x = x0 + i * tw;
        ctx.drawImage(T.get(tl), x + 1, y0, tw - 2, th);
        if (self.retTile === tl.id) { ctx.strokeStyle = '#ffd678'; ctx.lineWidth = 3; ctx.strokeRect(x + 1, y0, tw - 2, th); }
        self.rackBoxes.push({ id: tl.id, x0: x, x1: x + tw, y0: y0, y1: y0 + th });
      });
    }
  };

  UnderTable.prototype.leg = function (ctx, hx, hy, fp, sock, shoe, active, hk) {
    var k = fp.s / 300; hk = Math.min(2.2, hk || k);
    var ax = fp.x, ay = fp.y - 10 * k;
    var dx = ax - hx, dy = ay - hy, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L;
    var wh = 40 * hk, wa = 15 * k, mx = (hx + ax) / 2 + nx * 8 * k, my = (hy + ay) / 2 + ny * 8 * k;
    ctx.save();
    var col = A.shade ? A.shade(sock, -0.25) : sock;
    var g = ctx.createLinearGradient(hx + nx * wh, hy + ny * wh, hx - nx * wh, hy - ny * wh);
    g.addColorStop(0, A.shade ? A.shade(col, -0.35) : col); g.addColorStop(0.45, col); g.addColorStop(1, A.shade ? A.shade(col, -0.45) : col);
    ctx.beginPath();
    ctx.moveTo(hx + nx * wh, hy + ny * wh);
    ctx.quadraticCurveTo(mx + nx * (wh + wa) / 2, my + ny * (wh + wa) / 2, ax + nx * wa, ay + ny * wa);
    ctx.lineTo(ax - nx * wa, ay - ny * wa);
    ctx.quadraticCurveTo(mx - nx * (wh + wa) / 2, my - ny * (wh + wa) / 2, hx - nx * wh, hy - ny * wh);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#1a0f09'; ctx.lineWidth = 2; ctx.stroke();
    // ütü çizgisi
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = Math.max(1, 2 * k);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, ax, ay); ctx.stroke();
    // gölge
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(fp.x, fp.y + 6 * k, 40 * k, 10 * k, 0, 0, TAU); ctx.fill();
    // ayakkabı
    ctx.fillStyle = shoe; ctx.strokeStyle = '#0c0705'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(fp.x + 8 * k, fp.y - 4 * k, 34 * k, 15 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(fp.x + 14 * k, fp.y - 10 * k, 14 * k, 4 * k, -0.2, 0, TAU); ctx.fill();
    if (active) { ctx.strokeStyle = 'rgba(255,143,207,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(fp.x + 8 * k, fp.y - 4 * k, 40 * k, 20 * k, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
  };

  UnderTable.prototype.drawCat = function (ctx, p, t) {
    var k = p.s / 300;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, 4, 40, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fbf6ec'; ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -18, 32, 15, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(30, -30, 13, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e08a3c';
    ctx.beginPath(); ctx.moveTo(22, -38); ctx.lineTo(23, -52); ctx.lineTo(30, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(33, -42); ctx.lineTo(40, -52); ctx.lineTo(41, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, -20); ctx.quadraticCurveTo(-52, -30 + Math.sin(t / 300) * 8, -46, -50); ctx.lineWidth = 7; ctx.strokeStyle = '#e08a3c'; ctx.stroke();
    ctx.fillStyle = '#4aa3e8'; ctx.beginPath(); ctx.arc(28, -31, 2.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8b030'; ctx.beginPath(); ctx.arc(36, -31, 2.5, 0, TAU); ctx.fill();
    ctx.restore();
    this.tag(ctx, 'kedi', p.x, p.y + 16 * k, '#e08a3c');
  };

  UnderTable.prototype.tag = function (ctx, txt, x, y, col) {
    ctx.save(); ctx.font = '700 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(txt).width + 12;
    U.rrFill(ctx, x - w / 2, y - 9, w, 18, 'rgba(10,5,2,.75)');
    ctx.fillStyle = col || '#fff'; ctx.fillText(txt, x, y + 0.5); ctx.restore();
  };
  UnderTable.prototype.text = function (txt, x, y, col, size) {
    var ctx = this.ctx; ctx.save(); ctx.font = '800 ' + (size || 14) + 'px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = col || '#fff'; ctx.fillText(txt, x, y); ctx.restore();
  };

  var U = {
    rrFill: function (ctx, x, y, w, h, col) {
      var r = Math.min(12, h / 2);
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    }
  };

  KH.UnderTable = UnderTable;
})(typeof window !== 'undefined' ? window : globalThis);
