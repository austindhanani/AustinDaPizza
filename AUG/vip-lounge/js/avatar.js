import * as THREE from 'three';
import { pick, glow } from './util.js';

// Shared geometry for every avatar.
const G = {
  leg: new THREE.CapsuleGeometry(0.095, 0.5, 4, 10),
  arm: new THREE.CapsuleGeometry(0.075, 0.42, 4, 10),
  hand: new THREE.SphereGeometry(0.085, 12, 10),
  shoe: new THREE.BoxGeometry(0.17, 0.11, 0.3),
  torso: new THREE.CylinderGeometry(0.27, 0.21, 0.62, 16),
  hips: new THREE.CylinderGeometry(0.22, 0.22, 0.2, 16),
  neck: new THREE.CylinderGeometry(0.08, 0.09, 0.14, 10),
  head: new THREE.SphereGeometry(0.27, 24, 18),
  eye: new THREE.SphereGeometry(0.042, 10, 8),
  pupil: new THREE.SphereGeometry(0.024, 8, 6),
  shadow: new THREE.CircleGeometry(0.45, 24),
};
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

let ENV = null;
export function setAvatarEnv(e) { ENV = e; }

export const OPTIONS = {
  outfit: [
    ['tux', 'Black Tux'], ['white', 'White Suit'], ['gold', 'Gold VIP Suit'], ['velvet', 'Velvet Blazer'],
    ['neon', 'Neon Racer'], ['hoodie', 'Hoodie'], ['astro', 'Astronaut'], ['street', 'Street Tee'],
  ],
  hair: [['spiky', 'Spiky'], ['buzz', 'Buzz'], ['afro', 'Afro'], ['mohawk', 'Mohawk'], ['long', 'Long'], ['bun', 'Bun'], ['none', 'Bald']],
  hat: [['none', 'None'], ['crown', 'Crown'], ['tophat', 'Top Hat'], ['cap', 'Cap'], ['headphones', 'Headphones'], ['halo', 'Halo'], ['horns', 'Neon Horns']],
  glasses: [['none', 'None'], ['shades', 'Shades'], ['visor', 'Cyber Visor'], ['monocle', 'Monocle'], ['hearts', 'Heart Specs']],
  extra: [['none', 'None'], ['chain', 'Gold Chain'], ['cape', 'VIP Cape'], ['wings', 'Neon Wings'], ['jetpack', 'Jetpack'], ['bowtie', 'Bow Tie']],
  aura: [['none', 'None'], ['#35e7ff', 'Cyan'], ['#ff3ec9', 'Pink'], ['#ffd25c', 'Gold'], ['rainbow', 'Rainbow']],
  skin: ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a1e', '#7ee8ff', '#b28dff'],
  hairColor: ['#1a1209', '#3b2412', '#8a5a2b', '#e8c372', '#f4f4f4', '#ff3ec9', '#35e7ff', '#7dff6a'],
  color: ['#14141f', '#1e3a8a', '#7c1d6f', '#0f766e', '#b91c1c', '#f5f5f5', '#ff7a00', '#6d28d9'],
};

export const DEFAULT_LOOK = {
  skin: '#e0ac69', hair: 'spiky', hairColor: '#1a1209', outfit: 'tux', color: '#1e3a8a',
  hat: 'none', glasses: 'shades', extra: 'chain', aura: 'none',
};

export function randomLook() {
  const o = OPTIONS;
  const k = (arr) => pick(arr)[0];
  return {
    skin: pick(o.skin.slice(0, 6)), hair: k(o.hair), hairColor: pick(o.hairColor), outfit: k(o.outfit),
    color: pick(o.color), hat: Math.random() < 0.55 ? 'none' : k(o.hat), glasses: Math.random() < 0.5 ? 'none' : k(o.glasses),
    extra: Math.random() < 0.5 ? 'none' : k(o.extra), aura: 'none',
  };
}

