// Procedural 3D models for avatars and weapons, built from primitives.
import * as THREE from '../lib/three.module.min.js';
import { SKINS } from './data.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.6, metalness: opts.metal ?? 0.05, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1, transparent: !!opts.opacity, opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide, flatShading: !!opts.flat });
    matCache.set(key, m);
  }
  return m;
}

const geoCache = new Map();
function geo(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
const boxG = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const sphG = (r, ws = 16, hs = 12) => geo(`s${r},${ws}`, () => new THREE.SphereGeometry(r, ws, hs));
const cylG = (rt, rb, h, s = 14) => geo(`c${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const capG = (r, l) => geo(`p${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 4, 12));
const coneG = (r, h, s = 14) => geo(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
const torG = (r, t, s = 20) => geo(`t${r},${t}`, () => new THREE.TorusGeometry(r, t, 8, s));

function add(parent, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return c.getHex();
}

const SKIN = 0xf1c27d;
const DARK = 0x1b1c22;
const WHITE = 0xffffff;
const GOLD = 0xffc83d;

// ---------------------------------------------------------------- Avatars
// Model faces -Z, feet at y=0, ~1.85m tall.
export function buildAvatar(av, accessory = null) {
  const root = new THREE.Group();
  const body = new THREE.Group(); // everything that tilts on death
  root.add(body);
  const c = av.color;
  const k = av.kind;
  const glow = av.glow;

  // Default material palette
  let torsoM = mat(c), limbM = mat(shade(c, 0.85)), legM = mat(shade(c, 0.7)), headM = mat(c), handM = mat(shade(c, 0.9));
  let headStyle = 'visor';
  if (k === 'neon') { torsoM = limbM = legM = headM = handM = mat(c, { rough: 0.35, metal: 0.4 }); }
  if (k === 'spy') { torsoM = limbM = legM = mat(c, { rough: 0.5 }); headM = handM = mat(SKIN); headStyle = 'face'; }
  if (k === 'ninja') { torsoM = limbM = legM = headM = handM = mat(c, { rough: 0.8 }); headStyle = 'ninja'; }
  if (k === 'warrior') { torsoM = mat(c, { rough: 0.9 }); limbM = handM = headM = mat(0xe0a878); legM = mat(0x4a2c18); headStyle = 'face'; }
  if (k === 'knight') { torsoM = limbM = legM = headM = handM = mat(c, { rough: 0.25, metal: 0.85 }); headStyle = 'knight'; }
  if (k === 'king') { torsoM = limbM = mat(c); legM = mat(0x2a1450); headM = handM = mat(SKIN); headStyle = 'face'; }
  if (k === 'queen') { torsoM = limbM = mat(c); legM = mat(shade(c, 0.6)); headM = handM = mat(0xf5d0a9); headStyle = 'face'; }
  if (k === 'chef') { torsoM = limbM = mat(c, { rough: 0.9 }); legM = mat(0x24242a); headM = handM = mat(SKIN); headStyle = 'face'; }
  if (k === 'robot') { torsoM = limbM = legM = handM = mat(c, { rough: 0.3, metal: 0.8 }); headM = mat(0x6b7686, { rough: 0.3, metal: 0.8 }); headStyle = 'robot'; }
  if (k === 'pirate') { torsoM = mat(0xf2ece0); limbM = mat(0xf2ece0); legM = mat(0x23232b); headM = handM = mat(0xd9a066); headStyle = 'face'; }
  if (k === 'astronaut') { torsoM = limbM = legM = handM = mat(c, { rough: 0.7 }); headM = mat(c); headStyle = 'astronaut'; }
  if (k === 'skeleton') { torsoM = limbM = legM = mat(c, { rough: 0.9 }); headM = handM = mat(0xf4f1e6, { rough: 0.8 }); headStyle = 'skull'; }
  if (k === 'superhero') { torsoM = limbM = mat(c, { rough: 0.4 }); legM = mat(shade(c, 0.85)); headM = handM = mat(SKIN); headStyle = 'hero'; }
  if (k === 'banana') { torsoM = mat(c, { rough: 0.5 }); limbM = legM = handM = mat(0x5a3a12); headM = torsoM; headStyle = 'banana'; }

  // Legs (pivot at hip)
  const legL = new THREE.Group(); legL.position.set(-0.14, 0.88, 0); body.add(legL);
  const legR = new THREE.Group(); legR.position.set(0.14, 0.88, 0); body.add(legR);
  for (const leg of [legL, legR]) {
    add(leg, capG(0.105, 0.6), legM, 0, -0.42, 0);
    const bootM = k === 'superhero' ? mat(0xd62828) : k === 'astronaut' ? mat(0x9aa0aa) : k === 'robot' ? mat(0x3d4552, { metal: 0.7, rough: 0.3 }) : k === 'king' || k === 'pirate' || k === 'warrior' ? mat(0x2a1a10) : mat(shade(legM.color.getHex(), 0.6));
    add(leg, boxG(0.2, 0.12, 0.3), bootM, 0, -0.82, -0.04);
  }

  // Torso
  const torso = new THREE.Group(); torso.position.y = 0.88; body.add(torso);
  if (k === 'robot') add(torso, boxG(0.56, 0.62, 0.36), torsoM, 0, 0.32, 0);
  else if (k === 'astronaut') add(torso, capG(0.3, 0.3), torsoM, 0, 0.32, 0);
  else if (k === 'banana') {
    const b = add(torso, capG(0.3, 1.0), torsoM, 0, 0.42, 0, 0.18, 0, 0);
    b.scale.set(1, 1, 0.9);
    add(torso, cylG(0.06, 0.09, 0.2), mat(0x5a3a12), 0, 1.15, 0.12, 0.35, 0, 0);
    add(torso, sphG(0.08), mat(0x3a2408), 0, -0.13, -0.07);
  } else add(torso, capG(0.27, 0.32), torsoM, 0, 0.33, 0);

  // Arms (pivot at shoulder)
  const armL = new THREE.Group(); armL.position.set(-0.36, 1.43, 0); body.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.36, 1.43, 0); body.add(armR);
  for (const arm of [armL, armR]) {
    add(arm, capG(0.085, 0.42), limbM, 0, -0.27, 0);
    add(arm, sphG(0.1, 10, 8), handM, 0, -0.56, 0);
  }
  const weaponMount = new THREE.Group(); weaponMount.position.set(0, -0.58, -0.02); armR.add(weaponMount);

  // Head
  const head = new THREE.Group(); head.position.y = 1.66; body.add(head);
  buildHead(head, headStyle, headM, av);

  // Outfit details
  const t = torso;
  switch (k) {
    case 'basic':
      add(t, boxG(0.3, 0.05, 0.05), mat(shade(c, 0.6)), 0, 0.02, -0.25); // belt
      break;
    case 'neon': {
      const g = mat(glow, { emissive: glow, ei: 1.6 });
      add(t, boxG(0.06, 0.62, 0.02), g, 0, 0.33, -0.275);
      add(t, boxG(0.56, 0.05, 0.02), g, 0, 0.48, -0.26);
      add(t, torG(0.28, 0.025), g, 0, 0.05, 0, Math.PI / 2, 0, 0);
      for (const leg of [legL, legR]) add(leg, boxG(0.03, 0.6, 0.03), g, 0, -0.42, -0.105);
      for (const arm of [armL, armR]) add(arm, boxG(0.03, 0.4, 0.03), g, 0, -0.27, -0.085);
      break;
    }
    case 'spy':
      add(t, coneG(0.12, 0.38, 3), mat(WHITE), 0, 0.42, -0.24, Math.PI, 0, 0);
      add(t, boxG(0.05, 0.28, 0.02), mat(0xc0182c), 0, 0.4, -0.29);
      break;
    case 'ninja': {
      const red = mat(0xd62828);
      add(t, boxG(0.6, 0.06, 0.6), red, 0, 0.05, 0).scale.set(0.9, 1, 0.9);
      add(t, boxG(0.05, 0.7, 0.05), mat(0x5a3a12), 0.1, 0.4, 0.27, 0, 0, 0.7); // sword on back
      break;
    }
    case 'warrior': {
      add(t, boxG(0.58, 0.1, 0.5), mat(0x3a2410), 0, 0.02, 0);
      const shield = add(t, cylG(0.32, 0.32, 0.06, 18), mat(0x8a1c1c), 0, 0.35, 0.3, Math.PI / 2, 0, 0);
      add(shield, cylG(0.08, 0.08, 0.08, 10), mat(GOLD, { metal: 0.8, rough: 0.3 }), 0, 0.03, 0);
      add(t, boxG(0.1, 0.7, 0.02), mat(0x5a3a12), -0.05, 0.35, -0.26, 0, 0, 0.8);
      break;
    }
    case 'knight':
      add(t, boxG(0.3, 0.36, 0.02), mat(0xc0182c), 0, 0.35, -0.29);
      add(t, boxG(0.08, 0.2, 0.025), mat(WHITE), 0, 0.37, -0.3);
      add(t, boxG(0.2, 0.08, 0.025), mat(WHITE), 0, 0.4, -0.3);
      for (const arm of [armL, armR]) add(arm, sphG(0.15, 10, 8), torsoM, 0, -0.02, 0);
      break;
    case 'king': {
      add(t, coneG(0.42, 0.75, 16), mat(c), 0, -0.05, 0);
      add(t, torG(0.24, 0.07), mat(WHITE, { rough: 1 }), 0, 0.6, 0, Math.PI / 2, 0, 0);
      const cape = add(t, boxG(0.6, 1.2, 0.04), mat(0xb3121f), 0, 0.05, 0.28, -0.08, 0, 0);
      cape.name = 'cape';
      break;
    }
    case 'queen':
      add(t, coneG(0.46, 0.9, 18), mat(c), 0, -0.12, 0);
      add(t, torG(0.2, 0.03), mat(GOLD, { metal: 0.9, rough: 0.2 }), 0, 0.58, 0, Math.PI / 2, 0, 0);
      break;
    case 'chef':
      for (let i = 0; i < 3; i++) for (const x of [-0.08, 0.08]) add(t, sphG(0.025, 8, 6), mat(DARK), x, 0.5 - i * 0.14, -0.27);
      add(t, torG(0.16, 0.05), mat(0xd62828), 0, 0.6, 0, Math.PI / 2, 0, 0);
      add(t, boxG(0.46, 0.4, 0.02), mat(0xeeeeee), 0, 0.05, -0.28);
      break;
    case 'robot': {
      add(t, boxG(0.3, 0.2, 0.02), mat(0x111111), 0, 0.42, -0.19);
      const lights = [0xff3b3b, 0x3bff6b, 0x3bb4ff];
      lights.forEach((col, i) => add(t, boxG(0.05, 0.05, 0.02), mat(col, { emissive: col }), -0.08 + i * 0.08, 0.42, -0.2));
      add(t, boxG(0.4, 0.06, 0.38), mat(0x3d4552, { metal: 0.7, rough: 0.3 }), 0, 0.02, 0);
      break;
    }
    case 'pirate':
      for (let i = 0; i < 4; i++) add(t, torG(0.27, 0.035), mat(0xc0182c), 0, 0.12 + i * 0.13, 0, Math.PI / 2, 0, 0);
      add(t, boxG(0.6, 0.08, 0.6), mat(0x2a1a10), 0, 0.02, 0).scale.set(0.9, 1, 0.9);
      add(t, boxG(0.1, 0.07, 0.03), mat(GOLD, { metal: 0.9, rough: 0.3 }), 0, 0.02, -0.28);
      break;
    case 'astronaut':
      add(t, boxG(0.42, 0.5, 0.22), mat(0xd8d8de), 0, 0.35, 0.32);
      add(t, boxG(0.14, 0.12, 0.02), mat(0x2f6cf0), -0.1, 0.48, -0.3);
      add(t, boxG(0.1, 0.1, 0.02), mat(0xff6a00), 0.12, 0.45, -0.3);
      for (const arm of [armL, armR]) add(arm, torG(0.09, 0.025), mat(0xff6a00), 0, -0.45, 0, Math.PI / 2, 0, 0);
      break;
    case 'skeleton': {
      const bone = mat(0xf4f1e6, { rough: 0.8 });
      add(t, boxG(0.05, 0.55, 0.02), bone, 0, 0.33, -0.275);
      for (let i = 0; i < 4; i++) add(t, boxG(0.42 - i * 0.04, 0.035, 0.02), bone, 0, 0.55 - i * 0.1, -0.27);
      add(t, boxG(0.3, 0.08, 0.02), bone, 0, 0.06, -0.27);
      for (const leg of [legL, legR]) add(leg, boxG(0.05, 0.6, 0.02), bone, 0, -0.42, -0.105);
      for (const arm of [armL, armR]) add(arm, boxG(0.04, 0.42, 0.02), bone, 0, -0.27, -0.085);
      break;
    }
    case 'superhero': {
      const cape = add(t, boxG(0.6, 1.25, 0.03), mat(0xd62828, { side: THREE.DoubleSide }), 0, 0.0, 0.3, -0.12, 0, 0);
      cape.name = 'cape';
      add(t, cylG(0.13, 0.13, 0.02, 5), mat(0xffd21f), 0, 0.42, -0.27, Math.PI / 2, 0, 0);
      add(t, boxG(0.56, 0.08, 0.5), mat(0xffd21f), 0, 0.02, 0).scale.set(1, 1, 1);
      break;
    }
    case 'banana':
      break;
  }

  root.userData.parts = { body, legL, legR, armL, armR, torso, head, weaponMount };
  if (accessory) addAccessory(root.userData.parts, accessory);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return root;
}

// ---------------------------------------------------------------- Christmas merch (worn over any avatar)
let caneTex = null;
function caneMat() {
  if (!caneTex) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#e3172f';
    for (let i = -64; i < 128; i += 21) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 10, 0); g.lineTo(i + 10 + 64, 64); g.lineTo(i + 64, 64); g.fill(); }
    caneTex = new THREE.CanvasTexture(c);
    caneTex.colorSpace = THREE.SRGBColorSpace;
    caneTex.wrapS = caneTex.wrapT = THREE.RepeatWrapping;
    caneTex.repeat.set(2, 3);
  }
  return new THREE.MeshStandardMaterial({ map: caneTex, roughness: 0.35, metalness: 0.05 });
}
const FUR = () => mat(0xffffff, { rough: 1 });

