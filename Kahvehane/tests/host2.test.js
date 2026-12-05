const O = require('../js/okey.js'); require('../js/okeybot.js');
const OkeyHost = require('../js/okeyhost.js');
const assert = require('assert');
function total(s) { return s.draw.length + 1 + s.catPile.length + s.players.reduce((a, p) => a + p.hand.length, 0) + s.discards.reduce((a, d) => a + d.length, 0) + s.melds.reduce((a, m) => a + m.tiles.length, 0); }
const counts = {}; let done = 0, streams = {};
const N = 4;
for (let k = 0; k < N; k++) {
  const h = new OkeyHost({
    players: ['a', 'b', 'c', 'd'].map(id => ({ id, name: id, isBot: true })), rules: { esli: true, hile: true, turnSeconds: 5, smokeCooldown: 3000, footCooldown: 4000 }, speed: 0.25, npcYanci: true,
    onStream(m) { streams[m.t] = (streams[m.t] || 0) + 1; },
    onUpdate(events, host) {
      events.forEach(e => counts[e.t] = (counts[e.t] || 0) + 1);
      assert.strictEqual(total(host.state), 106, 'taş sayısı');
      if (events.some(e => e.t === 'roundEnd')) { done++; host.destroy(); }
    },
  });
  // yancı yok (insan yok) -> sadece Sabri; ayak oyunu için sık başlat
  h.startRound();
  // bot hilesi seyrekleşti: bir ayak oyununu elle başlat (simülasyonu sınamak için)
  setTimeout(() => { if (h.state && h.state.phase !== 'over') { const p = h.state.players[0]; const t = p.hand[0]; if (t) h.dispatch({ type: 'footStart', pid: p.id, tile: t.id }); } }, 2500);
}
setTimeout(() => {
  console.log('biten', done, '/', N);
  console.log('olaylar', JSON.stringify(counts));
  console.log('akışlar', JSON.stringify(streams));
  assert.strictEqual(done, N);
  assert.ok((counts.footStart || 0) > 0, 'ayak oyunu oynanmalı');
  const ends = ['footSwap', 'footDrop', 'footEnd', 'footCat', 'footCross', 'footSpill'].reduce((a, k) => a + (counts[k] || 0), 0);
  assert.ok(ends > 0, 'ayak oyunu sonuçlanmalı');
  console.log('HOST2 GEÇTİ'); process.exit(0);
}, 70000);
