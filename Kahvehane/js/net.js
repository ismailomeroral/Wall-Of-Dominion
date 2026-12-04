/* Kahvehane — PeerJS ile eşler arası bağlantı (oda sahibi otoriterdir) */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};
  var PREFIX = 'kahvehane-v1-';
  var PEER_OPTS = {
    debug: 0,
    config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] }
  };

  // ---- Test için BroadcastChannel tabanlı sahte Peer (?fakepeer=1) ----
  function FakePeer(id) {
    var self = this;
    this.id = id || ('fake-' + Math.random().toString(36).slice(2, 9));
    this.handlers = {};
    this.ch = new BroadcastChannel('kh-fakepeer');
    this.conns = {};
    this.ch.onmessage = function (ev) {
      var m = ev.data;
      if (m.to !== self.id) return;
      if (m.kind === 'connect') {
        var c = new FakeConn(self, m.from, m.cid);
        self.conns[m.cid] = c;
        self.emit('connection', c);
        self.ch.postMessage({ kind: 'accept', to: m.from, from: self.id, cid: m.cid });
        setTimeout(function () { c.emit('open'); }, 10);
      } else if (m.kind === 'accept') {
        var c2 = self.conns[m.cid]; if (c2) c2.emit('open');
      } else if (m.kind === 'data') {
        var c3 = self.conns[m.cid]; if (c3) c3.emit('data', m.data);
      } else if (m.kind === 'close') {
        var c4 = self.conns[m.cid]; if (c4) { c4.open = false; c4.emit('close'); delete self.conns[m.cid]; }
      }
    };
    setTimeout(function () { self.emit('open', self.id); }, 20);
  }
  FakePeer.prototype.on = function (ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); };
  FakePeer.prototype.emit = function (ev, a) { (this.handlers[ev] || []).forEach(function (f) { f(a); }); };
  FakePeer.prototype.connect = function (to) {
    var cid = Math.random().toString(36).slice(2);
    var c = new FakeConn(this, to, cid);
    this.conns[cid] = c;
    this.ch.postMessage({ kind: 'connect', to: to, from: this.id, cid: cid });
    return c;
  };
  FakePeer.prototype.destroy = function () {
    var self = this;
    Object.keys(this.conns).forEach(function (k) { self.conns[k].close(); });
    this.ch.close();
  };
  function FakeConn(peer, other, cid) { this.peer = peer; this.other = other; this.cid = cid; this.handlers = {}; this.open = true; this.peerId = other; }
  FakeConn.prototype.on = FakePeer.prototype.on;
  FakeConn.prototype.emit = FakePeer.prototype.emit;
  FakeConn.prototype.send = function (d) { this.peer.ch.postMessage({ kind: 'data', to: this.other, from: this.peer.id, cid: this.cid, data: JSON.parse(JSON.stringify(d)) }); };
  FakeConn.prototype.close = function () { if (!this.open) return; this.open = false; this.peer.ch.postMessage({ kind: 'close', to: this.other, cid: this.cid }); };

  function useFake() { return /[?&]fakepeer=1/.test(root.location.search); }
  function makePeer(id) {
    if (useFake()) return new FakePeer(id);
    if (typeof root.Peer !== 'function') throw new Error('PeerJS yüklenemedi. İnternet bağlantını kontrol et.');
    return id ? new root.Peer(id, PEER_OPTS) : new root.Peer(PEER_OPTS);
  }

  function genCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 5; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
  }
  function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); }

  // Oda kur. handlers: onOpen(code), onConn(conn), onData(conn, msg), onClose(conn), onError(msg)
  function host(handlers, tries) {
    tries = tries || 0;
    var code = genCode();
    var peer;
    try { peer = makePeer(PREFIX + code); } catch (e) { handlers.onError(e.message); return null; }
    var api = { code: code, peer: peer, conns: [], closed: false };
    peer.on('open', function () { handlers.onOpen(code); });
    peer.on('connection', function (conn) {
      conn.on('open', function () { api.conns.push(conn); handlers.onConn(conn); });
      conn.on('data', function (m) { handlers.onData(conn, m); });
      conn.on('close', function () { api.conns = api.conns.filter(function (c) { return c !== conn; }); handlers.onClose(conn); });
      conn.on('error', function () {});
    });
    peer.on('error', function (err) {
      if (err && err.type === 'unavailable-id' && tries < 4) { peer.destroy(); var n = host(handlers, tries + 1); if (n) Object.assign(api, n); return; }
      if (err && err.type === 'peer-unavailable') return;
      handlers.onError(err && err.type === 'network' ? 'Sunucuya ulaşılamadı. Bağlantını kontrol et.' : 'Bağlantı hatası: ' + ((err && err.type) || err));
    });
    peer.on('disconnected', function () { if (!api.closed && peer.reconnect) try { peer.reconnect(); } catch (e) {} });
    api.send = function (conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) {} };
    api.broadcast = function (msg) { api.conns.forEach(function (c) { api.send(c, msg); }); };
    api.close = function () { api.closed = true; api.conns.forEach(function (c) { try { c.close(); } catch (e) {} }); setTimeout(function () { try { peer.destroy(); } catch (e) {} }, 200); };
    return api;
  }

  // Odaya katıl. handlers: onOpen(), onData(msg), onClose(), onError(msg)
  function join(code, handlers) {
    code = normCode(code);
    var peer;
    try { peer = makePeer(null); } catch (e) { handlers.onError(e.message); return null; }
    var api = { code: code, peer: peer, conn: null, closed: false };
    var opened = false;
    var timer = setTimeout(function () { if (!opened) handlers.onError('Odaya bağlanılamadı. Kodu kontrol et ya da oda sahibinin çevrimiçi olduğundan emin ol.'); }, 12000);
    peer.on('open', function () {
      var conn = peer.connect(PREFIX + code, { reliable: true });
      api.conn = conn;
      conn.on('open', function () { opened = true; clearTimeout(timer); handlers.onOpen(); });
      conn.on('data', function (m) { handlers.onData(m); });
      conn.on('close', function () { if (!api.closed) handlers.onClose(); });
      conn.on('error', function () {});
    });
    peer.on('error', function (err) {
      clearTimeout(timer);
      if (err && err.type === 'peer-unavailable') handlers.onError('Bu kodla açık bir oda bulunamadı.');
      else handlers.onError('Bağlantı hatası: ' + ((err && err.type) || err));
    });
    api.send = function (msg) { try { if (api.conn && api.conn.open) api.conn.send(msg); } catch (e) {} };
    api.close = function () { api.closed = true; try { api.conn && api.conn.close(); } catch (e) {} setTimeout(function () { try { peer.destroy(); } catch (e) {} }, 200); };
    return api;
  }

  KH.Net = { host: host, join: join, normCode: normCode, genCode: genCode, available: function () { return useFake() || typeof root.Peer === 'function'; } };
})(typeof window !== 'undefined' ? window : globalThis);
