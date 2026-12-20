// All the stuff to do in the lounge.
import * as THREE from 'three';
import { canvasTex, glow, std, box, mesh, neonSign, textSprite, rand, pick, roundRect, glowSpriteTexture, clamp } from './util.js';
import { addBox, addCollider, NEON } from './world.js';
import { GAMES } from './minigames.js';

const UP = new THREE.Vector3(0, 1, 0);

function plant(scene, W, x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.7, 16), std('#e9e4f0', { roughness: 0.3 }), 0, 0.35, 0, g);
  mesh(new THREE.TorusGeometry(0.4, 0.025, 6, 24), glow('#ffd25c', 2), 0, 0.7, 0, g).rotation.x = Math.PI / 2;
  const leaf = std('#1f9e5a', { roughness: 0.6 });
  for (let i = 0; i < 9; i++) { const l = mesh(new THREE.SphereGeometry(0.22, 8, 6), leaf, 0, 1.0 + rand(0, 0.6), 0, g); l.scale.set(0.5, 2.2, 0.15); const a = (i / 9) * Math.PI * 2; l.position.x = Math.cos(a) * 0.15; l.position.z = Math.sin(a) * 0.15; l.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6); }
  addBox(W, x, z, 0.8 * s, 0.8 * s);
  return g;
}

function stool(scene, x, z, top = '#ff3ec9') {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.05, 20), std('#c0c4d0', { metalness: 1, roughness: 0.2 }), 0, 0.03, 0, g);
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), std('#c0c4d0', { metalness: 1, roughness: 0.2 }), 0, 0.38, 0, g);
  mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.1, 20), std(top, { roughness: 0.5 }), 0, 0.75, 0, g);
  return g;
}

// ---------------------------------------------------------------- Lounge
function couch(scene, W, G, x, z, rot, width, color = '#3b1d6e') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const fabric = std(color, { roughness: 0.85 });
  const cushion = std(new THREE.Color(color).offsetHSL(0, 0, 0.06), { roughness: 0.9 });
  box(width, 0.3, 1.05, std('#120d1f'), 0, 0.2, 0, g);
  box(width - 0.1, 0.12, 0.05, glow('#ff3ec9', 2), 0, 0.06, 0.53, g);
  const n = Math.max(1, Math.round((width - 0.5) / 0.95));
  const cw = (width - 0.5) / n;
  for (let i = 0; i < n; i++) {
    const cx = -width / 2 + 0.25 + cw * (i + 0.5);
    const c = box(cw - 0.04, 0.2, 0.8, cushion, cx, 0.45, 0.1, g);
    const b = box(cw - 0.06, 0.55, 0.22, cushion, cx, 0.78, -0.33, g); b.rotation.x = -0.12;
    const p = new THREE.Vector3(cx, 0, 0.12).applyAxisAngle(UP, rot).add(new THREE.Vector3(x, 0, z));
    const seat = { x: p.x, z: p.z, y: 0.02, face: rot, by: null };
    W.seats.push(seat);
    W.pois.push({ type: 'sit', seat, x: p.x, z: p.z, face: rot });
    W.interact.push({ x: p.x, z: p.z, r: 0.95, label: 'Sit down & chill', fn: () => G.sit(seat), seat });
  }
  box(width, 0.7, 0.3, fabric, 0, 0.7, -0.4, g);
  box(0.25, 0.65, 1.05, fabric, -width / 2 + 0.125, 0.5, 0, g);
  box(0.25, 0.65, 1.05, fabric, width / 2 - 0.125, 0.5, 0, g);
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 8), std('#ffd25c', { metalness: 1, roughness: 0.2 }), s * (width / 2 - 0.15), 0.04, 0.4, g);
  addBox(W, x, z, width, 1.05, rot);
}

export function buildLounge(scene, W, G, env) {
  const cx = 0, cz = -5;
  const rugTex = canvasTex(512, 512, (g) => {
    const gr = g.createRadialGradient(256, 256, 20, 256, 256, 256); gr.addColorStop(0, '#3a1f66'); gr.addColorStop(0.9, '#1c0f36'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(256, 256, 250, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff3ec9'; g.lineWidth = 6; g.shadowColor = '#ff3ec9'; g.shadowBlur = 20; g.beginPath(); g.arc(256, 256, 240, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,210,92,0.4)'; g.lineWidth = 2; for (let r = 60; r < 230; r += 40) { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke(); }
  });
  const rug = new THREE.Mesh(new THREE.CircleGeometry(6.5, 48), new THREE.MeshStandardMaterial({ map: rugTex, transparent: true, roughness: 0.95 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(cx, 0.012, cz); scene.add(rug);
  couch(scene, W, G, 0, -9.2, 0, 6.4);
  couch(scene, W, G, -4.6, -5.3, Math.PI / 2, 4.6);
  couch(scene, W, G, 4.6, -5.3, -Math.PI / 2, 4.6);
  couch(scene, W, G, -2, -0.6, Math.PI, 1.5, '#1d3a6e');
  couch(scene, W, G, 2, -0.6, Math.PI, 1.5, '#1d3a6e');
  // Coffee table + hologram
  box(3.2, 0.06, 1.8, new THREE.MeshPhysicalMaterial({ color: '#223', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.6, envMap: env }), cx, 0.5, cz, scene);
  box(3.0, 0.45, 1.6, std('#0d0b14', { metalness: 0.6, roughness: 0.3 }), cx, 0.24, cz, scene);
  box(3.22, 0.03, 1.82, glow('#35e7ff', 2), cx, 0.47, cz, scene);
  addBox(W, cx, cz, 3.2, 1.8);
  const holo = new THREE.Group(); holo.position.set(cx, 1.25, cz); scene.add(holo);
  holo.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), glow('#2b7bff', 1.8, { transparent: true, opacity: 0.85 })));
  const hr = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 8, 48), glow('#8fd8ff', 2.5)); hr.rotation.set(1.2, 0, -0.4); holo.add(hr);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.7, 24, 1, true), glow('#35e7ff', 0.6, { transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = -0.4; holo.add(beam);
  // Snack bowl
  mesh(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std('#ffd25c', { metalness: 1, roughness: 0.2, side: THREE.DoubleSide }), cx + 1.0, 0.82, cz + 0.2, scene);
  for (let i = 0; i < 8; i++) mesh(new THREE.SphereGeometry(0.06, 6, 5), std('#fff3c4'), cx + 1.0 + rand(-0.15, 0.15), 0.62, cz + 0.2 + rand(-0.15, 0.15), scene);
  // Chandelier ring
  const ch = new THREE.Group(); ch.position.set(cx, 9.5, cz); scene.add(ch);
  ch.add(new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.08, 8, 80), glow('#35e7ff', 2.5)));
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.06, 8, 80), glow('#ff3ec9', 2.5)); ch.add(r2);
  ch.rotation.x = Math.PI / 2;
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), glow(i % 2 ? '#ffffff' : '#ffd25c', 2)); cr.scale.y = 2.4; cr.position.set(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0.6 + (i % 3) * 0.3); cr.rotation.x = Math.PI / 2; ch.add(cr); }
  const lightL = new THREE.PointLight('#c08bff', 40, 16, 1.5); lightL.position.set(cx, 6, cz); scene.add(lightL);
  // Duck easter egg behind the back couch
  const duck = new THREE.Group(); duck.position.set(2.4, 0, -10.15); scene.add(duck);
  const ym = std('#ffd400', { roughness: 0.4 });
  mesh(new THREE.SphereGeometry(0.14, 12, 10), ym, 0, 0.12, 0, duck).scale.set(1.2, 0.9, 1);
  mesh(new THREE.SphereGeometry(0.09, 12, 10), ym, 0.09, 0.27, 0, duck);
  mesh(new THREE.ConeGeometry(0.04, 0.09, 8), std('#ff7a00'), 0.2, 0.26, 0, duck).rotation.z = -Math.PI / 2;
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.015, 6, 6), std('#000'), 0.15, 0.3, 0.05 * s, duck);
  let duckBounce = 0;
  W.interact.push({ x: 2.4, z: -10.15, r: 1.3, label: '??? Something squeaky', hidden: true, fn: () => { duckBounce = 1; G.sfx.squeak(); G.egg('duck', 'Sir Quacksalot', 'A rubber duck... hiding behind the VIP couch. He has seen things.'); } });
  W.updaters.push((dt, t) => {
    holo.rotation.y += dt * 0.8; holo.position.y = 1.25 + Math.sin(t * 1.5) * 0.06; hr.rotation.z += dt;
    ch.rotation.z += dt * 0.05; r2.rotation.z -= dt * 0.1;
    if (duckBounce > 0) { duckBounce -= dt; duck.position.y = Math.abs(Math.sin(duckBounce * 15)) * 0.3 * duckBounce; duck.rotation.y += dt * 10; }
  });
  W.zones.push({ id: 'lounge', name: 'Chill Lounge', minX: -7, maxX: 7, minZ: -11, maxZ: 1, color: '#a06bff' });
}

