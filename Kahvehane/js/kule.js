/* Kahvehane — Kule (Jenga benzeri) kural motoru.
   Fizik burada yok: bloğu çeken oyuncunun (ya da botu yöneten oda sahibinin) tarayıcısı fiziği çalıştırır,
   sonucu 'placed' / 'collapse' hamlesiyle bildirir. Motor sıra, kartlar, etkiler ve puanı yönetir. */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};

  var CARDS = {
    cay:    { name: 'Çay Molası', ico: '☕', desc: 'Pas: bu tur blok çekmezsin.', target: false, count: 4 },
    ters:   { name: 'Ters Köşe', ico: '🔄', desc: 'Sıranın yönü değişir.', target: false, count: 4 },
    titrek: { name: 'Parkinsonlu Eller', ico: '🫨', desc: 'Seçtiğin oyuncunun eli bir sonraki turunda zangır zangır titrer.', target: true, count: 4 },
    bidaha: { name: "Bi' Tane Daha!", ico: '➕', desc: 'Seçtiğin oyuncu turunda bir blok fazla çeker (üst üste biner).', target: true, count: 5 },
    yumruk: { name: 'Masaya Yumruk', ico: '👊', desc: 'Masaya vurursun, kule sallanır. Ayakta kalırsa bu tur blok çekmezsin, kule sonrakine sallantılı kalır. Yıkılırsa suç senin!', target: false, count: 4 },
    duman:  { name: 'Fokur Fokur', ico: '💨', desc: 'Seçtiğin oyuncunun turunda kulenin etrafı nargile dumanıyla kaplanır.', target: true, count: 4 },
    tekel:  { name: 'Bir Elin Cebinde', ico: '🫳', desc: 'Seçtiğin oyuncu turunda blokları sadece itebilir, çekemez.', target: true, count: 4 },
    iade:   { name: 'Aynen İade', ico: '↩️', desc: 'Sana atılan kartı sahibine geri yollar (kart sana atılınca kullanılır).', target: false, count: 4, reaction: true }
  };
  var TYPES = {
    klasik: { name: 'Klasik', desc: 'Kuleyi deviren kaybeder, el biter.' },
    eleme:  { name: 'Eleme', desc: 'Deviren elenir, kule yeniden kurulur; son kalan kazanır.' },
    puanli: { name: 'Puanlı', desc: 'Her başarılı çekiş puan getirir (alt katlar daha değerli); deviren −10 ve el biter. Birkaç el oynanır.' }
  };
  var DEFAULT_RULES = { tur: 'klasik', kat: 15, turnSeconds: 45, rounds: 3, kart: true, startCards: 3, maxCards: 5, reflectMs: 6000 };

  function shuffle(a, rng) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function makeDeck(rng) {
    var d = [], id = 1;
    Object.keys(CARDS).forEach(function (k) { for (var i = 0; i < CARDS[k].count; i++) d.push({ id: id++, k: k }); });
    return shuffle(d, rng);
  }

  function createGame(o) {
    var rng = o.rng || Math.random;
    var R = Object.assign({}, DEFAULT_RULES, o.rules || {});
    var st = {
      kind: 'kule', rules: R, rng: rng, seq: 0,
      players: o.players.map(function (p) { return { id: p.id, name: p.name, avatar: p.avatar, isBot: !!p.isBot, connected: true, hand: [], score: 0, wins: 0, out: false, pend: {} }; }),
      round: 0, turn: 0, dir: 1, phase: 'idle', deck: [], discard: [], cur: {}, pulls: 1, pullsDone: 0, skip: 0,
      towerId: 0, seed: 1, snap: null, levels: R.kat, reflect: null, results: null, turnAt: 0
    };
    return st;
  }

  function idxOf(st, pid) { for (var i = 0; i < st.players.length; i++) if (st.players[i].id === pid) return i; return -1; }
  function alive(st) { return st.players.filter(function (p) { return !p.out; }); }
  function nextIdx(st, from, steps) {
    var n = st.players.length, i = from;
    for (var s = 0; s < (steps || 1); s++) {
      var guard = 0;
      do { i = ((i + st.dir) % n + n) % n; guard++; } while (st.players[i].out && guard <= n);
    }
    return i;
  }
  function draw(st, p, k) {
    var got = [];
    for (var i = 0; i < k && p.hand.length < st.rules.maxCards; i++) {
      if (!st.deck.length) { st.deck = shuffle(st.discard, st.rng); st.discard = []; }
      if (!st.deck.length) break;
      var c = st.deck.pop(); p.hand.push(c); got.push(c);
    }
    return got;
  }

  // yeni el (kule yeniden kurulur)
  function startRound(st, now, events) {
    st.round++;
    st.towerId++;
    st.seed = Math.floor(st.rng() * 1e9);
    st.snap = null;
    st.levels = st.rules.kat;
    st.dir = 1;
    st.results = null;
    if (st.rules.tur !== 'eleme' || st.round === 1) st.players.forEach(function (p) { p.out = false; });
    st.deck = st.rules.kart ? makeDeck(st.rng) : [];
    st.discard = [];
    st.players.forEach(function (p) { p.hand = []; p.pend = {}; if (st.rules.kart) draw(st, p, st.rules.startCards); });
    if (st.round === 1) st.turn = Math.floor(st.rng() * st.players.length);
    if (st.players[st.turn].out) st.turn = nextIdx(st, st.turn);
    events.push({ t: 'round', round: st.round, towerId: st.towerId, seed: st.seed, levels: st.levels });
    beginTurn(st, now, events);
  }
  // eleme: yalnızca kule yeniden kurulur
  function rebuild(st, now, events) {
    st.towerId++; st.seed = Math.floor(st.rng() * 1e9); st.snap = null; st.levels = st.rules.kat;
    events.push({ t: 'rebuild', towerId: st.towerId, seed: st.seed, levels: st.levels });
  }
  function beginTurn(st, now, events) {
    var p = st.players[st.turn];
    st.punchPending = null; st.busy = false;
    st.cur = p.pend || {}; p.pend = {};
    st.pulls = 1 + (st.cur.plus || 0);
    st.pullsDone = 0;
    st.phase = 'play';
    st.turnAt = now;
    events.push({ t: 'turn', pid: p.id, pulls: st.pulls, cur: publicCur(st.cur) });
  }
  function publicCur(c) { return { titrek: !!c.titrek, duman: !!c.duman, tekel: !!c.tekel, plus: c.plus || 0 }; }
  function endTurn(st, now, events, opts) {
    opts = opts || {};
    var p = st.players[st.turn];
    if (!opts.noCard && st.rules.kart) { var got = draw(st, p, 1); if (got.length) events.push({ t: 'cardDraw', pid: p.id, only: p.id, cards: got }); }
    var steps = 1 + st.skip; st.skip = 0;
    if (steps > 1) events.push({ t: 'skipped', pid: st.players[nextIdx(st, st.turn)].id });
    st.turn = nextIdx(st, st.turn, steps);
    beginTurn(st, now, events);
  }
  function applyEffect(st, card, toIdx, fromIdx, events) {
    var p = st.players[toIdx], pe = p.pend;
    if (card === 'titrek') pe.titrek = true;
    if (card === 'duman') pe.duman = true;
    if (card === 'tekel') pe.tekel = true;
    if (card === 'bidaha') pe.plus = (pe.plus || 0) + 1;
    events.push({ t: 'effect', card: card, pid: p.id, from: st.players[fromIdx].id });
  }

  function apply(st, a) {
    var now = a.now || Date.now(), events = [], err = null;
    var pidx = idxOf(st, a.pid), p = st.players[pidx];
    if (pidx < 0 && !a.sys) return { ok: false, error: 'Oyuncu bulunamadı.', events: [] };
    var R = st.rules;
    switch (a.type) {
      case 'start': {
        if (!a.sys) { err = 'Geçersiz.'; break; }
        startRound(st, now, events);
        break;
      }
      case 'play': {
        if (st.phase !== 'play') { err = 'Şimdi kart oynanmaz.'; break; }
        if (pidx !== st.turn) { err = 'Sıra sende değil.'; break; }
        var ci = -1; p.hand.forEach(function (c, i) { if (c.id === a.card) ci = i; });
        if (ci < 0) { err = 'Kart elinde değil.'; break; }
        var card = p.hand[ci], def = CARDS[card.k];
        if (def.reaction) { err = 'Bu kart yalnızca sana kart atıldığında kullanılır.'; break; }
        if (st.busy && card.k !== 'cay') { err = 'Blok elindeyken kart oynanmaz.'; break; }
        var ti = -1;
        if (def.target) {
          ti = idxOf(st, a.target);
          if (ti < 0 || ti === pidx || st.players[ti].out) { err = 'Kime atacağını seç.'; break; }
        }
        p.hand.splice(ci, 1); st.discard.push(card);
        events.push({ t: 'play', pid: p.id, card: card.k, cardId: card.id, target: ti >= 0 ? st.players[ti].id : null });
        if (card.k === 'cay') {
          events.push({ t: 'pass', pid: p.id });
          endTurn(st, now, events, { noCard: true });
        } else if (card.k === 'ters') {
          st.dir = -st.dir;
          events.push({ t: 'dir', dir: st.dir });
        } else if (card.k === 'yumruk') {
          st.punchPending = pidx; st.busy = true;
          events.push({ t: 'punch', pid: p.id, strength: 1 });
        } else if (def.target) {
          var tp = st.players[ti];
          var hasIade = tp.hand.some(function (c) { return c.k === 'iade'; });
          if (hasIade) {
            st.reflect = { card: card.k, from: pidx, to: ti, until: now + R.reflectMs };
            st.phase = 'reflect';
            events.push({ t: 'reflectAsk', pid: tp.id, from: p.id, card: card.k, ms: R.reflectMs });
          } else applyEffect(st, card.k, ti, pidx, events);
        }
        break;
      }
      case 'reflect': case 'accept': {
        var rf = st.reflect;
        if (st.phase !== 'reflect' || !rf) { err = 'Bekleyen kart yok.'; break; }
        if (pidx !== rf.to && !a.sys) { err = 'Sana atılmadı.'; break; }
        st.reflect = null; st.phase = 'play';
        if (a.type === 'reflect') {
          var tp2 = st.players[rf.to], ii = -1;
          tp2.hand.forEach(function (c, i) { if (c.k === 'iade' && ii < 0) ii = i; });
          if (ii >= 0) {
            st.discard.push(tp2.hand.splice(ii, 1)[0]);
            events.push({ t: 'reflected', pid: tp2.id, to: st.players[rf.from].id, card: rf.card });
            applyEffect(st, rf.card, rf.from, rf.to, events);
            break;
          }
        }
        applyEffect(st, rf.card, rf.to, rf.from, events);
        break;
      }
      case 'punchOk': {   // yumruktan sonra kule ayakta kaldı: oynayan bu tur çekmez
        if (st.phase !== 'play' || pidx !== st.turn || st.punchPending !== pidx) { err = 'Geçersiz.'; break; }
        st.punchPending = null; st.busy = false;
        if (a.snap) st.snap = a.snap;
        events.push({ t: 'punchPass', pid: p.id });
        endTurn(st, now, events, { noCard: true });
        break;
      }
      case 'grab': {      // blok seçildi / bırakıldı (yalnızca kart oynanmasını kilitlemek için)
        if (pidx !== st.turn || st.phase !== 'play') { err = 'Sıra sende değil.'; break; }
        st.busy = !!a.on;
        break;
      }
      case 'placed': {
        if (st.phase !== 'play' || pidx !== st.turn) { err = 'Sıra sende değil.'; break; }
        st.busy = false;
        if (a.snap) st.snap = a.snap;
        if (a.levels) st.levels = a.levels;
        var pts = 0;
        if (R.tur === 'puanli') {
          var lv = Math.max(0, a.level || 0);
          pts = 1 + (lv < R.kat / 3 ? 2 : lv < R.kat * 2 / 3 ? 1 : 0) + (a.mid ? 1 : 0) + (st.cur.titrek ? 1 : 0);
          p.score += pts;
        }
        st.pullsDone++;
        events.push({ t: 'placed', pid: p.id, pts: pts, left: st.pulls - st.pullsDone, levels: st.levels });
        if (st.pullsDone >= st.pulls) endTurn(st, now, events);
        break;
      }
      case 'collapse': {
        // kule yıkıldı: a.pid yıkan (yumruk dahil)
        if (st.phase === 'over' || st.phase === 'roundOver') { err = 'El zaten bitti.'; break; }
        st.busy = false; st.reflect = null;
        if (a.snap) st.snap = a.snap;
        events.push({ t: 'collapse', pid: p.id, punch: !!a.punch });
        if (R.tur === 'eleme') {
          p.out = true;
          events.push({ t: 'out', pid: p.id });
          var left = alive(st);
          if (left.length <= 1) {
            if (left[0]) left[0].wins++;
            st.phase = 'over';
            st.results = { winner: left[0] ? left[0].id : null, loser: p.id, type: 'eleme', order: st.players.map(function (x) { return { pid: x.id, out: x.out, wins: x.wins }; }) };
            events.push({ t: 'roundEnd', results: st.results });
          } else {
            rebuild(st, now, events);
            if (st.turn === pidx) { st.turn = nextIdx(st, pidx); }
            beginTurn(st, now, events);
          }
        } else if (R.tur === 'puanli') {
          p.score -= 10;
          var last = st.round >= R.rounds;
          st.phase = last ? 'over' : 'roundOver';
          var rank = st.players.slice().sort(function (x, y) { return y.score - x.score; });
          if (last) rank[0].wins++;
          st.results = { loser: p.id, type: 'puanli', round: st.round, rounds: R.rounds, final: last, winner: last ? rank[0].id : null, scores: st.players.map(function (x) { return { pid: x.id, score: x.score }; }) };
          events.push({ t: 'roundEnd', results: st.results });
        } else {
          st.players.forEach(function (x) { if (x !== p) x.wins++; });
          st.phase = 'over';
          st.results = { loser: p.id, type: 'klasik', wins: st.players.map(function (x) { return { pid: x.id, wins: x.wins }; }) };
          events.push({ t: 'roundEnd', results: st.results });
        }
        break;
      }
      case 'timeout': {
        if (!a.sys || st.phase !== 'play') { err = 'Geçersiz.'; break; }
        var cp = st.players[st.turn];
        st.busy = false;
        if (R.tur === 'puanli') cp.score -= 2;
        events.push({ t: 'timeout', pid: cp.id });
        endTurn(st, now, events, { noCard: true });
        break;
      }
      case 'next': {      // yeni el (oda sahibi)
        if (!a.sys) { err = 'Geçersiz.'; break; }
        if (st.phase === 'over' && R.tur === 'puanli') { st.round = 0; st.players.forEach(function (x) { x.score = 0; }); }
        if (st.phase === 'over' && R.tur === 'eleme') { st.round = 0; }
        startRound(st, now, events);
        break;
      }
      default: err = 'Bilinmeyen hamle.';
    }
    if (err) return { ok: false, error: err, events: [] };
    st.seq++;
    return { ok: true, events: events };
  }

  function viewFor(st, pid, now) {
    now = now || Date.now();
    var me = idxOf(st, pid);
    var mp = st.players[me];
    return {
      kind: 'kule', seq: st.seq, me: me, rules: st.rules, round: st.round, turn: st.turn, dir: st.dir, phase: st.phase,
      players: st.players.map(function (p, i) {
        return { id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, connected: p.connected, cards: p.hand.length, score: p.score, wins: p.wins, out: p.out,
          pend: { titrek: !!p.pend.titrek, duman: !!p.pend.duman, tekel: !!p.pend.tekel, plus: p.pend.plus || 0 } };
      }),
      hand: mp ? mp.hand.slice() : [],
      cur: publicCur(st.cur), pulls: st.pulls, pullsDone: st.pullsDone, busy: !!st.busy,
      towerId: st.towerId, seed: st.seed, levels: st.levels, snap: st.snap,
      reflect: st.reflect ? { card: st.reflect.card, from: st.players[st.reflect.from].id, to: st.players[st.reflect.to].id, left: Math.max(0, st.reflect.until - now) } : null,
      timeLeft: st.phase === 'play' ? Math.max(0, st.turnAt + st.rules.turnSeconds * 1000 - now) : 0,
      results: st.results, deckCount: st.deck.length
    };
  }
  function eventsFor(events, pid) { return events.filter(function (e) { return !e.only || e.only === pid; }); }

  var api = { CARDS: CARDS, TYPES: TYPES, DEFAULT_RULES: DEFAULT_RULES, createGame: createGame, apply: apply, viewFor: viewFor, eventsFor: eventsFor, idxOf: idxOf, nextIdx: nextIdx };
  KH.Kule = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
