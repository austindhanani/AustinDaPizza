// Procedural music and sound effects using the Web Audio API (no asset files).
(function () {
  'use strict';

  const A = BGS.Audio = {};
  let ctx = null, musicGain = null, sfxGain = null, master = null;
  let musicVol = 0.4, sfxVol = 0.7;
  let nextNoteTime = 0, step = 0, schedTimer = null;

  // Chill four-chord loop (frequencies of chord tones), 16 steps per chord.
  const CHORDS = [
    [220.0, 261.63, 329.63, 392.0],   // Am7
    [174.61, 220.0, 261.63, 329.63],  // Fmaj7
    [196.0, 246.94, 293.66, 392.0],   // G
    [164.81, 207.65, 246.94, 329.63]  // E
  ];
  const BPM = 92;
  const STEP = 60 / BPM / 4;

  A.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain.connect(master);
    sfxGain.connect(master);
    applyVolumes();
    nextNoteTime = ctx.currentTime + 0.1;
    schedTimer = setInterval(schedule, 50);
  };

  function applyVolumes() {
    if (!ctx) return;
    musicGain.gain.setTargetAtTime(musicVol * 0.22, ctx.currentTime, 0.05);
    sfxGain.gain.setTargetAtTime(sfxVol * 0.5, ctx.currentTime, 0.02);
  }

  A.setVolumes = function (music, sfx) {
    musicVol = music; sfxVol = sfx;
    applyVolumes();
  };

  function env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function tone(dest, type, freq, t, a, d, peak, filterFreq) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    let node = o;
    if (filterFreq) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filterFreq;
      o.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(dest);
    env(g, t, a, d, peak);
    o.start(t);
    o.stop(t + a + d + 0.05);
    return o;
  }

  function schedule() {
    if (!ctx || musicVol <= 0.001) {
      if (ctx) nextNoteTime = ctx.currentTime + 0.1;
      return;
    }
    while (nextNoteTime < ctx.currentTime + 0.2) {
      playStep(step, nextNoteTime);
      nextNoteTime += STEP;
      step = (step + 1) % 64;
    }
  }

  function playStep(s, t) {
    const chord = CHORDS[Math.floor(s / 16)];
    const local = s % 16;
    if (local === 0) {
      // Soft pad
      chord.forEach(function (f) { tone(musicGain, 'sawtooth', f / 2, t, 0.4, STEP * 15, 0.035, 900); });
      tone(musicGain, 'sine', chord[0] / 4, t, 0.02, STEP * 7, 0.25);
    }
    if (local === 8) tone(musicGain, 'sine', chord[0] / 4, t, 0.02, STEP * 7, 0.2);
    // Arpeggio pluck
    const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
    if (local % 2 === 0) {
      const f = chord[pattern[(local / 2) % 8]] * (local % 8 === 6 ? 2 : 1);
      tone(musicGain, 'triangle', f, t, 0.005, 0.32, 0.09);
    }
    // Light hi-hat
    if (local % 4 === 2) noise(musicGain, t, 0.04, 0.03, 7000);
  }

  function noise(dest, t, dur, peak, hp) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = ctx.createGain();
    src.connect(f); f.connect(g); g.connect(dest);
    env(g, t, 0.002, dur, peak);
    src.start(t);
  }

  const SFX = {
    click: function (t) { tone(sfxGain, 'sine', 880, t, 0.003, 0.06, 0.25); },
    buy: function (t) {
      tone(sfxGain, 'square', 988, t, 0.004, 0.08, 0.18, 4000);
      tone(sfxGain, 'square', 1319, t + 0.07, 0.004, 0.22, 0.18, 4000);
    },
    place: function (t) {
      tone(sfxGain, 'sine', 160, t, 0.004, 0.18, 0.6);
      noise(sfxGain, t, 0.05, 0.2, 2000);
    },
    pickup: function (t) { tone(sfxGain, 'triangle', 520, t, 0.004, 0.1, 0.3); tone(sfxGain, 'triangle', 780, t + 0.05, 0.004, 0.1, 0.25); },
    remove: function (t) { tone(sfxGain, 'triangle', 600, t, 0.004, 0.1, 0.3); tone(sfxGain, 'triangle', 400, t + 0.06, 0.004, 0.14, 0.3); },
    error: function (t) { tone(sfxGain, 'sawtooth', 140, t, 0.004, 0.18, 0.25, 800); },
    upgrade: function (t) {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
        tone(sfxGain, 'triangle', f, t + i * 0.06, 0.004, 0.3, 0.22);
      });
    },
    level: function (t) {
      [392, 523.25, 659.25, 783.99].forEach(function (f, i) {
        tone(sfxGain, 'square', f, t + i * 0.09, 0.004, 0.25, 0.14, 3000);
      });
      tone(sfxGain, 'square', 1046.5, t + 0.36, 0.004, 0.6, 0.16, 3000);
    }
  };

  A.play = function (name) {
    if (!ctx || sfxVol <= 0.001 || !SFX[name]) return;
    SFX[name](ctx.currentTime + 0.01);
  };
})();
