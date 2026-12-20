/* Procedural audio (WebAudio): sound effects + a small music sequencer.
   Music and SFX have independent gain nodes (Settings sliders). */
PF.Audio = (function () {
  let ctx = null, master, musicGain, sfxGain, noiseBuf;
  let musicTimer = null, musicTrack = null, nextNoteTime = 0, step = 0;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    musicGain = ctx.createGain(); musicGain.connect(comp);
    sfxGain = ctx.createGain(); sfxGain.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    applyVolumes();
    if (pendingTrack) playMusic(pendingTrack);
  }
  function unlock() { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); }

  function applyVolumes() {
    if (!ctx) return;
    const s = PF.Save.data.settings;
    musicGain.gain.value = s.musicMuted ? 0 : s.music * 0.55;
    sfxGain.gain.value = s.sfxMuted ? 0 : s.sfx;
  }

  // ---------- primitives ----------
  function tone(freq, dur, opts = {}) {
    if (!ctx) return;
    const t = (opts.at || ctx.currentTime);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + dur);
    const v = opts.vol == null ? 0.3 : opts.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opts.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (opts.filter) {
      const f = ctx.createBiquadFilter(); f.type = opts.filter; f.frequency.value = opts.ff || 1200;
      o.connect(f); node = f;
    }
    node.connect(g); g.connect(opts.dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, opts = {}) {
    if (!ctx) return;
    const t = (opts.at || ctx.currentTime);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = opts.filter || 'lowpass';
    f.frequency.setValueAtTime(opts.ff || 1500, t);
    if (opts.fto) f.frequency.exponentialRampToValueAtTime(opts.fto, t + dur);
    f.Q.value = opts.q || 1;
    const g = ctx.createGain(); const v = opts.vol == null ? 0.3 : opts.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opts.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(opts.dest || sfxGain);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  // ---------- sound effects ----------
  const lastPlayed = {};
  const SFX = {
    swing() { noise(0.18, { filter: 'bandpass', ff: 700, fto: 2600, q: 1.2, vol: 0.22, attack: 0.03 }); },
    hit() { tone(140, 0.16, { to: 60, type: 'sine', vol: 0.5 }); noise(0.12, { ff: 2200, fto: 400, vol: 0.28 }); },
    heavyHit() { tone(110, 0.3, { to: 40, type: 'sine', vol: 0.6 }); noise(0.25, { ff: 1800, fto: 200, vol: 0.35 }); tone(70, 0.3, { type: 'triangle', vol: 0.3 }); },
    block() { tone(900, 0.12, { to: 600, type: 'square', vol: 0.12, filter: 'lowpass', ff: 3000 }); tone(1350, 0.2, { type: 'triangle', vol: 0.15 }); },
    hurt() { tone(320, 0.22, { to: 120, type: 'sawtooth', vol: 0.18, filter: 'lowpass', ff: 1200 }); noise(0.12, { ff: 900, vol: 0.2 }); },
    jump() { tone(300, 0.14, { to: 620, type: 'triangle', vol: 0.12 }); },
    land() { noise(0.08, { ff: 500, vol: 0.12 }); },
    coin() { tone(988, 0.08, { type: 'square', vol: 0.08 }); tone(1318, 0.18, { type: 'square', vol: 0.08, at: ctx && ctx.currentTime + 0.07 }); },
    ability() { tone(440, 0.3, { to: 880, type: 'triangle', vol: 0.2 }); noise(0.3, { filter: 'highpass', ff: 3000, vol: 0.1 }); },
    shockwave() { tone(90, 0.5, { to: 45, type: 'sawtooth', vol: 0.25, filter: 'lowpass', ff: 600 }); noise(0.4, { ff: 800, fto: 100, vol: 0.3 }); },
    zap() { noise(0.25, { filter: 'highpass', ff: 2500, vol: 0.25 }); tone(1600, 0.2, { to: 200, type: 'sawtooth', vol: 0.12 }); },
    freeze() { tone(2200, 0.4, { to: 1200, type: 'sine', vol: 0.15 }); noise(0.35, { filter: 'highpass', ff: 5000, vol: 0.15 }); },
    shield() { tone(520, 0.5, { to: 780, type: 'sine', vol: 0.2 }); tone(780, 0.5, { to: 1170, type: 'sine', vol: 0.12 }); },
    explosion() { noise(0.7, { ff: 1200, fto: 60, vol: 0.45 }); tone(80, 0.6, { to: 30, vol: 0.5 }); },
    telegraph() { tone(660, 0.1, { type: 'square', vol: 0.06, filter: 'lowpass', ff: 2000 }); },
    roar() { noise(0.9, { filter: 'bandpass', ff: 300, fto: 120, q: 2, vol: 0.4, attack: 0.1 }); tone(90, 0.9, { to: 55, type: 'sawtooth', vol: 0.18, filter: 'lowpass', ff: 400 }); },
    throw() { noise(0.15, { filter: 'bandpass', ff: 1200, fto: 500, vol: 0.15 }); },
    slam() { tone(60, 0.5, { to: 30, vol: 0.6 }); noise(0.45, { ff: 700, fto: 80, vol: 0.45 }); },
    lava() { noise(0.6, { ff: 400, fto: 150, q: 3, vol: 0.25 }); },
    teleport() { tone(200, 0.3, { to: 1600, type: 'sine', vol: 0.15 }); },
    magic() { tone(880, 0.4, { to: 1760, type: 'sine', vol: 0.12 }); tone(1320, 0.4, { to: 660, type: 'triangle', vol: 0.08 }); },
    click() { tone(720, 0.05, { type: 'square', vol: 0.05, filter: 'lowpass', ff: 2500 }); },
    purchase() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { type: 'square', vol: 0.07, at: ctx && ctx.currentTime + i * 0.07 })); },
    error() { tone(200, 0.2, { type: 'square', vol: 0.08 }); tone(150, 0.25, { type: 'square', vol: 0.08, at: ctx && ctx.currentTime + 0.12 }); },
    victory() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i === 6 ? 0.9 : 0.22, { type: 'triangle', vol: 0.18, at: ctx && ctx.currentTime + i * 0.13 })); },
    defeat() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.45, { type: 'triangle', vol: 0.18, at: ctx && ctx.currentTime + i * 0.28 })); },
    unlock() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.3, { type: 'sine', vol: 0.15, at: ctx && ctx.currentTime + i * 0.09 })); },
  };
  function play(name) {
    if (!ctx || !SFX[name]) return;
    const now = performance.now();
    if (lastPlayed[name] && now - lastPlayed[name] < 35) return; // avoid stacking
    lastPlayed[name] = now;
    try { SFX[name](); } catch (e) { /* ignore */ }
  }

  // ---------- music ----------
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const TRACKS = {
    menu: { bpm: 92, root: 57, prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], drums: 'soft', lead: 'triangle' },
    battle: { bpm: 138, root: 50, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-5, -1, 2, 5]], drums: 'drive', lead: 'square' },
    final: { bpm: 152, root: 49, prog: [[0, 3, 7, 10], [1, 5, 8, 12], [-2, 2, 5, 8], [-4, 0, 3, 7]], drums: 'drive', lead: 'sawtooth' },
    victory: { bpm: 110, root: 60, prog: [[0, 4, 7, 12], [5, 9, 12, 16], [7, 11, 14, 19], [0, 4, 7, 12]], drums: 'soft', lead: 'triangle' },
  };
  let pendingTrack = null;
  function playMusic(name) {
    pendingTrack = name;
    if (!ctx) return;
    if (musicTrack === name) return;
    stopMusic();
    musicTrack = name;
    step = 0; nextNoteTime = ctx.currentTime + 0.1;
    musicTimer = setInterval(schedule, 50);
  }
  function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; musicTrack = null; }
  function schedule() {
    const tr = TRACKS[musicTrack]; if (!tr) return;
    const sixteenth = 60 / tr.bpm / 4;
    while (nextNoteTime < ctx.currentTime + 0.15) {
      const bar = Math.floor(step / 16) % tr.prog.length;
      const s = step % 16;
      const chord = tr.prog[bar];
      const d = musicGain;
      // bass
      if (s % 4 === 0 || (tr.drums === 'drive' && s % 4 === 3 && s !== 15)) {
        tone(N(tr.root - 12 + chord[0]), sixteenth * 2.2, { type: 'sawtooth', vol: 0.16, filter: 'lowpass', ff: 520, at: nextNoteTime, dest: d });
      }
      // pad on bar start
      if (s === 0) chord.forEach((c) => tone(N(tr.root + c), sixteenth * 15, { type: 'triangle', vol: 0.035, attack: 0.3, at: nextNoteTime, dest: d }));
      // arpeggio
      if (s % 2 === 0) {
        const arp = chord[(s / 2) % 4] + (s >= 8 ? 12 : 0);
        tone(N(tr.root + 12 + arp), sixteenth * 1.4, { type: tr.lead, vol: 0.035, filter: 'lowpass', ff: 2600, at: nextNoteTime, dest: d });
      }
      // drums
      if (tr.drums === 'drive') {
        if (s % 4 === 0) tone(150, 0.18, { to: 45, vol: 0.35, at: nextNoteTime, dest: d });
        if (s === 4 || s === 12) noise(0.14, { filter: 'bandpass', ff: 1800, vol: 0.18, at: nextNoteTime, dest: d });
        if (s % 2 === 1) noise(0.04, { filter: 'highpass', ff: 7000, vol: 0.06, at: nextNoteTime, dest: d });
      } else {
        if (s === 0 || s === 10) tone(120, 0.2, { to: 50, vol: 0.2, at: nextNoteTime, dest: d });
        if (s % 4 === 2) noise(0.03, { filter: 'highpass', ff: 8000, vol: 0.04, at: nextNoteTime, dest: d });
      }
      nextNoteTime += sixteenth; step++;
    }
  }

  return { init, unlock, play, playMusic, stopMusic, applyVolumes, get ctx() { return ctx; } };
})();
