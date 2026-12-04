const E = require('../js/engine.js');
const B = require('../js/bot.js');
const GameHost = require('../js/host.js');
const assert = require('assert');

function total(s) { return s.draw.length + s.discard.length + s.players.reduce((a, p) => a + p.hand.length, 0) + (s.challenge ? 1 : 0); }
function seeded(seed) { let x = seed >>> 0; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }

// 1) Senkron bot simülasyonu, farklı kural kombinasyonları
let games = 0, wins = 0, maxSteps = 0, counts = {};
const ruleSets = [
  { seri: true, hedef: true, blof: true, vur: true },
  { seri: false, hedef: false, blof: false, vur: false },
  { seri: true, hedef: false, blof: true, vur: false },
  { seri: false, hedef: true, blof: false, vur: true },
];
for (let g = 0; g < 600; g++) {
  const rng = seeded(g + 1);
  const n = 2 + (g % 5);
  const players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, isBot: true }));
  const s = E.createGame({ players, rules: ruleSets[g % 4], rng });
  assert.strictEqual(total(s), 108);
  let steps = 0;
  while (s.phase !== 'over' && steps < 3000) {
    steps++;
    // ara sıra yakalama
    if (s.vulnerable != null && rng() < 0.3) {
      const by = s.players.findIndex((_, i) => i !== s.vulnerable);
      const r = E.apply(s, { type: 'catch', pid: s.players[by].id, target: s.players[s.vulnerable].id });
      assert.ok(r.ok, r.error);
      counts.catch = (counts.catch || 0) + 1;
    }
    let acts;
    if (s.phase === 'challenge') {
      const ch = s.challenge.pid;
      const other = s.players.findIndex((_, i) => i !== ch);
      acts = rng() < 0.4 ? [{ type: 'challenge', pid: s.players[other].id }] : [{ type: 'resolveChallenge' }];
    } else {
      const actor = s.phase === 'penalty' ? s.pending.target : s.turn;
      acts = B.decide(s, actor, rng);
      assert.ok(acts.length, 'bot hamle üretmeli: ' + s.phase);
    }
    for (const a of acts) {
      if (s.phase === 'over') break;
      const r = E.apply(s, a);
      if (!r.ok) throw new Error('Geçersiz bot hamlesi: ' + JSON.stringify(a) + ' -> ' + r.error + ' phase=' + s.phase);
      r.events.forEach(e => counts[e.t] = (counts[e.t] || 0) + 1);
      if (a.type === 'play' && a.cards.length > 1) counts.seri = (counts.seri || 0) + 1;
      if (r.events.some(e => e.deflect)) counts.deflect = (counts.deflect || 0) + 1;
      assert.strictEqual(total(s), 108, 'kart sayısı bozuldu');
      assert.ok(s.color && 'rbgy'.includes(s.color), 'renk geçersiz: ' + s.color);
    }
  }
  maxSteps = Math.max(maxSteps, steps);
  games++;
  if (s.phase === 'over') wins++;
}
console.log('oyun', games, 'biten', wins, 'en uzun', maxSteps, 'adım');
console.log('olaylar', counts);
assert.ok(wins >= games * 0.97, 'oyunlar bitmeli');

// 2) Kural birim testleri
function mk(rules, hands, topCard, color) {
  const s = E.createGame({ players: hands.map((_, i) => ({ id: 'p' + i, name: 'P' + i })), rules, rng: seeded(7), startIndex: 0 });
  let id = 1000;
  s.players.forEach((p, i) => { p.hand = hands[i].map(([c, v]) => ({ id: id++, c, v })); });
  s.discard = [{ id: id++, c: topCard[0], v: topCard[1] }];
  s.color = color || topCard[0];
  return s;
}
const ids = (s, i) => s.players[i].hand.map(c => c.id);

