// Çalıştır: node Baronia/tests/engine.test.js
const assert = require('assert');
const E = require('../js/engine.js');
const BD = require('../js/boardData.js');

// Koltuk bonusu testleri karıştırmasın diye herkes eşit parayla başlar; bonusun kendisi ayrıca sınanır
const mk = (n) => {
  const s = E.createGameState(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i })));
  s.players.forEach((p) => { p.bank = BD.STARTING_BANK; });
  return s;
};
const plot = (ownerId, shopType, costPaid) => ({ ownerId, type: 'plot', shopType, level: 1, costPaid, closedTurnsRemaining: 0 });
const go = (s, pid, a) => { const r = E.dispatchAction(s, pid, a); assert.ok(!r.error, a.type + ': ' + r.error); return r.state; };
const fail = (s, pid, a) => assert.ok(E.dispatchAction(s, pid, a).error, a.type + ' reddedilmeliydi');
const card = (id) => BD.EVENT_CARDS.findIndex((c) => c.id === id);
const funds = (s, i) => E.getPlayerTotalFunds(s.players[i]);
const loan = (installment, remaining, count) => ({ id: 'L', name: 'Kredi', installmentAmount: installment, remainingAmount: remaining, remainingInstallments: count, graceTurnsRemaining: 0, totalRepay: remaining });