function santaHat(head, color) {
  const g = new THREE.Group(); g.position.set(0, 0.11, 0.01); g.rotation.x = 0.28; head.add(g);
  add(g, torG(0.2, 0.06, 24), FUR(), 0, 0.02, 0, Math.PI / 2, 0, 0);
  add(g, coneG(0.19, 0.3, 20), mat(color, { rough: 0.85 }), 0, 0.19, 0);
  const tip = new THREE.Group(); tip.position.set(0, 0.31, 0); tip.rotation.x = 0.95; g.add(tip); // floppy tip falls back
  add(tip, coneG(0.075, 0.2, 14), mat(color, { rough: 0.85 }), 0, 0.07, 0);
  add(tip, sphG(0.065, 12, 10), FUR(), 0, 0.18, 0);
}
function reindeerHeadband(head) {
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.02, 8, 28, Math.PI), mat(0x7a1a1f, { rough: 0.6 }));
  band.position.set(0, 0.0, 0.01); head.add(band);
  const antlerM = mat(0x7a4b26, { rough: 0.9 });
  for (const sx of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(sx * 0.13, 0.16, 0.01); a.rotation.z = -sx * 0.35; head.add(a);
    add(a, cylG(0.018, 0.026, 0.3, 8), antlerM, 0, 0.14, 0);
    add(a, cylG(0.013, 0.018, 0.13, 8), antlerM, sx * 0.05, 0.12, 0, 0, 0, -sx * 1.0);
    add(a, cylG(0.012, 0.016, 0.12, 8), antlerM, -sx * 0.045, 0.22, 0, 0, 0, sx * 0.9);
    add(a, cylG(0.011, 0.014, 0.1, 8), antlerM, sx * 0.04, 0.27, 0, 0, 0, -sx * 0.8);
    add(head, sphG(0.03, 10, 8), mat(GOLD, { metal: 0.8, rough: 0.25 }), sx * 0.2, 0.06, -0.02); // jingle bells
  }
  // little holly on the band
  add(head, sphG(0.024, 8, 6), mat(0xe3172f), 0.05, 0.215, -0.02);
  add(head, sphG(0.024, 8, 6), mat(0xe3172f), 0.08, 0.205, -0.02);
  add(head, boxG(0.07, 0.01, 0.035), mat(0x169c45), 0.02, 0.22, -0.01, 0, 0, 0.4);
}
function candyCane(parent, x, z, rz, flip) {
  const cm = caneMat();
  const g = new THREE.Group(); g.position.set(x, 0.4, z); g.rotation.z = rz; parent.add(g);
  if (flip) g.scale.x = -1;
  add(g, cylG(0.042, 0.042, 0.78, 14), cm, 0, 0, 0);
  add(g, new THREE.TorusGeometry(0.1, 0.042, 10, 18, Math.PI), cm, 0.1, 0.39, 0);
  add(g, cylG(0.042, 0.042, 0.1, 14), cm, 0.2, 0.34, 0);
  add(g, sphG(0.042, 12, 8), cm, 0.2, 0.29, 0);
  add(g, sphG(0.042, 12, 8), cm, 0, -0.39, 0);
}
function caneShades(head) {
  const cm = caneMat(), lens = mat(0x0b0d14, { rough: 0.08, metal: 0.6 });
  for (const sx of [-1, 1]) {
    add(head, boxG(0.13, 0.09, 0.022), cm, sx * 0.085, 0.035, -0.235);
    add(head, boxG(0.106, 0.066, 0.01), lens, sx * 0.085, 0.035, -0.248);
    add(head, boxG(0.03, 0.03, 0.03), cm, sx * 0.158, 0.05, -0.225);
    add(head, boxG(0.018, 0.022, 0.22), cm, sx * 0.176, 0.05, -0.12);
  }
  add(head, boxG(0.05, 0.022, 0.02), cm, 0, 0.055, -0.238);
}
function santaSuit(p) {
  const red = mat(0xd4141f, { rough: 0.85 }), black = mat(0x111114, { rough: 0.4, metal: 0.2 });
  const hide = g => { for (const c of g.children) if (c.isMesh) c.visible = false; };
  hide(p.torso); hide(p.legL); hide(p.legR);
  const t = p.torso;
  add(t, capG(0.28, 0.34), red, 0, 0.33, 0);
  add(t, torG(0.27, 0.065), FUR(), 0, 0.03, 0, Math.PI / 2, 0, 0);
  add(t, torG(0.17, 0.055), FUR(), 0, 0.63, 0, Math.PI / 2, 0, 0);
  add(t, boxG(0.11, 0.5, 0.05), FUR(), 0, 0.34, -0.26);
  add(t, torG(0.282, 0.05), black, 0, 0.17, 0, Math.PI / 2, 0, 0);
  add(t, boxG(0.15, 0.11, 0.035), mat(GOLD, { metal: 0.85, rough: 0.25 }), 0, 0.17, -0.325);
  add(t, boxG(0.09, 0.055, 0.04), black, 0, 0.17, -0.33);
  for (const arm of [p.armL, p.armR]) {
    for (const c of arm.children) if (c.isMesh && c.geometry.type === 'CapsuleGeometry') c.visible = false;
    add(arm, capG(0.098, 0.42), red, 0, -0.27, 0);
    add(arm, torG(0.09, 0.04), FUR(), 0, -0.47, 0, Math.PI / 2, 0, 0);
  }
  for (const leg of [p.legL, p.legR]) {
    add(leg, capG(0.115, 0.56), red, 0, -0.38, 0);
    add(leg, boxG(0.23, 0.22, 0.34), black, 0, -0.8, -0.04);
    add(leg, torG(0.125, 0.04), FUR(), 0, -0.68, 0, Math.PI / 2, 0, 0);
  }
  santaHat(p.head, 0xd4141f);
}
function cookieCostume(p) {
  const g = new THREE.Group(); g.position.set(0, 0.2, 0); p.torso.add(g);
  const dough = mat(0xc98a45, { rough: 0.95 });
  add(g, cylG(0.46, 0.46, 0.17, 32), dough, 0, 0, 0, Math.PI / 2, 0, 0);
  add(g, torG(0.45, 0.05, 32), mat(0xa8692e, { rough: 0.95 }), 0, 0, 0);
  const chip = mat(0x3b2212, { rough: 0.6 });
  const spots = [[-0.22, 0.18], [0.05, 0.27], [0.24, 0.12], [-0.08, 0.02], [0.18, -0.15], [-0.25, -0.12], [0.02, -0.28], [0.3, -0.05], [-0.12, -0.32], [-0.33, 0.05], [0.12, 0.1]];
  for (const [x, y] of spots) for (const z of [-0.088, 0.088]) add(g, sphG(0.042, 8, 6), chip, x, y, z).scale.set(1, 0.85, 0.55);
  p.armL.position.x = -0.5; p.armR.position.x = 0.5; // arms poke out of the sides
}
export function addAccessory(p, id) {
  switch (id) {
    case 'hat_red': santaHat(p.head, 0xd4141f); break;
    case 'hat_green': santaHat(p.head, 0x169c45); break;
    case 'hat_pink': santaHat(p.head, 0xff6fb5); break;
    case 'reindeer': reindeerHeadband(p.head); break;
    case 'canepack': candyCane(p.torso, -0.02, 0.33, -0.55, false); candyCane(p.torso, 0.02, 0.37, 0.55, true); break;
    case 'caneshades': caneShades(p.head); break;
    case 'santasuit': santaSuit(p); break;
    case 'cookie': cookieCostume(p); break;
  }
}

