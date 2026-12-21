// The 10 stages of FUN PARKOUR: themes, decorations, obstacle segments & layouts.
import * as THREE from 'three';
import { Builder } from './world.js';
import { mat, basic, Tex } from './textures.js';

const TAU = Math.PI * 2;

// ── Themes ───────────────────────────────────────────────────
export const THEMES = {
  park: {
    sky: ['#3fa9f5', '#d6f1ff'], fog: ['#c9ecff', 80, 320], sun: ['#fff4e0', 2.6], hemi: ['#cfe8ff', '#6aa84f', 1.2],
    palette: ['#ff7043', '#ffca28', '#42a5f5', '#ab47bc', '#26c6da', '#ec407a', '#66bb6a'],
    bodyMat: (c) => mat(c, { rough: 0.6 }),
    topMat: () => mat('#7ed957', { map: Tex.noise('#7ed957', 40), rough: 0.9 }),
    cpColor: '#fff8e1', blinkColor: '#ffffff', decor: 'park',
  },
  candy: {
    sky: ['#ff9ad5', '#fff1c1'], fog: ['#ffe0ef', 80, 300], sun: ['#ffffff', 2.4], hemi: ['#ffe4f2', '#b39ddb', 1.3],
    palette: ['#ff80ab', '#80d8ff', '#ccff90', '#ffd180', '#b388ff', '#a7ffeb'],
    bodyMat: (c) => mat(c, { rough: 0.35 }),
    topMat: () => mat('#ffffff', { rough: 0.4 }),
    cpColor: '#ffffff', blinkColor: '#ffffff', decor: 'candy',
  },
  lava: {
    sky: ['#3a0b0b', '#ff6d3a'], fog: ['#6b1d12', 50, 220], sun: ['#ffcc80', 2.0], hemi: ['#ff8a65', '#3e2723', 0.9],
    palette: ['#4e342e', '#5d4037', '#3e2723', '#6d4c41'],
    bodyMat: (c) => mat(c, { rough: 0.95, flat: true }),
    topMat: () => mat('#424242', { rough: 0.9, emissive: '#ff3d00', emissiveIntensity: 0.12 }),
    edge: () => '#ff6e40', cpColor: '#616161', blinkColor: '#ffab40', crumbleColor: '#8d6e63', lava: true, decor: 'lava',
  },
  track: {
    sky: ['#1e88e5', '#bbdefb'], fog: ['#cfe7ff', 90, 360], sun: ['#ffffff', 2.6], hemi: ['#e3f2fd', '#90a4ae', 1.2],
    palette: ['#1e88e5', '#fb8c00', '#1e88e5', '#e53935'],
    bodyMat: (c) => mat(c, { rough: 0.5 }),
    topMat: () => mat('#37474f', { rough: 0.8 }),
    cpColor: '#eceff1', blinkColor: '#ffffff', decor: 'track',
  },
  sky: {
    sky: ['#5b6ee1', '#ffc3a0'], fog: ['#ffd8c2', 90, 380], sun: ['#ffe0b2', 2.6], hemi: ['#ffe0f0', '#ffffff', 1.3],
    palette: ['#ffffff', '#fce4ec', '#e3f2fd', '#fff8e1'],
    bodyMat: (c) => mat(c, { rough: 0.9 }),
    topMat: () => mat('#9be15d', { map: Tex.noise('#9be15d', 30), rough: 0.9 }),
    cpColor: '#fffde7', blinkColor: '#ffffff', decor: 'sky',
  },
  lab: {
    sky: ['#05101f', '#123049'], fog: ['#0b1d2e', 50, 230], sun: ['#b3e5fc', 1.6], hemi: ['#4dd0e1', '#102030', 1.0],
    palette: ['#cfd8dc', '#b0bec5', '#eceff1'],
    bodyMat: (c) => mat(c, { metal: 0.6, rough: 0.3 }),
    topMat: () => mat('#263238', { map: Tex.grid('#26c6da', '#1b2a33'), rough: 0.5, metal: 0.4 }),
    edge: () => '#18ffff', cpColor: '#90a4ae', blinkColor: '#18ffff', decor: 'lab',
  },
  factory: {
    sky: ['#5d6d7e', '#f0b27a'], fog: ['#b7a28f', 60, 260], sun: ['#ffe0b2', 2.2], hemi: ['#ffe0b2', '#455a64', 1.0],
    palette: ['#607d8b', '#78909c', '#546e7a', '#8d6e63'],
    bodyMat: (c) => mat(c, { metal: 0.65, rough: 0.4 }),
    topMat: () => mat('#ffca28', { map: Tex.stripes('#ffca28', '#263238'), rough: 0.6 }),
    cpColor: '#b0bec5', blinkColor: '#ffca28', crumbleColor: '#a1887f', decor: 'factory',
  },
  jungle: {
    sky: ['#2e7d32', '#c5e1a5'], fog: ['#a5d6a7', 50, 240], sun: ['#fff59d', 2.2], hemi: ['#e8f5e9', '#33691e', 1.2],
    palette: ['#795548', '#8d6e63', '#6d4c41'],
    bodyMat: (c) => mat(c, { rough: 0.9 }),
    topMat: () => mat('#558b2f', { map: Tex.noise('#558b2f', 50), rough: 1 }),
    cpColor: '#d7ccc8', blinkColor: '#c5e1a5', crumbleColor: '#a1887f', decor: 'jungle',
  },
  neon: {
    sky: ['#05010f', '#3a0857'], fog: ['#14041f', 60, 260], sun: ['#e1bee7', 1.4], hemi: ['#7c4dff', '#0a0018', 0.9],
    palette: ['#ff2fd6', '#00e5ff', '#76ff03', '#ffea00', '#ff6d00'],
    bodyMat: () => mat('#120a24', { rough: 0.4, metal: 0.3 }),
    topMat: (c) => mat('#1a0f33', { emissive: c, emissiveIntensity: 0.35 }),
    edge: (c) => c, cpColor: '#7c4dff', blinkColor: '#ff2fd6', crumbleColor: '#7c4dff', decor: 'neon',
  },
  finale: {
    sky: ['#2b1055', '#ff8a5c'], fog: ['#5e2a5c', 60, 300], sun: ['#ffd180', 2.4], hemi: ['#ffcc80', '#4a148c', 1.1],
    palette: ['#7c4dff', '#ff4081', '#ffd740', '#40c4ff', '#69f0ae'],
    bodyMat: (c) => mat(c, { rough: 0.45, metal: 0.2 }),
    topMat: () => mat('#fff8e1', { rough: 0.5 }),
    edge: () => '#ffd740', cpColor: '#ede7f6', finalColor: '#ffd740', blinkColor: '#ff4081', crumbleColor: '#b39ddb', lava: true, grandFinale: true, decor: 'finale',
  },
};

