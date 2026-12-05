global.window = undefined;
const P = require('../js/phys.js'); global.KH = global.KH || {}; KH.Phys = P;
const KS = require('../js/kulesim.js');
const assert = require('assert');
let placed = 0, collapses = 0, turns = 0, fakeNow = 0;
global.performance = { now: () => fakeNow };
function runTurn(sim, titrek) {
  let done = null;
  sim.opts.onPlaced = (i) => { done = { ok: true, i }; };
  sim.opts.onCollapse = (i) => { done = { ok: false, i }; };
  sim.startTurn({ pid: 'bot', bot: true, cur: { titrek } });
  let steps = 0;
  while (!done && steps < 60 * 40) { fakeNow += 16.7; sim.update(16.7, fakeNow); steps++; }
  return { done, secs: steps / 60 };
}
for (const seed of [11, 22, 33]) {
  const sim = new KS({});
  sim.build(1, seed, 15, null);
  let t0 = Date.now();
  for (let k = 0; k < 8; k++) {
    const r = runTurn(sim, k % 4 === 3);
    turns++;
    if (!r.done) { console.log('tur bitmedi', seed, k, sim.state); break; }
    if (r.done.ok) { placed++; } else { collapses++; console.log('yıkıldı', seed, 'tur', k); break; }
    sim.stopSim();
  }
  const info = sim.levelInfo();
  console.log('tohum', seed, 'kat', info.top + 1, 'üst kat blok', info.topCount, 'süre ms', Date.now() - t0);
}
console.log('turlar', turns, 'yerleşen', placed, 'yıkılan', collapses);
assert.ok(placed >= 12, 'botlar çoğunlukla başarılı çekmeli');
console.log('KULESIM TESTİ GEÇTİ');
