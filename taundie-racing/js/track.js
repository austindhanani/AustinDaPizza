/* Taundie Racing Legends — track geometry, terrain and environments */
'use strict';

TRL.rng = seed => () => {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

TRL.Noise = (() => {
  const perm = new Uint8Array(512);
  const r = TRL.rng(1337);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const fade = t => t * t * (3 - 2 * t);
  const h = (x, y) => perm[(perm[x & 255] + y) & 511] / 255;
  function value(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    const u = fade(xf), v = fade(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct = 4) {
    let s = 0, amp = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += value(x * f, y * f) * amp; n += amp; amp *= 0.5; f *= 2.03; }
    return s / n;
  }
  return { value, fbm };
})();

TRL.ENV = {
  City: {
    skyTop: '#05030f', skyHor: '#3a1446', skyBot: '#07050c', sun: [0.3, 0.25, -1], sunCol: '#ff4fd8', sunPow: 0.25,
    fog: '#1d0c2a', fogNear: 120, fogFar: 900, hemiSky: '#8a7ad0', hemiGround: '#2a1830', hemiI: 0.95,
    dirCol: '#a8b4ff', dirI: 0.45, ground: ['#1b1c22', '#23242c'], road: '#26272d', roadRough: 0.45,
    wall: 'concrete', lines: 'city', stars: true, exposure: 1.1,
  },
  'Racing Circuit': {
    skyTop: '#2f78d6', skyHor: '#bfe0ff', skyBot: '#7a8c6a', sun: [0.5, 0.75, 0.4], sunCol: '#fff3d6', sunPow: 1,
    fog: '#bcd8f2', fogNear: 300, fogFar: 1700, hemiSky: '#d8ecff', hemiGround: '#4b6b2c', hemiI: 0.8,
    dirCol: '#fff4e0', dirI: 1.2, ground: ['#3f7a2a', '#4f8f34'], road: '#3a3b40', roadRough: 0.8,
    wall: 'armco', lines: 'circuit', exposure: 1.0,
  },
  Stadium: {
    skyTop: '#060a1e', skyHor: '#3a2a58', skyBot: '#0a0a12', sun: [0.2, 0.12, -1], sunCol: '#ff9a5a', sunPow: 0.5,
    fog: '#1c1734', fogNear: 500, fogFar: 2600, hemiSky: '#d6e0ff', hemiGround: '#2c3f2c', hemiI: 1.2,
    dirCol: '#ffffff', dirI: 1.1, ground: ['#2f6a2a', '#3c7f34'], road: '#2e2f35', roadRough: 0.6,
    wall: 'armco', lines: 'circuit', stars: true, exposure: 1.1,
  },
  Coastal: {
    skyTop: '#2a3f8a', skyHor: '#ffb070', skyBot: '#1b3a5a', sun: [-0.8, 0.12, -0.3], sunCol: '#ffcf8a', sunPow: 1.6,
    fog: '#e8a882', fogNear: 300, fogFar: 2200, hemiSky: '#ffd2a8', hemiGround: '#365a4a', hemiI: 0.75,
    dirCol: '#ffc98e', dirI: 1.25, ground: ['#5d8a3c', '#c9b27a'], road: '#38393e', roadRough: 0.7,
    wall: 'rail', lines: 'coastal', ocean: true, exposure: 1.05,
  },
  Mountain: {
    skyTop: '#3d6fb8', skyHor: '#f2c49a', skyBot: '#526a5a', sun: [0.6, 0.35, -0.6], sunCol: '#ffe0b0', sunPow: 1.2,
    fog: '#b9c6d6', fogNear: 250, fogFar: 1900, hemiSky: '#dbe8ff', hemiGround: '#3b4a32', hemiI: 0.75,
    dirCol: '#ffe6c4', dirI: 1.2, ground: ['#3d5a2c', '#6b6a62'], road: '#34353a', roadRough: 0.75,
    wall: 'rail', lines: 'mountain', exposure: 1.0,
  },
  Spooky: {
    skyTop: '#07040f', skyHor: '#4a1c3a', skyBot: '#0a0610', sun: [-0.5, 0.32, -0.8], sunCol: '#ffe2b0', sunPow: 0.9,
    fog: '#2a1430', fogNear: 90, fogFar: 760, hemiSky: '#9a7ad8', hemiGround: '#3a2018', hemiI: 0.95,
    dirCol: '#c8b8ff', dirI: 0.55, ground: ['#1e2414', '#2e2618'], road: '#29282c', roadRough: 0.6,
    wall: 'rail', lines: 'spooky', stars: true, exposure: 1.15,
  },
  Country: {
    skyTop: '#3d7fd6', skyHor: '#cfe8ff', skyBot: '#7a9a6a', sun: [0.5, 0.7, 0.3], sunCol: '#fff4dc', sunPow: 1.1,
    fog: '#c8dcef', fogNear: 300, fogFar: 2000, hemiSky: '#e0efff', hemiGround: '#4f7a34', hemiI: 0.85,
    dirCol: '#fff3dc', dirI: 1.2, ground: ['#5c9a3c', '#77ad4a'], road: '#3c3d42', roadRough: 0.8,
    wall: 'rail', lines: 'coastal', exposure: 1.0,
  },
  Dirt: {
    skyTop: '#4a86c8', skyHor: '#f0d9b0', skyBot: '#a57a4a', sun: [0.4, 0.75, 0.35], sunCol: '#fff1d0', sunPow: 1.2,
    fog: '#e0c7a0', fogNear: 260, fogFar: 1700, hemiSky: '#fff0d8', hemiGround: '#8a5a32', hemiI: 0.85,
    dirCol: '#fff0d0', dirI: 1.3, ground: ['#9a6a3e', '#b0814f'], road: '#7a5a3a', roadRough: 0.95,
    wall: 'rail', lines: 'dirt', exposure: 1.0,
  },
  Snow: {
    skyTop: '#0a1430', skyHor: '#5b6fa8', skyBot: '#0c1424', sun: [0.4, 0.3, -0.8], sunCol: '#dfe8ff', sunPow: 0.6,
    fog: '#7d8fb8', fogNear: 120, fogFar: 900, hemiSky: '#cfdcff', hemiGround: '#8a96b0', hemiI: 1.05,
    dirCol: '#dfe6ff', dirI: 0.7, ground: ['#eef3f9', '#d7e1ee'], road: '#3b3e46', roadRough: 0.55,
    wall: 'rail', lines: 'xmas', stars: true, exposure: 1.1,
  },
  Desert: {
    skyTop: '#3a86d9', skyHor: '#f6dcb0', skyBot: '#c79a5a', sun: [0.4, 0.8, 0.3], sunCol: '#fff6dc', sunPow: 1.3,
    fog: '#ecd2a6', fogNear: 350, fogFar: 2300, hemiSky: '#fff1d6', hemiGround: '#b5793d', hemiI: 0.85,
    dirCol: '#fff1d0', dirI: 1.35, ground: ['#d9a865', '#c48a4a'], road: '#3e3d40', roadRough: 0.85,
    wall: 'concrete', lines: 'desert', exposure: 1.0,
  },
};

TRL.Track = (() => {
  const UP = new THREE.Vector3(0, 1, 0);

  function buildPath(def) {
    const sc = def.scale || 0.85;
    const pts = def.pts.map(p => new THREE.Vector3(p[0] * sc, p[2] || 0, p[1] * sc));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const L = curve.getLength();
    const N = Math.round(L / 2);
    const sp = curve.getSpacedPoints(N); sp.pop();
    const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
    const tx = new Float32Array(N), tz = new Float32Array(N), ty = new Float32Array(N), curv = new Float32Array(N);
    for (let i = 0; i < N; i++) { px[i] = sp[i].x; py[i] = sp[i].y + 0.05; pz[i] = sp[i].z; }
    // Smooth elevation a bit
    for (let pass = 0; pass < 6; pass++) {
      const c = py.slice();
      for (let i = 0; i < N; i++) py[i] = (c[(i - 2 + N) % N] + c[(i - 1 + N) % N] + c[i] + c[(i + 1) % N] + c[(i + 2) % N]) / 5;
    }
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N;
      let dx = px[b] - px[a], dz = pz[b] - pz[a];
      const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      tx[i] = dx; tz[i] = dz; ty[i] = (py[b] - py[a]) / (2 * L / N);
    }
    for (let i = 0; i < N; i++) {
      const a = (i - 4 + N) % N, b = (i + 4) % N;
      const a1 = Math.atan2(tx[a], tz[a]), a2 = Math.atan2(tx[b], tz[b]);
      let d = a2 - a1; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      curv[i] = d / (8 * L / N); // signed curvature 1/R (positive = turning left)
    }
    return { L, N, ds: L / N, px, py, pz, tx, tz, ty, curv };
  }

  function makeGrid(P, cell = 25) {
    const map = new Map();
    for (let i = 0; i < P.N; i++) {
      const k = Math.floor(P.px[i] / cell) + ',' + Math.floor(P.pz[i] / cell);
      let a = map.get(k); if (!a) map.set(k, a = []); a.push(i);
    }
    return {
      // nearest sample within radius r (returns {i, d} or null)
      near(x, z, r) {
        const cx = Math.floor(x / cell), cz = Math.floor(z / cell), cr = Math.ceil(r / cell);
        let best = -1, bd = r * r;
        for (let gx = cx - cr; gx <= cx + cr; gx++) for (let gz = cz - cr; gz <= cz + cr; gz++) {
          const a = map.get(gx + ',' + gz); if (!a) continue;
          for (const i of a) { const dx = P.px[i] - x, dz = P.pz[i] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
        }
        return best < 0 ? null : { i: best, d: Math.sqrt(bd) };
      },
    };
  }

  /* Ribbon geometry along the path. fn(i, side) -> [x, y, z] for side 0 and 1 */
  function ribbon(P, i0, count, fn, vLen, closed) {
    const n = count + 1;
    const pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), idx = [];
    for (let k = 0; k < n; k++) {
      const i = (i0 + k) % P.N;
      for (let side = 0; side < 2; side++) {
        const v = fn(i, side);
        pos.set(v, (k * 2 + side) * 3);
        uv[(k * 2 + side) * 2] = side;
        uv[(k * 2 + side) * 2 + 1] = ((i0 + k) * P.ds) / vLen;
      }
      if (k < n - 1) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function lat(P, i, off, y) {
    const nx = -P.tz[i], nz = P.tx[i];
    return [P.px[i] + nx * off, P.py[i] + y, P.pz[i] + nz * off];
  }

  /* ---------- Textures ---------- */
  function roadTexture(env, def) {
    return TRL.canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = env.road; g.fillRect(0, 0, w, h);
      const im = g.getImageData(0, 0, w, h), d = im.data, r = TRL.rng(7);
      for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 26; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      g.putImageData(im, 0, 0);
      // Tyre wear bands
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (const x of [0.28, 0.38, 0.62, 0.72]) g.fillRect(x * w - 6, 0, 12, h);
      const line = (x, col, wd, dash) => {
        g.fillStyle = col;
        if (!dash) g.fillRect(x * w - wd / 2, 0, wd, h);
        else for (let y = 0; y < h; y += 128) g.fillRect(x * w - wd / 2, y, wd, 64);
      };
      const L = env.lines;
      line(0.035, '#e8e8e8', 6); line(0.965, '#e8e8e8', 6);
      if (L === 'city') { line(0.25, '#d8d8d8', 4, true); line(0.5, '#e0b020', 4); line(0.75, '#d8d8d8', 4, true); }
      if (L === 'coastal') { line(0.33, '#d8d8d8', 4, true); line(0.66, '#d8d8d8', 4, true); }
      if (L === 'mountain') { line(0.49, '#e8b62a', 3); line(0.51, '#e8b62a', 3); }
      if (L === 'desert') { line(0.5, '#f0c030', 5, true); }
      if (L === 'spooky') { line(0.5, '#ff7a1a', 5, true); }
      if (L === 'dirt') { g.fillStyle = 'rgba(60,40,20,0.35)'; for (let k = 0; k < 140; k++) g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 3 + Math.random() * 6); }
      if (L === 'xmas') { line(0.49, '#e8333a', 3); line(0.51, '#2fae5a', 3); }
    });
  }

  function wallTexture(kind) {
    return TRL.canvasTex(64, 256, (g, w, h) => {
      if (kind === 'armco') {
        for (let y = 0; y < h; y += 32) { g.fillStyle = (y / 32) % 2 ? '#d01c1c' : '#f2f2f2'; g.fillRect(0, y, w, 32); }
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h * 0.0, w, 6);
      } else if (kind === 'rail') {
        g.fillStyle = '#9da3ab'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#c9ced5'; g.fillRect(w * 0.3, 0, w * 0.2, h);
        g.fillStyle = '#6b7078'; g.fillRect(w * 0.62, 0, w * 0.08, h);
        g.fillStyle = '#3a3d42'; for (let y = 0; y < h; y += 64) g.fillRect(0, y, w * 0.25, 8);
      } else {
        g.fillStyle = '#9a968e'; g.fillRect(0, 0, w, h);
        const r = TRL.rng(3);
        for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 2, 2); }
        g.fillStyle = '#5a5650'; for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 3);
        g.fillStyle = '#f2c230'; g.fillRect(w * 0.7, 0, w * 0.1, h);
      }
    });
  }

  function noiseTexture(seed, base = 128, amp = 60) {
    const t = TRL.canvasTex(256, 256, (g, w, h) => {
      const im = g.createImageData(w, h), d = im.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const n = TRL.Noise.fbm(x / 16 + seed, y / 16, 3) * 0.6 + TRL.Noise.value(x / 3, y / 3 + seed) * 0.4;
        const v = base + (n - 0.5) * amp * 2, i = (y * w + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function windowTexture(seed, lit) {
    const t = TRL.canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = '#0c0d14'; g.fillRect(0, 0, w, h);
      const r = TRL.rng(seed);
      const cols = ['#ffd890', '#9fd8ff', '#ffffff', '#ffb0e8', '#fff2c0'];
      for (let y = 4; y < h; y += 12) for (let x = 4; x < w; x += 10) {
        if (r() < lit) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.5 + r() * 0.5; }
        else { g.fillStyle = '#1a1c26'; g.globalAlpha = 1; }
        g.fillRect(x, y, 6, 7);
      }
      g.globalAlpha = 1;
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function signTexture(text, color, sub, subTop) { // subTop: small line above the big text
    return TRL.canvasTex(512, 160, (g, w, h) => {
      g.fillStyle = '#07060c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = color; g.lineWidth = 6; g.shadowColor = color; g.shadowBlur = 24;
      g.strokeRect(10, 10, w - 20, h - 20);
      g.font = 'italic 900 78px Arial Black, Arial, sans-serif';
      const fit = Math.min(78, Math.floor(78 * (w - 70) / g.measureText(text).width)); // shrink long text to fit
      g.fillStyle = '#fff'; g.font = `italic 900 ${fit}px Arial Black, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const ty = !sub ? h / 2 + 4 : subTop ? h / 2 + 18 : h / 2 - 12;
      g.shadowBlur = 30; g.fillText(text, w / 2, ty);
      g.fillStyle = color; g.fillText(text, w / 2, ty);
      if (sub) { g.shadowBlur = 10; g.font = '700 30px Arial, sans-serif'; g.fillStyle = '#fff'; g.fillText(sub, w / 2, subTop ? 40 : h - 34); }
    });
  }

  function bannerTexture(kind) {
    return TRL.canvasTex(1024, 128, (g, w, h) => {
      if (kind === 'checker') {
        for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) { g.fillStyle = ((x + y) / 32) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x, y, 32, 32); }
        g.fillStyle = 'rgba(0,0,0,0.85)'; g.fillRect(180, 14, w - 360, h - 28);
        const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#fff1b8'); grd.addColorStop(1, '#c48a1e');
        g.fillStyle = grd; g.font = 'italic 900 64px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('TAUNDIE  RACING LEGENDS', w / 2, h / 2 + 3);
      } else if (kind === 'ads') {
        g.fillStyle = '#0d0d10'; g.fillRect(0, 0, w, h);
        const words = ['TAUNDIE', 'RACING LEGENDS', 'TAUNDIE', 'TL'];
        g.font = 'italic 900 56px Arial Black, Arial, sans-serif'; g.textBaseline = 'middle';
        let x = 20;
        words.forEach((wd, i) => { g.fillStyle = i % 2 ? '#ffffff' : '#e8b64a'; g.fillText(wd, x, h / 2 + 3); x += g.measureText(wd).width + 60; });
      } else {
        g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff'; g.font = '900 70px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('CHECKPOINT', w / 2, h / 2 + 4);
      }
    });
  }

  function kerbTexture() {
    const t = TRL.canvasTex(32, 128, (g, w, h) => {
      for (let y = 0; y < h; y += 32) { g.fillStyle = (y / 32) % 2 ? '#d41f1f' : '#f4f4f4'; g.fillRect(0, y, w, 32); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  /* ---------- Sky ---------- */
  function makeSky(env) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(env.skyTop) }, hor: { value: new THREE.Color(env.skyHor) }, bot: { value: new THREE.Color(env.skyBot) },
        sunDir: { value: new THREE.Vector3(...env.sun).normalize() }, sunCol: { value: new THREE.Color(env.sunCol) }, sunPow: { value: env.sunPow },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, hor, bot, sunDir, sunCol; uniform float sunPow; varying vec3 vDir;
        void main(){ vec3 d = normalize(vDir); float h = d.y;
          vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(hor, bot, clamp(-h*5.0,0.0,1.0));
          float sd = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(sd, 900.0) * 3.0 + pow(sd, 12.0) * 0.35 + pow(sd, 3.0) * 0.12) * sunPow;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 16), mat);
    m.renderOrder = -10;
    return m;
  }

  /* ---------- Build ---------- */
  function build(def, renderer, quality) {
    const env = TRL.ENV[def.env];
    const P = buildPath(def);
    const hw = def.width / 2;
    // How far past the walls a flying car may go (scenery is kept clear of this zone)
    const flyMargin = def.env === 'City' ? 26 : 40;
    const grid = makeGrid(P);
    const R = TRL.rng(def.id.length * 977 + 13);
    const group = new THREE.Group();
    const anim = [];
    const hi = quality !== 'low';

    // Bounds
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < P.N; i++) { minX = Math.min(minX, P.px[i]); maxX = Math.max(maxX, P.px[i]); minZ = Math.min(minZ, P.pz[i]); maxZ = Math.max(maxZ, P.pz[i]); }
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;

    // Tunnel sample ranges
    const tunnels = (def.tunnels || []).map(([a, b]) => [Math.floor(a * P.N), Math.floor(b * P.N)]);
    const inTunnel = i => tunnels.some(([a, b]) => i >= a && i <= b);

    /* Terrain */
    const isCity = def.env === 'City';
    function baseHeight(x, z) {
      const n = TRL.Noise.fbm(x / 260 + 10, z / 260 - 4, 5);
      switch (def.env) {
        case 'Mountain': return -30 + n * 260 + TRL.Noise.fbm(x / 60, z / 60, 3) * 30;
        case 'Desert': return -2 + Math.pow(TRL.Noise.fbm(x / 140, z / 140, 4), 1.6) * 60;
        case 'Coastal': { const coast = (x + 25) * 0.4 + (n - 0.5) * 16; return Math.min(coast, 10 + n * 90); }
        case 'Racing Circuit': return (n - 0.45) * 14;
        case 'Spooky': return (n - 0.4) * 30;
        case 'Snow': return (n - 0.4) * 36;
        case 'Country': return (n - 0.4) * 70;
        case 'Dirt': return (n - 0.35) * 55 + TRL.Noise.fbm(x / 50, z / 50, 3) * 12;
        default: return 0;
      }
    }
    function groundHeight(x, z) {
      const nn = grid.near(x, z, 110);
      const base = baseHeight(x, z);
      if (!nn) return base;
      const roadY = P.py[nn.i] - 0.35;
      const t0 = hw + 8, t1 = hw + (def.env === 'Mountain' ? 55 : def.env === 'Coastal' ? 45 : 90);
      if (nn.d < t0) return roadY;
      const t = Math.min(1, (nn.d - t0) / (t1 - t0)), s = t * t * (3 - 2 * t);
      return roadY + (base - roadY) * s;
    }

    const span = Math.max(maxX - minX, maxZ - minZ) + 1400;
    const seg = (hi ? 150 : 100) * (def.env === 'Mountain' ? 1.4 : 1) | 0;
    const tg = new THREE.PlaneGeometry(span, span, seg, seg);
    tg.rotateX(-Math.PI / 2);
    tg.translate(cx, 0, cz);
    const tpos = tg.attributes.position;
    const colors = new Float32Array(tpos.count * 3);
    const c0 = new THREE.Color(env.ground[0]), c1 = new THREE.Color(env.ground[1]), cRock = new THREE.Color('#77736b'), cSnow = new THREE.Color('#f2f4f8'), cSand = new THREE.Color('#d9c48e'), tmpC = new THREE.Color();
    for (let i = 0; i < tpos.count; i++) {
      const x = tpos.getX(i), z = tpos.getZ(i);
      const y = isCity ? -0.02 : groundHeight(x, z);
      tpos.setY(i, y);
      const n = TRL.Noise.fbm(x / 80, z / 80, 3);
      tmpC.copy(c0).lerp(c1, n);
      if (def.env === 'Mountain') { if (y > 120) tmpC.lerp(cRock, Math.min(1, (y - 120) / 40)); if (y > 175) tmpC.lerp(cSnow, Math.min(1, (y - 175) / 25)); }
      if (def.env === 'Coastal') { if (y < 3) tmpC.lerp(cSand, Math.min(1, (3 - y) / 3)); if (y > 60) tmpC.lerp(cRock, Math.min(1, (y - 60) / 40)); }
      colors.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    }
    tg.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    tg.computeVertexNormals();
    const gTex = noiseTexture(def.id.length, 200, 40); gTex.repeat.set(span / 18, span / 18);
    const terrain = new THREE.Mesh(tg, new THREE.MeshPhongMaterial({ vertexColors: true, map: gTex, shininess: 0, flatShading: def.env === 'Mountain' }));
    group.add(terrain);
    // Far ground ring so the world does not end
    const far = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: env.ground[0] }));
    far.position.set(cx, def.env === 'Coastal' ? -6 : (def.env === 'Mountain' ? -32 : -2.2), cz); group.add(far);
    if (def.env === 'Desert') far.position.y = -1.5;

    /* Road */
    const rTex = roadTexture(env, def); rTex.wrapS = THREE.ClampToEdgeWrapping; rTex.wrapT = THREE.RepeatWrapping;
    const roadMat = new THREE.MeshStandardMaterial({ map: rTex, roughness: env.roadRough, metalness: isCity ? 0.25 : 0.05 });
    const road = new THREE.Mesh(ribbon(P, 0, P.N, (i, s) => lat(P, i, s ? hw : -hw, 0), 32, true), roadMat);
    group.add(road);
    // Shoulders
    const shoulderMat = new THREE.MeshLambertMaterial({ color: isCity ? '#3a3a40' : (def.env === 'Desert' ? '#a88a5e' : '#55565a'), side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, s) => lat(P, i, side * (hw + (s ? 2.2 : 0)), -0.03), 32, true), shoulderMat));
    }
    // Skirts under elevated roads
    if (def.env === 'Mountain' || def.env === 'Coastal') {
      const skMat = new THREE.MeshLambertMaterial({ color: def.env === 'Mountain' ? '#6d6a63' : '#9c9488', side: THREE.DoubleSide });
      for (const side of [-1, 1]) {
        const off = side * (hw + 2.2);
        group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, s) => { const v = lat(P, i, off, 0); if (s) v[1] = Math.min(v[1] - 0.5, groundHeight(v[0], v[2]) - 4); return v; }, 20, true), skMat));
      }
    }

    // Kerbs on corners
    const kerbMat = new THREE.MeshLambertMaterial({ map: kerbTexture(), side: THREE.DoubleSide });
    if (def.env === 'Racing Circuit' || def.env === 'Stadium' || def.env === 'Mountain' || def.env === 'City') {
      let i = 0;
      while (i < P.N) {
        if (Math.abs(P.curv[i]) > 1 / 160) {
          let j = i; while (j < P.N && Math.abs(P.curv[j]) > 1 / 200) j++;
          const side = P.curv[i] > 0 ? -1 : 1; // inside of turn
          const cnt = Math.max(4, j - i);
          const i0 = Math.max(0, i - 4);
          for (const sd of (def.env === 'Racing Circuit' || def.env === 'Stadium') ? [side, -side] : [side]) {
            const k = new THREE.Mesh(ribbon(P, i0, cnt + 8, (ii, s) => lat(P, ii, sd * (hw - (s ? 0 : 1.4)) + (s ? sd * 0.6 : 0), 0.03), 4, false), kerbMat);
            group.add(k);
          }
          i = j + 1;
        } else i++;
      }
    }

    /* Walls */
    const wTex = wallTexture(env.wall); wTex.wrapT = THREE.RepeatWrapping;
    const wallMat = new THREE.MeshLambertMaterial({ map: wTex, side: THREE.DoubleSide });
    const wallH = env.wall === 'concrete' ? 1.1 : 0.9;
    for (const side of [-1, 1]) {
      const off = side * (hw + 2.0);
      group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, s) => lat(P, i, off, s ? wallH : -0.2), env.wall === 'armco' ? 4 : 12, true), wallMat));
      // top cap
      if (env.wall === 'concrete') group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, s) => lat(P, i, off + (s ? side * 0.4 : 0), wallH), 12, true), new THREE.MeshLambertMaterial({ color: '#b8b4ac', side: THREE.DoubleSide })));
    }

    /* Tunnels */
    const tunnelMat = new THREE.MeshLambertMaterial({ map: TRL.canvasTex(64, 256, (g, w, h) => {
      g.fillStyle = '#5e5c58'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a4844'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3);
      g.fillStyle = '#c9c4b8'; g.fillRect(0, h * 0.7, w, h * 0.3);
    }), side: THREE.DoubleSide });
    tunnelMat.map.wrapT = THREE.RepeatWrapping;
    const tLightMat = new THREE.MeshBasicMaterial({ color: isCity ? '#ff9a3c' : '#ffe2a8', side: THREE.DoubleSide });
    for (const [a, b] of tunnels) {
      const cnt = b - a, H = 7.5, off = hw + 2.2;
      for (const side of [-1, 1]) group.add(new THREE.Mesh(ribbon(P, a, cnt, (i, s) => lat(P, i, side * off, s ? H : -0.2), 12, false), tunnelMat));
      group.add(new THREE.Mesh(ribbon(P, a, cnt, (i, s) => lat(P, i, s ? off : -off, H), 12, false), new THREE.MeshLambertMaterial({ color: '#2a2a2c', side: THREE.DoubleSide })));
      for (const side of [-1, 1]) {
        const lightStrip = ribbon(P, a, cnt, (i, s) => lat(P, i, side * (off - 1.2 - (s ? 0.5 : 0)), H - 0.15), 12, false);
        group.add(new THREE.Mesh(lightStrip, tLightMat));
      }
      // Portals
      for (const i of [a, b]) {
        const portal = new THREE.Mesh(new THREE.BoxGeometry(off * 2 + 6, 4, 2.5), new THREE.MeshLambertMaterial({ color: isCity ? '#2b2c33' : '#7a766d' }));
        portal.position.set(P.px[i], P.py[i] + H + 2, P.pz[i]); portal.rotation.y = Math.atan2(P.tx[i], P.tz[i]); group.add(portal);
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(3, H + 4, 2.5), portal.material);
          const v = lat(P, i, side * (off + 1.5), (H + 4) / 2 - 0.2); post.position.set(...v); post.rotation.y = portal.rotation.y; group.add(post);
        }
      }
      if (isCity) {
        // Megastructure over the underpass
        const mid = Math.floor((a + b) / 2);
        const len = cnt * P.ds;
        const mega = new THREE.Mesh(new THREE.BoxGeometry(off * 2 + 40, 60, len * 0.9),
          new THREE.MeshLambertMaterial({ map: windowTexture(91, 0.5), emissiveMap: windowTexture(91, 0.5), emissive: '#ffffff', emissiveIntensity: 0.7 }));
        mega.material.map.repeat.set(6, 4); mega.material.emissiveMap.repeat.set(6, 4);
        mega.position.set(P.px[mid], P.py[mid] + H + 30.5, P.pz[mid]); mega.rotation.y = Math.atan2(P.tx[mid], P.tz[mid]); group.add(mega);
      } else {
        const rockMat = new THREE.MeshPhongMaterial({ color: '#77736b', shininess: 0, flatShading: true });
        // Mountain mass over the tunnel: a ridge cross-section swept along the road, capped at both portals
        const prof = [[-50, -14], [-34, 9], [-18, 17], [0, 19], [18, 17], [34, 9], [50, -14]];
        // Keep the ridge from folding over itself on the inside of a curve
        const safeOff = (i, o) => { const c = P.curv[i]; if (o * c < 0) { const r = 0.75 / Math.max(Math.abs(c), 1e-4); return Math.sign(o) * Math.min(Math.abs(o), Math.max(off + 4, r)); } return o; };
        const moundMat = new THREE.MeshPhongMaterial({ color: '#6f6a60', shininess: 0, flatShading: true, side: THREE.DoubleSide });
        for (let k = 0; k < prof.length - 1; k++) {
          group.add(new THREE.Mesh(ribbon(P, a, cnt, (i, sd) => lat(P, i, safeOff(i, prof[k + sd][0]), prof[k + sd][1]), 20, false), moundMat));
        }
        for (const i of [a, b]) {
          const sh = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
          const hole = new THREE.Path([new THREE.Vector2(-off, -0.3), new THREE.Vector2(off, -0.3), new THREE.Vector2(off, H), new THREE.Vector2(-off, H)]);
          sh.holes.push(hole);
          const cap = new THREE.Mesh(new THREE.ShapeGeometry(sh), moundMat);
          cap.position.set(P.px[i], P.py[i], P.pz[i]); cap.rotation.y = Math.atan2(P.tx[i], P.tz[i]);
          group.add(cap);
        }
        for (let i = a; i < b; i += 12) {
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
          rock.scale.set(22 + R() * 10, 10 + R() * 8, 22 + R() * 10);
          rock.position.set(P.px[i] + (R() - 0.5) * 30, P.py[i] + 10 + rock.scale.y, P.pz[i] + (R() - 0.5) * 30); rock.rotation.set(0, R() * 3, 0); group.add(rock);
        }
      }
    }

    /* Start / finish gantry */
    const startI = 0;
    const gantry = new THREE.Group();
    const gMat = new THREE.MeshStandardMaterial({ color: '#16171b', metalness: 0.7, roughness: 0.3 });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 1.2), gMat); post.position.set(side * (hw + 2.6), 4.5, 0); gantry.add(post);
    }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 6, 2.4, 0.6), [gMat, gMat, gMat, gMat,
      new THREE.MeshBasicMaterial({ map: bannerTexture('checker') }), new THREE.MeshBasicMaterial({ map: bannerTexture('checker') })]);
    ban.position.y = 8.2; gantry.add(ban);
    const lightsRow = [];
    for (let k = 0; k < 5; k++) {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.35, 16), new THREE.MeshBasicMaterial({ color: '#330000' }));
      l.position.set((k - 2) * 1.1, 6.4, 0.32); gantry.add(l); lightsRow.push(l);
      const l2 = l.clone(); l2.material = l.material; l2.position.z = -0.32; l2.rotation.y = Math.PI; gantry.add(l2);
    }
    const lb = new THREE.Mesh(new THREE.BoxGeometry(6, 1.1, 0.5), gMat); lb.position.y = 6.4; gantry.add(lb);
    gantry.position.set(P.px[startI], P.py[startI], P.pz[startI]); gantry.rotation.y = Math.atan2(P.tx[startI], P.tz[startI]);
    group.add(gantry);
    // Checkered line
    const chk = TRL.canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { g.fillStyle = ((x + y) / 16) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x, y, 16, 16); } });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 2), new THREE.MeshLambertMaterial({ map: chk }));
    line.rotation.x = -Math.PI / 2; line.rotation.z = Math.atan2(P.tx[0], P.tz[0]);
    line.position.set(P.px[0], P.py[0] + 0.03, P.pz[0]);
    { const o = new THREE.Object3D(); o.position.copy(line.position); o.rotation.y = Math.atan2(P.tx[0], P.tz[0]); line.rotation.set(-Math.PI / 2, 0, 0); o.add(line); line.position.set(0, 0, 0); group.add(o); }
    // Grid slots
    const slotMat = new THREE.MeshBasicMaterial({ color: '#e8e8e8' });
    for (let k = 0; k < 8; k++) {
      const row = Math.floor(k / 2), col = k % 2;
      const si = (P.N - 6 - row * 5) % P.N;
      const v = lat(P, si, (col ? 1 : -1) * hw * 0.42, 0.035);
      const slot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.25), slotMat);
      const o = new THREE.Object3D(); o.position.set(...v); o.rotation.y = Math.atan2(P.tx[si], P.tz[si]);
      slot.rotation.x = -Math.PI / 2; o.add(slot); group.add(o);
    }

    /* Checkpoint gates */
    const gates = [];
    const cpCount = Math.max(3, Math.round(P.L / 700));
    const cpTex = bannerTexture('cp');
    for (let k = 1; k <= cpCount; k++) {
      const frac = k / (cpCount + 1);
      let i = Math.floor(frac * P.N);
      while (inTunnel(i)) i = (i + 10) % P.N;
      const gg = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: def.accent, transparent: true, opacity: 0.9 });
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), mat); p.position.set(side * (hw + 1.2), 3.5, 0); gg.add(p);
      }
      const top = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 + 2.4, 1.4), new THREE.MeshBasicMaterial({ map: cpTex, color: def.accent, transparent: true, side: THREE.DoubleSide }));
      top.position.y = 6.6; top.rotation.y = Math.PI; gg.add(top);
      gg.position.set(P.px[i], P.py[i], P.pz[i]); gg.rotation.y = Math.atan2(P.tx[i], P.tz[i]);
      group.add(gg);
      gates.push({ frac, i, group: gg, mat, top });
    }

    /* Environment specific scenery */
    const placeClear = (x, z, r) => { const nn = grid.near(x, z, hw + r + 6); return !nn; };
    const scatter = (count, minOff, maxOff, r, fn) => {
      let placed = 0, tries = 0;
      while (placed < count && tries < count * 8) {
        tries++;
        const i = Math.floor(R() * P.N), side = R() < 0.5 ? -1 : 1, off = side * (hw + minOff + R() * (maxOff - minOff));
        const v = lat(P, i, off, 0);
        if (!placeClear(v[0], v[2], r)) continue;
        fn(v[0], v[2], i, side); placed++;
      }
    };
    const dummy = new THREE.Object3D();
    function instanced(geo, mat, list, colorFn) {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, k) => {
        dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix);
        if (colorFn) im.setColorAt(k, colorFn(it, k));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      group.add(im);
      return im;
    }
    const gh = (x, z) => isCity ? 0 : groundHeight(x, z);
    const dens = hi ? 1 : 0.55;

    if (def.env === 'City') buildCity();
    if (def.env === 'Mountain') buildMountain();
    if (def.env === 'Desert') buildDesert();
    if (def.env === 'Coastal') buildCoastal();
    if (def.env === 'Racing Circuit') buildCircuit();
    if (def.env === 'Stadium') buildStadium();
    if (def.env === 'Spooky') buildSpooky();
    if (def.env === 'Snow') buildSnow();
    if (def.env === 'Country') buildCountry();
    if (def.env === 'Dirt') buildDirt();
    creditSigns();

    // Roadside signs on every track: "Made by Austin" / "Made by AustinDaPizza", plus a shoutout on Sapphire Coast
    function creditSigns() {
      const list = [['MADE BY', 'AUSTIN', '#ffcf5a'], ['MADE BY', 'AUSTINDAPIZZA', '#ff5a3c'], ['MADE BY', 'AUSTIN', '#5fd4ff'], ['MADE BY', 'AUSTINDAPIZZA', '#39e07a']];
      const at = [0.2, 0.42, 0.66, 0.86].map((f, k) => ({ f, text: list[k][1], sub: list[k][0], color: list[k][2], big: false }));
      // Keep the Taundie brand signs on every track too
      at.push({ f: 0.31, text: 'TAUNDIE', sub: 'RACING LEGENDS', color: '#ffcf5a', big: false, plain: true },
        { f: 0.76, text: 'TAUNDIE', sub: 'NEW CARS COMING SOON', color: '#ff2bd6', big: false, plain: true });
      if (def.id === 'christmas') at.push({ f: 0.05, text: 'CHRISTMASTOWN', sub: 'MERRY CHRISTMAS', color: '#ff3b3b', big: true },
        { f: 0.54, text: 'HO HO HO!', sub: 'SEASONS GREETINGS', color: '#39e07a', big: false, plain: true });
      if (def.id === 'spooky') at.push({ f: 0.05, text: 'SPOOKY TOWN', sub: 'HAPPY HALLOWEEN', color: '#ff7a1a', big: true },
        { f: 0.54, text: 'BOO!', sub: 'DRIVE IF YOU DARE', color: '#b56bff', big: false, plain: true });
      if (def.id === 'coastal') at.push({ f: 0.06, text: 'SHOUTOUT ELIAS', sub: 'SAPPHIRE COAST', color: '#ff3fa4', big: true });
      const postMat = new THREE.MeshLambertMaterial({ color: '#2a2a30' });
      at.forEach(({ f, text, sub, color, big, plain }, k) => {
        const side = big ? 1 : (k % 2 ? -1 : 1);
        const dist = hw + (def.env === 'City' ? 8.5 : 12) + (big ? 2 : 0);
        // find a nearby spot that is out of tunnels and clear of other parts of the track
        let i = Math.floor(f * P.N), v = null;
        for (let tries = 0; tries < 40; tries++, i = (i + 7) % P.N) {
          if (inTunnel(i) || tunnels.some(([a, b]) => i >= a - 30 && i <= b + 30)) continue;
          const c = lat(P, i, side * dist, 0); if (placeClear(c[0], c[2], 1)) { v = c; break; }
        }
        if (!v) return;
        const W = big ? 18 : 13, H = W * 160 / 512, y = gh(v[0], v[2]), up = big ? 6.5 : 4.6;
        const s = new THREE.Group();
        const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: signTexture(text, color, sub, !big && !plain), side: THREE.DoubleSide }));
        face.position.y = up + H / 2; s.add(face);
        const back = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, H + 0.5, 0.3), postMat); back.position.set(0, up + H / 2, -0.25); s.add(back);
        for (const dx of [-W * 0.32, W * 0.32]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, up + 1, 0.45), postMat); p.position.set(dx, (up + 1) / 2 - 0.5, -0.3); s.add(p); }
        // face oncoming traffic, angled toward the road
        s.position.set(v[0], y, v[2]); s.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + Math.PI - side * 0.45;
        group.add(s);
      });
    }

    function buildCountry() {
      trees(700 * dens, 8, 200, { color: '#3f7a32' });
      rocks(40 * dens, 10, 120, '#8a8578', 2, 6);
      // Hay bales, wooden fences along the road and a few red barns
      const bales = [], posts = [], rails = [], barns = [], roofs = [];
      scatter(120 * dens, 12, 120, 3, (x, z) => bales.push({ x, y: gh(x, z) + 0.8, z, sx: 1, sy: 1, sz: 1, rz: Math.PI / 2, ry: R() * 6 }));
      for (let i = 0; i < P.N; i += Math.round(6 / P.ds)) for (const side of [-1, 1]) {
        const v = lat(P, i, side * (hw + 7), 0), y = gh(v[0], v[2]);
        posts.push({ x: v[0], y: y + 0.6, z: v[2], sx: 0.16, sy: 1.2, sz: 0.16 });
        rails.push({ x: v[0], y: y + 0.85, z: v[2], sx: 0.08, sy: 0.12, sz: 6.2, ry: Math.atan2(P.tx[i], P.tz[i]) });
      }
      scatter(14, 40, 160, 16, (x, z, i) => { const y = gh(x, z), ry = Math.atan2(P.tx[i], P.tz[i]); barns.push({ x, y: y + 4, z, sx: 12, sy: 8, sz: 9, ry }); roofs.push({ x, y: y + 10, z, sx: 9, sy: 4, sz: 9.5, ry: ry + Math.PI / 4 }); });
      instanced(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 12), new THREE.MeshLambertMaterial({ color: '#d9b65a' }), bales);
      const wood = new THREE.MeshLambertMaterial({ color: '#8a6a44' });
      instanced(new THREE.BoxGeometry(1, 1, 1), wood, posts); instanced(new THREE.BoxGeometry(1, 1, 1), wood.clone(), rails);
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#a8322a' }), barns);
      instanced(new THREE.ConeGeometry(0.75, 1, 4), new THREE.MeshLambertMaterial({ color: '#4a3a32' }), roofs);
      farPeaks(30, span * 0.55, span * 0.95, 300, 700, '#7d8a96', true);
    }
    function buildDirt() {
      rocks(260 * dens, 5, 160, '#9a7450', 2, 12);
      rocks(60 * dens, 30, 220, '#7f5f42', 10, 26);
      const bush = []; scatter(220 * dens, 4, 120, 2, (x, z) => { const sc = 0.6 + R() * 0.9; bush.push({ x, y: gh(x, z) + 0.5 * sc, z, sx: sc * 1.4, sy: sc, sz: sc * 1.4, ry: R() * 6 }); });
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshPhongMaterial({ color: '#6f7a3a', shininess: 0, flatShading: true }), bush);
      farPeaks(36, span * 0.5, span * 0.9, 250, 600, '#b0784a', false);
    }

    function buildSnow() {
      const box = new THREE.BoxGeometry(1, 1, 1);
      stars(900);
      // Falling snow in a box that follows the camera
      const SN = hi ? 2400 : 1200, sp = new Float32Array(SN * 3), sv = new Float32Array(SN);
      for (let k = 0; k < SN; k++) { sp[k * 3] = (R() - 0.5) * 140; sp[k * 3 + 1] = R() * 60 - 15; sp[k * 3 + 2] = (R() - 0.5) * 140; sv[k] = 2 + R() * 3; }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.35, map: TRL.glowTex(), transparent: true, opacity: 0.9, depthWrite: false }));
      snow.frustumCulled = false;
      const snowG = new THREE.Group(); snowG.add(snow); snowG.userData.followCam = true; group.add(snowG);
      let lastT = 0;
      anim.push(t => {
        const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
        for (let k = 0; k < SN; k++) {
          sp[k * 3 + 1] -= sv[k] * dt; sp[k * 3] += Math.sin(t + k) * 0.4 * dt;
          if (sp[k * 3 + 1] < -15) sp[k * 3 + 1] += 60;
        }
        sg.attributes.position.needsUpdate = true;
      });
      // Snowy pine trees with snow caps and twinkling lights
      const trunks = [], crowns = [], caps = [], lightPts = [], lightCols = [];
      const LC = ['#ff3b3b', '#39e07a', '#ffd23a', '#4aa8ff', '#ff7ae0'].map(c => new THREE.Color(c));
      scatter(420 * dens, 6, 190, 4, (x, z) => {
        const y = gh(x, z), sc = 0.8 + R() * 0.9;
        trunks.push({ x, y: y + 1.2 * sc, z, sx: sc, sy: sc, sz: sc });
        crowns.push({ x, y: y + 5.5 * sc, z, sx: sc, sy: sc, sz: sc, ry: R() * 6 });
        caps.push({ x, y: y + 8.3 * sc, z, sx: sc * 0.55, sy: sc * 0.45, sz: sc * 0.55, ry: R() * 6 });
        if (R() < 0.35) for (let k = 0; k < 10; k++) { const a = R() * 6.3, h = R(); const r = (1 - h) * 2.4 * sc;
          lightPts.push(x + Math.cos(a) * r, y + (2 + h * 6.5) * sc, z + Math.sin(a) * r); const c = LC[k % LC.length]; lightCols.push(c.r, c.g, c.b); }
      });
      instanced(new THREE.CylinderGeometry(0.3, 0.45, 2.4, 6), new THREE.MeshLambertMaterial({ color: '#4a3424' }), trunks);
      instanced(new THREE.ConeGeometry(2.6, 8, 7), new THREE.MeshPhongMaterial({ color: '#1f5a34', shininess: 0, flatShading: true }), crowns);
      instanced(new THREE.ConeGeometry(2.6, 3, 7), new THREE.MeshLambertMaterial({ color: '#f4f8ff' }), caps);
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lightPts, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lightCols, 3));
      const tLights = new THREE.Points(lg, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, map: TRL.glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      group.add(tLights);
      anim.push(t => { tLights.material.opacity = 0.75 + Math.sin(t * 4) * 0.25; });
      // Snowy cottages with warm windows, white roofs and colourful string lights
      const winTex = TRL.canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#7a2a22'; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < h; y += 10) g.fillRect(0, y, w, 2);
        for (const [x, y] of [[18, 30], [78, 30], [18, 78], [78, 78]]) { g.fillStyle = '#ffd890'; g.fillRect(x, y, 32, 28); g.fillStyle = '#3a1a10'; g.fillRect(x + 14, y, 4, 28); g.fillRect(x, y + 12, 32, 4); }
      });
      const houseMat = new THREE.MeshLambertMaterial({ map: winTex, emissiveMap: winTex, emissive: '#ffffff', emissiveIntensity: 0.55 });
      const houses = [], roofs = [], hl = [], hlc = [];
      scatter(60 * dens, 20, 160, 13, (x, z, i) => {
        const w = 9 + R() * 7, d = 8 + R() * 6, h = 6 + R() * 6, y = gh(x, z), ry = Math.atan2(P.tx[i], P.tz[i]) + (R() - 0.5) * 0.3;
        houses.push({ x, y: y + h / 2, z, sx: w, sy: h, sz: d, ry });
        roofs.push({ x, y: y + h + h * 0.3, z, sx: w * 0.8, sy: h * 0.6, sz: d * 0.8, ry: ry + Math.PI / 4 });
        for (let k = 0; k <= 12; k++) { const f = k / 12 - 0.5; const lx = x + Math.cos(ry) * f * w, lz = z - Math.sin(ry) * f * w;
          for (const sd of [-1, 1]) { hl.push(lx + Math.sin(ry) * sd * d / 2, y + h + 0.2, lz + Math.cos(ry) * sd * d / 2); const c = LC[k % LC.length]; hlc.push(c.r, c.g, c.b); } }
      });
      instanced(box, houseMat, houses, () => new THREE.Color().setHSL(R() < 0.5 ? 0.02 : 0.36, 0.35, 0.6 + R() * 0.25));
      instanced(new THREE.ConeGeometry(0.75, 1, 4), new THREE.MeshLambertMaterial({ color: '#f6f9ff' }), roofs);
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hl, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hlc, 3));
      group.add(new THREE.Points(hg, new THREE.PointsMaterial({ size: 1.3, vertexColors: true, map: TRL.glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      // Snowmen
      const balls = [], noses = [], hats = [];
      scatter(40 * dens, 5, 45, 3, (x, z, i, side) => {
        const y = gh(x, z), ry = Math.atan2(P.tx[i], P.tz[i]) - side * Math.PI / 2;
        [[1.2, 1.1], [0.85, 2.85], [0.6, 4.05]].forEach(([r, hh]) => balls.push({ x, y: y + hh, z, sx: r, sy: r, sz: r }));
        noses.push({ x: x + Math.sin(ry) * 0.6, y: y + 4.05, z: z + Math.cos(ry) * 0.6, sx: 1, sy: 1, sz: 1, rx: Math.PI / 2, ry });
        hats.push({ x, y: y + 4.8, z, sx: 1, sy: 1, sz: 1 });
      });
      instanced(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshLambertMaterial({ color: '#ffffff' }), balls);
      instanced(new THREE.ConeGeometry(0.1, 0.6, 6).rotateX(Math.PI / 2).translate(0, 0, 0.3), new THREE.MeshLambertMaterial({ color: '#ff7a1a' }), noses);
      instanced(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 10), new THREE.MeshLambertMaterial({ color: '#15151a' }), hats);
      // Candy canes along the roadside
      const caneTex = TRL.canvasTex(16, 64, g => { for (let y = 0; y < 64; y += 16) { g.fillStyle = '#e8222a'; g.fillRect(0, y, 16, 8); g.fillStyle = '#ffffff'; g.fillRect(0, y + 8, 16, 8); } });
      caneTex.wrapT = THREE.RepeatWrapping; caneTex.repeat.set(1, 3);
      const caneMat = new THREE.MeshLambertMaterial({ map: caneTex }), poles = [], hooks = [];
      for (let i = 0; i < P.N; i += Math.round(34 / P.ds)) for (const side of [-1, 1]) {
        const v = lat(P, i, side * (hw + 4), 0), ry = Math.atan2(P.tx[i], P.tz[i]);
        poles.push({ x: v[0], y: v[1] + 1.6, z: v[2], sx: 1, sy: 1, sz: 1 });
        hooks.push({ x: v[0], y: v[1] + 3.2, z: v[2], sx: 1, sy: 1, sz: 1, ry: ry + Math.PI / 2 });
      }
      instanced(new THREE.CylinderGeometry(0.16, 0.16, 3.2, 8), caneMat, poles);
      instanced(new THREE.TorusGeometry(0.4, 0.16, 6, 10, Math.PI).translate(0.4, 0, 0), caneMat.clone(), hooks);
      // Giant Christmas tree near the start with a gold star and lots of lights
      { const v = lat(P, Math.floor(P.N * 0.97), hw + 34, 0), y = gh(v[0], v[2]);
        const big = new THREE.Group(); big.position.set(v[0], y, v[2]); group.add(big);
        const pine = new THREE.MeshPhongMaterial({ color: '#1d5c33', shininess: 0, flatShading: true });
        [[11, 16, 9], [8.5, 13, 18], [6, 10, 26], [3.6, 8, 32]].forEach(([r, h, yy]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), pine); c.position.y = yy; big.add(c); });
        const st = new THREE.Mesh(new THREE.OctahedronGeometry(1.8), new THREE.MeshBasicMaterial({ color: '#ffd23a' })); st.position.y = 37.5; big.add(st);
        anim.push(t => { st.rotation.y = t; });
        const bp = [], bc = [];
        for (let k = 0; k < 260; k++) { const h = R(), a = R() * 6.3, r = (1 - h) * 10.5 + 0.4; bp.push(Math.cos(a) * r, 3 + h * 32, Math.sin(a) * r); const c = LC[k % LC.length]; bc.push(c.r, c.g, c.b); }
        const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
        big.add(new THREE.Points(bg, new THREE.PointsMaterial({ size: 2.2, vertexColors: true, map: TRL.glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      }
      lamps(46, '#ffd08a', 8);
      const curbMat = new THREE.MeshBasicMaterial({ color: def.accent, side: THREE.DoubleSide });
      for (const side of [-1, 1]) group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, side * (hw + 2.0) + (sd ? side * 0.08 : 0), 1.0), 12, true), side < 0 ? curbMat : new THREE.MeshBasicMaterial({ color: '#2fae5a', side: THREE.DoubleSide })));
    }

    function buildSpooky() {
      const box = new THREE.BoxGeometry(1, 1, 1);
      // Full moon with a soft halo, following the camera like the stars
      const moonTex = TRL.canvasTex(256, 256, (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,246,220,1)'); gr.addColorStop(0.42, 'rgba(255,236,190,1)'); gr.addColorStop(0.46, 'rgba(255,220,160,0.45)'); gr.addColorStop(1, 'rgba(255,200,140,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(200,180,140,0.35)'; [[100, 96, 16], [150, 140, 22], [118, 160, 10], [150, 92, 9]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
      });
      const moon = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, fog: false, depthWrite: false }));
      const md = new THREE.Vector3(...env.sun).normalize().multiplyScalar(2800);
      moon.position.copy(md); moon.lookAt(0, 0, 0);
      const moonG = new THREE.Group(); moonG.add(moon); moonG.userData.followCam = true; group.add(moonG);
      stars(900);

      // Haunted houses with glowing orange windows and pointy roofs
      const houseTex = TRL.canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#2a2230'; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h);
        const r = TRL.rng(66);
        for (const [x, y] of [[20, 24], [76, 24], [20, 74], [76, 74]]) { g.fillStyle = r() < 0.75 ? '#ffae3a' : '#12101a'; g.fillRect(x, y, 32, 30); g.fillStyle = '#1a1420'; g.fillRect(x + 14, y, 4, 30); g.fillRect(x, y + 13, 32, 4); }
      });
      const houseMat = new THREE.MeshLambertMaterial({ map: houseTex, emissiveMap: houseTex, emissive: '#ffffff', emissiveIntensity: 0.7 });
      const roofMat = new THREE.MeshPhongMaterial({ color: '#1a1420', shininess: 0, flatShading: true });
      const houses = [], roofs = [], towers = [], towerRoofs = [];
      scatter(70 * dens, 22, 170, 14, (x, z, i) => {
        const w = 10 + R() * 8, d = 9 + R() * 7, h = 8 + R() * 9, y = gh(x, z), ry = Math.atan2(P.tx[i], P.tz[i]) + (R() - 0.5) * 0.3;
        houses.push({ x, y: y + h / 2, z, sx: w, sy: h, sz: d, ry });
        roofs.push({ x, y: y + h + h * 0.35, z, sx: w * 0.78, sy: h * 0.7, sz: d * 0.78, ry: ry + Math.PI / 4 });
        if (R() < 0.45) { const tx = x + Math.cos(ry) * w * 0.45, tz = z - Math.sin(ry) * w * 0.45, th = h * 1.6;
          towers.push({ x: tx, y: y + th / 2, z: tz, sx: 4, sy: th, sz: 4, ry }); towerRoofs.push({ x: tx, y: y + th + 3, z: tz, sx: 3.6, sy: 6, sz: 3.6, ry: ry + Math.PI / 4 }); }
      });
      instanced(box, houseMat, houses, () => new THREE.Color().setHSL(0.75 + R() * 0.1, 0.15, 0.55 + R() * 0.3));
      instanced(new THREE.ConeGeometry(0.75, 1, 4), roofMat, roofs);
      instanced(box, houseMat.clone(), towers); // own material: towers have no per-instance colors
      instanced(new THREE.ConeGeometry(0.75, 1, 4), roofMat, towerRoofs);

      // Bare dead trees: trunk plus a few crooked branches
      const trunks = [], branches = [];
      scatter(360 * dens, 6, 190, 3, (x, z) => {
        const y = gh(x, z), sc = 0.8 + R() * 0.9;
        trunks.push({ x, y: y + 4 * sc, z, sx: sc, sy: sc, sz: sc, rz: (R() - 0.5) * 0.15 });
        for (let b = 0; b < 3; b++) { const a = R() * 6.3, up = 0.5 + R() * 0.6;
          branches.push({ x: x + Math.cos(a) * 1.2 * sc, y: y + (5 + b * 1.6) * sc, z: z + Math.sin(a) * 1.2 * sc, sx: sc, sy: sc * (0.8 + R() * 0.6), sz: sc, ry: -a, rz: Math.PI / 2 - up }); }
      });
      const barkMat = new THREE.MeshLambertMaterial({ color: '#2b211c' });
      instanced(new THREE.CylinderGeometry(0.25, 0.55, 8, 6), barkMat, trunks);
      instanced(new THREE.CylinderGeometry(0.06, 0.18, 3.4, 5).translate(0, 1.7, 0), barkMat, branches);

      // Graveyards: tombstones and crosses in clusters
      const stones = [], crossV = [], crossH = [];
      scatter(14, 18, 90, 12, (x, z, i) => {
        const ry = Math.atan2(P.tx[i], P.tz[i]);
        for (let k = 0; k < 14; k++) {
          const ox = (k % 5 - 2) * 3.2 + (R() - 0.5), oz = (Math.floor(k / 5) - 1) * 3.6 + (R() - 0.5);
          const px = x + Math.cos(ry) * ox + Math.sin(ry) * oz, pz = z - Math.sin(ry) * ox + Math.cos(ry) * oz, y = gh(px, pz);
          if (R() < 0.7) stones.push({ x: px, y: y + 0.8, z: pz, sx: 1.2, sy: 1.6 + R() * 0.6, sz: 0.3, ry: ry + (R() - 0.5) * 0.3, rz: (R() - 0.5) * 0.2 });
          else { crossV.push({ x: px, y: y + 1.2, z: pz, sx: 0.25, sy: 2.4, sz: 0.25, ry }); crossH.push({ x: px, y: y + 1.7, z: pz, sx: 1.2, sy: 0.25, sz: 0.25, ry }); }
        }
      });
      const stoneMat = new THREE.MeshLambertMaterial({ color: '#7a7682' });
      instanced(box, stoneMat, stones, () => new THREE.Color().setHSL(0.7, 0.05, 0.4 + R() * 0.2));
      const crossMat = stoneMat.clone(); instanced(box, crossMat, crossV); instanced(box, crossMat, crossH);

      // Jack-o-lanterns along the roadside, glowing faces turned to the road
      const pumpkins = [], stems = [], faces = [], glows = [];
      scatter(220 * dens, 3, 40, 1.5, (x, z, i, side) => {
        const y = gh(x, z), sc = 0.8 + R() * 1.1;
        pumpkins.push({ x, y: y + 0.7 * sc, z, sx: 1.25 * sc, sy: 0.9 * sc, sz: 1.25 * sc });
        stems.push({ x, y: y + 1.5 * sc, z, sx: sc, sy: sc, sz: sc, rz: (R() - 0.5) * 0.5 });
        const ry = Math.atan2(P.tx[i], P.tz[i]) - side * Math.PI / 2; // face the road
        faces.push({ x: x + Math.sin(ry) * 1.2 * sc, y: y + 0.75 * sc, z: z + Math.cos(ry) * 1.2 * sc, sx: 1.6 * sc, sy: 1.1 * sc, sz: 1, ry });
        glows.push(x + Math.sin(ry) * 1.6 * sc, y + 0.8 * sc, z + Math.cos(ry) * 1.6 * sc);
      });
      instanced(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhongMaterial({ color: '#ff6a0a', shininess: 20, emissive: '#5a1800' }), pumpkins);
      instanced(new THREE.CylinderGeometry(0.1, 0.16, 0.6, 5), new THREE.MeshLambertMaterial({ color: '#3d5a1e' }), stems);
      const faceTex = TRL.canvasTex(128, 96, (g, w, h) => {
        g.fillStyle = '#ffd24a'; g.shadowColor = '#ffae00'; g.shadowBlur = 10;
        const tri = (pts) => { g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); };
        tri([[22, 40], [42, 14], [56, 40]]); tri([[72, 40], [86, 14], [106, 40]]); tri([[56, 52], [64, 42], [72, 52]]);
        g.beginPath(); g.moveTo(16, 60); [[30, 74], [40, 64], [52, 80], [64, 66], [76, 80], [88, 64], [98, 74], [112, 60], [96, 88], [32, 88]].forEach(p => g.lineTo(...p)); g.closePath(); g.fill();
      });
      instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }), faces);
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(glows, 3));
      const pumpGlow = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ff8a1a', size: 7, map: TRL.glowTex(), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
      group.add(pumpGlow);
      anim.push(t => { pumpGlow.material.opacity = 0.6 + Math.sin(t * 7) * 0.08 + Math.sin(t * 13) * 0.06; });

      // Bats flapping in circles above the road
      const batTex = TRL.canvasTex(64, 32, (g) => {
        g.fillStyle = '#0b0710'; g.beginPath(); g.moveTo(32, 12);
        [[24, 4], [14, 10], [2, 6], [8, 18], [18, 16], [26, 24], [32, 20], [38, 24], [46, 16], [56, 18], [62, 6], [50, 10], [40, 4]].forEach(p => g.lineTo(...p)); g.closePath(); g.fill();
      });
      const batMat = new THREE.MeshBasicMaterial({ map: batTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      for (let k = 0; k < 26; k++) {
        const i = Math.floor(R() * P.N), bat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), batMat);
        const c0 = lat(P, i, (R() - 0.5) * 40, 0), y0 = gh(c0[0], c0[2]) + 14 + R() * 18, rad = 6 + R() * 14, sp = 0.6 + R() * 0.8, ph = R() * 6;
        group.add(bat);
        anim.push(t => { const a = t * sp + ph; bat.position.set(c0[0] + Math.cos(a) * rad, y0 + Math.sin(a * 2.3) * 2, c0[2] + Math.sin(a) * rad); bat.rotation.y = -a; bat.scale.y = 0.6 + Math.abs(Math.sin(t * 14 + ph)) * 0.6; });
      }
      // Orange street lamps and an orange glow strip along the walls
      lamps(46, '#ff8a2a', 8);
      const curbMat = new THREE.MeshBasicMaterial({ color: def.accent, side: THREE.DoubleSide });
      for (const side of [-1, 1]) group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, side * (hw + 2.0) + (sd ? side * 0.08 : 0), 1.0), 12, true), curbMat));
    }

    function buildCity() {
      // Buildings in three window-texture variants
      const variants = [0, 1, 2].map(v => {
        const wt = windowTexture(20 + v, 0.35 + v * 0.12);
        const m = new THREE.MeshLambertMaterial({ map: wt, emissiveMap: wt, emissive: '#ffffff', emissiveIntensity: 0.9 });
        return { m, list: [], rep: [[1, 1.2], [1.2, 2.2], [1.6, 4]][v] };
      });
      const tryBuilding = (x, z, w, d, h) => {
        if (!placeClear(x, z, Math.max(w, d) * 0.72 + flyMargin)) return false;
        const v = h > 110 ? 2 : h > 55 ? 1 : 0;
        variants[v].list.push({ x, y: h / 2, z, sx: w, sy: h, sz: d, ry: R() * 0.2 });
        return true;
      };
      let n = 0, tries = 0;
      while (n < 340 * dens && tries < 4000) {
        tries++;
        const i = Math.floor(R() * P.N), side = R() < 0.5 ? -1 : 1;
        const w = 18 + R() * 26, d = 18 + R() * 26, h = 20 + Math.pow(R(), 1.6) * 170;
        const off = side * (hw + 8 + flyMargin + Math.max(w, d) * 0.6 + R() * 140);
        const v = lat(P, i, off, 0);
        if (tryBuilding(v[0], v[2], w, d, h)) n++;
      }
      // Distant skyline
      for (let k = 0; k < 160 * dens; k++) {
        const a = R() * Math.PI * 2, r = span * 0.45 + R() * 500;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        const h = 60 + R() * 260; variants[2].list.push({ x, y: h / 2, z, sx: 40 + R() * 40, sy: h, sz: 40 + R() * 40 });
      }
      const box = new THREE.BoxGeometry(1, 1, 1);
      variants.forEach(v => {
        const geo = box.clone();
        const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * v.rep[0], uv.getY(i) * v.rep[1]);
        instanced(geo, v.m, v.list, () => new THREE.Color().setHSL(0.62 + R() * 0.1, 0.15, 0.35 + R() * 0.3));
      });
      // Rooftop beacons
      const beacons = [];
      variants[2].list.forEach(b => { if (R() < 0.5) beacons.push(b.x, b.sy + 2, b.z); });
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(beacons, 3));
      group.add(new THREE.Points(bg, new THREE.PointsMaterial({ color: '#ff3040', size: 6, map: TRL.glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));

      // Neon signs facing the road
      const signs = [['TAUNDIE', '#ffcf5a', 'RACING LEGENDS'], ['NEON', '#ff2bd6'], ['24/7', '#2fe0ff', 'OPEN'], ['RAMEN', '#ff4040', 'NOODLE BAR'],
        ['HOTEL', '#7d5bff', 'SKYLINE'], ['TL', '#ffcf5a'], ['ARCADE', '#39ff6a', 'PLAY NOW'], ['CLUB', '#ff2bd6', 'MIDNIGHT'], ['DRIFT', '#2fb8ff', 'KINGS']];
      const signMats = signs.map(s => new THREE.MeshBasicMaterial({ map: signTexture(s[0], s[1], s[2]), side: THREE.DoubleSide }));
      const signGeo = new THREE.PlaneGeometry(1, 1);
      for (let k = 0; k < 46 * dens; k++) {
        const i = Math.floor(R() * P.N); if (inTunnel(i)) continue;
        const side = R() < 0.5 ? -1 : 1;
        const v = lat(P, i, side * (hw + 6 + R() * 6), 0);
        const sm = new THREE.Mesh(signGeo, signMats[k % signMats.length]);
        const w = 12 + R() * 8; sm.scale.set(w, w * 0.31, 1);
        sm.position.set(v[0], 9 + R() * 16, v[2]);
        sm.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + side * (Math.PI / 2 + 0.6) + (R() - 0.5) * 0.4;
        group.add(sm);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, sm.position.y, 6), new THREE.MeshLambertMaterial({ color: '#222' }));
        pole.position.set(v[0], sm.position.y / 2, v[2]); group.add(pole);
        if (R() < 0.3) anim.push(t => { sm.visible = Math.sin(t * 3 + k) > -0.9 || Math.sin(t * 17 + k) > 0; });
      }
      // Street lamps with glow
      lamps(40, '#ffb35a', 9);
      // Light strips on the ground near walls (neon curb)
      const curbMat = new THREE.MeshBasicMaterial({ color: def.accent, side: THREE.DoubleSide });
      for (const side of [-1, 1]) group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, s) => lat(P, i, side * (hw + 2.0) + (s ? side * 0.08 : 0), 1.12), 12, true), curbMat));
      // Stars
      stars(1200);
    }

    function lamps(every, color, h) {
      const poles = [], heads = [], glow = [];
      for (let i = 0; i < P.N; i += Math.round(every / P.ds)) {
        if (inTunnel(i)) continue;
        for (const side of [-1, 1]) {
          const v = lat(P, i, side * (hw + 2.9), 0);
          poles.push({ x: v[0], y: v[1] + h / 2, z: v[2], sx: 0.22, sy: h, sz: 0.22 });
          const v2 = lat(P, i, side * (hw + 1.0), h);
          heads.push({ x: v2[0], y: v2[1], z: v2[2], sx: 2.2, sy: 0.25, sz: 0.7, ry: Math.atan2(-P.tx[i], -P.tz[i]) });
          glow.push(v2[0], v2[1] - 0.3, v2[2]);
        }
      }
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#2a2b30' }), poles);
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color }), heads);
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow, 3));
      group.add(new THREE.Points(gg, new THREE.PointsMaterial({ color, size: 16, map: TRL.glowTex(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })));
    }

    function stars(n) {
      const s = [];
      for (let k = 0; k < n; k++) {
        const u = R() * Math.PI * 2, v = 0.08 + R() * 0.9;
        s.push(Math.cos(u) * 3000 * Math.cos(v), Math.sin(v) * 3000, Math.sin(u) * 3000 * Math.cos(v));
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }));
      pts.userData.followCam = true; group.add(pts);
    }

    function trees(count, minOff, maxOff, opts) {
      const trunks = [], crowns = [];
      scatter(count, minOff, maxOff, 4, (x, z) => {
        const y = gh(x, z); if (opts.minY !== undefined && y < opts.minY) return; if (opts.maxY !== undefined && y > opts.maxY) return;
        const s = 0.7 + R() * 0.8;
        trunks.push({ x, y: y + 1.5 * s, z, sx: s, sy: s, sz: s });
        crowns.push({ x, y: y + (opts.palm ? 8 : 6) * s, z, sx: s * (opts.palm ? 1 : 1), sy: s * (opts.palm ? 0.5 : 1), sz: s, ry: R() * 6, rz: opts.palm ? (R() - 0.5) * 0.3 : 0 });
      });
      const trunkGeo = opts.palm ? new THREE.CylinderGeometry(0.25, 0.4, 9, 6).translate(0, 3, 0) : new THREE.CylinderGeometry(0.3, 0.45, 3, 6);
      instanced(trunkGeo, new THREE.MeshLambertMaterial({ color: opts.palm ? '#8a6a44' : '#4a3424' }), trunks);
      const crownGeo = opts.palm ? new THREE.ConeGeometry(4.5, 2.2, 7, 1, true) : new THREE.ConeGeometry(2.6, 9, 7);
      instanced(crownGeo, new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 0, flatShading: true, side: opts.palm ? THREE.DoubleSide : THREE.FrontSide }), crowns,
        () => new THREE.Color(opts.color).offsetHSL((R() - 0.5) * 0.04, 0, (R() - 0.5) * 0.12));
    }

    function rocks(count, minOff, maxOff, color, scaleMin, scaleMax) {
      const list = [];
      scatter(count, minOff, maxOff, scaleMax, (x, z) => {
        const s = scaleMin + R() * (scaleMax - scaleMin);
        list.push({ x, y: gh(x, z) + s * 0.2, z, sx: s * (0.8 + R() * 0.6), sy: s * (0.5 + R() * 0.7), sz: s * (0.8 + R() * 0.6), rx: R(), ry: R() * 6, rz: R() });
      });
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshPhongMaterial({ color, shininess: 0, flatShading: true }), list,
        () => new THREE.Color(color).offsetHSL(0, 0, (R() - 0.5) * 0.1));
    }

    function farPeaks(n, rMin, rMax, hMin, hMax, color, snow) {
      const list = [], caps = [];
      for (let k = 0; k < n; k++) {
        const a = R() * Math.PI * 2, r = rMin + R() * (rMax - rMin);
        const h = hMin + R() * (hMax - hMin), w = h * (0.9 + R() * 0.8);
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        list.push({ x, y: h / 2 - 40, z, sx: w, sy: h, sz: w, ry: R() * 6 });
        if (snow) caps.push({ x, y: h - 40 - h * 0.14, z, sx: w * 0.3, sy: h * 0.3, sz: w * 0.3, ry: list[k].ry });
      }
      instanced(new THREE.ConeGeometry(0.5, 1, 7), new THREE.MeshPhongMaterial({ color, shininess: 0, flatShading: true, fog: true }), list,
        () => new THREE.Color(color).offsetHSL(0, 0, (R() - 0.5) * 0.08));
      if (snow) instanced(new THREE.ConeGeometry(0.505, 1, 7), new THREE.MeshPhongMaterial({ color: '#f4f6fa', shininess: 0, flatShading: true }), caps);
    }

    function buildMountain() {
      trees(900 * dens, 6, 160, { color: '#2f5a2a' });
      rocks(120 * dens, 5, 90, '#7d786f', 3, 14);
      farPeaks(40, span * 0.55, span * 0.95, 500, 1100, '#6e7480', true);
      // Snow poles / chevrons on the outside of tight bends
      const chevTex = TRL.canvasTex(64, 64, (g) => { g.fillStyle = '#111'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffd400'; g.beginPath(); g.moveTo(14, 8); g.lineTo(44, 32); g.lineTo(14, 56); g.lineTo(26, 56); g.lineTo(56, 32); g.lineTo(26, 8); g.fill(); });
      const chevMat = new THREE.MeshBasicMaterial({ map: chevTex, side: THREE.DoubleSide });
      for (let i = 0; i < P.N; i += 9) {
        if (Math.abs(P.curv[i]) < 1 / 90 || inTunnel(i)) continue;
        const side = P.curv[i] > 0 ? 1 : -1; // outside of turn
        const v = lat(P, i, side * (hw + 2.4), 1.8);
        const c = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), chevMat);
        c.position.set(...v); c.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + Math.PI; if (side < 0) c.scale.x = -1;
        group.add(c);
      }
    }

    function buildDesert() {
      const cacti = [], arms = [];
      scatter(260 * dens, 6, 200, 3, (x, z) => {
        const y = gh(x, z), s = 0.8 + R() * 0.9;
        cacti.push({ x, y: y + 3 * s, z, sx: s, sy: s, sz: s });
        if (R() < 0.8) arms.push({ x: x + 0.8 * s, y: y + 3.4 * s, z, sx: s, sy: s * 0.6, sz: s, rz: -0.2 });
        if (R() < 0.6) arms.push({ x: x - 0.8 * s, y: y + 2.8 * s, z, sx: s, sy: s * 0.5, sz: s, rz: 0.2 });
      });
      const cm = new THREE.MeshPhongMaterial({ color: '#4f7a3a', shininess: 0, flatShading: true });
      instanced(new THREE.CylinderGeometry(0.45, 0.5, 6, 7), cm, cacti);
      instanced(new THREE.CylinderGeometry(0.32, 0.35, 3, 6), cm, arms);
      rocks(160 * dens, 6, 220, '#b0683a', 2, 9);
      // Mesas
      const mesas = [];
      for (let k = 0; k < 34; k++) {
        const a = R() * Math.PI * 2, r = span * 0.42 + R() * span * 0.5;
        const h = 60 + R() * 140, w = 120 + R() * 260;
        mesas.push({ x: cx + Math.cos(a) * r, y: h / 2 - 5, z: cz + Math.sin(a) * r, sx: w, sy: h, sz: w * (0.5 + R()), ry: R() * 6 });
      }
      instanced(new THREE.CylinderGeometry(0.42, 0.5, 1, 9), new THREE.MeshPhongMaterial({ color: '#b5643a', shininess: 0, flatShading: true }), mesas,
        () => new THREE.Color('#b5643a').offsetHSL(0, 0, (R() - 0.5) * 0.1));
      // Telephone poles
      const poles = [], bars = [];
      for (let i = 0; i < P.N; i += 25) {
        const v = lat(P, i, hw + 9, 0); const y = gh(v[0], v[2]);
        poles.push({ x: v[0], y: y + 5, z: v[2], sx: 0.3, sy: 10, sz: 0.3 });
        bars.push({ x: v[0], y: y + 9.2, z: v[2], sx: 3, sy: 0.2, sz: 0.2, ry: Math.atan2(-P.tx[i], -P.tz[i]) });
      }
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#6b4a2a' }), poles);
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#6b4a2a' }), bars);
      // Billboard
      billboards(8);
    }

    function billboards(n) {
      const ads = [new THREE.MeshBasicMaterial({ map: bannerTexture('ads'), side: THREE.DoubleSide }),
        new THREE.MeshBasicMaterial({ map: signTexture('TAUNDIE', '#ffcf5a', 'NEW CARS COMING SOON'), side: THREE.DoubleSide })];
      for (let k = 0; k < n; k++) {
        const i = Math.floor((k + 0.5) / n * P.N); if (inTunnel(i)) continue;
        const side = k % 2 ? 1 : -1;
        const v = lat(P, i, side * (hw + 16), 0); const y = gh(v[0], v[2]);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(24, 7.5), ads[k % 2]);
        b.position.set(v[0], y + 11, v[2]); b.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + Math.PI - side * 0.5; group.add(b);
        const back = new THREE.Mesh(new THREE.BoxGeometry(24.6, 8, 0.4), new THREE.MeshLambertMaterial({ color: '#222' }));
        back.position.copy(b.position); back.rotation.copy(b.rotation); back.translateZ(-0.3); group.add(back);
        for (const dx of [-7, 7]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), back.material); p.position.copy(b.position); p.rotation.copy(b.rotation); p.translateX(dx); p.translateY(-8); p.translateZ(-0.4); group.add(p); }
      }
    }

    function buildCoastal() {
      // Ocean
      const wTex = noiseTexture(5, 128, 80); wTex.repeat.set(220, 220);
      const ocean = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#145a86', roughness: 0.12, metalness: 0.55, bumpMap: wTex, bumpScale: 0.6 }));
      ocean.position.set(cx, 0, cz); group.add(ocean);
      anim.push(t => { wTex.offset.set(t * 0.01, t * 0.006); });
      trees(380 * dens, 6, 150, { color: '#3f8a3a', palm: true, minY: 1 });
      rocks(90 * dens, 6, 120, '#8a8070', 3, 12);
      // Islands and sailboats
      const isl = [];
      for (let k = 0; k < 12; k++) isl.push({ x: minX - 500 - R() * 1800, y: -10, z: cz + (R() - 0.5) * 3000, sx: 150 + R() * 300, sy: 40 + R() * 120, sz: 150 + R() * 300 });
      instanced(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshPhongMaterial({ color: '#4c6a44', shininess: 0, flatShading: true }), isl);
      const sailMat = new THREE.MeshLambertMaterial({ color: '#f4f2ea', side: THREE.DoubleSide }), hullMat = new THREE.MeshLambertMaterial({ color: '#f0f0f0' });
      for (let k = 0; k < 14; k++) {
        const b = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1, 8), hullMat); b.add(hull);
        const sail = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.5, -2), new THREE.Vector3(0, 11, 0), new THREE.Vector3(0, 0.5, 3)]), sailMat);
        b.add(sail);
        b.position.set(minX - 120 - R() * 900, 0.4, cz + (R() - 0.5) * 1800); b.rotation.y = R() * 6; group.add(b);
        const ph = R() * 6; anim.push(t => { b.position.y = 0.4 + Math.sin(t + ph) * 0.3; b.rotation.z = Math.sin(t * 0.8 + ph) * 0.06; });
      }
      // Lighthouse
      const lh = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 26, 14), new THREE.MeshLambertMaterial({ map: TRL.canvasTex(16, 64, (g) => { for (let y = 0; y < 64; y += 16) { g.fillStyle = (y / 16) % 2 ? '#c42020' : '#f4f4f4'; g.fillRect(0, y, 16, 16); } }) }));
      tower.position.y = 13; lh.add(tower);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3, 12), new THREE.MeshBasicMaterial({ color: '#fff3c0' })); lamp.position.y = 27.5; lh.add(lamp);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(6, 120, 16, 1, true).translate(0, -60, 0).rotateZ(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 27.5; lh.add(beam);
      anim.push(t => { beam.rotation.y = t * 0.8; });
      const lx = minX - 70, lz = cz + 120; lh.position.set(lx, Math.max(2, gh(lx, lz)), lz); group.add(lh);
      // Guard rail posts for highway look
      lamps(70, '#ffe0a0', 10);
      billboards(6);
    }

    function buildCircuit() {
      // Mowing stripes on terrain are in the ground colors; add grandstands, pit building, ad boards, trees
      const standMat = new THREE.MeshLambertMaterial({ color: '#c9ccd2' });
      const crowdTex = TRL.canvasTex(256, 64, (g, w, h) => {
        g.fillStyle = '#3a3d44'; g.fillRect(0, 0, w, h);
        const r = TRL.rng(4), cols = ['#e8b64a', '#ff3b3b', '#ffffff', '#3fa9ff', '#111', '#ffd400'];
        for (let i = 0; i < 900; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(r() * w, r() * h, 3, 4); }
      });
      crowdTex.wrapS = crowdTex.wrapT = THREE.RepeatWrapping; crowdTex.repeat.set(6, 3);
      const crowdMat = new THREE.MeshLambertMaterial({ map: crowdTex });
      const roofMat = new THREE.MeshStandardMaterial({ color: '#16171b', metalness: 0.6, roughness: 0.4 });
      const stands = [[0.03, 1], [0.08, 1], [0.95, 1], [0.3, -1], [0.55, 1], [0.75, -1]];
      for (const [f, side] of stands) {
        const i = Math.floor(f * P.N);
        const g = new THREE.Group();
        for (let row = 0; row < 6; row++) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(60, 1.4, 2.2), row % 2 ? standMat : crowdMat);
          st.position.set(0, 1 + row * 1.4, row * 2.2); g.add(st);
        }
        const back = new THREE.Mesh(new THREE.BoxGeometry(60, 12, 1), standMat); back.position.set(0, 6, 13.5); g.add(back);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(62, 0.6, 16), roofMat); roof.position.set(0, 13, 7); roof.rotation.x = -0.08; g.add(roof);
        const v = lat(P, i, side * (hw + 14), 0);
        g.position.set(v[0], gh(v[0], v[2]), v[2]);
        g.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
        if (placeClear(v[0], v[2], 10)) group.add(g);
      }
      // Pit building on the main straight
      const pi = Math.floor(0.97 * P.N);
      const pit = new THREE.Group();
      const pb = new THREE.Mesh(new THREE.BoxGeometry(120, 9, 14), new THREE.MeshLambertMaterial({ color: '#e9eaee' })); pb.position.y = 4.5; pit.add(pb);
      const glassTop = new THREE.Mesh(new THREE.BoxGeometry(120, 4, 12), new THREE.MeshStandardMaterial({ color: '#1b2633', metalness: 0.9, roughness: 0.1 })); glassTop.position.y = 11; pit.add(glassTop);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(60, 6), new THREE.MeshBasicMaterial({ map: bannerTexture('ads') })); sign.position.set(0, 16, -6); sign.rotation.y = Math.PI; pit.add(sign);
      for (let k = 0; k < 10; k++) { const door = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshLambertMaterial({ color: k % 2 ? '#2b2c31' : '#e8b64a' })); door.position.set(-50 + k * 11, 3.2, -7.05); door.rotation.y = Math.PI; pit.add(door); }
      const pv = lat(P, pi, -(hw + 22), 0); pit.position.set(pv[0], gh(pv[0], pv[2]), pv[2]); pit.rotation.y = Math.atan2(-P.tz[pi], P.tx[pi]) + Math.PI;
      group.add(pit);
      // Ad boards on the walls
      const adMat = new THREE.MeshBasicMaterial({ map: bannerTexture('ads'), side: THREE.DoubleSide });
      for (let i = 20; i < P.N; i += 40) {
        if (Math.abs(P.curv[i]) > 1 / 150) continue;
        for (const side of [-1, 1]) {
          const v = lat(P, i, side * (hw + 1.9), 0.5);
          const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.0), adMat);
          b.position.set(...v); b.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + side * Math.PI / 2;
          group.add(b);
        }
      }
      trees(500 * dens, 40, 260, { color: '#2f6a2a' });
      // Light towers
      const towers = [];
      for (let k = 0; k < 14; k++) { const i = Math.floor(k / 14 * P.N), v = lat(P, i, (k % 2 ? 1 : -1) * (hw + 30), 0); if (placeClear(v[0], v[2], 4)) towers.push({ x: v[0], y: gh(v[0], v[2]) + 14, z: v[2], sx: 0.8, sy: 28, sz: 0.8 }); }
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#888c94' }), towers);
      farPeaks(26, span * 0.6, span * 0.95, 160, 420, '#5f7a64', false);
    }

    function buildStadium() {
      // Which side of the loop faces outward (stands go on the outside)
      let cxs = 0, czs = 0; for (let i = 0; i < P.N; i++) { cxs += P.px[i]; czs += P.pz[i]; } cxs /= P.N; czs /= P.N;
      let vote = 0; for (let i = 0; i < P.N; i += 5) vote += (-P.tz[i]) * (P.px[i] - cxs) + P.tx[i] * (P.pz[i] - czs);
      const out = vote > 0 ? 1 : -1;
      const in0 = hw + 2 + flyMargin + 4; // stands start beyond the flying zone
      // Run-off apron between the wall and the stands
      const apronMat = new THREE.MeshLambertMaterial({ map: TRL.canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#3a3c44'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f5fd0'; g.fillRect(0, 0, w, 6); }), side: THREE.DoubleSide });
      apronMat.map.wrapS = apronMat.map.wrapT = THREE.RepeatWrapping;
      group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, out * (sd ? in0 : hw + 2.2), 0.01), 12, true), apronMat));
      // Tiered seating bowl with crowd
      const crowdTex = TRL.canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#23252c'; g.fillRect(0, 0, w, h);
        const r = TRL.rng(11), cols = ['#e8b64a', '#ffd34d', '#ff3b3b', '#ffffff', '#3fa9ff', '#111', '#ff7a2e', '#2bdc5c'];
        for (let row = 0; row < h; row += 8) { g.fillStyle = '#15161b'; g.fillRect(0, row + 6, w, 2); }
        for (let i = 0; i < 3200; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(Math.floor(r() * w / 3) * 3, Math.floor(r() * h / 8) * 8 + 1, 2, 4); }
      });
      crowdTex.wrapS = crowdTex.wrapT = THREE.RepeatWrapping;
      const seatMat = new THREE.MeshLambertMaterial({ map: crowdTex, side: THREE.DoubleSide });
      const tiers = [[in0, 2.5], [in0 + 30, 20], [in0 + 34, 22], [in0 + 62, 42]];
      for (let k = 0; k < tiers.length - 1; k++) {
        const a = tiers[k], b = tiers[k + 1];
        const mat = k === 1 ? new THREE.MeshLambertMaterial({ color: '#1b1c22', side: THREE.DoubleSide }) : seatMat;
        group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, out * (sd ? b[0] : a[0]), sd ? b[1] : a[1]), 10, true), mat));
      }
      // Front wall of the stands with Taundie ads
      const adTex = bannerTexture('ads'); adTex.wrapS = adTex.wrapT = THREE.RepeatWrapping;
      const frontMat = new THREE.MeshBasicMaterial({ map: TRL.canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#0d0d10'; g.fillRect(0, 0, w, h); g.font = 'italic 900 40px Arial Black, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#e8b64a'; g.fillText('TAUNDIE', 20, h / 2 + 2); g.fillStyle = '#fff'; g.fillText('LEGENDS', 270, h / 2 + 2); }), side: THREE.DoubleSide });
      frontMat.map.wrapS = THREE.RepeatWrapping;
      group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, out * in0, sd ? 2.5 : 0), 24, true), frontMat));
      // Back wall and roof canopy with a light strip
      const darkMat = new THREE.MeshStandardMaterial({ color: '#16171c', metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide });
      group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, out * (in0 + 62), sd ? 52 : 0), 10, true), darkMat));
      group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, out * (sd ? in0 + 64 : in0 + 24), sd ? 52 : 50), 10, true), darkMat));
      group.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, out * (in0 + 24), sd ? 49.2 : 48.4), 10, true), new THREE.MeshBasicMaterial({ color: '#ffe6a8', side: THREE.DoubleSide })));
      // Floodlight rigs along the roof edge
      const rigs = [], glow = [];
      for (let i = 0; i < P.N; i += Math.round(70 / P.ds)) {
        const v = lat(P, i, out * (in0 + 26), 54);
        rigs.push({ x: v[0], y: v[1], z: v[2], sx: 10, sy: 3, sz: 1.2, ry: Math.atan2(P.tx[i], P.tz[i]) });
        glow.push(v[0], v[1] - 1, v[2]);
      }
      instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fffbe8' }), rigs);
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow, 3));
      group.add(new THREE.Points(gg, new THREE.PointsMaterial({ color: '#fff4d0', size: 60, map: TRL.glowTex(), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
      // Giant gold banners hanging from the roof
      const banTex = TRL.canvasTex(128, 512, (g, w, h) => {
        g.fillStyle = '#0b0b0e'; g.fillRect(0, 0, w, h);
        const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#fff1b8'); grd.addColorStop(1, '#b07a1a');
        g.fillStyle = grd; g.fillRect(6, 6, w - 12, 8); g.fillRect(6, h - 14, w - 12, 8);
        g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.font = 'italic 900 56px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAUNDIE', 0, 4); g.restore();
      });
      const banMat = new THREE.MeshBasicMaterial({ map: banTex, side: THREE.DoubleSide });
      for (let i = 0; i < P.N; i += Math.round(140 / P.ds)) {
        const v = lat(P, i, out * (in0 + 25), 38);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(6, 20), banMat);
        b.position.set(...v); b.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + out * Math.PI / 2; group.add(b);
      }
      // Crowd camera flashes
      const seats = [];
      for (let k = 0; k < 900; k++) { const i = Math.floor(R() * P.N), f = R(); const v = lat(P, i, out * (in0 + 2 + f * 58), 3 + f * 38); seats.push(v); }
      const flashPos = new Float32Array(60 * 3), fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
      group.add(new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: 3, map: TRL.glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      let lastFlash = -1;
      anim.push(t => { const step = Math.floor(t * 8); if (step === lastFlash) return; lastFlash = step; for (let k = 0; k < 60; k++) flashPos.set(seats[Math.floor(Math.random() * seats.length)], k * 3); fg.attributes.position.needsUpdate = true; });
      // Infield: giant four-sided video scoreboard and the Taundie tower
      const scr = TRL.canvasTex(512, 256, (g, w, h) => {
        const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#120a02'); grd.addColorStop(1, '#2a1a05'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
        g.drawImage(TRL.Models.logoTex().image, w / 2 - 70, 10, 140, 140);
        g.font = 'italic 900 44px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd98a'; g.fillText('LEGENDS FINALE', w / 2, 200);
        g.font = '700 22px Arial, sans-serif'; g.fillStyle = '#fff'; g.fillText('TAUNDIE LEGENDS ARENA', w / 2, 236);
      });
      const scrMat = new THREE.MeshBasicMaterial({ map: scr });
      const board = new THREE.Group();
      const cube = new THREE.Mesh(new THREE.BoxGeometry(44, 22, 44), [scrMat, scrMat, darkMat, darkMat, scrMat, scrMat]); cube.position.y = 46; board.add(cube);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(2, 3, 36, 12), darkMat); mast.position.y = 18; board.add(mast);
      board.position.set(cxs, 0, czs); group.add(board);
      anim.push(t => { cube.rotation.y = t * 0.15; });
      const towerMat = new THREE.MeshStandardMaterial({ color: '#e3ac38', metalness: 1, roughness: 0.2 });
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(3, 6, 70, 6), towerMat);
      const ti = Math.floor(P.N * 0.02), tv = lat(P, ti, -out * (in0 + 10), 35); tower.position.set(...tv); group.add(tower);
      const tl = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: TRL.Models.logoTex(), transparent: true, side: THREE.DoubleSide }));
      tl.position.set(tv[0], 78, tv[2]); group.add(tl); anim.push(t => { tl.rotation.y = t * 0.8; });
      // Pit building on the inside of the main straight
      const pi = Math.floor(0.95 * P.N);
      const pit = new THREE.Group();
      const pb = new THREE.Mesh(new THREE.BoxGeometry(140, 10, 16), new THREE.MeshLambertMaterial({ color: '#e9eaee' })); pb.position.y = 5; pit.add(pb);
      const glassTop = new THREE.Mesh(new THREE.BoxGeometry(140, 5, 14), new THREE.MeshStandardMaterial({ color: '#1b2633', metalness: 0.9, roughness: 0.1 })); glassTop.position.y = 12.5; pit.add(glassTop);
      for (let k = 0; k < 12; k++) { const door = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshLambertMaterial({ color: k % 2 ? '#2b2c31' : '#e8b64a' })); door.position.set(-60 + k * 11, 3.6, -8.05); door.rotation.y = Math.PI; pit.add(door); }
      const pv = lat(P, pi, -out * (in0 + 8), 0); pit.position.set(pv[0], 0, pv[2]); pit.rotation.y = Math.atan2(-P.tz[pi], P.tx[pi]) + (out > 0 ? Math.PI : 0);
      group.add(pit);
      // Wall ads around the circuit
      const adMat = new THREE.MeshBasicMaterial({ map: adTex, side: THREE.DoubleSide });
      for (let i = 20; i < P.N; i += 30) for (const side of [-1, 1]) {
        const v = lat(P, i, side * (hw + 1.9), 0.5);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.0), adMat);
        b.position.set(...v); b.rotation.y = Math.atan2(P.tx[i], P.tz[i]) + side * Math.PI / 2; group.add(b);
      }
      // Fireworks over the stands
      const FW = 6, PER = 50, fwPos = new Float32Array(FW * PER * 3), fwCol = new Float32Array(FW * PER * 3);
      const fwg = new THREE.BufferGeometry(); fwg.setAttribute('position', new THREE.BufferAttribute(fwPos, 3)); fwg.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
      const fwPts = new THREE.Points(fwg, new THREE.PointsMaterial({ size: 5, vertexColors: true, map: TRL.glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      fwPts.frustumCulled = false; group.add(fwPts);
      const fwCols = ['#ffd34d', '#ff3b3b', '#5fd4ff', '#ffffff', '#ff2bd6', '#2bdc5c'].map(c => new THREE.Color(c));
      const bursts = [];
      for (let b = 0; b < FW; b++) {
        const dirs = []; for (let k = 0; k < PER; k++) { const u = R() * Math.PI * 2, v = Math.acos(2 * R() - 1); dirs.push([Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)]); }
        bursts.push({ dirs, phase: b / FW * 3.2, center: null });
      }
      anim.push(t => {
        bursts.forEach((b, bi) => {
          const cyc = 3.2, lt = (t + b.phase) % cyc, cycle = Math.floor((t + b.phase) / cyc);
          if (b.cycle !== cycle) { b.cycle = cycle; const i = Math.floor(Math.random() * P.N); b.center = lat(P, i, out * (in0 + 30 + Math.random() * 30), 80 + Math.random() * 40); b.col = fwCols[Math.floor(Math.random() * fwCols.length)]; }
          const r = Math.min(1, lt / 1.2) * 28, fade = Math.max(0, 1 - lt / 2.2), drop = lt * lt * 2;
          for (let k = 0; k < PER; k++) {
            const d = b.dirs[k], o = (bi * PER + k) * 3;
            fwPos[o] = b.center[0] + d[0] * r; fwPos[o + 1] = b.center[1] + d[1] * r - drop; fwPos[o + 2] = b.center[2] + d[2] * r;
            fwCol[o] = b.col.r * fade; fwCol[o + 1] = b.col.g * fade; fwCol[o + 2] = b.col.b * fade;
          }
        });
        fwg.attributes.position.needsUpdate = true; fwg.attributes.color.needsUpdate = true;
      });
      stars(900);
    }

    /* Sky, lights, fog */
    const sky = makeSky(env);
    group.add(sky);
    const hemi = new THREE.HemisphereLight(env.hemiSky, env.hemiGround, env.hemiI);
    group.add(hemi);
    const dir = new THREE.DirectionalLight(env.dirCol, env.dirI);
    dir.position.set(...env.sun).normalize().multiplyScalar(100);
    if (def.env === 'City') dir.position.set(0.3, 1, 0.2).multiplyScalar(100);
    group.add(dir);
    const fog = new THREE.Fog(env.fog, env.fogNear, env.fogFar);

    // Environment map for car reflections
    let envMap = null;
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      const es = new THREE.Scene();
      es.add(makeSky(env));
      if (def.env === 'City') {
        const cols = ['#ff2bd6', '#2fe0ff', '#ffcf5a', '#7d5bff'];
        for (let k = 0; k < 14; k++) {
          const p = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), new THREE.MeshBasicMaterial({ color: cols[k % 4], side: THREE.DoubleSide }));
          const a = k / 14 * Math.PI * 2; p.position.set(Math.cos(a) * 1500, 120 + (k % 3) * 160, Math.sin(a) * 1500); p.lookAt(0, 0, 0); es.add(p);
        }
      }
      envMap = pm.fromScene(es, 0.02).texture;
      pm.dispose();
    } catch (e) { envMap = null; }

    /* Flying-car airspace borders: faint energy curtains past the walls */
    const flyBorder = new THREE.Group();
    const curtainTex = TRL.canvasTex(8, 128, (g, w, h) => { const grd = g.createLinearGradient(0, h, 0, 0); grd.addColorStop(0, 'rgba(95,212,255,0.9)'); grd.addColorStop(0.15, 'rgba(95,212,255,0.35)'); grd.addColorStop(1, 'rgba(95,212,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, h); });
    const curtainMat = new THREE.MeshBasicMaterial({ map: curtainTex, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const side of [-1, 1]) flyBorder.add(new THREE.Mesh(ribbon(P, 0, P.N, (i, sd) => lat(P, i, side * (hw + 2 + flyMargin), sd ? 30 : -2), 12, true), curtainMat));
    flyBorder.visible = false; group.add(flyBorder);

    /* Minimap path */
    const mm = [];
    for (let i = 0; i < P.N; i += 4) mm.push([P.px[i], P.pz[i]]);

    /* Queries */
    function nearest(x, z, hint) {
      let best = hint, bd = Infinity;
      const scan = (from, to) => {
        for (let k = from; k <= to; k++) {
          const i = ((k % P.N) + P.N) % P.N, dx = x - P.px[i], dz = z - P.pz[i], d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = i; }
        }
      };
      if (hint == null || hint < 0) { scan(0, P.N - 1); }
      else { scan(hint - 30, hint + 30); if (bd > 40 * 40) scan(0, P.N - 1); }
      const i = best, dx = x - P.px[i], dz = z - P.pz[i];
      const along = dx * P.tx[i] + dz * P.tz[i];
      const latd = dx * -P.tz[i] + dz * P.tx[i];
      const j = along >= 0 ? (i + 1) % P.N : (i - 1 + P.N) % P.N;
      const f = Math.min(1, Math.abs(along) / P.ds);
      const y = P.py[i] + (P.py[j] - P.py[i]) * f;
      let s = i * P.ds + along; if (s < 0) s += P.L; if (s >= P.L) s -= P.L;
      return { i, lat: latd, s, y };
    }
    function pointAt(s, off) {
      s = ((s % P.L) + P.L) % P.L;
      const f = s / P.ds, i = Math.floor(f) % P.N, j = (i + 1) % P.N, t = f - Math.floor(f);
      const x = P.px[i] + (P.px[j] - P.px[i]) * t, y = P.py[i] + (P.py[j] - P.py[i]) * t, z = P.pz[i] + (P.pz[j] - P.pz[i]) * t;
      let txx = P.tx[i] + (P.tx[j] - P.tx[i]) * t, tzz = P.tz[i] + (P.tz[j] - P.tz[i]) * t;
      const l = Math.hypot(txx, tzz); txx /= l; tzz /= l;
      return { x: x - tzz * off, y, z: z + txx * off, tx: txx, tz: tzz, i, slope: P.ty[i] };
    }

    function update(t, camera) {
      sky.position.copy(camera.position);
      group.children.forEach(c => { if (c.userData.followCam) c.position.copy(camera.position); });
      for (const f of anim) f(t);
    }

    function setLights(n) { // n: 0..5 lit starting lights, -1 = green
      lightsRow.forEach((l, k) => l.material.color.set(n < 0 ? '#14ff5a' : (k < n ? '#ff1a1a' : '#330000')));
    }

    function dispose() {
      group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      if (envMap) envMap.dispose();
    }

    return { def, env, P, L: P.L, hw, wallOff: hw + 2.0, group, fog, envMap, gates, minimap: mm, bounds: { minX, maxX, minZ, maxZ },
      nearest, pointAt, update, setLights, dispose, tunnels, inTunnel, exposure: env.exposure,
      flyMargin, flyBorder, groundAt: (x, z) => isCity ? 0 : groundHeight(x, z) };
  }

  return { build, buildPath, makeSky };
})();
