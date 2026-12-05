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
  UnderView.prototype.begin = function (reset) {
    var me = (!reset && this.footOf(this.opts.me)) || { x: 0, z: 1 };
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
        var hip = { x: f.home.x * 1.15, z: f.home.z * 1.15 };
        var dim = f.pid === me ? 0.6 : 1;
        if (self.replay && self.replay.pid !== f.pid) dim = 0.35;
        // perspektif: uzaktaki bacak önce
        var side = { x: -f.home.z, z: f.home.x };   // kalça yanı (sol/sağ bacak ayrımı)
        var hipL = { x: hip.x + side.x * 0.2, z: hip.z + side.z * 0.2 }, hipR = { x: hip.x - side.x * 0.2, z: hip.z - side.z * 0.2 };
        var stillP = { x: hipL.x * 0.6, z: hipL.z * 0.6 };
        ctx.save(); ctx.globalAlpha = dim;
        var sl = Math.hypot(side.x, side.z) || 1, inL = { x: -side.x / sl, z: -side.z / sl }, inR = { x: side.x / sl, z: side.z / sl };
        self.leg3(ctx, r, hipL, stillP, av, false, 0, inL);
        var fp = self.leg3(ctx, r, hipR, { x: f.x, z: f.z }, av, !!carriers[f.pid], 0, inR);
        ctx.restore();
        if (self.replay && self.replay.pid === f.pid && self.replay.trail) {
          ctx.save(); ctx.strokeStyle = 'rgba(255,90,70,.85)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2.5; ctx.beginPath();
          self.replay.trail.forEach(function (q, k) { var s = self.proj(r, q.x, q.z); if (k) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y); });
          ctx.stroke(); ctx.restore();
        }
        if (!opts.noLabels) {
          var lbl = (f.pid === me ? 'Sen' : p.name.split(' ').slice(-1)[0]) + (carriers[f.pid] ? ' · taş' : '') + (peek[f.pid] ? ' 👀' : '');
          tag(ctx, lbl, fp.x, fp.y + 30 * fp.s / 300, f.pid === me ? '#ffd98a' : carriers[f.pid] ? '#ff8fcf' : '#d9c6a2');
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
      var wait = gm.stage === 'wait';
      if (wait && gm.partner !== self.opts.me) return;
      var d = Math.hypot(f.x - 0, f.z - 1.0);
      // ayak ancak ıstakanın dibine gelince sessizce görünür (uzaktan gelişi ses/sarsıntı yapmaz)
      if (d > 0.42) return;
      var prox = 1 - d / 0.42;
      var pi = self.pidx(gm.pid), p = self.players[pi]; if (!p) return;
      var av = A.normalize(p.avatar);
      var x = W / 2 + f.x * W * 0.42, rise = 10 + prox * 95;
      var wob = Math.sin(t / 130 + pi) * 3 * (0.4 + prox) * (wait ? 0.5 : 1);
      var k = Math.min(1.25, W / 1200) * (0.85 + prox * 0.3);
      var box = bareFootUp(ctx, x + wob, rackTop + 8, rise, k, av.skin, t, !wait, wait);
      out.push({ carrier: gm.pid, prox: prox, partner: gm.partner === self.opts.me, wait: wait });
      self.hits.push({ type: wait ? 'footDrop' : 'footTile', carrier: gm.pid, x0: box.x0 - 14, x1: box.x1 + 14, y0: box.y0 - 20, y1: box.y1 });
    });
    return out;
  };

  // Dikine kalkmış çıplak ayak (tabanı bize dönük), parmaklar yukarıda; taş başparmakla ikinci parmak arasında
  function bareFootUp(ctx, x, baseY, rise, k, skin, t, withTile, waiting) {
    var top = baseY - rise;
    var w = 46 * k, h = 112 * k;
    ctx.save();
    ctx.translate(x, top + h * 0.5);
    ctx.rotate(Math.sin(t / 400) * 0.06);
    ctx.lineJoin = 'round';
    // bilek (ıstakanın arkasında kalır)
    var gl = ctx.createLinearGradient(-w * 0.45, 0, w * 0.45, 0);
    gl.addColorStop(0, shade(skin, -0.35)); gl.addColorStop(0.5, shade(skin, -0.08)); gl.addColorStop(1, shade(skin, -0.4));
    ctx.fillStyle = gl; ctx.strokeStyle = 'rgba(42,24,14,.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-w * 0.36, h * 0.25); ctx.quadraticCurveTo(-w * 0.44, h * 0.7, -w * 0.4, h * 1.25); ctx.lineTo(w * 0.4, h * 1.25); ctx.quadraticCurveTo(w * 0.44, h * 0.7, w * 0.36, h * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
    // parmaklar (tabanın arkasından taşar)
    var toes = [[-w * 0.3, -h * 0.47, w * 0.17, w * 0.22, -0.12], [-w * 0.04, -h * 0.505, w * 0.12, w * 0.15, 0], [w * 0.15, -h * 0.485, w * 0.11, w * 0.14, 0.12], [w * 0.31, -h * 0.44, w * 0.1, w * 0.125, 0.25], [w * 0.44, -h * 0.36, w * 0.085, w * 0.11, 0.4]];
    toes.forEach(function (tt, i) {
      var wig = Math.sin(t / 90 + i * 1.3) * 1.4 * k;
      ctx.save(); ctx.translate(tt[0], tt[1] + wig); ctx.rotate(tt[4]);
      var tg = ctx.createRadialGradient(-tt[2] * 0.2, -tt[3] * 0.25, 1, 0, 0, tt[3] * 1.1);
      tg.addColorStop(0, shade(skin, 0.22)); tg.addColorStop(0.7, shade(skin, 0.05)); tg.addColorStop(1, shade(skin, -0.2));
      ctx.fillStyle = tg; ctx.strokeStyle = 'rgba(42,24,14,.75)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(0, 0, tt[2], tt[3], 0, 0, TAU); ctx.fill(); ctx.stroke();
      // parmak ucu yastığı
      ctx.fillStyle = 'rgba(255,175,160,.28)'; ctx.beginPath(); ctx.ellipse(0, -tt[3] * 0.2, tt[2] * 0.6, tt[3] * 0.5, 0, 0, TAU); ctx.fill();
      ctx.restore();
    });
    // taban: topuk dar, iç kemer girintili, ön taraf geniş
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.bezierCurveTo(w * 0.24, h * 0.5, w * 0.34, h * 0.38, w * 0.34, h * 0.22);
    ctx.bezierCurveTo(w * 0.36, h * 0.02, w * 0.5, -h * 0.1, w * 0.52, -h * 0.24);
    ctx.bezierCurveTo(w * 0.54, -h * 0.32, w * 0.4, -h * 0.4, w * 0.2, -h * 0.4);
    ctx.bezierCurveTo(w * 0.0, -h * 0.42, -w * 0.3, -h * 0.42, -w * 0.46, -h * 0.34);
    ctx.bezierCurveTo(-w * 0.58, -h * 0.26, -w * 0.52, -h * 0.1, -w * 0.32, h * 0.04);
    ctx.bezierCurveTo(-w * 0.22, h * 0.14, -w * 0.32, h * 0.3, -w * 0.3, h * 0.38);
    ctx.bezierCurveTo(-w * 0.26, h * 0.48, -w * 0.14, h * 0.5, 0, h * 0.5);
    ctx.closePath();
    var sg = ctx.createRadialGradient(-w * 0.05, -h * 0.05, w * 0.1, 0, 0, h * 0.62);
    sg.addColorStop(0, shade(skin, 0.2)); sg.addColorStop(0.6, shade(skin, 0.08)); sg.addColorStop(1, shade(skin, -0.22));
    ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = 'rgba(42,24,14,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.save(); ctx.clip();
    // topuk ve tarak yastıkları (pembemsi)
    ctx.fillStyle = 'rgba(255,165,150,.26)';
    ctx.beginPath(); ctx.ellipse(0, h * 0.33, w * 0.26, h * 0.15, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-w * 0.02, -h * 0.25, w * 0.44, h * 0.11, 0.05, 0, TAU); ctx.fill();
    // iç kemer gölgesi
    ctx.fillStyle = 'rgba(90,45,25,.14)'; ctx.beginPath(); ctx.ellipse(-w * 0.34, h * 0.03, w * 0.16, h * 0.17, 0, 0, TAU); ctx.fill();
    // çizgiler/kırışıklar
    ctx.strokeStyle = 'rgba(110,60,35,.22)'; ctx.lineWidth = 1;
    [[-0.3, -0.1, 0.25, -0.16], [-0.25, 0.02, 0.2, -0.04], [-0.1, 0.16, 0.12, 0.12]].forEach(function (c) { ctx.beginPath(); ctx.moveTo(w * c[0], h * c[1]); ctx.quadraticCurveTo(0, h * (c[1] + c[3]) / 2 + 4 * k, w * c[2], h * c[3]); ctx.stroke(); });
    // parmak dipleri çizgisi
    ctx.strokeStyle = 'rgba(110,60,35,.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-w * 0.44, -h * 0.36); ctx.quadraticCurveTo(0, -h * 0.4, w * 0.44, -h * 0.33); ctx.stroke();
    ctx.restore();
    var box = null;
    if (withTile) {
      ctx.save(); ctx.translate(-w * 0.16, -h * 0.6); ctx.rotate(-0.1);
      var tw = 30 * k, th = 42 * k;
      ctx.shadowColor = 'rgba(255,214,120,.8)'; ctx.shadowBlur = 10;
      ctx.drawImage(T.get(null), -tw / 2, -th, tw, th);
      ctx.restore();
      // taşı tutan başparmak önde
      ctx.save(); ctx.translate(toes[0][0], toes[0][1] + 2 * k); ctx.rotate(toes[0][4]);
      ctx.fillStyle = shade(skin, 0.1); ctx.strokeStyle = 'rgba(42,24,14,.75)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(0, 0, toes[0][2], toes[0][3] * 0.9, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (waiting) {
      // boş ayak: parmaklar açık, karşılık taşı bekliyor (yalnızca taşı alan görür)
      var pul = 0.5 + 0.5 * Math.sin(t / 240);
      ctx.save(); ctx.translate(-w * 0.16, -h * 0.62);
      ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,214,120,' + (0.35 + pul * 0.4) + ')';
      U2rr(ctx, -15 * k, -42 * k, 30 * k, 42 * k, 5 * k); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.restore();
    box = { x0: x - w * 0.9, x1: x + w * 0.9, y0: top - 30 * k, y1: baseY };
    return box;
  }
  function U2rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  UnderView.bareFootUp = bareFootUp;

  // Masa altında oturan birinin bacağı: kalça → diz → bilek, pantolon + çıplak ayak (gerçekçi, perspektifli)
  var THIGH = 0.62, SHIN = 0.8, HIPY = 0.82, HEMY = 0.2, ANKY = 0.1;
  UnderView.prototype.leg3 = function (ctx, r, hip, foot, av, carrying, side, inner) {
    var hx = hip.x, hz = hip.z, fx = foot.x, fz = foot.z;
    var dx = fx - hx, dz = fz - hz, d = Math.sqrt(dx * dx + dz * dz) || 1e-3;
    var ux = dx / d, uz = dz / d;
    var dy = HIPY - ANKY;
    var D = Math.sqrt(d * d + dy * dy), Lt = THIGH, Ls = SHIN;
    var reach = Math.min(D, Lt + Ls - 1e-3);
    var a = (Lt * Lt - Ls * Ls + reach * reach) / (2 * reach), h = Math.sqrt(Math.max(0, Lt * Lt - a * a));
    var ex = d / D, ey = -dy / D, nx = -ey, ny = ex;
    var kh = ex * a + nx * h, kv = ey * a + ny * h;
    var knee = { x: hx + ux * kh + side * 0.06, z: hz + uz * kh, y: HIPY + kv };
    // paça: dizden bileğe giden çizginin sonuna yakın
    var hemT = (knee.y - HEMY) / Math.max(0.05, knee.y - ANKY);
    var hem = { x: knee.x + (fx - knee.x) * hemT, z: knee.z + (fz - knee.z) * hemT, y: HEMY };
    var P0 = this.proj(r, hx + side * 0.1, hz, HIPY), P1 = this.proj(r, knee.x, knee.z, knee.y), P3 = this.proj(r, hem.x, hem.z, hem.y), P2 = this.proj(r, fx, fz, ANKY);
    var k0 = P0.s / 300, k1 = P1.s / 300, k3 = P3.s / 300, k2 = P2.s / 300;
    var col = shade(av.outfitColor || '#5a4636', -0.22), skin = av.skin || '#e2aa7c';
    // ayak yönü: bacağın uzandığı yöne, biraz dışa açık
    var inn = inner || { x: 0, z: 0 };
    var fdx = ux * 0.9 - inn.x * 0.25, fdz = uz * 0.9 - inn.z * 0.25, fl = Math.hypot(fdx, fdz) || 1;
    fdx /= fl; fdz /= fl;
    var lat = { x: -fdz, z: fdx };
    var bigSide = (lat.x * inn.x + lat.z * inn.z) >= 0 ? 1 : -1;   // başparmak bacak arasına bakar
    var toeP = this.proj(r, fx + fdx * 0.3, fz + fdz * 0.3, 0.03);
    var footFirst = toeP.s < P2.s;   // parmaklar daha uzaktaysa ayak bacağın arkasında kalır
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // yer gölgesi
    var sg = ctx.createRadialGradient(P2.x, P2.y + 4 * k2, 2, P2.x, P2.y + 4 * k2, 70 * k2);
    sg.addColorStop(0, 'rgba(0,0,0,.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(P2.x + (toeP.x - P2.x) * 0.4, P2.y + 6 * k2 + (toeP.y - P2.y) * 0.4, 70 * k2, 20 * k2, 0, 0, TAU); ctx.fill();
    // sandalye oturağı (kalçanın arkasında)
    ctx.fillStyle = 'rgba(40,22,12,.85)'; ctx.beginPath(); ctx.ellipse(P0.x, P0.y - 8 * k0, 64 * k0, 15 * k0, 0, 0, TAU); ctx.fill();
    var self = this;
    var drawFoot = function () { self.bareFoot(ctx, r, fx, fz, fdx, fdz, bigSide, skin, carrying); };
    if (footFirst) drawFoot();
    // bilek (paçadan ayağa uzanan çıplak deri)
    var Ak = this.proj(r, fx - fdx * 0.02, fz - fdz * 0.02, ANKY + 0.03);
    skinLimb(ctx, P3, Ak, 26 * k3, 24 * k2, skin);
    // pantolon: kalçadan paçaya tek parça, dizde yumuşak kırılma
    trouser(ctx, P0, P1, P3, 70 * k0, 52 * k1, 44 * k3, col);
    if (!footFirst) drawFoot();
    ctx.restore();
    return P2;
  };
  // Çıplak ayak: taban hattı yere, üst yüzey kemer profiline göre kalkık; parmaklar ve tırnaklar
  UnderView.prototype.bareFoot = function (ctx, r, ax, az, fdx, fdz, bs, skin, carrying) {
    var self = this, lx = -fdz * bs, lz = fdx * bs;    // lat: + başparmak tarafı
    var W = function (u, v, y) { return self.proj(r, ax + fdx * u + lx * v, az + fdz * u + lz * v, y); };
    // taban hattı (u: topuktan parmağa, v: yan)
    var O = [[-0.075, 0], [-0.068, 0.03], [-0.04, 0.046], [0.04, 0.036], [0.12, 0.05], [0.2, 0.066], [0.25, 0.064], [0.27, 0.035], [0.265, 0], [0.255, -0.035], [0.235, -0.062], [0.17, -0.068], [0.06, -0.06], [-0.04, -0.05], [-0.068, -0.03]];
    var hgt = function (u) { return u < -0.03 ? Math.max(0.04, 0.11 - (-0.03 - u) * 1.4) : u < 0.03 ? 0.12 : u < 0.2 ? 0.12 - (u - 0.03) * 0.45 : Math.max(0.025, 0.044 - (u - 0.2) * 0.3); };
    var inset = function (p, k) { return [p[0] * (1 - k * 0.15) + 0.01 * k, p[1] * (1 - k)]; };
    O = O.map(function (p) { return [p[0] * 0.9, p[1] * 0.9]; });
    var bot = O.map(function (p) { return W(p[0], p[1], p[0] < -0.05 ? 0.03 : p[0] < -0.03 ? 0.015 : 0.008); });
    var top = O.map(function (p) { var q = inset(p, 0.3); return W(q[0], q[1], hgt(p[0] / 0.9)); });
    var k = W(0.1, 0, 0.05).s / 300;
    ctx.save();
    var drawToes = function () {
    var toes = [[0.236, 0.041, 0.021, 0.032], [0.243, 0.014, 0.015, 0.026], [0.237, -0.008, 0.014, 0.024], [0.227, -0.028, 0.013, 0.022], [0.212, -0.047, 0.011, 0.02]];
    var tl = toes.map(function (tt, ti) { var c = W(tt[0], tt[1], tt[3] * 0.8); return { c: c, tt: tt, i: ti }; }).sort(function (a, b) { return a.c.s - b.c.s; });
    tl.forEach(function (o) {
      var tt = o.tt, c = o.c, back = W(tt[0] - 0.03, tt[1], tt[3] * 0.9), front = W(tt[0] + tt[2], tt[1], tt[3] * 0.4);
      var rx = Math.max(2, Math.hypot(front.x - back.x, front.y - back.y) * 0.62), ry = tt[2] * c.s * 2.4;
      var ang = Math.atan2(front.y - back.y, front.x - back.x);
      ctx.save(); ctx.translate((back.x + front.x) / 2, (back.y + front.y) / 2); ctx.rotate(ang);
      ctx.fillStyle = skin; ctx.strokeStyle = 'rgba(42,24,14,.8)'; ctx.lineWidth = Math.max(1, 1.2 * k);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, Math.max(2, ry), 0, 0, TAU); ctx.fill(); ctx.stroke();
      // tırnak
      ctx.fillStyle = 'rgba(255,226,214,.85)'; ctx.beginPath(); ctx.ellipse(rx * 0.42, -ry * 0.12, rx * 0.36, Math.max(1, ry * 0.5), 0, 0, TAU); ctx.fill();
      // eklem kırışığı
      ctx.strokeStyle = 'rgba(80,40,20,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-rx * 0.15, -ry * 0.6); ctx.lineTo(-rx * 0.15, ry * 0.6); ctx.stroke();
      ctx.restore();
    });
    };
    var heelP = W(-0.06, 0, 0.05), toeTip = W(0.25, 0, 0.03);
    var toesBehind = toeTip.s < heelP.s;
    if (toesBehind) drawToes();
    // gövde silueti: taban + üst noktaların dış zarfı, yumuşatılmış
    var hull = convexHull(bot.concat(top));
    var hb = W(0.1, 0, 0.0), ht = W(0.05, 0, 0.12);
    var gs = ctx.createLinearGradient(ht.x, ht.y, hb.x, hb.y);
    gs.addColorStop(0, shade(skin, -0.02)); gs.addColorStop(0.75, shade(skin, -0.12)); gs.addColorStop(1, shade(skin, -0.32));
    ctx.fillStyle = gs;
    smoothPath(ctx, hull); ctx.fill();
    ctx.strokeStyle = 'rgba(42,24,14,.6)'; ctx.lineWidth = Math.max(1, 1.2 * k); ctx.stroke();
    // üst yüzey: bilekten parmaklara açık ton
    var hd = W(0, 0, 0.12), tp = W(0.22, 0, 0.04);
    var g = ctx.createLinearGradient(hd.x, hd.y, tp.x, tp.y);
    g.addColorStop(0, shade(skin, -0.02)); g.addColorStop(0.5, shade(skin, 0.09)); g.addColorStop(1, shade(skin, 0.03));
    ctx.fillStyle = g;
    smoothPath(ctx, top); ctx.fill();
    // üst yüzeyin yanlara doğru gölgesi
    var cL = W(0.12, 0.05, 0.06), cR = W(0.12, -0.05, 0.06);
    var g2 = ctx.createLinearGradient(cL.x, cL.y, cR.x, cR.y);
    g2.addColorStop(0, 'rgba(60,30,15,.06)'); g2.addColorStop(0.5, 'rgba(255,240,225,.07)'); g2.addColorStop(1, 'rgba(60,30,15,.1)');
    ctx.fillStyle = g2; smoothPath(ctx, top); ctx.fill();
    // tarak kemikleri / tendonlar
    ctx.strokeStyle = 'rgba(255,240,220,.22)'; ctx.lineWidth = Math.max(1, 2 * k);
    [0.035, 0.01, -0.015, -0.038].forEach(function (v) { var a0 = W(0.04, v * 0.5, 0.095), a1 = W(0.2, v, 0.045); ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke(); });
    // ayak bileği kemiği (dış taraf)
    var mb = W(-0.005, -0.045, 0.1);
    ctx.fillStyle = shade(skin, 0.14); ctx.beginPath(); ctx.ellipse(mb.x, mb.y, 7 * k, 5 * k, 0, 0, TAU); ctx.fill();
    if (!toesBehind) drawToes();
    if (carrying) {
      var tc = W(0.26, 0.03, 0.09);
      ctx.save(); ctx.translate(tc.x, tc.y); ctx.rotate(-0.25);
      ctx.shadowColor = 'rgba(255,143,207,.9)'; ctx.shadowBlur = 10;
      var tw = 30 * k, th = 42 * k;
      ctx.drawImage(T.get(null), -tw / 2, -th, tw, th); ctx.restore();
    }
    ctx.restore();
  };
  function convexHull(P) {
    var p = P.map(function (q) { return { x: q.x, y: q.y }; }).sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var cr = function (o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); };
    var lo = [], up = [];
    p.forEach(function (q) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); });
    for (var i = p.length - 1; i >= 0; i--) { var q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    up.pop(); lo.pop();
    return lo.concat(up);
  }
  function smoothPath(ctx, p) {
    var n = p.length; if (n < 3) return;
    ctx.beginPath();
    ctx.moveTo((p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2);
    for (var i = 1; i <= n; i++) { var a = p[i % n], b = p[(i + 1) % n]; ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2); }
    ctx.closePath();
  }
  // pantolon paçası: kalça, diz, paça; dizde yuvarlak kırılma, kumaş kırışıkları, paça ağzı
  function trouser(ctx, H, K, M, wH, wK, wM, col) {
    var d1x = K.x - H.x, d1y = K.y - H.y, L1 = Math.hypot(d1x, d1y) || 1; d1x /= L1; d1y /= L1;
    var d2x = M.x - K.x, d2y = M.y - K.y, L2 = Math.hypot(d2x, d2y) || 1; d2x /= L2; d2y /= L2;
    var n1x = -d1y, n1y = d1x, n2x = -d2y, n2y = d2x;
    var nkx = n1x + n2x, nky = n1y + n2y, nl = Math.hypot(nkx, nky) || 1; nkx /= nl; nky /= nl;
    var r1 = Math.min(wK * 1.1, L1 * 0.4), r2 = Math.min(wK * 1.1, L2 * 0.4);
    var pts = function (s) {
      return {
        h: [H.x + n1x * wH * s, H.y + n1y * wH * s],
        a: [K.x - d1x * r1 + n1x * wK * s, K.y - d1y * r1 + n1y * wK * s],
        c: [K.x + nkx * wK * s * 1.08, K.y + nky * wK * s * 1.08],
        b: [K.x + d2x * r2 + n2x * wK * s, K.y + d2y * r2 + n2y * wK * s],
        cf: [K.x + d2x * L2 * 0.45 + n2x * (wK * 0.55 + wM * 0.5) * s, K.y + d2y * L2 * 0.45 + n2y * (wK * 0.55 + wM * 0.5) * s],
        m: [M.x + n2x * wM * s, M.y + n2y * wM * s]
      };
    };
    var L = pts(1), R = pts(-1);
    var ax = M.x - H.x, ay = M.y - H.y, al = Math.hypot(ax, ay) || 1, px = -ay / al, py = ax / al, wmax = Math.max(wH, wK);
    var g = ctx.createLinearGradient(K.x + px * wmax, K.y + py * wmax, K.x - px * wmax, K.y - py * wmax);
    g.addColorStop(0, shade(col, -0.42)); g.addColorStop(0.35, shade(col, 0.05)); g.addColorStop(0.55, shade(col, 0.1)); g.addColorStop(1, shade(col, -0.5));
    ctx.beginPath();
    ctx.moveTo(L.h[0], L.h[1]); ctx.lineTo(L.a[0], L.a[1]); ctx.quadraticCurveTo(L.c[0], L.c[1], L.b[0], L.b[1]); ctx.quadraticCurveTo(L.cf[0], L.cf[1], L.m[0], L.m[1]);
    ctx.quadraticCurveTo(M.x + d2x * wM * 0.25, M.y + d2y * wM * 0.25, R.m[0], R.m[1]);
    ctx.quadraticCurveTo(R.cf[0], R.cf[1], R.b[0], R.b[1]); ctx.quadraticCurveTo(R.c[0], R.c[1], R.a[0], R.a[1]); ctx.lineTo(R.h[0], R.h[1]);
    ctx.quadraticCurveTo(H.x - d1x * wH * 0.5, H.y - d1y * wH * 0.5, L.h[0], L.h[1]);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(15,8,4,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    // ütü çizgisi / dikiş
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = Math.max(1, wK * 0.08);
    ctx.beginPath(); ctx.moveTo(H.x + n1x * wH * 0.15, H.y + n1y * wH * 0.15); ctx.quadraticCurveTo(K.x + nkx * wK * 0.2, K.y + nky * wK * 0.2, M.x + n2x * wM * 0.1, M.y + n2y * wM * 0.1); ctx.stroke();
    // diz kırışıkları (iç büküm tarafında)
    var cross = d1x * d2y - d1y * d2x, inS = cross > 0 ? -1 : 1;
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = Math.max(1, wK * 0.07);
    for (var i = 0; i < 3; i++) {
      var o = (i - 1) * wK * 0.35, sx = K.x + (d1x + d2x) * o * 0.5 + nkx * wK * 0.85 * inS, sy = K.y + (d1y + d2y) * o * 0.5 + nky * wK * 0.85 * inS;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx - nkx * wK * 0.35 * inS + d1x * 4, sy - nky * wK * 0.35 * inS + d1y * 4, sx - nkx * wK * 0.7 * inS, sy - nky * wK * 0.7 * inS); ctx.stroke();
    }
    // dizin dış tarafında ışık
    ctx.strokeStyle = 'rgba(255,240,220,.1)'; ctx.lineWidth = Math.max(1, wK * 0.25);
    ctx.beginPath(); ctx.arc(K.x - nkx * wK * 0.2 * inS, K.y - nky * wK * 0.2 * inS, wK * 0.55, Math.atan2(-nky * inS, -nkx * inS) - 0.8, Math.atan2(-nky * inS, -nkx * inS) + 0.8); ctx.stroke();
    // paça ağzı
    ctx.save(); ctx.translate(M.x, M.y); ctx.rotate(Math.atan2(n2y, n2x));
    ctx.fillStyle = shade(col, -0.55); ctx.beginPath(); ctx.ellipse(0, 0, wM * 1.02, wM * 0.3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(col, -0.1); ctx.lineWidth = Math.max(1, wM * 0.16); ctx.beginPath(); ctx.ellipse(0, 0, wM * 1.02, wM * 0.3, 0, Math.PI, TAU); ctx.stroke();
    ctx.restore();
  }
  // çıplak bilek
  function skinLimb(ctx, A0, A1, w0, w1, skin) {
    var dx = A1.x - A0.x, dy = A1.y - A0.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    var g = ctx.createLinearGradient(A0.x + nx * w0, A0.y + ny * w0, A0.x - nx * w0, A0.y - ny * w0);
    g.addColorStop(0, shade(skin, -0.3)); g.addColorStop(0.45, shade(skin, 0.06)); g.addColorStop(1, shade(skin, -0.35));
    ctx.beginPath();
    ctx.moveTo(A0.x + nx * w0, A0.y + ny * w0); ctx.quadraticCurveTo((A0.x + A1.x) / 2 + nx * w1 * 0.9, (A0.y + A1.y) / 2 + ny * w1 * 0.9, A1.x + nx * w1, A1.y + ny * w1);
    ctx.lineTo(A1.x - nx * w1, A1.y - ny * w1); ctx.quadraticCurveTo((A0.x + A1.x) / 2 - nx * w1 * 0.9, (A0.y + A1.y) / 2 - ny * w1 * 0.9, A0.x - nx * w0, A0.y - ny * w0);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(42,24,14,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  }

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
