// Ball-in-play simulation: ball physics, fielders (user or AI), base runners,
// force/tag outs, and run scoring. Rendering is done by moving Player3D models.
import * as THREE from '../../vendor/three.module.min.js';
import { BASES, fenceDist, WALL_H } from '../world/stadium.js';
import { clamp, rand, chance } from '../util.js';

export const GRAV = 9.8;
export const BALL_R = 0.045;
export const BASE_LEN = 27.43;
export const CATCH_H = 2.5;

export const DEF_SPOTS = {
  SP: [0, 17.6], C: [0, -1.1], '1B': [-21.5, 24.5], '2B': [-9.5, 36.5], SS: [9.5, 36.5],
  '3B': [21, 23.5], LF: [34, 74], CF: [0, 91], RF: [-34, 74],
};
export const OUTFIELD = ['LF', 'CF', 'RF'];

const tmp = new THREE.Vector3();

export const fielderSpeed = (p) => 6.3 + p.attrs.speed * 0.026;
export const runnerSpeed = (p) => 6.0 + p.attrs.speed * 0.027;
export const throwSpeed = (p) => 23 + p.attrs.arm * 0.16;
export const reactionTime = (p) => 0.18 + (100 - p.attrs.fielding) * 0.0035;

// --- Ball physics (shared by the live sim and trajectory prediction) ---
export function stepBall(b, dt) {
  if (b.rolling) {
    const h = Math.hypot(b.vel.x, b.vel.z);
    const dec = (Math.hypot(b.pos.x, b.pos.z) < 36 ? 5.5 : 7) * dt;
    if (h <= dec) { b.vel.x = b.vel.z = 0; b.stopped = true; }
    else { b.vel.x *= (h - dec) / h; b.vel.z *= (h - dec) / h; }
  } else {
    b.vel.y -= GRAV * dt;
  }
  b.pos.addScaledVector(b.vel, dt);
  if (b.pos.y <= BALL_R && !b.rolling) {
    if (!b.landed) { b.landed = true; b.landPos = b.pos.clone(); }
    b.pos.y = BALL_R;
    if (b.vel.y < -1.6) {
      b.vel.y = -b.vel.y * 0.4;
      b.vel.x *= 0.76; b.vel.z *= 0.76;
      b.bounces = (b.bounces || 0) + 1;
    } else {
      b.vel.y = 0;
      b.rolling = true;
    }
  }
  // Outfield wall (fair territory only).
  const r = Math.hypot(b.pos.x, b.pos.z);
  if (b.pos.z > Math.abs(b.pos.x) - 6) {
    const th = Math.atan2(b.pos.x, b.pos.z);
    const fd = fenceDist(th);
    if (r > fd - 0.3) {
      if (b.pos.y < WALL_H && !b.overWall) {
        const nx = b.pos.x / r, nz = b.pos.z / r;
        const vr = b.vel.x * nx + b.vel.z * nz;
        if (vr > 0) {
          b.vel.x -= nx * vr * 1.4; b.vel.z -= nz * vr * 1.4;
          b.vel.x *= 0.7; b.vel.z *= 0.7;
          b.pos.x = nx * (fd - 0.35); b.pos.z = nz * (fd - 0.35);
          b.hitWall = true;
        }
      } else if (b.pos.y >= WALL_H) {
        b.overWall = true;
      }
    }
  }
  // Keep rolling balls out of the stands in foul ground.
  if (r > 160) b.vel.set(0, 0, 0);
}

export function predict(pos, vel, maxT = 9) {
  const b = { pos: pos.clone(), vel: vel.clone(), rolling: false, landed: false };
  const samples = [];
  const dt = 1 / 60;
  let t = 0;
  while (t < maxT) {
    stepBall(b, dt);
    t += dt;
    samples.push({ t, x: b.pos.x, y: b.pos.y, z: b.pos.z, landed: b.landed });
    if (b.stopped || b.overWall) break;
  }
  return { samples, landPos: b.landPos || b.pos.clone(), tLand: samples.find((s) => s.landed)?.t ?? t, overWall: !!b.overWall, end: b.pos.clone() };
}

// Earliest sample a fielder can reach while the ball is catchable.
export function intercept(fpos, speed, react, samples, t0 = 0, airOnly = false) {
  for (const s of samples) {
    if (s.t < t0) continue;
    if (s.y > CATCH_H) continue;
    if (airOnly && s.landed) break;
    const need = react + Math.hypot(s.x - fpos.x, s.z - fpos.z) / speed;
    if (need <= s.t - t0) return { s, margin: s.t - t0 - need, air: !s.landed };
  }
  const last = samples[samples.length - 1];
  const need = react + Math.hypot(last.x - fpos.x, last.z - fpos.z) / speed;
  return { s: last, margin: Math.min(0, last.t - t0 - need), air: false, late: true };
}

// --- Batted ball generation ---
function launch(target, T, from) {
  // Velocity that lands at target after T seconds (no drag).
  return new THREE.Vector3((target.x - from.x) / T, (target.y - from.y + 0.5 * GRAV * T * T) / T, (target.z - from.z) / T);
}

function polar(r, deg) {
  const a = (deg * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(a) * r, 0.04, Math.cos(a) * r);
}