// ── Segment library ──────────────────────────────────────────
const Seg = {
  steps(b, { n = 3, gap = 2.5, w = 4, d = 4, dy = 0, zig = 0, disc = false, r } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      const u = zig ? (i % 2 ? zig : -zig) : 0;
      if (disc) {
        const rr = r ?? d / 2;
        b.disc(u, v + rr, rr, { top: dy * (i + 1) });
        v += rr * 2;
      } else {
        b.plat(u, v + d / 2, w, d, { top: dy * (i + 1) });
        v += d;
      }
    }
    b.advance(v, dy * n);
  },

  bridge(b, { len = 10, w = 3, gap = 2.5, dy = 0 } = {}) {
    b.plat(0, gap + len / 2, w, len, { top: dy });
    b.advance(gap + len, dy);
  },

  crates(b, { len = 18, w = 7, gap = 2.5 } = {}) {
    b.plat(0, gap + len / 2, w, len);
    const crate = { color: '#a1887f', topMat: mat('#bcaaa4') };
    b.plat(-1.6, gap + 4, 2.4, 2.4, { top: 1.8, h: 1.8, ...crate });
    b.plat(1.8, gap + 9, 2.4, 2.4, { top: 1.8, h: 1.8, ...crate });
    b.plat(0, gap + 14, w, 0.8, { top: 0.8, h: 0.8, color: '#ffca28', topMat: mat('#fff176') });
    b.advance(gap + len);
  },

  hurdles(b, { len = 24, w = 7, n = 3, gap = 2.5, hH = 0.8 } = {}) {
    b.plat(0, gap + len / 2, w, len);
    for (let i = 0; i < n; i++) {
      const v = gap + ((i + 1) * len) / (n + 1);
      b.plat(0, v, w, 0.5, { top: hH, h: hH, color: i % 2 ? '#ffffff' : '#e53935', topMat: mat('#ffffff') });
    }
    b.advance(gap + len);
  },

  sideMovers(b, { n = 3, gap = 2.4, w = 3.6, d = 3.6, amp = 2.5, period = 4, phaseStep = Math.PI / 2, dy = 0 } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      b.plat(0, v + d / 2, w, d, { top: dy * (i + 1), motion: b.osc('u', amp, period, i * phaseStep), h: 0.8 });
      v += d;
    }
    b.advance(v, dy * n);
  },

  ferry(b, { len = 12, w = 4, d = 4, period = 5.5 } = {}) {
    const amp = (len - d - 1) / 2;
    b.plat(0, len / 2, w, d, { h: 0.8, motion: b.osc('v', amp, period, -Math.PI / 2) });
    b.advance(len);
  },

  elevators(b, { n = 3, gap = 2.4, w = 4, d = 4, amp = 1.3, period = 4, rise = 1.4 } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      b.plat(0, v + d / 2, w, d, { top: rise * (i + 1) - amp * 0.3, h: 0.8, motion: b.osc('y', amp, period, i * 1.6) });
      v += d;
    }
    b.advance(v, rise * n);
  },

  blinkers(b, { n = 4, gap = 2.2, w = 4, d = 4, on = 2.6, off = 1.4, stagger = 0.8, zig = 0, dy = 0 } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      const u = zig ? (i % 2 ? zig : -zig) : 0;
      b.blink(u, v + d / 2, w, d, { on, off, offset: -i * stagger, top: dy * (i + 1) });
      v += d;
    }
    b.advance(v, dy * n);
  },

  twoLaneBlink(b, { n = 4, gap = 2, w = 3, d = 3.5, on = 2, off = 2 } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      b.blink(-2, v + d / 2, w, d, { on, off, offset: 0 });
      b.blink(2, v + d / 2, w, d, { on, off, offset: (on + off) / 2 });
      v += d;
    }
    b.advance(v);
  },

  crumbles(b, { n = 4, gap = 2, w = 3.5, d = 3.5, dy = 0, delay = 0.6 } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      b.crumble(0, v + d / 2, w, d, { top: dy * (i + 1), delay });
      v += d;
    }
    b.advance(v, dy * n);
  },

  collapseBridge(b, { n = 7, plank = 1.8, gap = 0.5, w = 3, start = 2.5 } = {}) {
    let v = start;
    for (let i = 0; i < n; i++) {
      b.crumble(0, v + plank / 2, w, plank, { delay: 0.45, isBridge: true, color: '#a1887f' });
      v += plank + gap;
    }
    b.advance(v - gap);
  },

  padJump(b, { rise = 5, gap = 3.5, land = 7, w = 6 } = {}) {
    let v = 2.5;
    b.plat(0, v + 3, 6, 6);
    b.jumpPad(0, v + 3, { vel: 22 });
    v += 6 + gap;
    b.plat(0, v + land / 2, w, land, { top: rise });
    v += land;
    b.advance(v, rise);
  },

  boostPad(b, { gap = 9, land = 12, w = 6 } = {}) {
    let v = 2.5;
    b.plat(0, v + 4, w, 8);
    b.jumpPad(0, v + 5, { vel: 15, boost: 17 });
    v += 8 + gap;
    b.plat(0, v + land / 2, w, land);
    v += land;
    b.advance(v);
  },

  bouncers(b, { n = 3, spacing = 7, r = 1.4, vel = 17, color = '#ff4081', mushroom = false, rise = 0, start = 3.5 } = {}) {
    let v = start;
    for (let i = 0; i < n; i++) {
      b.bouncer(0, v + r, r, { top: rise * (i + 1), vel, color, mushroom });
      v += spacing;
    }
    b.advance(v - spacing + r * 2, rise * n);
  },

  laserGates(b, { len = 22, w = 7, n = 3, on = 1.5, off = 1.9, stagger = 0.9 } = {}) {
    b.plat(0, 2.5 + len / 2, w, len);
    for (let i = 0; i < n; i++) {
      const v = 2.5 + ((i + 1) * len) / (n + 1);
      for (const dy of [0.5, 1.2, 1.9, 2.6]) b.laser(v, { dy, width: w, on, off, offset: -i * stagger, thick: 0.12 });
    }
    b.advance(2.5 + len);
  },

  lowLaser(b, { len = 16, w = 7, period = 3.6 } = {}) {
    b.plat(0, 2.5 + len / 2, w, len);
    const amp = len / 2 - 2;
    b.laser(2.5 + len / 2, { dy: 0.45, width: w, motion: b.osc('v', amp, period), thick: 0.15 });
    b.advance(2.5 + len);
  },

  spinner(b, { r = 5, speed = 1.3, gap = 2.5 } = {}) {
    b.disc(0, gap + r, r, { h: 1.2 });
    b.sweeper(0, gap + r, r * 2 - 0.4, { dy: 0.5, speed });
    b.advance(gap + r * 2);
  },

  doubleSpinner(b, { r = 4.5, speed = 1.2, gap = 2.5 } = {}) {
    b.disc(0, gap + r, r, { h: 1.2 });
    b.sweeper(0, gap + r, r * 2 - 0.4, { dy: 0.5, speed });
    b.disc(0, gap + r * 3 + 0.6, r, { h: 1.2 });
    b.plat(0, gap + r * 2 + 0.3, 3, 1.6, { h: 1.2 });
    b.sweeper(0, gap + r * 3 + 0.6, r * 2 - 0.4, { dy: 0.5, speed: -speed });
    b.advance(gap + r * 4 + 0.6);
  },

  conveyor(b, { len = 18, w = 5, speed = 4, dir = 'back', gap = 2.5 } = {}) {
    const s = b.plat(0, gap + len / 2, w, len, { topMat: mat('#263238'), color: '#546e7a' });
    const f = b.fwd, r = b.right;
    const d = dir === 'back' ? new THREE.Vector3(-f.x, 0, -f.z) : dir === 'left' ? new THREE.Vector3(-r.x, 0, -r.z) : new THREE.Vector3(r.x, 0, r.z);
    s.kind = 'conveyor';
    s.conveyor = d.clone().multiplyScalar(speed);
    const tex = Tex.conveyor().clone();
    tex.needsUpdate = true;
    const along = dir === 'back';
    const pw = along ? w - 0.4 : len - 0.4, ph = along ? len - 0.4 : w - 0.4;
    tex.repeat.set(along ? 1 : 1, (along ? len : w) / 3);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    plane.rotation.order = 'YXZ';
    plane.rotation.y = Math.atan2(-d.x, -d.z);
    plane.rotation.x = -Math.PI / 2;
    const c = b.P(0, 0.03, gap + len / 2);
    plane.position.copy(c);
    plane.receiveShadow = true;
    b.w.add(plane);
    b.w.updaters.push((t, dt) => (tex.offset.y -= (speed * dt) / 3));
    b.advance(gap + len);
  },

  gears(b, { n = 3, r = 3, gap = 2.2, speed = 0.9 } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      const mesh = gearMesh(r);
      b.disc(0, v + r, r, { h: 1, mesh, rotSpeed: speed * (i % 2 ? -1 : 1) });
      v += r * 2;
    }
    b.advance(v);
  },

  pushers(b, { len = 18, w = 3.6, n = 3, period = 3.2, gap = 2.5 } = {}) {
    b.plat(0, gap + len / 2, w, len);
    for (let i = 0; i < n; i++) {
      const v = gap + ((i + 1) * len) / (n + 1);
      const side = i % 2 ? 1 : -1;
      const retracted = w / 2 + 2.3;
      const right = b.dirVec('u');
      const mesh = b.platMesh(4, 2.2, 1.4, { material: mat('#ffca28', { map: Tex.stripes('#ffca28', '#263238') }), topMat: null, noEdge: true });
      b.plat(side * retracted, v, 4, 1.4, {
        top: 2.2, h: 2.2, mesh,
        motion: (t) => {
          const k = 0.5 + 0.5 * Math.cos((t / period) * TAU + i * 2.1);
          return right.clone().multiplyScalar(-side * retracted * k * 0.98);
        },
      });
    }
    b.advance(gap + len);
  },

  doors(b, { len = 20, w = 6, n = 2, period = 3.4, gap = 2.5 } = {}) {
    b.plat(0, gap + len / 2, w, len);
    for (let i = 0; i < n; i++) {
      const v = gap + ((i + 1) * len) / (n + 1);
      const mesh = b.platMesh(w, 3, 0.8, { material: mat('#e53935', { map: Tex.stripes('#ffffff', '#e53935') }), topMat: null, noEdge: true });
      b.plat(0, v, w, 0.8, {
        top: 3, h: 3, mesh,
        motion: (t) => {
          const s = Math.sin((t / period) * TAU + i * 1.7);
          const open = Math.min(1, Math.max(0, 0.5 + s * 1.6));
          return new THREE.Vector3(0, -3.05 * open, 0);
        },
      });
    }
    b.advance(gap + len);
  },

  pendulums(b, { len = 16, w = 3, n = 2, period = 2.8, log = false, color = '#795548', gap = 2.5 } = {}) {
    b.plat(0, gap + len / 2, w, len);
    for (let i = 0; i < n; i++) {
      const v = gap + ((i + 1) * len) / (n + 1);
      b.pendulum(v, { dy: 7.6, len: 6.6, amp: 1.05, period, phase: i * 1.9, ball: log ? 0.7 : 0.9, log, color });
    }
    b.advance(gap + len);
  },

  arc(b, { dir = 1, R = 14, n = 5, r = 1.5, dy = 0 } = {}) {
    for (let i = 1; i <= n; i++) {
      const phi = (i / n) * (Math.PI / 2);
      const u = -dir * (R - R * Math.cos(phi));
      const v = R * Math.sin(phi);
      b.disc(u, v, r, { top: dy * i });
    }
    const end = b.P(-dir * R, 0, R);
    b.x = end.x;
    b.z = end.z;
    b.turn(dir);
    b.advance(r, dy * n);
  },

  beams(b, { n = 3, len = 7, w = 1.4, gap = 2, zig = 0 } = {}) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += gap;
      b.plat(zig ? (i % 2 ? zig : -zig) : 0, v + len / 2, w, len, { h: 0.8 });
      v += len;
    }
    b.advance(v);
  },
};

