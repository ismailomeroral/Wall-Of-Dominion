// Çalıştır: node Baronia/tests/network.test.js — sahte PeerJS ile oda güvenliği
const assert = require('assert');
let peer;
class Emitter { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); } emit(e, v) { (this.h[e] || []).forEach((f) => f(v)); } }
globalThis.Peer = class extends Emitter { constructor() { super(); peer = this; } destroy() { this.destroyed = true; } };
const N = require('../js/network.js');
const conn = (id) => { const c = new Emitter(); Object.assign(c, { peer: id, open: true, sent: [], send(m) { c.sent.push(m); }, close() { c.open = false; c.emit('close'); } }); return c; };

const acts = [];
const state = { players: [{ id: 'host' }, { id: 'a' }, { id: 'b' }, { id: 'bot', isBot: true }] };
const host = new N.GameHost({ roomCode: 'TEST2', hostPlayerId: 'host', getState: () => state, onAction: (pid) => acts.push(pid) });
const a = conn('1'), b = conn('2');
peer.emit('connection', a); peer.emit('connection', b);
a.emit('data', { type: 'JOIN_GAME', playerId: 'a' });
const act = (c, pid) => c.emit('data', { type: 'ACTION', playerId: pid, action: { type: 'ROLL_DICE' } });
act(a, 'a');
act(a, 'host'); act(a, 'b'); act(a, 'bot'); // başkası adına
act(b, 'a'); act(b, 'host'); // bağlanmamış bağlantı dolu koltuğu alamaz
assert.deepStrictEqual(acts, ['a']);
act(b, 'b'); // JOIN'den önce gelen meşru hamle
assert.deepStrictEqual(acts, ['a', 'b']);
a.close();
const a2 = conn('3'); peer.emit('connection', a2);
a2.emit('data', { type: 'SYNC_REQUEST', playerId: 'a' });
assert.strictEqual(a2.sent[0].type, 'STATE_SYNC', 'kopan oyuncu geri dönebilir');
act(a2, 'a');
assert.strictEqual(acts.length, 3);
host.destroy();

const lobby = new N.LobbyHost({ roomCode: 'TEST3', hostPlayer: { id: 'host', isHost: true } });
const g = conn('9'); peer.emit('connection', g);
g.emit('data', { type: 'HELLO', player: { id: 'g', name: 'G' } });
assert.strictEqual(lobby.players.length, 2);
lobby.removePlayer('g');
lobby.broadcastStartGame({});
assert.ok(g.sent.some((m) => m.type === 'KICKED'));
assert.ok(!g.sent.some((m) => m.type === 'START_GAME'), 'atılan oyuncu maça çekilmez');
lobby.destroy();
console.log('ağ testleri tamam');
