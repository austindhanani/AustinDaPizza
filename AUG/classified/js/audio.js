'use strict';
// All audio is synthesized with WebAudio: no external files. Music and SFX
// go through separate gain buses so they can be adjusted/muted independently.
CL.Audio = (function () {
  const U = CL.U;
  let ctx = null, master, musicBus, sfxBus, noiseBuf;
  const S = { music: 0.55, sfx: 0.8, musicMuted: false, sfxMuted: false, allMuted: false };
  let track = null, step = 0, nextTime = 0;
  let listener = { x: 0, y: 0 };
  const lastPlayed = {};

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
    musicBus = ctx.createGain(); musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    apply();
    setInterval(schedule, 40);
  }
  function unlock() {
    init();
    if (ctx && ctx.state === 'suspended' && !S.allMuted) ctx.resume();
  }
  function apply() {
    if (!ctx) return;
    const t = ctx.currentTime;
    // Mute All: silence the master output and stop the audio engine entirely.
    master.gain.setValueAtTime(S.allMuted ? 0 : 0.9, t);
    if (S.allMuted) { if (ctx.state === 'running') ctx.suspend(); }
    else if (ctx.state === 'suspended') ctx.resume();
    musicBus.gain.setTargetAtTime(S.musicMuted ? 0 : S.music * 0.55, t, 0.04);
    sfxBus.gain.setTargetAtTime(S.sfxMuted ? 0 : S.sfx, t, 0.02);
  }
  function setSettings(s) {
    S.music = s.music; S.sfx = s.sfx; S.musicMuted = s.musicMuted; S.sfxMuted = s.sfxMuted; S.allMuted = !!s.allMuted;
    apply();
  }
  function setListener(x, y) { listener.x = x; listener.y = y; }

  // ---------- synthesis primitives ----------
  function tone(t, freq, dur, vol, dest, o = {}) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const a = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    if (o.sustain) g.gain.setValueAtTime(vol, t + Math.max(a, dur - (o.release || 0.1)));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter; f.frequency.value = o.ff || 1200; f.Q.value = o.q || 0.8;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise(t, dur, vol, dest, o = {}) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 2000, t);
    if (o.slide) f.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    f.Q.value = o.q || 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  // ---------- music ----------
  const TRACKS = {
    menu: {
      bpm: 96,
      chords: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]],
      bass: [38, 38, 41, 38, 38, 45, 41, 38],
      play(s, bar, t, sd) {
        const ch = this.chords[bar];
        if (s % 16 === 0) for (const n of ch) tone(t, midi(n), sd * 15, 0.06, musicBus, { type: 'sawtooth', filter: 'lowpass', ff: 900, attack: 0.25, sustain: true, release: 0.4, detune: (Math.random() - 0.5) * 14 });
        if (s % 2 === 0) tone(t, midi(this.bass[(s / 2) % 8] + (ch[0] - 50) - 12), sd * 1.6, 0.16, musicBus, { type: 'sawtooth', filter: 'lowpass', ff: 420 });
        if (s % 8 === 0 || s % 16 === 10) kick(t, 0.5);
        if (s % 8 === 4) snare(t, 0.22);
        if (bar === 3 && s >= 12) snare(t, 0.08 + (s - 12) * 0.03);
        if (s % 2 === 1) noise(t, 0.03, 0.03, musicBus, { type: 'highpass', freq: 7000 });
        if ((bar === 1 || bar === 3) && [0, 3, 6, 8].includes(s)) tone(t, midi(ch[2] + 12 + (s === 8 ? 2 : 0)), sd * 2.6, 0.05, musicBus, { type: 'square', filter: 'lowpass', ff: 1800 });
      },
    },
    game: {
      bpm: 84,
      chords: [[38, 45, 50], [37, 44, 49], [34, 41, 46], [36, 43, 48]],
      play(s, bar, t, sd) {
        const ch = this.chords[bar];
        if (s % 4 === 0) tone(t, midi(ch[0] - 12), sd * 3, 0.2, musicBus, { type: 'triangle' });
        if (s === 0 || s === 3) kick(t, 0.32);
        if (s % 2 === 0) noise(t, 0.025, 0.02, musicBus, { type: 'highpass', freq: 8000 });
        if (s === 0 && bar % 2 === 0) for (const n of ch) tone(t, midi(n + 12), sd * 30, 0.035, musicBus, { type: 'sawtooth', filter: 'lowpass', ff: 600, attack: 0.8, sustain: true, release: 1 });
        if (s === 10 && bar === 3) tone(t, midi(ch[2] + 24), sd * 6, 0.05, musicBus, { type: 'sine' });
      },
    },
    meeting: {
      bpm: 120,
      play(s, bar, t, sd) {
        if (s % 4 === 0) tone(t, 1800, 0.03, 0.05, musicBus, { type: 'square' });
        if (s % 2 === 0) tone(t, midi([38, 38, 41, 40][bar] - 12 + (s % 8 === 6 ? 7 : 0)), sd * 1.5, 0.15, musicBus, { type: 'sawtooth', filter: 'lowpass', ff: 500 });
        if (s % 8 === 0) kick(t, 0.35);
        if (s === 0) tone(t, midi(62 + bar), sd * 14, 0.03, musicBus, { type: 'sawtooth', filter: 'lowpass', ff: 1200, attack: 0.3, sustain: true });
      },
    },
  };
  function kick(t, v) { tone(t, 140, 0.25, v, musicBus, { slide: 40 }); }
  function snare(t, v) { noise(t, 0.16, v, musicBus, { type: 'bandpass', freq: 1800, q: 0.6 }); tone(t, 220, 0.08, v * 0.4, musicBus, { type: 'triangle' }); }

  function setTrack(name) {
    if (track === name) return;
    track = name;
    step = 0;
    if (ctx) nextTime = ctx.currentTime + 0.08;
  }
  function schedule() {
    if (!ctx || !track || ctx.state !== 'running' || S.allMuted) return;
    const tr = TRACKS[track];
    const sd = 60 / tr.bpm / 4;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.2) {
      tr.play(step % 16, Math.floor(step / 16) % 4, nextTime, sd);
      nextTime += sd;
      step++;
    }
  }

  // ---------- sound effects ----------
  function play(name, o = {}) {
    if (!ctx || ctx.state !== 'running' || S.allMuted) return;
    let vol = o.vol == null ? 1 : o.vol;
    if (o.x != null) {
      const d = Math.hypot(o.x - listener.x, (o.y - listener.y) * 1.6);
      vol *= U.clamp(1.15 - d / 1300, 0, 1);
      if (vol < 0.03) return;
    }
    // Avoid stacking identical sounds in the same instant (e.g. many doors).
    const now = ctx.currentTime;
    if (lastPlayed[name] && now - lastPlayed[name] < 0.03) return;
    lastPlayed[name] = now;
    const t = now + 0.005, d = sfxBus;
    switch (name) {
      case 'gun':
        noise(t, 0.28, 0.55 * vol, d, { freq: 3200, slide: 260 });
        tone(t, 170, 0.14, 0.45 * vol, d, { type: 'square', slide: 45 });
        break;
      case 'medic':
        noise(t, 0.3, 0.4 * vol, d, { type: 'bandpass', freq: 3400, slide: 700, q: 0.8 });
        tone(t, 1300, 0.22, 0.22 * vol, d, { type: 'sine', slide: 260 });
        tone(t, 140, 0.2, 0.3 * vol, d, { slide: 60 });
        break;
      case 'sheriff':
        noise(t, 0.22, 0.45 * vol, d, { type: 'bandpass', freq: 2600, slide: 500, q: 0.9 });
        tone(t, 900, 0.12, 0.25 * vol, d, { type: 'triangle', slide: 180 });
        tone(t, 120, 0.18, 0.35 * vol, d, { slide: 50 });
        break;
      case 'knife':
        noise(t, 0.2, 0.35 * vol, d, { type: 'bandpass', freq: 700, slide: 5200, q: 2 });
        break;
      case 'empty':
        tone(t, 1400, 0.03, 0.2 * vol, d, { type: 'square' });
        break;
      case 'reload':
        noise(t, 0.05, 0.3 * vol, d, { type: 'highpass', freq: 2500 });
        tone(t + 0.02, 600, 0.05, 0.15 * vol, d, { type: 'square' });
        noise(t + 0.35, 0.06, 0.25 * vol, d, { type: 'bandpass', freq: 1500 });
        break;
      case 'reloadDone':
        noise(t, 0.05, 0.35 * vol, d, { type: 'highpass', freq: 2000 });
        tone(t + 0.07, 900, 0.05, 0.2 * vol, d, { type: 'square' });
        noise(t + 0.12, 0.08, 0.3 * vol, d, { type: 'bandpass', freq: 3200 });
        break;
      case 'equip':
        tone(t, 700, 0.04, 0.15 * vol, d, { type: 'square' });
        noise(t + 0.03, 0.05, 0.18 * vol, d, { type: 'highpass', freq: 3000 });
        break;
      case 'disguise':
        noise(t, 0.35, 0.25 * vol, d, { type: 'bandpass', freq: 3000, slide: 400, q: 1.5 });
        tone(t, 880, 0.3, 0.08 * vol, d, { type: 'triangle', slide: 330 });
        break;
      case 'poof':
        noise(t, 0.45, 0.5 * vol, d, { freq: 1600, slide: 160 });
        tone(t, 620, 0.32, 0.25 * vol, d, { type: 'triangle', slide: 110 });
        tone(t + 0.1, 1568, 0.12, 0.08 * vol, d, { type: 'sine' });
        tone(t + 0.16, 2093, 0.12, 0.06 * vol, d, { type: 'sine' });
        break;
      case 'revive':
        [72, 76, 79, 84, 88].forEach((n, i) => tone(t + i * 0.07, midi(n), 0.35, 0.16 * vol, d, { type: 'triangle' }));
        noise(t, 0.8, 0.08 * vol, d, { type: 'highpass', freq: 6000, attack: 0.2 });
        break;
      case 'alarm':
        for (let i = 0; i < 3; i++) {
          tone(t + i * 0.42, 620, 0.21, 0.22 * vol, d, { type: 'square', slide: 940, filter: 'lowpass', ff: 2400 });
          tone(t + i * 0.42 + 0.21, 940, 0.21, 0.22 * vol, d, { type: 'square', slide: 620, filter: 'lowpass', ff: 2400 });
        }
        break;
      case 'meeting':
        [50, 57, 62].forEach(n => tone(t, midi(n), 1.1, 0.14 * vol, d, { type: 'sawtooth', filter: 'lowpass', ff: 1600, sustain: true, release: 0.5 }));
        noise(t, 0.6, 0.3 * vol, d, { freq: 400 });
        break;
      case 'vote':
        tone(t, 520, 0.06, 0.2 * vol, d, { type: 'square' });
        tone(t + 0.06, 780, 0.08, 0.18 * vol, d, { type: 'square' });
        break;
      case 'voteResult':
        tone(t, 110, 0.6, 0.4 * vol, d, { slide: 55 });
        noise(t, 0.4, 0.3 * vol, d, { freq: 900, slide: 120 });
        break;
      case 'buy':
        tone(t, 988, 0.08, 0.2 * vol, d, { type: 'square' });
        tone(t + 0.08, 1319, 0.3, 0.2 * vol, d, { type: 'square' });
        tone(t + 0.08, 2637, 0.25, 0.05 * vol, d, { type: 'sine' });
        break;
      case 'deny':
        tone(t, 160, 0.18, 0.25 * vol, d, { type: 'sawtooth', filter: 'lowpass', ff: 700 });
        tone(t + 0.12, 120, 0.22, 0.25 * vol, d, { type: 'sawtooth', filter: 'lowpass', ff: 700 });
        break;
      case 'click':
        tone(t, 660, 0.05, 0.12 * vol, d, { type: 'triangle' });
        break;
      case 'hover':
        tone(t, 1200, 0.025, 0.03 * vol, d, { type: 'sine' });
        break;
      case 'door':
        noise(t, 0.22, 0.08 * vol, d, { freq: 700, slide: 250, attack: 0.04 });
        break;
      case 'warn':
        tone(t, 1250, 0.08, 0.14 * vol, d, { type: 'square', filter: 'lowpass', ff: 3000 });
        break;
      case 'intro':
        noise(t, 1.4, 0.25 * vol, d, { type: 'bandpass', freq: 200, slide: 2400, attack: 0.6, q: 1.2 });
        tone(t + 1.2, 55, 1.2, 0.5 * vol, d, { slide: 35 });
        noise(t + 1.2, 0.8, 0.3 * vol, d, { freq: 500, slide: 80 });
        break;
      case 'reveal':
        tone(t, 65, 1.4, 0.5 * vol, d, { slide: 40 });
        noise(t, 0.9, 0.35 * vol, d, { freq: 1200, slide: 100 });
        [62, 69, 74].forEach(n => tone(t + 0.05, midi(n), 1.6, 0.08 * vol, d, { type: 'sawtooth', filter: 'lowpass', ff: 1400, sustain: true, release: 0.8 }));
        break;
      case 'victory':
        [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((c, i) =>
          c.forEach(n => tone(t + i * 0.22, midi(n), i === 3 ? 1.4 : 0.24, 0.1 * vol, d, { type: 'sawtooth', filter: 'lowpass', ff: 2600, sustain: true, release: 0.3 })));
        noise(t + 0.66, 1.0, 0.18 * vol, d, { type: 'highpass', freq: 5000 });
        tone(t + 0.66, 65, 0.9, 0.4 * vol, d, { slide: 40 });
        break;
      case 'defeat':
        [[57, 60, 64], [55, 58, 62], [53, 56, 60], [50, 53, 57]].forEach((c, i) =>
          c.forEach(n => tone(t + i * 0.3, midi(n), i === 3 ? 1.5 : 0.32, 0.09 * vol, d, { type: 'sawtooth', filter: 'lowpass', ff: 1200, sustain: true, release: 0.3 })));
        break;
      case 'boom':
        noise(t, 1.2, 0.8 * vol, d, { freq: 1800, slide: 60 });
        tone(t, 90, 0.9, 0.7 * vol, d, { slide: 30 });
        noise(t + 0.05, 0.5, 0.4 * vol, d, { type: 'bandpass', freq: 600, slide: 120 });
        break;
      case 'hit':
        noise(t, 0.08, 0.25 * vol, d, { type: 'highpass', freq: 1800 });
        break;
    }
  }

  return { init, unlock, setSettings, setTrack, play, setListener, get ctx() { return ctx; } };
})();