function gearMesh(r) {
  const g = new THREE.Group();
  const m = mat('#90a4ae', { metal: 0.8, rough: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 1, 24), m);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r * 0.93, 0.12, 24), mat('#ffca28', { map: Tex.stripes('#ffca28', '#37474f') }));
  top.position.y = 0.48;
  top.receiveShadow = true;
  g.add(top);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.25, 0.2, 12), mat('#37474f', { metal: 0.8 }));
  hub.position.y = 0.55;
  g.add(hub);
  const teeth = 14;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.6), m);
    t.position.set(Math.cos(a) * r * 0.97, -0.03, Math.sin(a) * r * 0.97);
    t.rotation.y = -a;
    g.add(t);
  }
  return g;
}

// ── Stage layouts ────────────────────────────────────────────
function start(b, msg) {
  b.plat(0, 0, 10, 10, { color: b.th.cpColor });
  b.w.spawn = b.P(0, 0.05, -2);
  b.w.spawnHeading = 0;
  b.advance(5);
  if (msg) b.sign(msg, 0, 4.2, -3);
}

/** Turn at the checkpoint pad we're standing on. */
function turnHere(b, dir) {
  b.advance(-2.5);
  b.turn(dir);
  b.advance(3);
  const cp = b.w.checkpoints[b.w.checkpoints.length - 1];
  if (cp) cp.heading = b.h;
}

const CP = (b, gap = 2.5, dy = 0) => b.checkpoint(gap, { dy });
const FINISH = (b, gap = 3) => b.checkpoint(gap, { final: true });

