// Room shell, decor, outside view and shared registries.
import * as THREE from 'three';
import { canvasTex, glow, std, box, mesh, neonSign, rand, pick, roundRect, glowSpriteTexture } from './util.js';

export const ROOM = { minX: -32, maxX: 32, minZ: -22, maxZ: 22, H: 12, balc: { minX: -14, maxX: 14, minZ: 22, maxZ: 30 } };

export function createRegistry() {
  return { colliders: [], interact: [], zones: [], updaters: [], pois: [], seats: [], beatFx: [] };
}

export function addCollider(W, minX, maxX, minZ, maxZ) { W.colliders.push({ minX, maxX, minZ, maxZ }); }
export function addBox(W, cx, cz, w, d, rot = 0) {
  const q = Math.abs(Math.round(rot / (Math.PI / 2))) % 2 === 1;
  const hw = (q ? d : w) / 2, hd = (q ? w : d) / 2;
  addCollider(W, cx - hw, cx + hw, cz - hd, cz + hd);
}

const NEON = ['#35e7ff', '#ff3ec9', '#ffd25c', '#7dff6a', '#a06bff', '#ff7a00'];

export function buildShell(scene, W, env) {
  const { minX, maxX, minZ, maxZ, H } = ROOM;
  // Floor: dark glossy tiles
  const floorTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#0d0b18'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 14 + ((i + j) % 2) * 5 + Math.random() * 3;
      g.fillStyle = `rgb(${v},${v - 2},${v + 12})`; g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      for (let k = 0; k < 12; k++) { g.strokeStyle = `rgba(160,140,255,${Math.random() * 0.05})`; g.beginPath(); g.moveTo(i * 128 + Math.random() * 128, j * 128); g.bezierCurveTo(i * 128 + Math.random() * 128, j * 128 + 40, i * 128 + Math.random() * 128, j * 128 + 90, i * 128 + Math.random() * 128, j * 128 + 128); g.stroke(); }
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(16, 11);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.32, metalness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);

  // Ceiling
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ), std('#07060d', { roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; scene.add(ceil);
  for (let x = -28; x <= 28; x += 8) box(0.12, 0.05, 40, glow('#a06bff', 1.2), x, H - 0.05, 0, scene);

  // Walls with panel texture
  const wallTex = canvasTex(512, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#151129'); gr.addColorStop(1, '#0b0916');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 3;
    for (let x = 0; x < 512; x += 128) { roundRect(g, x + 8, 20, 112, 472, 10); g.stroke(); }
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const wallMat = (rep) => { const t = wallTex.clone(); t.needsUpdate = true; t.repeat.set(rep, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0.2 }); };
  const wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallMat(w / 6)); m.position.set(x, H / 2, z); m.rotation.y = ry; scene.add(m); return m; };
  wall(maxX - minX, 0, minZ, 0);
  wall(maxZ - minZ, minX, 0, Math.PI / 2);
  wall(maxZ - minZ, maxX, 0, -Math.PI / 2);
  wall(18, -23, maxZ, Math.PI);
  wall(18, 23, maxZ, Math.PI);

  // Neon trim (top + base)
  const trim = (len, x, y, z, ry, c) => { const m = box(len, 0.08, 0.08, glow(c, 2.2), x, y, z, scene); m.rotation.y = ry; };
  trim(64, 0, H - 0.4, minZ + 0.05, 0, '#35e7ff'); trim(64, 0, 0.08, minZ + 0.05, 0, '#ff3ec9');
  trim(44, minX + 0.05, H - 0.4, 0, Math.PI / 2, '#35e7ff'); trim(44, minX + 0.05, 0.08, 0, Math.PI / 2, '#ff3ec9');
  trim(44, maxX - 0.05, H - 0.4, 0, Math.PI / 2, '#35e7ff'); trim(44, maxX - 0.05, 0.08, 0, Math.PI / 2, '#ff3ec9');
  for (const s of [-1, 1]) { trim(18, 23 * s, H - 0.4, maxZ - 0.05, 0, '#35e7ff'); trim(18, 23 * s, 0.08, maxZ - 0.05, 0, '#ff3ec9'); }
  // Vertical light pilasters on side walls
  for (let z = -18; z <= 18; z += 9) for (const x of [minX + 0.1, maxX - 0.1]) {
    if (x < 0 && z > -10 && z < 8) continue; // keep LED wall area clear
    box(0.12, H - 1, 0.12, glow(z % 18 === 0 ? '#a06bff' : '#35e7ff', 1.8), x, H / 2, z, scene);
  }

  // Walls colliders
  addCollider(W, -60, 60, -60, minZ); addCollider(W, -60, minX, -60, 60); addCollider(W, maxX, 60, -60, 60);
  addCollider(W, -60, -14, maxZ, 60); addCollider(W, 14, 60, maxZ, 60);
  addCollider(W, -14, -2.6, maxZ - 0.1, maxZ + 0.1); addCollider(W, 2.6, 14, maxZ - 0.1, maxZ + 0.1);
  addCollider(W, -14, 14, ROOM.balc.maxZ, 60);

  buildWindow(scene, W, env);
}

