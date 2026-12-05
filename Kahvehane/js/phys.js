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
    if (!this.invM || this.kin) return [0, 0, 0];
    var l = toLocal(this.R, v);
    return toWorld(this.R, [l[0] * this.invIl[0], l[1] * this.invIl[1], l[2] * this.invIl[2]]);
  };
  Body.prototype.im = function () { return this.kin ? 0 : this.invM; };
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
  var REL = 0.95, ABS = 0.01;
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
    for (i = 0; i < 3; i++) { s = proj(a[i]); if (s > 0) return 0; if (s > aMax) { aMax = s; aI = i; } }
    for (i = 0; i < 3; i++) { s = proj(b[i]); if (s > 0) return 0; if (s > bMax) { bMax = s; bI = i; } }
    var eMax = -Infinity, eI = -1, eJ = -1, eN = null;
    for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) {
      var L = cross(a[i], b[j]), l = len(L);
      if (l < 1e-5) continue;
      L = mul(L, 1 / l);
      s = proj(L);
      if (s > 0) return 0;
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
    var cnt = 0, off = dot(n, fc);
    for (k = 0; k < poly.length; k++) {
      var dep = dot(n, poly[k]) - off;
      if (dep <= 0.004) {
        var pt = sub(poly[k], mul(n, dep * 0.5));
        out.push({ A: Rb, B: Ib, n: n, p: pt, pen: -dep, key: (flipped ? 'b' : 'a') + i + (sgn > 0 ? '+' : '-') + k });
        cnt++;
      }
    }
    return cnt;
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
    this.iter = o.iter || 16;
    this.sub = o.sub || 2;
    this.beta = 0.2; this.slop = 0.004;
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

  World.prototype.step = function (dt) {
    if (this.asleep) return;
    var h = dt / this.sub;
    for (var s = 0; s < this.sub; s++) this.substep(h);
    this.bodies.forEach(function (b) { b.f = v3(); b.t = v3(); });
    // toplu uyku: her şey sakinse durdur
    var calm = true;
    for (var i = 0; i < this.bodies.length; i++) {
      var b = this.bodies[i]; if (b.static || b.kin || b.ghost) continue;
      if (dot(b.v, b.v) > 0.0025 || dot(b.w, b.w) > 0.0025) { calm = false; break; }
    }
    this.calm = calm ? this.calm + dt : 0;
    if (this.calm > 0.7) { this.asleep = true; this.bodies.forEach(function (b) { b.v = v3(); b.w = v3(); }); }
    this.time += dt;
  };

  World.prototype.substep = function (dt) {
    var bodies = this.bodies, g = this.g, i, j, k;
    // dış kuvvetler
    for (i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      b.update();
      if (b.static || b.kin) continue;
      b.v[1] += g * dt;
      b.v = add(b.v, mul(b.f, b.invM * dt));
      b.w = add(b.w, b.invIw(mul(b.t, dt)));
    }
    // temaslar
    var contacts = [], boxes = bodies.map(function (b) { return b.aabb(); });
    for (i = 0; i < bodies.length; i++) for (j = i + 1; j < bodies.length; j++) {
      var A = bodies[i], B = bodies[j];
      if ((A.static || A.kin) && (B.static || B.kin)) continue;
      if (A.ghost || B.ghost) continue;
      var a = boxes[i], c = boxes[j];
      if (a.max[0] < c.min[0] || a.min[0] > c.max[0] || a.max[1] < c.min[1] || a.min[1] > c.max[1] || a.max[2] < c.min[2] || a.min[2] > c.max[2]) continue;
      collide(A, B, contacts);
    }
    var newCache = {}, cache = this.cache, beta = this.beta, slop = this.slop;
    // gövde hızlarını düz dizilerde tut (hız için)
    var nb = bodies.length;
    var V = new Float64Array(nb * 6), IM = new Float64Array(nb), II = [];
    for (i = 0; i < nb; i++) {
      var bd = bodies[i];
      V[i * 6] = bd.v[0]; V[i * 6 + 1] = bd.v[1]; V[i * 6 + 2] = bd.v[2]; V[i * 6 + 3] = bd.w[0]; V[i * 6 + 4] = bd.w[1]; V[i * 6 + 5] = bd.w[2];
      IM[i] = bd.im();
      II.push(bd);
    }
    var C = contacts.length, D = new Float64Array(C * 40);
    // D düzeni: 0 a,1 b, 2-4 n, 5-7 t1, 8-10 t2, 11-13 ra, 14-16 rb, 17 mn,18 m1,19 m2, 20 mu, 21 bias, 22 jn,23 j1,24 j2,
    // 25-27 Ia*(ra×n), 28-30 Ib*(rb×n) ... (açısal etkiler aşağıda dir başına hesaplanır)
    var ANG = [];   // her temas için 6 vektör: Ia(ra×n), Ib(rb×n), Ia(ra×t1), Ib(rb×t1), Ia(ra×t2), Ib(rb×t2) + ra×dir, rb×dir
    for (k = 0; k < C; k++) {
      var ct = contacts[k], A = ct.A, B = ct.B, n = ct.n;
      var ra = sub(ct.p, A.p), rb = sub(ct.p, B.p);
      var t1 = Math.abs(n[0]) > 0.6 ? norm(cross(n, [0, 1, 0])) : norm(cross(n, [1, 0, 0]));
      var t2 = cross(n, t1);
      var dirs = [n, t1, t2], ang = [], m3 = [];
      for (var di = 0; di < 3; di++) {
        var dr = dirs[di], rac = cross(ra, dr), rbc = cross(rb, dr);
        var ia = A.invIw(rac), ib = B.invIw(rbc);
        var x = A.im() + B.im() + dot(rac, ia) + dot(rbc, ib);
        m3.push(x > 0 ? 1 / x : 0);
        ang.push(rac, rbc, ia, ib);
      }
      ANG.push(ang);
      var o = k * 40;
      D[o] = A.idx; D[o + 1] = B.idx;
      D[o + 2] = n[0]; D[o + 3] = n[1]; D[o + 4] = n[2];
      D[o + 5] = t1[0]; D[o + 6] = t1[1]; D[o + 7] = t1[2];
      D[o + 8] = t2[0]; D[o + 9] = t2[1]; D[o + 10] = t2[2];
      D[o + 17] = m3[0]; D[o + 18] = m3[1]; D[o + 19] = m3[2];
      D[o + 20] = Math.min(A.mu, B.mu);
      D[o + 21] = ct.pen < 0 ? ct.pen / dt : beta / dt * Math.max(0, ct.pen - slop);   // boşluk varsa kapanana kadar serbest
      var jn = 0, j1 = 0, j2 = 0;
      var key = A.idx + ':' + B.idx, old = cache[key];
      if (old) for (var q = 0; q < old.length; q++) {
        var oc = old[q], dx = ct.p[0] - oc.p[0], dy = ct.p[1] - oc.p[1], dz = ct.p[2] - oc.p[2];
        if (dx * dx + dy * dy + dz * dz < 0.0009 && dot(oc.n, n) > 0.95) { jn = oc.jn; j1 = oc.j1; j2 = oc.j2; break; }
      }
      D[o + 22] = jn; D[o + 23] = j1; D[o + 24] = j2;
      ct.k = k;
      (newCache[key] = newCache[key] || []).push(ct);
      // sıcak başlatma uygula
      applyImp(o, jn, 0); applyImp(o, j1, 1); applyImp(o, j2, 2);
    }
    function applyImp(o, j, di) {
      if (!j) return;
      var a = D[o], b = D[o + 1], dx = D[o + 2 + di * 3], dy = D[o + 3 + di * 3], dz = D[o + 4 + di * 3];
      var ang = ANG[(o / 40) | 0], ia = ang[di * 4 + 2], ib = ang[di * 4 + 3];
      var ma = IM[a], mb = IM[b], ai = a * 6, bi = b * 6;
      V[ai] -= dx * j * ma; V[ai + 1] -= dy * j * ma; V[ai + 2] -= dz * j * ma;
      V[ai + 3] -= ia[0] * j; V[ai + 4] -= ia[1] * j; V[ai + 5] -= ia[2] * j;
      V[bi] += dx * j * mb; V[bi + 1] += dy * j * mb; V[bi + 2] += dz * j * mb;
      V[bi + 3] += ib[0] * j; V[bi + 4] += ib[1] * j; V[bi + 5] += ib[2] * j;
    }
    function relVel(o, di) {
      var a = D[o] * 6, b = D[o + 1] * 6, ang = ANG[(o / 40) | 0], rac = ang[di * 4], rbc = ang[di * 4 + 1];
      var dx = D[o + 2 + di * 3], dy = D[o + 3 + di * 3], dz = D[o + 4 + di * 3];
      // (vb + wb×rb - va - wa×ra)·d = vb·d + wb·(rb×d) - va·d - wa·(ra×d)
      return V[b] * dx + V[b + 1] * dy + V[b + 2] * dz + V[b + 3] * rbc[0] + V[b + 4] * rbc[1] + V[b + 5] * rbc[2]
        - V[a] * dx - V[a + 1] * dy - V[a + 2] * dz - V[a + 3] * rac[0] - V[a + 4] * rac[1] - V[a + 5] * rac[2];
    }
    for (var it = 0; it < this.iter; it++) {
      for (k = 0; k < C; k++) {
        var o2 = k * 40, lim = D[o2 + 20] * D[o2 + 22];
        var d1 = -relVel(o2, 1) * D[o2 + 18], old1 = D[o2 + 23], nj1 = Math.max(-lim, Math.min(lim, old1 + d1));
        D[o2 + 23] = nj1; applyImp(o2, nj1 - old1, 1);
        var d2 = -relVel(o2, 2) * D[o2 + 19], old2 = D[o2 + 24], nj2 = Math.max(-lim, Math.min(lim, old2 + d2));
        D[o2 + 24] = nj2; applyImp(o2, nj2 - old2, 2);
        var dn = (D[o2 + 21] - relVel(o2, 0)) * D[o2 + 17], oldn = D[o2 + 22], njn = Math.max(0, oldn + dn);
        D[o2 + 22] = njn; applyImp(o2, njn - oldn, 0);
      }
    }
    for (k = 0; k < C; k++) { var cc = contacts[k], o3 = k * 40; cc.jn = D[o3 + 22]; cc.j1 = D[o3 + 23]; cc.j2 = D[o3 + 24]; }
    for (i = 0; i < nb; i++) {
      var b2 = bodies[i]; if (b2.static || b2.kin) continue;
      b2.v = [V[i * 6], V[i * 6 + 1], V[i * 6 + 2]]; b2.w = [V[i * 6 + 3], V[i * 6 + 4], V[i * 6 + 5]];
    }
    this.cache = newCache;
    this.contacts = contacts;
    // tümleşim
    for (i = 0; i < bodies.length; i++) {
      var bb = bodies[i];
      if (bb.static) continue;
      if (!bb.kin) {
        // hafif sönüm (sayısal titremeyi bastırır)
        bb.v = mul(bb.v, 1 - 0.02 * dt * 60 / 60);
        bb.w = mul(bb.w, 1 - 0.6 * dt);
      }
      bb.p = add(bb.p, mul(bb.v, dt));
      var wq = [0, bb.w[0], bb.w[1], bb.w[2]];
      var dq = qmul(wq, bb.q);
      bb.q = qnorm([bb.q[0] + dq[0] * 0.5 * dt, bb.q[1] + dq[1] * 0.5 * dt, bb.q[2] + dq[2] * 0.5 * dt, bb.q[3] + dq[3] * 0.5 * dt]);
      bb.update();
    }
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
