/* Kahvehane — Kule fiziği ve mini oyun (blok seç, it/çek, üste koy).
   Sırası gelen oyuncunun tarayıcısı (ya da botları yöneten taraf) dünyayı çalıştırır ve
   durumu ~15 Hz yayınlar; diğerleri gelen anlık görüntüleri yumuşatarak gösterir. */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};
  var PH = KH.Phys, V = PH.v;
  var LEAD = 0.5, BL = 0.75, BH = 0.15, BW = 0.25, GAP = 0.505, LVH = 0.3;
  var FMAX = 340, KSPR = 420, KDMP = 22;

  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

  function KuleSim(opts) {
    this.opts = opts || {};
    this.world = null; this.blocks = [];
    this.role = 'view'; this.state = 'idle';
    this.towerId = -1;
    this.remote = null; this.finger = null; this.hover = -1; this.sel = -1;
    this.tremor = 0.006;
  }

  // ---------- kule kurulumu (tohumdan; her istemcide aynı) ----------
  KuleSim.prototype.build = function (towerId, seed, levels, snap) {
    var r = rng(seed || 1);
    var w = new PH.World({ g: -100, iter: 12, sub: 4 });
    w.add({ id: 'table', he: [9, 0.5, 9], p: [0, -0.5, 0], static: true, mu: 0.6 });
    this.blocks = [];
    for (var k = 0; k < levels; k++) {
      for (var i = 0; i < 3; i++) {
        var loose = k > 0 && r() < 0.42;
        var off = (i - 1) * GAP + (r() - 0.5) * 0.003;
        var odd = k % 2 === 1;
        var p = odd ? [off, k * LVH + BH, (r() - 0.5) * 0.01] : [(r() - 0.5) * 0.01, k * LVH + BH, off];
        var b = w.add({ id: 'b' + k + '_' + i, he: [BL, BH, BW], p: p, q: odd ? V.qaxis([0, 1, 0], Math.PI / 2) : [1, 0, 0, 0], mass: 1, mu: loose ? 0.1 : 0.45 });
        b.tone = r(); b.mid = i === 1;
        this.blocks.push(b);
      }
    }
    this.world = w;
    this.towerId = towerId;
    if (snap) w.restore(snap);
    w.asleep = true;
    this.state = 'idle'; this.sel = -1; this.hover = -1; this.finger = null; this.carry = null;
    this.remote = null;
    this.recordRest();
  };
  KuleSim.prototype.restore = function (snap) { if (this.world && snap) { this.world.restore(snap); this.world.asleep = true; this.recordRest(); } };
  KuleSim.prototype.snapshot = function () { return this.world ? this.world.snapshot() : null; };
  KuleSim.prototype.recordRest = function () { this.rest = this.blocks.map(function (b) { return { y: b.p[1], p: b.p.slice() }; }); };

  // ---------- katlar ----------
  KuleSim.prototype.levelOf = function (b) { return Math.round((b.p[1] - BH) / LVH); };
  KuleSim.prototype.isFlat = function (b) { return Math.abs(b.R[1][1]) > 0.9; };
  KuleSim.prototype.levelInfo = function () {
    var self = this, lv = {}, top = 0;
    this.blocks.forEach(function (b, i) {
      if (i === self.sel && (self.state === 'push' || self.state === 'carry')) return;
      var l = self.levelOf(b);
      (lv[l] = lv[l] || []).push(i);
      if (l > top) top = l;
    });
    return { lv: lv, top: top, topCount: (lv[top] || []).length };
  };
  KuleSim.prototype.allowed = function (i) {
    var info = this.levelInfo(), b = this.blocks[i], l = this.levelOf(b);
    var maxL = info.topCount >= 3 ? info.top - 1 : info.top - 2;
    return l <= maxL && l >= 0 && this.isFlat(b);
  };
  // üstte boş yuvalar
  KuleSim.prototype.slots = function () {
    var info = this.levelInfo(), self = this, top = info.top;
    var lvl = info.topCount >= 3 ? top + 1 : top;
    var odd = lvl % 2 === 1;
    var occ = (info.lv[lvl] || []).map(function (i) { var b = self.blocks[i]; return odd ? b.p[0] : b.p[2]; });
    var out = [];
    [-GAP, 0, GAP].forEach(function (off, k) {
      if (occ.some(function (o) { return Math.abs(o - off) < 0.25; })) return;
      // alttaki katın üstünü bul
      var below = (info.lv[lvl - 1] || []).map(function (i) { return self.blocks[i].p[1] + BH; });
      var y = (below.length ? Math.max.apply(null, below) : lvl * LVH) + BH + 0.03;
      out.push({ p: odd ? [off, y, 0] : [0, y, off], q: odd ? V.qaxis([0, 1, 0], Math.PI / 2) : [1, 0, 0, 0], level: lvl, k: k });
    });
    return out;
  };

  // ---------- tur ----------
  // o: { pid, local:bool, bot:bool, cur:{titrek,duman,tekel} }
  KuleSim.prototype.startTurn = function (o) {
    this.turn = o;
    this.role = 'sim';
    this.state = 'pick';
    this.sel = -1; this.finger = null; this.carry = null; this.attempts = 0;
    this.tremor = o.cur && o.cur.titrek ? 0.07 : 0.006;
    this.recordRest();
    this.turnStart = performance.now();
    if (o.bot) this.botPlan();
  };
  KuleSim.prototype.stopSim = function () { this.role = 'view'; this.state = 'idle'; this.turn = null; this.finger = null; this.sel = -1; this.carry = null; this.bot = null; };

  // seçilen bloğun ucu (kameraya bakan uç ya da verilen işaret)
  KuleSim.prototype.grab = function (i, endSign) {
    var b = this.blocks[i];
    this.sel = i; this.state = 'push';
    var a = V.toWorld(b.R, [1, 0, 0]);
    this.grabInfo = { a: a, s: endSign, local: [endSign * BL, 0, 0], start: b.p.slice(), d: 0 };
    this.finger = { on: true, target: V.add(b.p, V.mul(a, endSign * BL)) };
    this.world.wake();
    if (this.opts.onGrab) this.opts.onGrab(true);
  };
  KuleSim.prototype.release = function () { if (this.finger) this.finger.on = false; };
  // d: blok ekseni boyunca hedef yer değiştirme (fizik birimi); iterken -s yönünde artar
  KuleSim.prototype.setPush = function (d) {
    var g = this.grabInfo; if (!g) return;
    if (this.turn && this.turn.cur && this.turn.cur.tekel) d = g.s > 0 ? Math.min(d, 0) : Math.max(d, 0);   // yalnızca itebilir
    d = Math.max(-2.4, Math.min(2.4, d));
    var b = this.blocks[this.sel];
    // parmak bloğun çok önüne geçemez: fare ne kadar hızlı giderse gitsin itiş yumuşak kalır
    if (b) { var cur = V.dot(V.sub(b.p, g.start), g.a); d = Math.max(cur - LEAD, Math.min(cur + LEAD, d)); }
    g.d = d;
    var anchor0 = V.add(g.start, V.mul(g.a, g.s * BL));
    this.finger.on = true;
    this.finger.target = V.add(anchor0, V.mul(g.a, d));
  };
  KuleSim.prototype.anchorWorld = function () {
    var b = this.blocks[this.sel]; if (!b) return null;
    return V.add(b.p, V.toWorld(b.R, this.grabInfo.local));
  };

  // ---------- adım ----------
  KuleSim.prototype.update = function (dt, t) {
    if (!this.world) return;
    if (this.role !== 'sim') { this.updateView(dt); return; }
    var w = this.world, self = this;
    if (this.bot) this.botStep(dt, t);
    // parmak kuvveti (titreme dahil)
    if (this.state === 'push' && this.finger && this.finger.on) {
      var b = this.blocks[this.sel], an = this.anchorWorld();
      var tr = this.tremor, tt = t / 1000;
      var jitter = [Math.sin(tt * 47) * tr + Math.sin(tt * 13.3) * tr * 0.6, Math.sin(tt * 31) * tr * 0.5, Math.cos(tt * 41) * tr + Math.sin(tt * 9.7) * tr * 0.6];
      var tgt = V.add(this.finger.target, jitter);
      this.finger.pos = an;
      var r = V.sub(an, b.p);
      var va = V.add(b.v, V.cross(b.w, r));
      var F = V.sub(V.mul(V.sub(tgt, an), KSPR), V.mul(va, KDMP));
      var fl = V.len(F); if (fl > FMAX) F = V.mul(F, FMAX / fl);
      w.applyForce(b, F, an);
      // tamamen dışarı çıktı mı?
      var u = V.dot(V.sub(b.p, [0, b.p[1], 0]), this.grabInfo.a);
      if (Math.abs(u) > 1.42) this.beginCarry();
    } else if (this.state === 'push' && this.finger) {
      this.finger.pos = this.anchorWorld();
    }
    if (this.state === 'carry') this.updateCarry(dt, t);
    w.step(Math.min(dt / 1000, 1 / 40));
    // çöküş denetimi
    if (this.state === 'push' || this.state === 'carry' || this.state === 'settle' || this.state === 'shake') {
      if (this.collapsed()) {
        this.state = 'fallen'; this.fallT = t; this.finger = null;
        if (this.opts.onFall) this.opts.onFall();
      }
    }
    if (this.state === 'settle' && (t - this.settleT > 900 && (w.asleep || t - this.settleT > 3200))) {
      this.state = 'done';
      var info = this.levelInfo();
      if (this.opts.onPlaced) this.opts.onPlaced({ snap: this.snapshot(), level: this.pickedLevel, mid: this.pickedMid, levels: info.top + 1 });
    }
    if (this.state === 'shake' && t - this.shakeT > 2600) { this.state = this.shakePrev || 'pick'; this.recordRest(); if (this.opts.onShakeDone) this.opts.onShakeDone(); }
    if (this.state === 'fallen' && t - this.fallT > 1700) {
      this.state = 'done';
      if (this.opts.onCollapse) this.opts.onCollapse({ snap: this.snapshot(), punch: !!this.punching });
    }
    // yayın
    if (!this.lastSend || t - this.lastSend > 66) {
      this.lastSend = t;
      if (this.opts.onStream && (!w.asleep || this.state === 'carry' || this.finger)) {
        this.opts.onStream({ t: 'kule', tid: this.towerId, snap: this.snapshot(), sel: this.sel, st: this.state, f: this.finger && this.finger.pos ? this.finger.pos.map(function (x) { return +x.toFixed(3); }) : null, slot: this.carry && this.carry.slot ? this.carry.slot.k : null });
      }
    }
  };
  KuleSim.prototype.collapsed = function () {
    var self = this;
    return this.blocks.some(function (b, i) {
      if (i === self.sel && (self.state === 'push' || self.state === 'carry')) return false;
      var rs = self.rest[i]; if (!rs) return false;
      if (b.p[1] < rs.y - 0.22) return true;
      if (Math.abs(b.R[1][1]) < 0.8) return true;
      return false;
    });
  };

  // ---------- taşıma ve koyma ----------
  KuleSim.prototype.beginCarry = function () {
    var b = this.blocks[this.sel];
    this.pickedLevel = Math.round((this.rest[this.sel].y - BH) / LVH);
    this.pickedMid = Math.abs(this.grabInfo && (Math.abs(this.grabInfo.a[0]) > 0.5 ? this.rest[this.sel].p[2] : this.rest[this.sel].p[0])) < 0.2;
    b.ghost = true; b.kin = true; b.v = [0, 0, 0]; b.w = [0, 0, 0];
    this.state = 'carry';
    var slots = this.slots();
    var top = slots.length ? slots[0].p[1] : b.p[1];
    this.carry = { p: b.p.slice(), q: b.q.slice(), hover: [b.p[0], top + 0.9, b.p[2]], slot: null, slots: slots };
    this.finger = null;
    if (this.opts.onCarry) this.opts.onCarry();
  };
  // fare: taşıma düzlemindeki hedef (fizik koordinatı)
  KuleSim.prototype.carryTo = function (x, z) {
    if (this.state !== 'carry') return;
    var c = this.carry, best = null, bd = 0.9;
    c.slots.forEach(function (s) { var d = Math.hypot(s.p[0] - x, s.p[2] - z); if (d < bd) { bd = d; best = s; } });
    c.slot = best;
    var y = (c.slots[0] ? c.slots[0].p[1] : 1) + 0.9;
    c.hover = best ? [best.p[0], best.p[1] + 0.45, best.p[2]] : [x, y, z];
  };
  KuleSim.prototype.updateCarry = function (dt, t) {
    var c = this.carry, b = this.blocks[this.sel];
    var tr = this.tremor * 1.6, tt = t / 1000;
    var tgt = V.add(c.hover, [Math.sin(tt * 43) * tr, Math.sin(tt * 29) * tr * 0.5, Math.cos(tt * 37) * tr]);
    var k = Math.min(1, dt / 120);
    var np = V.add(b.p, V.mul(V.sub(tgt, b.p), k));
    b.v = V.mul(V.sub(np, b.p), 1000 / Math.max(1, dt));
    b.p = np;
    if (c.slot) {
      // yuvanın yönüne doğru dön
      var q = c.slot.q, d = b.q[0] * q[0] + b.q[1] * q[1] + b.q[2] * q[2] + b.q[3] * q[3];
      var qs = d < 0 ? q.map(function (x) { return -x; }) : q;
      b.q = V.qnorm([b.q[0] + (qs[0] - b.q[0]) * k, b.q[1] + (qs[1] - b.q[1]) * k, b.q[2] + (qs[2] - b.q[2]) * k, b.q[3] + (qs[3] - b.q[3]) * k]);
    }
    b.update();
  };
  KuleSim.prototype.drop = function () {
    if (this.state !== 'carry' || !this.carry.slot) return false;
    var b = this.blocks[this.sel], s = this.carry.slot;
    var tr = this.tremor;
    b.p = [s.p[0] + (Math.random() - 0.5) * tr * 2, s.p[1], s.p[2] + (Math.random() - 0.5) * tr * 2];
    b.q = s.q.slice(); b.update();
    b.v = [0, -0.5, 0]; b.w = [0, 0, 0];
    b.ghost = false; b.kin = false;
    this.world.cache = {};
    this.world.wake();
    this.state = 'settle'; this.settleT = performance.now();
    var keep = this.sel; this.sel = -1;
    // yeni dinlenme konumu: konan blok kendi yuvası
    this.rest[keep] = { y: s.p[1] - 0.03, p: s.p.slice() };
    return true;
  };

  // ---------- masaya yumruk ----------
  KuleSim.prototype.punch = function (strength, seed) {
    if (!this.world) return;
    var r = rng(seed || 7);
    this.world.wake();
    this.blocks.forEach(function (b) {
      if (b.kin) return;
      var h = b.p[1];
      b.v = V.add(b.v, [(r() - 0.5) * 1.6 * strength, 1.2 * strength * (0.6 + r() * 0.4), (r() - 0.5) * 1.6 * strength]);
      b.w = V.add(b.w, [(r() - 0.5) * 0.6, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6]);
    });
    if (this.role === 'sim') { this.shakePrev = this.state === 'shake' ? this.shakePrev : this.state; this.state = 'shake'; this.shakeT = performance.now(); this.punching = true; }
  };

  // ---------- izleyici: gelen görüntülere yumuşak geçiş ----------
  KuleSim.prototype.remoteIn = function (m) {
    if (this.role === 'sim' || m.tid !== this.towerId) return;
    this.remote = m; this.remoteAt = performance.now();
    this.finger = m.f ? { pos: m.f, on: true } : null;
    this.sel = m.sel;
    this.remoteState = m.st;
  };
  KuleSim.prototype.updateView = function (dt) {
    var m = this.remote; if (!m || !m.snap) return;
    var k = Math.min(1, dt / 70), s = m.snap, j = 0;
    this.blocks.forEach(function (b) {
      if (j + 7 > s.length) return;
      b.p = [b.p[0] + (s[j] - b.p[0]) * k, b.p[1] + (s[j + 1] - b.p[1]) * k, b.p[2] + (s[j + 2] - b.p[2]) * k];
      var q = [s[j + 3], s[j + 4], s[j + 5], s[j + 6]], d = b.q[0] * q[0] + b.q[1] * q[1] + b.q[2] * q[2] + b.q[3] * q[3];
      if (d < 0) q = q.map(function (x) { return -x; });
      b.q = V.qnorm([b.q[0] + (q[0] - b.q[0]) * k, b.q[1] + (q[1] - b.q[1]) * k, b.q[2] + (q[2] - b.q[2]) * k, b.q[3] + (q[3] - b.q[3]) * k]);
      b.update(); j += 7;
    });
  };

  // ---------- bot eli ----------
  KuleSim.prototype.botPlan = function () {
    var self = this, cands = [];
    var info = this.levelInfo();
    this.blocks.forEach(function (b, i) {
      if (!self.allowed(i)) return;
      var l = self.levelOf(b), mates = info.lv[l] || [];
      var odd = l % 2 === 1, off = odd ? b.p[0] : b.p[2];
      var sc = Math.random() * 1.5;
      if (b.mu < 0.2 && Math.random() < 0.75) sc += 3;            // gevşek olanı "yoklayarak" bulur
      if (mates.length === 3 && Math.abs(off) < 0.2) sc += 1;      // tam katta orta blok güvenli
      if (mates.length === 2 && Math.abs(off) > 0.2) {
        var other = mates.filter(function (x) { return x !== i; })[0], ob = self.blocks[other];
        var oo = odd ? ob.p[0] : ob.p[2];
        if (Math.abs(oo) > 0.2) sc -= 6;                            // tek kenar kalır: tehlikeli
      }
      if (l < 2) sc -= 1;
      cands.push({ i: i, sc: sc });
    });
    cands.sort(function (a, b) { return b.sc - a.sc; });
    this.bot = { cands: cands, ci: 0, phase: 'reach', t: 0, d: 0, stuck: 0 };
  };
  KuleSim.prototype.botStep = function (dt, t) {
    var bt = this.bot; if (!bt) return;
    bt.t += dt;
    if (this.state === 'pick') {
      if (bt.t < 700) return;
      var c = bt.cands[bt.ci];
      if (!c) { bt.giveUp = true; c = bt.cands[0]; if (!c) return; }
      var b = this.blocks[c.i];
      var a = V.toWorld(b.R, [1, 0, 0]);
      this.grab(c.i, Math.random() < 0.5 ? 1 : -1);
      bt.d = 0; bt.t = 0; bt.stuck = 0;
      return;
    }
    if (this.state === 'push') {
      var g = this.grabInfo, b2 = this.blocks[this.sel];
      var along = V.dot(V.sub(b2.p, g.start), V.mul(g.a, -g.s));    // itme yönünde ilerleme
      // kuvveti yavaşça artır (yokla); blok kaymıyorsa sıkıdır
      bt.lead = Math.min(0.72, (bt.lead || 0) + 0.8 * dt / 1000);
      this.setPush(-g.s * (Math.max(0, along) + bt.lead));
      if (bt.lead > 0.6 && along < 0.06) bt.stuck += dt; else bt.stuck = 0;
      if (bt.stuck > 250 && bt.ci < 5) {
        // sıkı blok: bırak, başkasını dene
        this.release(); this.state = 'pick'; this.sel = -1; this.finger = null; bt.ci++; bt.t = 0; bt.lead = 0; bt.stuck = 0;
        this.recordRest();
      }
      return;
    }
    if (this.state === 'carry') {
      if (!bt.slot) { var ss = this.carry.slots; bt.slot = ss[Math.floor(Math.random() * ss.length)]; bt.ct = 0; }
      bt.ct = (bt.ct || 0) + dt;
      if (bt.slot) this.carryTo(bt.slot.p[0] + (Math.random() - 0.5) * 0.05, bt.slot.p[2] + (Math.random() - 0.5) * 0.05);
      if (bt.ct > 1100) { this.drop(); this.bot = null; }
    }
  };

  KuleSim.dims = { BL: BL, BH: BH, BW: BW, LVH: LVH };
  KH.KuleSim = KuleSim;
  if (typeof module !== 'undefined') module.exports = KuleSim;
})(typeof window !== 'undefined' ? window : globalThis);
