/* Kahvehane — Kule fiziği ve mini oyun (blok seç, it/çek, üste koy).
   Sırası gelen oyuncunun tarayıcısı (ya da botları yöneten taraf) dünyayı çalıştırır ve
   durumu ~15 Hz yayınlar; diğerleri gelen anlık görüntüleri yumuşatarak gösterir. */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};
  var PH = KH.Phys, V = PH.v;
  var LEAD = 0.55, BL = 0.75, BH = 0.15, BW = 0.25, GAP = 0.505, LVH = 0.3;
  var FMAX = 340, KSPR = 520, KDMP = 26;
  // sürtünme: dinlenen kule sağlam; yalnızca elle oynanan bloğun temasları onun "tutunmasına" göre
  var MU_REST = 0.55, MU_TABLE = 0.6, GRIP = { loose: 0.06, mid: 0.16, tight: 0.34 };
  // gevşek blok üstündeki yükü taşımaz: sürtünmesi yükten bağımsız küçük bir değerle sınırlı (temas başına N)
  var CAP = { loose: 2.6, mid: 7.5, tight: 0 };
  var STEP = 1 / 60;     // fizik HEP bu adımla ilerler: kare hızı oynayınca yığın bozulmasın
  var GRIP_OUT = 0.16;   // ucu bu kadar dışarı çıkınca parmakla tutup çekebilirsin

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
    var w = new PH.World({ g: -100, iter: 6, sub: 8 });
    w.linDamp = 0.6; w.angDamp = 2; w.jitV = 0.01; w.jitW = 0.02;
    w.add({ id: 'table', he: [9, 0.5, 9], p: [0, -0.5, 0], static: true, mu: 0.6 });
    this.blocks = [];
    for (var k = 0; k < levels; k++) {
      for (var i = 0; i < 3; i++) {
        var loose = k > 0 && r() < 0.42;
        var off = (i - 1) * GAP + (r() - 0.5) * 0.003;
        var odd = k % 2 === 1;
        var p = odd ? [off, k * LVH + BH, (r() - 0.5) * 0.01] : [(r() - 0.5) * 0.01, k * LVH + BH, off];
        var b = w.add({ id: 'b' + k + '_' + i, he: [BL, BH, BW], p: p, q: odd ? V.qaxis([0, 1, 0], Math.PI / 2) : [1, 0, 0, 0], mass: 1, mu: MU_REST });
        b.tone = r(); b.mid = i === 1;
        b.loose = loose;
        b.kind = loose ? 'loose' : (b.tone < 0.45 ? 'mid' : 'tight');
        b.grip = GRIP[b.kind]; b.cap = CAP[b.kind];
        this.blocks.push(b);
      }
    }
    this.world = w;
    var self = this;
    // yalnızca parmak üstündeyken kaygan: bırakılan blok yerinde tutunur
    function active() { return self.state === 'push' && self.sel >= 0 && self.finger && self.finger.on ? self.blocks[self.sel] : null; }
    w.muFn = function (A, B) {
      var act = active();
      if (act && (A === act || B === act)) {
        var o = A === act ? B : A;
        return o.static ? MU_TABLE * 0.6 : act.grip;
      }
      if (A.static || B.static) return MU_TABLE;
      return MU_REST;
    };
    w.capFn = function (A, B) {
      var act = active();
      if (act && (A === act || B === act)) { var o = A === act ? B : A; return o.static ? 0 : act.cap; }
      return 0;
    };
    this.towerId = towerId;
    if (snap) w.restore(snap);
    w.prime(STEP, 12);
    w.asleep = true; this.acc = 0; this.freezeLim = -1;
    this.state = 'idle'; this.sel = -1; this.hover = -1; this.finger = null; this.carry = null;
    this.remote = null;
    this.recordRest();
  };
  KuleSim.prototype.restore = function (snap) { if (this.world && snap) { this.world.restore(snap); this.world.prime(STEP, 12); this.world.asleep = true; this.acc = 0; this.recordRest(); } };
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
    this.punching = false; this.retries = 0; this.feel = null; this.placedIdx = -1;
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
    this.grabInfo = { a: a, s: endSign, local: [endSign * BL, 0, 0], start: b.p.slice(), q0: b.q.slice(), d: 0 };
    this.finger = { on: true, target: V.add(b.p, V.mul(a, endSign * BL)) };
    this.world.wake();
    if (this.opts.onGrab) this.opts.onGrab(true);
  };
  KuleSim.prototype.release = function () { if (this.finger) this.finger.on = false; };
  // d: blok ekseni boyunca hedef yer değiştirme (fizik birimi); iterken -s yönünde artar
  KuleSim.prototype.setPush = function (d) {
    var g = this.grabInfo; if (!g || this.state !== 'push' || !this.finger) return;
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
    this.updateFreeze();
    if (this.state === 'carry') this.updateCarry(dt, t);
    // sabit adım: geçen süre kadar eşit adım at; cihaz yetişemiyorsa adımı bozma, biraz ağır çekim oyna
    if (dt > 15 && dt < 18.5) dt = STEP * 1000;
    this.acc = Math.min((this.acc || 0) + dt / 1000, STEP * 3.5);
    var most = !this.stepMs ? 3 : Math.max(1, Math.min(3, Math.floor(26 / this.stepMs)));
    for (var n = 0; n < most && this.acc >= STEP - 1e-6; n++) { this.acc -= STEP; this.substep(); }
    if (this.acc > STEP) this.acc = STEP;
    this.judge(t);
  };
  KuleSim.prototype.substep = function () {
    var w = this.world, t = this.simT = (this.simT || 0) + STEP * 1000;
    // parmak kuvveti (titreme dahil)
    if (this.state === 'push' && this.finger && this.finger.on) {
      var b = this.blocks[this.sel], an = this.anchorWorld(), g = this.grabInfo;
      var tr = this.tremor, tt = t / 1000;
      var jitter = [Math.sin(tt * 47) * tr + Math.sin(tt * 13.3) * tr * 0.6, Math.sin(tt * 31) * tr * 0.5, Math.cos(tt * 41) * tr + Math.sin(tt * 9.7) * tr * 0.6];
      var tgt = V.add(this.finger.target, jitter);
      this.finger.pos = an;
      var r = V.sub(an, b.p);
      var va = V.add(b.v, V.cross(b.w, r));
      var F = V.sub(V.mul(V.sub(tgt, an), KSPR), V.mul(va, KDMP));
      // parmak bloğu yalnızca ucundan İTER; çekmek için uç kuleden yeterince çıkmış olmalı (tutulabilir)
      var pushDir = V.mul(g.a, -g.s), fAx = V.dot(F, pushDir);
      var u = V.dot(V.sub(b.p, [0, b.p[1], 0]), g.a);
      var out = g.s * u + BL - 0.76;              // tutulan ucun kuleden taşan kısmı
      var canGrip = out > GRIP_OUT && !(this.turn && this.turn.cur && this.turn.cur.tekel);
      var lat = V.sub(F, V.mul(pushDir, fAx));
      if (fAx < 0 && !canGrip) fAx = 0;            // tutamıyorsan çekemezsin: parmak uçtan ayrılır
      // yanal kuvvet: itiyorsan sürtünme kadar (parmak ucu kayar), tutuyorsan daha fazlası
      var latMax = canGrip ? 0.8 * Math.abs(fAx) + 25 : 0.45 * Math.abs(fAx);
      var ll = V.len(lat); if (ll > latMax) lat = V.mul(lat, latMax / (ll || 1));
      F = V.add(V.mul(pushDir, fAx), lat);
      var fl = V.len(F); if (fl > FMAX) F = V.mul(F, FMAX / fl);
      if (fl > 0.5) w.applyForce(b, F, an); else w.wake();
      // yarısından çoğu çıkan bloğun ağırlığını el taşır: içerdeki ucu kalkıp üstteki bloğu devirmesin
      var hold = Math.max(0, Math.min(1, (Math.abs(u) - 0.45) / 0.25));
      if (hold > 0) {
        w.applyForce(b, [0, -w.g * hold, 0]);
        var q0 = g.q0, dq = V.qmul(q0, [b.q[0], -b.q[1], -b.q[2], -b.q[3]]), sg = dq[0] < 0 ? -2 : 2;
        for (var k = 0; k < 3; k++) b.w[k] += (dq[k + 1] * sg * 12 - b.w[k]) * 0.35 * hold;
      }
      // direnç hissi: ne kadar kuvvet, ne kadar kayma
      var spd = Math.abs(V.dot(b.v, g.a));
      var f01 = Math.min(1, V.len(F) / FMAX);
      this.feel = { f: (this.feel ? this.feel.f * 0.85 : 0) + f01 * 0.15, slide: (this.feel ? this.feel.slide * 0.85 : 0) + Math.min(1, spd / 0.8) * 0.15, grip: canGrip, out: out, pulling: fAx < 0 };
      // tamamen dışarı çıktı mı?
      if (Math.abs(u) > 1.42) this.beginCarry();
    } else if (this.state === 'push' && this.finger) {
      this.finger.pos = this.anchorWorld();
      if (this.feel) { this.feel.f *= 0.9; this.feel.slide *= 0.9; }
    }
    // bırakırken el bloğu bir an tutar: oturana kadar sönüm
    if (this.state === 'settle' && this.placedIdx >= 0 && performance.now() < this.holdUntil) {
      var pb = this.blocks[this.placedIdx];
      pb.v = V.mul(pb.v, 0.6); pb.w = V.mul(pb.w, 0.6);
    }
    var t0 = (typeof performance !== 'undefined' && performance.now) ? Date.now() : 0;
    w.step(STEP);
    if (!w.asleep && t0) { var ms = Date.now() - t0; this.stepMs = this.stepMs == null ? ms : this.stepMs * 0.92 + ms * 0.08; }
  };
  KuleSim.prototype.judge = function (t) {
    var w = this.world;
    // çöküş denetimi
    if (this.state === 'push' && this.sel >= 0 && this.rest[this.sel] && this.blocks[this.sel].p[1] < this.rest[this.sel].y - 0.22 && !this.collapsed()) {
      // elindeki blok kuleden kayıp düştü ama kule ayakta: bloğu al, üste koy
      this.beginCarry();
      if (this.opts.onSlip) this.opts.onSlip();
    }
    if (this.state === 'pick' || this.state === 'push' || this.state === 'carry' || this.state === 'settle' || this.state === 'shake') {
      var fallen = this.fallenList();
      if (fallen.length) {
        if (this.state === 'settle' && fallen.length === 1 && fallen[0] === this.placedIdx && this.retries < 5) {
          // yalnızca koyduğun blok düştü: tekrar koyma hakkı
          this.retries++;
          this.sel = this.placedIdx;
          this.rest[this.sel] = this.carryRest || this.rest[this.sel];
          this.beginCarry(true);
          if (this.opts.onRetry) this.opts.onRetry(this.retries);
        } else {
          // eldeki blok da düşsün (yoksa son hızıyla uçup gider)
          if (this.state === 'carry') { var hb = this.blocks[this.sel]; hb.kin = false; hb.ghost = false; hb.v = [0, 0, 0]; hb.w = [0, 0, 0]; }
          this.state = 'fallen'; this.fallT = t; this.finger = null;
          if (this.opts.onFall) this.opts.onFall();
        }
      }
    }
    if (this.state === 'settle' && (t - this.settleT > 900 && (w.asleep || t - this.settleT > 6000))) {
      this.state = 'done';
      var info = this.levelInfo();
      if (this.opts.onPlaced) this.opts.onPlaced({ snap: this.snapshot(), level: this.pickedLevel, mid: this.pickedMid, levels: info.top + 1 });
    }
    if (this.state === 'shake' && t - this.shakeT > 2600) {
      // yumruk kartı: kule ayakta kaldıysa sıra geçer (oynayan çekmez)
      this.state = this.punching ? 'wait' : (this.shakePrev || 'pick');
      this.recordRest();
      if (this.opts.onShakeDone) this.opts.onShakeDone(!!this.punching);
    }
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
  KuleSim.prototype.fallenList = function () {
    var self = this, out = [];
    this.blocks.forEach(function (b, i) {
      if (i === self.sel && (self.state === 'push' || self.state === 'carry')) return;
      var rs = self.rest[i]; if (!rs) return;
      if (b.p[1] < rs.y - 0.22 || Math.abs(b.R[1][1]) < 0.8) out.push(i);
    });
    return out;
  };
  KuleSim.prototype.collapsed = function () { return this.fallenList().length > 0; };
  // Oynanan katın epey altındaki bloklar gerçekte kıpırdamaz: onları dondur (yığın kısalır → sağlam ve hızlı).
  // Çöküşte, sarsıntıda ya da izlemede hepsi serbest.
  KuleSim.prototype.updateFreeze = function () {
    var st = this.state, lim = -1;
    if (st === 'push' || st === 'carry') { var lv = this.rest && this.rest[this.sel] ? Math.round((this.rest[this.sel].y - BH) / LVH) : -1; lim = lv - 2; }
    else if (st === 'settle') { var l2 = this.carryRest ? Math.round((this.carryRest.y - BH) / LVH) : -1; lim = l2 - 2; }
    if (this.freezeLim === lim) return;
    this.freezeLim = lim;
    var self = this;
    this.blocks.forEach(function (b, i) {
      var r = self.rest && self.rest[i], l = r ? Math.round((r.y - BH) / LVH) : 99;
      var f = lim >= 0 && l <= lim && !b.ghost && i !== self.sel;
      if (f && !b.frozen) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
      b.frozen = f;
    });
    // duran kuleye dokunulmadıysa uyandırma: kimse ellemeden tuğla kıpırdamaz
    if (this.world && lim >= 0) this.world.wake();
  };

  // ---------- taşıma ve koyma ----------
  KuleSim.prototype.beginCarry = function (retry) {
    var b = this.blocks[this.sel];
    if (!retry) {
      this.pickedLevel = Math.round((this.rest[this.sel].y - BH) / LVH);
      this.pickedMid = Math.abs(this.grabInfo && (Math.abs(this.grabInfo.a[0]) > 0.5 ? this.rest[this.sel].p[2] : this.rest[this.sel].p[0])) < 0.2;
      this.carryRest = this.rest[this.sel];
    }
    this.feel = null;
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
    // el bloğu yavaşça bırakır: yuvanın hemen üstüne, hızsız; titreyen el biraz kaydırır
    b.p = [s.p[0] + (Math.random() - 0.5) * tr * 2, s.p[1] - 0.024, s.p[2] + (Math.random() - 0.5) * tr * 2];
    b.q = s.q.slice(); b.update();
    b.v = [0, -0.05, 0]; b.w = [0, 0, 0];
    this.holdUntil = performance.now() + 380;
    b.ghost = false; b.kin = false;
    this.world.forget(b);
    this.world.wake();
    this.state = 'settle'; this.settleT = performance.now();
    var keep = this.sel; this.sel = -1; this.placedIdx = keep;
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
      if (mates.length < 2) return;                                // kattaki son blok: çekersen kule kesin yıkılır
      var odd = l % 2 === 1, off = odd ? b.p[0] : b.p[2];
      var sc = Math.random() * 1.5;
      if (b.loose && Math.random() < 0.75) sc += 3; else if (b.kind === 'mid' && Math.random() < 0.5) sc += 1.5;            // gevşek olanı "yoklayarak" bulur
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
      if (bt.ct > 1100) { this.drop(); bt.slot = null; }   // blok düşer de geri ele gelirse bot yeniden dener
    }
  };

  KuleSim.dims = { BL: BL, BH: BH, BW: BW, LVH: LVH };
  KuleSim.GRIP = GRIP;
  KH.KuleSim = KuleSim;
  if (typeof module !== 'undefined') module.exports = KuleSim;
})(typeof window !== 'undefined' ? window : globalThis);
