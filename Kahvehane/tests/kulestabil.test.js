// Kule kendi kendine yıkılmamalı: dokunmadan, yoklayıp bırakınca ve düzensiz kare hızında da sağlam kalmalı;
// ama katta tek kenar bloğu kalırsa yıkılmalı.
global.window = undefined;
const P = require('../js/phys.js'); global.KH = global.KH || {}; KH.Phys = P;
const KS = require('../js/kulesim.js'), assert = require('assert'), V = P.v;
let now = 0; Object.defineProperty(global, 'performance', { value: { now: () => now }, configurable: true });
function rnd(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const FRAMES = { '60 fps': () => 16.7, '144 fps': () => 6.9, '20 fps': () => 50, 'düzensiz': r => r() < 0.08 ? 60 + r() * 60 : 10 + r() * 30 };
function make(seed, mode) {
  const r = rnd(seed), sim = new KS({}); sim.build(1, seed * 7919 + 13, 15, null);
  sim.opts.onPlaced = () => { sim.res = 'ok'; }; sim.opts.onCollapse = () => { sim.res = 'yıkıldı'; };
  sim.run = ms => { for (let t = 0; t < ms && !sim.res;) { const d = FRAMES[mode](r); now += d; t += d; sim.update(Math.min(50, d), now); } };
  sim.pull = i => {
    sim.grab(i, 1);
    for (let d = 0, k = 0; k < 500 && sim.state === 'push' && !sim.res; k++) { d = Math.min(2.2, d + 0.013); sim.setPush(-d); sim.run(16); }
  };
  sim.place = () => { const s = sim.carry.slots[0]; for (let k = 0; k < 40; k++) { sim.carryTo(s.p[0], s.p[2]); sim.run(16); } sim.drop(); sim.run(7000); };
  return sim;
}
const shift = (sim, p0, skip) => Math.max(...sim.blocks.map((b, i) => i === skip ? 0 : V.len(V.sub(b.p, p0[i]))));
for (const mode of Object.keys(FRAMES)) {
  // dokunmadan
  let s = make(1, mode), p0 = s.blocks.map(b => b.p.slice());
  s.startTurn({ pid: 'a', cur: {} }); s.world.wake(); s.run(10000);
  assert.ok(!s.res && shift(s, p0) < 0.01, mode + ': dokunulmayan kule kıpırdamamalı (' + shift(s, p0) + ')');
  // gevşek, orta, sıkı bloğu yokla ve bırak
  for (const kind of ['loose', 'mid', 'tight']) {
    const i = s.blocks.findIndex((b, k) => k > 8 && b.kind === kind && s.allowed(k));
    s.grab(i, 1); for (let k = 0; k < 20; k++) { s.setPush(-0.15); s.run(16); }
    s.release(); s.run(4000); s.state = 'pick'; s.sel = -1;
  }
  assert.ok(!s.res && shift(s, p0) < 0.2, mode + ': yoklanıp bırakılan bloklar kuleyi yıkmamalı (' + shift(s, p0) + ')');
  // üst katlarda gevşek orta bloğu çekip üste koy (uç, kaldıraç olup üstteki bloğu devirmemeli)
  s = make(2, mode);
  for (const L of [12, 8, 5]) {
    s.res = null; s.startTurn({ pid: 'a', cur: {} });
    const i = L * 3 + 1; s.blocks[i].grip = KS.GRIP.loose; s.blocks[i].cap = 2.6;
    p0 = s.blocks.map(b => b.p.slice()); s.pull(i);
    assert.ok(s.state === 'carry' && shift(s, p0, i) < 0.05, mode + ': çekerken kule sağlam kalmalı, kat ' + L + ' (' + s.state + ' ' + shift(s, p0, i) + ')');
    s.place(); assert.strictEqual(s.res, 'ok', mode + ': konan blok durmalı');
    s.stopSim();
  }
  // aynı kattan bir de kenar bloğu: tek kenar kalır, yıkılmalı
  s.res = null; s.startTurn({ pid: 'a', cur: {} });
  s.blocks[15].grip = KS.GRIP.loose; s.blocks[15].cap = 2.6; s.pull(15); s.run(6000);
  assert.strictEqual(s.res, 'yıkıldı', mode + ': desteksiz kule yıkılmalı');
  console.log(mode, 'tamam');
}
console.log('KULE SAĞLAMLIK TESTİ GEÇTİ');
