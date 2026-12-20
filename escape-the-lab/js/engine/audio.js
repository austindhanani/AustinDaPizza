// Small synthesized sound engine — no external audio assets required.
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.enabled = true;
    this._alarmNodes = null;
  }

  _ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  resume() {
    this._ensure();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(v) { this.enabled = v; }

  _tone({ freq = 440, dur = 0.15, type = 'sine', gain = 0.5, slideTo = null, delay = 0 }) {
    if (!this.enabled) return;
    this._ensure();
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo != null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise({ dur = 0.2, gain = 0.3, delay = 0, filterFreq = 1200 }) {
    if (!this.enabled) return;
    this._ensure();
    const t0 = this.ctx.currentTime + delay;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t0);
  }

  jump() { this._tone({ freq: 340, slideTo: 620, dur: 0.14, type: 'square', gain: 0.22 }); }
  land() { this._tone({ freq: 160, slideTo: 90, dur: 0.08, type: 'sine', gain: 0.2 }); }
  coin() {
    this._tone({ freq: 880, dur: 0.08, type: 'square', gain: 0.18 });
    this._tone({ freq: 1320, dur: 0.12, type: 'square', gain: 0.16, delay: 0.06 });
  }
  checkpoint() {
    this._tone({ freq: 523, dur: 0.12, type: 'sine', gain: 0.25 });
    this._tone({ freq: 659, dur: 0.12, type: 'sine', gain: 0.25, delay: 0.1 });
    this._tone({ freq: 784, dur: 0.22, type: 'sine', gain: 0.28, delay: 0.2 });
  }
  death() {
    this._tone({ freq: 300, slideTo: 40, dur: 0.4, type: 'sawtooth', gain: 0.3 });
    this._noise({ dur: 0.3, gain: 0.2, filterFreq: 600 });
  }
  laserZap() { this._tone({ freq: 1200, slideTo: 200, dur: 0.12, type: 'sawtooth', gain: 0.12 }); }
  door() {
    this._noise({ dur: 0.5, gain: 0.15, filterFreq: 500 });
    this._tone({ freq: 120, slideTo: 60, dur: 0.4, type: 'triangle', gain: 0.15 });
  }
  button() { this._tone({ freq: 500, dur: 0.06, type: 'square', gain: 0.2 }); this._tone({ freq: 700, dur: 0.06, type: 'square', gain: 0.15, delay: 0.05 }); }
  switchOn() { this._tone({ freq: 440, slideTo: 880, dur: 0.18, type: 'triangle', gain: 0.22 }); }
  dance() {
    const notes = [392, 523, 466, 587, 523, 659];
    notes.forEach((f, i) => this._tone({ freq: f, dur: 0.14, type: 'square', gain: 0.18, delay: i * 0.09 }));
  }
  toast() { this._tone({ freq: 660, dur: 0.08, type: 'sine', gain: 0.18 }); }
  purchase() {
    this._tone({ freq: 523, dur: 0.08, type: 'square', gain: 0.18 });
    this._tone({ freq: 784, dur: 0.08, type: 'square', gain: 0.18, delay: 0.08 });
    this._tone({ freq: 1046, dur: 0.16, type: 'square', gain: 0.2, delay: 0.16 });
  }
  victory() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => this._tone({ freq: f, dur: 0.28, type: 'triangle', gain: 0.26, delay: i * 0.13 }));
  }

  startAlarm() {
    if (!this.enabled || this._alarmNodes) return;
    this._ensure();
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 440;
    lfo.frequency.value = 3.2;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(osc.frequency);
    g.gain.value = 0.05;
    osc.connect(g).connect(this.master);
    osc.start();
    lfo.start();
    this._alarmNodes = { osc, lfo, g };
  }

  stopAlarm() {
    if (!this._alarmNodes) return;
    const { osc, lfo, g } = this._alarmNodes;
    try {
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.2);
      osc.stop(this.ctx.currentTime + 0.25);
      lfo.stop(this.ctx.currentTime + 0.25);
    } catch (e) { /* already stopped */ }
    this._alarmNodes = null;
  }
}

export const audio = new AudioEngine();
