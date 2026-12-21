// Player controller: movement, jumping, flight and collision against world solids.
import * as THREE from 'three';
import { PHYS } from './config.js';

const EPS = 1e-4;

export class Player {
  constructor() {
    this.pos = new THREE.Vector3();
    this.prevPos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.grounded = false;
    this.ground = null;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpsUsed = 0;
    this.maxJumps = 1;
    this.speedMult = 1;
    this.canFly = false;
    this.flying = false;
    this.facing = 0;
    this.launch = 0;
    this.crush = 0;
    this.events = [];
    this.r = PHYS.radius;
    this.h = PHYS.height;
    this.airTime = 0;
    this.carry = new THREE.Vector3();
  }

  reset(p, yaw = 0) {
    this.pos.copy(p);
    this.prevPos.copy(p);
    this.vel.set(0, 0, 0);
    this.grounded = false;
    this.ground = null;
    this.jumpsUsed = 0;
    this.jumpBuffer = 0;
    this.coyote = 0;
    this.launch = 0;
    this.crush = 0;
    this.facing = yaw;
    this.carry.set(0, 0, 0);
  }

  /**
   * input: { mx, mz, jumpPressed, jumpHeld, up, down }
   * camYaw: camera yaw (radians); movement is relative to it.
   */
  update(dt, input, camYaw, world) {
    this.events.length = 0;
    this.prevPos.copy(this.pos);

    // ── Carry from the platform we stand on ──
    const carry = this.carry.set(0, 0, 0);
    let rotCarry = 0;
    if (this.grounded && this.ground && this.ground.active) {
      const g = this.ground;
      carry.copy(g.delta);
      if (g.rotDelta) {
        rotCarry = g.rotDelta;
        const dx = this.pos.x - g.pos.x, dz = this.pos.z - g.pos.z;
        const c = Math.cos(-rotCarry), s = Math.sin(-rotCarry);
        carry.x += dx * c - dz * s - dx;
        carry.z += dx * s + dz * c - dz;
        this.facing += rotCarry;
      }
      if (g.kind === 'conveyor' && g.conveyor) carry.addScaledVector(g.conveyor, dt);
    }

    // ── Desired horizontal velocity ──
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let wx = rx * input.mx + fx * input.mz;
    let wz = rz * input.mx + fz * input.mz;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    const base = this.flying ? PHYS.flySpeed : PHYS.runSpeed;
    const speed = Math.min(PHYS.maxSpeed, base * this.speedMult);
    const tx = wx * speed, tz = wz * speed;
    const accelScale = Math.max(1, this.speedMult * 0.7);
    let accel;
    if (this.flying) accel = 40 * accelScale;
    else if (this.grounded) accel = (wl > 0.05 ? 75 : 55) * accelScale;
    else accel = (this.launch > 0 ? 8 : 38) * accelScale;
    const dvx = tx - this.vel.x, dvz = tz - this.vel.z;
    const dl = Math.hypot(dvx, dvz);
    // In the air with no input keep momentum (no air friction) unless flying
    if (!(this.grounded || this.flying) && wl < 0.05) {
      // no input in the air: gentle air-brake so players can stop short of an edge
      if (this.launch <= 0) {
        const hs0 = Math.hypot(this.vel.x, this.vel.z);
        if (hs0 > 0) {
          const k = Math.max(0, hs0 - 22 * accelScale * dt) / hs0;
          this.vel.x *= k;
          this.vel.z *= k;
        }
      }
    } else if (dl > 0) {
      const step = Math.min(dl, accel * dt);
      this.vel.x += (dvx / dl) * step;
      this.vel.z += (dvz / dl) * step;
    }
    this.launch = Math.max(0, this.launch - dt);

    // ── Vertical ──
    if (input.jumpPressed) this.jumpBuffer = PHYS.jumpBuffer;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.flying) {
      const tv = ((input.up || input.jumpHeld ? 1 : 0) - (input.down ? 1 : 0)) * PHYS.flyVert;
      this.vel.y += (tv - this.vel.y) * Math.min(1, dt * 8);
      this.jumpBuffer = 0;
    } else {
      this.vel.y = Math.max(-PHYS.maxFall, this.vel.y - PHYS.gravity * dt);
      if (this.jumpBuffer > 0) {
        if (this.grounded || this.coyote > 0) {
          this.vel.y = PHYS.jumpVel;
          this.jumpsUsed = 1;
          this.grounded = false;
          this.ground = null;
          this.coyote = 0;
          this.jumpBuffer = 0;
          this.events.push('jump');
        } else if (this.maxJumps > 1) {
          if (this.jumpsUsed === 0) this.jumpsUsed = 1; // walked off a ledge: first jump is spent
          if (this.jumpsUsed < this.maxJumps) {
            this.vel.y = PHYS.airJumpVel;
            this.jumpsUsed++;
            this.jumpBuffer = 0;
            this.events.push('airjump');
          }
        }
      }
    }

