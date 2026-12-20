// Character models for every skin, built from primitives.
// Skins are purely cosmetic: they never touch physics or hitboxes.
import * as THREE from 'three';
import { mat, basic } from './textures.js';

const G = {
  capsule: (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10),
  sphere: (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h),
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, s = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open),
  cone: (r, h, s = 16) => new THREE.ConeGeometry(r, h, s),
  torus: (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 20, arc),
};

function add(parent, geo, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

/**
 * Builds the shared humanoid rig. Local front is +Z, feet at y = 0.
 */
function rig(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = mat(o.skin ?? '#ffcc99');
  const shirt = mat(o.shirt ?? '#ff5252', o.shirtOpts || {});
  const pants = mat(o.pants ?? '#3949ab', o.pantsOpts || {});
  const shoes = mat(o.shoes ?? '#ffffff', o.shoeOpts || {});
  const sleeves = o.sleeves ? mat(o.sleeves, o.shirtOpts || {}) : shirt;
  const hands = o.hands ? mat(o.hands) : skin;

  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(0.14 * s, 0.78, 0);
    body.add(hip);
    add(hip, G.capsule(0.12, 0.42), pants, 0, -0.33, 0);
    add(hip, G.box(0.22, 0.14, 0.34), shoes, 0, -0.7, 0.05);
    legs.push(hip);
  }

  const torso = new THREE.Group();
  torso.position.y = 0.78;
  body.add(torso);
  if (!o.noTorso) {
    const t = add(torso, G.capsule(0.27, 0.32), shirt, 0, 0.3, 0);
    t.scale.set(1, 1, 0.72);
  }

  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(0.36 * s, 0.55, 0);
    torso.add(sh);
    add(sh, G.capsule(0.09, 0.38), sleeves, 0, -0.24, 0);
    add(sh, G.sphere(0.1, 10, 8), hands, 0, -0.5, 0);
    arms.push(sh);
  }

  const head = new THREE.Group();
  head.position.y = 0.78 + 0.85;
  body.add(head);
  if (!o.noHead) {
    add(head, G.sphere(o.headR ?? 0.27), skin, 0, 0, 0);
    if (!o.noFace) face(head, o.eyeColor ?? '#1a1a2e', o.headR ?? 0.27);
  }

  return { root, body, torso, head, legs, arms, capes: [], spinners: [], mats: { skin, shirt, pants, shoes } };
}

function face(head, eyeColor, r = 0.27, opts = {}) {
  const white = mat('#ffffff');
  const pupil = mat(eyeColor, opts.glow ? { emissive: eyeColor, emissiveIntensity: 1.5 } : {});
  for (const s of [-1, 1]) {
    add(head, G.sphere(r * 0.22, 10, 8), white, 0.1 * s * (r / 0.27), 0.04, r * 0.88, false);
    add(head, G.sphere(r * 0.12, 8, 6), pupil, 0.1 * s * (r / 0.27), 0.04, r * 0.88 + r * 0.14, false);
  }
  const smile = add(head, G.torus(0.07, 0.015, Math.PI), mat('#7a2b2b'), 0, -0.08, r * 0.92, false);
  smile.rotation.z = Math.PI;
}

function cape(rigObj, color, { inner = null, length = 0.95, width = 0.62, trim = null } = {}) {
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.62, -0.2);
  rigObj.torso.add(pivot);
  const geo = new THREE.BoxGeometry(width, length, 0.03);
  geo.translate(0, -length / 2, 0);
  add(pivot, geo, mat(color, { side: THREE.DoubleSide }), 0, 0, 0);
  if (inner) add(pivot, geo, mat(inner), 0, 0, 0.02, false);
  if (trim) {
    const tg = new THREE.BoxGeometry(width + 0.04, 0.08, 0.06);
    add(pivot, tg, mat(trim), 0, -length, 0, false);
  }
  rigObj.capes.push(pivot);
  return pivot;
}

function crown(parent, y, { r = 0.17, color = '#ffd54f', gem = '#e91e63', points = 5, h = 0.14 } = {}) {
  const g = new THREE.Group();
  g.position.y = y;
  parent.add(g);
  const gold = mat(color, { metal: 0.8, rough: 0.25, emissive: '#5a3d00', emissiveIntensity: 0.4 });
  add(g, G.cyl(r, r, h * 0.6, 20, true), gold, 0, 0, 0);
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const c = add(g, G.cone(0.04, h, 6), gold, Math.sin(a) * r, h * 0.5, Math.cos(a) * r);
    add(g, G.sphere(0.025, 6, 4), mat(gem, { emissive: gem, emissiveIntensity: 0.6 }), Math.sin(a) * r * 1.02, 0, Math.cos(a) * r * 1.02, false);
    c.castShadow = false;
  }
  return g;
}

