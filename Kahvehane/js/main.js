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
    if (G) G._openConfirm = null;   // Enter onayı yalnızca onu açan pencereye aittir
    $('modal-box').innerHTML = html;
    $('modal').classList.remove('hidden');
    $('modal').onclick = function (e) { if (e.target === $('modal') && !(opts && opts.sticky)) closeModal(); };
  }
  function closeModal() { if (G) G._openConfirm = null; $('modal').classList.add('hidden'); $('modal-box').innerHTML = ''; }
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
  var OK = KH.Okey, OB = KH.OkeyBot, TL = KH.Tiles, KU = KH.Kule;
  var kuleRules = Object.assign({}, KU.DEFAULT_RULES, store('kh_kule_rules_v1') || {});
  function saveKuleRules() { store('kh_kule_rules_v1', kuleRules); }
  var okeyRules = Object.assign({}, OK.DEFAULT_RULES, store('kh_okey_rules_v1') || {});
  function saveOkeyRules() { store('kh_okey_rules_v1', okeyRules); }
  var gameMode = ['okey', 'kule'].indexOf(store('kh_mode')) >= 0 ? store('kh_mode') : 'kart';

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
  var OKEY_RULE_INFO = [
    ['katlamali', 'Katlamalı', 'Çiftten açan, okey atarak biten ya da elden biten cezaları ikiye katlar.'],
    ['esli', 'Eşli (2’ye 2)', 'Karşılıklı oturanlar eştir; puanlar takım olarak toplanır. Ayak altından taş paslaşabilirsiniz.'],
    ['hile', 'Hileler & suçlama', 'Nargile dumanında taş çal, eşine masanın altından taş ver. Son 5 sn içinde hile yapanı suçlarsan o +101 yer; haksızsan sen yersin.']
  ];
  function okeyRulesForm(container, r, editable, onChange) {
    var html = OKEY_RULE_INFO.map(function (ri) {
      return '<label class="toggle' + (editable ? '' : ' disabled') + '"><input type="checkbox" data-rule="' + ri[0] + '"' + (r[ri[0]] ? ' checked' : '') + '><span class="sl"></span><span><b>' + ri[1] + '</b><small>' + ri[2] + '</small></span></label>';
    }).join('');
    html += '<div class="row"><label class="select-label">Tur süresi<select data-rule="turnSeconds"' + (editable ? '' : ' disabled') + '>' +
      [[0, 'Sınırsız'], [30, '30 sn'], [45, '45 sn'], [60, '60 sn'], [90, '90 sn']].map(function (o) { return '<option value="' + o[0] + '"' + (+r.turnSeconds === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>';
    container.innerHTML = html;
    container.onchange = function (e) {
      var k = e.target.dataset.rule; if (!k) return;
      r[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
      if (onChange) onChange(r);
    };
  }
  function kuleRulesForm(container, r, editable, onChange) {
    var dis = editable ? '' : ' disabled';
    var html = '<div class="kule-types">' + Object.keys(KU.TYPES).map(function (k) {
      var t = KU.TYPES[k];
      return '<label class="ktype' + (r.tur === k ? ' on' : '') + (editable ? '' : ' disabled') + '"><input type="radio" name="kt" data-rule="tur" value="' + k + '"' + (r.tur === k ? ' checked' : '') + dis + '><b>' + t.name + '</b><small>' + t.desc + '</small></label>';
    }).join('') + '</div>';
    html += '<label class="toggle' + (editable ? '' : ' disabled') + '"><input type="checkbox" data-rule="kart"' + (r.kart ? ' checked' : '') + '><span class="sl"></span><span><b>Kahvehane kartları</b><small>Çay Molası, Ters Köşe, Parkinsonlu Eller, Bi\' Tane Daha!, Masaya Yumruk, Fokur Fokur, Bir Elin Cebinde, Aynen İade</small></span></label>';
    html += '<div class="row"><label class="select-label">Kule<select data-rule="kat"' + dis + '>' + [[12, '12 kat (hızlı)'], [15, '15 kat'], [18, '18 kat (klasik)']].map(function (o) { return '<option value="' + o[0] + '"' + (+r.kat === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="select-label">Tur süresi<select data-rule="turnSeconds"' + dis + '>' + [[0, 'Sınırsız'], [30, '30 sn'], [45, '45 sn'], [60, '60 sn']].map(function (o) { return '<option value="' + o[0] + '"' + (+r.turnSeconds === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      (r.tur === 'puanli' ? '<label class="select-label">El<select data-rule="rounds"' + dis + '>' + [2, 3, 5].map(function (n) { return '<option value="' + n + '"' + (+r.rounds === n ? ' selected' : '') + '>' + n + ' el</option>'; }).join('') + '</select></label>' : '') + '</div>';
    container.innerHTML = html;
    container.onchange = function (e) {
      var k = e.target.dataset.rule; if (!k) return;
      r[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'radio' ? e.target.value : +e.target.value;
      if (onChange) onChange(r);
      if (k === 'tur') kuleRulesForm(container, r, editable, onChange);
    };
  }
  function renderHomeMode() {
    $('mode-switch').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === gameMode); });
    var sel = $('bot-count'), cur = +sel.value;
    var opts = gameMode === 'okey' ? [2, 3, 4] : [2, 3, 4, 5, 6];
    if (gameMode === 'kule') opts = [2, 3, 4, 5, 6];
    sel.innerHTML = opts.map(function (n) { return '<option value="' + n + '">' + n + ' kişi</option>'; }).join('');
    sel.value = gameMode === 'okey' ? '4' : String(opts.indexOf(cur) >= 0 ? cur : 4);
    if (gameMode === 'okey') okeyRulesForm($('rules-form'), okeyRules, true, saveOkeyRules);
    else if (gameMode === 'kule') { kuleRulesForm($('rules-form'), kuleRules, true, saveKuleRules); sel.value = '3'; }
    else rulesForm($('rules-form'), rules, true, saveRules);
  }
  $('mode-switch').addEventListener('click', function (e) {
    var b = e.target.closest('[data-mode]'); if (!b) return;
    gameMode = b.dataset.mode; store('kh_mode', gameMode); S.click(); renderHomeMode();
  });
  renderHomeMode();

  function okeyHelpHtml() {
    return '<h2>101 Okey</h2>' +
      '<p><b>Taşlar:</b> 4 renk × 1–13 × 2 + 2 sahte okey. Ortadaki <b>göstergenin bir üstü okeydir</b> (13 → 1). Okey her taşın yerine geçer; sahte okey, okey taşının değerini alır.</p>' +
      '<p><b>Sıra:</b> Desteden ya da solundakinin attığı taştan (yandan) çek, sonra sağına bir taş at. Başlayan 22 taşla doğrudan atar.</p>' +
      '<p><b>Açmak:</b> Perlerin (aynı sayı farklı renk, 3–4 taş) ve serilerin (aynı renk ardışık, 3+ taş; 13’ten sonra taş gelmez) toplamı <b>en az 101</b> olmalı ya da <b>en az 5 çift</b>. Istakanda taşları aralarında boşluk bırakarak grupla; “Aç” düğmesi bu grupları okur. “Seri diz” / “Çift diz” senin için gruplar.</p>' +
      '<p><b>Açtıktan sonra:</b> yeni per indirebilir, masadaki perlere taş işleyebilirsin (taşı pere sürükle). Masadaki okeyin yerine gerçek taşı koyarsan okeyi alırsın.</p>' +
      '<div class="help-mech"><div><b>Cezalar (+101):</b> işlek taş atmak, okey atmak, yandan alıp o tur açamamak.</div><div><b>Gösterge:</b> ilk taşını atmadan göstergeyi gösterirsen −101.</div>' +
      '<div><b>Puan (düşük iyi):</b> biten −101; açamayan +202; açan elinde kalanın toplamı (okey 101). Çiftten açanınki ×2. Katlamalı: çift açma, okeyle bitirme, elden bitirme çarpanı ikiye katlar.</div>' +
      '<div><b>Istaka:</b> taşları sürükle, araya bırakınca komşular kayar. Birkaç taşı seçip birlikte taşıyabilirsin. Desteden ya da yandan aldığın taşı ıstakada istediğin yere sürükle. Grupların altında toplamları yazar.</div>' +
      '<div><b>Sıra adımları:</b> ① Taş al → ② Diz / Aç / İşle → ③ “Buraya at” yuvasına taş at.</div></div>' +
      '<h3 style="margin-top:12px">Hileler (kısayollar)</h3><div class="help-mech">' +
      '<div><b>💨 Nargile (N ya da nargileye tıkla):</b> içen dumanı masaya üfler; masanın üstü sise gömülür, herkes sisli görür (8 sn). İçen kişi bir taşını desteye ya da bir rakibe sürükleyip değiştirir. Uzanan elin yalnızca dumanda gölgesi görünür; boşa sürükleyip şaşırtmaca da yapabilirsin.</div>' +
      '<div><b>🛡 Istakanı koru (Space ya da ıstakanın üst çıtasına tıkla):</b> elini ıstakanın üstüne kapat; o sırada çalmaya gelenin eline şaplak!</div>' +
      '<div><b>🌬 Dumanı dağıt (F ya da sise tıkla):</b> eline aldığın gazeteyle dumanı kısa süre dağıt.</div>' +
      '<div><b>🦶 Ayak altı (taş seç + A, eşli):</b> masa ve ıstaka biraz yukarı kayar, sadece dizlerini görürsün: fareyle körlemesine eşine uzan. Eşinin ıstakası sallanır, ayağın ıstakasının ardından görünür; o da taşı parmaklarının arasından ıstakasına sürükleyip alır, sonra karşılığında kendi taşlarından birini ayağın üstüne sürükleyip koyar (20 sn içinde koymazsa en gereksiz taşı kendiliğinden gider; koymadan taş atamaz). Ses ya da uyarı yok: ayağın geldiğini veren oyuncunun beden dilinden anlarsın (sandalyede aşağı kayar, gözleri aşağıda, ayağı oynadıkça kıpırdar). Eşin alana kadar ayak bekler; Esc ile ayağını çekersin. Ayak bir rakibin ıstakasına uzanırsa o yakalar: +101 ceza, taş sende kalır. Kedi, garson ya da başka bir ayak çarparsa ayağın geri itilir; iki taş aynı anda dolaşırsa yanlış kişiye gidebilir. Taş asla yere düşmez.</div>' +
      '<div><b>👀 Masaya eğil (E ya da masanın kenarına tıkla):</b> masa yukarı kayar, altta çıplak ayaklar görünür; taş taşıyan ayağa çarpıp geri it (şüphe barı dolar).</div>' +
      '<div><b>🙃 Ters okey (taş seç + R ya da sağ tık):</b> taşı okey diye kapalı koyarsın; açarken/işlerken okey sayılır. Masadaki bütün okeyler ters durur. 20 sn içinde kapalı taşa tıklayıp itiraz edilebilir: sahteyse koyan +101, itiraz eden −51; gerçek okeyse itiraz eden +101.</div>' +
      '<div><b>Avatarlara tıkla / G:</b> kaş-göz yap (göz kırp, kaş kaldır, gözle işaret…), suçla, (dumandaysan) çal, (eşinse) ayak altından ver. Bot eşine göz kırparsan ya da burnunu kaşırsan sana masanın altından taş uzatır; “şşş” yaparsan bir süre kimseyi ispiyonlamaz.</div>' +
      '<div><b>☝️ Suçla (Q):</b> son 5 saniyede hile yapanı yakalarsan o +101 yer, sen −51 kazanırsın; haksızsan +101 senin. Suçlamada VAR tekrarı oyunun içinde oynar: dumansız masada hileli el ya da masa altındaki ayak yeniden gösterilir. Şüphe barı ≥70 olanın cezası ×2.</div>' +
      '<div><b>☕ Çay (T):</b> ocakçıdan çay iste. Ocakçı ara ara masaya bakar; hileyi o anda görürse kendisi yakalar. El sonunda en çok puanı alan çayları öder (çay defteri).</div>' +
      '<div><b>Yancı:</b> birinin yanına oturan seyirci. Oturduğu kişinin taşlarını görür, fısıldar, tost söyler, istediğini (patronu dahil) ispiyonlar; yanılırsa cezayı patronu yer.</div></div>' +
      '<div class="acts"><button class="primary" type="button" onclick="document.getElementById(\'modal\').classList.add(\'hidden\')">Anladım</button></div>';
  }
  function kuleHelpHtml() {
    return '<h2>Kule</h2><p>Kahvehane masasında ahşap bir kule. Sırası gelen <b>bir blok çeker ve en üste koyar</b>. Kuleyi deviren kaybeder.</p>' +
      '<div class="help-mech"><div><b>🔍 Yakın plan:</b> sıra sana gelince kule tam ekran açılır. Boşlukta sürükleyerek kulenin etrafında dönersin; sağ tık / Shift+sürükle / iki parmakla kaydırır, tekerlek ya da sıkıştırmayla yakınlaşırsın. Sağdaki düğmeler: döndür, eğ, yakınlaş, tepeye bak, ortala. Esc ile masaya dönersin, 🔍 ile geri açarsın.</div>' +
      '<div><b>Blok çekmek:</b> bir bloğun ucuna bas, basılı tutup blok boyunca sürükle: parmağın bloğu ucundan <b>iter</b>. Blok diğer taraftan çıkmaya başlar; ucu dışarı taşınca (✋ tutabilirsin) o ucundan tutup <b>çekebilirsin</b>. Yandaki gösterge direnci gösterir: yeşil = kayıyor (gevşek), kırmızı = sıkı. Sıkı bloğu zorlarsan kule kıpırdar; bırakıp başka blok yokla. Üst katlardaki bloklar daha kolay kayar. En üst iki kattan blok alınmaz.</div>' +
      '<div><b>Üste koymak:</b> blok kuleden çıkınca elinde kalır; en üstteki parlayan yuvaya götürüp tıkla. Kule birkaç saniye ayakta kalırsa sıra geçer ve bir kart çekersin. <b>Yalnızca koyduğun blok düşerse</b> (kule ayaktaysa) eline geri gelir, tekrar koyarsın; elinden kayıp düşen blok da öyle.</div>' +
      '<div><b>Tablayı döndür:</b> boş yere basılı tutup sürükle, ⟲ ⟳ düğmeleri ya da ← → tuşları.</div>' +
      '<div><b>Türler:</b> ' + Object.keys(KU.TYPES).map(function (k) { return KU.TYPES[k].name + ' – ' + KU.TYPES[k].desc; }).join(' · ') + '</div></div>' +
      '<h3 style="margin-top:12px">Kahvehane kartları</h3><div class="help-mech">' + Object.keys(KU.CARDS).map(function (k) { var c = KU.CARDS[k]; return '<div><b>' + c.ico + ' ' + c.name + ':</b> ' + c.desc + '</div>'; }).join('') + '</div>' +
      '<p><b>Kaş-göz:</b> bir oyuncunun avatarına tıkla ya da G’ye bas: göz kırp, kaş kaldır, gözle işaret et…</p>' +
      '<div class="acts"><button class="primary" type="button" onclick="document.getElementById(\'modal\').classList.add(\'hidden\')">Anladım</button></div>';
  }
  function helpHtml() {
    if ((G && G.kind === 'kule') || (!G && gameMode === 'kule')) return kuleHelpHtml();
    if ((G && G.kind === 'okey') || (!G && gameMode === 'okey')) return okeyHelpHtml();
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
    this.born = performance.now();
    this.sel = [];
    this.pendingPlay = null;
    this.handIds = [];
    this.hidden = {};
    this.kind = opts.kind || 'kart';
    $('hand').classList.toggle('rack-mode', this.kind === 'okey');
    var self = this;
    this.scene = new (this.kind === 'okey' ? KH.OkeyScene : this.kind === 'kule' ? KH.KuleScene : KH.Scene)($('scene'), {
      onPrivate: function (e) { self.onPrivate(e); },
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
    $('hud-mode').textContent = this.mode === 'local' ? 'Botlarla' : this.mode === 'yanci' ? 'Yancı' : 'Online';
    if (this.kind === 'okey') this.scene.onAnnounce = function (e, nv) { return self.announce(e, nv); };
    $('hand').classList.toggle('kule-mode', this.kind === 'kule');
    if (this.kind === 'kule') this.kuleInit();
    this.sendStream = opts.sendStream || function () {};
    this.yAct = opts.yAct || function () {};
    show('game');
    setTimeout(function () { self.scene.resize(); self.layoutHand(); }, 30);
    this._resize = function () { self.scene.resize(); self.layoutHand(); };
    window.addEventListener('resize', this._resize);
  }

  GameSession.prototype.receive = function (msg) {
    msg.at = performance.now();
    this.queue.push(msg);
    this.pump();
  };

  // Sekme arka planda mı? (bazı tarayıcılar örtülü pencereyi "görünür" sayar ama kare çizmez)
  GameSession.prototype.stalled = function () {
    return document.hidden || performance.now() - Math.max(this.scene.time || 0, this.born) > 1200;
  };
  // Olayların animasyonunu oynat; sekme arkadaysa ya da çok geride kaldıysak animasyonu atlayıp son duruma geç
  GameSession.prototype.playEvents = function (events, view) {
    var self = this, sc = this.scene;
    var skip = function () {
      sc.abort();
      events.forEach(function (e) {
        if (e.t === 'punch' && sc.onPunch) sc.onPunch(e);       // kule: yumruk fiziği animasyona bağlı değil
        if (e.only === self.me) self.onPrivate(e);
      });
    };
    if (this.stalled() || this.queue.length > 6) { skip(); return Promise.resolve(); }
    var run = sc.runEvents(events, view);
    if (this.kind === 'kule') return run;                       // kule olayları kısa ve zamanlayıcıyla sürer
    return new Promise(function (res) {
      var iv = setInterval(function () { if (self.stalled()) { sc.abort(); fin(); } }, 400);
      function fin() { clearInterval(iv); res(); }
      run.then(fin, function (e) { console.error(e); fin(); });
    });
  };

  GameSession.prototype.pump = function () {
    if (this.busy || !this.queue.length) return;
    var self = this, msg = this.queue.shift();
    this.busy = true;
    this.scene.speed = this.queue.length > 2 ? 2.2 : 1;
    var events = msg.events || [];
    var wasMyTurn = this.isMyTurn();
    if (this.kind === 'okey' && msg.view && msg.view.hand) msg.view.hand = msg.view.hand.map(function (t) { return Object.assign({}, t); });
    var p = msg.resync ? Promise.resolve() : this.playEvents(events, msg.view);
    p.catch(function (e) { console.error(e); }).then(function () {
      self.view = msg.view;
      // süre, mesaj kuyrukta beklerken de işledi
      if (msg.view.timeLeft != null) msg.view.timeLeft = Math.max(0, msg.view.timeLeft - (performance.now() - msg.at));
      if (self.kind === 'okey') self.applyMarks();
      self.scene.sync(msg.view);
      if (self.kind === 'kule') self.kuleSync(events);
      self.hidden = {};
      // seçimleri geçerli tut
      var ids = msg.view.hand.map(function (c) { return c.id; });
      self.sel = self.sel.filter(function (id) { return ids.indexOf(id) >= 0; });
      if (self.kind !== 'okey' && !self.isMyTurn() && !self.isPenaltyMe()) self.sel = [];
      self.render();
      if (!wasMyTurn && self.isMyTurn()) S.turn();
      if (self.kind === 'kule') { if (events.some(function (e) { return e.t === 'roundEnd'; })) setTimeout(function () { self.showKuleResults(); }, 1400); }
      else if (msg.view.phase === 'over' && events.some(function (e) { return e.t === 'win' || e.t === 'roundEnd'; })) setTimeout(function () { self.showRoundOver(); }, 900);
      if (events.some(function (e) { return e.t === 'deal'; })) closeModal();
      self.busy = false;
      self.pump();
    });
  };

  GameSession.prototype.isMyTurn = function () { var v = this.view; return !!v && (v.phase === 'play' || (v.kind === 'okey' && v.phase === 'draw')) && v.turn === v.me; };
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
    var h3 = $('k3-hint'); if (h3) { h3.textContent = txt || ''; h3.className = 'k3-hint' + (err ? ' err' : ''); }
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
    if (this.kind === 'okey') return this.renderOkey();
    if (this.kind === 'kule') return this.renderKule();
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
    if (this.kind === 'okey') { this.layoutRack(); return; }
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

  GameSession.prototype.tryPlay = function (ids, preTarget) {
    var self = this, v = this.view;
    var chk = E.checkPlay(this.pseudo(), v.me, ids);
    if (!chk.ok) { this.hint(chk.error, true); return; }
    var action = { type: 'play', cards: ids };
    var step2 = function () {
      if (chk.needsTarget && preTarget && preTarget !== self.me) { action.target = preTarget; self.act(action); self.sel = []; }
      else if (chk.needsTarget) {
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

  GameSession.prototype.pickTarget = function (cb, text, includeSelf) {
    var v = this.view, self = this;
    document.querySelector('#target-banner .tb-text').textContent = text || '🎯 Cezayı kime atacaksın? Masadan birine tıkla.';
    var opps = v.players.filter(function (p, i) { return includeSelf || i !== v.me; });
    this.targetMode = cb;
    this.scene.targeting = opps.map(function (p) { return p.id; });
    $('target-chips').innerHTML = opps.map(function (p) { return '<button type="button" data-pid="' + esc(p.id) + '">' + esc(p.name) + ' · ' + p.count + '</button>'; }).join('');
    var tb = $('target-banner');
    tb.style.top = 'auto';
    tb.style.bottom = ($('hand').offsetHeight + 96) + 'px';
    tb.classList.remove('hidden');
    this.hint(text ? 'Masadan birine tıkla.' : 'Cezayı atacağın kişiye tıkla.', false);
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
    if (this.kind === 'okey') return this.showOkeyResults();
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
    if (this.kind === 'okey' && !this.isYanci() && seat.glass.level < 0.05) { this.act({ type: 'tea' }); return; }
    if (this.isYanci && this.isYanci()) return;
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
    clearInterval(this.ambient); clearInterval(this._kTick); clearInterval(this._kBg); if (this.sim) { this.sim.stopSim(); this.sim = null; }
    if (this.kind === 'kule') K3.hide();
    $('hand').classList.remove('kule-mode');
    $('hand').classList.remove('rack-mode'); $('smoke-veil').classList.add('hidden');
    $('cheat-bar').classList.add('hidden'); $('steps').classList.add('hidden'); $('announce').classList.add('hidden');
    if (this.closeUnder) this.closeUnder();
    $('screen-game').classList.remove('cam-knees', 'cam-peek');
    if (this.scene && this.scene.fxCtx) this.scene.fxCtx.clearRect(0, 0, 9999, 9999);
    clearTimeout(this._tickT);
    S.toggleMusic && S.musicOn() && S.toggleMusic();
    window.removeEventListener('resize', this._resize);
    this.scene.destroy();
    this.endTarget(null);
    $('hand').innerHTML = ''; $('actions').innerHTML = '';
    G = null;
    this.onExit();
    show('home');
  };

  // ======================= 101 OKEY OTURUMU =======================
  GameSession.prototype.applyMarks = function () {
    var m = this.downMarks = this.downMarks || {}, ids = {};
    this.view.hand.forEach(function (t) { ids[t.id] = 1; if (m[t.id]) t.down = true; else delete t.down; });
    Object.keys(m).forEach(function (k) { if (!ids[k]) delete m[k]; });
  };
  GameSession.prototype.downOf = function (ids) { var m = this.downMarks || {}; return (ids || []).filter(function (id) { return m[id]; }); };
  GameSession.prototype.okSt = function () { return { okey: this.view.okey, melds: this.view.melds }; };
  GameSession.prototype.tileById = function (id) { var t = null; this.view.hand.forEach(function (x) { if (x.id === id) t = x; }); return t; };
  GameSession.prototype.isYanci = function () { return this.mode === 'yanci'; };

  function emptyRack() { var r = []; for (var i = 0; i < 30; i++) r.push(null); return r; }
  // Satıra taş(lar) yerleştir: dolu yuvadaysa komşular kayarak yer açar
  function insertAt(rack, idx, ids) {
    var out = rack.slice();
    var row = Math.floor(idx / 15), c = idx % 15, k = ids.length;
    var arr = out.slice(row * 15, row * 15 + 15);
    arr.splice.apply(arr, [c, 0].concat(ids));
    var need = k;
    for (var i = c + k; i < arr.length && need > 0; i++) if (arr[i] == null) { arr.splice(i, 1); i--; need--; }
    for (var j = c - 1; j >= 0 && need > 0; j--) if (arr[j] == null) { arr.splice(j, 1); need--; }
    if (need > 0) return null;
    for (var q = 0; q < 15; q++) out[row * 15 + q] = arr[q];
    return out;
  }

  GameSession.prototype.syncRack = function () {
    var v = this.view, ids = v.hand.map(function (t) { return t.id; }), self = this;
    var first = !this.rack;
    if (first) this.rack = emptyRack();
    this.rack = this.rack.map(function (id) { return id != null && ids.indexOf(id) >= 0 ? id : null; });
    this.newTiles = this.newTiles || {};
    var fresh = ids.filter(function (id) { return self.rack.indexOf(id) < 0; });
    fresh.forEach(function (id) {
      var placed = null;
      if (self.pendingSlot != null) { placed = insertAt(self.rack, self.pendingSlot, [id]); self.pendingSlot = null; }
      if (placed) self.rack = placed;
      else {
        var slot = -1;
        for (var i = 14; i >= 0; i--) if (self.rack[i] == null) { slot = i; break; }
        if (slot < 0) slot = self.rack.indexOf(null);
        self.rack[slot] = id;
      }
      if (!first) self.newTiles[id] = Date.now();
    });
    if (first) this.arrange('sirala', true);
  };

  GameSession.prototype.placeGroups = function (groups, rest) {
    var slots = emptyRack(), pos = 0;
    groups.forEach(function (g) {
      if (pos < 15 && (pos % 15) + g.length > 15) pos = 15;
      if (pos + g.length > 30) { pos = 30; return; }
      g.forEach(function (t) { slots[pos++] = t.id; });
      if (pos % 15 !== 0) pos++;
    });
    var left = rest.slice();
    groups.forEach(function (g) { g.forEach(function (t) { if (slots.indexOf(t.id) < 0) left.push(t); }); });
    left.forEach(function (t) { var e = slots.indexOf(null, Math.min(pos, 29)); if (e < 0) e = slots.indexOf(null); slots[e] = t.id; });
    this.rack = slots;
  };

  GameSession.prototype.arrange = function (kind, silent) {
    var st = this.okSt(), hand = this.view.hand;
    if (kind === 'seri') { var a = OB.arrangeSeri(st, hand); this.placeGroups(a.groups, a.rest); if (!silent) toast('Seri dizildi · per toplamı ' + a.sum); }
    else if (kind === 'cift') { var c = OB.arrangeCift(st, hand); this.placeGroups(c.groups, c.rest); if (!silent) toast('Çift dizildi · ' + c.pairs + ' çift'); }
    else {
      var sorted = hand.slice().sort(OB.sortCmp(st));
      var by = {}; sorted.forEach(function (t) { var j = OK.isJoker(st, t) ? 'j' : OK.valueOf(st, t).c; (by[j] = by[j] || []).push(t); });
      this.placeGroups(['y', 'b', 'k', 'r', 'j'].filter(function (k) { return by[k]; }).map(function (k) { return by[k]; }), []);
    }
    this.sel = [];
    if (!silent) { S.tile(); this.renderRack(); this.renderOkeyActions(); }
  };

  // ıstakadaki bitişik gruplar (konumlarıyla)
  GameSession.prototype.rackSpans = function (rack) {
    var self = this, spans = [];
    rack = rack || this.rack;
    [0, 1].forEach(function (r) {
      var cur = [], start = 0;
      for (var c = 0; c <= 15; c++) {
        var id = c < 15 ? rack[r * 15 + c] : null;
        var t = id != null ? self.tileById(id) : null;
        if (t) { if (!cur.length) start = c; cur.push(t); }
        else { if (cur.length) spans.push({ row: r, start: start, tiles: cur }); cur = []; }
      }
    });
    return spans;
  };
  GameSession.prototype.rackGroups = function () { return this.rackSpans().map(function (s) { return s.tiles; }); };

  GameSession.prototype.openInfo = function () {
    var st = this.okSt(), seri = [], pairs = [], sum = 0, lock = this.view.lockedTile;
    this.rackGroups().forEach(function (g) {
      if (lock != null && g.some(function (t) { return t.id === lock; })) return;
      var a = OK.analyzeGroup(st, g);
      if (!a) return;
      if (a.type === 'pair') pairs.push(g); else { seri.push({ tiles: g, sum: a.sum }); sum += a.sum; }
    });
    return { seri: seri.map(function (x) { return x.tiles; }), seriSums: seri.map(function (x) { return x.sum; }), sum: sum, pairs: pairs };
  };

  GameSession.prototype.renderOkey = function () {
    var v = this.view, me = v.players[v.me];
    this.syncRack();
    var st = $('status'), stx = $('status-text'), dot = $('status-dot');
    var oc = OK.COLOR_INFO[v.okey.c];
    dot.style.background = oc.hex;
    st.className = 'status';
    var yan = this.isYanci();
    if (v.phase === 'over') stx.textContent = 'El bitti';
    else if (yan) stx.textContent = 'Yancısın: ' + me.name + ' · Sıra: ' + v.players[v.turn].name;
    else if (v.turn === v.me && v.phase === 'draw') { stx.textContent = 'Sıra sende · Taş al (desteden ya da yandan)'; st.className = 'status me'; }
    else if (v.turn === v.me) { stx.textContent = 'Sıra sende · ' + (me.opened ? 'İşle / per indir, sonra taş at' : 'Diz, açabiliyorsan aç, sonra taş at'); st.className = 'status me'; }
    else stx.textContent = 'Sıra: ' + v.players[v.turn].name + ' · Okey: ' + oc.name + ' ' + v.okey.n;
    // adım çubuğu
    var steps = $('steps');
    steps.classList.toggle('hidden', yan || v.phase === 'over');
    var cur = v.turn === v.me ? (v.phase === 'draw' ? 1 : 2) : 0;
    steps.querySelectorAll('span').forEach(function (sp) {
      var n = +sp.dataset.step;
      sp.className = cur === 0 ? '' : n === cur || (cur === 2 && n === 3) ? 'on' : n < cur ? 'done' : '';
    });
    $('hud-round').textContent = 'El ' + v.round + (v.mult > 1 ? ' · ×' + v.mult : '');
    var team = '';
    if (v.rules.esli) { var tot = [0, 0]; v.players.forEach(function (p) { tot[p.team] += p.score; }); team = ' · Takım ' + tot[me.team] + ' / Rakip ' + tot[1 - me.team]; }
    $('me-line').textContent = (yan ? '👀 ' : '') + me.name + ' · ' + v.hand.length + ' taş · Puan ' + me.score + team + (me.roundPen ? ' · Bu el ceza ' + (me.roundPen > 0 ? '+' : '') + me.roundPen : '');
    this.scene.deckActive = !yan && v.turn === v.me && v.phase === 'draw';
    this.renderRack();
    this.renderOkeyActions();
    this.renderCheatBar();
    this.updateUnder();
    var self = this;
    clearTimeout(this._tickT);
    var anyCd = v.cd && Object.keys(v.cd).some(function (k) { return v.cd[k] > 0; });
    if (anyCd || me.smoking || me.guarding || me.peeking) {
      this._tickT = setTimeout(function tick() {
        if (!self.view || self.view !== v) return;
        if (v.cd) Object.keys(v.cd).forEach(function (k) { v.cd[k] = Math.max(0, v.cd[k] - 1000); });
        ['smokeLeft', 'guardLeft', 'peekLeft'].forEach(function (k) { me[k] = Math.max(0, (me[k] || 0) - 1000); });
        if (me.smokeLeft <= 0) me.smoking = false; if (me.guardLeft <= 0) me.guarding = false; if (me.peekLeft <= 0) me.peeking = false;
        self.renderCheatBar(); self.updateUnder();
        var rk = document.querySelector('.rack'); if (rk) rk.classList.toggle('guarded', !!me.guarding);
        if (me.smoking || me.guarding || me.peeking || Object.keys(v.cd).some(function (k) { return v.cd[k] > 0; })) self._tickT = setTimeout(tick, 1000);
      }, 1000);
    }
  };

  // ---------- ıstaka (FLIP animasyonlu) ----------
  GameSession.prototype.renderRack = function (preview) {
    var v = this.view, self = this, st = this.okSt();
    if (!preview && this.drag && this.drag.preview) preview = this.drag.preview.map(function (id) { return id === '__in' ? null : id; });
    var rack = preview || this.rack;
    var info = this.openInfo();
    var me = v.players[v.me];
    var now = Date.now();
    var old = {};
    $('hand').querySelectorAll('.tile[data-id]').forEach(function (el) { old[el.dataset.id] = el.getBoundingClientRect(); });
    var lifted = this.drag && this.drag.ids ? this.drag.ids : [];
    var html = '<div class="rack' + (me.guarding ? ' guarded' : '') + (this._shake === 2 ? ' shaking-hard' : this._shake === 1 ? ' shaking' : '') + '"><div class="rack-info"><span>' +
      (this.isYanci() ? '👀 ' + esc(me.name) + ' ıstakası' : me.opened ? (me.openType === 'cift' ? 'Çiftten açtın' : 'Açtın: ' + me.openValue) :
        '<span class="' + (info.sum >= v.rules.openMin ? 'ok' : '') + '">Per toplamı: ' + info.sum + '/' + v.rules.openMin + '</span> · <span class="' + (info.pairs.length >= v.rules.ciftMin ? 'ok' : '') + '">Çift: ' + info.pairs.length + '/' + v.rules.ciftMin + '</span>') +
      '</span><span>' + v.hand.length + ' taş' + (v.turn === v.me && v.phase === 'play' ? (this.isYanci() ? ' · sırası onda' : ' · bir taş atmalısın') : '') + '</span></div>';
    var spans = this.rackSpans(rack);
    [0, 1].forEach(function (r) {
      html += '<div class="rack-row" data-row="' + r + '">';
      for (var c = 0; c < 15; c++) {
        var i = r * 15 + c, id = rack[i];
        html += '<div class="slot" data-slot="' + i + '">';
        if (id != null) {
          var t = self.tileById(id);
          if (t) {
            var cls = 'tile' + (t.down ? ' marked' : '') + (self.sel.indexOf(id) >= 0 ? ' sel' : '') + (self.newTiles[id] && now - self.newTiles[id] < 4000 ? ' new' : '') + (lifted.indexOf(id) >= 0 ? ' lifted' : '') + (v.lockedTile === id ? ' locked' : '');
            html += '<div class="' + cls + '" data-id="' + id + '" style="background-image:url(' + TL.url(Object.assign({}, t, { down: false })) + ')">' + (t.down ? '<span class="jk mk">🙃 TERS</span>' : OK.isJoker(st, t) ? '<span class="jk">OKEY</span>' : '') + '</div>';
          }
        }
        html += '</div>';
      }
      // grup etiketleri
      spans.filter(function (s) { return s.row === r && s.tiles.length >= 2; }).forEach(function (s) {
        var a = OK.analyzeGroup(st, s.tiles);
        var cls = !a ? 'bad' : a.type === 'pair' ? 'pair' : 'ok';
        var txt = !a ? (s.tiles.length >= 3 ? '✗' : '') : a.type === 'pair' ? 'çift' : (a.type === 'set' ? 'per ' : 'seri ') + a.sum;
        if (!txt) return;
        html += '<div class="grp ' + cls + '" style="left:calc(' + s.start + ' * (var(--tw) + 3px));width:calc(' + s.tiles.length + ' * (var(--tw) + 3px) - 3px)">' + txt + '</div>';
      });
      html += '</div>';
    });
    html += '</div>';
    $('hand').innerHTML = html;
    this.layoutRack();
    // FLIP: taşlar eski yerlerinden kayarak gelsin
    $('hand').querySelectorAll('.tile[data-id]').forEach(function (el) {
      var o = old[el.dataset.id]; if (!o) return;
      var n = el.getBoundingClientRect(), dx = o.left - n.left, dy = o.top - n.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.style.transition = 'none'; el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      requestAnimationFrame(function () { el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; });
    });
  };

  GameSession.prototype.layoutRack = function () {
    var rack = $('hand').querySelector('.rack'); if (!rack) return;
    var W = window.innerWidth;
    var tw = Math.max(20, Math.min(46, (W - 40) / 15.6, window.innerHeight * 0.058));
    rack.style.setProperty('--tw', tw + 'px');
    var bEl = document.querySelector('#screen-game .bottom'), bh = bEl.offsetHeight; $('screen-game').style.setProperty('--bottom-h', bh + 'px');
    var off = 0, el = rack; while (el && el !== bEl) { off += el.offsetTop; el = el.offsetParent; }
    if (this.scene) this.scene.rackTop = window.innerHeight - bh + off;
    if (this.scene) this.scene.localUiH = Math.max(200, bh);
  };

  GameSession.prototype.renderOkeyActions = function () {
    var v = this.view, me = v.players[v.me], btns = [], hint = '';
    if (this.isYanci()) return this.renderYanciActions();
    var myTurn = v.turn === v.me && v.phase !== 'over';
    var info = this.openInfo();
    var st = this.okSt();
    var selTile = this.sel.length === 1 ? this.tileById(this.sel[0]) : null;
    if (myTurn && v.phase === 'draw') {
      btns.push(['primary', 'drawDeck', '🀫 Desteden al']);
      var n = v.players.length, prev = (((v.me - v.dir) % n) + n) % n, top = v.discards[prev].top.slice(-1)[0];
      if (top) btns.push(['secondary', 'drawSide', '↙ Yandan al']);
      hint = 'Desteye ya da soldaki taşa tıkla, ya da taşı sürükleyip ıstakanda istediğin yere bırak.';
    } else if (myTurn && v.phase === 'play') {
      if (!me.opened) {
        var can = info.sum >= v.rules.openMin || info.pairs.length >= v.rules.ciftMin;
        btns.push(['gold', 'open', '🎴 Aç (' + (info.sum >= v.rules.openMin ? info.sum : info.pairs.length >= v.rules.ciftMin ? info.pairs.length + ' çift' : info.sum + '/' + v.rules.openMin) + ')', !can]);
      } else {
        var mg = me.openType === 'cift' ? info.pairs : info.seri;
        btns.push(['gold', 'meld', '🎴 Per indir (' + mg.length + ')', !mg.length]);
      }
      btns.push(['primary', 'discard', '⤴ At', !selTile]);
      if (v.canShow) btns.push(['secondary', 'show', '👁 Göstergeyi göster (−101)']);
      if (selTile) {
        if (OK.isJoker(st, selTile)) hint = 'Dikkat: okey atmak +101 ceza!';
        else if (v.melds.length && OK.addTarget(st, selTile)) hint = me.opened ? 'Bu taş işlek: masadaki pere sürükle. Atarsan +101!' : 'Dikkat: işlek taş! Atarsan +101.';
        else hint = 'Taşı “Buraya at” yuvasına sürükle ya da “At”a bas.';
      } else hint = me.opened ? 'Taşları pere sürükleyerek işle; sonra bir taşı “Buraya at” yuvasına at.' : 'Taşları boşlukla grupla (altında toplamı yazar). “Seri diz” senin için dener.';
    }
    if (v.footWait) {
      btns.unshift(['gold pulse', 'footPut', '🦶 ' + (selTile ? 'Seçili taşı eşinin ayağına koy' : 'Ayağa koyacağın taşı seç'), !selTile]);
      hint = '🦶 Eşinin taşını aldın; ayağı ıstakanın dibinde bekliyor. Karşılığında bir taşını ayağına sürükle (ya da seç ve koy). Koymadan taş atamazsın.';
    }
    btns.push(['ghost small', 'arrSeri', '⇆ Seri diz']);
    btns.push(['ghost small', 'arrCift', '⇆ Çift diz']);
    btns.push(['ghost small', 'arrSort', '⇆ Sırala']);
    if (v.phase === 'over') btns.push(['gold', 'score', '🏆 Sonuçlar']);
    if (me.smoking) hint = '💨 Duman seni gizliyor: bir taşını desteye ya da bir rakibe sürükle. Boşa sürüklersen sadece şaşırtırsın.';
    $('actions').innerHTML = btns.map(function (b) { return '<button type="button" class="' + b[0] + '" data-act="' + b[1] + '"' + (b[3] ? ' disabled' : '') + '>' + b[2] + '</button>'; }).join('');
    if (!this.targetMode) this.hint(hint, false);
  };

  GameSession.prototype.renderCheatBar = function () {
    var v = this.view, bar = $('cheat-bar');
    if (!v || v.kind !== 'okey' || !v.rules.hile || v.phase === 'over') { bar.classList.add('hidden'); return; }
    var me = v.players[v.me], cd = v.cd || {};
    var anySmoke = v.players.some(function (p) { return p.smoking; });
    var c = function (k) { return cd[k] > 0 ? ' <span class="cd">' + Math.ceil(cd[k] / 1000) + 's</span>' : ''; };
    var items = this.isYanci() ? [] : [
      ['smoke', '💨 Nargile' + c('smoke'), 'N', cd.smoke > 0],
      ['guard', '🛡 Istakanı koru' + c('guard'), 'Space', cd.guard > 0, anySmoke && !me.smoking],
      ['fan', '🌬 Dumanı dağıt' + c('fan'), 'F', cd.fan > 0 || !anySmoke],
      ['peek', '👀 Masaya eğil' + c('peek'), 'E', cd.peek > 0, v.footGames && v.footGames.length && !me.inFoot],
      v.footGames && v.footGames.some(function (g) { return g.pid === me.id; }) ? ['footBack', '🦶 Ayağını çek', 'Esc', false, true] : null,
      v.rules.esli ? ['foot', '🦶 Ayak altı' + c('foot'), 'seç+A', cd.foot > 0 || !this.sel.length] : null,
      ['down', '🙃 Ters koy (okey diye)', 'R', !this.sel.length],
      ['accuse', '☝️ Suçla', 'Q', cd.accuse > 0],
      ['tea', '☕ Ocakçı, çay!' + c('tea'), 'T', cd.tea > 0]
    ];
    bar.innerHTML = items.filter(Boolean).map(function (b) {
      var sp = b[1].indexOf(' '), ico = b[1].slice(0, sp), txt = b[1].slice(sp + 1);
      return '<button type="button" data-act="' + b[0] + '"' + (b[3] ? ' disabled' : '') + ' class="' + (b[4] ? 'hot' : '') + '" title="' + txt.replace(/<[^>]+>/g, '') + '"><i>' + ico + '</i> <span class="lbl">' + txt + '</span><kbd>' + b[2] + '</kbd></button>';
    }).join('');
    bar.classList.toggle('hidden', !items.filter(Boolean).length);
  };

  GameSession.prototype.renderYanciActions = function () {
    var v = this.view, me = v.players[v.me];
    var btns = [['gold', 'yTost', '🍞 Ocakçı, bir tost!'], ['secondary', 'yWhisper', '🤫 Fısılda'], ['danger', 'yAccuse', '👉 Hile yaptı!'], ['ghost small', 'yPatron', '🪑 Başka birinin yanına geç']];
    if (v.phase === 'over') btns.push(['gold', 'score', '🏆 Sonuçlar']);
    $('actions').innerHTML = btns.map(function (b) { return '<button type="button" class="' + b[0] + '" data-act="' + b[1] + '">' + b[2] + '</button>'; }).join('');
    this.hint('Yancısın: ' + me.name + ' adlı oyuncunun taşlarını görüyorsun. Fısıldayarak yardım et ya da birini (patronun dahil!) ispiyonla.', false);
  };

  GameSession.prototype.okeyAction = function (what) {
    var v = this.view, me = v.players[v.me], self = this;
    var selTile = this.sel.length === 1 ? this.sel[0] : null;
    switch (what) {
      case 'drawDeck': this.act({ type: 'draw', from: 'deck' }); break;
      case 'drawSide': this.act({ type: 'draw', from: 'discard' }); break;
      case 'open': this.openPreview(); break;
      case 'meld': {
        var inf = this.openInfo(), gs = me.openType === 'cift' ? inf.pairs : inf.seri;
        var gids = gs.map(function (g) { return g.map(function (t) { return t.id; }); });
        this.act({ type: 'meld', groups: gids, down: this.downOf([].concat.apply([], gids)) });
        break;
      }
      case 'discard': if (selTile != null) { this.act({ type: 'discard', tile: selTile }); this.sel = []; } break;
      case 'show': this.act({ type: 'show' }); break;
      case 'arrSeri': this.arrange('seri'); break;
      case 'arrCift': this.arrange('cift'); break;
      case 'arrSort': this.arrange('sirala'); break;
      case 'smoke': this.act({ type: 'smoke' }); break;
      case 'guard': this.act({ type: 'guard' }); break;
      case 'fan': this.act({ type: 'fan' }); break;
      case 'peek': this.act({ type: 'peek' }); break;
      case 'tea': this.act({ type: 'tea' }); break;
      case 'down': {
        if (!this.sel.length) { this.hint('Önce okey diye ters koyacağın taşı seç.', true); break; }
        var dm = this.downMarks = this.downMarks || {}, on = !dm[this.sel[0]];
        this.sel.forEach(function (id) { if (on) dm[id] = 1; else delete dm[id]; });
        this.applyMarks(); S.tile();
        toast(on ? '🙃 Taş okey diye ters konacak. Açarken/işlerken okey sayılır; 20 sn itiraz hakkı var.' : 'Ters işareti kaldırıldı.');
        this.renderRack(); this.renderOkeyActions(); this.renderCheatBar();
        break;
      }
      case 'flipAsk': break;
      case 'footBack': this.act({ type: 'footBack' }); break;
      case 'footPut': this.footPut(this.sel.length === 1 ? this.sel[0] : null); break;
      case 'foot':
        if (this.sel.length) selTile = this.sel[this.sel.length - 1];
        if (selTile == null) { this.hint('Önce eşine vereceğin taşı seç (ya da taşı eşinin üstüne sürükle).', true); break; }
        this.act({ type: 'footStart', tile: selTile }); this.sel = []; break;
      case 'accuse':
        this.pickTarget(function (pid) { self.act({ type: 'accuse', target: pid }); }, 'Kimi suçluyorsun? Son 5 saniyede hile yaptıysa +101 o yer; yapmadıysa sen!');
        break;
      case 'score': this.showOkeyResults(); break;
      case 'yTost': this.yAct({ kind: 'tost' }); toast('Ocakçıya tost söyledin.'); break;
      case 'yWhisper': this.whisperMenu(); break;
      case 'yAccuse':
        this.pickTarget(function (pid) { self.yAct({ kind: 'accuse', target: pid }); }, 'Kim hile yaptı? (Patronunu da ispiyonlayabilirsin.) Yanılırsan patronun +101 yer!', true);
        break;
      case 'yPatron': {
        var html = '<h2>Kimin yanına oturacaksın?</h2><div class="acts" style="justify-content:flex-start">' + v.players.map(function (p) { return '<button class="secondary" type="button" data-pat="' + esc(p.id) + '">' + esc(p.name) + '</button>'; }).join('') + '</div>';
        modal(html);
        $('modal-box').onclick = function (e) { var b = e.target.closest('[data-pat]'); if (!b) return; closeModal(); $('modal-box').onclick = null; self.yAct({ kind: 'patron', patron: b.dataset.pat }); };
        break;
      }
    }
  };

  GameSession.prototype.askFlip = function (h) {
    var self = this, v = this.view, ow = v.players[h.owner];
    modal('<h2>🙃 İtiraz: ters okey</h2><p>' + esc(ow ? ow.name : '') + ' bu taşı okey diye kapalı koydu. Çevirelim mi?</p><p>Sahteyse o <b>+101</b> yer, sen −51 kazanırsın. Gerçek okeyse <b>+101 sen</b> yersin.</p>' +
      '<div class="acts"><button class="ghost" type="button" id="fl-no">Vazgeç</button><button class="danger" type="button" id="fl-yes">Çevir! (Enter)</button></div>');
    $('fl-no').onclick = closeModal;
    $('fl-yes').onclick = function () { closeModal(); self.act({ type: 'flip', meld: h.meld, tile: h.tile }); };
    this._openConfirm = $('fl-yes').onclick;
  };
  // Bir oyuncunun avatarına tıklayınca küçük menü: kaş-göz + (okey'de) hileler
  GameSession.prototype.playerMenu = function (pid, x, y) {
    var v = this.view, self = this, me = v.players[v.me];
    var p = v.players.filter(function (q) { return q.id === pid; })[0]; if (!p) return;
    var items = [];
    if (this.kind === 'okey' && v.rules.hile && !this.isYanci()) {
      var partner = v.rules.esli && v.players[(v.me + 2) % 4] && v.players[(v.me + 2) % 4].id === pid;
      items.push(['accuse', '☝️ Hile yaptı! (suçla)']);
      if (me.smoking && this.sel.length === 1 && !partner) items.unshift(['steal', '🎩 Seçili taşla ondan çal']);
      if (partner && this.sel.length) items.unshift(['foot', '🦶 Seçili taşı ayak altından ver']);
    }
    var m = $('ctx-menu');
    m.innerHTML = '<div class="cm-h">' + esc(p.name) + '</div><div class="cm-gest">' + KH.Gestures.map(function (g) { return '<button type="button" data-g="' + g.id + '" title="' + esc(g.label) + '">' + g.ico + '</button>'; }).join('') + '</div>' +
      items.map(function (it) { return '<button type="button" data-cm="' + it[0] + '">' + it[1] + '</button>'; }).join('');
    m.style.left = Math.min(x, window.innerWidth - 250) + 'px'; m.style.top = Math.min(y, window.innerHeight - 200) + 'px';
    m.classList.remove('hidden');
    m.onclick = function (e) {
      var gb = e.target.closest('[data-g]');
      if (gb) { hideCtx(); self.sendGesture(gb.dataset.g, pid); return; }
      var b = e.target.closest('[data-cm]'); if (!b) return; hideCtx();
      if (b.dataset.cm === 'accuse') self.act({ type: 'accuse', target: pid });
      else if (b.dataset.cm === 'steal') { self.act({ type: 'steal', tile: self.sel[0], from: pid }); self.sel = []; }
      else if (b.dataset.cm === 'foot') self.okeyAction('foot');
    };
  };
  // kaş-göz: gönder / al
  GameSession.prototype.sendGesture = function (g, target) {
    if (this.gestTx) this.gestTx(g, target); else this.gestureIn(this.me, g, target);
  };
  GameSession.prototype.gestureIn = function (pid, g, target) {
    if (!this.scene || !this.view) return;
    this.scene.gesture(pid, g, target);
    var info = KH.Gestures.filter(function (x) { return x.id === g; })[0];
    var who = this.view.players.filter(function (p) { return p.id === pid; })[0];
    if (target === this.me && pid !== this.me && info && who) {
      var lbl = { wink: 'sana göz kırptı', brow: 'sana kaş kaldırdı', frown: 'sana kaş çattı', roll: 'sana göz devirdi', look: 'gözüyle bir şey işaret ediyor', shh: 'sana "şşş" yaptı', yes: 'sana başıyla "evet" dedi', no: 'sana başıyla "hayır" dedi', nose: 'burnunu kaşıdı (gizli işaret!)' }[g];
      toast(info.ico + ' ' + who.name + ' ' + lbl);
    }
    // botlar karşılık verir (yalnızca botları yöneten tarafta)
    var bots = this.botIds || [];
    if (target && bots.indexOf(target) >= 0 && pid !== target && this.gestReply !== false) {
      var self = this, v = this.view;
      var ti = v.players.findIndex(function (p) { return p.id === target; }), pi = v.players.findIndex(function (p) { return p.id === pid; });
      var mate = this.kind === 'okey' && v.rules.esli && ti % 2 === pi % 2;
      var reply = mate ? (g === 'no' || g === 'frown' ? 'roll' : Math.random() < 0.6 ? 'yes' : 'wink')
        : ({ wink: ['roll', 'frown', 'brow'], brow: ['brow', 'no'], frown: ['frown', 'roll'], roll: ['roll', 'brow1'], look: ['brow', 'no'], shh: ['shh', 'roll'], yes: ['yes', 'brow'], no: ['no', 'frown'], nose: ['brow1', 'roll'] }[g] || ['brow'])[Math.floor(Math.random() * 2)];
      setTimeout(function () { if (self.view && !self.exited) self.sendGestureAs(target, reply === 'brow1' ? 'brow' : reply, pid); }, 700 + Math.random() * 900);
      // eşli okeyde bot eşle anlaşma
      if (mate && this.onMateSignal) this.onMateSignal(target, g, pid);
    }
  };
  GameSession.prototype.sendGestureAs = function (pid, g, target) {
    if (this.gestTxAs) this.gestTxAs(pid, g, target); else this.gestureIn(pid, g, target);
  };
  function hideCtx() { var m = $('ctx-menu'); if (m) m.classList.add('hidden'); }
  document.addEventListener('pointerdown', function (e) { if (!e.target.closest || !e.target.closest('#ctx-menu')) hideCtx(); }, true);

  GameSession.prototype.whisperMenu = function () {
    var self = this;
    var PH = ['Dikkat, sağdaki çalıyor!', 'Okeyi tut!', 'Eğil, masanın altında iş var!', 'Ocakçı geliyor, dur!', 'Şu taşı işle!', 'Açabilirsin bence!', 'Istakanı koru!'];
    modal('<h2>🤫 Fısılda</h2><div class="acts" style="justify-content:flex-start;flex-wrap:wrap">' + PH.map(function (p) { return '<button class="secondary small" type="button" data-w="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:12px"><input id="w-text" maxlength="60" placeholder="Kendi fısıltın…"><button class="primary" type="button" id="w-send">Fısılda</button></div>');
    var send = function (t) { if (!t) return; closeModal(); self.yAct({ kind: 'whisper', text: t }); toast('Fısıldadın: ' + t); };
    $('modal-box').onclick = function (e) { var b = e.target.closest('[data-w]'); if (b) send(b.dataset.w); };
    $('w-send').onclick = function () { send($('w-text').value.trim()); };
  };

  // Açılış önizlemesi ve onay
  GameSession.prototype.openPreview = function () {
    var v = this.view, self = this, info = this.openInfo();
    var useSeri = info.sum >= v.rules.openMin;
    var groups = useSeri ? info.seri : info.pairs;
    var st = this.okSt();
    var rows = groups.map(function (g) {
      var a = OK.analyzeGroup(st, g);
      return '<div class="ann-meld">' + g.map(function (t) { return '<img alt="" src="' + TL.url(t.down ? null : t) + '"' + (t.down ? ' title="ters (okey diye)"' : '') + '>'; }).join('') + '<div>' + (a.type === 'pair' ? 'çift' : (a.type === 'set' ? 'per ' : 'seri ') + a.sum) + '</div></div>';
    }).join('');
    var nd = groups.reduce(function (n, g) { return n + g.filter(function (t) { return t.down; }).length; }, 0);
    modal('<h2>Açılış: ' + (useSeri ? info.sum + ' puan' : groups.length + ' çift') + '</h2><p>Bu gruplar masaya inecek. Diğer taşların ıstakanda kalır.' + (nd ? ' <b style="color:#ff9a7a">🙃 ' + nd + ' taşı okey diye ters koyuyorsun: 20 sn içinde itiraz gelirse +101!</b>' : '') + '</p><div class="announce-in"><div class="ann-melds" style="display:flex;flex-wrap:wrap;gap:10px">' + rows + '</div></div>' +
      '<div class="acts"><button class="ghost" type="button" id="op-no">Vazgeç</button><button class="gold" type="button" id="op-yes">Aç (Enter)</button></div>');
    $('op-no').onclick = closeModal;
    $('op-yes').onclick = function () { closeModal(); var gids = groups.map(function (g) { return g.map(function (t) { return t.id; }); }); self.act({ type: 'open', groups: gids, down: self.downOf([].concat.apply([], gids)) }); };
    this._openConfirm = $('op-yes').onclick;
  };

  // Biri açınca büyük duyuru
  GameSession.prototype.announce = function (e, nv) {
    var p = nv.players.filter(function (x) { return x.id === e.pid; })[0]; if (!p) return null;
    var st = { okey: nv.okey };
    var you = e.pid === this.me;
    var title = e.t === 'open' ? (you ? 'Açtın' : esc(p.name) + ' açtı') + ' · ' + (e.kind === 'cift' ? e.melds.length + ' çift' + (e.mult > 1 ? ' · katlama ×' + e.mult : '') : e.sum) : (you ? 'Per indirdin' : esc(p.name) + ' per indirdi');
    var html = '<h3>' + title + '</h3><div class="ann-melds">' + e.melds.map(function (m) {
      var a = OK.analyzeGroup(st, m.tiles);
      return '<div class="ann-meld">' + m.tiles.map(function (t) { return '<img alt="" src="' + TL.url(t) + '">'; }).join('') + '<div>' + (a ? (a.type === 'pair' ? 'çift' : (a.type === 'set' ? 'per ' : 'seri ') + a.sum) : '') + '</div></div>';
    }).join('') + '</div>';
    var el = $('announce'); el.innerHTML = html; el.classList.remove('hidden');
    var ms = e.t === 'open' ? 2600 : 1400;
    return new Promise(function (res) { setTimeout(function () { el.classList.add('hidden'); res(); }, ms); });
  };

  GameSession.prototype.showZone = function (owner) {
    var v = this.view, p = v.players[owner]; if (!p) return;
    var st = this.okSt();
    var ms = v.melds.filter(function (m) { return m.owner === owner; });
    modal('<div class="zone-modal"><h2>' + esc(p.name) + ' · ' + (p.openType === 'cift' ? 'Çiftten açtı' : 'Açılış ' + p.openValue) + '</h2><div class="zm">' + ms.map(function (m) {
      var a = OK.analyzeGroup(st, m.tiles);
      return '<div>' + m.tiles.map(function (t) { return '<img alt="" src="' + TL.url(t) + '">'; }).join('') + '<br><small>' + (a ? (a.type === 'pair' ? 'çift' : (a.type === 'set' ? 'per ' : 'seri ') + a.sum) : '') + '</small></div>';
    }).join('') + '</div><div class="acts"><button class="primary" type="button" onclick="document.getElementById(\'modal\').classList.add(\'hidden\')">Kapat</button></div></div>');
  };

  // ---------- akışlar ----------
  GameSession.prototype.onStream = function (m) {
    if (m && m.t === 'kule' && this.kind === 'kule') { if (this.sim) this.sim.remoteIn(m); return; }
    if (!m || this.kind !== 'okey') return;
    var sc = this.scene;
    if (m.t === 'hand') { if (m.pid !== this.me || this.isYanci()) sc.handStream(m.pid, m.a, m.r, m.on); }
    else if (m.t === 'under') { sc.uv.update(m); sc.footLogPush(m.feet); }
    else if (m.t === 'whisper') {
      if (m.to === this.me && !this.isYanci()) {
        sc.yanciSay(m.yid, m.text, 4200, { lean: true });
        var w = document.createElement('div'); w.className = 'whisper-toast'; w.textContent = '🤫 ' + m.from + ': ' + m.text;
        $('screen-game').appendChild(w); setTimeout(function () { w.remove(); }, 4200);
      }
    } else if (m.t === 'fx') {
      if (m.kind === 'whisper') { if (!(m.pid === this.me && !this.isYanci())) sc.yanciSay(m.yid, 'fıs fıs…', 1600, { lean: true }); }
      else if (m.kind === 'tost') {
        var seat = sc.seatByPid[m.pid];
        if (seat) { seat.toastUntil = sc.time + 90000; seat.toastBites = 0; }
        if (m.yid) sc.yanciSay(m.yid, 'Ocakçı! Bir kaşarlı tost!', 2200);
        sc.callWaiter();
      } else if (m.kind === 'sip' || m.kind === 'cay') sc.fx(m.pid, m.kind);
    }
  };

  // Dumanda el hareketini yayınla (şaşırtmaca dahil)
  GameSession.prototype.streamHand = function (sx, sy, on) {
    var v = this.view; if (!v || this.isYanci()) return;
    var now = Date.now();
    if (on && now - (this._lastHand || 0) < 66) return;
    this._lastHand = now;
    var sr = $('scene').getBoundingClientRect();
    var w = this.scene.unproject(sx - sr.left, sy - sr.top, 0.45);
    var c = this.scene.toCanon(w.x, w.z);
    this.scene.handStream(this.me, c.a, c.r, on);
    this.sendStream({ t: 'hand', a: c.a, r: Math.min(1.3, c.r), on: on });
  };

  // ---------- masa altı (oyunun içinde: kamera kayar) ----------
  GameSession.prototype.updateUnder = function () {
    var v = this.view; if (!v || this.kind !== 'okey' || this.isYanci()) return;
    var me = v.players[v.me], mode = null, key = null, self = this, sc = this.scene;
    (v.footGames || []).forEach(function (g) { if (g.pid === me.id) { mode = 'knees'; key = 'c' + g.left; key = 'c'; } });
    if (!mode && me.peeking) { mode = 'peek'; key = 'k'; }
    if (key && key === this._dismissKey) mode = null;
    else if (!key) this._dismissKey = null;
    this._underKey = key;
    if (!sc.uv.opts.me) {
      sc.uv.opts.me = this.me;
      sc.uv.opts.onMove = function (a, r) { self.sendStream({ t: 'foot', a: a, r: r }); };
      sc.uv.opts.onBump = function () { S.rustle(); };
      sc.onIncoming = function (list) { self.onIncoming(list); };
      sc.onFootReset = function (pid) { if (pid === self.me && sc.underMode) sc.uv.begin(true); };
    }
    if (mode !== sc.underMode) {
      if (mode) sc.uv.begin();
      sc.underMode = mode;
      var g = $('screen-game');
      g.classList.toggle('cam-knees', mode === 'knees');
      g.classList.toggle('cam-peek', mode === 'peek');
      g.style.setProperty('--cs', Math.min(window.innerHeight * 0.2, 180) + 'px');
    }
  };
  GameSession.prototype.closeUnder = function () {
    // taş taşırken Esc = ayağını geri çek
    if (this.scene && this.scene.underMode === 'knees') { this.act({ type: 'footBack' }); }
    if (this.scene && this.scene.underMode) this._dismissKey = this._underKey;
    if (this.scene) this.scene.underMode = null;
    var g = $('screen-game'); g.classList.remove('cam-knees'); g.classList.remove('cam-peek');
  };
  // Biri ıstakamın yanına ayak uzattı
  // Ses, bildirim yok: gelen ayağı ya ıstakanın dibinde fark edersin ya da veren oyuncunun beden dilinden
  // (sandalyede aşağı kayması, gözlerini aşağı indirmesi, ayağı oynadıkça kıpırdaması) anlarsın.
  GameSession.prototype.onIncoming = function (list) {
    var rk = document.querySelector('.rack');
    var touch = list.some(function (x) { return x.prox > 0.75 && !x.wait; });
    if (rk) { rk.classList.toggle('shaking', touch); rk.classList.remove('shaking-hard'); }
  };
  GameSession.prototype.footGrab = function (carrier, slot) {
    if (slot != null) this.pendingSlot = slot;
    this.sendStream({ t: 'footGrab', carrier: carrier });
  };
  // aldığın taşın karşılığını eşinin ayağına koy
  GameSession.prototype.footPut = function (id) {
    if (id == null) { this.hint('Eşinin ayağına koymak için ıstakandan bir taşı ayağa sürükle (ya da bir taş seçip ayağa dokun).', true); return; }
    this.act({ type: 'footPut', tile: id }); this.sel = [];
  };

  GameSession.prototype.onPrivate = function (e) {
    var v = this.view, n = function (pid) { var p = v && v.players.filter(function (x) { return x.id === pid; })[0]; return p ? p.name : ''; };
    var lbl = function (t) { return t.fake ? 'sahte okey' : OK.COLOR_INFO[t.c].name + ' ' + t.n; };
    if (e.t === 'steal') { toast('🎩 ' + lbl(e.gave) + ' verdin, ' + lbl(e.got) + ' aldın ' + (e.from === 'deck' ? '(desteden)' : '(' + n(e.from) + ')') + '. Kimse görmedi… umarım.'); if (this.newTiles) this.newTiles[e.got.id] = Date.now(); }
    if (e.t === 'robbed') { toast('😠 Istakandaki ' + lbl(e.lost) + ' gitmiş, yerine ' + lbl(e.got) + ' gelmiş! Biri dumanın arkasından çaldı…', true); if (this.newTiles) this.newTiles[e.got.id] = Date.now(); }
    if (e.t === 'footGot') {
      toast('🦶 Masanın altından ' + lbl(e.tile) + ' geldi (' + n(e.from) + ').' + (e.put ? ' Karşılığında ıstakandan bir taşı eşinin ayağına sürükle.' : ''));
      if (this.newTiles) this.newTiles[e.tile.id] = Date.now();
    }
  };

  GameSession.prototype.showOkeyResults = function () {
    var v = this.view; if (!v || !v.results) return;
    var res = v.results, byPid = {};
    res.list.forEach(function (r) { byPid[r.pid] = r; });
    var name = function (pid) { var p = v.players.filter(function (x) { return x.id === pid; })[0]; return p ? p.name : ''; };
    var fin = res.finisher ? v.players.filter(function (p) { return p.id === res.finisher; })[0] : null;
    var rows = v.players.slice().sort(function (a, b) { return a.score - b.score; });
    var ledger = {}; (res.ledger || []).forEach(function (l) { ledger[l.pid] = l.debt; });
    var html = '<div class="winner-hero"><canvas id="win-av"></canvas><div><h2>' + (fin ? esc(fin.name) + ' bitirdi!' : 'Deste bitti') + '</h2><p>' +
      (res.okey ? 'Okey atarak bitti · ' : '') + (res.elden ? 'Elden bitti · ' : '') + 'Çarpan ×' + res.mult + '. Düşük puan iyidir.</p></div></div>' +
      '<table class="score-table okey-res"><tr><th>Oyuncu</th><th>Durum</th><th>Bu el</th><th>Toplam</th><th>☕</th></tr>' +
      rows.map(function (p) {
        var r = byPid[p.id] || {};
        return '<tr class="' + (p.id === res.finisher ? 'win' : '') + '"><td>' + esc(p.name) + (v.rules.esli ? ' <small>(T' + (p.team + 1) + ')</small>' : '') + '</td><td>' + (p.id === res.finisher ? 'Bitirdi' : r.opened ? 'Açtı · ' + r.left + ' taş' : 'Açamadı') + (r.pen ? ' · ceza ' + (r.pen > 0 ? '+' : '') + r.pen : '') + '</td><td>' + (r.score > 0 ? '+' : '') + r.score + '</td><td>' + p.score + '</td><td>' + (ledger[p.id] || 0) + '</td></tr>';
      }).join('') + '</table>' +
      (res.teaPayer ? '<p style="margin-top:10px">☕ <b>Çay defteri:</b> bu elin çayları (' + res.glasses + ' bardak) <b>' + esc(name(res.teaPayer)) + '</b>’ten! Ocakçı deftere yazdı.</p>' : '') +
      (res.teams ? '<p><b>Takım 1:</b> ' + res.teams[0] + ' · <b>Takım 2:</b> ' + res.teams[1] + '</p>' : '') +
      '<div class="acts"><button class="ghost" type="button" id="btn-ro-exit">Masadan kalk</button>' +
      (this.mode !== 'guest' && this.mode !== 'yanci' ? '<button class="primary" type="button" id="btn-ro-next">Yeni el dağıt</button>' : '<button class="secondary" type="button" disabled>Oda sahibi yeni eli dağıtacak…</button>') + '</div>';
    modal(html);
    var hero = fin || v.players[v.me];
    drawHeadIcon($('win-av'), hero.avatar, { expr: fin ? 'happy' : 'sad' });
    var self = this;
    $('btn-ro-exit').onclick = function () { closeModal(); self.exit(); };
    if ($('btn-ro-next')) $('btn-ro-next').onclick = function () { closeModal(); self.rack = null; self.nextRound(); };
  };

  // ---------- ıstakada / masadan sürükle-bırak ----------
  function startTileDrag(src, e) {
    G.drag = src;
    var gh = document.createElement('div');
    gh.className = 'tile ghost';
    gh.style.backgroundImage = 'url(' + TL.url(src.face || null) + ')';
    var rk = document.querySelector('.rack');
    var tw = rk ? getComputedStyle(rk).getPropertyValue('--tw') : '44px';
    gh.style.setProperty('--tw', tw);
    if (src.ids && src.ids.length > 1) gh.setAttribute('data-n', src.ids.length);
    document.body.appendChild(gh);
    src.gh = gh; src.w = parseFloat(tw) || 44; src.h = src.w * 1.4;
    if (src.ids) G.renderRack();
    moveTileDrag(e);
  }
  function rackSlotAt(x, y) {
    var el = document.elementFromPoint(x, y);
    var slot = el && el.closest && el.closest('.slot');
    return slot ? +slot.dataset.slot : null;
  }
  function moveTileDrag(e) {
    var d = G.drag; if (!d) return;
    d.gh.style.transform = 'translate(' + (e.clientX - d.w / 2) + 'px,' + (e.clientY - d.h / 2) + 'px) rotate(' + Math.max(-0.3, Math.min(0.3, (e.clientX - d.x0) / 800)) + 'rad) scale(1.12)';
    var slot = rackSlotAt(e.clientX, e.clientY);
    if (slot != null && slot !== d.lastSlot) {
      d.lastSlot = slot;
      var base = d.base || G.rack;
      var ids = d.ids || ['__in'];
      var prev = insertAt(base, slot, ids);
      if (prev) { d.preview = prev; G.renderRack(prev.map(function (id) { return id === '__in' ? null : id; })); }
    }
    if (slot == null && d.lastSlot != null) { d.lastSlot = null; d.preview = null; G.renderRack(d.base || G.rack); }
    var sr = $('scene').getBoundingClientRect(), h = G.scene.hitTest(e.clientX - sr.left, e.clientY - sr.top);
    G.scene.meldHighlight = h && h.type === 'meld' ? h.meld : null;
    G.scene.targeting = h && h.type === 'player' && h.pid !== G.me ? [h.pid] : null;
    var rk = document.querySelector('.rack');
    var above = rk && e.clientY < rk.getBoundingClientRect().top - 10;
    d.gh.classList.toggle('ok', !!above);
    // dumanda el akışı (şaşırtmaca)
    var fog = G.view.players.some(function (p) { return p.smoking; });
    if (d.ids && fog && above) { d.streaming = true; G.streamHand(e.clientX, e.clientY, true); }
    else if (d.streaming && !above) { d.streaming = false; G.streamHand(e.clientX, e.clientY, false); }
  }
  function endTileDrag(e) {
    var d = G.drag; G.drag = null;
    if (!d) return;
    d.gh.remove();
    G.scene.meldHighlight = null; G.scene.targeting = null;
    G._suppressClick = Date.now();
    if (d.streaming) G.streamHand(e.clientX, e.clientY, false);
    var v = G.view, me = v.players[v.me];
    var slot = rackSlotAt(e.clientX, e.clientY);
    if (slot != null) {
      if (d.incoming === 'foot') { G.footGrab(d.carrier, slot); G.renderRack(); return; }
      if (d.incoming) {
        // desteden/yandan ıstakada seçilen yere al
        G.pendingSlot = slot;
        G.act({ type: 'draw', from: d.incoming });
        G.renderRack();
        return;
      }
      var res = insertAt(d.base, slot, d.ids);
      if (res) { G.rack = res; S.tile(); }
      G.renderRack(); G.renderOkeyActions(); G.renderCheatBar();
      return;
    }
    if (d.incoming === 'foot') { G.footGrab(d.carrier, null); G.renderRack(); return; }
    if (d.incoming) { G.renderRack(); return; }
    G.renderRack();
    var fd = (G.scene.underHits || []).filter(function (q) { return q.type === 'footDrop' && e.clientX >= q.x0 && e.clientX <= q.x1 && e.clientY >= q.y0 && e.clientY <= q.y1; })[0];
    if (fd && d.ids && d.ids.length === 1) { G.footPut(d.ids[0]); return; }
    var rk = document.querySelector('.rack');
    if (rk && e.clientY > rk.getBoundingClientRect().top) return;
    var sr = $('scene').getBoundingClientRect(), h = G.scene.hitTest(e.clientX - sr.left, e.clientY - sr.top);
    var one = d.ids.length === 1 ? d.ids[0] : null;
    if (me.smoking && one != null && h && (h.type === 'deck' || (h.type === 'player' && h.pid !== G.me))) { G.act({ type: 'steal', tile: one, from: h.type === 'deck' ? 'deck' : h.pid }); G.sel = []; return; }
    if (one != null && h && h.type === 'player' && v.rules.esli && v.players[(v.me + 2) % 4] && v.players[(v.me + 2) % 4].id === h.pid) { G.act({ type: 'footStart', tile: one }); return; }
    if (h && h.type === 'meld') { G.act({ type: 'add', meld: h.meld, tiles: d.ids.slice(), down: G.downOf(d.ids) }); G.sel = []; return; }
    if (one != null && v.turn === v.me && v.phase === 'play') { G.act({ type: 'discard', tile: one }); G.sel = []; return; }
    var fog = v.players.some(function (p) { return p.smoking; });
    if (fog) G.hint(me.smoking ? 'Hedef yok: sadece şaşırtmaca yaptın.' : 'Yalnızca nargile içen çalabilir; ama el hareketin herkesi şaşırttı!', false);
    else G.hint(v.turn === v.me ? (v.phase === 'draw' ? 'Önce taş al.' : 'Birden fazla taşı atamazsın.') : 'Sıranı bekle; ama ıstakanı düzenleyebilirsin.', false);
  }
  $('hand').addEventListener('pointerdown', function (e) {
    if (!G || G.kind !== 'okey' || G.isYanci()) return;
    var el = e.target.closest('.tile'); if (!el) return;
    var id = +el.dataset.id;
    G._pd = { id: id, x0: e.clientX, y0: e.clientY, pid: e.pointerId };
  });
  $('scene').addEventListener('pointerdown', function (e) {
    if (!G || G.kind !== 'okey' || G.isYanci()) return;
    var v = G.view; if (!v || v.turn !== v.me || v.phase !== 'draw') return;
    var sr = $('scene').getBoundingClientRect(), h = G.scene.hitTest(e.clientX - sr.left, e.clientY - sr.top);
    if (!h || (h.type !== 'deck' && h.type !== 'discardTake')) return;
    var n = v.players.length, prev = (((v.me - v.dir) % n) + n) % n;
    G._pd = { incoming: h.type === 'deck' ? 'deck' : 'discard', face: h.type === 'deck' ? null : v.discards[prev].top.slice(-1)[0], x0: e.clientX, y0: e.clientY, pid: e.pointerId };
  });
  window.addEventListener('pointerdown', function (e) {
    if (!G || G.kind !== 'okey' || G.isYanci() || !G.scene.underHits || !G.scene.underHits.length) return;
    var h = null; G.scene.underHits.forEach(function (q) { if (e.clientX >= q.x0 && e.clientX <= q.x1 && e.clientY >= q.y0 && e.clientY <= q.y1) h = q; });
    if (!h) return;
    e.preventDefault(); e.stopPropagation();
    if (h.type === 'footDrop') { G.footPut(G.sel.length === 1 ? G.sel[0] : null); return; }
    G._pd = { incoming: 'foot', carrier: h.carrier, face: null, x0: e.clientX, y0: e.clientY, pid: e.pointerId };
  }, true);
  window.addEventListener('pointermove', function (e) {
    if (!G || G.kind !== 'okey') return;
    var um = G.scene && G.scene.underMode;
    if (um) G.scene.uv.pointer(um, e.clientX, e.clientY, window.innerWidth, window.innerHeight, G.scene.underRect);
    if (G._pd && e.pointerId === G._pd.pid && !G.drag) {
      var dx = e.clientX - G._pd.x0, dy = e.clientY - G._pd.y0;
      if (dx * dx + dy * dy > 49) {
        var pd = G._pd; G._pd = null;
        if (pd.incoming) startTileDrag({ incoming: pd.incoming, carrier: pd.carrier, face: pd.face, x0: pd.x0 }, e);
        else {
          var ids = G.sel.indexOf(pd.id) >= 0 && G.sel.length > 1 ? G.rack.filter(function (x) { return G.sel.indexOf(x) >= 0; }) : [pd.id];
          var base = G.rack.map(function (x) { return ids.indexOf(x) >= 0 ? null : x; });
          startTileDrag({ ids: ids, base: base, face: G.tileById(pd.id), x0: pd.x0 }, e);
        }
      }
    }
    if (G.drag) { e.preventDefault(); moveTileDrag(e); }
  }, { passive: false });
  window.addEventListener('pointerup', function (e) {
    if (!G || G.kind !== 'okey') return;
    if (G._pd && G._pd.incoming === 'foot' && !G.drag) G.footGrab(G._pd.carrier, null);
    G._pd = null;
    if (G.drag) endTileDrag(e);
  });

  // ======================= KULE OTURUMU =======================
  GameSession.prototype.kuleInit = function () {
    var self = this, sc = this.scene;
    var sim = this.sim = new KH.KuleSim({
      onPlaced: function (info) { self.kuleReport({ type: 'placed', snap: info.snap, level: info.level, mid: info.mid, levels: info.levels }); },
      onCollapse: function (info) { self.kuleReport({ type: 'collapse', snap: info.snap, punch: info.punch }); },
      onStream: function (m) { self.sendStream(m); },
      onGrab: function () { if (sim.turn && !sim.turn.bot) self.act({ type: 'grab', on: true }); },
      onCarry: function () { S.tile(); self.kuleHint(); },
      onFall: function () { S.bad(); self.kuleHint(); },
      onRetry: function (n) { S.bad(); if (sim.turn && !sim.turn.bot) { toast('Blok üstten düştü! Kule ayakta, tekrar koy. (' + n + ')'); self.kuleHint(); } },
      onSlip: function () { S.tile(); if (sim.turn && !sim.turn.bot) toast('Blok kayıp düştü, kule ayakta: al, üste koy!'); },
      onShakeDone: function (punched) {
        if (!punched) return;
        var t = sim.turn, snap = sim.snapshot();
        sim.stopSim();
        if (!t) return;
        self._punchWait = Date.now(); self._punchTurn = self.view ? self.view.turn : -1;
        if (t.bot) { if (self.botDispatch) self.botDispatch({ type: 'punchOk', pid: t.pid, snap: snap }); }
        else self.act({ type: 'punchOk', snap: snap });
      }
    });
    sc.sim = sim;
    sc.onPunch = function (e) { self.kulePunch(e); };
    var origFrame = sc.frame;
    sc.frame = function (t) {
      var dt = self._simLast ? Math.min(50, Math.max(0, t - self._simLast)) : 16; self._simLast = t;
      if (self.sim) self.sim.update(dt, t);
      self._lastSimT = performance.now();
      // yakın plan açıkken masa arka planda seyrek çizilir
      if (K3.open && (self._fskip = (self._fskip || 0) + 1) % 4) return;
      origFrame.call(this, t);
    };
    // sekme arka plandayken (rAF durur) fizik ve botlar yine de ilerlesin
    this._kBg = setInterval(function () {
      var now = performance.now();
      var gap = now - (self._lastSimT || now); if (!self._lastSimT) self._lastSimT = now;
      if (!self.sim || gap <= 120) return;
      // tarayıcı zamanlayıcıyı da seyreltir: geçen süreyi küçük dilimlerle tamamla (en çok 1.2 sn)
      for (var left = Math.min(1200, gap); left > 0 && self.sim; left -= 33) { self.sim.update(Math.min(33, left), now - left); if (performance.now() - now > 400) break; }
      self._lastSimT = performance.now(); self._simLast = 0;
    }, 50);
    this._kTick = setInterval(function () { if (self.view && self.kind === 'kule') { self.kuleStatus(); self.kuleHint(); } }, 400);
  };
  // fizik sonucu: kendi turumsa hamle olarak gönder; botsa oyunu yöneten olarak doğrudan
  GameSession.prototype.kuleReport = function (a) {
    var t = this.sim.turn;
    this.sim.stopSim();
    if (t && t.bot) { a.pid = t.pid; if (this.botDispatch) this.botDispatch(a); }
    else this.act(a);
  };
  GameSession.prototype.kuleResponsible = function (pid) {
    if (pid === this.me) return true;
    return !!(this.botRunner && this.botRunner(pid));
  };
  GameSession.prototype.kulePunch = function (e) {
    var sim = this.sim; if (!sim) return;
    if (!this.kuleResponsible(e.pid)) return;
    if (sim.role !== 'sim') sim.startTurn({ pid: e.pid, bot: e.pid !== this.me, idle: true, cur: this.view ? this.view.cur : {} });
    if (sim.bot) sim.bot = null;
    sim.punch(1.15, (Date.now() & 0xffff) + 1);
  };
  GameSession.prototype.kuleBotTurn = function (pid) {
    var v = this.view, sim = this.sim;
    if (!sim) return;
    var self = this;
    var go = function () {
      if (!self.sim || !self.view) return;
      if (self.view.phase !== 'play' || self.view.players[self.view.turn].id !== pid) { setTimeout(go, 300); return; }
      if (sim.state === 'shake') { setTimeout(go, 400); return; }
      sim.startTurn({ pid: pid, bot: true, cur: self.view.cur });
    };
    setTimeout(go, 200);
  };
  GameSession.prototype.kuleSync = function (events) {
    var v = this.view, sim = this.sim; if (!sim) return;
    var rebuild = v.towerId !== sim.towerId;
    if (rebuild) sim.build(v.towerId, v.seed, v.levels, v.snap);
    else if (sim.role !== 'sim' && v.snap && events.some(function (e) { return e.t === 'placed' || e.t === 'collapse'; })) sim.restore(v.snap);
    var turnPid = v.players[v.turn] && v.players[v.turn].id;
    if (sim.role === 'sim' && sim.turn) {
      var stale = v.phase !== 'play' || sim.turn.pid !== turnPid;
      if (stale && sim.state !== 'fallen') sim.stopSim();
    }
    // kendi turum: (yeniden) başlat
    if (v.phase === 'play' && turnPid === this.me && !this.isYanci() && (sim.role !== 'sim' || sim.state === 'done') && !v.reflect && !(this._punchWait && Date.now() - this._punchWait < 4000 && v.turn === this._punchTurn)) {
      sim.startTurn({ pid: this.me, local: true, cur: v.cur });
      this.kDrag = null;
      K3.show('play');
    }
  };

  GameSession.prototype.renderKule = function () {
    var v = this.view, me = v.players[v.me], self = this;
    this.kuleStatus();
    $('hud-round').textContent = 'El ' + v.round + ' · ' + (KU.TYPES[v.rules.tur] ? KU.TYPES[v.rules.tur].name : '');
    $('me-line').textContent = me.name + ' · ' + v.hand.length + ' kart' + (v.rules.tur === 'puanli' ? ' · ' + me.score + ' puan' : ' · ' + me.wins + ' galibiyet') + (me.out ? ' · elendin' : '');
    // eldeki kartlar
    var myTurn = v.turn === v.me && v.phase === 'play';
    var busy = this.sim && (this.sim.state === 'push' || this.sim.state === 'carry' || this.sim.state === 'settle' || this.sim.state === 'fallen');
    $('hand').innerHTML = '<div class="kcards">' + v.hand.map(function (c) {
      var d = KU.CARDS[c.k], dis = !myTurn || d.reaction || (busy && c.k !== 'cay');
      return '<button type="button" class="kcard' + (dis ? ' dis' : '') + '" data-kc="' + c.id + '" title="' + esc(d.desc) + '"><img alt="" src="' + KH.KuleCards.url(c.k) + '"><span>' + esc(d.desc) + '</span></button>';
    }).join('') + (v.hand.length ? '' : '<div class="kc-empty">Elinde kart yok. Başarılı her çekişte bir kart gelir.</div>') + '</div>';
    $('k3-cards').innerHTML = $('hand').innerHTML;
    var btns = [];
    if (myTurn && this.sim && this.sim.role === 'sim' && !this.sim.bot) btns.push(['primary small', 'k3', '🔍 Kuleye eğil (çekmek için)']);
    else btns.push(['ghost small', 'k3w', '🔍 Yakından izle']);
    btns.push(['ghost small', 'kRotL', '⟲'], ['ghost small', 'kRotR', '⟳']);
    if (myTurn && this.sim && this.sim.state === 'carry') btns.push(['secondary small', 'kBack', '↩ Bloğu bırakma, üste koy']);
    if (v.phase === 'over' || v.phase === 'roundOver') btns.push(['gold', 'kRes', '🏆 Sonuçlar']);
    $('actions').innerHTML = btns.map(function (b) { return '<button type="button" class="' + b[0] + '" data-act="' + b[1] + '">' + b[2] + '</button>'; }).join('');
    this.kuleHint();
    // iade sorusu
    if (v.reflect && v.reflect.to === this.me && this._reflAsked !== v.seq) {
      this._reflAsked = v.seq;
      var c = KU.CARDS[v.reflect.card], from = v.players.filter(function (p) { return p.id === v.reflect.from; })[0];
      modal('<h2>' + c.ico + ' ' + esc(c.name) + '</h2><p><b>' + esc(from ? from.name : '') + '</b> bu kartı sana attı: ' + esc(c.desc) + '</p><p>Elinde <b>↩️ Aynen İade</b> var. Geri yollayalım mı?</p>' +
        '<div class="acts"><button class="ghost" type="button" id="kr-no">Kabul et</button><button class="gold" type="button" id="kr-yes">↩️ Aynen İade!</button></div>');
      $('kr-no').onclick = function () { closeModal(); self.act({ type: 'accept' }); };
      $('kr-yes').onclick = function () { closeModal(); self.act({ type: 'reflect' }); };
    }
  };
  GameSession.prototype.kuleStatus = function () {
    var v = this.view; if (!v) return;
    var st = $('status'), stx = $('status-text'), dot = $('status-dot');
    var tp = v.players[v.turn], myTurn = v.turn === v.me && v.phase === 'play';
    var left = Math.max(0, Math.ceil((v.timeLeft - (performance.now() - this.scene.timerStart)) / 1000));
    var eff = []; if (v.cur.titrek) eff.push('🫨'); if (v.cur.duman) eff.push('💨'); if (v.cur.tekel) eff.push('🫳');
    dot.style.background = myTurn ? '#7ee0a0' : '#e1b44a';
    st.className = 'status' + (myTurn ? ' me' : '');
    if (v.phase === 'over') stx.textContent = 'El bitti';
    else if (v.phase === 'roundOver') stx.textContent = 'Yeni kule kuruluyor…';
    else if (v.phase === 'reflect') stx.textContent = 'Aynen İade bekleniyor…';
    else if (myTurn) stx.textContent = 'Sıra sende · ' + (v.pulls - v.pullsDone > 1 ? (v.pulls - v.pullsDone) + ' blok çekeceksin' : 'bir blok çek, üste koy') + (eff.length ? ' · ' + eff.join(' ') : '') + (v.rules.turnSeconds ? ' · ' + left + ' sn' : '');
    else stx.textContent = 'Sıra: ' + (tp ? tp.name : '') + (eff.length ? ' ' + eff.join(' ') : '') + (v.rules.turnSeconds ? ' · ' + left + ' sn' : '');
    $('k3-status').textContent = stx.textContent;
  };
  GameSession.prototype.kuleHint = function () {
    var v = this.view, sim = this.sim; if (!v || !sim) return;
    var myTurn = v.turn === v.me && v.phase === 'play' && sim.role === 'sim' && !sim.bot;
    var h = '';
    if (!myTurn) h = K3.open ? 'Yakından izliyorsun: sürükleyerek kulenin etrafında dön, tekerlekle yakınlaş. Esc: masaya dön.' : 'Kuleyi izle. 🔍 Yakından izle ile 3D açabilir, ⟲ ⟳ ile tablayı döndürebilirsin. Kartlarını sıra sende oynarsın.';
    else if (sim.state === 'pick') h = (v.cur.tekel ? '🫳 Bir elin cebinde: sadece itebilirsin. ' : '') + (K3.open ? 'Gevşek bir blok bul: bloğa bas ve sürükleyerek it ya da çek. Boşlukta sürükleyerek kulenin etrafında dön.' : 'Kuleye eğil (🔍) ya da buradan bloğa tıklayıp sürükle. Sıkı blok kuleyi de sürükler! (En üst iki kattan alınmaz.)');
    else if (sim.state === 'push') h = sim.feel && sim.feel.grip ? 'Uç dışarıda: artık tutup çekebilirsin. Yavaş git, kule sallanmasın.' : 'Ucundan yavaşça it. Gösterge kırmızıysa blok sıkı: zorlama, başka blok dene. Çekmek için ucun biraz dışarı çıkması lazım.';
    else if (sim.state === 'carry') h = 'Blok elinde! Kulenin tepesindeki parlayan yuvanın üstüne getir ve tıkla.';
    else if (sim.state === 'settle') h = 'Kule duruluyor… nefesini tut.';
    else if (sim.state === 'shake') h = '👊 Masa sallandı! Kule dayanırsa bu el çekmezsin.';
    else if (sim.state === 'wait') h = 'Kule dayandı!';
    else if (sim.state === 'fallen') h = 'Eyvah!';
    this.hint(h, false);
  };
  GameSession.prototype.kuleAction = function (what) {
    var sc = this.scene, v = this.view;
    if (what === 'kRotL') sc.yawT -= 0.6;
    if (what === 'kRotR') sc.yawT += 0.6;
    if (what === 'kRes') this.showKuleResults();
    if (what === 'k3') K3.show('play');
    if (what === 'k3w') K3.show(this.sim && this.sim.role === 'sim' && !this.sim.bot && v.turn === v.me ? 'play' : 'watch');
  };
  GameSession.prototype.kulePlay = function (cid) {
    var v = this.view, self = this;
    var c = v.hand.filter(function (x) { return x.id === cid; })[0]; if (!c) return;
    var d = KU.CARDS[c.k];
    if (v.turn !== v.me || v.phase !== 'play') { this.hint('Kartları sıra sende oynarsın.', true); return; }
    if (d.reaction) { this.hint('Aynen İade, sana kart atıldığında kendiliğinden sorulur.', false); return; }
    if (d.target) this.pickTarget(function (pid) { if (pid) self.act({ type: 'play', card: cid, target: pid }); }, d.ico + ' ' + d.name + ': kime?');
    else this.act({ type: 'play', card: cid });
  };
  GameSession.prototype.showKuleResults = function () {
    var v = this.view; if (!v || !v.results) return;
    var r = v.results, self = this;
    var name = function (pid) { var p = v.players.filter(function (x) { return x.id === pid; })[0]; return p ? p.name : ''; };
    var rows, title;
    if (r.type === 'puanli') {
      title = r.final ? name(r.winner) + ' kazandı!' : name(r.loser) + ' kuleyi yıktı (−10)';
      rows = v.players.slice().sort(function (a, b) { return b.score - a.score; }).map(function (p) { return '<tr' + (p.id === r.winner ? ' class="win"' : '') + '><td>' + esc(p.name) + '</td><td>' + p.score + '</td></tr>'; }).join('');
      rows = '<tr><th>Oyuncu</th><th>Puan</th></tr>' + rows;
    } else {
      title = r.type === 'eleme' ? name(r.winner) + ' son ayakta kalan!' : name(r.loser) + ' kuleyi yıktı!';
      rows = '<tr><th>Oyuncu</th><th>Galibiyet</th></tr>' + v.players.slice().sort(function (a, b) { return b.wins - a.wins; }).map(function (p) { return '<tr' + (p.id === r.loser ? ' class="lose"' : '') + '><td>' + esc(p.name) + (p.id === r.loser ? ' 💥' : '') + '</td><td>' + p.wins + '</td></tr>'; }).join('');
    }
    var hero = v.players.filter(function (p) { return p.id === (r.winner || r.loser); })[0] || v.players[v.me];
    var canNext = this.mode !== 'guest' && (v.phase === 'over');
    modal('<div class="winner-hero"><canvas id="win-av"></canvas><div><h2>' + esc(title) + '</h2><p>' + esc(KU.TYPES[r.type].desc) + (r.type === 'puanli' && !r.final ? ' · El ' + r.round + '/' + r.rounds : '') + '</p></div></div>' +
      '<table class="score-table">' + rows + '</table>' +
      '<div class="acts"><button class="ghost" type="button" id="btn-ro-exit">Masadan kalk</button>' +
      (canNext ? '<button class="primary" type="button" id="btn-ro-next">Yeni kule kur</button>' : v.phase === 'roundOver' ? '<button class="secondary" type="button" disabled>Sonraki el birazdan…</button>' : '<button class="secondary" type="button" disabled>Oda sahibi yeni kuleyi kuracak…</button>') + '</div>');
    drawHeadIcon($('win-av'), hero.avatar, { expr: r.winner ? 'happy' : 'sad' });
    $('btn-ro-exit').onclick = function () { closeModal(); self.exit(); };
    if ($('btn-ro-next')) $('btn-ro-next').onclick = function () { closeModal(); self.nextRound(); };
  };

  // fontlar yüklenince kule kartlarını yeniden çiz
  C.ready().then(function () { KH.KuleCards.cache = {}; KH.KuleCards.urls = {}; if (G && G.kind === 'kule' && G.view) G.renderKule(); });
  // ---- kule yakın plan (3D pencere) ----
  var K3 = new KH.Kule3D({
    el: $('kule3d'), cv: $('k3-cv'),
    session: function () { return G && G.kind === 'kule' ? G : null; },
    onClose: function () { if (G && G.kind === 'kule' && G.view) { G.renderKule(); } }
  });
  $('k3-close').addEventListener('click', function () { K3.hide(); });
  $('k3-tools').addEventListener('click', function (e) {
    var b = e.target.closest('[data-k3]'); if (!b) return;
    var k = b.dataset.k3;
    if (k === 'left') K3.yawT -= 0.5; else if (k === 'right') K3.yawT += 0.5;
    else if (k === 'up') K3.pitchT = Math.min(1.45, K3.pitchT + 0.25); else if (k === 'down') K3.pitchT = Math.max(0.02, K3.pitchT - 0.25);
    else if (k === 'in') K3.zoom(0.8); else if (k === 'out') K3.zoom(1.25);
    else if (k === 'top') K3.topView(); else if (k === 'reset') K3.resetCam();
  });
  $('k3-cards').addEventListener('click', function (e) {
    if (!G || G.kind !== 'kule') return;
    var b = e.target.closest('[data-kc]'); if (b) G.kulePlay(+b.dataset.kc);
  });

  // ---- kule girişi: blok seç, it/çek, taşı, koy; tablayı döndür ----
  function kPos(e) { var r = $('scene').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function kMine() { return G && G.kind === 'kule' && G.sim && G.sim.role === 'sim' && !G.sim.bot && G.view && G.view.turn === G.view.me; }
  $('scene').addEventListener('pointerdown', function (e) {
    if (!G || G.kind !== 'kule') return;
    var p = kPos(e), sc = G.scene, sim = G.sim;
    if (e.button === 2 || (!kMine() && e.button === 0)) { G.kRot = { x0: p.x, yaw0: sc.yawT }; return; }
    if (sim.state === 'carry') { if (!sim.drop()) G.hint('Bloğu kulenin üstündeki parlayan yuvaya getir.', true); else S.knock(); return; }
    var f = sc.pickBlock(p.x, p.y);
    if (!f) { G.kRot = { x0: p.x, yaw0: sc.yawT }; return; }
    if (sim.state === 'push' && f.i !== sim.sel) {
      var moved = KH.Phys.v.len(KH.Phys.v.sub(sim.blocks[sim.sel].p, sim.grabInfo.start));
      if (moved > 0.15) { G.hint('Elini sürdüğün bloğu bitirmelisin!', true); return; }
      sim.release(); sim.state = 'pick'; sim.sel = -1;
    }
    if (sim.state === 'pick') {
      if (!sim.allowed(f.i)) { G.hint('Bu bloğu alamazsın: en üst iki kattan (ve yerinden oynamış bloklardan) çekilmez.', true); return; }
      var b = sim.blocks[f.i];
      var endSign;
      if (f.axis === 0) endSign = f.sign;
      else {
        var a = KH.Phys.v.toWorld(b.R, [1, 0, 0]), as = sc.rotVec(a), ctr = sc.toScene(b.p), cam = sc.cam.pos;
        endSign = as[0] * (cam[0] - ctr.x) + as[1] * (cam[1] - ctr.y) + as[2] * (cam[2] - ctr.z) > 0 ? 1 : -1;
      }
      sim.grab(f.i, endSign);
      S.tile();
    }
    if (sim.state === 'push') {
      G.kDrag = { x0: p.x, y0: p.y, d0: sim.grabInfo.d };
      sim.setPush(sim.grabInfo.d);
      try { $('scene').setPointerCapture(e.pointerId); } catch (er) {}
    }
  });
  $('scene').addEventListener('contextmenu', function (e) { if (G && G.kind === 'kule') e.preventDefault(); });
  window.addEventListener('pointermove', function (e) {
    if (!G || G.kind !== 'kule' || K3.open) return;
    var p = kPos(e), sc = G.scene, sim = G.sim;
    if (G.kRot) { sc.yawT = G.kRot.yaw0 + (p.x - G.kRot.x0) / 160; return; }
    if (!kMine()) { if (sim) sim.hover = -1; return; }
    if (sim.state === 'pick') {
      var f = sc.pickBlock(p.x, p.y);
      sim.hover = f ? f.i : -1;
      $('scene').style.cursor = f ? (sim.allowed(f.i) ? 'grab' : 'not-allowed') : 'default';
    } else if (sim.state === 'push' && G.kDrag) {
      var g = sim.grabInfo, b = sim.blocks[sim.sel];
      var an = KH.Phys.v.add(g.start, KH.Phys.v.mul(g.a, g.s * 0.75));
      var s0 = sc.toScene(an), s1 = sc.toScene(KH.Phys.v.add(an, g.a));
      var P0 = sc.P(s0.x, s0.y, s0.z), P1 = sc.P(s1.x, s1.y, s1.z);
      var vx = P1.x - P0.x, vy = P1.y - P0.y, l2 = vx * vx + vy * vy || 1;
      var dd = ((p.x - G.kDrag.x0) * vx + (p.y - G.kDrag.y0) * vy) / l2;
      sim.setPush(G.kDrag.d0 + dd);
      if (Math.abs(sim.grabInfo.d - (G.kDrag.d0 + dd)) > 1e-6) G.kDrag.d0 = sim.grabInfo.d - dd;
      $('scene').style.cursor = 'grabbing';
    } else if (sim.state === 'carry') {
      var slots = sim.carry.slots, h = (slots[0] ? slots[0].p[1] + 0.45 : 4) * KH.KuleScene.SC;
      var w = sc.unproject(p.x, p.y + (sc.camShift || 0), h);
      var ph = sc.fromSceneXZ(w.x, w.z);
      sim.carryTo(ph[0], ph[1]);
      $('scene').style.cursor = sim.carry.slot ? 'pointer' : 'move';
    }
  });
  window.addEventListener('pointerup', function () {
    if (!G || G.kind !== 'kule' || K3.open) return;
    G.kRot = null;
    if (G.kDrag) { G.kDrag = null; if (G.sim) G.sim.release(); }
  });
  $('hand').addEventListener('click', function (e) {
    if (!G || G.kind !== 'kule') return;
    var b = e.target.closest('[data-kc]'); if (b) G.kulePlay(+b.dataset.kc);
  });
  document.addEventListener('keydown', function (e) {
    if (!G || G.kind !== 'kule' || K3.open || /INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
    if (e.key === 'ArrowLeft') G.scene.yawT -= 0.35;
    if (e.key === 'ArrowRight') G.scene.yawT += 0.35;
  });

  // ---- oyun ekranı olayları ----
  $('actions').addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b && G) { if (G.kind === 'okey') G.okeyAction(b.dataset.act); else if (G.kind === 'kule') G.kuleAction(b.dataset.act); else G.onAction(b.dataset.act); } });
  $('cheat-bar').addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b && G && !b.disabled) G.okeyAction(b.dataset.act); });
  // ---- kartı sürükleyerek atma ----
  var drag = null;
  $('hand').addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.card'); if (!b || !G || !G.view || G.kind === 'okey') return;
    drag = { el: b, id: +b.dataset.id, x0: e.clientX, y0: e.clientY, on: false, pid: e.pointerId };
  });
  window.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.on && dx * dx + dy * dy > 90) {
      if (!(G.isMyTurn() || G.isPenaltyMe())) { G.hint('Sıranı bekle.', false); drag = null; return; }
      drag.on = true;
      var r = drag.el.getBoundingClientRect();
      var gh = drag.el.cloneNode(true);
      gh.className = 'card drag-ghost'; gh.style.left = '0px'; gh.style.top = '0px'; gh.style.bottom = 'auto';
      gh.style.width = r.width + 'px'; gh.style.height = r.height + 'px';
      document.body.appendChild(gh);
      drag.gh = gh; drag.w = r.width; drag.h = r.height;
      drag.group = (G.sel.indexOf(drag.id) >= 0 && G.sel.length > 1) ? G.sel.slice() : [drag.id];
      drag.group.forEach(function (id) { var el = $('hand').querySelector('[data-id="' + id + '"]'); if (el) el.style.opacity = '.25'; });
      if (drag.group.length > 1) gh.setAttribute('data-n', drag.group.length);
    }
    if (drag.on) {
      e.preventDefault();
      var rot = Math.max(-0.4, Math.min(0.4, dx / 600));
      drag.gh.style.transform = 'translate(' + (e.clientX - drag.w / 2) + 'px,' + (e.clientY - drag.h * 0.6) + 'px) rotate(' + rot + 'rad) scale(1.08)';
      var sr = $('scene').getBoundingClientRect();
      var h = G.scene.hitTest(e.clientX - sr.left, e.clientY - sr.top);
      var over = h && h.type === 'player' && h.pid !== G.me ? h.pid : null;
      G.scene.targeting = over ? [over] : null;
      drag.over = over;
      drag.gh.classList.toggle('ok', e.clientY < $('hand').getBoundingClientRect().top - 20);
    }
  }, { passive: false });
  window.addEventListener('pointerup', function (e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var d = drag; drag = null;
    if (!d.on) return;
    d.gh.remove();
    if (G) G.scene.targeting = null;
    $('hand').querySelectorAll('.card').forEach(function (el) { el.style.opacity = ''; });
    G._suppressClick = Date.now();
    if (e.clientY < $('hand').getBoundingClientRect().top - 20) {
      G.sel = d.group.slice();
      G.tryPlay(d.group.slice(), d.over);
      G.renderHand();
    }
  });
  window.addEventListener('pointercancel', function () { if (drag && drag.gh) drag.gh.remove(); drag = null; });

  $('hand').addEventListener('click', function (e) {
    if (G && G.kind === 'okey' && e.target.closest('.rack-info') && !G.isYanci()) { if (G.view.rules.hile) G.okeyAction('guard'); return; }
    if (G && G.kind === 'okey') {
      var tl = e.target.closest('.tile'); if (!tl || !G.view) return;
      if (G._suppressClick && Date.now() - G._suppressClick < 300) return;
      var tid = +tl.dataset.id;
      if (G.isYanci()) return;
      var k = G.sel.indexOf(tid);
      if (k >= 0) G.sel.splice(k, 1); else G.sel.push(tid);
      hideCtx();
      S.tile(); G.renderRack(); G.renderOkeyActions(); G.renderCheatBar();
      return;
    }
    var b = e.target.closest('.card'); if (!b || !G || !G.view) return;
    if (G._suppressClick && Date.now() - G._suppressClick < 300) return;
    var id = +b.dataset.id, v = G.view;
    if (!(G.isMyTurn() || G.isPenaltyMe())) { G.hint('Sıranı bekle.', false); return; }
    var i = G.sel.indexOf(id);
    if (i >= 0) G.sel.splice(i, 1);
    else if (!v.rules.seri) G.sel = [id];
    else G.sel.push(id);
    S.click();
    G.hint(v.rules.seri && G.sel.length ? 'İpucu: kartı masaya sürükleyerek de atabilirsin; ceza kartını bir oyuncunun üstüne bırak.' : '', false);
    G.renderHand(); G.renderActions();
  });
  $('hand').addEventListener('contextmenu', function (e) {
    if (!G || G.kind !== 'okey' || G.isYanci()) return;
    var tl = e.target.closest('.tile'); if (!tl) return;
    e.preventDefault();
    var id = +tl.dataset.id; if (G.sel.indexOf(id) < 0) G.sel = [id];
    if (G.view.rules.hile) G.okeyAction('down');
  });
  $('hand').addEventListener('dblclick', function (e) {
    if (G && G.kind === 'okey') {
      var tl = e.target.closest('.tile'); if (!tl) return;
      var v = G.view; if (!G.isYanci() && v.turn === v.me && v.phase === 'play') { G.act({ type: 'discard', tile: +tl.dataset.id }); G.sel = []; }
      return;
    }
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
    if (G.kind === 'okey') {
      var v = G.view, myT = v.turn === v.me;
      if (h.type === 'nargile') { if (v.rules.hile && !G.isYanci()) G.okeyAction('smoke'); return; }
      if (h.type === 'deck' && myT && v.phase === 'draw') { G.act({ type: 'draw', from: 'deck' }); return; }
      if (h.type === 'zone') { G.showZone(h.owner); return; }
      if (G.isYanci()) return;
      if (h.type === 'downTile') { G.askFlip(h); return; }
      if (h.type === 'fog') { if (!v.players[v.me].smoking) G.okeyAction('fan'); return; }
      if (h.type === 'tableEdge') { if (v.rules.hile) G.okeyAction('peek'); return; }
      if (h.type === 'player' && h.pid !== G.me && !G.targetMode && !(v.players[v.me].smoking && G.sel.length === 1)) { G.playerMenu(h.pid, e.clientX, e.clientY); return; }
      if (h.type === 'deck' && v.players[v.me].smoking && G.sel.length === 1) { G.act({ type: 'steal', tile: G.sel[0], from: 'deck' }); G.sel = []; return; }
      if (h.type === 'discardTake') { G.act({ type: 'draw', from: 'discard' }); return; }
      if (h.type === 'meld' && G.sel.length) { G.act({ type: 'add', meld: h.meld, tiles: G.sel.slice(), down: G.downOf(G.sel) }); G.sel = []; return; }
      if (h.type === 'player' && v.players[v.me].smoking && G.sel.length === 1 && h.pid !== G.me) { G.act({ type: 'steal', tile: G.sel[0], from: h.pid }); G.sel = []; return; }
      if (h.type === 'discardZone' && myT && v.phase === 'play' && G.sel.length === 1) { G.act({ type: 'discard', tile: G.sel[0] }); G.sel = []; return; }
      return;
    }
    if (h.type === 'deck' && G.isMyTurn() && !G.view.drew) { G.act({ type: 'draw' }); return; }
    if (h.type === 'player' && G.view.vulnerable != null && G.view.players[G.view.vulnerable].id === h.pid && h.pid !== G.me) { G.onAction('catch'); return; }
    if (h.type === 'player' && h.pid !== G.me && !G.targetMode) { G.playerMenu(h.pid, e.clientX, e.clientY); return; }
  });
  sceneCv.addEventListener('mousemove', function (e) {
    if (!G) return;
    var r = sceneCv.getBoundingClientRect();
    var h = G.scene.hitTest(e.clientX - r.left, e.clientY - r.top);
    var pointer = h && ((h.type === 'deck' && G.scene.deckActive) || (h.type === 'player' && G.targetMode) || h.type === 'myglass' || h.type === 'cat' || h.type === 'radio' || h.type === 'nargile' || h.type === 'discardTake' || (h.type === 'deck' && G.kind === 'okey' && G.scene.deckActive) || (h.type === 'meld' && G.sel && G.sel.length) || h.type === 'zone' || h.type === 'downTile' || h.type === 'fog' || h.type === 'tableEdge' || (h.type === 'player' && h.pid !== G.me));
    sceneCv.style.cursor = pointer ? 'pointer' : 'default';
  });
  $('target-chips').addEventListener('click', function (e) { var b = e.target.closest('[data-pid]'); if (b && G) G.endTarget(b.dataset.pid); });
  $('btn-cancel-target').addEventListener('click', function () { if (G) G.endTarget(null); });
  document.addEventListener('keydown', function (e) {
    if (!G) return;
    if (e.key === 'Escape') { if (G.targetMode) G.endTarget(null); closeModal(); if (G.closeUnder) G.closeUnder(); hideCtx(); $('emote-menu').classList.add('hidden'); }
    if ((e.key === 'g' || e.key === 'G') && !/INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '') && !e.repeat) { $('emote-menu').classList.toggle('hidden'); }
    if (G.kind === 'okey' && G.view && !G.isYanci()) {
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter' && G._openConfirm && !$('modal').classList.contains('hidden')) { e.preventDefault(); var okFn = G._openConfirm; G._openConfirm = null; okFn(); return; }
      var map = { ' ': 'guard', f: 'fan', e: 'peek', n: 'smoke', q: 'accuse', t: 'tea', a: 'foot', r: 'down' };
      var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (map[k] && G.view.rules.hile && !e.repeat) { e.preventDefault(); G.okeyAction(map[k]); return; }
    }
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
  $('emote-menu').innerHTML = '<div class="em-h">Kaş-göz (birine yap)</div><div class="em-gest">' + KH.Gestures.map(function (g) { return '<button type="button" data-gest="' + g.id + '" title="' + esc(g.label) + '">' + g.ico + '<small>' + esc(g.label.split(' (')[0]) + '</small></button>'; }).join('') + '</div><div class="em-h">Söz</div>' +
    EMOTES.map(function (t) { return '<button type="button" data-emote="' + esc(t) + '">' + esc(t) + '</button>'; }).join('');
  $('btn-tea').addEventListener('click', function () { if (G) G.doTea(); });
  $('btn-emote').addEventListener('click', function () { $('emote-menu').classList.toggle('hidden'); });
  $('emote-menu').addEventListener('click', function (e) {
    var gb = e.target.closest('[data-gest]');
    if (gb && G) {
      $('emote-menu').classList.add('hidden');
      var info = KH.Gestures.filter(function (x) { return x.id === gb.dataset.gest; })[0];
      G.pickTarget(function (pid) { if (pid) G.sendGesture(gb.dataset.gest, pid); }, info.ico + ' ' + info.label + ': kime?');
      return;
    }
    var b = e.target.closest('[data-emote]'); if (!b || !G) return;
    $('emote-menu').classList.add('hidden');
    if (G.sendEmote) G.sendEmote(b.dataset.emote);
    if (/Ocakçı/.test(b.dataset.emote)) G.fxAs(G.me, 'cay');
  });

  // ================== YEREL (BOTLU) OYUN ==================
  function startLocalKule(count) {
    var presets = A.PRESETS.slice().sort(function () { return Math.random() - 0.5; });
    var players = [{ id: clientId, name: myName(), avatar: profile.avatar, isBot: false }];
    for (var i = 1; i < count; i++) { var pr = presets[i - 1]; players.push({ id: 'bot' + i, name: pr.name, avatar: pr.av, isBot: true }); }
    var host;
    G = new GameSession({ mode: 'local', me: clientId, kind: 'kule', sendAction: function (a) { return host.dispatch(a); } });
    var sess = G;
    host = new KH.KuleHost({
      players: players, rules: Object.assign({}, kuleRules),
      onUpdate: function (events, h) { sess.receive({ view: h.viewFor(clientId), events: KU.eventsFor(events, clientId) }); },
      onBotTurn: function (pid) { sess.kuleBotTurn(pid); }
    });
    sess.botDispatch = function (a) { return host.dispatch(a); };
    sess.botRunner = function (pid) { return !!host.auto[pid]; };
    sess.onNextRound = function () { host.startRound(); };
    window.__KH.host = host;
    sess.sendEmote = function (t) { sess.emote(clientId, t); };
    sess.botIds = players.filter(function (p) { return p.isBot; }).map(function (p) { return p.id; });
    sess.onExit = function () { host.destroy(); };
    sess.startAmbient(sess.botIds);
    setTimeout(function () { host.start(); }, 300);
  }
  function startLocal(count) {
    S.unlock();
    if (gameMode === 'kule') return startLocalKule(count);
    var okey = gameMode === 'okey';
    if (okey && okeyRules.esli) count = 4;
    var presets = A.PRESETS.slice().sort(function () { return Math.random() - 0.5; });
    var players = [{ id: clientId, name: myName(), avatar: profile.avatar, isBot: false }];
    for (var i = 1; i < count; i++) { var pr = presets[i - 1]; players.push({ id: 'bot' + i, name: pr.name, avatar: pr.av, isBot: true }); }
    var host;
    G = new GameSession({
      mode: 'local', me: clientId, kind: okey ? 'okey' : 'kart',
      sendAction: function (a) { return host.dispatch(a); }
    });
    var sess = G;
    var ENG = okey ? OK : E;
    host = new (okey ? KH.OkeyHost : KH.GameHost)({
      players: players, rules: Object.assign({}, okey ? okeyRules : rules), npcYanci: false,
      onUpdate: function (events, h) { sess.receive({ view: h.viewFor(clientId), events: ENG.eventsFor(events, clientId) }); },
      onStream: function (m) { sess.onStream(m); }
    });
    if (okey) {
      sess.sendStream = function (m) {
        if (m.t === 'hand') host.handIn(clientId, m.a, m.r, m.on);
        else if (m.t === 'foot') host.footIn(clientId, m.a, m.r);
        else if (m.t === 'footRet') host.footRet(clientId, m.tile);
        else if (m.t === 'footGrab') { var rr = host.footGrab(clientId, m.carrier, m.ret); if (rr && rr.error) sess.hint(rr.error, true); }
      };
      sess.fxAs = function (pid, kind) { if (kind === 'cay') host.dispatch({ type: 'tea', pid: pid }); else sess.scene.fx(pid, kind); };
    }
    sess.onNextRound = function () { host.startRound(); };
    window.__KH.host = host;
    sess.sendEmote = function (t) { sess.emote(clientId, t); };
    sess.botIds = players.filter(function (p) { return p.isBot; }).map(function (p) { return p.id; });
    if (okey) sess.onMateSignal = function (bot, g, from) { if (host.mateSignal) host.mateSignal(bot, g, from); };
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
    var okeyL = lobby.mode === 'okey', maxP = okeyL ? 4 : 6;
    var kuleL = lobby.mode === 'kule';
    $('lobby-mode').textContent = okeyL ? '🀄 101 Okey' + (lobby.rules.esli ? ' · Eşli' : '') + (lobby.rules.katlamali ? ' · Katlamalı' : '') : kuleL ? '🧱 Kule · ' + ((KU.TYPES[lobby.rules.tur] || {}).name || '') : '🃏 Son Kart';
    $('lobby-status').textContent = isHost ? 'Arkadaşlarına kodu ya da davet linkini gönder. ' + (okeyL ? '2–4 kişi; boş yerler başlarken botla dolar' + (lobby.rules.esli ? ' (eşli: 4 kişi)' : '') + '.' : '2–6 kişi oynanır; boş yerlere bot ekleyebilirsin.') : 'Oda sahibinin masayı başlatması bekleniyor…';
    var html = lobby.members.map(function (m, i) {
      return '<div class="seat"><canvas data-av="' + i + '"></canvas><div class="nm">' + esc(m.name) + (m.pid === lobby.hostPid ? ' 👑' : '') + '</div><div class="tg">' + (m.isBot ? 'Bot' : (m.pid === clientId ? 'Sen' : (m.online === false ? 'Bağlantı yok' : 'Oyuncu'))) + '</div>' +
        (isHost && m.pid !== clientId ? '<button class="ghost small kick" type="button" data-kick="' + esc(m.pid) + '">✕</button>' : '') + '</div>';
    }).join('');
    for (var k = lobby.members.length; k < maxP; k++) html += '<div class="seat empty">Boş sandalye</div>';
    var ys = lobby.yancis || [];
    if (ys.length || lobby.role === 'yanci') {
      var nameOf = function (pid) { var mm = lobby.members.filter(function (x) { return x.pid === pid; })[0]; return mm ? mm.name : '?'; };
      html += '<div class="seat yanci-panel" style="grid-column:1/-1;text-align:left;min-height:0">👀 <b>Yancılar:</b> ' + (ys.map(function (y) { return esc(y.name) + ' → ' + esc(nameOf(y.patron)) + '’in yanında'; }).join(' · ') || '—') +
        (lobby.role === 'yanci' ? '<br>Kimin yanına oturacaksın? <select id="y-patron">' + lobby.members.map(function (mm) { return '<option value="' + esc(mm.pid) + '"' + (mm.pid === lobby.myPatron ? ' selected' : '') + '>' + esc(mm.name) + '</option>'; }).join('') + '</select>' : '') + '</div>';
    }
    $('lobby-seats').innerHTML = html;
    $('lobby-seats').querySelectorAll('canvas[data-av]').forEach(function (cv) { drawHeadIcon(cv, lobby.members[+cv.dataset.av].avatar); });
    $('lobby-host-tools').style.display = isHost ? '' : 'none';
    $('btn-start').style.display = isHost ? '' : 'none';
    $('btn-start').disabled = lobby.members.length < (okeyL ? 1 : 2);
    if (okeyL) okeyRulesForm($('lobby-rules'), lobby.rules, isHost, function () { saveOkeyRules(); broadcastLobby(); });
    else if (kuleL) kuleRulesForm($('lobby-rules'), lobby.rules, isHost, function () { saveKuleRules(); broadcastLobby(); });
    else rulesForm($('lobby-rules'), lobby.rules, isHost, function () { saveRules(); broadcastLobby(); });
    if (!isHost) {
      $('lobby-host-tools').style.display = '';
      $('btn-add-bot').style.display = 'none';
    } else $('btn-add-bot').style.display = '';
  }

  function broadcastLobby() {
    if (!lobby || lobby.role !== 'host' || !net) return;
    var lm = { t: 'lobby', code: lobby.code, mode: lobby.mode, members: lobbyMembersPublic(), rules: lobby.rules, hostPid: lobby.hostPid, yancis: (lobby.yancis || []).map(function (y) { return { pid: y.pid, name: y.name, patron: y.patron }; }) };
    net.broadcast(lm);
    // bağlantının 'open' olayı veriden sonra gelirse listede olmayabilir: doğrudan da gönder
    lobby.members.concat(lobby.yancis || []).forEach(function (m) { if (m.conn && net.conns.indexOf(m.conn) < 0) net.send(m.conn, lm); });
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
    lobby = { role: 'host', mode: gameMode, code: null, members: [{ pid: clientId, name: myName(), avatar: profile.avatar, isBot: false, conn: null }], rules: Object.assign({}, gameMode === 'okey' ? okeyRules : gameMode === 'kule' ? kuleRules : rules), hostPid: clientId, started: false, host: null };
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
      var full = lobby.members.length >= (lobby.mode === 'okey' ? 4 : 6);
      if (!existing && lobby.mode === 'okey' && (m.role === 'yanci' || lobby.started || full)) { addYanci(conn, m); return; }
      if (lobby.started) {
        if (!existing) { net.send(conn, { t: 'reject', msg: 'Bu masada oyun başladı. Bir sonraki odaya!' }); return; }
        existing.conn = conn; existing.online = true;
        lobby.host.setAuto(existing.pid, false);
        net.send(conn, { t: 'start', code: lobby.code, kind: lobby.mode });
        net.send(conn, { t: 'state', view: lobby.host.viewFor(existing.pid), events: [], resync: true });
        return;
      }
      if (existing) { existing.conn = conn; existing.name = String(m.name || 'Misafir').slice(0, 18); existing.avatar = A.normalize(m.avatar); existing.online = true; }
      else {
        var maxM = lobby.mode === 'okey' ? 4 : 6;
        if (lobby.members.length >= maxM) { net.send(conn, { t: 'reject', msg: 'Masa dolu (' + maxM + ' kişi).' }); return; }
        lobby.members.push({ pid: m.clientId, name: String(m.name || 'Misafir').slice(0, 18), avatar: A.normalize(m.avatar), isBot: false, conn: conn });
      }
      S.turn();
      broadcastLobby();
      return;
    }
    var ym = (lobby.yancis || []).filter(function (y) { return y.conn === conn; })[0];
    if (ym) { hostYanciMsg(ym, m); return; }
    var mem = memberByConn(conn);
    if (!mem) return;
    if (m.t === 's' && lobby.started && lobby.host && lobby.host.kind === 'kule' && m.m && m.m.t === 'kule') {
      var cur = lobby.host.state.players[lobby.host.state.turn];
      if (!cur || cur.id !== mem.pid) return;           // yalnızca sırası olan yayın yapar
      net.conns.forEach(function (c) { if (c !== conn) net.send(c, { t: 'stream', m: m.m }); });
      if (G) G.onStream(m.m);
      return;
    }
    if (m.t === 's' && lobby.started && lobby.host && lobby.host.kind === 'okey' && m.m) {
      var sm = m.m;
      if (sm.t === 'hand') lobby.host.handIn(mem.pid, +sm.a || 0, Math.min(1.3, +sm.r || 0), !!sm.on);
      else if (sm.t === 'foot') lobby.host.footIn(mem.pid, +sm.a || 0, +sm.r || 0);
      else if (sm.t === 'footRet') lobby.host.footRet(mem.pid, sm.tile);
      else if (sm.t === 'footGrab') { var gr = lobby.host.footGrab(mem.pid, sm.carrier, sm.ret); if (gr && gr.error) net.send(conn, { t: 'err', msg: gr.error }); }
      return;
    }
    if (m.t === 'act' && lobby.started && lobby.host) {
      var a = Object.assign({}, m.a, { pid: mem.pid });
      delete a.sys; delete a.yanci; delete a.now;
      var ALLOWED = lobby.host.kind === 'kule' ? ['play', 'reflect', 'accept', 'grab', 'placed', 'collapse', 'punchOk'] : lobby.host.kind === 'okey' ? ['draw', 'open', 'meld', 'add', 'discard', 'show', 'smoke', 'steal', 'guard', 'fan', 'peek', 'tea', 'footStart', 'footBack', 'footPut', 'accuse', 'flip'] : ['play', 'draw', 'pass', 'accept', 'bluff', 'challenge', 'knock', 'catch'];
      if (ALLOWED.indexOf(a.type) < 0) return;
      var r = lobby.host.dispatch(a);
      if (!r.ok) net.send(conn, { t: 'err', msg: r.error });
    } else if (m.t === 'fx' && (m.kind === 'sip' || m.kind === 'cay')) {
      if (m.kind === 'cay' && lobby.host && lobby.host.kind === 'okey') { lobby.host.dispatch({ type: 'tea', pid: mem.pid }); return; }
      if (G) G.scene.fx(mem.pid, m.kind);
      net.conns.forEach(function (c) { if (c !== conn) net.send(c, { t: 'fx', pid: mem.pid, kind: m.kind }); });
    } else if (m.t === 'gest') {
      if (!KH.Gestures.some(function (x) { return x.id === m.g; })) return;
      net.broadcast({ t: 'gest', pid: mem.pid, g: m.g, target: m.target });
      if (G) G.gestureIn(mem.pid, m.g, m.target);
    } else if (m.t === 'emote') {
      var text = String(m.text || '').slice(0, 40);
      net.broadcast({ t: 'emote', pid: mem.pid, text: text });
      if (G) G.emote(mem.pid, text);
    }
  }

  // ---- yancılar (oda sahibi) ----
  function yanciList() { return (lobby.yancis || []).map(function (y) { return { id: y.pid, name: y.name, avatar: y.avatar, patron: y.patron }; }); }
  function sendYanciState(y, events) {
    var h = lobby.host; if (!h || !h.state) return;
    var v = h.viewFor(y.patron);
    v.yanciMe = { id: y.pid, patron: y.patron };
    net.send(y.conn, { t: 'state', view: v, events: events ? OK.eventsFor(events, y.patron) : [], resync: !events });
  }
  function addYanci(conn, m) {
    lobby.yancis = lobby.yancis || [];
    var y = lobby.yancis.filter(function (x) { return x.pid === m.clientId; })[0];
    if (!y) { y = { pid: m.clientId, name: String(m.name || 'Yancı').slice(0, 18), avatar: A.normalize(m.avatar), patron: lobby.hostPid }; lobby.yancis.push(y); }
    y.conn = conn;
    net.send(conn, { t: 'yanciOk', patron: y.patron });
    if (lobby.started && lobby.host) { lobby.host.setYancis(yanciList()); net.send(conn, { t: 'start', code: lobby.code, kind: 'okey', yanci: true }); sendYanciState(y, null); }
    toast('👀 ' + y.name + ' yancı olarak geldi.');
    broadcastLobby();
  }
  function hostYanciMsg(y, m) {
    var h = lobby.host;
    if (m.t !== 'yact') return;
    if (m.kind === 'patron') {
      var ok = lobby.members.some(function (x) { return x.pid === m.patron; });
      if (ok) { y.patron = m.patron; if (h) { h.setYancis(yanciList()); sendYanciState(y, null); } broadcastLobby(); }
      return;
    }
    if (!h || !h.state) return;
    if (m.kind === 'tost') { h.stream({ t: 'fx', kind: 'tost', pid: y.patron, by: y.name, yid: y.pid }); }
    else if (m.kind === 'whisper') {
      var text = String(m.text || '').slice(0, 60);
      h.stream({ t: 'whisper', to: y.patron, from: y.name, yid: y.pid, text: text });
      h.stream({ t: 'fx', kind: 'whisper', yid: y.pid, pid: y.patron });
    } else if (m.kind === 'accuse') {
      var r = h.yanciAccuse(y.pid, m.target);
      if (!r.ok) net.send(y.conn, { t: 'err', msg: r.error });
    }
  }

  function hostOnClose(conn) {
    var yc = lobby && (lobby.yancis || []).filter(function (y) { return y.conn === conn; })[0];
    if (yc) { lobby.yancis = lobby.yancis.filter(function (y) { return y !== yc; }); if (lobby.host && lobby.host.setYancis) lobby.host.setYancis(yanciList()); broadcastLobby(); return; }
    var mem = memberByConn(conn);
    if (!mem || !lobby) return;
    mem.conn = null;
    if (lobby.started) { mem.online = false; lobby.host.setAuto(mem.pid, true); }
    else { lobby.members = lobby.members.filter(function (x) { return x !== mem; }); broadcastLobby(); }
  }

  $('btn-add-bot').addEventListener('click', function () {
    if (!lobby || lobby.role !== 'host' || lobby.members.length >= (lobby.mode === 'okey' ? 4 : 6)) return;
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
  function startHostKule() {
    lobby.started = true;
    store('kh_kule_rules_v1', lobby.rules);
    net.broadcast({ t: 'start', code: lobby.code, kind: 'kule' });
    G = new GameSession({ mode: 'host', me: clientId, kind: 'kule', sendAction: function (a) { return lobby.host.dispatch(a); } });
    var sess = G;
    $('hud-mode').textContent = 'Oda ' + lobby.code;
    var host = lobby.host = new KH.KuleHost({
      players: lobby.members.map(function (m) { return { id: m.pid, name: m.name, avatar: m.avatar, isBot: m.isBot }; }),
      rules: Object.assign({}, lobby.rules),
      onUpdate: function (events, h) {
        sess.receive({ view: h.viewFor(clientId), events: KU.eventsFor(events, clientId) });
        lobby.members.forEach(function (m) { if (m.conn) net.send(m.conn, { t: 'state', view: h.viewFor(m.pid), events: KU.eventsFor(events, m.pid) }); });
      },
      onBotTurn: function (pid) { sess.kuleBotTurn(pid); }
    });
    sess.sendStream = function (m) { net.broadcast({ t: 'stream', m: m }); };
    sess.botDispatch = function (a) { return host.dispatch(a); };
    sess.botRunner = function (pid) { return !!host.auto[pid]; };
    sess.onNextRound = function () { host.startRound(); };
    sess.sendEmote = function (t) { net.broadcast({ t: 'emote', pid: clientId, text: t }); sess.emote(clientId, t); };
    sess.gestTx = function (g, target) { net.broadcast({ t: 'gest', pid: clientId, g: g, target: target }); sess.gestureIn(clientId, g, target); };
    sess.gestTxAs = function (pid, g, target) { net.broadcast({ t: 'gest', pid: pid, g: g, target: target }); sess.gestureIn(pid, g, target); };
    sess.botIds = lobby.members.filter(function (m) { return m.isBot; }).map(function (m) { return m.pid; });
    sess.onExit = function () { leaveOnline(null); };
    sess.fxAs = function (pid, kind) { if (sess.scene.fx(pid, kind) !== false) net.broadcast({ t: 'fx', pid: pid, kind: kind }); };
    sess.startAmbient(sess.botIds);
    setTimeout(function () { host.start(); }, 300);
  }
  $('btn-start').addEventListener('click', function () {
    if (lobby && lobby.role === 'host' && lobby.mode === 'kule') { if (lobby.members.length >= 2) startHostKule(); return; }
    var okeyL = lobby.mode === 'okey';
    if (!lobby || lobby.role !== 'host' || lobby.members.length < (okeyL ? 1 : 2)) return;
    if (okeyL) {
      // boş sandalyeleri botla doldur (101 dört kişiyle oynanır)
      var want = lobby.rules.esli ? 4 : Math.max(2, Math.min(4, lobby.members.length < 2 ? 4 : lobby.members.length === 2 || lobby.members.length === 3 ? 4 : 4));
      while (lobby.members.length < want) {
        var used = lobby.members.map(function (m) { return m.name; });
        var pr = A.PRESETS.filter(function (p) { return used.indexOf(p.name) < 0; })[0] || A.PRESETS[0];
        lobby.members.push({ pid: 'bot-' + uid(), name: pr.name, avatar: pr.av, isBot: true });
      }
      broadcastLobby();
    }
    lobby.started = true;
    if (okeyL) store('kh_okey_rules_v1', lobby.rules); else store('kh_rules_v1', lobby.rules);
    net.broadcast({ t: 'start', code: lobby.code, kind: lobby.mode });
    G = new GameSession({ mode: 'host', me: clientId, kind: okeyL ? 'okey' : 'kart', sendAction: function (a) { return lobby.host.dispatch(a); } });
    var sess = G;
    var ENG = okeyL ? OK : E;
    $('hud-mode').textContent = 'Oda ' + lobby.code;
    var host = lobby.host = new (okeyL ? KH.OkeyHost : KH.GameHost)({
      players: lobby.members.map(function (m) { return { id: m.pid, name: m.name, avatar: m.avatar, isBot: m.isBot }; }),
      rules: Object.assign({}, lobby.rules),
      onUpdate: function (events, h) {
        sess.receive({ view: h.viewFor(clientId), events: ENG.eventsFor(events, clientId) });
        lobby.members.forEach(function (m) {
          if (m.conn) net.send(m.conn, { t: 'state', view: h.viewFor(m.pid), events: ENG.eventsFor(events, m.pid) });
        });
        (lobby.yancis || []).forEach(function (y) { if (y.conn) sendYanciState(y, events); });
      },
      onStream: function (m) { sess.onStream(m); net.broadcast({ t: 'stream', m: m }); }
    });
    if (okeyL) {
      host.setYancis(yanciList());
      sess.sendStream = function (m) {
        if (m.t === 'hand') host.handIn(clientId, m.a, m.r, m.on);
        else if (m.t === 'foot') host.footIn(clientId, m.a, m.r);
        else if (m.t === 'footRet') host.footRet(clientId, m.tile);
        else if (m.t === 'footGrab') { var rr = host.footGrab(clientId, m.carrier, m.ret); if (rr && rr.error) sess.hint(rr.error, true); }
      };
    }
    sess.onNextRound = function () { host.startRound(); };
    sess.sendEmote = function (t) { net.broadcast({ t: 'emote', pid: clientId, text: t }); sess.emote(clientId, t); };
    sess.gestTx = function (g, target) { net.broadcast({ t: 'gest', pid: clientId, g: g, target: target }); sess.gestureIn(clientId, g, target); };
    sess.gestTxAs = function (pid, g, target) { net.broadcast({ t: 'gest', pid: pid, g: g, target: target }); sess.gestureIn(pid, g, target); };
    sess.botIds = lobby.members.filter(function (m) { return m.isBot; }).map(function (m) { return m.pid; });
    if (okeyL) sess.onMateSignal = function (bot, g, from) { if (host.mateSignal) host.mateSignal(bot, g, from); };
    sess.onExit = function () { leaveOnline(null); };
    sess.fxAs = function (pid, kind) {
      if (okeyL && kind === 'cay') { host.dispatch({ type: 'tea', pid: pid }); return; }
      if (sess.scene.fx(pid, kind) !== false) net.broadcast({ t: 'fx', pid: pid, kind: kind });
    };
    sess.startAmbient(lobby.members.filter(function (m) { return m.isBot; }).map(function (m) { return m.pid; }));
    C.ready().then(function () { host.startRound(); });
  });

  // ---- misafir ----
  function joinRoom(code, asYanci) {
    S.unlock();
    code = KH.Net.normCode(code);
    if (code.length < 4) { toast('Geçerli bir oda kodu gir.', true); return; }
    if (!KH.Net.available()) { toast('Online oyun için PeerJS yüklenemedi. İnternet bağlantını kontrol et.', true); return; }
    lobby = { role: asYanci ? 'yanci' : 'guest', code: code, members: [], rules: Object.assign({}, rules), hostPid: null };
    show('lobby'); renderLobby();
    $('lobby-status').textContent = 'Odaya bağlanılıyor…';
    net = KH.Net.join(code, {
      onOpen: function () { net.send({ t: 'hello', clientId: clientId, name: myName(), avatar: profile.avatar, role: asYanci ? 'yanci' : 'player' }); },
      onData: guestOnData,
      onClose: function () { leaveOnline('Oda sahibiyle bağlantı koptu.'); },
      onError: function (msg) { leaveOnline(msg); }
    });
  }

  function guestOnData(m) {
    if (!m || !m.t || !lobby) return;
    if (m.t === 'lobby') {
      lobby.members = m.members; lobby.rules = m.rules; lobby.hostPid = m.hostPid; lobby.code = m.code; lobby.mode = m.mode || 'kart'; lobby.yancis = m.yancis || [];
      var mine = lobby.yancis.filter(function (y) { return y.pid === clientId; })[0];
      if (mine) { lobby.role = 'yanci'; lobby.myPatron = mine.patron; }
      if (!G) { show('lobby'); renderLobby(); }
    } else if (m.t === 'reject') {
      leaveOnline(m.msg);
    } else if (m.t === 'yanciOk') {
      lobby.role = 'yanci'; lobby.myPatron = m.patron;
      toast('👀 Yancı olarak oturdun. Lobide kimin yanına geçeceğini seçebilirsin.');
      renderLobby();
    } else if (m.t === 'stream') {
      if (G && G.onStream) G.onStream(m.m);
    } else if (m.t === 'start') {
      if (!G) {
        var yanciMode = lobby.role === 'yanci' || m.yanci;
        G = new GameSession({ mode: yanciMode ? 'yanci' : 'guest', me: clientId, kind: m.kind || lobby.mode || 'kart',
          sendAction: function (a) { if (yanciMode) return { ok: false, error: 'Yancılar taş oynayamaz.' }; net.send({ t: 'act', a: a }); return { ok: true }; },
          sendStream: function (sm) { if (!yanciMode) net.send({ t: 's', m: sm }); },
          yAct: function (a) { net.send(Object.assign({ t: 'yact' }, a)); } });
        $('hud-mode').textContent = 'Oda ' + lobby.code;
        G.sendEmote = function (t) { net.send({ t: 'emote', text: t }); };
        G.gestTx = function (g, target) { net.send({ t: 'gest', g: g, target: target }); };
        G.gestReply = false;
        G.fxAs = function (pid, kind) { if (G.scene.fx(pid, kind) !== false) net.send({ t: 'fx', kind: kind }); };
        G.onExit = function () { leaveOnline(null); };
      }
    } else if (m.t === 'state') {
      if (!G) guestOnData({ t: 'start', kind: m.view && (m.view.kind === 'okey' || m.view.kind === 'kule') ? m.view.kind : 'kart', yanci: !!(m.view && m.view.yanciMe) });
      if (m.view && m.view.yanciMe) { G.me = m.view.yanciMe.patron; G.rack = G.view && G.view.players[G.view.me] && G.view.players[G.view.me].id === m.view.yanciMe.patron ? G.rack : null; }
      if (m.events && m.events.some(function (e) { return e.t === 'deal'; })) C.ready();
      G.receive({ view: m.view, events: m.events, resync: m.resync });
    } else if (m.t === 'err') {
      if (G) G.hint(m.msg, true);
    } else if (m.t === 'gest') {
      if (G) G.gestureIn(m.pid, m.g, m.target);
    } else if (m.t === 'emote') {
      if (G) G.emote(m.pid, m.text);
    } else if (m.t === 'fx') {
      if (G) G.scene.fx(m.pid, m.kind);
    }
  }

  $('btn-host').addEventListener('click', startHosting);
  $('btn-join').addEventListener('click', function () { joinRoom($('join-code').value); });
  $('btn-join-yanci').addEventListener('click', function () { joinRoom($('join-code').value, true); });
  $('lobby-seats').addEventListener('change', function (e) {
    if (e.target.id === 'y-patron' && net && lobby && lobby.role === 'yanci') { lobby.myPatron = e.target.value; net.send({ t: 'yact', kind: 'patron', patron: e.target.value }); }
  });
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
  window.__KH = { K3: K3, get G() { return G; }, startLocal: startLocal, profile: profile, joinRoom: joinRoom, startHosting: startHosting, get lobby() { return lobby; } };
})();
