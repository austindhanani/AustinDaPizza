// Procedural Web Audio: every sound is synthesized, so no asset files are needed.
let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
let sfxVol = 0.8, musicVol = 0.5, musicDuck = 1;
let music = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = musicVol * 0.35; musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  ensure();
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

// Master mute: silences music and sound effects together
let muted = false;
export function setMuted(on) {
  muted = !!on;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
}

export function setVolumes(sfx, mus) {
  sfxVol = sfx; musicVol = mus;
  if (sfxBus) sfxBus.gain.value = sfxVol;
  if (musicBus) musicBus.gain.setTargetAtTime(musicVol * 0.35 * musicDuck, ctx.currentTime, 0.1);
}

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function noise(t, dur, { type = 'lowpass', freq = 2000, q = 1, gain = 0.5, attack = 0.002, sweepTo = null, dest = sfxBus, pan = 0 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ctx.createGain(); env(g, t, attack, gain, dur);
  let node = g;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
  src.connect(f); f.connect(g); node.connect(dest);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}

function tone(t, dur, { type = 'sine', freq = 440, to = null, gain = 0.3, attack = 0.005, dest = sfxBus, pan = 0 } = {}) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); env(g, t, attack, gain, dur);
  let node = g;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
  o.connect(g); node.connect(dest);
  o.start(t); o.stop(t + attack + dur + 0.05);
}

