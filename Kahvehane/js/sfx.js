/* Kahvehane — sentezlenmiş sesler (dosya gerekmez) */
(function (root) {
  'use strict';
  var KH = root.KH = root.KH || {};
  var ac = null, master = null, muted = false, unlocked = false;
  try { muted = localStorage.getItem('kh_muted') === '1'; } catch (e) {}

  function ctx() {
    if (!unlocked) return null;
    if (!ac) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function noise(dur, filterFreq, q, gain, type) {
    var a = ctx(); if (!a || muted) return;
    var len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = filterFreq; f.Q.value = q || 1;
    var g = a.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  }

  function tone(freq, dur, type, gain, delay, slide) {
    var a = ctx(); if (!a || muted) return;
    var t = a.currentTime + (delay || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  // ---- radyo: hicaz makamında üretilen saz ezgisi ----
  var music = null;
  var HICAZ = [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33, 622.25, 739.99];
  function pluck(f, t0, g, dur) {
    var a = ac; if (!a) return;
    var o = a.createOscillator(), o2 = a.createOscillator(), gn = a.createGain(), flt = a.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2.003;
    flt.type = 'lowpass'; flt.frequency.setValueAtTime(f * 6, t0); flt.frequency.exponentialRampToValueAtTime(f * 1.2, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(g, t0 + 0.008); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(flt); o2.connect(flt); flt.connect(gn); gn.connect(music.out);
    o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
  }
  function startMusic() {
    var a = ctx(); if (!a) return;
    var out = a.createGain(); out.gain.value = 0.35; out.connect(master);
    music = { out: out, idx: 4, next: a.currentTime + 0.1, beat: 0 };
    music.timer = setInterval(function () {
      if (!music) return;
      while (music.next < a.currentTime + 0.4) {
        var b = music.beat++;
        var dur = [0.36, 0.18, 0.18, 0.36, 0.72][Math.floor(Math.random() * 5)];
        if (b % 8 === 0) pluck(146.83, music.next, 0.09, 1.6);
        if (Math.random() < 0.88) {
          music.idx = Math.max(0, Math.min(HICAZ.length - 1, music.idx + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
          if (b % 16 === 15) music.idx = 0;
          pluck(HICAZ[music.idx], music.next, 0.08, dur * 2.2);
          if (Math.random() < 0.25) pluck(HICAZ[music.idx] * (Math.random() < 0.5 ? 1 : 1.0595), music.next + dur * 0.5, 0.05, dur);
        }
        music.next += dur;
      }
    }, 120);
  }
  function stopMusic() { if (!music) return; clearInterval(music.timer); var o = music.out; o.gain.setTargetAtTime(0, ac.currentTime, 0.2); setTimeout(function () { o.disconnect(); }, 800); music = null; }

  var S = {
    card: function () { noise(0.12, 2600, 0.8, 0.5, 'bandpass'); },
    draw: function () { noise(0.09, 1800, 0.7, 0.35, 'bandpass'); },
    slap: function () { noise(0.08, 900, 0.6, 0.9, 'lowpass'); tone(110, 0.12, 'sine', 0.5, 0, 60); },
    knock: function () { tone(140, 0.12, 'sine', 0.6, 0, 70); noise(0.05, 700, 1, 0.6, 'lowpass'); tone(140, 0.12, 'sine', 0.6, 0.16, 70); noise(0.05, 700, 1, 0.6, 'lowpass'); setTimeout(function(){ S.glass(); }, 90); },
    glass: function () { tone(2400, 0.25, 'sine', 0.06); tone(3150, 0.2, 'sine', 0.04, 0.02); },
    turn: function () { tone(660, 0.18, 'triangle', 0.12); tone(990, 0.22, 'triangle', 0.1, 0.09); },
    penalty: function () { tone(220, 0.25, 'sawtooth', 0.08, 0, 110); },
    alert: function () { tone(520, 0.12, 'square', 0.06); tone(520, 0.12, 'square', 0.06, 0.16); },
    yalan: function () { tone(300, 0.2, 'sawtooth', 0.09, 0, 180); },
    good: function () { tone(523, 0.15, 'triangle', 0.12); tone(659, 0.15, 'triangle', 0.12, 0.08); tone(784, 0.25, 'triangle', 0.12, 0.16); },
    bad: function () { tone(330, 0.2, 'triangle', 0.12); tone(262, 0.3, 'triangle', 0.12, 0.15); },
    win: function () { [523, 659, 784, 1046, 784, 1046].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.13, i * 0.11); }); },
    slurp: function () { var a = ctx(); if (!a || muted) return; noise(0.35, 900, 0.6, 0.35, 'bandpass'); tone(380, 0.25, 'sine', 0.05, 0.05, 260); },
    tray: function () { tone(2600, 0.18, 'sine', 0.05); tone(3300, 0.2, 'sine', 0.04, 0.12); tone(2900, 0.22, 'sine', 0.04, 0.3); },
    meow: function () { tone(720, 0.18, 'sawtooth', 0.05, 0, 980); tone(980, 0.35, 'sawtooth', 0.05, 0.16, 560); },
    purr: function () {
      var a = ctx(); if (!a || muted) return;
      for (var i = 0; i < 10; i++) noise(0.11, 140, 0.8, 0.45, 'lowpass'), tone(55, 0.12, 'sine', 0.12, i * 0.13);
    },
    hookah: function () { var a = ctx(); if (!a || muted) return; for (var i = 0; i < 7; i++) tone(90 + Math.random() * 60, 0.09, 'sine', 0.12, i * 0.09 + Math.random() * 0.04, 60); noise(0.6, 400, 0.5, 0.15, 'lowpass'); },
    rustle: function () { noise(0.25, 1200, 0.4, 0.25, 'bandpass'); noise(0.2, 600, 0.6, 0.2, 'lowpass'); },
    tile: function () { tone(1800, 0.05, 'square', 0.03); noise(0.05, 3000, 1, 0.3, 'bandpass'); },
    musicOn: function () { return !!music; },
    toggleMusic: function () { if (music) stopMusic(); else startMusic(); return !!music; },
    click: function () { tone(880, 0.05, 'square', 0.04); },
    setMuted: function (m) { muted = m; try { localStorage.setItem('kh_muted', m ? '1' : '0'); } catch (e) {} },
    isMuted: function () { return muted; },
    unlock: function () { unlocked = true; ctx(); }
  };
  KH.Sfx = S;
})(typeof window !== 'undefined' ? window : globalThis);