const LAYOUTS = {
  1(b) {
    start(b, 'WASD / joystick to move\nSPACE / ⬆ button to jump');
    Seg.steps(b, { n: 3, gap: 1.5, w: 6, d: 5 });
    CP(b, 1.6);
    b.sign('Checkpoints save progress\nand give +7 coins!', 0, 4, -2.5, { bg: 'rgba(0,120,60,0.75)' });
    Seg.steps(b, { n: 3, gap: 2, w: 6, d: 5, dy: 0.8 });
    CP(b, 2, 0.8);
    Seg.bridge(b, { len: 12, w: 3.4, gap: 2 });
    Seg.steps(b, { n: 2, gap: 2.4, w: 5, d: 5 });
    CP(b, 2.2);
    Seg.steps(b, { n: 4, gap: 2.2, w: 4.5, d: 4.5, zig: 1.5 });
    CP(b, 2.2);
    turnHere(b, 1);
    b.sign('Jump over or walk around!', 0, 4, 3);
    Seg.crates(b, { len: 18, w: 7, gap: 2 });
    CP(b, 2);
    Seg.steps(b, { n: 3, gap: 2.5, w: 5, d: 5, dy: -0.8 });
    CP(b, 2.5, -0.8);
    Seg.steps(b, { n: 4, gap: 2, disc: true, r: 2.4 });
    CP(b, 2.2);
    turnHere(b, -1);
    Seg.beams(b, { n: 3, len: 6, w: 2.2, gap: 2 });
    CP(b, 2);
    Seg.steps(b, { n: 4, gap: 2.3, w: 4.5, d: 4.5, dy: 1 });
    CP(b, 2.3, 1);
    Seg.steps(b, { n: 3, gap: 2.8, w: 5, d: 5 });
    FINISH(b, 2.8);
  },

  2(b) {
    start(b, 'Moving Madness!\nTime your jumps');
    Seg.steps(b, { n: 1, gap: 2, w: 5, d: 5 });
    Seg.sideMovers(b, { n: 2, amp: 2, period: 4.5, w: 4, d: 4 });
    CP(b, 2.4);
    Seg.sideMovers(b, { n: 3, amp: 2.8, period: 4.5, w: 4, d: 4, phaseStep: Math.PI });
    CP(b, 2.4);
    Seg.ferry(b, { len: 12, w: 4, d: 4, period: 5.5 });
    CP(b, 0.2);
    Seg.elevators(b, { n: 3, rise: 1.2, amp: 1.1, period: 4.2 });
    CP(b, 2.4, 1.2);
    turnHere(b, 1);
    Seg.sideMovers(b, { n: 4, amp: 2.6, period: 4, w: 4, d: 4, phaseStep: Math.PI / 2 });
    CP(b, 2.4);
    Seg.steps(b, { n: 2, gap: 2.4, w: 4, d: 4 });
    Seg.ferry(b, { len: 13, period: 5.5 });
    CP(b, 0.2);
    Seg.ferry(b, { len: 12, period: 5 });
    Seg.ferry(b, { len: 12, period: 5 });
    CP(b, 0.2);
    turnHere(b, -1);
    Seg.sideMovers(b, { n: 4, amp: 2.4, period: 4, w: 3.4, d: 3.4, phaseStep: 0.9 });
    CP(b, 2.4);
    Seg.elevators(b, { n: 2, rise: 1.3, amp: 1.2, period: 3.6 });
    Seg.sideMovers(b, { n: 2, amp: 2.5, period: 3.8, w: 3.6, d: 3.6 });
    CP(b, 2.4, 0);
    Seg.sideMovers(b, { n: 3, amp: 3, period: 4, w: 3.6, d: 3.6, phaseStep: Math.PI, dy: 0.6 });
    FINISH(b, 2.5);
  },

  3(b) {
    start(b, 'Lava Leap!\nDon\'t touch the lava');
    Seg.steps(b, { n: 5, gap: 2.2, disc: true, r: 1.5, zig: 1.2 });
    CP(b, 2.2);
    b.sign('Glowing tiles vanish —\nwatch them flicker!', 0, 4, -2.5);
    Seg.blinkers(b, { n: 4, gap: 2, on: 2.8, off: 1.4, stagger: 0.7 });
    CP(b, 2);
    Seg.steps(b, { n: 5, gap: 2.3, disc: true, r: 1.3, zig: 1.6, dy: 0.4 });
    CP(b, 2.3, 0.4);
    turnHere(b, 1);
    b.sign('Cracked rocks crumble — keep moving!', 0, 4, 3);
    Seg.crumbles(b, { n: 4, gap: 2.2, w: 3.5, d: 3.5 });
    CP(b, 2.2);
    Seg.sideMovers(b, { n: 3, amp: 2.5, period: 4.2, w: 3.6, d: 3.6, phaseStep: Math.PI });
    CP(b, 2.4);
    Seg.twoLaneBlink(b, { n: 4, gap: 2, on: 2.2, off: 2 });
    CP(b, 2);
    turnHere(b, -1);
    Seg.steps(b, { n: 5, gap: 2.2, disc: true, r: 1.4, dy: 0.6, zig: 1 });
    CP(b, 2.2, 0.6);
    Seg.crumbles(b, { n: 2, gap: 2.2 });
    Seg.steps(b, { n: 2, gap: 2.4, disc: true, r: 1.4 });
    Seg.crumbles(b, { n: 2, gap: 2.2 });
    CP(b, 2.2);
    Seg.blinkers(b, { n: 5, gap: 2, on: 2.2, off: 1.3, stagger: 0.55, d: 3.6, w: 3.6 });
    CP(b, 2);
    Seg.steps(b, { n: 4, gap: 2.6, disc: true, r: 1.3, zig: 1.4 });
    FINISH(b, 2.6);
  },

  4(b) {
    start(b, 'SPEED RUN!\nKeep your momentum');
    Seg.hurdles(b, { len: 26, n: 3, w: 7 });
    CP(b, 2.5);
    b.sign('Green pads launch you up!', 0, 4, -2.5);
    Seg.padJump(b, { rise: 5, gap: 3.5, land: 8 });
    CP(b, 2.5, 0);
    Seg.hurdles(b, { len: 20, n: 2, w: 6 });
    Seg.steps(b, { n: 2, gap: 3, w: 6, d: 6 });
    CP(b, 3);
    b.sign('Doors open on a timer', 0, 4, -2.5);
    Seg.doors(b, { len: 20, n: 2, period: 3.6 });
    CP(b, 2.5);
    turnHere(b, 1);
    b.sign('Boost pads fling you forward!', 0, 4, 3);
    Seg.boostPad(b, { gap: 9 });
    CP(b, 2.5);
    Seg.hurdles(b, { len: 30, n: 5, w: 6 });
    CP(b, 2.5);
    Seg.doors(b, { len: 24, n: 3, period: 3.2 });
    CP(b, 2.5);
    turnHere(b, -1);
    Seg.padJump(b, { rise: 5, gap: 3.5, land: 6 });
    Seg.boostPad(b, { gap: 10 });
    CP(b, 2.5);
    Seg.hurdles(b, { len: 18, n: 2, w: 6 });
    Seg.steps(b, { n: 3, gap: 3.4, w: 5, d: 5 });
    CP(b, 3.4);
    Seg.doors(b, { len: 16, n: 2, period: 3 });
    Seg.hurdles(b, { len: 16, n: 2, w: 6 });
    FINISH(b, 3);
  },

  5(b) {
    start(b, 'Sky High ☁\nDon\'t look down!');
    Seg.steps(b, { n: 4, gap: 2.5, disc: true, r: 1.6 });
    CP(b, 2.5);
    Seg.arc(b, { dir: 1, R: 14, n: 5, r: 1.5 });
    CP(b, 2.5);
    b.sign('Trampolines bounce you high!', 0, 4, -2.5);
    Seg.bouncers(b, { n: 3, spacing: 7, color: '#40c4ff' });
    CP(b, 3);
    Seg.beams(b, { n: 3, len: 7, w: 1.5, gap: 2.2 });
    CP(b, 2.2);
    Seg.arc(b, { dir: -1, R: 14, n: 5, r: 1.4, dy: 0.4 });
    CP(b, 2.5);
    Seg.steps(b, { n: 5, gap: 2.4, disc: true, r: 1.4, dy: 0.8 });
    CP(b, 2.4, 0.8);
    Seg.bouncers(b, { n: 3, spacing: 7, rise: 1, color: '#40c4ff' });
    CP(b, 3, 1);
    Seg.sideMovers(b, { n: 3, amp: 2.6, period: 4.4, w: 3.4, d: 3.4, phaseStep: Math.PI });
    CP(b, 2.4);
    Seg.beams(b, { n: 4, len: 6, w: 1.3, gap: 2.2, zig: 1.4 });
    CP(b, 2.2);
    Seg.arc(b, { dir: 1, R: 14, n: 5, r: 1.3 });
    FINISH(b, 2.6);
  },

  6(b) {
    start(b, 'LASER LAB\nRed beams = danger!');
    b.sign('Beams flicker before they fire', 0, 3.2, 3.5, { bg: 'rgba(120,0,0,0.75)' });
    Seg.laserGates(b, { len: 18, n: 2, on: 1.5, off: 2.0 });
    CP(b, 2.5);
    b.sign('Jump over the spinning bar!', 0, 4, -2.5);
    Seg.spinner(b, { r: 5, speed: 1.2 });
    CP(b, 2.5);
    Seg.lowLaser(b, { len: 16, period: 3.8 });
    CP(b, 2.5);
    Seg.laserGates(b, { len: 24, n: 3, on: 1.5, off: 1.9, stagger: 1.0 });
    CP(b, 2.5);
    turnHere(b, 1);
    Seg.steps(b, { n: 2, gap: 2.4, w: 4, d: 4 });
    Seg.spinner(b, { r: 4.5, speed: 1.4 });
    CP(b, 2.5);
    Seg.doubleSpinner(b, { r: 4.5, speed: 1.25 });
    CP(b, 2.5);
    Seg.sideMovers(b, { n: 3, amp: 2.4, period: 4.2, w: 3.6, d: 3.6, phaseStep: Math.PI });
    Seg.laserGates(b, { len: 12, n: 1, on: 1.4, off: 1.9 });
    CP(b, 2.5);
    turnHere(b, -1);
    Seg.lowLaser(b, { len: 18, period: 3.4 });
    Seg.laserGates(b, { len: 14, n: 2, on: 1.4, off: 1.8, stagger: 0.9 });
    CP(b, 2.5);
    Seg.steps(b, { n: 2, gap: 2.4, w: 4, d: 4, dy: 0.8 });
    Seg.spinner(b, { r: 5, speed: 1.5 });
    CP(b, 2.5);
    Seg.laserGates(b, { len: 20, n: 3, on: 1.3, off: 1.8, stagger: 0.6 });
    FINISH(b, 3);
  },

  7(b) {
    start(b, 'THE FACTORY\nMind the machines');
    b.sign('Conveyors push you back — run!', 0, 3.2, 3.5);
    Seg.conveyor(b, { len: 18, w: 5, speed: 3.5, dir: 'back' });
    CP(b, 2.5);
    b.sign('Gears spin you around', 0, 4, -2.5);
    Seg.gears(b, { n: 3, r: 3, speed: 0.8 });
    CP(b, 2.4);
    b.sign('Pushers knock you off!', 0, 4, -2.5);
    Seg.pushers(b, { len: 18, n: 3, period: 3.4 });
    CP(b, 2.5);
    Seg.conveyor(b, { len: 16, w: 5, speed: 2.5, dir: 'left' });
    CP(b, 2.5);
    turnHere(b, 1);
    Seg.elevators(b, { n: 3, rise: 1.2, amp: 1.2, period: 3.8 });
    Seg.gears(b, { n: 2, r: 3, speed: 1 });
    CP(b, 2.4);
    Seg.pushers(b, { len: 22, n: 4, period: 3, w: 3.4 });
    CP(b, 2.5);
    Seg.conveyor(b, { len: 20, w: 6, speed: 4.5, dir: 'back' });
    CP(b, 2.5);
    turnHere(b, -1);
    Seg.gears(b, { n: 2, r: 3, speed: 1.1 });
    Seg.sideMovers(b, { n: 2, amp: 2.4, period: 4, w: 3.6, d: 3.6, phaseStep: Math.PI });
    CP(b, 2.4);
    Seg.conveyor(b, { len: 14, w: 5, speed: 2.5, dir: 'right' });
    Seg.pushers(b, { len: 14, n: 2, period: 2.8 });
    CP(b, 2.5);
    Seg.gears(b, { n: 3, r: 2.8, speed: 1.2 });
    Seg.conveyor(b, { len: 14, w: 5, speed: 4, dir: 'back' });
    FINISH(b, 3);
  },

  8(b) {
    start(b, 'JUNGLE ESCAPE\nWatch out for logs!');
    Seg.steps(b, { n: 4, gap: 2.4, w: 4, d: 4, zig: 1.2 });
    CP(b, 2.4);
    Seg.pendulums(b, { len: 16, n: 2, log: true, period: 3 });
    CP(b, 2.5);
    b.sign('Bouncy mushrooms!', 0, 4, -2.5);
    Seg.bouncers(b, { n: 3, spacing: 7, r: 1.6, mushroom: true, color: '#e53935' });
    CP(b, 3);
    b.sign('Rotten bridges collapse — don\'t stop!', 0, 4, -2.5);
    Seg.collapseBridge(b, { n: 6 });
    CP(b, 2.2);
    turnHere(b, 1);
    Seg.pendulums(b, { len: 20, n: 3, period: 2.6, color: '#455a64' });
    CP(b, 2.5);
    Seg.bouncers(b, { n: 3, spacing: 7, r: 1.6, mushroom: true, rise: 1, color: '#8e24aa' });
    CP(b, 3, 1);
    Seg.collapseBridge(b, { n: 9, plank: 1.6 });
    CP(b, 2.2);
    turnHere(b, -1);
    Seg.sideMovers(b, { n: 2, amp: 2.3, period: 4.4, w: 3.6, d: 3.6, phaseStep: Math.PI });
    Seg.pendulums(b, { len: 12, n: 1, log: true, period: 2.8 });
    CP(b, 2.5);
    Seg.bouncers(b, { n: 2, spacing: 7, r: 1.6, mushroom: true, color: '#fb8c00' });
    Seg.crumbles(b, { n: 3, gap: 2.4, w: 3.4, d: 3.4 });
    CP(b, 2.4);
    Seg.pendulums(b, { len: 18, n: 3, period: 2.4, log: true });
    FINISH(b, 3);
  },

  9(b) {
    start(b, 'NEON NIGHTMARE\nStay sharp!');
    Seg.blinkers(b, { n: 5, gap: 2, on: 2.2, off: 1.3, stagger: 0.55, w: 3.6, d: 3.6 });
    CP(b, 2);
    Seg.lowLaser(b, { len: 16, period: 3.2, w: 6 });
    CP(b, 2.5);
    Seg.sideMovers(b, { n: 4, amp: 2.6, period: 3.8, w: 3.2, d: 3.2, phaseStep: Math.PI / 2 });
    CP(b, 2.4);
    Seg.doubleSpinner(b, { r: 4.5, speed: 1.4 });
    CP(b, 2.5);
    turnHere(b, 1);
    Seg.blinkers(b, { n: 3, gap: 2, on: 2.2, off: 1.4, stagger: 0.6 });
    Seg.laserGates(b, { len: 14, n: 2, w: 6, on: 1.3, off: 1.8, stagger: 0.8 });
    CP(b, 2.5);
    Seg.crumbles(b, { n: 5, gap: 2, w: 3.2, d: 3.2, delay: 0.5, dy: 0.4 });
    CP(b, 2.2, 0.4);
    Seg.pendulums(b, { len: 18, n: 3, period: 2.4, color: '#ff2fd6' });
    CP(b, 2.5);
    turnHere(b, -1);
    Seg.twoLaneBlink(b, { n: 5, gap: 2, on: 1.8, off: 1.8 });
    CP(b, 2);
    Seg.elevators(b, { n: 2, rise: 1.2, amp: 1.2, period: 3.4 });
    Seg.lowLaser(b, { len: 14, period: 2.8, w: 6 });
    Seg.laserGates(b, { len: 10, n: 1, w: 6, on: 1.2, off: 1.8 });
    CP(b, 2.5);
    Seg.sideMovers(b, { n: 3, amp: 2.4, period: 3.6, w: 3.2, d: 3.2, phaseStep: Math.PI });
    Seg.blinkers(b, { n: 3, gap: 2.2, on: 1.9, off: 1.3, stagger: 0.5, w: 3.4, d: 3.4 });
    FINISH(b, 2.4);
  },

  10(b) {
    start(b, 'THE ULTIMATE ESCAPE\nEverything you\'ve learned!');
    Seg.sideMovers(b, { n: 3, amp: 2.6, period: 4.2, w: 3.6, d: 3.6, phaseStep: Math.PI });
    CP(b, 2.4);
    Seg.steps(b, { n: 5, gap: 2.4, disc: true, r: 1.4, zig: 1.5, dy: 0.4 });
    CP(b, 2.4, 0.4);
    Seg.laserGates(b, { len: 20, n: 3, w: 6, on: 1.4, off: 1.9, stagger: 0.9 });
    CP(b, 2.5);
    Seg.blinkers(b, { n: 4, gap: 2, on: 2.2, off: 1.3, stagger: 0.6 });
    Seg.crumbles(b, { n: 2, gap: 2.2 });
    CP(b, 2.2);
    turnHere(b, 1);
    Seg.conveyor(b, { len: 14, w: 5, speed: 3.5, dir: 'back' });
    Seg.pushers(b, { len: 16, n: 3, period: 3 });
    CP(b, 2.5);
    Seg.pendulums(b, { len: 18, n: 3, period: 2.6, log: true });
    CP(b, 2.5);
    Seg.padJump(b, { rise: 5, gap: 3.5, land: 6 });
    Seg.bouncers(b, { n: 2, spacing: 7, color: '#ff4081', rise: 0.5 });
    CP(b, 3, 0.5);
    turnHere(b, -1);
    Seg.spinner(b, { r: 5, speed: 1.4 });
    Seg.lowLaser(b, { len: 14, period: 3, w: 6 });
    CP(b, 2.5);
    b.sign('FINAL RUN — increasingly big jumps!', 0, 4, -2.5, { bg: 'rgba(120,0,90,0.8)' });
    // Final sequence: each gap a little bigger than the last (all reachable with a normal jump)
    let v = 0;
    const gaps = [2.6, 3.0, 3.4, 3.8, 4.2, 4.6];
    gaps.forEach((g, i) => {
      v += g;
      b.plat(0, v + 1.75, 3.5, 3.5, { top: 0.5 * (i + 1) });
      v += 3.5;
    });
    b.advance(v, 0.5 * gaps.length);
    CP(b, 3.4);
    Seg.ferry(b, { len: 12, period: 5 });
    Seg.steps(b, { n: 3, gap: 4.4, w: 3.2, d: 3.2, dy: 0.6 });
    FINISH(b, 4);
  },
};

