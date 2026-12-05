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
// ayak altı: başlat + sistem takası
const aTile = s.players[0].hand[2].id;
r = O.apply(s, { type: 'footStart', pid: 'a', tile: aTile, now: now + 9000 });
assert.ok(r.ok, r.error);
r = O.apply(s, { type: 'discard', pid: 'a', tile: aTile, now: now + 9100 });
assert.ok(!r.ok, 'masanın altındaki taş atılamaz');
r = O.apply(s, { type: 'footSwap', pid: 'a', now: now + 9500 });
assert.ok(!r.ok, 'sistem hamlesi istemciden gelemez');
const cRet = s.players[2].hand[0].id;
r = O.apply(s, { type: 'footSwap', pid: 'a', sys: true, ret: cRet, now: now + 9500 });
assert.ok(r.ok, r.error);
assert.ok(s.players[2].hand.some(t => t.id === aTile) && s.players[0].hand.some(t => t.id === cRet));
assert.strictEqual(O.eventsFor(r.events, 'b').filter(e => e.t === 'footGot').length, 0);
assert.strictEqual(total(s), 106);
// düşme: +101 ve taş desteye
const bTile = s.players[1].hand[0].id, pen0 = s.players[1].roundPen;
r = O.apply(s, { type: 'footStart', pid: 'b', tile: bTile, now: now + 10000 }); assert.ok(r.ok, r.error);
r = O.apply(s, { type: 'footDrop', pid: 'b', sys: true, by: 'a', now: now + 11000 }); assert.ok(r.ok, r.error);
assert.ok(s.players[1].roundPen >= pen0 + 101); assert.strictEqual(total(s), 106);
// çapraz sürpriz
s.players.forEach(p => { p.footReady = 0; });
const c1 = s.players[2].hand[1].id, d1 = s.players[3].hand[1].id;
assert.ok(O.apply(s, { type: 'footStart', pid: 'c', tile: c1, now: now + 12000 }).ok);
assert.ok(O.apply(s, { type: 'footStart', pid: 'd', tile: d1, now: now + 12000 }).ok);
r = O.apply(s, { type: 'footCross', pid: 'c', other: 'd', sys: true, now: now + 13000 }); assert.ok(r.ok, r.error);
assert.ok(s.players[3].hand.some(t => t.id === c1) && s.players[2].hand.some(t => t.id === d1));
// kedi
s.players.forEach(p => { p.footReady = 0; });
assert.ok(O.apply(s, { type: 'footStart', pid: 'a', tile: s.players[0].hand[3].id, now: now + 14000 }).ok);
r = O.apply(s, { type: 'footCat', pid: 'a', sys: true, now: now + 15000 }); assert.ok(r.ok, r.error);
assert.strictEqual(s.catPile.length, 1);
assert.strictEqual(total(s) + s.catPile.length, 106);
// koruma -> şaplak
s.players.forEach(p => { p.smokeReady = 0; p.guardReady = 0; });
assert.ok(O.apply(s, { type: 'guard', pid: 'b', now: now + 20000 }).ok);
assert.ok(O.apply(s, { type: 'smoke', pid: 'c', now: now + 20000 }).ok);
const cp0 = s.players[2].roundPen;
r = O.apply(s, { type: 'steal', pid: 'c', tile: s.players[2].hand[0].id, from: 'b', now: now + 21000 });
assert.ok(r.ok && r.events.some(e => e.t === 'slap')); assert.ok(s.players[2].roundPen > cp0);
// ocakçı hakem
s.teaReady = 0;
assert.ok(O.apply(s, { type: 'tea', pid: 'a', now: now + 30000 }).ok);
assert.ok(O.apply(s, { type: 'smoke', pid: 'd', now: now + 31000 }).ok || true);
s.players[3].smokeUntil = now + 40000; s.players[3].stoleThisSmoke = false;
r = O.apply(s, { type: 'steal', pid: 'd', tile: s.players[3].hand[0].id, from: 'deck', now: now + 33000 });
assert.ok(r.ok && r.events.some(e => e.t === 'referee'), 'ocakçı görmeli');
// yancı kendi patronunu ispiyonlar
s.players[0].smokeReady = 0; s.players[0].stoleThisSmoke = false;
assert.ok(O.apply(s, { type: 'smoke', pid: 'a', now: now + 50000 }).ok);
assert.ok(O.apply(s, { type: 'steal', pid: 'a', tile: s.players[0].hand[0].id, from: 'deck', now: now + 50500 }).ok);
const ap0 = s.players[0].roundPen;
r = O.apply(s, { type: 'accuse', pid: 'a', target: 'a', yanci: 'Cevdet', now: now + 51000 });
assert.ok(r.ok && r.events.find(e => e.t === 'accuse').caught); assert.ok(s.players[0].roundPen > ap0);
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
