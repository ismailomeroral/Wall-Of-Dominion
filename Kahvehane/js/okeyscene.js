/* Kahvehane — 101 Okey sahnesi (Scene'den türetilir) */
(function (root) {
  'use strict';
  var KH = root.KH, O = KH.Okey, A = KH.Avatar, T = KH.Tiles, S = KH.Sfx, U = KH.SceneUtil;
  var RX = U.RX, RZ = U.RZ, TAU = U.TAU, lerp = U.lerp, ease = U.easeInOut, sleep = U.sleep;
  var TW = 0.36, TH = 0.5;
  var DECK = { x: -0.5, z: -0.5 }, IND = { x: 0.5, z: -0.5 };
  var NARG = { x: -(RX + 0.45), z: RZ * 0.55 };

  function OkeyScene(canvas, opts) {
    this.smokes = []; this.dust = [];
    KH.Scene.call(this, canvas, opts);
    this.noRing = true;
    this.uv = new KH.UnderView({});
    this.underMode = null; this.revealed = {}; this.viewAt = Date.now();
    this.fxTop = document.getElementById('fxtop');
    if (this.fxTop) this.fxCtx = this.fxTop.getContext('2d');
    this.localGlass = { x: 3.45, z: 1.05 };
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
      if (p.guarding) s.guardUntil = Math.max(s.guardUntil || 0, now + p.guardLeft);
      if (p.peeking) s.peekUntil = Math.max(s.peekUntil || 0, now + p.peekLeft);
    });
    this.bluff = null;
    this.timerStart = performance.now();
    this.meldLayout = this.layoutMelds(view);
    this.viewAt = Date.now();
    this.uv.setPlayers(view.players, view.me);
    this.uv.liveGames = (view.footGames || []).map(function (g) { return g.pid; });
  };

  OkeyScene.prototype.idleHand = function (seat, side) {
    var d = seat.dir;
    if (seat.guardUntil && seat.guardUntil > this.time) return { x: seat.pos.x + d[0] * 0.74 + side * 0.28, y: 0.62, z: seat.pos.z + d[2] * 0.74 };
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

  OkeyScene.prototype.updateSeats = function (t) {
    KH.Scene.prototype.updateSeats.call(this, t);
    var v = this.view, uv = this.uv, games = (v && v.footGames) || [], self = this;
    var feet = uv && uv.state && Date.now() - (uv.stateAt || 0) < 1500 ? uv.state.feet || [] : [];
    this.seats.forEach(function (s) {
      // masanın altından ayak uzatan: sandalyede aşağı kayar, omuzları düşer, gözleri aşağıda; ayak oynadıkça gövdesi kıpırdar,
      // arada eşine kaçamak bakar. Ses yok: anlamak dikkatli bakana kalmış.
      var g = s.local ? null : games.filter(function (x) { return x.pid === s.pid; })[0];
      var reach = 0, moving = 0;
      if (g) {
        reach = 0.55;
        var f = feet.filter(function (x) { return x.pid === s.pid; })[0];
        if (f) {
          var last = s._lastFoot;
          if (last) moving = Math.min(1, Math.hypot(f.a - last.a, f.r - last.r) * 25);
          s._lastFoot = { a: f.a, r: f.r };
          reach = 0.45 + Math.max(0, 1 - f.r) * 0.5;      // r küçüldükçe (masanın ortasına/öbür yana) daha çok uzanır
        }
        if (g.stage === 'wait') reach += 0.3;               // eşin ıstakasına dayanmış, bekliyor
        reach = Math.min(1, reach);
      } else s._lastFoot = null;
      s.footReach = (s.footReach || 0) + (reach - (s.footReach || 0)) * 0.06;
      s.footJig = Math.max(moving, (s.footJig || 0) * 0.9);
      s.lookDown = !!g && Math.sin(t / 1700 + s.phase) > -0.35;   // çoğunlukla aşağı, arada eşine kaçamak bakış
      if (g && !s.lookDown) { var ps = self.seatByPid && self.seatByPid[g.partner]; if (ps) s.lookAt = ps; }
      else if (s._footLook) s.lookAt = null;
      s._footLook = !!g && !s.lookDown;
      var target = s.peekUntil && s.peekUntil > t ? 70 : 0;
      target = Math.max(target, s.footReach * 30);
      s.bob = (s.bob || 0) + (target - (s.bob || 0)) * 0.12;
      if (s.toastUntil && s.toastUntil > t && Math.random() < 0.0015) { s.toastBites = Math.min(3, (s.toastBites || 0) + 1); s.blinkUntil = t + 300; }
    });
  };

  OkeyScene.prototype.drawTile = function (ctx, tile, pose, opts) {
    opts = opts || {};
    var sc = pose.scale || 1, w = TW * sc, h = TH * sc;
    var c = this.cardCorners(pose, w, h);
    var cz = (c[1].x - c[0].x) * (c[2].y - c[0].y) - (c[1].y - c[0].y) * (c[2].x - c[0].x);
    var face = tile && cz > 0 && !pose.faceDown && !(tile.down && !opts.reveal);
    // kalınlık
    var lo = this.cardCorners(Object.assign({}, pose, { y: (pose.y || 0) - 0.05 * sc }), w, h);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(lo[0].x, lo[0].y); ctx.lineTo(lo[1].x, lo[1].y); ctx.lineTo(lo[3].x, lo[3].y); ctx.lineTo(lo[2].x, lo[2].y); ctx.closePath();
    if (opts.shadow !== false) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 5 * this.dpr; ctx.shadowOffsetY = 2 * this.dpr; }
    ctx.fillStyle = '#c9b68a'; ctx.fill();
    ctx.restore();
    var img = T.get(face ? (opts.reveal || tile) : null);
    if (opts.glow) { ctx.save(); ctx.shadowColor = opts.glow; ctx.shadowBlur = 16 * this.dpr; quad(ctx, img, c); ctx.restore(); }
    else quad(ctx, img, c);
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
    var v = this.view; if (!v || !v.indicator || this.hideTop) return;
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
      var lp = this.P(DECK.x, 0, DECK.z + 0.4);
      this.label(ctx, (this.deckActive ? '① Desteden al · ' : 'Deste · ') + v.drawCount, lp.x, lp.y + 4, this.deckActive ? '#7ee0a0' : '#d9c6a2', 12);
    }
    this.drawTile(ctx, v.indicator, { x: IND.x, y: 0, z: IND.z, yaw: -0.14 }, { glow: this.indGlow > 0 ? 'rgba(255,220,120,.9)' : null });
    if (this.indGlow > 0) this.indGlow -= 0.01;
    var ip = this.P(IND.x, 0, IND.z + 0.4);
    var oc = O.COLOR_INFO[v.okey.c];
    this.label(ctx, 'Okey: ' + oc.name + ' ' + v.okey.n, ip.x, ip.y + 4, v.okey.c === 'k' ? '#f6ead2' : oc.hex, 12);
    if (v.mult > 1) { var mp = this.P(0, 0, IND.z); this.label(ctx, '×' + v.mult, mp.x, mp.y, '#ff9a7a', 13); }
  };

  // ---------- yan taşlar + perler ----------
  OkeyScene.prototype.discardSpot = function (i) {
    var v = this.view, n = this.seats.length;
    var s1 = this.seats[i]; if (!s1) return { x: 0, z: 0 };
    var nx = (((i + (v ? v.dir : 1)) % n) + n) % n, s2 = this.seats[nx];
    var vx = Math.cos(s1.ang) + Math.cos(s2.ang), vz = Math.sin(s1.ang) + Math.sin(s2.ang);
    var ang = Math.sqrt(vx * vx + vz * vz) < 0.35 ? s1.ang - 0.8 : Math.atan2(vz, vx);
    var x = Math.cos(ang) * RX * 0.7, z = Math.sin(ang) * RZ * 0.64;
    if (z < -0.8 && Math.abs(x) < 1.7) x = (x < 0 ? -1 : 1) * 1.75;   // uzak perlerle çakışmasın
    return { x: x, z: z };
  };

  // Her oyuncunun per alanı masada kendi bölgesinde; ortadaki deste/gösterge şeridine taşmaz
  OkeyScene.prototype.meldAnchor = function (seat) {
    if (seat.local) return { x: 0, z: 0.42, dz: 0.4, maxW: 4.4 };
    var c = Math.cos(seat.ang);
    if (Math.abs(c) > 0.5) return { x: c < 0 ? -2.3 : 2.3, z: -0.85, dz: 0.43, maxW: 2.4 };
    var fars = this.seats.filter(function (s) { return !s.local && Math.abs(Math.cos(s.ang)) <= 0.5; }).length;
    if (fars > 1) return { x: c < 0 ? -0.95 : 0.95, z: -1.15, dz: -0.42, maxW: 1.6, rows: 2 };
    return { x: 0, z: -1.15, dz: -0.42, maxW: 2.6, rows: 2 };
  };

  OkeyScene.prototype.layoutMelds = function (view) {
    var out = { poses: {}, boxes: [] };
    if (!view || !view.melds) return out;
    var self = this, TS = 0.72, step = TW * TS * 1.02, gap = 0.14;
    var byOwner = {};
    view.melds.forEach(function (m) { (byOwner[m.owner] = byOwner[m.owner] || []).push(m); });
    Object.keys(byOwner).forEach(function (o) {
      var seat = self.seats[+o]; if (!seat) return;
      var an = self.meldAnchor(seat);
      var rows = [[]], w = 0, maxW = an.maxW;
      var tot = byOwner[o].reduce(function (a, m) { return a + m.tiles.length * step + gap; }, 0);
      var sc = 1;
      var mr = an.rows || 3;
      if (tot > maxW * mr) { sc = Math.max(0.6, maxW * mr / tot); }
      byOwner[o].forEach(function (m) {
        var mw = m.tiles.length * step * sc;
        if (w > 0 && w + gap + mw > maxW) { rows.push([]); w = 0; }
        rows[rows.length - 1].push(m); w += (w > 0 ? gap : 0) + mw;
      });
      rows.forEach(function (row, ri) {
        var st2 = step * sc;
        var rw = row.reduce(function (a, m) { return a + m.tiles.length * st2; }, 0) + gap * (row.length - 1);
        var x = an.x - rw / 2, z = an.z + ri * an.dz * Math.max(0.75, sc);
        row.forEach(function (m) {
          var poses = [];
          m.tiles.forEach(function (t, k) {
            var p = { x: x + st2 * (k + 0.5), y: 0.004, z: z, yaw: 0, scale: TS * sc };
            out.poses[t.id] = p; poses.push(p);
          });
          out.boxes.push({ meld: m.id, poses: poses, owner: +o });
          x += m.tiles.length * st2 + gap;
        });
      });
    });
    return out;
  };

  OkeyScene.prototype.drawPile = function (ctx) {
    var v = this.view; if (!v || !v.discards || this.hideTop) return;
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
    // sıra ipuçları: "Buradan al" / "Buraya at"
    var meI = v.me, myTurn = v.turn === meI && v.phase !== 'over';
    var pul2 = 0.5 + 0.5 * Math.sin(this.time / 240);
    if (myTurn && v.phase === 'play') {
      var ms = this.discardSpot(meI);
      var gc = this.cardCorners({ x: ms.x, y: 0.003, z: ms.z, yaw: 0 }, TW * 1.15, TH * 1.15);
      ctx.save(); ctx.setLineDash([6, 5]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,214,120,' + (0.5 + pul2 * 0.5) + ')';
      ctx.fillStyle = 'rgba(255,214,120,' + (0.08 + pul2 * 0.1) + ')';
      ctx.beginPath(); ctx.moveTo(gc[0].x, gc[0].y); ctx.lineTo(gc[1].x, gc[1].y); ctx.lineTo(gc[3].x, gc[3].y); ctx.lineTo(gc[2].x, gc[2].y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      var lp2 = this.P(ms.x, 0, ms.z + 0.5); this.label(ctx, '③ Buraya at', lp2.x, lp2.y + 8, '#ffd98a', 12);
    } else if (myTurn && v.phase === 'draw') {
      var pv = (((meI - v.dir) % n) + n) % n, ps = this.discardSpot(pv);
      if (v.discards[pv].count) { var lp3 = this.P(ps.x, 0, ps.z + 0.5); this.label(ctx, '① Yandan al', lp3.x, lp3.y + 8, '#7ee0a0', 12); }
    }
    // perler
    var L = this.meldLayout || this.layoutMelds(v);
    // oyuncu per alanları (adı + açılış toplamı)
    var zones = {};
    L.boxes.forEach(function (bx) { bx.poses.forEach(function (p) { var z = zones[bx.owner] = zones[bx.owner] || { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; z.x0 = Math.min(z.x0, p.x); z.x1 = Math.max(z.x1, p.x); z.z0 = Math.min(z.z0, p.z); z.z1 = Math.max(z.z1, p.z); }); });
    Object.keys(zones).forEach(function (o) {
      var z = zones[o], pl = v.players[+o]; if (!pl) return;
      var pad = 0.22;
      var q = [self.P(z.x0 - pad, 0.002, z.z0 - pad - 0.1), self.P(z.x1 + pad, 0.002, z.z0 - pad - 0.1), self.P(z.x1 + pad, 0.002, z.z1 + pad + 0.1), self.P(z.x0 - pad, 0.002, z.z1 + pad + 0.1)];
      ctx.save(); ctx.beginPath(); q.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.closePath();
      ctx.fillStyle = +o === meI ? 'rgba(126,224,160,.1)' : 'rgba(0,0,0,.16)'; ctx.fill();
      ctx.strokeStyle = +o === meI ? 'rgba(126,224,160,.45)' : 'rgba(225,180,74,.3)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
      var lp = +o === meI ? self.P(z.x0 - pad - 0.5, 0, (z.z0 + z.z1) / 2) : self.P((z.x0 + z.x1) / 2, 0, z.z0 - pad - 0.18);
      self.label(ctx, (+o === meI ? 'Sen' : pl.name.split(' ').slice(-1)[0]) + ' · ' + (pl.openType === 'cift' ? 'Çift' : pl.openValue), lp.x, lp.y, '#f3d27a', 11);
      var xs = q.map(function (p) { return p.x; }), ys = q.map(function (p) { return p.y; });
      self.hitBoxes.push({ type: 'zone', owner: +o, x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), y0: Math.min.apply(null, ys) - 12, y1: Math.max.apply(null, ys) });
    });
    var tileById = {};
    v.melds.forEach(function (m) { m.tiles.forEach(function (t) { tileById[t.id] = t; }); });
    L.boxes.forEach(function (bx) {
      var m = v.melds.filter(function (x) { return x.id === bx.meld; })[0]; if (!m) return;
      var corners = [];
      m.tiles.forEach(function (t, k) {
        if (self.hiddenMeldTiles && self.hiddenMeldTiles[t.id]) return;
        var p = bx.poses[k];
        var hl = self.meldHighlight === m.id;
        var rv = self.revealed[t.id] && self.revealed[t.id].until > self.time ? self.revealed[t.id] : null;
        var glow = hl ? 'rgba(126,224,160,.95)' : rv ? (rv.caught ? 'rgba(255,70,50,.95)' : 'rgba(126,224,160,.95)') : (O.isJoker(v, t) && !t.down ? 'rgba(255,200,80,.6)' : null);
        var c = self.drawTile(ctx, t, p, { glow: glow, reveal: rv ? rv.tile : null });
        corners = corners.concat(c);
        if (t.down && !rv) self.downBadge(ctx, t, c, m);
      });
      if (corners.length) { var b = bbox(corners, 6); b.type = 'meld'; b.meld = m.id; self.hitBoxes.push(b); }
    });
  };

  // Kapalı (ters) okey: itiraz süresi halkası + tıklama alanı
  OkeyScene.prototype.downBadge = function (ctx, t, c, m) {
    var left = (t.dl || 0) - (Date.now() - this.viewAt);
    var cx = (c[0].x + c[1].x + c[2].x + c[3].x) / 4, cy = (c[0].y + c[1].y + c[2].y + c[3].y) / 4;
    var r = Math.max(7, Math.abs(c[1].x - c[0].x) * 0.42);
    ctx.save();
    if (t.mine) {
      ctx.font = '900 ' + Math.round(r * 1.1) + 'px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = t.fakeDown ? '#ff8a6a' : '#ffd98a'; ctx.fillText(t.fakeDown ? '🙃' : '★', cx, cy);
    } else if (left > 0) {
      var f = Math.min(1, left / ((this.view.rules && this.view.rules.downWindow) || 20000));
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = 'rgba(20,10,5,.55)'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.strokeStyle = '#ffd678'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.font = '900 ' + Math.round(r * 1.1) + 'px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd98a'; ctx.fillText('?', cx, cy + 1);
      var b = bbox(c, 4); b.type = 'downTile'; b.meld = m.id; b.tile = t.id; b.owner = m.owner; this.hitBoxes.push(b);
    }
    ctx.restore();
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
    // üfleme: dumanı her içen masanın üstüne üfler (herkes için aynı)
    var self2 = this;
    this.seats.forEach(function (sm) {
      if (!(sm.smokeUntil && sm.smokeUntil > t) || Math.random() > 0.45) return;
      var src;
      if (sm.local) src = { x: self2.W * (0.4 + Math.random() * 0.2), y: self2.H - self2.localUiH + 10 };
      else if (sm.screen) src = { x: sm.screen.x + 6 * sm.screen.k, y: sm.screen.y + (A.HEAD_Y + 28) * sm.screen.k };
      if (!src) return;
      var tw = self2.P((Math.random() - 0.5) * RX * 1.4, 0.25, (Math.random() - 0.5) * RZ * 1.3);
      var dur = 900 + Math.random() * 700;
      self2.smokes.push({ x: src.x, y: src.y, sx: src.x, sy: src.y, tx: tw.x, ty: tw.y, t0: t, dur: dur, r: (sm.local ? 18 : 8) * (0.7 + Math.random() * 0.6), r1: 26 + Math.random() * 30, life: 1 });
    });
    var keep = [];
    this.smokes.forEach(function (p) {
      var e = Math.min(1, (t - p.t0) / p.dur), ee = 1 - Math.pow(1 - e, 3);
      p.x = p.sx + (p.tx - p.sx) * ee + Math.sin(t / 300 + p.sy) * 4; p.y = p.sy + (p.ty - p.sy) * ee - Math.sin(e * Math.PI) * 20;
      p.r = p.r + (p.r1 * 1.6 - p.r) * 0.03; p.life = e < 1 ? 1 : p.life - dt / 1400;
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
    this.drawFog(ctx, t);
    this.drawSilhouettes(ctx, t);
    this.drawLocalYanci(ctx, t);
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
        var annP = this.onAnnounce ? this.onAnnounce(e, nv) : null;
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
        return Promise.all(ps2.concat(annP ? [annP] : [])).then(function () { self.hiddenMeldTiles = null; });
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
      case 'guard':
        if (seat) { seat.guardUntil = this.time + e.ms; this.say(e.pid, 'Elini çek!', 1200); }
        S.tile();
        return sleep(60);
      case 'slap': {
        var vs = this.seatByPid[e.victim], ts = seat;
        S.slap(); this.shakeT = 250;
        if (this.remoteHands) delete this.remoteHands[e.pid];
        var sp = this.seatScreenPoint(e.victim);
        this.burst(sp.x, sp.y + 40, 16, ['#ffd98a', '#ff8a7a'], 5);
        this.say(e.victim, 'ŞAPLAK! Elini çek!', 1800, 'bad'); this.setExpr(vs, 'angry', 1800);
        this.say(e.pid, 'Ayy! +' + e.amount, 1800, 'bad'); this.setExpr(ts, 'shock', 1800); if (ts) ts.flinch = 1;
        return sleep(600);
      }
      case 'fan':
        this.fogClearUntil = this.time + (e.ms || 1300);
        this.say(e.pid, 'Pöf pöf! Dağıl duman!', 1200);
        S.rustle();
        return sleep(80);
      case 'peek':
        if (seat) seat.peekUntil = this.time + e.ms;
        this.say(e.pid, 'Masanın altına bakayım…', 1400);
        return sleep(60);
      case 'tea':
        this.say(e.pid, ['Ocakçı, çaylar!', 'Hasan, bir çay!', 'Çaylar benden!'][Math.floor(Math.random() * 3)], 1700, 'good');
        this.callWaiter();
        return sleep(80);
      case 'referee':
        this.waiterSay = { text: 'Hop! Gördüm seni ' + (seat ? seat.name.split(' ')[0] : '') + '!', until: this.time + 2600 };
        this.setExpr(seat, 'shock', 2000); S.yalan();
        this.say(e.pid, 'Ocakçı gördü… +' + e.amount, 2000, 'bad');
        return sleep(700);
      // ayak altı sessizdir: ses ya da balon yok; ele veren yalnızca oyuncunun beden dili (bkz. updateSeats)
      case 'footStart':
        if (seat) { seat.footT0 = this.time; seat.flinch = 0.25; }
        return sleep(60);
      case 'footTake':
        if (seat) seat.flinch = 0.2;
        return sleep(40);
      case 'footSwap':
        if (seat) { seat.flinch = 0.25; seat.footDoneT = this.time; }
        return sleep(60);
      case 'footCaught': {
        S.slap(); this.shakeT = 220;
        this.say(e.pid, 'Ay! Ayağım!', 1800, 'bad'); this.setExpr(seat, 'shock', 1800);
        if (e.by) { this.say(e.by, 'Yakaladım bu ayağı!', 1900, 'good'); this.setExpr(this.seatByPid[e.by], 'smug', 1900); }
        if (this.onFootReset) this.onFootReset(e.pid);
        return sleep(500);
      }
      case 'footBlock':
        S.rustle(); this.shakeT = 120;
        this.say(e.pid, 'Hıh! Biri ayağımı itti.', 1500, 'bad');
        if (e.by) this.say(e.by, '(masanın altında tekme)', 1400, 'good');
        if (this.onFootReset) this.onFootReset(e.pid);
        return sleep(200);
      case 'footCat':
        S.meow(); if (this.cat) { this.cat.happy = 1; }
        this.say(e.pid, 'Pisi! Ayağımı bırak!', 1700, 'bad'); this.setExpr(seat, 'shock', 1500);
        if (this.onFootReset) this.onFootReset(e.pid);
        return sleep(200);
      case 'footCross':
        S.rustle();
        this.say(e.pid, 'Bu ayak kimin?!', 1800, 'bad'); this.say(e.other, 'Yanlış ayak!', 1800, 'bad');
        this.setExpr(seat, 'shock', 1800); this.setExpr(this.seatByPid[e.other], 'shock', 1800);
        return sleep(400);
      case 'footTangle':
        S.rustle();
        this.say(e.pid, 'Ayaklar dolandı!', 1600, 'bad'); if (e.other) this.say(e.other, 'Çek ayağını!', 1600, 'bad');
        if (this.onFootReset) { this.onFootReset(e.pid); if (e.other) this.onFootReset(e.other); }
        return sleep(300);
      case 'footSpill':
        S.glass(); this.shakeT = 300;
        this.seats.forEach(function (s) { s.glass.level = 0; s.glass.jump = 1; });
        this.waiterSay = { text: 'Ayağıma bastınız! Çaylar döküldü! Bakayım şu masaya…', until: this.time + 2600 };
        this.callWaiter();
        if (this.onFootReset) { this.onFootReset(e.pid); if (e.other) this.onFootReset(e.other); }
        return sleep(500);
      case 'footEnd':
        if (seat && !seat.local) this.say(e.pid, e.back ? '(ayağını geri çekti)' : '(hışırtı kesildi)', 1200);
        return sleep(60);
      case 'smoke':
        if (seat) { seat.smokeUntil = this.time + e.ms; this.setExpr(seat, 'smug', e.ms); }
        S.hookah();
        if (Math.random() < 0.5) this.say(e.pid, ['Fokur fokur…', 'Bir fırt çekeyim.', 'Elma aromalı!'][Math.floor(Math.random() * 3)], 1600);
        return sleep(150);
      case 'steal':
      case 'robbed':
      case 'footGot':
        this.onPrivate(e);
        return sleep(100);
      case 'flip': {
        var fself = this;
        this.say(e.pid, e.swap ? 'Bu okey değil ki!' : 'İtiraz! Çevir bakalım!', 1600, 'bad');
        S.knock();
        this.revealed[e.tile.id] = { tile: e.tile, caught: e.caught, until: this.time + 2800 };
        return sleep(1000).then(function () {
          if (e.caught) {
            fself.say(e.owner, 'Eyvah… elim kaydı.', 1800, 'bad');
            fself.setExpr(fself.seatByPid[e.owner], 'shock', 1800); fself.setExpr(seat, 'happy', 1800);
            var pp = fself.seatScreenPoint(e.owner); fself.burst(pp.x, pp.y, 18, ['#ff6b5a', '#ffd98a'], 4); S.bad();
          } else {
            fself.say(e.owner, 'Hakiki okey, buyur!', 1800, 'good');
            fself.setExpr(seat, 'sad', 1800); fself.setExpr(fself.seatByPid[e.owner], 'smug', 1800); S.good();
          }
          return sleep(1500);
        });
      }
      case 'accuse': {
        var acc = seat, tgt = this.seatByPid[e.target];
        if (e.yanci) {
          var yy = (this.view.yancis || []).filter(function (y) { return y.name === e.yanci; })[0];
          if (yy) this.yanciSay(yy.id, 'Hile yaptı! ' + (tgt ? tgt.name.split(' ')[0] : ''), 2400, { tone: 'bad', lean: true });
        } else this.say(e.pid, 'Hile var! ' + (tgt ? tgt.name : ''), 1800, 'bad');
        var myId = this.view.players[this.view.me].id, mine = e.pid === myId || e.target === myId || (e.yanci && this.view.yanciMe);
        var vdur = mine ? 3300 : 1700;
        this.startVar(e.target, tgt ? (tgt.local ? 'Sen' : tgt.name) : '', e.kind, vdur);
        var vpRef = this.varPlay;
        var waitVar = sleep(vdur + 100).then(function () { if (vpRef) vpRef.result = !!e.caught; return sleep(mine ? 900 : 600); });
        S.yalan();
        return waitVar.then(function () {
        self.setExpr(acc, 'angry', 1800);
        if (acc) { acc.lookAt = tgt; setTimeout(function () { acc.lookAt = null; }, 2200); }
        return (e.yanci ? Promise.resolve() : self.slam(acc)).then(function () {
          if (e.caught) {
            self.say(e.target, e.kind === 'ayak' ? 'Ayağım kaydı…' : 'Duman gözüme kaçtı…', 2000, 'bad');
            self.setExpr(tgt, 'shock', 2000); self.setExpr(acc, 'happy', 2000);
            var p = self.seatScreenPoint(e.target); self.burst(p.x, p.y, 18, ['#ff6b5a', '#ffd98a'], 4); S.bad();
          } else if (e.yanci) {
            var yy2 = (self.view.yancis || []).filter(function (y) { return y.name === e.yanci; })[0];
            if (yy2) self.yanciSay(yy2.id, 'Pardon… yanlış gördüm.', 1800, { tone: 'bad' });
            self.setExpr(tgt, 'smug', 1800);
          } else {
            self.say(e.pid, 'Pardon, yanlış gördüm…', 1800, 'bad');
            self.setExpr(acc, 'sad', 1800); self.setExpr(tgt, 'smug', 1800);
          }
          return sleep(500);
        });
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


  // ================== kanonik koordinatlar (ağ için) ==================
  // Oyuncu j'nin kanonik açısı: PI/2 + j*2PI/n. Yerel sahnede koltuk açıları düzensiz olduğundan parça parça eşlenir.
  OkeyScene.prototype.seatTable = function () {
    var n = this.seats.length, me = this.me || 0;
    var byRel = this.seats.slice().sort(function (a, b) { return a.rel - b.rel; });
    var L = byRel.map(function (s) { var a = s.ang; while (a < Math.PI / 2 - 1e-6) a += TAU; return a; });
    L.push(Math.PI / 2 + TAU);
    var U = []; for (var r = 0; r <= n; r++) U.push(Math.PI / 2 + r * TAU / n);
    return { L: L, U: U, n: n, me: me };
  };
  function wrap(a, lo) { while (a < lo) a += TAU; while (a >= lo + TAU) a -= TAU; return a; }
  function interp(x, from, to) {
    for (var i = 0; i < from.length - 1; i++) if (x >= from[i] && x <= from[i + 1]) return to[i] + (x - from[i]) / ((from[i + 1] - from[i]) || 1) * (to[i + 1] - to[i]);
    return x;
  }
  OkeyScene.prototype.toCanon = function (x, z) {
    var T = this.seatTable();
    var a = wrap(Math.atan2(z / RZ, x / RX), Math.PI / 2), r = Math.sqrt((x / RX) * (x / RX) + (z / RZ) * (z / RZ));
    return { a: interp(a, T.L, T.U) + T.me * TAU / T.n, r: r };
  };
  OkeyScene.prototype.fromCanon = function (a, r) {
    var T = this.seatTable();
    var u = wrap(a - T.me * TAU / T.n, Math.PI / 2);
    var la = interp(u, T.U, T.L);
    return { x: Math.cos(la) * r * RX, z: Math.sin(la) * r * RZ };
  };
  // yerel ekrandaki "alt" açısı (masa altı görünümü için): kanonik -> yerel düzgün çember
  OkeyScene.prototype.canonToLocalUniform = function (a) { var T = this.seatTable(); return a - T.me * TAU / T.n; };

  // ================== silüet eller ==================
  OkeyScene.prototype.handStream = function (pid, a, r, on) {
    this.remoteHands = this.remoteHands || {};
    this.handLog = this.handLog || {};
    var now = this.time || performance.now();
    if (on) this.remoteHands[pid] = { a: a, r: r, t: now };
    else delete this.remoteHands[pid];
    (this.handLog[pid] = this.handLog[pid] || []).push({ t: performance.now(), a: a, r: r, on: !!on });
    if (this.handLog[pid].length > 400) this.handLog[pid].splice(0, 100);
  };
  OkeyScene.prototype.footLogPush = function (feet) {
    this.footLog = this.footLog || {};
    var now = performance.now(), self = this;
    feet.forEach(function (f) { var l = self.footLog[f.pid] = self.footLog[f.pid] || []; l.push({ t: now, a: f.a, r: f.r }); if (l.length > 300) l.splice(0, 100); });
  };

  OkeyScene.prototype.drawSilhouettes = function (ctx, t) {
    var hs = this.remoteHands || {}, self = this;
    Object.keys(hs).forEach(function (pid) {
      var h = hs[pid]; if (!h || t - h.t > 3000) return;
      var s = self.seatByPid[pid]; if (!s) return;
      var w = self.fromCanon(h.a, h.r), tp = self.P(w.x, 0.5, w.z);
      var sx, sy, k;
      if (s.local) { sx = self.W * 0.62; sy = self.H + 40; k = tp.s / 60; }
      else if (s.screen) { var sh = A.shoulders(s.avatar); sx = s.screen.x + sh.r.x * s.screen.k; sy = s.screen.y + sh.r.y * s.screen.k; k = s.screen.k * 1.6; }
      else return;
      ctx.save();
      ctx.filter = 'blur(6px)';
      var fa = 0.3 * Math.min(1, self.fog * 1.4);
      ctx.strokeStyle = 'rgba(40,36,44,' + fa + ')'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(10, 22 * k);
      var mx = (sx + tp.x) / 2 + (tp.y - sy) * 0.15, my = Math.min(sy, tp.y) - 30 * k;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, tp.x, tp.y); ctx.stroke();
      ctx.fillStyle = 'rgba(40,36,44,' + (fa * 1.1) + ')';
      ctx.beginPath(); ctx.ellipse(tp.x, tp.y, Math.max(9, 16 * k), Math.max(7, 12 * k), 0, 0, TAU); ctx.fill();
      for (var f = 0; f < 4; f++) { ctx.beginPath(); ctx.ellipse(tp.x - 10 * k + f * 7 * k, tp.y - 12 * k, 3.5 * k + 1, 8 * k + 2, (f - 1.5) * 0.2, 0, TAU); ctx.fill(); }
      ctx.restore();
    });
  };

  // ================== sis ==================
  OkeyScene.prototype.fogTexture = function () {
    if (this._fog) return this._fog;
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var x = c.getContext('2d');
    for (var i = 0; i < 70; i++) {
      var px = Math.random() * 256, py = Math.random() * 256, r = 20 + Math.random() * 60;
      var g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(235,235,240,.35)'); g.addColorStop(1, 'rgba(235,235,240,0)');
      x.fillStyle = g;
      for (var dx = -256; dx <= 256; dx += 256) for (var dy = -256; dy <= 256; dy += 256) { x.beginPath(); x.arc(px + dx, py + dy, r, 0, TAU); x.fill(); }
    }
    this._fog = c;
    return c;
  };

  OkeyScene.prototype.fogLevel = function (t) {
    var any = this.seats.some(function (s) { return s.smokeUntil && s.smokeUntil > t; });
    var target = any ? (this.fogClearUntil && this.fogClearUntil > t ? 0.15 : 0.95) : 0;
    if (this.varPlay) target = 0;
    var rate = target > (this.fog || 0) ? 0.018 : 0.03;
    this.fog = this.fog == null ? 0 : this.fog + (target - this.fog) * rate;
    return this.fog;
  };

  // Sis yalnızca masanın üstüne çöker: masa elipsi + yukarı doğru kabaran bulutlar (ekranın tamamı değil)
  OkeyScene.prototype.tableEllipse = function () {
    var c = this.P(0, 0, 0), ex = this.P(RX, 0, 0).x - c.x, top = this.P(0, 0, -RZ).y, bot = this.P(0, 0, RZ).y;
    return { cx: c.x, cy: (top + bot) / 2, rx: ex, ry: (bot - top) / 2 };
  };
  OkeyScene.prototype.drawFog = function (ctx, t) {
    var f = this.fogLevel(t);
    if (f < 0.02) return;
    if (!this.puffs) {
      this.puffs = [];
      for (var i = 0; i < 46; i++) {
        var a = Math.random() * TAU, rr = Math.sqrt(Math.random());
        this.puffs.push({ x: Math.cos(a) * rr * RX * 0.98, z: Math.sin(a) * rr * RZ * 0.95, y: Math.random() < 0.6 ? 0.1 + Math.random() * 0.35 : 0.45 + Math.random() * 0.55, r: 0.7 + Math.random() * 0.9, ph: Math.random() * 6, sp: 0.4 + Math.random() * 0.8 });
      }
    }
    var E = this.tableEllipse();
    ctx.save();
    // masa yüzeyini örten yoğun katman
    ctx.translate(E.cx, E.cy); ctx.scale(1, E.ry / E.rx);
    var g = ctx.createRadialGradient(0, 0, E.rx * 0.2, 0, 0, E.rx * 1.12);
    g.addColorStop(0, 'rgba(214,212,218,' + (0.88 * f) + ')'); g.addColorStop(0.78, 'rgba(214,212,218,' + (0.8 * f) + ')'); g.addColorStop(1, 'rgba(214,212,218,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, E.rx * 1.12, 0, TAU); ctx.fill();
    ctx.restore();
    // kabaran bulutlar (eller ve taşlar görünmesin, yüzler seçilsin)
    var self = this;
    this.puffs.forEach(function (p) {
      var dx = Math.sin(t / 2600 * p.sp + p.ph) * 0.35, dy = Math.sin(t / 1900 * p.sp + p.ph * 2) * 0.06;
      var q = self.P(p.x + dx, p.y + dy, p.z);
      var r = p.r * q.s * 0.75;
      var gg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
      gg.addColorStop(0, 'rgba(226,224,230,' + (0.5 * f) + ')'); gg.addColorStop(1, 'rgba(226,224,230,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill();
    });
    this.fogHit = f > 0.35 ? E : null;
  };

  // ================== yancılar ==================
  OkeyScene.prototype.yancisOf = function (pid) { var v = this.view; return v && v.yancis ? v.yancis.filter(function (y) { return y.patron === pid; }) : []; };

  OkeyScene.prototype.drawAvatarBody = function (ctx, s, t) {
    var ys = this.yancisOf(s.pid), self = this;
    ys.forEach(function (y, k) { self.drawYanci(ctx, s, y, k, t); });
    KH.Scene.prototype.drawAvatarBody.call(this, ctx, s, t);
    if (s.toastUntil && s.toastUntil > t) this.drawToast(ctx, s, t);
  };

  OkeyScene.prototype.drawYanci = function (ctx, s, y, k, t) {
    var d = s.dir, tan = [-d[2], d[0]];
    var side = (k % 2 ? -1 : 1) * (s.pos.x < 0 ? -1 : 1);
    var wx = s.pos.x + tan[0] * 1.05 * side - d[0] * 0.35, wz = s.pos.z + tan[1] * 1.05 * side - d[2] * 0.35;
    var p = this.P(wx, 1.0, wz), kk = p.s * 0.0105 * 0.82;
    var lean = this.ySay && this.ySay[y.id] && this.ySay[y.id].until > t && this.ySay[y.id].lean ? -side * 0.18 : 0;
    var cut = this.P(wx, 0.1, wz).y;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, this.W, cut); ctx.clip();
    ctx.translate(p.x, p.y); ctx.scale(kk, kk); ctx.rotate(lean);
    var br = Math.sin(t / 800 + k) * 1;
    // tabure
    ctx.fillStyle = '#5a3418'; ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 150, 60, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
    A.drawBack(ctx, y.avatar, {});
    A.drawTorso(ctx, y.avatar, { breath: br });
    A.drawHead(ctx, y.avatar, { lookX: -side * 0.8, expr: lean ? 'smug' : 'normal', blink: (t % 4000) < 130 });
    ctx.restore();
    y._screen = { x: p.x, y: p.y + (A.HEAD_Y - 60) * kk };
    // ad etiketi
    ctx.save(); ctx.globalAlpha = 0.85;
    this.label(ctx, y.name, p.x, p.y + (A.HEAD_Y - 80) * kk, '#d9c6a2', 11);
    ctx.restore();
    this.drawYSay(ctx, y, p.x, p.y + (A.HEAD_Y - 110) * kk, t);
  };

  OkeyScene.prototype.drawLocalYanci = function (ctx, t) {
    if (this.W < 640 && !(this.view && this.view.yanciMe)) return;
    var me = this.seats.filter(function (s) { return s.local; })[0]; if (!me) return;
    var ys = this.yancisOf(me.pid); if (!ys.length) return;
    var y = ys[0];
    var k = Math.min(this.W, this.H) / 900;
    var x = 70 * k + 20, yy = this.H - this.localUiH - 10;
    var lean = this.ySay && this.ySay[y.id] && this.ySay[y.id].until > t ? 0.15 : 0;
    ctx.save(); ctx.translate(x, yy + 60 * k); ctx.scale(k * 0.9, k * 0.9); ctx.rotate(lean);
    A.drawBack(ctx, y.avatar, {}); A.drawTorso(ctx, y.avatar, {});
    A.drawHead(ctx, y.avatar, { lookX: 0.9, expr: lean ? 'smug' : 'normal', blink: (t % 3700) < 130 });
    ctx.restore();
    this.label(ctx, this.view.yanciMe && this.view.yanciMe.id === y.id ? 'Sen (yancı)' : y.name + ' (yancın)', x, yy - 120 * k, '#ffd98a', 11);
    this.drawYSay(ctx, y, x + 90, yy - 150 * k, t);
  };

  OkeyScene.prototype.drawYSay = function (ctx, y, x, yy, t) {
    var b = this.ySay && this.ySay[y.id];
    if (!b || b.until < t) return;
    ctx.save();
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    var w = Math.min(320, ctx.measureText(b.text).width + 22), h = 28;
    U.rr(ctx, x - w / 2, yy - h, w, h, 12); ctx.fillStyle = b.tone === 'bad' ? '#ffd8cf' : '#f3ecff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2a1b14'; ctx.stroke();
    ctx.fillStyle = '#2a1b14'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var txt = b.text; while (ctx.measureText(txt).width > w - 16 && txt.length > 4) txt = txt.slice(0, -2);
    ctx.fillText(txt === b.text ? txt : txt + '…', x, yy - h / 2 + 1);
    ctx.restore();
  };

  OkeyScene.prototype.yanciSay = function (yid, text, ms, opts) {
    this.ySay = this.ySay || {};
    this.ySay[yid] = Object.assign({ text: text, until: this.time + (ms || 2200) }, opts || {});
  };

  OkeyScene.prototype.drawToast = function (ctx, s, t) {
    var g = s.glass, p = this.P(g.x + (s.local ? -0.7 : 0.55), 0, g.z + (s.local ? 0 : 0.15)), k = p.s / 60;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 24 * k, 8 * k, 0, 0, TAU); ctx.fillStyle = '#f3efe6'; ctx.fill(); ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 1.2; ctx.stroke();
    var bites = s.toastBites || 0;
    [-1, 1].forEach(function (sd, i) {
      if (i < bites - 1) return;
      ctx.save(); ctx.translate(p.x + sd * 7 * k, p.y - 4 * k); ctx.rotate(sd * 0.3);
      ctx.fillStyle = '#d99a4a'; ctx.strokeStyle = '#7a4a1a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-9 * k, 3 * k); ctx.lineTo(9 * k, 3 * k); ctx.lineTo(0, -9 * k); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(90,50,10,.6)'; for (var l = -1; l <= 1; l++) { ctx.beginPath(); ctx.moveTo(l * 4 * k, 2 * k); ctx.lineTo(l * 2 * k - 2 * k, -4 * k); ctx.stroke(); }
      ctx.restore();
    });
    ctx.globalAlpha = 0.25; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); for (var j = 0; j < 7; j++) { var yy = p.y - 12 * k - j * 3 * k, xx = p.x + Math.sin(t / 700 + j * 0.7) * 3 * k; if (j) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); } ctx.stroke();
    ctx.restore();
  };

  // ================== VAR tekrarı ==================
  OkeyScene.prototype.startVar = function (targetPid, name, kind, dur) {
    var now = performance.now();
    var log = ((this.handLog || {})[targetPid] || []).filter(function (e) { return now - e.t < 6500 && e.on; });
    var flog = ((this.footLog || {})[targetPid] || []).filter(function (e) { return now - e.t < 6500; });
    // ayak gerçekten kıpırdadı mı?
    var moved = false;
    for (var i = 1; i < flog.length; i++) if (Math.abs(flog[i].a - flog[0].a) > 0.05 || Math.abs(flog[i].r - flog[0].r) > 0.05) { moved = true; break; }
    var foot = kind === 'ayak' || (!log.length && moved);
    this.varPlay = { t0: this.time, dur: dur || 3300, log: log, flog: moved ? flog : [], foot: foot, name: name, pid: targetPid, result: null };
  };

  // Ekran koordinatlarında: masa altı görünümü, dizler, ıstakanın yanından beliren ayaklar
  OkeyScene.prototype.drawUnderLayer = function (ctx, t, dt) {
    var W = this.W, H = this.H, cs = this.camShift || 0, v = this.view;
    var vp = this.varPlay, mode = vp && vp.foot ? 'var' : this.underMode;
    var want = mode === 'peek' || mode === 'var' ? H * 0.36 : mode === 'knees' ? Math.min(H * 0.2, 180) : 0;
    this.camShiftTarget = want;
    this.hideTop = (mode === 'peek' || mode === 'var') && cs > H * 0.2;
    this.uv.step(t, mode === 'peek' || mode === 'knees');
    this.underHits = [];
    if (!v) return;
    if ((mode === 'peek' || mode === 'var') && cs > 4) {
      var rim = this.P(0, 0, RZ * 0.9).y - cs;
      var rect = { x: 0, y: Math.max(0, rim), w: W, h: H - Math.max(0, rim) };
      this.underRect = rect;
      if (mode === 'var') this.varFoot(t);
      this.uv.drawPeek(ctx, rect, t, { live: mode === 'peek', noLabels: mode === 'var' });
      if (mode === 'peek') this.hint2(ctx, 'Masanın altındasın: fareyle ayağını yürüt, taş taşıyan ayağa çarp! · Esc: doğrul', W / 2, rect.y + 22);
    } else if (mode === 'knees' && cs > 4) {
      var kr = { x: 0, y: H - cs, w: W, h: cs };
      var me = v.players[v.me];
      this.uv.drawKnees(ctx, kr, t, me.avatar);
      var g = (v.footGames || []).filter(function (x) { return x.pid === me.id; })[0];
      this.hint2(ctx, g && g.stage === 'wait' ? '🦶 Eşin taşı aldı · ayağın onun ıstakasının dibinde, karşılık taşını koymasını bekle (' + Math.ceil(Math.max(0, g.putLeft) / 1000) + ' sn)' : '🦶 Taş ayak parmaklarında · körlemesine eşine uzan (fare: yön ve uzaklık) · eşin alana kadar bekler · Esc: ayağını çek', W / 2, kr.y + 18);
    }
    // gelen ayaklar: ıstakanın hemen arkasından yükselir (üst katmanda, düğmelerin üstünde)
    var fx = this.fxCtx;
    if (fx) {
      var d = this.dpr; if (this.fxTop.width !== Math.round(W * d) || this.fxTop.height !== Math.round(H * d)) { this.fxTop.width = Math.round(W * d); this.fxTop.height = Math.round(H * d); }
      fx.setTransform(d, 0, 0, d, 0, 0); fx.clearRect(0, 0, W, H);
      var inc = [];
      if (mode !== 'peek' && mode !== 'var' && this.rackTop != null) {
        var top = this.rackTop - (mode === 'knees' ? cs : 0);
        fx.save(); fx.beginPath(); fx.rect(0, 0, W, top + 2); fx.clip();   // bilek ıstakanın arkasında kalsın
        inc = this.uv.drawIncoming(fx, W, top, t);
        fx.restore();
        this.underHits = this.uv.hits.slice();
      }
      var key = inc.map(function (x) { return x.carrier + (x.prox > 0.5 ? '+' : '-'); }).join(',');
      if (key !== this._incKey) { this._incKey = key; if (this.onIncoming) this.onIncoming(inc); }
    }
  };
  OkeyScene.prototype.hint2 = function (ctx, txt, x, y) {
    ctx.save(); ctx.font = '800 13px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(txt).width + 24;
    U.rr(ctx, x - w / 2, y - 14, w, 28, 12); ctx.fillStyle = 'rgba(20,10,5,.85)'; ctx.fill();
    ctx.fillStyle = '#f6ead2'; ctx.fillText(txt, x, y + 1); ctx.restore();
  };

  // VAR'da ayak yolunu oynat
  OkeyScene.prototype.varFoot = function (t) {
    var vp = this.varPlay; if (!vp || !vp.flog.length) { this.uv.replay = vp ? { pid: vp.pid } : null; return; }
    var e = Math.min(1, (t - vp.t0) / vp.dur), t0 = vp.flog[0].t, t1 = vp.flog[vp.flog.length - 1].t, at = t0 + (t1 - t0) * e;
    var uv = this.uv, trail = [], pos = null;
    vp.flog.forEach(function (h) { if (h.t <= at) { pos = uv.local(h.a, h.r); trail.push(pos); } });
    uv.replay = { pid: vp.pid, pos: pos, trail: trail };
  };

  // Kenar / sis tıklamaları (fiziksel etkileşim)
  OkeyScene.prototype.hitTest = function (x, y) {
    var h = KH.Scene.prototype.hitTest.call(this, x, y);
    if (h || !this.view || this.underMode) return h;
    var E = this.tableEllipse(), yy = y + (this.camShift || 0);
    var q = Math.pow((x - E.cx) / E.rx, 2) + Math.pow((yy - E.cy) / E.ry, 2);
    if (this.fogHit && q < 1) return { type: 'fog' };
    if (q > 0.8 && q < 1.18 && yy > E.cy) return { type: 'tableEdge' };
    return null;
  };

  // VAR: oyun görünümünde tekrar (yayın çerçevesi + hileli elin/ayağın yolu)
  OkeyScene.prototype.drawOverlay = function (ctx, t) {
    if (this.fxCtx) ctx = this.fxCtx;   // yayın çerçevesi arayüzün de üstünde
    var vp = this.varPlay;
    if (!vp) { if (this.uv.replay) this.uv.replay = null; return; }
    var e = (t - vp.t0) / vp.dur;
    if (e > 1.45) { this.varPlay = null; this.uv.replay = null; return; }
    var W = this.W, H = this.H, a = Math.min(1, e * 5, (1.45 - e) * 5), cs = this.camShift || 0;
    ctx.save();
    ctx.globalAlpha = a;
    // eski film tonu + tarama çizgileri
    ctx.fillStyle = 'rgba(110,80,30,.16)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.06)'; for (var y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
    // sinema bantları
    var bh = Math.min(46, H * 0.06);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh);
    ctx.font = '900 16px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = Math.floor(t / 400) % 2 ? '#ff4a3a' : '#a02018'; ctx.beginPath(); ctx.arc(22, bh / 2, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('VAR · TEKRAR · ' + vp.name, 36, bh / 2);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ccc'; ctx.font = '700 13px Inter, system-ui, sans-serif';
    ctx.fillText('−' + Math.max(0, 6 - Math.min(1, e) * 6).toFixed(1) + ' sn', W - 18, bh / 2);
    // zaman çubuğu
    ctx.fillStyle = '#333'; ctx.fillRect(40, H - bh / 2 - 2, W - 80, 4);
    ctx.fillStyle = '#ff4a3a'; ctx.fillRect(40, H - bh / 2 - 2, (W - 80) * Math.min(1, e), 4);
    ctx.restore();
    // elin yolu (dumansız, açıkça)
    if (vp.log.length) {
      var seat = this.seatByPid[vp.pid], self = this;
      var t0 = vp.log[0].t, t1 = vp.log[vp.log.length - 1].t, at = t0 + (t1 - t0) * Math.min(1, e);
      var pts = vp.log.filter(function (h) { return h.t <= at; }).map(function (h) { var w = self.fromCanon(h.a, h.r); var p = self.P(w.x, 0.45, w.z); return { x: p.x, y: p.y - cs, s: p.s }; });
      if (pts.length && seat) {
        ctx.save(); ctx.globalAlpha = a;
        ctx.strokeStyle = 'rgba(255,90,70,.9)'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
        ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke(); ctx.setLineDash([]);
        var last = pts[pts.length - 1], sx, sy;
        if (seat.local) { sx = W * 0.62; sy = H + 40; }
        else if (seat.screen) { var sh = A.shoulders(seat.avatar); sx = seat.screen.x + sh.r.x * seat.screen.k; sy = seat.screen.y + sh.r.y * seat.screen.k - cs; }
        if (sx != null) {
          var av = A.normalize(seat.avatar), k = last.s / 60;
          ctx.strokeStyle = '#2a1b14'; ctx.lineCap = 'round'; ctx.lineWidth = 20 * k + 4;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + last.x) / 2, Math.min(sy, last.y) - 30 * k, last.x, last.y); ctx.stroke();
          ctx.strokeStyle = av.outfitColor || '#5a4636'; ctx.lineWidth = 20 * k; ctx.stroke();
          ctx.beginPath(); ctx.arc(last.x, last.y, 13 * k, 0, TAU); ctx.fillStyle = av.skin; ctx.fill(); ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 2; ctx.stroke();
          ctx.beginPath(); ctx.arc(last.x, last.y, 26 * k + 6 + Math.sin(t / 120) * 3, 0, TAU); ctx.strokeStyle = 'rgba(255,90,70,.9)'; ctx.lineWidth = 3; ctx.stroke();
        }
        ctx.restore();
      }
    } else if (!vp.foot) {
      this.hint2(ctx, 'Kayıtta el ya da ayak hareketi yok', W / 2, H * 0.42);
    }
    // sonuç damgası
    if (e > 1 && vp.result != null) {
      ctx.save(); ctx.translate(W / 2, H * 0.4); ctx.rotate(-0.12);
      var sc = 1 + Math.max(0, 1.15 - e) * 3;
      ctx.scale(sc, sc);
      ctx.font = '900 54px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 8; ctx.strokeStyle = vp.result ? '#7a1010' : '#0f4a2a'; ctx.strokeText(vp.result ? 'HİLE VAR!' : 'TEMİZ', 0, 0);
      ctx.fillStyle = vp.result ? '#ff5a4a' : '#7ee0a0'; ctx.fillText(vp.result ? 'HİLE VAR!' : 'TEMİZ', 0, 0);
      ctx.restore();
    }
  };

  KH.OkeyScene = OkeyScene;
})(typeof window !== 'undefined' ? window : globalThis);