function buildWindow(scene, W, env) {
  const z = ROOM.maxZ, H = ROOM.H;
  const glass = new THREE.MeshBasicMaterial({ color: '#8fb4ff', transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide });
  for (const [a, b] of [[-14, -2.6], [2.6, 14]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(b - a, H), glass); p.position.set((a + b) / 2, H / 2, z); scene.add(p);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(5.2, H - 3.4), glass); top.position.set(0, 3.4 + (H - 3.4) / 2, z); scene.add(top);
  const frameM = std('#1a1a26', { metalness: 0.8, roughness: 0.3 });
  for (let x = -14; x <= 14; x += 3.5) box(0.14, H, 0.2, frameM, x, H / 2, z, scene);
  box(28, 0.2, 0.25, frameM, 0, 0.1, z, scene); box(28, 0.2, 0.25, frameM, 0, H - 0.1, z, scene);
  // Door frame glow
  box(0.1, 3.4, 0.1, glow('#35e7ff', 2.5), -2.6, 1.7, z, scene); box(0.1, 3.4, 0.1, glow('#35e7ff', 2.5), 2.6, 1.7, z, scene); box(5.3, 0.1, 0.1, glow('#35e7ff', 2.5), 0, 3.4, z, scene);
  const bs = neonSign('SKY BALCONY ➜', { color: '#35e7ff', font: 'bold 110px Arial', width: 3.6 }); bs.position.set(0, 4.1, z - 0.15); bs.rotation.y = Math.PI; scene.add(bs);

  // Balcony
  const B = ROOM.balc;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(B.maxX - B.minX, 0.3, B.maxZ - B.minZ), std('#1b1826', { roughness: 0.35, metalness: 0.4 }));
  deck.position.set(0, -0.15, (B.minZ + B.maxZ) / 2); scene.add(deck);
  const deckLines = canvasTex(256, 64, (g) => { g.fillStyle = '#2a2236'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#3a304a'; for (let i = 0; i < 256; i += 32) g.fillRect(i, 0, 2, 64); });
  deckLines.wrapS = deckLines.wrapT = THREE.RepeatWrapping; deckLines.repeat.set(7, 2);
  const dTop = new THREE.Mesh(new THREE.PlaneGeometry(28, 8), new THREE.MeshStandardMaterial({ map: deckLines, roughness: 0.6 }));
  dTop.rotation.x = -Math.PI / 2; dTop.position.set(0, 0.005, 26); scene.add(dTop);
  box(28.2, 0.06, 0.06, glow('#ff3ec9', 2.5), 0, -0.3, B.maxZ, scene);
  const rail = new THREE.MeshBasicMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const r1 = new THREE.Mesh(new THREE.PlaneGeometry(28, 1.1), rail); r1.position.set(0, 0.55, B.maxZ); scene.add(r1);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.1), rail); r.rotation.y = Math.PI / 2; r.position.set(14 * s, 0.55, 26); scene.add(r); box(0.08, 0.08, 8, glow('#35e7ff', 2.5), 14 * s, 1.12, 26, scene); }
  box(28, 0.08, 0.08, glow('#35e7ff', 2.5), 0, 1.12, B.maxZ, scene);
  W.zones.push({ id: 'balcony', name: 'Sky Balcony', minX: B.minX, maxX: B.maxX, minZ: B.minZ + 0.5, maxZ: B.maxZ, color: '#35e7ff' });
}

