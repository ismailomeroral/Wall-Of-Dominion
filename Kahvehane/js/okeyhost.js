/* Kahvehane — 101 Okey oyun yöneticisi (yerel ya da oda sahibinde)
   Gerçek zamanlı parçalar burada: masa altı ayak oyunu simülasyonu, dumandaki silüet el akışı,
   bot hırsız yolları, bot koruma/eğilme kararları ve bot yancılar.
   Koordinatlar "kanonik kutupsal": a = açı (oyuncu j'nin yeri: PI/2 + j*2PI/n), r = 1 masa kenarı. */
(function (root) {
  'use strict';
  var O = root.KH && root.KH.Okey ? root.KH.Okey : require('./okey.js');
  var OB = root.KH && root.KH.OkeyBot ? root.KH.OkeyBot : require('./okeybot.js');
  var A = root.KH && root.KH.Avatar ? root.KH.Avatar : null;

  var TAU = Math.PI * 2;
  function rand(a, b, rng) { return a + (rng || Math.random)() * (b - a); }
  function xy(p) { return { x: p.r * Math.cos(p.a), z: p.r * Math.sin(p.a) }; }
  function pol(x, z) { return { a: Math.atan2(z, x), r: Math.sqrt(x * x + z * z) }; }
  function dist(p, q) { var a = xy(p), b = xy(q); return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)); }
  function angDiff(a, b) { var d = ((a - b) % TAU + TAU) % TAU; return d > Math.PI ? TAU - d : d; }

  var NPC_YANCI = [
    { name: 'Yancı Cevdet', av: { face: 'yuvarlak', skin: '#e2aa7c', hair: 'kisa', hairColor: '#3b2417', mustache: 'firca', hat: 'kasket', hatColor: '#3d5a3a', outfit: 'kazak', outfitColor: '#5a4636', innerColor: '#e8d6b0', body: 'gobek', mouth: 'sirit' } },
    { name: 'Yancı Sabri', av: { face: 'uzun', skin: '#efbf94', hair: 'dazlak', hairColor: '#8d8a86', mustache: 'pala', glasses: 'kalin', outfit: 'hirka', outfitColor: '#405060', innerColor: '#f1ece1', body: 'zayif', mouth: 'duz', brows: 'gur' } }
  ];

  function OkeyHost(opts) {
    this.kind = 'okey';
    this.players = opts.players.map(function (p) { return Object.assign({ score: 0, teaDebt: 0 }, p); });
    this.rules = Object.assign({}, O.DEFAULT_RULES, opts.rules || {});
    if (this.players.length !== 4) this.rules.esli = false;
    this.onUpdate = opts.onUpdate || function () {};
    this.onStream = opts.onStream || function () {};
    this.speed = opts.speed || 1;
    this.rng = opts.rng || Math.random;
    this.state = null; this.timers = []; this.ambient = []; this.auto = {}; this.deadline = null; this.round = 0;
    this.hands = {}; this.feet = {}; this.footRets = {}; this.contact = {}; this.cat = { a: 0, r: 0.4, ta: 1, tr: 0.5 };
    this.yancis = [];
    this.yanciReady = {};
    this.lastWhisper = 0;
    var self = this;
    this.players.forEach(function (p) { if (p.isBot) self.auto[p.id] = true; });
    if (opts.npcYanci && this.rules.hile) {
      var human = this.players.filter(function (p) { return !p.isBot; })[0];
      var bots = this.players.filter(function (p) { return p.isBot; });
      var norm = A ? A.normalize : function (x) { return x; };
      if (human) this.yancis.push({ id: 'npc-y1', name: NPC_YANCI[0].name, avatar: norm(NPC_YANCI[0].av), patron: human.id, npc: true });
      if (bots.length) this.yancis.push({ id: 'npc-y2', name: NPC_YANCI[1].name, avatar: norm(NPC_YANCI[1].av), patron: bots[Math.floor(this.rng() * bots.length)].id, npc: true });
    }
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

  OkeyHost.prototype.seatAngle = function (i) { return Math.PI / 2 + i * TAU / this.state.players.length; };
  OkeyHost.prototype.idx = function (pid) { return O.idxOf(this.state, pid); };

  OkeyHost.prototype.startRound = function () {
    this.clearTimers();
    this.round++;
    var prev = this.state;
    var players = this.players.map(function (p, i) {
      return { id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, score: prev ? prev.players[i].score : (p.score || 0), teaDebt: prev ? prev.players[i].teaDebt : (p.teaDebt || 0) };
    });
    var start = prev && prev.winner != null ? prev.winner : null;
    this.state = O.createGame({ players: players, rules: this.rules, rng: this.rng, round: this.round, startIndex: start });
    var self = this;
    this.state.players.forEach(function (p) { p.connected = !(self.auto[p.id] && !p.isBot); });
    this.feet = {}; this.contact = {}; this.footRets = {};
    this.emit([{ t: 'deal', round: this.round, handSize: 21, start: this.state.players[this.state.turn].id }]);
    this.schedule();
    if (!this.ambientOn) { this.ambientOn = true; this.ambientLoop(); }
    if (!this.tick) this.tick = setInterval(function () { self.simTick(); }, 50);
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
  OkeyHost.prototype.setYancis = function (list) {
    var npc = this.yancis.filter(function (y) { return y.npc; });
    this.yancis = npc.concat(list || []);
    if (this.state) this.emit([]);
  };

  OkeyHost.prototype.dispatch = function (action) {
    if (!this.state) return { ok: false, error: 'Oyun başlamadı.' };
    action = Object.assign({}, action, { now: this.now() });
    var r = O.apply(this.state, action);
    if (r.ok) {
      var self = this;
      this.emit(r.events);
      r.events.forEach(function (e) { self.react(e); });
      var turnChanged = r.events.some(function (e) { return ['draw', 'discard', 'open', 'meld', 'add', 'show', 'roundEnd', 'turn', 'footSwap', 'footTake', 'footEnd', 'footCaught', 'footCross'].indexOf(e.t) >= 0; });
      if (turnChanged) this.schedule();
    }
    return r;
  };

  OkeyHost.prototype.emit = function (events) { this.onUpdate(events, this); };
  OkeyHost.prototype.stream = function (msg) { this.onStream(msg, this); };

  OkeyHost.prototype.viewFor = function (pid) {
    var s = this.state;
    var v = O.viewFor(s, O.idxOf(s, pid), this.now());
    v.timeLeft = this.deadline ? Math.max(0, this.deadline - Date.now()) / this.speed : null;
    v.timeTotal = this.deadlineTotal || null;
    v.auto = Object.assign({}, this.auto);
    v.yancis = this.yancis.map(function (y) { return { id: y.id, name: y.name, avatar: y.avatar, patron: y.patron, npc: !!y.npc }; });
    return v;
  };

  // ---------------- sıra / botlar ----------------
  OkeyHost.prototype.schedule = function () {
    this.clearTimers();
    this.deadline = null;
    var s = this.state, self = this, rng = this.rng;
    if (!s || s.phase === 'over') return;
    var ap = s.players[s.turn];
    if (this.auto[ap.id]) {
      this.later(rand(s.phase === 'draw' ? 900 : 700, s.phase === 'draw' ? 1500 : 1300, rng), function () {
        if (self.autoPut(self.state.turn)) return;   // önce ayağa karşılık taşını koy
        var a = OB.decide(self.state, self.state.turn, rng);
        if (!a) { self.later(800, function () { self.schedule(); }); return; }
        var r = self.dispatch(a);
        if (!r.ok) {
          var st = self.state, p = st.players[st.turn];
          var lock = st.footGames[st.turn] ? st.footGames[st.turn].tile : null;
          var keep = {}; if (lock != null) keep[lock] = 1;
          var fb = st.phase === 'draw' ? { type: 'draw', pid: p.id, from: 'deck' } : { type: 'discard', pid: p.id, tile: OB.chooseDiscard(st, st.turn, keep).id };
          var r2 = self.dispatch(fb);
          if (!r2.ok) self.later(1000, function () { self.schedule(); });
        }
      });
    } else if (s.rules.turnSeconds > 0) {
      var ms = s.rules.turnSeconds * 1000;
      this.deadline = Date.now() + ms * this.speed;
      this.deadlineTotal = ms;
      // Sıra ilerleyince schedule() bu zamanlayıcıyı zaten iptal eder. Çay, nargile, eğilme gibi hamleler
      // durum sayacını (seq) artırır ama sırayı değiştirmez: sayaca bakıp vazgeçme, yoksa masa kilitlenir.
      var turnNo0 = s.turnNo, phase0 = s.phase;
      this.later(ms, function () {
        var st = self.state, p = st.players[st.turn], r;
        if (st.turnNo !== turnNo0 || st.phase !== phase0) return;
        var keep = {}; if (st.footGames[st.turn]) keep[st.footGames[st.turn].tile] = 1;
        self.autoPut(st.turn);
        if (st.phase === 'draw') r = self.dispatch({ type: 'draw', pid: p.id, from: 'deck', afk: true });
        else r = self.dispatch({ type: 'discard', pid: p.id, tile: OB.chooseDiscard(st, st.turn, keep).id, afk: true });
        if (!r.ok) self.later(1000, function () { self.schedule(); });
      });
    }
  };

  // Olaylara anlık tepkiler (botlar, yancılar)
  OkeyHost.prototype.react = function (e) {
    var self = this, s = this.state, rng = this.rng;
    if (!s || s.phase === 'over') return;
    if (e.t === 'smoke') {
      var si = this.idx(e.pid);
      // dumanın içinde botlar da el sallar (şaşırtmaca)
      s.players.forEach(function (p, i) {
        if (i === si || !self.auto[p.id]) return;
        if (rng() < 0.15) self.later(rand(600, 3000, rng), function () { self.botHandPath(i, null, true); }, true);
      });
      this.botSuspicion(e.pid, 0.1);
    }
    if (e.t === 'footStart') {
      var fi = this.idx(e.pid), team = fi % 2;
      this.feet[e.pid] = this.feet[e.pid] || this.home(fi);
      s.players.forEach(function (p, i) {
        if (!self.auto[p.id] || i % 2 === team) return;
        if (rng() < 0.35) self.later(rand(900, 2200, rng), function () { if (self.state && self.state.phase !== 'over') self.dispatch({ type: 'peek', pid: p.id }); }, true);
      });
      this.botSuspicion(e.pid, 0.1);
      this.yanciReact('foot', e);
    }
    if (e.t === 'accuse' || e.t === 'slap' || e.t === 'referee') this.hands = {};
    if ((e.t === 'open' || e.t === 'meld' || e.t === 'add') && s.rules.hile) {
      var downs = [];
      (e.melds || (e.meld ? [e.meld] : [])).forEach(function (m) { m.tiles.forEach(function (t) { if (t.down && t.dl > 0) downs.push({ meld: m.id, tile: t.id }); }); });
      if (downs.length) {
        var oi = this.idx(e.pid), owner = s.players[oi];
        s.players.forEach(function (p, i) {
          if (!self.auto[p.id] || i === oi || (s.rules.esli && i % 2 === oi % 2)) return;
          var prob = 0.1 + Math.min(0.35, owner.suspicion / 200);
          if (rng() < prob) {
            var d = downs[Math.floor(rng() * downs.length)];
            self.later(rand(2500, 14000, rng), function () { if (self.state && self.state.phase !== 'over') self.dispatch({ type: 'flip', pid: p.id, meld: d.meld, tile: d.tile }); }, true);
          }
        });
      }
    }
  };

  // Eşinden kaş-göz işareti aldı: göz kırpma / burun kaşıma = "taşı masanın altından ver", şşş = bir süre kimseyi ispiyonlama
  OkeyHost.prototype.mateSignal = function (botPid, g, fromPid) {
    var s = this.state, self = this; if (!s || !s.rules.hile || s.phase === 'over') return;
    var bi = this.idx(botPid), p = s.players[bi]; if (!p || !this.auto[botPid]) return;
    if (g === 'shh') { this.quiet = this.quiet || {}; this.quiet[botPid] = Date.now() + 20000; return; }
    if ((g === 'wink' || g === 'nose') && s.rules.esli && !s.footGames[bi]) {
      this.later(rand(1200, 2600, this.rng), function () {
        var st = self.state; if (!st || st.phase === 'over' || st.footGames[bi]) return;
        var pp = st.players[bi]; if (pp.hand.length < 3 || Date.now() < pp.footReady) return;
        var t = OB.chooseDiscard(st, bi, null);
        if (t) self.dispatch({ type: 'footStart', pid: pp.id, tile: t.id });
      }, true);
    }
  };
  OkeyHost.prototype.botSuspicion = function (suspectPid, prob) {
    var self = this, s = this.state;
    var si = this.idx(suspectPid);
    s.players.forEach(function (p, i) {
      if (!self.auto[p.id] || p.id === suspectPid) return;
      if (self.quiet && self.quiet[p.id] > Date.now()) return;
      if (s.rules.esli && (i % 2) === (si % 2)) return; // eşini ele vermez
      if (self.rng() < prob) {
        self.later(rand(1800, 4600, self.rng), function () {
          if (self.state && self.state.phase !== 'over') self.dispatch({ type: 'accuse', pid: p.id, target: suspectPid });
        }, true);
      }
    });
  };

  // Bot dumanda elini uzatır: hedef null => şaşırtmaca; 'deck' => desteye; pid => o oyuncunun ıstakasına
  OkeyHost.prototype.botHandPath = function (i, target, feint, onDone) {
    var self = this, s = this.state, rng = this.rng;
    if (!s) return;
    var me = s.players[i];
    var from = { a: this.seatAngle(i), r: 1.0 };
    var to;
    if (target === 'deck') to = { a: rng() * TAU, r: 0.08 };
    else if (target) to = { a: this.seatAngle(this.idx(target)), r: 0.95 };
    else { var j = Math.floor(rng() * s.players.length); to = { a: this.seatAngle(j) + rand(-0.3, 0.3, rng), r: rand(0.4, 0.9, rng) }; }
    var dur = rand(1300, 2200, rng), t0 = Date.now(), wig = rand(0.05, 0.15, rng);
    var A0 = xy(from), A1 = xy(to);
    var step = function () {
      var e = (Date.now() - t0) / dur;
      if (!self.state || self.state.phase === 'over') return;
      if (e >= 1) {
        self.stream({ t: 'hand', pid: me.id, a: to.a, r: to.r, on: false });
        self.hands[me.id] = null;
        if (onDone) onDone();
        return;
      }
      var k = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
      if (feint) k = Math.sin(e * Math.PI) * 0.85;
      var x = A0.x + (A1.x - A0.x) * k + Math.sin(e * 9) * wig, z = A0.z + (A1.z - A0.z) * k + Math.cos(e * 7) * wig;
      var p = pol(x, z);
      self.handIn(me.id, p.a, p.r, true, true);
      self.later(70, step, true);
    };
    step();
  };

  // ---------------- akışlar (istemcilerden) ----------------
  OkeyHost.prototype.handIn = function (pid, a, r, on, fromBot) {
    if (!this.state) return;
    this.hands[pid] = on ? { a: a, r: r, t: Date.now() } : null;
    this.stream({ t: 'hand', pid: pid, a: a, r: r, on: !!on });
    // bot kurban yaklaşan eli görünce ıstakasını korur
    if (!on) return;
    var self = this, s = this.state;
    s.players.forEach(function (p, j) {
      if (!self.auto[p.id] || p.id === pid) return;
      if (r > 0.7 && angDiff(a, self.seatAngle(j)) < 0.45 && Date.now() > p.guardReady && !p._guardRoll) {
        p._guardRoll = true;
        setTimeout(function () { p._guardRoll = false; }, 2500);
        if (self.rng() < 0.35) self.dispatch({ type: 'guard', pid: p.id });
      }
    });
    // bot yancı patronunu uyarır
    this.yanciReact('hand', { pid: pid, a: a, r: r });
  };
  OkeyHost.prototype.footIn = function (pid, a, r) {
    var s = this.state; if (!s) return;
    var i = this.idx(pid), g = s.footGames[i];
    if (g && g.stage === 'wait') return;   // boş ayak eşin ıstakasında bekliyor
    this.feet[pid] = { a: a, r: Math.min(1.25, r) };
  };
  OkeyHost.prototype.footRet = function (pid, tile) { this.footRets[pid] = tile; };
  // Biri ıstakasının yanına uzanan ayaktaki taşı kaptı: eşse takas, rakipse taş düşer
  OkeyHost.prototype.footGrab = function (pid, carrierPid, ret) {
    var s = this.state; if (!s || s.phase === 'over') return { ok: false };
    var ci = this.idx(carrierPid), gi = this.idx(pid);
    var g = s.footGames[ci]; if (!g || gi < 0 || gi === ci) return { ok: false, error: 'Ayak çekildi.' };
    var cf = this.feet[carrierPid]; if (!cf) return { ok: false };
    if (dist(cf, this.home(gi)) > 0.62) return { ok: false, error: 'Ayak uzakta.' };
    if (g.stage === 'wait') return { ok: false, error: 'Taşı zaten aldın: şimdi ayağa bir taş koy.' };
    if (gi === g.partner) return this.dispatch({ type: 'footTake', pid: carrierPid, sys: true });
    return this.dispatch({ type: 'footCaught', pid: carrierPid, sys: true, by: pid });
  };

  OkeyHost.prototype.home = function (i) { return { a: this.seatAngle(i), r: 1.0 }; };
  // i, eşinin ayağına karşılık taş koyması gerekiyorsa en gereksiz taşını koyar
  OkeyHost.prototype.autoPut = function (i) {
    var s = this.state; if (!s) return false;
    var wait = Object.keys(s.footGames).some(function (k) { var g = s.footGames[k]; return g.stage === 'wait' && g.partner === i; });
    if (!wait) return false;
    var p = s.players[i], keep = {};
    if (s.footGames[i] && s.footGames[i].tile != null) keep[s.footGames[i].tile] = 1;
    var t = this.footRets[p.id];
    if (t == null || !p.hand.some(function (x) { return x.id === t; })) t = (OB.chooseDiscard(s, i, keep) || p.hand[0]).id;
    delete this.footRets[p.id];
    return this.dispatch({ type: 'footPut', pid: p.id, tile: t }).ok;
  };

  // ---------------- masa altı simülasyonu ----------------
  OkeyHost.prototype.pushBack = function (pid, i) { this.feet[pid] = this.home(i); this.pushedAt = this.pushedAt || {}; this.pushedAt[pid] = Date.now(); };
  OkeyHost.prototype.recentlyPushed = function (pid) { return this.pushedAt && Date.now() - (this.pushedAt[pid] || 0) < 1500; };
  OkeyHost.prototype.simTick = function () {
    var s = this.state; if (!s || s.phase === 'over') return;
    var now = Date.now(), self = this, rng = this.rng;
    var games = Object.keys(s.footGames);
    var peekers = s.players.filter(function (p) { return p.peekUntil > now; });
    if (!games.length && !peekers.length) {
      // son bir kez boş durum yayınla ki istemciler eski ayakları göstermesin
      if (this.underOn) { this.underOn = false; this.feet = {}; this.stream({ t: 'under', cat: { a: this.cat.a, r: this.cat.r }, feet: s.players.map(function (p, i) { return { pid: p.id, a: self.home(i).a, r: 1.0 }; }), games: [], peek: [] }); }
      return;
    }
    this.underOn = true;
    var dt = 0.05 / this.speed;
    // katılımcılar
    var active = {};
    games.forEach(function (k) { var g = s.footGames[k]; active[+k] = 'carrier'; active[g.partner] = active[g.partner] || 'partner'; });
    s.players.forEach(function (p, i) { if (p.peekUntil > now && !active[i]) active[i] = 'peek'; });
    // ayak pozisyonları (botlar hedefe yürür)
    s.players.forEach(function (p, i) {
      if (!self.feet[p.id]) self.feet[p.id] = self.home(i);
      if (!active[i] || !self.auto[p.id]) return;
      var target = null, f = self.feet[p.id];
      if (active[i] === 'carrier') { var g = s.footGames[i]; target = self.feet[s.players[g.partner].id] || self.home(g.partner); }
      else if (active[i] === 'partner') { var ini = +games.filter(function (k) { return s.footGames[k].partner === i; })[0]; target = self.feet[s.players[ini].id]; }
      else {
        var best = null, bd = 9;
        games.forEach(function (k) { if (+k % 2 === i % 2) return; var cf = self.feet[s.players[+k].id]; if (!cf) return; var d = dist(f, cf); if (d < bd) { bd = d; best = cf; } });
        target = best;
      }
      if (!target) return;
      var A0 = xy(f), A1 = xy(target), dx = A1.x - A0.x, dz = A1.z - A0.z, L = Math.sqrt(dx * dx + dz * dz) || 1;
      var sp = (active[i] === 'peek' ? 0.75 : 0.95) * dt, j = 0.08 * (rng() - 0.5);
      var mv = Math.min(L, sp);
      var np = pol(A0.x + dx / L * mv + j, A0.z + dz / L * mv - j);
      self.feet[p.id] = { a: np.a, r: Math.min(1.2, np.r) };
    });
    // kedi masanın altında dolaşır
    var c = this.cat, cx = xy(c), ct = xy({ a: c.ta, r: c.tr });
    var cdx = ct.x - cx.x, cdz = ct.z - cx.z, cl = Math.sqrt(cdx * cdx + cdz * cdz);
    if (cl < 0.05) { c.ta = rng() * TAU; c.tr = rand(0.1, 0.85, rng); }
    else { var cp = pol(cx.x + cdx / cl * 0.25 * dt, cx.z + cdz / cl * 0.25 * dt); c.a = cp.a; c.r = cp.r; }
    // çarpışmalar
    var R = 0.16, done = {};
    games.forEach(function (k) {
      var i = +k, g = s.footGames[i]; if (!g || done[i]) return;
      var carrierPid = s.players[i].id, cf = self.feet[carrierPid]; if (!cf) return;
      var partnerPid = s.players[g.partner].id;
      if (g.stage === 'wait') {
        // boş ayak eşin ıstakasının dibinde karşılık taşını bekler
        var hp = self.home(g.partner); self.feet[carrierPid] = { a: hp.a + 0.08, r: 0.86 };
        if (now - g.waitAt > s.rules.footPutMs) { done[i] = 1; self.autoPut(g.partner); }
        return;
      }
      // iki taraf aynı anda masanın altındaysa: sürpriz!
      for (var q = 0; q < games.length; q++) {
        var j = +games[q]; if (j === i || done[j] || !s.footGames[j] || s.footGames[j].stage === 'wait') continue;
        var of = self.feet[s.players[j].id];
        if (of && dist(cf, of) < R && !self.recentlyPushed(carrierPid) && !self.recentlyPushed(s.players[j].id)) {
          done[i] = done[j] = 1;
          var roll = rng();
          if (roll < 0.55) self.dispatch({ type: 'footCross', pid: carrierPid, other: s.players[j].id, sys: true });
          else {
            self.dispatch({ type: roll < 0.85 ? 'footTangle' : 'footSpill', pid: carrierPid, other: s.players[j].id, sys: true });
            self.pushBack(carrierPid, i); self.pushBack(s.players[j].id, j);
          }
          return;
        }
      }
      // rakip ayağı taşa değerse taş düşer
      for (var o = 0; o < s.players.length; o++) {
        if (o % 2 === i % 2 || !(s.players[o].peekUntil > now)) continue;
        var ofp = self.feet[s.players[o].id];
        if (ofp && dist(cf, ofp) < R && !self.recentlyPushed(carrierPid)) { done[i] = 1; self.dispatch({ type: 'footBlock', pid: carrierPid, sys: true, by: s.players[o].id }); self.pushBack(carrierPid, i); return; }
      }
      // kedi
      if (dist(cf, c) < 0.13 && !self.recentlyPushed(carrierPid)) { done[i] = 1; self.dispatch({ type: 'footCat', pid: carrierPid, sys: true }); self.pushBack(carrierPid, i); return; }
      // eşiyle temas
      var pf = self.feet[partnerPid];
      // insan eş taşı kendisi kapar (ıstakasının yanında beliren ayaktan); otomatik takas yalnızca botlarda
      if (pf && dist(cf, pf) < R && self.auto[partnerPid]) {
        self.contact[i] = (self.contact[i] || 0) + 50;
        if (self.contact[i] >= 250) {
          done[i] = 1; self.contact[i] = 0;
          // bot eş taşı alır, biraz sonra ayağa karşılığını koyar
          self.dispatch({ type: 'footTake', pid: carrierPid, sys: true });
          var gp = g.partner;
          self.later(rand(1200, 2600, rng), function () { if (self.state && self.state.phase !== 'over') self.autoPut(gp); }, true);
          return;
        }
      } else self.contact[i] = 0;
      if (now > g.until) { done[i] = 1; self.dispatch({ type: 'footEnd', pid: carrierPid, sys: true }); }
      // bot taşıyan, insan eşi uzun süre almazsa ayağını çeker
      else if (self.auto[carrierPid] && now - g.at > 30000 && g.stage !== 'wait') { done[i] = 1; self.dispatch({ type: 'footBack', pid: carrierPid }); }
    });
    // yayın (10 Hz)
    if (!this._lastUnder || now - this._lastUnder > 100) {
      this._lastUnder = now;
      var st2 = this.state;
      this.stream({
        t: 'under', cat: { a: c.a, r: c.r },
        feet: st2.players.map(function (p, i) { var f = self.feet[p.id] || self.home(i); return { pid: p.id, a: f.a, r: f.r }; }),
        games: Object.keys(st2.footGames).map(function (k) { var g = st2.footGames[k]; return { pid: st2.players[+k].id, partner: st2.players[g.partner].id, stage: g.stage || 'carry', left: Math.max(0, g.until - now) }; }),
        peek: st2.players.filter(function (p) { return p.peekUntil > now; }).map(function (p) { return p.id; })
      });
    }
  };

  // ---------------- ortam döngüsü: bot hileleri, çay, yancılar ----------------
  OkeyHost.prototype.ambientLoop = function () {
    var self = this;
    this.later(rand(2500, 4500, this.rng), function () {
      var s = self.state, rng = self.rng;
      if (s && s.phase !== 'over' && s.rules.hile) {
        var now = self.now();
        s.players.forEach(function (p, i) {
          if (!self.auto[p.id]) return;
          if (now - (self.lastBotCheat || 0) < 16000) return;
          if (now > p.smokeReady && rng() < 0.03) {
            self.lastBotCheat = now;
            var r = self.dispatch({ type: 'smoke', pid: p.id });
            if (r.ok && rng() < 0.55) {
              var opp = s.players.filter(function (x, j) { return j !== i && (!s.rules.esli || j % 2 !== i % 2); });
              var target = rng() < 0.4 || !opp.length ? 'deck' : opp[Math.floor(rng() * opp.length)].id;
              var feintFirst = rng() < 0.3;
              var go = function () {
                self.botHandPath(i, target, false, function () {
                  var st = self.state; if (!st || st.phase === 'over') return;
                  var keep = {}; if (st.footGames[i]) keep[st.footGames[i].tile] = 1;
                  var worst = OB.chooseDiscard(st, i, keep);
                  self.dispatch({ type: 'steal', pid: p.id, tile: worst.id, from: target });
                });
              };
              self.later(rand(300, 900, rng), function () { if (feintFirst) self.botHandPath(i, null, true, go); else go(); }, true);
            }
          }
          if (s.rules.esli && rng() < 0.012 && p.hand.length > 2 && now > p.footReady && !s.footGames[i]) {
            self.lastBotCheat = now;
            var gift = OB.chooseDiscard(s, i, null);
            self.dispatch({ type: 'footStart', pid: p.id, tile: gift.id });
          }
        });
        // çay: bardaklar biterken botlar ocakçıyı çağırır
        if (rng() < 0.06 && now > s.teaReady) {
          var bots = s.players.filter(function (p) { return self.auto[p.id]; });
          if (bots.length) self.dispatch({ type: 'tea', pid: bots[Math.floor(rng() * bots.length)].id });
        }
        self.yanciReact('tick', null);
      }
      if (self.ambientOn) self.ambientLoop();
    }, true);
  };

  // ---------------- bot yancılar ----------------
  OkeyHost.prototype.whisper = function (y, text) {
    var now = Date.now();
    if (now - (y._lastW || 0) < 6000) return;
    y._lastW = now;
    this.stream({ t: 'whisper', to: y.patron, from: y.name, yid: y.id, text: text });
    this.stream({ t: 'fx', kind: 'whisper', yid: y.id, pid: y.patron });
  };

  OkeyHost.prototype.yanciReact = function (what, e) {
    var self = this, s = this.state, rng = this.rng;
    if (!s || !s.rules.hile) return;
    this.yancis.forEach(function (y) {
      if (!y.npc) return;
      var pi = self.idx(y.patron); if (pi < 0) return;
      var patron = s.players[pi];
      if (what === 'hand' && e && e.pid !== y.patron && e.r > 0.65 && angDiff(e.a, self.seatAngle(pi)) < 0.5 && !self.auto[y.patron]) {
        self.whisper(y, 'Dikkat! Dumanda bir el sana uzanıyor — Space ile ıstakanı koru!');
      }
      if (what === 'foot' && e && (self.idx(e.pid) % 2) !== (pi % 2) && !self.auto[y.patron]) {
        self.whisper(y, 'Masanın altında hışırtı var… E ile eğil, ayağını uzat!');
      }
      if (what === 'tick') {
        var now = Date.now();
        // tost ısmarla
        if (rng() < 0.035) self.stream({ t: 'fx', kind: 'tost', pid: y.patron, by: y.name, yid: y.id });
        // ispiyon: son 5 sn içinde hile yapan biri var mı? (Sabri tarafsız; Cevdet arada patronunu satar)
        var recent = s.cheats.filter(function (c) { return now - c.at < s.rules.cheatWindow - 800; });
        recent.forEach(function (c) {
          if (y._snitched && now - y._snitched < 9000) return;
          var own = c.pidx === pi;
          var prob = own ? 0.06 : (y.id === 'npc-y2' ? 0.3 : 0.12);
          if (rng() < prob) {
            y._snitched = now;
            self.dispatch({ type: 'accuse', pid: y.patron, target: s.players[c.pidx].id, yanci: y.name });
          }
        });
        if (!y._snitched || now - y._snitched > 20000) {
          if (rng() < 0.02 && !self.auto[y.patron]) self.whisper(y, ['Sağdakinin şüphe barı dolmuş, dikkat et.', 'Okeyi saklama abi, işle şunu!', 'Göstergen var mı bir bak.', 'Ocakçı geçerken sakın hile yapma!'][Math.floor(rng() * 4)]);
        }
      }
    });
  };

  // İnsan yancının (online) hamleleri
  OkeyHost.prototype.yanciAccuse = function (yid, target) {
    var y = this.yancis.filter(function (x) { return x.id === yid; })[0];
    if (!y || !this.state) return { ok: false, error: 'Yancı bulunamadı.' };
    var now = Date.now();
    if (now < (this.yanciReady[yid] || 0)) return { ok: false, error: 'Biraz bekle (' + Math.ceil((this.yanciReady[yid] - now) / 1000) + ' sn).' };
    this.yanciReady[yid] = now + 8000;
    return this.dispatch({ type: 'accuse', pid: y.patron, target: target, yanci: y.name });
  };

  OkeyHost.prototype.destroy = function () {
    this.clearTimers(); this.ambient.forEach(clearTimeout); this.ambient = []; this.ambientOn = false;
    if (this.tick) clearInterval(this.tick); this.tick = null;
    this.onUpdate = function () {}; this.onStream = function () {};
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = OkeyHost;
  root.KH = root.KH || {};
  root.KH.OkeyHost = OkeyHost;
})(typeof window !== 'undefined' ? window : globalThis);
