/* Kahvehane — Kule sahnesi: kahvehane masasının ortasında döner tabla üstünde ahşap kule.
   Bloklar kutu fiziğinden gelir; yüzeyler derinliğe göre sıralanıp çizilir. */
(function (root) {
  'use strict';
  var KH = root.KH, A = KH.Avatar, S = KH.Sfx, U = KH.SceneUtil, Scene = KH.Scene, KU = KH.Kule;
  var TAU = U.TAU, sleep = U.sleep, rr = U.rr;
  var SC = 0.62;                      // fizik birimi -> sahne birimi
  var FACES = [[0, 4, 6, 2, 0, -1], [1, 3, 7, 5, 0, 1], [0, 1, 5, 4, 1, -1], [2, 6, 7, 3, 1, 1], [0, 2, 3, 1, 2, -1], [4, 5, 7, 6, 2, 1]];
  var LIGHT = (function () { var l = [-0.45, 1, 0.55], n = Math.sqrt(l[0] * l[0] + l[1] * l[1] + l[2] * l[2]); return [l[0] / n, l[1] / n, l[2] / n]; })();

  function KuleScene(cv, opts) {
    Scene.call(this, cv, opts);
    this.sim = null;
    this.yaw = 0.42; this.yawT = 0.42;
    this.faceList = []; this.lastCard = null;
    this.localGlass = { x: 3.3, z: 1.2 };
  }
  KuleScene.prototype = Object.create(Scene.prototype);
  KuleScene.prototype.constructor = KuleScene;

  KuleScene.prototype.sync = function (view) {
    var needLayout = !this.view || this.view.players.length !== view.players.length || this.view.me !== view.me ||
      view.players.some(function (p, i) { return !this.view.players[i] || this.view.players[i].id !== p.id; }, this);
    this.view = view;
    if (needLayout) this.layout(view);
    var self = this;
    view.players.forEach(function (p) { var s = self.seatByPid[p.id]; if (s) { s.count = p.cards; s.name = p.name; } });
    this.timerStart = performance.now();
  };
  KuleScene.prototype.prepare = function (view) {
    if (!this.view || this.view.players.length !== view.players.length) { this.view = view; this.layout(view); }
  };

  // fizik -> sahne (döner tabla açısı uygulanır)
  KuleScene.prototype.toScene = function (p) {
    var c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    var x = p[0] * SC, z = p[2] * SC;
    return { x: x * c - z * s, y: p[1] * SC, z: x * s + z * c };
  };
  KuleScene.prototype.fromSceneXZ = function (x, z) {
    var c = Math.cos(-this.yaw), s = Math.sin(-this.yaw);
    return [(x * c - z * s) / SC, (x * s + z * c) / SC];
  };
  KuleScene.prototype.rotVec = function (v) {
    var c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
  };

  // masanın ortası: döner tabla (kule, oturanların kollarının ÖNÜNDE çizilir: drawExtras)
  KuleScene.prototype.drawDeck = function (ctx, t) {
    this.yaw += (this.yawT - this.yaw) * 0.12;
    this.drawTurntable(ctx);
  };
  KuleScene.prototype.drawExtras = function (ctx, t) {
    var sim = this.sim;
    this.faceList = [];
    if (!sim || !sim.world) return;
    var self = this, cam = this.cam.pos;
    var myTurn = this.view && this.view.turn === this.view.me && this.view.phase === 'play';
    var GL = KH.KuleGL && KH.KuleGL.get();
    if (GL && GL.ok) {
      var st = sim.role === 'sim' ? sim.state : sim.remoteState, picking = myTurn && sim.state === 'pick' && sim.role === 'sim';
      var items = sim.blocks.map(function (b, i) {
        var hov = picking && sim.hover === i, sel = sim.sel === i && (st === 'push' || st === 'carry');
        var ok = !hov || sim.allowed(i);
        return { b: b, hi: sel ? [0.16, 0.12, 0.02] : hov ? (ok ? [0.12, 0.1, 0.06] : [0.2, 0, 0]) : null, alpha: b.ghost ? 0.88 : 1 };
      });
      GL.render({ W: this.W, H: this.H, dpr: this.dpr, cam: { pos: this.cam.pos, f: this.cam.f, r: this.cam.r, u: this.cam.u, focal: this.focal, cx: this.cx, cy: this.cy }, world: KH.KuleGL.worldYaw(this.yaw, SC), items: items, light: LIGHT });
      ctx.drawImage(GL.cv, 0, 0, this.W, this.H);
      this.faceList = null;
      if (sim.carry && sim.carry.slot && sim.state === 'carry') this.drawGhost(ctx, sim.carry.slot);
      this.drawTurnHand(ctx, t);
      if (this.view && this.view.cur && this.view.cur.duman && myTurn) this.smokeAround(ctx, t);
      return;
    }
    var items = sim.blocks.map(function (b, i) {
      var cs = b.corners().map(function (c) { return self.toScene(c); });
      var ctr = self.toScene(b.p);
      return { b: b, i: i, cs: cs, ctr: ctr, d: self.P(ctr.x, ctr.y, ctr.z).z };
    });
    items.sort(function (a, b) { return b.d - a.d; });
    items.forEach(function (it) {
      var b = it.b, sp = it.cs.map(function (c) { return self.P(c.x, c.y, c.z); });
      var hov = myTurn && sim.hover === it.i && sim.state === 'pick';
      var sel = sim.sel === it.i && (sim.state === 'push' || sim.state === 'carry' || (sim.role === 'view' && sim.remoteState === 'push'));
      var carrying = sim.sel === it.i && (sim.state === 'carry' || (sim.role === 'view' && sim.remoteState === 'carry'));
      FACES.forEach(function (f, fi) {
        var ax = [b.R[f[4]][0] * f[5], b.R[f[4]][1] * f[5], b.R[f[4]][2] * f[5]];
        var n = self.rotVec(ax);
        var c = it.cs[f[0]], c2 = it.cs[f[2]];
        var mid = { x: (c.x + c2.x) / 2, y: (c.y + c2.y) / 2, z: (c.z + c2.z) / 2 };
        var vis = n[0] * (cam[0] - mid.x) + n[1] * (cam[1] - mid.y) + n[2] * (cam[2] - mid.z);
        if (vis <= 0) return;
        var pts = [sp[f[0]], sp[f[1]], sp[f[2]], sp[f[3]]];
        var lit = 0.5 + 0.5 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        var end = f[4] === 0;
        var hue = 30 + b.tone * 9, sat = 42 + b.tone * 12, li = (end ? 44 : 60) + b.tone * 7;
        if (hov) li += 10;
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (var k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y); ctx.closePath();
        ctx.fillStyle = 'hsl(' + hue.toFixed(0) + ',' + sat.toFixed(0) + '%,' + Math.min(85, li * lit).toFixed(1) + '%)';
        if (carrying) ctx.globalAlpha = 0.92;
        ctx.fill();
        ctx.lineWidth = sel || hov ? 2.2 : 1;
        ctx.strokeStyle = sel ? '#ffd98a' : hov ? (sim.allowed(it.i) ? '#ffe6a8' : '#ff8a7a') : 'rgba(70,40,18,.55)';
        ctx.stroke();
        ctx.globalAlpha = 1;
        // damar çizgileri / uç halkaları
        if (!end && f[4] !== 1) {
          ctx.strokeStyle = 'rgba(90,55,25,.18)'; ctx.lineWidth = 1;
          for (var g = 1; g <= 2; g++) { var u = g / 3; ctx.beginPath(); ctx.moveTo(pts[0].x + (pts[3].x - pts[0].x) * u, pts[0].y + (pts[3].y - pts[0].y) * u); ctx.lineTo(pts[1].x + (pts[2].x - pts[1].x) * u, pts[1].y + (pts[2].y - pts[1].y) * u); ctx.stroke(); }
        } else if (end) {
          var cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2, rad = Math.abs(pts[0].x - pts[2].x) * 0.25 + 1;
          ctx.strokeStyle = 'rgba(80,45,18,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
        }
        self.faceList.push({ i: it.i, axis: f[4], sign: f[5], pts: pts });
      });
    });
    // koyma önizlemesi
    if (sim.carry && sim.carry.slot && sim.state === 'carry') this.drawGhost(ctx, sim.carry.slot);
    // sıradaki elin hayaleti (benimki ya da uzaktaki oyuncunun; kol çizilmez, kule kapanmaz)
    this.drawTurnHand(ctx, t);
    if (this.view && this.view.cur && this.view.cur.duman && myTurn) this.smokeAround(ctx, t);
  };
  KuleScene.prototype.drawTurntable = function (ctx) {
    var TR = 2.6 * SC, c = this.P(0, 0.02, 0), e = this.P(TR, 0.02, 0), f = this.P(0, 0.02, TR), b = this.P(0, 0.02, -TR);
    var rx = e.x - c.x, ry = (f.y - b.y) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 6, rx * 1.03, ry * 1.05, 0, 0, TAU); ctx.fill();
    var g = ctx.createRadialGradient(c.x - rx * 0.3, c.y - ry * 0.4, 4, c.x, c.y, rx);
    g.addColorStop(0, '#8a5a32'); g.addColorStop(1, '#4e2e16');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a170a'; ctx.lineWidth = 2; ctx.stroke();
    // dönüş işaretleri
    ctx.strokeStyle = 'rgba(255,220,160,.18)'; ctx.lineWidth = 1.5;
    for (var i = 0; i < 12; i++) { var a = this.yaw + i * TAU / 12; ctx.beginPath(); ctx.moveTo(c.x + Math.cos(a) * rx * 0.88, c.y + Math.sin(a) * ry * 0.88); ctx.lineTo(c.x + Math.cos(a) * rx * 0.97, c.y + Math.sin(a) * ry * 0.97); ctx.stroke(); }
    ctx.restore();
    this.hitBoxes.push({ type: 'turntable', x0: c.x - rx, x1: c.x + rx, y0: c.y - ry, y1: c.y + ry });
  };
  KuleScene.prototype.drawGhost = function (ctx, slot) {
    var self = this, R = KH.Phys.v.qmat(slot.q), D = KH.KuleSim.dims;
    var cs = [];
    for (var i = 0; i < 8; i++) {
      var sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1;
      var l = [sx * D.BL, sy * D.BH, sz * D.BW];
      var w = [slot.p[0] + R[0][0] * l[0] + R[1][0] * l[1] + R[2][0] * l[2], slot.p[1] - 0.03 + R[0][1] * l[0] + R[1][1] * l[1] + R[2][1] * l[2], slot.p[2] + R[0][2] * l[0] + R[1][2] * l[1] + R[2][2] * l[2]];
      var s = self.toScene(w); cs.push(self.P(s.x, s.y, s.z));
    }
    ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(this.time / 160) * 0.1;
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(255,217,138,.25)';
    [[2, 6, 7, 3], [0, 1, 3, 2], [4, 5, 7, 6], [0, 4, 6, 2], [1, 3, 7, 5]].forEach(function (f) {
      ctx.beginPath(); ctx.moveTo(cs[f[0]].x, cs[f[0]].y); for (var k = 1; k < 4; k++) ctx.lineTo(cs[f[k]].x, cs[f[k]].y); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  };
  // sıradaki oyuncunun eli: yalnızca yarı saydam el (uzun kol yok, kuleyi kapatmaz)
  KuleScene.prototype.drawTurnHand = function (ctx, t) {
    var sim = this.sim, v = this.view; if (!v || !sim) return;
    var st = sim.role === 'sim' ? sim.state : sim.remoteState, pt = null, open = false;
    if (st === 'push' && sim.finger && sim.finger.pos) { var s = this.toScene(sim.finger.pos); pt = this.P(s.x, s.y, s.z); }
    else if (st === 'carry' && sim.sel >= 0 && sim.blocks[sim.sel]) { var b = sim.blocks[sim.sel]; var s2 = this.toScene([b.p[0], b.p[1] + 0.15, b.p[2]]); pt = this.P(s2.x, s2.y, s2.z); open = true; }
    if (!pt) return;
    var p = v.players[v.turn]; if (!p) return;
    var av = A.normalize(p.avatar), k = Math.max(0.5, pt.s / 70);
    ctx.save(); ctx.globalAlpha = 0.6;
    A.drawHand(ctx, av, pt.x, pt.y, Math.atan2(-Math.cos(0.35), -Math.sin(0.35)) - Math.PI / 2, k, { open: open });
    ctx.restore();
    if (st === 'push' && sim.role === 'sim' && !sim.bot && sim.feel && KH.Kule3D) KH.Kule3D.gauge(ctx, pt.x + 26, pt.y - 28, sim.feel);
  };
  // "Fokur Fokur" kartı: kulenin çevresi duman
  KuleScene.prototype.smokeAround = function (ctx, t) {
    if (!this.puffs) { this.puffs = []; for (var i = 0; i < 16; i++) this.puffs.push({ a: Math.random() * TAU, r: 0.9 + Math.random() * 1.4, y: Math.random() * 3.4, s: 0.5 + Math.random() * 0.7, ph: Math.random() * 6 }); }
    var self = this;
    this.puffs.forEach(function (p) {
      var a = p.a + t / 5200 * (p.r > 1.2 ? 1 : -1);
      var q = self.P(Math.cos(a) * p.r, p.y * 0.9 + Math.sin(t / 1700 + p.ph) * 0.15, Math.sin(a) * p.r * 0.8);
      var r = p.s * q.s * 0.85;
      var g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
      g.addColorStop(0, 'rgba(225,223,230,.5)'); g.addColorStop(1, 'rgba(225,223,230,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill();
    });
  };
  KuleScene.prototype.drawPile = function (ctx) {
    var lc = this.lastCard; if (!lc || this.time > lc.until) return;
    var p = this.P(-2.2, 0.02, 0.5), k = p.s / 60;
    var e = Math.min(1, (this.time - lc.t0) / 260);
    ctx.save(); ctx.translate(p.x, p.y - 30 * k * e); ctx.rotate(-0.12);
    var img = KuleCards.get(lc.k);
    var w = 62 * k * (0.7 + e * 0.3), h = w * 1.5;
    ctx.globalAlpha = Math.min(1, (lc.until - this.time) / 400);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  };

  // sırası gelen kule oynarken kart tutmaz
  KuleScene.prototype.drawHeld = function (ctx, s, t, hp, hands, st) {
    var v = this.view;
    if (v && v.players[v.turn] && v.players[v.turn].id === s.pid && v.phase === 'play') return;   // kule oynarken kart tutmaz
    Scene.prototype.drawHeld.call(this, ctx, s, t, hp, hands, st);
  };

  // blok seçimi (ekran noktası -> en öndeki yüz)
  KuleScene.prototype.pickBlock = function (sx, sy) {
    var y = sy + (this.camShift || 0);
    if (!this.faceList) {   // WebGL: ışınla seç
      var c = this.cam, F = this.focal, sim = this.sim; if (!sim || !sim.blocks) return null;
      var d = [0, 1, 2].map(function (k) { return c.f[k] + c.r[k] * (sx - this.cx) / F - c.u[k] * (y - this.cy) / F; }, this);
      var o2 = this.fromSceneXZ(c.pos[0], c.pos[2]), d2 = this.fromSceneXZ(d[0], d[2]);
      return KH.KuleGL.pick(sim.blocks, [o2[0], c.pos[1] / SC, o2[1]], [d2[0], d[1] / SC, d2[1]]);
    }
    for (var i = this.faceList.length - 1; i >= 0; i--) {
      var f = this.faceList[i];
      if (inPoly(sx, y, f.pts)) return f;
    }
    return null;
  };
  function shadeHex(h, k) {
    var n = parseInt(h.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var f = function (c) { return Math.max(0, Math.min(255, Math.round(c * k))); };
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  function inPoly(x, y, p) {
    var c = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
      if (((p[i].y > y) !== (p[j].y > y)) && (x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x)) c = !c;
    }
    return c;
  }

  // ---------- olaylar ----------
  KuleScene.prototype.runEvent = function (e, nv) {
    var self = this, seat = this.seatByPid[e.pid];
    var C = KU.CARDS;
    switch (e.t) {
      case 'round': case 'rebuild':
        S.tray && S.tray();
        this.seats.forEach(function (s) { if (!s.local && Math.random() < 0.5) self.say(s.pid, ['Kur bakalım kuleyi!', 'Bu sefer yıkmayacağım.', 'Elimi sabit tutayım…'][Math.floor(Math.random() * 3)], 1600); });
        return sleep(300);
      case 'turn':
        if (seat && !seat.local && e.cur && (e.cur.titrek || e.cur.tekel || e.cur.duman)) this.say(e.pid, e.cur.titrek ? 'Ellerim titriyor yahu!' : e.cur.tekel ? 'Bir elim cebimde, olsun…' : 'Göz gözü görmüyor!', 1600);
        return sleep(60);
      case 'play': {
        var c = C[e.card];
        S.card();
        this.lastCard = { k: e.card, t0: this.time, until: this.time + 2600 };
        this.say(e.pid, c.ico + ' ' + c.name + (e.target ? ' → ' + (this.seatByPid[e.target] ? this.seatByPid[e.target].name.split(' ')[0] : '') : ''), 2000);
        if (e.target) { var ts = this.seatByPid[e.target]; this.setExpr(ts, 'shock', 1600); if (seat) { seat.lookAt = ts; setTimeout(function () { seat.lookAt = null; }, 1800); } }
        return sleep(650);
      }
      case 'effect': {
        var lines = { titrek: 'Eyvah, ellerim!', duman: 'Öhö öhö! Göremiyorum!', tekel: 'Elimi bağladılar…', bidaha: 'Bir tane daha mı?!' };
        this.say(e.pid, lines[e.card] || '…', 1500, 'bad');
        return sleep(250);
      }
      case 'reflectAsk':
        this.say(e.pid, 'Hmm… iade mi etsem?', 1600);
        return sleep(100);
      case 'reflected':
        S.slap(); this.say(e.pid, 'Aynen iade! ↩️', 1800, 'good'); this.setExpr(this.seatByPid[e.to], 'shock', 1600);
        return sleep(500);
      case 'punch':
        this.say(e.pid, 'Hoppaa!', 1200, 'bad');
        if (this.onPunch) this.onPunch(e);
        return Promise.race([this.slam(seat), sleep(1200)]).then(function () { return sleep(200); });
      case 'placed':
        S.knock();
        if (e.pts) { var sp = this.seatScreenPoint(e.pid); this.tokenFly(sp, { x: sp.x, y: sp.y - 60 }, '+' + e.pts, '#7ee0a0'); }
        if (seat && !seat.local && Math.random() < 0.35) this.say(e.pid, ['Oh be!', 'Kıl payı…', 'Sıra sende!', 'Böyle çekilir!'][Math.floor(Math.random() * 4)], 1300, 'good');
        return sleep(200);
      case 'collapse': {
        this.shakeT = 700; S.bad();
        for (var i = 0; i < 5; i++) setTimeout(function () { S.knock(); }, i * 90);
        this.seats.forEach(function (s) { self.setExpr(s, s.pid === e.pid ? 'shock' : 'happy', 2400); });
        this.say(e.pid, e.punch ? 'Yumruk fazla geldi!' : 'Yıkıldıııı!', 2200, 'bad');
        var c0 = this.P(0, 1.2, 0); this.burst(c0.x, c0.y, 26, ['#c99a62', '#8a5a32', '#f3e7cf'], 6);
        return sleep(900);
      }
      case 'out': this.say(e.pid, 'Ben yandım, siz devam edin.', 2000, 'bad'); return sleep(300);
      case 'timeout': this.say(e.pid, 'Süre doldu!', 1500, 'bad'); S.bad(); return sleep(300);
      case 'skipped': this.say(e.pid, 'Sıram yandı!', 1500, 'bad'); return sleep(250);
      case 'pass': this.say(e.pid, '☕ Çay molası, bu el pas!', 1700); this.fx(e.pid, 'sip'); return sleep(300);
      case 'punchPass': this.say(e.pid, 'Kule dayandı, bu el bende yok!', 1700, 'good'); return sleep(250);
      case 'dir': S.card(); return sleep(150);
      default: return sleep(0);
    }
  };

  // ---------- kart görselleri: Son Kart kartlarıyla aynı tasarım ----------
  var KSTYLE = {
    cay: { c: 'g', emoji: '☕', corner: '☕' },
    ters: { c: 'b', sym: 'rev' },
    titrek: { c: 'r', emoji: '🫨' },
    bidaha: { c: 'y', sym: '+1' },
    yumruk: { c: 'r', emoji: '👊' },
    duman: { c: 'b', emoji: '💨' },
    tekel: { c: 'g', emoji: '🫳' },
    iade: { c: 'w', emoji: '↩️' }
  };
  var KuleCards = {
    cache: {}, urls: {},
    get: function (k) {
      if (this.cache[k]) return this.cache[k];
      var st = KSTYLE[k] || { c: 'w', emoji: '?' }, def = KU.CARDS[k];
      var cv = KH.Cards.custom({ c: st.c, sym: st.sym, emoji: st.emoji, corner: st.corner, label: def ? def.name : '' });
      this.cache[k] = cv;
      return cv;
    },
    url: function (k) { if (!this.urls[k]) this.urls[k] = this.get(k).toDataURL(); return this.urls[k]; },
    color: function (k) { return (KSTYLE[k] || {}).c || 'w'; }
  };

  KuleScene.SC = SC;
  KH.KuleScene = KuleScene;
  KH.KuleCards = KuleCards;
})(window);
