/* Taundie Racing Legends — synthesized audio (no sound files needed) */
'use strict';

TRL.Audio = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let engine = null, skid = null, wind = null, nitro = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = TRL.state.settings.sound;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function setVolume(v) { if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }

  function noiseSrc() {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
  }

  let electric = false;
  function startEngine(isElectric) {
    if (!ctx || engine) return;
    electric = !!isElectric;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
    // Gas engines get a buzzy sawtooth rumble; electric motors a clean sine whine
    if (electric) { o1.type = 'sine'; o2.type = 'sine'; o3.type = 'triangle'; }
    else { o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'triangle'; }
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 4;
    const g = ctx.createGain(); g.gain.value = 0;
    const g2 = ctx.createGain(); g2.gain.value = 0.35;
    const g3 = ctx.createGain(); g3.gain.value = 0.5;
    o1.connect(f); o2.connect(g2); g2.connect(f); o3.connect(g3); g3.connect(f); f.connect(g); g.connect(master);
    o1.start(); o2.start(); o3.start();
    engine = { o1, o2, o3, f, g };

    const sk = noiseSrc(); const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1300; sf.Q.value = 2.5;
    const sg = ctx.createGain(); sg.gain.value = 0; sk.connect(sf); sf.connect(sg); sg.connect(master); sk.start();
    skid = { sg, sf };

    const wn = noiseSrc(); const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 600;
    const wg = ctx.createGain(); wg.gain.value = 0; wn.connect(wf); wf.connect(wg); wg.connect(master); wn.start();
    wind = { wg, wf };

    const nn = noiseSrc(); const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = 0.8;
    const ng = ctx.createGain(); ng.gain.value = 0; nn.connect(nf); nf.connect(ng); ng.connect(master); nn.start();
    nitro = { ng, nf };
    engine.srcs = [o1, o2, o3, sk, wn, nn];
  }

  function stopEngine() {
    if (!engine) return;
    const t = ctx.currentTime;
    [engine.g.gain, skid.sg.gain, wind.wg.gain, nitro.ng.gain].forEach(p => p.setTargetAtTime(0, t, 0.05));
    const srcs = engine.srcs;
    setTimeout(() => srcs.forEach(s => { try { s.stop(); } catch (e) { /* already stopped */ } }), 300);
    engine = skid = wind = nitro = null;
  }

  // rpm 0..1, load 0..1, speed ratio, slip 0..1, boosting bool
  function updateEngine(rpm, load, speedR, slip, boosting) {
    if (!engine) return;
    const t = ctx.currentTime;
    if (electric) {
      // Electric motor: smooth rising whine, no rumble or gear changes
      const w = 180 + Math.min(1.2, speedR) * 1100 + (load > 0.5 ? 40 : 0);
      engine.o1.frequency.setTargetAtTime(w, t, 0.05);
      engine.o2.frequency.setTargetAtTime(w * 1.5, t, 0.05);
      engine.o3.frequency.setTargetAtTime(w * 0.5, t, 0.05);
      engine.f.frequency.setTargetAtTime(2500 + speedR * 2500, t, 0.1);
      engine.g.gain.setTargetAtTime(0.012 + load * 0.025 + Math.min(1, speedR) * 0.03, t, 0.08);
    } else {
      const base = 42 + rpm * 150;
      engine.o1.frequency.setTargetAtTime(base, t, 0.03);
      engine.o2.frequency.setTargetAtTime(base * 0.5, t, 0.03);
      engine.o3.frequency.setTargetAtTime(base * 2.01, t, 0.03);
      engine.f.frequency.setTargetAtTime(500 + rpm * 1800 + load * 900, t, 0.05);
      engine.g.gain.setTargetAtTime(0.08 + load * 0.08 + rpm * 0.05, t, 0.05);
    }
    skid.sg.gain.setTargetAtTime(Math.min(0.22, slip * 0.28), t, 0.05);
    skid.sf.frequency.setTargetAtTime(1000 + speedR * 900, t, 0.1);
    wind.wg.gain.setTargetAtTime(speedR * speedR * 0.12, t, 0.1);
    wind.wf.frequency.setTargetAtTime(400 + speedR * 1600, t, 0.1);
    nitro.ng.gain.setTargetAtTime(boosting ? 0.16 : 0, t, 0.06);
    nitro.nf.frequency.setTargetAtTime(boosting ? 900 + rpm * 600 : 300, t, 0.1);
  }

  function tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  function burst(dur, freq, vol, q = 1) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const s = noiseSrc(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }

  return {
    init, setVolume, startEngine, stopEngine, updateEngine,
    get electric() { return electric; },
    click: () => tone(880, 0.06, 'square', 0.05),
    hover: () => tone(1320, 0.03, 'sine', 0.025),
    beep: hi => tone(hi ? 1046 : 523, hi ? 0.6 : 0.25, 'square', 0.12),
    crash: power => { burst(0.35, 180, 0.5 * power, 0.7); burst(0.18, 2400, 0.25 * power, 2); tone(80, 0.25, 'sine', 0.4 * power, 40); },
    scrape: () => burst(0.2, 3000, 0.12, 3),
    boostStart: () => { burst(0.6, 700, 0.3, 0.6); tone(200, 0.5, 'sawtooth', 0.08, 600); },
    shift: () => burst(0.08, 500, 0.12, 1),
    reward: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.15), i * 90)); },
    buy: () => { [784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.15), i * 70)); },
    nearMiss: () => tone(1500, 0.18, 'sine', 0.08, 2400),
    checkpoint: () => { tone(988, 0.1, 'triangle', 0.12); setTimeout(() => tone(1318, 0.18, 'triangle', 0.12), 90); },
  };
})();