function eyes(head, z = -0.2, y = 0.02, spread = 0.08, r = 0.045) {
  add(head, sphG(r, 10, 8), mat(WHITE), -spread, y, z);
  add(head, sphG(r, 10, 8), mat(WHITE), spread, y, z);
  add(head, sphG(r * 0.55, 8, 6), mat(0x111111), -spread, y, z - r * 0.6);
  add(head, sphG(r * 0.55, 8, 6), mat(0x111111), spread, y, z - r * 0.6);
}

function buildHead(head, style, headM, av) {
  const k = av.kind;
  switch (style) {
    case 'visor': {
      add(head, sphG(0.22), headM);
      const visorCol = k === 'neon' ? av.glow : 0x9fe6ff;
      const v = add(head, capG(0.07, 0.18), mat(visorCol, { emissive: k === 'neon' ? visorCol : 0x113344, ei: k === 'neon' ? 1.4 : 0.6, rough: 0.15, metal: 0.4 }), 0, 0.02, -0.17, 0, 0, Math.PI / 2);
      v.scale.set(1, 1, 0.7);
      break;
    }
    case 'face':
      add(head, sphG(0.2), headM);
      eyes(head, -0.17, 0.03, 0.07, 0.035);
      add(head, boxG(0.08, 0.02, 0.02), mat(0x8a3a2a), 0, -0.08, -0.19);
      if (k === 'spy') {
        add(head, cylG(0.24, 0.24, 0.03, 18), mat(0x2a2a30), 0, 0.12, 0);
        add(head, cylG(0.15, 0.17, 0.16, 18), mat(0x2a2a30), 0, 0.2, 0);
        add(head, torG(0.16, 0.02), mat(0x111111), 0, 0.14, 0, Math.PI / 2, 0, 0);
        add(head, boxG(0.26, 0.06, 0.03), mat(0x050505, { rough: 0.1, metal: 0.6 }), 0, 0.03, -0.2);
      } else if (k === 'warrior') {
        const hm = mat(0x8c8c96, { metal: 0.85, rough: 0.3 });
        const helm = add(head, sphG(0.215, 16, 10), hm, 0, 0.04, 0);
        helm.scale.set(1, 0.85, 1);
        add(head, coneG(0.05, 0.25, 10), mat(0xf4ecd8), -0.22, 0.17, 0, 0, 0, 0.9);
        add(head, coneG(0.05, 0.25, 10), mat(0xf4ecd8), 0.22, 0.17, 0, 0, 0, -0.9);
        add(head, boxG(0.04, 0.14, 0.04), hm, 0, -0.02, -0.2);
        add(head, sphG(0.13, 10, 8), mat(0xb35a1f), 0, -0.14, -0.08).scale.set(1, 0.9, 0.8);
      } else if (k === 'king') {
        const g = mat(GOLD, { metal: 0.9, rough: 0.25 });
        add(head, cylG(0.17, 0.17, 0.1, 14), g, 0, 0.2, 0);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(head, coneG(0.035, 0.1, 6), g, Math.sin(a) * 0.17, 0.3, Math.cos(a) * 0.17); }
        add(head, sphG(0.03, 8, 6), mat(0xff1744, { emissive: 0x550010 }), 0, 0.2, -0.175);
        add(head, sphG(0.14, 10, 8), mat(0xe8e8e8), 0, -0.14, -0.08).scale.set(1, 1.1, 0.7);
      } else if (k === 'queen') {
        add(head, sphG(0.215, 16, 12), mat(0x6b3a1f), 0, 0.03, 0.04).scale.set(1, 1.05, 1);
        add(head, capG(0.1, 0.3), mat(0x6b3a1f), 0, -0.2, 0.12);
        const g = mat(GOLD, { metal: 0.9, rough: 0.2 });
        add(head, torG(0.15, 0.02), g, 0, 0.17, -0.02, Math.PI / 2 - 0.3, 0, 0);
        add(head, coneG(0.04, 0.12, 6), g, 0, 0.25, -0.1);
        add(head, sphG(0.025, 8, 6), mat(0x40c4ff, { emissive: 0x104050 }), 0, 0.22, -0.13);
        add(head, boxG(0.06, 0.02, 0.02), mat(0xd6336c), 0, -0.08, -0.195);
      } else if (k === 'chef') {
        add(head, cylG(0.17, 0.16, 0.22, 16), mat(WHITE, { rough: 1 }), 0, 0.25, 0);
        add(head, sphG(0.2, 14, 10), mat(WHITE, { rough: 1 }), 0, 0.4, 0).scale.set(1.1, 0.7, 1.1);
        add(head, capG(0.025, 0.14), mat(0x3a2410), 0, -0.05, -0.19, 0, 0, Math.PI / 2);
      } else if (k === 'pirate') {
        const hat = mat(0x1a1a1a);
        add(head, cylG(0.3, 0.3, 0.03, 3), hat, 0, 0.14, 0, 0, Math.PI, 0);
        add(head, cylG(0.15, 0.18, 0.14, 14), hat, 0, 0.21, 0);
        add(head, boxG(0.1, 0.06, 0.02), mat(WHITE), 0, 0.22, -0.17);
        add(head, cylG(0.045, 0.045, 0.02, 12), mat(0x111111), 0.07, 0.03, -0.195, Math.PI / 2, 0, 0);
        add(head, boxG(0.4, 0.015, 0.015), mat(0x111111), 0, 0.06, -0.17, 0, 0, -0.3);
        add(head, sphG(0.12, 10, 8), mat(0x2a1a10), 0, -0.13, -0.09).scale.set(1, 1, 0.7);
      }
      break;
    case 'ninja':
      add(head, sphG(0.21), headM);
      add(head, boxG(0.3, 0.07, 0.06), mat(SKIN), 0, 0.03, -0.17);
      eyes(head, -0.2, 0.03, 0.07, 0.03);
      add(head, torG(0.205, 0.03), mat(0xd62828), 0, 0.12, 0, Math.PI / 2, 0, 0);
      add(head, boxG(0.04, 0.25, 0.02), mat(0xd62828), 0.05, 0.02, 0.22, 0.4, 0, 0.3);
      add(head, boxG(0.04, 0.22, 0.02), mat(0xd62828), -0.04, 0.02, 0.22, 0.4, 0, -0.2);
      break;
    case 'knight': {
      const m = headM;
      add(head, cylG(0.2, 0.2, 0.36, 16), m, 0, 0.02, 0);
      add(head, sphG(0.2, 16, 8), m, 0, 0.2, 0).scale.set(1, 0.5, 1);
      add(head, boxG(0.26, 0.03, 0.04), mat(0x111111), 0, 0.04, -0.19);
      add(head, boxG(0.03, 0.18, 0.04), mat(0x111111), 0, -0.05, -0.19);
      add(head, coneG(0.06, 0.32, 8), mat(0xd62828), 0, 0.38, 0.06, -0.4, 0, 0);
      break;
    }
    case 'robot': {
      add(head, boxG(0.38, 0.32, 0.34), headM);
      add(head, boxG(0.3, 0.09, 0.02), mat(0x00e5ff, { emissive: 0x00e5ff, ei: 1.5 }), 0, 0.03, -0.175);
      add(head, cylG(0.012, 0.012, 0.2, 6), mat(0x333333), 0, 0.26, 0);
      add(head, sphG(0.04, 8, 6), mat(0xff2a2a, { emissive: 0xff2a2a }), 0, 0.37, 0);
      add(head, cylG(0.05, 0.05, 0.04, 10), mat(0x3d4552), -0.21, 0, 0, 0, 0, Math.PI / 2);
      add(head, cylG(0.05, 0.05, 0.04, 10), mat(0x3d4552), 0.21, 0, 0, 0, 0, Math.PI / 2);
      break;
    }
    case 'astronaut':
      add(head, sphG(0.27, 18, 14), mat(0xf0f0f0, { rough: 0.5 }));
      add(head, sphG(0.22, 16, 12), mat(GOLD, { metal: 1, rough: 0.12, emissive: 0x332200 }), 0, 0, -0.08).scale.set(1, 0.85, 0.9);
      add(head, torG(0.25, 0.04, 20), mat(0xb0b0b8), 0, -0.2, 0, Math.PI / 2, 0, 0);
      break;
    case 'skull':
      add(head, sphG(0.21), headM).scale.set(1, 1.05, 1);
      add(head, sphG(0.055, 10, 8), mat(0x0a0a0a), -0.075, 0.03, -0.17);
      add(head, sphG(0.055, 10, 8), mat(0x0a0a0a), 0.075, 0.03, -0.17);
      add(head, coneG(0.025, 0.05, 3), mat(0x0a0a0a), 0, -0.04, -0.2, Math.PI, 0, 0);
      for (let i = -2; i <= 2; i++) add(head, boxG(0.025, 0.04, 0.02), mat(0x0a0a0a), i * 0.035, -0.11, -0.18);
      break;
    case 'hero':
      add(head, sphG(0.2), headM);
      add(head, boxG(0.32, 0.08, 0.05), mat(0x1a1a8a), 0, 0.04, -0.16);
      eyes(head, -0.2, 0.04, 0.07, 0.03);
      add(head, geo('hair', () => new THREE.SphereGeometry(0.21, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), mat(0x1a1a1a), 0, 0.04, 0.04);
      add(head, boxG(0.08, 0.02, 0.02), mat(0x8a3a2a), 0, -0.08, -0.19);
      break;
    case 'banana':
      eyes(head, -0.26, -0.05, 0.08, 0.05);
      add(head, boxG(0.1, 0.025, 0.02), mat(0x3a2408), 0, -0.17, -0.27);
      break;
  }
}

