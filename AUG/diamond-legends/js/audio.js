// Synthesized ballpark audio: bat crack, glove pop, crowd bed, cheers, organ, umpire voice.
let ctx = null, master, sfx, crowdGain, musicGain, crowdNode, crowdFilter, bedGain, crowdComp;
// Crowd mode: 'game' (always chattering), 'hushed' (stunned after a home loss), 'empty' (practice).
let crowdMode = 'game', chatterBoost = 0, chatterTimer = null;
let settings = { master: 0.8, sfx: 0.9, crowd: 0.6, music: 0.5, umpireVoice: true };
let noiseBuf = null;

export function applyAudioSettings(s) {
  settings = s;
  if (!ctx) return;
  master.gain.value = s.soundOn === false ? 0 : s.master;
  sfx.gain.value = s.sfx;
  crowdGain.gain.value = s.crowd * 0.35;
  musicGain.gain.value = s.music * 0.4;
}

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  sfx = ctx.createGain();
  sfx.connect(master);
  // Crowd bus runs through a compressor so huge roars get loud without distorting.
  crowdComp = ctx.createDynamicsCompressor();
  crowdComp.threshold.value = -10;
  crowdComp.knee.value = 8;
  crowdComp.ratio.value = 3;
  crowdComp.attack.value = 0.02;
  crowdComp.release.value = 0.3;
  crowdComp.connect(master);
  crowdGain = ctx.createGain();
  crowdGain.connect(crowdComp);
  musicGain = ctx.createGain();
  musicGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.02 * w) / 1.02; // brown-ish
    d[i] = w * 0.5 + last * 3;
  }
  // Crowd murmur bed.
  crowdNode = ctx.createBufferSource();
  crowdNode.buffer = noiseBuf;
  crowdNode.loop = true;
  crowdFilter = ctx.createBiquadFilter();
  crowdFilter.type = 'bandpass';
  crowdFilter.frequency.value = 700;
  crowdFilter.Q.value = 0.6;
  bedGain = ctx.createGain();
  bedGain.gain.value = crowdMode === 'game' ? 0.5 : 0;
  crowdNode.connect(crowdFilter).connect(bedGain).connect(crowdGain);
  crowdNode.start();
  // Voices in the stands: short vowel-like bursts, the odd clap, whistle and shout.
  chatterTimer = setInterval(chatter, 160);
  applyAudioSettings(settings);
}

