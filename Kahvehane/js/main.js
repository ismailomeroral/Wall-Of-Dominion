/* Kahvehane — uygulama: avatar stüdyosu, lobi, oyun istemcisi */
(function () {
  'use strict';
  var KH = window.KH, E = KH.Engine, A = KH.Avatar, C = KH.Cards, S = KH.Sfx, B = KH.Bot;
  var $ = function (id) { return document.getElementById(id); };

  // ================== yardımcılar ==================
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function uid() { return 'u' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  var toastT = null;
  function toast(msg, err) {
    var t = $('toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast' + (err ? ' err' : ''); }, 2600);
  }
  function show(screen) {
    ['home', 'lobby', 'game'].forEach(function (s) { $('screen-' + s).classList.toggle('active', s === screen); });
  }
  function modal(html, opts) {
    $('modal-box').innerHTML = html;
    $('modal').classList.remove('hidden');
    $('modal').onclick = function (e) { if (e.target === $('modal') && !(opts && opts.sticky)) closeModal(); };
  }
  function closeModal() { $('modal').classList.add('hidden'); $('modal-box').innerHTML = ''; }
  function fitCanvas(cv) {
    var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: r.width, h: r.height, d: d };
  }
  function drawHeadIcon(cv, av, opts) {
    var f = fitCanvas(cv), ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    var s = Math.min(f.w, f.h) / 250 * f.d;
    ctx.setTransform(s, 0, 0, s, cv.width / 2, cv.height * 0.72);
    A.drawFull(ctx, av, Object.assign({ arms: false }, opts || {}));
  }

  // ================== profil ==================
  var clientId = store('kh_client_id') || uid(); store('kh_client_id', clientId);
  var profile = store('kh_profile_v1');
  if (!profile || !profile.avatar) {
    var pr = A.PRESETS[Math.floor(Math.random() * A.PRESETS.length)];
    profile = { name: '', avatar: Object.assign({}, pr.av) };
  }
  profile.avatar = A.normalize(profile.avatar);
  function saveProfile() { store('kh_profile_v1', profile); }
  function myName() { return (profile.name || '').trim() || 'Misafir'; }

  var rules = Object.assign({}, E.DEFAULT_RULES, store('kh_rules_v1') || {});
  function saveRules() { store('kh_rules_v1', rules); }

  // ================== avatar sahnesi (önizleme) ==================
  var stage = { expr: 'normal', exprUntil: 0, blinkUntil: 0, nextBlink: 1200, look: 0, mx: 0, bubble: null };
  var REACT = [['happy', 'Çaylar benden!'], ['smug', 'Son kart bende…'], ['shock', 'Ne? +4 mü?'], ['angry', 'Yalan bu!'], ['happy', 'Tak tak!'], ['sad', 'Yine mi kaybettim?']];
  $('stage').addEventListener('click', function () {
    S.unlock();
    var r = REACT[Math.floor(Math.random() * REACT.length)];
    stage.expr = r[0]; stage.exprUntil = performance.now() + 1700; stage.bubble = { text: r[1], until: performance.now() + 1700 };
    S.click();
  });
  $('stage').addEventListener('mousemove', function (e) {
    var r = e.currentTarget.getBoundingClientRect(); stage.mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
  });
  function drawStage(t) {
    var cv = $('stage');
    if (!$('screen-home').classList.contains('active') || !cv.offsetParent) return;
    var f = fitCanvas(cv), ctx = cv.getContext('2d');
    var W = f.w, H = f.h, d = f.d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    // arka plan: duvar + çini + masa kenarı
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2c1810'); g.addColorStop(1, '#4a2c1a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var band = H * 0.42, bh = H * 0.06;
    ctx.fillStyle = '#e9e2d0'; ctx.fillRect(0, band, W, bh);
    for (var x = 0; x < W; x += bh) {
      ctx.strokeStyle = '#2a5ea8'; ctx.lineWidth = 1.5; ctx.strokeRect(x, band, bh, bh);
      ctx.fillStyle = '#2a5ea8'; ctx.beginPath(); ctx.arc(x + bh / 2, band + bh / 2, bh * 0.22, 0, 7); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(x + bh / 2, band + bh / 2, bh * 0.09, 0, 7); ctx.fill();
    }
    var lamp = ctx.createRadialGradient(W / 2, H * 0.1, 10, W / 2, H * 0.3, W * 0.8);
    lamp.addColorStop(0, 'rgba(255,200,120,.25)'); lamp.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = lamp; ctx.fillRect(0, 0, W, H);
    if (t > stage.nextBlink) { stage.blinkUntil = t + 130; stage.nextBlink = t + 2000 + Math.random() * 3000; }
    if (stage.exprUntil && t > stage.exprUntil) { stage.expr = 'normal'; stage.exprUntil = 0; }
    stage.look += (stage.mx - stage.look) * 0.08;
    var k = Math.min(W, H) / 400;
    var breath = Math.sin(t / 700) * 1.4;
    ctx.save();
    ctx.translate(W / 2, H * 0.62);
    ctx.scale(k, k);
    var av = profile.avatar;
    // sandalye
    ctx.fillStyle = '#5a3418'; ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 3;
    [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.rect(s * 72 - 7, -6, 14, 200); ctx.fill(); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-78, 6); ctx.quadraticCurveTo(0, -24, 78, 6); ctx.lineTo(78, 20); ctx.quadraticCurveTo(0, -10, -78, 20); ctx.closePath(); ctx.fillStyle = '#6b3e1c'; ctx.fill(); ctx.stroke();
    A.drawBack(ctx, av, { hx: stage.look * 6, hy: breath * 0.5, tilt: stage.look * 0.08 });
    A.drawTorso(ctx, av, { breath: breath * 0.4 });
    A.drawHead(ctx, av, { hx: stage.look * 6, hy: breath * 0.5, tilt: stage.look * 0.08, expr: stage.expr, blink: t < stage.blinkUntil, lookX: stage.look, lookY: 0.2 });
    ctx.restore();
    // masa kenarı
    var ty = H * 0.8;
    var tg = ctx.createLinearGradient(0, ty, 0, H); tg.addColorStop(0, '#8a4f24'); tg.addColorStop(0.18, '#5a3218'); tg.addColorStop(0.2, '#1f6b46'); tg.addColorStop(1, '#123f2a');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(-20, H + 10); ctx.lineTo(-20, ty + 10); ctx.quadraticCurveTo(W / 2, ty - 18, W + 20, ty + 10); ctx.lineTo(W + 20, H + 10); ctx.closePath(); ctx.fill();
    // eller ve kart yelpazesi
    ctx.save(); ctx.translate(W / 2, H * 0.62); ctx.scale(k, k);
    var sh = A.shoulders(av);
    var back = C.get(null);
    for (var i = 0; i < 5; i++) {
      ctx.save(); ctx.translate(-8, 150); ctx.rotate(-0.4 + i * 0.2); ctx.drawImage(back, -22, -78, 44, 66); ctx.restore();
    }
    [-1, 1].forEach(function (s) {
      var p0 = s < 0 ? sh.l : sh.r;
      var hx = s < 0 ? -40 : 30, hy = 150;
      var el = A.solveElbow(p0.x, p0.y, hx, hy, 64, 60, s < 0 ? -1 : 1);
      if ((el.x - 0) * s < 0) el = A.solveElbow(p0.x, p0.y, hx, hy, 64, 60, s < 0 ? 1 : -1);
      A.drawArm(ctx, av, p0.x, p0.y + breath * 0.4, el.x, el.y, hx, hy, 1);
      A.drawHand(ctx, av, hx, hy, s * 0.4, 1.05, { prop: s < 0, swing: Math.sin(t / 500) });
    });
    ctx.restore();
    // çay bardağı
    var gx = W * 0.84, gy = H * 0.9;
    ctx.fillStyle = '#f3efe6'; ctx.beginPath(); ctx.ellipse(gx, gy, 26, 8, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(gx - 12, gy - 2); ctx.quadraticCurveTo(gx - 6, gy - 20, gx - 12, gy - 40); ctx.lineTo(gx + 12, gy - 40); ctx.quadraticCurveTo(gx + 6, gy - 20, gx + 12, gy - 2); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(181,64,28,.9)'; ctx.fillRect(gx - 14, gy - 33, 28, 33); ctx.restore();
    ctx.globalAlpha = 0.25; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); for (var j = 0; j < 10; j++) { var yy = gy - 46 - j * 4, xx = gx + Math.sin(t / 800 + j * 0.6) * 4; if (j) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); } ctx.stroke();
    ctx.globalAlpha = 1;
    // balon
    if (stage.bubble && t < stage.bubble.until) {
      ctx.font = '800 15px Inter, sans-serif';
      var tw = ctx.measureText(stage.bubble.text).width + 24, bx = W * 0.62, by = H * 0.12;
      ctx.fillStyle = '#fbf4e6'; ctx.strokeStyle = '#2a1b14'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx - tw / 2, by, tw, 32, 14) : ctx.rect(bx - tw / 2, by, tw, 32); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a1b14'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(stage.bubble.text, bx, by + 16);
    }
    // isim
    var nm = myName();
    ctx.font = '700 15px Inter, sans-serif'; ctx.textAlign = 'center';
    var nw = ctx.measureText(nm).width + 28;
    ctx.fillStyle = 'rgba(20,10,5,.8)'; ctx.strokeStyle = 'rgba(225,180,74,.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W / 2 - nw / 2, 12, nw, 28, 14) : ctx.rect(W / 2 - nw / 2, 12, nw, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f6e7c8'; ctx.textBaseline = 'middle'; ctx.fillText(nm, W / 2, 26.5);
  }

  // ================== avatar editörü ==================
  var TABS = [{ id: 'hazir', label: '⭐ Hazır' }].concat(A.CATEGORIES.map(function (c) { return { id: c.id, label: c.label }; }));
  var curTab = 'hazir';
  var COLOR_FIELDS = { skin: 1, eyeColor: 1, hairColor: 1, hatColor: 1, outfitColor: 1, innerColor: 1 };
  var BODY_FIELDS = { body: 1, outfit: 1, accessory: 1, handProp: 1 };
  function renderTabs() {
    $('tabs').innerHTML = TABS.map(function (t) { return '<button type="button" role="tab" class="' + (t.id === curTab ? 'on' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>'; }).join('');
  }
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (!b) return; curTab = b.dataset.tab; renderTabs(); renderEditor(); S.click(); });

  function thumb(cv, av, field) {
    var f = fitCanvas(cv), ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    var body = BODY_FIELDS[field];
    var s = (body ? 0.27 : 0.6) * Math.min(f.w, f.h) / 72 * f.d;
    if (field === 'hat' || field === 'hair') s *= 0.8;
    if (field === 'handProp') {
      ctx.setTransform(s * 2.2, 0, 0, s * 2.2, cv.width / 2, cv.height * 0.35);
      A.drawHand(ctx, av, 0, 0, 0, 1, { prop: true });
      return;
    }
    var cy = body ? cv.height * 0.6 : cv.height * (field === 'hat' ? 0.62 : field === 'beard' ? 0.48 : 0.56);
    ctx.setTransform(s, 0, 0, s, cv.width / 2, cy - (body ? 0 : A.HEAD_Y * s));
    if (body) A.drawFull(ctx, av, { arms: false });
    else { A.drawBack(ctx, av); if (field === 'hair' || field === 'hat' || field === 'beard') { A.drawTorso(ctx, av); } A.drawHead(ctx, av); }
  }

  function renderEditor() {
    var el = $('editor');
    if (curTab === 'hazir') {
      el.innerHTML = '<div class="ed-section"><h4>Kahvehanenin müdavimleri — birini seç, sonra istediğin gibi değiştir</h4><div class="preset-grid">' +
        A.PRESETS.map(function (p, i) { return '<button type="button" class="preset" data-preset="' + i + '"><canvas></canvas>' + esc(p.name) + '</button>'; }).join('') + '</div></div>';
      el.querySelectorAll('.preset').forEach(function (b) { drawHeadIcon(b.querySelector('canvas'), A.PRESETS[+b.dataset.preset].av); });
      return;
    }
    var cat = A.CATEGORIES.filter(function (c) { return c.id === curTab; })[0];
    var html = '';
    cat.fields.forEach(function (fd) {
      var field = fd[0], opts = A.OPTIONS[field];
      html += '<div class="ed-section"><h4>' + fd[1] + '</h4>';
      if (COLOR_FIELDS[field]) {
        html += '<div class="sw-grid">' + opts.map(function (c) { return '<button type="button" class="sw' + (profile.avatar[field] === c ? ' on' : '') + '" style="background:' + c + '" data-field="' + field + '" data-val="' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div>';
      } else {
        html += '<div class="opt-grid">' + opts.map(function (o) { return '<button type="button" class="opt' + (profile.avatar[field] === o[0] ? ' on' : '') + '" data-field="' + field + '" data-val="' + o[0] + '"><canvas></canvas>' + esc(o[1]) + '</button>'; }).join('') + '</div>';
      }
      html += '</div>';
    });
    el.innerHTML = html;
    el.querySelectorAll('.opt').forEach(function (b) {
      var av = Object.assign({}, profile.avatar); av[b.dataset.field] = b.dataset.val;
      if (b.dataset.field === 'hair') av.hat = 'yok';
      thumb(b.querySelector('canvas'), av, b.dataset.field);
    });
  }
  $('editor').addEventListener('click', function (e) {
    var p = e.target.closest('[data-preset]');
    if (p) { var pr = A.PRESETS[+p.dataset.preset]; profile.avatar = A.normalize(pr.av); if (!profile.name) { profile.name = pr.name; $('name').value = pr.name; } saveProfile(); stage.expr = 'happy'; stage.exprUntil = performance.now() + 1000; S.click(); return; }
    var b = e.target.closest('[data-field]');
    if (!b) return;
    profile.avatar[b.dataset.field] = b.dataset.val;
    saveProfile(); S.click();
    var sec = b.parentNode;
    sec.querySelectorAll('.on').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on');
    // renk değişince küçük resimler de güncellensin
    clearTimeout(renderEditor._t); renderEditor._t = setTimeout(function () { var y = $('editor').scrollTop; renderEditor(); $('editor').scrollTop = y; }, 60);
  });
  $('btn-random').addEventListener('click', function () { profile.avatar = A.normalize(A.random()); saveProfile(); renderEditor(); stage.expr = 'happy'; stage.exprUntil = performance.now() + 900; S.unlock(); S.click(); });
  $('name').value = profile.name || '';
  $('name').addEventListener('input', function () { profile.name = $('name').value.slice(0, 18); saveProfile(); });

  // ================== kurallar formu ==================
  var RULE_INFO = [
    ['seri', 'Seri', 'Aynı sayılar (7-7-7) ya da aynı renkte ardışık (4-5-6) kartları tek seferde at.'],
    ['hedef', 'Hedefli atış', '+2/+4 cezasını istediğin oyuncuya at; o da elindeki cezayla sektirebilir.'],
    ['blof', 'Blöf', 'Kartını kapalı at. 4 saniye içinde biri "Yalan!" derse kart açılır.'],
    ['vur', 'Masaya vur', 'Tek kartın kalınca masaya vur; unutursan yakalanırsın (+2).']
  ];
  function rulesForm(container, r, editable, onChange) {
    var html = RULE_INFO.map(function (ri) {
      return '<label class="toggle' + (editable ? '' : ' disabled') + '"><input type="checkbox" data-rule="' + ri[0] + '"' + (r[ri[0]] ? ' checked' : '') + '><span class="sl"></span><span><b>' + ri[1] + '</b><small>' + ri[2] + '</small></span></label>';
    }).join('');
    html += '<div class="row"><label class="select-label">Tur süresi<select data-rule="turnSeconds"' + (editable ? '' : ' disabled') + '>' +
      [[0, 'Sınırsız'], [20, '20 sn'], [30, '30 sn'], [40, '40 sn'], [60, '60 sn']].map(function (o) { return '<option value="' + o[0] + '"' + (+r.turnSeconds === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="select-label">El<select data-rule="handSize"' + (editable ? '' : ' disabled') + '>' + [5, 7, 9].map(function (n) { return '<option value="' + n + '"' + (+r.handSize === n ? ' selected' : '') + '>' + n + ' kart</option>'; }).join('') + '</select></label></div>';
    container.innerHTML = html;
    container.onchange = function (e) {
      var k = e.target.dataset.rule; if (!k) return;
      r[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
      if (onChange) onChange(r);
    };
  }
  rulesForm($('rules-form'), rules, true, saveRules);

  function helpHtml() {
    return '<h2>Nasıl oynanır?</h2>' +
      '<p>Amaç elindeki kartları ilk bitiren olmak. Yerdeki kartla <b>aynı renkte</b> ya da <b>aynı sayıda/sembolde</b> bir kart atabilirsin. Uyan kartın yoksa desteden bir kart çek; yine atamıyorsan pas geç. <b>Pas</b> sıradakini atlatır, <b>Ters</b> yönü çevirir, <b>Renk Jokeri</b> rengi seçtirir, <b>+2 / +4</b> ceza verir.</p>' +
      '<div class="help-mech">' + RULE_INFO.map(function (r) { return '<div><b>' + r[1] + ':</b> ' + r[2] + '</div>'; }).join('') + '</div>' +
      '<p><b>Puan:</b> El bitince, kazanan diğerlerinin elindeki kartların puanını alır (sayılar kendi değeri, aksiyonlar 20, jokerler 50).</p>' +
      '<p><b>Kahvehane:</b> Önündeki çay bardağına (ya da ☕ düğmesine) tıkla, bir yudum al. Bardak bitince ocakçı tepsiyle gelip herkesin çayını tazeler. Yerde dolaşan Van kedisini sevebilir, raftaki radyoyu açıp sazı dinleyebilirsin.</p>' +
      '<p><b>Kısayollar:</b> Karta çift tıklayınca hemen atılır. Desteye tıklayınca kart çekilir. Sektirme ya da hedef seçerken masadaki oyuncuya tıkla.</p>' +
      '<div class="acts"><button class="primary" type="button" onclick="document.getElementById(\'modal\').classList.add(\'hidden\')">Anladım</button></div>';
  }
  $('btn-help').addEventListener('click', function () { modal(helpHtml()); });
  $('btn-help2').addEventListener('click', function () { modal(helpHtml()); });

  // ================== oyun istemcisi ==================
  var G = null; // aktif oyun oturumu

  function GameSession(opts) {
    this.mode = opts.mode;      // 'local' | 'host' | 'guest'
    this.me = opts.me;          // kendi pid
    this.sendAction = opts.sendAction;
    this.onExit = opts.onExit || function () {};
    this.view = null;
    this.queue = [];
    this.busy = false;
    this.sel = [];
    this.pendingPlay = null;
    this.handIds = [];
    this.hidden = {};
    var self = this;
    this.scene = new KH.Scene($('scene'), {
      getLocalCardRect: function (id) {
        var el = $('hand').querySelector('[data-id="' + id + '"]');
        if (!el) return null;
        var r = el.getBoundingClientRect(), sr = $('scene').getBoundingClientRect();
        return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
      },
      onLocalCardLanded: function (id, started) {
        if (started) { self.hidden[id] = true; var el = $('hand').querySelector('[data-id="' + id + '"]'); if (el) el.classList.add('gone'); }
      }
    });
    $('hud-mode').textContent = this.mode === 'local' ? 'Botlarla' : 'Online';
    show('game');
    setTimeout(function () { self.scene.resize(); self.layoutHand(); }, 30);
    this._resize = function () { self.scene.resize(); self.layoutHand(); };
    window.addEventListener('resize', this._resize);
  }

  GameSession.prototype.receive = function (msg) {
    this.queue.push(msg);
    this.pump();
  };

  GameSession.prototype.pump = function () {
    if (this.busy || !this.queue.length) return;
    var self = this, msg = this.queue.shift();
    this.busy = true;
    this.scene.speed = this.queue.length > 2 ? 2.2 : 1;
    var events = msg.events || [];
    var wasMyTurn = this.isMyTurn();
    var p = msg.resync ? Promise.resolve() : this.scene.runEvents(events, msg.view);
    p.catch(function (e) { console.error(e); }).then(function () {
      self.view = msg.view;
      self.scene.sync(msg.view);
      self.hidden = {};
      // seçimleri geçerli tut
      var ids = msg.view.hand.map(function (c) { return c.id; });
      self.sel = self.sel.filter(function (id) { return ids.indexOf(id) >= 0; });
      if (!self.isMyTurn() && !self.isPenaltyMe()) self.sel = [];
      self.render();
      if (!wasMyTurn && self.isMyTurn()) S.turn();
      if (msg.view.phase === 'over' && events.some(function (e) { return e.t === 'win'; })) setTimeout(function () { self.showRoundOver(); }, 900);
      if (events.some(function (e) { return e.t === 'deal'; })) closeModal();
      self.busy = false;
      self.pump();
    });
  };

  GameSession.prototype.isMyTurn = function () { var v = this.view; return !!v && v.phase === 'play' && v.turn === v.me; };
  GameSession.prototype.isPenaltyMe = function () { var v = this.view; return !!v && v.phase === 'penalty' && v.pending && v.pending.target === v.me; };

  // istemci tarafı doğrulama için sahte durum
  GameSession.prototype.pseudo = function () {
    var v = this.view;
    var players = v.players.map(function (p, i) { return { id: p.id, hand: i === v.me ? v.hand : [] }; });
    return { players: players, phase: v.phase, turn: v.turn, pending: v.pending, rules: v.rules, discard: v.pile, color: v.color, dir: v.dir };
  };

  GameSession.prototype.act = function (a) {
    a.pid = this.me;
    S.unlock();
    var r = this.sendAction(a);
    if (r && r.ok === false) this.hint(r.error, true);
  };

  GameSession.prototype.hint = function (txt, err) {
    var h = $('hint-line'); h.textContent = txt || ''; h.className = 'hint-line' + (err ? ' err' : '');
    if (err) { toast(txt, true); S.bad(); }
  };

  GameSession.prototype.sortedHand = function () {
    var order = { r: 0, b: 1, g: 2, y: 3, w: 4 }, vo = { skip: 10, rev: 11, '+2': 12, wild: 13, '+4': 14 };
    return this.view.hand.slice().sort(function (a, b) {
      if (order[a.c] !== order[b.c]) return order[a.c] - order[b.c];
      var av = E.isNum(a.v) ? +a.v : vo[a.v], bv = E.isNum(b.v) ? +b.v : vo[b.v];
      return av - bv || a.id - b.id;
    });
  };

  GameSession.prototype.render = function () {
    var v = this.view; if (!v) return;
    var self = this;
    var me = v.players[v.me];
    // durum çubuğu
    var st = $('status'), stx = $('status-text'), dot = $('status-dot');
    var actor = v.phase === 'penalty' && v.pending ? v.pending.target : v.turn;
    var ci = E.COLOR_INFO[v.color];
    dot.style.background = ci ? ci.hex : '#fff';
    st.className = 'status';
    if (v.phase === 'over') { stx.textContent = (v.players[v.winner] ? v.players[v.winner].name : '') + ' eli kazandı!'; }
    else if (v.phase === 'challenge') { stx.textContent = v.players[v.challenge.pid].name + ' kapalı attı — inanıyor musun?'; st.className = 'status alarm'; }
    else if (this.isPenaltyMe()) { stx.textContent = '+' + v.pending.amount + ' ceza sana geldi! Sektir ya da çek.'; st.className = 'status alarm'; }
    else if (v.phase === 'penalty') { stx.textContent = v.players[actor].name + ' cezaya karşılık veriyor (+' + v.pending.amount + ')'; }
    else if (this.isMyTurn()) { stx.textContent = 'Sıra sende · Renk: ' + (ci ? ci.name : ''); st.className = 'status me'; }
    else stx.textContent = 'Sıra: ' + v.players[actor].name + ' · Renk: ' + (ci ? ci.name : '');
    $('hud-round').textContent = 'El ' + v.round;
    $('me-line').textContent = (me ? me.name : '') + ' · ' + v.hand.length + ' kart · ' + (me ? me.score : 0) + ' puan';
    this.scene.deckActive = this.isMyTurn() && !v.drew;
    this.renderHand();
    this.renderActions();
  };

  GameSession.prototype.layoutHand = function () {
    var hand = $('hand'); if (!hand) return;
    var cards = hand.querySelectorAll('.card');
    var W = hand.clientWidth || window.innerWidth;
    var cw = Math.max(62, Math.min(108, W * 0.085, window.innerHeight * 0.13));
    hand.style.setProperty('--cw', cw + 'px');
    hand.style.setProperty('--hand-h', (cw * 1.5 + 22) + 'px');
    var n = cards.length;
    var maxW = Math.min(W - 24, 1100);
    var step = n > 1 ? Math.min(cw * 0.78, (maxW - cw) / (n - 1)) : 0;
    var total = cw + step * (n - 1);
    var x0 = (W - total) / 2;
    var spread = Math.min(0.5, n * 0.035);
    for (var i = 0; i < n; i++) {
      var el = cards[i];
      var t = n > 1 ? i / (n - 1) - 0.5 : 0;
      var rot = t * spread;
      var lift = el.classList.contains('sel') ? -26 : 0;
      var arc = Math.abs(t) * Math.abs(t) * 40;
      el.style.left = (x0 + i * step) + 'px';
      el.style.transform = 'translateY(' + (arc + lift) + 'px) rotate(' + rot + 'rad)';
      el.style.zIndex = i + 1;
    }
    if (this.scene) this.scene.localUiH = Math.max(200, document.querySelector('#screen-game .bottom').offsetHeight);
  };

  GameSession.prototype.renderHand = function () {
    var v = this.view, self = this;
    var hand = $('hand');
    var sorted = this.sortedHand();
    var ps = this.pseudo();
    var canAct = this.isMyTurn() || this.isPenaltyMe();
    var prevIds = this.handIds;
    this.handIds = sorted.map(function (c) { return c.id; });
    hand.innerHTML = sorted.map(function (c) {
      var ok = canAct && E.checkPlay(ps, v.me, [c.id]).ok;
      var si = self.sel.indexOf(c.id);
      var cls = 'card' + (canAct ? (ok ? ' playable' : ' dim') : '') + (si >= 0 ? ' sel' : '') + (prevIds.length && prevIds.indexOf(c.id) < 0 ? ' new' : '');
      return '<button type="button" class="' + cls + '" data-id="' + c.id + '" style="background-image:url(' + C.url(c) + ')" aria-label="' + esc(E.cardLabel(c)) + '">' + (si >= 0 && self.sel.length > 1 ? '<span class="ord">' + (si + 1) + '</span>' : '') + '</button>';
    }).join('');
    this.layoutHand();
  };

  GameSession.prototype.selectionCheck = function () {
    if (!this.sel.length) return null;
    return E.checkPlay(this.pseudo(), this.view.me, this.sel);
  };

  GameSession.prototype.renderActions = function () {
    var v = this.view, self = this, box = $('actions');
    var me = v.players[v.me];
    var btns = [];
    var chk = this.selectionCheck();
    var hintTxt = '';
    if (v.phase === 'challenge' && v.challenge && v.challenge.pid !== v.me) {
      btns.push(['pink pulse big', 'challenge', '🗣️ YALAN!']);
      hintTxt = v.players[v.challenge.pid].name + ' kartını kapalı attı. Yalan diyorsan bas! (Haksızsan +2)';
    } else if (v.phase === 'challenge') {
      hintTxt = 'Kartını kapalı attın… Bakalım biri itiraz edecek mi?';
    }
    if (this.isPenaltyMe()) {
      btns.push(['danger', 'play', '↩️ Sektir' + (this.sel.length ? ' (' + this.sel.length + ')' : ''), !(chk && chk.ok)]);
      btns.push(['secondary', 'accept', '🃏 Kabul et (+' + v.pending.amount + ' çek)']);
      hintTxt = chk && !chk.ok ? chk.error : (v.pending.kind === '+4' ? 'Elinde +4 varsa seçip sektirebilirsin.' : 'Elinde +2 ya da +4 varsa seçip sektirebilirsin.');
    } else if (this.isMyTurn()) {
      btns.push(['primary', 'play', '▶ Oyna' + (this.sel.length > 1 ? ' (' + this.sel.length + ')' : ''), !(chk && chk.ok)]);
      var one = this.sel.length === 1 ? v.hand.filter(function (c) { return c.id === self.sel[0]; })[0] : null;
      if (v.rules.blof && one && E.isNum(one.v)) btns.push(['pink', 'bluff', '🂠 Kapalı at']);
      if (!v.drew) btns.push(['secondary', 'draw', '🃏 Kart çek']);
      else btns.push(['ghost', 'pass', '⏭ Pas']);
      if (chk && !chk.ok) hintTxt = chk.error;
      else if (!this.sel.length) hintTxt = v.drew ? 'Çektiğin kartı ya da uyan bir kartı at, yoksa pas geç.' : (v.rules.seri ? 'Kart seç (seri için birden fazla). Çift tıklama hemen atar.' : 'Bir kart seç ya da desteden çek.');
    }
    if (v.rules.vur && me && v.hand.length <= 2 && v.hand.length > 0 && !me.called && v.phase !== 'over') {
      btns.push(['gold' + (v.vulnerable === v.me ? ' pulse' : ''), 'knock', '✊ Masaya vur!']);
    }
    if (v.vulnerable != null && v.vulnerable !== v.me && v.phase !== 'over') {
      btns.push(['danger pulse', 'catch', '🫵 Yakala: ' + v.players[v.vulnerable].name]);
    }
    if (v.phase === 'over') {
      btns.push(['gold', 'score', '🏆 Sonuçlar']);
    }
    box.innerHTML = btns.map(function (b) { return '<button type="button" class="' + b[0] + '" data-act="' + b[1] + '"' + (b[3] ? ' disabled' : '') + '>' + b[2] + '</button>'; }).join('');
    if (!this.targetMode) this.hint(hintTxt, false);
  };

  GameSession.prototype.onAction = function (what) {
    var v = this.view; if (!v) return;
    S.unlock();
    switch (what) {
      case 'play': this.tryPlay(this.sel.slice()); break;
      case 'bluff': if (this.sel.length === 1) { this.act({ type: 'bluff', card: this.sel[0] }); this.sel = []; } break;
      case 'draw': this.act({ type: 'draw' }); break;
      case 'pass': this.act({ type: 'pass' }); break;
      case 'accept': this.act({ type: 'accept' }); this.sel = []; break;
      case 'challenge': this.act({ type: 'challenge' }); break;
      case 'knock': this.act({ type: 'knock' }); break;
      case 'catch': if (v.vulnerable != null) this.act({ type: 'catch', target: v.players[v.vulnerable].id }); break;
      case 'score': this.showRoundOver(); break;
    }
  };

  GameSession.prototype.tryPlay = function (ids) {
    var self = this, v = this.view;
    var chk = E.checkPlay(this.pseudo(), v.me, ids);
    if (!chk.ok) { this.hint(chk.error, true); return; }
    var action = { type: 'play', cards: ids };
    var step2 = function () {
      if (chk.needsTarget) {
        self.pickTarget(function (pid) { action.target = pid; self.act(action); self.sel = []; });
      } else { self.act(action); self.sel = []; }
    };
    if (chk.needsColor) this.pickColor(function (c) { action.color = c; step2(); });
    else step2();
  };

  GameSession.prototype.pickColor = function (cb) {
    var html = '<h2>Renk seç</h2><div class="color-grid">' + E.COLORS.map(function (c) {
      var ci = E.COLOR_INFO[c];
      return '<button type="button" data-color="' + c + '" style="background:linear-gradient(180deg,' + ci.light + ',' + ci.hex + ' 45%,' + ci.dark + ')">' + ci.name + '</button>';
    }).join('') + '</div><div class="acts"><button class="ghost" type="button" data-color="">Vazgeç</button></div>';
    modal(html);
    $('modal-box').onclick = function (e) {
      var b = e.target.closest('[data-color]'); if (!b) return;
      closeModal(); $('modal-box').onclick = null;
      if (b.dataset.color) cb(b.dataset.color);
    };
  };

  GameSession.prototype.pickTarget = function (cb) {
    var v = this.view, self = this;
    var opps = v.players.filter(function (p, i) { return i !== v.me; });
    this.targetMode = cb;
    this.scene.targeting = opps.map(function (p) { return p.id; });
    $('target-chips').innerHTML = opps.map(function (p) { return '<button type="button" data-pid="' + esc(p.id) + '">' + esc(p.name) + ' · ' + p.count + '</button>'; }).join('');
    var tb = $('target-banner');
    tb.style.top = 'auto';
    tb.style.bottom = ($('hand').offsetHeight + 96) + 'px';
    tb.classList.remove('hidden');
    this.hint('Cezayı atacağın kişiye tıkla.', false);
  };
  GameSession.prototype.endTarget = function (pid) {
    var cb = this.targetMode;
    this.targetMode = null; this.scene.targeting = null;
    $('target-banner').classList.add('hidden');
    if (pid && cb) cb(pid);
    else this.render();
  };

  GameSession.prototype.showRoundOver = function () {
    var v = this.view; if (!v || v.phase !== 'over') return;
    var w = v.players[v.winner];
    var rows = v.players.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) { return b.p.score - a.p.score; });
    var canNext = this.mode !== 'guest';
    var html = '<div class="winner-hero"><canvas id="win-av"></canvas><div><h2>' + esc(w.name) + ' eli kazandı!</h2><p>Masadaki kartlardan <b>+' + v.lastPoints + '</b> puan topladı.</p></div></div>' +
      '<table class="score-table">' + rows.map(function (r) { return '<tr class="' + (r.i === v.winner ? 'win' : '') + '"><td>' + (r.i === v.winner ? '🏆 ' : '') + esc(r.p.name) + (r.p.isBot ? ' <small>(bot)</small>' : '') + '</td><td>' + r.p.score + '</td></tr>'; }).join('') + '</table>' +
      '<div class="acts"><button class="ghost" type="button" id="btn-ro-exit">Masadan kalk</button>' +
      (canNext ? '<button class="primary" type="button" id="btn-ro-next">Yeni el dağıt</button>' : '<button class="secondary" type="button" disabled>Oda sahibi yeni eli dağıtacak…</button>') + '</div>';
    modal(html);
    drawHeadIcon($('win-av'), w.avatar, { expr: 'happy' });
    var self = this;
    $('btn-ro-exit').onclick = function () { closeModal(); self.exit(); };
    if ($('btn-ro-next')) $('btn-ro-next').onclick = function () { closeModal(); self.nextRound(); };
  };

  GameSession.prototype.nextRound = function () { if (this.onNextRound) this.onNextRound(); };

  GameSession.prototype.emote = function (pid, text) { this.scene.say(pid, text, 2200); };

  // çay: bardak doluysa yudum al, boşsa ocakçıyı çağır
  GameSession.prototype.doTea = function () {
    S.unlock();
    var seat = this.scene.seatByPid[this.me];
    if (!seat) return;
    this.fxAs(this.me, seat.glass.level < 0.05 ? 'cay' : 'sip');
  };
  // fxAs(pid, kind): yerelde uygula + ağa yay (moda göre atanır)
  GameSession.prototype.fxAs = function (pid, kind) { this.scene.fx(pid, kind); };

  // botların ortam davranışı (yalnızca oyunu yöneten tarafta)
  GameSession.prototype.startAmbient = function (botIds) {
    var self = this;
    this.ambient = setInterval(function () {
      var sc = self.scene; if (!sc.view) return;
      var v = sc.view;
      botIds.forEach(function (pid) {
        var seat = sc.seatByPid[pid]; if (!seat) return;
        var acting = v.players[v.phase === 'penalty' && v.pending ? v.pending.target : v.turn];
        if (acting && acting.id === pid) return;
        if (seat.glass.level > 0.05 && Math.random() < 0.09) self.fxAs(pid, 'sip');
      });
      var thirsty = sc.seats.filter(function (s) { return s.glass.level < 0.26; }).length;
      if (thirsty && !sc.waiter && Math.random() < 0.18 + thirsty * 0.06) {
        var caller = botIds[Math.floor(Math.random() * botIds.length)];
        if (caller) self.fxAs(caller, 'cay');
      }
    }, 3500);
  };

  GameSession.prototype.exit = function () {
    clearInterval(this.ambient);
    S.toggleMusic && S.musicOn() && S.toggleMusic();
    window.removeEventListener('resize', this._resize);
    this.scene.destroy();
    this.endTarget(null);
    $('hand').innerHTML = ''; $('actions').innerHTML = '';
    G = null;
    this.onExit();
    show('home');
  };

  // ---- oyun ekranı olayları ----
  $('actions').addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b && G) G.onAction(b.dataset.act); });
  $('hand').addEventListener('click', function (e) {
    var b = e.target.closest('.card'); if (!b || !G || !G.view) return;
    var id = +b.dataset.id, v = G.view;
    if (!(G.isMyTurn() || G.isPenaltyMe())) { G.hint('Sıranı bekle.', false); return; }
    var i = G.sel.indexOf(id);
    if (i >= 0) G.sel.splice(i, 1);
    else if (!v.rules.seri) G.sel = [id];
    else G.sel.push(id);
    S.click();
    G.renderHand(); G.renderActions();
  });
  $('hand').addEventListener('dblclick', function (e) {
    var b = e.target.closest('.card'); if (!b || !G) return;
    var id = +b.dataset.id;
    if (G.sel.length > 1 && G.sel.indexOf(id) >= 0) G.tryPlay(G.sel.slice());
    else { G.sel = [id]; G.tryPlay([id]); }
  });
  var sceneCv = $('scene');
  sceneCv.addEventListener('click', function (e) {
    if (!G) return;
    var r = sceneCv.getBoundingClientRect();
    var h = G.scene.hitTest(e.clientX - r.left, e.clientY - r.top);
    if (!h) return;
    S.unlock();
    if (G.targetMode && h.type === 'player') { if (h.pid !== G.me) G.endTarget(h.pid); return; }
    if (h.type === 'myglass') { G.doTea(); return; }
    if (h.type === 'cat') { G.scene.petCat(); return; }
    if (h.type === 'radio') { var on = S.toggleMusic(); toast(on ? '📻 Radyo açıldı: kahvehane sazı' : '📻 Radyo kapandı'); return; }
    if (h.type === 'deck' && G.isMyTurn() && !G.view.drew) { G.act({ type: 'draw' }); return; }
    if (h.type === 'player' && G.view.vulnerable != null && G.view.players[G.view.vulnerable].id === h.pid && h.pid !== G.me) { G.onAction('catch'); return; }
  });
  sceneCv.addEventListener('mousemove', function (e) {
    if (!G) return;
    var r = sceneCv.getBoundingClientRect();
    var h = G.scene.hitTest(e.clientX - r.left, e.clientY - r.top);
    var pointer = h && ((h.type === 'deck' && G.scene.deckActive) || (h.type === 'player' && G.targetMode) || h.type === 'myglass' || h.type === 'cat' || h.type === 'radio');
    sceneCv.style.cursor = pointer ? 'pointer' : 'default';
  });
  $('target-chips').addEventListener('click', function (e) { var b = e.target.closest('[data-pid]'); if (b && G) G.endTarget(b.dataset.pid); });
  $('btn-cancel-target').addEventListener('click', function () { if (G) G.endTarget(null); });
  document.addEventListener('keydown', function (e) {
    if (!G) return;
    if (e.key === 'Escape') { if (G.targetMode) G.endTarget(null); closeModal(); }
    if (e.key === ' ' && G.view && G.view.phase === 'challenge' && G.view.challenge.pid !== G.view.me) { e.preventDefault(); G.onAction('challenge'); }
  });
  $('btn-sound').addEventListener('click', function () { S.setMuted(!S.isMuted()); $('btn-sound').textContent = S.isMuted() ? '🔇' : '🔊'; });
  $('btn-sound').textContent = S.isMuted() ? '🔇' : '🔊';
  $('btn-score').addEventListener('click', function () {
    if (!G || !G.view) return;
    var v = G.view;
    if (v.phase === 'over') return G.showRoundOver();
    modal('<h2>Puan tablosu</h2><table class="score-table">' + v.players.slice().sort(function (a, b) { return b.score - a.score; }).map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td>' + p.score + '</td></tr>'; }).join('') + '</table><div class="acts"><button class="primary" type="button" id="btn-close-m">Tamam</button></div>');
    $('btn-close-m').onclick = closeModal;
  });
  $('btn-exit').addEventListener('click', function () {
    if (!G) return;
    modal('<h2>Masadan kalk?</h2><p>' + (G.mode === 'host' ? 'Oda sahibisin; çıkarsan oda kapanır.' : 'Oyundan ayrılacaksın.') + '</p><div class="acts"><button class="ghost" type="button" id="btn-x-no">Kal</button><button class="danger" type="button" id="btn-x-yes">Kalk</button></div>');
    $('btn-x-no').onclick = closeModal;
    $('btn-x-yes').onclick = function () { closeModal(); if (G) G.exit(); };
  });
  var EMOTES = ['Çaylar benden! ☕', 'Hadi ama!', 'Şansa bak!', 'Az kaldı…', 'Kusura bakma 😅', 'Oley!', 'Ocakçı, bir çay!'];
  $('emote-menu').innerHTML = EMOTES.map(function (t) { return '<button type="button" data-emote="' + esc(t) + '">' + esc(t) + '</button>'; }).join('');
  $('btn-tea').addEventListener('click', function () { if (G) G.doTea(); });
  $('btn-emote').addEventListener('click', function () { $('emote-menu').classList.toggle('hidden'); });
  $('emote-menu').addEventListener('click', function (e) {
    var b = e.target.closest('[data-emote]'); if (!b || !G) return;
    $('emote-menu').classList.add('hidden');
    if (G.sendEmote) G.sendEmote(b.dataset.emote);
    if (/Ocakçı/.test(b.dataset.emote)) G.fxAs(G.me, 'cay');
  });

  // ================== YEREL (BOTLU) OYUN ==================
  function startLocal(count) {
    S.unlock();
    var presets = A.PRESETS.slice().sort(function () { return Math.random() - 0.5; });
    var players = [{ id: clientId, name: myName(), avatar: profile.avatar, isBot: false }];
    for (var i = 1; i < count; i++) { var pr = presets[i - 1]; players.push({ id: 'bot' + i, name: pr.name, avatar: pr.av, isBot: true }); }
    var host;
    G = new GameSession({
      mode: 'local', me: clientId,
      sendAction: function (a) { return host.dispatch(a); }
    });
    var sess = G;
    host = new KH.GameHost({
      players: players, rules: Object.assign({}, rules),
      onUpdate: function (events, h) { sess.receive({ view: h.viewFor(clientId), events: E.eventsFor(events, clientId) }); }
    });
    sess.onNextRound = function () { host.startRound(); };
    window.__KH.host = host;
    sess.sendEmote = function (t) { sess.emote(clientId, t); };
    sess.onExit = function () { host.destroy(); };
    sess.startAmbient(players.filter(function (p) { return p.isBot; }).map(function (p) { return p.id; }));
    C.ready().then(function () { host.startRound(); });
  }
  $('btn-bots').addEventListener('click', function () { startLocal(+$('bot-count').value); });

  // ================== ONLİNE ==================
  var net = null;     // oda sahibi ya da misafir bağlantısı
  var lobby = null;   // { role, code, members, rules, hostPid }

  function lobbyMembersPublic() {
    return lobby.members.map(function (m) { return { pid: m.pid, name: m.name, avatar: m.avatar, isBot: m.isBot, online: m.online !== false }; });
  }

  function renderLobby() {
    if (!lobby) return;
    var isHost = lobby.role === 'host';
    $('room-code').textContent = lobby.code || '—';
    $('lobby-status').textContent = isHost ? 'Arkadaşlarına kodu ya da davet linkini gönder. 2–6 kişi oynanır; boş yerlere bot ekleyebilirsin.' : 'Oda sahibinin masayı başlatması bekleniyor…';
    var html = lobby.members.map(function (m, i) {
      return '<div class="seat"><canvas data-av="' + i + '"></canvas><div class="nm">' + esc(m.name) + (m.pid === lobby.hostPid ? ' 👑' : '') + '</div><div class="tg">' + (m.isBot ? 'Bot' : (m.pid === clientId ? 'Sen' : (m.online === false ? 'Bağlantı yok' : 'Oyuncu'))) + '</div>' +
        (isHost && m.pid !== clientId ? '<button class="ghost small kick" type="button" data-kick="' + esc(m.pid) + '">✕</button>' : '') + '</div>';
    }).join('');
    for (var k = lobby.members.length; k < 6; k++) html += '<div class="seat empty">Boş sandalye</div>';
    $('lobby-seats').innerHTML = html;
    $('lobby-seats').querySelectorAll('canvas[data-av]').forEach(function (cv) { drawHeadIcon(cv, lobby.members[+cv.dataset.av].avatar); });
    $('lobby-host-tools').style.display = isHost ? '' : 'none';
    $('btn-start').style.display = isHost ? '' : 'none';
    $('btn-start').disabled = lobby.members.length < 2;
    rulesForm($('lobby-rules'), lobby.rules, isHost, function () { saveRules(); broadcastLobby(); });
    if (!isHost) {
      $('lobby-host-tools').style.display = '';
      $('btn-add-bot').style.display = 'none';
    } else $('btn-add-bot').style.display = '';
  }

  function broadcastLobby() {
    if (!lobby || lobby.role !== 'host' || !net) return;
    net.broadcast({ t: 'lobby', code: lobby.code, members: lobbyMembersPublic(), rules: lobby.rules, hostPid: lobby.hostPid });
    renderLobby();
  }

  function leaveOnline(msg) {
    if (G) { var g = G; g.onExit = function () {}; g.exit(); }
    if (lobby && lobby.host) lobby.host.destroy();
    if (net) net.close();
    net = null; lobby = null;
    show('home');
    if (msg) toast(msg, true);
    history.replaceState(null, '', location.pathname + location.search.replace(/([?&])oda=[^&]*&?/, '$1').replace(/[?&]$/, ''));
  }

  // ---- oda sahibi ----
  function startHosting() {
    S.unlock();
    if (!KH.Net.available()) { toast('Online oyun için PeerJS yüklenemedi. İnternet bağlantını kontrol et.', true); return; }
    lobby = { role: 'host', code: null, members: [{ pid: clientId, name: myName(), avatar: profile.avatar, isBot: false, conn: null }], rules: Object.assign({}, rules), hostPid: clientId, started: false, host: null };
    show('lobby'); renderLobby();
    $('lobby-status').textContent = 'Oda açılıyor…';
    net = KH.Net.host({
      onOpen: function (code) { lobby.code = code; renderLobby(); },
      onConn: function () {},
      onData: function (conn, m) { hostOnData(conn, m); },
      onClose: function (conn) { hostOnClose(conn); },
      onError: function (msg) { leaveOnline(msg); }
    });
  }

  function memberByConn(conn) { return lobby && lobby.members.filter(function (m) { return m.conn === conn; })[0]; }

  function hostOnData(conn, m) {
    if (!lobby || !m || !m.t) return;
    if (m.t === 'hello') {
      var existing = lobby.members.filter(function (x) { return x.pid === m.clientId; })[0];
      if (lobby.started) {
        if (!existing) { net.send(conn, { t: 'reject', msg: 'Bu masada oyun başladı. Bir sonraki odaya!' }); return; }
        existing.conn = conn; existing.online = true;
        lobby.host.setAuto(existing.pid, false);
        net.send(conn, { t: 'start', code: lobby.code });
        net.send(conn, { t: 'state', view: lobby.host.viewFor(existing.pid), events: [], resync: true });
        return;
      }
      if (existing) { existing.conn = conn; existing.name = String(m.name || 'Misafir').slice(0, 18); existing.avatar = A.normalize(m.avatar); existing.online = true; }
      else {
        if (lobby.members.length >= 6) { net.send(conn, { t: 'reject', msg: 'Masa dolu (6 kişi).' }); return; }
        lobby.members.push({ pid: m.clientId, name: String(m.name || 'Misafir').slice(0, 18), avatar: A.normalize(m.avatar), isBot: false, conn: conn });
      }
      S.turn();
      broadcastLobby();
      return;
    }
    var mem = memberByConn(conn);
    if (!mem) return;
    if (m.t === 'act' && lobby.started && lobby.host) {
      var a = Object.assign({}, m.a, { pid: mem.pid });
      if (a.type === 'resolveChallenge') return;
      var r = lobby.host.dispatch(a);
      if (!r.ok) net.send(conn, { t: 'err', msg: r.error });
    } else if (m.t === 'fx' && (m.kind === 'sip' || m.kind === 'cay')) {
      if (G) G.scene.fx(mem.pid, m.kind);
      net.conns.forEach(function (c) { if (c !== conn) net.send(c, { t: 'fx', pid: mem.pid, kind: m.kind }); });
    } else if (m.t === 'emote') {
      var text = String(m.text || '').slice(0, 40);
      net.broadcast({ t: 'emote', pid: mem.pid, text: text });
      if (G) G.emote(mem.pid, text);
    }
  }

  function hostOnClose(conn) {
    var mem = memberByConn(conn);
    if (!mem || !lobby) return;
    mem.conn = null;
    if (lobby.started) { mem.online = false; lobby.host.setAuto(mem.pid, true); }
    else { lobby.members = lobby.members.filter(function (x) { return x !== mem; }); broadcastLobby(); }
  }

  $('btn-add-bot').addEventListener('click', function () {
    if (!lobby || lobby.role !== 'host' || lobby.members.length >= 6) return;
    var used = lobby.members.map(function (m) { return m.name; });
    var pr = A.PRESETS.filter(function (p) { return used.indexOf(p.name) < 0; })[0] || A.PRESETS[0];
    lobby.members.push({ pid: 'bot-' + uid(), name: pr.name, avatar: pr.av, isBot: true });
    broadcastLobby();
  });
  $('lobby-seats').addEventListener('click', function (e) {
    var b = e.target.closest('[data-kick]'); if (!b || !lobby || lobby.role !== 'host') return;
    var mem = lobby.members.filter(function (m) { return m.pid === b.dataset.kick; })[0];
    if (!mem) return;
    if (mem.conn) { net.send(mem.conn, { t: 'reject', msg: 'Oda sahibi seni masadan kaldırdı.' }); }
    lobby.members = lobby.members.filter(function (m) { return m !== mem; });
    broadcastLobby();
  });
  $('btn-start').addEventListener('click', function () {
    if (!lobby || lobby.role !== 'host' || lobby.members.length < 2) return;
    lobby.started = true;
    store('kh_rules_v1', lobby.rules);
    net.broadcast({ t: 'start', code: lobby.code });
    G = new GameSession({ mode: 'host', me: clientId, sendAction: function (a) { return lobby.host.dispatch(a); } });
    var sess = G;
    $('hud-mode').textContent = 'Oda ' + lobby.code;
    var host = lobby.host = new KH.GameHost({
      players: lobby.members.map(function (m) { return { id: m.pid, name: m.name, avatar: m.avatar, isBot: m.isBot }; }),
      rules: Object.assign({}, lobby.rules),
      onUpdate: function (events, h) {
        sess.receive({ view: h.viewFor(clientId), events: E.eventsFor(events, clientId) });
        lobby.members.forEach(function (m) {
          if (m.conn) net.send(m.conn, { t: 'state', view: h.viewFor(m.pid), events: E.eventsFor(events, m.pid) });
        });
      }
    });
    sess.onNextRound = function () { host.startRound(); };
    sess.sendEmote = function (t) { net.broadcast({ t: 'emote', pid: clientId, text: t }); sess.emote(clientId, t); };
    sess.onExit = function () { leaveOnline(null); };
    sess.fxAs = function (pid, kind) { if (sess.scene.fx(pid, kind) !== false) net.broadcast({ t: 'fx', pid: pid, kind: kind }); };
    sess.startAmbient(lobby.members.filter(function (m) { return m.isBot; }).map(function (m) { return m.pid; }));
    C.ready().then(function () { host.startRound(); });
  });

  // ---- misafir ----
  function joinRoom(code) {
    S.unlock();
    code = KH.Net.normCode(code);
    if (code.length < 4) { toast('Geçerli bir oda kodu gir.', true); return; }
    if (!KH.Net.available()) { toast('Online oyun için PeerJS yüklenemedi. İnternet bağlantını kontrol et.', true); return; }
    lobby = { role: 'guest', code: code, members: [], rules: Object.assign({}, rules), hostPid: null };
    show('lobby'); renderLobby();
    $('lobby-status').textContent = 'Odaya bağlanılıyor…';
    net = KH.Net.join(code, {
      onOpen: function () { net.send({ t: 'hello', clientId: clientId, name: myName(), avatar: profile.avatar }); },
      onData: guestOnData,
      onClose: function () { leaveOnline('Oda sahibiyle bağlantı koptu.'); },
      onError: function (msg) { leaveOnline(msg); }
    });
  }

  function guestOnData(m) {
    if (!m || !m.t || !lobby) return;
    if (m.t === 'lobby') {
      lobby.members = m.members; lobby.rules = m.rules; lobby.hostPid = m.hostPid; lobby.code = m.code;
      if (!G) { show('lobby'); renderLobby(); }
    } else if (m.t === 'reject') {
      leaveOnline(m.msg);
    } else if (m.t === 'start') {
      if (!G) {
        G = new GameSession({ mode: 'guest', me: clientId, sendAction: function (a) { net.send({ t: 'act', a: a }); return { ok: true }; } });
        $('hud-mode').textContent = 'Oda ' + lobby.code;
        G.sendEmote = function (t) { net.send({ t: 'emote', text: t }); };
        G.fxAs = function (pid, kind) { if (G.scene.fx(pid, kind) !== false) net.send({ t: 'fx', kind: kind }); };
        G.onExit = function () { leaveOnline(null); };
      }
    } else if (m.t === 'state') {
      if (!G) guestOnData({ t: 'start' });
      if (m.events && m.events.some(function (e) { return e.t === 'deal'; })) C.ready();
      G.receive({ view: m.view, events: m.events, resync: m.resync });
    } else if (m.t === 'err') {
      if (G) G.hint(m.msg, true);
    } else if (m.t === 'emote') {
      if (G) G.emote(m.pid, m.text);
    } else if (m.t === 'fx') {
      if (G) G.scene.fx(m.pid, m.kind);
    }
  }

  $('btn-host').addEventListener('click', startHosting);
  $('btn-join').addEventListener('click', function () { joinRoom($('join-code').value); });
  $('join-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') joinRoom($('join-code').value); });
  $('btn-leave-lobby').addEventListener('click', function () { leaveOnline(null); });
  function inviteLink() { return location.origin + location.pathname + '?oda=' + (lobby && lobby.code); }
  function copy(text, ok) {
    var done = function () { toast(ok); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { prompt('Kopyala:', text); });
    else prompt('Kopyala:', text);
  }
  $('btn-copy-code').addEventListener('click', function () { if (lobby && lobby.code) copy(lobby.code, 'Oda kodu kopyalandı'); });
  $('btn-copy-link').addEventListener('click', function () { if (lobby && lobby.code) copy(inviteLink(), 'Davet linki kopyalandı'); });

  // ================== başlangıç ==================
  renderTabs();
  C.ready().then(function () { renderEditor(); });
  renderEditor();
  (function loop(t) { drawStage(t); requestAnimationFrame(loop); })(0);
  var q = new URLSearchParams(location.search);
  if (q.get('oda')) {
    $('join-code').value = KH.Net.normCode(q.get('oda'));
    toast('Davet kodu dolduruldu. Karakterini seç ve "Katıl"a bas!');
  }
  window.addEventListener('resize', function () { if ($('screen-home').classList.contains('active') && curTab !== 'hazir') renderEditor(); });
  // test kancası
  window.__KH = { get G() { return G; }, startLocal: startLocal, profile: profile, joinRoom: joinRoom, startHosting: startHosting, get lobby() { return lobby; } };
})();
