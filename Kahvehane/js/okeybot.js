/* Kahvehane — 101 Okey botu ve otomatik dizme yardımcıları */
(function (root) {
  'use strict';
  var O = root.KH && root.KH.Okey ? root.KH.Okey : require('./okey.js');

  // Eldeki taşlardan olası perleri üret (özel taş id'leriyle)
  function candidates(st, hand, opt) {
    opt = opt || {};
    var jok = hand.filter(function (t) { return O.isJoker(st, t); });
    var nor = hand.filter(function (t) { return !O.isJoker(st, t); });
    var maxJ = Math.min(jok.length, 2);
    var out = [];
    var byNum = {}, byCol = {};
    nor.forEach(function (t) {
      var v = O.valueOf(st, t);
      (byNum[v.n] = byNum[v.n] || {})[v.c] = (byNum[v.n] || {})[v.c] || t;
      (byCol[v.c] = byCol[v.c] || {})[v.n] = (byCol[v.c] || {})[v.n] || t;
    });
    // perler
    Object.keys(byNum).forEach(function (n) {
      var cols = Object.keys(byNum[n]);
      var tiles = cols.map(function (c) { return byNum[n][c]; });
      for (var size = 3; size <= 4; size++) {
        for (var j = 0; j <= maxJ; j++) {
          var need = size - j;
          if (need < 2 || need > tiles.length) continue;
          combos(tiles, need).forEach(function (cmb) {
            var g = cmb.concat(jok.slice(0, j));
            var a = O.analyzeGroup(st, g, 'set');
            if (a) out.push({ tiles: g, sum: a.sum, type: 'set', jokers: j });
          });
        }
      }
    });
    // seriler
    Object.keys(byCol).forEach(function (c) {
      var has = byCol[c];
      for (var lo = 1; lo <= 12; lo++) {
        for (var hi = lo + 2; hi <= 14 && hi - lo < 13; hi++) {
          var tiles = [], miss = 0;
          for (var x = lo; x <= hi; x++) { var nn = x === 14 ? 1 : x; if (has[nn] && tiles.indexOf(has[nn]) < 0) tiles.push(has[nn]); else miss++; }
          if (miss > maxJ) { if (miss > maxJ + 1) break; continue; }
          if (tiles.length < 2) continue;
          var g = tiles.concat(jok.slice(0, miss));
          var a = O.analyzeGroup(st, g, 'run');
          if (a) out.push({ tiles: g, sum: a.sum, type: 'run', jokers: miss });
        }
      }
    });
    return out;
  }

  function combos(arr, k) {
    var res = [];
    (function rec(start, cur) {
      if (cur.length === k) { res.push(cur.slice()); return; }
      for (var i = start; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); }
    })(0, []);
    return res;
  }

  // Ayrık perlerin toplamını en büyüten seçim (sınırlı DFS)
  function bestMelds(st, hand, opt) {
    var cand = candidates(st, hand, opt).sort(function (a, b) { return b.sum - a.sum || b.tiles.length - a.tiles.length; });
    if (cand.length > 60) cand = cand.slice(0, 60);
    var best = { sum: 0, list: [], count: 0 }, nodes = 0;
    (function dfs(i, used, list, sum, cnt) {
      if (++nodes > 6000) return;
      if (sum > best.sum || (sum === best.sum && cnt > best.count)) best = { sum: sum, list: list.slice(), count: cnt };
      for (var k = i; k < cand.length; k++) {
        var c = cand[k];
        if (c.tiles.some(function (t) { return used[t.id]; })) continue;
        c.tiles.forEach(function (t) { used[t.id] = 1; });
        list.push(c);
        dfs(k + 1, used, list, sum + c.sum, cnt + c.tiles.length);
        list.pop();
        c.tiles.forEach(function (t) { delete used[t.id]; });
      }
    })(0, {}, [], 0, 0);
    return best;
  }

  function bestPairs(st, hand) {
    var jok = hand.filter(function (t) { return O.isJoker(st, t); });
    var nor = hand.filter(function (t) { return !O.isJoker(st, t); });
    var seen = {}, pairs = [], singles = [];
    nor.forEach(function (t) {
      var v = O.valueOf(st, t), k = v.c + v.n;
      if (seen[k]) { pairs.push([seen[k], t]); delete seen[k]; } else seen[k] = t;
    });
    Object.keys(seen).forEach(function (k) { singles.push(seen[k]); });
    singles.sort(function (a, b) { return O.valueOf(st, b).n - O.valueOf(st, a).n; });
    jok.forEach(function (j) { if (singles.length) pairs.push([singles.shift(), j]); });
    return pairs;
  }

  // Taşın eldeki diğer taşlarla "kullanışlılığı"
  function usefulness(st, hand, t) {
    if (O.isJoker(st, t)) return 100;
    var v = O.valueOf(st, t), u = 0;
    hand.forEach(function (o) {
      if (o === t) return;
      if (O.isJoker(st, o)) return;
      var w = O.valueOf(st, o);
      if (w.n === v.n && w.c !== v.c) u += 3;
      if (w.c === v.c) { var d = Math.abs(w.n - v.n); if (d === 1) u += 4; else if (d === 2) u += 2; if (d === 0) u += 1.5; }
    });
    return u;
  }

  function chooseDiscard(st, pidx, keep) {
    var p = st.players[pidx];
    var cands = p.hand.filter(function (t) { return !O.isJoker(st, t) && (!keep || !keep[t.id]); });
    if (!cands.length) cands = p.hand.slice();
    var scored = cands.map(function (t) {
      var s = usefulness(st, p.hand, t) * 10 - O.valueOf(st, t).n * (p.opened ? 1 : 0.6);
      if (st.melds.length && O.addTarget(st, t)) s += 500; // işlek taşı atma
      return { t: t, s: s };
    }).sort(function (a, b) { return a.s - b.s; });
    return scored[0].t;
  }

  function meldKeepSet(list) { var k = {}; list.forEach(function (m) { m.tiles.forEach(function (t) { k[t.id] = 1; }); }); return k; }

  // Sıradaki TEK hamleyi döndürür
  function decide(st, pidx, rng) {
    rng = rng || Math.random;
    var p = st.players[pidx];
    if (st.phase === 'over' || st.turn !== pidx) return null;
    var R = st.rules;
    if (st.footGames && st.footGames[pidx]) return null; // ayak masanın altında
    if (st.phase === 'draw') {
      var pv = O.prevIdx(st, pidx), pile = st.discards[pv], top = pile[pile.length - 1];
      if (top && !O.isJoker(st, top) && st.draw.length) {
        if (p.opened) {
          var before = bestMelds(st, p.hand).sum;
          var after = bestMelds(st, p.hand.concat([top])).sum;
          if (after > before + 3 || O.addTarget(st, top)) return { type: 'draw', pid: p.id, from: 'discard' };
        } else {
          var bm = bestMelds(st, p.hand.concat([top]));
          var uses = bm.list.some(function (m) { return m.tiles.indexOf(top) >= 0; });
          if (bm.sum >= R.openMin && uses) return { type: 'draw', pid: p.id, from: 'discard' };
        }
      }
      if (top && O.isJoker(st, top)) return { type: 'draw', pid: p.id, from: 'discard' };
      return { type: 'draw', pid: p.id, from: 'deck' };
    }
    // oynama evresi
    if (!p.shown && !p.discardedOnce && p.hand.some(function (t) { return !t.fake && t.c === st.indicator.c && t.n === st.indicator.n; })) {
      return { type: 'show', pid: p.id };
    }
    if (!p.opened) {
      var best = bestMelds(st, p.hand);
      var tookOk = st.tookDiscard == null || best.list.some(function (m) { return m.tiles.some(function (t) { return t.id === st.tookDiscard; }); });
      if (best.sum >= R.openMin && tookOk && best.count < p.hand.length) {
        return { type: 'open', pid: p.id, groups: best.list.map(function (m) { return m.tiles.map(function (t) { return t.id; }); }) };
      }
      var pairs = bestPairs(st, p.hand);
      if (pairs.length >= R.ciftMin && best.sum < R.openMin && st.tookDiscard == null && pairs.length * 2 < p.hand.length) {
        return { type: 'open', pid: p.id, groups: pairs.map(function (pr) { return pr.map(function (t) { return t.id; }); }) };
      }
      // hile: bir çöp taşı "okey" diye ters koyup açmayı dener (elde bir kez, nadiren)
      if (R.hile && !p._downTried && best.sum >= R.openMin - 45 && st.tookDiscard == null && rng() < 0.18) {
        p._downTried = true;
        var cands = p.hand.filter(function (t) { return !O.isJoker(st, t); });
        for (var ci = 0; ci < cands.length && ci < 12; ci++) {
          var w = cands[(ci * 7) % cands.length];
          var fakeHand = p.hand.map(function (t) { return t === w ? Object.assign({}, t, { down: true }) : t; });
          var bf = bestMelds(st, fakeHand);
          var used = bf.list.some(function (m) { return m.tiles.some(function (t) { return t.id === w.id; }); });
          if (used && bf.sum >= R.openMin && bf.count < p.hand.length) {
            return { type: 'open', pid: p.id, groups: bf.list.map(function (m) { return m.tiles.map(function (t) { return t.id; }); }), down: [w.id] };
          }
        }
      }
    } else {
      // yeni per indir
      if (p.openType === 'seri') {
        var more = bestMelds(st, p.hand);
        if (more.list.length && more.count < p.hand.length) return { type: 'meld', pid: p.id, groups: [more.list[0].tiles.map(function (t) { return t.id; })] };
        if (more.list.length && more.count === p.hand.length) return { type: 'meld', pid: p.id, groups: more.list.map(function (m) { return m.tiles.map(function (t) { return t.id; }); }) };
      } else {
        var pr2 = bestPairs(st, p.hand);
        if (pr2.length && pr2.length * 2 < p.hand.length) return { type: 'meld', pid: p.id, groups: [pr2[0].map(function (t) { return t.id; })] };
      }
      // işle (son taşı atmak için en az bir taş bırak)
      if (p.hand.length > 1) {
        for (var i = 0; i < p.hand.length; i++) {
          var t = p.hand[i];
          var m = O.addTarget(st, t);
          if (m && !(O.isJoker(st, t) && p.hand.length > 2)) return { type: 'add', pid: p.id, meld: m.id, tiles: [t.id] };
        }
      }
    }
    var keep = p.opened ? null : meldKeepSet(bestMelds(st, p.hand).list);
    return { type: 'discard', pid: p.id, tile: chooseDiscard(st, pidx, keep).id };
  }

  // ---- Otomatik dizme (ıstaka düzeni) ----
  // Döndürür: satır sütun düzeni için grup listesi (her grup bir dizi taş), sonra boşluk
  function arrangeSeri(st, hand) {
    var bm = bestMelds(st, hand);
    var used = meldKeepSet(bm.list);
    var groups = bm.list.map(function (m) {
      var a = O.analyzeGroup(st, m.tiles);
      return a ? a.order : m.tiles;
    });
    var rest = hand.filter(function (t) { return !used[t.id]; });
    rest.sort(sortCmp(st));
    return { groups: groups, rest: rest, sum: bm.sum };
  }
  function arrangeCift(st, hand) {
    var pairs = bestPairs(st, hand);
    var used = {}; pairs.forEach(function (p) { p.forEach(function (t) { used[t.id] = 1; }); });
    var rest = hand.filter(function (t) { return !used[t.id]; }).sort(sortCmp(st));
    return { groups: pairs, rest: rest, pairs: pairs.length };
  }
  function sortCmp(st) {
    var co = { y: 0, b: 1, k: 2, r: 3 };
    return function (a, b) {
      var ja = O.isJoker(st, a), jb = O.isJoker(st, b);
      if (ja !== jb) return ja ? 1 : -1;
      var va = O.valueOf(st, a), vb = O.valueOf(st, b);
      return co[va.c] - co[vb.c] || va.n - vb.n || a.id - b.id;
    };
  }

  var OkeyBot = { decide: decide, bestMelds: bestMelds, bestPairs: bestPairs, chooseDiscard: chooseDiscard, arrangeSeri: arrangeSeri, arrangeCift: arrangeCift, sortCmp: sortCmp, usefulness: usefulness };
  if (typeof module !== 'undefined' && module.exports) module.exports = OkeyBot;
  root.KH = root.KH || {};
  root.KH.OkeyBot = OkeyBot;
})(typeof window !== 'undefined' ? window : globalThis);