// seri: koşu
let s = mk({}, [[['r', '4'], ['r', '5'], ['r', '6'], ['b', '1']], [['g', '1']], [['y', '1']]], ['r', '9']);
let r = E.apply(s, { type: 'play', pid: 'p0', cards: ids(s, 0).slice(0, 3) });
assert.ok(r.ok, r.error); assert.strictEqual(s.players[0].hand.length, 1); assert.strictEqual(E.top(s).v, '6');
// seri kapalıyken reddedilir
s = mk({ seri: false }, [[['r', '4'], ['r', '5']], [['g', '1']]], ['r', '9']);
assert.ok(!E.apply(s, { type: 'play', pid: 'p0', cards: ids(s, 0) }).ok);
// set farklı renk
s = mk({}, [[['r', '7'], ['b', '7'], ['g', '7'], ['b', '2']], [['g', '1']]], ['r', '1']);
assert.ok(E.apply(s, { type: 'play', pid: 'p0', cards: ids(s, 0).slice(0, 3) }).ok); assert.strictEqual(s.color, 'g');
// koşu atlamalı reddedilir
s = mk({}, [[['r', '4'], ['r', '6']], [['g', '1']]], ['r', '9']);
assert.ok(!E.apply(s, { type: 'play', pid: 'p0', cards: ids(s, 0) }).ok);

// hedefli atış + sektirme
s = mk({}, [[['r', '+2'], ['r', '1']], [['b', '+2'], ['b', '3']], [['y', '5'], ['y', '6']]], ['r', '2']);
r = E.apply(s, { type: 'play', pid: 'p0', cards: [ids(s, 0)[0]] });
assert.ok(!r.ok, 'hedef olmadan atılmamalı');
r = E.apply(s, { type: 'play', pid: 'p0', cards: [ids(s, 0)[0]], target: 'p1' });
assert.ok(r.ok, r.error); assert.strictEqual(s.phase, 'penalty'); assert.strictEqual(s.pending.target, 1);
r = E.apply(s, { type: 'play', pid: 'p1', cards: [ids(s, 1)[0]], target: 'p2' });
assert.ok(r.ok, r.error); assert.strictEqual(s.pending.amount, 4); assert.strictEqual(s.pending.target, 2);
r = E.apply(s, { type: 'accept', pid: 'p2' });
assert.ok(r.ok); assert.strictEqual(s.players[2].hand.length, 6);
assert.strictEqual(s.turn, 1, 'sıra zinciri başlatanın (p0) sonrakine geçmeli');
// +2, +4'ü sektiremez
s = mk({}, [[['w', '+4'], ['r', '1']], [['b', '+2'], ['b', '3']]], ['r', '2']);
assert.ok(E.apply(s, { type: 'play', pid: 'p0', cards: [ids(s, 0)[0]], target: 'p1', color: 'g' }).ok);
assert.ok(!E.apply(s, { type: 'play', pid: 'p1', cards: [ids(s, 1)[0]], target: 'p0' }).ok);
// hedef kapalıyken +2 sıradakine gider ve sırası yanar
s = mk({ hedef: false }, [[['r', '+2'], ['r', '1']], [['b', '4'], ['b', '3']], [['y', '5'], ['y', '6']]], ['r', '2']);
assert.ok(E.apply(s, { type: 'play', pid: 'p0', cards: [ids(s, 0)[0]] }).ok);
assert.strictEqual(s.pending.target, 1);
assert.ok(E.apply(s, { type: 'accept', pid: 'p1' }).ok); assert.strictEqual(s.turn, 2);