// ── Decorations ──────────────────────────────────────────────
function rand(a, b) {
  return a + Math.random() * (b - a);
}

/** Random positions beside the course that stay clear of the path. */
function sidePositions(world, count, minOff, maxOff, clear = 9) {
  const path = world.path;
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 30) {
    const p = path[Math.floor(Math.random() * path.length)];
    const a = Math.random() * TAU;
    const d = rand(minOff, maxOff);
    const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    let ok = true;
    for (const q of path) {
      const dx = q.x - x, dz = q.z - z;
      if (dx * dx + dz * dz < clear * clear) { ok = false; break; }
    }
    if (ok) out.push(new THREE.Vector3(x, p.y, z));
  }
  return out;
}

function bounds(world) {
  const box = new THREE.Box3();
  world.path.forEach((p) => box.expandByPoint(p));
  return box;
}

function groundPlane(world, y, material, pad = 200) {
  const bx = bounds(world);
  const w = bx.max.x - bx.min.x + pad * 2, d = bx.max.z - bx.min.z + pad * 2;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  m.rotation.x = -Math.PI / 2;
  m.position.set((bx.min.x + bx.max.x) / 2, y, (bx.min.z + bx.max.z) / 2);
  m.receiveShadow = true;
  world.add(m);
  return m;
}

