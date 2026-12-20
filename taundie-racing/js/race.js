/* Taundie Racing Legends — race engine: physics, AI, traffic, effects, HUD */
'use strict';

/* ---------- Input ---------- */
TRL.Input = (() => {
  const keys = {};
  const touch = { left: false, right: false, gas: false, brake: false, nitro: false, up: false, down: false };
  const pressed = new Set();
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (!keys[e.code]) pressed.add(e.code);
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && TRL.Race.active()) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; });
  return {
    // Keys follow the hotkeys chosen in Settings (TRL.keys)
    get throttle() { return keys[TRL.keys().up] || keys.ArrowUp || touch.gas ? 1 : 0; },
    get brake() { return keys[TRL.keys().down] || keys.ArrowDown || touch.brake ? 1 : 0; },
    get steer() { const k = TRL.keys(); return ((keys[k.right] || keys.ArrowRight || touch.right) ? 1 : 0) - ((keys[k.left] || keys.ArrowLeft || touch.left) ? 1 : 0); },
    get nitro() { return !!(TRL.keys().nitro.some(c => keys[c]) || touch.nitro); },
    get handbrake() { return TRL.keys().drift.some(c => keys[c]); },
    get fly() { const k = TRL.keys(); return ((keys[k.flyUp] || touch.up) ? 1 : 0) - ((keys[k.flyDown] || touch.down) ? 1 : 0); },
    consume(code) { if (pressed.has(code)) { pressed.delete(code); return true; } return false; },
    clearPressed() { pressed.clear(); },
    press(code) { pressed.add(code); },
    touch,
  };
})();

