/* Kahvehane — 101 Okey kural motoru (saf JS, DOM yok) */
(function (root) {
  'use strict';

  var COLORS = ['y', 'b', 'k', 'r'];
  var COLOR_INFO = {
    y: { name: 'Sarı', hex: '#cf960b' },
    b: { name: 'Mavi', hex: '#1f5fbf' },
    k: { name: 'Siyah', hex: '#1d1d22' },
    r: { name: 'Kırmızı', hex: '#c62828' }
  };
  var DEFAULT_RULES = {
    katlamali: true,     // çift açma / okeyle bitirme / elden bitirme çarpanı katlar
    esli: false,         // 4 kişi, karşılıklı eşler
    hile: true,          // nargile çalma, ayak altı, suçlama
    openMin: 101,
    ciftMin: 5,
    turnSeconds: 45,
    cheatWindow: 5000,   // suçlama için hile sonrası süre (ms)
    smokeMs: 8000,       // nargile dumanı süresi
    smokeCooldown: 24000,
    downWindow: 20000,   // ters konan okeye itiraz süresi
    guardMs: 2500, guardCooldown: 9000,
    fanCooldown: 10000, fanMs: 1300,
    peekMs: 5000, peekCooldown: 12000,
    footMs: 0, footCooldown: 15000, footPutMs: 20000,   // footPutMs: taşı alan bu sürede karşılık koymazsa kendiliğinden konur   // footMs 0 = taş alınana ya da ayak çekilene kadar sürer
    teaCooldown: 20000,
    refFrom: 2300, refTo: 4800,     // ocakçının masanın yanında durduğu an (çay çağrısından sonra, ms)
    suspicionHigh: 70,
    penalty: 101
  };

  function shuffle(a, rng) {
    rng = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function buildTiles() {
    var t = [], id = 0;
    for (var copy = 0; copy < 2; copy++) COLORS.forEach(function (c) { for (var n = 1; n <= 13; n++) t.push({ id: id++, c: c, n: n }); });
    t.push({ id: id++, fake: true }); t.push({ id: id++, fake: true });
    return t;
  }

  function okeyOf(ind) { return { c: ind.c, n: ind.n === 13 ? 1 : ind.n + 1 }; }
  // ters konmuş (okey diye masaya kapalı inmiş) taş da okey sayılır — gerçekten okey mi, itirazla anlaşılır
  function isJoker(st, t) { return !!t && (t.down === true || realJoker(st, t)); }
  function realJoker(st, t) { return !!t && !t.fake && t.c === st.okey.c && t.n === st.okey.n; }
  function clearDown(t) { if (!t) return t; delete t.down; delete t.downAt; delete t.downBy; delete t.fakeDown; delete t.checked; return t; }
  function valueOf(st, t) { return t.fake ? { c: st.okey.c, n: st.okey.n } : { c: t.c, n: t.n }; }

  // Bir taş grubunu çözümler: per (aynı sayı farklı renk), seri (aynı renk ardışık), çift.
  // Döndürür: { type, sum, order:[taşlar görüntü sırasıyla], vals:[{c,n} her biri için] } ya da null
  function analyzeGroup(st, tiles, want) {
    var n = tiles.length;
    if (n < 2) return null;
    var jok = [], nor = [];
    tiles.forEach(function (t) { if (isJoker(st, t)) jok.push(t); else nor.push({ t: t, v: valueOf(st, t) }); });
    if (n === 2) {
      if (want && want !== 'pair') return null;
      if (jok.length === 2) return { type: 'pair', sum: 0, order: tiles.slice(), vals: [okeyVal(st), okeyVal(st)] };
      if (jok.length === 1) return { type: 'pair', sum: nor[0].v.n * 2, order: [nor[0].t, jok[0]], vals: [nor[0].v, nor[0].v] };
      if (nor[0].v.c === nor[1].v.c && nor[0].v.n === nor[1].v.n) return { type: 'pair', sum: nor[0].v.n * 2, order: [nor[0].t, nor[1].t], vals: [nor[0].v, nor[1].v] };
      return null;
    }
    var best = null;
    if (!want || want === 'set') {
      var s = trySet(nor, jok);
      if (s) best = s;
    }
    if (!want || want === 'run') {
      var r = tryRun(nor, jok);
      if (r && (!best || r.sum > best.sum)) best = r;
    }
    return best;
  }
  function okeyVal(st) { return { c: st.okey.c, n: st.okey.n }; }

  function trySet(nor, jok) {
    var n = nor.length + jok.length;
    if (n < 3 || n > 4 || !nor.length) return null;
    var num = nor[0].v.n, cols = {};
    for (var i = 0; i < nor.length; i++) {
      if (nor[i].v.n !== num || cols[nor[i].v.c]) return null;
      cols[nor[i].v.c] = 1;
    }
    var free = COLORS.filter(function (c) { return !cols[c]; });
    var vals = nor.map(function (x) { return x.v; }).concat(jok.map(function (j, k) { return { c: free[k], n: num }; }));
    return { type: 'set', sum: num * n, order: nor.map(function (x) { return x.t; }).concat(jok), vals: vals };
  }

  function tryRun(nor, jok) {
    var n = nor.length + jok.length;
    if (n < 3 || n > 13 || !nor.length) return null;
    var c = nor[0].v.c;
    for (var i = 0; i < nor.length; i++) if (nor[i].v.c !== c) return null;
    var best = null;
    // 13'ten sonra taş gelmez (12-13-1 yok); seri 1..13 arasında
    [false].forEach(function (aceHigh) {
      var pos = nor.map(function (x) { return { t: x.t, p: (aceHigh && x.v.n === 1) ? 14 : x.v.n }; });
      pos.sort(function (a, b) { return a.p - b.p; });
      for (var k = 1; k < pos.length; k++) if (pos[k].p === pos[k - 1].p) return;
      var lo = pos[0].p, hi = pos[pos.length - 1].p;
      var gaps = (hi - lo + 1) - pos.length;
      if (gaps > jok.length) return;
      var extra = jok.length - gaps;
      var maxHi = aceHigh ? 14 : 13;

      var up = Math.min(extra, maxHi - hi); hi += up; extra -= up;
      var down = Math.min(extra, lo - 1); lo -= down; extra -= down;
      if (extra > 0) return;
      if (hi === 14 && lo === 1) return; // 13-1-2 gibi dolanma yok
      var order = [], vals = [], ji = 0, sum = 0;
      for (var p = lo; p <= hi; p++) {
        var found = null;
        for (var q = 0; q < pos.length; q++) if (pos[q].p === p) found = pos[q].t;
        var nv = p === 14 ? 1 : p;
        order.push(found || jok[ji++]);
        vals.push({ c: c, n: nv });
        sum += nv;
      }
      var res = { type: 'run', sum: sum, order: order, vals: vals };
      if (!best || res.sum > best.sum) best = res;
    });
    return best;
  }

  // Taş masadaki bir pere/seriye işlenebilir mi? (işlek taş)
  function addTarget(st, tile) {
    for (var i = 0; i < st.melds.length; i++) {
      var m = st.melds[i];
      if (m.type === 'pair') continue;
      if (analyzeGroup(st, m.tiles.concat([tile]), m.type)) return m;
      // okeyi değiştirme
      if (!isJoker(st, tile)) {
        var sw = jokerSwap(st, m, tile);
        if (sw) return m;
      }
    }
    return null;
  }

  function jokerSwap(st, m, tile) {
    for (var j = 0; j < m.tiles.length; j++) {
      if (!isJoker(st, m.tiles[j])) continue;
      var rest = m.tiles.slice(); rest[j] = tile;
      var g = analyzeGroup(st, rest, m.type);
      if (g) return { jokerIdx: j, group: g };
    }
    return null;
  }

  function tileScore(st, t) { return isJoker(st, t) ? 101 : valueOf(st, t).n; }

  // ---------------- oyun ----------------
  function createGame(opts) {
    var rng = opts.rng || Math.random;
    var rules = Object.assign({}, DEFAULT_RULES, opts.rules || {});
    var tiles = shuffle(buildTiles(), rng);
    var indIdx = 0;
    while (tiles[indIdx].fake) indIdx++;
    var indicator = tiles.splice(indIdx, 1)[0];
    var st = {
      kind: 'okey',
      players: opts.players.map(function (p, i) {
        return { id: p.id, name: p.name, avatar: p.avatar || null, isBot: !!p.isBot, hand: [], opened: false, openType: null, openValue: 0,
          score: p.score || 0, lastRound: 0, roundPen: 0, discardedOnce: false, shown: false, team: i % 2,
          smokeUntil: 0, smokeReady: 0, stoleThisSmoke: false, accuseReady: 0,
          guardUntil: 0, guardReady: 0, fanReady: 0, peekUntil: 0, peekReady: 0, footReady: 0, suspicion: 0, teaDebt: p.teaDebt || 0 };
      }),
      draw: tiles, indicator: indicator, okey: okeyOf(indicator),
      discards: opts.players.map(function () { return []; }),
      melds: [], meldSeq: 1,
      turn: 0, dir: 1, phase: 'draw', tookDiscard: null, openedAtTurnStart: false,
      mult: 1, rules: rules, round: opts.round || 1, seq: 0, winner: null, results: null,
      cheats: [], footGames: {}, catPile: [], waiterAt: -1e12, teaReady: 0, teas: 0, turnNo: 0
    };
    Object.defineProperty(st, 'rng', { value: rng, enumerable: false, writable: true });
    var n = st.players.length;
    for (var r = 0; r < 21; r++) for (var i = 0; i < n; i++) st.players[i].hand.push(st.draw.pop());
    var start = opts.startIndex != null ? opts.startIndex : Math.floor(rng() * n);
    st.players[start].hand.push(st.draw.pop());
    st.turn = start;
    st.phase = 'play'; // başlayan 22 taşla doğrudan oynar (taş atar)
    st.openedAtTurnStart = false;
    return st;
  }

  function idxOf(st, pid) { for (var i = 0; i < st.players.length; i++) if (st.players[i].id === pid) return i; return -1; }
  function nextIdx(st, i) { var n = st.players.length; return (((i + st.dir) % n) + n) % n; }
  function prevIdx(st, i) { var n = st.players.length; return (((i - st.dir) % n) + n) % n; }
  function partnerIdx(st, i) { return st.players.length === 4 ? (i + 2) % 4 : -1; }

  function takeTiles(p, ids) {
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var t = null;
      for (var j = 0; j < p.hand.length; j++) if (p.hand[j].id === ids[i]) t = p.hand[j];
      if (!t || out.indexOf(t) >= 0) return null;
      out.push(t);
    }
    return out;
  }
  function removeTiles(p, tiles) { p.hand = p.hand.filter(function (t) { return tiles.indexOf(t) < 0; }); }

  // Açma / yeni per doğrulaması
  function checkGroups(st, pidx, groups, opening) {
    var p = st.players[pidx];
    if (!groups || !groups.length) return { error: 'Açılacak per seçmedin.' };
    var all = [], parsed = [];
    for (var i = 0; i < groups.length; i++) {
      var tiles = takeTiles(p, groups[i]);
      if (!tiles) return { error: 'Taş ıstakanda değil.' };
      for (var k = 0; k < tiles.length; k++) { if (all.indexOf(tiles[k]) >= 0) return { error: 'Bir taş iki perde kullanılamaz.' }; all.push(tiles[k]); }
      var g = analyzeGroup(st, tiles);
      if (!g) return { error: (i + 1) + '. grup geçerli bir per/seri/çift değil.' };
      parsed.push({ tiles: tiles, g: g });
    }
    var pairs = parsed.filter(function (x) { return x.g.type === 'pair'; }).length;
    if (pairs && pairs !== parsed.length) return { error: 'Çiftlerle perler aynı anda açılamaz.' };
    var kind = pairs ? 'cift' : 'seri';
    var sum = parsed.reduce(function (a, x) { return a + x.g.sum; }, 0);
    if (opening) {
      if (kind === 'cift' && pairs < st.rules.ciftMin) return { error: 'Çiftten açmak için en az ' + st.rules.ciftMin + ' çift gerekir (' + pairs + ').' };
      if (kind === 'seri' && sum < st.rules.openMin) return { error: 'Açmak için en az ' + st.rules.openMin + ' gerekir. Şu an: ' + sum + '.' };
      if (st.tookDiscard != null && all.every(function (t) { return t.id !== st.tookDiscard; })) return { error: 'Yandan aldığın taşı açılışta kullanmalısın.' };
    } else {
      if (!p.opened) return { error: 'Önce elini açmalısın.' };
      if (p.openType === 'cift' && kind !== 'cift') return { error: 'Çiftten açtın; yalnızca çift indirebilirsin.' };
      if (p.openType === 'seri' && kind === 'cift') return { error: 'Perden açtın; çift indiremezsin.' };
    }
    if (all.length === p.hand.length && false) return { error: '' };
    return { ok: true, parsed: parsed, kind: kind, sum: sum, all: all };
  }

  function placeMelds(st, pidx, parsed) {
    return parsed.map(function (x) {
      var m = { id: st.meldSeq++, owner: pidx, tiles: x.g.order.slice(), type: x.g.type };
      st.melds.push(m);
      return m;
    });
  }

  // Kapalı (ters) taşlar sahibi dışında herkese maskelenir; dl = itiraz için kalan süre
  function publicMeld(m, viewer, now, R) {
    return { id: m.id, owner: m.owner, type: m.type, tiles: m.tiles.map(function (t) {
      if (!t.down) return t;
      var dl = !t.checked && R && now ? Math.max(0, t.downAt + R.downWindow - now) : 0;
      if (viewer === m.owner) return { id: t.id, c: t.c, n: t.n, fake: t.fake, down: true, mine: true, fakeDown: !!t.fakeDown, dl: dl };
      return { id: t.id, down: true, dl: dl };
    }) };
  }
  function pubMelds(ms, now, R) { return ms.map(function (m) { return publicMeld(m, -1, now, R); }); }
  // Hamledeki "ters koy" taşlarını işaretle (hata olursa geri al)
  function markDown(st, p, action, tilesInAction) {
    var ids = action.down || [];
    if (!ids.length) return { ok: true, list: [] };
    if (!st.rules.hile) return { error: 'Hile kuralları kapalı.' };
    var list = [];
    for (var i = 0; i < ids.length; i++) {
      if (tilesInAction.indexOf(ids[i]) < 0) return { error: 'Ters koyacağın taş hamlede yok.' };
      var t = null; p.hand.forEach(function (x) { if (x.id === ids[i]) t = x; });
      if (!t) return { error: 'Taş ıstakanda değil.' };
      t.down = true; if (!realJoker(st, t)) t.fakeDown = true;
      list.push(t);
    }
    return { ok: true, list: list };
  }
  function unmark(list) { list.forEach(clearDown); }
  // Masaya inen tüm okeyler (gerçek ya da iddia) kapalı durur
  function settleDown(st, pidx, tiles, now) {
    var fakes = 0;
    tiles.forEach(function (t) {
      if (realJoker(st, t) || t.down) { t.down = true; t.downAt = now; t.downBy = pidx; t.checked = false; if (t.fakeDown) fakes++; }
    });
    return fakes;
  }

  function apply(st, action) {
    var events = [];
    if (!action || !action.type) return { ok: false, error: 'Geçersiz hamle.', events: [] };
    if (st.phase === 'over') return { ok: false, error: 'El bitti.', events: [] };
    var now = action.now || Date.now();
    var pidx = action.pid != null ? idxOf(st, action.pid) : -1;
    if (pidx < 0 && action.type !== 'footTimeout') return { ok: false, error: 'Oyuncu bulunamadı.', events: [] };
    var p = st.players[pidx];
    var err = null;
    var myTurn = st.turn === pidx;
    var R = st.rules;

    switch (action.type) {
      case 'draw': {
        if (!myTurn || st.phase !== 'draw') { err = 'Şu an taş çekemezsin.'; break; }
        if (action.from === 'discard') {
          var pv = prevIdx(st, pidx), pile = st.discards[pv];
          if (!pile.length) { err = 'Yanda taş yok.'; break; }
          var tk = pile.pop();
          p.hand.push(tk);
          st.tookDiscard = p.opened ? null : tk.id;
          events.push({ t: 'draw', pid: p.id, from: 'discard', fromPid: st.players[pv].id, tile: tk });
        } else {
          if (!st.draw.length) { endRound(st, null, {}, events); break; }
          var d = st.draw.pop();
          p.hand.push(d);
          events.push({ t: 'draw', pid: p.id, from: 'deck', tile: d, secret: true });
        }
        st.phase = 'play';
        st.openedAtTurnStart = p.opened;
        break;
      }
      case 'open': {
        if (!myTurn || st.phase !== 'play') { err = 'Sıra sende değil.'; break; }
        if (p.opened) { err = 'Zaten açtın.'; break; }
        if (lockedHit(st, pidx, flat(action.groups))) { err = 'Masanın altındaki taşı kullanamazsın.'; break; }
        var mk = markDown(st, p, action, flat(action.groups));
        if (mk.error) { err = mk.error; break; }
        var c = checkGroups(st, pidx, action.groups, true);
        if (c.error) { unmark(mk.list); err = c.error; break; }
        removeTiles(p, c.all);
        var ms = placeMelds(st, pidx, c.parsed);
        if (settleDown(st, pidx, c.all, now)) { sus(p, 15); }
        p.opened = true; p.openType = c.kind; p.openValue = c.sum;
        st.tookDiscard = null;
        if (c.kind === 'cift' && R.katlamali) st.mult *= 2;
        events.push({ t: 'open', pid: p.id, melds: pubMelds(ms, now, R), sum: c.sum, kind: c.kind, mult: st.mult });
        if (!p.hand.length) endRound(st, pidx, { elden: !st.openedAtTurnStart }, events);
        break;
      }
      case 'meld': {
        if (!myTurn || st.phase !== 'play') { err = 'Sıra sende değil.'; break; }
        if (lockedHit(st, pidx, flat(action.groups))) { err = 'Masanın altındaki taşı kullanamazsın.'; break; }
        var mk2 = markDown(st, p, action, flat(action.groups));
        if (mk2.error) { err = mk2.error; break; }
        var c2 = checkGroups(st, pidx, action.groups, false);
        if (c2.error) { unmark(mk2.list); err = c2.error; break; }
        removeTiles(p, c2.all);
        var ms2 = placeMelds(st, pidx, c2.parsed);
        if (settleDown(st, pidx, c2.all, now)) sus(p, 15);
        events.push({ t: 'meld', pid: p.id, melds: pubMelds(ms2, now, R) });
        if (!p.hand.length) endRound(st, pidx, {}, events);
        break;
      }
      case 'add': {
        if (!myTurn || st.phase !== 'play') { err = 'Sıra sende değil.'; break; }
        if (!p.opened) { err = 'İşlemek için önce elini açmalısın.'; break; }
        var m = st.melds.filter(function (x) { return x.id === action.meld; })[0];
        if (!m) { err = 'Per bulunamadı.'; break; }
        if (m.type === 'pair') { err = 'Çiftlere taş işlenmez.'; break; }
        if (lockedHit(st, pidx, action.tiles || [])) { err = 'Masanın altındaki taşı kullanamazsın.'; break; }
        var tl = takeTiles(p, action.tiles || []);
        if (!tl || !tl.length) { err = 'Taş seç.'; break; }
        var mk3 = markDown(st, p, action, action.tiles || []);
        if (mk3.error) { err = mk3.error; break; }
        var g = analyzeGroup(st, m.tiles.concat(tl), m.type);
        var swapped = null;
        if (!g && tl.length === 1 && !tl[0].down) {
          var sw = jokerSwap(st, m, tl[0]);
          if (sw) { swapped = m.tiles[sw.jokerIdx]; g = sw.group; }
        }
        if (!g) { unmark(mk3.list); err = 'Bu taş o pere uymuyor.'; break; }
        removeTiles(p, tl);
        if (settleDown(st, pidx, tl, now)) sus(p, 15);
        var exposed = null;
        if (swapped) {
          // okey sanılıp alınan taş sahte çıktıysa: kapalı koyan yakalandı
          if (swapped.fakeDown) exposed = { owner: swapped.downBy, tile: { id: swapped.id, c: swapped.c, n: swapped.n, fake: swapped.fake } };
          p.hand.push(clearDown(swapped));
        }
        m.tiles = g.order.slice();
        events.push({ t: 'add', pid: p.id, meld: publicMeld(m, -1, now, R), tiles: tl.map(function (t) { return t.down ? { id: t.id, down: true } : t; }), swapped: swapped });
        if (exposed && exposed.owner != null && exposed.owner !== pidx) {
          var op = st.players[exposed.owner], amtE = R.penalty * (op.suspicion >= R.suspicionHigh ? 2 : 1);
          penalize(st, exposed.owner, amtE, 'Ters koyduğu okey sahte çıktı', events);
          op.suspicion = 0;
          events.push({ t: 'flip', pid: p.id, owner: op.id, meld: m.id, tile: exposed.tile, caught: true, swap: true });
        }
        if (!p.hand.length) endRound(st, pidx, {}, events);
        break;
      }
      case 'discard': {
        if (!myTurn || st.phase !== 'play') { err = 'Şu an taş atamazsın.'; break; }
        if (lockedHit(st, pidx, [action.tile])) { err = 'O taş şu an masanın altında!'; break; }
        if (footWaiting(st, pidx)) { err = 'Masanın altındaki alışveriş bitmedi: önce ayağa karşılık taşı koy.'; break; }
        var dt = takeTiles(p, [action.tile]);
        if (!dt) { err = 'Taş ıstakanda değil.'; break; }
        var tile = dt[0];
        var finishing = p.hand.length === 1;
        if (finishing && !p.opened) { err = 'Elini açmadan bitiremezsin.'; break; }
        if (st.tookDiscard != null && !p.opened) {
          penalize(st, pidx, R.penalty, 'Yandan aldı, açamadı', events);
          st.tookDiscard = null;
        }
        if (!finishing && isJoker(st, tile)) penalize(st, pidx, R.penalty, 'Okey attı', events);
        else if (!finishing && st.melds.length && addTarget(st, tile)) penalize(st, pidx, R.penalty, 'İşlek taş attı', events);
        removeTiles(p, [tile]);
        st.discards[pidx].push(tile);
        p.discardedOnce = true;
        p.suspicion = Math.max(0, p.suspicion - 8);
        events.push({ t: 'discard', pid: p.id, tile: tile });
        if (finishing) { endRound(st, pidx, { okey: isJoker(st, tile), elden: !st.openedAtTurnStart }, events); break; }
        st.turn = nextIdx(st, pidx);
        st.turnNo++;
        st.phase = 'draw';
        st.tookDiscard = null;
        events.push({ t: 'turn', pid: st.players[st.turn].id });
        break;
      }
      case 'show': {
        if (p.shown || p.discardedOnce) { err = 'Gösterge yalnızca ilk taşını atmadan gösterilir.'; break; }
        var has = p.hand.filter(function (t) { return !t.fake && t.c === st.indicator.c && t.n === st.indicator.n; })[0];
        if (!has) { err = 'Elinde gösterge taşı yok.'; break; }
        p.shown = true;
        p.roundPen -= R.penalty;
        events.push({ t: 'show', pid: p.id, tile: has, bonus: R.penalty });
        break;
      }
      case 'flip': {
        if (!R.hile) { err = 'Hile kuralları kapalı.'; break; }
        var fm = st.melds.filter(function (x) { return x.id === action.meld; })[0];
        if (!fm) { err = 'Per bulunamadı.'; break; }
        var ft = fm.tiles.filter(function (x) { return x.id === action.tile; })[0];
        if (!ft || !ft.down) { err = 'Orada kapalı taş yok.'; break; }
        if (fm.owner === pidx) { err = 'Kendi taşına itiraz edemezsin.'; break; }
        if (ft.checked || now - ft.downAt > R.downWindow) { err = 'İtiraz süresi geçti.'; break; }
        ft.checked = true;
        var owner = st.players[fm.owner], shown = { id: ft.id, c: ft.c, n: ft.n, fake: ft.fake };
        if (ft.fakeDown) {
          var amtF = R.penalty * (owner.suspicion >= R.suspicionHigh ? 2 : 1);
          penalize(st, fm.owner, amtF, 'Sahte okey ters koydu', events);
          owner.suspicion = 0;
          var bon = Math.round(R.penalty / 2); p.roundPen -= bon;
          fm.tiles = fm.tiles.filter(function (x) { return x !== ft; });
          owner.hand.push(clearDown(ft));
          var gone = fm.tiles.length < (fm.type === 'pair' ? 2 : 3) || !analyzeGroup(st, fm.tiles, fm.type);
          if (gone) {
            fm.tiles.forEach(function (x) { owner.hand.push(clearDown(x)); });
            st.melds = st.melds.filter(function (x) { return x !== fm; });
          }
          events.push({ t: 'flip', pid: p.id, owner: owner.id, meld: fm.id, tile: shown, caught: true, bonus: bon, meldGone: gone, newMeld: gone ? null : publicMeld(fm, -1, now, R) });
        } else {
          penalize(st, pidx, R.penalty, 'Boşuna itiraz etti (gerçek okey)', events);
          events.push({ t: 'flip', pid: p.id, owner: owner.id, meld: fm.id, tile: shown, caught: false });
        }
        break;
      }
      // ---------- hileler & ortam ----------
      case 'smoke': {
        if (!R.hile) { err = 'Hile kuralları kapalı.'; break; }
        if (now < p.smokeReady) { err = 'Nargilenin közü tazeleniyor (' + Math.ceil((p.smokeReady - now) / 1000) + ' sn).'; break; }
        p.smokeUntil = now + R.smokeMs; p.smokeReady = now + R.smokeCooldown; p.stoleThisSmoke = false;
        sus(p, 8);
        events.push({ t: 'smoke', pid: p.id, ms: R.smokeMs });
        break;
      }
      case 'steal': {
        if (!R.hile) { err = 'Hile kuralları kapalı.'; break; }
        if (now > p.smokeUntil) { err = 'Yalnızca nargile içen, dumanın içinde çalabilir.'; break; }
        if (p.stoleThisSmoke) { err = 'Bir dumanda tek taş!'; break; }
        if (lockedHit(st, pidx, [action.tile])) { err = 'O taş masanın altında.'; break; }
        var mine = takeTiles(p, [action.tile]);
        if (!mine) { err = 'Taş ıstakanda değil.'; break; }
        p.stoleThisSmoke = true;
        if (refereeSees(st, now)) { caughtBy(st, pidx, 'referee', 'nargile', events); break; }
        var give = mine[0], got;
        if (action.from === 'deck') {
          if (!st.draw.length) { err = 'Destede taş yok.'; break; }
          got = st.draw.pop();
          st.draw.splice(Math.floor(st.rng() * (st.draw.length + 1)), 0, give);
          removeTiles(p, [give]); p.hand.push(got);
          events.push({ t: 'steal', pid: p.id, only: p.id, from: 'deck', gave: give, got: got });
        } else {
          var vi = idxOf(st, action.from);
          if (vi < 0 || vi === pidx) { err = 'Kimden çalacağını seç.'; break; }
          var vp = st.players[vi];
          if (now < vp.guardUntil) {
            // ıstaka korunuyordu: şaplak!
            var amt = R.penalty * (p.suspicion >= R.suspicionHigh ? 2 : 1);
            penalize(st, pidx, amt, 'Şaplağı yedi', events);
            p.suspicion = 0;
            events.push({ t: 'slap', pid: p.id, victim: vp.id, amount: amt });
            break;
          }
          if (!vp.hand.length) { err = 'Onun ıstakası boş.'; break; }
          var cand = vp.hand.filter(function (t) { return !lockedTile(st, vi, t.id); });
          if (!cand.length) { err = 'Çalacak taş yok.'; break; }
          got = cand[Math.floor(st.rng() * cand.length)];
          vp.hand[vp.hand.indexOf(got)] = give;
          removeTiles(p, [give]); p.hand.push(got);
          events.push({ t: 'steal', pid: p.id, only: p.id, from: vp.id, gave: give, got: got });
          events.push({ t: 'robbed', pid: vp.id, only: vp.id, lost: got, got: give });
        }
        sus(p, 25);
        st.cheats.push({ pidx: pidx, at: now, kind: 'nargile' });
        break;
      }
      case 'guard': {
        if (now < p.guardReady) { err = 'Elin yorgun (' + Math.ceil((p.guardReady - now) / 1000) + ' sn).'; break; }
        p.guardUntil = now + R.guardMs; p.guardReady = now + R.guardCooldown;
        events.push({ t: 'guard', pid: p.id, ms: R.guardMs });
        break;
      }
      case 'fan': {
        if (now < p.fanReady) { err = 'Biraz bekle (' + Math.ceil((p.fanReady - now) / 1000) + ' sn).'; break; }
        p.fanReady = now + R.fanCooldown;
        events.push({ t: 'fan', pid: p.id, ms: R.fanMs });
        break;
      }
      case 'peek': {
        if (now < p.peekReady) { err = 'Az önce eğildin (' + Math.ceil((p.peekReady - now) / 1000) + ' sn).'; break; }
        p.peekUntil = now + R.peekMs; p.peekReady = now + R.peekCooldown;
        events.push({ t: 'peek', pid: p.id, ms: R.peekMs });
        break;
      }
      case 'tea': {
        if (now < st.teaReady) { err = 'Ocakçı yolda, sabret!'; break; }
        st.teaReady = now + R.teaCooldown; st.waiterAt = now; st.teas++;
        events.push({ t: 'tea', pid: p.id });
        break;
      }
      case 'footStart': {
        if (!R.hile || !R.esli) { err = 'Ayak altı yalnızca eşli oyunda.'; break; }
        var pt = partnerIdx(st, pidx);
        if (pt < 0) { err = 'Eşin yok.'; break; }
        if (st.footGames[pidx]) { err = 'Ayağın zaten masanın altında.'; break; }
        if (now < p.footReady) { err = 'Ayağın kramp girdi (' + Math.ceil((p.footReady - now) / 1000) + ' sn).'; break; }
        if (!takeTiles(p, [action.tile]) || lockedHit(st, pidx, [action.tile])) { err = 'Taş ıstakanda değil.'; break; }
        p.footReady = now + R.footCooldown;
        if (refereeSees(st, now)) { caughtBy(st, pidx, 'referee', 'ayak', events); break; }
        st.footGames[pidx] = { tile: action.tile, partner: pt, at: now, until: R.footMs > 0 ? now + R.footMs : Infinity, stage: 'carry' };
        st.cheats.push({ pidx: pidx, at: now, kind: 'ayak' });
        sus(p, 20);
        events.push({ t: 'footStart', pid: p.id, partner: st.players[pt].id, ms: R.footMs });
        break;
      }
      case 'footBack': {
        if (!st.footGames[pidx]) { err = 'Ayağın masanın altında değil.'; break; }
        var gb = st.footGames[pidx];
        if (gb.stage === 'wait') { err = 'Eşin taşını aldı; karşılığını ayağına koymasını bekle!'; break; }
        delete st.footGames[pidx];
        events.push({ t: 'footEnd', pid: p.id, partner: st.players[gb.partner].id, back: true });
        break;
      }
      // taşı alan eş, karşılık taşını ayağın üstüne koyar (ayak geri döner, alışveriş biter)
      case 'footPut': {
        var ck = Object.keys(st.footGames).filter(function (k) { var gg = st.footGames[k]; return gg.partner === pidx && gg.stage === 'wait'; })[0];
        if (ck == null) { err = 'Ayağa koyacak taş beklenmiyor.'; break; }
        var ci = +ck, cg = st.footGames[ci], carrier = st.players[ci];
        if (lockedHit(st, pidx, [action.tile])) { err = 'O taş şu an masanın altında!'; break; }
        var rt = takeFromHand(p, action.tile);
        if (!rt) { err = 'Taş ıstakanda değil.'; break; }
        carrier.hand.push(rt);
        delete st.footGames[ci];
        st.cheats.push({ pidx: pidx, at: now, kind: 'ayak' });
        sus(p, 10);
        events.push({ t: 'footSwap', pid: carrier.id, partner: p.id });
        events.push({ t: 'footGot', pid: carrier.id, only: carrier.id, tile: rt, from: p.id });
        break;
      }
      // ---- yalnızca oyunu yöneten tarafın gönderdiği sistem hamleleri (ayak altı sonuçları) ----
      case 'footTake': case 'footSwap': case 'footCaught': case 'footBlock': case 'footCross': case 'footTangle': case 'footCat': case 'footSpill': case 'footEnd': {
        if (!action.sys) { err = 'Geçersiz hamle.'; break; }
        err = footSystem(st, pidx, action, now, events);
        break;
      }
      case 'accuse': {
        if (!R.hile) { err = 'Hile kuralları kapalı.'; break; }
        var yanci = action.yanci || null;
        if (!yanci && now < p.accuseReady) { err = 'Biraz bekle, durmadan suçlayamazsın.'; break; }
        var ti = idxOf(st, action.target);
        if (ti < 0 || (ti === pidx && !yanci)) { err = 'Kimi suçladığını seç.'; break; }
        if (!yanci) p.accuseReady = now + 4000;
        var hit = null;
        for (var h = st.cheats.length - 1; h >= 0; h--) {
          var ch = st.cheats[h];
          if (ch.pidx === ti && now - ch.at <= R.cheatWindow) { hit = ch; break; }
        }
        var bonus = 0;
        if (hit) {
          st.cheats = st.cheats.filter(function (x) { return x.pidx !== ti; });
          var tp = st.players[ti];
          var amt2 = R.penalty * (tp.suspicion >= R.suspicionHigh ? 2 : 1);
          penalize(st, ti, amt2, (yanci ? yanci + ' ispiyonladı' : 'Hile yaparken yakalandı') + (amt2 > R.penalty ? ' (şüphe ×2)' : ''), events);
          tp.suspicion = 0;
          if (ti !== pidx) { bonus = Math.round(R.penalty / 2); p.roundPen -= bonus; }
        } else {
          penalize(st, pidx, R.penalty, yanci ? 'Yancısı (' + yanci + ') boş yere suçladı' : 'Haksız suçlama', events);
        }
        events.push({ t: 'accuse', pid: p.id, target: st.players[ti].id, caught: !!hit, kind: hit ? hit.kind : null, bonus: bonus, yanci: yanci, at: now });
        break;
      }
      default: err = 'Bilinmeyen hamle.';
    }
    if (err) return { ok: false, error: err, events: [] };
    st.seq++;
    return { ok: true, events: events };
  }

  function flat(groups) { var o = []; (groups || []).forEach(function (g) { o = o.concat(g || []); }); return o; }
  // pidx masanın altında karşılık bekleyen bir alışverişin tarafı mı (taşı alan eş)
  function footWaiting(st, pidx) {
    return Object.keys(st.footGames).some(function (k) { var g = st.footGames[k]; return g.stage === 'wait' && g.partner === pidx; });
  }
  function lockedTile(st, pidx, id) { var g = st.footGames[pidx]; return !!(g && g.tile === id); }
  function lockedHit(st, pidx, ids) { var g = st.footGames[pidx]; return !!(g && ids.indexOf(g.tile) >= 0); }
  function sus(p, n) { p.suspicion = Math.min(100, p.suspicion + n); }
  function refereeSees(st, now) { var d = now - st.waiterAt; return d >= st.rules.refFrom && d <= st.rules.refTo; }
  function caughtBy(st, pidx, by, kind, events) {
    var p = st.players[pidx], R = st.rules;
    var amt = R.penalty * (p.suspicion >= R.suspicionHigh ? 2 : 1);
    penalize(st, pidx, amt, 'Ocakçı gördü!', events);
    p.suspicion = 0;
    events.push({ t: 'referee', pid: p.id, kind: kind, amount: amt });
  }
  function takeFromHand(p, id) { for (var i = 0; i < p.hand.length; i++) if (p.hand[i].id === id) return p.hand.splice(i, 1)[0]; return null; }

  // Ayak altı sonuçları (oyunu yöneten taraf karar verir)
  function footSystem(st, pidx, a, now, events) {
    var R = st.rules, p = st.players[pidx], g = st.footGames[pidx];
    if (!g) return 'Masanın altında oyun yok.';
    var partner = st.players[g.partner];
    if (a.type === 'footEnd') {
      delete st.footGames[pidx];
      events.push({ t: 'footEnd', pid: p.id, partner: partner.id });
      return null;
    }
    if (a.type === 'footTake') {          // eş, ayaktaki taşı ıstakasına aldı; ayak karşılık bekler
      if (g.stage !== 'carry') return 'Ayakta taş yok.';
      var tk = takeFromHand(p, g.tile);
      if (!tk) { delete st.footGames[pidx]; events.push({ t: 'footEnd', pid: p.id, partner: partner.id }); return null; }
      partner.hand.push(tk);
      g.stage = 'wait'; g.waitAt = now; g.gave = tk.id; g.tile = null;
      events.push({ t: 'footTake', pid: p.id, partner: partner.id });
      events.push({ t: 'footGot', pid: partner.id, only: partner.id, tile: tk, from: p.id, put: true });
      return null;
    }
    if (a.type === 'footSwap') {
      if (g.stage !== 'carry') return 'Ayakta taş yok.';
      var give = takeFromHand(p, g.tile);
      var retId = a.ret;
      var ret = null;
      if (retId != null) ret = takeFromHand(partner, retId);
      if (!ret) { var cand = partner.hand.filter(function (t) { return !lockedTile(st, g.partner, t.id) && !isJoker(st, t); }); ret = cand.length ? takeFromHand(partner, cand[Math.floor(st.rng() * cand.length)].id) : null; }
      if (!give || !ret) { if (give) p.hand.push(give); if (ret) partner.hand.push(ret); delete st.footGames[pidx]; events.push({ t: 'footEnd', pid: p.id, partner: partner.id }); return null; }
      partner.hand.push(give); p.hand.push(ret);
      delete st.footGames[pidx];
      st.cheats.push({ pidx: g.partner, at: now, kind: 'ayak' });
      sus(partner, 10);
      events.push({ t: 'footSwap', pid: p.id, partner: partner.id });
      events.push({ t: 'footGot', pid: p.id, only: p.id, tile: ret, from: partner.id });
      events.push({ t: 'footGot', pid: partner.id, only: partner.id, tile: give, from: p.id });
      return null;
    }
    // Taş hiçbir zaman yere düşmez; ıstakadaki taş sayısı değişmez.
    if (a.type === 'footCaught') {
      // bir rakip ıstakasının yanına uzanan ayağı yakaladı
      if (g.stage === 'wait') return 'Ayak boş.';
      delete st.footGames[pidx];
      var amt = R.penalty * (p.suspicion >= R.suspicionHigh ? 2 : 1);
      events.push({ t: 'footCaught', pid: p.id, by: a.by || null });
      penalize(st, pidx, amt, 'Masanın altında ayağı yakalandı', events);
      p.suspicion = 0;
      return null;
    }
    if (a.type === 'footBlock') {        // eğilen rakip ayağı itti
      sus(p, 15);
      events.push({ t: 'footBlock', pid: p.id, by: a.by || null });
      return null;
    }
    if (a.type === 'footCat') {           // kedi patiyle oynadı, ayak kaçtı
      events.push({ t: 'footCat', pid: p.id });
      return null;
    }
    if (a.type === 'footCross') {         // iki taşıyan ayak karıştı: taşlar yanlış kişiye
      var oi = idxOf(st, a.other), og = st.footGames[oi];
      if (!og) return 'Diğer ayak yok.';
      if (g.stage === 'wait' || og.stage === 'wait') return 'Boş ayak.';
      var t1 = takeFromHand(p, g.tile), t2 = takeFromHand(st.players[oi], og.tile);
      if (!t1 || !t2) { if (t1) p.hand.push(t1); if (t2) st.players[oi].hand.push(t2); delete st.footGames[pidx]; delete st.footGames[oi]; return null; }
      st.players[oi].hand.push(t1); p.hand.push(t2);
      delete st.footGames[pidx]; delete st.footGames[oi];
      events.push({ t: 'footCross', pid: p.id, other: st.players[oi].id });
      events.push({ t: 'footGot', pid: p.id, only: p.id, tile: t2, from: st.players[oi].id });
      events.push({ t: 'footGot', pid: st.players[oi].id, only: st.players[oi].id, tile: t1, from: p.id });
      return null;
    }
    if (a.type === 'footTangle') {        // ayaklar dolandı, ikisi de geri çekildi
      var ot = idxOf(st, a.other);
      sus(p, 10); if (ot >= 0) sus(st.players[ot], 10);
      events.push({ t: 'footTangle', pid: p.id, other: ot >= 0 ? st.players[ot].id : null });
      return null;
    }
    if (a.type === 'footSpill') {         // ocakçının ayağına basıldı: çay döküldü, ocakçı masaya bakıyor
      st.waiterAt = now - st.rules.refFrom;
      events.push({ t: 'footSpill', pid: p.id, other: a.other || null });
      return null;
    }
    return 'Bilinmeyen ayak sonucu.';
  }

  function penalize(st, pidx, amount, reason, events) {
    st.players[pidx].roundPen += amount;
    events.push({ t: 'penalty', pid: st.players[pidx].id, amount: amount, reason: reason });
  }

  function handValue(st, p) { return p.hand.reduce(function (a, t) { return a + tileScore(st, t); }, 0); }

  function endRound(st, finisher, o, events) {
    var R = st.rules, mult = st.mult;
    if (finisher != null && R.katlamali) { if (o.okey) mult *= 2; if (o.elden) mult *= 2; }
    else if (finisher != null && o.okey) mult *= 2;
    var results = st.players.map(function (p, i) {
      var rs;
      if (i === finisher) rs = -R.penalty * mult;
      else if (!p.opened) rs = R.penalty * 2 * mult;
      else { rs = handValue(st, p) * mult; if (p.openType === 'cift') rs *= 2; }
      rs += p.roundPen;
      p.score += rs; p.lastRound = rs;
      return { pid: p.id, score: rs, total: p.score, opened: p.opened, left: p.hand.length, pen: p.roundPen };
    });
    st.phase = 'over';
    st.winner = finisher;
    st.footGames = {};
    // çay defteri: bu elin en kötüsü çayları öder
    var payer = 0; results.forEach(function (r, i) { if (r.score > results[payer].score) payer = i; });
    var glasses = Math.max(1, st.teas) * st.players.length;
    st.players[payer].teaDebt += glasses;
    st.results = { finisher: finisher != null ? st.players[finisher].id : null, mult: mult, okey: !!o.okey, elden: !!o.elden, list: results,
      teaPayer: st.players[payer].id, glasses: glasses, ledger: st.players.map(function (p) { return { pid: p.id, debt: p.teaDebt }; }),
      teams: R.esli && st.players.length === 4 ? [results[0].total + results[2].total, results[1].total + results[3].total] : null };
    events.push({ t: 'roundEnd', results: st.results });
  }

  function viewFor(st, pidx, now) {
    now = now || Date.now();
    var me = st.players[pidx];
    return {
      kind: 'okey', seq: st.seq, me: pidx, round: st.round,
      players: st.players.map(function (p) {
        return { id: p.id, name: p.name, avatar: p.avatar, isBot: p.isBot, count: p.hand.length, opened: p.opened, openType: p.openType, openValue: p.openValue,
          score: p.score, lastRound: p.lastRound, roundPen: p.roundPen, team: p.team, connected: p.connected !== false,
          smoking: p.smokeUntil > now, smokeLeft: Math.max(0, p.smokeUntil - now), smokeReadyIn: Math.max(0, p.smokeReady - now), shown: p.shown,
          suspicion: p.suspicion, guarding: p.guardUntil > now, guardLeft: Math.max(0, p.guardUntil - now), peeking: p.peekUntil > now, peekLeft: Math.max(0, p.peekUntil - now),
          inFoot: !!st.footGames[st.players.indexOf(p)] || Object.keys(st.footGames).some(function (k) { return st.footGames[k].partner === st.players.indexOf(p); }), teaDebt: p.teaDebt };
      }),
      hand: me ? me.hand.slice() : [],
      indicator: st.indicator, okey: st.okey,
      melds: st.melds.map(function (m) { return publicMeld(m, pidx, now, st.rules); }),
      discards: st.discards.map(function (d) { return { top: d.slice(-3), count: d.length }; }),
      drawCount: st.draw.length,
      turn: st.turn, dir: st.dir, phase: st.phase, mult: st.mult,
      tookDiscard: me && st.turn === pidx ? st.tookDiscard : null,
      canShow: !!(me && !me.shown && !me.discardedOnce && me.hand.some(function (t) { return !t.fake && t.c === st.indicator.c && t.n === st.indicator.n; })),
      cd: me ? { guard: Math.max(0, me.guardReady - now), fan: Math.max(0, me.fanReady - now), peek: Math.max(0, me.peekReady - now), foot: Math.max(0, me.footReady - now), tea: Math.max(0, st.teaReady - now), smoke: Math.max(0, me.smokeReady - now), accuse: Math.max(0, me.accuseReady - now) } : null,
      footGames: Object.keys(st.footGames).map(function (k) { var g = st.footGames[k]; return { pid: st.players[+k].id, partner: st.players[g.partner].id, stage: g.stage || 'carry', left: g.until === Infinity ? -1 : Math.max(0, g.until - now), putLeft: g.stage === 'wait' ? Math.max(0, st.rules.footPutMs - (now - g.waitAt)) : -1 }; }),
      footWait: me ? footWaiting(st, pidx) : false,
      lockedTile: me && st.footGames[pidx] ? st.footGames[pidx].tile : null,
      catPile: st.catPile.length,
      rules: Object.assign({}, st.rules),
      winner: st.winner, results: st.results
    };
  }

  function eventsFor(events, pid) {
    var out = [];
    events.forEach(function (e) {
      if (e.only && e.only !== pid) return;
      if (e.secret && e.pid !== pid) { var c = Object.assign({}, e); delete c.tile; out.push(c); return; }
      out.push(e);
    });
    return out;
  }

  var Okey = {
    COLORS: COLORS, COLOR_INFO: COLOR_INFO, DEFAULT_RULES: DEFAULT_RULES,
    createGame: createGame, partnerOf: partnerIdx, apply: apply, viewFor: viewFor, eventsFor: eventsFor, analyzeGroup: analyzeGroup, addTarget: addTarget,
    isJoker: isJoker, realJoker: realJoker, valueOf: valueOf, idxOf: idxOf, nextIdx: nextIdx, prevIdx: prevIdx, partnerIdx: partnerIdx, tileScore: tileScore,
    okeyOf: okeyOf, buildTiles: buildTiles, checkGroups: checkGroups, handValue: handValue
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Okey;
  root.KH = root.KH || {};
  root.KH.Okey = Okey;
})(typeof window !== 'undefined' ? window : globalThis);