function instanced(world, geo, material, positions, fn) {
  const im = new THREE.InstancedMesh(geo, material, positions.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  positions.forEach((pos, i) => {
    const r = fn ? fn(pos, i) : {};
    p.copy(pos);
    if (r.dy) p.y += r.dy;
    e.set(r.rx || 0, r.ry ?? Math.random() * TAU, r.rz || 0);
    q.setFromEuler(e);
    s.setScalar(r.s ?? 1);
    if (r.sy) s.y = r.sy;
    m4.compose(p, q, s);
    im.setMatrixAt(i, m4);
  });
  im.castShadow = false;
  im.receiveShadow = true;
  world.add(im);
  return im;
}

function clouds(world, n, yMin, yMax, color = '#ffffff', opacity = 0.95, minOff = 25, maxOff = 120) {
  const pts = sidePositions(world, n, minOff, maxOff, 14);
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const material = mat(color, { rough: 1, flat: true, transparent: opacity < 1, opacity });
  const puffs = [];
  pts.forEach((p) => {
    const y = rand(yMin, yMax);
    for (let k = 0; k < 4; k++) puffs.push({ p: new THREE.Vector3(p.x + rand(-4, 4), y + rand(-1, 1), p.z + rand(-3, 3)), s: rand(2.5, 5) });
  });
  instanced(world, geo, material, puffs.map((c) => c.p), (pos, i) => ({ s: puffs[i].s, sy: puffs[i].s * 0.6 }));
}

function trees(world, n, baseY, { trunk = '#795548', leaf = '#43a047', tall = 1, minOff = 14, maxOff = 70 } = {}) {
  const pts = sidePositions(world, n, minOff, maxOff, 10).map((p) => new THREE.Vector3(p.x, baseY, p.z));
  const scales = pts.map(() => rand(0.8, 1.6) * tall);
  instanced(world, new THREE.CylinderGeometry(0.5, 0.8, 6, 8).translate(0, 3, 0), mat(trunk), pts, (p, i) => ({ s: scales[i] }));
  instanced(world, new THREE.IcosahedronGeometry(3.4, 1).translate(0, 7.5, 0), mat(leaf, { flat: true }), pts, (p, i) => ({ s: scales[i] }));
}

function floatingIslands(world, n, yMin, yMax, minOff = 40, maxOff = 140) {
  const pts = sidePositions(world, n, minOff, maxOff, 20);
  pts.forEach((p) => {
    const g = new THREE.Group();
    const s = rand(3, 8);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(s, s * 1.6, 7), mat('#8d6e63', { flat: true }));
    rock.rotation.x = Math.PI;
    rock.position.y = -s * 0.8;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.95, 0.8, 7), mat('#7cb342', { flat: true }));
    const tree = new THREE.Mesh(new THREE.IcosahedronGeometry(s * 0.35, 0), mat('#2e7d32', { flat: true }));
    tree.position.set(s * 0.3, s * 0.4, 0);
    g.add(rock, top, tree);
    g.position.set(p.x, rand(yMin, yMax), p.z);
    world.add(g);
    const by = g.position.y, ph = Math.random() * TAU;
    world.updaters.push((t) => (g.position.y = by + Math.sin(t * 0.5 + ph) * 1.2));
  });
}