// kind: ground | liner | fly | popup | gap | hr | foul
export function makeTrajectory(kind, from) {
  let v;
  switch (kind) {
    case 'ground': {
      const ang = rand(-42, 42) * (Math.PI / 180);
      const sp = rand(19, 37);
      const la = rand(-6, 4) * (Math.PI / 180);
      v = new THREE.Vector3(Math.sin(ang) * Math.cos(la) * sp, Math.sin(la) * sp, Math.cos(ang) * Math.cos(la) * sp);
      break;
    }
    case 'liner': v = launch(polar(rand(44, 70), rand(-40, 40)), rand(1.0, 1.7), from); break;
    case 'ifliner': v = launch(polar(rand(22, 40), rand(-40, 40)), rand(0.55, 0.9), from); break;
    case 'popup': v = launch(polar(rand(8, 40), rand(-42, 42)), rand(3.4, 4.6), from); break;
    case 'fly': v = launch(polar(rand(52, 92), rand(-40, 40)), rand(3.0, 4.4), from); break;
    case 'gap': {
      const side = Math.random() < 0.5 ? -1 : 1;
      const deg = chance(0.5) ? side * rand(36, 43.5) : side * rand(9, 17);
      v = launch(polar(rand(74, 96), deg), rand(1.7, 2.6), from);
      break;
    }
    case 'triple': {
      // Into the corner, rattling off the wall.
      const side = Math.random() < 0.5 ? -1 : 1;
      const deg = side * rand(37, 44);
      v = launch(polar(fenceDist((deg * Math.PI) / 180) - rand(3, 9), deg), rand(1.9, 2.5), from);
      break;
    }
    case 'hr': {
      const deg = rand(-40, 40);
      const fd = fenceDist((deg * Math.PI) / 180);
      v = launch(polar(fd + rand(10, 35), deg), rand(4.0, 5.2), from);
      break;
    }
    case 'foul': {
      const side = Math.random() < 0.5 ? -1 : 1;
      if (Math.random() < 0.5) v = launch(polar(rand(20, 60), side * rand(52, 80)), rand(2, 3.5), from);
      else v = launch(polar(rand(15, 30), rand(150, 210)), rand(1.6, 2.6), from);
      break;
    }
  }
  return v;
}

// Generates several candidates and picks one by how hard it is to field.
// quality 0..1: higher = the ball finds holes; lower = routine chances.
export function chooseTrajectory(kinds, quality, from, fielders) {
  const cands = [];
  for (let i = 0; i < 24; i++) {
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const vel = makeTrajectory(kind, from);
    const pr = predict(from, vel);
    if (kind !== 'hr' && pr.overWall) continue;
    if (kind === 'hr' && !pr.overWall) continue;
    let best = -Infinity;
    for (const f of fielders) {
      if (f.key === 'C' && kind !== 'popup') continue;
      const ic = intercept(f.pos, f.speed, f.react + 0.15, pr.samples, 0, false);
      // Air catches are outs; ground pickups in the outfield rarely are.
      const val = ic.air ? ic.margin + 1.5 : (ic.s.z < 42 && !ic.late ? ic.margin : ic.margin - 2.5);
      best = Math.max(best, val);
    }
    cands.push({ kind, vel, pr, ease: best });
  }
  if (!cands.length) return { kind: kinds[0], vel: makeTrajectory(kinds[0], from) };
  cands.sort((a, b) => a.ease - b.ease); // hardest first
  const q = clamp(quality + rand(-0.1, 0.1), 0, 1);
  const idx = Math.round((1 - q) * (cands.length - 1));
  return cands[idx];
}

// --- Live play ---
export class LivePlay {
  // opts: { ball, fielders: [{key,data,model}], runners: [{data,model,base}], batter: {data,model},
  //         hitBases, outs, userDefense, camera, input, hooks }
  constructor(opts) {
    Object.assign(this, opts);
    this.t = 0;
    this.outsOnPlay = [];
    this.runsOnPlay = [];
    this.events = [];
    this.forceOutHappened = false;
    this.done = false;
    this.flyCaught = false;
    this.endTimer = 0;
    this.ballState = 'free';
    this.holder = null;
    this.throwInfo = null;
    this.reselectTimer = 0;
    this.controlled = null;

    const b = this.ball;
    b.rolling = false; b.landed = false; b.stopped = false; b.overWall = false; b.hitWall = false; b.bounces = 0;
    this.pred = predict(b.pos, b.vel);
    this.airBall = this.pred.samples.some((s) => s.y > 3);

    for (const f of this.fielders) {
      f.pos = f.model.root.position;
      f.speed = fielderSpeed(f.data);
      f.react = reactionTime(f.data);
      f.mode = 'idle';
      f.target = null;
      f.cover = null;
      f.wait = 0;
      f.startPos = f.pos.clone();
    }
    this.byKey = Object.fromEntries(this.fielders.map((f) => [f.key, f]));

    // Runners: existing runners plus the batter-runner.
    this.runners = this.runners.map((r) => this.mkRunner(r.data, r.model, r.base, false));
    this.batterRunner = this.mkRunner(this.batter.data, this.batter.model, 0, true);
    this.batterRunner.delay = 0.35;
    this.runners.push(this.batterRunner);
    this.computeForces();
    this.assignGoals();
    this.chooseChaser(true);
    this.assignCoverage();
  }

  mkRunner(data, model, base, isBatter) {
    return { data, model, from: base, to: base, prog: 0, goal: base, orig: base, isBatter, out: false, scored: false, forced: false, delay: 0, speed: runnerSpeed(data), mustRetouch: false, tagGo: false };
  }

