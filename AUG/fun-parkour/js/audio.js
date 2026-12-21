// Tiny synthesized sound effects + a light background loop (Web Audio, no files).
import { Save } from './save.js';

let ctx = null;
let master = null;
let musicGain = null;
let musicTimer = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = Save.data.muted ? 0 : 0.5;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.12;
  musicGain.connect(master);
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0, dest = null } = {}) {
  const c = ensure();
  if (!c || Save.data.muted) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(dest || master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, filter = 1200, delay = 0 } = {}) {
  const c = ensure();
  if (!c || Save.data.muted) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filter;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
}

export const SFX = {
  jump: () => tone(420, 0.14, { type: 'square', vol: 0.08, slide: 380 }),
  airJump: () => { tone(600, 0.12, { type: 'triangle', vol: 0.12, slide: 500 }); tone(900, 0.1, { type: 'sine', vol: 0.06, delay: 0.04 }); },
  land: () => noise(0.08, { vol: 0.12, filter: 600 }),
  bounce: () => tone(220, 0.3, { type: 'sine', vol: 0.25, slide: 700 }),
  pad: () => { tone(300, 0.35, { type: 'sawtooth', vol: 0.08, slide: 900 }); noise(0.2, { vol: 0.08, filter: 3000 }); },
  coin: () => { tone(988, 0.08, { type: 'square', vol: 0.07 }); tone(1319, 0.25, { type: 'square', vol: 0.07, delay: 0.07 }); },
  checkpoint: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.16, delay: i * 0.07 })),
  death: () => { tone(400, 0.45, { type: 'sawtooth', vol: 0.1, slide: -320 }); noise(0.3, { vol: 0.1, filter: 900 }); },
  respawn: () => tone(300, 0.3, { type: 'sine', vol: 0.15, slide: 500 }),
  click: () => tone(700, 0.05, { type: 'triangle', vol: 0.1 }),
  buy: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { type: 'square', vol: 0.06, delay: i * 0.06 })),
  error: () => tone(160, 0.2, { type: 'square', vol: 0.08 }),
  victory: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.16, delay: i * 0.11 })),
  firework: () => { noise(0.5, { vol: 0.15, filter: 2000 }); tone(120, 0.4, { type: 'sine', vol: 0.15, slide: -60 }); },
  fly: () => tone(500, 0.2, { type: 'sine', vol: 0.1, slide: 300 }),
  crumble: () => noise(0.25, { vol: 0.1, filter: 500 }),
};

export function setMuted(m) {
  Save.data.muted = m;
  Save.write();
  ensure();
  if (master) master.gain.value = m ? 0 : 0.5;
}

// ── Simple chiptune-ish loop ─────────────────────────────────
const PROG = [
  [262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294],
];
let step = 0;
export function startMusic() {
  ensure();
  if (!ctx || musicTimer) return;
  const beat = 0.2;
  musicTimer = setInterval(() => {
    if (Save.data.muted || !Save.data.music || ctx.state !== 'running') { step++; return; }
    const chord = PROG[Math.floor(step / 16) % PROG.length];
    const s = step % 16;
    const note = chord[[0, 1, 2, 1, 0, 2, 1, 2][s % 8]] * (s >= 8 ? 2 : 1);
    tone(note, beat * 0.9, { type: 'triangle', vol: 0.5, dest: musicGain });
    if (s % 4 === 0) tone(chord[0] / 2, beat * 2, { type: 'sine', vol: 0.7, dest: musicGain });
    step++;
  }, beat * 1000);
}
export function setMusic(on) {
  Save.data.music = on;
  Save.write();
}