// vol: 0..1 distance attenuation; pan: -1..1
export function play(name, vol = 1, pan = 0) {
  if (!ensure() || ctx.state !== 'running' || vol < 0.02) return;
  const t = ctx.currentTime;
  const v = vol;
  switch (name) {
    case 'rifle':
      noise(t, 0.12, { freq: 3200, sweepTo: 600, gain: 0.5 * v, pan });
      tone(t, 0.08, { type: 'square', freq: 160, to: 60, gain: 0.18 * v, pan });
      break;
    case 'burst':
      noise(t, 0.1, { type: 'bandpass', freq: 2800, q: 0.7, gain: 0.55 * v, pan });
      tone(t, 0.07, { type: 'square', freq: 220, to: 80, gain: 0.16 * v, pan });
      break;
    case 'ak':
      noise(t, 0.16, { freq: 2400, sweepTo: 400, gain: 0.6 * v, pan });
      tone(t, 0.1, { type: 'sawtooth', freq: 130, to: 50, gain: 0.2 * v, pan });
      break;
    case 'heavy':
      noise(t, 0.2, { freq: 2000, sweepTo: 300, gain: 0.65 * v, pan });
      tone(t, 0.14, { type: 'square', freq: 110, to: 40, gain: 0.25 * v, pan });
      break;
    case 'pistol':
      noise(t, 0.09, { freq: 4000, sweepTo: 900, gain: 0.45 * v, pan });
      tone(t, 0.05, { type: 'square', freq: 260, to: 90, gain: 0.12 * v, pan });
      break;
    case 'revolver':
      noise(t, 0.3, { freq: 2600, sweepTo: 250, gain: 0.75 * v, pan });
      tone(t, 0.2, { type: 'sawtooth', freq: 120, to: 35, gain: 0.3 * v, pan });
      break;
    case 'sniper':
      noise(t, 0.5, { freq: 3000, sweepTo: 150, gain: 0.85 * v, pan });
      tone(t, 0.35, { type: 'sawtooth', freq: 90, to: 30, gain: 0.35 * v, pan });
      noise(t + 0.08, 0.6, { type: 'bandpass', freq: 800, gain: 0.15 * v, pan });
      break;
    case 'rocket':
      noise(t, 0.6, { type: 'bandpass', freq: 600, sweepTo: 2400, q: 0.8, gain: 0.6 * v, attack: 0.03, pan });
      tone(t, 0.3, { type: 'sawtooth', freq: 80, to: 160, gain: 0.2 * v, pan });
      break;
    case 'thump':
      tone(t, 0.18, { type: 'sine', freq: 180, to: 50, gain: 0.6 * v, pan });
      noise(t, 0.1, { freq: 900, gain: 0.3 * v, pan });
      break;
    case 'sling':
      tone(t, 0.12, { type: 'triangle', freq: 600, to: 200, gain: 0.25 * v, pan });
      noise(t, 0.08, { type: 'highpass', freq: 2000, gain: 0.15 * v, pan });
      break;
    case 'laser':
      tone(t, 0.18, { type: 'sawtooth', freq: 1800, to: 220, gain: 0.22 * v, pan });
      tone(t, 0.18, { type: 'square', freq: 900, to: 120, gain: 0.08 * v, pan });
      break;
    case 'laserSmall':
      tone(t, 0.08, { type: 'square', freq: 2400, to: 600, gain: 0.12 * v, pan });
      break;
    case 'disc':
      tone(t, 0.25, { type: 'triangle', freq: 300, to: 900, gain: 0.25 * v, pan });
      noise(t, 0.2, { type: 'bandpass', freq: 3000, q: 4, gain: 0.15 * v, pan });
      break;
    case 'bow':
      tone(t, 0.15, { type: 'triangle', freq: 220, to: 110, gain: 0.3 * v, pan });
      noise(t, 0.15, { type: 'highpass', freq: 3000, gain: 0.2 * v, pan });
      break;
    case 'bowDraw':
      noise(t, 0.5, { type: 'bandpass', freq: 400, sweepTo: 1200, q: 6, gain: 0.08 * v, attack: 0.2, pan });
      break;
    case 'crossbow':
      tone(t, 0.12, { type: 'square', freq: 180, to: 70, gain: 0.3 * v, pan });
      noise(t, 0.12, { freq: 2500, gain: 0.3 * v, pan });
      break;
    case 'god':
      tone(t, 0.8, { type: 'sawtooth', freq: 110, to: 55, gain: 0.35 * v, pan });
      tone(t, 0.6, { type: 'sine', freq: 880, to: 1760, gain: 0.2 * v, pan });
      tone(t, 0.6, { type: 'sine', freq: 1320, to: 660, gain: 0.15 * v, pan });
      noise(t, 0.7, { type: 'bandpass', freq: 1500, sweepTo: 200, gain: 0.4 * v, pan });
      break;
    case 'swingLight':
      noise(t, 0.16, { type: 'bandpass', freq: 1200, sweepTo: 4000, q: 2, gain: 0.3 * v, attack: 0.04, pan });
      break;
    case 'swingHeavy':
      noise(t, 0.25, { type: 'bandpass', freq: 400, sweepTo: 1500, q: 2, gain: 0.4 * v, attack: 0.06, pan });
      break;
    case 'meleeHit':
      tone(t, 0.1, { type: 'square', freq: 140, to: 60, gain: 0.35 * v, pan });
      noise(t, 0.08, { freq: 1500, gain: 0.35 * v, pan });
      break;
    case 'explosion':
      noise(t, 1.0, { freq: 1200, sweepTo: 80, gain: 0.9 * v, attack: 0.005, pan });
      tone(t, 0.6, { type: 'sine', freq: 90, to: 30, gain: 0.6 * v, pan });
      break;
    case 'impact':
      noise(t, 0.05, { type: 'highpass', freq: 2500, gain: 0.12 * v, pan });
      break;
    case 'hit':
      tone(t, 0.06, { type: 'square', freq: 1400, to: 1100, gain: 0.12 * v });
      break;
    case 'hurt':
      noise(t, 0.15, { freq: 700, gain: 0.35 * v });
      tone(t, 0.12, { type: 'sine', freq: 200, to: 120, gain: 0.25 * v });
      break;
    case 'kill':
      tone(t, 0.12, { type: 'square', freq: 880, gain: 0.15 });
      tone(t + 0.09, 0.2, { type: 'square', freq: 1320, gain: 0.15 });
      tone(t + 0.09, 0.3, { type: 'sine', freq: 1760, gain: 0.12 });
      break;
    case 'death':
      tone(t, 0.6, { type: 'sawtooth', freq: 300, to: 60, gain: 0.25 });
      noise(t, 0.4, { freq: 600, gain: 0.3 });
      break;
    case 'reload':
      tone(t, 0.04, { type: 'square', freq: 900, gain: 0.1 * v });
      noise(t + 0.25, 0.05, { type: 'highpass', freq: 3000, gain: 0.2 * v });
      tone(t + 0.5, 0.05, { type: 'square', freq: 600, gain: 0.12 * v });
      break;
    case 'reloadDone':
      noise(t, 0.05, { type: 'highpass', freq: 2000, gain: 0.25 * v });
      tone(t + 0.04, 0.05, { type: 'square', freq: 500, gain: 0.12 * v });
      break;
    case 'empty':
      tone(t, 0.03, { type: 'square', freq: 1200, gain: 0.08 });
      break;
    case 'equip':
      noise(t, 0.08, { type: 'highpass', freq: 2500, gain: 0.25 });
      tone(t + 0.06, 0.08, { type: 'triangle', freq: 700, to: 1100, gain: 0.12 });
      break;
    case 'jump':
      noise(t, 0.08, { freq: 500, gain: 0.08 * v });
      break;
    case 'land':
      noise(t, 0.1, { freq: 300, gain: 0.15 * v });
      break;
    case 'step':
      noise(t, 0.05, { freq: 400 + Math.random() * 200, gain: 0.05 * v, pan });
      break;
    case 'click':
      tone(t, 0.05, { type: 'triangle', freq: 900, to: 1300, gain: 0.15 });
      break;
    case 'buy':
      tone(t, 0.08, { type: 'square', freq: 990, gain: 0.12 });
      tone(t + 0.07, 0.1, { type: 'square', freq: 1320, gain: 0.12 });
      tone(t + 0.14, 0.25, { type: 'sine', freq: 1980, gain: 0.12 });
      break;
    case 'deny':
      tone(t, 0.15, { type: 'square', freq: 200, to: 140, gain: 0.15 });
      break;
    case 'beep':
      tone(t, 0.15, { type: 'square', freq: 660, gain: 0.2 });
      break;
    case 'go':
      tone(t, 0.4, { type: 'square', freq: 1320, gain: 0.2 });
      tone(t, 0.4, { type: 'sawtooth', freq: 660, gain: 0.1 });
      break;
    case 'victory': {
      const notes = [523, 659, 784, 1047, 784, 1047, 1319];
      notes.forEach((f, i) => { tone(t + i * 0.13, 0.35, { type: 'square', freq: f, gain: 0.12 }); tone(t + i * 0.13, 0.35, { type: 'triangle', freq: f / 2, gain: 0.12 }); });
      break;
    }
    case 'defeat': {
      const notes = [392, 349, 311, 262];
      notes.forEach((f, i) => tone(t + i * 0.22, 0.4, { type: 'triangle', freq: f, gain: 0.18 }));
      break;
    }
    case 'promote': {
      // rising fanfare with a shimmer on top
      const notes = [523, 659, 784, 1047, 1319, 1568];
      notes.forEach((f, i) => { tone(t + i * 0.09, 0.5, { type: 'square', freq: f, gain: 0.1 }); tone(t + i * 0.09, 0.5, { type: 'triangle', freq: f / 2, gain: 0.1 }); });
      tone(t + 0.55, 1.2, { type: 'sine', freq: 2093, to: 2637, gain: 0.12 });
      noise(t + 0.5, 0.9, { type: 'highpass', freq: 6000, gain: 0.12, attack: 0.05 });
      tone(t, 0.6, { type: 'sine', freq: 110, to: 55, gain: 0.35 });
      break;
    }
    case 'firework':
      noise(t, 0.6, { freq: 3000, sweepTo: 200, gain: 0.3 * v });
      break;
  }
}

