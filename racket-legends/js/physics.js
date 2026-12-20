// Arcade ball physics: gravity + spin-induced vertical force + lateral curve, net and ground
// collisions, and an exact launch solver so AI prediction matches the real flight.
import * as THREE from '../vendor/three.module.min.js';

export const G = 9.8;
export const BALL_R = 0.075;
export const HALF_L = 11.885;
export const SERVICE_Z = 6.4;
export const NET_H_CENTER = 0.914;
export const NET_H_POST = 1.07;
export const NET_POST_OUT = 0.914;

export const EV_BOUNCE = 1;
export const EV_NET = 2;
export const EV_NET_CORD = 4;
export const EV_WALL = 8;

export const COURT_WIDTHS = { 1: 8.23, 2: 10.97, 3: 13.0, 4: 15.0, 5: 17.0 };

export function netHeightAt(x, halfW) {
  const span = halfW + NET_POST_OUT;
  const f = Math.min(1, Math.abs(x) / span);
  return NET_H_CENTER + (NET_H_POST - NET_H_CENTER) * f * f;
}

export function makeBall() {
  return { p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, curve: 0, slice: false };
}

export function copyBall(dst, src) {
  dst.p.copy(src.p); dst.v.copy(src.v);
  dst.spin = src.spin; dst.curve = src.curve; dst.slice = src.slice;
  return dst;
}

// Constant-acceleration step (exact), so the launch solver's closed form matches the sim.
function integrate(s, dt) {
  const ay = -(G + s.spin), ax = s.curve;
  s.p.x += s.v.x * dt + 0.5 * ax * dt * dt;
  s.p.y += s.v.y * dt + 0.5 * ay * dt * dt;
  s.p.z += s.v.z * dt;
  s.v.x += ax * dt;
  s.v.y += ay * dt;
}

export function stepBall(s, dt, halfW) {
  const px = s.p.x, py = s.p.y, pz = s.p.z;
  integrate(s, dt);
  let ev = 0;

  // Net: detect crossing of z = 0.
  if ((pz > 0) !== (s.p.z > 0) && pz !== 0) {
    const f = pz / (pz - s.p.z);
    const cx = px + (s.p.x - px) * f;
    const cy = py + (s.p.y - py) * f;
    if (Math.abs(cx) <= halfW + NET_POST_OUT) {
      const h = netHeightAt(cx, halfW);
      if (cy < h + BALL_R) {
        if (cy > h - 0.03) {
          // Net cord: ball clips the tape and dribbles over.
          s.v.z *= 0.4; s.v.x *= 0.6;
          s.v.y = Math.abs(s.v.y) * 0.25 + 1.3;
          s.p.y = h + BALL_R + 0.01;
          s.spin = 0; s.curve = 0;
          ev |= EV_NET_CORD;
        } else {
          const side = Math.sign(pz);
          s.p.z = side * (BALL_R + 0.02);
          s.p.x = cx;
          s.p.y = Math.max(BALL_R, cy);
          s.v.z = -s.v.z * 0.1;
          s.v.x *= 0.3;
          s.v.y = Math.min(s.v.y, 0) * 0.3;
          s.spin = 0; s.curve = 0;
          ev |= EV_NET;
        }
      }
    }
  }

  // Ground.
  if (s.p.y < BALL_R) {
    s.p.y = BALL_R;
    if (s.v.y < -0.8) {
      const vin = -s.v.y;
      s.v.y = vin * (s.slice ? 0.56 : 0.74);
      const fr = s.slice ? 0.72 : 0.86;
      s.v.x *= fr; s.v.z *= fr;
      if (s.spin > 0 && !s.slice) {
        const k = 1 + Math.min(0.2, s.spin * 0.012); // topspin kick
        s.v.x *= k; s.v.z *= k;
      }
      s.spin *= 0.2; s.curve *= 0.15;
      ev |= EV_BOUNCE;
    } else {
      s.v.y = 0; s.spin = 0; s.curve = 0;
      const k = Math.max(0, 1 - 2.5 * dt);
      s.v.x *= k; s.v.z *= k;
    }
  }

  // Stadium walls (purely so the ball stays in view after a point).
  const WX = halfW + 7, WZ = HALF_L + 8.5;
  if (Math.abs(s.p.x) > WX) { s.p.x = Math.sign(s.p.x) * WX; s.v.x *= -0.4; ev |= EV_WALL; }
  if (Math.abs(s.p.z) > WZ) { s.p.z = Math.sign(s.p.z) * WZ; s.v.z *= -0.4; ev |= EV_WALL; }
  return ev;
}

// Velocity that carries the ball from `from` to `target` in time T under constant
// acceleration (gravity + spin, lateral curve). Lengthens T until the net is cleared.
export function solveShot(from, target, T, spin, curve, halfW, minClear) {
  let v = new THREE.Vector3();
  for (let i = 0; i < 60; i++) {
    const ay = -(G + spin), ax = curve;
    v.set(
      (target.x - from.x - 0.5 * ax * T * T) / T,
      (target.y - from.y - 0.5 * ay * T * T) / T,
      (target.z - from.z) / T,
    );
    const tn = -from.z / v.z;
    if (tn > 0 && tn < T) {
      const yn = from.y + v.y * tn + 0.5 * ay * tn * tn;
      const xn = from.x + v.x * tn + 0.5 * ax * tn * tn;
      if (yn < netHeightAt(xn, halfW) + minClear) { T *= 1.05; continue; }
    }
    break;
  }
  return { v, T };
}

// Simulates the ball forward, recording samples (every `every` steps) until the second bounce.
export function predict(ball, halfW, dt, maxT, every = 2) {
  const s = copyBall(makeBall(), ball);
  const samples = [];
  let bounces = 0, firstBounce = null, t = 0, step = 0;
  while (t < maxT) {
    const ev = stepBall(s, dt, halfW);
    t += dt; step++;
    if (ev & EV_NET) bounces = 0;
    if (ev & EV_BOUNCE) {
      bounces++;
      if (!firstBounce) firstBounce = s.p.clone();
      if (bounces >= 2) break;
    }
    if (step % every === 0) samples.push({ t, x: s.p.x, y: s.p.y, z: s.p.z, b: bounces });
  }
  return { samples, firstBounce };
}