// ---------------------------------------------------------------- Supercars
function buildCar(spec, env) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: spec.body, metalness: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env, envMapIntensity: 1.3 });
  const carbon = new THREE.MeshStandardMaterial({ color: '#141418', metalness: 0.5, roughness: 0.35, envMap: env, envMapIntensity: 0.6 });
  const s = new THREE.Shape();
  s.moveTo(2.3, 0.3); s.lineTo(2.4, 0.52); s.quadraticCurveTo(2.32, 0.66, 1.9, 0.72); s.lineTo(0.75, 0.9);
  s.lineTo(-1.2, 0.98); s.quadraticCurveTo(-2.1, 0.96, -2.32, 0.88); s.lineTo(-2.36, 0.42); s.lineTo(-2.2, 0.28);
  s.lineTo(-1.9, 0.28); s.absarc(-1.45, 0.38, 0.45, Math.PI, 0, true); s.lineTo(1.0, 0.28); s.absarc(1.45, 0.38, 0.45, Math.PI, 0, true); s.lineTo(2.3, 0.3);
  const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: 1.84, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.09, bevelSegments: 5, curveSegments: 20 });
  bodyGeo.translate(0, 0, -0.92);
  g.add(new THREE.Mesh(bodyGeo, paint));
  const c = new THREE.Shape();
  c.moveTo(0.85, 0.86); c.lineTo(-0.05, 1.24); c.quadraticCurveTo(-0.5, 1.3, -0.95, 1.25); c.quadraticCurveTo(-1.6, 1.12, -1.85, 0.95); c.lineTo(0.85, 0.86);
  const cabGeo = new THREE.ExtrudeGeometry(c, { depth: 1.36, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 4, curveSegments: 12 });
  cabGeo.translate(0, 0, -0.68);
  g.add(new THREE.Mesh(cabGeo, new THREE.MeshPhysicalMaterial({ color: '#05070c', metalness: 0.9, roughness: 0.04, envMap: env, envMapIntensity: 1.6, clearcoat: 1 })));
  // Accent stripes
  if (spec.stripe) for (const z of [-0.18, 0.18]) { const st = box(2.2, 0.02, 0.16, std(spec.stripe, { metalness: 0.6, roughness: 0.3 }), 1.3, 0.83, z, g); st.rotation.z = -0.16; }
  // Wheels
  const tire = std('#0b0b0d', { roughness: 0.8 });
  const rim = new THREE.MeshStandardMaterial({ color: spec.rim || '#cfd3dc', metalness: 1, roughness: 0.15, envMap: env });
  const caliper = std(spec.caliper || '#ff2a2a', { roughness: 0.3 });
  const wheels = [];
  for (const wx of [-1.45, 1.45]) for (const wz of [-1, 1]) {
    const wg = new THREE.Group(); wg.position.set(wx, 0.4, wz * 0.9); g.add(wg);
    const t = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.34, 28), tire, 0, 0, 0, wg); t.rotation.x = Math.PI / 2;
    const r = mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.36, 24), rim, 0, 0, 0, wg); r.rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) { const sp = box(0.05, 0.5, 0.03, carbon, 0, 0, 0.17 * wz, wg); sp.rotation.z = (i / 6) * Math.PI; }
    box(0.18, 0.12, 0.08, caliper, 0.12, 0.12, 0.1 * wz, wg);
    wheels.push(wg);
  }
  // Lights
  const head = glow('#e8f6ff', 3);
  for (const z of [-0.62, 0.62]) { const h = box(0.08, 0.06, 0.42, head, 2.38, 0.6, z, g); h.rotation.y = z > 0 ? -0.3 : 0.3; }
  const tail = glow(spec.tail || '#ff1a3a', 3);
  box(0.06, 0.06, 1.8, tail, -2.42, 0.78, 0, g);
  box(0.4, 0.2, 0.06, carbon, -0.6, 0.58, 1.01, g); box(0.4, 0.2, 0.06, carbon, -0.6, 0.58, -1.01, g);
  // Rear diffuser + exhausts
  box(0.2, 0.18, 1.6, carbon, -2.35, 0.36, 0, g);
  for (const z of [-0.3, 0.3]) { const ex = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 12), std('#888', { metalness: 1, roughness: 0.3 }), -2.45, 0.38, z, g); ex.rotation.z = Math.PI / 2; mesh(new THREE.CircleGeometry(0.055, 12), glow('#ff6a00', 1.4), -2.56, 0.38, z, g).rotation.y = -Math.PI / 2; }
  // Spoiler
  if (spec.wing) { box(0.42, 0.04, 2.0, carbon, -2.05, 1.22, 0, g); for (const z of [-0.6, 0.6]) box(0.12, 0.3, 0.04, carbon, -2.0, 1.06, z, g); }
  // Underglow
  const ug = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), glow(spec.glow, 1.2, { transparent: true, opacity: 0.55, depthWrite: false }));
  ug.rotation.x = -Math.PI / 2; ug.position.y = 0.05; g.add(ug);
  g.userData = { wheels, head, tail, ug };
  return g;
}

export const CARS = [
  { name: 'AUG Hypernova GT', body: '#0a3dff', stripe: '#0a0f2a', glow: '#35e7ff', wing: false, caliper: '#35e7ff', hp: '1,600 hp quad-turbo W16', top: '304 mph', zero: '2.1 s', note: 'Hand-built in the AUG skyforge. Comes with a built-in snack drawer.' },
  { name: 'Viper X Revenge', body: '#7dff1a', stripe: '#111', glow: '#ff3ec9', wing: true, caliper: '#ffd25c', rim: '#1a1a1e', hp: '1,015 hp V12 hybrid', top: '217 mph', zero: '2.5 s', note: 'Doors open upwards. Also sideways. Also into the 4th dimension.' },
  { name: 'Phantom Noir', body: '#0d0d10', stripe: '#d4a63a', glow: '#ffd25c', wing: true, caliper: '#d4a63a', rim: '#d4a63a', tail: '#ffb000', hp: '1,350 hp electric', top: '258 mph', zero: '1.9 s', note: 'So quiet it plays lo-fi beats when it drives. (It doesn\'t drive.)' },
];

export function buildCars(scene, W, G, env) {
  const spots = [[25.2, -5.5], [25.2, 5.5], [25.2, 16.3]];
  CARS.forEach((spec, i) => {
    const [x, z] = spots[i];
    const tt = new THREE.Group(); tt.position.set(x, 0, z); scene.add(tt);
    mesh(new THREE.CylinderGeometry(3.3, 3.4, 0.25, 48), std('#15131f', { metalness: 0.8, roughness: 0.2, envMap: env }), 0, 0.125, 0, tt);
    const ring = mesh(new THREE.TorusGeometry(3.32, 0.04, 8, 64), glow(spec.glow, 2.5), 0, 0.25, 0, tt); ring.rotation.x = Math.PI / 2;
    const car = buildCar(spec, env); car.position.y = 0.26; tt.add(car);
    const spot = new THREE.SpotLight('#ffffff', 260, 18, 0.5, 0.6, 1.2); spot.position.set(x - 2, 11, z); spot.target.position.set(x, 0, z); scene.add(spot, spot.target);
    // Info plinth
    const plq = new THREE.Group(); plq.position.set(x - 4, 0, z + (i === 2 ? -3.2 : 3.2)); plq.rotation.y = -Math.PI / 2; scene.add(plq);
    box(0.8, 1.0, 0.3, std('#111', { metalness: 0.6, roughness: 0.3 }), 0, 0.5, 0, plq);
    const lbl = neonSign(spec.name.toUpperCase(), { color: spec.glow, font: 'bold 80px Arial', width: 2.4, intensity: 1.6 }); lbl.position.set(0, 1.25, 0.1); plq.add(lbl);
    addCollider(W, x - 3.4, x + 3.4, z - 3.4, z + 3.4);
    W.pois.push({ type: 'look', x: x - 4.3, z: z + rand(-1.5, 1.5), face: Math.PI / 2 });
    let flash = 0, rev = 0;
    W.interact.push({ x, z, r: 4.6, label: `Check out the ${spec.name}`, fn: () => G.carCard(spec, i, { flash: () => { flash = 1.2; }, rev: () => { rev = 1.5; } }) });
    W.updaters.push((dt, t, mu) => {
      tt.rotation.y += dt * 0.15;
      const ud = car.userData;
      if (flash > 0) { flash -= dt; ud.head.color.set('#e8f6ff').multiplyScalar(Math.floor(flash * 8) % 2 ? 6 : 0.5); } else ud.head.color.set('#e8f6ff').multiplyScalar(3);
      if (rev > 0) { rev -= dt; car.position.y = 0.26 + Math.sin(t * 60) * 0.01 * rev; for (const w of ud.wheels) w.rotation.z -= dt * 30 * rev; }
      ud.ug.material.opacity = 0.4 + mu.pulse * 0.25;
    });
  });
  const sg = neonSign('SUPERCAR GARAGE', { color: '#ffd25c', font: '900 120px Arial', w: 1600, h: 256, width: 12, sub: 'look · don\'t touch · ok maybe honk', subColor: '#35e7ff' });
  sg.position.set(31.9, 6.4, 5.5); sg.rotation.y = -Math.PI / 2; scene.add(sg);
  W.zones.push({ id: 'cars', name: 'Supercar Garage', minX: 18.5, maxX: 32, minZ: -10, maxZ: 22, color: '#ffd25c' });
}