// ---------------------------------------------------------------- Weapon skins
const skinMatCache = new Map();
function patternTexture(skin) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const cols = skin.colors;
  g.fillStyle = cols[0]; g.fillRect(0, 0, 128, 128);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (skin.pattern === 'camo') {
    for (let i = 0; i < 40; i++) { g.fillStyle = cols[1 + (i % (cols.length - 1))]; g.beginPath(); g.ellipse(rnd() * 128, rnd() * 128, 8 + rnd() * 18, 6 + rnd() * 12, rnd() * 3, 0, 7); g.fill(); }
  } else if (skin.pattern === 'stripes') {
    g.fillStyle = cols[1];
    for (let i = -2; i < 10; i++) { g.beginPath(); g.moveTo(i * 18, 0); g.lineTo(i * 18 + 8, 0); g.lineTo(i * 18 + 30, 128); g.lineTo(i * 18 + 18, 128); g.fill(); }
  } else if (skin.pattern === 'checker') {
    g.fillStyle = cols[1];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * 16, y * 16, 16, 16);
  } else if (skin.pattern === 'lava') {
    // black rock with glowing molten cracks
    for (let i = 0; i < 26; i++) {
      let x = rnd() * 128, y = rnd() * 128;
      g.strokeStyle = i % 3 ? cols[1] : cols[2];
      g.lineWidth = 1 + rnd() * 2.5;
      g.shadowColor = cols[1]; g.shadowBlur = 6;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 34; y += (rnd() - 0.5) * 34; g.lineTo(x, y); }
      g.stroke();
    }
    g.shadowBlur = 0;
  } else if (skin.pattern === 'void') {
    // dark purple nebula swirls with faint stars
    for (let i = 0; i < 18; i++) {
      const x = rnd() * 128, y = rnd() * 128, r = 10 + rnd() * 34;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, i % 4 ? cols[1] : cols[2]); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    }
    g.fillStyle = cols[3];
    for (let i = 0; i < 40; i++) { const s = rnd() * 1.6; g.fillRect(rnd() * 128, rnd() * 128, s, s); }
  } else if (skin.pattern === 'galaxy') {
    const grd = g.createLinearGradient(0, 0, 128, 128);
    grd.addColorStop(0, cols[0]); grd.addColorStop(0.5, cols[1]); grd.addColorStop(1, cols[2]);
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    g.fillStyle = cols[3];
    for (let i = 0; i < 60; i++) { const s = rnd() * 2; g.fillRect(rnd() * 128, rnd() * 128, s, s); }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function skinMaterial(skinId) {
  const skin = SKINS.find(s => s.id === skinId);
  if (!skin || skin.id === 'default') return null;
  let m = skinMatCache.get(skinId);
  if (m) return m;
  if (skin.pattern === 'lava' || skin.pattern === 'void') {
    // the pattern glows on its own: cracks for lava, nebula for void
    const tex = patternTexture(skin);
    m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: skin.pattern === 'lava' ? 0.9 : 0.7, roughness: 0.4, metalness: 0.3 });
  } else if (skin.pattern) {
    m = new THREE.MeshStandardMaterial({ map: patternTexture(skin), roughness: 0.55, metalness: 0.2, emissive: skin.pattern === 'galaxy' ? 0x220044 : 0 });
  } else {
    m = new THREE.MeshStandardMaterial({ color: skin.color, roughness: skin.metal ? 0.2 : 0.5, metalness: skin.metal ? 0.9 : 0.1, emissive: skin.emissive ? skin.color : 0, emissiveIntensity: skin.emissive ? 0.6 : 0 });
  }
  skinMatCache.set(skinId, m);
  return m;
}

