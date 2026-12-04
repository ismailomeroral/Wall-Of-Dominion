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
    click: function () { tone(880, 0.05, 'square', 0.04); },
    setMuted: function (m) { muted = m; try { localStorage.setItem('kh_muted', m ? '1' : '0'); } catch (e) {} },
    isMuted: function () { return muted; },
    unlock: function () { unlocked = true; ctx(); }
  };
  KH.Sfx = S;
})(typeof window !== 'undefined' ? window : globalThis);