  get active() { return this.runners.filter((r) => !r.out && !r.scored); }

  computeForces() {
    const occ = [false, false, false, false];
    for (const r of this.runners) if (!r.isBatter) occ[r.from] = true;
    // Batter forces 1st; occupied chain forces the next.
    let forced = true;
    for (let b = 1; b <= 3; b++) {
      const r = this.runners.find((x) => !x.isBatter && x.from === b);
      if (!r) break;
      if (forced) r.forced = true;
      forced = forced && occ[b];
    }
    this.batterRunner.forced = true;
  }

  // Decide how far each runner tries to go given the hit type.
  assignGoals() {
    const hb = this.hitBases; // 1,2,3 for planned hits; 1 for infield balls
    const twoOuts = this.outs === 2;
    for (const r of this.runners) {
      if (r.isBatter) { r.goal = hb; continue; }
      let adv;
      if (this.infieldBall) adv = r.forced || twoOuts ? 1 : 0;
      else if (hb === 1) adv = r.from >= 2 && r.speed > 6.8 ? 2 : 1;
      else if (hb === 2) adv = r.from === 1 && r.speed > 7.6 ? 3 : 2;
      else adv = 3;
      if (r.forced) adv = Math.max(adv, 1);
      r.goal = Math.min(4, r.from + adv);
    }
    this.capGoals();
    // On balls in the air, runners hold up (unless two outs).
    this.holdForFly = this.airBall && !twoOuts;
  }

  capGoals() {
    const pos = (r) => (r.to > r.from ? r.from + r.prog : r.to < r.from ? r.from - r.prog : r.from);
    const rs = this.active.slice().sort((a, b) => pos(b) - pos(a));
    let cap = 4;
    for (const r of rs) {
      if (r.goal > cap) {
        const movingPast = r.to > r.from && r.to > cap;
        if (movingPast && !r.forced && r.prog < 0.5) {
          [r.from, r.to] = [r.to, r.from];
          r.prog = 1 - r.prog;
          r.goal = r.to;
        } else if (movingPast) r.goal = r.to;
        else r.goal = Math.max(cap, Math.min(r.from, r.to));
      }
      const g = r.goal;
      cap = g >= 4 ? 4 : g - 1;
    }
  }

  // --- control / AI selection ---
  chooseChaser(initial) {
    if (this.ballState !== 'free') return;
    let best = null, bestT = Infinity;
    for (const f of this.fielders) {
      const ic = intercept(f.pos, f.speed, initial ? f.react : 0, this.pred.samples, this.t);
      const tt = ic.s.t - ic.margin;
      if (tt < bestT) { bestT = tt; best = f; }
    }
    // Drills can say who the ball is hit to (so the pitcher doesn't cut off every grounder).
    if (this.chaserKey && this.byKey[this.chaserKey]) best = this.byKey[this.chaserKey];
    if (!best) return;
    if (this.userDefense) {
      if (!this.controlled || initial) this.setControlled(best);
      else if (best !== this.controlled) {
        const cur = intercept(this.controlled.pos, this.controlled.speed, 0, this.pred.samples, this.t);
        if (cur.s.t - cur.margin - bestT > 0.9) this.setControlled(best);
      }
    }
    this.chaser = best;
  }

  setControlled(f) {
    if (this.controlled === f) return;
    if (this.controlled) this.controlled.user = false;
    this.controlled = f;
    f.user = true;
    this.hooks.onControl?.(f);
  }

  assignCoverage() {
    const c = this.chaser?.key;
    const leftSide = this.pred.end.x > 0;
    const inOF = Math.hypot(this.pred.landPos.x, this.pred.landPos.z) > 45;
    const taken = new Set([c]);
    const pickCover = (list) => {
      for (const k of list) if (!taken.has(k)) { taken.add(k); return k; }
      return null;
    };
    const cov = {};
    cov[1] = pickCover(inOF ? ['1B', '2B'] : ['1B', 'SP', '2B']);
    cov[2] = pickCover(leftSide ? ['2B', 'SS', 'SP'] : ['SS', '2B', 'SP']);
    cov[3] = pickCover(['3B', 'SS', 'SP']);
    cov[4] = pickCover(['C', 'SP']);
    this.coverage = cov;
    // Ball to the outfield: the middle infielder who isn't covering second goes out as the cutoff man.
    this.cutoffMan = null;
    if (inOF && OUTFIELD.includes(c)) {
      const k = pickCover(cov[2] === 'SS' ? ['2B', 'SS'] : ['SS', '2B']);
      if (k) this.cutoffMan = this.byKey[k];
    }
    for (const f of this.fielders) {
      f.cover = null;
      if (f === this.chaser) continue;
      for (const b of [1, 2, 3, 4]) if (cov[b] === f.key) f.cover = b;
    }
  }

  // Where the cutoff man stands: on the line from second base out toward the ball.
  cutoffSpot() {
    const src = this.ballState === 'held' && this.holder ? this.holder.pos : this.ball.landed || !this.airBall ? this.ball.pos : this.pred.landPos;
    const bp = BASES[2];
    const dx = src.x - bp.x, dz = src.z - bp.z;
    const d = Math.hypot(dx, dz) || 1;
    const out = clamp(d * 0.45, 6, 20);
    return new THREE.Vector3(bp.x + (dx / d) * out, 0, bp.z + (dz / d) * out);
  }