function outfitColors(look) {
  const c = look.color;
  switch (look.outfit) {
    case 'tux': return { jacket: c, shirt: '#f2f2f2', pants: c, shoes: '#0a0a0a', tie: '#111', open: true, metal: 0.1 };
    case 'white': return { jacket: '#f3f1ea', shirt: '#151515', pants: '#f3f1ea', shoes: '#d9b46a', tie: '#ffd25c', open: true, metal: 0.05 };
    case 'gold': return { jacket: '#e7b53c', shirt: '#0e0e0e', pants: '#2c2c3a', shoes: '#e7b53c', tie: '#0e0e0e', open: true, metal: 0.85, rough: 0.3 };
    case 'velvet': return { jacket: c === '#14141f' ? '#6d1a4f' : c, shirt: '#111', pants: '#24243a', shoes: '#111', tie: null, open: true, metal: 0.0, rough: 0.9 };
    case 'neon': return { jacket: '#141418', shirt: '#141418', pants: '#141418', shoes: '#ffffff', stripes: c === '#14141f' ? '#35e7ff' : c, metal: 0.4 };
    case 'hoodie': return { jacket: c, shirt: c, pants: '#2d3e63', shoes: '#f5f5f5', hood: true };
    case 'astro': return { jacket: '#eef1f6', shirt: '#eef1f6', pants: '#eef1f6', shoes: '#9aa3b5', stripes: '#ff7a00', puffy: true };
    default: return { jacket: c, shirt: c, pants: '#2b2b38', shoes: '#ff3ec9' };
  }
}