function emblem(rigObj, color, shape = 'diamond', bg = null) {
  const m = mat(color, { emissive: color, emissiveIntensity: 0.35 });
  const z = 0.21;
  if (bg) {
    const b = add(rigObj.torso, G.box(0.24, 0.24, 0.02), mat(bg), 0, 0.36, z, false);
    b.rotation.z = Math.PI / 4;
  }
  if (shape === 'diamond') {
    const d = add(rigObj.torso, G.box(0.17, 0.17, 0.03), m, 0, 0.36, z + 0.01, false);
    d.rotation.z = Math.PI / 4;
    const s = add(rigObj.torso, G.box(0.06, 0.1, 0.04), mat('#d32f2f'), 0, 0.36, z + 0.02, false);
    s.rotation.z = 0.5;
  } else {
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rr = i % 2 ? 0.05 : 0.12;
      star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * rr, Math.cos(a) * rr);
    }
    const geo = new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false });
    add(rigObj.torso, geo, m, 0, 0.36, z, false);
  }
}

function hairCap(head, color, r = 0.27) {
  const h = add(head, new THREE.SphereGeometry(r * 1.05, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(color), 0, 0.02, -0.02);
  h.rotation.x = -0.25;
  return h;
}

const BUILDERS = {
  classic() {
    const r = rig({ shirt: '#ff5252', pants: '#3949ab', shoes: '#ffffff', sleeves: '#ff5252' });
    hairCap(r.head, '#5d4037');
    const cap = add(r.head, new THREE.SphereGeometry(0.29, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#1e88e5'), 0, 0.06, 0);
    cap.rotation.x = -0.15;
    const brim = add(r.head, G.cyl(0.2, 0.2, 0.03, 16), mat('#1e88e5'), 0, 0.1, 0.22);
    brim.scale.z = 0.8;
    add(r.torso, G.box(0.3, 0.06, 0.02), mat('#ffffff'), 0, 0.42, 0.2, false);
    return r;
  },

  banana() {
    const r = rig({ noTorso: true, noHead: true, pants: '#6d4c41', shoes: '#4e342e', sleeves: '#fdd835', hands: '#ffffff', skin: '#fdd835' });
    const yellow = mat('#ffe135', { rough: 0.4 });
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push(new THREE.Vector3(0, 0.62 + t * 1.25, -0.25 * Math.sin(t * Math.PI) + 0.12 * t));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 24, 0.3, 14, false);
    // taper the tube toward both ends
    const pos = tube.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = (v.y - 0.62) / 1.25;
      const c = curve.getPoint(Math.min(1, Math.max(0, t)));
      const k = 0.45 + 0.55 * Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.6;
      pos.setXYZ(i, c.x + (v.x - c.x) * k, v.y, c.z + (v.z - c.z) * k);
    }
    tube.computeVertexNormals();
    add(r.body, tube, yellow);
    add(r.body, G.sphere(0.14, 10, 8), yellow, 0, 0.62, 0);
    add(r.body, G.cyl(0.05, 0.07, 0.18, 8), mat('#6d4c41'), 0, 1.92, 0.12);
    add(r.body, G.sphere(0.08, 8, 6), mat('#3e2723'), 0, 0.56, 0);
    // brown speckles
    for (let i = 0; i < 6; i++) add(r.body, G.sphere(0.03, 6, 4), mat('#8d6e63'), (Math.random() - 0.5) * 0.3, 0.9 + i * 0.15, 0.06 + Math.random() * 0.05, false);
    // face sits on the body
    r.head.position.set(0, 1.42, 0.12);
    face(r.head, '#1a1a2e', 0.27);
    // arms out the sides
    r.arms.forEach((a, i) => a.position.set((i ? 1 : -1) * 0.3, 0.32, 0));
    return r;
  },

  princess() {
    const r = rig({ shirt: '#f48fb1', pants: '#f8bbd0', shoes: '#ec407a', sleeves: '#fce4ec' });
    const dress = add(r.body, G.cone(0.55, 1.0, 20), mat('#ec407a', { rough: 0.35 }), 0, 0.55, 0);
    dress.scale.set(1, 1, 0.85);
    add(r.body, G.torus(0.47, 0.04), mat('#fff59d'), 0, 0.12, 0).rotation.x = Math.PI / 2;
    add(r.body, G.torus(0.33, 0.03), mat('#fff59d'), 0, 0.55, 0).rotation.x = Math.PI / 2;
    // hair
    const hair = mat('#ffd54f');
    hairCap(r.head, '#ffd54f');
    const back = add(r.head, G.capsule(0.22, 0.4), hair, 0, -0.25, -0.12);
    back.scale.z = 0.6;
    crown(r.head, 0.3, { gem: '#29b6f6' });
    add(r.torso, G.sphere(0.05, 8, 6), mat('#29b6f6', { emissive: '#29b6f6', emissiveIntensity: 0.5 }), 0, 0.42, 0.2, false);
    r.legs.forEach((l) => (l.children[0].visible = false));
    return r;
  },

  laserboy() {
    const glow = mat('#00e5ff', { emissive: '#00e5ff', emissiveIntensity: 2 });
    const r = rig({ shirt: '#1a1f3a', pants: '#11152b', shoes: '#00bcd4', sleeves: '#1a1f3a', skin: '#ffcc99', shirtOpts: { metal: 0.5, rough: 0.3 } });
    // glowing strips
    for (const s of [-1, 1]) {
      add(r.legs[(s + 1) / 2], G.box(0.04, 0.5, 0.26), glow, 0.1 * s, -0.33, 0, false);
      add(r.arms[(s + 1) / 2], G.box(0.2, 0.04, 0.2), glow, 0, -0.2, 0, false);
      add(r.arms[(s + 1) / 2], G.box(0.2, 0.04, 0.2), glow, 0, -0.36, 0, false);
    }
    const chest = add(r.torso, G.box(0.08, 0.4, 0.04), glow, 0, 0.3, 0.2, false);
    chest.rotation.z = 0.5;
    add(r.torso, G.torus(0.27, 0.02), glow, 0, 0.1, 0).rotation.x = Math.PI / 2;
    // helmet with visor
    add(r.head, G.sphere(0.3), mat('#263238', { metal: 0.7, rough: 0.2 }), 0, 0.02, -0.02);
    const visor = add(r.head, new THREE.SphereGeometry(0.31, 16, 8, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.25), glow, 0, 0, 0, false);
    visor.rotation.y = 0;
    const ant = add(r.head, G.cyl(0.015, 0.015, 0.25, 6), mat('#90a4ae'), 0.2, 0.3, 0);
    ant.rotation.z = -0.4;
    add(r.head, G.sphere(0.05, 8, 6), glow, 0.27, 0.42, 0, false);
    // laser blaster on the arm
    add(r.arms[1], G.cyl(0.07, 0.07, 0.3, 10), mat('#455a64', { metal: 0.8 }), 0, -0.48, 0.1).rotation.x = Math.PI / 2;
    add(r.arms[1], G.cyl(0.04, 0.04, 0.05, 8), glow, 0, -0.48, 0.27, false).rotation.x = Math.PI / 2;
    return r;
  },

  king() {
    const r = rig({ shirt: '#c62828', pants: '#4a148c', shoes: '#3e2723', sleeves: '#c62828' });
    add(r.torso, G.torus(0.27, 0.06), mat('#ffd54f', { metal: 0.8, rough: 0.3 }), 0, 0.1, 0).rotation.x = Math.PI / 2;
    add(r.torso, G.torus(0.25, 0.08), mat('#fafafa'), 0, 0.6, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) add(r.torso, G.sphere(0.035, 6, 4), mat('#ffd54f'), 0, 0.2 + i * 0.12, 0.2, false);
    hairCap(r.head, '#8d6e63');
    const beard = add(r.head, G.sphere(0.2, 12, 8), mat('#8d6e63'), 0, -0.17, 0.12);
    beard.scale.set(1.1, 0.9, 0.7);
    crown(r.head, 0.3, { r: 0.2, h: 0.2, gem: '#e53935', points: 6 });
    cape(r, '#b71c1c', { inner: '#ffd54f', trim: '#fafafa', length: 1.1, width: 0.7 });
    return r;
  },

  knight() {
    const steel = mat('#b0bec5', { metal: 0.85, rough: 0.28 });
    const dark = mat('#546e7a', { metal: 0.8, rough: 0.35 });
    const r = rig({ shirt: '#b0bec5', pants: '#78909c', shoes: '#546e7a', sleeves: '#90a4ae', hands: '#546e7a', shirtOpts: { metal: 0.85, rough: 0.28 }, pantsOpts: { metal: 0.8, rough: 0.3 }, noFace: true });
    for (const s of [-1, 1]) {
      const p = add(r.torso, new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0.36 * s, 0.6, 0);
      p.scale.set(1.1, 0.8, 1);
    }
    add(r.torso, G.box(0.08, 0.5, 0.04), mat('#c62828'), 0, 0.32, 0.2, false);
    add(r.torso, G.box(0.36, 0.08, 0.04), mat('#c62828'), 0, 0.4, 0.2, false);
    // helmet
    add(r.head, G.cyl(0.28, 0.28, 0.42, 18), steel, 0, -0.02, 0);
    add(r.head, new THREE.SphereGeometry(0.28, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 0.19, 0);
    add(r.head, G.box(0.36, 0.05, 0.05), mat('#111111'), 0, 0.04, 0.27, false);
    add(r.head, G.box(0.04, 0.22, 0.05), mat('#111111'), 0, -0.07, 0.27, false);
    const plume = add(r.head, G.capsule(0.07, 0.3), mat('#e53935'), 0, 0.5, -0.06);
    plume.rotation.x = -0.6;
    // shield
    const shield = new THREE.Group();
    shield.position.set(-0.16, -0.32, 0.1);
    shield.rotation.y = -Math.PI / 2;
    r.arms[0].add(shield);
    const sb = add(shield, G.cyl(0.32, 0.32, 0.05, 20), mat('#1565c0', { metal: 0.4 }), 0, 0, 0);
    sb.rotation.x = Math.PI / 2;
    sb.scale.set(0.85, 1, 1.1);
    add(shield, G.box(0.08, 0.5, 0.04), mat('#ffd54f', { metal: 0.7 }), 0, 0, 0.03, false);
    add(shield, G.box(0.4, 0.08, 0.04), mat('#ffd54f', { metal: 0.7 }), 0, 0.06, 0.03, false);
    return r;
  },

  alien() {
    const r = rig({ skin: '#76ff03', shirt: '#b0bec5', pants: '#90a4ae', shoes: '#455a64', sleeves: '#76ff03', shirtOpts: { metal: 0.7, rough: 0.25 }, noHead: true });
    const green = mat('#76ff03', { rough: 0.35 });
    const h = add(r.head, G.sphere(0.34, 20, 16), green, 0, 0.08, 0);
    h.scale.set(1, 1.15, 0.95);
    const eyeM = mat('#111111', { emissive: '#00e676', emissiveIntensity: 0.6, rough: 0.05, metal: 0.3 });
    for (const s of [-1, 1]) {
      const e = add(r.head, G.sphere(0.12, 14, 10), eyeM, 0.13 * s, 0.06, 0.26, false);
      e.scale.set(0.8, 1.2, 0.5);
      e.rotation.z = 0.5 * s;
      add(r.head, G.sphere(0.03, 6, 4), mat('#ffffff', { emissive: '#ffffff' }), 0.11 * s, 0.13, 0.32, false);
      const a = add(r.head, G.cyl(0.015, 0.015, 0.35, 6), green, 0.12 * s, 0.5, 0);
      a.rotation.z = -0.35 * s;
      add(r.head, G.sphere(0.06, 10, 8), mat('#e040fb', { emissive: '#e040fb', emissiveIntensity: 1.6 }), 0.18 * s, 0.67, 0, false);
    }
    const m = add(r.head, G.torus(0.05, 0.012, Math.PI), mat('#1b5e20'), 0, -0.14, 0.3, false);
    m.rotation.z = Math.PI;
    add(r.torso, G.torus(0.27, 0.025), mat('#e040fb', { emissive: '#e040fb', emissiveIntensity: 1.2 }), 0, 0.12, 0).rotation.x = Math.PI / 2;
    add(r.torso, G.sphere(0.06, 8, 6), mat('#e040fb', { emissive: '#e040fb', emissiveIntensity: 1.2 }), 0, 0.38, 0.19, false);
    return r;
  },

  superboy() {
    const r = rig({ shirt: '#1565c0', pants: '#1565c0', shoes: '#d32f2f', sleeves: '#1565c0' });
    hairCap(r.head, '#212121');
    const curl = add(r.head, G.torus(0.04, 0.015), mat('#212121'), 0, 0.2, 0.24, false);
    curl.rotation.y = Math.PI / 2;
    emblem(r, '#ffd600', 'diamond', '#d32f2f');
    add(r.torso, G.torus(0.26, 0.03), mat('#ffd600'), 0, 0.08, 0).rotation.x = Math.PI / 2;
    cape(r, '#d32f2f', { length: 1.15, width: 0.66 });
    return r;
  },

  supergirl() {
    const r = rig({ shirt: '#8e24aa', pants: '#8e24aa', shoes: '#ff4081', sleeves: '#8e24aa' });
    hairCap(r.head, '#ffca28');
    const tail = add(r.head, G.capsule(0.08, 0.32), mat('#ffca28'), 0, -0.05, -0.32);
    tail.rotation.x = 0.5;
    add(r.head, G.torus(0.27, 0.025), mat('#00e5ff'), 0, 0.12, 0).rotation.x = Math.PI / 2 + 0.2;
    emblem(r, '#ffd600', 'star');
    add(r.torso, G.torus(0.26, 0.03), mat('#ffd600'), 0, 0.08, 0).rotation.x = Math.PI / 2;
    const skirt = add(r.torso, G.cyl(0.24, 0.36, 0.28, 16, true), mat('#00bcd4', { side: THREE.DoubleSide }), 0, -0.02, 0);
    skirt.scale.set(1, 1, 0.8);
    cape(r, '#00bcd4', { length: 1.1, width: 0.64, inner: '#e1f5fe' });
    return r;
  },

  vampire() {
    const r = rig({ skin: '#ece8f5', shirt: '#212121', pants: '#212121', shoes: '#000000', sleeves: '#212121', eyeColor: '#d50000' });
    add(r.torso, G.box(0.18, 0.4, 0.04), mat('#fafafa'), 0, 0.32, 0.18, false);
    for (const s of [-1, 1]) {
      const b = add(r.torso, G.cone(0.06, 0.12, 4), mat('#c62828'), 0.06 * s, 0.52, 0.21, false);
      b.rotation.z = (Math.PI / 2) * s;
    }
    // slick hair with widow's peak
    hairCap(r.head, '#111111');
    const peak = add(r.head, G.cone(0.06, 0.12, 4), mat('#111111'), 0, 0.17, 0.24, false);
    peak.rotation.x = Math.PI;
    for (const s of [-1, 1]) add(r.head, G.cone(0.018, 0.06, 6), mat('#ffffff'), 0.04 * s, -0.12, 0.25, false).rotation.x = Math.PI;
    // high collar + cape
    for (const s of [-1, 1]) {
      const c = add(r.torso, G.box(0.25, 0.32, 0.03), mat('#b71c1c'), 0.2 * s, 0.72, -0.1, false);
      c.rotation.set(-0.3, 0.6 * s, 0.25 * s);
    }
    cape(r, '#111111', { inner: '#b71c1c', length: 1.2, width: 0.8 });
    return r;
  },

  skeleton() {
    const bone = mat('#f5f5f5', { rough: 0.6 });
    const r = rig({ skin: '#f5f5f5', shirt: '#1c1c1c', pants: '#1c1c1c', shoes: '#1c1c1c', sleeves: '#1c1c1c', hands: '#f5f5f5', noFace: true });
    for (let i = 0; i < 4; i++) {
      const rib = add(r.torso, G.torus(0.13 - i * 0.012, 0.022, Math.PI), bone, 0, 0.5 - i * 0.1, 0.17, false);
      rib.rotation.z = Math.PI;
      rib.scale.set(1.3, 0.6, 1);
    }
    add(r.torso, G.box(0.05, 0.45, 0.03), bone, 0, 0.32, 0.2, false);
    for (const l of r.legs) add(l, G.box(0.06, 0.55, 0.04), bone, 0, -0.33, 0.12, false);
    for (const a of r.arms) add(a, G.box(0.05, 0.38, 0.04), bone, 0, -0.24, 0.09, false);
    // skull
    const black = mat('#111111');
    const jaw = add(r.head, G.box(0.26, 0.12, 0.2), bone, 0, -0.2, 0.06);
    jaw.castShadow = false;
    for (const s of [-1, 1]) {
      const e = add(r.head, G.sphere(0.075, 10, 8), black, 0.1 * s, 0.04, 0.22, false);
      e.scale.z = 0.6;
    }
    add(r.head, G.cone(0.04, 0.07, 3), black, 0, -0.07, 0.26, false).rotation.x = Math.PI;
    for (let i = -2; i <= 2; i++) add(r.head, G.box(0.012, 0.06, 0.02), black, i * 0.04, -0.18, 0.165, false);
    return r;
  },

  witch() {
    const r = rig({ shirt: '#6a1b9a', pants: '#311b92', shoes: '#212121', sleeves: '#6a1b9a', skin: '#ffd8b5' });
    const dress = add(r.body, G.cone(0.5, 0.95, 18), mat('#4a148c'), 0, 0.5, 0);
    dress.scale.z = 0.85;
    add(r.body, G.torus(0.43, 0.03), mat('#76ff03'), 0, 0.1, 0).rotation.x = Math.PI / 2;
    r.legs.forEach((l) => (l.children[0].visible = false));
    // orange hair + hat
    const hair = add(r.head, G.capsule(0.24, 0.28), mat('#ff7043'), 0, -0.12, -0.1);
    hair.scale.z = 0.7;
    const hatM = mat('#212121');
    add(r.head, G.cyl(0.45, 0.45, 0.03, 24), hatM, 0, 0.2, 0);
    const tip = add(r.head, G.cone(0.26, 0.65, 18), hatM, 0, 0.53, -0.04);
    tip.rotation.x = -0.25;
    add(r.head, G.cyl(0.255, 0.27, 0.07, 18), mat('#76ff03'), 0, 0.25, 0);
    add(r.head, G.box(0.08, 0.08, 0.03), mat('#ffd600', { metal: 0.7 }), 0, 0.25, 0.27, false);
    // magic sparkles that orbit
    const sparkles = new THREE.Group();
    sparkles.position.y = 1.1;
    r.root.add(sparkles);
    const cols = ['#e040fb', '#76ff03', '#ffd600', '#00e5ff'];
    for (let i = 0; i < 8; i++) {
      const c = cols[i % 4];
      const s = add(sparkles, new THREE.OctahedronGeometry(0.05), mat(c, { emissive: c, emissiveIntensity: 2 }), Math.cos((i / 8) * Math.PI * 2) * 0.7, Math.sin(i * 1.7) * 0.4, Math.sin((i / 8) * Math.PI * 2) * 0.7, false);
      s.userData.phase = i;
    }
    r.spinners.push(sparkles);
    // wand
    add(r.arms[1], G.cyl(0.02, 0.02, 0.4, 6), mat('#5d4037'), 0, -0.55, 0.15).rotation.x = Math.PI / 2.5;
    add(r.arms[1], new THREE.OctahedronGeometry(0.06), mat('#ffd600', { emissive: '#ffd600', emissiveIntensity: 2 }), 0, -0.65, 0.33, false);
    return r;
  },

  pumpkin() {
    const r = rig({ shirt: '#2e7d32', pants: '#1b1b1b', shoes: '#3e2723', sleeves: '#1b5e20', hands: '#6d4c41', noHead: true });
    const orange = mat('#ff8f00', { rough: 0.45 });
    const ph = new THREE.Group();
    ph.position.y = 0.05;
    r.head.add(ph);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const s = add(ph, G.sphere(0.24, 14, 10), orange, Math.sin(a) * 0.14, 0, Math.cos(a) * 0.14);
      s.scale.set(0.75, 1, 0.75);
      s.rotation.y = a;
    }
    add(ph, G.sphere(0.3, 16, 12), orange, 0, 0, 0).scale.y = 0.85;
    add(ph, G.cyl(0.04, 0.06, 0.16, 8), mat('#33691e'), 0, 0.3, 0).rotation.z = 0.3;
    // glowing carved face
    const glow = mat('#ffea00', { emissive: '#ffab00', emissiveIntensity: 2.5 });
    for (const s of [-1, 1]) {
      const tri = new THREE.Shape();
      tri.moveTo(-0.07, -0.05);
      tri.lineTo(0.07, -0.05);
      tri.lineTo(0, 0.07);
      tri.closePath();
      add(ph, new THREE.ShapeGeometry(tri), glow, 0.12 * s, 0.07, 0.355, false);
    }
    const nose = new THREE.Shape();
    nose.moveTo(-0.035, 0);
    nose.lineTo(0.035, 0);
    nose.lineTo(0, 0.06);
    add(ph, new THREE.ShapeGeometry(nose), glow, 0, -0.03, 0.37, false);
    const mouth = new THREE.Shape();
    const pts = [[-0.2, 0], [-0.14, -0.04], [-0.1, 0], [-0.05, -0.05], [0, -0.01], [0.05, -0.05], [0.1, 0], [0.14, -0.04], [0.2, 0], [0.12, -0.12], [-0.12, -0.12]];
    pts.forEach(([x, y], i) => mouth[i ? 'lineTo' : 'moveTo'](x, y));
    add(ph, new THREE.ShapeGeometry(mouth), glow, 0, -0.07, 0.34, false);
    // collar + tie
    add(r.torso, G.cone(0.08, 0.3, 4), mat('#ff6f00'), 0, 0.42, 0.2, false).rotation.x = Math.PI;
    add(r.torso, G.box(0.36, 0.06, 0.32), mat('#1b1b1b'), 0, 0.6, 0, false);
    cape(r, '#1b1b1b', { inner: '#ff6f00', length: 1.0, width: 0.66 });
    return r;
  },

  santa() {
    const red = '#d32f2f';
    const fur = mat('#fafafa', { rough: 0.95 });
    const r = rig({ shirt: red, pants: red, shoes: '#212121', sleeves: red, hands: '#fafafa', skin: '#ffcc99' });
    r.torso.children[0].scale.set(1.18, 1.05, 0.95); // jolly belly
    add(r.torso, G.torus(0.3, 0.06), mat('#212121'), 0, 0.12, 0).rotation.x = Math.PI / 2;
    add(r.torso, G.box(0.14, 0.12, 0.04), mat('#ffd54f', { metal: 0.8, rough: 0.25 }), 0, 0.12, 0.29, false);
    add(r.torso, G.box(0.08, 0.5, 0.03), fur, 0, 0.4, 0.27, false);
    add(r.torso, G.torus(0.3, 0.05), fur, 0, -0.06, 0).rotation.x = Math.PI / 2;
    for (const a of r.arms) add(a, G.torus(0.1, 0.035), fur, 0, -0.42, 0).rotation.x = Math.PI / 2;
    for (const l of r.legs) add(l, G.torus(0.13, 0.04), fur, 0, -0.58, 0).rotation.x = Math.PI / 2;
    // beard, mustache, rosy cheeks, nose
    const beard = add(r.head, G.sphere(0.23, 14, 10), fur, 0, -0.18, 0.1);
    beard.scale.set(1.05, 1.1, 0.75);
    for (const sd of [-1, 1]) {
      const m = add(r.head, G.capsule(0.04, 0.1), fur, 0.07 * sd, -0.06, 0.25, false);
      m.rotation.z = (Math.PI / 2.4) * sd;
      add(r.head, G.sphere(0.05, 8, 6), mat('#ff8a80'), 0.15 * sd, -0.02, 0.21, false);
    }
    add(r.head, G.sphere(0.045, 8, 6), mat('#ff8a80'), 0, -0.01, 0.27, false);
    // hat
    add(r.head, G.torus(0.25, 0.06), fur, 0, 0.17, 0).rotation.x = Math.PI / 2;
    const hat = add(r.head, G.cone(0.25, 0.48, 16), mat(red), 0.04, 0.4, -0.06);
    hat.rotation.z = -0.35;
    add(r.head, G.sphere(0.07, 10, 8), fur, 0.18, 0.6, -0.08);
    return r;
  },

  gingerbread() {
    const cookie = '#b5651d';
    const icing = mat('#ffffff', { rough: 0.4 });
    const r = rig({ skin: cookie, shirt: cookie, pants: cookie, shoes: cookie, sleeves: cookie, hands: cookie, noFace: true, headR: 0.3 });
    r.root.traverse((o) => { if (o.isMesh && o.material === r.mats.skin) o.scale.z *= 0.75; });
    // icing squiggles on wrists, ankles and around the head
    for (const a of r.arms) add(a, G.torus(0.1, 0.018), icing, 0, -0.38, 0, false).rotation.x = Math.PI / 2;
    for (const l of r.legs) add(l, G.torus(0.13, 0.018), icing, 0, -0.5, 0, false).rotation.x = Math.PI / 2;
    // gumdrop buttons
    ['#e53935', '#43a047', '#e53935'].forEach((c, i) => add(r.torso, G.sphere(0.05, 10, 8), mat(c, { rough: 0.3, emissive: c, emissiveIntensity: 0.15 }), 0, 0.5 - i * 0.16, 0.2, false));
    // icing face
    for (const sd of [-1, 1]) add(r.head, G.sphere(0.045, 8, 6), icing, 0.1 * sd, 0.06, 0.22, false);
    const smile = add(r.head, G.torus(0.09, 0.02, Math.PI), icing, 0, -0.06, 0.22, false);
    smile.rotation.z = Math.PI;
    for (const sd of [-1, 1]) add(r.head, G.sphere(0.035, 8, 6), mat('#ff8a80'), 0.17 * sd, -0.04, 0.2, false);
    // a little bow tie
    for (const sd of [-1, 1]) add(r.torso, G.cone(0.07, 0.12, 4), mat('#e53935'), 0.06 * sd, 0.62, 0.2, false).rotation.z = (Math.PI / 2) * sd;
    return r;
  },

  elf() {
    const green = '#2e7d32';
    const r = rig({ shirt: green, pants: '#c62828', shoes: '#c62828', sleeves: green, skin: '#ffd5b0' });
    // jagged tunic hem
    const hem = add(r.torso, G.cyl(0.29, 0.4, 0.26, 8, true), mat(green, { side: THREE.DoubleSide, flat: true }), 0, -0.05, 0);
    hem.scale.z = 0.8;
    add(r.torso, G.torus(0.28, 0.04), mat('#212121'), 0, 0.12, 0).rotation.x = Math.PI / 2;
    add(r.torso, G.box(0.1, 0.09, 0.04), mat('#ffd54f', { metal: 0.8 }), 0, 0.12, 0.27, false);
    add(r.torso, G.torus(0.22, 0.05), mat('#fafafa'), 0, 0.62, 0).rotation.x = Math.PI / 2;
    // curly shoes
    for (const l of r.legs) {
      const tip = add(l, G.cone(0.07, 0.22, 8), mat('#c62828'), 0, -0.66, 0.28, false);
      tip.rotation.x = Math.PI / 2 + 0.6;
      add(l, G.sphere(0.04, 8, 6), mat('#ffd54f', { metal: 0.6 }), 0, -0.58, 0.36, false);
    }
    // pointy ears
    for (const sd of [-1, 1]) {
      const ear = add(r.head, G.cone(0.06, 0.2, 8), mat('#ffd5b0'), 0.29 * sd, 0.04, -0.02);
      ear.rotation.z = -(Math.PI / 2 - 0.35) * sd;
    }
    hairCap(r.head, '#8d6e63');
    // floppy hat with bell
    add(r.head, G.torus(0.25, 0.04), mat('#c62828'), 0, 0.16, 0).rotation.x = Math.PI / 2;
    const hat = add(r.head, G.cone(0.25, 0.6, 16), mat(green), -0.05, 0.42, -0.12);
    hat.rotation.set(-0.5, 0, 0.35);
    add(r.head, G.sphere(0.06, 10, 8), mat('#ffd54f', { metal: 0.8, rough: 0.2, emissive: '#5a3d00', emissiveIntensity: 0.4 }), -0.18, 0.66, -0.35);
    return r;
  },

  snowman() {
    const snow = mat('#f5faff', { rough: 0.85 });
    const coal = mat('#212121', { rough: 0.6 });
    const r = rig({ skin: '#f5faff', noTorso: true, noHead: true, sleeves: '#6d4c41', hands: '#6d4c41', pants: '#f5faff', shoes: '#f5faff' });
    for (const l of r.legs) l.children.forEach((c) => (c.visible = false));
    add(r.body, G.sphere(0.46, 20, 16), snow, 0, 0.44, 0);
    add(r.body, G.sphere(0.35, 20, 16), snow, 0, 1.08, 0);
    r.head.position.y = 1.6;
    add(r.head, G.sphere(0.27, 18, 14), snow, 0, 0, 0);
    // stick arms
    r.arms.forEach((a, i) => {
      a.position.set((i ? 1 : -1) * 0.32, 0.4, 0);
      a.children.forEach((c) => c.scale.set(0.45, 1.15, 0.45));
    });
    // coal eyes + smile, carrot nose, buttons
    for (const sd of [-1, 1]) add(r.head, G.sphere(0.04, 8, 6), coal, 0.09 * sd, 0.07, 0.24, false);
    for (let i = -2; i <= 2; i++) add(r.head, G.sphere(0.025, 6, 4), coal, i * 0.045, -0.09 + Math.abs(i) * 0.02, 0.245, false);
    const nose = add(r.head, G.cone(0.04, 0.22, 10), mat('#ff7043'), 0, 0, 0.34, false);
    nose.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) add(r.body, G.sphere(0.04, 8, 6), coal, 0, 1.25 - i * 0.16, 0.335 - Math.abs(i - 1) * 0.02, false);
    // top hat + scarf
    add(r.head, G.cyl(0.32, 0.32, 0.03, 20), coal, 0, 0.2, 0);
    add(r.head, G.cyl(0.2, 0.2, 0.34, 20), coal, 0, 0.38, 0);
    add(r.head, G.cyl(0.205, 0.205, 0.07, 20), mat('#c62828'), 0, 0.25, 0);
    add(r.body, G.torus(0.22, 0.07), mat('#c62828'), 0, 1.36, 0).rotation.x = Math.PI / 2;
    const tail = add(r.body, G.box(0.12, 0.38, 0.05), mat('#c62828'), 0.12, 1.2, 0.27);
    tail.rotation.z = 0.15;
    return r;
  },
};