{ // yol üstündeki ödenemeyen her dondurmacı tahsil edilir
  let s = mk(2);
  Object.assign(s.players[0], { cash: 0, bank: 10, pos: 5 });
  s.ownership[6] = plot('p1', 'dondurmaci', 220);
  s.ownership[8] = plot('p1', 'dondurmaci', 220);
  s = go(s, 'p0', { type: 'ROLL_DICE', forcedDice: 4 });
  s.players[0].bank = 5000;
  s = go(s, 'p0', { type: 'PAY_PENDING_DEBT' });
  assert.strictEqual(s.phase, 'DEBT_RESOLUTION', 'ikinci borç sırada');
  s = go(s, 'p0', { type: 'PAY_PENDING_DEBT' });
  assert.strictEqual(s.phase, 'BUY_PLOT');
  assert.strictEqual(funds(s, 1), 3060);
}
{ // kredi taksiti + dondurmacı aynı zarda: ikisi de ödenir
  let s = mk(2);
  Object.assign(s.players[0], { cash: 0, bank: 0, pos: 39 });
  s.players[0].loans = [loan(5000, 10000, 2)];
  s.ownership[1] = plot('p1', 'dondurmaci', 180);
  s = go(s, 'p0', { type: 'ROLL_DICE', forcedDice: 3 });
  assert.ok(s.pendingDebt.isLoanInstallment);
  s.players[0].bank = 20000;
  s = go(s, 'p0', { type: 'PAY_PENDING_DEBT' });
  assert.strictEqual(s.players[0].loans[0].remainingInstallments, 1);
  assert.strictEqual(s.phase, 'CHOOSE_TELEPORT');
}
{ // taksit borcundayken krediyi kapatmak taksiti ikinci kez tahsil etmez
  let s = mk(2);
  Object.assign(s.players[0], { cash: 0, bank: 0, pos: 39 });
  s.players[0].loans = [loan(5000, 5000, 1)];
  s = go(s, 'p0', { type: 'ROLL_DICE', forcedDice: 2 });
  assert.strictEqual(s.phase, 'DEBT_RESOLUTION');
  s.players[0].bank = 6000;
  s = go(s, 'p0', { type: 'REPAY_LOAN', loanId: 'L' });
  assert.strictEqual(funds(s, 0), 1000);
  assert.strictEqual(s.pendingDebt, null);
  assert.strictEqual(s.phase, 'BUY_PLOT', 'durduğu kare yine işlenir');
}
{ // Kandil Simidi borca düşse de para rakiplere gider
  let s = mk(3);
  s.phase = 'DRAW_EVENT_CARD';
  Object.assign(s.players[0], { cash: 0, bank: 10, pos: 2 });
  s = go(s, 'p0', { type: 'DRAW_EVENT_CARD', forcedCardIndex: card('promo_campaign') });
  const broke = s;
  s = JSON.parse(JSON.stringify(s));
  s.players[0].bank = 1000;
  s = go(s, 'p0', { type: 'PAY_PENDING_DEBT' });
  assert.deepStrictEqual([funds(s, 0), funds(s, 1), funds(s, 2)], [880, 3060, 3060]);
  s = go(broke, 'p0', { type: 'DECLARE_BANKRUPTCY' });
  assert.deepStrictEqual([funds(s, 1), funds(s, 2)], [3005, 3005], 'iflasta eldeki para paylaşılır');
}
{ // tadilat kararı beklerken o dükkan satılamaz
  let s = mk(2);
  s.players[0].pos = 29;
  s.ownership[1] = plot('p0', 'magaza', 1000);
  s.ownership[3] = plot('p0', 'magaza', 450);
  s = go(s, 'p0', { type: 'ROLL_DICE', forcedDice: 1 });
  fail(s, 'p0', { type: 'SELL_PROPERTY', tileIndex: 1 });
  go(s, 'p0', { type: 'SELL_PROPERTY', tileIndex: 3 });
}
{ // heliport satılıp aynı anda uçulamaz
  let s = mk(2);
  s.ownership[35] = { ownerId: 'p0', type: 'utility', costPaid: 500, closedTurnsRemaining: 0 };
  s.players[0].pos = 34;
  s = go(s, 'p0', { type: 'ROLL_DICE', forcedDice: 1 });
  fail(s, 'p0', { type: 'SELL_PROPERTY', tileIndex: 35 });
}
{ // ödeyebilen iflas edemez
  const s = mk(2);
  s.phase = 'DEBT_RESOLUTION';
  s.pendingDebt = { playerId: 'p0', amount: 10, creditorId: 'p1', reason: 'x' };
  fail(s, 'p0', { type: 'DECLARE_BANKRUPTCY' });
}
{ // ihale tadilatı sıfırlamaz
  let s = mk(2);
  s.ownership[1] = plot('p0', 'magaza', 1000);
  s.ownership[1].closedTurnsRemaining = 1;
  s = go(s, 'p0', { type: 'START_AUCTION', tileIndex: 1 });
  s = go(s, 'p1', { type: 'AUCTION_BID', amount: 500 });
  assert.strictEqual(s.ownership[1].ownerId, 'p1');
  assert.strictEqual(s.ownership[1].closedTurnsRemaining, 1);
}
{ // sonra başlayan daha çok parayla başlar
  const s = E.createGameState([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  assert.deepStrictEqual([funds(s, 0), funds(s, 1), funds(s, 2)], [3000, 3000 + BD.SEAT_START_BONUS, 3000 + 2 * BD.SEAT_START_BONUS]);
}
{ // Müşteri Akını: oran, alt ve üst sınır
  const gain = (cost) => {
    let s = mk(2);
    s.players[0].pos = 19;
    if (cost) s.ownership[1] = plot('p0', 'magaza', cost);
    s = go(s, 'p0', { type: 'ROLL_DICE', forcedDice: 1 });
    return funds(s, 0) - 3000;
  };
  assert.deepStrictEqual([gain(0), gain(3000), gain(90000)], [BD.CUSTOMER_RUSH_MIN, 300, BD.CUSTOMER_RUSH_MAX]);
}
{ // banka faizi tavanlı
  let s = mk(2);
  Object.assign(s.players[0], { pos: 39, bank: 100000 });
  s = go(s, 'p0', { type: 'ROLL_DICE', forcedDice: 2 });
  assert.strictEqual(s.players[0].bank, 100000 + BD.START_PASS_BONUS + BD.BANK_INTEREST_MAX);
}
{ // iflasta alacaklılar yalnızca alacağını, sırayla alır
  const s = mk(3);
  s.ownership[1] = plot('p0', 'magaza', 5000);
  Object.assign(s.players[0], { cash: 0, bank: 100 });
  s.phase = 'DEBT_RESOLUTION';
  s.pendingDebt = { playerId: 'p0', amount: 200, creditorId: 'p1', reason: 'x', queue: [{ playerId: 'p0', amount: 50, creditorId: 'p2', reason: 'y' }] };
  const r = go(s, 'p0', { type: 'DECLARE_BANKRUPTCY' });
  assert.deepStrictEqual([funds(r, 1), funds(r, 2)], [3200, 3050]);
}
{ // ilk kredide yalnızca Esnaf Kredisi faizsiz
  assert.deepStrictEqual(E.getAvailableLoanOffers(mk(2), 'p0').map((o) => o.isZeroInterest), [true, false, false]);
}
{ // taksiyle geçilen dondurmacı ücret alır, ödenemeyen ücret borç sırasına girer
  const taxi = (bank) => {
    const s = mk(3);
    Object.assign(s.players[0], { pos: 5, cash: 0, bank });
    s.ownership[5] = { ownerId: 'p1', type: 'utility', costPaid: 400, closedTurnsRemaining: 0 };
    s.ownership[6] = plot('p2', 'dondurmaci', 220);
    s.phase = 'HUB_ACTION';
    s.pendingHub = { kind: 'taksi', tileIndex: 5, ownerId: 'p1', isOwner: false };
    return go(s, 'p0', { type: 'RESOLVE_HUB', choice: 'roll', forcedDice: 3 });
  };
  const fee = BD.SHOP_TABLE.uskudar.dondurmaci.passFee;
  let s = taxi(1000);
  assert.deepStrictEqual([funds(s, 0), funds(s, 1), funds(s, 2), s.phase], [845 - fee, 3155, 3000 + fee, 'BUY_PLOT']);
  s = taxi(10);
  s.players[0].bank = 1000;
  s = go(s, 'p0', { type: 'PAY_PENDING_DEBT' });
  assert.strictEqual(s.phase, 'DEBT_RESOLUTION');
  s = go(s, 'p0', { type: 'PAY_PENDING_DEBT' });
  assert.deepStrictEqual([funds(s, 0), funds(s, 1), funds(s, 2), s.phase], [845 - fee, 3155, 3000 + fee, 'BUY_PLOT']);
}
{ // kopan insanın yerine oynanan hamle onun adına yatırım kredisi çekmez
  const s = mk(2);
  Object.assign(s.players[0], { pos: 39, cash: 0, bank: 100 });
  s.phase = 'BUY_PLOT';
  assert.strictEqual(E.chooseBotAction(s, true).type, 'SKIP_BUY');
}
console.log('kural testleri tamam');

// Tam bot maçları: geçersiz hamle, eksi bakiye veya sahipsiz mülk olmamalı
let finished = 0;
for (let g = 0; g < 60; g++) {
  const n = 2 + (g % 7);
  let s = E.createGameState(Array.from({ length: n }, (_, i) => ({ id: 'b' + i, name: 'B' + i, isBot: true })));
  for (let step = 0; s.phase !== 'GAME_OVER' && step < 8000; step++) {
    s = go(s, E.getActiveDecisionPlayer(s).id, E.chooseBotAction(s));
    for (const p of s.players) assert.ok(Number.isInteger(p.cash) && Number.isInteger(p.bank) && p.cash >= 0 && p.bank >= 0, 'bakiye');
    for (const k in s.ownership) assert.ok(!E.getPlayerById(s, s.ownership[k].ownerId).bankrupt, 'iflas etmiş sahip');
  }
  if (s.phase === 'GAME_OVER') finished++;
}
console.log('bot maçları 60, biten', finished);