/* ---------- Particles ---------- */
TRL.Particles = function (max, additive, color) {
  const pos = new Float32Array(max * 3), size = new Float32Array(max), alpha = new Float32Array(max), col = new Float32Array(max * 3);
  const vel = new Float32Array(max * 3), life = new Float32Array(max), maxLife = new Float32Array(max), grow = new Float32Array(max), grav = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: TRL.glowTex() }, scale: { value: 600 } },
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying float vA; varying vec3 vC;
      uniform float scale;
      void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying float vA; varying vec3 vC;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`,
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let head = 0;
  const c = new THREE.Color(color || '#ffffff');
  this.points = points;
  this.emit = (x, y, z, vx, vy, vz, s, l, g = 0, gr = 1.5, cc) => {
    const i = head; head = (head + 1) % max;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    size[i] = s; life[i] = l; maxLife[i] = l; grav[i] = g; grow[i] = gr;
    const k = cc || c; col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b;
  };
  this.update = dt => {
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      life[i] -= dt;
      const t = Math.max(0, life[i] / maxLife[i]);
      vel[i * 3 + 1] -= grav[i] * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      size[i] += grow[i] * dt;
      alpha[i] = additive ? t : t * t * 0.32;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.size.needsUpdate = true;
    geo.attributes.alpha.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  };
  this.setScale = h => { mat.uniforms.scale.value = h * 0.9; };
};

/* ---------- Skid marks ---------- */
TRL.Skids = function (max) {
  const pos = new Float32Array(max * 4 * 3);
  const idx = [];
  for (let q = 0; q < max; q++) { const a = q * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  let head = 0;
  this.mesh = mesh;
  this.add = (x0, y0, z0, x1, y1, z1, w) => {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l * w, nz = dx / l * w;
    const q = head; head = (head + 1) % max;
    pos.set([x0 - nx, y0, z0 - nz, x0 + nx, y0, z0 + nz, x1 - nx, y1, z1 - nz, x1 + nx, y1, z1 + nz], q * 12);
    geo.attributes.position.needsUpdate = true;
  };
};

/* ---------- Race ---------- */
TRL.Race = (() => {
  let R = null;
  const $ = id => document.getElementById(id);
  const tmpV = new THREE.Vector3();

  function active() { return !!R; }

  function carPhysics(def) {
    const vmax = TRL.effTop(def) / TRL.KPH_SCALE; // includes the player's upgrades
    return {
      vmax,
      accel: 5.5 + def.accel * 0.13,
      brake: 14 + TRL.BRAKING * 0.22,
      turn: 1.75 * (0.62 + def.handling / 260),
      grip: 6 + def.handling * 0.05,
    };
  }

  // AI speed profile for a given lateral grip
  function speedProfile(track, vmax, aLat) {
    const P = track.P, N = P.N, v = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let c = 0; for (let k = -6; k <= 6; k++) c = Math.max(c, Math.abs(P.curv[(i + k + N) % N]));
      v[i] = Math.min(vmax, Math.sqrt(aLat / Math.max(c, 1e-4)));
    }
    const dec = 16;
    for (let pass = 0; pass < 2; pass++) for (let k = N - 1; k >= 0; k--) {
      const nx = v[(k + 1) % N]; v[k] = Math.min(v[k], Math.sqrt(nx * nx + 2 * dec * P.ds));
    }
    return v;
  }

  function estimateLap(track, profile) {
    let t = 0; for (let i = 0; i < track.P.N; i++) t += track.P.ds / Math.max(5, profile[i]);
    return t;
  }

  function makeOpponents(event, env) {
    let pool = TRL.CARS.filter(c => c.id !== 'monarch' && c.rarity !== 'Secret' && !c.limited && !c.addonFor && !c.codeOnly);
    const tall = pool.filter(c => TRL.rideHeight(c) >= TRL.TALL); // offroad: mostly pickups and SUVs
    const names = TRL.DRIVERS.slice().sort(() => Math.random() - 0.5);
    const paints = TRL.PARTS.paint.filter(pp => pp.color);
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const out = [];
    for (let k = 0; k < 7; k++) {
      if (event.obstacles) pool = k < 5 ? tall : TRL.CARS.filter(c => c.id !== 'monarch' && c.rarity !== 'Secret' && !c.limited && !c.addonFor && !c.codeOnly);
      const near = pool.slice().sort((a, b) => Math.abs(a.top - event.ai) - Math.abs(b.top - event.ai)).slice(0, 3);
      const cands = near.concat(pool.filter(c => !near.includes(c) && c.top >= event.ai * 0.8 && c.top <= event.ai * 1.3));
      out.push({
        name: names[k], carId: pick(cands).id, skill: 0.9 + (k / 7) * 0.1 + Math.random() * 0.03,
        custom: {
          paint: Math.random() < 0.4 ? 'factory' : pick(paints).id, wheels: pick(TRL.PARTS.wheels).id, spoiler: pick(TRL.PARTS.spoiler).id,
          kit: TRL.PARTS.kit[Math.floor(Math.random() * 4)].id, tint: 'dark',
          neon: env === 'City' ? TRL.PARTS.neon[1 + Math.floor(Math.random() * 5)].id : 'off', number: String(1 + Math.floor(Math.random() * 98)), decal: TRL.PARTS.decal[Math.floor(Math.random() * 5)].id,
        },
      });
    }
    return out;
  }

  function start(opts) {
    const { event, trackId, laps, type, renderer, camera, onFinish, quality } = opts;
    const S = TRL.state;
    const def = TRL.trackById(trackId);
    const scene = new THREE.Scene();
    const track = TRL.Track.build(def, renderer, quality);
    scene.add(track.group);
    scene.fog = track.fog;
    scene.environment = track.envMap;
    scene.background = new THREE.Color(track.env.fog);

    const fx = {
      smoke: new TRL.Particles(quality === 'low' ? 220 : 500, false, def.env === 'Desert' ? '#d8bf90' : (def.env === 'City' ? '#9a98b0' : '#c4c6cc')),
      sparks: new TRL.Particles(200, true, '#ffb040'),
      boost: new TRL.Particles(240, true, '#66c8ff'),
      skids: new TRL.Skids(quality === 'low' ? 600 : 1600),
    };
    scene.add(fx.smoke.points, fx.sparks.points, fx.boost.points, fx.skids.mesh);

    const isTT = type === 'time';
    const nAI = isTT ? 0 : 7;
    const aiVmax = Math.min(event.ai, event.speedCap || Infinity) / TRL.KPH_SCALE;
    const aiProfile = speedProfile(track, aiVmax, 34 + event.ai * 0.04);
    const cars = [];

    // Grid slots: 2 columns, behind the line
    const playerSlot = isTT ? 0 : Math.min(7, 4 + Math.floor(Math.random() * 3));
    const slotPos = k => { const row = Math.floor(k / 2), col = k % 2; return { s: track.L - 12 - row * 10, off: (col ? 1 : -1) * track.hw * 0.42 }; };

    // Player
    const pDef = TRL.carById(S.active);
    const pModel = TRL.Models.build(pDef, S.custom[S.active]);
    scene.add(pModel);
    const p = Object.assign({ isPlayer: true, name: 'YOU', def: pDef, model: pModel, canFly: !!pDef.shape.canFly, alt: 0 }, carPhysics(pDef));
    if (event.speedCap) p.vmax = Math.min(p.vmax, event.speedCap / TRL.KPH_SCALE);
    cars.push(p);
    track.flyBorder.visible = p.canFly;

    // AI opponents
    const opps = opts.opponents || makeOpponents(event, def.env);
    for (let k = 0; k < nAI; k++) {
      const o = opps[k], cdef = TRL.carById(o.carId);
      const m = TRL.Models.build(cdef, o.custom);
      scene.add(m);
      cars.push({ isPlayer: false, name: o.name, def: cdef, model: m, skill: o.skill, vmaxAI: aiVmax * o.skill * Math.min(1.08, Math.max(0.92, cdef.top / event.ai)),
        accel: 7 + event.ai * 0.025, offset: 0, targetOff: 0, offTimer: Math.random() * 3, nitroT: 0, launch: Math.random() * 0.4 });
    }
    // Assign grid slots
    const freeSlots = [0, 1, 2, 3, 4, 5, 6, 7].filter(k => k !== playerSlot);
    cars.forEach((c, ci) => {
      const sp = slotPos(c.isPlayer ? playerSlot : freeSlots[ci - 1]);
      const pt = track.pointAt(sp.s, sp.off);
      Object.assign(c, {
        x: pt.x, y: pt.y, z: pt.z, h: Math.atan2(pt.tx, pt.tz), speed: 0, latV: 0, yaw: 0, steer: 0,
        s: sp.s, d: sp.s - track.L, hint: pt.i, offset: sp.off, lat: sp.off, targetOff: sp.off, finished: false, finishTime: 0,
        nitro: c.isPlayer ? 35 : 0, boosting: false, drifting: false, wheelRot: 0, pitch: 0, roll: 0, hitCd: 0, len: c.model.userData.len, wid: c.model.userData.wid,
        lapTimes: [], lapStart: 0, lastLap: 0,
      });
    });

    // Traffic
    const traffic = [];
    if (type === 'highway' || def.env === 'City') {
      const count = type === 'highway' ? 18 : 8;
      const rnd = TRL.rng(Math.floor(Math.random() * 1e6));
      const kinds = def.env === 'City' ? ['car', 'car', 'taxi', 'taxi', 'van', 'bus'] : ['car', 'car', 'car', 'van', 'truck'];
      for (let k = 0; k < count; k++) {
        const kind = kinds[Math.floor(rnd() * kinds.length)];
        const m = TRL.Models.buildTraffic(kind, rnd);
        scene.add(m);
        const lanes = [-0.72, -0.25, 0.25, 0.72];
        const t = { kind, model: m, s: (k + 1) / (count + 1) * track.L, offset: lanes[k % 4] * track.hw, speed: (kind === 'truck' || kind === 'bus' ? 11 : 14) + rnd() * 6,
          len: m.userData.len, wid: m.userData.wid, mass: kind === 'truck' || kind === 'bus' ? 4 : 1.5, x: 0, y: 0, z: 0, h: 0, nm: 0 };
        traffic.push(t);
      }
    }

    // Turn zones for clean turn detection
    const zones = [];
    { const P = track.P; let i = 0; while (i < P.N) { if (Math.abs(P.curv[i]) > 1 / 130) { let j = i; while (j < P.N && Math.abs(P.curv[j]) > 1 / 160) j++; if (j - i > 8) zones.push([i, j]); i = j + 1; } else i++; } }

    const lapEst = estimateLap(track, aiProfile);
    R = {
      opts, event, def, type, laps, scene, track, cars, p, traffic, fx, renderer, camera, onFinish,
      phase: 'intro', t: 0, introT: 0, countdown: 3.999, finishT: 0, aiProfile, zones, zone: null,
      cpNext: 0, cps: track.gates.map(g => g.frac),
      shake: 0, camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), camInit: false, fov: 62,
      style: 0, nearMiss: 0, cleanTurns: 0, driftDist: 0, driftCombo: 0, popups: [], wrongT: 0,
      timeTargets: isTT ? [lapEst * laps * 1.0 + 3, lapEst * laps * 1.08 + 3, lapEst * laps * 1.18 + 3] : null,
      paused: false, frame: 0, lastLapSound: -1,
      canHeli: pDef.id === 'monarch' && TRL.hasHeli(), // F parks the Monarch and switches to its helicopter
    };
    if (event.obstacles) buildObstacles();
    if (event.ramps) buildRamps();
    camera.near = 0.3; camera.far = 5000; camera.updateProjectionMatrix();
    const ex = track.exposure || 1;
    renderer.toneMappingExposure = ex * TRL.BRIGHTNESS;
    TRL.Audio.startEngine(!!pDef.electric);
    setupHUD();
    track.setLights(0);
    return R;
  }

  /* ---------- HUD ---------- */
  function setupHUD() {
    $('hud').hidden = false;
    $('hudAlt').hidden = !R.p.canFly;
    document.body.classList.toggle('flycar', !!R.p.canFly);
    document.body.classList.toggle('canheli', !!R.canHeli);
    document.body.classList.toggle('wheelcar', R.p.def.id === 'wheel');
    document.body.classList.toggle('convcar', !!R.p.model.userData.conv);
    $('hudLapBox').hidden = R.laps <= 1 && R.type !== 'circuit';
    $('hudPosBox').hidden = R.type === 'time';
    $('hudTarget').hidden = R.type !== 'time';
    $('hudEvent').textContent = R.event.name;
    $('hudTrack').textContent = R.def.name;
    $('hudUnit').textContent = TRL.speedUnit();
    const mm = $('minimap'); const ctx = mm.getContext('2d');
    R.mmCtx = ctx;
    const b = R.track.bounds, pad = 14;
    const w = mm.width, h = mm.height;
    const sc = Math.min((w - pad * 2) / (b.maxX - b.minX), (h - pad * 2) / (b.maxZ - b.minZ));
    R.mm = { sc, ox: w / 2 - (b.minX + b.maxX) / 2 * sc, oz: h / 2 - (b.minZ + b.maxZ) / 2 * sc };
    // Pre-render track path
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const g = off.getContext('2d');
    g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); R.track.minimap.forEach(([x, z], k) => { const X = R.mm.ox + x * sc, Y = R.mm.oz + z * sc; k ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
    path(); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 9; g.stroke();
    path(); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4; g.stroke();
    // Start/finish line: green bar across the track
    const P = R.track.P, sx = R.mm.ox + P.px[0] * sc, sz = R.mm.oz + P.pz[0] * sc;
    g.save(); g.translate(sx, sz); g.rotate(Math.atan2(P.tz[0], P.tx[0]) + Math.PI / 2);
    g.fillStyle = '#000'; g.fillRect(-8, -3, 16, 6); g.fillStyle = '#2bdc5c'; g.fillRect(-7, -2, 14, 4); g.restore();
    R.mmBg = off;
    $('hudPopups').innerHTML = '';
    $('hudBig').textContent = '';
    $('hudWrong').hidden = true;
  }

  function popup(text, cls = '') {
    const el = document.createElement('div');
    el.className = 'popup ' + cls; el.textContent = text;
    const box = $('hudPopups');
    while (box.children.length >= 3) box.firstChild.remove();
    box.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
  function bigText(text, cls = '') {
    const el = $('hudBig'); el.className = 'hud-big ' + cls; el.textContent = text;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  }

  function positions() {
    return R.cars.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1; if (b.finished) return 1;
      return b.d - a.d;
    });
  }

  function drawHUD() {
    const p = R.p;
    const kph = Math.abs(p.speed) * TRL.KPH_SCALE;
    $('hudSpeed').textContent = TRL.fmtSpeed(kph);
    $('hudTime').textContent = TRL.fmtTime(Math.max(0, R.t));
    // Race progress: share of the full race distance covered
    const prog = p.finished && !p.timeUp ? 100 : Math.max(0, Math.min(100, p.d / (R.laps * R.track.L) * 100));
    const progTxt = Math.floor(prog) + '%';
    if ($('hudProgTxt').textContent !== progTxt) { $('hudProgTxt').textContent = progTxt; $('hudProg').setAttribute('aria-valuenow', Math.floor(prog)); }
    $('hudProgFill').style.width = prog.toFixed(1) + '%';
    const lap = Math.min(R.laps, Math.max(1, Math.floor(p.d / R.track.L) + 1));
    $('hudLap').textContent = lap + '/' + R.laps;
    const pos = positions(); const myPos = pos.indexOf(p) + 1;
    $('hudPos').textContent = myPos; $('hudPosOf').textContent = '/' + R.cars.length;
    if (R.timeTargets) {
      const medals = ['GOLD', 'SILVER', 'BRONZE'];
      let k = R.timeTargets.findIndex(t => R.t <= t);
      $('hudTarget').innerHTML = k < 0 ? '<b>NO MEDAL</b><span>keep pushing</span>' : `<b class="m${k}">${medals[k]}</b><span>${TRL.fmtTime(R.timeTargets[k])}</span>`;
    }
    // Nitro
    $('nitroFill').style.transform = `scaleX(${p.nitro / 100})`;
    $('nitroBar').classList.toggle('active', p.boosting);
    $('nitroBar').classList.toggle('ready', p.nitro >= 25);
    // Speed gauge
    const g = $('gauge').getContext('2d'), W = 220, H = 220;
    g.clearRect(0, 0, W, H);
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, r = 92;
    g.lineWidth = 12; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(110, 110, r, a0, a1); g.stroke();
    const f = Math.min(1, kph / Math.max(200, p.def.top * 1.25));
    const grd = g.createLinearGradient(0, 220, 220, 0); grd.addColorStop(0, '#e8b64a'); grd.addColorStop(1, p.boosting ? '#5fd4ff' : '#ff4b3a');
    g.strokeStyle = grd; g.beginPath(); g.arc(110, 110, r, a0, a0 + (a1 - a0) * f); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.35)';
    for (let k = 0; k <= 10; k++) { const a = a0 + (a1 - a0) * k / 10; g.beginPath(); g.moveTo(110 + Math.cos(a) * 76, 110 + Math.sin(a) * 76); g.lineTo(110 + Math.cos(a) * 82, 110 + Math.sin(a) * 82); g.stroke(); }
    // Gear
    const gear = p.speed < -0.5 ? 'R' : (Math.abs(p.speed) < 0.5 ? (p.def.electric ? 'P' : 'N') : (p.def.electric ? 'EV' : String(Math.min(7, 1 + Math.floor(Math.abs(p.speed) / p.vmax * 6.5)))));
    $('hudGear').textContent = gear;
    if (p.canFly) $('hudAlt').textContent = 'ALT ' + Math.round(p.alt || 0) + 'm';
    // Minimap every other frame
    if (R.frame % 2 === 0) {
      const c = R.mmCtx, mm = R.mm;
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      c.drawImage(R.mmBg, 0, 0);
      // Checkpoints in yellow; the next one is bigger and pulses
      R.track.gates.forEach((gate, gi) => {
        const next = gi === R.cpNext && !R.p.finished;
        const r = next ? 4.5 + Math.sin(R.t * 8) * 1 : 3;
        c.fillStyle = next ? '#ffe14a' : 'rgba(255,225,74,0.75)'; c.strokeStyle = '#000'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(mm.ox + R.track.P.px[gate.i] * mm.sc, mm.oz + R.track.P.pz[gate.i] * mm.sc, r, 0, 7); c.fill(); c.stroke();
      });
      for (const t of R.traffic) { c.fillStyle = 'rgba(200,200,200,0.6)'; c.fillRect(mm.ox + t.x * mm.sc - 1.5, mm.oz + t.z * mm.sc - 1.5, 3, 3); }
      for (const car of R.cars) {
        if (car === p) continue;
        c.fillStyle = '#ff3b30'; c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); c.arc(mm.ox + car.x * mm.sc, mm.oz + car.z * mm.sc, 3.5, 0, 7); c.fill(); c.stroke();
      }
      const X = mm.ox + p.x * mm.sc, Y = mm.oz + p.z * mm.sc;
      // You: blue dot with a white ring and a small pointer showing your direction
      c.save(); c.translate(X, Y); c.rotate(-p.h + Math.PI);
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 10); c.lineTo(3.5, 4); c.lineTo(-3.5, 4); c.closePath(); c.fill();
      c.restore();
      c.fillStyle = '#2f8bff'; c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.arc(X, Y, 5, 0, 7); c.fill(); c.stroke();
    }
  }

  /* ---------- Speed lines overlay ---------- */
  function drawSpeedLines(intensity, boost) {
    const cv = $('fx'), g = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    if (intensity <= 0.02) return;
    const n = Math.floor(18 + intensity * 40);
    const cx = w / 2, cy = h * 0.46;
    g.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = Math.max(w, h) * (0.32 + Math.random() * 0.25);
      const len = (60 + Math.random() * 160) * intensity * (w / 1200 + 0.5);
      g.strokeStyle = boost ? `rgba(120,210,255,${0.25 + Math.random() * 0.35 * intensity})` : `rgba(255,255,255,${0.12 + Math.random() * 0.25 * intensity})`;
      g.lineWidth = 1 + Math.random() * 2.5;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len)); g.stroke();
    }
  }

  /* ---------- Update ---------- */
  function update(dtRaw) {
    if (!R || R.paused) return;
    const dt = Math.min(dtRaw, 1 / 30);
    R.frame++;
    const In = TRL.Input;

    // The WHEEL's abilities: C explosion, X ghost toggle, Z chicken nuggies. Its camera button moves to V
    const wheelCar = R.p.def.id === 'wheel';
    if (In.consume('KeyV')) cycleCamera(); // V is the camera key for every car
    // Convertibles: C (or the top button) folds the roof away or puts it back up
    if (!wheelCar && In.consume('KeyC') && R.p.model.userData.conv && !R.p.finished && R.phase !== 'intro') toggleTop(R.p);
    if (wheelCar) {
      const on = R.phase === 'racing' && !R.p.finished;
      if (In.consume('KeyC') && on) wheelBlast(R.p);
      if (In.consume('KeyX') && on) setGhost(R.p, !R.p.ghost);
      if (In.consume('KeyZ')) bigText('CHICKEN NUGGIES', 'nuggies');
    }

    if (R.phase === 'intro') {
      R.introT += dt;
      if (R.introT > 1.6) { R.phase = 'countdown'; R.lastBeep = 4; }
    } else if (R.phase === 'countdown') {
      R.countdown -= dt;
      const n = Math.ceil(R.countdown);
      if (n !== R.lastBeep && n >= 0) {
        R.lastBeep = n;
        if (n > 0) { bigText(String(n), 'count'); TRL.Audio.beep(false); R.track.setLights(Math.min(5, (4 - n) * 2 - 1)); }
      }
      if (R.countdown <= 0) {
        R.phase = 'racing'; R.t = 0; bigText('GO!', 'go'); TRL.Audio.beep(true); R.track.setLights(-1);
        if (R.canHeli) popup('PRESS F TO FLY THE HELICOPTER', 'good');
        R.cars.forEach(c => { c.lapStart = 0; });
      }
    } else if (R.phase === 'racing' || R.phase === 'finished') {
      R.t += dt;
    }

    const racing = R.phase === 'racing' || R.phase === 'finished';
    // Player
    const p = R.p;
    if (!p.finished) {
      if (In.consume(TRL.keys().reset)) resetCar(p);
      if (In.consume('KeyF') && R.canHeli && racing) launchHeli(p);
      playerPhysics(p, dt, racing ? In.throttle : 0, racing ? In.brake : 0, In.steer, racing && In.nitro, racing ? In.handbrake : false, R.phase === 'countdown' ? In.throttle : 0);
    } else {
      // Autopilot after finishing
      aiDrivePlayer(p, dt);
    }
    // AI
    for (const c of R.cars) if (!c.isPlayer) aiUpdate(c, dt, racing);
    for (const t of R.traffic) trafficUpdate(t, dt);
    collisions(dt);
    if (R.obstacles || R.ramps) extrasUpdate(dt);
    progress(dt);
    updateModels(dt);
    R.fx.smoke.update(dt); R.fx.sparks.update(dt); R.fx.boost.update(dt);
    updateCamera(dt);
    R.track.update(R.t + R.introT, R.camera);

    // Audio
    const sr = Math.min(1.2, Math.abs(p.speed) / p.vmax);
    const gears = 6, gpos = sr * gears, gearIdx = Math.min(gears - 1, Math.floor(gpos));
    const rpm = R.phase === 'countdown' ? (In.throttle ? 0.75 + Math.random() * 0.1 : 0.12) : Math.min(1, 0.18 + (gpos - gearIdx) * 0.7 + gearIdx * 0.03);
    if (R.lastGear !== undefined && gearIdx > R.lastGear && !p.def.electric) TRL.Audio.shift();
    R.lastGear = gearIdx;
    TRL.Audio.updateEngine(rpm, (In.throttle && racing) || p.boosting ? 1 : 0.2, sr, Math.min(1, Math.abs(p.latV) / 10 + (p.skidBrake ? 0.5 : 0)), p.boosting);

    // Daily task stats: top speed and cars passed
    if (R.phase === 'racing' && !p.finished) {
      R.topKph = Math.max(R.topKph || 0, Math.abs(p.speed) * TRL.KPH_SCALE);
      if (R.type !== 'time') {
        const pos = positions().indexOf(p) + 1;
        if (R.lastPos && pos < R.lastPos) R.passes = (R.passes || 0) + (R.lastPos - pos);
        R.lastPos = pos;
      }
    }
    drawHUD();
    const intensity = Math.max(0, (Math.abs(p.speed) - 30) / 45) + (p.boosting ? 0.6 : 0);
    drawSpeedLines(Math.min(1.2, intensity), p.boosting);

    if (R.phase === 'finished') {
      R.finishT += dt;
      if (R.finishT > 3.2 && !R.done) { R.done = true; finishRace(); }
    }
  }

  /* ---------- Extra races: offroad obstacles and jump ramps ---------- */
  function buildObstacles() {
    const T = R.track, hw = T.hw, list = [], rnd = TRL.rng(4242);
    const rockMat = new THREE.MeshPhongMaterial({ color: '#8a6e52', shininess: 0, flatShading: true }), logMat = new THREE.MeshLambertMaterial({ color: '#6b4a2a' });
    const rockGeo = new THREE.DodecahedronGeometry(1, 0), logGeo = new THREE.CylinderGeometry(0.35, 0.4, 1, 10).rotateZ(Math.PI / 2);
    for (let sv = 140, k = 0; sv < T.L - 90; sv += 80 + rnd() * 50, k++) {
      // Rock gardens and logs covering about two thirds of the road, alternating sides: tall cars drive over, low cars weave round or get stuck
      const full = k % 5 === 4, off = full ? 0 : (k % 2 ? 1 : -1) * hw * 0.32, w = full ? hw * 2 : hw * 1.36, len = 9;
      list.push({ s0: sv, s1: sv + len, off, w });
      const g = new THREE.Group();
      if (full || k % 3 === 0) for (const dz of [2.5, 6.5]) { // logs across the road
        const pt = T.pointAt(sv + dz, off), log = new THREE.Mesh(logGeo, logMat);
        log.scale.set(w * 0.95, 1, 1); log.position.set(pt.x, pt.y + 0.35, pt.z); log.rotation.y = Math.atan2(pt.tx, pt.tz); g.add(log);
      }
      else for (let r = 0; r < 18; r++) {
        const pt = T.pointAt(sv + rnd() * len, off + (rnd() - 0.5) * w * 0.9), sc = 0.55 + rnd() * 0.6;
        const m = new THREE.Mesh(rockGeo, rockMat); m.scale.set(sc * 1.3, sc, sc * 1.2); m.rotation.set(rnd() * 3, rnd() * 3, 0); m.position.set(pt.x, pt.y + sc * 0.5, pt.z); g.add(m);
      }
      R.scene.add(g);
    }
    R.obstacles = list;
    if (TRL.rideHeight(R.p.def) < TRL.TALL) setTimeout(() => { if (R) popup('LOW CAR: STEER AROUND THE ROCKS AND LOGS!', 'warn'); }, 2500);
  }
  function buildRamps() {
    const T = R.track, hw = T.hw, list = [], rnd = TRL.rng(777);
    const tex = TRL.canvasTex(64, 64, g => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#111' : '#ffcc1a'; g.beginPath(); g.moveTo(k * 16 - 32, 64); g.lineTo(k * 16 - 16, 64); g.lineTo(k * 16 + 16, 0); g.lineTo(k * 16, 0); g.fill(); } });
    const mat = new THREE.MeshLambertMaterial({ map: tex }), side = new THREE.MeshLambertMaterial({ color: '#2a2a2e' });
    const RL = 9, RH = 1.5, RW = 6.5;
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(RL, 0); shape.lineTo(RL, RH); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: RW, bevelEnabled: false }); geo.translate(0, 0, -RW / 2); geo.rotateY(-Math.PI / 2);
    for (let sv = 180; sv < T.L - 120; sv += 200 + rnd() * 120) {
      const off = (rnd() - 0.5) * hw * 1.1, pt = T.pointAt(sv, off);
      const m = new THREE.Mesh(geo, [side, mat]); m.position.set(pt.x, pt.y, pt.z); m.rotation.y = Math.atan2(pt.tx, pt.tz); R.scene.add(m);
      list.push({ s0: sv, s1: sv + RL, off, w: RW, h: RH });
    }
    R.ramps = list;
  }
  function extrasUpdate(dt) {
    const L = R.track.L;
    for (const c of R.cars) {
      if (c.finished && !c.isPlayer) continue;
      const sv = ((c.s % L) + L) % L, lat = c.isPlayer ? c.lat : c.offset, low = TRL.rideHeight(c.def) < TRL.TALL;
      // Rocks and logs
      if (R.obstacles && !(c.alt > 1)) {
        const hit = R.obstacles.find(o => sv >= o.s0 && sv <= o.s1 && Math.abs(lat - o.off) < o.w / 2 + 0.3);
        if (hit) {
          if (low) { c.speed = Math.min(c.speed, 4.5); if (c.isPlayer) { R.shake = Math.max(R.shake, 0.25); if (!c.stuckMsg) { c.stuckMsg = true; popup('STUCK! LOW CARS CRAWL OVER ROCKS', 'warn'); } } }
          else { c.speed *= 1 - 0.35 * dt; if (c.isPlayer) R.shake = Math.max(R.shake, 0.12); }
        } else if (c.isPlayer) c.stuckMsg = false;
      }
      // Jump ramps: rising on the ramp, then launched off the end with a boost
      let rampY = 0;
      if (R.ramps) {
        const r = R.ramps.find(o => sv >= o.s0 && sv <= o.s1 + 1.5 && Math.abs(lat - o.off) < o.w / 2);
        if (r && !(c.air > 0)) {
          rampY = r.h * Math.min(1, (sv - r.s0) / (r.s1 - r.s0));
          if (sv > r.s1 - 0.6 && c.speed > 8) {
            c.air = r.h; c.airV = 4 + c.speed * 0.07;
            c.speed = Math.min(c.speed * 1.15, (c.vmax || c.vmaxAI || c.speed) * 1.25);
            if (c.isPlayer) { c.nitro = Math.min(100, c.nitro + 30); R.style += 200; popup('RAMP JUMP! +BOOST +NITRO', 'good'); TRL.Audio.shift(); }
          }
        }
        if (c.air > 0) { c.airV -= 24 * dt; c.air += c.airV * dt; if (c.air <= 0) { c.air = 0; if (c.isPlayer) { R.shake = Math.max(R.shake, 0.3); TRL.Audio.scrape(); } } }
      }
      c.yOff = Math.max(rampY, c.air || 0);
    }
  }

  /* Convertible mode: 5 second cooldown, roof folds back into the car (or rises out of it) */
  function toggleTop(p) {
    const cv = p.model.userData.conv;
    const wait = (p.topCd || 0) - performance.now() / 1000;
    if (wait > 0) { popup(`WAIT ${Math.ceil(wait)}s TO SWITCH THE TOP`, 'warn'); return; }
    if (cv.anim) return;
    p.topCd = performance.now() / 1000 + 5;
    cv.anim = { t: 0, toOpen: !cv.open };
    cv.open = !cv.open;
    TRL.state.convTop[p.def.id] = cv.open ? 'open' : 'roof'; TRL.save();
    popup(cv.open ? 'ROOF DOWN · CONVERTIBLE MODE' : 'ROOF UP', 'good');
    TRL.Audio.shift();
    const rnd = () => Math.random() - 0.5, col = new THREE.Color('#bfe6ff');
    for (let k = 0; k < 40; k++) R.fx.boost.emit(p.x + rnd() * 2, p.y + 1.4, p.z + rnd() * 2, rnd() * 4, 1 + Math.random() * 2, rnd() * 4, 0.9, 0.6, -0.5, 2, col);
  }
  function animTop(cv, dt) {
    const a = cv.anim, D = 0.9; a.t += dt;
    const k = Math.min(1, a.t / D), e = k * k * (3 - 2 * k), f = a.toOpen ? e : 1 - e; // f: 0 = roof up, 1 = folded away
    const r = cv.roofG;
    r.visible = f < 0.98; r.rotation.x = -f * 2.1; r.scale.set(1, 1 - f * 0.8, 1 - f * 0.55); r.position.y = cv.roofY0 + Math.sin(f * Math.PI) * 0.18;
    cv.openG.visible = f > 0.5; cv.openG.scale.setScalar(0.6 + 0.4 * Math.min(1, Math.max(0, (f - 0.5) * 2)));
    if (k >= 1) { cv.anim = null; r.rotation.x = 0; r.scale.set(1, 1, 1); r.position.y = cv.roofY0; r.visible = !cv.open; cv.openG.visible = cv.open; cv.openG.scale.setScalar(1); }
  }

  /* WHEEL ability: a big explosion that blows up every rival or traffic car within a few meters */
  const BLAST_R = 9, orange = new THREE.Color('#ff8a1a'), yellow = new THREE.Color('#ffe066');
  function wheelBlast(p) {
    if (R.t < (p.blastCd || 0)) return;
    p.blastCd = R.t + 0.8;
    const x = p.x, y = p.y, z = p.z, rnd = () => Math.random() - 0.5;
    R.shake = Math.max(R.shake, 1.3);
    TRL.Audio.crash(1); setTimeout(() => TRL.Audio.crash(0.8), 90);
    const fl = $('hudFlash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
    for (let k = 0; k < 140; k++) R.fx.sparks.emit(x, y + 1, z, rnd() * 34, Math.random() * 20, rnd() * 34, 0.7, 0.5 + Math.random() * 0.6, 9, -0.2, k % 2 ? orange : yellow);
    for (let k = 0; k < 60; k++) R.fx.boost.emit(x + rnd() * 3, y + 1 + Math.random() * 2, z + rnd() * 3, rnd() * 10, Math.random() * 7, rnd() * 10, 3.2, 0.5 + Math.random() * 0.4, -1, 4, k % 3 ? orange : yellow);
    for (let k = 0; k < 50; k++) R.fx.smoke.emit(x + rnd() * 5, y + 1, z + rnd() * 5, rnd() * 9, 2 + Math.random() * 5, rnd() * 9, 3, 1.8 + Math.random(), -0.6, 4);
    let n = 0;
    const inRange = o => Math.hypot(o.x - x, o.z - z, (o.y || 0) - y) < BLAST_R;
    for (const c of R.cars) {
      if (c.isPlayer || c.finished || c.blownT > 0 || !inRange(c)) continue;
      c.blownT = c.blownMax = 3.5; c.speed = 0; n++;
      sparks(c.x, c.y + 0.8, c.z, 30);
    }
    for (const t of R.traffic) {
      if (!inRange(t)) continue;
      n++; sparks(t.x, t.y + 1, t.z, 30);
      for (let k = 0; k < 12; k++) R.fx.smoke.emit(t.x, t.y + 1, t.z, rnd() * 6, Math.random() * 4, rnd() * 6, 2.4, 1.4, -0.4, 3);
      t.s = R.p.s + 300 + Math.random() * 300; // blown off the road
    }
    popup(n ? `KABOOM! ${n} CAR${n > 1 ? 'S' : ''} EXPLODED` : 'KABOOM!', n ? 'good' : 'warn');
    if (n) { R.style += 300 * n; }
  }
  /* WHEEL ability: ghost mode, see-through and passing straight through cars, traffic and walls */
  function setGhost(p, on) {
    p.ghost = on;
    const m = p.model;
    if (!m.userData.ownMats) { // own copies so other cars sharing materials stay solid
      m.traverse(o => { if (o.isMesh && o.material) o.material = o.material.clone(); });
      m.userData.ownMats = true;
    }
    m.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const mt = o.material;
      if (mt.userData.baseOpacity === undefined) { mt.userData.baseOpacity = mt.opacity; mt.userData.baseTransparent = mt.transparent; }
      mt.transparent = on ? true : mt.userData.baseTransparent;
      mt.opacity = on ? mt.userData.baseOpacity * 0.35 : mt.userData.baseOpacity;
      mt.needsUpdate = true;
    });
    popup(on ? 'GHOST MODE ON' : 'GHOST MODE OFF', on ? 'good' : '');
  }

  /* Monarch -> helicopter: the limo stops and stays parked where it is, and you carry on flying its helicopter */
  function launchHeli(p) {
    R.canHeli = false; document.body.classList.remove('canheli');
    const limo = p.model, hdef = TRL.carById('heli');
    if (limo.userData.roofHeli) limo.userData.roofHeli.visible = false; // it just took off
    limo.userData.rotor = null; limo.userData.tailRotor = null;
    R.parked = limo; // stays in the scene, frozen where the Monarch stopped
    const m = TRL.Models.build(hdef, TRL.state.custom.heli || TRL.defaultCustom());
    R.scene.add(m);
    Object.assign(p, carPhysics(hdef), { def: hdef, model: m, canFly: true, minAlt: 1.2, alt: Math.max(p.alt || 0, 2.4),
      len: m.userData.len, wid: m.userData.wid, drifting: false, boosting: false, latV: 0 });
    p.speed = Math.min(p.speed, p.vmax);
    R.track.flyBorder.visible = true;
    $('hudAlt').hidden = false; document.body.classList.add('flycar');
    TRL.Audio.stopEngine(); TRL.Audio.startEngine(true); // turbine whine instead of the V12
    popup('HELICOPTER! Q UP · E DOWN', 'good');
  }

  function resetCar(c) {
    const n = R.track.nearest(c.x, c.z, c.hint);
    const off = Math.max(-R.track.hw * 0.5, Math.min(R.track.hw * 0.5, n.lat));
    const pt = R.track.pointAt(n.s, off);
    c.x = pt.x; c.z = pt.z; c.y = pt.y; c.h = Math.atan2(pt.tx, pt.tz); c.speed = 0; c.latV = 0; c.yaw = 0; c.drifting = false; c.alt = 0;
    popup('RESET', 'warn');
  }

  function playerPhysics(c, dt, throttle, brake, steerIn, nitroIn, handbrake, revOnly) {
    const T = R.track;
    // Nitro
    if (nitroIn && c.nitro > 2 && throttle) {
      if (!c.boosting) { if (c.nitro >= 10) { c.boosting = true; TRL.Audio.boostStart(); } }
    } else c.boosting = false;
    if (c.boosting) { c.nitro = Math.max(0, c.nitro - 28 * dt); if (c.nitro <= 0) c.boosting = false; }

    const n = T.nearest(c.x, c.z, c.hint); c.hint = n.i;
    const onShoulder = Math.abs(n.lat) > T.hw;
    const vmax = c.vmax * (c.boosting ? 1.25 : 1) * (onShoulder ? 0.82 : 1);

    // Longitudinal
    let a = 0;
    if (throttle && c.speed >= -0.5) {
      const r = Math.max(0, c.speed / vmax);
      a = c.accel * Math.max(0, 1 - Math.pow(r, 2.2)) * (c.speed < 8 ? 1.25 : 1);
      if (c.boosting) a += 16;
    } else if (brake) {
      if (c.speed > 0.5) a = -c.brake; else a = -6;
    } else if (throttle && c.speed < 0) a = c.brake;
    if (!throttle && !brake) a = -(1.2 + Math.abs(c.speed) * 0.025) * Math.sign(c.speed);
    if (c.speed > vmax) a = Math.min(a, -(c.speed - vmax) * 1.4);
    c.speed += a * dt;
    if (c.speed < -9) c.speed = -9;
    if (!throttle && !brake && Math.abs(c.speed) < 0.3) c.speed = 0;
    c.accelNow = a;
    c.skidBrake = brake && c.speed > 12;

    // Steering
    const steerRate = steerIn !== 0 ? 5.5 : 9;
    c.steer += (steerIn - c.steer) * Math.min(1, steerRate * dt);
    const sp = Math.abs(c.speed);
    const sf = Math.min(1, sp / 5) * (1 - 0.42 * Math.min(1, sp / 70));
    let yaw = -c.steer * c.turn * sf * Math.sign(c.speed || 1);

    // Drift state
    if (!c.drifting && sp > 14 && Math.abs(c.steer) > 0.5 && (handbrake || (brake && throttle) || (brake && sp > 20))) { c.drifting = true; c.driftT = 0; }
    if (!c.drifting && sp > c.vmax * 0.8 && Math.abs(steerIn) > 0.9) { c.hardSteerT = (c.hardSteerT || 0) + dt; if (c.hardSteerT > 0.45) { c.drifting = true; c.driftT = 0; } } else if (Math.abs(steerIn) < 0.9) c.hardSteerT = 0;
    if (c.drifting) {
      c.driftT += dt;
      if (Math.abs(c.steer) < 0.15 || sp < 9 || (c.driftT > 0.6 && Math.abs(c.latV) < 1.2)) { c.drifting = false; endDrift(); }
    }
    if (c.drifting) yaw *= 1.4;
    c.yaw = yaw;
    c.h += yaw * dt;

    // Lateral slip
    const grip = c.drifting ? 1.6 : c.grip;
    c.latV += yaw * c.speed * (c.drifting ? 0.85 : 0.22) * dt;
    c.latV *= Math.exp(-grip * dt);
    if (c.drifting) {
      c.speed -= Math.abs(c.latV) * 0.08 * dt;
      const k = Math.min(1, Math.abs(c.latV) / 8);
      c.nitro = Math.min(100, c.nitro + 20 * k * dt);
      R.driftCombo += sp * k * dt * 0.5;
    }
    // Build nitro by driving fast
    if (sp > c.vmax * 0.72 && !c.boosting) c.nitro = Math.min(100, c.nitro + 2.5 * dt);

    // Integrate
    const fx = Math.sin(c.h), fz = Math.cos(c.h), rx = -Math.cos(c.h), rz = Math.sin(c.h);
    const px = c.x, pz = c.z;
    c.x += (fx * c.speed + rx * c.latV) * dt;
    c.z += (fz * c.speed + rz * c.latV) * dt;
    if (revOnly) { c.x = px; c.z = pz; c.speed = 0; }

    // Walls
    const n2 = T.nearest(c.x, c.z, c.hint); c.hint = n2.i;
    // Flying cars may leave the road and cut corners, up to the airspace border past the walls
    const flyingFree = c.canFly && c.alt > 1.2 && !T.inTunnel(n2.i);
    const lim = T.wallOff - c.wid / 2 - 0.1 + (flyingFree || c.ghost ? T.flyMargin : 0);
    if (Math.abs(n2.lat) > lim) {
      const side = Math.sign(n2.lat);
      const over = Math.abs(n2.lat) - lim;
      const nx = -T.P.tz[n2.i] * side, nz = T.P.tx[n2.i] * side; // outward normal
      c.x -= nx * over; c.z -= nz * over;
      // velocity in world
      let vx = fx * c.speed + rx * c.latV, vz = fz * c.speed + rz * c.latV;
      const vn = vx * nx + vz * nz;
      if (vn > 0) {
        vx -= nx * vn * 1.35; vz -= nz * vn * 1.35;
        const keep = 1 - Math.min(0.5, vn * 0.025);
        vx *= keep; vz *= keep;
        c.speed = vx * fx + vz * fz; c.latV = vx * rx + vz * rz;
        // steer car along the wall
        const th = Math.atan2(T.P.tx[n2.i], T.P.tz[n2.i]);
        let dh = th - c.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
        if (Math.abs(dh) < 1.2) c.h += dh * Math.min(1, vn * 0.04);
        if (vn > 4) impact(c, c.x + nx * c.wid / 2, c.z + nz * c.wid / 2, vn);
        else if (c.hitCd <= 0) { TRL.Audio.scrape(); c.hitCd = 0.25; sparks(c.x + nx, c.y + 0.4, c.z + nz, 3); }
        if (R.zone) R.zone.hit = true;
      }
    }
    c.hitCd -= dt;
    // Flying: Q climbs, E descends; walls still mark the course, tunnels cap the height
    if (c.canFly && !revOnly) {
      const maxA = T.inTunnel(n2.i) ? TRL.FLY.tunnelAlt : TRL.FLY.maxAlt;
      c.alt = Math.max(c.minAlt || 0, Math.min(maxA, c.alt + TRL.Input.fly * TRL.FLY.rate * dt));
      // Off the road: hover above the ground and walls until back over the track
      if (Math.abs(n2.lat) > T.wallOff - 0.5) {
        const floor = Math.max(TRL.FLY.outMin, T.groundAt(c.x, c.z) - n2.y + 3);
        if (c.alt < floor) c.alt += (floor - c.alt) * Math.min(1, dt * 6);
        if (!c.offWarned && TRL.Input.fly < 0 && c.alt <= floor + 0.5) { c.offWarned = true; popup('FLY BACK OVER THE TRACK TO LAND', 'warn'); }
      } else c.offWarned = false;
    }
    c.y = n2.y + (c.alt || 0) + (c.alt > 0.3 ? Math.sin(R.t * 3) * 0.08 : 0);
    c.slope = T.P.ty[n2.i];

    // Wrong way
    const dot = fx * T.P.tx[n2.i] + fz * T.P.tz[n2.i];
    if (dot < -0.3 && c.speed > 3) R.wrongT += dt; else R.wrongT = Math.max(0, R.wrongT - dt * 2);
    $('hudWrong').hidden = R.wrongT < 1;

    // Clean turns
    const zi = n2.i;
    if (!R.zone) {
      const z = R.zones.find(([a, b]) => zi >= a && zi < b);
      if (z) R.zone = { z, hit: false };
    } else if (zi >= R.zone.z[1] || zi < R.zone.z[0] - 5) {
      if (zi >= R.zone.z[1] && zi < R.zone.z[1] + 30 && !R.zone.hit && sp > c.vmax * 0.5) {
        R.cleanTurns++; R.style += 150; c.nitro = Math.min(100, c.nitro + 10); popup('CLEAN TURN +150', 'good');
      }
      R.zone = null;
    }

    // Effects: smoke & skids
    const slip = Math.abs(c.latV);
    const burn = throttle && sp < 9 && c.accelNow > 4;
    if ((slip > 2.2 || c.skidBrake || burn) && sp > 1 && !(c.alt > 0.3)) {
      const wheels = c.model.userData.wheels;
      for (const w of wheels) {
        if (w.userData.front && !c.skidBrake) continue;
        w.getWorldPosition(tmpV);
        const last = w.userData.lastSkid;
        if (last && R.frame - w.userData.lastFrame < 3) R.fx.skids.add(last.x, c.y + 0.03, last.z, tmpV.x, c.y + 0.03, tmpV.z, 0.16);
        w.userData.lastSkid = { x: tmpV.x, z: tmpV.z }; w.userData.lastFrame = R.frame;
        if (Math.random() < (slip > 4 || burn ? 0.5 : 0.2)) R.fx.smoke.emit(tmpV.x, c.y + 0.3, tmpV.z, (Math.random() - 0.5) * 2, 0.8 + Math.random(), (Math.random() - 0.5) * 2, 1.4, 1.1, -0.3, 3.2);
      }
    }
    // Boost particles
    if (c.boosting) {
      for (const e of c.model.userData.exhausts) {
        tmpV.copy(e); c.model.localToWorld(tmpV);
        R.fx.boost.emit(tmpV.x, tmpV.y, tmpV.z, -fx * 6 + (Math.random() - 0.5), Math.random() * 0.5, -fz * 6 + (Math.random() - 0.5), 0.9, 0.25, 0, -1.5);
      }
    }
  }

  function endDrift() {
    if (R.driftCombo > 40) {
      const pts = Math.round(R.driftCombo);
      R.style += pts; R.driftDist += pts;
      popup('DRIFT +' + pts, 'drift');
    }
    R.driftCombo = 0;
  }

  function aiDrivePlayer(c, dt) {
    const T = R.track;
    const n = T.nearest(c.x, c.z, c.hint); c.hint = n.i;
    const target = Math.min(c.vmax * 0.6, 30);
    c.speed += (target - c.speed) * Math.min(1, dt * 0.8);
    c.boosting = false;
    const pt = T.pointAt(n.s + 12, n.lat * 0.9);
    const want = Math.atan2(pt.x - c.x, pt.z - c.z);
    let dh = want - c.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    c.h += dh * Math.min(1, dt * 3);
    c.latV *= Math.exp(-6 * dt);
    c.x += Math.sin(c.h) * c.speed * dt; c.z += Math.cos(c.h) * c.speed * dt;
    c.y = n.y; c.steer = -dh; c.drifting = false;
  }

  function aiUpdate(c, dt, racing) {
    const T = R.track, P = T.P;
    if (c.blownT > 0) { // exploded by the WHEEL: out of action for a few seconds
      c.blownT -= dt; c.speed = 0;
      if (Math.random() < 0.35) R.fx.smoke.emit(c.x, c.y + 1, c.z, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, 1.8, 1.4, -0.3, 3);
      return;
    }
    const i = Math.floor(((c.s % T.L) + T.L) % T.L / P.ds) % P.N;
    let target = 0;
    if (racing) {
      if (c.launch > 0) { c.launch -= dt; }
      else {
        target = Math.min(c.vmaxAI, R.aiProfile[(i + 4) % P.N] * c.skill);
        // Rubber band: keep races exciting
        const gap = c.d - R.p.d;
        if (!R.p.finished) {
          if (gap > 120) target *= 0.92; else if (gap > 50) target *= 0.97;
          else if (gap < -150) target *= 1.06; else if (gap < -60) target *= 1.03;
        }
        // AI nitro on straights
        c.nitroT -= dt;
        if (c.nitroT <= 0 && Math.abs(P.curv[i]) < 1 / 400 && Math.random() < dt * 0.3) c.nitroT = 1.5 + Math.random() * 1.5;
        c.boosting = c.nitroT > 0;
        if (c.boosting) target *= 1.12;
        if (c.finished) target = Math.min(target, 28);
      }
    }
    // Avoid cars ahead
    const others = R.cars.concat(R.traffic);
    let blocked = null;
    for (const o of others) {
      if (o === c || o.alt > 2.2) continue;
      let dd = (o.s - c.s); if (dd < -T.L / 2) dd += T.L; if (dd > T.L / 2) dd -= T.L;
      if (dd > 0 && dd < 16 + c.speed * 0.4 && Math.abs((o.isPlayer ? o.lat : o.offset) - c.offset) < (o.wid + c.wid) / 2 + 0.6) {
        if (!blocked || dd < blocked.dd) blocked = { o, dd };
      }
    }
    c.offTimer -= dt;
    if (blocked) {
      const oOff = blocked.o.isPlayer ? blocked.o.lat : blocked.o.offset;
      const lim = T.hw - c.wid / 2 - 0.4;
      const left = oOff - (blocked.o.wid + c.wid) / 2 - 1.0, right = oOff + (blocked.o.wid + c.wid) / 2 + 1.0;
      const canL = left > -lim, canR = right < lim;
      if (c.offTimer <= 0 || Math.abs(c.targetOff - oOff) < 2) {
        if (canL && canR) c.targetOff = Math.abs(left - c.offset) < Math.abs(right - c.offset) ? left : right;
        else if (canL) c.targetOff = left; else if (canR) c.targetOff = right;
        c.offTimer = 1.2;
      }
      const os = blocked.o.speed || 0;
      if (blocked.dd < 9 && Math.abs(c.offset - oOff) < (blocked.o.wid + c.wid) / 2 + 0.3) target = Math.min(target, os * 0.98);
    } else if (c.offTimer <= 0) {
      // Racing line: hug the inside of upcoming corners
      const ahead = P.curv[(i + 25) % P.N];
      c.targetOff = Math.max(-T.hw * 0.6, Math.min(T.hw * 0.6, -Math.sign(ahead) * Math.min(1, Math.abs(ahead) * 120) * T.hw * 0.5 + (Math.random() - 0.5) * T.hw * 0.5));
      c.offTimer = 2 + Math.random() * 3;
    }
    const acc = target > c.speed ? c.accel * (1 - Math.pow(Math.min(1, c.speed / (c.vmaxAI * 1.15)), 2)) + (c.boosting ? 8 : 0) : -18;
    c.speed = Math.max(0, c.speed + Math.max(-18, Math.min(acc, (target - c.speed) / dt)) * dt);
    const offRate = Math.max(-4, Math.min(4, (c.targetOff - c.offset) * 1.5));
    c.offset += offRate * dt;
    c.s += c.speed * dt;
    const pt = T.pointAt(c.s, c.offset);
    c.x = pt.x; c.z = pt.z; c.y = pt.y; c.slope = pt.slope;
    c.h = Math.atan2(pt.tx, pt.tz) - Math.atan2(offRate, Math.max(5, c.speed));
    c.steer = -offRate * 0.3 + (-P.curv[i] * 30);
    c.lat = c.offset;
    c.hint = pt.i;
    // AI smoke when braking hard
    if (acc < -10 && c.speed > 20 && Math.random() < 0.3) {
      R.fx.smoke.emit(c.x, c.y + 0.3, c.z, 0, 0.5, 0, 1.0, 0.7, -0.3, 2.5);
    }
    if (c.boosting && Math.random() < 0.7) {
      for (const e of c.model.userData.exhausts) {
        tmpV.copy(e); c.model.localToWorld(tmpV);
        R.fx.boost.emit(tmpV.x, tmpV.y, tmpV.z, 0, 0.2, 0, 0.8, 0.2, 0, -1.5);
      }
    }
  }

  function trafficUpdate(t, dt) {
    const T = R.track;
    t.s += t.speed * dt;
    // Recycle traffic far behind the player
    let dd = t.s - R.p.s; if (dd < -T.L / 2) dd += T.L; if (dd > T.L / 2) dd -= T.L;
    if (dd < -120) { t.s = R.p.s + 260 + Math.random() * 300; t.offset = [-0.72, -0.25, 0.25, 0.72][Math.floor(Math.random() * 4)] * T.hw; t.nm = 0; }
    t.s = ((t.s % T.L) + T.L) % T.L;
    const pt = T.pointAt(t.s, t.offset);
    t.x = pt.x; t.z = pt.z; t.y = pt.y; t.h = Math.atan2(pt.tx, pt.tz); t.slope = pt.slope; t.hint = pt.i;
    t.model.position.set(t.x, t.y, t.z);
    t.model.rotation.set(0, t.h, 0);
    t.model.rotateX(-Math.atan(t.slope || 0));
    t.nm -= dt;
  }

  function circles(o) {
    const n = Math.max(2, Math.round(o.len / 2.2)), out = [];
    const fx = Math.sin(o.h), fz = Math.cos(o.h), r = o.wid / 2;
    for (let k = 0; k < n; k++) { const f = (k / (n - 1) - 0.5) * (o.len - o.wid); out.push([o.x + fx * f, o.z + fz * f]); }
    return { pts: out, r };
  }

  function collisions(dt) {
    const p = R.p;
    const cp = circles(p);
    const others = R.cars.filter(c => c !== p).concat(R.traffic);
    for (const o of others) {
      const dx0 = o.x - p.x, dz0 = o.z - p.z;
      if (dx0 * dx0 + dz0 * dz0 > 400) { o.near = false; continue; }
      // Flying cars pass over everything on the road; ghosts pass straight through
      if (p.alt > 2.2 || p.ghost) { o.near = false; continue; }
      const co = circles(o);
      let best = null;
      for (const a of cp.pts) for (const b of co.pts) {
        const dx = a[0] - b[0], dz = a[1] - b[1], d = Math.hypot(dx, dz), pen = cp.r + co.r - d;
        if (pen > 0 && (!best || pen > best.pen)) best = { pen, nx: dx / (d || 1), nz: dz / (d || 1), px: (a[0] + b[0]) / 2, pz: (a[1] + b[1]) / 2 };
      }
      // Near miss tracking
      const minD = Math.min(...cp.pts.map(a => Math.min(...co.pts.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))))) - cp.r - co.r;
      if (best) {
        const mo = o.mass || 1;
        const wp = mo / (1 + mo);
        p.x += best.nx * best.pen * wp; p.z += best.nz * best.pen * wp;
        // push other sideways along track
        const T = R.track;
        if (o.offset !== undefined) {
          const ni = (o.hint !== undefined ? o.hint : 0);
          const side = best.nx * -T.P.tz[ni] + best.nz * T.P.tx[ni];
          o.offset -= side * best.pen * (1 - wp);
          const lim = T.hw - o.wid / 2 - 0.3; o.offset = Math.max(-lim, Math.min(lim, o.offset));
          if (o.targetOff !== undefined) o.targetOff = o.offset;
        }
        // velocity exchange
        const fx = Math.sin(p.h), fz = Math.cos(p.h), rx = -Math.cos(p.h), rz = Math.sin(p.h);
        let vx = fx * p.speed + rx * p.latV, vz = fz * p.speed + rz * p.latV;
        const ovx = Math.sin(o.h) * o.speed, ovz = Math.cos(o.h) * o.speed;
        const rel = (vx - ovx) * best.nx + (vz - ovz) * best.nz;
        if (rel < 0) {
          const j = -(1.3) * rel / (1 + 1 / mo);
          vx += best.nx * j; vz += best.nz * j;
          p.speed = vx * fx + vz * fz; p.latV = vx * rx + vz * rz;
          o.speed = Math.max(0, o.speed - j / mo * 0.5);
          if (-rel > 3) impact(p, best.px, best.pz, -rel);
          o.hitT = 1.5;
          if (R.zone) R.zone.hit = true;
        }
        o.near = false;
      } else if (minD < 1.6 && Math.abs(p.speed - (o.speed || 0)) > 8 && p.speed > 18) {
        o.near = true;
      } else if (o.near && minD > 2.5) {
        o.near = false;
        if (!(o.hitT > 0)) {
          R.nearMiss++; R.style += 250; p.nitro = Math.min(100, p.nitro + 12);
          popup('NEAR MISS +250', 'good'); TRL.Audio.nearMiss();
        }
      }
      if (o.hitT > 0) o.hitT -= dt;
    }
  }

  function impact(c, x, z, power) {
    const pw = Math.min(1, power / 20);
    R.shake = Math.max(R.shake, 0.15 + pw * 0.6);
    TRL.Audio.crash(0.3 + pw * 0.7);
    sparks(x, c.y + 0.5, z, 8 + pw * 22);
    for (let k = 0; k < 4 + pw * 8; k++) R.fx.smoke.emit(x, c.y + 0.5, z, (Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4, 1.2, 0.8, 0, 3);
    if (pw > 0.5) { const el = $('hudFlash'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
    if (c.drifting) { c.drifting = false; R.driftCombo = 0; }
  }

  function sparks(x, y, z, n) {
    for (let k = 0; k < n; k++) R.fx.sparks.emit(x, y, z, (Math.random() - 0.5) * 12, Math.random() * 6, (Math.random() - 0.5) * 12, 0.35, 0.4 + Math.random() * 0.3, 14, -0.5);
  }

  function progress(dt) {
    const T = R.track;
    for (const c of R.cars) {
      if (c.isPlayer) {
        const n = T.nearest(c.x, c.z, c.hint);
        let ds = n.s - c.s; if (ds < -T.L / 2) ds += T.L; if (ds > T.L / 2) ds -= T.L;
        c.s = n.s; c.lat = n.lat;
        // Normal driving moves a little each frame; a flying car cutting a corner can jump ahead
        if (Math.abs(ds) < 30 || (c.alt > 1.2 && ds > 0 && ds < 300)) c.d += ds;
      } else {
        const sNow = ((c.s % T.L) + T.L) % T.L;
        c.d += c.speed * dt; c.s = sNow;
      }
      if (R.phase !== 'racing' && R.phase !== 'finished') continue;
      // Lap timing
      const lapNow = Math.floor(c.d / T.L);
      if (c.lastLap === undefined) c.lastLap = 0;
      if (lapNow > c.lastLap && lapNow >= 1) {
        c.lapTimes.push(R.t - c.lapStart); c.lapStart = R.t; c.lastLap = lapNow;
        if (c.isPlayer && lapNow < R.laps) {
          const left = R.laps - lapNow;
          bigText(left === 1 ? 'FINAL LAP' : 'LAP ' + (lapNow + 1), 'lap');
          popup('LAP ' + TRL.fmtTime(c.lapTimes[c.lapTimes.length - 1]), 'info');
          TRL.Audio.checkpoint();
          R.cpNext = 0;
        }
      }
      if (!c.finished && c.d >= R.laps * T.L) {
        c.finished = true; c.finishTime = R.t;
        if (c.isPlayer) {
          if (c.drifting) { c.drifting = false; endDrift(); }
          R.phase = 'finished'; R.finishT = 0;
          const pos = positions().indexOf(c) + 1;
          const tt = R.timeTargets;
          if (tt) { const k = tt.findIndex(t => R.t <= t); bigText(k < 0 ? 'FINISHED' : ['GOLD!', 'SILVER!', 'BRONZE!'][k], k === 0 ? 'win' : 'lap'); }
          else bigText(pos === 1 ? 'YOU WIN!' : 'FINISHED P' + pos, pos === 1 ? 'win' : 'lap');
          TRL.Audio.reward();
        }
      }
    }
    // Time limit: the race ends 12s after the winner crosses the line, at the bronze time in a
    // time trial, and never later than TRL.MAX_RACE_TIME.
    const p = R.p;
    if (R.phase === 'racing' && !p.finished) {
      const tl = R.event.timeLimit; // extra races: one long time limit instead of the 1:30 cap and the winner rule
      if (R.firstFinish === undefined && R.cars.some(c => c.finished)) { R.firstFinish = R.t; popup(tl ? 'WINNER IN · KEEP GOING' : 'WINNER IN · 12s LEFT', 'warn'); }
      const tt = R.timeTargets;
      const limit = tl ? tl - 3 : Math.min(TRL.MAX_RACE_TIME - 3, R.firstFinish !== undefined ? R.firstFinish + 12 : Infinity, tt ? tt[2] + 4 : Infinity);
      if (!R.warned10 && limit - R.t <= 10 && limit - R.t > 0 && (R.firstFinish === undefined || tl)) { R.warned10 = true; popup('10 SECONDS LEFT', 'warn'); }
      if (R.t >= limit) {
        p.finished = true; p.timeUp = true;
        p.finishTime = R.t + Math.max(0, R.laps * T.L - p.d) / 30;
        if (p.drifting) { p.drifting = false; endDrift(); }
        R.phase = 'finished'; R.finishT = 0;
        bigText("TIME'S UP", 'lap');
        TRL.Audio.beep(false);
      }
    }
    // Checkpoints for player
    if (!p.finished && R.phase === 'racing' && R.cps.length) {
      const lap = Math.max(0, Math.floor(p.d / T.L));
      const k = R.cpNext;
      if (k < R.cps.length && p.d >= lap * T.L + R.cps[k] * T.L && p.d < lap * T.L + R.cps[k] * T.L + 320) {
        R.cpNext++;
        popup('CHECKPOINT  ' + TRL.fmtTime(R.t), 'cp');
        TRL.Audio.checkpoint();
      }
      R.track.gates.forEach((g, gi) => {
        const on = gi === R.cpNext;
        g.mat.opacity = on ? 0.95 : 0.25;
        g.top.material.opacity = on ? 1 : 0.2;
        if (on) { const s = 1 + Math.sin(R.t * 6) * 0.04; g.group.scale.set(s, s, 1); } else g.group.scale.set(1, 1, 1);
      });
    }
  }

  function updateModels(dt) {
    const rainbowT = performance.now() / 1000;
    for (const c of R.cars.concat([])) {
      const m = c.model, u = m.userData;
      m.position.set(c.x, c.y + (c.yOff || 0), c.z);
      const targetPitch = -Math.atan(c.slope || 0) + (c.isPlayer ? -(c.accelNow || 0) * 0.0035 : 0);
      c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 6);
      const targetRoll = c.isPlayer ? (c.latV * 0.012 + c.yaw * c.speed * 0.0016) : c.steer * 0.01;
      c.roll += (Math.max(-0.08, Math.min(0.08, targetRoll)) - c.roll) * Math.min(1, dt * 5);
      m.rotation.set(0, c.h, 0);
      m.rotateX(c.pitch);
      if (c.blownT > 0) { // launched into the air and tumbling, then lands where it was
        const e = c.blownMax - c.blownT;
        if (e < 1.3) { m.position.y += Math.sin(e / 1.3 * Math.PI) * 8; m.rotateZ(e * 7); m.rotateX(e * 3); }
      }
      u.body.rotation.z = c.roll;
      if (u.smokeStack && Math.random() < 0.5) { // Winter Express puffs smoke from its stack
        tmpV.copy(u.smokeStack); m.localToWorld(tmpV);
        R.fx.smoke.emit(tmpV.x, tmpV.y, tmpV.z, (Math.random() - 0.5) * 0.8, 2.5 + Math.random(), (Math.random() - 0.5) * 0.8, 1.1, 1.4, -0.4, 2.6);
      }
      if (u.conv && u.conv.anim) { if (u.conv.roofY0 === undefined) u.conv.roofY0 = u.conv.roofG.position.y; animTop(u.conv, dt); }
      if (u.hover) u.body.position.y = u.hover + Math.sin(rainbowT * 3 + (c.s || 0) * 0.01) * 0.06; // gentle hover bob
      c.wheelRot += c.speed * dt / u.wheelR;
      for (const w of u.wheels) {
        w.userData.spin.rotation.x = c.wheelRot;
        // Wheels fold flat into hover mode while flying
        if (c.canFly) w.rotation.z = w.userData.side * Math.min(1, (c.alt || 0) / 1.5) * Math.PI / 2;
        if (w.userData.front) w.rotation.y = -Math.max(-0.5, Math.min(0.5, c.steer)) * 0.5;
      }
      const braking = c.isPlayer ? (TRL.Input.brake && c.speed > 0.5 && R.phase === 'racing') : false;
      u.tailMat.emissiveIntensity = braking ? 3.2 : 0.9;
      const showFlame = c.boosting;
      for (const f of u.flames) {
        f.visible = showFlame;
        if (showFlame) { const s = 0.8 + Math.random() * 0.6; f.scale.set(1, 1, s * (c.isPlayer ? 1.4 : 1)); }
      }
      if (u.rotor) u.rotor.rotation.y += dt * (8 + c.speed * 0.4);
      if (u.tailRotor) u.tailRotor.rotation.x += dt * (20 + c.speed);
      if (u.thrusters) {
        const on = Math.min(1, (c.alt || 0) / 1.2);
        u.thrusters.mat.opacity = on * (0.75 + Math.random() * 0.25);
        u.thrusters.forEach((t, i) => { if (i % 2) t.scale.set(1, 0.6 + on * (1.2 + Math.random() * 0.6), 1); });
      }
      if (u.flags) u.flags.forEach((f, i) => { f.rotation.y = Math.sin(rainbowT * (6 + c.speed * 0.3) + i) * (0.25 + Math.min(0.5, c.speed * 0.02)); });
      if (u.neon && u.neon.userData.rainbow) { u.neon.material.color.setHSL((rainbowT * 0.2) % 1, 1, 0.55); }
    }
  }

  /* ---------- Camera ---------- */
  const CAMS = ['chase', 'far', 'hood'];
  function cycleCamera() {
    const s = TRL.state.settings;
    s.camera = CAMS[(CAMS.indexOf(s.camera) + 1) % CAMS.length];
    TRL.save();
    popup('CAMERA: ' + s.camera.toUpperCase(), 'info');
  }

  function updateCamera(dt) {
    const p = R.p, cam = R.camera;
    const mode = TRL.state.settings.camera;
    const sp = Math.abs(p.speed);
    // Heading blended with velocity direction for drift view
    const vh = Math.atan2(Math.sin(p.h) * p.speed + -Math.cos(p.h) * p.latV, Math.cos(p.h) * p.speed + Math.sin(p.h) * p.latV);
    let ch = sp > 3 ? vh : p.h;
    if (p.speed < -1) ch = p.h;
    let dh = ch - p.h; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    ch = p.h + dh * 0.5;
    if (R.phase === 'intro') {
      // Orbit flyby
      const a = p.h + Math.PI * 0.3 + R.introT * 0.9;
      const dist = 9 - R.introT * 1.5;
      R.camPos.set(p.x + Math.sin(a) * dist, p.y + 2.2 + (1.6 - R.introT) * 1.2, p.z + Math.cos(a) * dist);
      R.camLook.set(p.x, p.y + 0.8, p.z);
      R.camInit = false;
    } else {
      let dist = 6.4 + sp * 0.025, height = 2.3;
      if (mode === 'far') { dist = 9.5 + sp * 0.03; height = 3.6; }
      if (mode === 'hood') { dist = -0.6; height = 1.25; }
      const fx = Math.sin(ch), fz = Math.cos(ch);
      const target = tmpV.set(p.x - fx * dist, p.y + height, p.z - fz * dist);
      if (!R.camInit) { R.camPos.copy(target); R.camInit = true; }
      const k = mode === 'hood' ? 1 : 1 - Math.exp(-dt * (p.boosting ? 7 : 9));
      R.camPos.lerp(target, k);
      // Never let the camera go below the road surface
      R.camPos.y = Math.max(R.camPos.y, p.y + 0.9);
      R.camLook.set(p.x + Math.sin(p.h) * 8, p.y + (mode === 'hood' ? 1.0 : 1.1), p.z + Math.cos(p.h) * 8);
    }
    cam.position.copy(R.camPos);
    if (R.shake > 0) {
      cam.position.x += (Math.random() - 0.5) * R.shake; cam.position.y += (Math.random() - 0.5) * R.shake * 0.6;
      R.shake = Math.max(0, R.shake - dt * 1.8);
    }
    cam.lookAt(R.camLook);
    const fov = 62 + Math.min(1, sp / 70) * 14 + (p.boosting ? 9 : 0);
    R.fov += (fov - R.fov) * Math.min(1, dt * 4);
    if (Math.abs(cam.fov - R.fov) > 0.05) { cam.fov = R.fov; cam.updateProjectionMatrix(); }
  }

  function render() {
    if (!R) return;
    R.fx.smoke.setScale(R.renderer.domElement.height);
    R.fx.sparks.setScale(R.renderer.domElement.height);
    R.fx.boost.setScale(R.renderer.domElement.height);
    R.renderer.render(R.scene, R.camera);
  }

  /* ---------- Finish ---------- */
  function finishRace() {
    const T = R.track;
    // Estimate finish times for cars that have not finished
    // Cars still racing are ranked by how far they got
    R.cars.forEach(c => {
      if (!c.finished) {
        const rem = Math.max(0, R.laps * T.L - c.d);
        c.finishTime = R.t + rem / 30;
        c.finished = true;
      }
    });
    const order = R.cars.slice().sort((a, b) => a.finishTime - b.finishTime);
    const res = {
      order: order.map(c => ({ name: c.name, car: c.def.name, carId: c.def.id, time: c.finishTime, isPlayer: c.isPlayer })),
      playerPos: order.indexOf(R.p) + 1, playerTime: R.p.finishTime,
      bestLap: R.p.lapTimes.length ? Math.min(...R.p.lapTimes) : R.p.finishTime,
      timeUp: !!R.p.timeUp, topKph: Math.round(R.topKph || 0), passes: R.passes || 0, style: Math.round(R.style), nearMiss: R.nearMiss, cleanTurns: R.cleanTurns, drift: Math.round(R.driftDist),
    };
    if (R.timeTargets) {
      const k = R.timeTargets.findIndex(t => R.p.finishTime <= t);
      res.medal = k; res.targets = R.timeTargets;
      res.playerPos = k < 0 ? 4 : k + 1;
    }
    const cb = R.onFinish;
    cb(res);
  }

  function setPaused(v) { if (R) R.paused = v; if (v) TRL.Audio.updateEngine(0, 0, 0, 0, false); }
  function paused() { return R && R.paused; }

  function end() {
    if (!R) return;
    TRL.Audio.stopEngine();
    document.body.classList.remove('canheli', 'wheelcar', 'convcar');
    R.track.dispose();
    const cv = $('fx'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
    $('hud').hidden = true;
    R = null;
  }

  function restart() {
    if (!R) return;
    const o = R.opts; end(); return start(o);
  }

  return { makeOpponents, start, update, render, end, active, setPaused, paused, restart, cycleCamera, get state() { return R; } };
})();