/** Builds a stylized 3D character. Returns { root, parts }. */
export function buildAvatar(look = DEFAULT_LOOK) {
  const L = { ...DEFAULT_LOOK, ...look };
  const oc = outfitColors(L);
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.05, ...((o.metalness || 0) > 0.5 && ENV ? { envMap: ENV, envMapIntensity: 0.9 } : {}), ...o });
  const skin = mat(L.skin, { roughness: 0.65 });
  const jacket = mat(oc.jacket, { metalness: oc.metal || 0.05, roughness: oc.rough ?? 0.55 });
  const pants = mat(oc.pants);
  const shoes = mat(oc.shoes, { roughness: 0.3, metalness: 0.2 });
  const hairM = mat(L.hairColor, { roughness: 0.8 });

  const root = new THREE.Group();
  const shadow = new THREE.Mesh(G.shadow, shadowMat);
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; root.add(shadow);

  const hips = new THREE.Group(); hips.position.y = 0.88; root.add(hips);
  const hipMesh = new THREE.Mesh(G.hips, pants); hips.add(hipMesh);

  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(0.12 * s, 0, 0); hips.add(leg);
    const lm = new THREE.Mesh(G.leg, pants); lm.position.y = -0.38; leg.add(lm);
    if (oc.puffy) lm.scale.set(1.35, 1, 1.35);
    const sh = new THREE.Mesh(G.shoe, shoes); sh.position.set(0, -0.8, 0.06); leg.add(sh);
    legs.push(leg);
  }

  const upper = new THREE.Group(); hips.add(upper);
  const torso = new THREE.Mesh(G.torso, jacket); torso.position.y = 0.38; torso.scale.z = 0.72; upper.add(torso);
  if (oc.puffy) torso.scale.set(1.15, 1.05, 0.9);
  if (oc.open) {
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.05), mat(oc.shirt)); shirt.position.set(0, 0.42, 0.155); shirt.rotation.x = -0.12; upper.add(shirt);
    if (oc.tie && L.extra !== 'bowtie') {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.03), mat(oc.tie, { metalness: 0.4, roughness: 0.3 })); tie.position.set(0, 0.45, 0.185); tie.rotation.x = -0.12; upper.add(tie);
    }
    for (const s of [-1, 1]) {
      const lap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.03), jacket); lap.position.set(0.1 * s, 0.5, 0.17); lap.rotation.set(-0.12, 0, 0.35 * s); upper.add(lap);
    }
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), mat('#ffd25c', { metalness: 1, roughness: 0.2 })); btn.position.set(0, 0.2, 0.165); upper.add(btn);
  }
  if (oc.stripes) {
    const sm = glow(oc.stripes, 2.2);
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.6, 0.02), sm); st.position.set(0.09 * s, 0.38, 0.17); upper.add(st); }
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 6, 24), sm); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.75; belt.position.y = 0.08; upper.add(belt);
  }
  if (oc.hood) {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 8, 16), jacket); hood.rotation.x = Math.PI / 2 + 0.3; hood.position.set(0, 0.7, -0.05); upper.add(hood);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.03), mat(new THREE.Color(oc.jacket).multiplyScalar(0.7))); pocket.position.set(0, 0.2, 0.17); upper.add(pocket);
  }
  if (L.outfit === 'street') {
    const logoTex = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.fillText('AUG', 64, 48); return c; })());
    logoTex.colorSpace = THREE.SRGBColorSpace;
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true }));
    lg.position.set(0, 0.45, 0.176); upper.add(lg);
  }
  if (L.outfit === 'gold') {
    const vip = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#111'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText('VIP', 64, 46); return c; })());
    vip.colorSpace = THREE.SRGBColorSpace;
    const v = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.09), new THREE.MeshBasicMaterial({ map: vip, transparent: true }));
    v.position.set(-0.13, 0.55, 0.16); v.rotation.y = -0.3; upper.add(v);
  }

  const arms = [];
  let handR = null;
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.33 * s, 0.63, 0); upper.add(arm);
    const am = new THREE.Mesh(G.arm, jacket); am.position.y = -0.26; arm.add(am);
    if (oc.puffy) am.scale.set(1.3, 1, 1.3);
    if (oc.stripes) { const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16), glow(oc.stripes, 2.2)); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.46; arm.add(cuff); }
    const hand = new THREE.Mesh(G.hand, oc.puffy ? mat('#ff7a00') : skin); hand.position.y = -0.56; arm.add(hand);
    const holder = new THREE.Group(); holder.position.set(0, -0.6, 0.06); arm.add(holder);
    if (s === 1) handR = holder;
    arms.push(arm);
  }

  const neck = new THREE.Mesh(G.neck, skin); neck.position.y = 0.74; upper.add(neck);
  const head = new THREE.Group(); head.position.y = 0.8; upper.add(head);
  const hm = new THREE.Mesh(G.head, skin); hm.position.y = 0.26; hm.scale.set(1, 1.02, 0.95); head.add(hm);
  const white = mat('#ffffff', { roughness: 0.3 });
  const dark = mat('#0b0b12', { roughness: 0.2 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(G.eye, white); e.position.set(0.095 * s, 0.29, 0.225); e.scale.z = 0.6; head.add(e);
    const p = new THREE.Mesh(G.pupil, dark); p.position.set(0.095 * s, 0.29, 0.255); head.add(p);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16, Math.PI), dark);
  smile.position.set(0, 0.17, 0.235); smile.rotation.z = Math.PI; head.add(smile);

  // Hair
  const H = new THREE.Group(); H.position.y = 0.26; head.add(H);
  const cap = (r = 0.285, sc = [1, 0.8, 1]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), hairM); m.scale.set(...sc); m.rotation.x = -0.25; m.position.z = -0.02; H.add(m); return m; };
  if (L.hair === 'spiky') { cap(); for (let i = 0; i < 9; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), hairM); const a = (i / 9) * Math.PI * 2; sp.position.set(Math.cos(a) * 0.14, 0.2, Math.sin(a) * 0.14 - 0.03); sp.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); H.add(sp); } }
  else if (L.hair === 'buzz') cap(0.278, [1, 0.75, 1]);
  else if (L.hair === 'afro') { const a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 2), hairM); a.position.set(0, 0.12, -0.06); a.scale.set(1, 0.85, 1); H.add(a); }
  else if (L.hair === 'mohawk') { cap(0.276, [1, 0.7, 1]); for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2 - Math.abs(i - 1) * 0.02, 0.1), hairM); f.position.set(0, 0.26, 0.15 - i * 0.09); f.rotation.x = -0.3 + i * 0.1; H.add(f); } }
  else if (L.hair === 'long') { cap(0.295); const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.3, 4, 12), hairM); back.position.set(0, -0.2, -0.12); back.scale.z = 0.5; H.add(back); }
  else if (L.hair === 'bun') { cap(0.285); const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), hairM); b.position.set(0, 0.26, -0.12); H.add(b); }

  // Hats
  const gold = mat('#ffcf4a', { metalness: 1, roughness: 0.25 });
  if (L.hat === 'crown') {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.12, 10, 1, true), gold); c.position.set(0, 0.5, -0.02); head.add(c);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), gold); sp.position.set(Math.cos(a) * 0.19, 0.61, Math.sin(a) * 0.19 - 0.02); head.add(sp); const gem = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), glow(['#ff3ec9', '#35e7ff', '#7dff6a'][i % 3], 2)); gem.position.set(Math.cos(a) * 0.205, 0.5, Math.sin(a) * 0.205 - 0.02); head.add(gem); }
  } else if (L.hat === 'tophat') {
    const blk = mat('#0b0b0f', { roughness: 0.4 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 20), blk); brim.position.y = 0.48; head.add(brim);
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 20), blk); tp.position.y = 0.66; head.add(tp);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.06, 20), glow('#ff3ec9', 1.8)); band.position.y = 0.53; head.add(band);
  } else if (L.hat === 'cap') {
    const cm = mat(L.color === '#14141f' ? '#e11d48' : L.color);
    const cp = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), cm); cp.position.set(0, 0.33, 0); head.add(cp);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.24), cm); bill.position.set(0, 0.36, 0.3); head.add(bill);
  } else if (L.hat === 'headphones') {
    const hp = mat('#16161c', { metalness: 0.5, roughness: 0.3 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 24, Math.PI), hp); band.position.y = 0.28; head.add(band);
    for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), hp); cup.rotation.z = Math.PI / 2; cup.position.set(0.29 * s, 0.26, 0); head.add(cup); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16), glow('#35e7ff', 2.5)); ring.rotation.y = Math.PI / 2; ring.position.set(0.335 * s, 0.26, 0); head.add(ring); }
  } else if (L.hat === 'halo') {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 28), glow('#ffe48a', 3)); h.rotation.x = Math.PI / 2; h.position.y = 0.72; head.add(h); h.userData.float = true;
  } else if (L.hat === 'horns') {
    for (const s of [-1, 1]) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), glow('#ff3e5f', 2.5)); hn.position.set(0.14 * s, 0.56, 0.02); hn.rotation.z = -0.4 * s; head.add(hn); }
  }

  // Glasses
  if (L.glasses === 'shades') {
    const sm = mat('#050507', { metalness: 0.9, roughness: 0.1 });
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.02), sm); l.position.set(0.09 * s, 0.295, 0.262); head.add(l); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.02), sm); br.position.set(0, 0.32, 0.262); head.add(br);
  } else if (L.glasses === 'visor') {
    const v = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 6, 24, Math.PI * 0.7), glow('#35e7ff', 2.6)); v.rotation.set(0, 0, Math.PI * 0.15 + Math.PI); v.position.set(0, 0.3, 0.02); v.rotation.x = Math.PI / 2; v.rotation.z = Math.PI * 1.15 - Math.PI; head.add(v);
  } else if (L.glasses === 'monocle') {
    const mo = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 6, 18), gold); mo.position.set(0.095, 0.29, 0.27); head.add(mo);
  } else if (L.glasses === 'hearts') {
    for (const s of [-1, 1]) { const hs = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glow('#ff3ec9', 2)); hs.scale.set(1.2, 1, 0.3); hs.position.set(0.095 * s, 0.29, 0.262); head.add(hs); }
  }

  // Extras
  if (L.extra === 'chain') {
    const ch = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 6, 28), gold); ch.position.set(0, 0.62, 0.06); ch.rotation.x = Math.PI / 2 - 0.5; upper.add(ch);
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 16), gold); med.rotation.x = Math.PI / 2; med.position.set(0, 0.46, 0.2); upper.add(med);
  } else if (L.extra === 'cape') {
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.05, 1, 4), mat('#8b0a2a', { side: THREE.DoubleSide, roughness: 0.7 })); cape.position.set(0, 0.2, -0.2); cape.rotation.x = 0.12; upper.add(cape);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.04, 0.02), gold); trim.position.set(0, 0.7, -0.17); upper.add(trim);
  } else if (L.extra === 'wings') {
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 3), glow(s < 0 ? '#ff3ec9' : '#35e7ff', 1.7, { transparent: true, opacity: 0.8 })); w.position.set(0.3 * s, 0.45, -0.25); w.rotation.set(0, 0, -1.0 * s); w.scale.z = 0.2; upper.add(w); w.userData.wing = s; }
  } else if (L.extra === 'jetpack') {
    const jp = mat('#9aa3b5', { metalness: 0.8, roughness: 0.3 });
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 12), jp); t.position.set(0.1 * s, 0.38, -0.25); upper.add(t); const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), glow('#ff9a3c', 3)); f.rotation.x = Math.PI; f.position.set(0.1 * s, 0.06, -0.25); upper.add(f); f.userData.flame = true; }
  } else if (L.extra === 'bowtie') {
    const bm = mat('#ff3ec9', { roughness: 0.4 });
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), bm); b.rotation.z = (Math.PI / 2) * s; b.position.set(0.045 * s, 0.68, 0.17); upper.add(b); }
  }

  let aura = null;
  if (L.aura !== 'none') {
    const c = L.aura === 'rainbow' ? '#ffffff' : L.aura;
    aura = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 40), glow(c, 2.4, { transparent: true, opacity: 0.9 }));
    aura.rotation.x = Math.PI / 2; aura.position.y = 0.05; root.add(aura);
    aura.userData.rainbow = L.aura === 'rainbow';
  }

  root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { root, parts: { hips, upper, legs, arms, head, handR, aura }, look: L };
}