export function applySkin(model, skinId) {
  const sm = skinMaterial(skinId);
  model.traverse(o => {
    if (!o.isMesh || !o.userData.primary) return;
    if (!o.userData.baseMat) o.userData.baseMat = o.material;
    o.material = sm || o.userData.baseMat;
  });
}

// ---------------------------------------------------------------- Weapons
// Weapon models: grip at origin, barrel along -Z. userData.muzzle marks the muzzle.
function P(parent, g, m, ...rest) { const mesh = add(parent, g, m, ...rest); mesh.userData.primary = true; return mesh; }

export function buildWeapon(index) {
  const w = new THREE.Group();
  const metal = mat(0x2c2f36, { metal: 0.7, rough: 0.35 });
  const dark = mat(0x16171b, { metal: 0.4, rough: 0.5 });
  const wood = mat(0x8a5a2b, { rough: 0.8 });
  const muzzle = new THREE.Object3D();
  let muzzleZ = -0.5, muzzleY = 0.08;
  switch (index) {
    case 0: { // Assault Rifle
      const body = mat(0x4b5a3c, { rough: 0.6 });
      P(w, boxG(0.07, 0.11, 0.42), body, 0, 0.08, -0.12);
      add(w, cylG(0.02, 0.02, 0.36, 10), metal, 0, 0.1, -0.5, Math.PI / 2, 0, 0);
      P(w, boxG(0.06, 0.08, 0.2), body, 0, 0.07, 0.17);
      add(w, boxG(0.05, 0.14, 0.06), dark, 0, -0.02, -0.08, 0.25, 0, 0);
      add(w, boxG(0.055, 0.12, 0.05), dark, 0, -0.03, 0.04, -0.2, 0, 0);
      add(w, boxG(0.03, 0.04, 0.12), dark, 0, 0.16, -0.08);
      add(w, boxG(0.074, 0.06, 0.2), metal, 0, 0.1, -0.36);
      muzzleZ = -0.7; muzzleY = 0.1;
      break;
    }
    case 1: { // Bat
      P(w, cylG(0.055, 0.025, 0.8, 14), mat(0xc8995a, { rough: 0.7 }), 0, 0.3, -0.05, -0.15, 0, 0);
      add(w, cylG(0.03, 0.03, 0.18, 10), mat(0x222222), 0, -0.1, 0.01, -0.15, 0, 0);
      add(w, sphG(0.055, 12, 8), mat(0xc8995a), 0, 0.7, -0.11);
      muzzleZ = -0.1; muzzleY = 0.6;
      break;
    }
    case 2: { // Revolver
      const steel = mat(0x9aa3ad, { metal: 0.9, rough: 0.25 });
      P(w, boxG(0.05, 0.08, 0.16), steel, 0, 0.09, -0.06);
      P(w, cylG(0.045, 0.045, 0.08, 6), steel, 0, 0.08, -0.12, Math.PI / 2, 0, 0);
      add(w, cylG(0.016, 0.016, 0.24, 10), steel, 0, 0.11, -0.28, Math.PI / 2, 0, 0);
      add(w, boxG(0.045, 0.14, 0.06), wood, 0, -0.01, 0.02, 0.35, 0, 0);
      add(w, torG(0.03, 0.006, 10), dark, 0, 0.03, -0.06, 0, Math.PI / 2, 0);
      muzzleZ = -0.41; muzzleY = 0.11;
      break;
    }
    case 3: { // Sniper
      const body = mat(0x2d3a4a, { rough: 0.5 });
      P(w, boxG(0.06, 0.09, 0.5), body, 0, 0.07, -0.1);
      add(w, cylG(0.018, 0.022, 0.6, 10), metal, 0, 0.09, -0.65, Math.PI / 2, 0, 0);
      P(w, boxG(0.05, 0.11, 0.24), body, 0, 0.04, 0.26);
      add(w, cylG(0.035, 0.035, 0.28, 12), dark, 0, 0.17, -0.1, Math.PI / 2, 0, 0);
      add(w, cylG(0.042, 0.035, 0.04, 12), dark, 0, 0.17, -0.25, Math.PI / 2, 0, 0);
      add(w, cylG(0.038, 0.038, 0.01, 12), mat(0x40c4ff, { emissive: 0x0a3050, rough: 0.1 }), 0, 0.17, -0.27, Math.PI / 2, 0, 0);
      add(w, boxG(0.045, 0.12, 0.05), dark, 0, -0.03, 0.0, -0.2, 0, 0);
      muzzleZ = -0.96; muzzleY = 0.09;
      break;
    }
    case 4: { // RPG
      const tube = mat(0x56633f, { rough: 0.7 });
      P(w, cylG(0.07, 0.07, 0.9, 14), tube, 0, 0.12, -0.15, Math.PI / 2, 0, 0);
      add(w, cylG(0.09, 0.07, 0.12, 14), dark, 0, 0.12, 0.33, Math.PI / 2, 0, 0);
      add(w, cylG(0.045, 0.045, 0.04, 10), dark, 0, 0.12, -0.6, Math.PI / 2, 0, 0);
      add(w, coneG(0.06, 0.2, 12), mat(0xb33a1f), 0, 0.12, -0.68, -Math.PI / 2, 0, 0).name = 'warhead';
      add(w, boxG(0.05, 0.14, 0.06), dark, 0, 0.0, -0.05, 0.2, 0, 0);
      add(w, boxG(0.05, 0.12, 0.05), dark, 0, 0.0, -0.3, 0.1, 0, 0);
      add(w, boxG(0.04, 0.08, 0.12), dark, -0.09, 0.18, -0.1);
      muzzleZ = -0.75; muzzleY = 0.12;
      break;
    }
    case 5: { // Handgun
      const body = mat(0x30333a, { metal: 0.5, rough: 0.4 });
      P(w, boxG(0.05, 0.06, 0.2), body, 0, 0.1, -0.06);
      add(w, boxG(0.045, 0.14, 0.06), dark, 0, 0.01, 0.0, 0.25, 0, 0);
      add(w, torG(0.03, 0.006, 10), dark, 0, 0.04, -0.06, 0, Math.PI / 2, 0);
      muzzleZ = -0.17; muzzleY = 0.1;
      break;
    }
    case 6: { // War Axe
      add(w, cylG(0.025, 0.03, 0.85, 10), wood, 0, 0.3, 0, -0.1, 0, 0);
      const head = new THREE.Group(); head.position.set(0, 0.66, -0.04); head.rotation.x = -0.1; w.add(head);
      const blade = new THREE.Shape();
      blade.moveTo(0, -0.08); blade.quadraticCurveTo(-0.2, -0.18, -0.26, -0.02); blade.quadraticCurveTo(-0.2, 0.18, 0, 0.1); blade.lineTo(0, -0.08);
      const bg = geo('axeblade', () => new THREE.ExtrudeGeometry(blade, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }));
      const b1 = P(head, bg, mat(0xa9b0ba, { metal: 0.9, rough: 0.3 }), 0, 0, -0.01, 0, Math.PI / 2, 0);
      const b2 = P(head, bg, mat(0xa9b0ba, { metal: 0.9, rough: 0.3 }), 0, 0, 0.01, 0, -Math.PI / 2, 0);
      add(head, boxG(0.06, 0.12, 0.06), dark);
      muzzleZ = -0.1; muzzleY = 0.66;
      break;
    }
    case 7: { // Slingshot
      const fork = mat(0x9b6a3c, { rough: 0.8 });
      P(w, cylG(0.022, 0.025, 0.2, 8), fork, 0, 0.02, 0);
      P(w, cylG(0.018, 0.02, 0.16, 8), fork, -0.05, 0.17, 0, 0, 0, 0.45);
      P(w, cylG(0.018, 0.02, 0.16, 8), fork, 0.05, 0.17, 0, 0, 0, -0.45);
      const band = add(w, boxG(0.14, 0.01, 0.01), mat(0xd62828), 0, 0.24, 0.03);
      band.name = 'band';
      add(w, sphG(0.02, 8, 6), mat(0x888888), 0, 0.24, 0.05).name = 'pebble';
      muzzleZ = -0.05; muzzleY = 0.24;
      break;
    }
    case 8: { // Laser Rifle
      const white = mat(0xe8ecf2, { rough: 0.3, metal: 0.3 });
      const glow = mat(0x39f3ff, { emissive: 0x39f3ff, ei: 1.8 });
      P(w, boxG(0.08, 0.12, 0.5), white, 0, 0.08, -0.12);
      add(w, boxG(0.085, 0.03, 0.42), glow, 0, 0.1, -0.12);
      add(w, cylG(0.03, 0.04, 0.22, 12), white, 0, 0.09, -0.45, Math.PI / 2, 0, 0);
      add(w, torG(0.035, 0.008, 12), glow, 0, 0.09, -0.52);
      add(w, boxG(0.05, 0.13, 0.06), dark, 0, -0.03, -0.02, 0.25, 0, 0);
      P(w, boxG(0.06, 0.09, 0.16), white, 0, 0.06, 0.2);
      muzzleZ = -0.58; muzzleY = 0.09;
      break;
    }
    case 9: { // Laser Pistols (dual)
      const pink = mat(0xff3ee0, { emissive: 0xff3ee0, ei: 1.6 });
      const body = mat(0x2a2240, { rough: 0.3, metal: 0.5 });
      for (const x of [0, -0.34]) {
        const g = new THREE.Group(); g.position.x = x; g.name = x ? 'left' : 'right'; w.add(g);
        P(g, boxG(0.05, 0.07, 0.2), body, 0, 0.1, -0.06);
        add(g, boxG(0.052, 0.015, 0.18), pink, 0, 0.13, -0.06);
        add(g, cylG(0.018, 0.018, 0.06, 8), pink, 0, 0.1, -0.19, Math.PI / 2, 0, 0);
        add(g, boxG(0.045, 0.13, 0.06), dark, 0, 0.02, 0, 0.25, 0, 0);
      }
      muzzleZ = -0.22; muzzleY = 0.1;
      break;
    }
    case 10: { // Karambit
      add(w, boxG(0.03, 0.1, 0.03), dark, 0, 0.02, 0);
      add(w, torG(0.025, 0.007, 10), metal, 0, -0.05, 0, 0, Math.PI / 2, 0);
      const curve = new THREE.Shape();
      curve.moveTo(0, 0); curve.quadraticCurveTo(0.03, 0.12, -0.08, 0.2); curve.quadraticCurveTo(0.0, 0.1, -0.02, 0);
      const cg = geo('karambit', () => new THREE.ExtrudeGeometry(curve, { depth: 0.008, bevelEnabled: false }));
      P(w, cg, mat(0xc9d1db, { metal: 0.95, rough: 0.15 }), 0.004, 0.07, 0.01, 0, Math.PI / 2, 0);
      muzzleZ = -0.1; muzzleY = 0.2;
      break;
    }
    case 11: { // Grenade Launcher
      const body = mat(0x6b4a2a, { rough: 0.6 });
      P(w, boxG(0.08, 0.1, 0.3), body, 0, 0.06, 0.05);
      add(w, cylG(0.065, 0.065, 0.14, 6), metal, 0, 0.1, -0.12, Math.PI / 2, 0, 0);
      add(w, cylG(0.045, 0.045, 0.3, 12), metal, 0, 0.12, -0.32, Math.PI / 2, 0, 0);
      add(w, cylG(0.05, 0.05, 0.03, 12), dark, 0, 0.12, -0.47, Math.PI / 2, 0, 0);
      add(w, boxG(0.05, 0.13, 0.06), dark, 0, -0.03, 0.0, 0.25, 0, 0);
      add(w, boxG(0.05, 0.1, 0.05), dark, 0, 0.03, -0.25, 0, 0, 0);
      muzzleZ = -0.5; muzzleY = 0.12;
      break;
    }
    case 12: { // Butterfly Knife
      const h1 = mat(0x2f6cf0, { metal: 0.6, rough: 0.3 });
      P(w, boxG(0.02, 0.13, 0.025), h1, -0.012, 0.02, 0);
      P(w, boxG(0.02, 0.13, 0.025), h1, 0.012, 0.02, 0);
      const blade = new THREE.Group(); blade.position.y = 0.09; blade.name = 'blade'; w.add(blade);
      add(blade, boxG(0.006, 0.17, 0.03), mat(0xd5dde6, { metal: 0.95, rough: 0.12 }), 0, 0.085, 0);
      add(blade, coneG(0.015, 0.05, 4), mat(0xd5dde6, { metal: 0.95, rough: 0.12 }), 0, 0.19, 0, 0, Math.PI / 4, 0).scale.set(0.4, 1, 1);
      muzzleZ = -0.05; muzzleY = 0.25;
      break;
    }
    case 13: { // Disc Launcher
      const body = mat(0x1e2a24, { metal: 0.5, rough: 0.35 });
      const glow = mat(0x7cff5a, { emissive: 0x7cff5a, ei: 1.4 });
      P(w, boxG(0.18, 0.06, 0.4), body, 0, 0.1, -0.1);
      add(w, cylG(0.08, 0.08, 0.02, 20), glow, 0, 0.14, -0.2).name = 'disc';
      add(w, boxG(0.2, 0.03, 0.04), glow, 0, 0.1, -0.31);
      add(w, boxG(0.05, 0.13, 0.06), dark, 0, 0.0, 0.0, 0.25, 0, 0);
      P(w, boxG(0.06, 0.08, 0.15), body, 0, 0.08, 0.17);
      muzzleZ = -0.34; muzzleY = 0.12;
      break;
    }
    case 14: { // Burst Rifle
      const body = mat(0x3a3d52, { rough: 0.45, metal: 0.3 });
      P(w, boxG(0.07, 0.12, 0.46), body, 0, 0.08, -0.1);
      add(w, cylG(0.02, 0.02, 0.26, 10), metal, 0, 0.1, -0.45, Math.PI / 2, 0, 0);
      add(w, boxG(0.072, 0.025, 0.4), mat(0xff8a1f), 0, 0.15, -0.1);
      add(w, boxG(0.05, 0.13, 0.05), dark, 0, -0.03, -0.12, 0.15, 0, 0);
      add(w, boxG(0.05, 0.12, 0.05), dark, 0, -0.02, 0.05, -0.2, 0, 0);
      add(w, boxG(0.05, 0.06, 0.08), dark, 0, 0.18, -0.04);
      muzzleZ = -0.59; muzzleY = 0.1;
      break;
    }
    case 15: { // AK-47
      P(w, boxG(0.065, 0.1, 0.38), metal, 0, 0.08, -0.1);
      P(w, boxG(0.068, 0.07, 0.18), wood, 0, 0.07, -0.33);
      add(w, cylG(0.018, 0.018, 0.3, 10), metal, 0, 0.11, -0.52, Math.PI / 2, 0, 0);
      add(w, cylG(0.016, 0.016, 0.24, 8), metal, 0, 0.14, -0.38, Math.PI / 2, 0, 0);
      const mag = new THREE.Group(); mag.position.set(0, 0.0, -0.12); w.add(mag);
      add(mag, boxG(0.045, 0.18, 0.07), dark, 0, -0.06, -0.03, 0.4, 0, 0);
      add(w, boxG(0.045, 0.12, 0.05), wood, 0, -0.02, 0.06, -0.25, 0, 0);
      P(w, boxG(0.055, 0.09, 0.24), wood, 0, 0.05, 0.22, 0.08, 0, 0);
      muzzleZ = -0.68; muzzleY = 0.11;
      break;
    }
    case 16: { // Bow
      const bw = mat(0x7a4a22, { rough: 0.7 });
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.45, 0.02), new THREE.Vector3(0, 0, -0.22), new THREE.Vector3(0, 0.45, 0.02));
      P(w, new THREE.TubeGeometry(curve, 16, 0.015, 6, false), bw, 0, 0.1, 0);
      add(w, cylG(0.025, 0.025, 0.12, 8), mat(0x222222), 0, 0.1, -0.11);
      const string = new THREE.Group(); string.name = 'string'; string.position.set(0, 0.1, 0.02); w.add(string);
      add(string, boxG(0.004, 0.45, 0.004), mat(0xeeeeee), 0, 0.225, 0, 0, 0, 0).name = 'top';
      add(string, boxG(0.004, 0.45, 0.004), mat(0xeeeeee), 0, -0.225, 0).name = 'bot';
      const arrow = new THREE.Group(); arrow.name = 'arrow'; arrow.position.set(0, 0.1, 0.02); w.add(arrow);
      add(arrow, cylG(0.006, 0.006, 0.6, 6), mat(0xd8c49a), 0, 0, -0.28, Math.PI / 2, 0, 0);
      add(arrow, coneG(0.016, 0.05, 6), metal, 0, 0, -0.6, -Math.PI / 2, 0, 0);
      add(arrow, boxG(0.002, 0.03, 0.07), mat(0xd62828), 0, 0, 0.0);
      muzzleZ = -0.3; muzzleY = 0.1;
      break;
    }
    case 17: { // Crossbow
      P(w, boxG(0.06, 0.07, 0.55), wood, 0, 0.08, -0.12);
      const limb = mat(0x2c2f36, { metal: 0.5, rough: 0.4 });
      add(w, boxG(0.6, 0.03, 0.04), limb, 0, 0.1, -0.36);
      add(w, boxG(0.6, 0.004, 0.004), mat(0xeeeeee), 0, 0.11, -0.2).name = 'string';
      const bolt = new THREE.Group(); bolt.name = 'bolt'; w.add(bolt);
      add(bolt, cylG(0.008, 0.008, 0.35, 6), mat(0x333333), 0, 0.13, -0.33, Math.PI / 2, 0, 0);
      add(bolt, coneG(0.015, 0.05, 6), metal, 0, 0.13, -0.52, -Math.PI / 2, 0, 0);
      add(w, boxG(0.045, 0.13, 0.05), dark, 0, 0.0, 0.03, 0.25, 0, 0);
      muzzleZ = -0.55; muzzleY = 0.13;
      break;
    }
    case 18: { // M5
      const body = mat(0x1f2228, { rough: 0.4, metal: 0.5 });
      P(w, boxG(0.075, 0.13, 0.5), body, 0, 0.08, -0.1);
      add(w, cylG(0.024, 0.024, 0.3, 10), metal, 0, 0.1, -0.48, Math.PI / 2, 0, 0);
      add(w, cylG(0.035, 0.03, 0.08, 10), dark, 0, 0.1, -0.63, Math.PI / 2, 0, 0);
      add(w, boxG(0.06, 0.2, 0.08), dark, 0, -0.06, -0.12, 0.1, 0, 0);
      add(w, boxG(0.05, 0.12, 0.05), dark, 0, -0.02, 0.06, -0.2, 0, 0);
      add(w, boxG(0.04, 0.05, 0.12), mat(0xd62828, { emissive: 0x330000 }), 0, 0.17, -0.05);
      P(w, boxG(0.06, 0.1, 0.2), body, 0, 0.06, 0.24);
      muzzleZ = -0.68; muzzleY = 0.1;
      break;
    }
    case 19: { // God Staff
      const gold = mat(GOLD, { metal: 0.95, rough: 0.2, emissive: 0x332200 });
      P(w, cylG(0.025, 0.03, 1.1, 10), gold, 0, 0.35, -0.02, -0.12, 0, 0);
      const top = new THREE.Group(); top.position.set(0, 0.92, -0.09); top.name = 'orb'; w.add(top);
      add(top, sphG(0.09, 18, 14), mat(0xfff3a0, { emissive: 0xffd84d, ei: 2.2 }));
      add(top, torG(0.13, 0.012, 24), gold, 0, 0, 0, Math.PI / 2, 0, 0);
      add(top, torG(0.13, 0.012, 24), gold, 0, 0, 0, 0, Math.PI / 4, 0);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; add(top, coneG(0.02, 0.12, 6), gold, Math.sin(a) * 0.1, -0.1, Math.cos(a) * 0.1, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5); }
      muzzleZ = -0.09; muzzleY = 0.92;
      break;
    }
  }
  muzzle.position.set(0, muzzleY, muzzleZ);
  w.add(muzzle);
  w.userData.muzzle = muzzle;
  if (index === 9) { // second laser pistol
    const m2 = new THREE.Object3D();
    m2.position.set(-0.34, muzzleY, muzzleZ);
    w.add(m2);
    w.userData.muzzle2 = m2;
  }
  w.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return w;
}