// ---------------------------------------------------------------- Arcade
function attract(g, id, t, color) {
  g.fillStyle = '#05060d'; g.fillRect(0, 0, 256, 192);
  g.strokeStyle = color; g.globalAlpha = 0.15; for (let y = 0; y < 192; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } g.globalAlpha = 1;
  g.shadowColor = color; g.shadowBlur = 10; g.fillStyle = color;
  if (id === 'snake') { for (let i = 0; i < 10; i++) g.fillRect(((t * 60 + i * 12) % 280) - 20, 110 + Math.sin(t * 3 + i * 0.4) * 20, 10, 10); g.fillStyle = '#35e7ff'; g.beginPath(); g.arc(200, 70, 6, 0, 7); g.fill(); }
  else if (id === 'orbdash') { for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? '#ff4545' : '#35e7ff'; g.beginPath(); g.arc((i * 61) % 256, (t * 80 + i * 40) % 200, 5, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.moveTo(128 + Math.sin(t * 2) * 60, 150); g.lineTo(118 + Math.sin(t * 2) * 60, 170); g.lineTo(138 + Math.sin(t * 2) * 60, 170); g.fill(); }
  else if (id === 'whack') { for (let i = 0; i < 6; i++) { const up = Math.sin(t * 3 + i * 2) > 0.3; g.fillStyle = up ? (i === 2 ? '#ffd25c' : '#35e7ff') : '#2a2145'; g.fillRect(30 + (i % 3) * 75, 60 + Math.floor(i / 3) * 60 - (up ? 12 : 0), 40, up ? 36 : 8); } }
  else { for (let i = 0; i < 3; i++) { const x = ((-t * 60 + i * 100) % 300 + 300) % 300 - 20; g.fillStyle = '#ff3ec9'; g.fillRect(x, 0, 24, 60 + i * 15); g.fillRect(x, 120 + i * 15, 24, 100); } g.fillStyle = '#35e7ff'; g.beginPath(); g.arc(70, 96 + Math.sin(t * 4) * 20, 8, 0, 7); g.fill(); }
  g.shadowBlur = 0;
  g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(GAMES[id].title, 128, 30);
  if (Math.floor(t * 2) % 2) { g.font = 'bold 13px Arial'; g.fillStyle = color; g.fillText('PRESS E · FREE PLAY', 128, 182); }
}

export function buildArcade(scene, W, G) {
  const ids = ['snake', 'orbdash', 'whack', 'skyhop'];
  const screens = [];
  ids.forEach((id, i) => {
    const x = -29 + i * 2.5, z = -20.6, color = GAMES[id].color;
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    const body = std('#141022', { metalness: 0.3, roughness: 0.4 });
    box(1.15, 1.0, 0.95, body, 0, 0.5, 0, g);
    box(1.15, 1.1, 0.6, body, 0, 1.55, -0.18, g);
    const panel = box(1.15, 0.12, 0.5, std('#1f1a33'), 0, 1.06, 0.18, g); panel.rotation.x = 0.25;
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 8), std('#ccc', { metalness: 1 }), -0.3, 1.18, 0.2, g);
    mesh(new THREE.SphereGeometry(0.05, 10, 8), glow('#ff3e5f', 2), -0.3, 1.26, 0.2, g);
    for (let b = 0; b < 3; b++) mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), glow(NEON[b + i], 2.2), 0.05 + b * 0.13, 1.14, 0.22, g);
    const tex = canvasTex(256, 192, () => {}); screens.push({ tex, id, color });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) }));
    scr.position.set(0, 1.55, 0.125); scr.rotation.x = -0.12; g.add(scr);
    const mq = neonSign(GAMES[id].title, { color, font: 'bold 110px Arial', w: 1024, h: 220, width: 1.1, intensity: 2 }); mq.position.set(0, 2.25, 0.13); g.add(mq);
    box(1.15, 0.3, 0.7, body, 0, 2.25, -0.2, g);
    for (const s of [-1, 1]) box(0.03, 2.4, 0.03, glow(color, 2.4), 0.585 * s, 1.2, 0.47, g);
    addBox(W, x, z, 1.2, 1.0);
    W.interact.push({ x, z: z + 1.1, r: 1.1, label: `Play ${GAMES[id].title}`, fn: () => G.playGame(id) });
    W.pois.push({ type: 'play', x, z: z + 1.05, face: Math.PI, arcade: id });
  });
  // Sticky note with a cheat code
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#fff07a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#333'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('↑↑↓↓', 64, 40); g.fillText('←→←→', 64, 70); g.fillText('B A ;)', 64, 100); }) }));
  note.position.set(-29.58, 1.4, -20.4); note.rotation.y = -Math.PI / 2; scene.add(note);
  // Cat on top of the last cabinet
  const cat = new THREE.Group(); cat.position.set(-21.5, 2.4, -20.7); scene.add(cat);
  const fur = std('#ff9a3c', { roughness: 0.9 });
  const catBody = mesh(new THREE.SphereGeometry(0.22, 14, 10), fur, 0, 0.12, 0, cat); catBody.scale.set(1.4, 0.7, 1);
  mesh(new THREE.SphereGeometry(0.13, 14, 10), fur, 0.27, 0.17, 0.05, cat);
  for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.05, 0.09, 4), fur, 0.29, 0.31, 0.05 + 0.07 * s, cat);
  const tail = mesh(new THREE.CapsuleGeometry(0.03, 0.35, 4, 6), fur, -0.3, 0.1, 0.1, cat); tail.rotation.set(Math.PI / 2, 0, 0.4);
  const zz = textSprite('z z z', { color: '#fff', bg: null, size: 40, height: 0.22 }); zz.position.set(0.3, 0.55, 0); cat.add(zz);
  let pet = 0; const hearts = textSprite('♥ ♥ ♥', { color: '#ff3ec9', bg: null, size: 40, height: 0.25 }); hearts.position.set(0.3, 0.6, 0); hearts.visible = false; cat.add(hearts);
  W.interact.push({ x: -21.5, z: -19.4, r: 1.2, label: 'Pet the arcade cat', hidden: true, fn: () => { pet = 2.5; G.sfx.purr(); setTimeout(() => G.sfx.meow(), 900); G.egg('cat', 'Pixel the Arcade Cat', 'She has the high score on every machine. Nobody knows how.'); } });
  // Claw machine
  const claw = new THREE.Group(); claw.position.set(-17.8, 0, -20.4); scene.add(claw);
  box(1.6, 1.0, 1.4, std('#2b0f3d'), 0, 0.5, 0, claw);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.3), new THREE.MeshPhysicalMaterial({ color: '#cfe', transparent: true, opacity: 0.12, roughness: 0, depthWrite: false })); glass.position.y = 1.7; claw.add(glass);
  box(1.6, 0.3, 1.4, std('#2b0f3d'), 0, 2.55, 0, claw);
  for (let i = 0; i < 14; i++) mesh(new THREE.SphereGeometry(0.15, 10, 8), std(pick(NEON), { roughness: 0.8 }), rand(-0.55, 0.55), 1.15 + rand(0, 0.15), rand(-0.45, 0.45), claw);
  const clawHead = new THREE.Group(); clawHead.position.y = 2.2; claw.add(clawHead);
  mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 4), std('#ccc'), 0, 0.15, 0, clawHead);
  for (let k = 0; k < 3; k++) { const f = box(0.03, 0.2, 0.03, std('#ddd', { metalness: 1 }), Math.cos(k * 2.1) * 0.08, -0.08, Math.sin(k * 2.1) * 0.08, clawHead); f.rotation.z = 0.4; }
  const cs = neonSign('AUG CLAW', { color: '#ff3ec9', font: 'bold 120px Arial', width: 1.4 }); cs.position.set(0, 2.55, 0.71); claw.add(cs);
  addBox(W, -17.8, -20.4, 1.6, 1.4);
  let clawT = 0;
  W.interact.push({ x: -17.8, z: -19.2, r: 1.2, label: 'Try the AUG Claw (free!)', fn: () => { if (clawT > 0) return; clawT = 2.5; G.sfx.whoosh(); setTimeout(() => G.claw(), 2400); } });
  const arcL = new THREE.PointLight('#5ab8ff', 35, 14, 1.4); arcL.position.set(-24, 4.5, -17); scene.add(arcL);
  const neonA = neonSign('ARCADE ALLEY', { color: '#35e7ff', font: '900 140px Arial', w: 1600, h: 256, width: 9 });
  neonA.position.set(-24, 4.6, -21.9); scene.add(neonA);
  plant(scene, W, -30.8, -16.5, 1.1);
  let acc = 0;
  W.updaters.push((dt, t) => {
    acc += dt;
    if (acc > 0.08) { acc = 0; for (const s of screens) { attract(s.tex.userData.ctx, s.id, t, s.color); s.tex.needsUpdate = true; } }
    if (pet > 0) { pet -= dt; hearts.visible = true; zz.visible = false; tail.rotation.z = 0.4 + Math.sin(t * 12) * 0.5; hearts.position.y = 0.6 + (2.5 - pet) * 0.15; }
    else { hearts.visible = false; zz.visible = true; zz.position.y = 0.5 + Math.sin(t * 1.5) * 0.05; tail.rotation.z = 0.4 + Math.sin(t) * 0.15; catBody.scale.y = 0.7 + Math.sin(t * 2) * 0.03; }
    if (clawT > 0) { clawT -= dt; const p = 1 - clawT / 2.5; clawHead.position.set(Math.sin(p * 6) * 0.4, 2.2 - Math.sin(p * Math.PI) * 0.8, Math.cos(p * 5) * 0.3); }
  });
  // Mouse door easter egg
  const md = new THREE.Group(); md.position.set(-31.95, 0, -13.5); md.rotation.y = Math.PI / 2; scene.add(md);
  const arch = new THREE.Shape(); arch.moveTo(-0.12, 0); arch.lineTo(-0.12, 0.14); arch.absarc(0, 0.14, 0.12, Math.PI, 0, true); arch.lineTo(0.12, 0); arch.lineTo(-0.12, 0);
  mesh(new THREE.ShapeGeometry(arch), new THREE.MeshBasicMaterial({ color: '#000' }), 0, 0, 0.01, md);
  mesh(new THREE.ShapeGeometry(arch), glow('#ffb347', 0.8), 0, 0.01, 0.005, md).scale.setScalar(0.7);
  const ms = textSprite('STAFF ONLY', { size: 30, height: 0.07, bg: '#111', color: '#ffd25c' }); ms.position.set(0, 0.36, 0.05); md.add(ms);
  W.interact.push({ x: -31.2, z: -13.5, r: 1.3, label: 'Peek into the tiny door', hidden: true, fn: () => { G.sfx.squeak(); G.egg('mouse', 'Tiny VIP Entrance', '"STAFF ONLY. Max height: 4 cm." A tiny voice yells: "WE\'RE FULL!"'); } });
  W.zones.push({ id: 'arcade', name: 'Arcade Alley', minX: -32, maxX: -15, minZ: -22, maxZ: -11, color: '#35e7ff' });
  // Participation trophy hidden in the corner
  const pt = new THREE.Group(); pt.position.set(-31.3, 0, -21.3); scene.add(pt);
  const goldM = std('#ffcf4a', { metalness: 1, roughness: 0.25 });
  mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 12), std('#222'), 0, 0.04, 0, pt);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), goldM, 0, 0.14, 0, pt);
  mesh(new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), goldM, 0, 0.27, 0, pt).rotation.x = Math.PI;
  W.interact.push({ x: -31.1, z: -21.1, r: 1.3, label: 'A dusty little trophy?', hidden: true, fn: () => { G.sfx.coin(); G.egg('trophy', 'World\'s Okayest Gamer', 'A participation trophy, hidden in shame. Engraving: "You tried. -Austin"'); } });
}

