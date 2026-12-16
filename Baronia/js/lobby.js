(function (global) {
  'use strict';

  var Avatar = global.CM.Avatar;
  var Network = global.CM.Network;
  var Storage = global.CM.Storage || (Network && Network.Storage);

  var STORAGE_PROFILE_KEY = 'cakmamono_profile_v1';
  var STORAGE_SESSION_KEY = 'cakmamono_session';

  var els = {
    avatarPreview: document.getElementById('avatar-preview'),
    nameInput: document.getElementById('player-name-input'),
    btnRandomAvatar: document.getElementById('btn-random-avatar'),
    pickerBg: document.getElementById('picker-bg'),
    pickerCostume: document.getElementById('picker-costume'),
    btnSaveCostume: document.getElementById('btn-save-costume'),
    avatarStudio: document.getElementById('avatar-studio'),
    resumeMatchCard: document.getElementById('resume-match-card'),
    resumeCardTitle: document.getElementById('resume-card-title'),
    resumeCardBadge: document.getElementById('resume-card-badge'),
    resumeCardTime: document.getElementById('resume-card-time'),
    resumeCardMeta: document.getElementById('resume-card-meta'),
    btnResumeActiveMatch: document.getElementById('btn-resume-active-match'),
    btnClearActiveMatch: document.getElementById('btn-clear-active-match'),
    modeTabsWrap: document.getElementById('mode-tabs-wrap'),
    onlineEntryView: document.getElementById('online-entry-view'),
    onlineRosterView: document.getElementById('online-roster-view'),
    localSetupView: document.getElementById('local-setup-view'),
    localResumeBanner: document.getElementById('local-resume-banner'),
    localResumeMeta: document.getElementById('local-resume-meta'),
    btnResumeLocalSave: document.getElementById('btn-resume-local-save'),
    btnCreateRoom: document.getElementById('btn-create-room'),
    joinCodeInput: document.getElementById('join-code-input'),
    btnJoinRoom: document.getElementById('btn-join-room'),
    btnRejoinLiveRoom: document.getElementById('btn-rejoin-live-room'),
    recentRoomsWrap: document.getElementById('recent-rooms-wrap'),
    recentRoomsList: document.getElementById('recent-rooms-list'),
    rejoinSeatPicker: document.getElementById('rejoin-seat-picker'),
    rejoinSeatTitle: document.getElementById('rejoin-seat-title'),
    rejoinSeatSub: document.getElementById('rejoin-seat-sub'),
    rejoinSeatList: document.getElementById('rejoin-seat-list'),
    btnCancelSeatPicker: document.getElementById('btn-cancel-seat-picker'),
    activeRoomCode: document.getElementById('active-room-code'),
    btnCopyCode: document.getElementById('btn-copy-code'),
    btnCopyLink: document.getElementById('btn-copy-link'),
    btnLeaveRoom: document.getElementById('btn-leave-room'),
    roomRosterList: document.getElementById('room-roster-list'),
    btnAddOnlineBot: document.getElementById('btn-add-online-bot'),
    btnToggleReady: document.getElementById('btn-toggle-ready'),
    btnStartOnlineGame: document.getElementById('btn-start-online-game'),
    localPlayersList: document.getElementById('local-players-list'),
    btnLocalAddBot: document.getElementById('btn-local-add-bot'),
    btnLocalAddHuman: document.getElementById('btn-local-add-human'),
    btnStartLocalGame: document.getElementById('btn-start-local-game'),
    lobbyStatus: document.getElementById('lobby-status'),
    toastStack: document.getElementById('toast-stack')
  };

  var MAX_PLAYERS = 8;
  var BOT_NAMES = [
    'Boğaz Kurdu',
    'Galata Tüccarı',
    'Moda Gurmesi',
    'Bebek Baronu',
    'Karaköy Kaptanı',
    'Nişantaşı Veziri',
    'Üsküdar Efendisi',
    'Levent Yatırımcısı'
  ];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, variant) {
    var div = document.createElement('div');
    div.className = 'toast-item' + (variant ? ' toast-' + variant : '');
    div.textContent = msg;
    els.toastStack.appendChild(div);
    setTimeout(function () {
      div.remove();
    }, 3200);
  }

  function setStatus(msg, isError) {
    if (!msg) {
      els.lobbyStatus.classList.add('hidden');
      return;
    }
    els.lobbyStatus.textContent = msg;
    els.lobbyStatus.className = 'status-banner' + (isError ? ' error' : '');
  }

  function loadProfile() {
    try {
      var raw = localStorage.getItem(STORAGE_PROFILE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var savedAvatar = parsed.avatar && typeof parsed.avatar === 'object' ? parsed.avatar : {};
        var removedStyleSelected = savedAvatar.eyeStyle === 'sleepy' || savedAvatar.mouthStyle === 'laugh';
        var avatar = Avatar.sanitizeAvatar(savedAvatar);
        if (removedStyleSelected) {
          if (savedAvatar.eyeStyle === 'sleepy') avatar.eyeStyle = 'normal';
          if (savedAvatar.mouthStyle === 'laugh') avatar.mouthStyle = 'smile';
          avatar.hairStyle = 'ponytail';
        }
        var loaded = {
          playerId: parsed.playerId || 'p-' + Math.random().toString(36).slice(2, 9),
          name: (parsed.name || 'Patron').slice(0, 18),
          avatar: avatar,
          savedCostumes: Array.isArray(parsed.savedCostumes)
            ? parsed.savedCostumes.filter(function (costume) {
              return costume && typeof costume.id === 'string' &&
                typeof costume.name === 'string' && costume.avatar;
            }).map(function (costume) {
              return {
                id: costume.id,
                name: costume.name.slice(0, 24),
                avatar: Avatar.sanitizeAvatar(costume.avatar)
              };
            })
            : []
        };
        if (!parsed.playerId || removedStyleSelected) saveProfile(loaded);
        return loaded;
      }
    } catch (e) {
      // ignore storage errors
    }
    var fresh = {
      playerId: 'p-' + Math.random().toString(36).slice(2, 9),
      name: 'Patron',
      avatar: Avatar.createDefaultAvatar(0),
      savedCostumes: []
    };
    saveProfile(fresh);
    return fresh;
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
      return true;
    } catch (e) {
      return false;
    }
  }

  var state = {
    profile: loadProfile(),
    sessionPlayerId: null,
    mode: 'online',
    roomRole: null, // 'host' | 'guest'
    roomCode: null,
    lobbyClient: null,
    activeProbe: null,
    roster: [],
    guestReady: false,
    localRoster: [],
    activeSavedMatch: null,
    localSavedMatch: null
  };

  function initLocalRoster() {
    state.localRoster = [
      {
        id: state.profile.playerId,
        name: state.profile.name,
        avatar: state.profile.avatar,
        isBot: false,
        isSelf: true
      },
      {
        id: 'bot-1',
        name: BOT_NAMES[0],
        avatar: Avatar.createDefaultAvatar(1),
        isBot: true,
        isSelf: false
      }
    ];
  }

  function renderAvatarBuilder() {
    els.nameInput.value = state.profile.name;
    els.avatarPreview.innerHTML = Avatar.renderAvatarSVG(state.profile.avatar, 94);

    renderCostumePresets();

    renderSwatches(els.pickerBg, Avatar.OPTIONS.bgColors, state.profile.avatar.bgColor, function (val) {
      updateProfileAvatar({ bgColor: val });
    });
    renderAvatarStudio();
  }

  /* ---------- Portre Stüdyosu (sekmeli, önizlemeli) ---------- */
  var STUDIO_TABS = [
    { id: 'presets', label: '⭐ Hazır' },
    { id: 'face', label: '🙂 Yüz', fields: [
      ['skinTone', 'Ten Rengi', 'skinTones'], ['faceShape', 'Yüz Şekli', 'faceShapes'],
      ['eyeStyle', 'Bakış', 'eyeStyles'], ['eyeColor', 'Göz Rengi', 'eyeColors'],
      ['mouthStyle', 'İfade', 'mouthStyles'], ['mark', 'Yüz Detayı', 'marks']] },
    { id: 'hair', label: '💇 Saç & Sakal', fields: [
      ['hairStyle', 'Saç Modeli', 'hairStyles'], ['hairColor', 'Saç / Sakal Rengi', 'hairColors'],
      ['facialHair', 'Sakal & Bıyık', 'facialHairs']] },
    { id: 'head', label: '🎩 Şapka & Gözlük', fields: [
      ['headwear', 'Şapka', 'headwears'], ['eyewear', 'Gözlük', 'eyewears']] },
    { id: 'suit', label: '👔 Kıyafet', fields: [
      ['bodyType', 'Gövde Tipi', 'bodyTypes'], ['suitStyle', 'Kıyafet', 'suitStyles'],
      ['shirtColor', 'Takım Rengi', 'shirtColors']] },
    { id: 'extra', label: '💎 Aksesuar', fields: [
      ['accessory', 'Aksesuar', 'accessories'], ['backdrop', 'Portre Fonu', 'backdrops']] }
  ];
  var STUDIO_FACE_CROP = { faceShape: 1, eyeStyle: 1, mouthStyle: 1, mark: 1, eyewear: 1 };
  var STUDIO_HEAD_CROP = { hairStyle: 1, headwear: 1, facialHair: 1 };
  var studioTab = 'presets';

  function renderAvatarStudio() {
    var root = els.avatarStudio;
    if (!root) return;
    var av = state.profile.avatar;
    var html = '<div class="av-tabs" role="tablist">' + STUDIO_TABS.map(function (t) {
      return '<button type="button" role="tab" class="av-tab' + (t.id === studioTab ? ' active' : '') +
        '" aria-selected="' + (t.id === studioTab) + '" data-av-tab="' + t.id + '">' + t.label + '</button>';
    }).join('') + '</div>';

    if (studioTab === 'presets') {
      html += '<p class="costume-hint av-hint">Bir patron seç, sonra diğer sekmelerden istediğin gibi değiştir. Piyon rengin korunur.</p>' +
        '<div class="av-presets">' + (Avatar.PRESETS || []).map(function (p, i) {
          var preview = Avatar.sanitizeAvatar(Object.assign({}, av, p.avatar, { bgColor: av.bgColor }));
          return '<button type="button" class="av-preset" data-av-preset="' + i + '" aria-label="' + escapeHtml(p.name) + ' görünümünü giy">' +
            Avatar.renderAvatarSVG(preview, 56) + '<span>' + escapeHtml(p.name) + '</span></button>';
        }).join('') + '</div>';
    } else {
      var tab = STUDIO_TABS.filter(function (t) { return t.id === studioTab; })[0];
      tab.fields.forEach(function (fd) {
        var field = fd[0], label = fd[1], list = Avatar.OPTIONS[fd[2]] || [];
        html += '<div class="av-section"><span class="field-label">' + label + '</span>';
        if (typeof list[0] === 'string') {
          html += '<div class="swatch-row">' + list.map(function (hex) {
            var on = String(av[field]).toLowerCase() === hex.toLowerCase();
            return '<button type="button" class="swatch-btn' + (on ? ' active' : '') + '" style="background-color:' + hex +
              '" data-av-field="' + field + '" data-av-val="' + hex + '" aria-label="Renk ' + hex + '" aria-pressed="' + on + '"></button>';
          }).join('') + '</div>';
        } else {
          var crop = STUDIO_FACE_CROP[field] ? '22 18 62 62' : (STUDIO_HEAD_CROP[field] ? '10 0 82 82' : null);
          html += '<div class="av-grid">' + list.map(function (item) {
            var patch = {};
            patch[field] = item.id;
            if (field === 'hairStyle') patch.headwear = 'none';
            var preview = Avatar.sanitizeAvatar(Object.assign({}, av, patch));
            var on = av[field] === item.id;
            return '<button type="button" class="av-opt' + (on ? ' active' : '') + '" data-av-field="' + field + '" data-av-val="' + item.id +
              '" aria-pressed="' + on + '">' + Avatar.renderAvatarSVG(preview, 48, crop ? { viewBox: crop, plain: true } : null) +
              '<span>' + escapeHtml(item.label) + '</span></button>';
          }).join('') + '</div>';
        }
        html += '</div>';
      });
    }
    var scroller = root.closest('.profile-panel');
    var keep = scroller ? scroller.scrollTop : 0;
    root.innerHTML = html;
    if (scroller) scroller.scrollTop = keep;
  }

  if (els.avatarStudio) {
    els.avatarStudio.addEventListener('click', function (e) {
      var tabBtn = e.target.closest('[data-av-tab]');
      if (tabBtn) {
        studioTab = tabBtn.getAttribute('data-av-tab');
        renderAvatarStudio();
        return;
      }
      var presetBtn = e.target.closest('[data-av-preset]');
      if (presetBtn) {
        var pr = (Avatar.PRESETS || [])[+presetBtn.getAttribute('data-av-preset')];
        if (!pr) return;
        updateProfileAvatar(Object.assign({}, pr.avatar, { bgColor: state.profile.avatar.bgColor }));
        showToast('"' + pr.name + '" görünümü giyildi.', 'success');
        return;
      }
      var optBtn = e.target.closest('[data-av-field]');
      if (optBtn) {
        var patch = {};
        patch[optBtn.getAttribute('data-av-field')] = optBtn.getAttribute('data-av-val');
        updateProfileAvatar(patch);
      }
    });
  }

  function renderCostumePresets() {
    els.pickerCostume.innerHTML = '';
    if (!state.profile.savedCostumes.length) {
      var empty = document.createElement('span');
      empty.className = 'saved-costume-empty';
      empty.textContent = 'Henüz kayıtlı kostüm yok.';
      els.pickerCostume.appendChild(empty);
      return;
    }

    state.profile.savedCostumes.forEach(function (costume) {
      var item = document.createElement('div');
      item.className = 'saved-costume-item';

      var wearButton = document.createElement('button');
      wearButton.type = 'button';
      wearButton.className = 'saved-costume-btn';
      wearButton.setAttribute('aria-label', costume.name + ' kostümünü giy');
      wearButton.setAttribute('aria-pressed', String(
        Object.keys(costume.avatar).every(function (key) {
          return key === 'bgColor' || state.profile.avatar[key] === costume.avatar[key];
        })
      ));
      wearButton.innerHTML = '<span class="saved-costume-avatar" aria-hidden="true">' +
        Avatar.renderAvatarSVG(Avatar.sanitizeAvatar(Object.assign(
          {},
          state.profile.avatar,
          costume.avatar,
          { bgColor: state.profile.avatar.bgColor }
        )), 40) +
        '</span><span class="saved-costume-name">' + escapeHtml(costume.name) + '</span>';
      wearButton.addEventListener('click', function () {
        state.profile.avatar = Avatar.sanitizeAvatar(Object.assign(
          {},
          state.profile.avatar,
          costume.avatar,
          { bgColor: state.profile.avatar.bgColor }
        ));
        syncProfileChanges();
      });

      var deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'saved-costume-delete';
      deleteButton.textContent = '×';
      deleteButton.setAttribute('aria-label', costume.name + ' kostümünü sil');
      deleteButton.addEventListener('click', function () {
        var savedCostumes = state.profile.savedCostumes;
        state.profile.savedCostumes = state.profile.savedCostumes.filter(function (saved) {
          return saved.id !== costume.id;
        });
        if (!saveProfile(state.profile)) {
          state.profile.savedCostumes = savedCostumes;
          showToast('Kostüm silinemedi; tarayıcı depolama alanı kullanılamıyor.', 'error');
          return;
        }
        renderCostumePresets();
      });

      item.appendChild(wearButton);
      item.appendChild(deleteButton);
      els.pickerCostume.appendChild(item);
    });
  }

  function saveCurrentCostume() {
    var defaultName = 'Kostüm ' + (state.profile.savedCostumes.length + 1);
    var name = global.prompt('Kostüme bir isim ver:', defaultName);
    if (name === null) return;
    name = name.trim().slice(0, 24);
    if (!name) {
      showToast('Kostüm adı boş olamaz.', 'error');
      return;
    }

    state.profile.savedCostumes.push({
      id: 'costume-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      name: name,
      avatar: Avatar.sanitizeAvatar(state.profile.avatar)
    });
    if (!saveProfile(state.profile)) {
      state.profile.savedCostumes.pop();
      showToast('Kostüm kaydedilemedi; tarayıcı depolama alanı kullanılamıyor.', 'error');
      return;
    }
    renderCostumePresets();
    showToast('"' + name + '" kostümü kaydedildi.', 'success');
  }

  function renderSwatches(container, colors, activeColor, onSelect) {
    container.innerHTML = '';
    colors.forEach(function (hex) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn' + (hex.toLowerCase() === activeColor.toLowerCase() ? ' active' : '');
      btn.style.backgroundColor = hex;
      btn.title = hex;
      btn.setAttribute('aria-label', 'Renk ' + hex);
      btn.setAttribute('aria-pressed', String(hex.toLowerCase() === activeColor.toLowerCase()));
      btn.addEventListener('click', function () {
        onSelect(hex);
      });
      container.appendChild(btn);
    });
  }

  function renderChips(container, items, activeId, onSelect) {
    container.innerHTML = '';
    items.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn' + (item.id === activeId ? ' active' : '');
      btn.textContent = item.label;
      btn.setAttribute('aria-pressed', String(item.id === activeId));
      btn.addEventListener('click', function () {
        onSelect(item.id);
      });
      container.appendChild(btn);
    });
  }

  function updateProfileAvatar(patch) {
    state.profile.avatar = Avatar.sanitizeAvatar(Object.assign({}, state.profile.avatar, patch));
    syncProfileChanges();
  }

  function syncProfileChanges() {
    saveProfile(state.profile);
    renderAvatarBuilder();
    if (state.localRoster[0]) {
      state.localRoster[0].name = state.profile.name;
      state.localRoster[0].avatar = state.profile.avatar;
      renderLocalRoster();
    }
    if (state.lobbyClient) {
      if (state.roomRole === 'host') {
        state.lobbyClient.updateHostProfile(state.profile.name, state.profile.avatar);
      } else if (state.roomRole === 'guest') {
        state.lobbyClient.updateProfile(state.profile.name, state.profile.avatar);
      }
    }
  }

  function switchMode(mode) {
    state.mode = mode;
    var tabs = els.modeTabsWrap.querySelectorAll('.mode-tab');
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-mode') === mode);
    });
    if (mode === 'online') {
      els.localSetupView.classList.add('hidden');
      if (state.roomRole) {
        els.onlineEntryView.classList.add('hidden');
        els.onlineRosterView.classList.remove('hidden');
      } else {
        els.onlineEntryView.classList.remove('hidden');
        els.onlineRosterView.classList.add('hidden');
      }
    } else {
      els.onlineEntryView.classList.add('hidden');
      els.onlineRosterView.classList.add('hidden');
      els.localSetupView.classList.remove('hidden');
      renderLocalRoster();
    }
  }

  function renderOnlineRoster() {
    els.activeRoomCode.textContent = state.roomCode || '-----';
    els.roomRosterList.innerHTML = '';

    var visibleSlots = Math.max(4, Math.min(MAX_PLAYERS, state.roster.length + 1));
    for (var i = 0; i < visibleSlots; i++) {
      var p = state.roster[i];
      if (!p) {
        var empty = document.createElement('div');
        empty.className = 'roster-slot empty-slot';
        empty.textContent = 'Boş Koltuk (' + (i + 1) + '/' + MAX_PLAYERS + ') — Arkadaşını bekle veya bot ekle';
        els.roomRosterList.appendChild(empty);
        continue;
      }
      var row = document.createElement('div');
      row.className = 'roster-slot';
      var selfPid = state.sessionPlayerId || state.profile.playerId;
      var isSelf = p.id === selfPid;

      var badges = '';
      if (p.isHost) badges += '<span class="pill pill-gold">👑 Kurucu</span>';
      if (p.isBot) badges += '<span class="pill pill-blue">🤖 Bot</span>';
      else if (p.ready && !p.isHost) badges += '<span class="pill pill-emerald">✅ Hazır</span>';
      if (isSelf) badges += '<span class="pill">Sen</span>';

      var removeBtnHtml = '';
      if (state.roomRole === 'host' && !p.isHost) {
        removeBtnHtml =
          '<button type="button" class="btn btn-ghost btn-sm" data-remove-id="' +
          escapeHtml(p.id) +
          '">Çıkar</button>';
      }

      row.innerHTML =
        '<div class="roster-player-info">' +
        '<div>' +
        Avatar.renderAvatarSVG(p.avatar, 44) +
        '</div>' +
        '<div class="roster-player-name">' +
        '<span>' +
        escapeHtml(p.name) +
        '</span>' +
        badges +
        '</div>' +
        '</div>' +
        '<div>' +
        removeBtnHtml +
        '</div>';

      var remBtn = row.querySelector('[data-remove-id]');
      if (remBtn) {
        remBtn.addEventListener('click', function () {
          var pid = this.getAttribute('data-remove-id');
          if (state.lobbyClient && state.roomRole === 'host') {
            state.lobbyClient.removePlayer(pid);
          }
        });
      }
      els.roomRosterList.appendChild(row);
    }

    var isHost = state.roomRole === 'host';
    els.btnAddOnlineBot.classList.toggle('hidden', !isHost || state.roster.length >= MAX_PLAYERS);
    els.btnStartOnlineGame.classList.toggle('hidden', !isHost);
    els.btnToggleReady.classList.toggle('hidden', isHost);

    if (isHost) {
      var canStart = state.roster.length >= 2;
      els.btnStartOnlineGame.disabled = !canStart;
      els.btnStartOnlineGame.textContent = canStart ? '🚀 Oyunu Başlat (' + state.roster.length + ' Oyuncu)' : 'En az 2 oyuncu gerekli';
    } else {
      els.btnToggleReady.textContent = state.guestReady ? '⏳ Hazır Değilim' : '✅ Hazırım';
    }
  }

  function hideRejoinSeatPicker() {
    if (els.rejoinSeatPicker) els.rejoinSeatPicker.classList.add('hidden');
    if (els.rejoinSeatList) els.rejoinSeatList.innerHTML = '';
  }

  function renderSavedMatchesUI() {
    if (!Storage) return;

    var active = Storage.loadActiveMatch();
    var recent = Storage.getRecentRooms();

    // Only show resume card if user has an unfinished online match OR a local match with saved state
    if (active && (active.mode === 'online' || active.hasSavedState)) {
      state.activeSavedMatch = active;
      var playerNames = (active.players || [])
        .map(function (p) {
          return p.name;
        })
        .filter(Boolean)
        .join(', ');

      if (active.mode === 'local') {
        els.resumeCardTitle.textContent = 'Kayıtlı Yerel Maçın Devam Ediyor';
        els.btnResumeActiveMatch.textContent = '▶️ Yerel Maça Devam Et (Tur ' + (active.turnNumber || 1) + ')';
      } else if (active.isHost) {
        els.resumeCardTitle.textContent = 'Online Odan: ' + active.roomCode + ' (Kurucu)';
        els.btnResumeActiveMatch.textContent = active.hasSavedState
          ? '👑 Odayı Yeniden Aç ve Devam Et (' + active.roomCode + ')'
          : '👑 Odaya Geri Dön (' + active.roomCode + ')';
      } else {
        els.resumeCardTitle.textContent = 'Online Oda: ' + active.roomCode;
        els.btnResumeActiveMatch.textContent = '🔄 Odaya Tekrar Bağlan (' + active.roomCode + ')';
      }

      els.resumeCardBadge.textContent = 'Tur ' + (active.turnNumber || 1);
      els.resumeCardTime.textContent = Storage.formatTimeAgo(active.savedAt);
      els.resumeCardMeta.textContent =
        (active.mode === 'online'
          ? (active.isHost ? '👑 Kurucu • ' : '🎮 Oyuncu • ') + 'Oda Kodu: ' + active.roomCode
          : '🤖 Tek Cihaz / Botlu Oyun') + (playerNames ? ' • ' + playerNames : '');
      els.resumeMatchCard.classList.remove('hidden');
    } else {
      state.activeSavedMatch = null;
      els.resumeMatchCard.classList.add('hidden');
    }

    // Recent Online Rooms quick chips
    var onlineRecent = recent.filter(function (r) {
      return r.mode === 'online';
    });
    if (els.recentRoomsWrap && els.recentRoomsList) {
      if (onlineRecent.length > 0) {
        els.recentRoomsList.innerHTML = '';
        onlineRecent.slice(0, 4).forEach(function (rec) {
          var chip = document.createElement('div');
          chip.className = 'recent-room-chip';

          var goBtn = document.createElement('button');
          goBtn.type = 'button';
          goBtn.className = 'recent-room-chip-btn';
          goBtn.innerHTML =
            '<span>' +
            (rec.isHost ? '👑' : '🔄') +
            '</span>' +
            '<span>' +
            escapeHtml(rec.roomCode) +
            '</span>' +
            '<span style="opacity:0.75;font-weight:600;">• T' +
            (rec.turnNumber || 1) +
            '</span>';
          goBtn.title = rec.isHost
            ? 'Bu odayı kurucu olarak kaldığın yerden yeniden aç'
            : 'Bu devam eden odaya tekrar bağlan';
          goBtn.addEventListener('click', function () {
            if (rec.isHost && rec.hasSavedState) {
              resumeSavedRecord(rec);
            } else {
              els.joinCodeInput.value = rec.roomCode;
              rejoinActiveRoom(rec.roomCode, false, rec.selfPlayerId);
            }
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'recent-room-del-btn';
          delBtn.textContent = '✕';
          delBtn.title = 'Bu oda kaydını sil';
          delBtn.addEventListener('click', function () {
            Storage.removeRecentRoom(rec.roomCode, rec.mode);
            renderSavedMatchesUI();
          });

          chip.appendChild(goBtn);
          chip.appendChild(delBtn);
          els.recentRoomsList.appendChild(chip);
        });
        els.recentRoomsWrap.classList.remove('hidden');
      } else {
        els.recentRoomsWrap.classList.add('hidden');
      }
    }

    // Local tab saved-game banner
    var localSave = recent.find(function (r) {
      return r.mode === 'local' && r.hasSavedState;
    });
    state.localSavedMatch = localSave || null;
    if (els.localResumeBanner && els.localResumeMeta) {
      if (localSave) {
        var names = (localSave.players || [])
          .map(function (p) {
            return p.name;
          })
          .join(', ');
        els.localResumeMeta.textContent =
          'Tur ' + (localSave.turnNumber || 1) + ' • ' + Storage.formatTimeAgo(localSave.savedAt) + (names ? ' • ' + names : '');
        els.localResumeBanner.classList.remove('hidden');
      } else {
        els.localResumeBanner.classList.add('hidden');
      }
    }
  }

  function resumeSavedRecord(rec) {
    if (!rec || !rec.roomCode) return;
    var pid = rec.selfPlayerId || state.profile.playerId;
    var sessionData = {
      roomCode: rec.roomCode,
      mode: rec.mode || 'online',
      isHost: Boolean(rec.isHost),
      selfPlayerId: pid,
      selfPlayerName: rec.selfPlayerName || state.profile.name,
      players: rec.players || []
    };
    try {
      sessionStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(sessionData));
    } catch (e) {
      // ignore
    }
    var targetUrl =
      'game.html?room=' +
      encodeURIComponent(rec.roomCode) +
      '&role=' +
      (rec.isHost ? 'host' : 'guest') +
      '&pid=' +
      encodeURIComponent(pid) +
      '&mode=' +
      encodeURIComponent(rec.mode || 'online') +
      '&resume=1';
    setStatus('Oyun tahtasına geri bağlanılıyor (' + rec.roomCode + ')...', false);
    leaveOnlineRoom(true);
    global.location.href = targetUrl;
  }

  function renderRejoinSeatPicker(info) {
    if (!els.rejoinSeatPicker || !els.rejoinSeatList) return;
    els.rejoinSeatTitle.textContent = '🔄 Aktif Oda Bulundu: ' + (info.roomCode || '');
    els.rejoinSeatSub.textContent =
      'Bu oda şu an Tur ' +
      (info.turnNumber || 1) +
      ' aşamasında oynanıyor. Devam etmek istediğin çevrimdışı oyuncu koltuğunu seç:';
    els.rejoinSeatList.innerHTML = '';

    (info.availableSeats || []).forEach(function (seat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rejoin-seat-btn';
      btn.innerHTML =
        '<div style="display:flex;align-items:center;gap:10px;">' +
        Avatar.renderAvatarSVG(seat.avatar, 38) +
        '<div>' +
        '<div style="font-weight:800;font-size:0.9rem;color:#ffffff;">' +
        escapeHtml(seat.name) +
        '</div>' +
        '<div style="font-size:0.74rem;color:#94a3b8;">💵 ' +
        Number(seat.cash || 0).toLocaleString('tr-TR') +
        '₺ • 💳 ' +
        Number(seat.bank || 0).toLocaleString('tr-TR') +
        '₺</div>' +
        '</div>' +
        '</div>' +
        '<span class="pill pill-emerald">Bağlan →</span>';
      btn.addEventListener('click', function () {
        resumeSavedRecord({
          roomCode: info.roomCode,
          mode: 'online',
          isHost: false,
          selfPlayerId: seat.id,
          selfPlayerName: seat.name,
          players: info.players || []
        });
      });
      els.rejoinSeatList.appendChild(btn);
    });

    els.rejoinSeatPicker.classList.remove('hidden');
  }

  function rejoinActiveRoom(codeInput, fromLobbyFallback, preferredPlayerId) {
    var code = Storage
      ? Storage.normalizeRoomCode(codeInput)
      : String(codeInput || '').toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    if (code.length < 4) {
      showToast('Lütfen geçerli bir oda kodu gir.', 'error');
      return;
    }

    leaveOnlineRoom(true);
    hideRejoinSeatPicker();
    setStatus(
      fromLobbyFallback
        ? '"' + code + '" lobide bulunamadı — başlamış aktif oyun odası kontrol ediliyor...'
        : '"' + code + '" aktif oyun odasına tekrar bağlanılıyor...',
      false
    );

    var probePid = preferredPlayerId || state.profile.playerId;
    state.activeProbe = Network.probeActiveGame(
      code,
      { id: probePid, name: state.profile.name },
      {
        onFound: function (info) {
          state.activeProbe = null;
          if (info.gameOver) {
            setStatus('"' + code + '" odasındaki oyun zaten sona ermiş.', true);
            showToast('Bu odadaki oyun sona ermiş.', 'error');
            return;
          }
          if (info.matchedPlayerId) {
            showToast('✅ Aktif oda bulundu (Tur ' + (info.turnNumber || 1) + ')! Geri bağlanılıyor...', 'success');
            resumeSavedRecord({
              roomCode: info.roomCode || code,
              mode: 'online',
              isHost: false,
              selfPlayerId: info.matchedPlayerId,
              selfPlayerName: state.profile.name,
              players: info.players || []
            });
            return;
          }
          if (info.availableSeats && info.availableSeats.length > 0) {
            setStatus('Aktif oda bulundu! Aşağıdan kendi oyuncu koltuğunu seçerek devam edebilirsin.', false);
            renderRejoinSeatPicker(info);
            return;
          }
          var fullMsg =
            '"' + code + '" odası şu an aktif oyunda (Tur ' + (info.turnNumber || 1) + ') ancak boş/çevrimdışı koltuk bulunmuyor.';
          setStatus(fullMsg, true);
          showToast(fullMsg, 'error');
        },
        onNotFound: function (reason) {
          state.activeProbe = null;
          // If this browser is actually the Host with a locally saved unfinished state for this code, restore it!
          var hostSave = Storage ? Storage.loadGameState(code) : null;
          if (hostSave && hostSave.session && hostSave.session.isHost && hostSave.state && hostSave.state.phase !== 'GAME_OVER') {
            showToast('👑 Bu odanın kayıtlı kurucu yedeği bulundu! Oda yeniden açılıyor...', 'success');
            resumeSavedRecord({
              roomCode: code,
              mode: 'online',
              isHost: true,
              selfPlayerId: hostSave.session.selfPlayerId || state.profile.playerId,
              selfPlayerName: hostSave.session.selfPlayerName || state.profile.name,
              players: hostSave.state.players || []
            });
            return;
          }
          setStatus(reason || 'Bu oda kodu bulunamadı: ' + code, true);
          showToast(reason || 'Bu oda kodu bulunamadı: ' + code, 'error');
        }
      }
    );
  }

  function createOnlineRoom() {
    leaveOnlineRoom(true);
    hideRejoinSeatPicker();
    setStatus('Online oda kuruluyor...', false);
    state.sessionPlayerId = state.profile.playerId;
    var hostPlayer = {
      id: state.profile.playerId,
      name: state.profile.name,
      avatar: state.profile.avatar,
      color: state.profile.avatar.bgColor,
      isHost: true,
      isBot: false,
      ready: true
    };
    state.roomRole = 'host';
    state.lobbyClient = new Network.LobbyHost({
      hostPlayer: hostPlayer,
      onReady: function (code) {
        state.roomCode = code;
        els.onlineEntryView.classList.add('hidden');
        els.onlineRosterView.classList.remove('hidden');
        setStatus('Oda hazır! Kodu veya davet linkini arkadaşlarınla paylaşabilirsin.', false);
        renderOnlineRoster();
      },
      onStateChange: function (players, code) {
        state.roster = players;
        state.roomCode = code;
        renderOnlineRoster();
      },
      onError: function (errMsg) {
        setStatus(errMsg, true);
        showToast(errMsg, 'error');
      }
    });
  }

  function joinOnlineRoom(codeInput) {
    var code = Storage
      ? Storage.normalizeRoomCode(codeInput)
      : String(codeInput || '').toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    if (code.length < 4) {
      showToast('Lütfen geçerli bir oda kodu gir.', 'error');
      return;
    }
    leaveOnlineRoom(true);
    hideRejoinSeatPicker();
    setStatus('"' + code + '" odasına bağlanılıyor...', false);
    state.roomRole = 'guest';
    state.roomCode = code;
    state.guestReady = false;
    state.sessionPlayerId = state.profile.playerId;

    state.lobbyClient = new Network.LobbyGuest({
      roomCode: code,
      player: {
        id: state.profile.playerId,
        name: state.profile.name,
        avatar: state.profile.avatar,
        color: state.profile.avatar.bgColor
      },
      onIdAssigned: function (assignedId) {
        state.sessionPlayerId = assignedId;
      },
      onConnected: function () {
        els.onlineEntryView.classList.add('hidden');
        els.onlineRosterView.classList.remove('hidden');
        setStatus('Odaya bağlandın! Kurucunun oyunu başlatması bekleniyor.', false);
      },
      onStateChange: function (players, roomCode) {
        state.roster = players;
        state.roomCode = roomCode;
        renderOnlineRoster();
      },
      onKicked: function () {
        leaveOnlineRoom(false);
        setStatus('Oda kurucusu seni odadan çıkardı.', true);
        showToast('Oda kurucusu seni odadan çıkardı.', 'error');
      },
      onStartGame: function (matchConfig) {
        launchGameTransition(matchConfig, false, true);
      },
      onNotFound: function (missingCode) {
        // Lobby room does not exist -> automatically check if the match is ALREADY running!
        rejoinActiveRoom(missingCode, true);
      },
      onError: function (errMsg) {
        setStatus(errMsg, true);
        showToast(errMsg, 'error');
      }
    });
  }

  function leaveOnlineRoom(silent) {
    if (state.activeProbe) {
      state.activeProbe.cancel();
      state.activeProbe = null;
    }
    if (state.lobbyClient) {
      state.lobbyClient.destroy();
      state.lobbyClient = null;
    }
    state.roomRole = null;
    state.roomCode = null;
    state.roster = [];
    if (!silent) {
      hideRejoinSeatPicker();
      els.onlineEntryView.classList.remove('hidden');
      els.onlineRosterView.classList.add('hidden');
      setStatus('', false);
    }
  }

  function launchGameTransition(matchConfig, isHost, isFresh) {
    var effectivePid = state.sessionPlayerId || state.profile.playerId;
    var sessionData = {
      roomCode: matchConfig.roomCode,
      mode: matchConfig.mode,
      isHost: isHost,
      selfPlayerId: effectivePid,
      selfPlayerName: state.profile.name,
      players: matchConfig.players
    };
    try {
      sessionStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(sessionData));
    } catch (e) {
      showToast('Tarayıcı oturumu kaydedilemedi.', 'error');
    }
    if (Storage) {
      if (isFresh && (isHost || matchConfig.mode === 'local')) {
        Storage.clearGameState(matchConfig.roomCode);
      }
      Storage.saveActiveMatch({
        roomCode: matchConfig.roomCode,
        mode: matchConfig.mode,
        isHost: isHost,
        selfPlayerId: effectivePid,
        selfPlayerName: state.profile.name,
        players: matchConfig.players,
        turnNumber: 1,
        phase: 'PRE_ROLL',
        hasSavedState: false
      });
    }
    var targetUrl =
      'game.html?room=' +
      encodeURIComponent(matchConfig.roomCode) +
      '&role=' +
      (isHost ? 'host' : 'guest') +
      '&pid=' +
      encodeURIComponent(effectivePid) +
      '&mode=' +
      encodeURIComponent(matchConfig.mode) +
      (isFresh ? '&fresh=1' : '');

    setStatus('Oyun tahtası açılıyor...', false);
    if (state.lobbyClient) {
      setTimeout(function () {
        if (state.lobbyClient) state.lobbyClient.destroy();
        global.location.href = targetUrl;
      }, isHost ? 280 : 620);
    } else {
      global.location.href = targetUrl;
    }
  }

  function renderLocalRoster() {
    els.localPlayersList.innerHTML = '';
    state.localRoster.forEach(function (p, idx) {
      var row = document.createElement('div');
      row.className = 'local-player-row';

      var badge = p.isSelf ? '<span class="pill pill-gold">Sen</span>' : p.isBot ? '<span class="pill pill-blue">🤖 Bot</span>' : '<span class="pill">👤 Oyuncu</span>';

      row.innerHTML =
        '<div>' +
        Avatar.renderAvatarSVG(p.avatar, 38) +
        '</div>' +
        '<input type="text" class="text-input" maxlength="18" value="' +
        escapeHtml(p.name) +
        '" ' +
        (p.isSelf ? 'disabled' : '') +
        '>' +
        badge +
        (idx > 0
          ? '<button type="button" class="btn btn-ghost btn-sm" title="Kaldır">✕</button>'
          : '');

      var input = row.querySelector('input');
      if (input && !p.isSelf) {
        input.addEventListener('input', function () {
          p.name = this.value.trim() || ('Oyuncu ' + (idx + 1));
        });
      }
      var delBtn = row.querySelector('button');
      if (delBtn) {
        delBtn.addEventListener('click', function () {
          state.localRoster.splice(idx, 1);
          renderLocalRoster();
        });
      }
      els.localPlayersList.appendChild(row);
    });

    var full = state.localRoster.length >= MAX_PLAYERS;
    els.btnLocalAddBot.disabled = full;
    els.btnLocalAddHuman.disabled = full;
    els.btnStartLocalGame.disabled = state.localRoster.length < 2;
  }

  function addLocalPlayer(isBot) {
    if (state.localRoster.length >= MAX_PLAYERS) return;
    var idx = state.localRoster.length;
    var av = Avatar.createRandomAvatar(Avatar.OPTIONS.bgColors[idx % Avatar.OPTIONS.bgColors.length]);
    state.localRoster.push({
      id: (isBot ? 'bot-' : 'local-') + Date.now() + '-' + idx,
      name: isBot ? BOT_NAMES[idx % BOT_NAMES.length] : 'Oyuncu ' + (idx + 1),
      avatar: av,
      isBot: isBot,
      isSelf: false
    });
    renderLocalRoster();
  }

  function bindEvents() {
    els.nameInput.addEventListener('input', function () {
      state.profile.name = this.value.slice(0, 18) || 'Patron';
      saveProfile(state.profile);
      if (state.localRoster[0]) {
        state.localRoster[0].name = state.profile.name;
        renderLocalRoster();
      }
      if (state.lobbyClient) {
        if (state.roomRole === 'host') {
          state.lobbyClient.updateHostProfile(state.profile.name, state.profile.avatar);
        } else if (state.roomRole === 'guest') {
          state.lobbyClient.updateProfile(state.profile.name, state.profile.avatar);
        }
      }
    });

    els.btnRandomAvatar.addEventListener('click', function () {
      state.profile.avatar = Avatar.createRandomAvatar();
      syncProfileChanges();
    });

    els.btnSaveCostume.addEventListener('click', saveCurrentCostume);

    els.modeTabsWrap.querySelectorAll('.mode-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchMode(this.getAttribute('data-mode'));
      });
    });

    if (els.btnResumeActiveMatch) {
      els.btnResumeActiveMatch.addEventListener('click', function () {
        if (!state.activeSavedMatch) return;
        if (state.activeSavedMatch.mode === 'online' && !state.activeSavedMatch.isHost) {
          rejoinActiveRoom(state.activeSavedMatch.roomCode, false, state.activeSavedMatch.selfPlayerId);
        } else {
          resumeSavedRecord(state.activeSavedMatch);
        }
      });
    }

    if (els.btnClearActiveMatch) {
      els.btnClearActiveMatch.addEventListener('click', function () {
        if (!Storage || !state.activeSavedMatch) return;
        Storage.removeRecentRoom(state.activeSavedMatch.roomCode, state.activeSavedMatch.mode);
        renderSavedMatchesUI();
        showToast('Kayıtlı oyun temizlendi.', 'info');
      });
    }

    if (els.btnResumeLocalSave) {
      els.btnResumeLocalSave.addEventListener('click', function () {
        if (state.localSavedMatch) {
          resumeSavedRecord(state.localSavedMatch);
        }
      });
    }

    if (els.btnRejoinLiveRoom) {
      els.btnRejoinLiveRoom.addEventListener('click', function () {
        rejoinActiveRoom(els.joinCodeInput.value, false);
      });
    }

    if (els.btnCancelSeatPicker) {
      els.btnCancelSeatPicker.addEventListener('click', function () {
        hideRejoinSeatPicker();
        setStatus('', false);
      });
    }

    els.btnCreateRoom.addEventListener('click', createOnlineRoom);
    els.btnJoinRoom.addEventListener('click', function () {
      joinOnlineRoom(els.joinCodeInput.value);
    });
    els.joinCodeInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') joinOnlineRoom(els.joinCodeInput.value);
    });

    els.btnLeaveRoom.addEventListener('click', function () {
      leaveOnlineRoom(false);
    });

    els.btnCopyCode.addEventListener('click', function () {
      if (!state.roomCode) return;
      navigator.clipboard.writeText(state.roomCode).then(function () {
        showToast('Oda kodu kopyalandı: ' + state.roomCode, 'success');
      });
    });

    els.btnCopyLink.addEventListener('click', function () {
      if (!state.roomCode) return;
      var url = new URL(global.location.href);
      url.search = '?join=' + encodeURIComponent(state.roomCode);
      navigator.clipboard.writeText(url.toString()).then(function () {
        showToast('Davet linki panoya kopyalandı!', 'success');
      });
    });

    els.btnAddOnlineBot.addEventListener('click', function () {
      if (!state.lobbyClient || state.roomRole !== 'host' || state.roster.length >= MAX_PLAYERS) return;
      var idx = state.roster.length;
      state.lobbyClient.addBot({
        id: 'bot-' + Date.now() + '-' + idx,
        name: BOT_NAMES[idx % BOT_NAMES.length],
        avatar: Avatar.createRandomAvatar(Avatar.OPTIONS.bgColors[idx % Avatar.OPTIONS.bgColors.length]),
        isHost: false,
        isBot: true,
        ready: true
      });
    });

    els.btnToggleReady.addEventListener('click', function () {
      if (!state.lobbyClient || state.roomRole !== 'guest') return;
      state.guestReady = !state.guestReady;
      state.lobbyClient.setReady(state.guestReady);
      renderOnlineRoster();
    });

    els.btnStartOnlineGame.addEventListener('click', function () {
      if (!state.lobbyClient || state.roomRole !== 'host' || state.roster.length < 2) return;
      var matchConfig = {
        roomCode: state.roomCode,
        mode: 'online',
        players: state.roster.map(function (p) {
          return {
            id: p.id,
            name: p.name,
            avatar: p.avatar,
            color: p.avatar && p.avatar.bgColor,
            isBot: Boolean(p.isBot)
          };
        })
      };
      state.lobbyClient.broadcastStartGame(matchConfig);
      launchGameTransition(matchConfig, true, true);
    });

    els.btnLocalAddBot.addEventListener('click', function () {
      addLocalPlayer(true);
    });

    els.btnLocalAddHuman.addEventListener('click', function () {
      addLocalPlayer(false);
    });

    els.btnStartLocalGame.addEventListener('click', function () {
      if (state.localRoster.length < 2) return;
      state.sessionPlayerId = state.profile.playerId;
      var matchConfig = {
        roomCode: 'YEREL',
        mode: 'local',
        players: state.localRoster.map(function (p) {
          return {
            id: p.id,
            name: p.name,
            avatar: p.avatar,
            color: p.avatar && p.avatar.bgColor,
            isBot: Boolean(p.isBot)
          };
        })
      };
      launchGameTransition(matchConfig, true, true);
    });

    var cleanupLobby = function () {
      if (state.activeProbe) state.activeProbe.cancel();
      if (state.lobbyClient) state.lobbyClient.destroy();
    };
    global.addEventListener('beforeunload', cleanupLobby);
    global.addEventListener('pagehide', cleanupLobby);
  }

  function init() {
    initLocalRoster();
    renderAvatarBuilder();
    renderSavedMatchesUI();
    bindEvents();

    var params = new URLSearchParams(global.location.search);
    var rejoinCode = params.get('rejoin');
    var joinCode = params.get('join');
    if (rejoinCode) {
      els.joinCodeInput.value = rejoinCode.toUpperCase();
      switchMode('online');
      rejoinActiveRoom(rejoinCode, false);
    } else if (joinCode) {
      els.joinCodeInput.value = joinCode.toUpperCase();
      switchMode('online');
      setStatus('Davet bağlantısından geldin! "Odaya Bağlan" butonuna basarak katılabilirsin.', false);
    }
  }

  init();
})(window);
