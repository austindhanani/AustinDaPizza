// ============================================================================
// Procedural 3D models: reindeer, sleighs, Santa avatars, elves, presents.
// Cartoon proportions with physically-based materials.
// ============================================================================
import * as THREE from 'three';
import { glowTexture, stripeTexture, woodTexture, gingerTexture, goldTexture, floralTexture, flakePatternTexture, presentTexture, sparkleTexture } from './textures.js';
import { MAX_TEAM, REINDEER_BY_ID } from './data.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merge a group's direct, non-animated mesh children that share a material into
 * one mesh each. A reindeer goes from ~50 separate draws to ~15.
 */
export function mergeStaticChildren(group, exclude = new Set()) {
  const buckets = new Map(), victims = [];
  for (const ch of group.children) {
    if (!ch.isMesh || ch.isInstancedMesh || exclude.has(ch) || ch.children.length || Array.isArray(ch.material) || ch.material.isShaderMaterial) continue;
    ch.updateMatrix();
    const key = ch.material.uuid + '|' + ch.castShadow;
    if (!buckets.has(key)) buckets.set(key, { mat: ch.material, cast: ch.castShadow, items: [] });
    buckets.get(key).items.push(ch);
  }
  for (const b of buckets.values()) {
    if (b.items.length < 2) continue;
    const geos = b.items.map(ch => {
      const g = ch.geometry.index ? ch.geometry.toNonIndexed() : ch.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {};
      return g.applyMatrix4(ch.matrix);
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach(g => g.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat); m.castShadow = b.cast; m.userData.mergedTube = true;
    group.add(m);
    victims.push(...b.items);
  }
  victims.forEach(v => group.remove(v));
  return group;
}

const V3 = THREE.Vector3;
const matCache = new Map();
export function std(color, o = {}) {
  const key = [color, o.r, o.m, o.e, o.ei, o.map?.uuid, o.t, o.o, o.side, o.flat].join('|');
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: o.r ?? 0.7, metalness: o.m ?? 0,
    emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, map: o.map || null,
    transparent: !!o.t, opacity: o.o ?? 1, side: o.side ?? THREE.FrontSide, flatShading: !!o.flat,
  });
  matCache.set(key, m);
  return m;
}
export function basic(color, o = {}) {
  const key = 'b' + [color, o.t, o.o, o.add].join('|');
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshBasicMaterial({ color, transparent: !!o.t || !!o.add, opacity: o.o ?? 1, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !o.add });
  matCache.set(key, m);
  return m;
}