// --- Music: a tiny step sequencer --------------------------------------------
const SONGS = {
  menu: { bpm: 112, bass: [36, 36, 43, 43, 41, 41, 39, 43], lead: [72, 0, 75, 0, 79, 77, 75, 0, 72, 0, 74, 75, 74, 0, 70, 0] },
  combat: { bpm: 138, bass: [33, 33, 33, 36, 31, 31, 31, 35], lead: [69, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 71, 0, 67, 0] },
};
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

export function playMusic(name) {
  if (!ensure()) return;
  if (music && music.name === name) return;
  stopMusic();
  const song = SONGS[name];
  if (!song) return;
  const step = 60 / song.bpm / 2;
  let next = ctx.currentTime + 0.1, i = 0;
  const handle = { name, timer: null };
  const schedule = () => {
    if (ctx.state !== 'running') return;
    while (next < ctx.currentTime + 0.4) {
      const b = song.bass[(i >> 1) % song.bass.length];
      if (i % 2 === 0) tone(next, step * 1.6, { type: 'triangle', freq: midi(b), gain: 0.35, dest: musicBus });
      const l = song.lead[i % song.lead.length];
      if (l) tone(next, step * 0.9, { type: 'square', freq: midi(l), gain: 0.07, dest: musicBus });
      if (i % 4 === 0) tone(next, 0.12, { type: 'sine', freq: 120, to: 45, gain: 0.45, dest: musicBus });
      if (i % 4 === 2) noise(next, 0.08, { type: 'highpass', freq: 5000, gain: 0.1, dest: musicBus });
      next += step; i++;
    }
  };
  handle.timer = setInterval(schedule, 100);
  music = handle;
  musicDuck = name === 'combat' ? 0.45 : 1;
  musicBus.gain.setTargetAtTime(musicVol * 0.35 * musicDuck, ctx.currentTime, 0.2);
}

export function stopMusic() {
  if (music) clearInterval(music.timer);
  music = null;
}
