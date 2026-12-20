/* Knockout Legends — tiny synth audio engine (no external sound files needed). */

const AudioEngine = (() => {
  let ctx = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBurst(duration, volume, filterFreq) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const size = Math.max(1, Math.floor(c.sampleRate * duration));
    const buffer = c.createBuffer(1, size, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(now);
    src.stop(now + duration);
  }

  function tone(freq, duration, type, volume, startAt, glideTo) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + (startAt || 0);
    const osc = c.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, now + duration);
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function punch() {
    noiseBurst(0.09, 0.125, 900);
    tone(140, 0.13, 'sine', 0.1375, 0, 45);
  }

  function bigPunch() {
    noiseBurst(0.15, 0.175, 1200);
    tone(110, 0.22, 'sine', 0.175, 0, 30);
  }

  function coin() {
    tone(880, 0.09, 'square', 0.18, 0);
    tone(1320, 0.12, 'square', 0.16, 0.05);
  }

  function buy() {
    tone(520, 0.08, 'triangle', 0.2, 0);
    tone(780, 0.1, 'triangle', 0.18, 0.06);
  }

  function click() {
    tone(300, 0.05, 'square', 0.12, 0);
  }

  function victory() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, i * 0.11));
  }

  function defeat() {
    [400, 320, 240, 160].forEach((f, i) => tone(f, 0.28, 'sawtooth', 0.18, i * 0.13));
  }

  function unlock() {
    [660, 880, 1108].forEach((f, i) => tone(f, 0.16, 'sine', 0.2, i * 0.08));
  }

  return { ensureCtx, punch, bigPunch, coin, buy, click, victory, defeat, unlock };
})();