  // Can this outfielder hit the cutoff man right now?
  cutoffAvailable(h) {
    const c = this.cutoffMan;
    return !!(c && h && h !== c && OUTFIELD.includes(h.key) && this.ballState === 'held' && this.holder === h && !h.throwing && h.pos.distanceTo(c.pos) > 8);
  }

  // Throw to the cutoff man (E key / CUT button); he then relays to a base.
  throwToCutoff(h) {
    if (!this.cutoffAvailable(h)) return false;
    const c = this.cutoffMan;
    h.throwing = true;
    h.runToBase = null;
    h.model.faceTowards(c.pos.x, c.pos.z, false);
    h.model.setState('throw');
    h.throwAnim = 0.5;
    h.pendingThrow = { base: 'cutoff', receiver: c, t: 0.16 };
    return true;
  }

  coverFielder(base) {
    const k = this.coverage[base];
    let f = k ? this.byKey[k] : null;
    if (!f || f === this.holder) {
      // Nearest other fielder.
      const bp = BASES[base];
      let bd = Infinity;
      for (const g of this.fielders) {
        if (g === this.holder) continue;
        const d = g.pos.distanceTo(bp);
        if (d < bd) { bd = d; f = g; }
      }
    }
    return f;
  }

  // --- main update ---
  update(dt) {
    // Substep so fast balls can't tunnel past gloves at low frame rates.
    const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
    for (let i = 0; i < steps && !this.done; i++) this.step(dt / steps);
  }

  step(dt) {
    if (this.done) return;
    this.t += dt;
    this.updateBall(dt);
    this.updateFielders(dt);
    this.updateRunners(dt);
    this.checkPlays();
    this.checkEnd(dt);
  }

  updateBall(dt) {
    const b = this.ball;
    if (this.ballState === 'free') {
      const wasAir = !b.landed;
      const steps = 3;
      for (let i = 0; i < steps; i++) stepBall(b, dt / steps);
      if (wasAir && b.landed) {
        this.hooks.onLand?.(b);
        if (this.holdForFly) { this.holdForFly = false; this.events.push('drop'); }
      }
      if (b.hitWall && !this._wallSound) { this._wallSound = true; this.hooks.onWall?.(); }
      this.reselectTimer -= dt;
      if (this.reselectTimer <= 0) {
        this.reselectTimer = 0.3;
        this.pred = predict(b.pos, b.vel);
        this.pred.samples.forEach((s) => (s.t += this.t));
        this.chooseChaser(false);
      }
    } else if (this.ballState === 'held') {
      this.holder.model.handWorld(this.holder.throwing ? 'r' : 'l', b.pos);
    } else if (this.ballState === 'thrown') {
      const ti = this.throwInfo;
      ti.t += dt;
      const k = Math.min(1, ti.t / ti.T);
      b.pos.lerpVectors(ti.from, ti.to, k);
      b.pos.y = ti.from.y + (ti.to.y - ti.from.y) * k + ti.arc * 4 * k * (1 - k);
      if (k >= 1) this.throwArrive();
    }
  }

  throwArrive() {
    const ti = this.throwInfo;
    const rec = ti.receiver;
    const b = this.ball;
    if (rec && rec.pos.distanceTo(ti.to.clone().setY(0)) < 3.2) {
      rec.startPos = rec.pos.clone();
      this.giveBall(rec, false);
      this.hooks.onCatchThrow?.(rec, ti.base);
    } else {
      // Nobody there: ball drops and rolls.
      this.ballState = 'free';
      const dir = tmp.subVectors(ti.to, ti.from).setY(0).normalize();
      b.vel.set(dir.x * 4, 0.5, dir.z * 4);
      b.rolling = false; b.stopped = false;
      this.pred = predict(b.pos, b.vel);
      this.pred.samples.forEach((s) => (s.t += this.t));
      this.chooseChaser(true);
      this.assignCoverage();
    }
    this.throwInfo = null;
  }

  giveBall(f, fromAir) {
    this.ballState = 'held';
    this.holder = f;
    f.throwing = false;
    // Ranging plays take longer to set and throw.
    const ranged = f.startPos ? Math.hypot(f.pos.x - f.startPos.x, f.pos.z - f.startPos.z) : 0;
    f.decide = reactionTime(f.data) + 0.15 + rand(0, 0.15) + Math.min(0.45, ranged * 0.035);
    this.runnerReads(f);
    f.mode = 'hold';
    f.target = null;
    if (this.userDefense) this.setControlled(f);
    this.hooks.onPickup?.(f, fromAir);
  }