// ---------------------------------------------------------------- Pool
function ballTex(n) {
  const cols = ['#ffffff', '#f7d000', '#1446d6', '#e32020', '#5b1fa8', '#ff7a00', '#0b8a3c', '#8a1020', '#111111'];
  const c = cols[n > 8 ? n - 8 : n];
  return canvasTex(128, 64, (g) => {
    if (n > 8) { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64); g.fillStyle = c; g.fillRect(0, 18, 128, 28); }
    else { g.fillStyle = c; g.fillRect(0, 0, 128, 64); }
    if (n > 0) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(64, 32, 9, 13, 0, 0, 7); g.fill(); g.fillStyle = '#000'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText(String(n), 64, 37); }
  });
}

export function buildPool(scene, W, G, env) {
  const PX = -8, PZ = 10.5, hx = 1.9, hz = 0.95, br = 0.065, top = 0.85;
  const g = new THREE.Group(); g.position.set(PX, 0, PZ); scene.add(g);
  const wood = std('#3a1c10', { roughness: 0.4, metalness: 0.1, envMap: env, envMapIntensity: 0.4 });
  box(hx * 2 + 0.6, 0.25, hz * 2 + 0.6, wood, 0, top - 0.15, 0, g);
  box(hx * 2, 0.02, hz * 2, std('#0b6e4f', { roughness: 0.95 }), 0, top - 0.01, 0, g);
  for (const s of [-1, 1]) { box(hx * 2 + 0.6, 0.12, 0.3, wood, 0, top + 0.05, s * (hz + 0.15), g); box(0.3, 0.12, hz * 2, wood, s * (hx + 0.15), top + 0.05, 0, g); }
  box(hx * 2 + 0.62, 0.02, 0.02, glow('#ffd25c', 2), 0, top + 0.12, hz + 0.31, g); box(hx * 2 + 0.62, 0.02, 0.02, glow('#ffd25c', 2), 0, top + 0.12, -hz - 0.31, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.25, top - 0.2, 0.25, wood, sx * (hx - 0.1), (top - 0.2) / 2, sz * (hz - 0.1), g);
  const pockets = [];
  for (const px of [-hx, 0, hx]) for (const pz of [-hz, hz]) { pockets.push([px, pz]); mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 16), new THREE.MeshBasicMaterial({ color: '#000' }), px, top + 0.005, pz, g); }
  // Lamp
  box(2.8, 0.15, 0.6, std('#111', { metalness: 0.7 }), 0, 3.1, 0, g); box(2.7, 0.02, 0.5, glow('#fff3d0', 2.5), 0, 3.02, 0, g);
  for (const s of [-1, 1]) box(0.02, 8.9, 0.02, std('#333'), s * 1.2, 7.5, 0, g);
  const lamp = new THREE.PointLight('#fff1d0', 18, 6, 1.5); lamp.position.set(0, 2.6, 0); g.add(lamp);
  addBox(W, PX, PZ, hx * 2 + 0.6, hz * 2 + 0.6);

  const ballGeo = new THREE.SphereGeometry(br, 20, 14);
  const balls = [];
  for (let n = 0; n < 16; n++) { const m = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ map: ballTex(n), roughness: 0.15, metalness: 0.05, envMap: env, envMapIntensity: 0.7 })); g.add(m); balls.push({ n, x: 0, z: 0, vx: 0, vz: 0, sunk: false, m }); }
  const rack = () => {
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15]; let k = 0;
    for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) { const b = balls[order[k++]]; b.x = hx * 0.45 + row * br * 1.75; b.z = (j - row / 2) * br * 2.02; b.vx = b.vz = 0; b.sunk = false; b.m.visible = true; }
    const c = balls[0]; c.x = -hx * 0.5; c.z = 0; c.vx = c.vz = 0; c.sunk = false; c.m.visible = true;
  };
  rack();
  // Aim line + cue
  const aim = new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.008), glow('#ffffff', 1.5, { transparent: true, opacity: 0.5 })); g.add(aim);
  const cue = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 1.5, 8), std('#d9b47a')); cue.rotation.z = Math.PI / 2; const cueG = new THREE.Group(); cueG.add(cue); cue.position.x = -0.85; g.add(cueG);
  let strike = 0, pendingShot = null;
  const moving = () => balls.some((b) => !b.sunk && Math.hypot(b.vx, b.vz) > 0.01);
  const shoot = (dirx, dirz, power = rand(3.2, 5.2)) => {
    if (moving() || strike > 0) return false;
    const L = Math.hypot(dirx, dirz) || 1; strike = 0.35; pendingShot = [dirx / L * power, dirz / L * power]; return true;
  };
  W.pool = { shoot, moving, center: new THREE.Vector3(PX, 0, PZ) };
  W.interact.push({ x: PX, z: PZ, r: 2.9, label: 'Take a pool shot (aim with the camera)', fn: () => { const f = G.camForward(); if (!shoot(f.x, f.z)) G.toast('Wait for the balls to stop rolling 🎱'); } });
  for (const s of [-1, 1]) W.pois.push({ type: 'pool', x: PX + s * 2.9, z: PZ + rand(-0.5, 0.5), face: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
  W.pois.push({ type: 'look', x: PX, z: PZ + 2.4, face: Math.PI });
  const q = new THREE.Quaternion(), ax = new THREE.Vector3();
  W.updaters.push((dt) => {
    const cb = balls[0];
    // aim visuals
    const near = G.playerDist(PX, PZ) < 2.9 && !moving() && !cb.sunk;
    aim.visible = cueG.visible = near || strike > 0;
    if (aim.visible) {
      const f = G.camForward(); const a = Math.atan2(-f.z, f.x);
      aim.position.set(cb.x + f.x * 0.55, top + br, cb.z + f.z * 0.55); aim.rotation.y = a;
      cueG.position.set(cb.x, top + br + 0.05, cb.z); cueG.rotation.set(0, a, 0.08);
      cue.position.x = -0.85 - (strike > 0 ? Math.sin((strike / 0.35) * Math.PI) * 0.25 : 0.05);
    }
    if (strike > 0) { strike -= dt; if (strike <= 0 && pendingShot) { cb.vx = pendingShot[0]; cb.vz = pendingShot[1]; pendingShot = null; G.sfx.clack(); } }
    const sub = 4, h = dt / sub;
    for (let k = 0; k < sub; k++) {
      for (const b of balls) {
        if (b.sunk) continue;
        b.x += b.vx * h; b.z += b.vz * h;
        const sp = Math.hypot(b.vx, b.vz);
        if (sp > 0) { const ns = Math.max(0, sp - (0.6 + sp * 0.35) * h); b.vx *= ns / sp; b.vz *= ns / sp; }
        for (const [px, pz] of pockets) if (Math.hypot(b.x - px, b.z - pz) < 0.13) {
          b.sunk = true; b.m.visible = false; b.vx = b.vz = 0; G.sfx.pop();
          if (b.n === 0) setTimeout(() => { if (!moving()) { b.x = -hx * 0.5; b.z = 0; } b.sunk = false; b.m.visible = true; }, 1200);
          else G.potted(b.n);
        }
        if (b.sunk) continue;
        if (Math.abs(b.x) > hx - br) { b.x = Math.sign(b.x) * (hx - br); b.vx *= -0.8; }
        if (Math.abs(b.z) > hz - br) { b.z = Math.sign(b.z) * (hz - br); b.vz *= -0.8; }
      }
      for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) {
        const a = balls[i], b = balls[j]; if (a.sunk || b.sunk) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d < br * 2 && d > 0) {
          const nx = dx / d, nz = dz / d, ov = br * 2 - d;
          a.x -= nx * ov / 2; a.z -= nz * ov / 2; b.x += nx * ov / 2; b.z += nz * ov / 2;
          const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (rv < 0) { const imp = -rv * 0.97; a.vx -= nx * imp; a.vz -= nz * imp; b.vx += nx * imp; b.vz += nz * imp; if (imp > 0.4) G.sfx.clack(); }
        }
      }
    }
    for (const b of balls) {
      if (b.sunk) continue;
      b.m.position.set(b.x, top + br, b.z);
      const sp = Math.hypot(b.vx, b.vz);
      if (sp > 0.001) { ax.set(b.vz, 0, -b.vx).normalize(); q.setFromAxisAngle(ax, (sp * dt) / br); b.m.quaternion.premultiply(q); }
    }
    if (balls.slice(1).every((b) => b.sunk)) { G.toast('🎱 Table cleared! Re-racking...'); rack(); }
  });
  W.zones.push({ id: 'pool', name: 'Pool Table', minX: -12.5, maxX: -3.5, minZ: 7, maxZ: 14, color: '#7dff6a' });
}

