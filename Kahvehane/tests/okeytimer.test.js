// Süre sayacı: sıra değiştirmeyen hamleler (çay, nargile, eğilme, koruma, yelpaze) sayacı öldürmemeli
const assert = require('assert');
const OkeyHost = require('../js/okeyhost.js');
const players = ['a', 'b', 'c', 'd'].map(id => ({ id, name: id, isBot: false }));
function run(type, other) {
  return new Promise(res => {
    const log = [];
    const h = new OkeyHost({ players, speed: 0.01, rules: { turnSeconds: 30 }, onUpdate: ev => ev.forEach(e => log.push(e.t)) });
    h.startRound();
    const s = h.state, turn0 = s.turnNo;
    if (type) {
      const r = h.dispatch({ type, pid: s.players[(s.turn + (other ? 1 : 0)) % 4].id });
      assert.ok(r.ok, type + ' kabul edilmeli: ' + r.error);
    }
    setTimeout(() => { const ok = h.state.turnNo > turn0; h.destroy(); res(ok); }, 900);
  });
}
(async () => {
  for (const t of [null, 'tea', 'smoke', 'peek', 'guard', 'fan']) for (const other of [false, true])
    assert.ok(await run(t, other), (t || 'hamlesiz') + (other ? ' (başkası)' : ' (sıradaki)') + ': süre dolunca sıra ilerlemeli');
  console.log('OKEY SÜRE TESTİ GEÇTİ');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