  updateFielders(dt) {
    const b = this.ball;
    const mv = this.input.move;
    for (const f of this.fielders) {
      let moveTarget = null;
      let speed = f.speed;
      const isUser = this.userDefense && f === this.controlled;
      if (isUser) {
        // Camera-relative movement.
        this.camera.getWorldDirection(tmp);
        tmp.y = 0;
        tmp.normalize();
        const fx = tmp.x, fz = tmp.z;
        // right = forward x up = (-fz, fx)
        const dx = mv.y * fx - mv.x * fz, dz = mv.y * fz + mv.x * fx;
        const sp = speed * (this.input.sprint ? 1 : 0.8);
        if (Math.abs(mv.x) + Math.abs(mv.y) > 0.05 && !(f.throwAnim > 0)) {
          f.pos.x += dx * sp * dt;
          f.pos.z += dz * sp * dt;
          f.model.faceTowards(f.pos.x + dx, f.pos.z + dz);
          f.model.speed = sp * Math.hypot(mv.x, mv.y);
          if (f.model.state !== 'run') f.model.setState('run');
        } else if (this.autoRun !== false && this.ballState === 'free' && this.t > 0.15 && !(f.throwAnim > 0)) {
          // Auto-run: with no stick input, your fielder sprints to the best spot to field the ball.
          const ic = intercept(f.pos, f.speed, 0, this.pred.samples, this.t);
          moveTarget = new THREE.Vector3(ic.s.x, 0, ic.s.z);
          f.autoRun = true;
        } else if (!(f.throwAnim > 0)) {
          if (f.model.state === 'run') f.model.setState('ready');
          if (this.ballState === 'free') f.model.faceTowards(b.pos.x, b.pos.z);
        }
      } else if (this.ballState === 'free' && f === this.chaser && !this.userDefense) {
        const pd = OUTFIELD.includes(f.key) ? this.pursuitDelay || 0 : 0;
        if (this.t > f.react) {
          const ic = intercept(f.pos, f.speed, 0, this.pred.samples, this.t);
          moveTarget = tmp.set(ic.s.x, 0, ic.s.z).clone();
          // Don't overrun: if early, jog. Balls in the gap get a slow first read.
          if (this.t < f.react + pd) speed *= 0.3;
          else if (ic.margin > 0.6) speed *= 0.85;
        }
      } else if (this.ballState === 'free' && f === this.chaser && this.userDefense && f !== this.controlled) {
        // (never happens; chaser is the controlled one)
      } else if (f === this.cutoffMan && f !== this.holder && this.ballState !== 'thrown') {
        if (this.t > f.react * 0.6) moveTarget = this.cutoffSpot();
      } else if (f.cover && f !== this.holder) {
        if (this.t > f.react * 0.6) moveTarget = BASES[f.cover === 4 ? 0 : f.cover].clone().add(coverOffset(f.cover));
      } else if (OUTFIELD.includes(f.key) && f !== this.holder && this.ballState !== 'held') {
        // Back up the play.
        const lp = this.pred.landPos;
        const home = DEF_SPOTS[f.key];
        const tx = home[0] + (lp.x - home[0]) * 0.55, tz = home[1] + (lp.z - home[1]) * 0.55;
        moveTarget = new THREE.Vector3(tx, 0, tz);
        speed *= 0.7;
      }

      if (f.throwAnim > 0) {
        f.throwAnim -= dt;
        if (f.throwAnim <= 0 && f.model.state === 'throw') f.model.setState('ready');
      }

      if (moveTarget && !(f.throwAnim > 0)) {
        const dx = moveTarget.x - f.pos.x, dz = moveTarget.z - f.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.25) {
          const step = Math.min(d, speed * dt);
          f.pos.x += (dx / d) * step;
          f.pos.z += (dz / d) * step;
          f.model.faceTowards(moveTarget.x, moveTarget.z);
          f.model.speed = speed;
          if (f.model.state !== 'run') f.model.setState('run');
        } else {
          if (f.model.state === 'run') f.model.setState('ready');
          f.model.faceTowards(b.pos.x, b.pos.z);
        }
      } else if (!isUser && !(f.throwAnim > 0) && f !== this.holder) {
        if (f.model.state === 'run') f.model.setState('ready');
        if (f.model.state === 'ready' || f.model.state === 'stand') f.model.faceTowards(b.pos.x, b.pos.z);
      }

      // Pick up / catch.
      if (this.ballState === 'free' && b.pos.y < CATCH_H) {
        const d = Math.hypot(b.pos.x - f.pos.x, b.pos.z - f.pos.z);
        const reach = b.landed ? 1.0 : 1.35;
        if (d < reach && this.t > 0.25 && !(f.key === 'C' && this.t < 1.2 && !this.airBall)) {
          if (!b.landed) {
            // Hard liners can pop out of AI gloves occasionally.
            const sp = b.vel.length();
            const dropP = this.userDefense && f.user ? 0.0 : clamp((sp - 26) * 0.01 + (70 - f.data.attrs.fielding) * 0.002, 0, 0.12);
            if (chance(dropP)) {
              b.vel.multiplyScalar(-0.2);
              b.landed = true;
              this.hooks.onBobble?.(f);
              continue;
            }
            this.flyCaught = true;
            this.giveBall(f, true);
            this.onFlyCaught(f);
          } else {
            this.giveBall(f, false);
          }
        }
      }
    }

