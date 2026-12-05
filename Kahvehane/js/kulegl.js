/* Kahvehane — Kule blokları için küçük WebGL çizici.
   Derinlik tamponu sayesinde bloklar her açıdan doğru sırada görünür (boyama sırası hatası yok).
   Bloklar ahşap dokuyla kaplanır (dört ton; her bloğun tonu kurulumdaki tohumdan gelir).
   Kamera, 2D sahnelerin kullandığı aynı modelden (pos, f, r, u, focal, cx, cy) kurulur; çıktı
   2D tuvale drawImage ile basılır. WebGL yoksa çağıranlar eski 2D çizime döner. */
(function (root) {
  'use strict';
  var KH = root.KH, E = KH.Engine;
  var COLS = ['r', 'b', 'g', 'y'];
  var NEAR = 0.05, FAR = 200;

  var VS = [
    'attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUV; attribute float aType;',
    'uniform mat4 uVP; uniform mat4 uM; uniform vec3 uHe;',
    'varying vec3 vN; varying vec2 vUV; varying float vT;',
    'void main(){ vec4 w = uM * vec4(aPos * uHe, 1.0); vN = mat3(uM) * aNrm; vUV = aUV; vT = aType; gl_Position = uVP * w; }'
  ].join('\n');
  var FS = [
    'precision mediump float;',
    'uniform sampler2D uTex; uniform float uRow; uniform vec3 uL; uniform vec4 uTint; uniform vec3 uHi; uniform float uDim;',
    'varying vec3 vN; varying vec2 vUV; varying float vT;',
    'void main(){',
    '  vec2 uv;',
    '  float v = (uRow + 0.015 + vUV.y * 0.97) / 4.0;',
    '  if (vT < 0.5) uv = vec2(0.004 + vUV.x * 0.742, v); else uv = vec2(0.754 + vUV.x * 0.242, v);',
    '  vec4 c = texture2D(uTex, uv);',
    '  vec3 n = normalize(vN);',
    '  float l = 0.5 + 0.55 * max(dot(n, uL), 0.0) + 0.08 * max(n.y, 0.0);',
    '  vec3 col = c.rgb * l;',
    '  float g = dot(col, vec3(0.3, 0.59, 0.11));',
    '  col = mix(col, vec3(g) * 0.75, uDim);',
    '  col = col * uTint.rgb + uHi;',
    '  gl_FragColor = vec4(col * uTint.a, uTint.a);',
    '}'
  ].join('\n');

  function KuleGL() {
    this.cv = document.createElement('canvas'); this.cv.width = 2; this.cv.height = 2;
    var gl = null;
    try { gl = this.cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true }) || this.cv.getContext('experimental-webgl'); } catch (e) { gl = null; }
    this.gl = gl; this.ok = !!gl;
    if (gl) { try { this.init(); } catch (e) { this.ok = false; if (root.console) console.warn('KuleGL', e); } }
  }
  KuleGL.prototype.init = function () {
    var gl = this.gl;
    var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    this.pr = pr;
    var self = this;
    this.loc = {};
    ['aPos', 'aNrm', 'aUV', 'aType'].forEach(function (n) { self.loc[n] = gl.getAttribLocation(pr, n); });
    ['uVP', 'uM', 'uHe', 'uTex', 'uRow', 'uL', 'uTint', 'uHi', 'uDim'].forEach(function (n) { self.loc[n] = gl.getUniformLocation(pr, n); });
    // küp: 6 yüz x 4 köşe
    var pos = [], nrm = [], uv = [], typ = [], idx = [];
    var AX = [[2, 1], [0, 2], [0, 1]];   // her eksen için (u, v) eksenleri
    var vi = 0;
    for (var a = 0; a < 3; a++) for (var s = -1; s <= 1; s += 2) {
      var ua = AX[a][0], va = AX[a][1];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
        var p = [0, 0, 0]; p[a] = s; p[ua] = c[0]; p[va] = c[1];
        var n = [0, 0, 0]; n[a] = s;
        pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); uv.push((c[0] + 1) / 2, (c[1] + 1) / 2); typ.push(a === 0 ? 1 : 0);
      });
      idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3); vi += 4;
    }
    var buf = function (arr, T) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new T(arr), gl.STATIC_DRAW); return b; };
    this.bPos = buf(pos, Float32Array); this.bNrm = buf(nrm, Float32Array); this.bUV = buf(uv, Float32Array); this.bTyp = buf(typ, Float32Array);
    this.bIdx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    this.nIdx = idx.length;
    this.makeAtlas();
  };
  // doku atlası: her satır bir ahşap tonu; solda uzun yüz (boyuna damar), sağda uç yüz (yıllık halkalar)
  KuleGL.prototype.atlasCanvas = function () {
    var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
    var x = cv.getContext('2d');
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (var row = 0; row < 4; row++) {
      var tone = (row + 0.5) / 4, Y = row * 256;
      var hue = 30 + tone * 9, sat = 42 + tone * 12;
      var hsl = function (l, a) { return 'hsla(' + hue.toFixed(0) + ',' + sat.toFixed(0) + '%,' + l.toFixed(1) + '%,' + (a == null ? 1 : a) + ')'; };
      // uzun yüz
      var g = x.createLinearGradient(0, Y, 0, Y + 256);
      g.addColorStop(0, hsl(64 + tone * 7)); g.addColorStop(0.5, hsl(60 + tone * 7)); g.addColorStop(1, hsl(56 + tone * 7));
      x.fillStyle = g; x.fillRect(0, Y, 768, 256);
      for (var k = 0; k < 26; k++) {
        var yy = Y + 10 + rnd() * 236, amp = 2 + rnd() * 6, ph = rnd() * 6, fr = 0.004 + rnd() * 0.01;
        x.strokeStyle = hsl(42 + rnd() * 10, 0.18 + rnd() * 0.22); x.lineWidth = 1 + rnd() * 2.5;
        x.beginPath();
        for (var xx = 0; xx <= 768; xx += 16) { var yv = yy + Math.sin(xx * fr + ph) * amp; if (xx) x.lineTo(xx, yv); else x.moveTo(xx, yv); }
        x.stroke();
      }
      // budak
      if (row % 2 === 0) {
        var kx = 140 + rnd() * 480, ky = Y + 60 + rnd() * 130;
        for (var r = 22; r > 2; r -= 5) { x.strokeStyle = hsl(40, 0.35); x.lineWidth = 2; x.beginPath(); x.ellipse(kx, ky, r * 1.8, r * 0.7, 0, 0, Math.PI * 2); x.stroke(); }
        x.fillStyle = hsl(36, 0.5); x.beginPath(); x.ellipse(kx, ky, 6, 3, 0, 0, Math.PI * 2); x.fill();
      }
      // uç yüz: daha koyu, halkalar
      var X = 768;
      x.fillStyle = hsl(46 + tone * 7); x.fillRect(X, Y, 256, 256);
      var cx = X + 128 + (rnd() - 0.5) * 120, cy = Y + 128 + (rnd() - 0.5) * 80;
      x.save(); x.beginPath(); x.rect(X, Y, 256, 256); x.clip();
      for (var rr = 12; rr < 300; rr += 13 + rnd() * 6) { x.strokeStyle = hsl(36 + rnd() * 6, 0.3 + rnd() * 0.15); x.lineWidth = 1.5 + rnd() * 2; x.beginPath(); x.ellipse(cx, cy, rr * 1.15, rr, 0, 0, Math.PI * 2); x.stroke(); }
      x.restore();
      // kenar çizgileri (blok hatları belli olsun)
      x.lineWidth = 5; x.strokeStyle = 'rgba(70,40,18,.6)';
      x.strokeRect(2.5, Y + 2.5, 763, 251); x.strokeRect(X + 2.5, Y + 2.5, 251, 251);
    }
    return cv;
  };
  KuleGL.prototype.makeAtlas = function () {
    var gl = this.gl;
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlasCanvas());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.tex = t;
  };
  // fontlar (takım simgeleri çizimde font kullanmaz ama yine de) yenilemek için
  KuleGL.prototype.refresh = function () { if (this.ok) this.makeAtlas(); };

  // ---------- matrisler (sütun öncelikli) ----------
  function mmul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  }
  function fromRows(R) {   // satır listesinden sütun öncelikli dizi
    var o = new Float32Array(16);
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) o[c * 4 + r] = R[r][c];
    return o;
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  KuleGL.viewProj = function (cam, W, H) {
    var p = cam.pos, r = cam.r, u = cam.u, f = cam.f, F = cam.focal;
    var V = fromRows([[r[0], r[1], r[2], -dot(r, p)], [u[0], u[1], u[2], -dot(u, p)], [-f[0], -f[1], -f[2], dot(f, p)], [0, 0, 0, 1]]);
    var P = fromRows([
      [2 * F / W, 0, 1 - 2 * cam.cx / W, 0],
      [0, 2 * F / H, 2 * cam.cy / H - 1, 0],
      [0, 0, -(FAR + NEAR) / (FAR - NEAR), -2 * FAR * NEAR / (FAR - NEAR)],
      [0, 0, -1, 0]
    ]);
    return mmul(P, V);
  };
  // fizik -> sahne dönüşümü: Y ekseninde dönüş + ölçek
  KuleGL.worldYaw = function (yaw, sc) {
    var c = Math.cos(yaw), s = Math.sin(yaw);
    return fromRows([[sc * c, 0, -sc * s, 0], [0, sc, 0, 0], [sc * s, 0, sc * c, 0], [0, 0, 0, 1]]);
  };
  KuleGL.colorOf = function (b) { return Math.floor((b.tone || 0) * 4) % 4; };
  KuleGL.colorKey = function (b) { return COLS[KuleGL.colorOf(b)]; };

  // items: [{ b, hi:[r,g,b], dim, alpha, tint:[r,g,b] }]
  KuleGL.prototype.render = function (o) {
    var gl = this.gl, W = o.W, H = o.H, d = Math.min(2, o.dpr || 1);
    var pw = Math.max(2, Math.round(W * d)), ph = Math.max(2, Math.round(H * d));
    if (this.cv.width !== pw || this.cv.height !== ph) { this.cv.width = pw; this.cv.height = ph; }
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.pr);
    var L = this.loc;
    var bind = function (b, loc, n) { if (loc < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
    bind(this.bPos, L.aPos, 3); bind(this.bNrm, L.aNrm, 3); bind(this.bUV, L.aUV, 2); bind(this.bTyp, L.aType, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bIdx);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(L.uTex, 0);
    var VP = KuleGL.viewProj(o.cam, W, H);
    gl.uniformMatrix4fv(L.uVP, false, VP);
    var l = o.light || [-0.45, 1, 0.55], ll = Math.sqrt(dot(l, l));
    gl.uniform3f(L.uL, l[0] / ll, l[1] / ll, l[2] / ll);
    var world = o.world || null, self = this;
    var draw = function (it) {
      var b = it.b, R = b.R, p = b.p;
      var M = fromRows([[R[0][0], R[1][0], R[2][0], p[0]], [R[0][1], R[1][1], R[2][1], p[1]], [R[0][2], R[1][2], R[2][2], p[2]], [0, 0, 0, 1]]);
      if (world) M = mmul(world, M);
      gl.uniformMatrix4fv(L.uM, false, M);
      var he = b.he || [0.75, 0.15, 0.25];
      gl.uniform3f(L.uHe, he[0], he[1], he[2]);
      gl.uniform1f(L.uRow, KuleGL.colorOf(b));
      var t = it.tint || [1, 1, 1], h = it.hi || [0, 0, 0];
      gl.uniform4f(L.uTint, t[0], t[1], t[2], it.alpha == null ? 1 : it.alpha);
      gl.uniform3f(L.uHi, h[0], h[1], h[2]);
      gl.uniform1f(L.uDim, it.dim || 0);
      gl.drawElements(gl.TRIANGLES, self.nIdx, gl.UNSIGNED_SHORT, 0);
    };
    gl.disable(gl.BLEND); gl.depthMask(true);
    o.items.forEach(function (it) { if (it.alpha == null || it.alpha >= 1) draw(it); });
    var tr = o.items.filter(function (it) { return it.alpha != null && it.alpha < 1; });
    if (tr.length) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      tr.forEach(draw);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    return this.cv;
  };

  // ışın-blok kesişimi (fizik koordinatı): en yakın bloğun indeksi ve giriş yüzü
  KuleGL.pick = function (blocks, o, dir) {
    var best = null;
    blocks.forEach(function (b, i) {
      var he = b.he || [0.75, 0.15, 0.25], R = b.R;
      var rel = [o[0] - b.p[0], o[1] - b.p[1], o[2] - b.p[2]];
      var t0 = -Infinity, t1 = Infinity, ax = -1, sg = 0;
      for (var k = 0; k < 3; k++) {
        var oo = dot(rel, R[k]), dd = dot(dir, R[k]);
        if (Math.abs(dd) < 1e-9) { if (oo < -he[k] || oo > he[k]) return; continue; }
        var ta = (-he[k] - oo) / dd, tb = (he[k] - oo) / dd, s = -1;
        if (ta > tb) { var tmp = ta; ta = tb; tb = tmp; s = 1; }
        if (ta > t0) { t0 = ta; ax = k; sg = s; }
        if (tb < t1) t1 = tb;
        if (t0 > t1) return;
      }
      if (t1 < 0) return;
      var t = t0 > 0 ? t0 : t1;
      if (!best || t < best.t) best = { i: i, axis: ax, sign: sg, t: t };
    });
    return best;
  };

  var inst = null;
  KuleGL.get = function () { if (!inst) inst = new KuleGL(); return inst; };
  KH.KuleGL = KuleGL;
})(window);
