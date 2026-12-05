/* Kahvehane — 101 Okey sahnesi (Scene'den türetilir) */
(function (root) {
  'use strict';
  var KH = root.KH, O = KH.Okey, A = KH.Avatar, T = KH.Tiles, S = KH.Sfx, U = KH.SceneUtil;
  var RX = U.RX, RZ = U.RZ, TAU = U.TAU, lerp = U.lerp, ease = U.easeInOut, sleep = U.sleep;
  var TW = 0.36, TH = 0.5;
  var DECK = { x: -0.55, z: -0.2 }, IND = { x: 0.5, z: -0.2 };
  var NARG = { x: -(RX + 0.45), z: RZ * 0.55 };

  function OkeyScene(canvas, opts) {
    this.smokes = []; this.dust = [];
    KH.Scene.call(this, canvas, opts);
    this.noRing = true;
    this.onPrivate = (opts && opts.onPrivate) || function () {};
  }
  OkeyScene.prototype = Object.create(KH.Scene.prototype);
  OkeyScene.prototype.constructor = OkeyScene;

  OkeyScene.prototype.sync = function (view) {
    var need = !this.view || this.view.players.length !== view.players.length || this.view.me !== view.me ||
      view.players.some(function (p, i) { return !this.view.players[i] || this.view.players[i].id !== p.id; }, this);
    this.view = view;
    if (need) this.layout(view);
    var self = this, now = this.time;
    view.players.forEach(function (p) {
      var s = self.seatByPid[p.id]; if (!s) return;
      s.count = p.count; s.name = p.name;
      if (p.smoking && (!s.smokeUntil || s.smokeUntil < now)) s.smokeUntil = now + p.smokeLeft;
    });
    this.bluff = null;
    this.timerStart = performance.now();
    this.meldLayout = this.layoutMelds(view);
  };

  OkeyScene.prototype.idleHand = function (seat, side) {
    var d = seat.dir;
    return { x: seat.pos.x + d[0] * 0.78 + side * 0.62, y: 0.42, z: seat.pos.z + d[2] * 0.78 };
  };

  // ---------- taş çizimi ----------
  function quad(ctx, img, c) {
    var iw = img.width, ih = img.height;
    var ax = c[1].x - c[0].x, ay = c[1].y - c[0].y, bx = c[2].x - c[0].x, by = c[2].y - c[0].y;
    var m = ctx.getTransform();
    var a = ax / iw, b = ay / iw, cc = bx / ih, dd = by / ih, e = c[0].x, f = c[0].y;
    ctx.save();
    ctx.setTransform(m.a * a + m.c * b, m.b * a + m.d * b, m.a * cc + m.c * dd, m.b * cc + m.d * dd, m.a * e + m.c * f + m.e, m.b * e + m.d * f + m.f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  OkeyScene.prototype.drawTile = function (ctx, tile, pose, opts) {
    opts = opts || {};
    var sc = pose.scale || 1, w = TW * sc, h = TH * sc;
    var c = this.cardCorners(pose, w, h);
    var cz = (c[1].x - c[0].x) * (c[2].y - c[0].y) - (c[1].y - c[0].y) * (c[2].x - c[0].x);
    var face = tile && cz > 0 && !pose.faceDown;
    // kalınlık
    var lo = this.cardCorners(Object.assign({}, pose, { y: (pose.y || 0) - 0.05 * sc }), w, h);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(lo[0].x, lo[0].y); ctx.lineTo(lo[1].x, lo[1].y); ctx.lineTo(lo[3].x, lo[3].y); ctx.lineTo(lo[2].x, lo[2].y); ctx.closePath();
    if (opts.shadow !== false) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 5 * this.dpr; ctx.shadowOffsetY = 2 * this.dpr; }
    ctx.fillStyle = '#c9b68a'; ctx.fill();
    ctx.restore();
    if (opts.glow) { ctx.save(); ctx.shadowColor = opts.glow; ctx.shadowBlur = 16 * this.dpr; quad(ctx, T.get(face ? tile : null), c); ctx.restore(); }
    else quad(ctx, T.get(face ? tile : null), c);
    return c;
  };
  OkeyScene.prototype.drawCard = function (ctx, card, pose, opts) { return this.drawTile(ctx, card, pose, opts); };

  function bbox(c, pad) {
    pad = pad || 0;
    var xs = c.map(function (p) { return p.x; }), ys = c.map(function (p) { return p.y; });
    return { x0: Math.min.apply(null, xs) - pad, x1: Math.max.apply(null, xs) + pad, y0: Math.min.apply(null, ys) - pad, y1: Math.max.apply(null, ys) + pad };
  }

  // ---------- orta: deste + gösterge ----------
  OkeyScene.prototype.drawDeck = function (ctx, t) {
    var v = this.view; if (!v || !v.indicator) return;
    var layers = Math.max(1, Math.min(12, Math.ceil(v.drawCount / 5)));
    var top = null;
    for (var i = 0; i < layers; i++) top = this.drawTile(ctx, null, { x: DECK.x, y: i * 0.05, z: DECK.z, yaw: 0.06 }, { shadow: i === 0 });
    if (top) {
      var b = bbox(top, 8); b.type = 'deck'; this.hitBoxes.push(b);
      if (this.deckActive) {
        var pul = 0.5 + 0.5 * Math.sin(t / 220);
        ctx.save(); ctx.strokeStyle = 'rgba(255,214,120,' + (0.5 + pul * 0.5) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(top[0].x, top[0].y); ctx.lineTo(top[1].x, top[1].y); ctx.lineTo(top[3].x, top[3].y); ctx.lineTo(top[2].x, top[2].y); ctx.closePath(); ctx.stroke(); ctx.restore();
      }
      var lp = this.W < 640 ? this.P(DECK.x, 0, DECK.z - 0.55) : this.P(DECK.x, 0, DECK.z + 0.55);
      this.label(ctx, (this.deckActive ? 'Çek · ' : '') + v.drawCount, lp.x, lp.y + 4, this.deckActive ? '#ffd98a' : '#d9c6a2', 12);
    }
    this.drawTile(ctx, v.indicator, { x: IND.x, y: 0, z: IND.z, yaw: -0.14 }, { glow: this.indGlow > 0 ? 'rgba(255,220,120,.9)' : null });
    if (this.indGlow > 0) this.indGlow -= 0.01;
    var ip = this.P(IND.x, 0, IND.z + 0.55);
    var oc = O.COLOR_INFO[v.okey.c];
    this.label(ctx, 'Okey: ' + oc.name + ' ' + v.okey.n, ip.x, ip.y + 4, v.okey.c === 'k' ? '#f6ead2' : oc.hex, 12);
    if (v.mult > 1) { var mp = this.P(0, 0, IND.z - (this.W < 640 ? 1.2 : 0.75)); this.label(ctx, 'Katlama ×' + v.mult, mp.x, mp.y, '#ff9a7a', 13); }
  };

  // ---------- yan taşlar + perler ----------
  OkeyScene.prototype.discardSpot = function (i) {
    var v = this.view, n = this.seats.length;
    var s1 = this.seats[i]; if (!s1) return { x: 0, z: 0 };
    var nx = (((i + (v ? v.dir : 1)) % n) + n) % n, s2 = this.seats[nx];
    var vx = Math.cos(s1.ang) + Math.cos(s2.ang), vz = Math.sin(s1.ang) + Math.sin(s2.ang);
    var ang = Math.sqrt(vx * vx + vz * vz) < 0.35 ? s1.ang - 0.8 : Math.atan2(vz, vx);
    return { x: Math.cos(ang) * RX * 0.7, z: Math.sin(ang) * RZ * 0.64 };
  };

  OkeyScene.prototype.meldAnchor = function (seat) {
    if (seat.local) return { x: 0, z: RZ - 1.05, step: [0, -0.6] };
    var d = seat.dir;
    return { x: seat.pos.x + d[0] * 2.05, z: seat.pos.z + d[2] * 1.85, step: [d[0] * 0.55, d[2] * 0.6] };
  };

  OkeyScene.prototype.layoutMelds = function (view) {
    var out = { poses: {}, boxes: [] };
    if (!view || !view.melds) return out;
    var self = this, TS = 0.72, step = TW * TS * 1.02, gap = 0.16, maxW = 3.0;
    var byOwner = {};
    view.melds.forEach(function (m) { (byOwner[m.owner] = byOwner[m.owner] || []).push(m); });
    Object.keys(byOwner).forEach(function (o) {
      var seat = self.seats[+o]; if (!seat) return;
      var an = self.meldAnchor(seat);
      var rows = [[]], w = 0;
      byOwner[o].forEach(function (m) {
        var mw = m.tiles.length * step;
        if (w > 0 && w + gap + mw > maxW) { rows.push([]); w = 0; }
        rows[rows.length - 1].push(m); w += (w > 0 ? gap : 0) + mw;
      });
      rows.forEach(function (row, ri) {
        var rw = row.reduce(function (a, m) { return a + m.tiles.length * step; }, 0) + gap * (row.length - 1);
        var x = an.x - rw / 2 + ri * an.step[0], z = an.z + ri * an.step[1];
        row.forEach(function (m) {
          var poses = [];
          m.tiles.forEach(function (t, k) {
            var p = { x: x + step * (k + 0.5), y: 0.004, z: z, yaw: 0, scale: TS };
            out.poses[t.id] = p; poses.push(p);
          });
          out.boxes.push({ meld: m.id, poses: poses, owner: +o });
          x += m.tiles.length * step + gap;
        });
      });
    });
    return out;
  };

  OkeyScene.prototype.drawPile = function (ctx) {
    var v = this.view; if (!v || !v.discards) return;
    var self = this, n = this.seats.length;
    // yan taşlar
    v.discards.forEach(function (d, i) {
      var sp = self.discardSpot(i);
      var last = null;
      d.top.forEach(function (tile, k) {
        var hidden = self.hiddenDiscard && self.hiddenDiscard[tile.id];
        if (hidden) return;
        var r = U.hashRand(tile.id * 3.3 + 1);
        last = self.drawTile(ctx, tile, { x: sp.x + (r - 0.5) * 0.12, y: k * 0.05, z: sp.z + (k - d.top.length + 1) * 0.06, yaw: (r - 0.5) * 0.5 });
      });
      var me = v.me, prev = (((me - v.dir) % n) + n) % n;
      if (i === prev && last && v.turn === me && v.phase === 'draw') {
        var b = bbox(last, 10); b.type = 'discardTake'; self.hitBoxes.push(b);
        var pul = 0.5 + 0.5 * Math.sin(self.time / 220);
        ctx.save(); ctx.strokeStyle = 'rgba(126,224,160,' + (0.5 + pul * 0.5) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(last[0].x, last[0].y); ctx.lineTo(last[1].x, last[1].y); ctx.lineTo(last[3].x, last[3].y); ctx.lineTo(last[2].x, last[2].y); ctx.closePath(); ctx.stroke(); ctx.restore();
      }
      if (i === me) { var dz = self.P(sp.x, 0, sp.z); self.hitBoxes.push({ type: 'discardZone', x0: dz.x - 60, x1: dz.x + 60, y0: dz.y - 50, y1: dz.y + 40 }); }
    });
    // perler
    var L = this.meldLayout || this.layoutMelds(v);
    var tileById = {};
    v.melds.forEach(function (m) { m.tiles.forEach(function (t) { tileById[t.id] = t; }); });
    L.boxes.forEach(function (bx) {
      var m = v.melds.filter(function (x) { return x.id === bx.meld; })[0]; if (!m) return;
      var corners = [];
      m.tiles.forEach(function (t, k) {
        if (self.hiddenMeldTiles && self.hiddenMeldTiles[t.id]) return;
        var p = bx.poses[k];
        var hl = self.meldHighlight === m.id;
        var c = self.drawTile(ctx, t, p, { glow: hl ? 'rgba(126,224,160,.95)' : (O.isJoker(v, t) ? 'rgba(255,200,80,.6)' : null) });
        corners = corners.concat(c);
      });
      if (corners.length) { var b = bbox(corners, 6); b.type = 'meld'; b.meld = m.id; self.hitBoxes.push(b); }
    });
  };

  // ---------- ıstaka ----------
  OkeyScene.prototype.drawHeld = function (ctx, s, t, hp, hands, st) {
    var fw = this.fanWorld(s);
    var c = this.P(fw.x, fw.y - 0.12, fw.z);
    var L = 1.6 * c.s, th = 0.17 * c.s;
    var n = Math.max(0, s.count || 0);
    var perRow = Math.max(8, Math.ceil(n / 2));
    var tw = L * 0.94 / perRow, tt = tw * 1.25;
    ctx.save(); ctx.translate(c.x, c.y);
    // arka sıra
    var rows = [Math.ceil(n / 2), Math.floor(n / 2)];
    [0, 1].forEach(function (r) {
      var cnt = rows[r];
      var y0 = r === 0 ? -th * 1.9 : -th * 0.85;
      for (var i = 0; i < cnt; i++) {
        var x = -L * 0.47 + i * tw;
        ctx.fillStyle = r === 0 ? '#e9dfc6' : '#f4ecd8'; ctx.strokeStyle = 'rgba(80,60,30,.6)'; ctx.lineWidth = 1;
        U.rr(ctx, x + 0.5, y0 - tt * 0.6, tw - 1, tt, Math.min(3, tw * 0.2)); ctx.fill(); ctx.stroke();
      }
      // ıstaka basamağı
      var g = ctx.createLinearGradient(0, y0, 0, y0 + th);
      g.addColorStop(0, '#9a5a28'); g.addColorStop(1, '#5a3013');
      ctx.fillStyle = g; ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 1.5;
      U.rr(ctx, -L / 2, y0 + tt * 0.25, L, th * 0.95, 3); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  };

  // ---------- nargile, duman, masa altı ----------
  OkeyScene.prototype.drawExtras = function (ctx, t, dt) {
    var v = this.view; if (!v) return;
    var base = this.P(NARG.x, -1.2, NARG.z), top = this.P(NARG.x, 1.05, NARG.z);
    var k = base.s / 60;
    var smoker = null;
    this.seats.forEach(function (s) { if (s.smokeUntil && s.smokeUntil > t) smoker = s; });
    // nargile gövdesi
    ctx.save();
    var bx = base.x, by = base.y, ty = top.y, hgt = by - ty;
    // cam fanus
    ctx.beginPath(); ctx.ellipse(bx, by - hgt * 0.14, 20 * k, hgt * 0.15, 0, 0, TAU);
    var gg = ctx.createRadialGradient(bx - 6 * k, by - hgt * 0.2, 2, bx, by - hgt * 0.14, 24 * k);
    gg.addColorStop(0, 'rgba(120,200,255,.9)'); gg.addColorStop(1, 'rgba(20,70,150,.9)');
    ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = '#0c2a55'; ctx.lineWidth = 1.5; ctx.stroke();
    // su kabarcıkları
    if (smoker) { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (var b = 0; b < 4; b++) { var ph = ((t / 300) + b * 0.25) % 1; ctx.beginPath(); ctx.arc(bx + Math.sin(b * 3) * 8 * k, by - hgt * (0.06 + ph * 0.16), 2 * k, 0, TAU); ctx.fill(); } }
    // gövde
    var mg = ctx.createLinearGradient(bx - 5 * k, 0, bx + 5 * k, 0); mg.addColorStop(0, '#7a5a20'); mg.addColorStop(0.5, '#f0c860'); mg.addColorStop(1, '#6a4a10');
    ctx.fillStyle = mg; ctx.fillRect(bx - 3.5 * k, ty + hgt * 0.12, 7 * k, hgt * 0.62);
    for (var q = 0; q < 3; q++) { ctx.beginPath(); ctx.ellipse(bx, ty + hgt * (0.25 + q * 0.16), 7 * k, 3 * k, 0, 0, TAU); ctx.fillStyle = '#d8a840'; ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(bx, ty + hgt * 0.12, 15 * k, 3.5 * k, 0, 0, TAU); ctx.fillStyle = '#c9a040'; ctx.fill(); ctx.strokeStyle = '#5a3a10'; ctx.stroke();
    // lüle ve köz
    ctx.beginPath(); ctx.moveTo(bx - 7 * k, ty + hgt * 0.11); ctx.lineTo(bx - 5 * k, ty); ctx.lineTo(bx + 5 * k, ty); ctx.lineTo(bx + 7 * k, ty + hgt * 0.11); ctx.closePath();
    ctx.fillStyle = '#7a3a1a'; ctx.fill();
    ctx.fillStyle = smoker ? 'rgba(255,' + Math.round(110 + 60 * Math.sin(t / 90)) + ',40,1)' : '#4a2a20';
    ctx.beginPath(); ctx.ellipse(bx, ty, 6 * k, 2.5 * k, 0, 0, TAU); ctx.fill();
    ctx.restore();
    this.hitBoxes.push({ type: 'nargile', x0: bx - 26 * k, x1: bx + 26 * k, y0: ty - 10, y1: by });
    // hortum
    var hx0 = bx + 6 * k, hy0 = ty + hgt * 0.4, hx1, hy1;
    if (smoker) {
      if (smoker.local) { hx1 = this.W * 0.42; hy1 = this.H - this.localUiH + 10; }
      else if (smoker.screen) { hx1 = smoker.screen.x + 8 * smoker.screen.k; hy1 = smoker.screen.y + (A.HEAD_Y + 30) * smoker.screen.k; }
    }
    if (hx1 == null) { hx1 = bx + 40 * k; hy1 = by - 8 * k; }
    ctx.save();
    ctx.beginPath(); ctx.moveTo(hx0, hy0);
    ctx.bezierCurveTo(hx0 + 60 * k, hy0 + 90 * k, (hx0 + hx1) / 2, Math.max(hy0, hy1) + 120 * k, hx1, hy1);
    ctx.lineWidth = 5 * k; ctx.strokeStyle = '#2a1b14'; ctx.stroke();
    ctx.lineWidth = 3 * k; ctx.strokeStyle = '#8a2d4a'; ctx.setLineDash([4 * k, 3 * k]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(hx1, hy1, 3.5 * k, 0, TAU); ctx.fillStyle = '#e1b44a'; ctx.fill();
    ctx.restore();
    // duman parçacıkları
    if (smoker && Math.random() < 0.6) {
      var sx = smoker.local ? this.W * (0.3 + Math.random() * 0.4) : hx1, sy = smoker.local ? this.H - this.localUiH + 20 : hy1 - 6;
      this.smokes.push({ x: sx, y: sy, r: (smoker.local ? 30 : 10) * (0.6 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 0.6, vy: -0.3 - Math.random() * 0.5, life: 1, grow: smoker.local ? 1.1 : 0.45 });
    }
    var keep = [];
    this.smokes.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.r += p.grow; p.life -= dt / 3200;
      if (p.life <= 0) return;
      var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, 'rgba(225,225,230,' + (0.45 * p.life) + ')'); g.addColorStop(1, 'rgba(225,225,230,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
      keep.push(p);
    });
    this.smokes = keep;
    // masa altı tozu
    var kd = [];
    this.dust.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life -= dt / 900;
      if (p.life <= 0) return;
      ctx.globalAlpha = p.life; ctx.fillStyle = '#c9a77a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      kd.push(p);
    });
    this.dust = kd;
  };

  OkeyScene.prototype.underTable = function (seat) {
    if (!seat) return;
    var p = seat.local ? { x: this.W * 0.5, y: this.H - this.localUiH + 10 } : this.P(seat.pos.x + seat.dir[0] * 1.0, -0.3, seat.pos.z + seat.dir[2] * 1.0);
    for (var i = 0; i < 12; i++) this.dust.push({ x: p.x + (Math.random() - 0.5) * 40, y: p.y, vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 2, r: 1.5 + Math.random() * 2.5, life: 1 });
    seat.flinch = 0.5;
  };

  // ---------- olaylar ----------
  function seatPose(scene, seat, faceUp) {
    var h = scene.seatHandWorld(seat);
    return { x: h.x, y: h.y, z: h.z, yaw: 0, roll: faceUp ? 0 : Math.PI, pitch: seat.local ? -1.1 : -0.8, scale: seat.local ? 1.6 : 0.9 };
  }

  OkeyScene.prototype.localFrom = function (id) {
    var r = this.getLocalCardRect(id);
    var w = r ? this.unproject(r.x + r.w / 2, r.y + r.h * 0.4, 1.4) : this.localHandWorld();
    return { x: w.x, y: w.y, z: w.z, yaw: 0, roll: 0, pitch: -1.1, scale: 1.4 };
  };

  OkeyScene.prototype.runEvent = function (e, nv) {
    var self = this, seat = this.seatByPid[e.pid];
    var D = { x: DECK.x, y: 0.4, z: DECK.z, yaw: 0.06, roll: Math.PI };
    switch (e.t) {
      case 'deal': {
        this.seats.forEach(function (s) { s.count = 0; });
        var ps = [];
        for (var r = 0; r < 4; r++) this.seats.forEach(function (s, i) {
          ps.push(self.fly({ card: null, faceDown: true, from: D, to: seatPose(self, s, false), dur: 300, delay: (r * self.seats.length + i) * 90, arc: 0.6 }).then(function () { s.count += r < 3 ? 5 : 6; S.draw(); }));
        });
        this.indGlow = 1;
        return Promise.all(ps);
      }
      case 'draw': {
        var fromDisc = e.from === 'discard';
        var src = fromDisc ? (function () { var i = O.idxOf(self.view, e.fromPid); var sp = self.discardSpot(i); return { x: sp.x, y: 0.1, z: sp.z, yaw: 0, roll: 0 }; })() : D;
        if (fromDisc) { this.hiddenDiscard = {}; this.hiddenDiscard[e.tile.id] = 1; }
        if (seat && !seat.local) this.reachTo(seat, { x: src.x, y: 0.3, z: src.z }, 600);
        var to = seatPose(this, seat, seat && seat.local);
        return this.fly({ card: e.tile || null, faceDown: !e.tile, from: src, to: to, dur: 480, delay: seat && !seat.local ? 220 : 0, arc: 0.7 }).then(function () {
          if (seat) seat.count++; S.draw(); self.hiddenDiscard = null;
          if (fromDisc) self.say(e.pid, ['Yandan aldım!', 'Bu bana lazım.', 'Teşekkürler komşu!'][Math.floor(Math.random() * 3)], 1300);
        });
      }
      case 'discard': {
        var idx = seat ? seat.idx : 0, sp2 = this.discardSpot(idx);
        var from = seat && seat.local ? this.localFrom(e.tile.id) : seatPose(this, seat, true);
        if (seat && seat.local) this.onLocalCardLanded(e.tile.id, true);
        if (seat && !seat.local) this.reachTo(seat, { x: sp2.x, y: 0.3, z: sp2.z }, 560);
        return this.fly({ card: e.tile, from: from, to: { x: sp2.x, y: 0.1, z: sp2.z, yaw: 0 }, dur: 460, delay: seat && !seat.local ? 220 : 0, arc: 0.6, spin: 0.4 }).then(function () {
          if (seat) seat.count = Math.max(0, seat.count - 1); S.card();
        });
      }
      case 'open':
      case 'meld': {
        var L = this.layoutMelds(nv);
        var tiles = [];
        e.melds.forEach(function (m) { m.tiles.forEach(function (t) { tiles.push(t); }); });
        this.hiddenMeldTiles = {};
        tiles.forEach(function (t) { self.hiddenMeldTiles[t.id] = 1; });
        this.meldLayout = L;
        var oldView = this.view;
        this.view = Object.assign({}, this.view, { melds: nv.melds });
        if (seat && !seat.local) this.reachTo(seat, { x: seat.pos.x + seat.dir[0] * 2, y: 0.3, z: seat.pos.z + seat.dir[2] * 2 }, 700);
        if (e.t === 'open') {
          this.say(e.pid, e.kind === 'cift' ? 'Çiftten açtım!' + (e.mult > 1 ? ' ×' + e.mult : '') : 'Açtım: ' + e.sum + '!', 2000, 'good');
          if (e.kind === 'cift' && nv.rules.katlamali) { var cp = this.P(0, 0.2, 0); this.burst(cp.x, cp.y, 20, ['#ff9a7a', '#ffd98a'], 5); }
        }
        var ps2 = tiles.map(function (t, k) {
          var from = seat && seat.local ? self.localFrom(t.id) : seatPose(self, seat, true);
          if (seat && seat.local) self.onLocalCardLanded(t.id, true);
          var to = L.poses[t.id] || { x: 0, y: 0, z: 0 };
          return self.fly({ card: t, from: from, to: Object.assign({}, to, { y: 0.01 }), dur: 420, delay: k * 70, arc: 0.5 }).then(function () {
            delete self.hiddenMeldTiles[t.id]; if (seat) seat.count = Math.max(0, seat.count - 1); if (k % 3 === 0) S.card();
          });
        });
        return Promise.all(ps2).then(function () { self.hiddenMeldTiles = null; });
      }
      case 'add': {
        var L2 = this.layoutMelds(nv);
        this.meldLayout = L2;
        this.view = Object.assign({}, this.view, { melds: nv.melds });
        this.hiddenMeldTiles = {};
        e.tiles.forEach(function (t) { self.hiddenMeldTiles[t.id] = 1; });
        this.say(e.pid, e.swapped ? 'Okeyi aldım!' : 'İşledim.', 1300, e.swapped ? 'good' : 'normal');
        var ps3 = e.tiles.map(function (t, k) {
          var from = seat && seat.local ? self.localFrom(t.id) : seatPose(self, seat, true);
          if (seat && seat.local) self.onLocalCardLanded(t.id, true);
          return self.fly({ card: t, from: from, to: Object.assign({}, L2.poses[t.id] || { x: 0, z: 0 }, { y: 0.01 }), dur: 420, delay: k * 80, arc: 0.5 }).then(function () { delete self.hiddenMeldTiles[t.id]; S.card(); if (seat) seat.count--; });
        });
        if (e.swapped) ps3.push(sleep(400).then(function () { return self.fly({ card: e.swapped, from: { x: 0, y: 0.1, z: 0 }, to: seatPose(self, seat, seat && seat.local), dur: 450 }).then(function () { if (seat) seat.count++; }); }));
        return Promise.all(ps3).then(function () { self.hiddenMeldTiles = null; });
      }
      case 'penalty':
        this.say(e.pid, '+' + e.amount + ' · ' + e.reason, 2300, 'bad');
        this.setExpr(seat, 'shock', 1800);
        S.penalty();
        return sleep(500);
      case 'show':
        this.say(e.pid, 'Göstergem var! −' + e.bonus, 2200, 'good');
        this.setExpr(seat, 'happy', 1600); this.indGlow = 1; S.good();
        return sleep(500);
      case 'smoke':
        if (seat) { seat.smokeUntil = this.time + e.ms; this.setExpr(seat, 'smug', e.ms); }
        S.hookah();
        if (Math.random() < 0.5) this.say(e.pid, ['Fokur fokur…', 'Bir fırt çekeyim.', 'Elma aromalı!'][Math.floor(Math.random() * 3)], 1600);
        return sleep(150);
      case 'steal':
      case 'robbed':
      case 'footIn':
      case 'footGot':
        this.onPrivate(e);
        return sleep(100);
      case 'foot':
      case 'footBack': {
        S.rustle();
        this.underTable(seat);
        this.underTable(this.seatByPid[e.partner]);
        return sleep(250);
      }
      case 'accuse': {
        var acc = seat, tgt = this.seatByPid[e.target];
        this.say(e.pid, 'Hile var! ' + (tgt ? tgt.name : ''), 1800, 'bad');
        this.setExpr(acc, 'angry', 1800);
        if (acc) { acc.lookAt = tgt; setTimeout(function () { acc.lookAt = null; }, 2200); }
        S.yalan();
        return this.slam(acc).then(function () {
          if (e.caught) {
            self.say(e.target, e.kind === 'ayak' ? 'Ayağım kaydı…' : 'Duman gözüme kaçtı…', 2000, 'bad');
            self.setExpr(tgt, 'shock', 2000); self.setExpr(acc, 'happy', 2000);
            var p = self.seatScreenPoint(e.target); self.burst(p.x, p.y, 18, ['#ff6b5a', '#ffd98a'], 4); S.bad();
          } else {
            self.say(e.pid, 'Pardon, yanlış gördüm…', 1800, 'bad');
            self.setExpr(acc, 'sad', 1800); self.setExpr(tgt, 'smug', 1800);
          }
          return sleep(500);
        });
      }
      case 'roundEnd': {
        var res = e.results, fin = res.finisher;
        S.win();
        this.seats.forEach(function (s) { self.setExpr(s, s.pid === fin ? 'happy' : 'sad', 6000); });
        if (fin) {
          this.say(fin, res.okey ? 'Okeyle bitti! ×2' : res.elden ? 'Elden bitti! ×2' : 'Bitti!', 4000, 'good');
          var wp = this.seatScreenPoint(fin);
          this.burst(wp.x, wp.y, 60, ['#cf960b', '#1f5fbf', '#c62828', '#f6ead2'], 9);
        }
        return sleep(900);
      }
      case 'turn':
        return Promise.resolve();
      default:
        return KH.Scene.prototype.runEvent.call(this, e, nv);
    }
  };

  KH.OkeyScene = OkeyScene;
})(typeof window !== 'undefined' ? window : globalThis);