// Giant AUG logo (3D orb + ring + text) and the VIP LOUNGE sign on the north wall.
export function buildLogoWall(scene, W) {
  const z = ROOM.minZ + 0.06;
  const panelTex = canvasTex(1600, 440, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#11131f'); gr.addColorStop(1, '#090a12');
    g.fillStyle = gr; roundRect(g, 6, 6, w - 12, h - 12, 60); g.fill();
    g.strokeStyle = '#2b6dff'; g.lineWidth = 8; g.shadowColor = '#35a0ff'; g.shadowBlur = 30; roundRect(g, 10, 10, w - 20, h - 20, 56); g.stroke();
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(22, 6.05), new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, color: new THREE.Color(1.3, 1.3, 1.3) }));
  panel.position.set(0, 6.4, z); scene.add(panel);

  // Orb
  const orbTex = canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fdcff'); gr.addColorStop(0.45, '#2b7bff'); gr.addColorStop(1, '#0a2a8a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(180,230,255,${Math.random() * 0.15})`; g.fillRect(0, Math.random() * h, w, Math.random() * 6); }
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.75, 48, 32), new THREE.MeshBasicMaterial({ map: orbTex, color: new THREE.Color(1.4, 1.4, 1.6) }));
  orb.position.set(-6.8, 6.4, z + 1.6); scene.add(orb);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTexture(), color: '#3b8cff', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(7.5, 7.5, 1); halo.position.copy(orb.position); halo.position.z -= 0.5; scene.add(halo);
  const ringPivot = new THREE.Group(); ringPivot.position.copy(orb.position); ringPivot.rotation.set(1.15, 0.25, -0.45); scene.add(ringPivot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.11, 12, 96), glow('#5ad0ff', 2.8)); ringPivot.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.03, 8, 96), glow('#ffffff', 1.5)); ringPivot.add(ring2);
  const moonlet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), glow('#ffffff', 2)); ringPivot.add(moonlet);

  const textTex = canvasTex(1400, 500, (g, w, h) => {
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = '900 300px "Arial Black", Arial'; g.shadowColor = '#7fc4ff'; g.shadowBlur = 25; g.fillStyle = '#ffffff';
    g.save(); g.scale(1.25, 1); g.fillText('AUG', 20 / 1.25, 290); g.restore();
    g.shadowBlur = 12; g.shadowColor = '#35a0ff'; g.font = '600 74px Arial'; g.fillStyle = '#8fd0ff';
    g.fillText("Austin's Universe of Games", 28, 410);
  });
  const text = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 4.5), new THREE.MeshBasicMaterial({ map: textTex, transparent: true, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false }));
  text.position.set(2.4, 6.3, z + 0.05); scene.add(text);
  const logoLight = new THREE.PointLight('#3b8cff', 30, 18, 1.6); logoLight.position.set(-4, 6, z + 4); scene.add(logoLight);

  // VIP LOUNGE sign with chasing marquee bulbs
  const sign = neonSign('VIP LOUNGE', { color: '#ff3ec9', font: '900 230px "Arial Black", Arial', w: 2048, h: 360, width: 21, intensity: 2.2 });
  sign.position.set(0, 10.3, z + 0.1); scene.add(sign);
  for (const s of [-1, 1]) { const st = neonSign('★', { color: '#ffd25c', font: 'bold 200px Arial', w: 256, h: 256, width: 1.6, intensity: 2.4 }); st.position.set(12 * s, 10.3, z + 0.1); scene.add(st); }
  const bulbs = []; const bw = 26, bh = 3.2;
  for (let i = 0; i <= 52; i++) { const x = -bw / 2 + (i / 52) * bw; bulbs.push([x, 10.3 + bh / 2], [x, 10.3 - bh / 2]); }
  for (let i = 1; i < 6; i++) { const y = 10.3 - bh / 2 + (i / 6) * bh; bulbs.push([-bw / 2, y], [bw / 2, y]); }
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), bulbs.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  bulbs.forEach(([x, y], i) => { m4.makeTranslation(x, y, z + 0.15); bulbMesh.setMatrixAt(i, m4); bulbMesh.setColorAt(i, col.set('#ffd25c')); });
  scene.add(bulbMesh);
  let flick = 0;
  W.updaters.push((dt, t, mu) => {
    orb.rotation.y += dt * 0.3;
    ringPivot.rotation.z += dt * 0.12;
    moonlet.position.set(Math.cos(t * 0.8) * 2.7, Math.sin(t * 0.8) * 2.7, 0);
    halo.material.opacity = 0.6 + mu.pulse * 0.3;
    for (let i = 0; i < bulbs.length; i++) {
      const on = (Math.floor(t * 8) + i) % 3 === 0;
      bulbMesh.setColorAt(i, col.set(on ? '#ffe27a' : '#5a3a08').multiplyScalar(on ? 3 : 1));
    }
    bulbMesh.instanceColor.needsUpdate = true;
    flick -= dt;
    if (flick < 0) flick = Math.random() < 0.02 ? 0.12 : 0;
    const k = flick > 0 ? 0.6 : 2.2 + mu.pulse * 0.6;
    sign.material.color.setRGB(k, k, k);
  });
  W.zones.push({ id: 'hall', name: 'Hall of Fame', minX: -11, maxX: 11, minZ: -22, maxZ: -15, color: '#ffd25c' });
}

