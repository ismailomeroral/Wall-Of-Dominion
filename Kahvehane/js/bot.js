/* Kahvehane — yapay zeka oyuncular */
(function (root) {
  'use strict';
  var E = root.KH && root.KH.Engine ? root.KH.Engine : (typeof require !== 'undefined' ? require('./engine.js') : null);

  function pick(arr, rng) { return arr[Math.floor((rng || Math.random)() * arr.length)]; }

  function bestColor(hand, rng) {
    var cnt = { r: 0, b: 0, g: 0, y: 0 };
    hand.forEach(function (c) { if (cnt[c.c] != null) cnt[c.c] += 1 + (E.isNum(c.v) ? 0 : 0.5); });
    var best = null, bv = -1;
    Object.keys(cnt).forEach(function (k) { if (cnt[k] > bv) { bv = cnt[k]; best = k; } });
    return bv > 0 ? best : pick(E.COLORS, rng);
  }

  function weakestOpponent(state, pidx, rng) {
    var min = 1e9, cands = [];
    state.players.forEach(function (p, i) {
      if (i === pidx) return;
      if (p.hand.length < min) { min = p.hand.length; cands = [i]; }
      else if (p.hand.length === min) cands.push(i);
    });
    return pick(cands, rng);
  }

  // Başlangıç kartı p'den başlayan olası seriler
  function sequencesFrom(state, hand, p) {
    var out = [[p]];
    if (!state.rules.seri) return out;
    var same = hand.filter(function (c) { return c !== p && c.v === p.v && !(p.c === 'w' && p.v === 'wild'); });
    if (same.length) {
      // renk değiştirmek için en sona elde çok olan rengi koy
      out.push([p].concat(same));
    }
    if (E.isNum(p.v)) {
      [1, -1].forEach(function (step) {
        var run = [p], cur = Number(p.v);
        for (;;) {
          var nv = String(cur + step);
          var nx = null;
          for (var i = 0; i < hand.length; i++) if (hand[i].c === p.c && hand[i].v === nv && run.indexOf(hand[i]) < 0) nx = hand[i];
          if (!nx) break;
          run.push(nx); cur += step;
        }
        if (run.length > 1) out.push(run);
      });
    }
    return out;
  }

  function scoreSeq(state, pidx, seq) {
    var hand = state.players[pidx].hand;
    var last = seq[seq.length - 1];
    var s = seq.length * 10;
    var danger = state.players.some(function (pl, i) { return i !== pidx && pl.hand.length <= 2; });
    if (E.isPenalty(last)) s += danger ? 22 : 6;
    if (last.v === 'skip' || last.v === 'rev') s += danger ? 12 : 3;
    if (E.isWild(seq[0])) s -= hand.length > 3 ? 18 : 0;
    seq.forEach(function (c) { s += E.cardPoints(c) * 0.08; });
    // son kartı bitirecekse çok iyi
    if (seq.length === hand.length) s += 100;
    return s;
  }

  // Botun yapacağı hamleleri sırayla döndürür
  function decide(state, pidx, rng) {
    rng = rng || Math.random;
    var me = state.players[pidx];
    var hand = me.hand;
    var acts = [];

    if (state.phase === 'penalty') {
      if (!state.pending || state.pending.target !== pidx) return [];
      var defl = hand.filter(function (c) { return c.v === '+4' || (c.v === '+2' && state.pending.kind === '+2'); });
      if (defl.length && rng() < 0.85) {
        var twos = defl.filter(function (c) { return c.v === '+2'; });
        var group = twos.length ? twos : defl.filter(function (c) { return c.v === '+4'; });
        if (!state.rules.seri) group = [group[0]];
        var a = { type: 'play', pid: me.id, cards: group.map(function (c) { return c.id; }) };
        if (E.isWild(group[group.length - 1])) a.color = bestColor(hand.filter(function (c) { return group.indexOf(c) < 0; }), rng);
        if (state.rules.hedef) a.target = state.players[weakestOpponent(state, pidx, rng)].id;
        if (state.rules.vur && hand.length <= 2 && hand.length - group.length === 1 && !me.called && rng() < 0.85) acts.push({ type: 'knock', pid: me.id });
        acts.push(a);
        return acts;
      }
      return [{ type: 'accept', pid: me.id }];
    }

    if (state.phase !== 'play' || state.turn !== pidx) return [];

    var playable = hand.filter(function (c) { return E.firstPlayable(state, c); });
    if (!playable.length) {
      if (!state.drew) {
        var nums = hand.filter(function (c) { return E.isNum(c.v); });
        if (state.rules.blof && nums.length && hand.length > 1 && rng() < 0.22) {
          return [{ type: 'bluff', pid: me.id, card: pick(nums, rng).id }];
        }
        return [{ type: 'draw', pid: me.id }];
      }
      return [{ type: 'pass', pid: me.id }];
    }

    var best = null, bs = -1e9;
    playable.forEach(function (p) {
      sequencesFrom(state, hand, p).forEach(function (seq) {
        if (!E.checkPlay(state, pidx, seq.map(function (c) { return c.id; })).ok) return;
        var s = scoreSeq(state, pidx, seq) + rng() * 4;
        if (s > bs) { bs = s; best = seq; }
      });
    });
    if (!best) return [{ type: state.drew ? 'pass' : 'draw', pid: me.id }];

    var lastC = best[best.length - 1];
    var act = { type: 'play', pid: me.id, cards: best.map(function (c) { return c.id; }) };
    var rest = hand.filter(function (c) { return best.indexOf(c) < 0; });
    if (E.isWild(lastC)) act.color = bestColor(rest, rng);
    if (E.isPenalty(lastC) && state.rules.hedef) act.target = state.players[weakestOpponent(state, pidx, rng)].id;
    if (state.rules.vur && hand.length <= 2 && rest.length === 1 && !me.called && rng() < 0.86) acts.push({ type: 'knock', pid: me.id });
    acts.push(act);
    return acts;
  }

  var BOT_NAMES = ['Çaycı Rıza', 'Muhtar Cemil', 'Nermin Hoca', 'Okeyci Hayri', 'Fatma Teyze', 'Berber Şükrü', 'Simitçi Ali', 'Kaptan Yaşar', 'Ece', 'Profesör Turgut', 'Zehra Abla', 'Tavlacı Necmi'];

  var Bot = { decide: decide, bestColor: bestColor, weakestOpponent: weakestOpponent, BOT_NAMES: BOT_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Bot;
  root.KH = root.KH || {};
  root.KH.Bot = Bot;
})(typeof window !== 'undefined' ? window : globalThis);