// blöf: yakalanma
s = mk({}, [[['b', '3'], ['b', '8'], ['g', '1']], [['y', '1']], [['y', '2']]], ['r', '5']);
assert.ok(E.apply(s, { type: 'bluff', pid: 'p0', card: ids(s, 0)[0] }).ok);
assert.strictEqual(s.phase, 'challenge');
assert.ok(E.apply(s, { type: 'challenge', pid: 'p2' }).ok);
assert.strictEqual(s.players[0].hand.length, 5, 'kart geri + 2 ceza'); assert.strictEqual(s.turn, 1);
// blöf: haksız itiraz
s = mk({}, [[['r', '3'], ['b', '8']], [['y', '1']], [['y', '2']]], ['r', '5']);
assert.ok(E.apply(s, { type: 'bluff', pid: 'p0', card: ids(s, 0)[0] }).ok);
assert.ok(E.apply(s, { type: 'challenge', pid: 'p1' }).ok);
assert.strictEqual(s.players[1].hand.length, 3); assert.strictEqual(E.top(s).v, '3');
// blöf: kimse itiraz etmedi, yalan tuttu
s = mk({}, [[['b', '3'], ['b', '8']], [['y', '1']]], ['r', '5']);
E.apply(s, { type: 'bluff', pid: 'p0', card: ids(s, 0)[0] });
r = E.apply(s, { type: 'resolveChallenge' });
assert.ok(r.ok); assert.strictEqual(r.events[0].result, 'fooled'); assert.strictEqual(s.color, 'b');

// masaya vur
s = mk({}, [[['r', '3'], ['r', '8']], [['y', '1'], ['y', '2']], [['g', '2'], ['g', '3']]], ['r', '5']);
assert.ok(E.apply(s, { type: 'play', pid: 'p0', cards: [ids(s, 0)[0]] }).ok);
assert.strictEqual(s.vulnerable, 0);
assert.ok(E.apply(s, { type: 'catch', pid: 'p2', target: 'p0' }).ok);
assert.strictEqual(s.players[0].hand.length, 3);
s = mk({}, [[['r', '3'], ['r', '8']], [['y', '1'], ['y', '2']]], ['r', '5']);
assert.ok(E.apply(s, { type: 'knock', pid: 'p0' }).ok);
assert.ok(E.apply(s, { type: 'play', pid: 'p0', cards: [ids(s, 0)[0]] }).ok);
assert.strictEqual(s.vulnerable, null);

// gizli bilgi süzme
s = mk({}, [[['r', '3'], ['r', '8']], [['y', '1'], ['y', '2']]], ['r', '5']);
r = E.apply(s, { type: 'draw', pid: 'p0' });
assert.ok(E.eventsFor(r.events, 'p1')[0].cards === undefined);
assert.ok(E.eventsFor(r.events, 'p0')[0].cards.length === 1);
const v = E.viewFor(s, 1);
assert.strictEqual(v.hand.length, 2); assert.ok(!('hand' in v.players[0]));

console.log('birim testleri tamam');

// 3) Host + zamanlayıcılar (hızlandırılmış), tamamen botlu oyun bitmeli
let done = 0, evCount = 0;
for (let k = 0; k < 6; k++) {
  const h = new GameHost({
    players: Array.from({ length: 3 + (k % 3) }, (_, i) => ({ id: 'b' + i, name: 'B' + i, isBot: true })),
    rules: { turnSeconds: 5 }, speed: 0.002, rng: seeded(99 + k),
    onUpdate(events, host) {
      evCount += events.length;
      host.state.players.forEach(p => host.viewFor(p.id));
      if (events.some(e => e.t === 'win')) { done++; host.destroy(); }
    },
  });
  h.startRound();
}
// İnsan oyuncu AFK kalırsa süre dolunca otomatik oynanır
let afk = 0;
const h2 = new GameHost({
  players: [{ id: 'h', name: 'İnsan' }, { id: 'b', name: 'Bot', isBot: true }],
  rules: { turnSeconds: 3 }, speed: 0.002, rng: seeded(5),
  onUpdate(events, host) { if (events.some(e => e.t === 'win')) { afk = 2; host.destroy(); } else if (afk === 0) afk = 1; },
});
h2.startRound();
setTimeout(() => {
  console.log('host oyunları biten:', done, '/ 6, olay sayısı', evCount, 'afk oyunu bitti:', afk === 2);
  assert.strictEqual(done, 6);
  assert.strictEqual(afk, 2);
  console.log('TÜM TESTLER GEÇTİ');
  process.exit(0);
}, 9000);
