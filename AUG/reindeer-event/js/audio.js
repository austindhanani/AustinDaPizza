// ============================================================================
// Audio: fully synthesized Christmas music (public-domain carols) and SFX
// using the Web Audio API — no audio files required.
// ============================================================================
import { state } from './state.js';

let ctx = null, master, musicGain, sfxGain, noiseBuf;
let musicOn = false, schedTimer = null;
let flyNodes = null;

const NOTE_INDEX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function freq(n) {
  if (typeof n === 'number') return n;
  const m = /^([A-G][#b]?)(\d)$/.exec(n);
  if (!m) return 440;
  const midi = NOTE_INDEX[m[1]] + (parseInt(m[2], 10) + 1) * 12;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.connect(master);
  // shared noise buffer
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // simple reverb (feedback delay network-lite)
  applyVolumes();
  if (musicWanted) startMusic();
}

export function applyVolumes() {
  if (!ctx) return;
  const s = state.settings;
  const t = ctx.currentTime;
  musicGain.gain.setTargetAtTime(s.musicMuted ? 0 : s.musicVolume * 0.5, t, 0.1);
  sfxGain.gain.setTargetAtTime(s.sfxMuted ? 0 : s.sfxVolume, t, 0.05);
}

// ---- Instruments -------------------------------------------------------------
function bell(f, t, dur = 1.2, vol = 0.25, dest = sfxGain) {
  const car = ctx.createOscillator(), mod = ctx.createOscillator();
  const modGain = ctx.createGain(), g = ctx.createGain();
  car.type = 'sine'; mod.type = 'sine';
  car.frequency.value = f; mod.frequency.value = f * 3.5;
  modGain.gain.setValueAtTime(f * 1.6, t);
  modGain.gain.exponentialRampToValueAtTime(f * 0.05, t + dur);
  mod.connect(modGain).connect(car.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  car.connect(g).connect(dest);
  car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
}
function tone(f, t, dur, { type = 'triangle', vol = 0.2, attack = 0.01, release = 0.15, dest = sfxGain, vibrato = 0, slide = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
  if (vibrato) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = 5.5; lg.gain.value = f * vibrato;
    l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + release);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, t + Math.max(attack, dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
  o.connect(g).connect(dest);
  o.start(t); o.stop(t + dur + release + 0.05);
}
function noise(t, dur, { vol = 0.2, type = 'highpass', f = 6000, q = 1, dest = sfxGain, attack = 0.002 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(g).connect(dest);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function jingle(t, vol = 0.12, dest = sfxGain) {
  for (let i = 0; i < 4; i++) noise(t + i * 0.018, 0.12, { vol: vol * (1 - i * 0.2), f: 7000 + i * 800, q: 3, type: 'bandpass', dest });
}

// ---- Music ------------------------------------------------------------------------
// Melodies: [note, beats]; 'R' = rest. Chords: one per bar.
const CH = {
  C: ['C3', 'E3', 'G3'], F: ['F3', 'A3', 'C4'], G: ['G2', 'B2', 'D3'], G7: ['G2', 'B2', 'F3'], Am: ['A2', 'C3', 'E3'],
  Dm: ['D3', 'F3', 'A3'], D: ['D3', 'F#3', 'A3'], E: ['E3', 'G#3', 'B3'], Em: ['E3', 'G3', 'B3'], A7: ['A2', 'C#3', 'G3'],
};
const SONGS = [
  { name: 'Jingle Bells', bpm: 150, bar: 4, inst: 'bell',
    melody: [
      ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2],
      ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
      ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4],
    ],
    chords: ['C', 'C', 'C', 'C', 'F', 'C', 'D', 'G7', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'] },
  { name: 'Deck the Halls', bpm: 120, bar: 4, inst: 'flute',
    melody: [
      ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['B4', 1], ['C5', 2],
      ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['B4', 1], ['C5', 2],
      ['D5', 1.5], ['E5', 0.5], ['F5', 1], ['D5', 1], ['E5', 1.5], ['F5', 0.5], ['G5', 1], ['D5', 1],
      ['E5', 0.5], ['F#5', 0.5], ['G5', 1], ['A5', 0.5], ['B5', 0.5], ['C6', 1], ['B5', 1], ['A5', 1], ['G5', 2],
      ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
      ['A5', 0.5], ['A5', 0.5], ['A5', 0.5], ['A5', 0.5], ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 2],
    ],
    chords: ['C', 'C', 'G7', 'C', 'C', 'C', 'G7', 'C', 'G', 'C', 'D', 'G', 'C', 'C', 'F', 'C'] },
  { name: 'We Wish You a Merry Christmas', bpm: 140, bar: 3, inst: 'bell', pickup: ['G4', 1],
    melody: [
      ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 1], ['A4', 1], ['A4', 1],
      ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 1], ['G4', 1], ['G4', 1],
      ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
      ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 2], ['G4', 1],
      ['C5', 1], ['C5', 1], ['C5', 1], ['B4', 2], ['B4', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 2], ['D5', 1],
      ['E5', 1], ['D5', 1], ['C5', 1], ['G5', 1], ['G4', 1], ['G4', 0.5], ['G4', 0.5], ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 3],
    ],
    chords: ['C', 'F', 'D', 'G', 'E', 'Am', 'F', 'C', 'C', 'G', 'G', 'C', 'Am', 'F', 'G7', 'C'] },
];

let musicWanted = false;
let songIdx = 0, noteIdx = 0, nextTime = 0, songBeat = 0, chordBeat = 0, chordIdx = 0, spb = 0.5, song = null, phase = 'melody';

function startSong(i) {
  song = SONGS[i % SONGS.length];
  spb = 60 / song.bpm;
  noteIdx = 0; songBeat = 0; chordBeat = 0; chordIdx = 0;
  nextTime = ctx.currentTime + 0.3;
  phase = song.pickup ? 'pickup' : 'melody';
}

function playMelodyNote(n, t, beats) {
  if (n === 'R') return;
  const f = freq(n);
  const dur = beats * spb;
  if (song.inst === 'bell') {
    bell(f, t, Math.min(1.6, dur + 0.6), 0.14, musicGain);
    tone(f, t, dur * 0.9, { type: 'sine', vol: 0.05, dest: musicGain, release: 0.2 });
  } else {
    tone(f, t, dur * 0.92, { type: 'triangle', vol: 0.12, attack: 0.04, release: 0.18, vibrato: 0.006, dest: musicGain });
    bell(f * 2, t, 0.5, 0.025, musicGain);
  }
}

function playBar(chordName, t) {
  const c = CH[chordName] || CH.C;
  const bar = song.bar;
  // bass: root on 1, fifth on 3 (or 2 for 3/4)
  tone(freq(c[0]) / 2, t, spb * 0.9, { type: 'sine', vol: 0.22, release: 0.1, dest: musicGain });
  tone(freq(c[0]) / 2 * 1.5, t + spb * (bar === 4 ? 2 : 1), spb * 0.9, { type: 'sine', vol: 0.16, release: 0.1, dest: musicGain });
  if (bar === 3) tone(freq(c[0]) / 2 * 1.5, t + spb * 2, spb * 0.9, { type: 'sine', vol: 0.14, release: 0.1, dest: musicGain });
  // soft pad chord
  c.forEach(n => tone(freq(n), t, spb * bar * 0.95, { type: 'sine', vol: 0.035, attack: 0.25, release: 0.4, dest: musicGain }));
  // sleigh bells on each beat
  for (let b = 0; b < bar; b++) jingle(t + b * spb, b === 0 ? 0.05 : 0.03, musicGain);
}

function scheduler() {
  if (!ctx || !musicOn) return;
  const horizon = ctx.currentTime + 0.25;
  while (nextTime < horizon) {
    if (phase === 'pickup') {
      playMelodyNote(song.pickup[0], nextTime, song.pickup[1]);
      nextTime += song.pickup[1] * spb;
      phase = 'melody';
      continue;
    }
    if (phase === 'gap') { startSong(++songIdx); nextTime = ctx.currentTime + 0.1; continue; }
    if (noteIdx >= song.melody.length) {
      phase = 'gap';
      nextTime += spb * song.bar * 1.5;
      continue;
    }
    // bar boundaries for chords
    while (chordBeat <= songBeat + 1e-6 && chordIdx < song.chords.length) {
      playBar(song.chords[chordIdx], nextTime + (chordBeat - songBeat) * spb);
      chordIdx++; chordBeat += song.bar;
    }
    const [n, beats] = song.melody[noteIdx++];
    playMelodyNote(n, nextTime, beats);
    nextTime += beats * spb;
    songBeat += beats;
  }
}

export function startMusic() {
  musicWanted = true;
  if (!ctx || musicOn) return;
  musicOn = true;
  startSong(songIdx);
  schedTimer = setInterval(scheduler, 50);
}
export function stopMusic() {
  musicWanted = false; musicOn = false;
  clearInterval(schedTimer);
}

// ---- SFX ------------------------------------------------------------------------
const SFX = {
  click(t) { tone(1400, t, 0.03, { type: 'sine', vol: 0.08, release: 0.03 }); },
  tab(t) { tone(900, t, 0.04, { type: 'sine', vol: 0.08, release: 0.05 }); tone(1350, t + 0.04, 0.04, { type: 'sine', vol: 0.06, release: 0.05 }); },
  snowflake(t) { bell(freq('E6'), t, 0.6, 0.12); bell(freq('B6'), t + 0.07, 0.7, 0.1); noise(t, 0.3, { vol: 0.03, f: 9000 }); },
  present(t) {
    ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => bell(freq(n), t + i * 0.055, 0.7, 0.13));
    noise(t, 0.4, { vol: 0.05, f: 8000 }); jingle(t + 0.1, 0.08);
  },
  golden(t) { ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => bell(freq(n), t + i * 0.05, 0.9, 0.12)); jingle(t, 0.1); jingle(t + 0.2, 0.08); },
  purchase(t) {
    ['C5', 'E5', 'G5'].forEach(n => tone(freq(n), t, 0.12, { type: 'square', vol: 0.05, release: 0.05 }));
    ['C5', 'E5', 'G5', 'C6'].forEach(n => tone(freq(n), t + 0.16, 0.5, { type: 'triangle', vol: 0.09, release: 0.4 }));
    [0, 1, 2, 3, 4, 5].forEach(i => bell(freq(['C6', 'E6', 'G6', 'C7', 'G6', 'C7'][i]), t + 0.2 + i * 0.06, 0.8, 0.06));
    jingle(t + 0.16, 0.12);
  },
  avatar(t) {
    ['G4', 'C5', 'E5', 'G5'].forEach((n, i) => tone(freq(n), t + i * 0.08, 0.25, { type: 'triangle', vol: 0.1, release: 0.2 }));
    ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => bell(freq(n), t + 0.35 + i * 0.05, 0.9, 0.07)); jingle(t + 0.3, 0.1);
  },
  equip(t) { tone(500, t, 0.05, { type: 'square', vol: 0.05, release: 0.03 }); bell(freq('A5'), t + 0.03, 0.5, 0.1); jingle(t + 0.03, 0.06); },
  unequip(t) { tone(380, t, 0.05, { type: 'square', vol: 0.05, release: 0.03 }); bell(freq('D5'), t + 0.03, 0.4, 0.07); },
  quest(t) {
    ['G5', 'E5', 'G5', 'C6'].forEach((n, i) => bell(freq(n), t + i * 0.12, 1.0, 0.14));
    ['C4', 'E4', 'G4'].forEach(n => tone(freq(n), t + 0.36, 0.8, { type: 'triangle', vol: 0.07, release: 0.5 }));
    jingle(t + 0.36, 0.12);
  },
  minigame(t) {
    const seq = ['C5', 'C5', 'C5', 'C5', 'Ab4', 'Bb4', 'C5', 'Bb4', 'C5'];
    const dur = [0.1, 0.1, 0.1, 0.3, 0.3, 0.3, 0.2, 0.1, 0.6];
    let tt = t;
    seq.forEach((n, i) => { tone(freq(n), tt, dur[i], { type: 'square', vol: 0.05, release: 0.05 }); tone(freq(n) * 2, tt, dur[i], { type: 'triangle', vol: 0.05, release: 0.08 }); tt += dur[i] + 0.02; });
    jingle(tt - 0.6, 0.12); bell(freq('C7'), tt - 0.6, 1.2, 0.08);
  },
  error(t) { tone(180, t, 0.15, { type: 'sawtooth', vol: 0.06, release: 0.05 }); tone(140, t + 0.12, 0.2, { type: 'sawtooth', vol: 0.06, release: 0.08 }); },
  whoosh(t) { noise(t, 0.5, { vol: 0.12, type: 'bandpass', f: 900, q: 0.7, attack: 0.15 }); },
  takeoff(t) { noise(t, 1.0, { vol: 0.15, type: 'bandpass', f: 600, q: 0.6, attack: 0.3 }); jingle(t, 0.12); jingle(t + 0.25, 0.1); jingle(t + 0.5, 0.08); ['C5', 'G5', 'C6'].forEach((n, i) => bell(freq(n), t + i * 0.1, 0.8, 0.07)); },
  land(t) { noise(t, 0.4, { vol: 0.12, type: 'lowpass', f: 500 }); jingle(t, 0.08); },
  jump(t) { tone(300, t, 0.12, { type: 'sine', vol: 0.06, slide: 2 }); },
  countdown(t) { tone(660, t, 0.15, { type: 'square', vol: 0.06, release: 0.05 }); },
  go(t) { tone(990, t, 0.4, { type: 'square', vol: 0.07, release: 0.1 }); jingle(t, 0.1); },
  ring(t) { bell(freq('E6'), t, 0.6, 0.12); bell(freq('A6'), t + 0.06, 0.6, 0.1); },
  hit(t) { noise(t, 0.15, { vol: 0.25, type: 'lowpass', f: 1200 }); bell(freq('G6'), t + 0.02, 0.4, 0.08); },
  goldhit(t) { noise(t, 0.15, { vol: 0.25, type: 'lowpass', f: 1200 }); ['C6', 'E6', 'G6'].forEach((n, i) => bell(freq(n), t + i * 0.04, 0.6, 0.09)); },
  throw(t) { noise(t, 0.18, { vol: 0.08, type: 'bandpass', f: 1500, q: 0.8, attack: 0.03 }); },
  coal(t) { tone(110, t, 0.25, { type: 'sawtooth', vol: 0.08, slide: 0.5 }); noise(t, 0.2, { vol: 0.12, type: 'lowpass', f: 400 }); },
  bump(t) { noise(t, 0.25, { vol: 0.25, type: 'lowpass', f: 300 }); tone(90, t, 0.2, { type: 'sine', vol: 0.15, slide: 0.6 }); },
  open(t) { bell(freq('C6'), t, 0.4, 0.05); tone(700, t, 0.05, { type: 'sine', vol: 0.05 }); },
  daily(t) { ['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6'].forEach((n, i) => bell(freq(n), t + i * 0.08, 1.0, 0.12)); jingle(t, 0.12); jingle(t + 0.3, 0.12); },
  pickup(t) { bell(freq('G5'), t, 0.5, 0.1); bell(freq('D6'), t + 0.06, 0.5, 0.08); },
};