// Projectile meshes (shared geometry, cached materials).
export function buildProjectile(kind, color) {
  const g = new THREE.Group();
  switch (kind) {
    case 'rocket':
      add(g, cylG(0.05, 0.05, 0.35, 8), mat(0x56633f), 0, 0, 0, Math.PI / 2, 0, 0);
      add(g, coneG(0.05, 0.14, 8), mat(0xb33a1f), 0, 0, -0.24, -Math.PI / 2, 0, 0);
      add(g, sphG(0.08, 8, 6), mat(0xffa030, { emissive: 0xff7a00, ei: 2 }), 0, 0, 0.2);
      break;
    case 'grenade':
      add(g, sphG(0.07, 10, 8), mat(0x3f4a2c, { rough: 0.6 }));
      add(g, torG(0.07, 0.012, 12), mat(0xffd21f), 0, 0, 0);
      break;
    case 'pebble':
      add(g, sphG(0.04, 8, 6), mat(0x9a9a9a, { rough: 0.9 }));
      break;
    case 'laser':
      add(g, capG(0.035, 0.5), mat(color, { emissive: color, ei: 3 }), 0, 0, 0, Math.PI / 2, 0, 0);
      break;
    case 'disc': {
      const d = add(g, cylG(0.16, 0.16, 0.025, 20), mat(color, { emissive: color, ei: 1.5, metal: 0.5 }));
      add(d, torG(0.16, 0.012, 20), mat(0xffffff, { emissive: 0xffffff }), 0, 0, 0, Math.PI / 2, 0, 0);
      g.userData.spin = d;
      break;
    }
    case 'arrow':
      add(g, cylG(0.008, 0.008, 0.6, 6), mat(0xd8c49a), 0, 0, 0, Math.PI / 2, 0, 0);
      add(g, coneG(0.018, 0.05, 6), mat(0x9aa3ad, { metal: 0.8 }), 0, 0, -0.32, -Math.PI / 2, 0, 0);
      add(g, boxG(0.003, 0.03, 0.07), mat(0xd62828), 0, 0, 0.28);
      break;
    case 'bolt':
      add(g, cylG(0.012, 0.012, 0.4, 6), mat(0x333333), 0, 0, 0, Math.PI / 2, 0, 0);
      add(g, coneG(0.022, 0.06, 6), mat(0x9aa3ad, { metal: 0.8 }), 0, 0, -0.22, -Math.PI / 2, 0, 0);
      break;
  }
  return g;
}