function lavaSea(world, y) {
  const tex = Tex.lava().clone();
  tex.needsUpdate = true;
  tex.repeat.set(30, 30);
  const m = new THREE.MeshBasicMaterial({ map: tex, color: '#ffffff' });
  const plane = groundPlane(world, y, m, 260);
  world.lavaY = y;
  world.updaters.push((t) => {
    tex.offset.x = t * 0.01;
    tex.offset.y = Math.sin(t * 0.3) * 0.05;
  });
  // embers
  const n = 300;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const bx = bounds(world);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rand(bx.min.x - 40, bx.max.x + 40);
    pos[i * 3 + 1] = y + rand(0, 25);
    pos[i * 3 + 2] = rand(bx.min.z - 40, bx.max.z + 40);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffab40', size: 0.35, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  world.add(pts);
  world.updaters.push((t, dt) => {
    for (let i = 0; i < n; i++) {
      pos[i * 3 + 1] += dt * (1 + (i % 5) * 0.4);
      if (pos[i * 3 + 1] > y + 25) pos[i * 3 + 1] = y;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return plane;
}

function neonGrid(world, y, color = '#ff2fd6') {
  const tex = Tex.grid(color, '#08020f').clone();
  tex.needsUpdate = true;
  tex.repeat.set(120, 120);
  const plane = groundPlane(world, y, new THREE.MeshBasicMaterial({ map: tex }), 300);
  world.updaters.push((t) => (tex.offset.y = -t * 0.15));
  return plane;
}

const DECOR = {
  park(world, b) {
    const gy = b.minY - 22;
    groundPlane(world, gy, mat('#7ed957', { map: Object.assign(Tex.noise('#6cc644', 40).clone(), { repeat: new THREE.Vector2(80, 80), needsUpdate: true }), rough: 1 }), 260);
    trees(world, 60, gy, { minOff: 18, maxOff: 90, tall: 1 });
    clouds(world, 26, 12, 30);
    // flowers / hills
    const hills = sidePositions(world, 18, 30, 120, 18).map((p) => new THREE.Vector3(p.x, gy, p.z));
    instanced(world, new THREE.SphereGeometry(12, 16, 10), mat('#8bc34a', { rough: 1 }), hills, () => ({ s: rand(0.8, 2), sy: rand(0.5, 1.2) }));
  },
  candy(world, b) {
    const gy = b.minY - 24;
    groundPlane(world, gy, mat('#f8bbd0', { rough: 0.8 }), 260);
    clouds(world, 26, 10, 30, '#ffffff');
    const pts = sidePositions(world, 18, 20, 80, 14);
    const cols = ['#ff80ab', '#80d8ff', '#ccff90', '#ffd180', '#b388ff'];
    pts.forEach((p, i) => {
      const donut = new THREE.Mesh(new THREE.TorusGeometry(rand(3, 6), rand(1, 1.8), 12, 30), mat(cols[i % cols.length], { rough: 0.3 }));
      donut.position.set(p.x, p.y + rand(-6, 14), p.z);
      world.add(donut);
      const sp = rand(0.2, 0.6) * (i % 2 ? 1 : -1);
      world.updaters.push((t, dt) => { donut.rotation.x += dt * sp; donut.rotation.y += dt * sp * 0.7; });
    });
    // lollipops
    const lp = sidePositions(world, 24, 14, 60, 10);
    lp.forEach((p, i) => {
      const g = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 28, 6), mat('#ffffff'));
      stick.position.y = -14;
      const candy = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.8, 24), mat(cols[i % cols.length], { map: Tex.stripes('#ffffff', cols[i % cols.length]) }));
      candy.rotation.x = Math.PI / 2;
      g.add(stick, candy);
      g.position.set(p.x, gy + 28, p.z);
      world.add(g);
    });
  },
  lava(world, b) {
    lavaSea(world, -4);
    const pts = sidePositions(world, 10, 50, 140, 30);
    pts.forEach((p) => {
      const h = rand(25, 55);
      const v = new THREE.Mesh(new THREE.ConeGeometry(h * 0.7, h, 9, 1, true), mat('#3e2723', { flat: true }));
      v.position.set(p.x, -4 + h / 2, p.z);
      const top = new THREE.Mesh(new THREE.CircleGeometry(h * 0.12, 9), basic('#ff6d00'));
      top.rotation.x = -Math.PI / 2;
      top.position.set(p.x, -4 + h * 0.9, p.z);
      world.add(v);
      world.add(top);
    });
    const rocks = sidePositions(world, 40, 10, 60, 8).map((p) => new THREE.Vector3(p.x, -4, p.z));
    instanced(world, new THREE.DodecahedronGeometry(2, 0), mat('#3e2723', { flat: true }), rocks, () => ({ s: rand(0.8, 2.5), sy: rand(0.6, 2) }));
  },
  track(world, b) {
    const gy = b.minY - 18;
    const g = groundPlane(world, gy, mat('#81c784', { map: Object.assign(Tex.checker('#81c784', '#66bb6a').clone(), { repeat: new THREE.Vector2(60, 60), needsUpdate: true }) }), 240);
    clouds(world, 20, 14, 34);
    const stands = sidePositions(world, 14, 22, 60, 16);
    stands.forEach((p, i) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 6), mat(i % 2 ? '#1e88e5' : '#fb8c00'));
      s.position.set(p.x, gy + 5, p.z);
      s.rotation.y = Math.random() * TAU;
      world.add(s);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshBasicMaterial({ map: Tex.checker('#ffffff', '#111111'), side: THREE.DoubleSide }));
      flag.position.set(p.x, gy + 13, p.z);
      world.add(flag);
      world.updaters.push((t) => (flag.rotation.y = Math.sin(t + i) * 0.5));
    });
    trees(world, 30, gy, { minOff: 30, maxOff: 100 });
  },
  sky(world, b) {
    const below = b.minY - 30;
    clouds(world, 120, below - 4, below + 4, '#ffffff', 1, 0, 160);
    clouds(world, 20, 10, 30, '#fff3e0', 0.9);
    floatingIslands(world, 16, -10, 30);
  },
  lab(world, b) {
    const gy = b.minY - 20;
    const tex = Tex.grid('#26c6da', '#07131c').clone();
    tex.needsUpdate = true;
    tex.repeat.set(100, 100);
    groundPlane(world, gy, new THREE.MeshBasicMaterial({ map: tex }), 260);
    const pts = sidePositions(world, 30, 14, 70, 12);
    pts.forEach((p, i) => {
      const h = rand(20, 45);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(3, h, 3), mat('#263238', { metal: 0.7, rough: 0.3 }));
      pil.position.set(p.x, gy + h / 2, p.z);
      world.add(pil);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.3, 3.1), basic(i % 2 ? '#18ffff' : '#ff1744'));
      strip.position.set(p.x, gy + h * rand(0.5, 0.95), p.z);
      world.add(strip);
    });
    // floating holo rings
    sidePositions(world, 10, 16, 50, 12).forEach((p, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3, 0.12, 8, 40), basic('#18ffff', { transparent: true, opacity: 0.6, additive: true }));
      ring.position.set(p.x, p.y + rand(4, 14), p.z);
      world.add(ring);
      world.updaters.push((t) => { ring.rotation.x = t * 0.7 + i; ring.rotation.y = t * 0.4; });
    });
  },
  factory(world, b) {
    const gy = b.minY - 20;
    groundPlane(world, gy, mat('#5d4037', { map: Object.assign(Tex.stripes('#6d4c41', '#5d4037').clone(), { repeat: new THREE.Vector2(80, 80), needsUpdate: true }) }), 240);
    const pts = sidePositions(world, 12, 25, 90, 18);
    pts.forEach((p, i) => {
      const h = rand(25, 50);
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.8, h, 12), mat('#8d6e63'));
      ch.position.set(p.x, gy + h / 2, p.z);
      world.add(ch);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.2, 12), mat('#e53935'));
      band.position.set(p.x, gy + h - 2, p.z);
      world.add(band);
      // smoke puffs
      const puffs = [];
      for (let k = 0; k < 4; k++) {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(2, 1), mat('#9e9e9e', { transparent: true, opacity: 0.6, flat: true, unique: true }));
        world.add(s);
        puffs.push(s);
      }
      world.updaters.push((t) => puffs.forEach((s, k) => {
        const ph = ((t * 0.3 + k / 4 + i * 0.13) % 1);
        s.position.set(p.x + ph * 6, gy + h + ph * 14, p.z);
        s.scale.setScalar(0.6 + ph * 2.2);
        s.material.opacity = 0.6 * (1 - ph);
      }));
    });
    const gp = sidePositions(world, 10, 18, 50, 14);
    gp.forEach((p, i) => {
      const g = gearMesh(rand(4, 8));
      g.rotation.x = Math.PI / 2;
      g.position.set(p.x, p.y + rand(0, 10), p.z);
      world.add(g);
      const sp = rand(0.3, 0.8) * (i % 2 ? 1 : -1);
      world.updaters.push((t, dt) => (g.rotation.y += dt * sp));
    });
  },
  jungle(world, b) {
    const gy = b.minY - 16;
    const water = groundPlane(world, gy, mat('#26a69a', { rough: 0.2, metal: 0.3, transparent: true, opacity: 0.92 }), 240);
    trees(world, 70, gy, { leaf: '#2e7d32', trunk: '#5d4037', tall: 2.4, minOff: 12, maxOff: 80 });
    // waterfalls
    sidePositions(world, 8, 30, 70, 20).forEach((p) => {
      const h = 40;
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(14, h, 8), mat('#6d4c41', { flat: true }));
      cliff.position.set(p.x, gy + h / 2, p.z);
      world.add(cliff);
      const tex = Tex.stripes('#e0f7fa', '#4fc3f7').clone();
      tex.needsUpdate = true;
      tex.repeat.set(2, 6);
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(6, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85 }));
      fall.position.set(p.x, gy + h / 2, p.z + 4.05);
      world.add(fall);
      world.updaters.push((t) => (tex.offset.y = t * 0.8));
    });
    // hanging vines near the path
    const vines = [];
    world.path.forEach((p, i) => {
      if (i % 2) return;
      for (const s of [-1, 1]) vines.push(new THREE.Vector3(p.x + s * rand(5, 9), p.y + rand(6, 10), p.z + rand(-3, 3)));
    });
    instanced(world, new THREE.CylinderGeometry(0.08, 0.08, 8, 5).translate(0, 0, 0), mat('#33691e'), vines, () => ({ s: 1, sy: rand(0.6, 1.2), ry: 0 }));
    const flowers = sidePositions(world, 40, 6, 30, 5).map((p) => new THREE.Vector3(p.x, p.y - rand(2, 8), p.z));
    instanced(world, new THREE.IcosahedronGeometry(0.8, 0), mat('#ff4081', { emissive: '#ff4081', emissiveIntensity: 0.3, flat: true }), flowers);
  },
  neon(world, b) {
    neonGrid(world, b.minY - 20, '#ff2fd6');
    // stars
    const n = 500;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, e = rand(0.05, 1.2), r = 400;
      pos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 1.4, sizeAttenuation: false, fog: false }));
    stars.userData.followCamera = true;
    world.add(stars);
    world.stars = stars;
    const cols = ['#ff2fd6', '#00e5ff', '#76ff03', '#ffea00'];
    sidePositions(world, 24, 16, 80, 12).forEach((p, i) => {
      const h = rand(15, 40);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 1.2), basic(cols[i % 4]));
      pil.position.set(p.x, b.minY - 20 + h / 2, p.z);
      world.add(pil);
    });
    sidePositions(world, 12, 18, 60, 14).forEach((p, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rand(3, 6), 0.2, 8, 48), basic(cols[(i + 1) % 4]));
      ring.position.set(p.x, p.y + rand(2, 16), p.z);
      world.add(ring);
      world.updaters.push((t) => { ring.rotation.y = t * 0.5 + i; ring.rotation.x = Math.sin(t * 0.3 + i); });
    });
  },
  finale(world, b) {
    lavaSea(world, -4);
    floatingIslands(world, 14, 0, 30, 40, 140);
    clouds(world, 16, 18, 35, '#ffd1dc', 0.9);
    const cols = ['#7c4dff', '#ff4081', '#ffd740', '#40c4ff'];
    sidePositions(world, 16, 20, 70, 14).forEach((p, i) => {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(rand(2, 4)), mat(cols[i % 4], { emissive: cols[i % 4], emissiveIntensity: 0.5, flat: true }));
      crystal.position.set(p.x, p.y + rand(2, 14), p.z);
      world.add(crystal);
      world.updaters.push((t, dt) => { crystal.rotation.y += dt; crystal.position.y += Math.sin(t + i) * 0.01; });
    });
  },
};

