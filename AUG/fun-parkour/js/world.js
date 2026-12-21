// World: solids, hazards, checkpoints, moving parts, and a course Builder.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { mat, basic, textSprite, Tex } from './textures.js';

const TAU = Math.PI * 2;
const geoCache = new Map();
function rbox(w, h, d, r = 0.14) {
  const k = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r}`;
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)));
  return geoCache.get(k);
}

// ── Solids ───────────────────────────────────────────────────
export class Solid {
  constructor(shape, opts) {
    this.shape = shape; // 'box' | 'cyl'
    this.pos = new THREE.Vector3();
    this.prev = new THREE.Vector3();
    this.delta = new THREE.Vector3();
    this.half = new THREE.Vector3(); // box half extents
    this.r = 0; // cylinder radius
    this.hh = 0; // cylinder half height
    this.rotSpeed = 0; // rad/s around Y (cylinders)
    this.rotDelta = 0;
    this.active = true;
    this.kind = 'normal';
    this.mesh = null;
    this.motion = null; // (t, outPos) => void
    Object.assign(this, opts);
    this.base = this.pos.clone();
    this.prev.copy(this.pos);
    this.updateBounds();
  }
  updateBounds() {
    const p = this.pos;
    if (this.shape === 'box') {
      this.minX = p.x - this.half.x; this.maxX = p.x + this.half.x;
      this.minY = p.y - this.half.y; this.maxY = p.y + this.half.y;
      this.minZ = p.z - this.half.z; this.maxZ = p.z + this.half.z;
    } else {
      this.minY = p.y - this.hh; this.maxY = p.y + this.hh;
      this.minX = p.x - this.r; this.maxX = p.x + this.r;
      this.minZ = p.z - this.r; this.maxZ = p.z + this.r;
    }
  }
  /** horizontal overlap with a player column of radius r at (x,z) */
  overlapsXZ(x, z, r) {
    if (this.shape === 'box') return x + r > this.minX && x - r < this.maxX && z + r > this.minZ && z - r < this.maxZ;
    const dx = x - this.pos.x, dz = z - this.pos.z;
    const rr = this.r + r * 0.6;
    return dx * dx + dz * dz < rr * rr;
  }
  overlaps(x, y, z, r, h) {
    if (!this.active) return false;
    if (y + h <= this.minY || y >= this.maxY) return false;
    return this.overlapsXZ(x, z, r);
  }
}

// ── World ────────────────────────────────────────────────────
export class World {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.solids = [];
    this.hazards = [];
    this.checkpoints = [];
    this.updaters = [];
    this.resetters = [];
    this.killY = -40;
    this.lavaY = null;
    this.spawn = new THREE.Vector3(0, 0.5, 2);
    this.spawnYaw = 0;
    this.time = 0;
    this.path = [];
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); }
      else if (o.material && o.material.userData?.unique) o.material.dispose();
    });
  }

  addSolid(s) {
    this.solids.push(s);
    if (s.mesh) this.group.add(s.mesh);
    return s;
  }
  addHazard(h) {
    this.hazards.push(h);
    return h;
  }
  add(obj) {
    this.group.add(obj);
    return obj;
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    for (const s of this.solids) {
      if (s.motion) {
        s.prev.copy(s.pos);
        s.motion(t, s.pos, dt);
        s.delta.subVectors(s.pos, s.prev);
        s.updateBounds();
        if (s.mesh) s.mesh.position.copy(s.pos);
      }
      if (s.rotSpeed) {
        s.rotDelta = s.rotSpeed * dt;
        if (s.mesh) s.mesh.rotation.y += s.rotDelta;
      }
    }
    for (const u of this.updaters) u(t, dt);
  }

  /** Called when the player respawns: rebuild collapsed platforms etc. */
  resetDynamic() {
    for (const r of this.resetters) r();
  }

  hazardHit(p, r, h) {
    if (this.lavaY !== null && p.y < this.lavaY + 0.25) return 'lava';
    for (const hz of this.hazards) if (hz.active !== false && hz.test(p, r, h)) return hz.type || 'hazard';
    return null;
  }
}

// ── Builder ──────────────────────────────────────────────────
// Lays out a course along a heading (multiples of 90°). Local coords:
// u = sideways (right), v = forward, dy = relative to current height.
export class Builder {
  constructor(world, theme) {
    this.w = world;
    this.th = theme;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.h = 0;
    this.cpCount = 0;
    this.colorIdx = 0;
    this.minY = 0;
  }
  get fwd() {
    const a = (this.h * Math.PI) / 2;
    return { x: -Math.round(Math.sin(a)), z: -Math.round(Math.cos(a)) };
  }
  get right() {
    const a = (this.h * Math.PI) / 2;
    return { x: Math.round(Math.cos(a)), z: -Math.round(Math.sin(a)) };
  }
  P(u, dy, v) {
    const f = this.fwd, r = this.right;
    return new THREE.Vector3(this.x + r.x * u + f.x * v, this.y + dy, this.z + r.z * u + f.z * v);
  }
  /** local dims → world half extents */
  halfOf(w, hgt, d) {
    return this.h % 2 === 0 ? new THREE.Vector3(w / 2, hgt / 2, d / 2) : new THREE.Vector3(d / 2, hgt / 2, w / 2);
  }
  dirVec(axis) {
    if (axis === 'y') return new THREE.Vector3(0, 1, 0);
    const d = axis === 'u' ? this.right : this.fwd;
    return new THREE.Vector3(d.x, 0, d.z);
  }
  advance(v, dy = 0) {
    const f = this.fwd;
    this.x += f.x * v;
    this.z += f.z * v;
    this.y += dy;
    this.minY = Math.min(this.minY, this.y);
    this.w.path.push(new THREE.Vector3(this.x, this.y, this.z));
  }
  /** Turn left (+1) or right (-1) about the current point. */
  turn(dir) {
    this.h = (this.h + dir + 4) % 4;
  }
  nextColor() {
    const p = this.th.palette;
    return p[this.colorIdx++ % p.length];
  }

  /** Build a platform mesh for the theme. */
  platMesh(w, hgt, d, opts = {}) {
    const style = opts.style || this.th.style;
    const color = opts.color || this.nextColor();
    const g = new THREE.Group();
    const local = this.h % 2 === 0 ? [w, hgt, d] : [d, hgt, w];
    const [W, H, D] = local;
    const material = opts.material || this.th.bodyMat?.(color, style) || mat(color);
    const body = new THREE.Mesh(rbox(W, H, D), material);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const topMat = opts.topMat !== undefined ? opts.topMat : this.th.topMat?.(color, style);
    if (topMat) {
      const top = new THREE.Mesh(rbox(W + 0.06, 0.16, D + 0.06, 0.07), topMat);
      top.position.y = H / 2 - 0.06;
      top.receiveShadow = true;
      g.add(top);
    }
    if (this.th.edge && !opts.noEdge) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)), basic(opts.edgeColor || this.th.edge(color)));
      g.add(e);
    }
    return g;
  }

  /** Static (or moving, with opts.motion) box platform. top = relative top height. */
  plat(u, v, w, d, opts = {}) {
    const hgt = opts.h ?? this.th.platH ?? 1.2;
    const top = opts.top ?? 0;
    const c = this.P(u, top - hgt / 2, v);
    const mesh = opts.mesh || this.platMesh(w, hgt, d, opts);
    mesh.position.copy(c);
    const s = new Solid('box', {
      pos: c.clone(),
      half: this.halfOf(w, hgt, d),
      mesh,
      kind: opts.kind || 'normal',
      bounceVel: opts.bounceVel,
      conveyor: opts.conveyor,
    });
    this.minY = Math.min(this.minY, c.y);
    if (opts.motion) {
      const base = c.clone();
      s.motion = (t, out) => out.copy(base).add(opts.motion(t));
    }
    return this.w.addSolid(s);
  }

  /** Round platform. */
  disc(u, v, r, opts = {}) {
    const hgt = opts.h ?? 1;
    const c = this.P(u, (opts.top ?? 0) - hgt / 2, v);
    const color = opts.color || this.nextColor();
    let mesh = opts.mesh;
    if (!mesh) {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * (opts.taper ?? 0.85), hgt, 28), opts.material || this.th.bodyMat?.(color, 'disc') || mat(color));
      body.castShadow = body.receiveShadow = true;
      mesh.add(body);
      const tm = opts.topMat !== undefined ? opts.topMat : this.th.topMat?.(color, 'disc');
      if (tm) {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.04, r + 0.04, 0.16, 28), tm);
        top.position.y = hgt / 2 - 0.06;
        top.receiveShadow = true;
        mesh.add(top);
      }
    }
    mesh.position.copy(c);
    const s = new Solid('cyl', { pos: c.clone(), r, hh: hgt / 2, mesh, kind: opts.kind || 'normal', bounceVel: opts.bounceVel, rotSpeed: opts.rotSpeed || 0 });
    this.minY = Math.min(this.minY, c.y);
    if (opts.motion) {
      const base = c.clone();
      s.motion = (t, out) => out.copy(base).add(opts.motion(t));
    }
    return this.w.addSolid(s);
  }

  /** Oscillation helper along a local axis. */
  osc(axis, amp, period, phase = 0) {
    const d = this.dirVec(axis);
    return (t) => d.clone().multiplyScalar(amp * Math.sin((t / period) * TAU + phase));
  }

  /** Platform that blinks out of existence on a timer. */
  blink(u, v, w, d, { on = 2.4, off = 1.4, offset = 0, top = 0, color } = {}) {
    const m = mat(color || this.th.blinkColor || '#ffffff', { transparent: true, unique: true, emissive: color || this.th.blinkColor || '#ffffff', emissiveIntensity: 0.25 });
    m.userData.unique = true;
    const mesh = this.platMesh(w, 0.6, d, { material: m, topMat: null, noEdge: false });
    const s = this.plat(u, v, w, d, { h: 0.6, top, mesh });
    const cycle = on + off;
    this.w.updaters.push((t) => {
      const ph = (((t + offset) % cycle) + cycle) % cycle;
      const warn = ph > on - 0.9 && ph < on;
      s.active = ph < on;
      m.opacity = s.active ? (warn ? 0.45 + 0.45 * (Math.sin(t * 40) > 0 ? 1 : 0) : 0.95) : 0.12;
      mesh.visible = true;
    });
    return s;
  }

  /** Platform that crumbles shortly after being stepped on, then returns. */
  crumble(u, v, w, d, { top = 0, delay = 0.55, color = this.th.crumbleColor || '#a1887f', isBridge = false } = {}) {
    const m = mat(color, { unique: true, transparent: true });
    m.userData.unique = true;
    const mesh = this.platMesh(w, isBridge ? 0.3 : 0.7, d, { material: m, topMat: null, noEdge: true });
    const s = this.plat(u, v, w, d, { h: isBridge ? 0.3 : 0.7, top, mesh, kind: 'crumble' });
    const base = s.pos.clone();
    let state = 0, timer = 0; // 0 solid, 1 shaking, 2 falling, 3 gone
    s.onLand = () => {
      if (state === 0) { state = 1; timer = 0; }
    };
    this.w.updaters.push((t, dt) => {
      if (state === 1) {
        timer += dt;
        mesh.position.set(base.x + (Math.random() - 0.5) * 0.1, base.y, base.z + (Math.random() - 0.5) * 0.1);
        m.color.set(color).lerp(new THREE.Color('#ff7043'), Math.min(1, timer / delay));
        if (timer > delay) { state = 2; timer = 0; s.active = false; }
      } else if (state === 2) {
        timer += dt;
        mesh.position.y = base.y - timer * timer * 12;
        m.opacity = Math.max(0, 1 - timer);
        if (timer > 1) { state = 3; timer = 0; mesh.visible = false; }
      } else if (state === 3) {
        timer += dt;
        if (timer > 2.5) restore();
      }
    });
    const restore = () => {
      state = 0; timer = 0; s.active = true; mesh.visible = true;
      mesh.position.copy(base); m.opacity = 1; m.color.set(color);
    };
    this.w.resetters.push(restore);
    return s;
  }

  /** Bouncy pad on top of a platform/at a spot. */
  bouncer(u, v, r, { top = 0, vel = 17, color = '#ff4081', mushroom = false } = {}) {
    let mesh;
    if (mushroom) {
      mesh = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.45, 3, 12), mat('#fff3e0'));
      stem.position.y = 0.3 - 0.75 * r - 1.4;
      stem.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, TAU, 0, Math.PI / 2), mat(color, { rough: 0.35 }));
      cap.position.y = 0.3 - 0.75 * r;
      cap.scale.y = 0.75;
      cap.castShadow = true;
      mesh.add(stem, cap);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.14, 8, 6), mat('#ffffff'));
        dot.position.set(Math.cos(a) * r * 0.6, 0.3 - 0.75 * r + r * 0.45, Math.sin(a) * r * 0.6);
        mesh.add(dot);
      }
    } else {
      mesh = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.5, 24), mat('#37474f'));
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.12, 24), mat(color, { emissive: color, emissiveIntensity: 0.6 }));
      p.position.y = 0.27;
      b.castShadow = true;
      mesh.add(b, p);
      mesh.userData.padTop = p;
    }
    const s = this.disc(u, v, r, { top, h: 0.6, mesh, kind: 'bounce', bounceVel: vel });
    const baseY = s.mesh.position.y;
    s.onLand = () => { s.squash = 1; };
    this.w.updaters.push((t, dt) => {
      if (s.squash > 0) {
        s.squash = Math.max(0, s.squash - dt * 4);
        s.mesh.scale.y = 1 - 0.3 * Math.sin(s.squash * Math.PI);
      }
      s.mesh.position.y = baseY;
    });
    return s;
  }

  /** Arrow jump pad (launch) placed flat on a platform. */
  jumpPad(u, v, { top = 0, vel = 22, boost = 0 } = {}) {
    const s = this.bouncer(u, v, 1.1, { top: top + 0.3, vel, color: '#00e676' });
    s.kind = 'pad';
    const f = this.fwd;
    s.boost = new THREE.Vector3(f.x, 0, f.z).multiplyScalar(boost);
    const arrow = textSprite('▲', { color: '#00e676', bg: null, size: 96, scale: 1.4 });
    arrow.position.copy(this.P(u, top + 1.6, v));
    this.w.add(arrow);
    const by = arrow.position.y;
    this.w.updaters.push((t) => (arrow.position.y = by + Math.sin(t * 4) * 0.2));
    return s;
  }

  /** A deadly box (lasers, spikes, etc.). activeFn(t) -> bool optional; motion(t) -> offset optional. */
  killBox(center, half, { activeFn = null, motion = null, type = 'hazard' } = {}) {
    const base = center.clone();
    const c = center.clone();
    const hz = {
      type,
      active: true,
      c,
      half,
      test(p, r, h) {
        const sr = r * 0.7;
        return (
          p.x + sr > c.x - half.x && p.x - sr < c.x + half.x &&
          p.z + sr > c.z - half.z && p.z - sr < c.z + half.z &&
          p.y + h * 0.9 > c.y - half.y && p.y + 0.1 < c.y + half.y
        );
      },
    };
    if (activeFn || motion) {
      this.w.updaters.push((t) => {
        if (motion) c.copy(base).add(motion(t));
        if (activeFn) hz.active = activeFn(t);
      });
    }
    return this.w.addHazard(hz);
  }

  /**
   * Laser beam across the path (local u axis). Timed with on/off, or always on.
   * Returns { hz, group }.
   */
  laser(v, { dy = 0.9, width = 8, on = null, off = 1.6, offset = 0, vertical = false, color = '#ff1744', motion = null, thick = 0.18 } = {}) {
    const grp = new THREE.Group();
    const center = this.P(0, dy, v);
    grp.position.copy(center);
    if (this.h % 2 === 1) grp.rotation.y = Math.PI / 2;
    const beamGeo = vertical ? new THREE.CylinderGeometry(thick, thick, width, 10) : new THREE.CylinderGeometry(thick, thick, width, 10);
    const core = new THREE.Mesh(beamGeo, basic('#ffffff'));
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(thick * 2.6, thick * 2.6, width, 10, 1, true), basic(color, { transparent: true, opacity: 0.45, additive: true }));
    if (!vertical) { core.rotation.z = Math.PI / 2; glow.rotation.z = Math.PI / 2; }
    grp.add(core, glow);
    // emitter posts
    const postM = mat('#37474f', { metal: 0.7, rough: 0.3 });
    const ledM = mat(color, { emissive: color, emissiveIntensity: 2, unique: true });
    if (!vertical) {
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), postM);
        post.position.set((width / 2 + 0.2) * s, 0, 0);
        post.castShadow = true;
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), ledM);
        led.position.set((width / 2 + 0.2) * s, 0.4, 0);
        grp.add(post, led);
      }
    }
    this.w.add(grp);
    const half = vertical ? this.halfOf(thick * 2, width, thick * 2) : this.halfOf(width, thick * 2.2, thick * 2.2);
    const base = center.clone();
    const motionFn = motion;
    const hz = this.killBox(center, half, { motion: motionFn });
    if (on !== null) {
      const cycle = on + off;
      this.w.updaters.push((t) => {
        const ph = (((t + offset) % cycle) + cycle) % cycle;
        // off phase: [0, off). The last 0.6s of off shows a warning flicker.
        const isOn = ph >= off;
        const warn = !isOn && ph > off - 0.7;
        hz.active = isOn;
        core.visible = isOn;
        glow.visible = isOn || warn;
        glow.material.opacity = isOn ? 0.5 : (Math.sin(t * 30) > 0 ? 0.25 : 0.05);
        glow.scale.set(isOn ? 1 : 0.4, 1, isOn ? 1 : 0.4);
        ledM.emissiveIntensity = isOn ? 2.5 : warn ? 1.2 : 0.2;
      });
    }
    if (motionFn) this.w.updaters.push((t) => grp.position.copy(base).add(motionFn(t)));
    this.w.updaters.push((t) => { glow.rotation.y = t * 3; });
    return { hz, grp };
  }

  /** Rotating sweeper bar centered at (u,v). Jump over it. */
  sweeper(u, v, len, { dy = 0.55, speed = 1.4, color = '#ff5252', radius = 0.25, deadly = true } = {}) {
    const c = this.P(u, dy, v);
    const grp = new THREE.Group();
    grp.position.copy(c);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 16), mat('#455a64', { metal: 0.6 }));
    hub.castShadow = true;
    const bar = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 4, 10), mat(color, { emissive: color, emissiveIntensity: 0.35 }));
    bar.rotation.z = Math.PI / 2;
    bar.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 1.05, len * 0.3, 4, 10), mat('#ffffff'));
    stripe.rotation.z = Math.PI / 2;
    grp.add(hub, bar, stripe);
    this.w.add(grp);
    let ang = 0;
    const half = len / 2;
    this.w.updaters.push((t, dt) => {
      ang += speed * dt;
      grp.rotation.y = ang;
    });
    if (deadly) {
      this.w.addHazard({
        test(p, r, h) {
          if (p.y > c.y + radius || p.y + h < c.y - radius) return false;
          const dx = Math.cos(ang), dz = -Math.sin(ang);
          const px = p.x - c.x, pz = p.z - c.z;
          let k = px * dx + pz * dz;
          k = Math.max(-half, Math.min(half, k));
          const ex = px - dx * k, ez = pz - dz * k;
          return ex * ex + ez * ez < (r * 0.75 + radius) ** 2;
        },
      });
    }
    return grp;
  }

  /** Swinging pendulum (log or spiked ball) across the path. */
  pendulum(v, { dy = 7, len = 6, amp = 1.1, period = 2.6, phase = 0, ball = 0.9, axis = 'u', color = '#795548', log = false } = {}) {
    const pivot = this.P(0, dy, v);
    const grp = new THREE.Group();
    grp.position.copy(pivot);
    if (this.h % 2 === 1) grp.rotation.y = Math.PI / 2;
    const arm = new THREE.Group();
    grp.add(arm);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 6), mat('#6d4c41'));
    rope.position.y = -len / 2;
    arm.add(rope);
    let head;
    if (log) {
      head = new THREE.Mesh(new THREE.CylinderGeometry(ball, ball, 2.6, 14), mat(color, { rough: 0.8 }));
      head.rotation.x = Math.PI / 2;
    } else {
      head = new THREE.Mesh(new THREE.IcosahedronGeometry(ball, 1), mat(color, { flat: true, metal: 0.5 }));
    }
    head.position.y = -len;
    head.castShadow = true;
    arm.add(head);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 3), mat('#5d4037'));
    beam.rotation.y = Math.PI / 2;
    grp.add(beam);
    this.w.add(grp);
    const ctr = new THREE.Vector3();
    const side = this.dirVec(axis);
    this.w.updaters.push((t) => {
      const a = amp * Math.sin((t / period) * TAU + phase);
      arm.rotation.z = a;
      ctr.copy(pivot).addScaledVector(side, Math.sin(a) * len);
      ctr.y = pivot.y - Math.cos(a) * len;
    });
    const R = log ? ball : ball;
    this.w.addHazard({
      test(p, r, h) {
        const cy = Math.max(p.y + 0.3, Math.min(p.y + h - 0.3, ctr.y));
        const dx = p.x - ctr.x, dy2 = cy - ctr.y, dz = p.z - ctr.z;
        const rr = R + r * 0.7;
        if (log) {
          // log axis is along the path direction: ignore that component (within length)
          const f = this.f;
          const along = dx * f.x + dz * f.z;
          if (Math.abs(along) > 1.3 + r) return false;
          const ox = dx - f.x * along, oz = dz - f.z * along;
          return ox * ox + dy2 * dy2 + oz * oz < rr * rr;
        }
        return dx * dx + dy2 * dy2 + dz * dz < rr * rr;
      },
      f: this.dirVec(axis === 'u' ? 'v' : 'u'),
    });
    return grp;
  }

  sign(text, u, dy, v, opts = {}) {
    const s = textSprite(text, { size: 56, scale: opts.scale ?? 0.95, color: opts.color ?? '#ffffff', bg: opts.bg ?? 'rgba(20,20,60,0.7)' });
    s.position.copy(this.P(u, dy, v));
    this.w.add(s);
    return s;
  }

  /** Checkpoint pad. Places a platform after `gap` and registers the trigger. */
  checkpoint(gap = 3, { dy = 0, size = 6, final = false } = {}) {
    const idx = ++this.cpCount;
    const depth = final ? 12 : 5;
    const width = final ? 14 : size;
    const top = dy;
    this.plat(0, gap + depth / 2, width, depth, { top, color: final ? this.th.finalColor || '#ffd54f' : this.th.cpColor || '#eceff1', h: final ? 2 : 1.2 });
    const center = this.P(0, top, gap + depth / 2);
    const grp = new THREE.Group();
    grp.position.copy(center);
    const ringM = mat('#90a4ae', { emissive: '#90a4ae', emissiveIntensity: 0.4, unique: true });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 10, 40), ringM);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.12;
    const beamM = basic('#b0bec5', { transparent: true, opacity: 0.1, additive: true });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 6, 24, 1, true), beamM);
    beam.position.y = 3;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 8), mat('#eceff1', { metal: 0.6 }));
    pole.position.set(width / 2 - 0.7, 1.6, 0);
    pole.castShadow = true;
    const flagM = mat('#90a4ae', { side: THREE.DoubleSide, unique: true });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7, 6, 1), flagM);
    flag.position.set(width / 2 - 0.7 - 0.58, 2.8, 0);
    const label = textSprite(final ? 'FINISH' : `${idx}`, { size: 64, scale: final ? 2.4 : 1.1, color: '#ffffff', bg: final ? 'rgba(255,111,0,0.85)' : 'rgba(30,30,60,0.75)' });
    label.position.set(0, final ? 7.5 : 3.6, 0);
    grp.add(ring, beam, pole, flag, label);
    if (this.h % 2 === 1) grp.rotation.y = Math.PI / 2;
    this.w.add(grp);

    if (final) this.finishGate(center, width);

    const cp = {
      idx,
      pos: center.clone(),
      radius: final ? 6 : 2.6,
      half: this.halfOf(width, 0, depth),
      heading: this.h,
      final,
      activated: false,
      grp,
      activate: () => {
        cp.activated = true;
        ringM.color.set('#00e676');
        ringM.emissive.set('#00e676');
        ringM.emissiveIntensity = 1.6;
        beamM.color.set('#69f0ae');
        beamM.opacity = 0.14;
        flagM.color.set('#00e676');
        cp.pulse = 1;
      },
      deactivate: () => {
        cp.activated = false;
        ringM.color.set('#90a4ae');
        ringM.emissive.set('#90a4ae');
        ringM.emissiveIntensity = 0.4;
        beamM.color.set('#b0bec5');
        beamM.opacity = 0.1;
        flagM.color.set('#90a4ae');
      },
    };
    this.w.updaters.push((t, dt) => {
      ring.rotation.z = t * 0.8;
      const pos = flag.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin(t * 6 + x * 4) * 0.08 * (x + 0.55));
      }
      pos.needsUpdate = true;
      if (cp.pulse > 0) {
        cp.pulse = Math.max(0, cp.pulse - dt * 1.5);
        const k = 1 + cp.pulse * 0.6;
        ring.scale.set(k, k, k);
      }
    });
    this.w.checkpoints.push(cp);
    this.advance(gap + depth, dy);
    return cp;
  }

  finishGate(center, width) {
    const g = new THREE.Group();
    g.position.copy(center);
    if (this.h % 2 === 1) g.rotation.y = Math.PI / 2;
    const big = this.th.grandFinale;
    const H = big ? 11 : 7;
    const W = width - 1;
    const colA = big ? '#ffd54f' : '#ff4081';
    const colB = big ? '#e040fb' : '#40c4ff';
    for (const s of [-1, 1]) {
      const pillar = new THREE.Mesh(rbox(1, H, 1, 0.2), mat(s < 0 ? colA : colB, { emissive: s < 0 ? colA : colB, emissiveIntensity: 0.3 }));
      pillar.position.set((W / 2) * s, H / 2, -2);
      pillar.castShadow = true;
      g.add(pillar);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), mat('#ffffff', { emissive: colA, emissiveIntensity: 1.5 }));
      orb.position.set((W / 2) * s, H + 0.8, -2);
      g.add(orb);
    }
    const top = new THREE.Mesh(rbox(W + 1.4, 1.4, 1.2, 0.3), mat('#7c4dff', { emissive: '#7c4dff', emissiveIntensity: 0.4 }));
    top.position.set(0, H, -2);
    top.castShadow = true;
    g.add(top);
    const txt = textSprite(big ? 'FUN PARKOUR' : 'STAGE CLEAR', { size: 72, scale: big ? 3.2 : 2.2, color: '#ffffff', bg: null, stroke: '#4a148c' });
    txt.position.set(0, H + (big ? 2.4 : 1.8), -2);
    g.add(txt);
    // checkered banner strip
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, 1), new THREE.MeshBasicMaterial({ map: Tex.checker('#ffffff', '#111111'), side: THREE.DoubleSide }));
    ban.position.set(0, H - 1.1, -2);
    g.add(ban);
    this.w.add(g);
    this.w.finishGateGroup = g;
  }
}
