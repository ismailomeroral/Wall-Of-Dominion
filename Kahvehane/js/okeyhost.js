/* Kahvehane — 101 Okey oyun yöneticisi (yerel ya da oda sahibinde) */
(function (root) {
  'use strict';
  var O = root.KH && root.KH.Okey ? root.KH.Okey : require('./okey.js');
  var OB = root.KH && root.KH.OkeyBot ? root.KH.OkeyBot : require('./okeybot.js');

  function rand(a, b, rng) { return a + (rng || Math.random)() * (b - a); }

  function OkeyHost(opts) {
    this.kind = 'okey';
    this.players = opts.players.map(function (p) { return Object.assign({ score: 0 }, p); });
    this.rules = Object.assign({}, O.DEFAULT_RULES, opts.rules || {});
    if (this.players.length !== 4) this.rules.esli = false;
    this.onUpdate = opts.onUpdate || function () {};
    this.speed = opts.speed || 1;
    this.rng = opts.rng || Math.random;
    this.state = null; this.timers = []; this.ambient = []; this.auto = {}; this.deadline = null; this.round = 0;
    this.lastSmoke = {};
    var self = this;
    this.players.forEach(function (p) { if (p.isBot) self.auto[p.id] = true; });
  }

  OkeyHost.prototype.now = function () { return Date.now(); };
  OkeyHost.prototype.later = function (ms, fn, keep) {
    var self = this, list = keep ? this.ambient : this.timers;
    var t = setTimeout(function () {
      var l = keep ? self.ambient : self.timers;
      var i = l.indexOf(t); if (i >= 0) l.splice(i, 1);
      fn();
    }, Math.max(0, ms * this.speed));
    list.push(t);
    return t;
  };
  OkeyHost.prototype.clearTimers = function () { this.timers.forEach(clearTimeout); this.timers = []; };

  OkeyHost.prototype.startRound = function () {
    this.clearTimers();
    this.round++;
    var prev = this.state;
    var players = this.players.map(function (p, i) { return { id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, score: prev ? prev.players[i].score : (p.score || 0) }; });
    var start = prev && prev.winner != null ? prev.winner : null;
    this.state = O.createGame({ players: players, rules: this.rules, rng: this.rng, round: this.round, startIndex: start });
    var self = this;
    this.state.players.forEach(function (p) { p.connected = !(self.auto[p.id] && !p.isBot); });
    this.emit([{ t: 'deal', round: this.round, handSize: 21, start: this.state.players[this.state.turn].id }]);
    this.schedule();
    if (!this.ambientOn) { this.ambientOn = true; this.ambientLoop(); }
  };

  OkeyHost.prototype.setAuto = function (pid, on) {
    if (on) this.auto[pid] = true; else delete this.auto[pid];
    var i = this.state ? O.idxOf(this.state, pid) : -1;
    if (i >= 0) this.state.players[i].connected = !on || this.players[i].isBot;
    if (this.state) { this.emit([{ t: 'presence', pid: pid, online: !on }]); this.schedule(); }
  };
  OkeyHost.prototype.updatePlayer = function (pid, patch) {
    var i = this.players.findIndex(function (p) { return p.id === pid; });
    if (i < 0) return;
    Object.assign(this.players[i], patch);
    if (this.state) Object.assign(this.state.players[i], patch);
  };

  OkeyHost.prototype.dispatch = function (action) {
    if (!this.state) return { ok: false, error: 'Oyun başlamadı.' };
    action = Object.assign({}, action, { now: this.now() });
    var r = O.apply(this.state, action);
    if (r.ok) {
      var self = this;
      r.events.forEach(function (e) { if (e.t === 'smoke') self.lastSmoke[e.pid] = self.now(); if (e.t === 'foot' || e.t === 'footBack') self.lastSmoke[e.pid] = self.now(); });
      this.emit(r.events);
      // hileye anlık tepki: botlar suçlayabilir
      r.events.forEach(function (e) { if (e.t === 'smoke' || e.t === 'foot') self.botSuspicion(e.pid); });
      var turnChanged = r.events.some(function (e) { return ['draw', 'discard', 'open', 'meld', 'add', 'show', 'roundEnd', 'turn', 'footBack', 'footIn'].indexOf(e.t) >= 0; });
      if (turnChanged || action.type === 'footReturn') this.schedule();
    }
    return r;
  };

  OkeyHost.prototype.emit = function (events) { this.onUpdate(events, this); };

  OkeyHost.prototype.viewFor = function (pid) {
    var s = this.state;
    var v = O.viewFor(s, O.idxOf(s, pid), this.now());
    v.timeLeft = this.deadline ? Math.max(0, this.deadline - Date.now()) / this.speed : null;
    v.timeTotal = this.deadlineTotal || null;
    v.auto = Object.assign({}, this.auto);
    return v;
  };

  OkeyHost.prototype.schedule = function () {
    this.clearTimers();
    this.deadline = null;
    var s = this.state, self = this, rng = this.rng;
    if (!s || s.phase === 'over') return;
    // eşe gelen ayak altı taşı: bot hemen, insan 6 sn içinde geri verir
    if (s.foot) {
      var to = s.players[s.foot.to];
      var giveBack = function () {
        if (!self.state.foot) return;
        var tp = self.state.players[self.state.foot.to];
        var t = OB.chooseDiscard(self.state, self.state.foot.to, null);
        self.dispatch({ type: 'footReturn', pid: tp.id, tile: t.id });
      };
      this.later(this.auto[to.id] ? rand(900, 1800, rng) : 6500, giveBack);
    }
    var ap = s.players[s.turn];
    if (this.auto[ap.id]) {
      this.later(rand(s.phase === 'draw' ? 900 : 700, s.phase === 'draw' ? 1500 : 1300, rng), function () {
        var a = OB.decide(self.state, self.state.turn, rng);
        if (!a) { self.later(800, function () { self.schedule(); }); return; }
        var r = self.dispatch(a);
        if (!r.ok) {
          // güvenli geri dönüş: taş çek ya da en kötü taşı at
          var st = self.state, p = st.players[st.turn];
          var fb = st.phase === 'draw' ? { type: 'draw', pid: p.id, from: 'deck' } : { type: 'discard', pid: p.id, tile: OB.chooseDiscard(st, st.turn, null).id };
          var r2 = self.dispatch(fb);
          if (!r2.ok) self.later(1000, function () { self.schedule(); });
        }
      });
    } else if (s.rules.turnSeconds > 0) {
      var ms = s.rules.turnSeconds * 1000;
      this.deadline = Date.now() + ms * this.speed;
      this.deadlineTotal = ms;
      var seq0 = s.seq;
      this.later(ms, function () {
        if (self.state.seq !== seq0) return;
        var st = self.state, p = st.players[st.turn];
        if (st.phase === 'draw') self.dispatch({ type: 'draw', pid: p.id, from: 'deck', afk: true });
        else self.dispatch({ type: 'discard', pid: p.id, tile: OB.chooseDiscard(st, st.turn, null).id, afk: true });
      });
    }
  };

  // Botların nargile/ayak altı/suçlama davranışları
  OkeyHost.prototype.ambientLoop = function () {
    var self = this;
    this.later(rand(2500, 4500, this.rng), function () {
      var s = self.state;
      if (s && s.phase !== 'over' && s.rules.hile) {
        var now = self.now();
        s.players.forEach(function (p, i) {
          if (!self.auto[p.id]) return;
          var rng = self.rng;
          if (now > p.smokeReady && rng() < 0.08) {
            var r = self.dispatch({ type: 'smoke', pid: p.id });
            if (r.ok && rng() < 0.45) {
              // dumanın arkasında taş çal
              self.later(rand(700, 2200, rng), function () {
                var st = self.state; if (!st || st.phase === 'over') return;
                var me = st.players[i];
                var worst = OB.chooseDiscard(st, i, null);
                var from = rng() < 0.5 ? 'deck' : st.players[(i + 1 + Math.floor(rng() * (st.players.length - 1))) % st.players.length].id;
                if (from === me.id) from = 'deck';
                self.dispatch({ type: 'steal', pid: me.id, tile: worst.id, from: from });
              }, true);
            }
          }
          if (s.rules.esli && !s.foot && rng() < 0.04 && p.hand.length > 2) {
            var gift = OB.chooseDiscard(s, i, null);
            self.dispatch({ type: 'foot', pid: p.id, tile: gift.id });
          }
        });
      }
      if (self.ambientOn) self.ambientLoop();
    }, true);
  };

  OkeyHost.prototype.botSuspicion = function (suspectPid) {
    var self = this, s = this.state;
    s.players.forEach(function (p) {
      if (!self.auto[p.id] || p.id === suspectPid) return;
      var si = O.idxOf(s, suspectPid);
      if (s.rules.esli && si >= 0 && (O.idxOf(s, p.id) % 2) === (si % 2)) return; // eşini ele vermez
      if (self.rng() < 0.22) {
        self.later(rand(1500, 4600, self.rng), function () {
          if (self.state && self.state.phase !== 'over') self.dispatch({ type: 'accuse', pid: p.id, target: suspectPid });
        }, true);
      }
    });
  };

  OkeyHost.prototype.destroy = function () { this.clearTimers(); this.ambient.forEach(clearTimeout); this.ambient = []; this.ambientOn = false; this.onUpdate = function () {}; };

  if (typeof module !== 'undefined' && module.exports) module.exports = OkeyHost;
  root.KH = root.KH || {};
  root.KH.OkeyHost = OkeyHost;
})(typeof window !== 'undefined' ? window : globalThis);
