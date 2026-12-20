// Fully synthesized sound effects and background music via Web Audio (no asset files).

export class AudioFX {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.musicTimer = null;
    this.musicMode = null;
  }

  // Must be called from a user gesture before audio can play.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
      if (this.pendingMusic) this.playMusic(this.pendingMusic);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.settings;
    this.master.gain.value = s.sound ? 1 : 0;
    this.sfxBus.gain.value = s.sfxVol;
    this.musicBus.gain.value = s.musicVol * 0.35;
  }

  _env(node, t, a, peak, d) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  _tone(freq, dur, type = 'sine', vol = 0.3, when = 0, slideTo = null, bus = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    this._env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _noise(dur, vol, filterType, freq, q = 1, when = 0, bus = null, attack = 0.003) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    this._env(g, t, attack, vol, dur);
    src.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
    src.start(t, Math.random() * 0.5); src.stop(t + attack + dur + 0.05);
  }

  hit(strength = 1) {
    this._noise(0.08, 0.5 * strength, 'bandpass', 2200, 1.2);
    this._tone(320 + strength * 80, 0.09, 'triangle', 0.35 * strength, 0, 140);
  }
  bounce(vol = 1) { this._tone(170, 0.07, 'sine', 0.25 * vol, 0, 90); this._noise(0.04, 0.12 * vol, 'lowpass', 900); }
  net() { this._noise(0.18, 0.35, 'lowpass', 500); this._tone(110, 0.15, 'sine', 0.2); }
  whoosh() { this._noise(0.16, 0.12, 'bandpass', 1300, 0.7, 0, null, 0.06); }
  click() { this._tone(880, 0.05, 'square', 0.08); this._tone(1320, 0.05, 'square', 0.05, 0.03); }
  coin() { this._tone(988, 0.08, 'square', 0.12); this._tone(1319, 0.22, 'square', 0.12, 0.08); }
  buy() { [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.15, 'triangle', 0.2, i * 0.07)); }
  error() { this._tone(180, 0.25, 'sawtooth', 0.12, 0, 120); }
  beep(high = false) { this._tone(high ? 1046 : 523, high ? 0.4 : 0.15, 'square', 0.12); }
  fault() { this._tone(330, 0.18, 'sawtooth', 0.12); this._tone(247, 0.3, 'sawtooth', 0.12, 0.16); }
  power(color = 1) {
    this._tone(200, 0.5, 'sawtooth', 0.15, 0, 1200 * color);
    this._noise(0.5, 0.25, 'bandpass', 3000, 0.5, 0, null, 0.1);
  }
  boom() { this._tone(90, 0.6, 'sine', 0.5, 0, 35); this._noise(0.5, 0.4, 'lowpass', 400, 1, 0, null, 0.005); }
  cheer(big = false) {
    const dur = big ? 2.4 : 1.3;
    this._noise(dur, big ? 0.35 : 0.22, 'bandpass', 1500, 0.4, 0, null, 0.25);
    this._noise(dur * 0.8, big ? 0.18 : 0.1, 'highpass', 3500, 0.5, 0.1, null, 0.2);
  }
  groan() { this._noise(0.9, 0.12, 'lowpass', 600, 0.6, 0, null, 0.2); }
  fanfare() {
    const n = [523, 659, 784, 1047, 784, 1047];
    n.forEach((f, i) => this._tone(f, i === n.length - 1 ? 0.6 : 0.14, 'square', 0.12, i * 0.12));
  }

  // --- Music: a tiny step sequencer with a chord pad, bassline, lead arps, and hats.
  playMusic(mode) {
    this.pendingMusic = mode;
    if (!this.ctx || this.musicMode === mode) return;
    this.stopMusic();
    this.musicMode = mode;
    const bpm = mode === 'menu' ? 112 : 128;
    const step = 60 / bpm / 4;
    const prog = mode === 'menu'
      ? [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]]
      : [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    let next = this.ctx.currentTime + 0.1, i = 0;
    const tick = () => {
      while (next < this.ctx.currentTime + 0.25) {
        const bar = Math.floor(i / 16) % prog.length, s = i % 16;
        const chord = prog[bar];
        const when = next - this.ctx.currentTime;
        if (s === 0) chord.forEach((m) => this._tone(mtof(m), step * 15, 'triangle', 0.05, when, null, this.musicBus));
        if (s % 4 === 0 || s === 6 || s === 14) this._tone(mtof(chord[0] - 24), step * 1.8, 'sawtooth', 0.09, when, null, this.musicBus);
        if (s % 2 === 0) this._noise(0.03, s % 4 === 2 ? 0.06 : 0.03, 'highpass', 7000, 1, when, this.musicBus);
        if (mode === 'game' && s % 8 === 4) this._noise(0.1, 0.08, 'bandpass', 1800, 0.8, when, this.musicBus);
        if (s % 4 === 0) this._tone(55, 0.12, 'sine', 0.18, when, 40, this.musicBus);
        if (s % 2 === 1 && (i * 7) % 5 < 3) {
          const m = chord[(i >> 1) % 3] + 12 + ((i >> 4) % 2 ? 12 : 0);
          this._tone(mtof(m), step * 0.9, 'square', 0.025, when, null, this.musicBus);
        }
        next += step; i++;
      }
    };
    tick();
    this.musicTimer = setInterval(tick, 60);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicMode = null;
  }
}
