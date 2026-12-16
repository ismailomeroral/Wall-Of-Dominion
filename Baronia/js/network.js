(function (global) {
  'use strict';

  var CM = (global.CM = global.CM || {});

  var PEER_CONFIG = {
    debug: 1,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    }
  };

  var STORAGE_KEYS = {
    PROFILE: 'cakmamono_profile_v1',
    SESSION: 'cakmamono_session',
    ACTIVE_MATCH: 'baronia_active_match_v1',
    RECENT_ROOMS: 'baronia_recent_rooms_v1',
    STATE_PREFIX: 'baronia_state_v1_'
  };

  var ONLINE_EXPIRE_MS = 48 * 60 * 60 * 1000; // 48 hours
  var LOCAL_EXPIRE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  function normalizeRoomCode(code) {
    return String(code || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .trim();
  }

  function generateRoomCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = '';
    for (var i = 0; i < 5; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  function hasPeerJS() {
    return typeof global.Peer === 'function';
  }

  function isMatchExpired(entry) {
    if (!entry || !entry.savedAt) return true;
    var maxAge = entry.mode === 'local' ? LOCAL_EXPIRE_MS : ONLINE_EXPIRE_MS;
    return Date.now() - Number(entry.savedAt) > maxAge;
  }

  function safeGetLocal(key) {
    try {
      if (!global.localStorage) return null;
      var raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function safeSetLocal(key, val) {
    try {
      if (!global.localStorage) return false;
      global.localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  function safeRemoveLocal(key) {
    try {
      if (!global.localStorage) return;
      global.localStorage.removeItem(key);
    } catch (e) {
      // ignore
    }
  }

  function compactPlayers(players) {
    return (players || []).map(function (p) {
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar || null,
        color: p.color || (p.avatar && p.avatar.bgColor) || '#fbbf24',
        isBot: Boolean(p.isBot),
        bankrupt: Boolean(p.bankrupt)
      };
    });
  }

  var Storage = {
    KEYS: STORAGE_KEYS,
    normalizeRoomCode: normalizeRoomCode,

    saveActiveMatch: function (info) {
      if (!info || !info.roomCode) return;
      var code = normalizeRoomCode(info.roomCode);
      if (!code) return;
      var record = {
        roomCode: code,
        mode: info.mode === 'local' ? 'local' : 'online',
        isHost: Boolean(info.isHost),
        selfPlayerId: info.selfPlayerId || '',
        selfPlayerName: info.selfPlayerName || '',
        players: compactPlayers(info.players),
        turnNumber: Number(info.turnNumber) || 1,
        phase: info.phase || 'PRE_ROLL',
        hasSavedState: Boolean(info.hasSavedState),
        savedAt: Date.now()
      };
      safeSetLocal(STORAGE_KEYS.ACTIVE_MATCH, record);

      var recent = Storage.getRecentRooms().filter(function (r) {
        return !(r.roomCode === record.roomCode && r.mode === record.mode);
      });
      recent.unshift(record);
      if (recent.length > 5) recent.length = 5;
      safeSetLocal(STORAGE_KEYS.RECENT_ROOMS, recent);
    },

    loadActiveMatch: function () {
      var rec = safeGetLocal(STORAGE_KEYS.ACTIVE_MATCH);
      if (!rec || !rec.roomCode || isMatchExpired(rec)) {
        if (rec) safeRemoveLocal(STORAGE_KEYS.ACTIVE_MATCH);
        return null;
      }
      if (rec.isHost || rec.mode === 'local') {
        var saved = Storage.loadGameState(rec.roomCode);
        rec.hasSavedState = Boolean(saved && saved.state);
      }
      return rec;
    },

    getRecentRooms: function () {
      var list = safeGetLocal(STORAGE_KEYS.RECENT_ROOMS);
      if (!Array.isArray(list)) return [];
      var filtered = list.filter(function (r) {
        return r && r.roomCode && !isMatchExpired(r);
      });
      if (filtered.length !== list.length) {
        safeSetLocal(STORAGE_KEYS.RECENT_ROOMS, filtered);
      }
      return filtered.map(function (r) {
        if (r.isHost || r.mode === 'local') {
          var saved = Storage.loadGameState(r.roomCode);
          r.hasSavedState = Boolean(saved && saved.state);
        }
        return r;
      });
    },

    saveGameState: function (roomCode, session, state) {
      var code = normalizeRoomCode(roomCode);
      if (!code || !state) return false;
      return safeSetLocal(STORAGE_KEYS.STATE_PREFIX + code, {
        roomCode: code,
        savedAt: Date.now(),
        session: session,
        state: state
      });
    },

    loadGameState: function (roomCode) {
      var code = normalizeRoomCode(roomCode);
      if (!code) return null;
      var data = safeGetLocal(STORAGE_KEYS.STATE_PREFIX + code);
      if (!data || !data.state) return null;
      var mode = (data.session && data.session.mode) || data.state.mode || 'online';
      var maxAge = mode === 'local' ? LOCAL_EXPIRE_MS : ONLINE_EXPIRE_MS;
      if (data.savedAt && Date.now() - Number(data.savedAt) > maxAge) {
        safeRemoveLocal(STORAGE_KEYS.STATE_PREFIX + code);
        return null;
      }
      return data;
    },

    clearGameState: function (roomCode) {
      var code = normalizeRoomCode(roomCode);
      if (!code) return;
      safeRemoveLocal(STORAGE_KEYS.STATE_PREFIX + code);
    },

    removeRecentRoom: function (roomCode, mode) {
      var code = normalizeRoomCode(roomCode);
      if (!code) return;
      var active = safeGetLocal(STORAGE_KEYS.ACTIVE_MATCH);
      if (active && normalizeRoomCode(active.roomCode) === code && (!mode || active.mode === mode)) {
        safeRemoveLocal(STORAGE_KEYS.ACTIVE_MATCH);
      }
      var list = safeGetLocal(STORAGE_KEYS.RECENT_ROOMS);
      if (Array.isArray(list)) {
        var next = list.filter(function (r) {
          if (!r) return false;
          var sameCode = normalizeRoomCode(r.roomCode) === code;
          var sameMode = !mode || r.mode === mode;
          return !(sameCode && sameMode);
        });
        safeSetLocal(STORAGE_KEYS.RECENT_ROOMS, next);
      }
      Storage.clearGameState(code);
    },

    clearActiveMatch: function (roomCode) {
      if (roomCode) {
        Storage.removeRecentRoom(roomCode);
        return;
      }
      var active = safeGetLocal(STORAGE_KEYS.ACTIVE_MATCH);
      if (active && active.roomCode) {
        Storage.removeRecentRoom(active.roomCode, active.mode);
      } else {
        safeRemoveLocal(STORAGE_KEYS.ACTIVE_MATCH);
      }
    },

    formatTimeAgo: function (ts) {
      if (!ts) return '';
      var diffSec = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
      if (diffSec < 45) return 'Az önce';
      var diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return diffMin + ' dk önce';
      var diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return diffHr + ' saat önce';
      var diffDay = Math.floor(diffHr / 24);
      return diffDay + ' gün önce';
    }
  };

  function LobbyHost(opts) {
    this.roomCode = normalizeRoomCode(opts.roomCode) || generateRoomCode();
    this.onStateChange = opts.onStateChange || function () {};
    this.onError = opts.onError || function () {};
    this.onReady = opts.onReady || function () {};
    this.connections = {};
    this.players = [opts.hostPlayer];
    this.peer = null;
    this.destroyed = false;
    this.reconnectTimer = null;
    this.init();
  }

  LobbyHost.prototype.init = function () {
    var self = this;
    if (!hasPeerJS()) {
      self.onError('PeerJS kütüphanesi yüklenemedi. İnternet bağlantını kontrol et veya Yerel / Botlu modda oyna.');
      return;
    }
    var peerId = 'cm-ist-lobby-' + self.roomCode;
    self.peer = new global.Peer(peerId, PEER_CONFIG);

    self.peer.on('open', function () {
      if (self.destroyed) return;
      self.onReady(self.roomCode);
      self.emitState();
    });

    self.peer.on('disconnected', function () {
      if (self.destroyed || !self.peer || self.peer.destroyed) return;
      if (self.reconnectTimer) clearTimeout(self.reconnectTimer);
      self.reconnectTimer = setTimeout(function () {
        self.reconnectTimer = null;
        if (!self.destroyed && self.peer && !self.peer.destroyed && self.peer.disconnected) {
          try {
            self.peer.reconnect();
          } catch (e) {
            // ignore
          }
        }
      }, 1200);
    });

    self.peer.on('connection', function (conn) {
      conn.on('data', function (msg) {
        if (self.destroyed) return;
        self.handleMessage(conn, msg);
      });
      conn.on('close', function () {
        var peerKey = conn.peer;
        if (self.connections[peerKey] === conn) {
          delete self.connections[peerKey];
          self.players = self.players.filter(function (p) {
            return p.isHost || p.peerId !== peerKey;
          });
          self.emitState();
        }
      });
    });

    self.peer.on('error', function (err) {
      if (self.destroyed) return;
      if (err && err.type === 'unavailable-id') {
        self.roomCode = generateRoomCode();
        self.destroy();
        self.destroyed = false;
        self.init();
        return;
      }
      self.onError('Bağlantı hatası: ' + (err && err.message ? err.message : err.type || 'Bilinmeyen hata'));
    });
  };

  LobbyHost.prototype.handleMessage = function (conn, msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'HELLO') {
      var incomingPlayer = msg.player || {};
      var existing = null;
      for (var i = 0; i < this.players.length; i++) {
        if (this.players[i].id === incomingPlayer.id) {
          existing = this.players[i];
          break;
        }
      }

      // If another tab in the same browser joins with the host's identical profile ID,
      // assign a unique guest ID instead of silently dropping them.
      var assignedId = incomingPlayer.id;
      if (existing && existing.isHost) {
        assignedId = incomingPlayer.id + '-g' + Math.floor(100 + Math.random() * 900);
        existing = null;
      }

      if (!existing && this.players.length >= 8) {
        conn.send({ type: 'ROOM_FULL' });
        setTimeout(function () {
          try {
            conn.close();
          } catch (e) {
            // ignore
          }
        }, 200);
        return;
      }

      this.connections[conn.peer] = conn;
      if (existing) {
        existing.peerId = conn.peer;
        existing.name = incomingPlayer.name || existing.name;
        existing.avatar = incomingPlayer.avatar || existing.avatar;
        existing.color = (incomingPlayer.avatar && incomingPlayer.avatar.bgColor) || existing.color;
      } else {
        this.players.push({
          id: assignedId,
          peerId: conn.peer,
          name: incomingPlayer.name || 'Oyuncu',
          avatar: incomingPlayer.avatar,
          color: incomingPlayer.avatar && incomingPlayer.avatar.bgColor,
          isHost: false,
          isBot: false,
          ready: false
        });
        if (assignedId !== incomingPlayer.id && conn.open) {
          conn.send({ type: 'ASSIGN_ID', playerId: assignedId });
        }
      }
      this.emitState();
      return;
    }

    if (msg.type === 'UPDATE_PROFILE') {
      for (var j = 0; j < this.players.length; j++) {
        if (this.players[j].id === msg.playerId) {
          this.players[j].name = msg.name;
          this.players[j].avatar = msg.avatar;
          this.players[j].color = msg.avatar && msg.avatar.bgColor;
          break;
        }
      }
      this.emitState();
      return;
    }

    if (msg.type === 'SET_READY') {
      for (var k = 0; k < this.players.length; k++) {
        if (this.players[k].id === msg.playerId) {
          this.players[k].ready = Boolean(msg.ready);
          break;
        }
      }
      this.emitState();
    }
  };

  LobbyHost.prototype.updateHostProfile = function (name, avatar) {
    if (this.players[0]) {
      this.players[0].name = name;
      this.players[0].avatar = avatar;
      this.players[0].color = avatar && avatar.bgColor;
      this.emitState();
    }
  };

  LobbyHost.prototype.addBot = function (botPlayer) {
    if (this.players.length >= 8) return false;
    this.players.push(botPlayer);
    this.emitState();
    return true;
  };

  LobbyHost.prototype.removePlayer = function (playerId) {
    var removed = this.players.filter(function (p) {
      return p.id === playerId && !p.isHost;
    })[0];
    var conn = removed && removed.peerId ? this.connections[removed.peerId] : null;
    if (conn) {
      // Drop the connection too, otherwise the kicked guest still receives START_GAME
      delete this.connections[removed.peerId];
      if (conn.open) conn.send({ type: 'KICKED' });
      setTimeout(function () {
        try {
          conn.close();
        } catch (e) {
          // ignore
        }
      }, 200);
    }
    this.players = this.players.filter(function (p) {
      return p.id !== playerId || p.isHost;
    });
    this.emitState();
  };

  LobbyHost.prototype.emitState = function () {
    var payload = {
      type: 'LOBBY_STATE',
      roomCode: this.roomCode,
      players: this.players
    };
    var keys = Object.keys(this.connections);
    for (var i = 0; i < keys.length; i++) {
      var c = this.connections[keys[i]];
      if (c && c.open) {
        c.send(payload);
      }
    }
    this.onStateChange(this.players, this.roomCode);
  };

  LobbyHost.prototype.broadcastStartGame = function (matchConfig) {
    var payload = {
      type: 'START_GAME',
      matchConfig: matchConfig
    };
    var keys = Object.keys(this.connections);
    for (var i = 0; i < keys.length; i++) {
      var c = this.connections[keys[i]];
      if (c && c.open) {
        c.send(payload);
      }
    }
  };

  LobbyHost.prototype.destroy = function () {
    this.destroyed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.peer && !this.peer.destroyed) {
      try {
        this.peer.destroy();
      } catch (e) {
        // ignore
      }
    }
  };

  function LobbyGuest(opts) {
    this.roomCode = normalizeRoomCode(opts.roomCode);
    this.player = opts.player;
    this.onStateChange = opts.onStateChange || function () {};
    this.onStartGame = opts.onStartGame || function () {};
    this.onError = opts.onError || function () {};
    this.onNotFound = opts.onNotFound || null;
    this.onConnected = opts.onConnected || function () {};
    this.onIdAssigned = opts.onIdAssigned || function () {};
    this.onKicked = opts.onKicked || function () {};
    this.peer = null;
    this.conn = null;
    this.connectTimer = null;
    this.connected = false;
    this.destroyed = false;
    this.init();
  }

  LobbyGuest.prototype.init = function () {
    var self = this;
    if (!hasPeerJS()) {
      self.onError('PeerJS yüklenemedi. İnternet bağlantını kontrol et.');
      return;
    }
    self.peer = new global.Peer(undefined, PEER_CONFIG);
    self.peer.on('open', function () {
      if (self.destroyed) return;
      var hostId = 'cm-ist-lobby-' + self.roomCode;
      self.conn = self.peer.connect(hostId, { reliable: true });
      self.connectTimer = setTimeout(function () {
        if (self.destroyed || self.connected) return;
        if (self.onNotFound) {
          self.onNotFound(self.roomCode);
        } else {
          self.onError('Oda bulunamadı (' + self.roomCode + '). Oda kodunu kontrol et.');
        }
      }, 6500);

      self.conn.on('open', function () {
        if (self.destroyed) return;
        self.connected = true;
        if (self.connectTimer) {
          clearTimeout(self.connectTimer);
          self.connectTimer = null;
        }
        self.onConnected();
        self.conn.send({ type: 'HELLO', player: self.player });
      });

      self.conn.on('data', function (msg) {
        if (self.destroyed || !msg || !msg.type) return;
        if (msg.type === 'ROOM_FULL') {
          self.onError('Bu oda dolu (en fazla 8 oyuncu).');
          return;
        }
        if (msg.type === 'KICKED') {
          self.destroy();
          self.onKicked();
          return;
        }
        if (msg.type === 'ASSIGN_ID' && msg.playerId) {
          self.player.id = msg.playerId;
          self.onIdAssigned(msg.playerId);
          return;
        }
        if (msg.type === 'LOBBY_STATE') {
          self.onStateChange(msg.players || [], msg.roomCode || self.roomCode);
          return;
        }
        if (msg.type === 'START_GAME') {
          self.onStartGame(msg.matchConfig);
        }
      });

      self.conn.on('close', function () {
        if (self.destroyed) return;
        if (self.connected) {
          self.onError('Oda kurucusuyla bağlantı kesildi.');
        }
      });
    });

    self.peer.on('error', function (err) {
      if (self.destroyed) return;
      if (self.connectTimer) {
        clearTimeout(self.connectTimer);
        self.connectTimer = null;
      }
      if (err && err.type === 'peer-unavailable') {
        if (self.onNotFound) {
          self.onNotFound(self.roomCode);
        } else {
          self.onError('Bu oda kodu bulunamadı: ' + self.roomCode);
        }
        return;
      }
      self.onError('Bağlantı hatası: ' + (err && err.message ? err.message : err.type || 'Bilinmeyen hata'));
    });
  };

  LobbyGuest.prototype.updateProfile = function (name, avatar) {
    this.player.name = name;
    this.player.avatar = avatar;
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'UPDATE_PROFILE',
        playerId: this.player.id,
        name: name,
        avatar: avatar
      });
    }
  };

  LobbyGuest.prototype.setReady = function (ready) {
    if (this.conn && this.conn.open) {
      this.conn.send({
        type: 'SET_READY',
        playerId: this.player.id,
        ready: Boolean(ready)
      });
    }
  };

  LobbyGuest.prototype.destroy = function () {
    this.destroyed = true;
    if (this.connectTimer) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.peer && !this.peer.destroyed) {
      try {
        this.peer.destroy();
      } catch (e) {
        // ignore
      }
    }
  };

  // Probes whether an active running game exists for `roomCode` (for rejoining started rooms!)
  function probeActiveGame(roomCode, playerInfo, opts) {
    var code = normalizeRoomCode(roomCode);
    var options = opts || {};
    var onFound = options.onFound || function () {};
    var onNotFound = options.onNotFound || function () {};

    if (!code || !hasPeerJS()) {
      onNotFound('PeerJS yüklenemedi veya oda kodu geçersiz.');
      return { cancel: function () {} };
    }

    var settled = false;
    var peer = null;
    var conn = null;
    var timer = null;

    function cleanup() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (conn) {
        try {
          conn.close();
        } catch (e) {
          // ignore
        }
        conn = null;
      }
      if (peer && !peer.destroyed) {
        try {
          peer.destroy();
        } catch (e) {
          // ignore
        }
      }
    }

    function finishFound(info) {
      if (settled) return;
      settled = true;
      cleanup();
      onFound(info);
    }

    function finishNotFound(reason) {
      if (settled) return;
      settled = true;
      cleanup();
      onNotFound(reason);
    }

    peer = new global.Peer(undefined, PEER_CONFIG);
    timer = setTimeout(function () {
      finishNotFound('Aktif oyun odası bulunamadı (' + code + ').');
    }, 6500);

    peer.on('open', function () {
      if (settled) return;
      var gamePeerId = 'cm-ist-game-' + code;
      conn = peer.connect(gamePeerId, { reliable: true });

      conn.on('open', function () {
        if (settled) return;
        conn.send({
          type: 'PROBE_REJOIN',
          playerId: playerInfo && playerInfo.id ? playerInfo.id : '',
          playerName: playerInfo && playerInfo.name ? playerInfo.name : ''
        });
      });

      conn.on('data', function (msg) {
        if (settled || !msg) return;
        if (msg.type === 'REJOIN_INFO') {
          finishFound(msg);
        }
      });

      conn.on('error', function () {
        finishNotFound('Aktif oyun odasına ulaşılamadı (' + code + ').');
      });
    });

    peer.on('error', function (err) {
      if (err && err.type === 'peer-unavailable') {
        finishNotFound('Bu oda kodu hem lobide hem de aktif oyunda bulunamadı: ' + code);
        return;
      }
      finishNotFound('Oda sorgulanırken ağ hatası oluştu.');
    });

    return {
      cancel: function () {
        settled = true;
        cleanup();
      }
    };
  }

  function GameHost(opts) {
    this.roomCode = normalizeRoomCode(opts.roomCode);
    this.hostPlayerId = opts.hostPlayerId || null;
    this.onAction = opts.onAction || function () {};
    this.onPeersChange = opts.onPeersChange || function () {};
    this.onStatus = opts.onStatus || function () {};
    this.getState = opts.getState || function () { return null; };
    this.connections = {};
    this.connectedPlayerIds = {};
    this.everConnectedIds = {};
    if (this.hostPlayerId) {
      this.connectedPlayerIds[this.hostPlayerId] = true;
      this.everConnectedIds[this.hostPlayerId] = true;
    }
    this.peer = null;
    this.destroyed = false;
    this.initRetries = 0;
    this.maxInitRetries = 12;
    this.initRetryTimer = null;
    this.reconnectTimer = null;
    this.init();
  }

  GameHost.prototype.getConnectedPeersSnapshot = function () {
    var snap = Object.assign({}, this.connectedPlayerIds);
    if (this.hostPlayerId) {
      snap[this.hostPlayerId] = true;
    }
    return snap;
  };

  GameHost.prototype.buildAvailableSeats = function (state, requesterId) {
    if (!state || !Array.isArray(state.players)) return [];
    var self = this;
    var seats = [];
    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      if (!p || p.isBot || p.bankrupt) continue;
      if (p.id === self.hostPlayerId) continue;
      var isCurrentlyOnline = Boolean(self.connectedPlayerIds[p.id] && self.connections[p.id] && self.connections[p.id].open);
      if (!isCurrentlyOnline || p.id === requesterId) {
        seats.push({
          id: p.id,
          name: p.name,
          avatar: p.avatar || null,
          color: p.color || (p.avatar && p.avatar.bgColor) || '#fbbf24',
          cash: p.cash || 0,
          bank: p.bank || 0,
          isSelfMatch: p.id === requesterId
        });
      }
    }
    return seats;
  };

  // A connection may only act for its own seat. An unbound connection may claim a human guest seat
  // that has no other live connection (message arriving before JOIN_GAME after a reconnect).
  GameHost.prototype.canConnActAs = function (conn, playerId) {
    if (!playerId) return false;
    if (conn._cmPlayerId) return conn._cmPlayerId === playerId && this.connections[playerId] === conn;
    var state = this.getState();
    var players = (state && state.players) || [];
    var seat = null;
    for (var i = 0; i < players.length; i++) {
      if (players[i].id === playerId) seat = players[i];
    }
    if (!seat || seat.isBot || playerId === this.hostPlayerId) return false;
    var live = this.connections[playerId];
    return !live || live === conn || !live.open;
  };

  GameHost.prototype.init = function () {
    var self = this;
    if (self.destroyed) return;
    if (!hasPeerJS()) {
      self.onStatus('PeerJS yüklenemedi (çevrimdışı).', false);
      return;
    }
    if (self.peer && !self.peer.destroyed) {
      try {
        self.peer.destroy();
      } catch (e) {
        // ignore
      }
    }

    var peerId = 'cm-ist-game-' + self.roomCode;
    self.peer = new global.Peer(peerId, PEER_CONFIG);

    self.peer.on('open', function () {
      if (self.destroyed) return;
      self.initRetries = 0;
      self.onStatus('Oda aktif (' + self.roomCode + ')', true);
    });

    self.peer.on('disconnected', function () {
      if (self.destroyed || !self.peer || self.peer.destroyed) return;
      self.onStatus('Sinyal sunucusuna tekrar bağlanılıyor...', false);
      if (self.reconnectTimer) clearTimeout(self.reconnectTimer);
      self.reconnectTimer = setTimeout(function () {
        self.reconnectTimer = null;
        if (!self.destroyed && self.peer && !self.peer.destroyed && self.peer.disconnected) {
          try {
            self.peer.reconnect();
          } catch (e) {
            // ignore
          }
        }
      }, 1200);
    });

    self.peer.on('connection', function (conn) {
      conn.on('data', function (msg) {
        if (self.destroyed || !msg || !msg.type) return;

        if (msg.type === 'PING') {
          if (conn.open) {
            conn.send({ type: 'PONG', ts: msg.ts });
          }
          return;
        }

        if (msg.type === 'PROBE_REJOIN') {
          var probeState = self.getState();
          var matchedId = null;
          if (probeState && Array.isArray(probeState.players)) {
            for (var pi = 0; pi < probeState.players.length; pi++) {
              var pp = probeState.players[pi];
              if (pp && !pp.isBot && pp.id === msg.playerId && pp.id !== self.hostPlayerId) {
                matchedId = pp.id;
                break;
              }
            }
          }
          var availSeats = self.buildAvailableSeats(probeState, msg.playerId);
          if (conn.open) {
            conn.send({
              type: 'REJOIN_INFO',
              roomCode: self.roomCode,
              turnNumber: probeState ? probeState.turnNumber : 1,
              phase: probeState ? probeState.phase : 'PRE_ROLL',
              gameOver: Boolean(probeState && probeState.phase === 'GAME_OVER'),
              matchedPlayerId: matchedId,
              availableSeats: availSeats,
              players: probeState ? compactPlayers(probeState.players) : []
            });
          }
          return;
        }

        if (msg.type === 'JOIN_GAME') {
          var snap = self.getState();
          var reqId = msg.playerId;

          if (snap && Array.isArray(snap.players) && snap.players.length > 0) {
            var validSeat = null;
            for (var si = 0; si < snap.players.length; si++) {
              var sp = snap.players[si];
              if (sp && sp.id === reqId && !sp.isBot && sp.id !== self.hostPlayerId) {
                validSeat = sp;
                break;
              }
            }
            if (!validSeat) {
              if (conn.open) {
                conn.send({
                  type: 'SEAT_REQUIRED',
                  roomCode: self.roomCode,
                  turnNumber: snap.turnNumber,
                  availableSeats: self.buildAvailableSeats(snap, reqId),
                  players: compactPlayers(snap.players)
                });
              }
              return;
            }
          }

          // Claiming another seat on the same connection releases the previous one
          var oldPid = conn._cmPlayerId;
          if (oldPid && oldPid !== reqId && self.connections[oldPid] === conn) {
            delete self.connections[oldPid];
            delete self.connectedPlayerIds[oldPid];
          }

          var prevConn = self.connections[reqId];
          if (prevConn && prevConn !== conn) {
            prevConn._cmSuperseded = true;
            prevConn._cmPlayerId = null;
            try {
              prevConn.close();
            } catch (e) {
              // ignore
            }
          }

          var isReconnect = Boolean(self.everConnectedIds[reqId]);
          self.everConnectedIds[reqId] = true;
          self.connections[reqId] = conn;
          conn._cmPlayerId = reqId;
          conn._cmSuperseded = false;
          self.connectedPlayerIds[reqId] = true;

          var peersSnap = self.getConnectedPeersSnapshot();
          self.onPeersChange(peersSnap, { type: 'join', playerId: reqId, isReconnect: isReconnect });

          if (snap && conn.open) {
            conn.send({
              type: 'STATE_SYNC',
              state: snap,
              fullSync: true,
              connectedPlayerIds: peersSnap
            });
          }
          self.broadcastPeers();
          return;
        }

        if (msg.type === 'SYNC_REQUEST') {
          var syncPid = msg.playerId || conn._cmPlayerId;
          if (!self.canConnActAs(conn, syncPid)) return;
          if (syncPid && self.connections[syncPid] !== conn) {
            self.connections[syncPid] = conn;
            conn._cmPlayerId = syncPid;
            conn._cmSuperseded = false;
            self.connectedPlayerIds[syncPid] = true;
            self.onPeersChange(self.getConnectedPeersSnapshot(), { type: 'sync', playerId: syncPid });
          }
          var syncSnap = self.getState();
          if (syncSnap && conn.open) {
            conn.send({
              type: 'STATE_SYNC',
              state: syncSnap,
              fullSync: true,
              connectedPlayerIds: self.getConnectedPeersSnapshot()
            });
          }
          return;
        }

        if (msg.type === 'ACTION') {
          var actPid = msg.playerId || conn._cmPlayerId;
          if (!self.canConnActAs(conn, actPid)) return;
          if (actPid && self.connections[actPid] !== conn) {
            self.connections[actPid] = conn;
            conn._cmPlayerId = actPid;
            conn._cmSuperseded = false;
            self.connectedPlayerIds[actPid] = true;
            self.onPeersChange(self.getConnectedPeersSnapshot(), { type: 'action_reattach', playerId: actPid });
          }
          self.onAction(actPid, msg.action);
        }
      });

      function onConnClosed() {
        var pid = conn._cmPlayerId;
        if (pid && !conn._cmSuperseded && self.connections[pid] === conn) {
          delete self.connectedPlayerIds[pid];
          delete self.connections[pid];
          var nextPeers = self.getConnectedPeersSnapshot();
          self.onPeersChange(nextPeers, { type: 'leave', playerId: pid });
          self.broadcastPeers();
        }
      }

      conn.on('close', onConnClosed);
      conn.on('error', onConnClosed);
    });

    self.peer.on('error', function (err) {
      if (self.destroyed) return;
      if (err && err.type === 'unavailable-id' && self.initRetries < self.maxInitRetries) {
        self.initRetries += 1;
        self.onStatus('Oda kodu yeniden açılıyor... (' + self.initRetries + '/' + self.maxInitRetries + ')', false);
        if (self.initRetryTimer) clearTimeout(self.initRetryTimer);
        self.initRetryTimer = setTimeout(function () {
          self.initRetryTimer = null;
          self.init();
        }, 1500);
        return;
      }
      self.onStatus('Ağ hatası: ' + (err && err.type ? err.type : 'bağlantı sorunu'), false);
    });
  };

  GameHost.prototype.ensureConnected = function () {
    if (this.destroyed) return;
    if (!this.peer || this.peer.destroyed) {
      this.initRetries = 0;
      this.init();
      return;
    }
    if (this.peer.disconnected) {
      try {
        this.peer.reconnect();
      } catch (e) {
        this.init();
      }
    }
  };

  GameHost.prototype.broadcastPeers = function () {
    var payload = {
      type: 'PEERS_UPDATE',
      connectedPlayerIds: this.getConnectedPeersSnapshot()
    };
    var keys = Object.keys(this.connections);
    for (var i = 0; i < keys.length; i++) {
      var c = this.connections[keys[i]];
      if (c && c.open) {
        try {
          c.send(payload);
        } catch (e) {
          // ignore
        }
      }
    }
  };

  GameHost.prototype.broadcastState = function (state, fullSync) {
    var payload = {
      type: 'STATE_SYNC',
      state: state,
      fullSync: Boolean(fullSync),
      connectedPlayerIds: this.getConnectedPeersSnapshot()
    };
    var keys = Object.keys(this.connections);
    for (var i = 0; i < keys.length; i++) {
      var c = this.connections[keys[i]];
      if (c && c.open) {
        try {
          c.send(payload);
        } catch (e) {
          // ignore
        }
      }
    }
  };

  GameHost.prototype.sendErrorTo = function (playerId, errorMsg, state) {
    var c = this.connections[playerId];
    if (c && c.open) {
      try {
        c.send({
          type: 'ACTION_ERROR',
          error: errorMsg || 'İşlem gerçekleştirilemedi.',
          state: state || this.getState(),
          connectedPlayerIds: this.getConnectedPeersSnapshot()
        });
      } catch (e) {
        // ignore
      }
    }
  };

  GameHost.prototype.destroy = function () {
    this.destroyed = true;
    if (this.initRetryTimer) {
      clearTimeout(this.initRetryTimer);
      this.initRetryTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    var keys = Object.keys(this.connections);
    for (var i = 0; i < keys.length; i++) {
      try {
        this.connections[keys[i]]._cmSuperseded = true;
        this.connections[keys[i]].close();
      } catch (e) {
        // ignore
      }
    }
    this.connections = {};
    if (this.peer && !this.peer.destroyed) {
      try {
        this.peer.destroy();
      } catch (e) {
        // ignore
      }
    }
  };

  function GameGuest(opts) {
    this.roomCode = normalizeRoomCode(opts.roomCode);
    this.playerId = opts.playerId;
    this.playerName = opts.playerName || '';
    this.onStateSync = opts.onStateSync || function () {};
    this.onPeersUpdate = opts.onPeersUpdate || function () {};
    this.onActionError = opts.onActionError || function () {};
    this.onSeatRequired = opts.onSeatRequired || function () {};
    this.onConnectionChange = opts.onConnectionChange || function () {};
    this.onStatus = opts.onStatus || function () {};
    this.onError = opts.onError || function () {};
    this.peer = null;
    this.conn = null;
    this.retries = 0;
    this.maxRetries = 40;
    this.retryTimer = null;
    this.connectTimer = null;
    this.heartbeatTimer = null;
    this.lastPongAt = 0;
    this.connected = false;
    this.destroyed = false;
    this.init();
  }

  GameGuest.prototype.init = function () {
    var self = this;
    if (self.destroyed) return;
    if (!hasPeerJS()) {
      self.onError('PeerJS yüklenemedi. İnternet bağlantını kontrol et.');
      return;
    }
    if (self.peer && !self.peer.destroyed) {
      try {
        self.peer.destroy();
      } catch (e) {
        // ignore
      }
    }

    self.peer = new global.Peer(undefined, PEER_CONFIG);
    self.peer.on('open', function () {
      if (self.destroyed) return;
      self.connectAttempt();
    });

    self.peer.on('disconnected', function () {
      if (self.destroyed || !self.peer || self.peer.destroyed) return;
      self.onStatus('Sinyal sunucusuna tekrar bağlanılıyor...');
      setTimeout(function () {
        if (!self.destroyed && self.peer && !self.peer.destroyed && self.peer.disconnected) {
          try {
            self.peer.reconnect();
          } catch (e) {
            // ignore
          }
        }
      }, 1000);
    });

    self.peer.on('error', function (err) {
      if (self.destroyed) return;
      if (err && err.type === 'peer-unavailable') {
        self.onStatus('Oda bekleniyor (' + self.roomCode + ')... Deneme ' + (self.retries + 1));
        if (!self.connected && self.retries < self.maxRetries) {
          self.scheduleRetry();
        } else if (!self.connected) {
          self.onConnectionChange(false, 'Oda kurucusu şu an çevrimdışı (' + self.roomCode + ').');
          self.onError('Oyun kurucusuna bağlanılamadı. Kurucu odayı tekrar açtığında "Şimdi Bağlan" butonuna basabilirsin.');
        }
        return;
      }
      self.onStatus('Bağlantı uyarısı: ' + (err && err.type ? err.type : 'yeniden deneniyor'));
      if (!self.connected && self.retries < self.maxRetries) {
        self.scheduleRetry();
      }
    });
  };

  GameGuest.prototype.closeCurrentConn = function () {
    if (this.connectTimer) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.conn) {
      var old = this.conn;
      this.conn = null;
      old._cmReplaced = true;
      try {
        old.close();
      } catch (e) {
        // ignore
      }
    }
  };

  GameGuest.prototype.stopHeartbeat = function () {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  };

  GameGuest.prototype.startHeartbeat = function () {
    var self = this;
    self.stopHeartbeat();
    self.lastPongAt = Date.now();
    self.heartbeatTimer = setInterval(function () {
      if (self.destroyed || !self.connected || !self.conn || !self.conn.open) {
        self.stopHeartbeat();
        return;
      }
      if (Date.now() - self.lastPongAt > 15000) {
        self.handleDisconnect('Bağlantı yanıt vermiyor — yeniden bağlanılıyor...');
        return;
      }
      try {
        self.conn.send({ type: 'PING', ts: Date.now() });
      } catch (e) {
        self.handleDisconnect('Bağlantı kesildi — yeniden bağlanılıyor...');
      }
    }, 5000);
  };

  GameGuest.prototype.handleDisconnect = function (reason) {
    if (this.destroyed) return;
    var wasConnected = this.connected;
    this.connected = false;
    this.stopHeartbeat();
    this.closeCurrentConn();
    if (wasConnected) {
      this.retries = 0;
    }
    var msg = reason || 'Host bağlantısı kesildi — yeniden bağlanılıyor...';
    this.onStatus(msg);
    this.onConnectionChange(false, msg);
    this.scheduleRetry();
  };

  GameGuest.prototype.connectAttempt = function () {
    var self = this;
    if (self.destroyed) return;
    if (self.retryTimer) {
      clearTimeout(self.retryTimer);
      self.retryTimer = null;
    }

    if (!self.peer || self.peer.destroyed) {
      self.init();
      return;
    }
    if (self.peer.disconnected) {
      try {
        self.peer.reconnect();
      } catch (e) {
        self.init();
        return;
      }
    }

    self.closeCurrentConn();
    self.onStatus('Odaya bağlanılıyor (' + self.roomCode + ')... #' + (self.retries + 1));

    var hostId = 'cm-ist-game-' + self.roomCode;
    var conn = self.peer.connect(hostId, { reliable: true });
    conn._cmReplaced = false;
    self.conn = conn;

    conn.on('open', function () {
      if (self.destroyed || conn._cmReplaced || self.conn !== conn) {
        try {
          conn.close();
        } catch (e) {
          // ignore
        }
        return;
      }
      if (self.connectTimer) {
        clearTimeout(self.connectTimer);
        self.connectTimer = null;
      }
      self.connected = true;
      self.retries = 0;
      self.lastPongAt = Date.now();
      self.startHeartbeat();
      self.onStatus('Bağlı (' + self.roomCode + ')');
      self.onConnectionChange(true, 'Bağlı (' + self.roomCode + ')');
      conn.send({
        type: 'JOIN_GAME',
        playerId: self.playerId,
        playerName: self.playerName
      });
    });

    conn.on('data', function (msg) {
      if (self.destroyed || conn._cmReplaced || self.conn !== conn || !msg) return;
      self.lastPongAt = Date.now();
      if (msg.type === 'PONG') return;
      if (msg.type === 'STATE_SYNC' && msg.state) {
        self.onStateSync(msg.state, Boolean(msg.fullSync), msg.connectedPlayerIds || null);
        return;
      }
      if (msg.type === 'PEERS_UPDATE' && msg.connectedPlayerIds) {
        self.onPeersUpdate(msg.connectedPlayerIds);
        return;
      }
      if (msg.type === 'ACTION_ERROR') {
        self.onActionError(msg.error || 'İşlem reddedildi.', msg.state || null, msg.connectedPlayerIds || null);
        return;
      }
      if (msg.type === 'SEAT_REQUIRED') {
        self.onSeatRequired(msg);
      }
    });

    conn.on('close', function () {
      if (self.destroyed || conn._cmReplaced || self.conn !== conn) return;
      self.handleDisconnect('Host bağlantısı kesildi — yeniden bağlanılıyor...');
    });

    conn.on('error', function () {
      if (self.destroyed || conn._cmReplaced || self.conn !== conn) return;
      self.handleDisconnect('Bağlantı hatası — yeniden bağlanılıyor...');
    });

    self.connectTimer = setTimeout(function () {
      self.connectTimer = null;
      if (self.destroyed || conn._cmReplaced || self.conn !== conn) return;
      if (!self.connected) {
        self.closeCurrentConn();
        if (self.retries < self.maxRetries) {
          self.scheduleRetry();
        } else {
          var failMsg = 'Oyun kurucusuna bağlanılamadı (' + self.roomCode + ').';
          self.onConnectionChange(false, failMsg);
          self.onError(failMsg);
        }
      }
    }, 3000);
  };

  GameGuest.prototype.scheduleRetry = function () {
    var self = this;
    if (self.destroyed || self.retryTimer || self.connected) return;
    if (self.retries >= self.maxRetries) {
      var failMsg = 'Odaya otomatik bağlanılamadı. "Şimdi Bağlan" ile tekrar deneyebilirsin.';
      self.onStatus(failMsg);
      self.onConnectionChange(false, failMsg);
      return;
    }
    self.retries += 1;
    var delay = Math.min(4500, 1000 + self.retries * 350);
    self.retryTimer = setTimeout(function () {
      self.retryTimer = null;
      self.connectAttempt();
    }, delay);
  };

  GameGuest.prototype.manualReconnect = function () {
    if (this.destroyed) return;
    this.retries = 0;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.connected = false;
    this.stopHeartbeat();
    this.closeCurrentConn();
    this.onConnectionChange(false, 'Yeniden bağlanılıyor (' + this.roomCode + ')...');
    if (!this.peer || this.peer.destroyed) {
      this.init();
    } else {
      this.connectAttempt();
    }
  };

  GameGuest.prototype.requestSync = function () {
    if (this.connected && this.conn && this.conn.open) {
      try {
        this.conn.send({
          type: 'SYNC_REQUEST',
          playerId: this.playerId
        });
        return true;
      } catch (e) {
        this.manualReconnect();
        return false;
      }
    }
    this.manualReconnect();
    return false;
  };

  GameGuest.prototype.claimSeat = function (newPlayerId) {
    this.playerId = newPlayerId;
    if (this.connected && this.conn && this.conn.open) {
      try {
        this.conn.send({
          type: 'JOIN_GAME',
          playerId: this.playerId,
          playerName: this.playerName
        });
        return true;
      } catch (e) {
        // fall through
      }
    }
    this.manualReconnect();
    return false;
  };

  GameGuest.prototype.sendAction = function (action) {
    if (this.connected && this.conn && this.conn.open) {
      try {
        this.conn.send({
          type: 'ACTION',
          playerId: this.playerId,
          action: action
        });
        return true;
      } catch (e) {
        this.handleDisconnect('Hamle gönderilemedi — yeniden bağlanılıyor...');
        return false;
      }
    }
    return false;
  };

  GameGuest.prototype.destroy = function () {
    this.destroyed = true;
    this.connected = false;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.stopHeartbeat();
    this.closeCurrentConn();
    if (this.peer && !this.peer.destroyed) {
      try {
        this.peer.destroy();
      } catch (e) {
        // ignore
      }
    }
  };

  CM.Storage = Storage;
  CM.Network = {
    generateRoomCode: generateRoomCode,
    normalizeRoomCode: normalizeRoomCode,
    probeActiveGame: probeActiveGame,
    Storage: Storage,
    LobbyHost: LobbyHost,
    LobbyGuest: LobbyGuest,
    GameHost: GameHost,
    GameGuest: GameGuest
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CM.Network;
  }
})(typeof window !== 'undefined' ? window : globalThis);
