const assert = require('assert');
global.KH = {};
const K = require('../js/kule.js');
function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function mk(n, rules, seed) { return K.createGame({ players: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i })), rules, rng: seeded(seed || 1) }); }
let now = 1e6;
const A = (s, a) => K.apply(s, Object.assign({ now: now += 100 }, a));
// klasik akış
let s = mk(3, { tur: 'klasik' });
let r = A(s, { type: 'start', sys: true }); assert.ok(r.ok);
assert.strictEqual(s.phase, 'play'); assert.ok(s.players.every(p => p.hand.length === 3));
let t0 = s.turn;
r = A(s, { type: 'placed', pid: s.players[t0].id, snap: [1, 2, 3], level: 2 }); assert.ok(r.ok, r.error);
assert.notStrictEqual(s.turn, t0, 'sıra geçmeli'); assert.strictEqual(s.players[t0].hand.length, 4, 'başarılı turda kart');
r = A(s, { type: 'placed', pid: s.players[t0].id }); assert.ok(!r.ok, 'sırası olmayan oynayamaz');
// kartlar
const cur = () => s.players[s.turn];
cur().hand = [{ id: 901, k: 'bidaha' }, { id: 902, k: 'titrek' }, { id: 903, k: 'ters' }, { id: 905, k: 'cay' }];
const me = s.turn, tgt = K.nextIdx(s, me);
s.players[tgt].hand = s.players[tgt].hand.filter(c => c.k !== 'iade');
r = A(s, { type: 'play', pid: cur().id, card: 901, target: s.players[tgt].id }); assert.ok(r.ok, r.error);
assert.strictEqual(s.players[tgt].pend.plus, 1);
r = A(s, { type: 'play', pid: cur().id, card: 902, target: s.players[tgt].id }); assert.ok(r.ok);
assert.ok(s.players[tgt].pend.titrek);
r = A(s, { type: 'play', pid: cur().id, card: 905 }); assert.ok(r.ok, 'çay molası');
assert.strictEqual(s.turn, tgt); assert.strictEqual(s.pulls, 2, '+1 çekiş'); assert.ok(s.cur.titrek);
A(s, { type: 'placed', pid: s.players[tgt].id }); assert.strictEqual(s.turn, tgt, 'bir çekiş daha');
A(s, { type: 'placed', pid: s.players[tgt].id }); assert.notStrictEqual(s.turn, tgt);
// aynen iade
const a = s.turn, b = K.nextIdx(s, a);
s.players[a].hand = [{ id: 950, k: 'tekel' }]; s.players[b].hand = [{ id: 951, k: 'iade' }];
r = A(s, { type: 'play', pid: s.players[a].id, card: 950, target: s.players[b].id }); assert.ok(r.ok);
assert.strictEqual(s.phase, 'reflect');
r = A(s, { type: 'reflect', pid: s.players[b].id }); assert.ok(r.ok, r.error);
assert.ok(s.players[a].pend.tekel && !s.players[b].pend.tekel, 'kart sahibine döndü');
// çöküş -> klasik biter
r = A(s, { type: 'collapse', pid: s.players[s.turn].id }); assert.ok(r.ok);
assert.strictEqual(s.phase, 'over'); assert.ok(s.results.loser);
r = A(s, { type: 'next', sys: true }); assert.ok(r.ok && s.phase === 'play' && s.round === 2);
// eleme
s = mk(3, { tur: 'eleme' }, 5); A(s, { type: 'start', sys: true });
const tid0 = s.towerId;
A(s, { type: 'collapse', pid: s.players[s.turn].id });
assert.strictEqual(s.players.filter(p => p.out).length, 1); assert.ok(s.towerId > tid0, 'kule yeniden'); assert.strictEqual(s.phase, 'play');
assert.ok(!s.players[s.turn].out);
A(s, { type: 'collapse', pid: s.players[s.turn].id });
assert.strictEqual(s.phase, 'over'); assert.ok(s.results.winner);
// puanlı
s = mk(2, { tur: 'puanli', rounds: 2, kat: 15 }, 9); A(s, { type: 'start', sys: true });
const pp = s.players[s.turn];
A(s, { type: 'placed', pid: pp.id, level: 1, mid: true });
assert.strictEqual(pp.score, 4, 'alt kat + orta = 4 puan');
A(s, { type: 'collapse', pid: s.players[s.turn].id });
assert.strictEqual(s.phase, 'roundOver');
A(s, { type: 'next', sys: true }); assert.strictEqual(s.round, 2);
A(s, { type: 'collapse', pid: s.players[s.turn].id });
assert.strictEqual(s.phase, 'over'); assert.ok(s.results.final && s.results.winner);
// masaya yumruk: kule dayanırsa oynayan çekmeden geçer
s = mk(2, {}, 4); A(s, { type: 'start', sys: true });
const yp = s.players[s.turn]; yp.hand = [{ id: 990, k: 'yumruk' }];
r = A(s, { type: 'play', pid: yp.id, card: 990 }); assert.ok(r.ok && r.events.some(e => e.t === 'punch'));
r = A(s, { type: 'play', pid: yp.id, card: 990 }); assert.ok(!r.ok);
const ty = s.turn;
r = A(s, { type: 'punchOk', pid: yp.id }); assert.ok(r.ok, r.error); assert.notStrictEqual(s.turn, ty, 'yumruk sonrası sıra geçer');
r = A(s, { type: 'punchOk', pid: s.players[s.turn].id }); assert.ok(!r.ok, 'yumruksuz punchOk olmaz');
assert.ok(!K.CARDS.sira, 'Sıranı Yedin çıkarıldı');
// zaman aşımı
s = mk(2, {}, 3); A(s, { type: 'start', sys: true }); const tt = s.turn;
A(s, { type: 'timeout', sys: true }); assert.notStrictEqual(s.turn, tt);
// görünüm: el gizli
const v = K.viewFor(s, 'p0', now); assert.ok(Array.isArray(v.hand) && v.players[1].cards >= 0 && !v.players[1].hand);
console.log('KULE TESTLERİ GEÇTİ');