// ---------------------------------------------------------------- Ping-pong
export function buildPingPong(scene, W, G) {
  const X = 8, Z = 10.5, hx = 1.65, hz = 0.9, top = 0.8;
  const g = new THREE.Group(); g.position.set(X, 0, Z); scene.add(g);
  const tTex = canvasTex(512, 280, (c) => { c.fillStyle = '#1446a8'; c.fillRect(0, 0, 512, 280); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(4, 4, 504, 272); c.lineWidth = 3; c.beginPath(); c.moveTo(0, 140); c.lineTo(512, 140); c.stroke(); });
  box(hx * 2, 0.05, hz * 2, new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.4 }), 0, top, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.06, top, 0.06, std('#222'), sx * (hx - 0.2), top / 2, sz * (hz - 0.2), g);
  box(0.02, 0.16, hz * 2 + 0.1, new THREE.MeshStandardMaterial({ color: '#eee', transparent: true, opacity: 0.6 }), 0, top + 0.1, 0, g);
  box(0.03, 0.02, hz * 2 + 0.12, glow('#ff7a00', 2), 0, top + 0.19, 0, g);
  addBox(W, X, Z, hx * 2 + 0.1, hz * 2 + 0.1);
  const ball = mesh(new THREE.SphereGeometry(0.035, 10, 8), glow('#ffffff', 1.6), 0, top + 0.3, 0, g);
  W.ping = { a: { x: X - hx - 0.55, z: Z, face: Math.PI / 2 }, b: { x: X + hx + 0.55, z: Z, face: -Math.PI / 2 }, ballZ: 0 };
  let u = 0, dir = 1, z0 = 0, z1 = rand(-0.6, 0.6);
  W.updaters.push((dt) => {
    u += dt / 0.6;
    if (u >= 1) { u = 0; dir *= -1; z0 = z1; z1 = rand(-0.6, 0.6); if (G.playerDist(X, Z) < 9) G.sfx.clack(); }
    const sx = -dir * (hx + 0.3), ex = dir * (hx + 0.3);
    const x = sx + (ex - sx) * u;
    let y;
    if (u < 0.7) { const k = u / 0.7; y = top + 0.03 + (1 - k) * 0.25 + Math.sin(k * Math.PI) * 0.25; }
    else { const k = (u - 0.7) / 0.3; y = top + 0.03 + Math.sin(k * Math.PI * 0.5) * 0.3; }
    ball.position.set(x, y, z0 + (z1 - z0) * u);
    W.ping.ballZ = Z + ball.position.z;
  });
  W.interact.push({ x: X, z: Z, r: 2.8, label: 'Challenge the bots to VIP PONG', fn: () => G.playGame('pong') });
  W.pois.push({ type: 'look', x: X, z: Z + 2.3, face: Math.PI });
  W.zones.push({ id: 'pingpong', name: 'Ping-Pong Corner', minX: 3.5, maxX: 12.5, minZ: 7, maxZ: 14, color: '#ff7a00' });
}

