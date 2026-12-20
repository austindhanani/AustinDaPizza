/* DODGE OR DIE — procedurally synthesized sound effects and music (Web Audio API). */
(function (DOD) {
  'use strict';

  var ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  var volume = 0.8, muted = false;

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    // 1s of white noise reused by all noisy sounds
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolume();
    return ctx;
  }

  function applyVolume() {
    if (!master) return;
    var v = muted ? 0 : volume;
    master.gain.setTargetAtTime(v * v, ctx.currentTime, 0.02); // perceptual curve
  }

  function now() { return ctx.currentTime; }

  // Avoid stacking identical sounds (e.g. a whole wall of balls firing at once)
  var lastPlayed = {};
  function throttled(name, gap) {
    if (!ensure()) return true;
    var t = ctx.currentTime;
    if (lastPlayed[name] !== undefined && t - lastPlayed[name] < gap) return true;
    lastPlayed[name] = t;
    return false;
  }

  function tone(opts) {
    if (!ensure() || muted || volume <= 0) return;
    var t = now() + (opts.delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(opts.f0, t);
    if (opts.f1) o.frequency.exponentialRampToValueAtTime(Math.max(1, opts.f1), t + (opts.slide || opts.dur));
    var a = opts.attack || 0.005, dur = opts.dur || 0.2, vol = opts.vol || 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var node = o;
    if (opts.filter) {
      var f = ctx.createBiquadFilter();
      f.type = opts.filter; f.frequency.value = opts.ff || 1200; f.Q.value = opts.q || 1;
      o.connect(f); node = f;
    }
    node.connect(g); g.connect(opts.bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(opts) {
    if (!ensure() || muted || volume <= 0) return;
    var t = now() + (opts.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = opts.rate || 1;
    var f = ctx.createBiquadFilter();
    f.type = opts.filter || 'bandpass';
    f.frequency.setValueAtTime(opts.f0 || 1000, t);
    if (opts.f1) f.frequency.exponentialRampToValueAtTime(opts.f1, t + (opts.dur || 0.2));
    f.Q.value = opts.q || 1;
    var g = ctx.createGain();
    var dur = opts.dur || 0.2, vol = opts.vol || 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (opts.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var out = g;
    if (opts.pan !== undefined && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.value = DOD.clamp(opts.pan, -1, 1);
      g.connect(p); out = p;
    }
    src.connect(f); f.connect(g); out.connect(opts.bus || sfxBus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------------------
  // Music: a small step sequencer. Tempo and layers increase with intensity.
  // ---------------------------------------------------------------------------
  var music = { on: false, step: 0, nextTime: 0, intensity: 0, timer: null, paused: false };
  var BASS = [0, 0, 12, 0, 3, 0, 12, 5, 0, 0, 12, 0, 7, 5, 3, 2];
  var ROOT = 55; // A1

  function scheduleMusic() {
    if (!ctx || !music.on) return;
    var bpm = 118 + music.intensity * 34;
    var stepDur = 60 / bpm / 4;
    while (music.nextTime < ctx.currentTime + 0.15) {
      if (!music.paused) playStep(music.step, music.nextTime, stepDur);
      music.nextTime += stepDur;
      music.step = (music.step + 1) % 16;
    }
  }

  function playStep(s, t, stepDur) {
    if (muted || volume <= 0) return;
    var delay = Math.max(0, t - ctx.currentTime);
    // Kick on quarters
    if (s % 4 === 0) tone({ f0: 150, f1: 42, slide: 0.12, dur: 0.18, vol: 0.55, type: 'sine', delay: delay, bus: musicBus });
    // Snare on 2 & 4
    if (s === 4 || s === 12) noise({ f0: 1800, dur: 0.14, vol: 0.28, filter: 'highpass', delay: delay, bus: musicBus });
    // Hats
    if (s % 2 === 1 || music.intensity > 0.5) noise({ f0: 8000, dur: 0.04, vol: s % 2 ? 0.12 : 0.06, filter: 'highpass', delay: delay, bus: musicBus });
    // Bass
    if (s % 2 === 0) {
      var f = ROOT * Math.pow(2, BASS[s] / 12);
      tone({ f0: f, dur: stepDur * 1.8, vol: 0.22, type: 'sawtooth', filter: 'lowpass', ff: 380 + music.intensity * 700, delay: delay, bus: musicBus });
    }
    // Lead stab layer at higher intensity
    if (music.intensity > 0.35 && (s === 3 || s === 11 || (music.intensity > 0.7 && s === 14))) {
      tone({ f0: ROOT * 8 * Math.pow(2, BASS[(s + 4) % 16] / 12), dur: 0.12, vol: 0.07, type: 'square', filter: 'lowpass', ff: 2400, delay: delay, bus: musicBus });
    }
  }

  var Audio = {
    unlock: function () {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
    },
    setVolume: function (v) { volume = DOD.clamp(v, 0, 1); applyVolume(); },
    setMuted: function (m) { muted = !!m; applyVolume(); },

    click: function () { tone({ f0: 660, f1: 880, dur: 0.08, vol: 0.18, type: 'triangle' }); },
    hover: function () { tone({ f0: 1200, dur: 0.035, vol: 0.05, type: 'sine' }); },
    back: function () { tone({ f0: 520, f1: 360, dur: 0.1, vol: 0.16, type: 'triangle' }); },
    error: function () {
      tone({ f0: 180, dur: 0.12, vol: 0.2, type: 'square', filter: 'lowpass', ff: 900 });
      tone({ f0: 140, dur: 0.18, vol: 0.2, type: 'square', filter: 'lowpass', ff: 900, delay: 0.1 });
    },
    buy: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { tone({ f0: f, dur: 0.18, vol: 0.18, type: 'triangle', delay: i * 0.07 }); });
      noise({ f0: 6000, dur: 0.4, vol: 0.06, filter: 'highpass', delay: 0.2 });
    },
    equip: function () {
      tone({ f0: 440, f1: 880, dur: 0.15, vol: 0.18, type: 'triangle' });
      tone({ f0: 1320, dur: 0.12, vol: 0.08, type: 'sine', delay: 0.08 });
    },
    countdown: function () { tone({ f0: 587, dur: 0.22, vol: 0.28, type: 'square', filter: 'lowpass', ff: 2000 }); },
    go: function () {
      tone({ f0: 880, dur: 0.45, vol: 0.3, type: 'square', filter: 'lowpass', ff: 3000 });
      tone({ f0: 1318, dur: 0.45, vol: 0.14, type: 'triangle' });
    },
    charge: function (pan) {
      tone({ f0: 300, f1: 900, slide: 0.25, dur: 0.25, vol: 0.05, type: 'sawtooth', filter: 'lowpass', ff: 1400 });
    },
    launch: function (pan) {
      if (throttled('launch', 0.035)) return;
      tone({ f0: 160, f1: 55, slide: 0.12, dur: 0.16, vol: 0.4, type: 'sine' });
      noise({ f0: 900, f1: 300, dur: 0.18, vol: 0.22, filter: 'bandpass', q: 0.8, pan: pan });
      noise({ f0: 4000, dur: 0.05, vol: 0.12, filter: 'highpass', pan: pan });
    },
    whoosh: function (pan) {
      if (throttled('whoosh', 0.07)) return;
      noise({ f0: 500, f1: 2600, dur: 0.22, vol: 0.12, attack: 0.08, filter: 'bandpass', q: 2, pan: pan });
    },
    jump: function () { tone({ f0: 280, f1: 560, slide: 0.12, dur: 0.14, vol: 0.12, type: 'square', filter: 'lowpass', ff: 1600 }); },
    doubleJump: function () {
      tone({ f0: 520, f1: 1240, slide: 0.14, dur: 0.18, vol: 0.13, type: 'triangle' });
      tone({ f0: 1560, dur: 0.16, vol: 0.06, type: 'sine', delay: 0.06 });
      noise({ f0: 3000, f1: 6000, dur: 0.2, vol: 0.05, filter: 'bandpass', q: 2 });
    },
    land: function () { noise({ f0: 300, dur: 0.07, vol: 0.12, filter: 'lowpass' }); },
    death: function () {
      // "OOF"-style vocal-ish drop plus a crunchy impact
      tone({ f0: 330, f1: 120, slide: 0.25, dur: 0.32, vol: 0.45, type: 'sawtooth', filter: 'bandpass', ff: 700, q: 3 });
      tone({ f0: 210, f1: 90, slide: 0.25, dur: 0.32, vol: 0.3, type: 'square', filter: 'lowpass', ff: 900 });
      noise({ f0: 1200, f1: 200, dur: 0.5, vol: 0.4, filter: 'lowpass' });
      tone({ f0: 90, f1: 30, slide: 0.4, dur: 0.5, vol: 0.5, type: 'sine' });
    },
    pop: function (delay) {
      if (delay > 0.6) return; tone({ f0: 900, f1: 300, dur: 0.08, vol: 0.08, type: 'sine', delay: delay || 0 }); },
    newBest: function () {
      [523, 659, 784, 1047, 1319].forEach(function (f, i) {
        tone({ f0: f, dur: 0.3, vol: 0.16, type: 'triangle', delay: 0.1 + i * 0.09 });
        tone({ f0: f * 2, dur: 0.2, vol: 0.05, type: 'sine', delay: 0.1 + i * 0.09 });
      });
    },
    results: function () {
      tone({ f0: 392, dur: 0.25, vol: 0.14, type: 'triangle' });
      tone({ f0: 330, dur: 0.35, vol: 0.14, type: 'triangle', delay: 0.18 });
    },

    musicStart: function () {
      if (!ensure()) return;
      music.on = true; music.paused = false; music.step = 0; music.intensity = 0;
      music.nextTime = ctx.currentTime + 0.05;
      if (!music.timer) music.timer = setInterval(scheduleMusic, 40);
    },
    musicStop: function () {
      music.on = false;
      if (music.timer) { clearInterval(music.timer); music.timer = null; }
    },
    musicPause: function (p) { music.paused = !!p; },
    musicIntensity: function (v) { music.intensity = DOD.clamp(v, 0, 1); },
  };

  DOD.Audio = Audio;
})(window.DOD);