// Neon decorations sprinkled around the walls.
export function buildNeonDecor(scene) {
  const add = (text, opts, x, y, z, ry) => { const s = neonSign(text, opts); s.position.set(x, y, z); s.rotation.y = ry; scene.add(s); return s; };
  add('GG', { color: '#7dff6a', font: '900 200px Arial', w: 512, h: 256, width: 2.6 }, 31.9, 9.2, -10, -Math.PI / 2);
  add('LEVEL UP ⚡', { color: '#ffd25c', font: 'bold 120px Arial', width: 6 }, 31.9, 9.6, 10.5, -Math.PI / 2);
  add('♥', { color: '#ff3ec9', font: 'bold 220px Arial', w: 256, h: 256, width: 1.6 }, -31.9, 9.4, -16, Math.PI / 2);
  add('PLAY HARD · CHILL HARDER', { color: '#a06bff', font: 'bold 90px Arial', w: 1600, h: 200, width: 9 }, 23, 9.4, 21.9, Math.PI);
  add('NO NOOBS* ', { color: '#35e7ff', font: 'bold 110px Arial', w: 1024, h: 256, width: 3.6, sub: '*jk everyone is welcome', subColor: '#ffffff' }, -12.5, 3.2, -21.9, 0);
  add('🎮', { color: '#35e7ff', font: '200px Arial', w: 256, h: 256, width: 1.8, outline: false }, 31.9, 9.2, 0.5, -Math.PI / 2);
}

