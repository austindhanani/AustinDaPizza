// Procedural pop / EDM music engine + sound effects (Web Audio, no files).
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Melodies: step(0-15) -> midi, per bar (4 bars).
const HOOK_A = [
  { 0: 76, 2: 76, 4: 74, 6: 72, 8: 74, 10: 72, 12: 69 },
  { 0: 72, 2: 72, 4: 69, 6: 72, 8: 77, 10: 76, 12: 72 },
  { 0: 76, 2: 76, 4: 79, 6: 76, 8: 74, 10: 72, 12: 74 },
  { 0: 74, 3: 71, 6: 74, 8: 76, 10: 74, 14: 71 },
];
const HOOK_B = [
  { 0: 72, 3: 74, 6: 76, 8: 79, 11: 76, 14: 74 },
  { 0: 74, 3: 76, 6: 74, 8: 71, 12: 67 },
  { 0: 76, 3: 77, 6: 76, 8: 72, 11: 74, 14: 76 },
  { 0: 77, 3: 76, 6: 74, 8: 72, 10: 74, 12: 72 },
];

export const TRACKS = [
  { name: 'Neon Nights', artist: 'DJ VOLT', bpm: 124, tr: 0, prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], bass: [45, 41, 36, 43], hook: HOOK_A, bassStyle: 'offbeat', lead: 'square' },
  { name: 'Galaxy Pop', artist: 'DJ VOLT', bpm: 128, tr: 0, prog: [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]], bass: [36, 43, 45, 41], hook: HOOK_B, bassStyle: 'roll', lead: 'saw' },
  { name: 'Turbo Hype', artist: 'DJ VOLT ft. AUG', bpm: 132, tr: 2, prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], bass: [45, 41, 36, 43], hook: HOOK_A, bassStyle: 'roll', lead: 'saw' },
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.track = 0;
    this.step = 0;
    this.musicVol = 0.8;
    this.muted = false;
    this.beatListeners = [];
    this.forceDrop = 0;
  }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.musicOut = ctx.createGain(); this.musicOut.gain.value = 0.6; this.musicOut.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.7; this.sfx.connect(this.master);
    this.drums = ctx.createGain(); this.drums.connect(this.musicOut);
    this.duck = ctx.createGain(); this.duck.connect(this.musicOut); // sidechained synths
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 18000; this.filter.connect(this.duck);
    // Reverb
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(2.2); const vg = ctx.createGain(); vg.gain.value = 0.35; this.verb.connect(vg); vg.connect(this.musicOut);
    // Delay
    this.delay = ctx.createDelay(1); const fb = ctx.createGain(); fb.gain.value = 0.35; this.delay.connect(fb); fb.connect(this.delay);
    const dg = ctx.createGain(); dg.gain.value = 0.3; this.delay.connect(dg); dg.connect(this.filter);
    this.noiseBuf = this.makeNoise();
    this.setTrack(0);
    this.nextTime = ctx.currentTime + 0.1;
    this.timeline = [];
    this.timer = setInterval(() => this.schedule(), 25);
  }

  impulse(sec) {
    const ctx = this.ctx, len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    return b;
  }
  makeNoise() {
    const ctx = this.ctx, b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  setTrack(i) {
    this.track = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    this.T = TRACKS[this.track];
    if (this.ctx) this.delay.delayTime.value = (60 / this.T.bpm) * 0.75;
    this.step = 0;
    this.barOffset = 0;
  }

  get spb() { return 60 / this.T.bpm; }

  // Returns arrangement section for bar index.
  section(bar) {
    const b = bar % 32;
    if (this.forceDrop > 0) return 'drop';
    if (b < 8) return 'groove';
    if (b < 16) return 'hook';
    if (b < 20) return 'break';
    return 'drop';
  }

  triggerDrop() {
    // Jump to the riser bar right before the drop.
    const bar = Math.floor(this.step / 16), base = Math.floor(bar / 32) * 32;
    this.step = (bar % 32 < 19 ? base + 19 : base + 51) * 16;
  }

  schedule() {
    if (!this.ctx) return;
    const ahead = this.ctx.currentTime + 0.12;
    while (this.nextTime < ahead) {
      this.playStep(this.step, this.nextTime);
      this.timeline.push({ t: this.nextTime, step: this.step, sec: this.section(Math.floor(this.step / 16)), bpm: this.T.bpm });
      if (this.timeline.length > 64) this.timeline.shift();
      this.nextTime += this.spb / 4;
      this.step++;
    }
  }

  // Info about the currently audible step (for visuals).
  now() {
    if (!this.ctx || !this.timeline.length) return { beat: performance.now() / 1000 * 2.07, pulse: 0, sec: 'groove', step: 0 };
    const t = this.ctx.currentTime;
    let cur = this.timeline[0];
    for (const e of this.timeline) { if (e.t <= t) cur = e; else break; }
    const stepDur = 60 / cur.bpm / 4;
    const frac = Math.min(1, (t - cur.t) / stepDur);
    const beat = cur.step / 4 + frac / 4;
    const inBeat = (cur.step % 4 + frac) / 4;
    return { beat, pulse: Math.pow(1 - inBeat, 3), sec: cur.sec, step: cur.step, bar: Math.floor(cur.step / 16) };
  }

  playStep(step, t) {
    const T = this.T, bar = Math.floor(step / 16), s = step % 16, ci = bar % 4, sec = this.section(bar);
    const spb = this.spb, tr = T.tr;
    const chord = T.prog[ci].map((n) => n + tr);
    const full = sec === 'drop';
    if (sec !== 'break') {
      if (s % 4 === 0) { this.kick(t); this.sidechain(t); }
      if (s % 4 === 2) this.hat(t, 0.16, true);
      if (full || sec === 'hook') { if (s % 2 === 1) this.hat(t, 0.06); }
      if (s === 4 || s === 12) this.clap(t);
      // bass
      if (T.bassStyle === 'offbeat') { if (s % 4 === 2) this.bass(T.bass[ci] + tr, t, spb * 0.45); }
      else if (s % 2 === 0 || full) { if (s % 4 !== 0) this.bass(T.bass[ci] + tr + (s % 8 === 6 ? 12 : 0), t, spb * 0.2); }
      // chords: stabs
      if (full) { if ([0, 3, 6, 10, 12].includes(s)) this.supersaw(chord.map((n) => n + 12), t, spb * 0.4, 0.05); }
      else if (s === 0) this.supersaw(chord, t, spb * 3.8, 0.035, true);
      // arp
      if (sec === 'hook' || full) { const n = chord[s % 3] + 24 + (s % 6 >= 3 ? 12 : 0); this.pluck(n, t, spb * 0.2, 0.035); }
      // lead hook
      if (full || (sec === 'hook' && bar % 8 >= 4)) { const n = T.hook[ci][s]; if (n) this.lead(n + tr + (full ? 0 : 0), t, spb * 0.45, full ? 0.07 : 0.055); }
    } else {
      // breakdown: pads + riser + snare roll in last bar
      if (s === 0) this.supersaw(chord.map((n) => n + 12), t, spb * 3.9, 0.04, true);
      const b = bar % 32;
      if (s % 2 === 0) this.pluck(chord[(s / 2) % 3] + 24, t, spb * 0.3, 0.02);
      if (b === 19 || this.forceDrop) {
        if (s === 0) this.riser(t, spb * 4);
        const rate = s < 8 ? 2 : 1;
        if (s % rate === 0) this.clap(t, 0.25 + s * 0.03);
      }
    }
    if (bar % 32 === 20 && s === 0) { this.crash(t); this.airhorn(t, 0.5); }
  }

  sidechain(t) {
    const g = this.duck.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(0.25, t); g.linearRampToValueAtTime(1, t + this.spb * 0.45);
  }
  env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(1.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.42);
  }
  noise(t, dur, type, freq, vol, dest, q = 1) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    return g;
  }
  hat(t, vol = 0.1, open = false) { this.noise(t, open ? 0.12 : 0.04, 'highpass', 8000, vol, this.drums); }
  clap(t, vol = 0.35) { const g = this.noise(t, 0.18, 'bandpass', 1500, vol, this.drums, 0.8); g.connect(this.verb); }
  crash(t) { const g = this.noise(t, 1.6, 'highpass', 5000, 0.25, this.drums); g.connect(this.verb); }
  riser(t, dur) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(9000, t + dur);
    g.gain.setValueAtTime(0.01, t); g.gain.linearRampToValueAtTime(0.22, t + dur);
    g.gain.linearRampToValueAtTime(0.0, t + dur + 0.05);
    s.connect(f); f.connect(g); g.connect(this.musicOut); s.start(t); s.stop(t + dur + 0.1);
  }
  bass(m, t, dur) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = mtof(m); o2.frequency.value = mtof(m - 12);
    f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(220, t + dur);
    this.env(g, t, 0.005, 0.22, dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.filter);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  supersaw(notes, t, dur, vol, pad = false) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = pad ? 2200 : 3800; f.Q.value = 1;
    if (pad) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    else this.env(g, t, 0.005, vol, dur);
    f.connect(g); g.connect(this.filter); g.connect(this.verb);
    for (const n of notes) for (const d of [-12, 0, 11]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = d;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  pluck(m, t, dur, vol) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'square'; o.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(400, t + dur);
    this.env(g, t, 0.003, vol, dur);
    o.connect(f); f.connect(g); g.connect(this.filter); g.connect(this.delay);
    o.start(t); o.stop(t + dur + 0.05);
  }
  lead(m, t, dur, vol) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = 5200;
    this.env(g, t, 0.01, vol, dur);
    f.connect(g); g.connect(this.filter); g.connect(this.delay); g.connect(this.verb);
    for (const d of [-8, 8]) {
      const o = c.createOscillator(); o.type = this.T.lead === 'saw' ? 'sawtooth' : 'square'; o.frequency.value = mtof(m); o.detune.value = d;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.detune);
      o.connect(f); o.start(t); o.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
  }

  // Volume depends on how close the player is to the speakers.
  setProximity(v) {
    if (!this.ctx) return;
    const target = this.muted ? 0 : this.musicVol * v;
    this.musicOut.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  }
  setMuffled(on) {
    if (!this.ctx) return;
    this.filter.frequency.setTargetAtTime(on ? 900 : 18000, this.ctx.currentTime, 0.3);
  }

  // ---------- SFX ----------
  tone(freq, dur, type = 'sine', vol = 0.2, t = 0, slideTo = null) {
    if (!this.ctx) return;
    const c = this.ctx, st = c.currentTime + t, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, st);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, st + dur);
    this.env(g, st, 0.005, vol, dur);
    o.connect(g); g.connect(this.sfx); o.start(st); o.stop(st + dur + 0.05);
  }
  blip() { this.tone(880, 0.08, 'square', 0.08); }
  click() { this.tone(1200, 0.04, 'triangle', 0.1); }
  coin() { this.tone(988, 0.08, 'square', 0.1); this.tone(1319, 0.25, 'square', 0.1, 0.08); }
  achievement() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.18, i * 0.09)); this.tone(1568, 0.5, 'sine', 0.12, 0.36); }
  discover() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.14, i * 0.07)); }
  honk() { this.tone(370, 0.35, 'square', 0.12); this.tone(466, 0.35, 'square', 0.1); }
  rev() { if (!this.ctx) return; this.tone(60, 1.2, 'sawtooth', 0.18, 0, 220); this.tone(90, 1.2, 'square', 0.06, 0, 330); }
  squeak() { this.tone(900, 0.12, 'sine', 0.2, 0, 1800); this.tone(1700, 0.12, 'sine', 0.15, 0.13, 1000); }
  meow() { this.tone(700, 0.5, 'triangle', 0.14, 0, 450); this.tone(1400, 0.4, 'sine', 0.04, 0.05, 900); }
  slip() { this.tone(1400, 0.6, 'sine', 0.2, 0, 200); this.tone(80, 0.3, 'square', 0.15, 0.6); }
  pop() { if (!this.ctx) return; this.noise(this.ctx.currentTime, 0.15, 'bandpass', 900, 0.5, this.sfx, 0.7); this.tone(300, 0.1, 'sine', 0.2, 0, 80); }
  gulp() { [300, 260, 320].forEach((f, i) => this.tone(f, 0.08, 'sine', 0.18, i * 0.12, f * 0.6)); }
  whoosh() { if (!this.ctx) return; this.noise(this.ctx.currentTime, 0.4, 'bandpass', 1200, 0.25, this.sfx, 0.5); }
  clack() { if (!this.ctx) return; this.noise(this.ctx.currentTime, 0.05, 'bandpass', 3000, 0.6, this.sfx, 2); this.tone(1800, 0.04, 'sine', 0.1); }
  airhorn(t = null, vol = 0.9) {
    if (!this.ctx) return;
    const c = this.ctx, st = t ?? c.currentTime;
    const dest = t ? this.musicOut : this.sfx;
    for (let k = 0; k < 3; k++) {
      const s = st + k * 0.22, g = c.createGain(), dur = k === 2 ? 0.6 : 0.16;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.18 * vol, s + 0.02); g.gain.setValueAtTime(0.18 * vol, s + dur - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      g.connect(dest);
      for (const f of [466, 470, 587, 932]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.9, s); o.frequency.linearRampToValueAtTime(f, s + 0.05); o.connect(g); o.start(s); o.stop(s + dur + 0.02); }
    }
  }
  purr() {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 45; lfo.frequency.value = 22; lg.gain.value = 0.08;
    lfo.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(0.08, t); g.gain.linearRampToValueAtTime(0, t + 1.6);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); lfo.start(t); o.stop(t + 1.7); lfo.stop(t + 1.7);
  }
}
