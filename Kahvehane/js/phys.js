/* Kahvehane — küçük kutu fizik motoru (Kule modu için).
   Yalnızca kutular: SAT ile kutu-kutu çarpışma + kırpma ile temas noktaları,
   ardışık impuls çözücü (Baumgarte, sürtünme, sıcak başlatma), toplu uyku.
   Birimler: 1 birim ≈ 5 cm (blok 1.5 × 0.3 × 0.5). */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};

  // ---------- küçük vektör yardımcıları (dizi tabanlı) ----------
  function v3(x, y, z) { return [x || 0, y || 0, z || 0]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  // kuaterniyon [w, x, y, z]
  function qmul(a, b) {
    return [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
      a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
      a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  }
  function qnorm(q) { var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }
  function qaxis(ax, ang) { var s = Math.sin(ang / 2); return [Math.cos(ang / 2), ax[0] * s, ax[1] * s, ax[2] * s]; }
  // döndürme matrisi (sütunlar = yerel eksenlerin dünyadaki yönü)
  function qmat(q) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    return [
      [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],   // sütun 0 (yerel x)
      [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],   // sütun 1 (yerel y)
      [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]    // sütun 2 (yerel z)
    ];
  }
  // dünya vektörünü yerele: [dot(ax0,v), dot(ax1,v), dot(ax2,v)]
  function toLocal(R, v) { return [dot(R[0], v), dot(R[1], v), dot(R[2], v)]; }
  function toWorld(R, v) { return [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]]; }

  // ---------- gövde ----------
  function Body(o) {
    this.id = o.id;
    this.he = o.he.slice();                  // yarı boyutlar
    this.p = o.p.slice(); this.q = qnorm(o.q || [1, 0, 0, 0]);
    this.v = v3(); this.w = v3();
    this.static = !!o.static;
    this.mu = o.mu != null ? o.mu : 0.5;
    var m = o.static ? 0 : (o.mass || 1);
    this.invM = m ? 1 / m : 0;
    var hx = this.he[0], hy = this.he[1], hz = this.he[2];
    this.invIl = m ? [3 / (m * (hy * hy + hz * hz)), 3 / (m * (hx * hx + hz * hz)), 3 / (m * (hx * hx + hy * hy))] : [0, 0, 0];
    this.f = v3(); this.t = v3();
    this.ghost = false;                      // çarpışmaya girmez (elde tutulan blok)
    this.kin = false;                        // kinematik: konumu dışarıdan sürülür
    this.update();
  }
  Body.prototype.update = function () { this.R = qmat(this.q); };
  Body.prototype.invIw = function (v) {      // dünya ters eylemsizlik * v
    if (!this.invM || this.kin || this.frozen) return [0, 0, 0];
    var l = toLocal(this.R, v);
    return toWorld(this.R, [l[0] * this.invIl[0], l[1] * this.invIl[1], l[2] * this.invIl[2]]);
  };
  Body.prototype.im = function () { return this.kin || this.frozen ? 0 : this.invM; };
  Body.prototype.velAt = function (r) { return add(this.v, cross(this.w, r)); };
  Body.prototype.applyImpulse = function (J, r) {
    if (!this.invM || this.kin) return;
    this.v = add(this.v, mul(J, this.invM));
    this.w = add(this.w, this.invIw(cross(r, J)));
  };
  Body.prototype.aabb = function () {
    var R = this.R, h = this.he, e = [0, 0, 0];
    for (var k = 0; k < 3; k++) e[k] = Math.abs(R[0][k]) * h[0] + Math.abs(R[1][k]) * h[1] + Math.abs(R[2][k]) * h[2];
    return { min: sub(this.p, e), max: add(this.p, e) };
  };
  Body.prototype.corners = function () {
    var out = [], R = this.R, h = this.he;
    for (var i = 0; i < 8; i++) {
      var sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1;
      out.push(add(this.p, toWorld(R, [sx * h[0], sy * h[1], sz * h[2]])));
    }
    return out;
  };

  // ---------- kutu-kutu çarpışma ----------
  var REL = 0.95, ABS = 0.01, SPEC = 0.04;   // SPEC: bu kadar açıklığa kadar temas önceden (spekülatif) eklenir
  function collide(A, B, out) {
    var d = sub(B.p, A.p);
    var a = A.R, b = B.R, ha = A.he, hb = B.he;
    var best = -Infinity, bestKind = 0, bestI = -1, bestJ = -1, bestN = null;
    function proj(L) {
      var ra = ha[0] * Math.abs(dot(a[0], L)) + ha[1] * Math.abs(dot(a[1], L)) + ha[2] * Math.abs(dot(a[2], L));
      var rb = hb[0] * Math.abs(dot(b[0], L)) + hb[1] * Math.abs(dot(b[1], L)) + hb[2] * Math.abs(dot(b[2], L));
      return Math.abs(dot(d, L)) - (ra + rb);
    }
    var aMax = -Infinity, aI = -1, bMax = -Infinity, bI = -1, i, j, s;
    for (i = 0; i < 3; i++) { s = proj(a[i]); if (s > SPEC) return 0; if (s > aMax) { aMax = s; aI = i; } }
    for (i = 0; i < 3; i++) { s = proj(b[i]); if (s > SPEC) return 0; if (s > bMax) { bMax = s; bI = i; } }
    var eMax = -Infinity, eI = -1, eJ = -1, eN = null;
    for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) {
      var L = cross(a[i], b[j]), l = len(L);
      if (l < 1e-5) continue;
      L = mul(L, 1 / l);
      s = proj(L);
      if (s > SPEC) return 0;
      if (s > eMax) { eMax = s; eI = i; eJ = j; eN = L; }
    }
    // yüz eksenlerini tercih et
    if (bMax > REL * aMax + ABS) { best = bMax; bestKind = 2; bestI = bI; } else { best = aMax; bestKind = 1; bestI = aI; }
    if (eN && eMax > REL * best + ABS) { bestKind = 3; bestI = eI; bestJ = eJ; best = eMax; }
    if (bestKind === 1) return faceContact(A, B, bestI, a[bestI], dot(d, a[bestI]) < 0 ? -1 : 1, out, false);
    if (bestKind === 2) return faceContact(B, A, bestI, b[bestI], dot(d, b[bestI]) > 0 ? -1 : 1, out, true);
    // kenar-kenar
    var n = eN; if (dot(d, n) < 0) n = mul(n, -1);
    var cA = A.p.slice(), cB = B.p.slice(), k;
    for (k = 0; k < 3; k++) {
      if (k !== bestI) cA = add(cA, mul(a[k], (dot(a[k], n) > 0 ? 1 : -1) * ha[k]));
      if (k !== bestJ) cB = add(cB, mul(b[k], (dot(b[k], n) > 0 ? -1 : 1) * hb[k]));
    }
    var cp = segClosest(cA, a[bestI], ha[bestI], cB, b[bestJ], hb[bestJ]);
    var pt = mul(add(cp[0], cp[1]), 0.5);
    out.push({ A: A, B: B, n: n, p: pt, pen: -best, key: 'e' + bestI + bestJ });
    return 1;
  }
  function segClosest(c1, d1, h1, c2, d2, h2) {
    var r = sub(c1, c2), b = dot(d1, d2), c = dot(d1, r), f = dot(d2, r);
    var den = 1 - b * b, s = 0, t = 0;
    if (den > 1e-6) s = (b * f - c) / den;
    s = Math.max(-h1, Math.min(h1, s));
    t = Math.max(-h2, Math.min(h2, b * s + f));
    s = Math.max(-h1, Math.min(h1, b * t - c));
    return [add(c1, mul(d1, s)), add(c2, mul(d2, t))];
  }
  // ref kutusunun i. ekseni yönündeki yüzü; diğer kutunun en karşıt yüzü kırpılır
  function faceContact(Rb, Ib, i, axis, sgn, out, flipped) {
    var n = mul(axis, sgn);                         // ref'ten olaya doğru
    var R = Rb.R, h = Rb.he;
    var fc = add(Rb.p, mul(n, h[i]));
    // olay yüzü
    var IR = Ib.R, ih = Ib.he, best = -Infinity, jj = 0, js = 1, k;
    for (k = 0; k < 3; k++) { var dd = -dot(IR[k], n); if (Math.abs(dd) > best) { best = Math.abs(dd); jj = k; js = dd > 0 ? 1 : -1; } }
    var u = (jj + 1) % 3, w = (jj + 2) % 3;
    var ic = add(Ib.p, mul(IR[jj], js * ih[jj]));
    var eu = mul(IR[u], ih[u]), ew = mul(IR[w], ih[w]);
    var poly = [add(add(ic, eu), ew), add(sub(ic, eu), ew), sub(sub(ic, eu), ew), sub(add(ic, eu), ew)];
    // ref yüzünün yan düzlemleri
    var a1 = (i + 1) % 3, a2 = (i + 2) % 3;
    poly = clip(poly, R[a1], dot(R[a1], Rb.p) + h[a1]);
    poly = clip(poly, mul(R[a1], -1), -dot(R[a1], Rb.p) + h[a1]);
    poly = clip(poly, R[a2], dot(R[a2], Rb.p) + h[a2]);
    poly = clip(poly, mul(R[a2], -1), -dot(R[a2], Rb.p) + h[a2]);
    var off = dot(n, fc), cand = [];
    for (k = 0; k < poly.length; k++) {
      var dep = dot(n, poly[k]) - off;
      if (dep <= SPEC) cand.push({ q: poly[k], dep: dep, k: k });
    }
    // en çok 4 nokta: yüz eksenlerinde en uçtakiler (destek alanı korunur, çözücü hafifler)
    if (cand.length > 4) {
      var pick = [], ax2 = [R[a1], R[a2]];
      [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(function (d) {
        var best2 = null, bv = -Infinity;
        cand.forEach(function (c) { var v = dot(ax2[d[0]], c.q) * d[1]; if (v > bv && pick.indexOf(c) < 0) { bv = v; best2 = c; } });
        if (best2) pick.push(best2);
      });
      cand = pick;
    }
    cand.forEach(function (c) {
      var pt = sub(c.q, mul(n, c.dep * 0.5));
      out.push({ A: Rb, B: Ib, n: n, p: pt, pen: -c.dep, key: (flipped ? 'b' : 'a') + i + (sgn > 0 ? '+' : '-') + c.k });
    });
    return cand.length;
  }
  function clip(poly, nrm, off) {
    var res = [];
    for (var k = 0; k < poly.length; k++) {
      var p0 = poly[k], p1 = poly[(k + 1) % poly.length];
      var d0 = dot(nrm, p0) - off, d1 = dot(nrm, p1) - off;
      if (d0 <= 0) res.push(p0);
      if ((d0 < 0 && d1 > 0) || (d0 > 0 && d1 < 0)) res.push(add(p0, mul(sub(p1, p0), d0 / (d0 - d1))));
    }
    return res;
  }

  // ---------- dünya ----------
  function World(o) {
    o = o || {};
    this.g = o.g != null ? o.g : -100;
    this.bodies = [];
    this.iter = o.iter || 4;
    this.sub = o.sub || 8;
    this.beta = o.beta || 0.35; this.slop = 0.003; this.posIter = o.posIter || 6;
    this.linDamp = 0.08; this.angDamp = 0.7;                     // genel sönüm (1/sn)
    this.jitV = 0.0016; this.jitW = 0.004; this.jitDamp = 0.8;   // kıpırtı eşiği ve bastırma
    this.muFn = null;                                            // temas sürtünmesi (A, B) -> mu
    this.capFn = null;                                           // temas başına sürtünme kuvveti üst sınırı (A, B) -> N (0: yok)
    this.cache = {};                 // sıcak başlatma: çift -> nokta listesi
    this.asleep = false; this.calm = 0;
    this.time = 0;
  }
  World.prototype.add = function (o) { var b = new Body(o); b.idx = this.bodies.length; this.bodies.push(b); return b; };
  World.prototype.wake = function () { this.asleep = false; this.calm = 0; };
  World.prototype.applyForce = function (b, F, at) {
    b.f = add(b.f, F);
    if (at) b.t = add(b.t, cross(sub(at, b.p), F));
    this.wake();
  };

  // Adım: çarpışma kare başına bir kez bulunur; alt adımlarda temasların ayrılması gövdelerin hareketinden
  // güncellenir (yerel tutunma noktaları). Her alt adımda sıcak başlatma + hız çözümü + konum düzeltmesi.
  World.prototype.step = function (dt) {
    if (this.asleep) return;
    var bodies = this.bodies, nb = bodies.length, i, j, k;
    for (i = 0; i < nb; i++) { bodies[i].update(); bodies[i].idx = i; }
    // ---- temaslar (kare başına bir kez) ----
    var frozenKeep = {}, contacts = [], boxes = bodies.map(function (b) { return b.aabb(); }), M = 0.05;
    for (i = 0; i < nb; i++) for (j = i + 1; j < nb; j++) {
      var A = bodies[i], B = bodies[j];
      if ((A.static || A.kin || A.frozen) && (B.static || B.kin || B.frozen)) {
        // donmuş çift çözülmez ama taşıdığı yük unutulmaz (çözülünce yığın çökmesin)
        var fk = i + ':' + j; if (this.cache[fk]) frozenKeep[fk] = this.cache[fk];
        else { fk = j + ':' + i; if (this.cache[fk]) frozenKeep[fk] = this.cache[fk]; }
        continue;
      }
      if (A.ghost || B.ghost) continue;
      var a = boxes[i], c = boxes[j];
      if (a.max[0] < c.min[0] - M || a.min[0] > c.max[0] + M || a.max[1] < c.min[1] - M || a.min[1] > c.max[1] + M || a.max[2] < c.min[2] - M || a.min[2] > c.max[2] + M) continue;
      collide(A, B, contacts);
    }
    // aşağıdan yukarı çöz: yığın yükü katman katman iletilir (geri konan blokların sırası karışmasın)
    contacts.sort(function (x, y) { return x.p[1] - y.p[1]; });
    var cache = this.cache, newCache = frozenKeep, muFn = this.muFn, capFn = this.capFn;
    var C = contacts.length, ST = 72, D = new Float64Array(C * ST);
    // gövde başlangıç durumu (temas ayrılması için)
    var P0 = new Float64Array(nb * 3), IM = new Float64Array(nb);
    for (i = 0; i < nb; i++) { var bi = bodies[i]; P0[i * 3] = bi.p[0]; P0[i * 3 + 1] = bi.p[1]; P0[i * 3 + 2] = bi.p[2]; IM[i] = bi.im(); }
    // D: 0 a,1 b, 2-10 n,t1,t2, 11-13 m, 14 mu, 15 pen0, 17-19 j, 20 jp, 21 cap, 22-24 la(yerel), 25-27 lb(yerel), 28-30 ra0, 31-33 rb0,
    //    36.. her yön 12 sayı: ra×d, rb×d, Ia(ra×d), Ib(rb×d)
    for (k = 0; k < C; k++) {
      var ct = contacts[k], A2 = ct.A, B2 = ct.B, n = ct.n, o = k * ST;
      var ra = sub(ct.p, A2.p), rb = sub(ct.p, B2.p);
      var t1 = Math.abs(n[0]) > 0.6 ? norm(cross(n, [0, 1, 0])) : norm(cross(n, [1, 0, 0]));
      var t2 = cross(n, t1), dirs = [n, t1, t2];
      D[o] = A2.idx; D[o + 1] = B2.idx;
      for (var di = 0; di < 3; di++) {
        var dr = dirs[di], rac = cross(ra, dr), rbc = cross(rb, dr), ia = A2.invIw(rac), ib = B2.invIw(rbc);
        D[o + 2 + di * 3] = dr[0]; D[o + 3 + di * 3] = dr[1]; D[o + 4 + di * 3] = dr[2];
        var x = A2.im() + B2.im() + dot(rac, ia) + dot(rbc, ib);
        D[o + 11 + di] = x > 0 ? 1 / x : 0;
        var q0 = o + 36 + di * 12;
        D[q0] = rac[0]; D[q0 + 1] = rac[1]; D[q0 + 2] = rac[2]; D[q0 + 3] = rbc[0]; D[q0 + 4] = rbc[1]; D[q0 + 5] = rbc[2];
        D[q0 + 6] = ia[0]; D[q0 + 7] = ia[1]; D[q0 + 8] = ia[2]; D[q0 + 9] = ib[0]; D[q0 + 10] = ib[1]; D[q0 + 11] = ib[2];
      }
      D[o + 14] = muFn ? muFn(A2, B2) : Math.min(A2.mu, B2.mu);
      D[o + 15] = ct.pen;
      var cap = capFn ? capFn(A2, B2) : 0;
      D[o + 21] = cap > 0 ? cap : Infinity;
      var la = toLocal(A2.R, ra), lb = toLocal(B2.R, rb);
      D[o + 22] = la[0]; D[o + 23] = la[1]; D[o + 24] = la[2]; D[o + 25] = lb[0]; D[o + 26] = lb[1]; D[o + 27] = lb[2];
      D[o + 28] = ra[0]; D[o + 29] = ra[1]; D[o + 30] = ra[2]; D[o + 31] = rb[0]; D[o + 32] = rb[1]; D[o + 33] = rb[2];
      // sıcak başlatma: önceki karenin (alt adım başına) impulsları
      var jn = 0, j1 = 0, j2 = 0, key = A2.idx + ':' + B2.idx, old = cache[key];
      if (old) for (var q = 0; q < old.length; q++) {
        var oc = old[q], dx = ct.p[0] - oc.p[0], dy = ct.p[1] - oc.p[1], dz = ct.p[2] - oc.p[2];
        if (dx * dx + dy * dy + dz * dz < 0.0009 && dot(oc.n, n) > 0.95) { jn = oc.jn; j1 = oc.j1; j2 = oc.j2; break; }
      }
      D[o + 17] = jn; D[o + 18] = j1; D[o + 19] = j2;
      (newCache[key] = newCache[key] || []).push(ct);
    }
    var V = new Float64Array(nb * 6), PV = new Float64Array(nb * 6);
    function applyImp(VV, o, j, di) {
      if (!j) return;
      var a = D[o], b = D[o + 1], dx = D[o + 2 + di * 3], dy = D[o + 3 + di * 3], dz = D[o + 4 + di * 3];
      var q0 = o + 36 + di * 12, ma = IM[a] * j, mb = IM[b] * j, ai = a * 6, bi = b * 6;
      VV[ai] -= dx * ma; VV[ai + 1] -= dy * ma; VV[ai + 2] -= dz * ma;
      VV[ai + 3] -= D[q0 + 6] * j; VV[ai + 4] -= D[q0 + 7] * j; VV[ai + 5] -= D[q0 + 8] * j;
      VV[bi] += dx * mb; VV[bi + 1] += dy * mb; VV[bi + 2] += dz * mb;
      VV[bi + 3] += D[q0 + 9] * j; VV[bi + 4] += D[q0 + 10] * j; VV[bi + 5] += D[q0 + 11] * j;
    }
    function relVel(VV, o, di) {
      var a = D[o] * 6, b = D[o + 1] * 6, q0 = o + 36 + di * 12;
      var dx = D[o + 2 + di * 3], dy = D[o + 3 + di * 3], dz = D[o + 4 + di * 3];
      return VV[b] * dx + VV[b + 1] * dy + VV[b + 2] * dz + VV[b + 3] * D[q0 + 3] + VV[b + 4] * D[q0 + 4] + VV[b + 5] * D[q0 + 5]
        - VV[a] * dx - VV[a + 1] * dy - VV[a + 2] * dz - VV[a + 3] * D[q0] - VV[a + 4] * D[q0 + 1] - VV[a + 5] * D[q0 + 2];
    }
    var h = dt / this.sub, g = this.g, slop = this.slop, beta = this.beta;
    var lin = Math.max(0, 1 - this.linDamp * h), angd = Math.max(0, 1 - this.angDamp * h);
    var PB = new Float64Array(C), VB = new Float64Array(C);
    for (var s = 0; s < this.sub; s++) {
      // hızlar + dış kuvvetler
      for (i = 0; i < nb; i++) {
        var bd = bodies[i], i6 = i * 6;
        if (!bd.static && !bd.kin && !bd.frozen) {
          bd.v[1] += g * h;
          if (bd.f[0] || bd.f[1] || bd.f[2]) { bd.v = add(bd.v, mul(bd.f, bd.invM * h)); bd.w = add(bd.w, bd.invIw(mul(bd.t, h))); }
        }
        V[i6] = bd.v[0]; V[i6 + 1] = bd.v[1]; V[i6 + 2] = bd.v[2]; V[i6 + 3] = bd.w[0]; V[i6 + 4] = bd.w[1]; V[i6 + 5] = bd.w[2];
        PV[i6] = 0; PV[i6 + 1] = 0; PV[i6 + 2] = 0; PV[i6 + 3] = 0; PV[i6 + 4] = 0; PV[i6 + 5] = 0;
      }
      // güncel ayrılma: tutunma noktalarının kareden beri yer değiştirmesi
      for (k = 0; k < C; k++) {
        var o1 = k * ST, ia1 = D[o1], ib1 = D[o1 + 1], BA = bodies[ia1], BB = bodies[ib1];
        var RA = BA.R, RB = BB.R, lx = D[o1 + 22], ly = D[o1 + 23], lz = D[o1 + 24], mx = D[o1 + 25], my = D[o1 + 26], mz = D[o1 + 27];
        var dAx = BA.p[0] - P0[ia1 * 3] + RA[0][0] * lx + RA[1][0] * ly + RA[2][0] * lz - D[o1 + 28];
        var dAy = BA.p[1] - P0[ia1 * 3 + 1] + RA[0][1] * lx + RA[1][1] * ly + RA[2][1] * lz - D[o1 + 29];
        var dAz = BA.p[2] - P0[ia1 * 3 + 2] + RA[0][2] * lx + RA[1][2] * ly + RA[2][2] * lz - D[o1 + 30];
        var dBx = BB.p[0] - P0[ib1 * 3] + RB[0][0] * mx + RB[1][0] * my + RB[2][0] * mz - D[o1 + 31];
        var dBy = BB.p[1] - P0[ib1 * 3 + 1] + RB[0][1] * mx + RB[1][1] * my + RB[2][1] * mz - D[o1 + 32];
        var dBz = BB.p[2] - P0[ib1 * 3 + 2] + RB[0][2] * mx + RB[1][2] * my + RB[2][2] * mz - D[o1 + 33];
        // n A'dan B'ye: B'nin n yönünde uzaklaşması ayrılmayı artırır (pen azalır)
        var pen = D[o1 + 15] - ((dBx - dAx) * D[o1 + 2] + (dBy - dAy) * D[o1 + 3] + (dBz - dAz) * D[o1 + 4]);
        VB[k] = pen < 0 ? pen / h : 0;
        PB[k] = pen > slop ? beta / h * (pen - slop) : 0;
        D[o1 + 20] = 0;
        // sıcak başlatma
        applyImp(V, o1, D[o1 + 17], 0); applyImp(V, o1, D[o1 + 18], 1); applyImp(V, o1, D[o1 + 19], 2);
      }
      var it, o2;
      for (it = 0; it < this.iter; it++) {
        for (k = 0; k < C; k++) {
          o2 = k * ST;
          var dn = (VB[k] - relVel(V, o2, 0)) * D[o2 + 11], oldn = D[o2 + 17], njn = Math.max(0, oldn + dn);
          D[o2 + 17] = njn; applyImp(V, o2, njn - oldn, 0);
          var old1 = D[o2 + 18], old2 = D[o2 + 19];
          if (njn === 0 && old1 === 0 && old2 === 0) continue;     // temas yok (açıklık): sürtünme de yok
          var lim = Math.min(D[o2 + 14] * njn, D[o2 + 21] * h);
          var n1 = old1 - relVel(V, o2, 1) * D[o2 + 12], n2 = old2 - relVel(V, o2, 2) * D[o2 + 13];
          var tl = Math.sqrt(n1 * n1 + n2 * n2);
          if (tl > lim) { var sc = lim / tl; n1 *= sc; n2 *= sc; }
          D[o2 + 18] = n1; applyImp(V, o2, n1 - old1, 1);
          D[o2 + 19] = n2; applyImp(V, o2, n2 - old2, 2);
        }
      }
      for (it = 0; it < this.posIter; it++) {
        for (k = 0; k < C; k++) {
          if (!PB[k]) continue;
          o2 = k * ST;
          var dp = (PB[k] - relVel(PV, o2, 0)) * D[o2 + 11], oldp = D[o2 + 20], njp = Math.max(0, oldp + dp);
          D[o2 + 20] = njp; applyImp(PV, o2, njp - oldp, 0);
        }
      }
      // tümleşim
      for (i = 0; i < nb; i++) {
        var bb = bodies[i];
        if (bb.static || bb.frozen) continue;
        var j6 = i * 6;
        if (!bb.kin) {
          var vx = V[j6] * lin, vy = V[j6 + 1] * lin, vz = V[j6 + 2] * lin, wx = V[j6 + 3] * angd, wy = V[j6 + 4] * angd, wz = V[j6 + 5] * angd;
          var v2 = vx * vx + vy * vy + vz * vz, w2 = wx * wx + wy * wy + wz * wz;
          if (v2 < this.jitV && w2 < this.jitW) { var jd = this.jitDamp; vx *= jd; vy *= jd; vz *= jd; wx *= jd; wy *= jd; wz *= jd; }
          bb.v = [vx, vy, vz]; bb.w = [wx, wy, wz];
        }
        var px = bb.v[0] + PV[j6], py = bb.v[1] + PV[j6 + 1], pz = bb.v[2] + PV[j6 + 2];
        bb.p = [bb.p[0] + px * h, bb.p[1] + py * h, bb.p[2] + pz * h];
        var ox = bb.w[0] + PV[j6 + 3], oy = bb.w[1] + PV[j6 + 4], oz = bb.w[2] + PV[j6 + 5];
        if (ox || oy || oz) {
          var dq = qmul([0, ox, oy, oz], bb.q);
          bb.q = qnorm([bb.q[0] + dq[0] * 0.5 * h, bb.q[1] + dq[1] * 0.5 * h, bb.q[2] + dq[2] * 0.5 * h, bb.q[3] + dq[3] * 0.5 * h]);
          bb.update();
        }
      }
    }
    for (k = 0; k < C; k++) { var cc = contacts[k], o3 = k * ST; cc.jn = D[o3 + 17]; cc.j1 = D[o3 + 18]; cc.j2 = D[o3 + 19]; }
    this.cache = newCache;
    this.contacts = contacts;
    for (i = 0; i < nb; i++) { bodies[i].f = v3(); bodies[i].t = v3(); }
    // toplu uyku: her şey sakinse durdur
    var calm = true;
    for (i = 0; i < nb; i++) {
      var b3 = bodies[i]; if (b3.static || b3.kin || b3.ghost || b3.frozen) continue;
      if (dot(b3.v, b3.v) > 0.0025 || dot(b3.w, b3.w) > 0.0025) { calm = false; break; }
    }
    this.calm = calm ? this.calm + dt : 0;
    if (this.calm > 0.7) { this.asleep = true; bodies.forEach(function (b) { b.v = v3(); b.w = v3(); }); }
    this.time += dt;
  };

  // Duran yığının taşıma kuvvetlerini önceden hesapla: konumlar değişmez, yalnızca sıcak başlatma dolar.
  // (Sıfır kuvvetle uyanan yüksek yığın bir an çöker ve bloklar kayar.)
  World.prototype.prime = function (dt, n) {
    var st = this.bodies.map(function (b) { return { p: b.p, q: b.q }; }), as = this.asleep, calm = this.calm, tm = this.time;
    for (var k = 0; k < n; k++) {
      this.asleep = false;
      this.step(dt);
      this.bodies.forEach(function (b, i) { b.p = st[i].p.slice(); b.q = st[i].q.slice(); b.v = v3(); b.w = v3(); b.update(); });
    }
    this.asleep = as; this.calm = calm; this.time = tm;
  };
  // tek gövdenin temas belleğini sil (yeri elle değiştirildi)
  World.prototype.forget = function (b) {
    var c = this.cache, id = this.bodies.indexOf(b);
    Object.keys(c).forEach(function (k) { var s = k.split(':'); if (+s[0] === id || +s[1] === id) delete c[k]; });
  };

  // durum (ağ ve kayıt için): [x,y,z,qw,qx,qy,qz] gövde başına, sabitler hariç
  World.prototype.snapshot = function () {
    var out = [];
    this.bodies.forEach(function (b) {
      if (b.static) return;
      out.push(+b.p[0].toFixed(4), +b.p[1].toFixed(4), +b.p[2].toFixed(4), +b.q[0].toFixed(5), +b.q[1].toFixed(5), +b.q[2].toFixed(5), +b.q[3].toFixed(5));
    });
    return out;
  };
  World.prototype.restore = function (snap) {
    var k = 0;
    this.bodies.forEach(function (b) {
      if (b.static) return;
      if (k + 7 > snap.length) return;
      b.p = [snap[k], snap[k + 1], snap[k + 2]]; b.q = qnorm([snap[k + 3], snap[k + 4], snap[k + 5], snap[k + 6]]);
      b.v = v3(); b.w = v3(); b.update(); k += 7;
    });
    this.cache = {};
  };

  KH.Phys = { World: World, Body: Body, v: { add: add, sub: sub, mul: mul, dot: dot, cross: cross, len: len, norm: norm, toLocal: toLocal, toWorld: toWorld, qaxis: qaxis, qmul: qmul, qnorm: qnorm, qmat: qmat } };
  if (typeof module !== 'undefined') module.exports = KH.Phys;
})(typeof window !== 'undefined' ? window : globalThis);