// ---------------------------------------------------------------- Snack bar
export function buildBar(scene, W, G, env) {
  const x0 = 16, x1 = 29, cz = -17.6;
  const cx = (x0 + x1) / 2;
  const marble = canvasTex(512, 128, (g) => { g.fillStyle = '#f4f1f8'; g.fillRect(0, 0, 512, 128); for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(120,100,160,${rand(0.05, 0.2)})`; g.lineWidth = rand(0.5, 2); g.beginPath(); g.moveTo(rand(0, 512), 0); g.bezierCurveTo(rand(0, 512), 40, rand(0, 512), 80, rand(0, 512), 128); g.stroke(); } });
  box(x1 - x0, 1.05, 1.1, std('#1a1426', { metalness: 0.4, roughness: 0.35 }), cx, 0.525, cz, scene);
  box(x1 - x0 + 0.2, 0.08, 1.3, new THREE.MeshStandardMaterial({ map: marble, roughness: 0.15, envMap: env, envMapIntensity: 0.5 }), cx, 1.09, cz, scene);
  box(x1 - x0, 0.05, 0.05, glow('#ff3ec9', 2.5), cx, 0.95, cz + 0.57, scene);
  box(x1 - x0, 0.05, 0.05, glow('#35e7ff', 2.5), cx, 0.08, cz + 0.57, scene);
  addCollider(W, x0, x1, cz - 0.6, cz + 0.6);
  // Back shelves with glowing drinks
  for (let k = 0; k < 3; k++) {
    const y = 1.5 + k * 0.75;
    box(x1 - x0 - 1, 0.05, 0.5, new THREE.MeshPhysicalMaterial({ color: '#99f', transparent: true, opacity: 0.3, roughness: 0 }), cx, y, -21.6, scene);
    box(x1 - x0 - 1, 0.02, 0.02, glow('#a06bff', 2.5), cx, y - 0.04, -21.36, scene);
    for (let i = 0; i < 18; i++) {
      const bx = x0 + 1 + i * 0.66 + rand(-0.1, 0.1), c = pick(NEON);
      mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.32, 10), glow(c, 1.3, { transparent: true, opacity: 0.85 }), bx, y + 0.19, -21.6, scene);
      mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.12, 8), std('#ddd', { metalness: 1 }), bx, y + 0.41, -21.6, scene);
    }
  }
  addCollider(W, x0, x1, -22, -21.2);
  // Slushie machine
  const sl = new THREE.Group(); sl.position.set(17.2, 1.13, cz - 0.2); scene.add(sl);
  const swirls = [];
  ['#ff3ec9', '#35e7ff', '#7dff6a'].forEach((c, i) => { const t = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 16), glow(c, 1.4, { transparent: true, opacity: 0.85 }), (i - 1) * 0.36, 0.35, 0, sl); swirls.push(t); });
  box(1.2, 0.12, 0.45, std('#ddd', { metalness: 0.8 }), 0, 0.06, 0, sl); box(1.2, 0.12, 0.45, std('#ddd', { metalness: 0.8 }), 0, 0.66, 0, sl);
  // Popcorn machine
  const pc = new THREE.Group(); pc.position.set(27.8, 1.13, cz - 0.15); scene.add(pc);
  box(0.7, 0.85, 0.55, new THREE.MeshPhysicalMaterial({ color: '#ffe', transparent: true, opacity: 0.2, roughness: 0 }), 0, 0.45, 0, pc);
  box(0.74, 0.1, 0.6, glow('#ff2a2a', 1.5), 0, 0.9, 0, pc); box(0.74, 0.08, 0.6, std('#c00'), 0, 0.03, 0, pc);
  const pops = [];
  for (let i = 0; i < 40; i++) pops.push(mesh(new THREE.SphereGeometry(0.03, 5, 4), std('#fff6c8'), rand(-0.3, 0.3), rand(0.08, 0.3), rand(-0.22, 0.22), pc));
  // Burger + fries display
  const bg = new THREE.Group(); bg.position.set(21, 1.13, cz + 0.1); scene.add(bg);
  mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#d98a3a'), 0, 0.14, 0, bg);
  mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), std('#5a2d12'), 0, 0.1, 0, bg);
  mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.015, 16), std('#4caf50'), 0, 0.13, 0, bg);
  mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), std('#d98a3a'), 0, 0.05, 0, bg);
  const fry = new THREE.Group(); fry.position.set(24.2, 1.13, cz + 0.1); scene.add(fry);
  box(0.2, 0.2, 0.12, glow('#ff2a2a', 1), 0, 0.1, 0, fry);
  for (let i = 0; i < 10; i++) box(0.02, 0.18, 0.02, std('#ffd25c'), rand(-0.08, 0.08), 0.25, rand(-0.04, 0.04), fry).rotation.z = rand(-0.2, 0.2);
  // Stools
  for (let i = 0; i < 6; i++) {
    const sx = x0 + 1.2 + i * 2.1;
    stool(scene, sx, cz + 1.35, NEON[i % NEON.length]);
    const seat = { x: sx, z: cz + 1.35, y: 0.28, face: Math.PI, by: null };
    W.seats.push(seat);
    W.pois.push({ type: 'sit', seat, x: sx, z: cz + 1.35, face: Math.PI, drink: true });
  }
  const barL = new THREE.PointLight('#ff8ad8', 35, 14, 1.4); barL.position.set(cx, 4.5, -15); scene.add(barL);
  // Menu sign
  const menu = neonSign('SNACK BAR', { color: '#ff3ec9', font: '900 150px Arial', w: 1400, h: 300, width: 8, sub: 'EVERYTHING FREE FOR VIPs', subColor: '#ffd25c' });
  menu.position.set(cx, 5.1, -21.9); scene.add(menu);
  W.special = W.special || {};
  W.special.bartender = { x: cx, z: -19.6, face: 0 };
  W.interact.push({ x: cx, z: cz + 1.4, r: 6.7, label: 'Grab free snacks & drinks', fn: () => G.openSnacks() });
  // Banana peel easter egg
  const banana = new THREE.Group(); banana.position.set(14.5, 0.02, -12.6); scene.add(banana);
  for (let i = 0; i < 4; i++) { const p = box(0.06, 0.02, 0.2, std('#ffe14a', { roughness: 0.6 }), 0, 0, 0.08, banana); p.parent.remove(p); const pv = new THREE.Group(); pv.rotation.y = i * Math.PI / 2 + 0.3; pv.add(p); banana.add(pv); }
  mesh(new THREE.SphereGeometry(0.05, 8, 6), std('#ffe14a'), 0, 0.02, 0, banana);
  W.banana = { x: 14.5, z: -12.6 };
  W.updaters.push((dt, t, mu) => {
    swirls.forEach((s, i) => { s.rotation.y += dt * (2 + i); s.scale.y = 1 + Math.sin(t * 3 + i) * 0.03; });
    for (const p of pops) { p.position.y += dt * rand(-0.2, 0.6); if (p.position.y > 0.8 || p.position.y < 0.05) p.position.y = 0.08; }
  });
  W.zones.push({ id: 'bar', name: 'Snack Bar', minX: 14, maxX: 32, minZ: -22, maxZ: -13, color: '#ff3ec9' });
}

// ---------------------------------------------------------------- DJ stage
export function buildDJ(scene, W, G, env) {
  const sx0 = -32, sx1 = -25.5, sz0 = -7.5, sz1 = 5.5, sh = 0.7;
  const stageTex = canvasTex(256, 256, (g) => { g.fillStyle = '#0d0b18'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#2a2050'; g.lineWidth = 4; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } });
  stageTex.wrapS = stageTex.wrapT = THREE.RepeatWrapping; stageTex.repeat.set(3, 6);
  box(sx1 - sx0, sh, sz1 - sz0, new THREE.MeshStandardMaterial({ map: stageTex, roughness: 0.3, metalness: 0.5 }), (sx0 + sx1) / 2, sh / 2, (sz0 + sz1) / 2, scene);
  const edge = box(0.06, 0.06, sz1 - sz0, glow('#35e7ff', 2.5), sx1, sh, (sz0 + sz1) / 2, scene);
  addCollider(W, sx0, sx1, sz0, sz1);
  // Booth
  const bz = -1, bx = -27.1;
  box(1.2, 1.15, 4.4, std('#0d0b14', { metalness: 0.6, roughness: 0.3 }), bx, sh + 0.575, bz, scene);
  const boothTex = canvasTex(512, 128, () => {});
  const front = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.05), new THREE.MeshBasicMaterial({ map: boothTex, color: new THREE.Color(1.6, 1.6, 1.6) }));
  front.position.set(bx + 0.61, sh + 0.58, bz); front.rotation.y = Math.PI / 2; scene.add(front);
  box(1.25, 0.06, 4.5, std('#222', { metalness: 0.8, roughness: 0.2 }), bx, sh + 1.18, bz, scene);
  const platters = [];
  for (const s of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 32), std('#111', { metalness: 0.5, roughness: 0.3 }), bx - 0.05, sh + 1.23, bz + s * 1.3, scene); platters.push(p); const lab = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.045, 16), glow(s < 0 ? '#ff3ec9' : '#35e7ff', 1.8), 0, 0, 0, p); }
  box(0.6, 0.08, 0.8, std('#1a1a22'), bx - 0.05, sh + 1.24, bz, scene);
  const knobs = []; for (let i = 0; i < 12; i++) knobs.push(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), glow(NEON[i % 6], 2), bx - 0.25 + (i % 3) * 0.2, sh + 1.3, bz - 0.3 + Math.floor(i / 3) * 0.2, scene));
  // LED wall
  const ledTex = canvasTex(768, 384, () => {});
  const led = new THREE.Mesh(new THREE.PlaneGeometry(13, 6.5), new THREE.MeshBasicMaterial({ map: ledTex, color: new THREE.Color(1.5, 1.5, 1.5) }));
  led.position.set(-31.9, 5.2, bz); led.rotation.y = Math.PI / 2; scene.add(led);
  // Speakers
  const woofers = [];
  for (const z of [-6.4, 4.4]) {
    for (let k = 0; k < 2; k++) {
      const y = sh + 0.85 + k * 1.7;
      box(1.4, 1.6, 1.6, std('#0a0a0e', { roughness: 0.7 }), -28.5, y, z, scene);
      const w = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24), std('#222', { metalness: 0.3, roughness: 0.6 }), -27.75, y - 0.15, z, scene); w.rotation.z = Math.PI / 2;
      const r = mesh(new THREE.TorusGeometry(0.52, 0.03, 6, 32), glow('#ff3ec9', 2.4), -27.78, y - 0.15, z, scene); r.rotation.y = Math.PI / 2;
      mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 16), std('#333'), -27.75, y + 0.55, z, scene).rotation.z = Math.PI / 2;
      woofers.push(w);
    }
  }
  W.special = W.special || {};
  W.special.dj = { x: -28.4, z: bz, y: sh, face: Math.PI / 2 };
  // Dance floor
  const fx0 = -24.5, fz0 = -7, nx = 9, nz = 12;
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.04, 0.94), new THREE.MeshBasicMaterial({ color: '#fff' }), nx * nz);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { m4.makeTranslation(fx0 + 0.5 + i, 0.02, fz0 + 0.5 + j); tiles.setMatrixAt(i * nz + j, m4); tiles.setColorAt(i * nz + j, col.set('#222')); }
  scene.add(tiles);
  for (let k = 0; k < 10; k++) W.pois.push({ type: 'dance', x: fx0 + rand(1, nx - 1), z: fz0 + rand(1, nz - 1), face: -Math.PI / 2 + rand(-0.6, 0.6) });
  // Truss + beams
  box(10, 0.3, 0.3, std('#333', { metalness: 0.8 }), -20, 11.3, -7.3, scene); box(10, 0.3, 0.3, std('#333', { metalness: 0.8 }), -20, 11.3, 5.3, scene);
  const beamTex = canvasTex(4, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); });
  const beams = [];
  const coneGeo = new THREE.ConeGeometry(1.5, 11, 24, 1, true); coneGeo.translate(0, -5.5, 0);
  for (let i = 0; i < 8; i++) {
    const pv = new THREE.Group(); pv.position.set(-24 + (i % 4) * 2.7, 11.1, i < 4 ? -7.3 : 5.3); scene.add(pv);
    const m = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: NEON[i % 6], alphaMap: beamTex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    pv.add(m); beams.push({ pv, m, s: i });
    mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.4, 12), std('#222'), 0, 0, 0, pv);
  }
  // Lasers
  const lasers = new THREE.Group(); lasers.position.set(-26.4, sh + 1.5, bz); scene.add(lasers);
  for (let i = 0; i < 10; i++) { const l = box(16, 0.02, 0.02, glow(i % 2 ? '#7dff6a' : '#ff3ec9', 4, { transparent: true, opacity: 0.8 }), 8, 0, 0); const p = new THREE.Group(); p.add(l); p.userData.i = i; lasers.add(p); }
  // Disco ball
  const disco = mesh(new THREE.IcosahedronGeometry(0.8, 2), new THREE.MeshStandardMaterial({ color: '#ddd', metalness: 1, roughness: 0.05, flatShading: true, envMap: env, envMapIntensity: 2 }), -20, 9.2, -1, scene);
  box(0.02, 2, 0.02, std('#888'), -20, 11, -1, scene);
  const sparkle = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTexture(), color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparkle.scale.setScalar(3.5); disco.add(sparkle);
  const lA = new THREE.PointLight('#ff3ec9', 50, 15, 1.5); lA.position.set(-22, 4, -4); scene.add(lA);
  const lB = new THREE.PointLight('#35e7ff', 50, 15, 1.5); lB.position.set(-18, 4, 3); scene.add(lB);
  // DJ sign
  const djSign = neonSign('DJ VOLT', { color: '#35e7ff', font: '900 160px Arial', w: 1024, h: 256, width: 5 }); djSign.position.set(-31.85, 9.8, bz); djSign.rotation.y = Math.PI / 2; scene.add(djSign);
  W.interact.push({ x: -25.3, z: bz, r: 2.6, label: 'Use the DJ booth', fn: () => G.openDJ() });
  // Do-not-press button
  const btnG = new THREE.Group(); btnG.position.set(-24.6, 0, 6.6); scene.add(btnG);
  mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.0, 16), std('#222', { metalness: 0.7 }), 0, 0.5, 0, btnG);
  const btn = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 20), glow('#ff2020', 2.2), 0, 1.05, 0, btnG);
  const dnp = textSprite('DO NOT PRESS', { color: '#fff', bg: '#b00', size: 40, height: 0.18 }); dnp.position.set(0, 1.4, 0); btnG.add(dnp);
  addBox(W, -24.6, 6.6, 0.6, 0.6);
  let pressT = 0;
  W.interact.push({ x: -24.6, z: 6.6, r: 1.3, label: 'Press the button', hidden: true, fn: () => { pressT = 0.3; G.doNotPress(new THREE.Vector3(-24.6, 1.2, 6.6)); } });
  W.zones.push({ id: 'dj', name: 'DJ Stage & Dance Floor', minX: -32, maxX: -14.5, minZ: -9, maxZ: 8, color: '#ff3ec9' });

  let acc = 0;
  const bars = new Array(24).fill(0);
  W.updaters.push((dt, t, mu) => {
    const drop = mu.sec === 'drop', brk = mu.sec === 'break', party = G.partyMode;
    platters.forEach((p) => (p.rotation.y += dt * 3.5));
    disco.rotation.y += dt * 0.6; sparkle.material.opacity = 0.3 + Math.random() * 0.4;
    for (const w of woofers) w.scale.y = 1 + mu.pulse * (brk ? 0.2 : 1.6);
    knobs.forEach((k, i) => k.material.color.setHSL((t * 0.2 + i / 12) % 1, 1, 0.5).multiplyScalar(1 + mu.pulse * 2));
    // dance floor
    const beatI = Math.floor(mu.beat);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      let h, l;
      const pat = Math.floor(mu.bar / 4) % 3;
      if (brk) { h = 0.75; l = 0.08 + 0.1 * Math.sin(t * 2 + i * 0.5 + j * 0.3); }
      else if (pat === 0) { h = ((i + j + beatI) % 6) / 6; l = ((i + j + beatI) % 2 ? 0.1 : 0.5) * (0.5 + mu.pulse); }
      else if (pat === 1) { const d = Math.hypot(i - nx / 2, j - nz / 2); h = (d * 0.08 + t * 0.2) % 1; l = (Math.sin(d - mu.beat * Math.PI) * 0.5 + 0.5) * 0.55; }
      else { h = (j / nz + beatI * 0.25) % 1; l = (j % 4 === beatI % 4) ? 0.6 : 0.08; }
      if (party) h = (h + t * 0.5) % 1;
      tiles.setColorAt(i * nz + j, col.setHSL(h, 1, Math.max(0.03, l)));
    }
    tiles.instanceColor.needsUpdate = true;
    // beams
    for (const b of beams) {
      const s = b.s;
      b.pv.rotation.set(Math.sin(t * 0.7 + s) * 0.5, 0, Math.cos(t * 0.5 + s * 1.3) * 0.45 + (s < 4 ? 0 : 0));
      b.pv.rotation.x += s < 4 ? 0.35 : -0.35;
      b.m.material.color.setHSL(((beatI + s) % 6) / 6, 1, 0.55);
      b.m.material.opacity = (brk ? 0.08 : 0.16) + mu.pulse * (drop ? 0.25 : 0.1);
    }
    lasers.visible = drop || party;
    if (lasers.visible) lasers.children.forEach((p) => { const i = p.userData.i; p.rotation.y = Math.sin(t * 1.5 + i * 0.6) * 0.7; p.rotation.z = -0.12 + Math.sin(t * 2 + i) * 0.12; });
    lA.color.setHSL((t * 0.1) % 1, 1, 0.5); lB.color.setHSL((t * 0.1 + 0.5) % 1, 1, 0.5);
    lA.intensity = 30 + mu.pulse * 60; lB.intensity = 30 + mu.pulse * 60;
    if (pressT > 0) { pressT -= dt; btn.position.y = 1.0; } else btn.position.y = 1.05;
    acc += dt;
    if (acc > 0.05) {
      acc = 0;
      const g = ledTex.userData.ctx, w = 768, h = 384;
      g.fillStyle = '#05040c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) { const target = (brk ? 0.2 : 0.35) + mu.pulse * (0.4 + Math.random() * 0.4) * (drop ? 1 : 0.7); bars[i] += (target * (0.6 + 0.4 * Math.sin(i * 0.7 + t * 3)) - bars[i]) * 0.5; const bh = bars[i] * h * 0.85; g.fillStyle = `hsl(${(i * 12 + t * 40) % 360},100%,55%)`; for (let y = 0; y < bh; y += 12) g.fillRect(i * 32 + 4, h - y - 10, 24, 8); }
      g.font = '900 64px Arial'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = '#ff3ec9'; g.shadowBlur = 20;
      g.fillText(drop ? 'DROP!!' : brk ? '...BUILD UP...' : 'AUG VIP', w / 2, 90); g.shadowBlur = 0;
      g.font = 'bold 26px Arial'; g.fillStyle = '#35e7ff'; g.fillText('♪ ' + G.trackName(), w / 2, 130);
      const fb = boothTex.userData.ctx; fb.fillStyle = '#0a0812'; fb.fillRect(0, 0, 512, 128);
      fb.font = '900 70px Arial'; fb.textAlign = 'center'; fb.fillStyle = `hsl(${(t * 60) % 360},100%,60%)`; fb.fillText('AUG', 256, 90);
      for (let i = 0; i < 16; i++) { fb.fillStyle = `hsl(${i * 22},100%,55%)`; const hh = bars[i] * 100; fb.fillRect(i * 32 + 4, 128 - hh, 24, hh); }
      ledTex.needsUpdate = true; boothTex.needsUpdate = true;
    }
  });
}

// ---------------------------------------------------------------- Trophies + achievement board
export function buildTrophies(scene, W, G, env) {
  const gold = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 1.5 });
  const plat = new THREE.MeshStandardMaterial({ color: '#e8edf5', metalness: 1, roughness: 0.12, envMap: env, envMapIntensity: 1.5 });
  const list = [
    { name: 'AUG Founders Cup', desc: 'Awarded to Austin for launching Austin\'s Universe of Games. Legend says it was forged from the first pixel.', make: (g) => { const pts = []; for (let i = 0; i <= 10; i++) { const y = i / 10; pts.push(new THREE.Vector2(0.12 + Math.pow(y, 2) * 0.32, y * 0.6)); } const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), gold); cup.position.y = 0.35; g.add(cup); mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.25, 12), gold, 0, 0.22, 0, g); mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 24), gold, 0, 0.05, 0, g); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 20, Math.PI), gold); h.position.set(0.42 * s, 0.7, 0); h.rotation.z = -Math.PI / 2 * s; g.add(h); } } },
    { name: '1,000,000 Players', desc: 'One million players joined the AUG universe. That\'s a lot of high fives.', make: (g) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.16 : 0.36, a = i / 10 * Math.PI * 2 + Math.PI / 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const st = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), plat); st.position.y = 0.6; g.add(st); mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), plat, 0, 0.2, 0, g); mesh(new THREE.BoxGeometry(0.4, 0.1, 0.3), plat, 0, 0.05, 0, g); g.userData.spin = st; } },
    { name: 'Golden Controller', desc: 'For the first player to beat every AUG game in one weekend. Snacks were involved.', make: (g) => { const c = new THREE.Group(); c.position.y = 0.45; g.add(c); box(0.5, 0.12, 0.25, gold, 0, 0, 0, c); for (const s of [-1, 1]) { const h = mesh(new THREE.CapsuleGeometry(0.1, 0.15, 4, 10), gold, s * 0.24, -0.08, 0, c); h.rotation.z = s * 0.5; } mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), glow('#ff3ec9', 2), 0.12, 0.08, 0, c); mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), glow('#35e7ff', 2), 0.2, 0.08, 0, c); box(0.12, 0.04, 0.04, std('#222'), -0.14, 0.08, 0, c); box(0.04, 0.04, 0.12, std('#222'), -0.14, 0.08, 0, c); mesh(new THREE.BoxGeometry(0.35, 0.2, 0.25), std('#222'), 0, 0.1, 0, g); g.userData.spin = c; } },
    { name: 'Speedrun Legend', desc: 'Fastest AUG lounge lap ever: 4.2 seconds. Witnesses say they "just blinked".', make: (g) => { const w = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 32), gold, 0, 0.6, 0, g); w.rotation.x = Math.PI / 2; mesh(new THREE.CircleGeometry(0.23, 32), std('#fff'), 0, 0.6, 0.045, g); box(0.02, 0.18, 0.01, std('#111'), 0, 0.66, 0.05, g); const hand = box(0.015, 0.14, 0.01, std('#e11d48'), 0, 0.6, 0.055, g); hand.geometry.translate(0, 0.07, 0); g.userData.hand = hand; mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8), gold, 0, 0.92, 0, g); mesh(new THREE.BoxGeometry(0.3, 0.3, 0.2), std('#222'), 0, 0.15, 0, g); } },
    { name: 'Best Hangout Spot 2026', desc: 'Voted by every bot in this room. The vote was rigged. By the bots. Who love it here.', make: (g) => { mesh(new THREE.SphereGeometry(0.22, 24, 16), glow('#2b7bff', 1.5), 0, 0.65, 0, g); const r = mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 40), gold, 0, 0.65, 0, g); r.rotation.set(1.2, 0, -0.4); g.userData.spin = r; mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.4, 12), gold, 0, 0.25, 0, g); mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 24), gold, 0, 0.04, 0, g); } },
  ];
  const items = [];
  list.forEach((tr, i) => {
    const x = -8 + i * 4, z = -19.8;
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.1, 32), std('#f2f0f7', { roughness: 0.2, metalness: 0.2, envMap: env }), 0, 0.55, 0, g);
    const r = mesh(new THREE.TorusGeometry(0.56, 0.03, 8, 40), glow('#ffd25c', 2.4), 0, 1.08, 0, g); r.rotation.x = Math.PI / 2;
    const t = new THREE.Group(); t.position.y = 1.12; g.add(t); tr.make(t);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.15, 1.0), new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.1, roughness: 0, envMap: env, depthWrite: false })); cover.position.y = 1.68; g.add(cover);
    const lbl = textSprite(tr.name, { size: 34, height: 0.2, color: '#ffd25c' }); lbl.position.set(0, 2.5, 0); g.add(lbl);
    addBox(W, x, z, 1.3, 1.3);
    W.interact.push({ x, z: z + 1.2, r: 1.4, label: `Inspect: ${tr.name}`, fn: () => G.trophyCard(tr) });
    W.pois.push({ type: 'look', x, z: z + 1.6, face: Math.PI });
    items.push(t);
  });
  const spot = new THREE.SpotLight('#fff3d6', 80, 14, 0.7, 0.5, 1.2); spot.position.set(0, 11, -14); spot.target.position.set(0, 0, -20); scene.add(spot, spot.target);
  // Live achievement board
  const tex = canvasTex(640, 512, () => {});
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.36), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.4, 1.4, 1.4) }));
  board.position.set(12.8, 2.3, -21.9); scene.add(board);
  box(4.4, 3.56, 0.08, glow('#ffd25c', 1.6), 12.8, 2.3, -21.96, scene);
  W.drawBoard = (achList, unlocked) => {
    const g = tex.userData.ctx;
    g.fillStyle = '#090814'; g.fillRect(0, 0, 640, 512);
    g.font = '900 34px Arial'; g.fillStyle = '#ffd25c'; g.textAlign = 'center'; g.fillText('🏆 YOUR VIP ACHIEVEMENTS', 320, 50);
    g.font = 'bold 20px Arial'; g.textAlign = 'left';
    achList.forEach((a, i) => {
      const y = 92 + i * 33, on = unlocked.has(a.id);
      g.fillStyle = on ? '#7dff6a' : '#3a3550'; g.fillText(on ? '✔' : '◻', 30, y);
      g.fillStyle = on ? '#ffffff' : '#6b6585'; g.fillText(a.name, 62, y);
      g.fillStyle = on ? '#8fd0ff' : '#4a4560'; g.font = '16px Arial'; g.fillText(on ? a.desc : '???', 300, y); g.font = 'bold 20px Arial';
    });
    tex.needsUpdate = true;
  };
  W.updaters.push((dt, t) => {
    for (const it of items) { if (it.userData.spin) it.userData.spin.rotation.y += dt; else it.rotation.y += dt * 0.4; if (it.userData.hand) it.userData.hand.rotation.z = -t * 4; }
  });
}

// ---------------------------------------------------------------- Style studio
export function buildStudio(scene, W, G, env) {
  const px = -24, pz = 15.5;
  mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.22, 48), std('#f3eefc', { roughness: 0.2, metalness: 0.3 }), px, 0.11, pz, scene);
  const r = mesh(new THREE.TorusGeometry(1.45, 0.04, 8, 64), glow('#ff3ec9', 2.6), px, 0.22, pz, scene); r.rotation.x = Math.PI / 2;
  const scan = mesh(new THREE.TorusGeometry(1.2, 0.02, 8, 64), glow('#35e7ff', 2.4, { transparent: true, opacity: 0.7 }), px, 0.3, pz, scene); scan.rotation.x = Math.PI / 2;
  // Mirror
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5), new THREE.MeshStandardMaterial({ color: '#8e95a8', metalness: 1, roughness: 0.06, envMap: env, envMapIntensity: 0.4 }));
  mirror.position.set(-31.88, 2.8, pz); mirror.rotation.y = Math.PI / 2; scene.add(mirror);
  const frame = glow('#ffd25c', 2.2);
  box(0.06, 5.2, 0.1, frame, -31.85, 2.8, pz - 1.85, scene); box(0.06, 5.2, 0.1, frame, -31.85, 2.8, pz + 1.85, scene);
  box(0.06, 0.1, 3.8, frame, -31.85, 5.35, pz, scene); box(0.06, 0.1, 3.8, frame, -31.85, 0.25, pz, scene);
  // Racks with hanging outfits
  const rack = (x, z, colors) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    const chrome = std('#ccd', { metalness: 1, roughness: 0.2 });
    for (const s of [-1, 1]) box(0.05, 1.9, 0.05, chrome, s * 1.4, 0.95, 0, g);
    box(2.9, 0.05, 0.05, chrome, 0, 1.9, 0, g);
    colors.forEach((c, i) => { const xx = -1.2 + i * (2.4 / (colors.length - 1)); box(0.06, 0.15, 0.06, chrome, xx, 1.8, 0, g); const j = box(0.08, 0.85, 0.55, std(c, { roughness: c === '#e7b53c' ? 0.3 : 0.7, metalness: c === '#e7b53c' ? 0.8 : 0 }), xx, 1.3, 0, g); j.rotation.y = 0.05 * i; });
    addBox(W, x, z, 3, 0.6);
  };
  rack(-27, 21, ['#14141f', '#f3f1ea', '#e7b53c', '#6d1a4f', '#1e3a8a', '#14141f']);
  rack(-20, 21, ['#ff3ec9', '#35e7ff', '#eef1f6', '#7dff6a', '#b91c1c', '#ff7a00']);
  // Hat wall
  const hw = new THREE.Group(); hw.position.set(-31.75, 0, 11); hw.rotation.y = Math.PI / 2; scene.add(hw);
  for (let k = 0; k < 2; k++) box(2.6, 0.05, 0.35, std('#fff', { roughness: 0.3 }), 0, 1.6 + k * 0.8, 0.17, hw);
  const gold = std('#ffcf4a', { metalness: 1, roughness: 0.25 });
  mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.12, 10, 1, true), gold, -0.8, 1.7, 0.2, hw);
  mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 16), std('#111'), 0, 1.8, 0.2, hw); mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 16), std('#111'), 0, 1.65, 0.2, hw);
  mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 24), glow('#ffe48a', 3), 0.8, 1.75, 0.2, hw).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const sh = mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), std('#050507', { metalness: 0.9, roughness: 0.1 }), -0.8 + i * 0.8, 2.45, 0.2, hw); }
  const sign = neonSign('STYLE STUDIO', { color: '#ff3ec9', font: '900 140px Arial', w: 1400, h: 300, width: 8, sub: 'EVERY ITEM FREE · LOOK LIKE A LEGEND', subColor: '#ffd25c' });
  sign.position.set(-24, 5.8, 21.9); sign.rotation.y = Math.PI; scene.add(sign);
  const studioLight = new THREE.PointLight('#ffd6f5', 30, 12, 1.5); studioLight.position.set(-24, 5, 15); scene.add(studioLight);
  W.interact.push({ x: px, z: pz, r: 2.0, label: 'Customize your VIP avatar (all free!)', fn: () => G.openStudio() });
  W.special = W.special || {}; W.special.studio = { x: px, z: pz };
  W.pois.push({ type: 'look', x: -29.5, z: pz + rand(-1, 1), face: -Math.PI / 2, pose: 'wave' });
  plant(scene, W, -31, 20.8, 1.2); plant(scene, W, -17, 20.8, 1.0);
  W.updaters.push((dt, t) => { scan.position.y = 0.3 + (Math.sin(t * 1.5) * 0.5 + 0.5) * 1.9; scan.material.opacity = 0.4 + Math.sin(t * 3) * 0.3; });
  W.zones.push({ id: 'studio', name: 'Style Studio', minX: -32, maxX: -16, minZ: 9, maxZ: 22, color: '#ff3ec9' });
}

// ---------------------------------------------------------------- Balcony props
export function buildBalconyProps(scene, W, G) {
  // Telescope
  const tg = new THREE.Group(); tg.position.set(10, 0, 28.6); scene.add(tg); W.telescope = tg;
  const brass = std('#c9a24a', { metalness: 1, roughness: 0.25 });
  for (let i = 0; i < 3; i++) { const l = box(0.04, 1.3, 0.04, brass, Math.cos(i * 2.1) * 0.25, 0.6, Math.sin(i * 2.1) * 0.25, tg); l.rotation.set(Math.sin(i * 2.1) * 0.35, 0, -Math.cos(i * 2.1) * 0.35); }
  const tube = mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.3, 16), std('#1e3a8a', { metalness: 0.6, roughness: 0.3 }), 0, 1.35, 0, tg); tube.rotation.set(-1.1, 0.5, 0);
  mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 16), brass, 0, 0, 0, tube).position.y = 0.65;
  W.interact.push({ x: 10, z: 28.6, r: 1.4, label: 'Look through the telescope', fn: () => G.telescope() });
  // Loungers
  for (const x of [-9, -6, -3.2]) {
    const g = new THREE.Group(); g.position.set(x, 0, 26.5); scene.add(g);
    box(0.9, 0.3, 2.0, std('#f4f1f8', { roughness: 0.4 }), 0, 0.25, 0, g);
    const back = box(0.9, 0.08, 0.9, std('#35e7ff', { roughness: 0.6 }), 0, 0.6, 0.85, g); back.rotation.x = 0.7;
    box(0.86, 0.08, 1.3, std('#35e7ff', { roughness: 0.6 }), 0, 0.44, -0.3, g);
    addBox(W, x, 26.5, 0.9, 2.0);
  }
  for (const x of [-12, 0, 12]) plant(scene, W, x, 23.2, 0.9);
  for (let i = 0; i < 6; i++) W.pois.push({ type: 'look', x: -11 + i * 4, z: 29.2, face: 0 });
  // Mini DJ speaker so music carries outside
  const sign = neonSign('★ BEST VIEW IN THE UNIVERSE ★', { color: '#ffd25c', font: 'bold 80px Arial', w: 1600, h: 160, width: 8 });
  sign.position.set(0, 9.4, 21.85); sign.rotation.y = 0; scene.add(sign);
}

export function buildMisc(scene, W) {
  plant(scene, W, 13.2, -21, 1.1); plant(scene, W, 31, -11.5, 1); plant(scene, W, 31, 21, 1.2); plant(scene, W, -13, 21, 1); plant(scene, W, 13, 21, 1);
  plant(scene, W, -10.8, -21, 1.0);
  // Ping-pong side table + extra chairs
  for (const [x, z] of [[-2.5, 18.5], [2.5, 18.5]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    mesh(new THREE.SphereGeometry(0.75, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(x < 0 ? '#ff3ec9' : '#35e7ff', { roughness: 0.8 }), 0, 0.05, 0, g).scale.y = 0.6;
    addBox(W, x, z, 1.3, 1.3);
  }
}