const STAGE_THEME = { 1: 'park', 2: 'candy', 3: 'lava', 4: 'track', 5: 'sky', 6: 'lab', 7: 'factory', 8: 'jungle', 9: 'neon', 10: 'finale' };

/** Build a stage into the given world. Returns the theme. */
export function buildStage(world, stageId) {
  const theme = THEMES[STAGE_THEME[stageId]];
  const b = new Builder(world, theme);
  LAYOUTS[stageId](b);
  densifyPath(world);
  DECOR[theme.decor](world, b);
  world.killY = (theme.lava ? -4 : b.minY - 14);
  return theme;
}

/** A short showcase course for the main-menu background. */
export function buildShowcase(world, { christmas = false } = {}) {
  const theme = christmas ? CHRISTMAS_THEME : THEMES.park;
  const b = new Builder(world, theme);
  b.plat(0, 0, 8, 8, { color: '#ffffff' });
  b.advance(4);
  Seg.sideMovers(b, { n: 3, amp: 3, period: 4, phaseStep: Math.PI });
  b.checkpoint(2.4);
  Seg.spinner(b, { r: 5, speed: 1 });
  Seg.bouncers(b, { n: 2, spacing: 7, color: christmas ? '#2e7d32' : '#ff4081' });
  Seg.steps(b, { n: 3, gap: 2.4, disc: true, r: 1.6, dy: 1 });
  b.checkpoint(2.4, { dy: 1 });
  densifyPath(world);
  DECOR.park(world, b);
  if (christmas) {
    candyCane(world, new THREE.Vector3(2.7, 0, -1.2), Math.PI - 0.5);
    candyCane(world, new THREE.Vector3(1.4, 0, -3.6), Math.PI + 0.4);
  }
  return theme;
}

// Home-screen look during the Christmas event: red and green with snowy tops.
const CHRISTMAS_THEME = {
  ...THEMES.park,
  palette: ['#d32f2f', '#2e7d32', '#c62828', '#388e3c'],
  bodyMat: (c) => mat(c, { rough: 0.5 }),
  topMat: () => mat('#ffffff', { rough: 0.9 }),
};

/** A striped candy cane standing on the ground at `pos`, hook turned by `yaw`. */
function candyCane(world, pos, yaw = 0) {
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(0, 2.3, 0)];
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    pts.push(new THREE.Vector3(0.45 - Math.cos(a) * 0.45, 2.3 + Math.sin(a) * 0.45, 0));
  }
  pts.push(new THREE.Vector3(0.9, 2.05, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const tex = Tex.stripes('#ffffff', '#e53935').clone();
  tex.needsUpdate = true;
  tex.repeat.set(9, 1);
  const cane = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.13, 12, false), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }));
  cane.castShadow = true;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), mat('#ffffff', { rough: 0.3 }));
  cap.position.copy(pts[pts.length - 1]);
  cane.add(cap);
  cane.position.copy(pos);
  cane.rotation.y = yaw;
  world.add(cane);
  return cane;
}

function densifyPath(world) {
  const p = world.path;
  const out = [];
  for (let i = 0; i < p.length; i++) {
    if (i > 0) {
      const a = p[i - 1], c = p[i];
      const n = Math.floor(a.distanceTo(c) / 4);
      for (let k = 1; k < n; k++) out.push(a.clone().lerp(c, k / n));
    }
    out.push(p[i]);
  }
  world.path = out;
}