/** Pose an avatar. state: idle | walk | run | dance | sit | jump | wave | play | swing | wipe | slip */
export function animateAvatar(av, state, t, speed = 1, phase = 0) {
  const { hips, upper, legs, arms, head, aura } = av.parts;
  const T = t + phase;
  let hy = 0.88, legA = 0, armA = 0, upRot = 0, lean = 0, armZ = 0.08, headY = 0, headX = 0;
  let armLX = null, armRX = null, armLZ = null, armRZ = null, legLX = null, legRX = null;
  if (state === 'walk' || state === 'run') {
    const f = state === 'run' ? 11 : 8;
    const amp = state === 'run' ? 0.85 : 0.55;
    legA = Math.sin(T * f * speed) * amp; armA = -legA * 0.9;
    hy = 0.88 + Math.abs(Math.cos(T * f * speed)) * 0.05; lean = state === 'run' ? 0.12 : 0.04;
  } else if (state === 'dance') {
    const b = T * Math.PI * 2 * 2.07; // ~124bpm
    hy = 0.86 + Math.abs(Math.sin(b / 2)) * 0.1;
    upRot = Math.sin(b / 4) * 0.5;
    armLX = -2.4 + Math.sin(b) * 0.5; armRX = -2.4 - Math.sin(b) * 0.5;
    armLZ = 0.4; armRZ = -0.4;
    legLX = Math.sin(b / 2) * 0.3; legRX = -Math.sin(b / 2) * 0.3;
    headX = Math.sin(b) * 0.15;
  } else if (state === 'sit') {
    hy = 0.5; legLX = -1.45; legRX = -1.45; armLX = -0.5; armRX = -0.5; lean = -0.1;
  } else if (state === 'jump') {
    legLX = -0.5; legRX = 0.3; armLX = -2.6; armRX = -2.6; armLZ = 0.3; armRZ = -0.3;
  } else if (state === 'wave') {
    armRX = -2.8 + Math.sin(T * 10) * 0.2; armRZ = -0.5 + Math.sin(T * 10) * 0.3;
  } else if (state === 'play') { // arcade / DJ hands
    armLX = -1.2 + Math.sin(T * 13) * 0.12; armRX = -1.2 + Math.cos(T * 11) * 0.15; hy = 0.88 + Math.sin(T * 4) * 0.015; headX = 0.15;
  } else if (state === 'swing') { // ping-pong paddle
    armRX = -1.0 + Math.sin(T * 2.6) * 0.8; armRZ = -0.6; hy = 0.84; legLX = 0.25; legRX = -0.25; upRot = Math.sin(T * 2.6) * 0.3;
  } else if (state === 'wipe') {
    armRX = -1.3; armRZ = -0.3 + Math.sin(T * 4) * 0.5; headY = Math.sin(T * 0.7) * 0.3;
  } else if (state === 'drink') {
    armRX = -1.9 + Math.sin(T * 1.5) * 0.4; armRZ = 0.25; headX = -0.1 + Math.max(0, Math.sin(T * 1.5)) * -0.15;
  } else if (state === 'cheer') {
    hy = 0.88 + Math.abs(Math.sin(T * 7)) * 0.12; armLX = -2.8; armRX = -2.8; armLZ = 0.5; armRZ = -0.5;
  } else if (state === 'slip') {
    hy = 0.4; lean = -1.3; legLX = -1.4; legRX = -1.1; armLX = -2.5; armRX = -2.5;
  } else { // idle
    hy = 0.88 + Math.sin(T * 2) * 0.008; armA = Math.sin(T * 1.5) * 0.04; headY = Math.sin(T * 0.6) * 0.25;
  }
  hips.position.y = hy;
  hips.rotation.x = lean;
  upper.rotation.y = upRot;
  legs[0].rotation.x = legLX ?? legA; legs[1].rotation.x = legRX ?? -legA;
  arms[0].rotation.x = armLX ?? armA; arms[1].rotation.x = armRX ?? -armA;
  arms[0].rotation.z = armLZ ?? -armZ;
  arms[1].rotation.z = armRZ ?? armZ;
  head.rotation.y = headY; head.rotation.x = headX;
  av.root.traverse((o) => {
    if (o.userData.flame) o.scale.y = 0.8 + Math.random() * 0.6;
    if (o.userData.wing) o.rotation.y = Math.sin(T * 3) * 0.25 * o.userData.wing;
    if (o.userData.float) o.position.y = 0.72 + Math.sin(T * 2) * 0.03;
  });
  if (aura) {
    aura.scale.setScalar(1 + Math.sin(T * 3) * 0.08);
    aura.rotation.z = T;
    if (aura.userData.rainbow) aura.material.color.setHSL((T * 0.2) % 1, 1, 0.6).multiplyScalar(2.4);
  }
}
