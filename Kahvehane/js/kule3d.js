/* Kahvehane — Kule yakın plan: sıra sana gelince açılan tam ekran 3D pencere.
   Kamera kulenin etrafında serbestçe döner (yörünge), eğilir, yakınlaşır ve kayar.
   Blok seçme / itme-çekme / taşıma / koyma burada yapılır; fizik aynı KuleSim'de akar. */
(function (root) {
  'use strict';
  var KH = root.KH, A = KH.Avatar, S = KH.Sfx;
  var TAU = Math.PI * 2;
  var FACES = [[0, 4, 6, 2, 0, -1], [1, 3, 7, 5, 0, 1], [0, 1, 5, 4, 1, -1], [2, 6, 7, 3, 1, 1], [0, 2, 3, 1, 2, -1], [4, 5, 7, 6, 2, 1]];
  var LIGHT = norm([-0.45, 1, 0.55]);
  var NEAR = 0.12;

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function shadeHex(h, k) {
    var n = parseInt(h.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var f = function (c) { return Math.max(0, Math.min(255, Math.round(c * k))); };
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }

  function Kule3D(o) {
    this.o = o;                         // { el, cv, session() , onClose }
    this.el = o.el; this.cv = o.cv; this.ctx = this.cv.getContext('2d');
    this.open = false; this.mode = 'watch';
    this.yaw = 0.7; this.pitch = 0.3; this.dist = 9; this.tgt = [0, 2, 0];
    this.yawT = this.yaw; this.pitchT = this.pitch; this.distT = this.dist; this.tgtT = this.tgt.slice();
    this.faces = []; this.ptrs = {}; this.drag = null; this.hover = -1;
    this.lastState = null; this.closeAt = 0;
    this.bind();
  }

  // ---------- aç / kapat ----------
  Kule3D.prototype.show = function (mode) {
    this.mode = mode || 'watch';
    this.closeAt = 0;
    if (this.open) return;
    this.open = true;
    this.el.classList.remove('hidden');
    document.body.classList.add('k3-open');
    this.resize();
    this.resetCam(true);
    var self = this;
    var loop = function (t) { if (!self.open) return; self.frame(t); self.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  };
  Kule3D.prototype.hide = function () {
    if (!this.open) return;
    this.open = false; this.drag = null; this.ptrs = {};
    cancelAnimationFrame(this.raf);
    this.el.classList.add('hidden');
    document.body.classList.remove('k3-open');
    var sess = this.o.session();
    if (sess && sess.sim && sess.sim.state === 'push') sess.sim.release();
    if (this.o.onClose) this.o.onClose();
  };
  Kule3D.prototype.resize = function () {
    var d = Math.min(2, window.devicePixelRatio || 1), W = this.el.clientWidth || window.innerWidth, H = this.el.clientHeight || window.innerHeight;
    this.W = W; this.H = H; this.dpr = d;
    this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d);
    this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
  };
  Kule3D.prototype.towerTop = function () {
    var sim = this.sim(); if (!sim || !sim.blocks) return 4;
    var m = 0; sim.blocks.forEach(function (b) { if (!b.ghost && b.p[1] > m && Math.abs(b.p[0]) < 3 && Math.abs(b.p[2]) < 3) m = b.p[1]; });
    return m || 4;
  };
  Kule3D.prototype.resetCam = function (snap) {
    var top = this.towerTop();
    this.tgtT = [0, top * 0.47, 0];
    this.distT = Math.max(7, top * 1.9);
    this.pitchT = 0.3;
    if (snap) { this.tgt = this.tgtT.slice(); this.dist = this.distT; this.pitch = this.pitchT; this.yaw = this.yawT; }
  };
  Kule3D.prototype.topView = function () {
    var top = this.towerTop();
    this.tgtT = [0, top - 0.6, 0]; this.pitchT = 1.0; this.distT = 5.5;
  };
  Kule3D.prototype.sim = function () { var s = this.o.session(); return s && s.sim; };
  Kule3D.prototype.mine = function () {
    var s = this.o.session();
    return !!(s && s.kind === 'kule' && s.sim && s.sim.role === 'sim' && !s.sim.bot && s.view && s.view.turn === s.view.me && s.view.phase === 'play');
  };

  // ---------- kamera ----------
  Kule3D.prototype.camera = function () {
    var cp = Math.cos(this.pitch);
    var eye = add(this.tgt, [Math.sin(this.yaw) * cp * this.dist, Math.sin(this.pitch) * this.dist, Math.cos(this.yaw) * cp * this.dist]);
    var fwd = norm(sub(this.tgt, eye)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
    this.eye = eye; this.fwd = fwd; this.right = right; this.upv = up;
    this.f = Math.min(this.W * 1.25, this.H * 1.05);
    this.cx = this.W / 2; this.cy = this.H * 0.52;
  };
  Kule3D.prototype.toCam = function (p) { var r = sub(p, this.eye); return [dot(r, this.right), dot(r, this.upv), dot(r, this.fwd)]; };
  Kule3D.prototype.projC = function (c) { var z = Math.max(NEAR, c[2]); return { x: this.cx + c[0] * this.f / z, y: this.cy - c[1] * this.f / z, s: this.f / z, z: c[2] }; };
  Kule3D.prototype.P = function (p) { return this.projC(this.toCam(p)); };
  // yakın düzlemle kırpılmış çokgen izdüşümü
  Kule3D.prototype.poly = function (pts3) {
    var cs = pts3.map(this.toCam, this), out = [], n = cs.length;
    for (var i = 0; i < n; i++) {
      var a = cs[i], b = cs[(i + 1) % n], ain = a[2] >= NEAR, bin = b[2] >= NEAR;
      if (ain) out.push(a);
      if (ain !== bin) { var t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
    }
    return out.map(this.projC, this);
  };
  Kule3D.prototype.ray = function (sx, sy) {
    var d = norm(add(this.fwd, add(mul(this.right, (sx - this.cx) / this.f), mul(this.upv, -(sy - this.cy) / this.f))));
    return { o: this.eye, d: d };
  };
  Kule3D.prototype.planeHit = function (sx, sy, h) {
    var r = this.ray(sx, sy);
    if (Math.abs(r.d[1]) < 1e-4) return null;
    var t = (h - r.o[1]) / r.d[1];
    if (t <= 0) return null;
    return add(r.o, mul(r.d, t));
  };

  // ---------- çizim ----------
  Kule3D.prototype.frame = function (t) {
    if (this.W !== (this.el.clientWidth || this.W) || this.H !== (this.el.clientHeight || this.H)) this.resize();
    var dt = this.lastT ? Math.min(50, t - this.lastT) : 16; this.lastT = t;
    var k = Math.min(1, dt / 90);
    this.yaw += (this.yawT - this.yaw) * k; this.pitch += (this.pitchT - this.pitch) * k; this.dist += (this.distT - this.dist) * k;
    for (var i = 0; i < 3; i++) this.tgt[i] += (this.tgtT[i] - this.tgt[i]) * k;
    var sess = this.o.session(), sim = sess && sess.sim, v = sess && sess.view;
    // tur bitti: kısa süre sonra masaya dön
    if (this.mode === 'play' && !this.mine()) {
      if (!this.closeAt) this.closeAt = t + 1600;
      if (t > this.closeAt) { this.hide(); return; }
    } else this.closeAt = 0;
    // taşımaya geçince kamera kulenin tepesine
    if (sim && this.mine() && sim.state !== this.lastState) {
      if (sim.state === 'carry') { var top = this.towerTop(); this.tgtT = [this.tgtT[0] * 0.3, top + 0.2, this.tgtT[2] * 0.3]; this.pitchT = Math.max(this.pitchT, 0.62); this.distT = Math.min(this.distT, 7); }
      this.lastState = sim.state;
    }
    this.camera();
    var ctx = this.ctx, d = this.dpr, W = this.W, H = this.H;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    // arka plan: kahvehanenin loş havası
    var bg = ctx.createRadialGradient(W / 2, H * 0.35, 10, W / 2, H * 0.5, Math.max(W, H) * 0.8);
    bg.addColorStop(0, '#4a2d18'); bg.addColorStop(0.55, '#24150b'); bg.addColorStop(1, '#0c0604');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // titreyen el / yumruk: kamera hafif sarsılır
    var shake = sim && sim.state === 'shake' ? 5 : 0;
    ctx.save();
    if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    this.drawFloor(ctx);
    if (sim && sim.blocks) this.drawTower(ctx, sim, v, t);
    ctx.restore();
    if (v && v.cur && v.cur.duman && this.mine()) this.drawSmoke(ctx, t);
    this.drawCompass(ctx);
  };
  Kule3D.prototype.disc = function (ctx, r, y, n, fill, stroke) {
    var pts = []; for (var i = 0; i < n; i++) { var a = i / n * TAU; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    var p = this.poly(pts); if (p.length < 3) return;
    ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); for (var j = 1; j < p.length; j++) ctx.lineTo(p[j].x, p[j].y); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  };
  Kule3D.prototype.drawFloor = function (ctx) {
    // yeşil çuha masa
    var c = this.P([0, 0, 0]);
    var g = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, c.s * 9);
    g.addColorStop(0, '#2e7a4f'); g.addColorStop(0.6, '#1d5a38'); g.addColorStop(1, '#0f3320');
    this.disc(ctx, 9, -0.02, 96, g, null);
    // masa kenarı
    this.disc(ctx, 9, -0.02, 96, null, 'rgba(110,70,35,.9)');
    // döner tabla
    this.disc(ctx, 2.66, -0.01, 72, '#2a170a', null);
    var tg = ctx.createRadialGradient(c.x - c.s * 0.6, c.y - c.s * 0.4, 4, c.x, c.y, c.s * 2.8);
    tg.addColorStop(0, '#93613a'); tg.addColorStop(1, '#4e2e16');
    this.disc(ctx, 2.6, 0.0, 72, tg, 'rgba(30,16,6,.9)');
    // tabla işaretleri
    ctx.strokeStyle = 'rgba(255,220,160,.2)'; ctx.lineWidth = 1.5;
    for (var i = 0; i < 16; i++) {
      var a = i / 16 * TAU, p = this.poly([[Math.cos(a) * 2.3, 0.002, Math.sin(a) * 2.3], [Math.cos(a) * 2.55, 0.002, Math.sin(a) * 2.55]]);
      if (p.length === 2) { ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y); ctx.stroke(); }
    }
    // kulenin gölgesi
    var sh = this.P([0.25, 0.003, -0.18]);
    var sg = ctx.createRadialGradient(sh.x, sh.y, 2, sh.x, sh.y, sh.s * 1.5);
    sg.addColorStop(0, 'rgba(0,0,0,.45)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    this.disc(ctx, 1.4, 0.003, 40, sg, null);
  };
  // OBB'nin göze en yakın noktası: komşu bloklarda boyama sırası doğru kalsın
  Kule3D.prototype.blockDist = function (b) {
    var e = this.eye, r = sub(e, b.p), he = b.he || [0.75, 0.15, 0.25], q = b.p.slice();
    for (var i = 0; i < 3; i++) { var ax = b.R[i], u = clamp(dot(r, ax), -he[i], he[i]); q = add(q, mul(ax, u)); }
    var dd = sub(e, q); return dot(dd, dd);
  };
  Kule3D.prototype.drawTower = function (ctx, sim, v, t) {
    var self = this, eye = this.eye, mine = this.mine();
    var picking = mine && sim.state === 'pick';
    var st = sim.role === 'sim' ? sim.state : sim.remoteState;
    var GL = KH.KuleGL && KH.KuleGL.get();
    if (GL && GL.ok) {
      // WebGL: derinlik tamponuyla her açıdan doğru görünüm
      var items3 = sim.blocks.map(function (b, i) {
        var hov = picking && self.hover === i, sel = sim.sel === i && (st === 'push' || st === 'carry');
        var ok = !picking || sim.allowed(i);
        return { b: b, hi: sel ? [0.16, 0.12, 0.02] : hov ? (ok ? [0.12, 0.1, 0.06] : [0.18, 0, 0]) : null, dim: picking && !ok ? 0.55 : 0, alpha: b.ghost ? 0.88 : 1 };
      });
      GL.render({ W: this.W, H: this.H, dpr: this.dpr, cam: { pos: this.eye, f: this.fwd, r: this.right, u: this.upv, focal: this.f, cx: this.cx, cy: this.cy }, items: items3, light: LIGHT });
      ctx.drawImage(GL.cv, 0, 0, this.W, this.H);
      this.faces = null;
    } else this.drawTowerFlat(ctx, sim, picking, st);
    if (mine && st === 'push' && sim.grabInfo && sim.blocks[sim.sel]) this.drawPushGuide(ctx, sim, t);
    if (sim.carry && sim.carry.slots && st === 'carry') this.drawSlots(ctx, sim, t);
    this.drawHand(ctx, sim, v, st);
  };
  // WebGL yoksa: yüzleri boyama sırasıyla çiz
  Kule3D.prototype.drawTowerFlat = function (ctx, sim, picking, st) {
    var self = this, eye = this.eye;
    var items = sim.blocks.map(function (b, i) { return { b: b, i: i, d: self.blockDist(b) }; });
    items.sort(function (a, b) { return b.d - a.d; });
    this.faces = [];
    items.forEach(function (it) {
      var b = it.b, cs = b.corners();
      var hov = picking && self.hover === it.i;
      var sel = sim.sel === it.i && (st === 'push' || st === 'carry');
      var ok = !picking || sim.allowed(it.i);
      FACES.forEach(function (f) {
        var n = mul(b.R[f[4]], f[5]);
        var c0 = cs[f[0]], c2 = cs[f[2]], mid = mul(add(c0, c2), 0.5);
        if (dot(n, sub(eye, mid)) <= 0) return;
        var pts = self.poly([cs[f[0]], cs[f[1]], cs[f[2]], cs[f[3]]]);
        if (pts.length < 3) return;
        var lit = 0.52 + 0.48 * Math.max(0, dot(n, LIGHT));
        var end = f[4] === 0;
        var hue = 30 + b.tone * 9, sat = 42 + b.tone * 12, li = (end ? 44 : 60) + b.tone * 7;
        if (hov) li += 10;
        if (picking && !ok) { sat *= 0.55; li *= 0.82; }
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (var k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y); ctx.closePath();
        ctx.fillStyle = 'hsl(' + hue.toFixed(0) + ',' + sat.toFixed(0) + '%,' + Math.min(86, li * lit).toFixed(1) + '%)';
        ctx.globalAlpha = b.ghost ? 0.9 : 1;
        ctx.fill();
        ctx.lineWidth = sel || hov ? 2.6 : 1.1;
        ctx.strokeStyle = sel ? '#ffd98a' : hov ? (ok ? '#ffe6a8' : '#ff8a7a') : 'rgba(60,34,14,.6)';
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (pts.length === 4) {
          if (!end && f[4] !== 1) {
            ctx.strokeStyle = 'rgba(90,55,25,.2)'; ctx.lineWidth = 1;
            for (var gI = 1; gI <= 3; gI++) { var u = gI / 4; ctx.beginPath(); ctx.moveTo(pts[0].x + (pts[3].x - pts[0].x) * u, pts[0].y + (pts[3].y - pts[0].y) * u); ctx.lineTo(pts[1].x + (pts[2].x - pts[1].x) * u, pts[1].y + (pts[2].y - pts[1].y) * u); ctx.stroke(); }
          } else if (end) {
            var cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2, rad = Math.hypot(pts[0].x - pts[2].x, pts[0].y - pts[2].y) * 0.12 + 1;
            ctx.strokeStyle = 'rgba(80,45,18,.28)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, rad * 1.8, 0, TAU); ctx.stroke();
          }
        }
        self.faces.push({ i: it.i, axis: f[4], sign: f[5], pts: pts });
      });
    });
  };
  Kule3D.prototype.boxPts = function (p, q, lift) {
    var R = KH.Phys.v.qmat(q), D = KH.KuleSim.dims, out = [];
    for (var i = 0; i < 8; i++) {
      var sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1, l = [sx * D.BL, sy * D.BH, sz * D.BW];
      out.push([p[0] + R[0][0] * l[0] + R[1][0] * l[1] + R[2][0] * l[2], p[1] - (lift || 0) + R[0][1] * l[0] + R[1][1] * l[1] + R[2][1] * l[2], p[2] + R[0][2] * l[0] + R[1][2] * l[1] + R[2][2] * l[2]]);
    }
    return out;
  };
  Kule3D.prototype.drawSlots = function (ctx, sim, t) {
    var self = this, c = sim.carry;
    c.slots.forEach(function (s) {
      var on = c.slot === s, cs = self.boxPts(s.p, s.q, 0.03);
      ctx.save();
      ctx.globalAlpha = on ? 0.45 + Math.sin(t / 150) * 0.12 : 0.16;
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = on ? 2.4 : 1.4; ctx.fillStyle = on ? 'rgba(255,217,138,.3)' : 'rgba(255,217,138,.1)';
      [[2, 6, 7, 3], [0, 1, 3, 2], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5]].forEach(function (f) {
        var p = self.poly([cs[f[0]], cs[f[1]], cs[f[2]], cs[f[3]]]); if (p.length < 3) return;
        ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); for (var k = 1; k < p.length; k++) ctx.lineTo(p[k].x, p[k].y); ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      ctx.restore();
    });
  };
  Kule3D.prototype.drawPushGuide = function (ctx, sim, t) {
    var g = sim.grabInfo, b = sim.blocks[sim.sel];
    var a = g.a, s = g.s, D = KH.KuleSim.dims;
    var tip = add(b.p, mul(a, s * (D.BL + 0.05)));
    var inP = this.P(add(tip, mul(a, -s * 0.5))), outP = this.P(add(tip, mul(a, s * 0.7))), tP = this.P(tip);
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,217,138,.55)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t / 40;
    ctx.beginPath(); ctx.moveTo(outP.x, outP.y); ctx.lineTo(inP.x, inP.y); ctx.stroke(); ctx.setLineDash([]);
    var arrow = function (from, to, col, label) {
      var dx = to.x - from.x, dy = to.y - from.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(to.x, to.y); ctx.lineTo(to.x - ux * 12 - uy * 7, to.y - uy * 12 + ux * 7); ctx.lineTo(to.x - ux * 12 + uy * 7, to.y - uy * 12 - ux * 7); ctx.closePath(); ctx.fill();
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,240,210,.9)';
      ctx.fillText(label, to.x + ux * 16, to.y + uy * 16 + 4);
    };
    arrow(tP, inP, '#ffd98a', 'it');
    if (!(sim.turn && sim.turn.cur && sim.turn.cur.tekel) && sim.feel && sim.feel.grip) arrow(tP, outP, '#9fe0b4', 'çek');
    ctx.restore();
  };
  Kule3D.prototype.drawHand = function (ctx, sim, v, st) {
    if (!v) return;
    var pt = null, open = false;
    if (st === 'push' && sim.finger && sim.finger.pos) pt = this.P(sim.finger.pos);
    else if (st === 'carry' && sim.sel >= 0 && sim.blocks[sim.sel]) { var b = sim.blocks[sim.sel]; pt = this.P([b.p[0], b.p[1] + 0.18, b.p[2]]); open = true; }
    if (!pt || pt.z < NEAR) return;
    var p = v.players[v.turn]; if (!p) return;
    var av = A.normalize(p.avatar), k = clamp(pt.s / 95, 0.45, 2.2);
    ctx.save(); ctx.globalAlpha = 0.62;
    A.drawHand(ctx, av, pt.x, pt.y, Math.atan2(-Math.cos(0.35), -Math.sin(0.35)) - Math.PI / 2, k, { open: open });
    ctx.restore();
    if (st === 'push' && this.mine() && sim.feel) Kule3D.gauge(ctx, pt.x + 34, pt.y - 30, sim.feel);
  };
  // direnç göstergesi: yeşil = blok kayıyor (gevşek), kırmızı = zorlanıyor (sıkı)
  Kule3D.gauge = function (ctx, x, y, fe) {
    var strain = clamp(fe.f * 1.6 * (1 - fe.slide * 0.9), 0, 1), h = 54, w = 10;
    ctx.save();
    ctx.fillStyle = 'rgba(15,8,4,.75)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    var col = 'hsl(' + Math.round(120 - strain * 120) + ',70%,52%)';
    var fh = Math.max(3, h * clamp(fe.f * 1.4, 0, 1));
    ctx.fillStyle = col; ctx.fillRect(x, y + h - fh, w, fh);
    ctx.strokeStyle = 'rgba(255,240,210,.6)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = col;
    var txt = fe.f < 0.08 ? '' : strain > 0.6 ? 'sıkı!' : strain > 0.3 ? 'zorlanıyor' : 'kayıyor';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(15,8,4,.8)';
    if (txt) { ctx.strokeText(txt, x + w + 6, y + h - 4); ctx.fillText(txt, x + w + 6, y + h - 4); }
    if (fe.grip) { ctx.fillStyle = '#9fe0b4'; ctx.strokeText('✋ tutabilirsin', x + w + 6, y + 10); ctx.fillText('✋ tutabilirsin', x + w + 6, y + 10); }
    ctx.restore();
  };
  Kule3D.prototype.drawSmoke = function (ctx, t) {
    if (!this.puffs) { this.puffs = []; for (var i = 0; i < 14; i++) this.puffs.push({ x: Math.random(), y: Math.random(), r: 0.18 + Math.random() * 0.22, ph: Math.random() * 6, sp: 0.3 + Math.random() * 0.5 }); }
    var W = this.W, H = this.H;
    this.puffs.forEach(function (p) {
      var x = ((p.x + t / 40000 * p.sp) % 1.2 - 0.1) * W, y = (p.y + Math.sin(t / 2200 + p.ph) * 0.05) * H, r = p.r * Math.max(W, H);
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(226,224,232,.42)'); g.addColorStop(1, 'rgba(226,224,232,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    });
  };
  // köşede küçük yön göstergesi: kendi koltuğun nerede
  Kule3D.prototype.drawCompass = function (ctx) {
    var r = 24, x = this.W < 640 ? 40 : 56, y = this.W < 640 ? this.H - 150 : 64;
    ctx.save();
    ctx.fillStyle = 'rgba(20,10,5,.6)'; ctx.beginPath(); ctx.arc(x, y, r + 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(225,180,74,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    // masadaki yerin (z+) ekranda nereye düşüyor
    var a = -this.yaw + Math.PI / 2;
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 5, 0, TAU); ctx.fill();
    ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,240,210,.8)';
    ctx.fillText('sen', x + Math.cos(a) * (r + 15), y + Math.sin(a) * (r + 15) + 3);
    ctx.restore();
  };

  // ---------- seçme ----------
  Kule3D.prototype.pick = function (sx, sy) {
    var sim = this.sim();
    if (!this.faces) {   // WebGL: ışınla seç
      if (!sim || !sim.blocks || !this.eye) return null;
      var r = this.ray(sx, sy);
      return KH.KuleGL.pick(sim.blocks, r.o, r.d);
    }
    for (var i = this.faces.length - 1; i >= 0; i--) if (inPoly(sx, sy, this.faces[i].pts)) return this.faces[i];
    return null;
  };
  function inPoly(x, y, p) {
    var c = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) if (((p[i].y > y) !== (p[j].y > y)) && (x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x)) c = !c;
    return c;
  }

  // ---------- giriş ----------
  Kule3D.prototype.pos = function (e) { var r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  Kule3D.prototype.bind = function () {
    var self = this, cv = this.cv;
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('pointerdown', function (e) { self.down(e); });
    cv.addEventListener('pointermove', function (e) { self.move(e); });
    cv.addEventListener('pointerup', function (e) { self.up(e); });
    cv.addEventListener('pointercancel', function (e) { self.up(e); });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); self.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    window.addEventListener('resize', function () { if (self.open) self.resize(); });
    document.addEventListener('keydown', function (e) {
      if (!self.open || /INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
      var used = true;
      if (e.key === 'ArrowLeft' || e.key === 'a') self.yawT -= 0.25;
      else if (e.key === 'ArrowRight' || e.key === 'd') self.yawT += 0.25;
      else if (e.key === 'ArrowUp' || e.key === 'w') self.pitchT = clamp(self.pitchT + 0.12, 0.02, 1.45);
      else if (e.key === 'ArrowDown' || e.key === 's') self.pitchT = clamp(self.pitchT - 0.12, 0.02, 1.45);
      else if (e.key === '+' || e.key === '=') self.zoom(0.85);
      else if (e.key === '-' || e.key === '_') self.zoom(1.18);
      else if (e.key === 'PageUp' || e.key === 'q') self.tgtT[1] = clamp(self.tgtT[1] + 0.4, 0, self.towerTop() + 1.5);
      else if (e.key === 'PageDown' || e.key === 'z') self.tgtT[1] = clamp(self.tgtT[1] - 0.4, 0, self.towerTop() + 1.5);
      else if (e.key === 'r') self.resetCam();
      else if (e.key === 'Escape') self.hide();
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  };
  Kule3D.prototype.zoom = function (f) { this.distT = clamp(this.distT * f, 2.2, 20); };
  Kule3D.prototype.pan = function (dx, dy) {
    var k = this.dist / this.f;
    var t = add(this.tgtT, add(mul(this.right, -dx * k), mul(this.upv, dy * k)));
    var top = this.towerTop();
    t[0] = clamp(t[0], -3, 3); t[2] = clamp(t[2], -3, 3); t[1] = clamp(t[1], 0, top + 1.5);
    this.tgtT = t;
  };
  Kule3D.prototype.down = function (e) {
    var p = this.pos(e);
    this.ptrs[e.pointerId] = p;
    try { this.cv.setPointerCapture(e.pointerId); } catch (er) {}
    var ids = Object.keys(this.ptrs);
    if (ids.length === 2) {           // iki parmak: yakınlaş + kaydır
      if (this.drag && this.drag.kind === 'push') this.endPush();
      var a = this.ptrs[ids[0]], b = this.ptrs[ids[1]];
      this.drag = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), dist0: this.distT, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      return;
    }
    if (ids.length > 2) return;
    if (e.button === 2 || e.button === 1 || e.shiftKey) { this.drag = { kind: 'pan', x: p.x, y: p.y }; return; }
    var sess = this.o.session(), sim = sess && sess.sim;
    if (this.mine() && sim) {
      if (sim.state === 'carry') {
        this.carryAt(p);
        if (!sim.drop()) sess.hint('Bloğu kulenin üstündeki parlayan yuvaya getir.', true); else S.knock();
        return;
      }
      var f = this.pick(p.x, p.y);
      if (f && (sim.state === 'pick' || sim.state === 'push')) {
        if (sim.state === 'push' && f.i !== sim.sel) {
          var moved = KH.Phys.v.len(KH.Phys.v.sub(sim.blocks[sim.sel].p, sim.grabInfo.start));
          if (moved > 0.15) { sess.hint('Elini sürdüğün bloğu bitirmelisin!', true); return; }
          sim.release(); sim.state = 'pick'; sim.sel = -1;
        }
        if (sim.state === 'pick') {
          if (!sim.allowed(f.i)) { sess.hint('Bu bloğu alamazsın: en üst iki kattan (ve yerinden oynamış bloklardan) çekilmez.', true); return; }
          var b = sim.blocks[f.i], endSign;
          if (f.axis === 0) endSign = f.sign;
          else { var ax = b.R[0]; endSign = dot(ax, sub(this.eye, b.p)) > 0 ? 1 : -1; }
          sim.grab(f.i, endSign); S.tile();
        }
        if (sim.state === 'push') {
          this.drag = { kind: 'push', x0: p.x, y0: p.y, d0: sim.grabInfo.d };
          sim.setPush(sim.grabInfo.d);
          return;
        }
      }
    }
    this.drag = { kind: 'orbit', x: p.x, y: p.y };
  };
  Kule3D.prototype.carryAt = function (p) {
    var sim = this.sim(); if (!sim || sim.state !== 'carry') return;
    var slots = sim.carry.slots, h = (slots[0] ? slots[0].p[1] : 4) + 0.15;
    var w = this.planeHit(p.x, p.y, h);
    if (w) sim.carryTo(w[0], w[2]);
  };
  Kule3D.prototype.move = function (e) {
    var p = this.pos(e), prev = this.ptrs[e.pointerId];
    if (prev) this.ptrs[e.pointerId] = p;
    var dr = this.drag, sim = this.sim();
    if (dr && dr.kind === 'pinch') {
      var ids = Object.keys(this.ptrs); if (ids.length < 2) return;
      var a = this.ptrs[ids[0]], b = this.ptrs[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      this.distT = clamp(dr.dist0 * dr.d0 / d, 2.2, 20);
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      this.pan(mx - dr.mx, my - dr.my); dr.mx = mx; dr.my = my;
      return;
    }
    if (dr && dr.kind === 'orbit' && prev) {
      this.yawT -= (p.x - dr.x) * 0.0085;
      this.pitchT = clamp(this.pitchT + (p.y - dr.y) * 0.006, 0.02, 1.45);
      dr.x = p.x; dr.y = p.y; return;
    }
    if (dr && dr.kind === 'pan' && prev) { this.pan(p.x - dr.x, p.y - dr.y); dr.x = p.x; dr.y = p.y; return; }
    if (!this.mine() || !sim) { this.hover = -1; return; }
    if (dr && dr.kind === 'push' && sim.state === 'push') {
      var g = sim.grabInfo;
      var an = add(g.start, mul(g.a, g.s * 0.75));
      var P0 = this.P(an), P1 = this.P(add(an, g.a));
      var vx = P1.x - P0.x, vy = P1.y - P0.y, l = Math.hypot(vx, vy);
      var dd;
      if (l > 36) dd = ((p.x - dr.x0) * vx + (p.y - dr.y0) * vy) / (l * l);
      else {
        // blok bize doğru bakıyor: yukarı sürükle = içeri it, aşağı = çek
        var away = dot(g.a, this.fwd) >= 0 ? 1 : -1;
        dd = -(p.y - dr.y0) / 90 * away;
      }
      sim.setPush(dr.d0 + dd);
      if (Math.abs(sim.grabInfo.d - (dr.d0 + dd)) > 1e-6) dr.d0 = sim.grabInfo.d - dd;   // parmak kayar: geri çekmek hemen etki eder
      this.cv.style.cursor = 'grabbing';
      return;
    }
    if (sim.state === 'carry') { this.carryAt(p); this.cv.style.cursor = sim.carry.slot ? 'pointer' : 'move'; return; }
    if (sim.state === 'pick') {
      var f = this.pick(p.x, p.y);
      this.hover = f ? f.i : -1; sim.hover = this.hover;
      this.cv.style.cursor = f ? (sim.allowed(f.i) ? 'grab' : 'not-allowed') : 'default';
    } else this.cv.style.cursor = 'default';
  };
  Kule3D.prototype.endPush = function () { var sim = this.sim(); if (sim && sim.state === 'push') sim.release(); };
  Kule3D.prototype.up = function (e) {
    delete this.ptrs[e.pointerId];
    var dr = this.drag;
    if (dr && dr.kind === 'push') this.endPush();
    if (dr && dr.kind === 'pinch' && Object.keys(this.ptrs).length === 1) { var id = Object.keys(this.ptrs)[0], q = this.ptrs[id]; this.drag = { kind: 'orbit', x: q.x, y: q.y }; return; }
    this.drag = null;
  };

  KH.Kule3D = Kule3D;
})(window);
