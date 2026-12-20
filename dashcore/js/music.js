/*
 * DASHCORE — original synthesized soundtrack (WebAudio, no audio files).
 * A look-ahead step sequencer plays one of several tracks. Tracks change on a
 * bar boundary so the music never cuts mid-beat, and every track is a seamless
 * 4-bar loop. Music only — the game has no sound effects.
 */
(function () {
  'use strict';

  const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    major: [0, 2, 4, 5, 7, 9, 11],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    harmonic: [0, 2, 3, 5, 7, 8, 11]
  };

  // Pattern strings are 16 steps (16th notes). Drums: 'x' hit, '.' rest.
  // Bass: 'x' root, 'o' octave, '5' fifth, '.' rest. Arp: chord tone 0-3, '.' rest.
  const TRACKS = [
    { name: 'Menu — Afterglow', bpm: 100, root: 45, scale: 'dorian', prog: [0, 5, 3, 4],
      kick: 'x.......x.......', snare: '................', hat: '....x.......x...',
      bass: 'x.......x...o...', arp: ['0..2..1..3..2...', '3..2..1..0..1...'],
      leadWave: 'triangle', bassWave: 'sine', leadOct: 24, pad: true, cutoff: 900, leadGain: 0.1 },
    { name: 'Neon Drift', bpm: 128, root: 45, scale: 'minor', prog: [0, 5, 2, 6],
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx',
      bass: 'x.xo..x.x.xo..5.', arp: ['0.1.2.3.2.1.0.1.', '0.2.1.3.0.2.1.3.'],
      leadWave: 'square', bassWave: 'sawtooth', leadOct: 24, pad: true, cutoff: 1400, leadGain: 0.07 },
    { name: 'Magenta Rush', bpm: 132, root: 50, scale: 'dorian', prog: [0, 3, 6, 4],
      kick: 'x...x...x...x..x', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx',
      bass: 'xx.ox.5.xx.o.x5.', arp: ['02130213', '3120'].map((s) => s.padEnd(16, s)),
      leadWave: 'sawtooth', bassWave: 'square', leadOct: 24, pad: false, cutoff: 1800, leadGain: 0.05 },
    { name: 'Emerald Pulse', bpm: 136, root: 43, scale: 'phrygian', prog: [0, 1, 0, 6],
      kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: '.x.x.x.x.x.x.x.x',
      bass: 'x..x..x.o..x..5.', arp: ['0..1..2.3..2..1.', '3..2..1.0..1..2.'],
      leadWave: 'square', bassWave: 'sawtooth', leadOct: 24, pad: true, cutoff: 1100, leadGain: 0.07 },
    { name: 'Solar Flare', bpm: 140, root: 48, scale: 'harmonic', prog: [0, 5, 3, 4],
      kick: 'x...x...x...x...', snare: '....x..x....x...', hat: 'xxxxxxxxxxxxxxxx',
      bass: 'x.ox.ox.x.ox.o5o', arp: ['0123321001233210', '3210012332100123'],
      leadWave: 'sawtooth', bassWave: 'sawtooth', leadOct: 24, pad: false, cutoff: 2200, leadGain: 0.045 },
    { name: 'Deep Cyber', bpm: 144, root: 46, scale: 'minor', prog: [0, 6, 5, 6],
      kick: 'x.....x.x.......', snare: '....x.......x...', hat: '..xx..xx..xx..xx',
      bass: 'x.x.x.x.o.o.5.5.', arp: ['0.2.0.3.0.2.0.1.', '3.2.3.1.3.2.3.0.'],
      leadWave: 'square', bassWave: 'square', leadOct: 24, pad: true, cutoff: 1600, leadGain: 0.06 },
    { name: 'Void Crown', bpm: 150, root: 44, scale: 'lydian', prog: [0, 1, 4, 3],
      kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx',
      bass: 'xoxoxoxo5o5oxoxo', arp: ['0213021302130213', '1320132013201320'],
      leadWave: 'triangle', bassWave: 'sawtooth', leadOct: 36, pad: true, cutoff: 2000, leadGain: 0.09 }
  ];

  let ctx = null, out = null, musicGain = null, delayIn = null, noise = null;
  let volume = 0.7, muted = false;
  let current = 0, pending = -1, step = 0, nextTime = 0, timer = null, started = false;
  let paused = false;
  const beats = [];

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.connect(comp);
    out = ctx.createGain(); out.gain.value = 0.8;
    out.connect(musicGain);

    // ping-pong-ish echo for the lead
    delayIn = ctx.createGain(); delayIn.gain.value = 0.28;
    const d = ctx.createDelay(1); d.delayTime.value = 0.3;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
    delayIn.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out);

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = noise.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;

    applyVolume();
    return true;
  }

  function applyVolume() {
    if (!musicGain) return;
    const v = muted ? 0 : volume * volume; // perceptual curve
    musicGain.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  }

  // ---------- voices ----------
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(155, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    env(g, t, 0.9, 0.002, 0.32);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.4);
  }

  function noiseHit(t, type, freq, peak, decay) {
    const s = ctx.createBufferSource(); s.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    env(g, t, peak, 0.001, decay);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.05);
  }

  function snare(t) {
    noiseHit(t, 'bandpass', 1900, 0.35, 0.16);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    env(g, t, 0.25, 0.001, 0.09);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15);
  }

  function hat(t, accent) { noiseHit(t, 'highpass', 7500, accent ? 0.12 : 0.07, 0.035); }

  function bass(t, midi, dur, tr) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = tr.bassWave; o.frequency.value = mtof(midi);
    f.type = 'lowpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(tr.cutoff * 0.35, t);
    f.frequency.exponentialRampToValueAtTime(tr.cutoff, t + 0.02);
    f.frequency.exponentialRampToValueAtTime(tr.cutoff * 0.25, t + dur);
    env(g, t, 0.32, 0.005, dur);
    o.connect(f); f.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function lead(t, midi, dur, tr) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = tr.leadWave; o.frequency.value = mtof(midi);
    f.type = 'lowpass'; f.frequency.value = tr.cutoff * 2.2;
    env(g, t, tr.leadGain, 0.004, dur);
    o.connect(f); f.connect(g); g.connect(out); g.connect(delayIn);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function pad(t, notes, dur, tr) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tr.cutoff * 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(out);
    notes.forEach((n) => {
      [-7, 7].forEach((det) => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.value = mtof(n); o.detune.value = det;
        o.connect(f); o.start(t); o.stop(t + dur + 0.05);
      });
    });
  }

  function chordNotes(tr, degree) {
    const sc = SCALES[tr.scale];
    const note = (i) => tr.root + sc[i % 7] + 12 * Math.floor(i / 7);
    return [note(degree), note(degree + 2), note(degree + 4), note(degree) + 12];
  }

  function playStep(t) {
    const tr = TRACKS[current];
    const s16 = step % 16, bar = Math.floor(step / 16) % 4;
    const sp = 60 / tr.bpm / 4;
    const chord = chordNotes(tr, tr.prog[bar]);

    if (s16 % 4 === 0) { beats.push(t); if (beats.length > 16) beats.shift(); }
    if (tr.kick[s16] === 'x') kick(t);
    if (tr.snare[s16] === 'x') snare(t);
    if (tr.hat[s16] === 'x') hat(t, s16 % 4 === 2);

    const b = tr.bass[s16];
    if (b !== '.') {
      const root = chord[0] - 12;
      const m = b === 'o' ? root + 12 : b === '5' ? root + 7 : root;
      bass(t, m, sp * 1.6, tr);
    }
    const a = tr.arp[bar % 2][s16];
    if (a && a !== '.') lead(t, chord[Number(a)] + tr.leadOct - 12, sp * 1.4, tr);
    if (tr.pad && s16 === 0) pad(t, chord.slice(0, 3), sp * 16, tr);
  }

  function scheduler() {
    if (!ctx || paused) return;
    // If the tab was throttled, skip ahead instead of bursting notes.
    if (nextTime < ctx.currentTime - 0.2) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.12) {
      if (step % 16 === 0 && pending >= 0) { current = pending; pending = -1; step = 0; }
      playStep(nextTime);
      nextTime += 60 / TRACKS[current].bpm / 4;
      step = (step + 1) % 64;
    }
  }

  const Music = {
    TRACKS,
    /** Must be called from a user gesture at least once (browser autoplay rules). */
    unlock() {
      if (!init()) return;
      if (ctx.state === 'suspended' && !paused) ctx.resume();
      if (!started) {
        started = true;
        nextTime = ctx.currentTime + 0.08;
        timer = setInterval(scheduler, 25);
      }
    },
    /** Switch track. immediate=true restarts the loop now (used on restart). */
    play(index, immediate) {
      index = Math.max(0, Math.min(TRACKS.length - 1, index));
      if (!ctx) { current = index; return; }
      if (immediate) {
        current = index; pending = -1; step = 0;
      } else if (index !== current) {
        pending = index;
      } else {
        pending = -1;
      }
    },
    pause() { paused = true; if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() {
      paused = false;
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setVolume(v) { volume = Math.min(1, Math.max(0, v)); applyVolume(); },
    setMuted(m) { muted = !!m; applyVolume(); },
    /** 0..1 pulse that peaks on every beat — used for visual effects. */
    pulse() {
      if (!ctx || paused || muted || volume === 0) return 0;
      const now = ctx.currentTime;
      let last = -1;
      for (let i = beats.length - 1; i >= 0; i--) if (beats[i] <= now) { last = beats[i]; break; }
      return last < 0 ? 0 : Math.exp(-(now - last) * 7);
    },
    get currentName() { return TRACKS[current].name; }
  };

  window.DCMusic = Music;
})();