// Floating lights and dust.
export function buildFloaties(scene, W) {
  const tex = glowSpriteTexture();
  const N = 260, pos = new Float32Array(N * 3), colArr = new Float32Array(N * 3), seeds = [];
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const x = rand(-31, 31), y = rand(1.5, 11), z = rand(-21, 21);
    pos.set([x, y, z], i * 3); seeds.push({ x, y, z, s: Math.random() * 10 });
    c.set(pick(NEON)); colArr.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { map: { value: tex } },
    vertexShader: `varying vec3 vC; varying float vA;
      void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); float d = -mv.z;
        gl_PointSize = clamp(120.0 / d, 1.0, 9.0); vA = smoothstep(1.5, 4.0, d); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * 2.0 * t.rgb, t.a * vA); }`,
  }));
  scene.add(pts);
  const orbs = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: pick(NEON), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(rand(0.6, 1.2)); s.userData.base = new THREE.Vector3(rand(-28, 28), rand(7, 10.5), rand(-18, 18)); s.userData.seed = Math.random() * 10;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glow(s.material.color, 3)); s.add(core);
    scene.add(s); orbs.push(s);
  }
  W.updaters.push((dt, t) => {
    for (let i = 0; i < N; i++) { const sd = seeds[i]; pos[i * 3] = sd.x + Math.sin(t * 0.2 + sd.s) * 0.8; pos[i * 3 + 1] = sd.y + Math.sin(t * 0.35 + sd.s * 2) * 0.6; pos[i * 3 + 2] = sd.z + Math.cos(t * 0.17 + sd.s) * 0.8; }
    geo.attributes.position.needsUpdate = true;
    for (const o of orbs) {
      const b = o.userData.base, s = o.userData.seed; o.position.set(b.x + Math.sin(t * 0.3 + s) * 2, b.y + Math.sin(t * 0.8 + s) * 0.4, b.z + Math.cos(t * 0.25 + s) * 2);
      if (W.camera) { const d = o.position.distanceTo(W.camera.position); o.material.opacity = Math.min(1, Math.max(0, (d - 2) / 4)); o.visible = d > 2; }
    }
  });
}

