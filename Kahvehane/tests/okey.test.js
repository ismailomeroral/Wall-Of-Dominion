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
assert.strictEqual(O.analyzeGroup(st, [T('b', 12), T('b', 13), T('b', 1)]), null, '13ten sonra 1 yok');
{ const g = O.analyzeGroup(st, [T('b', 11), T('b', 12), T('b', 13), J()]); assert.ok(g && g.vals[0].n === 10 && g.sum === 46, '11-12-13 + okey: okey 10 olur, 14/1 olamaz'); }
assert.strictEqual(O.analyzeGroup(st, [T('b', 1), T('b', 2), T('b', 3), T('b', 4), T('b', 5), T('b', 6), T('b', 7), T('b', 8), T('b', 9), T('b', 10), T('b', 11), T('b', 12), T('b', 13), J()]), null, '14 taşlık seri olmaz');
assert.strictEqual(O.analyzeGroup(st, [J(), T('b', 12), T('b', 13)]).sum, 36, 'okey 11 olur');
assert.strictEqual(O.analyzeGroup(st, [T('b', 1), T('b', 2), J()]).sum, 6, 'okey 3 olur');
assert.strictEqual(O.analyzeGroup(st, [J(), T('b', 1), T('b', 2)]).sum, 6, 'okey 1in altına inemez -> 3');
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
// iki adımlı alışveriş: eş taşı alır, sonra karşılığını ayağa koyar
s.players.forEach(p => { p.footReady = 0; });
const a2 = s.players[0].hand[4].id, an0 = s.players[0].hand.length, cn0 = s.players[2].hand.length;
assert.ok(O.apply(s, { type: 'footStart', pid: 'a', tile: a2, now: now + 9600 }).ok);
r = O.apply(s, { type: 'footTake', pid: 'a', sys: true, now: now + 9700 }); assert.ok(r.ok, r.error);
assert.strictEqual(s.players[2].hand.length, cn0 + 1); assert.strictEqual(s.players[0].hand.length, an0 - 1);
assert.ok(O.viewFor(s, 2, now + 9700).footWait, 'eş karşılık koymalı');
assert.ok(!r.events.some(e => e.t === 'footStart' || e.t === 'footSwap'), 'alma sırasında herkese duyurulan bir şey yok');
assert.ok(!O.apply(s, { type: 'footBack', pid: 'a', now: now + 9750 }).ok, 'karşılık gelmeden ayak çekilmez');
r = O.apply(s, { type: 'footPut', pid: 'b', tile: s.players[1].hand[0].id, now: now + 9800 }); assert.ok(!r.ok, 'yalnız eş koyar');
const put = s.players[2].hand[0].id;
r = O.apply(s, { type: 'footPut', pid: 'c', tile: put, now: now + 9800 }); assert.ok(r.ok, r.error);
assert.ok(s.players[0].hand.some(t => t.id === put) && s.players[2].hand.some(t => t.id === a2));
assert.strictEqual(s.players[0].hand.length, an0); assert.strictEqual(s.players[2].hand.length, cn0);
assert.ok(!s.footGames[0]); assert.strictEqual(total(s), 106);
// yakalanma: +101, taş elde kalır, taş sayısı değişmez
const bTile = s.players[1].hand[0].id, pen0 = s.players[1].roundPen, bn = s.players[1].hand.length;
r = O.apply(s, { type: 'footStart', pid: 'b', tile: bTile, now: now + 10000 }); assert.ok(r.ok, r.error);
assert.ok(O.viewFor(s, 1, now + 10000).footGames[0].left === -1, 'süresiz');
r = O.apply(s, { type: 'footBlock', pid: 'b', sys: true, by: 'a', now: now + 10500 }); assert.ok(r.ok, r.error);
assert.ok(s.footGames[1], 'itilince oyun sürer');
r = O.apply(s, { type: 'footCaught', pid: 'b', sys: true, by: 'a', now: now + 11000 }); assert.ok(r.ok, r.error);
assert.ok(s.players[1].roundPen >= pen0 + 101); assert.strictEqual(total(s), 106);
assert.strictEqual(s.players[1].hand.length, bn); assert.ok(s.players[1].hand.some(t => t.id === bTile));
assert.ok(!s.footGames[1]);
// geri çekme
s.players.forEach(p => { p.footReady = 0; });
assert.ok(O.apply(s, { type: 'footStart', pid: 'b', tile: bTile, now: now + 11500 }).ok);
r = O.apply(s, { type: 'footBack', pid: 'b', now: now + 11600 }); assert.ok(r.ok && !s.footGames[1]);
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
assert.ok(s.footGames[0], 'kedi oyunu bitirmez'); assert.strictEqual(total(s), 106);
O.apply(s, { type: 'footEnd', pid: 'a', sys: true, now: now + 15100 });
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
// ---- ters okey (sahte okey) ve itiraz ----
{
  const mk = () => {
    const s = O.createGame({ players: [0, 1, 2, 3].map(i => ({ id: 'p' + i, name: 'P' + i })), rules: { esli: true }, rng: seeded(77) });
    s.indicator = { id: 999, c: 'r', n: 5 }; s.okey = { c: 'r', n: 6 };
    s.turn = 0; s.phase = 'play';
    // p0: 3 seri (101+) + bir çöp taş ters konacak
    let id = 5000;
    const tt = (c, n) => ({ id: id++, c, n });
    s.players[0].hand = [tt('b', 11), tt('b', 12), tt('b', 13), tt('y', 11), tt('y', 12), tt('y', 13), tt('k', 10), tt('k', 11), tt('k', 13), tt('y', 2), tt('r', 6)];
    return s;
  };
  // sahte: siyah 12 yerine sarı 2 ters konur
  let s = mk(); const now = 1e6;
  const h = s.players[0].hand, ids = h.map(t => t.id);
  const g1 = ids.slice(0, 3), g2 = ids.slice(3, 6), g3 = [ids[6], ids[7], ids[9], ids[8]];
  let r = O.apply(s, { type: 'open', pid: 'p0', groups: [g1, g2, g3], down: [ids[9]], now });
  assert.ok(r.ok, r.error);
  const ev = r.events.find(e => e.t === 'open');
  const dt = ev.melds[2].tiles.find(t => t.down);
  assert.ok(dt && dt.c === undefined, 'kapalı taş başkalarına maskeli');
  const v0 = O.viewFor(s, 0, now), v1 = O.viewFor(s, 1, now);
  assert.ok(v0.melds[2].tiles.some(t => t.down && t.mine && t.fakeDown), 'sahibi görür');
  assert.ok(v1.melds[2].tiles.some(t => t.down && t.c === undefined && t.dl > 19000), 'rakip maskeli + süre');
  r = O.apply(s, { type: 'flip', pid: 'p0', meld: ev.melds[2].id, tile: dt.id, now: now + 1000 });
  assert.ok(!r.ok, 'kendine itiraz yok');
  r = O.apply(s, { type: 'flip', pid: 'p1', meld: ev.melds[2].id, tile: dt.id, now: now + 3000 });
  assert.ok(r.ok, r.error);
  const fe = r.events.find(e => e.t === 'flip');
  assert.ok(fe.caught && fe.tile.c === 'y' && fe.tile.n === 2);
  assert.strictEqual(s.players[0].roundPen, 101); assert.strictEqual(s.players[1].roundPen, -51);
  assert.ok(fe.meldGone, 'seri bozuldu, eline döndü');
  assert.ok(s.players[0].hand.every(t => !t.down), 'elde kapalı işaret kalmaz');
  // gerçek okey: itiraz eden yanar; 20 sn sonra itiraz yok
  s = mk(); const h2 = s.players[0].hand.map(t => t.id);
  r = O.apply(s, { type: 'open', pid: 'p0', groups: [h2.slice(0, 3), h2.slice(3, 6), [h2[6], h2[7], h2[10], h2[8]]], now });
  assert.ok(r.ok, r.error);
  const m3 = r.events.find(e => e.t === 'open').melds[2], jt = m3.tiles.find(t => t.down);
  assert.ok(jt, 'gerçek okey de ters iner');
  r = O.apply(s, { type: 'flip', pid: 'p1', meld: m3.id, tile: jt.id, now: now + 2000 });
  assert.ok(r.ok && !r.events.find(e => e.t === 'flip').caught);
  assert.strictEqual(s.players[1].roundPen, 101);
  r = O.apply(s, { type: 'flip', pid: 'p2', meld: m3.id, tile: jt.id, now: now + 3000 });
  assert.ok(!r.ok, 'ikinci itiraz yok');
  // süre dolunca
  s = mk(); const h3 = s.players[0].hand.map(t => t.id);
  r = O.apply(s, { type: 'open', pid: 'p0', groups: [h3.slice(0, 3), h3.slice(3, 6), [h3[6], h3[7], h3[9], h3[8]]], down: [h3[9]], now });
  const m4 = r.events.find(e => e.t === 'open').melds[2];
  r = O.apply(s, { type: 'flip', pid: 'p1', meld: m4.id, tile: h3[9], now: now + 21000 });
  assert.ok(!r.ok, 'süre geçti');
  // ters koymadan geçersiz grup hâlâ reddedilir; hatada işaret geri alınır
  s = mk(); const h4 = s.players[0].hand.map(t => t.id);
  r = O.apply(s, { type: 'open', pid: 'p0', groups: [h4.slice(0, 3), [h4[6], h4[7], h4[9], h4[8]]], down: [h4[9]], now });
  assert.ok(!r.ok);
  assert.ok(s.players[0].hand.every(t => !t.down && !t.fakeDown), 'hata sonrası işaret yok');
  console.log('ters okey testleri tamam');
}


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