    // ── Integrate with substeps ──
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > PHYS.maxSpeed) { this.vel.x *= PHYS.maxSpeed / hs; this.vel.z *= PHYS.maxSpeed / hs; }
    const disp = (Math.hypot(this.vel.x, this.vel.y, this.vel.z) * dt) + carry.length();
    const n = Math.min(16, Math.max(1, Math.ceil(disp / 0.2)));
    const sdt = dt / n;
    const wasGrounded = this.grounded;
    const fallSpeed = this.vel.y;
    this.grounded = false;
    let landed = null;
    for (let i = 0; i < n; i++) {
      const l = this.moveY(this.vel.y * sdt + carry.y / n, world);
      if (l) landed = l;
      this.moveH('x', this.vel.x * sdt + carry.x / n, world);
      this.moveH('z', this.vel.z * sdt + carry.z / n, world);
    }
    this.depenetrate(world, dt);
    if (!landed && this.vel.y <= 0.01) landed = this.probeGround(world);

    if (landed) {
      this.grounded = true;
      this.ground = landed;
      this.bounced = false;
      if (landed.onLand) landed.onLand(this);
      if (landed.kind === 'bounce' || landed.kind === 'pad') {
        this.vel.y = landed.bounceVel || 17;
        this.grounded = false;
        this.ground = null;
        this.jumpsUsed = 1;
        this.bounced = true;
        if (landed.boost && landed.boost.lengthSq() > 0) {
          this.vel.x = landed.boost.x + this.vel.x * 0.3;
          this.vel.z = landed.boost.z + this.vel.z * 0.3;
          this.launch = 0.9;
        }
        this.events.push(landed.kind === 'pad' ? 'pad' : 'bounce');
      } else if (!wasGrounded && fallSpeed < -6) {
        this.events.push('land');
      }
    } else {
      this.ground = null;
    }

    if (this.grounded) {
      this.coyote = PHYS.coyote;
      this.jumpsUsed = 0;
      this.airTime = 0;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
      this.airTime += dt;
    }

    // ── Facing ──
    const hv = Math.hypot(this.vel.x, this.vel.z);
    if (hv > 0.6 && wl > 0.05) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let d = target - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * Math.min(1, dt * 14);
    }
  }

  moveY(dy, world) {
    const p = this.pos;
    const prevY = p.y;
    p.y += dy;
    let landed = null;
    for (const s of world.solids) {
      if (!s.overlaps(p.x, p.y, p.z, this.r, this.h)) continue;
      const prevTop = s.maxY - (s.delta ? s.delta.y : 0);
      const prevBottom = s.minY - (s.delta ? s.delta.y : 0);
      if (prevY >= prevTop - 0.06) {
        p.y = s.maxY + EPS;
        if (this.vel.y < 0) this.vel.y = 0;
        landed = s;
      } else if (dy > 0 && prevY + this.h <= prevBottom + 0.08) {
        p.y = s.minY - this.h - EPS;
        if (this.vel.y > 0) this.vel.y = 0;
      }
    }
    return landed;
  }

  moveH(axis, d, world) {
    if (d === 0) return;
    const p = this.pos;
    p[axis] += d;
    const r = this.r;
    for (const s of world.solids) {
      if (!s.overlaps(p.x, p.y, p.z, r, this.h)) continue;
      // step up small ledges
      const stepH = s.maxY - p.y;
      if (stepH > 0 && stepH <= 0.45 && !this.blockedAbove(s.maxY, world)) {
        p.y = s.maxY + EPS;
        continue;
      }
      if (s.shape === 'box') {
        const min = axis === 'x' ? s.minX : s.minZ;
        const max = axis === 'x' ? s.maxX : s.maxZ;
        const mid = (min + max) / 2;
        const rel = d - (s.delta ? s.delta[axis] : 0);
        if (rel > 0 || (rel === 0 && p[axis] < mid)) p[axis] = min - r - EPS;
        else p[axis] = max + r + EPS;
        if (Math.sign(this.vel[axis]) === Math.sign(d)) this.vel[axis] = 0;
      } else {
        this.pushOutCyl(s);
      }
    }
  }

  pushOutCyl(s) {
    const p = this.pos;
    let dx = p.x - s.pos.x, dz = p.z - s.pos.z;
    let dl = Math.hypot(dx, dz);
    if (dl < 1e-5) { dx = 1; dz = 0; dl = 1; }
    const rr = s.r + this.r * 0.6 + EPS;
    p.x = s.pos.x + (dx / dl) * rr;
    p.z = s.pos.z + (dz / dl) * rr;
  }

  /** Snap onto a surface just below the feet (keeps us grounded on rising platforms). */
  probeGround(world) {
    const p = this.pos;
    let best = null;
    for (const s of world.solids) {
      if (!s.active || s.maxY > p.y + 0.02 || s.maxY < p.y - 0.08) continue;
      if (!s.overlapsXZ(p.x, p.z, this.r)) continue;
      if (!best || s.maxY > best.maxY) best = s;
    }
    if (best) p.y = best.maxY + EPS;
    return best;
  }

  blockedAbove(y, world) {
    const p = this.pos;
    for (const s of world.solids) if (s.overlaps(p.x, y + 0.01, p.z, this.r, this.h)) return true;
    return false;
  }

  /** Resolve overlaps caused by moving obstacles; squash = death after a moment. */
  depenetrate(world, dt) {
    const p = this.pos;
    let stuck = false;
    for (let iter = 0; iter < 3; iter++) {
      let any = false;
      for (const s of world.solids) {
        if (!s.overlaps(p.x, p.y, p.z, this.r, this.h)) continue;
        any = true;
        const up = s.maxY - p.y;
        if (s.shape === 'cyl') {
          if (up < 0.6) { p.y = s.maxY + EPS; this.vel.y = Math.max(0, this.vel.y); }
          else this.pushOutCyl(s);
          continue;
        }
        const opts = [
          ['up', up],
          ['-x', p.x + this.r - s.minX],
          ['+x', s.maxX - (p.x - this.r)],
          ['-z', p.z + this.r - s.minZ],
          ['+z', s.maxZ - (p.z - this.r)],
          ['down', p.y + this.h - s.minY],
        ];
        opts.sort((a, b) => a[1] - b[1]);
        const [dir, amt] = opts[0];
        if (dir === 'up') { p.y = s.maxY + EPS; this.vel.y = Math.max(0, this.vel.y); }
        else if (dir === '-x') p.x -= amt + EPS;
        else if (dir === '+x') p.x += amt + EPS;
        else if (dir === '-z') p.z -= amt + EPS;
        else if (dir === '+z') p.z += amt + EPS;
        else { p.y -= amt + EPS; if (this.vel.y > 0) this.vel.y = 0; }
      }
      if (!any) break;
      if (iter === 2) stuck = true;
    }
    if (stuck) this.crush += dt;
    else this.crush = Math.max(0, this.crush - dt);
  }
}
