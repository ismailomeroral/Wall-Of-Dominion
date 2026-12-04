/* Kahvehane — kural motoru (saf JS, DOM yok). Tarayıcıda window.KH.Engine, Node'da module.exports */
(function (root) {
  'use strict';

  var COLORS = ['r', 'b', 'g', 'y'];
  var COLOR_INFO = {
    r: { name: 'Nar', hex: '#d64236', dark: '#8f2018', light: '#f08a7f' },
    b: { name: 'Nazar', hex: '#2a68d0', dark: '#163d85', light: '#7fa9f0' },
    g: { name: 'Fıstık', hex: '#3f9a45', dark: '#1f5c26', light: '#8fd08f' },
    y: { name: 'Safran', hex: '#e9a422', dark: '#9a6508', light: '#f7d27a' },
    w: { name: 'Joker', hex: '#2b2140', dark: '#120c1f', light: '#6d5a99' }
  };
  var VALUE_NAMES = { skip: 'Pas', rev: 'Ters', '+2': '+2', wild: 'Renk', '+4': '+4' };
  var DEFAULT_RULES = { seri: true, hedef: true, blof: true, vur: true, handSize: 7, turnSeconds: 40 };

  function isNum(v) { return /^[0-9]$/.test(v); }
  function isWild(card) { return card.c === 'w'; }
  function isPenalty(card) { return card.v === '+2' || card.v === '+4'; }

  function buildDeck() {
    var d = [], id = 0, i, n, k;
    for (i = 0; i < COLORS.length; i++) {
      var c = COLORS[i];
      d.push({ id: id++, c: c, v: '0' });
      for (n = 1; n <= 9; n++) for (k = 0; k < 2; k++) d.push({ id: id++, c: c, v: String(n) });
      ['skip', 'rev', '+2'].forEach(function (v) { d.push({ id: id++, c: c, v: v }); d.push({ id: id++, c: c, v: v }); });
    }
    for (k = 0; k < 4; k++) { d.push({ id: id++, c: 'w', v: 'wild' }); d.push({ id: id++, c: 'w', v: '+4' }); }
    return d;
  }

  function shuffle(a, rng) {
    rng = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function cardPoints(card) {
    if (isNum(card.v)) return Number(card.v);
    if (isWild(card)) return 50;
    return 20;
  }

  function cardLabel(card) {
    var col = COLOR_INFO[card.c] ? COLOR_INFO[card.c].name : '';
    var val = isNum(card.v) ? card.v : VALUE_NAMES[card.v];
    return card.c === 'w' ? (card.v === '+4' ? 'Joker +4' : 'Renk Jokeri') : (col + ' ' + val);
  }

  function top(state) { return state.discard[state.discard.length - 1]; }

  function nextIdx(state, from, steps) {
    var n = state.players.length;
    steps = steps == null ? 1 : steps;
    return (((from + state.dir * steps) % n) + n) % n;
  }

  function idxOf(state, pid) {
    for (var i = 0; i < state.players.length; i++) if (state.players[i].id === pid) return i;
    return -1;
  }

  function refill(state) {
    if (state.draw.length > 0) return true;
    if (state.discard.length <= 1) return false;
    var t = state.discard.pop();
    state.draw = shuffle(state.discard, state.rng);
    state.discard = [t];
    return true;
  }

  function drawCards(state, pidx, n) {
    var got = [];
    for (var i = 0; i < n; i++) {
      if (!refill(state)) break;
      var c = state.draw.pop();
      state.players[pidx].hand.push(c);
      got.push(c);
    }
    if (state.players[pidx].hand.length > 2) state.players[pidx].called = false;
    return got;
  }

  function createGame(opts) {
    var rng = opts.rng || Math.random;
    var rules = Object.assign({}, DEFAULT_RULES, opts.rules || {});
    var state = {
      players: opts.players.map(function (p) {
        return { id: p.id, name: p.name, avatar: p.avatar || null, isBot: !!p.isBot, hand: [], called: false, score: p.score || 0 };
      }),
      draw: shuffle(buildDeck(), rng),
      discard: [],
      color: null,
      turn: 0,
      dir: 1,
      phase: 'play',
      pending: null,
      challenge: null,
      drew: false,
      vulnerable: null,
      winner: null,
      lastPoints: 0,
      rules: rules,
      round: opts.round || 1,
      seq: 0,
      rng: rng
    };
    Object.defineProperty(state, 'rng', { value: rng, enumerable: false, writable: true });
    for (var r = 0; r < rules.handSize; r++) {
      for (var p = 0; p < state.players.length; p++) state.players[p].hand.push(state.draw.pop());
    }
    // açılış kartı sayı olmalı
    var first;
    for (var guard = 0; guard < 200; guard++) {
      first = state.draw.pop();
      if (isNum(first.v)) break;
      state.draw.unshift(first);
    }
    state.discard.push(first);
    state.color = first.c;
    state.turn = opts.startIndex != null ? opts.startIndex : Math.floor(rng() * state.players.length);
    return state;
  }

  function firstPlayable(state, card) {
    if (isWild(card)) return true;
    var t = top(state);
    return card.c === state.color || card.v === t.v;
  }

  function validSequence(state, cards) {
    if (cards.length <= 1) return null;
    if (!state.rules.seri) return 'Seri kuralı kapalı: tek kart atabilirsin.';
    var v0 = cards[0].v, allSame = true, i;
    for (i = 1; i < cards.length; i++) if (cards[i].v !== v0) allSame = false;
    if (allSame) return null;
    var c0 = cards[0].c;
    for (i = 0; i < cards.length; i++) {
      if (!isNum(cards[i].v) || cards[i].c !== c0) return 'Seri: aynı sayılar (7-7-7) ya da aynı renkte ardışık sayılar (4-5-6) olmalı.';
    }
    var step = Number(cards[1].v) - Number(cards[0].v);
    if (step !== 1 && step !== -1) return 'Seri: ardışık sayılar 1\'er artmalı ya da azalmalı.';
    for (i = 1; i < cards.length; i++) {
      if (Number(cards[i].v) - Number(cards[i - 1].v) !== step) return 'Seri: ardışık sayılar 1\'er artmalı ya da azalmalı.';
    }
    return null;
  }

  // UI ve botlar için: bu kartlar şu an atılabilir mi?
  function checkPlay(state, pidx, ids) {
    var p = state.players[pidx];
    if (!p) return { ok: false, error: 'Oyuncu yok.' };
    if (!ids || !ids.length) return { ok: false, error: 'Kart seç.' };
    var cards = [], i;
    for (i = 0; i < ids.length; i++) {
      var c = null;
      for (var j = 0; j < p.hand.length; j++) if (p.hand[j].id === ids[i]) c = p.hand[j];
      if (!c) return { ok: false, error: 'Kart elinde değil.' };
      if (cards.indexOf(c) >= 0) return { ok: false, error: 'Aynı kart iki kez seçildi.' };
      cards.push(c);
    }
    var seqErr = validSequence(state, cards);
    if (seqErr) return { ok: false, error: seqErr };
    var last = cards[cards.length - 1];
    if (state.phase === 'penalty') {
      if (!state.pending || state.pending.target !== pidx) return { ok: false, error: 'Şu an senin hamlen değil.' };
      for (i = 0; i < cards.length; i++) {
        var cv = cards[i].v;
        if (!(cv === '+4' || (cv === '+2' && state.pending.kind === '+2'))) {
          return { ok: false, error: state.pending.kind === '+4' ? '+4 cezası yalnızca +4 ile sektirilir.' : 'Cezayı yalnızca +2 ya da +4 ile sektirebilirsin.' };
        }
      }
      return { ok: true, cards: cards, needsColor: isWild(last), needsTarget: !!state.rules.hedef, deflect: true };
    }
    if (state.phase !== 'play') return { ok: false, error: 'Şu an kart atılamaz.' };
    if (state.turn !== pidx) return { ok: false, error: 'Sıra sende değil.' };
    if (!firstPlayable(state, cards[0])) return { ok: false, error: 'İlk kart yerdeki renge ya da sayıya uymalı.' };
    return { ok: true, cards: cards, needsColor: isWild(last), needsTarget: isPenalty(last) && !!state.rules.hedef };
  }

  function removeFromHand(p, cards) {
    p.hand = p.hand.filter(function (h) { return cards.indexOf(h) < 0; });
  }

  function finish(state, pidx, events) {
    state.phase = 'over';
    state.winner = pidx;
    state.pending = null;
    state.challenge = null;
    state.vulnerable = null;
    var pts = 0;
    state.players.forEach(function (pl, i) {
      if (i !== pidx) pl.hand.forEach(function (c) { pts += cardPoints(c); });
    });
    state.players[pidx].score += pts;
    state.lastPoints = pts;
    events.push({ t: 'win', pid: state.players[pidx].id, points: pts });
  }

  function afterHandChange(state, pidx, events) {
    var p = state.players[pidx];
    if (p.hand.length === 0) { finish(state, pidx, events); return true; }
    if (p.hand.length === 1 && state.rules.vur && !p.called) state.vulnerable = pidx;
    return false;
  }

  function validTarget(state, pidx, t) {
    return typeof t === 'number' && t >= 0 && t < state.players.length && t !== pidx;
  }

  function apply(state, action) {
    var events = [];
    if (!action || !action.type) return { ok: false, error: 'Geçersiz hamle.', events: events };
    if (state.phase === 'over') return { ok: false, error: 'El bitti.', events: events };
    var pidx = action.pid != null ? idxOf(state, action.pid) : -1;
    var sys = action.type === 'resolveChallenge';
    if (!sys && pidx < 0) return { ok: false, error: 'Oyuncu bulunamadı.', events: events };
    var p = state.players[pidx];
    var targetIdx = action.target != null ? idxOf(state, action.target) : null;

    // "Masaya vur" penceresi: başka biri oyunu ilerletince kapanır
    if (state.vulnerable != null && pidx !== state.vulnerable &&
        ['play', 'draw', 'pass', 'accept', 'bluff'].indexOf(action.type) >= 0) {
      state.vulnerable = null;
    }

    var res;
    switch (action.type) {
      case 'play': res = doPlay(state, pidx, action, targetIdx, events); break;
      case 'draw':
        if (state.phase !== 'play' || state.turn !== pidx) { res = 'Sıra sende değil.'; break; }
        if (state.drew) { res = 'Bu tur zaten kart çektin.'; break; }
        var got = drawCards(state, pidx, 1);
        state.drew = true;
        events.push({ t: 'draw', pid: p.id, n: got.length, cards: got, reason: 'turn' });
        break;
      case 'pass':
        if (state.phase !== 'play' || state.turn !== pidx) { res = 'Sıra sende değil.'; break; }
        if (!state.drew) { res = 'Pas geçmeden önce kart çekmelisin.'; break; }
        state.drew = false;
        state.turn = nextIdx(state, pidx);
        events.push({ t: 'pass', pid: p.id });
        break;
      case 'accept':
        if (state.phase !== 'penalty' || state.pending.target !== pidx) { res = 'Kabul edilecek ceza yok.'; break; }
        var pen = state.pending;
        var g2 = drawCards(state, pidx, pen.amount);
        events.push({ t: 'draw', pid: p.id, n: g2.length, cards: g2, reason: 'penalty', amount: pen.amount });
        state.phase = 'play';
        state.pending = null;
        state.drew = false;
        if (state.rules.hedef) {
          var t = nextIdx(state, pen.origin);
          if (t === pidx) t = nextIdx(state, t);
          state.turn = t;
        } else {
          state.turn = nextIdx(state, pidx);
        }
        break;
      case 'bluff': res = doBluff(state, pidx, action, events); break;
      case 'challenge':
        if (state.phase !== 'challenge' || !state.challenge) { res = 'İtiraz edilecek kart yok.'; break; }
        if (state.challenge.pid === pidx) { res = 'Kendine itiraz edemezsin.'; break; }
        resolveChallenge(state, pidx, events);
        break;
      case 'resolveChallenge':
        if (state.phase !== 'challenge' || !state.challenge) { res = 'İtiraz yok.'; break; }
        resolveChallenge(state, null, events);
        break;
      case 'knock':
        if (!state.rules.vur) { res = 'Masaya vur kuralı kapalı.'; break; }
        if (p.hand.length > 2) { res = 'Masaya vurmak için en fazla 2 kartın olmalı.'; break; }
        if (p.called) { res = 'Zaten vurdun.'; break; }
        p.called = true;
        if (state.vulnerable === pidx) state.vulnerable = null;
        events.push({ t: 'knock', pid: p.id });
        break;
      case 'catch':
        if (!state.rules.vur || state.vulnerable == null) { res = 'Yakalanacak kimse yok.'; break; }
        if (targetIdx !== state.vulnerable || pidx === state.vulnerable) { res = 'Yakalanacak kimse yok.'; break; }
        var vp = state.players[state.vulnerable];
        var g3 = drawCards(state, state.vulnerable, 2);
        vp.called = false;
        events.push({ t: 'caught', pid: vp.id, by: p.id });
        events.push({ t: 'draw', pid: vp.id, n: g3.length, cards: g3, reason: 'caught' });
        state.vulnerable = null;
        break;
      default: res = 'Bilinmeyen hamle.';
    }
    if (res) return { ok: false, error: res, events: [] };
    state.seq++;
    return { ok: true, events: events };
  }

  function doPlay(state, pidx, action, targetIdx, events) {
    var chk = checkPlay(state, pidx, action.cards);
    if (!chk.ok) return chk.error;
    var p = state.players[pidx];
    var cards = chk.cards;
    var last = cards[cards.length - 1];
    var color = last.c;
    if (isWild(last)) {
      if (COLORS.indexOf(action.color) < 0) return 'Renk seçmelisin.';
      color = action.color;
    }
    var tgt = null;
    if (isPenalty(last)) {
      if (state.rules.hedef) {
        if (!validTarget(state, pidx, targetIdx)) return 'Cezayı atacağın oyuncuyu seç.';
        tgt = targetIdx;
      } else {
        tgt = nextIdx(state, pidx);
      }
    }
    removeFromHand(p, cards);
    cards.forEach(function (c) { state.discard.push(c); });
    state.color = color;
    state.drew = false;
    var k = cards.length;
    var ev = { t: 'play', pid: p.id, cards: cards.slice(), color: color };

    if (state.phase === 'penalty') {
      var add = 0, has4 = false;
      cards.forEach(function (c) { add += c.v === '+4' ? 4 : 2; if (c.v === '+4') has4 = true; });
      state.pending.amount += add;
      if (has4) state.pending.kind = '+4';
      state.pending.from = pidx;
      if (!state.rules.hedef) state.pending.origin = pidx;
      state.pending.target = tgt;
      ev.deflect = true;
      ev.target = state.players[tgt].id;
      ev.amount = state.pending.amount;
      events.push(ev);
      afterHandChange(state, pidx, events);
      return null;
    }

    if (isPenalty(last)) {
      var amt = k * (last.v === '+4' ? 4 : 2);
      state.phase = 'penalty';
      state.pending = { amount: amt, kind: last.v, target: tgt, origin: pidx, from: pidx };
      ev.target = state.players[tgt].id;
      ev.amount = amt;
      events.push(ev);
      afterHandChange(state, pidx, events);
      return null;
    }

    events.push(ev);
    if (afterHandChange(state, pidx, events)) return null;
    var n = state.players.length;
    if (last.v === 'skip') {
      state.turn = nextIdx(state, pidx, 1 + k);
      events.push({ t: 'skip', pid: p.id, count: k });
    } else if (last.v === 'rev') {
      if (k % 2 === 1) state.dir *= -1;
      if (n === 2) state.turn = nextIdx(state, pidx, 1 + k);
      else state.turn = nextIdx(state, pidx, 1);
      events.push({ t: 'reverse', pid: p.id, dir: state.dir });
    } else {
      state.turn = nextIdx(state, pidx, 1);
    }
    return null;
  }

  function doBluff(state, pidx, action, events) {
    if (!state.rules.blof) return 'Blöf kuralı kapalı.';
    if (state.phase !== 'play' || state.turn !== pidx) return 'Sıra sende değil.';
    var p = state.players[pidx];
    var card = null;
    for (var i = 0; i < p.hand.length; i++) if (p.hand[i].id === action.card) card = p.hand[i];
    if (!card) return 'Kart elinde değil.';
    if (!isNum(card.v)) return 'Kapalı yalnızca sayı kartı atılabilir.';
    removeFromHand(p, [card]);
    state.challenge = { pid: pidx, card: card, legit: firstPlayable(state, card) };
    state.phase = 'challenge';
    state.drew = false;
    events.push({ t: 'bluff', pid: p.id, card: card, priv: true });
    return null;
  }

  function resolveChallenge(state, challengerIdx, events) {
    var ch = state.challenge;
    var b = state.players[ch.pid];
    state.challenge = null;
    state.phase = 'play';
    var ev = { t: 'reveal', pid: b.id, card: ch.card, legit: ch.legit, by: challengerIdx != null ? state.players[challengerIdx].id : null };
    if (challengerIdx != null && !ch.legit) {
      b.hand.push(ch.card);
      ev.result = 'caught';
      events.push(ev);
      var g = drawCards(state, ch.pid, 2);
      events.push({ t: 'draw', pid: b.id, n: g.length, cards: g, reason: 'bluff' });
      b.called = b.hand.length <= 2 ? b.called : false;
      state.turn = nextIdx(state, ch.pid);
      return;
    }
    state.discard.push(ch.card);
    state.color = ch.card.c;
    if (challengerIdx != null) {
      ev.result = 'wrong';
      events.push(ev);
      var g2 = drawCards(state, challengerIdx, 2);
      events.push({ t: 'draw', pid: state.players[challengerIdx].id, n: g2.length, cards: g2, reason: 'wrongChallenge' });
    } else {
      ev.result = ch.legit ? 'clean' : 'fooled';
      events.push(ev);
    }
    if (afterHandChange(state, ch.pid, events)) return;
    state.turn = nextIdx(state, ch.pid);
  }

  // Oyuncuya özel görünüm (gizli bilgiler çıkarılır)
  function viewFor(state, pidx) {
    return {
      seq: state.seq,
      me: pidx,
      round: state.round,
      players: state.players.map(function (p) {
        return { id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, count: p.hand.length, called: p.called, score: p.score, connected: p.connected !== false };
      }),
      hand: pidx >= 0 && state.players[pidx] ? state.players[pidx].hand.slice() : [],
      pile: state.discard.slice(-10),
      color: state.color,
      turn: state.turn,
      dir: state.dir,
      phase: state.phase,
      pending: state.pending ? Object.assign({}, state.pending) : null,
      challenge: state.challenge ? { pid: state.challenge.pid } : null,
      vulnerable: state.vulnerable,
      drew: state.drew,
      winner: state.winner,
      lastPoints: state.lastPoints,
      rules: Object.assign({}, state.rules),
      drawCount: state.draw.length
    };
  }

  // Olayları alıcıya göre süzer (başkalarının çektiği kartlar gizli)
  function eventsFor(events, pid) {
    return events.map(function (e) {
      if (e.t === 'draw' && e.pid !== pid) {
        var c = Object.assign({}, e); delete c.cards; return c;
      }
      if (e.t === 'bluff' && e.pid !== pid) {
        var b = Object.assign({}, e); delete b.card; return b;
      }
      return e;
    });
  }

  function playableIds(state, pidx) {
    var p = state.players[pidx];
    return p.hand.filter(function (c) { return checkPlay(state, pidx, [c.id]).ok; }).map(function (c) { return c.id; });
  }

  var Engine = {
    COLORS: COLORS, COLOR_INFO: COLOR_INFO, VALUE_NAMES: VALUE_NAMES, DEFAULT_RULES: DEFAULT_RULES,
    buildDeck: buildDeck, shuffle: shuffle, createGame: createGame, apply: apply, checkPlay: checkPlay,
    viewFor: viewFor, eventsFor: eventsFor, playableIds: playableIds, nextIdx: nextIdx, idxOf: idxOf,
    isNum: isNum, isWild: isWild, isPenalty: isPenalty, cardPoints: cardPoints, cardLabel: cardLabel,
    firstPlayable: firstPlayable, top: top, validSequence: validSequence
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  root.KH = root.KH || {};
  root.KH.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
