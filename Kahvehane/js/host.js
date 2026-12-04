/* Kahvehane — oyunu yöneten taraf (yerel modda tarayıcıda, online modda oda sahibinde çalışır) */
(function (root) {
  'use strict';
  var E = root.KH && root.KH.Engine ? root.KH.Engine : require('./engine.js');
  var B = root.KH && root.KH.Bot ? root.KH.Bot : require('./bot.js');

  var CHALLENGE_MS = 4200;

  function rand(a, b, rng) { return a + (rng || Math.random)() * (b - a); }

  function GameHost(opts) {
    this.players = opts.players.map(function (p) { return Object.assign({ score: 0 }, p); });
    this.rules = Object.assign({}, E.DEFAULT_RULES, opts.rules || {});
    this.onUpdate = opts.onUpdate || function () {};
    this.speed = opts.speed || 1;
    this.rng = opts.rng || Math.random;
    this.state = null;
    this.timers = [];
    this.auto = {}; // pid -> true: bot/otopilot kontrolünde
    this.deadline = null;
    this.round = 0;
    var self = this;
    this.players.forEach(function (p) { if (p.isBot) self.auto[p.id] = true; });
  }

  GameHost.prototype.later = function (ms, fn) {
    var self = this;
    var t = setTimeout(function () {
      self.timers = self.timers.filter(function (x) { return x !== t; });
      fn();
    }, Math.max(0, ms * this.speed));
    this.timers.push(t);
    return t;
  };

  GameHost.prototype.clearTimers = function () {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  };

  GameHost.prototype.startRound = function () {
    this.clearTimers();
    this.round++;
    var prev = this.state;
    var players = this.players.map(function (p, i) {
      var sc = prev ? prev.players[i].score : (p.score || 0);
      return { id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, score: sc };
    });
    var start = prev && prev.winner != null ? prev.winner : null;
    this.state = E.createGame({ players: players, rules: this.rules, rng: this.rng, round: this.round, startIndex: start });
    this.emit([{ t: 'deal', round: this.round, handSize: this.rules.handSize }]);
    this.schedule();
  };

  GameHost.prototype.setAuto = function (pid, on) {
    if (on) this.auto[pid] = true; else delete this.auto[pid];
    var i = this.state ? E.idxOf(this.state, pid) : -1;
    if (i >= 0) this.state.players[i].connected = !on || this.players[i].isBot;
    if (this.state) { this.emit([{ t: 'presence', pid: pid, online: !on }]); this.schedule(); }
  };

  GameHost.prototype.updatePlayer = function (pid, patch) {
    var i = this.players.findIndex(function (p) { return p.id === pid; });
    if (i < 0) return;
    Object.assign(this.players[i], patch);
    if (this.state) Object.assign(this.state.players[i], patch);
  };

  GameHost.prototype.dispatch = function (action) {
    if (!this.state) return { ok: false, error: 'Oyun başlamadı.' };
    var r = E.apply(this.state, action);
    if (r.ok) {
      this.emit(r.events);
      this.schedule();
    }
    return r;
  };

  GameHost.prototype.emit = function (events) {
    this.onUpdate(events, this);
  };

  GameHost.prototype.viewFor = function (pid) {
    var s = this.state;
    var v = E.viewFor(s, E.idxOf(s, pid));
    v.timeLeft = this.deadline ? Math.max(0, this.deadline - Date.now()) / this.speed : null;
    v.timeTotal = this.deadlineTotal || null;
    v.auto = Object.assign({}, this.auto);
    return v;
  };

  GameHost.prototype.botDo = function (pidx, acts, firstDelay) {
    var self = this, s = this.state, seq0 = s.seq;
    var delay = firstDelay;
    acts.forEach(function (a, k) {
      self.later(delay, function () {
        if (k === 0 && self.state.seq !== seq0) return; // durum değiştiyse vazgeç
        self.dispatch(a);
      });
      delay += a.type === 'knock' ? 700 : 400;
    });
  };

  GameHost.prototype.schedule = function () {
    this.clearTimers();
    this.deadline = null;
    var s = this.state, self = this, rng = this.rng;
    if (!s || s.phase === 'over') return;

    if (s.phase === 'challenge') {
      this.deadline = Date.now() + CHALLENGE_MS * this.speed;
      this.deadlineTotal = CHALLENGE_MS;
      var bl = s.challenge.pid;
      this.later(CHALLENGE_MS, function () { self.dispatch({ type: 'resolveChallenge' }); });
      s.players.forEach(function (p, i) {
        if (i === bl || !self.auto[p.id]) return;
        var prob = 0.22 + (s.players[bl].hand.length <= 2 ? 0.3 : 0) + (p.hand.length >= 9 ? -0.1 : 0);
        if (rng() < prob) {
          self.later(rand(900, CHALLENGE_MS - 700, rng), function () {
            if (self.state.phase === 'challenge') self.dispatch({ type: 'challenge', pid: p.id });
          });
        }
      });
      return;
    }

    var actor = s.phase === 'penalty' ? s.pending.target : s.turn;
    var ap = s.players[actor];
    if (this.auto[ap.id]) {
      var acts = B.decide(s, actor, rng);
      if (acts.length) this.botDo(actor, acts, rand(1000, 1800, rng));
    } else if (s.rules.turnSeconds > 0) {
      var ms = s.rules.turnSeconds * 1000;
      this.deadline = Date.now() + ms * this.speed;
      this.deadlineTotal = ms;
      var seq0 = s.seq;
      this.later(ms, function () {
        if (self.state.seq !== seq0) return;
        var a = s.phase === 'penalty' ? [{ type: 'accept', pid: ap.id }] : B.decide(self.state, actor, rng).filter(function (x) { return x.type !== 'bluff' && x.type !== 'knock'; });
        if (!a.length) a = [{ type: self.state.drew ? 'pass' : 'draw', pid: ap.id }];
        self.dispatch(Object.assign({ afk: true }, a[0]));
      });
    }

    // Masaya vurmayı unutan var mı?
    if (s.vulnerable != null) {
      var vp = s.players[s.vulnerable];
      s.players.forEach(function (p, i) {
        if (i === s.vulnerable || !self.auto[p.id]) return;
        if (rng() < 0.45) {
          self.later(rand(1100, 2600, rng), function () {
            if (self.state.vulnerable === s.vulnerable) self.dispatch({ type: 'catch', pid: p.id, target: vp.id });
          });
        }
      });
      if (this.auto[vp.id] && rng() < 0.75) {
        this.later(rand(350, 1200, rng), function () {
          if (self.state.vulnerable != null && self.state.players[self.state.vulnerable].id === vp.id) self.dispatch({ type: 'knock', pid: vp.id });
        });
      }
    }
  };

  GameHost.prototype.destroy = function () { this.clearTimers(); this.onUpdate = function () {}; };

  if (typeof module !== 'undefined' && module.exports) module.exports = GameHost;
  root.KH = root.KH || {};
  root.KH.GameHost = GameHost;
})(typeof window !== 'undefined' ? window : globalThis);