export function sfx(name) {
  if (!ctx || state.settings.sfxMuted) return;
  const f = SFX[name];
  if (f) f(ctx.currentTime + 0.01);
}

// ---- Flying wind loop -------------------------------------------------------------
export function setFlying(on, speed01 = 0) {
  if (!ctx) return;
  if (on && !flyNodes) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f).connect(g).connect(sfxGain); s.start();
    flyNodes = { s, f, g, jingleT: 0 };
  }
  if (!flyNodes) return;
  const t = ctx.currentTime;
  if (!on) {
    flyNodes.g.gain.setTargetAtTime(0, t, 0.2);
    const n = flyNodes; flyNodes = null;
    setTimeout(() => { try { n.s.stop(); } catch { } }, 1200);
    return;
  }
  flyNodes.g.gain.setTargetAtTime(0.03 + speed01 * 0.12, t, 0.15);
  flyNodes.f.frequency.setTargetAtTime(350 + speed01 * 900, t, 0.2);
  // sleigh bells jingle rhythmically while moving
  if (speed01 > 0.1 && t > flyNodes.jingleT && !state.settings.sfxMuted) {
    jingle(t, 0.025 + speed01 * 0.04);
    flyNodes.jingleT = t + 0.45 - speed01 * 0.2;
  }
}