function noise(dur, { freq = 1000, q = 1, type = 'bandpass', gain = 1, attack = 0.002, out = sfx, when = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
  return { f, g, t };
}

const VOWELS = [[700, 1100], [500, 1500], [350, 2200], [600, 900], [450, 1900], [800, 1250]];
function chatter() {
  if (!ctx || ctx.state !== 'running' || crowdMode === 'empty') return;
  const boost = ctx.currentTime < chatterBoost ? 1 : 0;
  const level = crowdMode === 'hushed' ? 0.3 : 1;
  const voices = Math.random() < 0.85 ? 1 + Math.floor(Math.random() * (2 + boost * 2)) : 0;
  for (let i = 0; i < voices; i++) {
    const [f1, f2] = VOWELS[Math.floor(Math.random() * VOWELS.length)];
    const when = Math.random() * 0.15, dur = 0.12 + Math.random() * 0.3;
    const g = (0.05 + Math.random() * 0.06) * level * (boost ? 1.6 : 1);
    noise(dur, { freq: f1 * (0.85 + Math.random() * 0.3), q: 7, gain: g, attack: 0.04, out: crowdGain, when });
    noise(dur, { freq: f2 * (0.85 + Math.random() * 0.3), q: 9, gain: g * 0.5, attack: 0.04, out: crowdGain, when });
  }
  if (crowdMode !== 'game') return;
  const r = Math.random();
  if (r < 0.03) for (let k = 0; k < 3 + Math.random() * 4; k++) noise(0.04, { freq: 2200, q: 1.2, gain: 0.12, out: crowdGain, when: k * (0.12 + Math.random() * 0.1) }); // a few claps
  else if (r < 0.04) tone(1900 + Math.random() * 600, 0.4, { gain: 0.03, slide: 2600, out: crowdGain }); // whistle
  else if (r < 0.05) noise(0.35, { freq: 650 + Math.random() * 300, q: 5, gain: 0.14, attack: 0.05, out: crowdGain }); // "hey!"
}

function tone(freq, dur, { type = 'sine', gain = 0.3, out = sfx, when = 0, slide = null } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sound = {
  crack(power = 1) {
    noise(0.09, { freq: 2800, q: 2.5, gain: 1.2 * power });
    noise(0.25, { freq: 900, q: 1.2, gain: 0.6 * power });
    tone(520, 0.08, { type: 'triangle', gain: 0.4 * power, slide: 260 });
  },
  foul() {
    noise(0.08, { freq: 1800, q: 3, gain: 0.6 });
    tone(380, 0.06, { type: 'triangle', gain: 0.2 });
  },
  whoosh() {
    noise(0.22, { freq: 600, q: 0.8, gain: 0.35, attack: 0.08 });
  },
  pop() { // ball into glove
    noise(0.07, { freq: 450, q: 1.5, gain: 1.1 });
    tone(140, 0.08, { gain: 0.45, slide: 80 });
  },
  pitch() {
    noise(0.3, { freq: 1200, q: 0.7, gain: 0.18, attack: 0.15 });
  },
  step() { noise(0.05, { freq: 300, q: 1, gain: 0.15 }); },
  thud() { tone(90, 0.2, { gain: 0.5, slide: 50 }); noise(0.15, { freq: 200, q: 1, gain: 0.4 }); },
  click() { tone(880, 0.05, { type: 'square', gain: 0.06 }); },
  hover() { tone(1320, 0.03, { type: 'sine', gain: 0.03 }); },
  error() { tone(200, 0.15, { type: 'sawtooth', gain: 0.08, slide: 120 }); },
  success() {
    tone(660, 0.12, { type: 'triangle', gain: 0.15 });
    tone(990, 0.2, { type: 'triangle', gain: 0.15, when: 0.1 });
  },
  cheer(level = 1, dur = 2.5) {
    if (!ctx) return;
    const n = noise(dur, { freq: 1100, q: 0.5, gain: 0.9 * level, attack: 0.25, out: crowdGain });
    noise(dur * 0.8, { freq: 2400, q: 1.5, gain: 0.35 * level, attack: 0.3, out: crowdGain });
    // Whistles.
    for (let i = 0; i < 3 * level; i++) tone(1800 + Math.random() * 900, 0.35, { gain: 0.04, when: Math.random() * dur * 0.6, slide: 2400 + Math.random() * 500, out: crowdGain });
    return n;
  },
  groan() {
    noise(1.4, { freq: 380, q: 0.9, gain: 0.5, attack: 0.15, out: crowdGain });
  },
  // Big home-crowd roar. level 1 = a hit, ~2 = home run, 8 = grand slam (4x a homer).
  roar(level = 1, dur = 3) {
    if (!ctx || crowdMode === 'empty') return;
    noise(dur, { freq: 900, q: 0.45, gain: 0.8 * level, attack: 0.2, out: crowdGain });
    noise(dur * 0.9, { freq: 1800, q: 0.8, gain: 0.45 * level, attack: 0.25, out: crowdGain });
    noise(dur * 0.8, { freq: 3200, q: 1.2, gain: 0.2 * level, attack: 0.3, out: crowdGain });
    const whistles = Math.min(24, Math.round(3 * level));
    for (let i = 0; i < whistles; i++) tone(1800 + Math.random() * 900, 0.4, { gain: 0.05, when: Math.random() * dur * 0.7, slide: 2400 + Math.random() * 600, out: crowdGain });
    const claps = Math.min(60, Math.round(8 * level));
    for (let i = 0; i < claps; i++) noise(0.05, { freq: 2000 + Math.random() * 800, q: 1, gain: 0.15, when: 0.3 + Math.random() * dur * 0.8, out: crowdGain });
    chatterBoost = ctx.currentTime + dur + 2;
  },
  // Away team does something: the home fans just talk among themselves.
  murmur(dur = 2) {
    if (!ctx || crowdMode === 'empty') return;
    noise(dur, { freq: 420, q: 0.9, gain: 0.18, attack: 0.4, out: crowdGain });
    chatterBoost = ctx.currentTime + dur;
  },
  // Ballpark home-run horn (deep, slightly detuned chord).
  horn(blasts = 1) {
    if (!ctx) return;
    for (let b = 0; b < blasts; b++) {
      const when = b * 1.6, dur = 1.35;
      for (const f of [98, 123.5, 147, 196]) {
        tone(f, dur, { type: 'sawtooth', gain: 0.09, when, out: musicGain });
        tone(f * 1.006, dur, { type: 'sawtooth', gain: 0.06, when, out: musicGain });
      }
    }
  },
  // Sad, deflated "awww" from the home crowd.
  aww() {
    if (!ctx) return;
    for (let i = 0; i < 14; i++) {
      const t = ctx.currentTime + Math.random() * 0.35;
      const f0 = 210 + Math.random() * 120;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + 1.7);
      const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 700; f1.Q.value = 3;
      const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1100; f2.Q.value = 4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
      o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(crowdGain);
      o.start(t); o.stop(t + 2);
    }
  },
  organCharge() {
    const notes = [392, 523, 659, 784, 659, 784];
    const times = [0, 0.18, 0.36, 0.54, 0.84, 0.98];
    notes.forEach((f, i) => {
      tone(f, 0.22, { type: 'square', gain: 0.07, when: times[i], out: musicGain });
      tone(f * 2, 0.22, { type: 'sine', gain: 0.05, when: times[i], out: musicGain });
    });
  },
  organJingle() {
    const seq = [523, 587, 659, 784, 659, 523, 587, 784, 1046];
    seq.forEach((f, i) => {
      tone(f, 0.2, { type: 'square', gain: 0.05, when: i * 0.16, out: musicGain });
      tone(f / 2, 0.2, { type: 'triangle', gain: 0.06, when: i * 0.16, out: musicGain });
    });
  },
  firework() {
    noise(0.6, { freq: 300, q: 0.7, gain: 0.5, attack: 0.01 });
    tone(800, 0.5, { type: 'sine', gain: 0.03, slide: 200 });
  },
  menuTheme() {
    const seq = [392, 494, 587, 784, 740, 587, 659, 587];
    seq.forEach((f, i) => tone(f, 0.28, { type: 'triangle', gain: 0.05, when: i * 0.22, out: musicGain }));
  },
};

export function setCrowdMode(mode) {
  crowdMode = mode;
  if (!ctx) return;
  const target = mode === 'game' ? 0.5 : mode === 'hushed' ? 0.08 : 0;
  bedGain.gain.setTargetAtTime(target, ctx.currentTime, mode === 'hushed' ? 0.15 : 0.6);
}

export function setCrowdIntensity(v) {
  if (!ctx) return;
  crowdFilter.frequency.setTargetAtTime(600 + v * 700, ctx.currentTime, 0.4);
}

let lastSpoken = 0;
export function umpire(text) {
  if (settings.soundOn === false || !settings.umpireVoice || !('speechSynthesis' in window)) return;
  const now = performance.now();
  if (now - lastSpoken < 400) return;
  lastSpoken = now;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.1;
    u.pitch = 0.7;
    u.volume = Math.min(1, settings.master * 1.1);
    speechSynthesis.speak(u);
  } catch { /* ignore */ }
}