export function makeCharacter(skinId) {
  const b = BUILDERS[skinId] || BUILDERS.classic;
  const r = b();
  r.skinId = skinId;
  r.phase = 0;
  r.root.traverse((o) => {
    if (o.isMesh) o.receiveShadow = false;
  });
  return r;
}

/**
 * Pose the character. st: { speed01, grounded, vy, flying, dt, t }
 */
export function animateCharacter(r, st) {
  const { dt } = st;
  const run = Math.min(1, st.speed01);
  r.phase += dt * (6 + 8 * run) * (run > 0.05 ? 1 : 0.3);
  const sw = Math.sin(r.phase);
  const k = 1 - Math.exp(-14 * dt);
  const lerp = (o, prop, v) => (o.rotation[prop] += (v - o.rotation[prop]) * k);

  let legA = 0, armA = 0, armZ = 0.08, bodyPitch = 0, bob = 0;
  if (st.flying) {
    bodyPitch = 0.25 + 0.6 * run;
    legA = 0.15;
    armA = -2.6 * run;
    armZ = 0.15;
  } else if (!st.grounded) {
    legA = st.vy > 0 ? -0.6 : 0.25;
    armA = st.vy > 0 ? -2.4 : -1.4;
    armZ = 0.5;
  } else if (run > 0.05) {
    legA = sw * 0.9 * run;
    armA = -sw * 0.9 * run;
    bob = Math.abs(Math.cos(r.phase)) * 0.07 * run;
    bodyPitch = 0.12 * run;
  } else {
    bob = Math.sin(st.t * 2.2) * 0.015;
  }
  lerp(r.legs[0], 'x', st.grounded || st.flying ? legA : legA);
  lerp(r.legs[1], 'x', st.grounded ? -legA : st.flying ? legA * 0.5 : legA * 0.6);
  lerp(r.arms[0], 'x', armA);
  lerp(r.arms[1], 'x', st.grounded ? -armA : armA);
  lerp(r.arms[0], 'z', -armZ);
  lerp(r.arms[1], 'z', armZ);
  lerp(r.body, 'x', bodyPitch);
  r.body.position.y += (bob - r.body.position.y) * k;

  for (const c of r.capes) {
    const target = -(0.12 + run * 0.9 + (st.grounded ? 0 : 0.35) + (st.flying ? 0.4 : 0)) - Math.sin(st.t * 9) * 0.06 * (0.3 + run);
    c.rotation.x += (target - c.rotation.x) * (1 - Math.exp(-8 * dt));
  }
  for (const s of r.spinners) {
    s.rotation.y += dt * 2;
    s.children.forEach((c) => (c.position.y = Math.sin(st.t * 2 + c.userData.phase * 1.3) * 0.4));
  }
}