export function mesh(geo, material, { cast = true, recv = false } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
const geoCache = new Map();
function G(key, fn) { if (!geoCache.has(key)) geoCache.set(key, fn()); return geoCache.get(key); }
const sphere = (r, ws = 16, hs = 12) => G(`s${r}${ws}${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
const cyl = (rt, rb, h, s = 12) => G(`c${rt}${rb}${h}${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const box = (w, h, d) => G(`b${w}${h}${d}`, () => new THREE.BoxGeometry(w, h, d));
const torus = (r, t, rs = 8, ts = 24) => G(`t${r}${t}${rs}${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts));
const cone = (r, h, s = 16) => G(`k${r}${h}${s}`, () => new THREE.ConeGeometry(r, h, s));

export function glowSprite(color, scale = 1, opacity = 0.9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(scale);
  return s;
}

function darken(c, k) { return new THREE.Color(c).multiplyScalar(k).getHex(); }
function lighten(c, k) { return new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHex(); }

function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, 0.25 * s);
  h.bezierCurveTo(0, 0.3 * s, -0.05 * s, 0.4 * s, -0.2 * s, 0.4 * s);
  h.bezierCurveTo(-0.45 * s, 0.4 * s, -0.45 * s, 0.1 * s, -0.45 * s, 0.1 * s);
  h.bezierCurveTo(-0.45 * s, -0.1 * s, -0.25 * s, -0.3 * s, 0, -0.45 * s);
  h.bezierCurveTo(0.25 * s, -0.3 * s, 0.45 * s, -0.1 * s, 0.45 * s, 0.1 * s);
  h.bezierCurveTo(0.45 * s, 0.1 * s, 0.45 * s, 0.4 * s, 0.2 * s, 0.4 * s);
  h.bezierCurveTo(0.05 * s, 0.4 * s, 0, 0.3 * s, 0, 0.25 * s);
  return h;
}
function boltShape(s = 1) {
  const b = new THREE.Shape();
  const p = [[0, 0.5], [0.25, 0.5], [0.06, 0.1], [0.24, 0.1], [-0.16, -0.5], [0, -0.04], [-0.18, -0.04]];
  b.moveTo(p[0][0] * s, p[0][1] * s); p.slice(1).forEach(q => b.lineTo(q[0] * s, q[1] * s)); b.closePath();
  return b;
}
function starShape(r = 0.1) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  return s;
}
export { starShape };

// ---- Aura particles ------------------------------------------------------------
function makeAura(color, count, radius = 1.0, rainbow = false, yCenter = 1.2) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), seeds = new Float32Array(count * 3), cols = new Float32Array(count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = Math.random() * Math.PI * 2; seeds[i * 3 + 1] = Math.random(); seeds[i * 3 + 2] = 0.6 + Math.random() * 0.6;
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.PointsMaterial({ size: 0.16, map: sparkleTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
  const pts = new THREE.Points(geo, m);
  pts.frustumCulled = false;
  const tmp = new THREE.Color();
  pts.userData.update = (t) => {
    for (let i = 0; i < count; i++) {
      const a = seeds[i * 3] + t * 0.6 * seeds[i * 3 + 2];
      const life = (seeds[i * 3 + 1] + t * 0.25 * seeds[i * 3 + 2]) % 1;
      const r = radius * (0.55 + 0.45 * Math.sin(a * 2.3));
      pos[i * 3] = Math.cos(a) * r * 0.7;
      pos[i * 3 + 1] = yCenter - 0.6 + life * 1.8;
      pos[i * 3 + 2] = Math.sin(a) * r;
      if (rainbow) { tmp.setHSL((seeds[i * 3] / 6.28 + t * 0.1) % 1, 0.9, 0.65); cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b; }
    }
    geo.attributes.position.needsUpdate = true;
    if (rainbow) geo.attributes.color.needsUpdate = true;
  };
  return pts;
}

// ---- Antlers ---------------------------------------------------------------------
const ANTLERS = {
  classic: { beam: [[0, 0, 0], [0.1, 0.18, -0.06], [0.22, 0.36, -0.04], [0.28, 0.55, 0.06]], tines: [[0.35, [0, 1, 0.6], 0.18], [0.65, [0.2, 1, 0.5], 0.16], [0.92, [-0.3, 1, 0.2], 0.12]] },
  tall: { beam: [[0, 0, 0], [0.06, 0.22, -0.05], [0.14, 0.48, -0.04], [0.18, 0.75, 0.05]], tines: [[0.3, [0.2, 1, 0.7], 0.16], [0.6, [-0.1, 1, 0.6], 0.18], [0.85, [0.4, 1, 0.3], 0.14]] },
  wide: { beam: [[0, 0, 0], [0.18, 0.12, -0.04], [0.38, 0.28, -0.02], [0.5, 0.45, 0.08]], tines: [[0.3, [0, 1, 0.4], 0.2], [0.55, [0.1, 1, 0.3], 0.22], [0.8, [0.2, 1, 0.2], 0.18], [1.0, [0.4, 0.6, 0.3], 0.1]] },
  swept: { beam: [[0, 0, 0], [0.08, 0.15, -0.12], [0.18, 0.32, -0.3], [0.26, 0.5, -0.42]], tines: [[0.4, [0.1, 1, 0.3], 0.16], [0.7, [0.2, 1, 0.1], 0.16], [1.0, [0.2, 0.5, -0.3], 0.08]] },
  crystal: { beam: [[0, 0, 0], [0.08, 0.22, -0.05], [0.18, 0.46, -0.03], [0.24, 0.7, 0.06]], tines: [[0.3, [0.3, 1, 0.6], 0.17], [0.55, [-0.1, 1, 0.5], 0.2], [0.8, [0.5, 1, 0.3], 0.15]], crystals: true },
  royal: { beam: [[0, 0, 0], [0.16, 0.16, -0.05], [0.34, 0.36, -0.02], [0.46, 0.6, 0.08]], tines: [[0.22, [0, 1, 0.7], 0.2], [0.42, [0.05, 1, 0.5], 0.24], [0.62, [0.15, 1, 0.3], 0.22], [0.82, [0.3, 1, 0.2], 0.18], [1.0, [0.2, 1, 0.1], 0.12]] },
};
function buildAntler(L, side) {
  const cfg = ANTLERS[L.antlerStyle] || ANTLERS.classic;
  const size = L.antlerSize || 1;
  const m = L.antlerGlow ? std(L.antler, { e: L.antlerGlow, ei: 0.7, r: 0.4, m: L.antlerStyle === 'royal' ? 0.6 : 0.1 }) : std(L.antler, { r: 0.6 });
  const grp = new THREE.Group();
  const pts = cfg.beam.map(p => new V3(p[0], p[1], p[2]).multiplyScalar(size));
  const curve = new THREE.CatmullRomCurve3(pts);
  grp.add(mesh(new THREE.TubeGeometry(curve, 12, 0.036 * Math.sqrt(size), 6), m));
  const tip = mesh(sphere(0.036 * Math.sqrt(size), 8, 6), m); tip.position.copy(pts[pts.length - 1]); grp.add(tip);
  for (const [t, d, len] of cfg.tines) {
    const start = curve.getPoint(Math.min(1, t));
    const end = start.clone().add(new V3(...d).normalize().multiplyScalar(len * size));
    grp.add(mesh(new THREE.TubeGeometry(new THREE.LineCurve3(start, end), 2, 0.025 * Math.sqrt(size), 5), m));
    if (cfg.crystals) {
      const c = mesh(G('oct', () => new THREE.OctahedronGeometry(0.06)), std(0xcff6ff, { e: L.antlerGlow || 0x6fe3ff, ei: 1.2, r: 0.1, m: 0.2, t: true, o: 0.9 }));
      c.position.copy(end); c.scale.set(0.7, 1.4, 0.7); grp.add(c);
    } else {
      const s = mesh(sphere(0.025 * Math.sqrt(size), 6, 5), m); s.position.copy(end); grp.add(s);
    }
  }
  grp.scale.x = side;
  return grp;
}

// ---- Reindeer ----------------------------------------------------------------------
export function buildReindeer(def, { aura = true, scale = 1 } = {}) {
  const L = def.look;
  const root = new THREE.Group();
  const g = new THREE.Group(); root.add(g);
  const coat = std(L.coat, { r: 0.85 });
  const belly = std(L.belly, { r: 0.9 });
  const lower = std(L.socks ?? darken(L.coat, 0.75), { r: 0.85 });
  const hoof = std(0x2a2220, { r: 0.45 });

  const body = mesh(G('rbody', () => new THREE.CapsuleGeometry(0.42, 0.75, 8, 18)), coat);
  body.rotation.x = Math.PI / 2; body.scale.set(0.95, 1, 0.9); body.position.set(0, 1.05, 0); g.add(body);
  const bel = mesh(sphere(0.4), belly); bel.scale.set(0.82, 0.6, 1.45); bel.position.set(0, 0.88, 0.05); g.add(bel);
  const chest = mesh(sphere(0.34), belly); chest.scale.set(1, 1.1, 0.8); chest.position.set(0, 1.12, 0.62); g.add(chest);
  const neck = mesh(cyl(0.17, 0.26, 0.78), coat); neck.rotation.x = 0.55; neck.position.set(0, 1.5, 0.72); g.add(neck);

  // head
  const head = new THREE.Group(); head.position.set(0, 1.92, 0.98); g.add(head);
  const skull = mesh(sphere(0.25), coat); skull.scale.set(0.85, 0.9, 1.05); head.add(skull);
  const snout = mesh(sphere(0.16), std(lighten(L.coat, 0.25), { r: 0.9 })); snout.scale.set(0.9, 0.8, 1.25); snout.position.set(0, -0.07, 0.24); head.add(snout);
  const noseM = L.noseGlow ? std(L.nose, { e: 0xff0000, ei: 2.2, r: 0.3 }) : std(L.nose, { r: 0.3 });
  const nose = mesh(sphere(L.noseGlow ? 0.085 : 0.07), noseM); nose.position.set(0, -0.04, 0.44); head.add(nose);
  if (L.noseGlow) {
    const gl = glowSprite(0xff2a2a, 1.1, 0.95); gl.position.copy(nose.position); head.add(gl);
    root.userData.noseGlow = gl;
  }
  const eyeW = std(0xffffff, { r: 0.3 });
  const pupilM = L.eyeGlow ? std(0x101018, { e: L.eyeGlow, ei: 1.0 }) : std(0x111111, { r: 0.2 });
  for (const s of [-1, 1]) {
    const e = mesh(sphere(0.06, 12, 10), eyeW, { cast: false }); e.position.set(0.12 * s, 0.06, 0.17); head.add(e);
    const p = mesh(sphere(0.038, 10, 8), pupilM, { cast: false }); p.position.set(0.135 * s, 0.065, 0.215); head.add(p);
    const hl = mesh(sphere(0.012, 6, 4), basic(0xffffff), { cast: false }); hl.position.set(0.125 * s, 0.085, 0.245); head.add(hl);
    if (L.lashes) { const la = mesh(box(0.07, 0.012, 0.02), std(0x111111), { cast: false }); la.position.set(0.13 * s, 0.115, 0.2); la.rotation.z = -0.3 * s; head.add(la); }
    const ear = mesh(sphere(0.1, 10, 8), coat); ear.scale.set(0.45, 1, 0.25); ear.position.set(0.21 * s, 0.12, -0.02); ear.rotation.z = -1.0 * s; head.add(ear);
    const inner = mesh(sphere(0.07, 8, 6), std(0xe8a0a0), { cast: false }); inner.scale.set(0.35, 0.8, 0.15); inner.position.set(0.215 * s, 0.12, 0.0); inner.rotation.z = -1.0 * s; head.add(inner);
    const ant = buildAntler(L, s); ant.position.set(0.09 * s, 0.18, -0.04); head.add(ant);
    if (s === -1) root.userData.earL = ear; else root.userData.earR = ear;
  }

  // legs
  const legs = [];
  for (const [x, z] of [[-0.24, 0.48], [0.24, 0.48], [-0.24, -0.5], [0.24, -0.5]]) {
    const hip = new THREE.Group(); hip.position.set(x, 0.98, z); g.add(hip);
    const up = mesh(cyl(0.1, 0.075, 0.5), coat); up.position.y = -0.25; hip.add(up);
    const knee = new THREE.Group(); knee.position.y = -0.48; hip.add(knee);
    const lo = mesh(cyl(0.065, 0.055, 0.42), lower); lo.position.y = -0.21; knee.add(lo);
    const h = mesh(cyl(0.065, 0.08, 0.1), hoof); h.position.y = -0.45; knee.add(h);
    legs.push({ hip, knee, front: z > 0, side: x });
  }
  // tail
  const tail = mesh(sphere(0.12, 10, 8), belly); tail.scale.set(0.8, 1.1, 0.6); tail.position.set(0, 1.22, -0.84); tail.rotation.x = -0.5; g.add(tail);

  // markings
  const mk = L.markings;
  if (mk) {
    const mm = ['stars', 'bolts', 'frost'].includes(mk.type) ? std(mk.color, { e: mk.color, ei: 1.1, r: 0.4 }) : std(mk.color, { r: 0.8 });
    if (mk.type === 'blaze') {
      const b = mesh(sphere(0.09, 10, 8), mm, { cast: false }); b.scale.set(0.45, 1.5, 0.5); b.position.set(0, 0.05, 0.2); b.rotation.x = 0.6; head.add(b);
      const a = mesh(cone(0.07, 0.1, 3), mm, { cast: false }); a.position.set(0, 0.2, 0.15); a.rotation.x = -0.4; head.add(a);
    } else if (mk.type === 'spots') {
      const rnd = mulberry(7);
      for (let i = 0; i < 14; i++) {
        const phi = (rnd() - 0.5) * 2.4, z = -0.7 + rnd() * 1.1;
        const s = mesh(sphere(0.055, 8, 6), mm, { cast: false });
        s.position.set(Math.sin(phi) * 0.39, 1.05 + Math.cos(phi) * 0.37, z); s.scale.set(1, 0.6, 1); g.add(s);
      }
    } else if (mk.type === 'hearts' || mk.type === 'bolts' || mk.type === 'stars') {
      const geo = mk.type === 'hearts' ? G('heart', () => new THREE.ShapeGeometry(heartShape(0.28)))
        : mk.type === 'bolts' ? G('bolt', () => new THREE.ShapeGeometry(boltShape(0.42))) : G('star', () => new THREE.ShapeGeometry(starShape(0.07)));
      const spots = mk.type === 'stars' ? [[0.1, 0.25], [-0.35, 0.1], [0.4, -0.05], [-0.1, -0.12], [-0.55, 0.2], [0.25, 0.05]] : mk.type === 'bolts' ? [[0.05, 0.02]] : [[0.15, 0.08], [-0.35, 0.0], [-0.1, -0.12]];
      const shapeMat = new THREE.MeshStandardMaterial({ color: mk.color, emissive: mm.emissive, emissiveIntensity: mm.emissiveIntensity, side: THREE.DoubleSide, roughness: 0.5 });
      for (const s of [-1, 1]) for (const [z, y] of spots) {
        const m = new THREE.Mesh(geo, shapeMat);
        m.position.set(0.405 * s, 1.08 + y, z); m.rotation.y = s * Math.PI / 2; g.add(m);
      }
      if (mk.type === 'stars') for (let i = 0; i < 5; i++) { const st = mesh(G('starTop', () => new THREE.ShapeGeometry(starShape(0.05))), mm, { cast: false }); st.position.set((i - 2) * 0.09, 1.44, -0.4 + i * 0.18); st.rotation.x = -Math.PI / 2; g.add(st); }
    } else if (mk.type === 'racing') {
      for (const s of [-1, 1]) { const b = mesh(box(0.07, 0.03, 0.95), mm, { cast: false }); b.position.set(0.09 * s, 1.425, 0); g.add(b); }
      for (const s of [-1, 1]) { const b = mesh(box(0.02, 0.06, 0.9), mm, { cast: false }); b.position.set(0.4 * s, 1.05, 0); g.add(b); }
    } else if (mk.type === 'frost') {
      const rnd = mulberry(3);
      const om = std(0xdff8ff, { e: mk.color, ei: 1.0, r: 0.1, t: true, o: 0.9 });
      for (let i = 0; i < 12; i++) {
        const phi = (rnd() - 0.5) * 2.6, z = -0.7 + rnd() * 1.2;
        const c = mesh(G('oct2', () => new THREE.OctahedronGeometry(0.05)), om, { cast: false });
        c.position.set(Math.sin(phi) * 0.4, 1.05 + Math.cos(phi) * 0.37, z); c.scale.set(0.6, 1.3, 0.6); c.rotation.z = -phi; g.add(c);
      }
    }
  }

  // accessories
  for (const a of (L.acc || [])) addReindeerAccessory(a, g, head);

  // aura
  let auraPts = null;
  if (aura && L.aura) { auraPts = makeAura(L.aura.color, L.aura.count, 0.9, L.aura.rainbow); g.add(auraPts); }

  mergeStaticChildren(g, new Set([tail]));
  mergeStaticChildren(head, new Set([root.userData.earL, root.userData.earR]));
  root.scale.setScalar(scale);
  root.userData.def = def;
  root.userData.dynamic = true;
  const phaseOff = Math.random() * 10;
  root.userData.update = (t, mode = 'idle', speed = 1) => {
    const tt = t + phaseOff;
    if (mode === 'run') {
      const f = tt * (6 + speed * 6);
      for (const l of legs) {
        const ph = f + (l.front ? 0 : Math.PI * 0.9) + (l.side > 0 ? 0.35 : 0);
        l.hip.rotation.x = Math.sin(ph) * 0.75 * Math.min(1, speed + 0.2);
        l.knee.rotation.x = Math.max(0, Math.cos(ph)) * (l.front ? -0.9 : 0.9) * Math.min(1, speed + 0.2);
      }
      g.position.y = Math.abs(Math.sin(f)) * 0.08 * speed;
      g.rotation.x = Math.sin(f) * 0.04 * speed;
      head.rotation.x = Math.sin(f + 1) * 0.08;
    } else if (mode === 'fly') {
      const f = tt * 5;
      for (const l of legs) {
        const base = l.front ? -0.95 : 0.85;
        l.hip.rotation.x = base + Math.sin(f + (l.front ? 0 : 1.5) + l.side) * 0.25 * (0.4 + speed);
        l.knee.rotation.x = l.front ? 1.25 + Math.sin(f) * 0.2 : -0.5 + Math.sin(f + 1) * 0.2;
      }
      g.position.y = Math.sin(tt * 2.2) * 0.12;
      g.rotation.x = -0.08 + Math.sin(tt * 2.2 + 0.5) * 0.05;
      head.rotation.x = -0.15 + Math.sin(tt * 2.2) * 0.06;
    } else {
      for (const l of legs) { l.hip.rotation.x *= 0.9; l.knee.rotation.x *= 0.9; }
      g.position.y = Math.sin(tt * 1.6) * 0.012; g.rotation.x = 0;
      head.rotation.x = Math.sin(tt * 0.7) * 0.06 + (Math.sin(tt * 0.23) > 0.92 ? 0.35 : 0);
      head.rotation.y = Math.sin(tt * 0.4) * 0.15;
    }
    tail.rotation.y = Math.sin(tt * 6) * 0.3;
    const twitch = Math.sin(tt * 0.9) > 0.97 ? Math.sin(tt * 40) * 0.25 : 0;
    root.userData.earL.rotation.z = 1.0 + twitch; root.userData.earR.rotation.z = -1.0 - twitch;
    if (root.userData.noseGlow) root.userData.noseGlow.material.opacity = 0.75 + Math.sin(tt * 4) * 0.2;
    if (auraPts) auraPts.userData.update(tt);
  };
  return root;
}

function addReindeerAccessory(a, g, head) {
  const NECK_TILT = 0.55 - Math.PI / 2;
  if (a.type === 'scarf') {
    const m = std(a.color, { map: stripeTexture(a.color, a.stripe ?? 0xffffff, 6, false), r: 0.9 });
    const t = mesh(torus(0.235, 0.075, 10, 24), m); t.position.set(0, 1.45, 0.69); t.rotation.x = NECK_TILT; g.add(t);
    const tail = mesh(box(0.14, 0.42, 0.05), m); tail.position.set(0.14, 1.28, 0.88); tail.rotation.set(0.3, 0.3, 0.15); g.add(tail);
  } else if (a.type === 'collar') {
    const m = std(a.color, { r: 0.4, m: a.bells ? 0.5 : 0.1 });
    const t = mesh(torus(0.25, 0.035, 8, 24), m); t.position.set(0, 1.36, 0.63); t.rotation.x = NECK_TILT; g.add(t);
    if (a.bells) {
      const bm = std(0xf2c94c, { r: 0.25, m: 0.9 });
      for (const [x, y, z] of [[0, 1.2, 0.84], [-0.16, 1.24, 0.78], [0.16, 1.24, 0.78]]) { const b = mesh(sphere(0.055, 10, 8), bm); b.position.set(x, y, z); g.add(b); }
    }
    if (a.heart) { const h = mesh(G('heart2', () => new THREE.ExtrudeGeometry(heartShape(0.3), { depth: 0.03, bevelEnabled: false })), std(0xff3f7f, { e: 0xff3f7f, ei: 0.5 })); h.position.set(0, 1.18, 0.86); h.rotation.x = 0.3; g.add(h); }
  } else if (a.type === 'bow' || a.type === 'ribbon') {
    const m = std(a.color, { r: 0.5 });
    const grp = new THREE.Group();
    for (const s of [-1, 1]) { const l = mesh(sphere(0.07, 10, 8), m); l.scale.set(1.3, 0.8, 0.5); l.position.x = 0.08 * s; l.rotation.z = 0.4 * s; grp.add(l); }
    const k = mesh(sphere(0.04, 8, 6), m); grp.add(k);
    if (a.type === 'bow') { grp.position.set(0.1, 0.2, 0.02); grp.rotation.z = -0.3; head.add(grp); }
    else { grp.position.set(0, 1.32, -0.86); grp.scale.setScalar(0.8); g.add(grp); }
  } else if (a.type === 'blanket' || a.type === 'santacoat' || a.type === 'armor') {
    const isArmor = a.type === 'armor';
    const m = isArmor ? std(a.color, { r: 0.3, m: 0.85 }) : std(a.color, { r: 0.75, side: THREE.DoubleSide });
    const bl = mesh(G('blanket', () => new THREE.CylinderGeometry(0.455, 0.455, 0.92, 24, 1, true, Math.PI - 1.15, 2.3)), m);
    bl.rotation.x = Math.PI / 2; bl.position.set(0, 1.05, -0.05); bl.scale.set(0.97, 1, 0.92); g.add(bl);
    const trimC = a.trim ?? 0xffffff;
    const tm = a.type === 'santacoat' ? std(trimC, { r: 1 }) : std(trimC, { r: 0.35, m: 0.6 });
    const tr = a.type === 'santacoat' ? 0.05 : 0.025;
    for (const s of [-1, 1]) {
      const b = mesh(G('trimbar' + tr, () => new THREE.CylinderGeometry(tr, tr, 0.94, 8)), tm);
      b.rotation.x = Math.PI / 2; b.position.set(0.415 * s, 1.05 + 0.18, -0.05); g.add(b);
    }
    if (a.type === 'santacoat') {
      const belt = mesh(torus(0.42, 0.04, 8, 28), std(0x151515, { r: 0.4 })); belt.position.set(0, 1.05, -0.1); belt.scale.set(0.97, 0.93, 1); g.add(belt);
      for (const s of [-1, 1]) { const bk = mesh(box(0.04, 0.12, 0.14), std(0xf2c94c, { m: 0.9, r: 0.25 })); bk.position.set(0.415 * s, 1.05, -0.1); g.add(bk); }
    }
    if (isArmor) {
      const plate = mesh(sphere(0.36, 16, 12), m); plate.scale.set(1.05, 1.1, 0.7); plate.position.set(0, 1.12, 0.68); g.add(plate);
      const gem = mesh(G('oct3', () => new THREE.OctahedronGeometry(0.07)), std(0xff2a4a, { e: 0xff2a4a, ei: 1.2 })); gem.position.set(0, 1.18, 0.94); g.add(gem);
      const crest = mesh(box(0.05, 0.05, 0.3), m); crest.position.set(0, 0.2, 0.08); head.add(crest);
    }
  } else if (a.type === 'hat') {
    const grp = new THREE.Group(); grp.position.set(0.02, 0.2, -0.02); grp.rotation.set(-0.15, 0, -0.35); head.add(grp);
    const c = mesh(cone(0.17, 0.42, 18), std(0xd4141f, { r: 0.8 })); c.position.y = 0.23; grp.add(c);
    const br = mesh(torus(0.16, 0.055, 10, 24), std(0xffffff, { r: 1 })); br.rotation.x = Math.PI / 2; br.position.y = 0.03; grp.add(br);
    const pp = mesh(sphere(0.065, 10, 8), std(0xffffff, { r: 1 })); pp.position.set(0.0, 0.46, 0); grp.add(pp);
  } else if (a.type === 'goggles') {
    const fm = std(a.color, { r: 0.3, m: 0.6 });
    const lm = std(0x3fd0ff, { r: 0.05, m: 0.3, e: 0x1a6080, ei: 0.6 });
    for (const s of [-1, 1]) {
      const f = mesh(torus(0.065, 0.02, 8, 16), fm); f.position.set(0.09 * s, 0.14, 0.2); f.rotation.x = -0.3; head.add(f);
      const l = mesh(G('lens', () => new THREE.CircleGeometry(0.06, 16)), lm, { cast: false }); l.position.set(0.09 * s, 0.145, 0.21); l.rotation.x = -0.3; head.add(l);
    }
    const strap = mesh(torus(0.24, 0.018, 6, 24), std(0x222222)); strap.position.set(0, 0.13, 0.0); strap.rotation.x = Math.PI / 2 - 0.3; head.add(strap);
  } else if (a.type === 'harness') {
    const m = std(a.color, { r: 0.5 });
    const strap = mesh(torus(0.43, 0.035, 8, 28), m); strap.position.set(0, 1.05, 0.3); strap.scale.set(0.97, 0.92, 1); g.add(strap);
    const bm = std(0xf2c94c, { r: 0.25, m: 0.9 });
    for (let i = 0; i < 5; i++) { const ang = -0.9 + i * 0.45; const b = mesh(sphere(0.04, 8, 6), bm); b.position.set(Math.sin(ang) * 0.43, 1.05 + Math.cos(ang) * 0.39, 0.3); g.add(b); }
  }
}

// ---- Sleigh -------------------------------------------------------------------------
function sleighSideShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.1, 0.25);
  s.lineTo(1.0, 0.25);
  s.quadraticCurveTo(1.45, 0.3, 1.45, 0.75);
  s.quadraticCurveTo(1.45, 1.05, 1.2, 1.0);
  s.quadraticCurveTo(1.0, 0.95, 0.95, 0.72);
  s.lineTo(0.3, 0.66);
  s.quadraticCurveTo(-0.6, 0.66, -0.9, 1.1);
  s.quadraticCurveTo(-1.05, 1.45, -1.3, 1.35);
  s.quadraticCurveTo(-1.38, 1.0, -1.1, 0.25);
  return s;
}

function sleighBodyMaterial(st) {
  switch (st.pattern) {
    case 'candy': return std(0xffffff, { map: stripeTexture(0xffffff, 0xe41f2f, 4, true), r: 0.3 });
    case 'wood': return std(0xffffff, { map: woodTexture(st.body), r: 0.6 });
    case 'ginger': return std(0xffffff, { map: gingerTexture(), r: 0.8 });
    case 'ice': return std(st.body, { r: 0.08, m: 0.1, e: 0x1f5f8f, ei: 0.55, t: true, o: 0.82 });
    case 'gold': return std(0xffffff, { map: goldTexture(), r: 0.28, m: 0.85, e: 0x3a2800, ei: 0.4 });
    default: return std(st.body, { r: 0.3, m: 0.25 });
  }
}

export function buildSleigh(def) {
  const st = def.style;
  const g = new THREE.Group();
  const bodyM = sleighBodyMaterial(st);
  const trimM = st.pattern === 'ginger' ? std(st.trim, { r: 0.9 }) : std(st.trim, { r: 0.3, m: 0.7 });
  const seatM = std(st.seat, { r: 0.95 });
  const runM = st.glow ? std(st.runner, { r: 0.25, m: 0.8, e: st.glow, ei: 0.8 }) : std(st.runner, { r: 0.3, m: 0.8 });
  const innerM = st.pattern === 'ice' ? bodyM : std(darken(st.body === 0xffffff ? 0xe41f2f : st.body, 0.6), { r: 0.7 });

  const sideGeo = G('sleighSide', () => {
    const geo = new THREE.ExtrudeGeometry(sleighSideShape(), { depth: 0.1, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 16 });
    geo.rotateY(-Math.PI / 2);
    return geo;
  });
  for (const s of [-1, 1]) {
    const side = mesh(sideGeo, bodyM); side.position.x = s > 0 ? 0.72 : -0.62; g.add(side);
  }
  const floor = mesh(box(1.34, 0.1, 2.2), innerM); floor.position.set(0, 0.3, -0.05); g.add(floor);
  const front = mesh(box(1.34, 0.5, 0.08), bodyM); front.position.set(0, 0.52, 1.0); g.add(front);
  const back = mesh(box(1.34, 0.95, 0.08), bodyM); back.position.set(0, 0.78, -1.1); g.add(back);
  const seat = mesh(box(1.24, 0.22, 0.72), seatM); seat.position.set(0, 0.47, -0.6); g.add(seat);
  const rest = mesh(box(1.24, 0.6, 0.14), seatM); rest.position.set(0, 0.85, -0.98); rest.rotation.x = -0.12; g.add(rest);
  for (const s of [-1, 1]) { const pil = mesh(sphere(0.12, 10, 8), seatM); pil.scale.set(1, 0.7, 0.7); pil.position.set(0.48 * s, 0.68, -0.75); g.add(pil); }
  // gold trim along the top edge
  const trimPts = [[1.2, 1.0], [0.97, 0.75], [0.3, 0.68], [-0.6, 0.72], [-0.92, 1.12], [-1.2, 1.4], [-1.32, 1.3]];
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3(trimPts.map(([z, y]) => new V3(0.75 * s, y, z)));
    g.add(mesh(new THREE.TubeGeometry(c, 40, 0.04, 6), trimM));
  }
  // runners
  const runPts = [[-1.45, 0.05], [-1.0, 0], [1.0, 0], [1.55, 0.1], [1.78, 0.42], [1.6, 0.62], [1.42, 0.5]];
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3(runPts.map(([z, y]) => new V3(0.62 * s, y, z)));
    g.add(mesh(new THREE.TubeGeometry(c, 48, 0.05, 8), runM));
    for (const z of [-0.9, -0.1, 0.7]) { const p = mesh(cyl(0.03, 0.03, 0.3, 6), runM); p.position.set(0.62 * s, 0.15, z); g.add(p); }
  }
  // tow pole
  const pole = mesh(cyl(0.04, 0.04, 1.0, 6), std(0x6b4423)); pole.rotation.x = Math.PI / 2; pole.position.set(0, 0.35, 1.55); g.add(pole);
  // sack of gifts
  const sack = mesh(sphere(0.38, 14, 12), std(0x8a5a2e, { r: 1 })); sack.scale.set(1, 1.15, 0.9); sack.position.set(0.15, 0.72, 0.45); g.add(sack);
  const tie = mesh(cyl(0.08, 0.14, 0.18), std(0x6b4423, { r: 1 })); tie.position.set(0.15, 1.15, 0.45); g.add(tie);
  for (const [x, y, z, c1, c2, sz] of [[-0.35, 0.5, 0.55, 0x2f8f4e, 0xffd35a, 0.32], [-0.3, 0.55, 0.2, 0x2a6fdb, 0xffffff, 0.26], [0.42, 0.45, 0.78, 0xe8203a, 0xffffff, 0.22]]) {
    const p = buildPresent(c1, c2, sz); p.position.set(x, y, z); p.rotation.y = x * 2; g.add(p);
  }

  // style extras
  const ex = st.extras || [];
  if (ex.includes('canes')) {
    for (const s of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(0, 0.5, 0), new V3(0, 0.72, 0.08), new V3(0, 0.7, 0.22), new V3(0, 0.6, 0.26)]);
      const cm = std(0xffffff, { map: stripeTexture(0xffffff, 0xe41f2f, 10, true), r: 0.3 });
      const m = mesh(new THREE.TubeGeometry(c, 20, 0.05, 8), cm); m.position.set(0.75 * s, 1.15, -1.15); m.rotation.y = s * 0.4; g.add(m);
    }
  }
  if (ex.includes('wreath')) {
    const w = mesh(torus(0.2, 0.07, 8, 20), std(0x1f6b34, { r: 0.9 })); w.position.set(0, 0.62, 1.06); g.add(w);
    const bm = std(0xe8203a, { r: 0.4 });
    for (let i = 0; i < 6; i++) { const b = mesh(sphere(0.03, 6, 5), bm); const a = i / 6 * Math.PI * 2; b.position.set(Math.cos(a) * 0.2, 0.62 + Math.sin(a) * 0.2, 1.12); g.add(b); }
    const bow = mesh(sphere(0.06, 8, 6), bm); bow.scale.set(1.8, 1, 0.6); bow.position.set(0, 0.42, 1.12); g.add(bow);
  }
  if (ex.includes('holly')) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) { const l = mesh(sphere(0.08, 6, 4), std(0x1f7a3a, { r: 0.6 })); l.scale.set(1.6, 0.25, 0.7); l.position.set(0.75 * s, 1.38, -1.18 + i * 0.07); l.rotation.y = i * 1.2; g.add(l); }
      for (let i = 0; i < 3; i++) { const b = mesh(sphere(0.035, 6, 5), std(0xe8203a, { r: 0.3 })); b.position.set(0.75 * s + (i - 1) * 0.04, 1.44, -1.18); g.add(b); }
    }
  }
  if (ex.includes('lanterns')) {
    for (const s of [-1, 1]) {
      const lg = new THREE.Group(); lg.position.set(0.75 * s, 1.12, 1.22);
      const frame = mesh(box(0.14, 0.2, 0.14), std(0x222222, { m: 0.8, r: 0.3 })); lg.add(frame);
      const glass = mesh(box(0.11, 0.16, 0.15), std(0xffe08a, { e: 0xffc44a, ei: 2 })); lg.add(glass);
      const glass2 = mesh(box(0.15, 0.16, 0.11), std(0xffe08a, { e: 0xffc44a, ei: 2 })); lg.add(glass2);
      const gl = glowSprite(0xffc44a, 0.9, 0.8); lg.add(gl);
      g.add(lg);
    }
  }
  if (ex.includes('gumdrops')) {
    const cols = [0xff3f7f, 0x5cd65c, 0xffd35a, 0x4aa8ff, 0xb06bff];
    let i = 0;
    for (const s of [-1, 1]) for (const z of [-0.9, -0.5, -0.1, 0.3, 0.7]) {
      const y = z < -0.6 ? 1.0 : 0.72;
      const d = mesh(G('gum', () => new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), std(cols[i++ % 5], { r: 0.25, e: 0x111111 }));
      d.position.set(0.75 * s, y + 0.03, z); g.add(d);
    }
    for (const s of [-1, 1]) { const gm = buildGingerman(); gm.position.set(0.78 * s, 0.55, -0.4); gm.rotation.y = s * Math.PI / 2; g.add(gm); }
  }
  if (ex.includes('crystals')) {
    const cm = std(0xdff8ff, { e: 0x6fe3ff, ei: 1.4, r: 0.05, t: true, o: 0.85 });
    const spots = [[0, 1.45, -1.15, 1.4], [-0.35, 1.35, -1.12, 1], [0.35, 1.35, -1.12, 1], [-0.62, 1.42, -1.2, 1.2], [0.62, 1.42, -1.2, 1.2], [0.75, 1.1, 1.22, 0.8], [-0.75, 1.1, 1.22, 0.8]];
    for (const [x, y, z, s] of spots) { const c = mesh(G('cry', () => new THREE.OctahedronGeometry(0.12)), cm); c.position.set(x, y, z); c.scale.set(0.6 * s, 1.8 * s, 0.6 * s); g.add(c); }
    const gl = glowSprite(0x6fe3ff, 3.5, 0.3); gl.position.set(0, 0.6, 0); g.add(gl);
  }
  if (ex.includes('gems')) {
    const cols = [0xff2a4a, 0x2aff8a, 0x2a8aff, 0xff2a4a, 0xb02aff];
    for (const s of [-1, 1]) cols.forEach((c, i) => {
      const gm = mesh(G('gem', () => new THREE.OctahedronGeometry(0.06)), std(c, { e: c, ei: 0.8, r: 0.1, m: 0.3 }));
      gm.position.set(0.8 * s, 0.48, -0.8 + i * 0.4); gm.scale.set(0.5, 1, 1); g.add(gm);
    });
  }
  if (ex.includes('crown')) {
    const cg = buildCrown(0.24); cg.position.set(0, 1.27, -1.12); g.add(cg);
  }
  mergeStaticChildren(g);
  g.userData.seat = new V3(0, 0.58, -0.6);
  g.userData.def = def;
  return g;
}

export function buildCrown(r = 0.2) {
  const g = new THREE.Group();
  const gm = std(0xffd35a, { r: 0.22, m: 0.95, e: 0x3a2800, ei: 0.5 });
  const band = mesh(new THREE.CylinderGeometry(r, r * 0.92, r * 0.6, 20, 1, true), std(0xffd35a, { r: 0.22, m: 0.95, e: 0x3a2800, ei: 0.5, side: THREE.DoubleSide }));
  band.position.y = r * 0.3; g.add(band);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const sp = mesh(cone(r * 0.18, r * 0.55, 6), gm); sp.position.set(Math.cos(a) * r * 0.95, r * 0.85, Math.sin(a) * r * 0.95); g.add(sp);
    const b = mesh(sphere(r * 0.08, 6, 5), gm); b.position.set(Math.cos(a) * r * 0.95, r * 1.15, Math.sin(a) * r * 0.95); g.add(b);
    const gem = mesh(sphere(r * 0.1, 8, 6), std([0xff2a4a, 0x2a8aff, 0x2aff8a][i % 3], { e: [0xff2a4a, 0x2a8aff, 0x2aff8a][i % 3], ei: 0.7, r: 0.1 }));
    gem.position.set(Math.cos(a + 0.5) * r * 1.0, r * 0.3, Math.sin(a + 0.5) * r * 1.0); g.add(gem);
  }
  const vel = mesh(sphere(r * 0.85, 12, 8), std(0x7a1a9a, { r: 1 })); vel.scale.y = 0.6; vel.position.y = r * 0.45; g.add(vel);
  return g;
}

function buildGingerman() {
  const g = new THREE.Group();
  const m = std(0xb8702e, { r: 0.9 });
  const b = mesh(sphere(0.08, 8, 6), m); b.scale.set(1, 1.2, 0.4); g.add(b);
  const h = mesh(sphere(0.06, 8, 6), m); h.scale.z = 0.4; h.position.y = 0.13; g.add(h);
  for (const s of [-1, 1]) {
    const a = mesh(sphere(0.035, 6, 4), m); a.scale.set(1.8, 1, 0.4); a.position.set(0.08 * s, 0.03, 0); g.add(a);
    const l = mesh(sphere(0.035, 6, 4), m); l.scale.set(1, 1.8, 0.4); l.position.set(0.04 * s, -0.11, 0); g.add(l);
  }
  return g;
}

// ---- Presents -----------------------------------------------------------------------
export function buildPresent(c1 = 0xe8203a, c2 = 0xffffff, size = 0.6, { golden = false } = {}) {
  const g = new THREE.Group();
  const bm = golden ? std(0xffd35a, { r: 0.2, m: 0.9, e: 0x6a4a00, ei: 0.6 }) : std(0xffffff, { map: presentTexture(c1, c2), r: 0.55 });
  const rm = golden ? std(0xffffff, { r: 0.3, m: 0.3, e: 0x444444 }) : std(c2, { r: 0.35, m: 0.2 });
  const b = mesh(box(size, size * 0.85, size), bm); b.position.y = size * 0.425; g.add(b);
  const r1 = mesh(box(size * 1.02, size * 0.87, size * 0.16), rm); r1.position.y = size * 0.425; g.add(r1);
  const r2 = mesh(box(size * 0.16, size * 0.87, size * 1.02), rm); r2.position.y = size * 0.425; g.add(r2);
  for (const s of [-1, 1]) {
    const loop = mesh(torus(size * 0.14, size * 0.04, 4, 8), rm); loop.position.set(size * 0.13 * s, size * 0.92, 0); loop.rotation.set(0, Math.PI / 2, s * 0.6); g.add(loop);
  }
  const k = mesh(sphere(size * 0.07, 8, 6), rm); k.position.y = size * 0.87; g.add(k);
  return mergeStaticChildren(g);
}

// ---- Santa Avatar -----------------------------------------------------------------------
export function buildAvatar(def) {
  const S = def.style;
  const root = new THREE.Group();
  const g = new THREE.Group(); root.add(g);
  const suitMap = S.pattern === 'snowflakes' ? flakePatternTexture(S.suit, S.trim) : S.summer ? floralTexture() : null;
  const suit = S.icy ? std(S.suit, { r: 0.1, m: 0.2, e: 0x1f6f9f, ei: 0.5, t: true, o: 0.88 }) : std(suitMap ? 0xffffff : S.suit, { r: 0.75, map: suitMap });
  const pants = S.summer ? std(0x2a6fdb, { r: 0.8 }) : S.icy ? suit : std(S.suit, { r: 0.75, map: suitMap });
  const trim = S.icy ? std(S.trim, { r: 0.2, e: 0x6fe3ff, ei: 0.4 }) : std(S.trim, { r: 1 });
  const skin = std(S.skin, { r: 0.7 });
  const beardM = std(S.beard, { r: 1 });
  const bootM = std(S.boots, { r: 0.4, m: 0.1 });
  const mitM = std(S.mittens ?? (S.spy ? 0x111111 : 0xffffff), { r: 0.8 });
  const parts = {};

  if (S.snowman) {
    const snow = std(0xffffff, { r: 0.95 });
    const b1 = mesh(sphere(0.46, 20, 16), snow); b1.position.y = 0.46; g.add(b1);
    const b2 = mesh(sphere(0.36, 20, 16), snow); b2.position.y = 1.12; g.add(b2);
    const belt = mesh(torus(0.355, 0.05, 8, 28), std(0x151515)); belt.rotation.x = Math.PI / 2; belt.position.y = 1.05; g.add(belt);
    const bk = mesh(box(0.16, 0.12, 0.06), std(0xf2c94c, { m: 0.9, r: 0.25 })); bk.position.set(0, 1.05, 0.36); g.add(bk);
    for (const y of [0.5, 0.7, 1.25]) { const c = mesh(sphere(0.04, 8, 6), std(0x111111)); c.position.set(0, y, y < 1 ? 0.44 : 0.34); g.add(c); }
    const scarf = mesh(torus(0.22, 0.07, 8, 20), std(0xffffff, { map: stripeTexture(0xe41f2f, 0xffffff, 6, false) })); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.45; g.add(scarf);
    const st = mesh(box(0.13, 0.4, 0.05), std(0xe41f2f)); st.position.set(0.15, 1.28, 0.24); st.rotation.z = 0.2; g.add(st);
    parts.bob = g;
  } else {
    // legs
    parts.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(0.17 * s, 0.86, 0); g.add(hip);
      const up = mesh(cyl(0.12, 0.11, 0.44), S.summer ? std(0x2a6fdb, { r: 0.8 }) : pants); up.position.y = -0.2; hip.add(up);
      const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
      const lo = mesh(cyl(0.1, 0.09, 0.32), S.summer ? skin : pants); lo.position.y = -0.14; knee.add(lo);
      if (S.summer) { const ff = mesh(box(0.16, 0.03, 0.3), std(0xff3f7f)); ff.position.set(0, -0.39, 0.05); knee.add(ff); }
      else {
        const boot = mesh(cyl(0.12, 0.13, 0.2), bootM); boot.position.y = -0.3; knee.add(boot);
        const toe = mesh(sphere(0.12, 10, 8), bootM); toe.scale.set(1, 0.6, 1.4); toe.position.set(0, -0.37, 0.08); knee.add(toe);
        if (!S.spy && !S.icy) { const cuff = mesh(torus(0.12, 0.04, 8, 16), trim); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.18; knee.add(cuff); }
      }
      parts.legs.push({ hip, knee });
    }
    // torso
    const belly = mesh(sphere(0.42, 20, 16), suit); belly.scale.set(1, 1.05, 0.95); belly.position.y = 1.18; g.add(belly);
    const chest = mesh(sphere(0.32, 16, 12), suit); chest.position.y = 1.5; g.add(chest);
    if (!S.summer && !S.spy) {
      const hem = mesh(torus(0.36, 0.07, 8, 28), trim); hem.rotation.x = Math.PI / 2; hem.position.y = 0.88; g.add(hem);
      const front = mesh(box(0.12, 0.62, 0.06), trim); front.position.set(0, 1.25, 0.39); front.rotation.x = -0.12; g.add(front);
    }
    if (S.spy) {
      const shirt = mesh(box(0.2, 0.5, 0.05), std(0xffffff)); shirt.position.set(0, 1.4, 0.36); shirt.rotation.x = -0.25; g.add(shirt);
      const tie = mesh(box(0.07, 0.42, 0.05), std(0xc8102e)); tie.position.set(0, 1.36, 0.39); tie.rotation.x = -0.22; g.add(tie);
    }
    const belt = mesh(torus(0.41, 0.055, 8, 28), std(S.belt, { r: 0.4, m: S.king ? 0.8 : 0 })); belt.rotation.x = Math.PI / 2; belt.position.y = 1.1; g.add(belt);
    const bk = mesh(box(0.18, 0.14, 0.06), std(S.buckle, { m: 0.9, r: 0.25 })); bk.position.set(0, 1.1, 0.43); g.add(bk);
    parts.bob = g;
  }

  // arms
  parts.arms = [];
  const shoulderY = S.snowman ? 1.25 : 1.52, shoulderX = S.snowman ? 0.33 : 0.38;
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(shoulderX * s, shoulderY, 0); g.add(sh);
    const armM = S.snowman ? std(0x5a3a1a, { r: 1 }) : suit;
    const up = mesh(cyl(S.snowman ? 0.035 : 0.1, S.snowman ? 0.035 : 0.09, 0.36), armM); up.position.y = -0.17; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    const fo = mesh(cyl(S.snowman ? 0.03 : 0.085, S.snowman ? 0.03 : 0.08, 0.3), S.summer ? skin : armM); fo.position.y = -0.14; el.add(fo);
    if (!S.snowman && !S.summer && !S.spy) { const cuff = mesh(torus(0.09, 0.035, 8, 16), trim); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.28; el.add(cuff); }
    const hand = mesh(sphere(0.095, 10, 8), S.summer ? skin : mitM); hand.position.y = -0.34; el.add(hand);
    sh.rotation.z = 0.25 * s;
    parts.arms.push({ sh, el, hand });
  }
  if (S.king) {
    const sc = new THREE.Group();
    const rod = mesh(cyl(0.025, 0.025, 0.8, 8), std(0xffd35a, { m: 0.95, r: 0.2 })); sc.add(rod);
    const orb = mesh(sphere(0.07, 12, 10), std(0xff2a4a, { e: 0xff2a4a, ei: 0.8, r: 0.1 })); orb.position.y = 0.43; sc.add(orb);
    const gl = glowSprite(0xff5a6a, 0.5, 0.7); gl.position.y = 0.43; sc.add(gl);
    sc.position.set(0, -0.3, 0.05); sc.rotation.x = 1.3; parts.arms[1].el.add(sc);
    const cape = mesh(G('cape', () => new THREE.CylinderGeometry(0.42, 0.62, 1.15, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9)), std(0x8a1a2a, { r: 0.8, side: THREE.DoubleSide }));
    cape.position.set(0, 1.02, -0.04); g.add(cape);
    const ermine = mesh(torus(0.34, 0.08, 8, 24), std(0xfff6e0, { r: 1 })); ermine.rotation.x = Math.PI / 2; ermine.position.y = 1.66; g.add(ermine);
  }

  // head
  const head = new THREE.Group(); head.position.y = S.snowman ? 1.66 : 1.86; g.add(head);
  const face = mesh(sphere(S.snowman ? 0.27 : 0.21, 18, 14), S.snowman ? std(0xffffff, { r: 0.95 }) : skin); head.add(face);
  if (S.snowman) {
    const carrot = mesh(cone(0.05, 0.28, 10), std(0xff7a1a, { r: 0.6 })); carrot.rotation.x = Math.PI / 2; carrot.position.set(0, 0, 0.38); head.add(carrot);
    for (const s of [-1, 1]) { const e = mesh(sphere(0.035, 8, 6), std(0x111111)); e.position.set(0.09 * s, 0.08, 0.24); head.add(e); }
    for (let i = 0; i < 5; i++) { const c = mesh(sphere(0.022, 6, 4), std(0x111111)); const a = -0.6 + i * 0.3; c.position.set(Math.sin(a) * 0.17, -0.1 - Math.cos(a) * 0.04, 0.22); head.add(c); }
    // fluffy Santa beard even on the snowman
    const bd = mesh(sphere(0.18, 12, 10), beardM); bd.scale.set(1.1, 0.7, 0.6); bd.position.set(0, -0.2, 0.12); head.add(bd);
  } else {
    const nose = mesh(sphere(0.05, 10, 8), std(0xe8908a, { r: 0.6 })); nose.position.set(0, 0.0, 0.21); head.add(nose);
    for (const s of [-1, 1]) {
      const cheek = mesh(sphere(0.06, 8, 6), std(0xf0a090, { r: 0.8 })); cheek.position.set(0.11 * s, -0.02, 0.15); head.add(cheek);
      if (!S.glasses) {
        const e = mesh(sphere(0.03, 8, 6), std(0x1a1a1a, { r: 0.2 })); e.position.set(0.075 * s, 0.07, 0.185); head.add(e);
        const hl = mesh(sphere(0.009, 4, 4), basic(0xffffff)); hl.position.set(0.07 * s, 0.08, 0.212); head.add(hl);
      }
      const brow = mesh(box(0.09, 0.03, 0.03), beardM); brow.position.set(0.08 * s, 0.13, 0.18); brow.rotation.z = -0.15 * s; head.add(brow);
      const mo = mesh(sphere(0.07, 10, 8), beardM); mo.scale.set(1.3, 0.55, 0.6); mo.position.set(0.065 * s, -0.06, 0.19); mo.rotation.z = 0.3 * s; head.add(mo);
    }
    const beard = mesh(sphere(0.23, 16, 12), beardM); beard.scale.set(1.0, 1.15, 0.8); beard.position.set(0, -0.17, 0.07); head.add(beard);
    const hair = mesh(sphere(0.215, 16, 12), beardM); hair.scale.set(1.05, 0.9, 1.0); hair.position.set(0, -0.02, -0.04); head.add(hair);
    if (S.glasses) {
      const gm = std(0x0a0a0a, { r: 0.1, m: 0.6 });
      for (const s of [-1, 1]) {
        const lens = mesh(S.glasses === 'spy' ? box(0.11, 0.06, 0.02) : G('sunlens', () => new THREE.CylinderGeometry(0.055, 0.055, 0.02, 14)), gm);
        if (S.glasses !== 'spy') lens.rotation.x = Math.PI / 2;
        lens.position.set(0.075 * s, 0.07, 0.2); head.add(lens);
      }
      const bridge = mesh(box(0.25, 0.015, 0.015), gm); bridge.position.set(0, 0.08, 0.2); head.add(bridge);
      if (S.spy) { const wire = mesh(cyl(0.006, 0.006, 0.25, 4), std(0xdddddd)); wire.position.set(-0.2, -0.1, -0.02); wire.rotation.z = 0.2; head.add(wire); }
    }
  }
  // hats
  const hatY = S.snowman ? 0.22 : 0.13;
  if (S.hat === 'santa' || S.hat === 'icecrown') {
    const hg = new THREE.Group(); hg.position.y = hatY; head.add(hg);
    const hm = S.hat === 'icecrown' ? std(0x9ad8ff, { r: 0.1, e: 0x2a7ab0, ei: 0.6, t: true, o: 0.9 }) : std(S.suit === 0xf4f8ff ? 0xf4f8ff : S.suit, { r: 0.8, map: suitMap && !S.summer ? suitMap : null });
    const brim = mesh(torus(0.2, 0.065, 10, 24), trim); brim.rotation.x = Math.PI / 2; hg.add(brim);
    const tip = new THREE.Group(); tip.rotation.set(-0.5, 0, -0.25); hg.add(tip);
    const c = mesh(cone(0.2, 0.48, 18), hm); c.position.y = 0.22; tip.add(c);
    const pp = mesh(sphere(0.07, 10, 8), S.hat === 'icecrown' ? std(0xdff8ff, { e: 0x6fe3ff, ei: 1.5 }) : trim); pp.position.y = 0.47; tip.add(pp);
    if (S.hat === 'icecrown') { const gl = glowSprite(0x6fe3ff, 0.5, 0.8); gl.position.y = 0.47; tip.add(gl); }
  } else if (S.hat === 'tophat') {
    const hm = std(0x151515, { r: 0.5 });
    const t = mesh(cyl(0.17, 0.17, 0.34, 18), hm); t.position.y = hatY + 0.17; head.add(t);
    const b = mesh(cyl(0.28, 0.28, 0.03, 20), hm); b.position.y = hatY; head.add(b);
    const band = mesh(cyl(0.175, 0.175, 0.07, 18), std(0xe41f2f)); band.position.y = hatY + 0.06; head.add(band);
    const holly = mesh(sphere(0.04, 6, 5), std(0xe41f2f)); holly.position.set(0.12, hatY + 0.08, 0.12); head.add(holly);
  } else if (S.hat === 'crown') {
    const c = buildCrown(0.17); c.position.y = hatY + 0.02; head.add(c);
  } else if (S.hat === 'sunhat') {
    const hm = std(0xe8c97a, { r: 0.9 });
    const b = mesh(cyl(0.4, 0.4, 0.025, 24), hm); b.position.y = hatY; head.add(b);
    const t = mesh(cyl(0.18, 0.2, 0.16, 18), hm); t.position.y = hatY + 0.08; head.add(t);
    const band = mesh(cyl(0.205, 0.205, 0.05, 18), std(0xe41f2f)); band.position.y = hatY + 0.03; head.add(band);
  } else if (S.hat === 'fedora') {
    const hm = std(0x18181c, { r: 0.6 });
    const b = mesh(cyl(0.32, 0.32, 0.025, 24), hm); b.position.y = hatY; head.add(b);
    const t = mesh(cyl(0.17, 0.2, 0.18, 18), hm); t.position.y = hatY + 0.09; head.add(t);
    const band = mesh(cyl(0.205, 0.205, 0.04, 18), std(0x3a3a44)); band.position.y = hatY + 0.03; head.add(band);
  }
  if (S.icy) {
    const cm = std(0xdff8ff, { e: 0x6fe3ff, ei: 1.2, r: 0.05, t: true, o: 0.9 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const c = mesh(G('cry2', () => new THREE.OctahedronGeometry(0.06)), cm); c.position.set(0.32 * s + i * 0.05 * s, 1.68 + i * 0.03, -0.05 + i * 0.05); c.scale.set(0.6, 1.6, 0.6); c.rotation.z = -0.5 * s; g.add(c); }
  }

  parts.head = head;
  mergeStaticChildren(g); mergeStaticChildren(head);
  root.userData.dynamic = true;
  root.userData.parts = parts;
  root.userData.def = def;
  root.userData.pose = 'idle';
  root.userData.setPose = (p) => { root.userData.pose = p; };
  root.userData.update = (t, speed = 0) => animateAvatar(root, t, speed);
  return root;
}

function animateAvatar(root, t, speed) {
  const P = root.userData.parts, pose = root.userData.pose;
  const legs = P.legs, arms = P.arms;
  if (pose === 'sit') {
    if (legs) for (const l of legs) { l.hip.rotation.x = -1.45; l.knee.rotation.x = 1.35; }
    arms.forEach((a, i) => { a.sh.rotation.x = -1.0 + Math.sin(t * 3 + i) * 0.05; a.el.rotation.x = -0.5; a.sh.rotation.z = (i ? 1 : -1) * 0.2; });
    P.bob.position.y = Math.sin(t * 2.2) * 0.015; P.head.rotation.y = Math.sin(t * 0.5) * 0.2;
    return;
  }
  if (pose === 'carry') { // arms raised overhead holding the sack
    arms.forEach((a, i) => { a.sh.rotation.x = -2.8; a.el.rotation.x = 0; a.sh.rotation.z = (i ? 1 : -1) * 0.35; });
  }
  if (pose === 'throw') {
    arms[1].sh.rotation.x += (-2.6 - arms[1].sh.rotation.x) * 0.5;
  }
  const s = Math.min(1, speed);
  const f = t * (5 + speed * 4);
  if (legs) {
    legs.forEach((l, i) => {
      const ph = f + i * Math.PI;
      l.hip.rotation.x = Math.sin(ph) * 0.7 * s;
      l.knee.rotation.x = Math.max(0, -Math.sin(ph + 0.6)) * 0.9 * s;
    });
    P.bob.position.y = Math.abs(Math.sin(f)) * 0.05 * s + Math.sin(t * 1.8) * 0.008;
  } else {
    // snowman wobble-slide
    P.bob.rotation.z = Math.sin(f) * 0.1 * s;
    P.bob.position.y = Math.abs(Math.sin(f)) * 0.06 * s;
  }
  if (pose !== 'carry') {
    arms.forEach((a, i) => {
      if (pose === 'throw' && i === 1) return;
      a.sh.rotation.x = Math.sin(f + (i ? 0 : Math.PI)) * 0.55 * s + (1 - s) * Math.sin(t * 1.5 + i) * 0.04;
      a.el.rotation.x = -0.3 - 0.3 * s;
      a.sh.rotation.z = (i ? 1 : -1) * 0.22;
    });
  }
  P.head.rotation.y = (1 - s) * Math.sin(t * 0.5) * 0.25;
}

// ---- Elf -------------------------------------------------------------------------------
export function buildElf(seed = 0) {
  const rnd = mulberry(seed + 1);
  const g = new THREE.Group();
  const tunicC = [0x1f9e4a, 0xd4141f, 0x2a6fdb][Math.floor(rnd() * 3)];
  const tunic = std(tunicC, { r: 0.8 });
  const skin = std([0xf2c4a0, 0xd9a07a, 0x8d5a3b, 0xf7d6bf][Math.floor(rnd() * 4)], { r: 0.7 });
  const stripe = std(0xffffff, { map: stripeTexture(0xffffff, tunicC === 0x1f9e4a ? 0xd4141f : 0x1f9e4a, 6, false) });
  const parts = { legs: [], arms: [] };
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.09 * s, 0.42, 0); g.add(hip);
    const l = mesh(cyl(0.06, 0.05, 0.36), stripe); l.position.y = -0.18; hip.add(l);
    const shoe = mesh(sphere(0.07, 8, 6), std(0x6b2a1a)); shoe.scale.set(1, 0.6, 1.8); shoe.position.set(0, -0.38, 0.05); hip.add(shoe);
    const curl = mesh(sphere(0.025, 6, 4), std(0xf2c94c, { m: 0.9 })); curl.position.set(0, -0.34, 0.18); hip.add(curl);
    parts.legs.push(hip);
  }
  const body = mesh(cone(0.24, 0.5, 14), tunic); body.position.y = 0.62; g.add(body);
  const belt = mesh(cyl(0.16, 0.17, 0.05, 14), std(0x222222)); belt.position.y = 0.6; g.add(belt);
  const coll = mesh(torus(0.11, 0.035, 6, 16), std(0xffffff)); coll.rotation.x = Math.PI / 2; coll.position.y = 0.86; g.add(coll);
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.13 * s, 0.8, 0); g.add(sh);
    const a = mesh(cyl(0.04, 0.035, 0.3), tunic); a.position.y = -0.14; sh.add(a);
    const h = mesh(sphere(0.045, 8, 6), skin); h.position.y = -0.3; sh.add(h);
    sh.rotation.z = 0.3 * s; parts.arms.push(sh);
  }
  const head = new THREE.Group(); head.position.y = 1.02; g.add(head);
  head.add(mesh(sphere(0.15, 14, 12), skin));
  for (const s of [-1, 1]) {
    const ear = mesh(cone(0.04, 0.16, 6), skin); ear.position.set(0.16 * s, 0.02, 0); ear.rotation.z = -1.3 * s; head.add(ear);
    const e = mesh(sphere(0.022, 6, 5), std(0x111111)); e.position.set(0.05 * s, 0.03, 0.135); head.add(e);
  }
  const cheek = mesh(sphere(0.03, 6, 4), std(0xff9a8a)); cheek.position.set(0, -0.03, 0.15); head.add(cheek);
  const hat = new THREE.Group(); hat.position.y = 0.08; hat.rotation.set(-0.3, 0, 0.2); head.add(hat);
  const hc = mesh(cone(0.15, 0.4, 14), std(tunicC === 0xd4141f ? 0x1f9e4a : 0xd4141f)); hc.position.y = 0.2; hat.add(hc);
  const hb = mesh(torus(0.14, 0.035, 6, 16), std(0xffffff)); hb.rotation.x = Math.PI / 2; hat.add(hb);
  const bell = mesh(sphere(0.04, 8, 6), std(0xf2c94c, { m: 0.9, r: 0.2 })); bell.position.y = 0.41; hat.add(bell);
  parts.head = head;
  mergeStaticChildren(g); mergeStaticChildren(head);
  g.userData.dynamic = true;
  const off = rnd() * 10;
  g.userData.update = (t, mode = 'idle', speed = 0) => {
    const tt = t + off;
    if (mode === 'walk') {
      const f = tt * 9;
      parts.legs.forEach((l, i) => l.rotation.x = Math.sin(f + i * Math.PI) * 0.7);
      parts.arms.forEach((a, i) => a.rotation.x = Math.sin(f + i * Math.PI + Math.PI) * 0.6);
      g.children.forEach(() => { });
    } else if (mode === 'hammer') {
      parts.arms[1].rotation.x = -1.6 + Math.abs(Math.sin(tt * 5)) * 1.2;
      parts.arms[0].rotation.x = -0.7;
      head.rotation.x = 0.2;
    } else if (mode === 'wave') {
      parts.arms[1].rotation.x = -2.6; parts.arms[1].rotation.z = 0.3 + Math.sin(tt * 7) * 0.4;
      head.rotation.y = Math.sin(tt) * 0.2;
    } else {
      head.rotation.y = Math.sin(tt * 0.7) * 0.4;
      g.position.y = Math.abs(Math.sin(tt * 2.5)) * 0.03;
    }
  };
  return g;
}

// ---- Sleigh rig (sleigh + team + rider) ---------------------------------------------
// Slot 0/1 = lead pair (front), slot 6/7 = wheel pair (closest to sleigh).
export function slotPosition(i) {
  const row = Math.floor(i / 2), col = i % 2;
  return new V3(col ? 0.78 : -0.78, 0.1, 3.0 + (3 - row) * 1.9);
}

export function buildSleighRig(sleighDef, teamIds, avatarDef, { rider = true, reindeerScale = 0.82 } = {}) {
  const rig = new THREE.Group();
  const sleigh = buildSleigh(sleighDef); rig.add(sleigh);
  const team = [];
  let maxRow = -1;
  teamIds.forEach((id, i) => {
    if (!id || i >= MAX_TEAM) return;
    const def = REINDEER_BY_ID[id]; if (!def) return;
    const r = buildReindeer(def, { scale: reindeerScale });
    r.position.copy(slotPosition(i));
    rig.add(r); team.push(r);
    maxRow = Math.max(maxRow, 3 - Math.floor(i / 2));
  });
  // harness lines
  if (team.length) {
    const pts = [];
    const leadZ = Math.max(...team.map(r => r.position.z));
    pts.push(0, 0.45, 2.0, 0, 0.95, leadZ + 0.3);
    for (const r of team) {
      const p = r.position;
      pts.push(0, 0.95 * 0.95, p.z + 0.4, p.x * 0.75, 1.1, p.z + 0.35);
      pts.push(p.x * 0.75, 1.1, p.z + 0.35, p.x * 0.75, 1.0, p.z - 0.45);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xd4a017 }));
    rig.add(lines);
  }
  let avatar = null;
  if (rider && avatarDef) {
    avatar = buildAvatar(avatarDef); avatar.userData.setPose('sit');
    avatar.position.set(0, 0.62 - 0.86, -0.55); // hips on the seat
    rig.add(avatar);
  }
  rig.userData = { sleigh, team, avatar, length: team.length ? Math.max(...team.map(r => r.position.z)) + 1 : 2 };
  rig.userData.update = (t, mode = 'fly', speed = 0.5) => {
    for (const r of team) r.userData.update(t, mode, speed);
    if (avatar) avatar.userData.update(t, 0);
  };
  return rig;
}

export function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function disposeTree(obj) {
  // Geometries/materials are mostly cached & shared; only dispose unique tube geometries.
  obj.traverse(o => {
    if (o.geometry && (o.geometry.type === 'TubeGeometry' || o.userData.mergedTube)) o.geometry.dispose();
  });
}