    // AI holder decisions.
    const h = this.holder;
    if (this.ballState === 'held' && h && h.pendingThrow) {
      h.pendingThrow.t -= dt;
      if (h.pendingThrow.t <= 0) this.releaseThrow(h);
    }
    if (this.ballState === 'held' && h && !(this.userDefense)) {
      h.decide -= dt;
      if (h.decide <= 0 && !h.throwing) this.aiDecide(h);
    }
    if (this.ballState === 'held' && h && h.runToBase != null) {
      const bp = BASES[h.runToBase === 4 ? 0 : h.runToBase];
      const dx = bp.x - h.pos.x, dz = bp.z - h.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.3) {
        const step = Math.min(d, h.speed * dt);
        h.pos.x += (dx / d) * step;
        h.pos.z += (dz / d) * step;
        h.model.faceTowards(bp.x, bp.z);
        h.model.speed = h.speed;
        if (h.model.state !== 'run') h.model.setState('run');
      } else {
        h.runToBase = null;
        h.model.setState('ready');
        h.decide = 0.25;
      }
    }
  }

  onFlyCaught(f) {
    const br = this.batterRunner;
    this.recordOut(br, 'fly');
    for (const r of this.runners) r.forced = false;
    // Runners must retouch their original base.
    for (const r of this.active) {
      if (r.isBatter) continue;
      if (r.from !== r.orig || r.to !== r.orig) {
        if (r.to > r.from) { [r.from, r.to] = [r.to, r.from]; r.prog = 1 - r.prog; }
        r.mustRetouch = true;
      }
      r.goal = r.orig;
      // Tag up from third on a deep fly.
      const depth = Math.hypot(f.pos.x, f.pos.z);
      if (r.orig === 3 && this.outs + this.outsOnPlay.length < 3 && depth > 52 + (8.2 - r.speed) * 8) r.tagGo = true;
      if (r.orig === 2 && this.outs + this.outsOnPlay.length < 3 && depth > 80 && r.speed > 7.6 && f.key === 'RF') r.tagGo = true;
    }
    this.holdForFly = false;
  }

  aiDecide(h) {
    const opts = [];
    for (const r of this.active) {
      const movingFwd = r.to > r.from;
      const willMove = r.goal > r.from;
      if (!movingFwd && !willMove && !r.mustRetouch) continue;
      const base = r.mustRetouch ? r.to : (movingFwd ? r.to : r.from + 1);
      const bp = BASES[base === 4 ? 0 : base];
      const remain = r.mustRetouch || movingFwd ? (1 - r.prog) * BASE_LEN : BASE_LEN;
      const tRun = remain / r.speed + (r.delay > 0 ? r.delay : 0);
      const cover = this.coverFielder(base);
      const dHold = h.pos.distanceTo(bp);
      const tSelf = dHold / h.speed;
      const tThrow = dHold / throwSpeed(h.data) + 0.2;
      const tCover = cover ? cover.pos.distanceTo(bp) / cover.speed : 9;
      const tBall = Math.max(tThrow, tCover);
      const canForce = r.forced || r.mustRetouch;
      const run = dHold < 7 && tSelf + 0.1 < tRun;
      const get = run || tBall + 0.15 < tRun;
      opts.push({ r, base, get, run, canForce, priority: base === 4 ? 10 : base + (r.isBatter ? 0 : 1) });
    }
    const gettable = opts.filter((o) => o.get).sort((a, b) => b.priority - a.priority);
    if (gettable.length) {
      const o = gettable[0];
      if (o.run) { h.runToBase = o.base; return; }
      this.throwTo(h, o.base);
      return;
    }
    // Nothing to get: outfielders hit the cutoff man; infielders hold the ball.
    if (OUTFIELD.includes(h.key)) { if (!this.throwToCutoff(h)) this.throwTo(h, 2); return; }
    h.decide = 0.4;
    h.idleHold = true;
  }

  // User or AI throw. base: 1..4 (4 = home).
  throwTo(h, base) {
    if (this.ballState !== 'held' || this.holder !== h || h.throwing) return false;
    const bp = BASES[base === 4 ? 0 : base];
    const d = h.pos.distanceTo(bp);
    if (d < 1.6) {
      // Already at the bag: step on it.
      h.runToBase = null;
      h.touchBase = base;
      return true;
    }
    if (d < 4.5 && this.userDefense) {
      h.runToBase = base;
      return true;
    }
    h.throwing = true;
    h.runToBase = null;
    h.model.faceTowards(bp.x, bp.z, false);
    h.model.setState('throw');
    h.throwAnim = 0.5;
    const receiver = this.coverFielder(base);
    if (receiver) receiver.cover = base;
    h.pendingThrow = { base, receiver, t: 0.16 };
    return true;
  }

  releaseThrow(h) {
    const { base, receiver } = h.pendingThrow;
    h.pendingThrow = null;
    const bp = base === 'cutoff' ? receiver.pos.clone() : BASES[base === 4 ? 0 : base];
    {
      if (this.done || this.holder !== h) return;
      const from = h.model.handWorld('r', new THREE.Vector3());
      from.y = Math.max(from.y, 1.6);
      const to = new THREE.Vector3(bp.x, 1.25, bp.z);
      const sp = throwSpeed(h.data);
      const dist = from.distanceTo(to);
      const T = dist / sp + 0.08;
      const arc = Math.min(6, 0.012 * dist * dist / sp * 2);
      this.ballState = 'thrown';
      this.holder = null;
      h.throwing = false;
      this.throwInfo = { from, to, T, t: 0, arc, base, receiver, thrower: h };
      this.hooks.onThrow?.(h, base);
      // Non-forced runners heading to that base go back if the throw will beat them.
      for (const r of this.active) {
        if (r.to === base && r.to > r.from && !r.forced && !r.committed && !r.tagUp && r.prog < 0.5) {
          const tRun = ((1 - r.prog) * BASE_LEN) / r.speed;
          if (T + 0.2 < tRun) { r.to = r.from; r.from = base; r.prog = 1 - r.prog; r.goal = r.to; }
        }
      }
      this.capGoals();
    }
  }

  ballHeldNear(base) {
    if (this.ballState !== 'held' || !this.holder) return false;
    const bp = BASES[base === 4 ? 0 : base];
    return Math.hypot(this.holder.pos.x - bp.x, this.holder.pos.z - bp.z) < 3;
  }

  // Estimate whether a runner standing on a bag can beat the ball to `base`.
  canAdvance(r, base) {
    const bp = BASES[base === 4 ? 0 : base];
    const tRun = BASE_LEN / r.speed;
    let tBall;
    if (this.ballState === 'held' && this.holder) {
      tBall = 0.55 + this.holder.pos.distanceTo(bp) / throwSpeed(this.holder.data);
    } else if (this.ballState === 'thrown') {
      const ti = this.throwInfo;
      if (ti.base === 'cutoff' && ti.receiver) tBall = ti.T - ti.t + 0.5 + ti.receiver.pos.distanceTo(bp) / throwSpeed(ti.receiver.data);
      else if (ti.base !== base) return true;
      else tBall = ti.T - ti.t;
    } else {
      const c = this.chaser;
      if (!c) return true;
      const wait = Math.max(0, (this.userDefense ? 0 : c.react + (this.pursuitDelay || 0)) - this.t);
      const ic = intercept(c.pos, c.speed, wait, this.pred.samples, this.t);
      const pick = Math.max(0, ic.s.t - this.t) + 0.55;
      tBall = pick + Math.hypot(ic.s.x - bp.x, ic.s.z - bp.z) / throwSpeed(c.data);
      if (ic.air && !ic.late && this.holdForFly) return false;
    }
    return tBall - tRun > 0.35;
  }

  // Runners (and base coaches) read the fielder: don't run into an easy out.
  runnerReads(h) {
    if (!h || !this.userDefense) return;
    const ts = throwSpeed(h.data);
    for (const r of this.active) {
      if (r.forced || r.mustRetouch || r.tagUp) continue;
      const movingFwd = r.to > r.from;
      const next = movingFwd ? r.to : r.goal > r.from ? r.from + 1 : null;
      if (next == null) continue;
      const bp = BASES[next === 4 ? 0 : next];
      const remain = (movingFwd ? 1 - r.prog : 1) * BASE_LEN;
      const tRun = remain / r.speed + Math.max(0, r.delay);
      const tBall = 0.55 + h.pos.distanceTo(bp) / ts;
      const safeBy = tBall - tRun;
      if (safeBy > 0.25) continue; // keep going
      if (movingFwd && r.prog < 0.55) {
        [r.from, r.to] = [r.to, r.from];
        r.prog = 1 - r.prog;
        r.goal = r.to;
      } else if (!movingFwd) {
        r.goal = r.from;
      }
    }
    this.capGoals();
  }

  updateRunners(dt) {
    for (const r of this.active) {
      if (r.delay > 0) { r.delay -= dt; continue; }
      // Drill runner tagging up: stays on the bag while the ball is in the air.
      if (r.tagUp && !this.flyCaught && !this.ball.landed) continue;
      const m = r.model;
      if (r.from === r.to) {
        if (r.mustRetouch && r.from === r.orig) r.mustRetouch = false;
        if (r.tagGo && this.flyCaught && !r.mustRetouch && r.from === r.orig) { r.goal = r.orig + 1; r.tagGo = false; }
        if (r.goal !== r.from) {
          const fwd = r.goal > r.from;
          const nb = fwd ? r.from + 1 : r.from - 1;
          // CPU runners read the play against a human defense; your runners commit to the hit.
          const reads = this.userDefense && (r.from > r.orig || (r.isBatter && r.from >= 1));
          const scared = fwd && !r.forced && !r.committed && !r.tagUp && (this.ballHeldNear(nb) || (reads && !this.canAdvance(r, nb)));
          if (!fwd || (!this.isBaseBlocked(r, nb) && !scared)) { r.to = nb; r.prog = 0; }
          if (scared) r.goal = r.from;
        }
        if (r.from === r.to) {
          if (m.state === 'run') m.setState(r.from === 0 ? 'stand' : 'lead');
          continue;
        }
      }
      const fwd = r.to > r.from;
      // Smart retreat when the ball is already waiting at the next base.
      if (fwd && !r.forced && !r.committed && !r.tagUp && r.prog < 0.5 && this.ballHeldNear(r.to)) {
        [r.from, r.to] = [r.to, r.from];
        r.prog = 1 - r.prog;
        r.goal = r.to;
      }
      const holdPoint = this.holdForFly && r.to > r.from && !r.isBatter && !r.mustRetouch;
      if (holdPoint && r.prog >= 0.38) {
        if (m.state === 'run') m.setState('lead');
        this.placeRunner(r);
        const tb = BASES[r.to === 4 ? 0 : r.to];
        m.faceTowards(tb.x, tb.z);
        continue;
      }
      r.prog += (r.speed * dt) / BASE_LEN;
      if (r.prog >= 1) {
        r.prog = 0;
        r.from = r.to;
        this.hooks.onRunnerArrive?.(r);
        if (r.from === 4) {
          r.scored = true;
          this.runsOnPlay.push({ r, t: this.t });
          this.hooks.onRun?.(r);
          continue;
        }
        if (r.mustRetouch && r.from === r.orig) r.mustRetouch = false;
        // Reaching the next base ends a force.
        if (r.from > r.orig) r.forced = false;
      }
      this.placeRunner(r);
      if (m.state !== 'run') m.setState('run');
      m.speed = r.speed;
      const tb = BASES[r.to === 4 ? 0 : r.to];
      m.faceTowards(tb.x, tb.z);
    }
  }

  isBaseBlocked(r, base) {
    if (base >= 4) return false;
    return this.active.some((o) => o !== r && o.goal === base && (o.from >= base || o.to >= base));
  }

  placeRunner(r) {
    const a = BASES[r.from === 4 ? 0 : r.from], b = BASES[r.to === 4 ? 0 : r.to];
    const p = r.model.root.position;
    p.lerpVectors(a, b, r.prog);
    // Run a slightly bowed path outside the baseline.
    const bow = Math.sin(r.prog * Math.PI) * 0.8;
    const len = Math.hypot(p.x, p.z - 19.4) || 1;
    p.x += (p.x / len) * bow * (r.to > r.from ? 1 : 0);
    p.z += ((p.z - 19.4) / len) * bow * (r.to > r.from ? 1 : 0);
    p.y = 0;
  }

  runnerPos(r) { return r.model.root.position; }

  checkPlays() {
    if (this.ballState !== 'held') return;
    const h = this.holder;
    // Touching a base with the ball.
    for (const base of [1, 2, 3, 4]) {
      const bp = BASES[base === 4 ? 0 : base];
      const near = Math.hypot(h.pos.x - bp.x, h.pos.z - bp.z) < 1.15 || h.touchBase === base;
      if (!near) continue;
      for (const r of this.active) {
        const heading = r.to === base && r.from !== r.to;
        const notYet = r.from !== base || r.to !== base;
        if (heading && notYet) {
          this.recordOut(r, r.forced ? 'force' : r.mustRetouch ? 'doubled' : 'tag', base);
        }
      }
    }
    h.touchBase = null;
    // Tag runners caught between bases.
    for (const r of this.active) {
      if (r.from === r.to) continue;
      const p = this.runnerPos(r);
      if (Math.hypot(p.x - h.pos.x, p.z - h.pos.z) < 1.25 && r.prog > 0.05 && r.prog < 0.97) this.recordOut(r, 'tag');
    }
  }

  recordOut(r, how, base) {
    if (r.out || r.scored) return;
    r.out = true;
    const outNo = this.outs + this.outsOnPlay.length + 1;
    this.outsOnPlay.push({ r, how, base, t: this.t, force: how === 'force' || (r.isBatter && how !== 'fly'), outNo });
    if (how === 'force' && !r.isBatter) this.forceOutHappened = true;
    if (r.isBatter && how !== 'fly') for (const o of this.runners) o.forced = false;
    r.model.setState('dejected');
    this.hooks.onOut?.(r, how, base);
    if (outNo >= 3) this.finish();
  }

  checkEnd(dt) {
    if (this.done) return;
    const moving = this.active.some((r) => r.from !== r.to || r.goal > r.from || r.delay > 0);
    const ballDead = this.ballState === 'held' && !this.holder.throwing && this.holder.runToBase == null;
    if (!moving && (ballDead || this.ballState === 'free' && this.t > 14)) {
      this.endTimer += dt;
      if (this.endTimer > (this.userDefense ? 0.6 : 0.5)) this.finish();
    } else if (!moving && this.ballState === 'held' && this.holder?.idleHold) {
      this.finish();
    } else {
      this.endTimer = 0;
    }
    if (this.t > 35) this.finish();
  }

  finish() {
    if (this.done) return;
    this.done = true;
    // Resolve any runners left standing on the same base: trailing runner is out.
    const onBase = {};
    for (const r of this.active.sort((a, b) => b.from - a.from)) {
      const base = r.from !== r.to ? (r.prog > 0.5 ? r.to : r.from) : r.from;
      r.finalBase = base;
      if (onBase[base] && base < 4) { this.recordOut(r, 'tag', base); this.done = true; }
      else onBase[base] = r;
    }
    this.hooks.onFinish?.(this.result());
  }

  result() {
    const totalOuts = this.outs + this.outsOnPlay.length;
    let runs = this.runsOnPlay.map((x) => x.r);
    if (totalOuts >= 3) {
      const third = this.outsOnPlay.find((o) => o.outNo === 3) || this.outsOnPlay[this.outsOnPlay.length - 1];
      if (third && (third.force || third.how === 'fly')) runs = [];
      else if (third) runs = this.runsOnPlay.filter((x) => x.t < third.t).map((x) => x.r);
    }
    const bases = [null, null, null];
    if (totalOuts < 3) {
      for (const r of this.active) {
        const b = r.finalBase ?? r.from;
        if (b >= 1 && b <= 3) bases[b - 1] = r.data.id;
      }
    }
    const br = this.batterRunner;
    return {
      outs: this.outsOnPlay,
      runs,
      bases,
      flyCaught: this.flyCaught,
      batterOut: br.out,
      batterBase: br.out ? 0 : br.scored ? 4 : br.finalBase ?? br.from,
      forceOut: this.forceOutHappened,
      landed: this.ball.landed,
      infield: Math.hypot(this.pred.landPos.x, this.pred.landPos.z) < 42,
    };
  }
}

function coverOffset(base) {
  // Stand just beside the bag so the runner's path stays clear.
  const o = { 1: [0.6, 0.4], 2: [0.6, 0.6], 3: [-0.6, 0.4], 4: [0, -0.7] }[base] || [0, 0];
  return new THREE.Vector3(o[0], 0, o[1]);
}
