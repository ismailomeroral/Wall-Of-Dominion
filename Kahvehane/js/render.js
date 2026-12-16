/* Kahvehane — 2.5D masa sahnesi (Canvas 2D + kendi perspektif projeksiyonu) */
(function (root) {
  'use strict';
  var KH = root.KH;
  var E = KH.Engine, A = KH.Avatar, C = KH.Cards, S = KH.Sfx;

  var TAU = Math.PI * 2;
  var RX = 4.3, RZ = 2.45;            // masa yarıçapları (dünya birimi)
  var K_AV = 0.0105;                   // avatar birimi -> dünya birimi
  var CARD_W = 0.74, CARD_H = 1.1;     // masadaki kart ölçüsü
  var DECK = { x: -1.35, z: 0.05, yaw: 0.1 };
  var PILE = { x: 0.55, z: 0.05 };
  var BLUFF = { x: 1.95, z: 0.55 };

  function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) { t = clamp01(t); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function hashRand(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function Scene(canvas, opts) {
    opts = opts || {};
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.W = 1; this.H = 1;
    this.seats = [];
    this.seatByPid = {};
    this.pile = [];
    this.pilePoses = {};
    this.flying = [];
    this.tokens = [];
    this.particles = [];
    this.view = null;
    this.me = 0;
    this.shakeT = 0;
    this.time = 0;
    this.targeting = null;
    this.deckActive = false;
    this.hover = null;
    this.bluff = null;
    this.colorPulse = 0;
    this.dirSpin = 0;
    this.localBubble = null;
    this.getLocalCardRect = opts.getLocalCardRect || function () { return null; };
    this.onLocalCardLanded = opts.onLocalCardLanded || function () {};
    this.speed = 1;
    this.localUiH = 260;
    this.hitBoxes = [];
    var self = this;
    this._loop = function (t) { self.frame(t); self.raf = requestAnimationFrame(self._loop); };
    this.resize();
    this.raf = requestAnimationFrame(this._loop);
  }

  // ---------- kamera ----------
  Scene.prototype.resize = function () {
    var r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(2, root.devicePixelRatio || 1);
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    var aspect = this.W / this.H;
    var portrait = aspect < 0.9;
    var pos = portrait ? [0, 10.5, 11.0] : [0, 8.4, 9.4];
    var tgt = portrait ? [0, 0, -1.2] : [0, 0, -1.0];
    var f = norm(sub(tgt, pos));
    var rgt = norm(cross(f, [0, 1, 0]));
    var up = cross(rgt, f);
    this.cam = { pos: pos, f: f, r: rgt, u: up };
    var fov = 40 * Math.PI / 180;
    var focal = this.H / (2 * Math.tan(fov / 2));
    focal *= 0.92;
    if (portrait) focal = Math.min(this.W * 1.38, this.H * 1.1);
    else if (aspect < 1.55) focal *= aspect / 1.55;
    this.focal = focal;
    this.cx = this.W / 2;
    this.cy = this.H * (portrait ? 0.5 : 0.5);
    this.buildBackground();
    if (this.view) this.layout(this.view);
  };

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  Scene.prototype.P = function (x, y, z) {
    var c = this.cam, d = [x - c.pos[0], y - c.pos[1], z - c.pos[2]];
    var zz = Math.max(0.1, dot(d, c.f));
    var s = this.focal / zz;
    return { x: this.cx + dot(d, c.r) * s, y: this.cy - dot(d, c.u) * s, s: s, z: zz };
  };

  Scene.prototype.unproject = function (sx, sy, h) {
    var c = this.cam;
    var dx = (sx - this.cx) / this.focal, dy = -(sy - this.cy) / this.focal;
    var dir = [c.f[0] + c.r[0] * dx + c.u[0] * dy, c.f[1] + c.r[1] * dx + c.u[1] * dy, c.f[2] + c.r[2] * dx + c.u[2] * dy];
    var t = (h - c.pos[1]) / dir[1];
    if (!(t > 0)) t = 6;
    return { x: c.pos[0] + dir[0] * t, y: h, z: c.pos[2] + dir[2] * t };
  };

  // ---------- arka plan (kahvehane odası) ----------
  Scene.prototype.buildBackground = function () {
    var W = this.W, H = this.H, d = this.dpr;
    var bg = document.createElement('canvas');
    bg.width = Math.round(W * d); bg.height = Math.round(H * d);
    var ctx = bg.getContext('2d');
    ctx.scale(d, d);
    var horizon = this.P(0, 0, -RZ - 3.5).y; // masanın arkasındaki duvar dibi
    var wallBottom = Math.min(H * 0.62, Math.max(H * 0.28, horizon + 30));
    // duvar
    var g = ctx.createLinearGradient(0, 0, 0, wallBottom);
    g.addColorStop(0, '#2a170f'); g.addColorStop(1, '#4a2c1a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, wallBottom);
    // duvar kağıdı deseni
    ctx.save(); ctx.globalAlpha = 0.07; ctx.strokeStyle = '#f0c987'; ctx.lineWidth = 1;
    for (var y = 10; y < wallBottom; y += 34) for (var x = (y / 34) % 2 ? 17 : 0; x < W; x += 34) {
      ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
    // çini kuşağı
    var band = wallBottom * 0.62, bh = Math.max(18, wallBottom * 0.075);
    ctx.fillStyle = '#e9e2d0'; ctx.fillRect(0, band, W, bh);
    var tw = bh;
    for (var tx = 0; tx < W + tw; tx += tw) {
      ctx.save(); ctx.translate(tx + tw / 2, band + bh / 2);
      ctx.strokeStyle = '#2a5ea8'; ctx.lineWidth = Math.max(1, bh * 0.07);
      ctx.strokeRect(-tw / 2, -bh / 2, tw, bh);
      ctx.fillStyle = '#2a5ea8';
      for (var p = 0; p < 4; p++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.ellipse(0, -bh * 0.22, bh * 0.1, bh * 0.2, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(0, 0, bh * 0.09, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2f8c8c';
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (k) { ctx.beginPath(); ctx.arc(k[0] * tw / 2, k[1] * bh / 2, bh * 0.14, 0, TAU); ctx.fill(); });
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, band + bh, W, 3);
    // lambri
    var lg = ctx.createLinearGradient(0, band + bh, 0, wallBottom);
    lg.addColorStop(0, '#4b2b17'); lg.addColorStop(1, '#2c180c');
    ctx.fillStyle = lg; ctx.fillRect(0, band + bh, W, wallBottom - band - bh);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
    for (var lx = 0; lx < W; lx += 90) { ctx.strokeRect(lx + 10, band + bh + 10, 70, wallBottom - band - bh - 20); }
    // zemin (karo)
    var fg = ctx.createLinearGradient(0, wallBottom, 0, H);
    fg.addColorStop(0, '#2c1c12'); fg.addColorStop(1, '#130b07');
    ctx.fillStyle = fg; ctx.fillRect(0, wallBottom, W, H - wallBottom);
    ctx.save(); ctx.globalAlpha = 0.12; ctx.strokeStyle = '#d9b07a'; ctx.lineWidth = 1;
    for (var i = -12; i <= 12; i++) {
      var a = this.P(i * 1.4, -1.2, -RZ - 3.5), b = this.P(i * 1.4, -1.2, RZ + 6);
      ctx.beginPath(); ctx.moveTo(a.x, Math.max(a.y, wallBottom)); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (var j = 0; j < 10; j++) {
      var zz = -RZ - 3.5 + j * 1.4; var a2 = this.P(-30, -1.2, zz), b2 = this.P(30, -1.2, zz);
      if (a2.y > wallBottom) { ctx.beginPath(); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); ctx.stroke(); }
    }
    ctx.restore();
    // duvardaki çerçeve: Galata silueti
    var fw = Math.min(W * 0.16, 170), fh = fw * 0.72, fx = W * 0.1, fy = wallBottom * 0.12;
    if (fy + fh < band - 6) {
      ctx.fillStyle = '#7a5226'; ctx.fillRect(fx - 7, fy - 7, fw + 14, fh + 14);
      ctx.strokeStyle = '#c99a4a'; ctx.lineWidth = 2; ctx.strokeRect(fx - 4, fy - 4, fw + 8, fh + 8);
      var sky = ctx.createLinearGradient(0, fy, 0, fy + fh); sky.addColorStop(0, '#f2a65a'); sky.addColorStop(1, '#f7d9a0');
      ctx.fillStyle = sky; ctx.fillRect(fx, fy, fw, fh);
      ctx.fillStyle = '#e88a3c'; ctx.beginPath(); ctx.arc(fx + fw * 0.72, fy + fh * 0.55, fh * 0.16, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a2a3a';
      ctx.beginPath(); ctx.moveTo(fx, fy + fh * 0.78);
      for (var k = 0; k <= 10; k++) ctx.lineTo(fx + fw * k / 10, fy + fh * (0.72 + 0.06 * hashRand(k + 3)));
      ctx.lineTo(fx + fw, fy + fh); ctx.lineTo(fx, fy + fh); ctx.closePath(); ctx.fill();
      var gx = fx + fw * 0.38, gw = fw * 0.09;
      ctx.fillRect(gx - gw / 2, fy + fh * 0.32, gw, fh * 0.5);
      ctx.beginPath(); ctx.moveTo(gx - gw * 0.7, fy + fh * 0.33); ctx.lineTo(gx, fy + fh * 0.12); ctx.lineTo(gx + gw * 0.7, fy + fh * 0.33); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a5ea8'; ctx.globalAlpha = 0.6; ctx.fillRect(fx, fy + fh * 0.88, fw, fh * 0.12); ctx.globalAlpha = 1;
    }
    // raf: semaver ve bardaklar
    var shx = W * 0.76, shy = band - 6, shw = Math.min(W * 0.2, 230);
    this.shelf = null;
    if (shy > 60) {
      ctx.fillStyle = '#5a3820'; ctx.fillRect(shx, shy, shw, 8);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(shx, shy + 8, shw, 4);
      var sx0 = shx + shw * 0.48, sz = Math.min(46, shy * 0.5);
      this.shelf = { x: shx, y: shy, w: shw, sz: sz };
      var sg = ctx.createLinearGradient(sx0 - sz / 2, 0, sx0 + sz / 2, 0);
      sg.addColorStop(0, '#8a5a2a'); sg.addColorStop(0.4, '#e8b45a'); sg.addColorStop(1, '#7a4a1a');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(sx0 - sz * 0.35, shy); ctx.lineTo(sx0 - sz * 0.45, shy - sz * 0.7); ctx.quadraticCurveTo(sx0, shy - sz * 0.95, sx0 + sz * 0.45, shy - sz * 0.7); ctx.lineTo(sx0 + sz * 0.35, shy); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx0, shy - sz * 0.98, sz * 0.22, sz * 0.12, 0, 0, TAU); ctx.fill();
      ctx.fillRect(sx0 - sz * 0.05, shy - sz * 1.2, sz * 0.1, sz * 0.2);
      for (var q = 0; q < 3; q++) {
        var qx = shx + shw * (0.7 + q * 0.11), qh = sz * 0.42;
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(qx - qh * 0.25, shy - qh); ctx.quadraticCurveTo(qx - qh * 0.08, shy - qh * 0.5, qx - qh * 0.25, shy); ctx.lineTo(qx + qh * 0.25, shy); ctx.quadraticCurveTo(qx + qh * 0.08, shy - qh * 0.5, qx + qh * 0.25, shy - qh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(181,64,28,.85)'; ctx.fillRect(qx - qh * 0.18, shy - qh * 0.6, qh * 0.36, qh * 0.6);
      }
    }
    // duvar saati
    var ckx = W * 0.5, cky = wallBottom * 0.2, ckr = Math.min(28, wallBottom * 0.12);
    if (W > 640 && Math.max(ckr + 50, cky) + ckr < band - 4) {
      this.clockPos = { x: W * 0.71, y: Math.max(ckr + 50, cky), r: ckr };
    } else this.clockPos = null;
    // vinyet
    var vg = ctx.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    this.bg = bg;
    // keçe dokusu
    var nz = document.createElement('canvas'); nz.width = nz.height = 128;
    var nctx = nz.getContext('2d'), id = nctx.createImageData(128, 128);
    for (var n = 0; n < id.data.length; n += 4) { var v = Math.random() * 255; id.data[n] = id.data[n + 1] = id.data[n + 2] = v; id.data[n + 3] = 18; }
    nctx.putImageData(id, 0, 0);
    this.noise = this.ctx.createPattern(nz, 'repeat');
  };

  // ---------- koltuk yerleşimi ----------
  Scene.prototype.layout = function (view) {
    var n = view.players.length, me = view.me >= 0 ? view.me : 0;
    var m = n - 1;
    var self = this, old = this.seatByPid;
    this.seats = []; this.seatByPid = {};
    view.players.forEach(function (p, i) {
      var rel = (i - me + n) % n;
      var ang;
      if (rel === 0) ang = Math.PI / 2;
      else if (m === 1) ang = Math.PI * 1.5;
      else {
        var portrait = self.W / self.H < 0.9;
        var spread = portrait ? Math.min(2.1, 0.62 * (m - 1)) : Math.min(Math.PI - 0.12, 0.8 * (m - 1));
        ang = Math.PI * 1.5 + ((rel - 1) / (m - 1) - 0.5) * spread;
      }
      var rad = rel === 0 ? 0.9 : 0.62;
      var pos = { x: Math.cos(ang) * (RX + rad), z: Math.sin(ang) * (RZ + rad) };
      var dirc = norm([-pos.x, 0, -pos.z]);
      var prev = old[p.id];
      var seat = prev || {
        pid: p.id, expr: 'normal', exprUntil: 0, nextBlink: Math.random() * 3000, blinkUntil: 0, look: 0, lookT: 0,
        bubble: null, hand: null, phase: Math.random() * 10, count: p.count, reach: null, flinch: 0, slam: null, bob: 0
      };
      seat.idx = i; seat.rel = rel; seat.ang = ang; seat.pos = pos; seat.dir = dirc;
      seat.avatar = A.normalize(p.avatar || A.PRESETS[i % A.PRESETS.length].av);
      seat.name = p.name; seat.isBot = p.isBot;
      seat.local = rel === 0;
      var lvl0 = seat.glass ? seat.glass.level : 1;
      seat.glass = { x: pos.x + dirc[0] * 1.25 - dirc[2] * 0.85, z: pos.z + dirc[2] * 1.15 + dirc[0] * 0.85, jump: 0, ph: Math.random() * 6, level: lvl0 };
      if (rel === 0) seat.glass = { x: self.localGlass ? self.localGlass.x : 2.6, z: self.localGlass ? self.localGlass.z : RZ - 0.55, jump: 0, ph: 1, level: lvl0 };
      self.seats.push(seat);
      self.seatByPid[p.id] = seat;
    });
    this.me = me;
  };

  Scene.prototype.sync = function (view) {
    var needLayout = !this.view || this.view.players.length !== view.players.length || this.view.me !== view.me ||
      view.players.some(function (p, i) { return !this.view.players[i] || this.view.players[i].id !== p.id || JSON.stringify(this.view.players[i].avatar) !== JSON.stringify(p.avatar); }, this);
    this.view = view;
    if (needLayout) this.layout(view);
    var self = this;
    view.players.forEach(function (p) { var s = self.seatByPid[p.id]; if (s) { s.count = p.count; s.name = p.name; } });
    // yığın
    var ids = {};
    this.pile = view.pile.map(function (c, k) {
      ids[c.id] = 1;
      return { card: c, pose: self.pileSlot(c) };
    });
    if (view.phase === 'challenge' && view.challenge) {
      if (!this.bluff) this.bluff = { card: null, faceDown: true, pose: { x: BLUFF.x, y: 0.01, z: BLUFF.z, yaw: -0.3, roll: Math.PI } };
    } else this.bluff = null;
    this.timerStart = performance.now();
  };

  Scene.prototype.pileSlot = function (card) {
    var p = this.pilePoses[card.id];
    if (!p) {
      var r1 = hashRand(card.id + this.pileSalt()), r2 = hashRand(card.id * 3.1 + 7), r3 = hashRand(card.id * 7.7 + 1);
      p = this.pilePoses[card.id] = { x: PILE.x + (r1 - 0.5) * 0.3, y: 0.004, z: PILE.z + (r2 - 0.5) * 0.24, yaw: (r3 - 0.5) * 0.9, roll: 0 };
    }
    return p;
  };
  Scene.prototype.pileSalt = function () { return (this.view && this.view.round) || 1; };

  // ---------- dünya noktaları ----------
  Scene.prototype.neckWorld = function (seat) { return { x: seat.pos.x, y: 1.12, z: seat.pos.z }; };
  Scene.prototype.idleHand = function (seat, side) {
    var d = seat.dir;
    return { x: seat.pos.x + d[0] * 0.78 + side * 0.36, y: 0.4, z: seat.pos.z + d[2] * 0.78 };
  };
  Scene.prototype.fanWorld = function (seat) {
    var d = seat.dir;
    return { x: seat.pos.x + d[0] * 0.72, y: 0.55, z: seat.pos.z + d[2] * 0.72 };
  };
  Scene.prototype.localHandWorld = function (sx) {
    return this.unproject(sx == null ? this.W / 2 : sx, this.H - 60, 1.4);
  };
  Scene.prototype.seatHandWorld = function (seat) {
    if (seat.local) return this.localHandWorld();
    var f = this.fanWorld(seat); return { x: f.x, y: f.y + 0.2, z: f.z };
  };

  // ---------- ana döngü ----------
  Scene.prototype.frame = function (t) {
    var dt = this.lastT ? Math.min(50, t - this.lastT) : 16;
    this.lastT = t; this.time = t;
    var ctx = this.ctx, d = this.dpr, W = this.W, H = this.H;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    var sx = 0, sy = 0;
    if (this.shakeT > 0) { this.shakeT -= dt; var a = this.shakeT / 300 * 6; sx = (Math.random() - 0.5) * a; sy = (Math.random() - 0.5) * a; }
    // kamera kayması (masaya eğilme / masa altı): tüm dünya yukarı kayar
    var csT = this.camShiftTarget || 0;
    this.camShift = (this.camShift || 0) + (csT - (this.camShift || 0)) * Math.min(1, dt / 110);
    if (Math.abs(this.camShift - csT) < 0.5) this.camShift = csT;
    var cs = this.camShift;
    ctx.save(); ctx.translate(0, -cs);
    if (this.bg) ctx.drawImage(this.bg, 0, 0, W, H);
    else { ctx.fillStyle = '#20130c'; ctx.fillRect(0, 0, W, H); }
    this.drawClock(ctx);
    ctx.save(); ctx.translate(sx, sy);
    this.hitBoxes = [];
    this.drawRadio(ctx, t);
    if (this.view) {
      var far = this.seats.filter(function (s) { return !s.local; }).sort(function (a, b) { return a.pos.z - b.pos.z; });
      this.updateSeats(t);
      this.drawWaiter(ctx, t);
      far.forEach(function (s) { this.drawAvatarBody(ctx, s, t); }, this);
      this.drawTable(ctx, t);
      this.drawGlasses(ctx, t, dt);
      this.drawDeck(ctx, t);
      this.drawPile(ctx);
      if (this.bluff) this.drawBluff(ctx, t);
      far.forEach(function (s) { this.drawAvatarFront(ctx, s, t); }, this);
      this.drawFlying(ctx, t);
      this.drawFlyingGlasses(ctx, t);
      this.drawTokens(ctx, t);
      if (this.drawExtras) this.drawExtras(ctx, t, dt);
      this.drawCat(ctx, t, dt);
    } else {
      this.drawTable(ctx, t);
    }
    this.drawLamp(ctx, t);
    if (this.view) {
      this.seats.forEach(function (s) { if (!s.local) this.drawPlate(ctx, s, t); }, this);
      this.seats.forEach(function (s) { this.drawBubble(ctx, s, t); }, this);
      this.drawPenaltyBadge(ctx, t);
    }
    this.drawGestures(ctx, t);
    this.drawParticles(ctx, dt);
    ctx.restore();
    ctx.restore();
    if (this.drawUnderLayer) this.drawUnderLayer(ctx, t, dt);
    if (this.drawOverlay) this.drawOverlay(ctx, t, dt);
  };

  Scene.prototype.drawClock = function (ctx) {
    var c = this.clockPos; if (!c) return;
    var now = new Date();
    ctx.save(); ctx.translate(c.x, c.y);
    ctx.beginPath(); ctx.arc(0, 0, c.r + 4, 0, TAU); ctx.fillStyle = '#6b4520'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, c.r, 0, TAU); ctx.fillStyle = '#f3e7cf'; ctx.fill();
    ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 1.5;
    for (var i = 0; i < 12; i++) { var a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(a) * c.r * 0.8, Math.sin(a) * c.r * 0.8); ctx.lineTo(Math.cos(a) * c.r * 0.92, Math.sin(a) * c.r * 0.92); ctx.stroke(); }
    var hA = ((now.getHours() % 12) + now.getMinutes() / 60) * TAU / 12 - Math.PI / 2, mA = now.getMinutes() * TAU / 60 - Math.PI / 2;
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hA) * c.r * 0.5, Math.sin(hA) * c.r * 0.5); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(mA) * c.r * 0.78, Math.sin(mA) * c.r * 0.78); ctx.stroke();
    ctx.restore();
  };

  // ---------- masa ----------
  Scene.prototype.ellipsePts = function (rx, rz, y, n, cx0, cz0) {
    var pts = [];
    for (var i = 0; i <= n; i++) { var a = i / n * TAU; pts.push(this.P((cx0 || 0) + Math.cos(a) * rx, y, (cz0 || 0) + Math.sin(a) * rz)); }
    return pts;
  };
  function poly(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.closePath(); }

  Scene.prototype.drawTable = function (ctx, t) {
    var N = 72, TH = 0.34;
    // zemin gölgesi
    var sh = this.ellipsePts(RX + 0.6, RZ + 0.5, -1.2, N);
    ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = '#000'; poly(ctx, sh); ctx.filter = 'blur(12px)'; ctx.fill(); ctx.restore();
    // ayak
    var leg0 = this.P(0, -0.3, 0), leg1 = this.P(0, -1.2, 0);
    ctx.fillStyle = '#2a170c'; ctx.fillRect(leg0.x - 22 * leg0.s / 60, leg0.y, 44 * leg0.s / 60, leg1.y - leg0.y);
    // yan bant (kalınlık): ön yarı
    var top = this.ellipsePts(RX, RZ, 0, N), bot = this.ellipsePts(RX, RZ, -TH, N);
    ctx.beginPath();
    for (var i = 0; i <= N / 2; i++) { var p = top[i]; if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
    for (var j = N / 2; j >= 0; j--) ctx.lineTo(bot[j].x, bot[j].y);
    ctx.closePath();
    var sg = ctx.createLinearGradient(this.P(-RX, 0, 0).x, 0, this.P(RX, 0, 0).x, 0);
    sg.addColorStop(0, '#3a1f0f'); sg.addColorStop(0.45, '#6e3d1c'); sg.addColorStop(1, '#2e180b');
    ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    // ahşap kenar
    poly(ctx, top);
    var wg = ctx.createLinearGradient(0, this.P(0, 0, -RZ).y, 0, this.P(0, 0, RZ).y);
    wg.addColorStop(0, '#5a3218'); wg.addColorStop(1, '#8a4f24');
    ctx.fillStyle = wg; ctx.fill();
    // ahşap damarı
    ctx.save(); poly(ctx, top); ctx.clip();
    ctx.strokeStyle = 'rgba(40,20,8,.25)'; ctx.lineWidth = 1;
    for (var k = 0; k < 10; k++) { var e = this.ellipsePts(RX - 0.05 - k * 0.025, RZ - 0.05 - k * 0.022, 0, 48); poly(ctx, e); ctx.stroke(); }
    ctx.restore();
    // keçe
    var fe = this.ellipsePts(RX - 0.34, RZ - 0.3, 0.001, N);
    poly(ctx, fe);
    var c0 = this.P(0.2, 0, -0.2);
    var fg = ctx.createRadialGradient(c0.x, c0.y, 10, c0.x, c0.y, (RX) * c0.s * 1.05);
    fg.addColorStop(0, '#2f8a5c'); fg.addColorStop(0.6, '#1f6b46'); fg.addColorStop(1, '#123f2a');
    ctx.fillStyle = fg; ctx.fill();
    if (this.noise) { ctx.fillStyle = this.noise; ctx.fill(); }
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
    // altın kakma
    poly(ctx, this.ellipsePts(RX - 0.18, RZ - 0.16, 0.001, N)); ctx.strokeStyle = 'rgba(225,180,74,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    // keçe üzerindeki yıldız rozet
    ctx.save(); ctx.globalAlpha = 0.12; ctx.strokeStyle = '#f3d27a'; ctx.lineWidth = 1.5;
    var sp = [];
    for (var q = 0; q <= 16; q++) { var aa = q * TAU / 16, r = q % 2 ? 1.05 : 1.6; sp.push(this.P(0.1 + Math.cos(aa) * r, 0.002, Math.sin(aa) * r * 0.95)); }
    poly(ctx, sp); ctx.stroke();
    poly(ctx, this.ellipsePts(1.9, 1.75, 0.002, 48, 0.1, 0)); ctx.stroke();
    ctx.restore();
    if (!this.view) return;
    if (!this.noRing) {
    // renk halkası ve yön okları
    var col = E.COLOR_INFO[this.view.color] ? E.COLOR_INFO[this.view.color].hex : '#fff';
    var pulse = this.colorPulse > 0 ? this.colorPulse : 0;
    ctx.save();
    poly(ctx, this.ellipsePts(1.35 + pulse * 0.8, 1.05 + pulse * 0.6, 0.003, 48, PILE.x, PILE.z));
    ctx.strokeStyle = col; ctx.globalAlpha = 0.55 + pulse * 0.4; ctx.lineWidth = 4 + pulse * 6; ctx.stroke();
    ctx.restore();
    if (this.colorPulse > 0) this.colorPulse = Math.max(0, this.colorPulse - 0.02);
    this.dirSpin += 0.004 * (this.view.dir || 1);
    ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.lineWidth = 3;
    for (var ar = 0; ar < 3; ar++) {
      var a0 = this.dirSpin + ar * TAU / 3, a1 = a0 + 1.2 * (this.view.dir > 0 ? 1 : -1);
      ctx.beginPath();
      for (var s = 0; s <= 12; s++) { var aa2 = lerp(a0, a1, s / 12); var pp = this.P(PILE.x - 0.25 + Math.cos(aa2) * 2.35, 0.003, PILE.z + Math.sin(aa2) * 1.6); if (s) ctx.lineTo(pp.x, pp.y); else ctx.moveTo(pp.x, pp.y); }
      ctx.stroke();
      var tip = this.P(PILE.x - 0.25 + Math.cos(a1) * 2.35, 0.003, PILE.z + Math.sin(a1) * 1.6);
      var pre = this.P(PILE.x - 0.25 + Math.cos(a1 - 0.12 * Math.sign(a1 - a0)) * 2.35, 0.003, PILE.z + Math.sin(a1 - 0.12 * Math.sign(a1 - a0)) * 1.6);
      var ang = Math.atan2(tip.y - pre.y, tip.x - pre.x);
      ctx.beginPath(); ctx.moveTo(tip.x + Math.cos(ang) * 8, tip.y + Math.sin(ang) * 8);
      ctx.lineTo(tip.x + Math.cos(ang + 2.5) * 9, tip.y + Math.sin(ang + 2.5) * 9);
      ctx.lineTo(tip.x + Math.cos(ang - 2.5) * 9, tip.y + Math.sin(ang - 2.5) * 9); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    }
    // sıra ışığı
    var v = this.view;
    if (v.phase !== 'over') {
      var actor = v.phase === 'penalty' && v.pending ? v.pending.target : v.turn;
      var seat = this.seats[actor];
      if (seat) {
        var gp = seat.local ? { x: 0, z: RZ - 0.55 } : { x: seat.pos.x + seat.dir[0] * 1.5, z: seat.pos.z + seat.dir[2] * 1.5 };
        var pul = 0.5 + 0.5 * Math.sin(t / 260);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        poly(ctx, this.ellipsePts(0.9 + pul * 0.1, 0.55, 0.004, 32, gp.x, gp.z));
        var gc = this.P(gp.x, 0, gp.z);
        var rg = ctx.createRadialGradient(gc.x, gc.y, 2, gc.x, gc.y, 0.95 * gc.s);
        rg.addColorStop(0, v.phase === 'penalty' ? 'rgba(255,80,60,.5)' : 'rgba(255,210,110,.45)'); rg.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = rg; ctx.fill();
        ctx.restore();
      }
    }
  };

  Scene.prototype.drawLamp = function (ctx, t) {
    var top = this.P(0.2, 4.2, -0.6);
    var W = this.W;
    // ışık havuzu
    var c = this.P(0.2, 0, -0.2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var rg = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, RX * c.s * 0.9);
    rg.addColorStop(0, 'rgba(255,190,110,.16)'); rg.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, this.W, this.H);
    ctx.restore();
  };

  // ---------- kart çizimi (perspektif yaklaşık afin) ----------
  Scene.prototype.cardCorners = function (pose, w, h) {
    var cy = Math.cos(pose.yaw || 0), syw = Math.sin(pose.yaw || 0);
    var cr = Math.cos(pose.roll || 0), sr = Math.sin(pose.roll || 0);
    var pt = pose.pitch || 0, cp = Math.cos(pt), sp = Math.sin(pt);
    var self = this;
    function corner(lx, lz) {
      // roll: kartın uzun ekseni etrafında (yerel z)
      var x1 = lx * cr, y1 = lx * sr, z1 = lz;
      // pitch: yerel x etrafında (kartı dikleştirir)
      var y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp;
      // yaw: y ekseni etrafında
      var x3 = x1 * cy + z2 * syw, z3 = -x1 * syw + z2 * cy;
      return self.P(pose.x + x3, (pose.y || 0) + y2, pose.z + z3);
    }
    return [corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(-w / 2, h / 2), corner(w / 2, h / 2)];
  };

  Scene.prototype.drawCard = function (ctx, card, pose, opts) {
    opts = opts || {};
    var sc = pose.scale || 1;
    var w = CARD_W * sc, h = CARD_H * sc;
    var c = this.cardCorners(pose, w, h);
    var ax = c[1].x - c[0].x, ay = c[1].y - c[0].y, bx = c[2].x - c[0].x, by = c[2].y - c[0].y;
    var crossz = ax * by - ay * bx;
    var showFace = card && crossz > 0 && !pose.faceDown;
    var img = C.get(showFace ? card : null);
    var iw = img.width, ih = img.height;
    var d = this.dpr;
    ctx.save();
    if (opts.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,' + (opts.shadow) + ')'; ctx.shadowBlur = 8 * d; ctx.shadowOffsetY = 3 * d;
    }
    if (opts.glow) { ctx.shadowColor = opts.glow; ctx.shadowBlur = 22 * d; ctx.shadowOffsetY = 0; }
    var m = ctx.getTransform();
    // mevcut dönüşüm (sarsıntı ofseti dahil) ile birleştir
    var a = ax / iw, b = ay / iw, cc = bx / ih, dd = by / ih, e = c[0].x, f = c[0].y;
    ctx.setTransform(m.a * a + m.c * b, m.b * a + m.d * b, m.a * cc + m.c * dd, m.b * cc + m.d * dd, m.a * e + m.c * f + m.e, m.b * e + m.d * f + m.f);
    if (crossz < 0 && !showFace) {
      // arkadan görünüyor: arka yüz aynalı olsa da simetrik
    }
    ctx.drawImage(img, 0, 0);
    ctx.restore();
    return c;
  };

  Scene.prototype.drawDeck = function (ctx, t) {
    var n = this.view ? this.view.drawCount : 60;
    var layers = Math.max(1, Math.min(9, Math.ceil(n / 9)));
    var top = null;
    for (var i = 0; i < layers; i++) {
      top = this.drawCard(ctx, null, { x: DECK.x + i * 0.004, y: i * 0.018, z: DECK.z - i * 0.003, yaw: DECK.yaw + (i % 2 ? 0.015 : -0.01) }, { shadow: i === 0 ? 0.5 : 0 });
    }
    if (top) {
      var minx = Math.min(top[0].x, top[1].x, top[2].x, top[3].x), maxx = Math.max(top[0].x, top[1].x, top[2].x, top[3].x);
      var miny = Math.min(top[0].y, top[1].y, top[2].y, top[3].y), maxy = Math.max(top[0].y, top[1].y, top[2].y, top[3].y);
      this.hitBoxes.push({ type: 'deck', x0: minx, y0: miny - 10, x1: maxx, y1: maxy + 10 });
      if (this.deckActive) {
        var pul = 0.5 + 0.5 * Math.sin(t / 220);
        ctx.save(); ctx.strokeStyle = 'rgba(255,214,120,' + (0.5 + pul * 0.5) + ')'; ctx.lineWidth = 3 + pul * 2;
        ctx.beginPath(); ctx.moveTo(top[0].x, top[0].y); ctx.lineTo(top[1].x, top[1].y); ctx.lineTo(top[3].x, top[3].y); ctx.lineTo(top[2].x, top[2].y); ctx.closePath(); ctx.stroke();
        ctx.restore();
        var lp = this.P(DECK.x, 0, DECK.z + CARD_H * 0.75);
        this.label(ctx, 'Çek', lp.x, lp.y + 4, '#ffd98a', 13);
      }
    }
  };

  Scene.prototype.label = function (ctx, txt, x, y, col, size) {
    ctx.save();
    ctx.font = '700 ' + (size || 13) + 'px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(txt).width + 16;
    rr(ctx, x - w / 2, y - 11, w, 22, 11); ctx.fillStyle = 'rgba(20,10,5,.75)'; ctx.fill();
    ctx.fillStyle = col || '#fff'; ctx.fillText(txt, x, y + 0.5);
    ctx.restore();
  };

  Scene.prototype.drawPile = function (ctx) {
    var n = this.pile.length;
    for (var i = 0; i < n; i++) {
      var it = this.pile[i];
      if (it.hidden) continue;
      this.drawCard(ctx, it.card, it.pose, { shadow: i === n - 1 ? 0.45 : 0.25 });
    }
  };

  Scene.prototype.drawBluff = function (ctx, t) {
    var b = this.bluff;
    if (b.hidden) return;
    var pul = 0.5 + 0.5 * Math.sin(t / 180);
    this.drawCard(ctx, b.card, b.pose, { glow: 'rgba(255,120,200,' + (0.5 + pul * 0.4) + ')' });
    if (this.view && this.view.phase === 'challenge') {
      var p = this.P(b.pose.x, 0.6, b.pose.z);
      ctx.save();
      ctx.font = '900 ' + Math.round(26 + pul * 6) + 'px Cinzel, Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = '#2a0f20'; ctx.strokeText('?', p.x, p.y);
      ctx.fillStyle = '#ff9ad5'; ctx.fillText('?', p.x, p.y);
      // geri sayım
      var tl = this.view.timeLeft, tt = this.view.timeTotal || 4200;
      if (tl != null) {
        var left = Math.max(0, tl - (performance.now() - this.timerStart)) / tt;
        ctx.beginPath(); ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.strokeStyle = '#ff9ad5'; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.restore();
    }
  };

  // ---------- çay bardakları ----------
  // ince belli çay bardağı: (0,0) dip, yukarı doğru gh yüksekliğinde
  function glassShape(ctx, k, gh, level, t, ph, steam) {
    var hw = 10 * k, mw = 6.5 * k, by = 0, ty = -gh, my = -gh / 2;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.95, by);
    ctx.quadraticCurveTo(-mw, my + gh * 0.15, -mw * 0.9, my);
    ctx.quadraticCurveTo(-mw * 0.9, ty + gh * 0.15, -hw * 1.1, ty);
    ctx.lineTo(hw * 1.1, ty);
    ctx.quadraticCurveTo(mw * 0.9, ty + gh * 0.15, mw * 0.9, my);
    ctx.quadraticCurveTo(mw, my + gh * 0.15, hw * 0.95, by);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
    ctx.save(); ctx.clip();
    if (level > 0.01) {
      var lvl = ty + gh * (0.16 + (1 - level) * 0.8);
      var tg = ctx.createLinearGradient(0, lvl, 0, by);
      tg.addColorStop(0, 'rgba(200,72,28,.92)'); tg.addColorStop(1, 'rgba(120,30,10,.95)');
      ctx.fillStyle = tg; ctx.fillRect(-hw * 1.3, lvl, hw * 2.6, by - lvl + 2);
    }
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-hw * 0.7, ty, hw * 0.22, gh);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, ty, hw * 1.1, 2.6 * k, 0, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke();
    if (steam && level > 0.05) {
      ctx.save(); ctx.globalAlpha = 0.22 * Math.min(1, level * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * k;
      for (var i = 0; i < 2; i++) {
        var p2 = t / 900 + ph + i * 1.7;
        ctx.beginPath();
        for (var j = 0; j < 10; j++) {
          var yy = ty - 4 * k - j * 4 * k, xx = (i - 0.5) * 6 * k + Math.sin(p2 + j * 0.6) * 4 * k;
          if (j) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  function saucer(ctx, x, y, k) {
    ctx.beginPath(); ctx.ellipse(x, y, 22 * k, 7 * k, 0, 0, TAU);
    ctx.fillStyle = '#f3efe6'; ctx.fill(); ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - 1 * k, 15 * k, 4.5 * k, 0, 0, TAU); ctx.strokeStyle = 'rgba(42,94,168,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  Scene.prototype.drawGlasses = function (ctx, t, dt) {
    var list = this.seats.slice().sort(function (a, b) { return a.glass.z - b.glass.z; });
    list.forEach(function (s) {
      var g = s.glass;
      if (g.jump > 0) g.jump = Math.max(0, g.jump - dt / 400);
      var hop = Math.sin(g.jump * Math.PI) * 0.18;
      var base = this.P(g.x, 0, g.z), topP = this.P(g.x, 0.42, g.z), b2 = this.P(g.x, hop, g.z);
      var k = base.s / 60, gh = base.y - topP.y;
      ctx.save();
      saucer(ctx, base.x, base.y, k);
      if (s.local) {
        this.hitBoxes.push({ type: 'myglass', x0: base.x - 30 * k, x1: base.x + 30 * k, y0: topP.y - 20 * k, y1: base.y + 10 * k });
        // yerel yudum: bardak kameraya doğru kalkar
        var sp = s.sip ? (t - s.sip.t0) / s.sip.dur : -1;
        if (sp >= 0 && sp < 1) {
          var u = sp < 0.35 ? easeInOut(sp / 0.35) : sp < 0.7 ? 1 : 1 - easeInOut((sp - 0.7) / 0.3);
          var up = this.P(g.x - 0.7, 1.75, g.z + 0.9);
          var x = lerp(b2.x, up.x, u), y = lerp(b2.y - 2 * k, up.y, u), kk = lerp(k, up.s / 60, u);
          ctx.translate(x, y); ctx.rotate(-u * 0.5 - (sp > 0.35 && sp < 0.7 ? Math.sin((sp - 0.35) / 0.35 * Math.PI) * 0.35 : 0));
          glassShape(ctx, kk, gh * kk / k, g.level, t, g.ph, false);
          ctx.restore();
          return;
        }
        if (g.level < 0.05) {
          var pul = 0.5 + 0.5 * Math.sin(t / 300);
          ctx.restore();
          this.label(ctx, 'Ocakçı, çay!', base.x, base.y + 22 * k + 6, 'rgba(255,214,120,' + (0.6 + pul * 0.4) + ')', 12);
          ctx.save();
        }
      } else if (s.sip && s.sip.holding) { ctx.restore(); return; }
      ctx.translate(b2.x, b2.y - 2 * k);
      glassShape(ctx, k, gh, g.level, t, g.ph, true);
      ctx.restore();
    }, this);
  };

  // ---------- avatar durumları ----------
  Scene.prototype.updateSeats = function (t) {
    var v = this.view;
    var actor = v.phase === 'penalty' && v.pending ? v.pending.target : v.turn;
    var focusSeat = this.seats[actor];
    this.seats.forEach(function (s) {
      if (t > s.nextBlink) { s.blinkUntil = t + 130; s.nextBlink = t + 2200 + Math.random() * 3500; }
      if (s.exprUntil && t > s.exprUntil) { s.expr = 'normal'; s.exprUntil = 0; }
      // bakış yönü
      var target = s.lookAt || (focusSeat && focusSeat !== s ? focusSeat : null);
      var lx = 0;
      if (target) {
        var tp = target.local ? { x: 0 } : target.pos;
        lx = Math.max(-1, Math.min(1, (tp.x - s.pos.x) / 4));
      } else lx = Math.sin(t / 2100 + s.phase) * 0.3;
      s.look = lerp(s.look, lx, 0.08);
    });
  };

  // ---------- kaş-göz hareketleri (hedefli) ----------
  var GESTURES = [
    { id: 'wink', ico: '😉', label: 'Göz kırp' },
    { id: 'brow', ico: '🤨', label: 'Kaş kaldır' },
    { id: 'frown', ico: '😠', label: 'Kaş çat' },
    { id: 'roll', ico: '🙄', label: 'Göz devir' },
    { id: 'look', ico: '👀', label: 'Gözle işaret et' },
    { id: 'shh', ico: '🤫', label: 'Şşş!' },
    { id: 'yes', ico: '👍', label: 'Evet (başla onayla)' },
    { id: 'no', ico: '🙅', label: 'Hayır (başını salla)' },
    { id: 'nose', ico: '👃', label: 'Burnunu kaşı (gizli işaret)' }
  ];
  KH.Gestures = GESTURES;
  Scene.prototype.gesture = function (pid, g, targetPid) {
    var s = this.seatByPid[pid]; if (!s) return;
    var tgt = targetPid ? this.seatByPid[targetPid] : null;
    var info = GESTURES.filter(function (x) { return x.id === g; })[0]; if (!info) return;
    s.gest = { g: g, t0: this.time, dur: g === 'roll' || g === 'nose' || g === 'shh' ? 2000 : 1700, target: tgt, ico: info.ico };
    if (tgt) { s.lookAt = tgt; var self = this; clearTimeout(s._gl); s._gl = setTimeout(function () { s.lookAt = null; }, 2100); }
  };
  // baş üstünde küçük işaret + hedefe kesik ok
  Scene.prototype.drawGestures = function (ctx, t) {
    var self = this, W = this.W, H = this.H;
    var headOf = function (s) {
      if (!s) return null;
      if (s.local) return { x: W / 2, y: H - (self.localUiH || 230) - 18 };
      if (!s.screen) return null;
      return { x: s.screen.x + 34 * s.screen.k, y: s.screen.y + (A.HEAD_Y - 52) * s.screen.k };
    };
    this.seats.forEach(function (s) {
      var gs = s.gest; if (!gs) return;
      var gp = (t - gs.t0) / gs.dur; if (gp > 1) { if (s.local) s.gest = null; return; }
      var a = Math.min(1, gp * 6, (1 - gp) * 5);
      var p = headOf(s), q = headOf(gs.target);
      if (!p) return;
      ctx.save(); ctx.globalAlpha = a;
      if (q) {
        ctx.strokeStyle = 'rgba(255,217,138,.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.lineDashOffset = -t / 40;
        var mx = (p.x + q.x) / 2, my = Math.min(p.y, q.y) - 40;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(mx, my, q.x, q.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,217,138,.8)'; ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, TAU); ctx.fill();
      }
      var r = 15;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fillStyle = 'rgba(20,10,5,.85)'; ctx.fill();
      ctx.strokeStyle = '#e1b44a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '17px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(gs.ico, p.x, p.y + 1);
      if (s.local) { ctx.font = '700 11px Inter, sans-serif'; ctx.fillStyle = '#f6ead2'; ctx.fillText('Sen' + (gs.target ? ' → ' + gs.target.name.split(' ')[0] : ''), p.x, p.y + 26); }
      ctx.restore();
    });
  };

  Scene.prototype.setExpr = function (seat, expr, ms) { if (!seat) return; seat.expr = expr; seat.exprUntil = this.time + (ms || 1800); };

  Scene.prototype.avatarScale = function (seat) {
    var nk = this.neckWorld(seat);
    var p = this.P(nk.x, nk.y, nk.z);
    return { p: p, k: p.s * K_AV };
  };

  Scene.prototype.drawAvatarBody = function (ctx, s, t) {
    var sc = this.avatarScale(s);
    sc.p.y += (s.bob || 0) * sc.k;
    var breath = Math.sin(t / 700 + s.phase) * 1.2;
    var flinch = s.flinch > 0 ? Math.sin(s.flinch * 20) * s.flinch * 6 : 0;
    if (s.flinch > 0) s.flinch = Math.max(0, s.flinch - 0.03);
    var cut = this.P(s.pos.x, 0.05, s.pos.z).y;   // masa hizası
    var k = sc.k, d = this.dpr;
    // tampon tuval (yerel kutu: x -150..150, y -280..230)
    var bw = Math.ceil(300 * k * d), bh = Math.ceil(510 * k * d);
    if (!s.buf || s.buf.width !== bw || s.buf.height !== bh) { s.buf = document.createElement('canvas'); s.buf.width = bw; s.buf.height = bh; }
    var b = s.buf.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, bw, bh);
    b.setTransform(k * d, 0, 0, k * d, 150 * k * d, 280 * k * d);
    var tilt = s.look * 0.08;
    var hx = s.look * 6, hy = breath * 0.6;
    // masanın altında ayak oynatan: gövde kıpırdar, baş öne düşer
    if (s.footJig > 0.02) { hx += Math.sin(t / 55 + s.phase) * s.footJig * 4; tilt += Math.sin(t / 85) * s.footJig * 0.035; }
    if (s.footReach > 0.05) { hy += s.footReach * 5; tilt += Math.sin(t / 2300 + s.phase) * 0.03 * s.footReach; }
    // kaş-göz hareketi
    var gs = s.gest, gp = 0, gname = null;
    if (gs) {
      gp = (t - gs.t0) / gs.dur;
      if (gp > 1) { s.gest = null; gs = null; }
      else {
        gname = gs.g;
        var osc = Math.sin(gp * Math.PI * 7) * Math.sin(gp * Math.PI);
        if (gname === 'yes') hy += osc * 7;
        if (gname === 'no') { hx += osc * 8; tilt += osc * 0.05; }
        if (gname === 'look') { tilt += (s.look > 0 ? 1 : -1) * 0.1 * Math.sin(Math.min(1, gp * 2) * Math.PI); }
        if (gname === 'brow' || gname === 'brow1') hy -= 2 * Math.sin(gp * Math.PI);
      }
    }
    var v = this.view;
    var actor = v.phase === 'penalty' && v.pending ? v.pending.target : v.turn;
    this.drawChair(b, s);
    var connected = v.players[s.idx] && v.players[s.idx].connected !== false;
    A.drawBack(b, s.avatar, { hx: hx, hy: hy, tilt: tilt });
    A.drawTorso(b, s.avatar, { breath: breath * 0.4 });
    A.drawHead(b, s.avatar, { hx: hx, hy: hy, tilt: tilt, expr: s.expr, blink: t < s.blinkUntil && gname !== 'wink', lookX: s.look, lookY: s.lookDown ? 0.95 : 0.35, gest: gname, gp: gp });
    // masa hizasının altını yumuşakça sönümle
    var cutLocal = (cut - sc.p.y) / k;
    b.globalCompositeOperation = 'destination-out';
    var g = b.createLinearGradient(0, cutLocal - 55, 0, cutLocal + 10);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    b.fillStyle = g; b.fillRect(-150, cutLocal - 55, 300, 600);
    b.globalCompositeOperation = 'source-atop';
    var g2 = b.createLinearGradient(0, cutLocal - 90, 0, cutLocal);
    g2.addColorStop(0, 'rgba(10,5,2,0)'); g2.addColorStop(1, 'rgba(10,5,2,.55)');
    b.fillStyle = g2; b.fillRect(-150, cutLocal - 90, 300, 200);
    b.globalCompositeOperation = 'source-over';
    // sıra parıltısı / hedef parıltısı
    var x0 = sc.p.x + flinch - 150 * k, y0 = sc.p.y - 280 * k;
    if (s.idx === actor && v.phase !== 'over') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var rg = ctx.createRadialGradient(sc.p.x, sc.p.y - 60 * k, 20 * k, sc.p.x, sc.p.y - 60 * k, 190 * k);
      rg.addColorStop(0, v.phase === 'penalty' ? 'rgba(255,90,60,.35)' : 'rgba(255,200,100,.3)'); rg.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sc.p.x, sc.p.y - 60 * k, 190 * k, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (this.targeting && this.targeting.indexOf(s.pid) >= 0) {
      var pul = 0.5 + 0.5 * Math.sin(t / 160);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var rg2 = ctx.createRadialGradient(sc.p.x, sc.p.y - 50 * k, 20 * k, sc.p.x, sc.p.y - 50 * k, 210 * k);
      rg2.addColorStop(0, 'rgba(255,60,60,' + (0.3 + pul * 0.3) + ')'); rg2.addColorStop(1, 'rgba(255,60,60,0)');
      ctx.fillStyle = rg2; ctx.beginPath(); ctx.arc(sc.p.x, sc.p.y - 50 * k, 210 * k, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.save();
    if (!connected) ctx.globalAlpha = 0.5;
    ctx.drawImage(s.buf, x0, y0, 300 * k, 510 * k);
    ctx.restore();
    var top = sc.p.y + (A.HEAD_Y - 70) * k;
    this.hitBoxes.push({ type: 'player', pid: s.pid, x0: sc.p.x - 80 * k, x1: sc.p.x + 80 * k, y0: top, y1: cut + 20 });
    s.screen = { x: sc.p.x, y: sc.p.y, k: k, top: top };
  };

  Scene.prototype.drawChair = function (ctx, s) {
    // kahvehane sandalyesi (kollara kadar görünen arkalık)
    ctx.save();
    ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 3;
    ctx.fillStyle = '#5a3418';
    [-1, 1].forEach(function (k) {
      ctx.beginPath(); rr(ctx, k * 70 - 7, -8, 14, 220, 6); ctx.fill(); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(-76, 4); ctx.quadraticCurveTo(0, -26, 76, 4); ctx.lineTo(76, 18); ctx.quadraticCurveTo(0, -12, -76, 18); ctx.closePath();
    ctx.fillStyle = '#6b3e1c'; ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  Scene.prototype.handPos = function (s, side, t) {
    var idle = this.idleHand(s, side);
    var r = s.reach;
    if (r && side === 1) {
      var e = (t - r.t0) / r.dur;
      if (e >= 1) { s.reach = null; if (r.done) r.done(); }
      else {
        var k = e < 0.5 ? easeOut(e * 2) : 1 - easeInOut((e - 0.5) * 2);
        if (r.type === 'slam') {
          // yukarı kalk, sonra hızla masaya vur
          var up = { x: idle.x, y: 1.3, z: idle.z + 0.1 };
          var hit = { x: idle.x - 0.1, y: 0.02, z: idle.z + s.dir[2] * 0.4 };
          if (e < 0.45) { var u = easeOut(e / 0.45); return { x: lerp(idle.x, up.x, u), y: lerp(idle.y, up.y, u), z: lerp(idle.z, up.z, u), open: true }; }
          if (e < 0.6) { var u2 = easeInOut((e - 0.45) / 0.15); return { x: lerp(up.x, hit.x, u2), y: lerp(up.y, hit.y, u2), z: lerp(up.z, hit.z, u2), open: true }; }
          var u3 = easeInOut((e - 0.6) / 0.4); return { x: lerp(hit.x, idle.x, u3), y: lerp(hit.y, idle.y, u3), z: lerp(hit.z, idle.z, u3), open: true };
        }
        var tg = r.to;
        var vx = tg.x - idle.x, vy = tg.y - idle.y, vz = tg.z - idle.z, vl = Math.sqrt(vx * vx + vy * vy + vz * vz);
        var maxL = 1.45;
        if (vl > maxL) tg = { x: idle.x + vx / vl * maxL, y: idle.y + vy / vl * maxL, z: idle.z + vz / vl * maxL };
        return { x: lerp(idle.x, tg.x, k), y: lerp(idle.y, tg.y, k) + Math.sin(k * Math.PI) * 0.4, z: lerp(idle.z, tg.z, k), open: k > 0.6 };
      }
    }
    if (s.sip && side === -1 && !s.local) {
      var sp = (t - s.sip.t0) / s.sip.dur;
      if (sp >= 1) { s.sip.holding = false; s.sip = null; }
      else {
        var gw = { x: s.glass.x, y: 0.12, z: s.glass.z };
        var mouth = { x: s.pos.x + s.dir[0] * 0.25 - 0.05, y: 1.6, z: s.pos.z + s.dir[2] * 0.25 + 0.2 };
        var L = function (a, b, u) { return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) }; };
        s.sip.holding = sp > 0.22 && sp < 0.88;
        if (sp > 0.45 && !s.sip.drank) { s.sip.drank = true; s.glass.level = Math.max(0, s.glass.level - 0.25); s.blinkUntil = t + 650; S.slurp(); }
        if (sp < 0.22) return L(idle, gw, easeInOut(sp / 0.22));
        if (sp < 0.45) return L(gw, mouth, easeInOut((sp - 0.22) / 0.23));
        if (sp < 0.65) { var m = L(mouth, mouth, 0); m.tilt = 1; return m; }
        if (sp < 0.88) return L(mouth, gw, easeInOut((sp - 0.65) / 0.23));
        return L(gw, idle, easeInOut((sp - 0.88) / 0.12));
      }
    }
    var sway = Math.sin(this.time / 800 + s.phase + side) * 0.02;
    return { x: idle.x, y: idle.y + sway, z: idle.z };
  };

  Scene.prototype.drawAvatarFront = function (ctx, s, t) {
    var sc = this.avatarScale(s);
    sc.p.y += (s.bob || 0) * sc.k;
    var k = sc.k;
    var sh = A.shoulders(s.avatar);
    var breath = Math.sin(t / 700 + s.phase) * 1.2 * 0.4;
    var hands = [-1, 1].map(function (side) { return this.handPos(s, side, t); }, this);
    var hp = hands.map(function (h) { return this.P(h.x, h.y, h.z); }, this);
    var reaching = !!s.reach;
    var sipping = !!(s.sip && s.sip.holding);
    // 1) kollar (elde tutulanın ARKASINDA kalır)
    var arms = [-1, 1].map(function (side, i) {
      var shp = side < 0 ? sh.l : sh.r;
      var sx = sc.p.x + shp.x * k, sy = sc.p.y + (shp.y + breath) * k;
      var hx = hp[i].x, hy = hp[i].y;
      var l1 = 64 * k, l2 = 60 * k;
      var e1 = A.solveElbow(sx, sy, hx, hy, l1, l2, 1), e2 = A.solveElbow(sx, sy, hx, hy, l1, l2, -1);
      var score = function (e) { return (e.x - sc.p.x) * side * 1 + (e.y - sy) * 0.6; };
      var el = score(e1) > score(e2) ? e1 : e2;
      return { sx: sx, sy: sy, el: el, hx: hx, hy: hy, side: side, i: i };
    });
    // uzanan kol masanın üstündeki nesnelerin önünde olmalı; dinlenen kollar yelpazenin arkasında
    arms.forEach(function (a) { if (!(reaching && a.side > 0)) A.drawArm(ctx, s.avatar, a.sx, a.sy, a.el.x, a.el.y, a.hx, a.hy, k); });
    // 2) elde tutulan (kart yelpazesi / ıstaka)
    this.drawHeld(ctx, s, t, hp, hands, { reaching: reaching, sipping: sipping });
    arms.forEach(function (a) { if (reaching && a.side > 0) A.drawArm(ctx, s.avatar, a.sx, a.sy, a.el.x, a.el.y, a.hx, a.hy, k); });
    // 3) bardak ve eller en önde
    var self = this;
    arms.forEach(function (a) {
      var ang = Math.atan2(a.hy - a.el.y, a.hx - a.el.x) - Math.PI / 2;
      if (a.side < 0 && sipping) {
        var gk = self.P(hands[0].x, hands[0].y, hands[0].z).s / 60;
        var mouthPhase = hands[0].tilt ? 1 : 0;
        ctx.save(); ctx.translate(a.hx + 4 * gk, a.hy + 10 * gk); ctx.rotate(-0.15 - mouthPhase * 0.9);
        glassShape(ctx, gk, 22 * gk, s.glass.level, t, s.glass.ph, false);
        ctx.restore();
      }
      A.drawHand(ctx, s.avatar, a.hx, a.hy, ang, k * 1.05, { prop: a.side < 0 && !reaching && !sipping, open: hands[a.i].open, swing: Math.sin(t / 500) });
    });
  };

  Scene.prototype.drawHeld = function (ctx, s, t, hp, hands, st) {
    var fw = this.fanWorld(s);
    var fan = this.P(fw.x, fw.y, fw.z);
    var shown = Math.min(Math.max(0, s.count || 0), 11);
    var cw = 0.5 * fan.s, ch = cw * 1.5;
    var backImg = C.get(null);
    var reaching = st.reaching, sipping = st.sipping;
    var fanX = sipping && !reaching ? hp[1].x - cw * 0.25 : reaching ? hp[0].x + cw * 0.25 : (hp[0].x + hp[1].x) / 2;
    var fanY = sipping && !reaching ? hp[1].y - 2 : reaching ? hp[0].y - 2 : (hp[0].y + hp[1].y) / 2 - ch * 0.05;
    var spread = Math.min(1.25, 0.11 * shown);
    ctx.save();
    for (var i = 0; i < shown; i++) {
      var a = shown > 1 ? -spread / 2 + spread * i / (shown - 1) : 0;
      ctx.save(); ctx.translate(fanX, fanY); ctx.rotate(a + (reaching ? -0.25 : 0));
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 4;
      ctx.drawImage(backImg, -cw / 2, -ch * 0.92, cw, ch);
      ctx.restore();
    }
    ctx.restore();
  };


  // ---------- isim plakası & balonlar ----------
  Scene.prototype.drawPlate = function (ctx, s, t) {
    if (!s.screen) return;
    var v = this.view, p = v.players[s.idx];
    var x = s.screen.x, y = s.screen.top - 6;
    var actor = v.phase === 'penalty' && v.pending ? v.pending.target : v.turn;
    var isTurn = s.idx === actor && v.phase !== 'over';
    ctx.save();
    var small = this.W < 640;
    ctx.font = '700 ' + (small ? 11 : 13) + 'px Inter, system-ui, sans-serif';
    var maxC = small ? 9 : 16;
    var name = s.name.length > maxC ? s.name.slice(0, maxC - 1) + '…' : s.name;
    var tw = ctx.measureText(name).width;
    var w = tw + (small ? 40 : 54), h = small ? 22 : 26;
    rr(ctx, x - w / 2, y - h, w, h, 13);
    ctx.fillStyle = isTurn ? 'rgba(70,40,10,.92)' : 'rgba(22,12,8,.82)'; ctx.fill();
    ctx.lineWidth = isTurn ? 2 : 1; ctx.strokeStyle = isTurn ? '#ffcf6e' : 'rgba(225,180,74,.35)'; ctx.stroke();
    ctx.fillStyle = p && p.connected === false ? '#999' : '#f6e7c8'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(name, x - w / 2 + (small ? 8 : 12), y - h / 2 + 0.5);
    // kart sayısı rozeti
    var bx = x + w / 2 - (small ? 15 : 20);
    ctx.beginPath(); ctx.arc(bx, y - h / 2, small ? 8 : 10, 0, TAU);
    ctx.fillStyle = s.count <= 2 ? '#d64236' : '#e1b44a'; ctx.fill();
    ctx.fillStyle = '#1b0f08'; ctx.textAlign = 'center'; ctx.font = '800 12px Inter, system-ui, sans-serif';
    ctx.fillText(String(s.count), bx, y - h / 2 + 0.5);
    // süre çubuğu
    if (isTurn && v.timeLeft != null && v.timeTotal) {
      var left = Math.max(0, v.timeLeft - (performance.now() - this.timerStart)) / v.timeTotal;
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(x - w / 2 + 10, y - 3, w - 20, 3);
      ctx.fillStyle = left < 0.25 ? '#ff6b5a' : '#ffcf6e'; ctx.fillRect(x - w / 2 + 10, y - 3, (w - 20) * left, 3);
    }
    // durum ikonları
    var icons = [];
    if (p && p.called) icons.push(['✊', '#ffcf6e']);
    if (v.vulnerable === s.idx) icons.push(['!', '#ff6b5a']);
    if (p && p.connected === false) icons.push(['⚡', '#aaa']);
    if (p && p.opened) icons.push([p.openType === 'cift' ? 'Ç' : 'A', '#7ee0a0']);
    if (p && p.smoking) icons.push(['💨', '#cfcfcf']);
    if (p && p.guarding) icons.push(['🛡', '#8fd0ff']);
    if (p && p.peeking) icons.push(['👀', '#ffd98a']);
    if (p && p.inFoot) icons.push(['🦶', '#ff8fcf']);
    if (p && p.out) icons.push(['✖', '#ff6b5a']);
    if (p && p.pend) { if (p.pend.titrek) icons.push(['🫨', '#ffd98a']); if (p.pend.duman) icons.push(['💨', '#cfcfcf']); if (p.pend.tekel) icons.push(['🫳', '#ffd98a']); if (p.pend.plus) icons.push(['+' + p.pend.plus, '#ff9a7a']); }
    // şüphe barı
    if (p && p.suspicion != null) {
      var sv = Math.max(0, Math.min(100, p.suspicion)) / 100;
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - w / 2 + 10, y + 3, w - 20, 4);
      ctx.fillStyle = sv >= 0.7 ? '#ff4d3a' : sv >= 0.4 ? '#ffb347' : '#7ee0a0';
      ctx.fillRect(x - w / 2 + 10, y + 3, (w - 20) * sv, 4);
      if (sv >= 0.7) { ctx.font = '800 10px Inter, system-ui, sans-serif'; ctx.fillStyle = '#ff8a7a'; ctx.textAlign = 'center'; ctx.fillText('ŞÜPHELİ', x, y + 15); ctx.textAlign = 'left'; }
    }
    if (v.kind === 'okey' && v.rules && v.rules.esli && v.me >= 0 && p && p.team === v.players[v.me].team) icons.push(['♥', '#ff8fb0']);
    icons.forEach(function (ic, i) {
      var ix = x - w / 2 - 14 - i * 24, iy = y - h / 2;
      ctx.beginPath(); ctx.arc(ix, iy, 11, 0, TAU); ctx.fillStyle = 'rgba(22,12,8,.85)'; ctx.fill();
      ctx.strokeStyle = ic[1]; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = ic[1]; ctx.font = '800 12px Inter, system-ui, sans-serif'; ctx.fillText(ic[0], ix, iy + 0.5);
    });
    ctx.restore();
  };

  Scene.prototype.say = function (pid, text, ms, tone) {
    var s = this.seatByPid[pid];
    if (!s) return;
    s.bubble = { text: text, until: this.time + (ms || 1800), t0: this.time, tone: tone || 'normal' };
  };

  Scene.prototype.drawBubble = function (ctx, s, t) {
    var b = s.bubble;
    if (!b) return;
    if (t > b.until) { s.bubble = null; return; }
    var x, y;
    if (s.local) { x = this.W / 2 - 120; y = this.H - this.localUiH - 30; }
    else { if (!s.screen) return; x = s.screen.x + 40 * (s.screen.k / 0.6); y = s.screen.top - 40; }
    var age = (t - b.t0) / 220, sc = easeOutBack(Math.min(1, age));
    var fade = Math.min(1, (b.until - t) / 250);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.font = '800 15px Inter, system-ui, sans-serif';
    var w = Math.max(60, ctx.measureText(b.text).width + 26), h = 34;
    var bgc = b.tone === 'bad' ? '#ffd8cf' : b.tone === 'good' ? '#fff1c2' : b.tone === 'pink' ? '#ffd6ef' : '#fbf4e6';
    rr(ctx, -w / 2, -h, w, h, 14);
    ctx.fillStyle = bgc; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a1b14'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -1); ctx.lineTo(-18, 12); ctx.lineTo(2, -1); ctx.closePath(); ctx.fillStyle = bgc; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-18, 12); ctx.lineTo(2, 0); ctx.stroke();
    ctx.fillStyle = '#2a1b14'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.text, 0, -h / 2 + 1);
    ctx.restore();
  };

  Scene.prototype.drawPenaltyBadge = function (ctx, t) {
    var v = this.view;
    if (v.phase !== 'penalty' || !v.pending) return;
    var s = this.seats[v.pending.target];
    if (!s) return;
    var x, y;
    if (s.local) { x = this.W / 2 + 190; y = this.H - this.localUiH - 50; }
    else if (s.screen) { x = s.screen.x - 60 * (s.screen.k / 0.6); y = s.screen.top - 50; }
    else return;
    var pul = 1 + Math.sin(t / 140) * 0.08;
    ctx.save(); ctx.translate(x, y); ctx.scale(pul, pul);
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU);
    var g = ctx.createRadialGradient(-6, -6, 2, 0, 0, 24); g.addColorStop(0, '#ff8a6a'); g.addColorStop(1, '#b3261b');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd98a'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 17px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('+' + v.pending.amount, 0, 1);
    ctx.restore();
  };

  // ---------- uçan kartlar ----------
  Scene.prototype.fly = function (o) {
    var self = this;
    return new Promise(function (res) {
      o.t0 = self.time + (o.delay || 0) / self.speed;
      o.dur = (o.dur || 450) / self.speed;
      o.res = res;
      self.flying.push(o);
    });
  };

  Scene.prototype.drawFlying = function (ctx, t) {
    var keep = [];
    for (var i = 0; i < this.flying.length; i++) {
      var f = this.flying[i];
      var e = (t - f.t0) / f.dur;
      if (e < 0) { keep.push(f); continue; }
      var k = easeInOut(Math.min(1, e));
      var a = f.from, b = f.to;
      var pose = {
        x: lerp(a.x, b.x, k), y: lerp(a.y || 0, b.y || 0, k) + Math.sin(k * Math.PI) * (f.arc == null ? 0.9 : f.arc), z: lerp(a.z, b.z, k),
        yaw: lerp(a.yaw || 0, b.yaw || 0, k) + (f.spin || 0) * Math.sin(k * Math.PI),
        roll: lerp(a.roll || 0, b.roll || 0, k), pitch: lerp(a.pitch || 0, b.pitch || 0, k), scale: lerp(a.scale || 1, b.scale || 1, k),
        faceDown: f.faceDown
      };
      // masadaki gölge
      var hgt = pose.y;
      if (hgt > 0.02 && hgt < 3) {
        ctx.save(); ctx.globalAlpha = Math.max(0, 0.35 - hgt * 0.1);
        var sp = this.P(pose.x, 0.002, pose.z);
        ctx.beginPath(); ctx.ellipse(sp.x, sp.y, CARD_W * 0.55 * sp.s * (pose.scale || 1), CARD_H * 0.28 * sp.s * (pose.scale || 1), 0, 0, TAU);
        ctx.fillStyle = '#000'; ctx.filter = 'blur(4px)'; ctx.fill(); ctx.restore();
      }
      this.drawCard(ctx, f.card, pose, {});
      if (e >= 1) { if (f.res) f.res(); continue; }
      keep.push(f);
    }
    this.flying = keep;
  };

  Scene.prototype.tokenFly = function (fromPt, toPt, text, color) {
    var self = this;
    return new Promise(function (res) {
      self.tokens.push({ from: fromPt, to: toPt, text: text, color: color || '#d63a2a', t0: self.time, dur: 520 / self.speed, res: res });
    });
  };

  Scene.prototype.drawTokens = function (ctx, t) {
    var keep = [];
    this.tokens.forEach(function (o) {
      var e = (t - o.t0) / o.dur, k = easeInOut(e);
      var x = lerp(o.from.x, o.to.x, k), y = lerp(o.from.y, o.to.y, k) - Math.sin(k * Math.PI) * 80;
      ctx.save(); ctx.translate(x, y); ctx.rotate(k * 6);
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU);
      ctx.fillStyle = o.color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd98a'; ctx.stroke();
      ctx.rotate(-k * 6);
      ctx.fillStyle = '#fff'; ctx.font = '900 15px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.text, 0, 1);
      ctx.restore();
      if (e >= 1) o.res(); else keep.push(o);
    });
    this.tokens = keep;
  };

  // ---------- parçacıklar ----------
  Scene.prototype.burst = function (x, y, n, colors, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = (0.5 + Math.random()) * (power || 6);
      this.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (power || 6) * 0.6, life: 1, col: colors[i % colors.length], r: 3 + Math.random() * 4, rot: Math.random() * 6 });
    }
  };
  Scene.prototype.drawParticles = function (ctx, dt) {
    var keep = [];
    this.particles.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.vx *= 0.99; p.life -= dt / 1600; p.rot += 0.2;
      if (p.life <= 0) return;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 1.5); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
      ctx.restore();
      keep.push(p);
    });
    this.particles = keep;
  };

  // ---------- etkileşim ----------
  Scene.prototype.hitTest = function (x, y) {
    var uh = this.underHits || [];
    for (var u = uh.length - 1; u >= 0; u--) { var q = uh[u]; if (x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) return q; }
    y += this.camShift || 0;
    for (var i = this.hitBoxes.length - 1; i >= 0; i--) {
      var h = this.hitBoxes[i];
      if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h;
    }
    return null;
  };

  Scene.prototype.seatScreenPoint = function (pid) {
    var s = this.seatByPid[pid];
    if (!s) return { x: this.W / 2, y: this.H / 2 };
    if (s.local) return { x: this.W / 2, y: this.H - this.localUiH * 0.5 };
    if (s.screen) return { x: s.screen.x, y: s.screen.y - 20 };
    var p = this.P(s.pos.x, 1, s.pos.z); return { x: p.x, y: p.y };
  };

  Scene.prototype.reachTo = function (seat, to, dur) {
    var self = this;
    if (!seat || seat.local) return Promise.resolve();
    return new Promise(function (res) { seat.reach = { type: 'reach', to: to, t0: self.time, dur: (dur || 520) / self.speed, done: res }; });
  };

  Scene.prototype.slam = function (seat) {
    var self = this;
    if (!seat) return Promise.resolve();
    if (seat.local) {
      setTimeout(function () { self.shakeT = 300; S.knock(); self.seats.forEach(function (s) { s.glass.jump = 1; }); }, 120);
      return sleep(500);
    }
    return new Promise(function (res) {
      seat.reach = { type: 'slam', t0: self.time, dur: 650 / self.speed, done: res };
      setTimeout(function () {
        self.shakeT = 300; S.knock();
        self.seats.forEach(function (s) { s.glass.jump = 1; });
        var hp = self.P(seat.pos.x + seat.dir[0] * 1.45, 0.02, seat.pos.z + seat.dir[2] * 1.45);
        self.burst(hp.x, hp.y, 10, ['#d9b07a', '#f3e7cf'], 3);
      }, 0.55 * 650 / self.speed);
    });
  };

  // ---------- olay animasyonları ----------
  Scene.prototype.prepare = function (view) {
    var needLayout = !this.view || this.view.players.length !== view.players.length || this.view.me !== view.me ||
      view.players.some(function (p, i) { return !this.view.players[i] || this.view.players[i].id !== p.id; }, this);
    if (needLayout) { this.view = view; this.layout(view); }
  };

  // Süren animasyonları bırak (arka plandaki sekme): sahne bir sonraki sync ile doğru duruma gelir
  Scene.prototype.abort = function () {
    this.epoch = (this.epoch || 0) + 1;
    this.flying = []; this.tokens = [];
    this.seats.forEach(function (s) { s.reach = null; });
    this.hiddenDiscard = null; this.hiddenMeldTiles = null;
  };
  Scene.prototype.runEvents = function (events, newView) {
    var self = this, ep = this.epoch;
    this.prepare(newView);
    var chain = Promise.resolve();
    events.forEach(function (e) { chain = chain.then(function () { return self.epoch === ep ? self.runEvent(e, newView) : null; }); });
    return chain;
  };

  function handPose(scene, seat) {
    var h = scene.seatHandWorld(seat);
    return { x: h.x, y: h.y, z: h.z, yaw: 0, roll: Math.PI, pitch: seat.local ? -1.1 : -0.9, scale: seat.local ? 1.15 : 0.6 };
  }

  Scene.prototype.runEvent = function (e, nv) {
    var self = this, seat = this.seatByPid[e.pid];
    var name = function (pid) { var s = self.seatByPid[pid]; return s ? s.name : ''; };
    switch (e.t) {
      case 'deal': {
        // kartları dağıt
        var n = this.seats.length, hs = e.handSize || 7;
        this.seats.forEach(function (s) { s.count = 0; });
        this.pile = [];
        var ps = [];
        var order = this.seats.slice().sort(function (a, b) { return a.idx - b.idx; });
        for (var r = 0; r < hs; r++) {
          order.forEach(function (s, i) {
            var delay = (r * n + i) * 55;
            var from = { x: DECK.x, y: 0.15, z: DECK.z, yaw: DECK.yaw, roll: Math.PI };
            ps.push(self.fly({ card: null, faceDown: true, from: from, to: handPose(self, s), dur: 320, delay: delay, arc: 0.6 }).then(function () { s.count++; if (Math.random() < 0.35) S.draw(); }));
          });
        }
        return Promise.all(ps).then(function () {
          var top = nv.pile[nv.pile.length - 1];
          if (!top) return;
          var to = self.pileSlot(top);
          return self.fly({ card: top, from: { x: DECK.x, y: 0.15, z: DECK.z, yaw: DECK.yaw, roll: Math.PI }, to: to, dur: 480, arc: 0.7 }).then(function () {
            self.pile = [{ card: top, pose: to }]; S.card(); self.colorPulse = 1;
          });
        });
      }
      case 'play': {
        var cards = e.cards || [];
        var ps2 = [];
        var start = seat && seat.local ? null : (seat ? this.reachTo(seat, { x: PILE.x, y: 0.4, z: PILE.z }, 560) : null);
        cards.forEach(function (c, i) {
          var from;
          if (seat && seat.local) {
            var rect = self.getLocalCardRect(c.id);
            var wp = rect ? self.unproject(rect.x + rect.w / 2, rect.y + rect.h * 0.4, 1.4) : self.localHandWorld();
            from = { x: wp.x, y: wp.y, z: wp.z, yaw: 0, roll: 0, pitch: -1.15, scale: 1.2 };
          } else {
            var hp = seat ? self.fanWorld(seat) : { x: 0, y: 1, z: -3 };
            from = { x: hp.x, y: hp.y + 0.3, z: hp.z, yaw: 0, roll: Math.PI, pitch: -0.9, scale: 0.65 };
          }
          var to = self.pileSlot(c);
          ps2.push(self.fly({ card: c, from: from, to: to, dur: 520, delay: (seat && !seat.local ? 230 : 0) + i * 170, arc: 0.9, spin: 0.6 }).then(function () {
            self.pile.push({ card: c, pose: to }); S.card();
            if (seat) seat.count = Math.max(0, seat.count - 1);
            if (i === cards.length - 1) { self.colorPulse = 1; }
            if (seat && seat.local) self.onLocalCardLanded(c.id);
          }));
          if (seat && seat.local) self.onLocalCardLanded(c.id, true);
        });
        if (cards.length > 1 && seat) this.say(e.pid, cards.length + "'li seri!", 1500, 'good');
        return Promise.all(ps2.concat(start ? [start] : [])).then(function () {
          var last = cards[cards.length - 1];
          if (last && E.isWild(last)) {
            var pp = self.P(PILE.x, 0.1, PILE.z);
            self.burst(pp.x, pp.y, 26, [E.COLOR_INFO[e.color].hex, '#fff3c8'], 6);
            if (seat) self.say(e.pid, 'Renk: ' + E.COLOR_INFO[e.color].name + '!', 1600);
          }
          if (e.target != null) {
            var tseat = self.seatByPid[e.target];
            S.penalty();
            var fromP = self.seatScreenPoint(e.pid), toP = self.seatScreenPoint(e.target);
            if (seat) { seat.lookAt = tseat; setTimeout(function () { if (seat) seat.lookAt = null; }, 1800); self.setExpr(seat, 'smug', 1800); }
            if (seat) self.say(e.pid, e.deflect ? 'Sektirdim! Al ' + name(e.target) + '!' : 'Al sana +' + e.amount + '!', 1700, 'bad');
            return self.tokenFly(fromP, toP, '+' + e.amount).then(function () {
              if (tseat) { tseat.flinch = 1; self.setExpr(tseat, 'shock', 1600); }
              self.burst(toP.x, toP.y, 14, ['#ff6b5a', '#ffd98a'], 4);
            });
          }
        });
      }
      case 'draw': {
        var n2 = e.n || 0, ps3 = [];
        if (e.reason === 'penalty') { this.setExpr(seat, 'angry', 1800); this.say(e.pid, ['Of ya!', 'Hay aksi!', 'Bu da mı gelecekti?'][Math.floor(Math.random() * 3)], 1500, 'bad'); }
        if (e.reason === 'caught') { this.setExpr(seat, 'sad', 1800); }
        if (seat && !seat.local && n2 > 0) this.reachTo(seat, { x: DECK.x, y: 0.3, z: DECK.z }, Math.min(900, 400 + n2 * 90));
        for (var i = 0; i < n2; i++) {
          (function (i) {
            var c = e.cards ? e.cards[i] : null;
            var from = { x: DECK.x, y: 0.15, z: DECK.z, yaw: DECK.yaw, roll: Math.PI };
            var to = handPose(self, seat || self.seats[0]);
            if (seat && seat.local) to.roll = 0;
            ps3.push(self.fly({ card: c, faceDown: !(seat && seat.local), from: from, to: to, dur: 420, delay: 150 + i * 130, arc: 0.7 }).then(function () {
              if (seat) seat.count++;
              S.draw();
            }));
          })(i);
        }
        return Promise.all(ps3);
      }
      case 'pass':
        this.say(e.pid, ['Pas', 'Geçtim', 'Pas abi'][Math.floor(Math.random() * 3)], 1200);
        return sleep(300);
      case 'skip': {
        var v = nv, n3 = v.players.length, idx = seat ? seat.idx : 0;
        for (var k = 1; k <= (e.count || 1); k++) {
          var si = (((idx + v.dir * k) % n3) + n3) % n3;
          var ss = this.seats[si];
          if (ss && ss !== seat) { this.say(ss.pid, 'Sıram yandı!', 1500, 'bad'); this.setExpr(ss, 'sad', 1500); }
        }
        return sleep(450);
      }
      case 'reverse':
        this.say(e.pid, 'Ters!', 1200, 'good');
        this.dirSpin += Math.PI;
        return sleep(400);
      case 'bluff': {
        S.alert();
        this.say(e.pid, ['Uyuyor, uyuyor!', 'Bu kesin uyar.', 'Güvenin bana!'][Math.floor(Math.random() * 3)], 2200, 'pink');
        this.setExpr(seat, 'smug', 2500);
        var from2;
        if (seat && seat.local) {
          var rect2 = this.getLocalCardRect(e.card && e.card.id);
          var w2 = rect2 ? this.unproject(rect2.x + rect2.w / 2, rect2.y + rect2.h * 0.4, 1.4) : this.localHandWorld();
          from2 = { x: w2.x, y: w2.y, z: w2.z, roll: 0, pitch: -1.15, scale: 1.2 };
          this.onLocalCardLanded(e.card && e.card.id, true);
        } else {
          var hp2 = seat ? this.fanWorld(seat) : { x: 0, y: 1, z: -3 };
          from2 = { x: hp2.x, y: hp2.y + 0.3, z: hp2.z, roll: Math.PI, pitch: -0.9, scale: 0.65 };
          if (seat) this.reachTo(seat, { x: BLUFF.x, y: 0.4, z: BLUFF.z }, 520);
        }
        var to2 = { x: BLUFF.x, y: 0.01, z: BLUFF.z, yaw: -0.3, roll: Math.PI };
        this.bluff = { card: null, faceDown: true, pose: to2, hidden: true };
        return this.fly({ card: null, faceDown: true, from: from2, to: to2, dur: 520, delay: seat && !seat.local ? 200 : 0, arc: 0.7 }).then(function () {
          if (self.bluff) self.bluff.hidden = false;
          if (seat) seat.count = Math.max(0, seat.count - 1);
          S.card();
        });
      }
      case 'reveal': {
        var bl = this.seatByPid[e.pid], by = e.by ? this.seatByPid[e.by] : null;
        var pre = by ? this.slam(by).then(function () { }) : Promise.resolve();
        if (by) { this.say(e.by, 'YALAN!', 1800, 'bad'); S.yalan(); this.setExpr(by, 'angry', 1800); }
        var bpose = this.bluff ? this.bluff.pose : { x: BLUFF.x, y: 0.01, z: BLUFF.z, yaw: -0.3, roll: Math.PI };
        return pre.then(function () {
          // kartı çevir
          if (self.bluff) self.bluff.hidden = true;
          var lifted = { x: bpose.x, y: 0.5, z: bpose.z, yaw: bpose.yaw, roll: 0 };
          return self.fly({ card: e.card, from: Object.assign({}, bpose, { roll: Math.PI }), to: lifted, dur: 420, arc: 0.3 });
        }).then(function () {
          var lifted = { x: bpose.x, y: 0.5, z: bpose.z, yaw: bpose.yaw, roll: 0 };
          if (e.result === 'caught') {
            self.say(e.pid, 'Eyvah!', 1600, 'bad'); self.setExpr(bl, 'shock', 1800); S.bad();
            return self.fly({ card: e.card, from: lifted, to: handPose(self, bl), dur: 450, delay: 250 }).then(function () { if (bl) bl.count++; self.bluff = null; });
          }
          if (e.result === 'wrong') { self.say(e.pid, 'Doğruydu işte!', 1700, 'good'); self.setExpr(bl, 'happy', 1800); if (by) self.setExpr(by, 'shock', 1800); S.good(); }
          else if (e.result === 'fooled') { self.say(e.pid, 'Yuttunuz!', 1800, 'pink'); self.setExpr(bl, 'happy', 2000); S.good(); }
          else { self.say(e.pid, 'Temiz!', 1200, 'good'); }
          var to3 = self.pileSlot(e.card);
          return self.fly({ card: e.card, from: lifted, to: to3, dur: 420, delay: 200, arc: 0.4 }).then(function () {
            self.pile.push({ card: e.card, pose: to3 }); self.bluff = null; self.colorPulse = 1; S.card();
          });
        });
      }
      case 'knock':
        this.say(e.pid, 'Tak tak! Son kart!', 1700, 'good');
        this.setExpr(seat, 'smug', 1600);
        return this.slam(seat);
      case 'caught':
        this.say(e.by, 'Yakaladım! Vurmadın!', 1700, 'bad');
        this.setExpr(this.seatByPid[e.by], 'happy', 1600);
        this.setExpr(seat, 'shock', 1600);
        S.bad();
        return this.slam(this.seatByPid[e.by]);
      case 'win': {
        S.win();
        this.seats.forEach(function (s) { self.setExpr(s, s.pid === e.pid ? 'happy' : 'sad', 6000); });
        this.say(e.pid, 'Bitti! +' + e.points + ' puan', 4000, 'good');
        var wp2 = this.seatScreenPoint(e.pid);
        var cols = ['#d64236', '#2a68d0', '#3f9a45', '#e9a422', '#fff3c8'];
        this.burst(wp2.x, wp2.y, 60, cols, 9);
        setTimeout(function () { self.burst(self.W / 2, self.H * 0.35, 80, cols, 11); }, 400);
        return sleep(900);
      }
      case 'presence':
        this.say(e.pid, e.online ? 'Geri döndüm!' : 'Bağlantım koptu…', 2000);
        return sleep(100);
      default:
        return Promise.resolve();
    }
  };


  // ================== ORTAM: çay, ocakçı, kedi, radyo ==================
  var WAITER_AV = A.normalize({ face: 'oval', skin: '#cd9163', hair: 'kisa', hairColor: '#1b1410', mustache: 'firca', beard: 'yok', hat: 'yok', outfit: 'onluk', outfitColor: '#2a2a2e', innerColor: '#f4f1ea', accessory: 'yok', body: 'zayif', eyes: 'normal', mouth: 'gulumseme', brows: 'kalin' });

  Scene.prototype.fx = function (pid, kind) {
    var s = this.seatByPid[pid];
    if (kind === 'sip') {
      if (!s || s.sip || s.glass.level < 0.05) return false;
      if (s.local) {
        var self = this;
        s.sip = { t0: this.time, dur: 1500 };
        setTimeout(function () { s.glass.level = Math.max(0, s.glass.level - 0.25); S.slurp(); }, 600);
        setTimeout(function () { s.sip = null; if (Math.random() < 0.5) self.say(pid, ['Oh be!', 'Tavşan kanı!', 'Mis gibi.'][Math.floor(Math.random() * 3)], 1300, 'good'); }, 1500);
      } else {
        s.sip = { t0: this.time, dur: 2200 };
        if (Math.random() < 0.35) this.say(pid, ['Oh be!', 'Tavşan kanı!', 'Demli olmuş.', 'Çay soğumasın…'][Math.floor(Math.random() * 4)], 1600);
      }
      return true;
    }
    if (kind === 'cay') {
      if (s) this.say(pid, ['Ocakçı, çaylar!', 'Hasan, bir çay!', 'Çaylar benden!'][Math.floor(Math.random() * 3)], 1800, 'good');
      this.callWaiter();
      return true;
    }
    return false;
  };

  Scene.prototype.callWaiter = function () {
    if (this.waiter) return;
    this.waiter = { t0: this.time, dur: 7200, served: false };
    S.tray();
  };

  Scene.prototype.waiterPos = function (t) {
    var w = this.waiter, e = (t - w.t0) / w.dur;
    var z = -(RZ + 2.4), xs = -(RX + 6), xm = -0.6, xe = RX + 6;
    if (e < 0.32) return { x: lerp(xs, xm, easeInOut(e / 0.32)), z: z, walking: true, e: e };
    if (e < 0.62) return { x: xm, z: z, walking: false, e: e };
    return { x: lerp(xm, xe, easeInOut((e - 0.62) / 0.38)), z: z, walking: true, e: e };
  };

  Scene.prototype.drawWaiter = function (ctx, t) {
    var w = this.waiter;
    if (!w) return;
    var e = (t - w.t0) / w.dur;
    if (e >= 1) { this.waiter = null; return; }
    var p = this.waiterPos(t);
    var step = p.walking ? Math.sin(t / 110) : 0;
    var neck = this.P(p.x, 1.75 + Math.abs(step) * 0.04, p.z);
    var k = neck.s * K_AV;
    var foot = this.P(p.x, -1.2, p.z);
    // servis: bardaklar tepsiden uçar
    if (!w.served && e > 0.36) {
      w.served = true;
      var self = this, tray = { x: p.x + 0.75, y: 1.1, z: p.z };
      var empty = this.seats.filter(function (s) { return s.glass.level < 0.99; });
      if (!empty.length) empty = this.seats.slice();
      empty.forEach(function (s, i) {
        self.flyGlasses = self.flyGlasses || [];
        self.flyGlasses.push({ from: tray, to: { x: s.glass.x, y: 0, z: s.glass.z }, t0: t + i * 260, dur: 650, seat: s });
      });
      this.waiterSay = { text: 'Çaylar geldi!', until: t + 2200 };
    }
    ctx.save();
    ctx.translate(neck.x, neck.y);
    ctx.scale(k, k);
    // bacaklar
    var legLen = (foot.y - neck.y) / k - 190;
    [-1, 1].forEach(function (sd) {
      ctx.save(); ctx.translate(sd * 20, 180); ctx.rotate(step * 0.35 * sd);
      ctx.fillStyle = '#26262b'; ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.rect(-14, 0, 28, legLen); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#120c08'; ctx.beginPath(); ctx.ellipse(6, legLen + 4, 22, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    A.drawBack(ctx, WAITER_AV);
    A.drawTorso(ctx, WAITER_AV);
    A.drawHead(ctx, WAITER_AV, { expr: p.walking ? 'normal' : 'happy', lookX: p.walking ? (p.e < 0.5 ? 1 : 1) : 0, hy: Math.abs(step) * 2 });
    // sol kol aşağıda, sağ kol askılı tepsiyi tutar
    var sh = A.shoulders(WAITER_AV);
    A.drawArm(ctx, WAITER_AV, sh.l.x, sh.l.y, sh.l.x - 10, 90, sh.l.x + 2, 165, 1);
    A.drawHand(ctx, WAITER_AV, sh.l.x + 2, 165, 0.1, 1);
    var hx = sh.r.x + 44, hy = 40;
    A.drawArm(ctx, WAITER_AV, sh.r.x, sh.r.y, sh.r.x + 34, 70, hx, hy, 1);
    // askılı çay tepsisi
    var swing = Math.sin(t / 160) * (p.walking ? 0.12 : 0.04);
    ctx.save(); ctx.translate(hx, hy - 6); ctx.rotate(swing);
    ctx.strokeStyle = '#c9c3b5'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-44, 30, -40, 92); ctx.moveTo(0, 0); ctx.quadraticCurveTo(44, 30, 40, 92); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 94, 52, 12, 0, 0, TAU); ctx.fillStyle = '#d9d4c8'; ctx.fill(); ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 2.5; ctx.stroke();
    var left = w.served ? 0 : 3;
    for (var i = 0; i < left; i++) { ctx.save(); ctx.translate(-26 + i * 26, 92); glassShape(ctx, 1.3, 30, 1, t, i, false); ctx.restore(); }
    ctx.restore();
    A.drawHand(ctx, WAITER_AV, hx, hy, -0.4, 1);
    ctx.restore();
    if (this.waiterSay && t < this.waiterSay.until) {
      this.label(ctx, this.waiterSay.text, neck.x + 150 * k, neck.y - 60 * k, '#ffe7a6', 13);
    }
  };

  Scene.prototype.drawFlyingGlasses = function (ctx, t) {
    if (!this.flyGlasses || !this.flyGlasses.length) return;
    var keep = [];
    this.flyGlasses.forEach(function (f) {
      var e = (t - f.t0) / f.dur;
      if (e < 0) { keep.push(f); return; }
      if (e >= 1) { f.seat.glass.level = 1; f.seat.glass.jump = 1; S.glass(); return; }
      var u = easeInOut(e);
      var p = this.P(lerp(f.from.x, f.to.x, u), lerp(f.from.y, f.to.y, u) + Math.sin(u * Math.PI) * 1.0, lerp(f.from.z, f.to.z, u));
      var k = p.s / 60;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(u * Math.PI) * 0.3);
      glassShape(ctx, k, 22 * k, 1, t, 0, false);
      ctx.restore();
      keep.push(f);
    }, this);
    this.flyGlasses = keep;
  };

  // ---- Van kedisi ----
  Scene.prototype.catInit = function () {
    this.cat = { x: -RX - 6, z: RZ + 1.0, dir: 1, side: -1, state: 'off', until: this.time + 2500, speed: 0.0011, happy: 0, target: 0 };
  };

  Scene.prototype.drawCat = function (ctx, t, dt) {
    if (!this.cat) this.catInit();
    var c = this.cat;
    if (c.state === 'off') {
      if (t < c.until) return;
      c.side = Math.random() < 0.5 ? -1 : 1;
      c.x = c.side * (RX + 6); c.target = c.side * (RX + 0.1 + Math.random() * 0.9); c.dir = -c.side; c.state = 'walk'; c.leaving = false;
    } else if (c.state === 'walk') {
      var dx = c.target - c.x;
      c.dir = dx > 0 ? 1 : -1;
      c.x += c.dir * Math.min(Math.abs(dx), c.speed * dt);
      if (Math.abs(c.target - c.x) < 0.01) {
        if (c.leaving) { c.state = 'off'; c.until = t + 12000 + Math.random() * 18000; return; }
        c.state = Math.random() < 0.55 ? 'sleep' : 'sit'; c.until = t + 10000 + Math.random() * 14000;
        c.dir = -c.side;
      }
    } else if (t > c.until) {
      c.leaving = true; c.target = c.side * (RX + 6); c.state = 'walk';
    }
    var p = this.P(c.x, -0.15, c.z);
    if (p.x < -200 || p.x > this.W + 200) return;
    var k = p.s / 60 * 0.95;
    if (c.happy > 0) c.happy = Math.max(0, c.happy - dt / 2200);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(k * c.dir, k);
    var OL = '#2a1b14', fur = '#fbf6ec', gin = '#e08a3c';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 2.2; ctx.strokeStyle = OL;
    // gölge
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 4, 40, 6, 0, 0, TAU); ctx.fill();
    var tailWag = Math.sin(t / (c.happy > 0 ? 120 : 500));
    if (c.state === 'sleep') {
      // kıvrılmış uyuyan kedi
      ctx.beginPath(); ctx.ellipse(0, -12, 32, 16, 0, 0, TAU); ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(26, -6); ctx.quadraticCurveTo(40, 8, 4, 4); ctx.lineWidth = 9; ctx.strokeStyle = gin; ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = OL;
      ctx.beginPath(); ctx.arc(-22, -16, 13, 0, TAU); ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
      ctx.fillStyle = gin; ctx.beginPath(); ctx.moveTo(-31, -24); ctx.lineTo(-34, -36); ctx.lineTo(-24, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-17, -27); ctx.lineTo(-12, -38); ctx.lineTo(-10, -25); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-28, -16); ctx.quadraticCurveTo(-25, -13, -22, -16); ctx.moveTo(-19, -16); ctx.quadraticCurveTo(-16, -13, -13, -16); ctx.stroke();
      // zzz
      ctx.restore();
      var zz = (t / 900) % 1;
      ctx.save(); ctx.globalAlpha = 1 - zz; ctx.fillStyle = '#f6ead2'; ctx.font = '700 ' + Math.round(11 + zz * 6) + 'px Inter, sans-serif';
      ctx.fillText('z', p.x - 20 * k * c.dir, p.y - (40 + zz * 30) * k); ctx.restore();
    } else {
      var sit = c.state === 'sit';
      var walkPh = sit ? 0 : t / 90;
      // kuyruk (Van kedisi: halkalı kızıl kuyruk)
      ctx.save(); ctx.translate(-30, sit ? -14 : -30);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-22, -10 + tailWag * 10, -18 - tailWag * 6, -38);
      ctx.lineWidth = 10; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 7; ctx.strokeStyle = gin; ctx.stroke();
      ctx.restore();
      ctx.lineWidth = 2.2; ctx.strokeStyle = OL;
      // bacaklar
      if (!sit) {
        [[-22, 0], [-14, 1.6], [16, 0.8], [24, 2.4]].forEach(function (l) {
          var sw = Math.sin(walkPh + l[1] * 1.6) * 7;
          ctx.beginPath(); ctx.moveTo(l[0], -22); ctx.lineTo(l[0] + sw, -2); ctx.lineWidth = 8; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = fur; ctx.stroke();
        });
        ctx.lineWidth = 2.2; ctx.strokeStyle = OL;
      }
      // gövde
      ctx.beginPath();
      if (sit) ctx.ellipse(-6, -20, 22, 20, -0.3, 0, TAU); else ctx.ellipse(0, -30, 34, 14, 0, 0, TAU);
      ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
      if (sit) { ctx.beginPath(); ctx.ellipse(10, -4, 8, 5, 0, 0, TAU); ctx.fillStyle = fur; ctx.fill(); ctx.stroke(); }
      // kafa
      var hx = sit ? 12 : 34, hy = sit ? -44 : -42 + Math.sin(walkPh * 2) * 1.5;
      ctx.beginPath(); ctx.arc(hx, hy, 14, 0, TAU); ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
      ctx.fillStyle = gin;
      ctx.beginPath(); ctx.moveTo(hx - 10, hy - 8); ctx.lineTo(hx - 9, hy - 24); ctx.lineTo(hx - 1, hy - 13); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + 2, hy - 13); ctx.lineTo(hx + 10, hy - 24); ctx.lineTo(hx + 12, hy - 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(hx - 4, hy - 9, 7, 5, 0, Math.PI, TAU); ctx.fill();
      // farklı renk gözler (biri mavi biri kehribar)
      if (c.happy > 0) {
        ctx.beginPath(); ctx.moveTo(hx - 1, hy - 2); ctx.quadraticCurveTo(hx + 2, hy - 6, hx + 5, hy - 2); ctx.moveTo(hx + 7, hy - 2); ctx.quadraticCurveTo(hx + 10, hy - 6, hx + 13, hy - 2); ctx.stroke();
      } else {
        ctx.fillStyle = '#4aa3e8'; ctx.beginPath(); ctx.arc(hx + 2, hy - 2, 2.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8b030'; ctx.beginPath(); ctx.arc(hx + 10, hy - 2, 2.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#111'; ctx.fillRect(hx + 1.4, hy - 4, 1.2, 4); ctx.fillRect(hx + 9.4, hy - 4, 1.2, 4);
      }
      ctx.fillStyle = '#e88a9a'; ctx.beginPath(); ctx.moveTo(hx + 12, hy + 3); ctx.lineTo(hx + 15, hy + 2); ctx.lineTo(hx + 14, hy + 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(42,27,20,.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx + 10, hy + 5); ctx.lineTo(hx + 24, hy + 3); ctx.moveTo(hx + 10, hy + 6); ctx.lineTo(hx + 24, hy + 8); ctx.stroke();
      ctx.restore();
    }
    if (c.happy > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, c.happy * 2); ctx.fillStyle = '#ff7a9a'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('♥', p.x + Math.sin(t / 200) * 8, p.y - (60 + (1 - c.happy) * 30) * k);
      ctx.restore();
    }
    this.hitBoxes.push({ type: 'cat', x0: p.x - 45 * k, x1: p.x + 45 * k, y0: p.y - 70 * k, y1: p.y + 8 * k });
  };

  Scene.prototype.petCat = function () {
    var c = this.cat; if (!c) return;
    if (c.state === 'sleep') { c.state = 'sit'; c.until = this.time + 6000; S.meow(); return; }
    if (c.state === 'walk') { c.leaving = false; c.target = c.x; }
    c.happy = 1; c.state = 'sit'; c.until = this.time + 6000;
    S.purr();
  };

  // ---- radyo ----
  Scene.prototype.drawRadio = function (ctx, t) {
    var sh = this.shelf; if (!sh) return;
    var on = S.musicOn && S.musicOn();
    var w = sh.sz * 1.25, h = sh.sz * 0.82, x = sh.x + sh.w * 0.16 - w / 2, y = sh.y - h;
    ctx.save();
    var g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#9a5a28'); g.addColorStop(1, '#5a3013');
    rr(ctx, x, y, w, h, h * 0.35); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 1.5; ctx.stroke();
    rr(ctx, x + w * 0.08, y + h * 0.2, w * 0.5, h * 0.62, 4); ctx.fillStyle = '#e6d3a8'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,48,19,.6)'; ctx.lineWidth = 1;
    for (var i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + w * 0.08 + i * w * 0.083, y + h * 0.22); ctx.lineTo(x + w * 0.08 + i * w * 0.083, y + h * 0.8); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.38, h * 0.13, 0, TAU); ctx.fillStyle = '#e1b44a'; ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.7, h * 0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.9, y + h * 0.15, 2.5, 0, TAU); ctx.fillStyle = on ? '#ff6b3a' : '#4a2a14'; ctx.fill();
    if (on) {
      ctx.fillStyle = 'rgba(255,231,166,.85)'; ctx.font = '700 ' + Math.round(h * 0.4) + 'px serif';
      for (var n = 0; n < 2; n++) {
        var ph = ((t / 1600) + n * 0.5) % 1;
        ctx.globalAlpha = 1 - ph;
        ctx.fillText(n ? '♫' : '♪', x + w * (0.3 + n * 0.4) + Math.sin(ph * 6) * 6, y - ph * h * 1.4);
      }
    }
    ctx.restore();
    this.hitBoxes.push({ type: 'radio', x0: x - 4, x1: x + w + 4, y0: y - 6, y1: y + h + 4 });
  };

  Scene.prototype.destroy = function () { cancelAnimationFrame(this.raf); };

  KH.Scene = Scene;
  KH.SceneUtil = { RX: RX, RZ: RZ, K_AV: K_AV, lerp: lerp, easeInOut: easeInOut, easeOut: easeOut, easeOutBack: easeOutBack, rr: rr, sleep: sleep, glassShape: glassShape, hashRand: hashRand, TAU: TAU };
})(typeof window !== 'undefined' ? window : globalThis);