// The AUG world seen from the balcony.
export function buildOutside(scene, W) {
  const out = new THREE.Group(); scene.add(out);
  // Sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){
        float y = vP.y;
        vec3 c = mix(vec3(0.55,0.12,0.45), vec3(0.08,0.04,0.22), smoothstep(-0.05,0.25,y));
        c = mix(c, vec3(0.01,0.01,0.06), smoothstep(0.25,0.8,y));
        c += vec3(0.9,0.3,0.5) * pow(max(0.0, 1.0 - abs(y+0.02)*6.0), 3.0) * 0.6;
        vec3 q = floor(vP*400.0);
        float s = step(0.9965, h(q)) * smoothstep(0.05,0.3,y);
        c += vec3(s);
        gl_FragColor = vec4(c,1.0);
      }`,
  }));
  out.add(sky);

  // City towers
  const winTex = canvasTex(64, 128, (g) => {
    g.fillStyle = '#05050c'; g.fillRect(0, 0, 64, 128);
    for (let y = 2; y < 128; y += 6) for (let x = 2; x < 64; x += 6) { if (Math.random() < 0.45) { g.fillStyle = Math.random() < 0.8 ? '#ffe9b0' : pick(['#35e7ff', '#ff3ec9']); g.fillRect(x, y, 3, 3); } }
  });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const N = 520;
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: winTex }), N);
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); let n = 0;
  const base = -160;
  for (let i = 0; i < N * 3 && n < N; i++) {
    const a = rand(-Math.PI * 0.55, Math.PI * 0.55), d = rand(70, 620);
    const x = Math.sin(a) * d * 1.3, z = 30 + Math.cos(a) * d;
    if (z < 55) continue;
    // keep the telescope's line of sight to the secret island clear
    { const ax = 10, az = 28.7, bx = 380, bz = 720, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); if (Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)) < 45) continue; }
    const w = rand(10, 26), h = rand(60, 200) * (d > 300 ? 1.3 : 1), dd = rand(10, 26);
    m4.compose(new THREE.Vector3(x, base + h / 2, z), q, new THREE.Vector3(w, h, dd));
    towers.setMatrixAt(n, m4); towers.setColorAt(n, c.setHSL(rand(0.55, 0.85), 0.5, rand(0.55, 0.9)));
    m4.compose(new THREE.Vector3(x, base + h + 0.4, z), q, new THREE.Vector3(w + 0.6, 0.8, dd + 0.6));
    caps.setMatrixAt(n, m4); caps.setColorAt(n, c.set(pick(NEON)).multiplyScalar(2.2));
    n++;
  }
  towers.count = caps.count = n; out.add(towers, caps);
  // Ground grid
  const gridTex = canvasTex(256, 256, (g) => { g.fillStyle = '#07051a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#3b2bff'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); });
  gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping; gridTex.repeat.set(80, 80);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshBasicMaterial({ map: gridTex, color: new THREE.Color(1.4, 1.4, 1.4) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = base; out.add(ground);
  scene.fog = new THREE.FogExp2('#1a0b30', 0.0016);

  // Giant AUG planet with ring
  const planet = new THREE.Group(); planet.position.set(-260, 150, 820); out.add(planet);
  const pTex = canvasTex(512, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bfe8ff'); gr.addColorStop(0.5, '#2b7bff'); gr.addColorStop(1, '#081d6b'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; g.fillRect(0, Math.random() * h, w, rand(2, 10)); } });
  planet.add(new THREE.Mesh(new THREE.SphereGeometry(110, 48, 32), new THREE.MeshBasicMaterial({ map: pTex, fog: false })));
  const pRing = new THREE.Mesh(new THREE.TorusGeometry(180, 4, 8, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fd6ff').multiplyScalar(2), fog: false }));
  pRing.rotation.set(1.2, 0.3, -0.4); planet.add(pRing);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 16), new THREE.MeshBasicMaterial({ color: '#ffe9d6', fog: false })); moon.position.set(420, 260, 900); out.add(moon);

  // Floating islands
  const islands = [];
  const island = (x, y, z, r, deco) => {
    const g = new THREE.Group(); g.position.set(x, y, z); out.add(g);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.6, 8), std('#3b2a4a', { flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -r * 0.8; g.add(rock);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2, 16), std('#3ad17a', { emissive: '#0c4a24' })); g.add(top);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(r, 0.4, 6, 40), glow('#35e7ff', 2)); edge.rotation.x = Math.PI / 2; edge.position.y = 1; g.add(edge);
    deco(g, r);
    islands.push({ g, y, s: Math.random() * 6 });
    return g;
  };
  let wheel;
  island(150, -10, 260, 32, (g) => {
    wheel = new THREE.Group(); wheel.position.y = 34; g.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(26, 0.8, 8, 64), glow('#ff3ec9', 2.4)));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const sp = box(0.5, 26, 0.5, glow('#ffd25c', 1.6), Math.cos(a) * 13, Math.sin(a) * 13, 0, wheel); sp.rotation.z = a - Math.PI / 2; const cab = box(3, 3, 3, glow(pick(NEON), 2), Math.cos(a) * 26, Math.sin(a) * 26, 0, wheel); cab.userData.cab = true; }
    box(1.5, 34, 1.5, std('#aaa'), -6, 17, 0, g).rotation.z = -0.2; box(1.5, 34, 1.5, std('#aaa'), 6, 17, 0, g).rotation.z = 0.2;
  });
  island(-170, 10, 330, 40, (g) => {
    const arena = new THREE.Mesh(new THREE.CylinderGeometry(26, 30, 12, 32, 1, true), std('#20203a', { side: THREE.DoubleSide })); arena.position.y = 7; g.add(arena);
    const r = new THREE.Mesh(new THREE.TorusGeometry(27, 0.9, 8, 48), glow('#7dff6a', 2.4)); r.rotation.x = Math.PI / 2; r.position.y = 13; g.add(r);
    const s = neonSign('AUG ARENA', { color: '#7dff6a', font: '900 150px Arial', width: 46 }); s.position.set(0, 24, -10); s.rotation.y = Math.PI; g.add(s);
  });
  island(-40, -30, 190, 22, (g) => {
    for (let i = 0; i < 9; i++) { const cr = new THREE.Mesh(new THREE.OctahedronGeometry(rand(2, 5)), glow(pick(['#35e7ff', '#a06bff', '#ff3ec9']), 2)); cr.position.set(rand(-14, 14), rand(4, 9), rand(-14, 14)); cr.scale.y = 2.2; g.add(cr); }
  });
  // Secret island (telescope target)
  const secret = island(380, 170, 720, 30, (g) => {
    const ufo = new THREE.Group(); ufo.position.set(0, 60, 0); g.add(ufo); ufo.userData.ufo = true;
    const saucer = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 8), std('#c9d2e0', { metalness: 1, roughness: 0.3 })); saucer.scale.y = 0.3; ufo.add(saucer);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), glow('#7dff6a', 1.5, { transparent: true, opacity: 0.8 })); dome.position.y = 1.5; ufo.add(dome);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(8, 50, 24, 1, true), glow('#7dff6a', 1, { transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = -25; ufo.add(beam);
    const cow = new THREE.Group(); cow.position.y = -20; ufo.add(cow); cow.userData.cow = true;
    box(5, 3, 3, std('#ffffff'), 0, 0, 0, cow); box(2, 2, 2, std('#ffffff'), 3, 1, 0, cow); box(1.6, 1.4, 3.1, std('#111'), -0.5, 0.3, 0, cow);
    for (const [lx, lz] of [[-2, -1], [-2, 1], [2, -1], [2, 1]]) box(0.6, 2, 0.6, std('#111'), lx, -2.3, lz, cow);
  });
  W.secretIsland = secret;

  // Flying cars
  const FC = 70, fcars = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1, 1.4), new THREE.MeshBasicMaterial({ color: '#fff' }), FC);
  const lanes = [];
  for (let i = 0; i < FC; i++) { lanes.push({ r: rand(120, 480), y: rand(-60, 30), sp: rand(0.03, 0.08) * (Math.random() < 0.5 ? 1 : -1), a: rand(0, Math.PI * 2) }); fcars.setColorAt(i, c.set(pick(NEON)).multiplyScalar(2.5)); }
  out.add(fcars);

  // Fireworks
  const fw = [];
  for (let k = 0; k < 4; k++) {
    const P = 90, arr = new Float32Array(P * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 3.5, map: glowSpriteTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const vel = Array.from({ length: P }, () => new THREE.Vector3().randomDirection().multiplyScalar(rand(18, 30)));
    out.add(pts); fw.push({ pts, arr, vel, t: rand(3.3, 6), center: new THREE.Vector3(0, 400, 900) });
  }

  W.updaters.push((dt, t) => {
    if (wheel) wheel.rotation.z += dt * 0.08;
    for (const is of islands) is.g.position.y = is.y + Math.sin(t * 0.3 + is.s) * 3;
    secret.traverse((o) => { if (o.userData.ufo) { o.rotation.y += dt; o.position.x = Math.sin(t * 0.5) * 6; } if (o.userData.cow) { o.position.y = -20 + ((t * 4) % 18); o.rotation.z = t; } });
    for (let i = 0; i < FC; i++) {
      const L = lanes[i]; L.a += L.sp * dt;
      const x = Math.cos(L.a) * L.r * 1.4, z = 300 + Math.sin(L.a) * L.r;
      m4.compose(new THREE.Vector3(x, L.y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -L.a + (L.sp > 0 ? 0 : Math.PI)), new THREE.Vector3(1, 1, 1));
      fcars.setMatrixAt(i, m4);
    }
    fcars.instanceMatrix.needsUpdate = true;
    for (const f of fw) {
      f.t += dt;
      if (f.t > 3.2) { f.t = rand(-1.5, 0); f.center.set(rand(-350, 350), rand(40, 160), rand(200, 600)); f.pts.material.color.set(pick(NEON)).multiplyScalar(2); }
      const tt = Math.max(0, f.t);
      for (let i = 0; i < f.vel.length; i++) { const v = f.vel[i]; f.arr[i * 3] = f.center.x + v.x * tt; f.arr[i * 3 + 1] = f.center.y + v.y * tt - 6 * tt * tt; f.arr[i * 3 + 2] = f.center.z + v.z * tt; }
      f.pts.geometry.attributes.position.needsUpdate = true;
      f.pts.material.opacity = Math.max(0, 1 - tt / 2.8);
    }
  });
  return out;
}

export { NEON };
