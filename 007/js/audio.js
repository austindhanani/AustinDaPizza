/*
 * 007 — synthesized sound effects and music (Web Audio, no assets).
 * Audio starts on the first user gesture, as browsers require.
 */
(function (D) {
  'use strict';

  var ctx = null, sfxGain = null, musicGain = null, musicTimer = null, step = 0, settings = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.connect(ctx.destination);
    apply();
    startMusic();
    return true;
  }

  function apply() {
    if (!ctx || !settings) return;
    sfxGain.gain.value = settings.sfxMuted ? 0 : settings.sfx * 0.6;
    musicGain.gain.value = settings.musicMuted ? 0 : settings.music * 0.18;
  }

  function tone(freq, dur, opts) {
    if (!ctx) return;
    opts = opts || {};
    var t = ctx.currentTime + (opts.delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = opts.type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    g.gain.setValueAtTime(opts.vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(opts.out || sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, opts) {
    if (!ctx) return;
    opts = opts || {};
    var t = ctx.currentTime + (opts.delay || 0);
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = opts.filter || 'lowpass'; f.frequency.value = opts.freq || 2000;
    var g = ctx.createGain(); g.gain.value = opts.vol || 0.4;
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t);
  }

  var SFX = {
    click:    function () { tone(660, 0.05, { vol: 0.12 }); },
    error:    function () { tone(180, 0.15, { type: 'sawtooth', vol: 0.15 }); },
    reload:   function () { tone(300, 0.06, { vol: 0.2 }); tone(520, 0.08, { vol: 0.2, delay: 0.08 }); noise(0.05, { delay: 0.08, freq: 4000, vol: 0.2 }); },
    shoot:    function () { noise(0.25, { freq: 1800, vol: 0.6 }); tone(140, 0.2, { to: 50, vol: 0.3 }); },
    laser:    function () { tone(1600, 0.3, { to: 200, type: 'sawtooth', vol: 0.25 }); },
    potion:   function () { tone(400, 0.12, { type: 'sine', to: 800, vol: 0.3 }); tone(300, 0.2, { type: 'sine', to: 900, delay: 0.1, vol: 0.2 }); },
    freeze:   function () { [1200, 1500, 1800, 2200].forEach(function (f, i) { tone(f, 0.25, { type: 'triangle', delay: i * 0.05, vol: 0.15 }); }); },
    god:      function () { tone(110, 0.6, { type: 'sawtooth', to: 880, vol: 0.3 }); noise(0.5, { freq: 800, vol: 0.4, delay: 0.1 }); },
    block:    function () { tone(220, 0.12, { type: 'square', vol: 0.25 }); noise(0.1, { freq: 1200, vol: 0.3 }); },
    deflect:  function () { tone(1800, 0.2, { type: 'triangle', to: 2600, vol: 0.25 }); tone(2400, 0.15, { type: 'sine', delay: 0.05, vol: 0.2 }); },
    guard:    function () { tone(440, 0.08, { type: 'triangle', vol: 0.12 }); },
    hit:      function () { noise(0.3, { freq: 600, vol: 0.6 }); tone(90, 0.3, { to: 40, vol: 0.4 }); },
    alarm:    function () { tone(880, 0.15, { vol: 0.25 }); tone(660, 0.15, { vol: 0.25, delay: 0.17 }); tone(880, 0.15, { vol: 0.25, delay: 0.34 }); },
    go:       function () { tone(1320, 0.12, { vol: 0.3 }); },
    win:      function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.25, { type: 'triangle', delay: i * 0.12, vol: 0.3 }); }); },
    lose:     function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.3, { type: 'sawtooth', delay: i * 0.16, vol: 0.18 }); }); },
    buy:      function () { tone(988, 0.08, { vol: 0.2 }); tone(1319, 0.2, { vol: 0.2, delay: 0.08 }); },
    coins:    function () { for (var i = 0; i < 5; i++) tone(1200 + i * 150, 0.07, { type: 'triangle', delay: i * 0.06, vol: 0.18 }); },
    redeem:   function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.18, { type: 'triangle', delay: i * 0.08, vol: 0.25 }); }); },
    draw:     function () { tone(500, 0.2, { type: 'triangle', vol: 0.2 }); tone(500, 0.2, { type: 'triangle', delay: 0.22, vol: 0.2 }); }
  };

  // Spy-flavoured E-minor loop: bass + sparse arpeggio, scheduled in 16ths.
  var BASS = [82.4, 0, 82.4, 0, 98, 0, 82.4, 0, 87.3, 0, 82.4, 0, 123.5, 0, 116.5, 0];
  var ARP = [0, 329.6, 0, 392, 0, 493.9, 0, 0, 0, 523.3, 0, 493.9, 0, 392, 0, 370];
  function startMusic() {
    if (musicTimer || !ctx) return;
    musicTimer = setInterval(function () {
      if (!settings || settings.musicMuted || settings.music <= 0) { step++; return; }
      var i = step % 16;
      if (BASS[i]) tone(BASS[i], 0.22, { type: 'triangle', vol: 0.5, out: musicGain });
      if (ARP[i] && (step >> 4) % 2 === 1) tone(ARP[i], 0.12, { type: 'square', vol: 0.12, out: musicGain });
      step++;
    }, 150);
  }

  D.Audio = {
    init: function (soundSettings) {
      settings = soundSettings;
      var unlock = function () { ensure(); };
      ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
    },
    setSettings: function (s) { settings = s; apply(); },
    play: function (name) {
      if (!ensure() || !settings || settings.sfxMuted || settings.sfx <= 0) return;
      try { (SFX[name] || SFX.click)(); } catch (e) { /* audio errors never break gameplay */ }
    }
  };
})(globalThis.D07 = globalThis.D07 || {});
