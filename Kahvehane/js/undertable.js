/* Kahvehane — masa altı (ayak altı) görünümleri. Ayrı pencere yok: ana sahnenin içine çizilir.
   - peek  : eğilince masa yukarı kayar, altta herkesin çıplak ayakları görünür; fareyle ayağını yürütürsün
   - knees : taşı ayak parmaklarına kıstırınca sadece kendi dizlerini görürsün; eşine körlemesine uzanırsın
   - incoming : biri sana (ya da yanlışlıkla sana) ayak uzatınca ayak ıstakanın ardından görüşüne girer
   Koordinatlar: kanonik kutupsal (a, r) -> yerel (x, z); ben z = +1'deyim. */
(function (root) {
  'use strict';
  var KH = root.KH, A = KH.Avatar, T = KH.Tiles;
  var TAU = Math.PI * 2;

  function UnderView(opts) {
    this.opts = opts || {};
    this.state = null; this.players = []; this.meIdx = 0; this.n = 4;
    this.myFoot = null; this.target = null; this.lastSend = 0; this.lastT = 0;
    this.hits = []; this.replay = null; this.bumpT = 0;
  }

  UnderView.prototype.setPlayers = function (players, meIdx) { this.players = players; this.meIdx = meIdx; this.n = players.length; };
  UnderView.prototype.update = function (msg) { this.state = msg; this.stateAt = Date.now(); };
  UnderView.prototype.local = function (a, r) { var u = a - this.meIdx * TAU / this.n; return { x: Math.cos(u) * r, z: Math.sin(u) * r }; };
  UnderView.prototype.canon = function (x, z) { var u = Math.atan2(z, x); return { a: u + this.meIdx * TAU / this.n, r: Math.sqrt(x * x + z * z) }; };
  UnderView.prototype.homeOf = function (pi) { return this.local(Math.PI / 2 + pi * TAU / this.n, 1.0); };
  UnderView.prototype.footOf = function (pid) {
    if (!this.state) return null;
    var f = this.state.feet.filter(function (x) { return x.pid === pid; })[0];
    return f ? this.local(f.a, f.r) : null;
  };
  UnderView.prototype.pidx = function (pid) { for (var i = 0; i < this.players.length; i++) if (this.players[i].id === pid) return i; return -1; };

  // mod başlarken ayağımın yerini al
  UnderView.prototype.begin = function () {
    var me = this.footOf(this.opts.me) || { x: 0, z: 1 };
    this.myFoot = { x: me.x, z: me.z };
    this.target = { x: me.x, z: me.z };
  };

  // fare -> hedef. knees: tüm ekran yön/derinlik; peek: zemin izdüşümü
  UnderView.prototype.pointer = function (mode, sx, sy, W, H, rect) {
    if (mode === 'knees') {
      var x = (sx - W / 2) / (W / 2) * 1.15, z = 1.0 - (1 - sy / H) * 2.2;
      this.target = clampR(x, z);
    } else if (mode === 'peek' && rect) {
      this.target = this.unproj(rect, sx, sy);
    }
  };
  function clampR(x, z) { var r = Math.sqrt(x * x + z * z); if (r > 1.2) { x *= 1.2 / r; z *= 1.2 / r; } return { x: x, z: z }; }

  UnderView.prototype.step = function (t, active) {
    var dt = Math.min(0.05, (t - (this.lastT || t)) / 1000); this.lastT = t;
    if (!active || !this.myFoot || !this.target) return;
    var dx = this.target.x - this.myFoot.x, dz = this.target.z - this.myFoot.z, L = Math.sqrt(dx * dx + dz * dz);
    var mv = Math.min(L, 1.3 * dt);
    if (L > 1e-4) { this.myFoot.x += dx / L * mv; this.myFoot.z += dz / L * mv; this.moving = mv > 0.004; } else this.moving = false;
    if (t - this.lastSend > 66 && this.opts.onMove) { this.lastSend = t; var c = this.canon(this.myFoot.x, this.myFoot.z); this.opts.onMove(c.a, c.r); }
    // başka bir ayağa değdin mi? (sadece his: dizler sarsılır)
    var self = this, touch = false;
    if (this.state) this.state.feet.forEach(function (f) { if (f.pid === self.opts.me) return; var l = self.local(f.a, f.r); if (Math.hypot(l.x - self.myFoot.x, l.z - self.myFoot.z) < 0.2) touch = true; });
    if (touch && !this.touching && this.opts.onBump) this.opts.onBump();
    if (touch && !this.touching) this.bumpT = t;
    this.touching = touch;
  };

  // ---------- masa altı izdüşümü (rect içinde) ----------
  var CAMZ = 2.25, CAMY = 0.62, HOR = 0.2, VY = 0.9;
  UnderView.prototype.fl = function (r) { return Math.min(r.w * 0.5, r.h * 1.5); };
  UnderView.prototype.proj = function (r, x, z, y) {
    var f = this.fl(r), d = Math.max(0.25, CAMZ - z), hy = CAMY - (y || 0);
    return { x: r.x + r.w / 2 + x * f / d, y: r.y + r.h * HOR + hy * f / d * VY, s: f / d * 0.42 };
  };
  UnderView.prototype.unproj = function (r, sx, sy) {
    var f = this.fl(r);
    var d = CAMY * f * VY / Math.max(6, sy - (r.y + r.h * HOR));
    var z = CAMZ - d, x = (sx - r.x - r.w / 2) * d / f;
    return clampR(x, z);
  };

  // Eğilince: masanın altı
  UnderView.prototype.drawPeek = function (ctx, r, t, opts) {
    opts = opts || {};
    var self = this;
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    var g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, '#080403'); g.addColorStop(0.3, '#1a0f09'); g.addColorStop(1, '#2e1d12');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    // zemin karoları
    ctx.strokeStyle = 'rgba(217,176,122,.08)'; ctx.lineWidth = 1;
    for (var i = -8; i <= 8; i++) { var a1 = this.proj(r, i * 0.4, -1.6), b1 = this.proj(r, i * 0.4, 1.6); ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke(); }
    for (var j = -4; j <= 4; j++) { var a2 = this.proj(r, -4, j * 0.4), b2 = this.proj(r, 4, j * 0.4); ctx.beginPath(); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); ctx.stroke(); }
    // masanın orta ayağı
    var lg = this.proj(r, 0, 0), lt = this.proj(r, 0, 0, 1.3), lk = lg.s / 300;
    ctx.fillStyle = '#24140a'; ctx.fillRect(lg.x - 16 * lk, r.y, 32 * lk, lg.y - r.y);
    ctx.beginPath(); ctx.ellipse(lg.x, lg.y, 70 * lk, 16 * lk, 0, 0, TAU); ctx.fill();
    // ışık
    var rg = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h * 0.8, 10, r.x + r.w / 2, r.y + r.h * 0.8, r.w * 0.55);
    rg.addColorStop(0, 'rgba(255,200,120,.10)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = rg; ctx.fillRect(r.x, r.y, r.w, r.h);
    var st = this.state;
    if (st && this.players.length) {
      var me = this.opts.me, carriers = {}, partners = {}, peek = {};
      (st.games || []).forEach(function (gm) { carriers[gm.pid] = gm; partners[gm.partner] = gm; });
      (st.peek || []).forEach(function (p) { peek[p] = 1; });
      var cp = this.local(st.cat.a, st.cat.r);
      this.drawCat(ctx, this.proj(r, cp.x, cp.z), t);
      var feet = st.feet.map(function (f) {
        var l = f.pid === me && self.myFoot && opts.live ? self.myFoot : self.local(f.a, f.r);
        if (self.replay && self.replay.pid === f.pid && self.replay.pos) l = self.replay.pos;
        var pi = self.pidx(f.pid);
        return { pid: f.pid, x: l.x, z: l.z, home: self.homeOf(pi), pi: pi };
      }).sort(function (a, b) { return a.z - b.z; });
      feet.forEach(function (f) {
        var p = self.players[f.pi]; if (!p) return;
        var av = A.normalize(p.avatar);
        var hp = self.proj(r, f.home.x, f.home.z, 1.3), hk = Math.min(2, hp.s / 300);
        var still = self.proj(r, f.home.x * 0.95 - 0.16, f.home.z * 0.95);
        var fp = self.proj(r, f.x, f.z);
        var dim = f.pid === me ? 0.6 : 1;
        if (self.replay && self.replay.pid !== f.pid) dim = 0.35;
        ctx.save(); ctx.globalAlpha = dim;
        self.leg(ctx, hp.x - 30 * hk, hp.y, still, av, hk, false);
        self.leg(ctx, hp.x + 30 * hk, hp.y, fp, av, hk, !!carriers[f.pid]);
        ctx.restore();
        if (self.replay && self.replay.pid === f.pid && self.replay.trail) {
          ctx.save(); ctx.strokeStyle = 'rgba(255,90,70,.85)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2.5; ctx.beginPath();
          self.replay.trail.forEach(function (q, k) { var s = self.proj(r, q.x, q.z); if (k) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); });
          ctx.stroke(); ctx.restore();
        }
        if (!opts.noLabels) {
          var lbl = (f.pid === me ? 'Sen' : p.name.split(' ').slice(-1)[0]) + (carriers[f.pid] ? ' · taş' : '') + (peek[f.pid] ? ' 👀' : '');
          tag(ctx, lbl, fp.x, fp.y + 22 * fp.s / 300, f.pid === me ? '#ffd98a' : carriers[f.pid] ? '#ff8fcf' : '#d9c6a2');
        }
      });
    }
    // masanın alt yüzü (üstte koyu bant)
    var tg = ctx.createLinearGradient(0, r.y, 0, r.y + 40); tg.addColorStop(0, 'rgba(0,0,0,.95)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg; ctx.fillRect(r.x, r.y, r.w, 40);
    ctx.restore();
  };

  // Taşı taşırken: sadece kendi dizlerim (ekranın altında)
  UnderView.prototype.drawKnees = function (ctx, r, t, avatar) {
    var av = A.normalize(avatar), col = shade(av.outfitColor || '#5a4636', -0.2);
    var f = this.myFoot || { x: 0, z: 1 };
    var ext = Math.max(0, Math.min(1, (1 - f.z) / 2.1));            // ne kadar uzandım
    var lat = Math.max(-1, Math.min(1, f.x / 1.1));
    var bump = this.bumpT && t - this.bumpT < 260 ? Math.sin((t - this.bumpT) / 18) * 6 : 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    var g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, '#0b0604'); g.addColorStop(1, '#1c110a');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    var cx = r.x + r.w / 2, base = r.y + r.h + 30, kw = Math.min(r.w * 0.16, 150);
    // sol diz (sabit)
    knee(ctx, cx - kw * 1.1, base, cx - kw * 0.95, r.y + r.h * 0.42, kw, col, 1);
    // sağ diz: uzandıkça uzaklaşır (yukarı + küçülür), yana kayar
    var kx = cx + kw * 0.95 + lat * r.w * 0.28 + bump, ky = r.y + r.h * (0.42 - ext * 0.3);
    knee(ctx, cx + kw * 1.1, base, kx, ky, kw * (1 - ext * 0.4), col, 1);
    if (this.moving) { ctx.fillStyle = 'rgba(201,167,122,.35)'; for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(kx + (Math.random() - 0.5) * kw, ky + kw * 0.5 + Math.random() * 10, 2 + Math.random() * 2, 0, TAU); ctx.fill(); } }
    ctx.restore();
  };
  function knee(ctx, bx, by, kx, ky, w, col, a) {
    ctx.save(); ctx.globalAlpha = a;
    var g = ctx.createLinearGradient(kx - w, 0, kx + w, 0); g.addColorStop(0, shade(col, -0.35)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.45));
    ctx.fillStyle = g; ctx.strokeStyle = '#120a06'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.75, by); ctx.quadraticCurveTo(kx - w * 0.75, (by + ky) / 2, kx - w * 0.55, ky + w * 0.1);
    ctx.quadraticCurveTo(kx, ky - w * 0.42, kx + w * 0.55, ky + w * 0.1);
    ctx.quadraticCurveTo(kx + w * 0.75, (by + ky) / 2, bx + w * 0.75, by);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(kx, ky - w * 0.2); ctx.quadraticCurveTo((kx + bx) / 2 + 6, (ky + by) / 2, bx, by); ctx.stroke();
    ctx.restore();
  }

  // Biri ıstakama ayak uzattı: ayak ıstakanın ardından yükselir (çıplak ayak, parmak arasında taş)
  // Döndürür: görünen ayaklar [{carrier, prox, box}]
  UnderView.prototype.drawIncoming = function (ctx, W, rackTop, t) {
    var st = this.state, self = this, out = [];
    this.hits = [];
    if (!st || !st.games) return out;
    if (Date.now() - (this.stateAt || 0) > 1500) return out;   // yayın kesildiyse eski ayak kalmasın
    st.games.forEach(function (gm) {
      if (gm.pid === self.opts.me) return;
      var f = self.footOf(gm.pid); if (!f) return;
      var d = Math.hypot(f.x - 0, f.z - 1.0);
      if (d > 0.62) return;
      var prox = 1 - d / 0.62;
      var pi = self.pidx(gm.pid), p = self.players[pi]; if (!p) return;
      var av = A.normalize(p.avatar);
      var x = W / 2 + f.x * W * 0.42, rise = 18 + prox * 120;
      var wob = Math.sin(t / 130 + pi) * 4 * (0.4 + prox);
      var k = Math.min(1.25, W / 1200) * (0.85 + prox * 0.3);
      var box = bareFootUp(ctx, x + wob, rackTop + 8, rise, k, av.skin, t, true);
      out.push({ carrier: gm.pid, prox: prox, partner: gm.partner === self.opts.me });
      self.hits.push({ type: 'footTile', carrier: gm.pid, x0: box.x0, x1: box.x1, y0: box.y0, y1: box.y1 });
    });
    return out;
  };

  // Dikine kalkmış çıplak ayak (tabanı bize dönük), parmaklar yukarıda; taş başparmakla ikinci parmak arasında
  function bareFootUp(ctx, x, baseY, rise, k, skin, t, withTile) {
    var top = baseY - rise;
    var w = 44 * k, h = 110 * k;
    ctx.save();
    ctx.translate(x, top + h * 0.5);
    ctx.rotate(Math.sin(t / 400) * 0.06);
    // bilek/paça (ıstakanın arkasında kalır)
    ctx.fillStyle = shade(skin, -0.12); ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-w * 0.42, h * 0.2); ctx.lineTo(-w * 0.38, h * 1.2); ctx.lineTo(w * 0.38, h * 1.2); ctx.lineTo(w * 0.42, h * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // taban
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.55, h * 0.48, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade(skin, 0.18); ctx.beginPath(); ctx.ellipse(0, h * 0.18, w * 0.32, h * 0.16, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(skin, 0.12); ctx.beginPath(); ctx.ellipse(-w * 0.05, -h * 0.16, w * 0.36, h * 0.13, 0, 0, TAU); ctx.fill();
    // parmaklar
    var toes = [[-w * 0.36, -h * 0.5, 0.2], [-w * 0.1, -h * 0.56, 0.17], [w * 0.12, -h * 0.53, 0.15], [w * 0.3, -h * 0.47, 0.13], [w * 0.44, -h * 0.38, 0.11]];
    toes.forEach(function (tt, i) {
      var wig = Math.sin(t / 90 + i) * 1.5 * k;
      ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(tt[0], tt[1] + wig, w * tt[2], w * tt[2] * 1.25, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(tt[0], tt[1] - w * tt[2] * 0.6 + wig, w * tt[2] * 0.45, w * tt[2] * 0.3, 0, 0, TAU); ctx.fill();
    });
    var box = null;
    if (withTile) {
      ctx.save(); ctx.translate(-w * 0.23, -h * 0.66); ctx.rotate(-0.12);
      var tw = 30 * k, th = 42 * k;
      ctx.shadowColor = 'rgba(255,214,120,.8)'; ctx.shadowBlur = 10;
      ctx.drawImage(T.get(null), -tw / 2, -th, tw, th);
      ctx.restore();
    }
    ctx.restore();
    box = { x0: x - w * 0.9, x1: x + w * 0.9, y0: top - 30 * k, y1: baseY };
    return box;
  }
  UnderView.bareFootUp = bareFootUp;

  // Masa altında bacak + çıplak ayak (yukarıdan bakış)
  UnderView.prototype.leg = function (ctx, hx, hy, fp, av, hk, carrying) {
    var k = fp.s / 300 * 1.5;
    var ax = fp.x, ay = fp.y - 14 * k;
    var dx = ax - hx, dy = ay - hy, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L;
    var wh = 36 * hk, wa = 13 * k, mx = (hx + ax) / 2 + nx * 8 * k, my = (hy + ay) / 2 + ny * 8 * k;
    var col = shade(av.outfitColor || '#5a4636', -0.25);
    ctx.save();
    var g = ctx.createLinearGradient(hx + nx * wh, hy + ny * wh, hx - nx * wh, hy - ny * wh);
    g.addColorStop(0, shade(col, -0.35)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, -0.45));
    ctx.beginPath();
    ctx.moveTo(hx + nx * wh, hy + ny * wh);
    ctx.quadraticCurveTo(mx + nx * (wh + wa) / 2, my + ny * (wh + wa) / 2, ax + nx * wa, ay + ny * wa);
    ctx.lineTo(ax - nx * wa, ay - ny * wa);
    ctx.quadraticCurveTo(mx - nx * (wh + wa) / 2, my - ny * (wh + wa) / 2, hx - nx * wh, hy - ny * wh);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#1a0f09'; ctx.lineWidth = 2; ctx.stroke();
    // gölge
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(fp.x, fp.y + 5 * k, 34 * k, 9 * k, 0, 0, TAU); ctx.fill();
    // çıplak ayak (ayakkabı yok: taş parmak arasında taşınır)
    var skin = av.skin || '#e2aa7c';
    ctx.fillStyle = skin; ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(fp.x + 4 * k, fp.y - 4 * k, 26 * k, 12 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
    for (var i = 0; i < 5; i++) {
      var tx = fp.x + 26 * k + Math.cos(-0.9 + i * 0.42) * 6 * k, ty = fp.y - 4 * k + Math.sin(-0.9 + i * 0.42) * 12 * k;
      ctx.beginPath(); ctx.ellipse(tx, ty, (i === 0 ? 5 : 3.6) * k, (i === 0 ? 4.4 : 3.2) * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    if (carrying) {
      ctx.save(); ctx.translate(fp.x + 30 * k, fp.y - 14 * k); ctx.rotate(-0.35);
      ctx.shadowColor = 'rgba(255,143,207,.9)'; ctx.shadowBlur = 10;
      ctx.drawImage(T.get(null), -9 * k, -24 * k, 18 * k, 25 * k); ctx.restore();
    }
    ctx.restore();
  };

  UnderView.prototype.drawCat = function (ctx, p, t) {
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
  };

  function tag(ctx, txt, x, y, col) {
    ctx.save(); ctx.font = '700 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(txt).width + 12;
    rrFill(ctx, x - w / 2, y - 9, w, 18, 'rgba(10,5,2,.75)');
    ctx.fillStyle = col || '#fff'; ctx.fillText(txt, x, y + 0.5); ctx.restore();
  }
  function rrFill(ctx, x, y, w, h, col) {
    var r = Math.min(12, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
  }
  function shade(c, amt) { return A.shade ? A.shade(c, amt) : c; }
  UnderView.tag = tag; UnderView.rrFill = rrFill;

  KH.UnderView = UnderView;
})(typeof window !== 'undefined' ? window : globalThis);
