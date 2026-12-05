const P = require('../js/phys.js');
const assert = require('assert');
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function build(levels, r) {
  const w = new P.World({ g: -100, iter: 14, sub: 4 });
  w.add({ id: 'table', he: [8, 0.5, 8], p: [0, -0.5, 0], static: true, mu: 0.6 });
  const blocks = [];
  for (let k = 0; k < levels; k++) {
    for (let i = 0; i < 3; i++) {
      const loose = k > 0 && r() < 0.4;
      const hy = 0.15;
      const off = (i - 1) * 0.505 + (r() - 0.5) * 0.003;
      const odd = k % 2 === 1;
      const p = odd ? [off, k * 0.3 + hy, (r() - 0.5) * 0.01] : [(r() - 0.5) * 0.01, k * 0.3 + hy, off];
      const q = odd ? P.v.qaxis([0, 1, 0], Math.PI / 2) : [1, 0, 0, 0];
      blocks.push(w.add({ id: 'b' + k + i, he: [0.75, hy, 0.25], p, q, mass: 1, mu: loose ? 0.1 : 0.45 }));
    }
  }
  return { w, blocks };
}
const r = rng(42);
const { w, blocks } = build(18, r);
const y0 = blocks.map(b => b.p[1]);
let t0 = Date.now();
for (let i = 0; i < 600; i++) w.step(1 / 60);
let ms = (Date.now() - t0) / 600;
const drift = Math.max(...blocks.map((b, i) => Math.abs(b.p[1] - y0[i])));
const lat = Math.max(...blocks.map((b) => Math.hypot(b.p[0], b.p[2])));
console.log('gevşek blok sayısı', blocks.filter(b=>b.mu<0.2).length); console.log('10 sn bekleme: en büyük dikey kayma', drift.toFixed(4), 'yatay max', lat.toFixed(3), 'adım ms', ms.toFixed(2), 'uyku', w.asleep);
assert.ok(drift < 0.12 && lat < 0.6, 'kule ayakta kalmalı');
// ortadaki bir bloğu (6. kat, orta) it
const target = blocks.slice(12, 40).find(b => b.mu < 0.2) || blocks[19];
const start = target.p.slice();
const axis = P.v.toWorld(target.R, [1, 0, 0]);
w.wake();
let maxOther = 0;
t0 = Date.now();
for (let i = 0; i < 360; i++) {
  // parmak: hedef noktaya yay-sönüm kuvveti (sınırlı)
  const want = P.v.add(start, P.v.mul(axis, Math.min(1.7, i * 0.006)));
  const err = P.v.sub(want, target.p);
  let F = P.v.sub(P.v.mul(err, 400), P.v.mul(target.v, 20));
  const fl = P.v.len(F); if (fl > 300) F = P.v.mul(F, 300 / fl);
  w.applyForce(target, F, target.p);
  w.step(1 / 60);
}
ms = (Date.now() - t0) / 360;
const moved = P.v.len(P.v.sub(target.p, start));
blocks.forEach((b, i) => { if (b !== target && i < 54) maxOther = Math.max(maxOther, Math.abs(b.p[1] - y0[i])); });
assert.ok(moved > 1.2 && maxOther < 0.1, 'gevşek blok çıkmalı, kule kıpırdamamalı');
console.log('itilen blok yer değiştirme', moved.toFixed(3), 'diğerlerinin dikey kayması', maxOther.toFixed(3), 'adım ms', ms.toFixed(2));
// yıkım: alt katta iki bloğu sil -> kule düşmeli
const { w: w2, blocks: b2 } = build(12, rng(7));
w2.bodies.splice(w2.bodies.indexOf(b2[0]), 1); w2.bodies.splice(w2.bodies.indexOf(b2[1]), 1);
w2.bodies.forEach((b, i) => b.idx = i);
for (let i = 0; i < 240; i++) w2.step(1 / 60);
const fell = b2.slice(3).some(b => b.p[1] < 0.15 + 0.3 * 2);
const topY = Math.max(...b2.slice(3).map(b => b.p[1]));
console.log('tek kenar bloğu kalınca üst blok y', topY.toFixed(2), 'yıkıldı mı', fell);
assert.ok(fell, 'desteksiz kule yıkılmalı');
console.log('FİZİK TESTİ GEÇTİ');
