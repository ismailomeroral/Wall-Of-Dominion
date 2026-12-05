/* Kahvehane — Kule oyunu yöneticisi (oda sahibi / yerel).
   Sıra zamanlayıcısı, İade penceresi, bot kart kararları. Bot turlarının fiziği onBotTurn ile
   oyunu yöneten tarayıcıdaki KuleSim'e devredilir. */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};
  var K = KH.Kule || (typeof require !== 'undefined' ? require('./kule.js') : null);

  function KuleHost(o) {
    this.kind = 'kule';
    this.opts = o;
    this.rng = o.rng || Math.random;
    this.state = K.createGame({ players: o.players, rules: o.rules, rng: this.rng });
    this.onUpdate = o.onUpdate || function () {};
    this.onStream = o.onStream || function () {};
    this.onBotTurn = o.onBotTurn || null;
    this.timers = [];
    this.auto = {};
    var self = this;
    o.players.forEach(function (p) { if (p.isBot) self.auto[p.id] = true; });
  }
  KuleHost.prototype.idx = function (pid) { return K.idxOf(this.state, pid); };
  KuleHost.prototype.later = function (ms, fn) { var t = setTimeout(fn, ms); this.timers.push(t); return t; };
  KuleHost.prototype.clearTimers = function () { this.timers.forEach(clearTimeout); this.timers = []; };
  KuleHost.prototype.start = function () { this.dispatch({ type: 'start', sys: true }); };
  KuleHost.prototype.startRound = function () { this.dispatch({ type: 'next', sys: true }); };
  KuleHost.prototype.viewFor = function (pid) { return K.viewFor(this.state, pid, Date.now()); };
  KuleHost.prototype.stream = function (m) { this.onStream(m); };

  KuleHost.prototype.dispatch = function (a) {
    a.now = Date.now();
    var r = K.apply(this.state, a);
    if (!r.ok) return r;
    this.onUpdate(r.events, this);
    this.react(r.events);
    return r;
  };

  KuleHost.prototype.react = function (events) {
    var self = this, s = this.state;
    events.forEach(function (e) {
      if (e.t === 'turn') {
        clearTimeout(self.turnT);
        var turnAt = s.turnAt, pid = e.pid;
        if (s.rules.turnSeconds > 0) self.turnT = self.later(s.rules.turnSeconds * 1000 + 300, function () {
          if (self.state.phase === 'play' && self.state.turnAt === turnAt) self.dispatch({ type: 'timeout', sys: true });
        });
        if (self.auto[pid]) self.botTurn(pid, turnAt);
      }
      if (e.t === 'placed' && e.left > 0 && self.auto[e.pid]) {
        var ta = s.turnAt;
        self.later(900, function () { if (self.state.turnAt === ta && self.onBotTurn) self.onBotTurn(e.pid, self.viewFor(e.pid)); });
      }
      if (e.t === 'reflectAsk') {
        var rf = s.reflect;
        clearTimeout(self.reflT);
        self.reflT = self.later(s.rules.reflectMs + 200, function () { if (self.state.reflect === rf) self.dispatch({ type: 'accept', sys: true }); });
        if (self.auto[e.pid]) self.later(900 + self.rng() * 1200, function () {
          if (self.state.reflect === rf) self.dispatch({ type: self.rng() < 0.8 ? 'reflect' : 'accept', pid: e.pid });
        });
      }
      if (e.t === 'roundEnd') {
        clearTimeout(self.turnT);
        if (s.phase === 'roundOver') self.later(5200, function () { if (self.state.phase === 'roundOver') self.dispatch({ type: 'next', sys: true }); });
      }
    });
  };

  // Bot turu: önce belki bir kart, sonra fiziği yöneten tarafa "blok çek" görevi
  KuleHost.prototype.botTurn = function (pid, turnAt) {
    var self = this;
    this.later(900 + this.rng() * 900, function () {
      var s = self.state;
      if (s.phase !== 'play' || s.turnAt !== turnAt) return;
      var pi = self.idx(pid), p = s.players[pi];
      var played = self.botCard(pi);
      if (played === 'pass' || played === 'yumruk') return;   // yumruk: kule ayakta kalırsa çekmeden geçer
      self.later(played ? 1300 : 200, function () {
        if (self.state.phase !== 'play' || self.state.turnAt !== turnAt) return;
        if (self.onBotTurn) self.onBotTurn(pid, self.viewFor(pid));
      });
    });
  };
  KuleHost.prototype.botCard = function (pi) {
    var s = this.state, p = s.players[pi], rng = this.rng;
    if (!s.rules.kart || !p.hand.length) return null;
    var opp = s.players.map(function (x, i) { return i; }).filter(function (i) { return i !== pi && !s.players[i].out; });
    var risky = s.cur.titrek || s.cur.tekel || s.pulls > 1 || (s.levels || 15) > s.rules.kat + 4;
    var find = function (k) { return p.hand.filter(function (c) { return c.k === k; })[0]; };
    var c = find('cay');
    if (c && (risky ? rng() < 0.7 : rng() < 0.12)) { this.dispatch({ type: 'play', pid: p.id, card: c.id }); return 'pass'; }
    if (rng() < 0.55) {
      var targeted = p.hand.filter(function (x) { return K.CARDS[x.k].target; });
      if (targeted.length && opp.length) {
        var tc = targeted[Math.floor(rng() * targeted.length)];
        var nxt = K.nextIdx(s, pi);
        var ti = rng() < 0.5 && opp.indexOf(nxt) >= 0 ? nxt : opp[Math.floor(rng() * opp.length)];
        var r = this.dispatch({ type: 'play', pid: p.id, card: tc.id, target: s.players[ti].id });
        return r.ok ? tc.k : null;
      }
      var other = p.hand.filter(function (x) { return (x.k === 'ters' && rng() < 0.5) || (x.k === 'yumruk' && rng() < 0.3); })[0];
      if (other) { var r2 = this.dispatch({ type: 'play', pid: p.id, card: other.id }); return r2.ok ? other.k : null; }
    }
    return null;
  };

  KuleHost.prototype.setConnected = function (pid, on) {
    var i = this.idx(pid); if (i < 0) return;
    this.state.players[i].connected = on;
    // bağlantısı kopanı bot yönetir
    if (!on) this.auto[pid] = true; else if (!this.state.players[i].isBot) delete this.auto[pid];
  };
  KuleHost.prototype.setAuto = function (pid, on) {
    if (on) this.auto[pid] = true; else delete this.auto[pid];
    var s = this.state, i = this.idx(pid); if (i < 0) return;
    s.players[i].connected = !on || s.players[i].isBot;
    if (on && s.phase === 'play' && s.turn === i) this.botTurn(pid, s.turnAt);
  };
  KuleHost.prototype.destroy = function () { this.clearTimers(); clearTimeout(this.turnT); clearTimeout(this.reflT); };

  KH.KuleHost = KuleHost;
  if (typeof module !== 'undefined') module.exports = KuleHost;
})(typeof window !== 'undefined' ? window : globalThis);
