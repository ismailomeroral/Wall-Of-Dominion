const O = require('../js/okey.js');
const OB = require('../js/okeybot.js');
const OkeyHost = require('../js/okeyhost.js');
const assert = require('assert');

function seeded(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
function total(s) {
  return s.draw.length + 1 + s.players.reduce((a, p) => a + p.hand.length, 0) + s.discards.reduce((a, d) => a + d.length, 0) + s.melds.reduce((a, m) => a + m.tiles.length, 0);
}
const mkSt = (ind) => ({ okey: O.okeyOf(ind) });

// ---- grup çözümleme ----
let st = mkSt({ c: 'r', n: 5 }); // okey = kırmızı 6
const T = (c, n, id) => ({ id: id || Math.floor(Math.random() * 1e6), c, n });
const J = () => T('r', 6);
assert.strictEqual(O.analyzeGroup(st, [T('b', 3), T('b', 4), T('b', 5)]).type, 'run');
assert.strictEqual(O.analyzeGroup(st, [T('b', 12), T('b', 13), T('b', 1)]).sum, 26);
assert.strictEqual(O.analyzeGroup(st, [T('b', 13), T('b', 1), T('b', 2)]), null);
assert.strictEqual(O.analyzeGroup(st, [T('b', 7), T('y', 7), T('k', 7)]).type, 'set');
assert.strictEqual(O.analyzeGroup(st, [T('b', 7), T('b', 7), T('k', 7)]), null);
assert.strictEqual(O.analyzeGroup(st, [T('b', 3), J(), T('b', 5)]).sum, 12);
assert.strictEqual(O.analyzeGroup(st, [T('b', 9), T('y', 9), J()]).sum, 27);
assert.strictEqual(O.analyzeGroup(st, [{ id: 1, fake: true }, T('r', 7), T('r', 8)]).sum, 21, 'sahte okey = kırmızı 6');
assert.strictEqual(O.analyzeGroup(st, [T('k', 4), T('k', 4)]).type, 'pair');
assert.strictEqual(O.analyzeGroup(st, [T('k', 4), J()]).type, 'pair');
console.log('grup testleri tamam');

// ---- tam bot oyunları ----
let games = 0, finished = 0, opens = 0, cift = 0, pens = 0, adds = 0, maxSteps = 0;
for (let g = 0; g < 160; g++) {
  const rng = seeded(1000 + g);
  const n = g % 3 === 0 ? 2 : 4;
  const s = O.createGame({ players: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, isBot: true })), rules: { esli: n === 4 && g % 2 === 0 }, rng });
  assert.strictEqual(total(s), 106);
  let steps = 0;
  while (s.phase !== 'over' && steps < 4000) {
    steps++;
    const a = OB.decide(s, s.turn, rng);
    assert.ok(a, 'bot hamle üretmeli');
    let r = O.apply(s, a);
    if (!r.ok) {
      // geri dönüş
      const fb = s.phase === 'draw' ? { type: 'draw', pid: s.players[s.turn].id, from: 'deck' } : { type: 'discard', pid: s.players[s.turn].id, tile: OB.chooseDiscard(s, s.turn, null).id };
      r = O.apply(s, fb);
      if (!r.ok) throw new Error('takıldı: ' + JSON.stringify(a) + ' ' + r.error);
    }
    r.events.forEach(e => { if (e.t === 'open') { opens++; if (e.kind === 'cift') cift++; } if (e.t === 'penalty') pens++; if (e.t === 'add') adds++; });
    if (s.phase !== 'over') assert.strictEqual(total(s), 106, 'taş sayısı bozuldu');
  }
  maxSteps = Math.max(maxSteps, steps);
  games++;
  if (s.phase === 'over') { finished++; assert.ok(s.results && s.results.list.length === n); }
}
console.log('okey oyunları', games, 'biten', finished, 'açılış', opens, 'çift', cift, 'işleme', adds, 'ceza', pens, 'en uzun', maxSteps);
assert.strictEqual(finished, games);
assert.ok(opens > games, 'botlar açabilmeli');

// ---- hileler ----
let s = O.createGame({ players: ['a', 'b', 'c', 'd'].map(id => ({ id, name: id })), rules: { esli: true }, rng: seeded(3), startIndex: 0 });
let now = 100000;
let r = O.apply(s, { type: 'steal', pid: 'a', tile: s.players[0].hand[0].id, from: 'deck', now });
assert.ok(!r.ok, 'dumansız çalınamaz');
r = O.apply(s, { type: 'smoke', pid: 'a', now }); assert.ok(r.ok);
const before = s.players[1].hand.map(t => t.id).sort().join();
r = O.apply(s, { type: 'steal', pid: 'a', tile: s.players[0].hand[0].id, from: 'b', now: now + 1000 });
assert.ok(r.ok, r.error);
assert.notStrictEqual(s.players[1].hand.map(t => t.id).sort().join(), before);
assert.strictEqual(O.eventsFor(r.events, 'c').length, 0, 'çalma başkalarına görünmez');
assert.strictEqual(total(s), 106);
// suçlama: 5 sn içinde -> yakalanır
r = O.apply(s, { type: 'accuse', pid: 'c', target: 'a', now: now + 4000 });
assert.ok(r.ok && r.events.find(e => e.t === 'accuse').caught);
assert.strictEqual(s.players[0].roundPen, 101);
// haksız suçlama
r = O.apply(s, { type: 'accuse', pid: 'd', target: 'b', now: now + 4500 });
assert.ok(r.ok && !r.events.find(e => e.t === 'accuse').caught);
assert.strictEqual(s.players[3].roundPen, 101);
// 5 sn geçtiyse yakalanmaz
O.apply(s, { type: 'smoke', pid: 'b', now: now + 1 });
r = O.apply(s, { type: 'steal', pid: 'b', tile: s.players[1].hand[0].id, from: 'deck', now: now + 2000 });
assert.ok(r.ok, r.error);
r = O.apply(s, { type: 'accuse', pid: 'c', target: 'b', now: now + 8000 });
assert.ok(r.ok && !r.events.find(e => e.t === 'accuse').caught);
// ayak altı
const aTile = s.players[0].hand[2].id;
r = O.apply(s, { type: 'foot', pid: 'a', tile: aTile, now: now + 9000 });
assert.ok(r.ok, r.error);
assert.ok(s.players[2].hand.some(t => t.id === aTile));
r = O.apply(s, { type: 'footReturn', pid: 'c', tile: s.players[2].hand[0].id, now: now + 9500 });
assert.ok(r.ok, r.error);
assert.strictEqual(s.players[0].hand.length, 22); assert.strictEqual(s.players[2].hand.length, 21);
assert.strictEqual(total(s), 106);
console.log('hile testleri tamam');

// ---- host ile asenkron oyun (hızlı) ----
let done = 0;
for (let k = 0; k < 4; k++) {
  const h = new OkeyHost({
    players: ['a', 'b', 'c', 'd'].map(id => ({ id, name: id, isBot: true })), rules: { esli: k % 2 === 0, hile: true, turnSeconds: 5 }, speed: 0.003, rng: seeded(77 + k),
    onUpdate(events, host) {
      host.state.players.forEach(p => host.viewFor(p.id));
      if (events.some(e => e.t === 'roundEnd')) { done++; host.destroy(); }
    },
  });
  h.startRound();
}
setTimeout(() => {
  console.log('host okey oyunları biten', done, '/ 4');
  assert.strictEqual(done, 4);
  console.log('OKEY TESTLERİ GEÇTİ');
  process.exit(0);
}, 20000);
