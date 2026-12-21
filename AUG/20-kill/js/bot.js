// Bot AI. Each bot thinks at a reduced rate (staggered), aims with difficulty-scaled
// error and reaction time, navigates with A* on the arena height grid, strafes,
// dodges and seeks cover depending on difficulty.
import * as THREE from '../lib/three.module.min.js';

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();

// Preferred engagement distances per weapon type
function rangeBand(w) {
  if (w.type === 'melee') return [0, w.range * 0.8, 999];
  if (w.id === 'sniper') return [18, 34, w.range];
  if (w.id === 'rpg' || w.id === 'gl') return [9, 20, 45];
  if (w.id === 'handgun' || w.id === 'laserPistols' || w.id === 'revolver') return [5, 13, 55];
  if (w.id === 'sling' || w.id === 'disc' || w.id === 'bow') return [8, 17, 50];
  if (w.god) return [4, 15, 120];
  return [7, 16, 70];
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class BotBrain {
  constructor(bot, diff) {
    this.bot = bot;
    this.diff = diff;
    this.target = null;
    this.reactAt = 0;
    this.nextThink = Math.random() * 0.15;
    this.visible = false;
    this.lastSeenPos = new THREE.Vector3();
    this.path = [];
    this.pathIdx = 0;
    this.repathAt = 0;
    this.goal = new THREE.Vector3();
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeSwitch = 0;
    this.stuckT = 0;
    this.lastPos = new THREE.Vector3();
    this.jitterUntil = 0;
    this.jitterDir = new THREE.Vector3();
    this.coverGoal = null;
    this.coverUntil = 0;
    this.phase = Math.random() * 100;
    this.hesitateUntil = 0;
    this.focus = 0; // grows while tracking a target, shrinks aim error
    this.input = { wishX: 0, wishZ: 0, sprint: false, jump: false, crouch: false, fire: false, firePressed: false, reload: false, ads: false };
  }

  reset() {
    this.target = null; this.path = []; this.pathIdx = 0; this.repathAt = 0; this.coverGoal = null; this.focus = 0;
    this.lastPos.copy(this.bot.pos);
  }

  onDamaged(attacker, game) {
    // Turn toward an attacker if we don't have a visible target, or occasionally switch
    if (!attacker || attacker === this.bot || !attacker.alive) return;
    if (!this.visible || (this.target !== attacker && Math.random() < this.diff.aggression * 0.5)) {
      if (this.target !== attacker) { this.target = attacker; this.reactAt = game.time + this.diff.reaction * (0.8 + Math.random() * 0.6); this.focus = 0; }
    }
  }

  think(game) {
    const bot = this.bot, d = this.diff;
    const eye = bot.eye(tmp);
    // Candidate enemies sorted by distance
    let best = null, bestScore = Infinity, keepCurrent = false;
    const cands = [];
    for (const c of game.combatants) {
      if (c === bot || !c.alive) continue;
      const dist = c.pos.distanceTo(bot.pos);
      cands.push([dist, c]);
    }
    cands.sort((a, b) => a[0] - b[0]);
    let checks = 0;
    for (const [dist, c] of cands) {
      if (dist > d.sight) break;
      if (checks++ >= 4 && c !== this.target) continue;
      // field of view: bots notice things roughly in front, or very close
      const toX = c.pos.x - bot.pos.x, toZ = c.pos.z - bot.pos.z;
      const fwdX = -Math.sin(bot.yaw), fwdZ = -Math.cos(bot.yaw);
      const dot = (toX * fwdX + toZ * fwdZ) / Math.max(0.01, dist);
      if (dot < -0.2 && dist > 6 && c !== this.target) continue;
      if (!game.arena.hasLOS(eye, c.chest(tmp2))) continue;
      let score = dist;
      if (c === this.target) { score *= 0.6; keepCurrent = true; }
      if (c.protectedNow(game.time)) score += 20;
      if (c.isPlayer) score += d.playerAvoid || 0;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    if (best) {
      if (best !== this.target || !this.visible) {
        if (best !== this.target) this.focus = 0;
        if (!(keepCurrent && best === this.target && this.visible)) this.reactAt = Math.max(this.reactAt, game.time + d.reaction * (0.7 + Math.random() * 0.6));
      }
      this.target = best;
      this.visible = true;
      this.lastSeenPos.copy(best.pos);
    } else {
      this.visible = false;
      if (this.target && (!this.target.alive)) this.target = null;
      // Hunt: head for the nearest enemy (the arena is small; everyone gets found quickly)
      if (!this.target && cands.length) this.target = cands[Math.min(cands.length - 1, (Math.random() * 2) | 0)][1];
      if (this.target) this.lastSeenPos.copy(this.target.pos);
    }

    // Cover decisions (difficulty scaled)
    const w = bot.weapon();
    const ws = bot.wstate;
    const lowHp = bot.hp < bot.maxHp * 0.35;
    if (!this.coverGoal && this.visible && d.cover > 0 && w.type !== 'melee' && (ws.reloading || lowHp) && Math.random() < d.cover) {
      this.coverGoal = this.findCover(game, this.target);
      if (this.coverGoal) { this.coverUntil = game.time + (ws.reloading ? Math.max(0.6, ws.reloadEnd - game.time) : 1.5); this.repathAt = 0; }
    }
    if (this.coverGoal && game.time > this.coverUntil) this.coverGoal = null;

    // Path planning
    if (game.time >= this.repathAt) {
      this.repathAt = game.time + 0.8 + Math.random() * 0.6;
      let goal = null;
      if (this.coverGoal) goal = this.coverGoal;
      else if (this.target) goal = this.lastSeenPos;
      if (goal) {
        this.goal.copy(goal);
        this.path = game.arena.findPath(bot.pos, goal) || [];
        this.pathIdx = 0;
      }
    }
    // Path smoothing: skip to the farthest directly walkable waypoint
    if (this.path.length) {
      for (let k = Math.min(this.path.length - 1, this.pathIdx + 5); k > this.pathIdx; k--) {
        if (game.arena.walkable(bot.pos, this.path[k])) { this.pathIdx = k; break; }
      }
    }

    // Reload when idle
    if (!this.visible && w.mag > 0 && ws.ammo < w.mag * 0.5 && !ws.reloading) this.input.reload = true;

    // Stuck detection
    const moved = Math.hypot(bot.pos.x - this.lastPos.x, bot.pos.z - this.lastPos.z);
    this.stuckT = moved < 0.12 && this.wantsMove ? this.stuckT + game.thinkDt : 0;
    this.lastPos.copy(bot.pos);
    if (this.stuckT > 0.7) {
      this.stuckT = 0;
      this.jitterUntil = game.time + 0.6;
      const a = Math.random() * Math.PI * 2;
      this.jitterDir.set(Math.cos(a), 0, Math.sin(a));
      this.repathAt = 0;
      this.input.jump = true;
    }
  }

  findCover(game, threat) {
    if (!threat) return null;
    const bot = this.bot;
    const threatEye = threat.eye(tmp3).clone();
    let best = null, bestD = Infinity;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 7;
      const x = bot.pos.x + Math.cos(a) * r, z = bot.pos.z + Math.sin(a) * r;
      const c = game.arena.cellOf(x, z);
      if (!game.arena.navOK[c]) continue;
      const p = game.arena.cellCenter(c, new THREE.Vector3());
      const pe = tmp2.set(p.x, p.y + 1.4, p.z);
      if (game.arena.hasLOS(threatEye, pe)) continue;
      const dd = p.distanceTo(bot.pos);
      if (dd < bestD) { bestD = dd; best = p; }
    }
    return best;
  }

  update(game, dt) {
    const bot = this.bot, d = this.diff, inp = this.input;
    inp.fire = false; inp.firePressed = false; inp.ads = false; inp.jump = false; inp.sprint = false; inp.crouch = false;
    if (!bot.alive) return inp;

    this.nextThink -= dt;
    if (this.nextThink <= 0) {
      inp.reload = false;
      game.thinkDt = 0.12 + (1 - d.aggression) * 0.06;
      this.nextThink = game.thinkDt;
      this.think(game);
    }

    const w = bot.weapon();
    const ws = bot.wstate;
    const t = game.time;
    const target = this.target && this.target.alive ? this.target : null;
    const dist = target ? target.pos.distanceTo(bot.pos) : Infinity;
    const band = rangeBand(w);

    // ---------------- Movement
    let wishX = 0, wishZ = 0;
    this.wantsMove = false;
    const followPath = () => {
      if (this.pathIdx < this.path.length) {
        const wp = this.path[this.pathIdx];
        const dx = wp.x - bot.pos.x, dz = wp.z - bot.pos.z;
        const dd = Math.hypot(dx, dz);
        if (dd < 0.6) { this.pathIdx++; return followPath(); }
        wishX = dx / dd; wishZ = dz / dd;
        this.wantsMove = true;
        return true;
      }
      return false;
    };

    if (t < this.jitterUntil) {
      wishX = this.jitterDir.x; wishZ = this.jitterDir.z; this.wantsMove = true;
    } else if (this.coverGoal) {
      followPath();
      inp.sprint = true;
    } else if (target && this.visible) {
      const toX = (target.pos.x - bot.pos.x) / Math.max(0.01, dist), toZ = (target.pos.z - bot.pos.z) / Math.max(0.01, dist);
      if (w.type === 'melee') {
        // Charge straight in when possible, else follow the path
        if (game.arena.walkable(bot.pos, target.pos)) { wishX = toX; wishZ = toZ; this.wantsMove = true; }
        else followPath();
        inp.sprint = dist > 3;
        if (d.dodge > 0 && dist < 9 && Math.random() < d.dodge * dt * 2) inp.jump = true;
      } else {
        let fwd = 0;
        if (dist > band[1] + 3) fwd = 1;
        else if (dist < band[0]) fwd = -1;
        if (fwd > 0 && !game.arena.walkable(bot.pos, target.pos)) { followPath(); }
        else { wishX = toX * fwd; wishZ = toZ * fwd; this.wantsMove = fwd !== 0; }
        // Strafing
        if (Math.random() < d.strafe || this.strafing) {
          this.strafing = true;
          if (t > this.strafeSwitch) { this.strafeDir *= -1; this.strafeSwitch = t + 0.5 + Math.random() * (1.6 - d.strafe); }
          wishX += -toZ * this.strafeDir * d.strafe;
          wishZ += toX * this.strafeDir * d.strafe;
          this.wantsMove = true;
        }
        if (d.dodge > 0 && Math.random() < d.dodge * dt * 0.8) inp.jump = true;
        if (d.cover > 0.5 && dist > 14 && Math.random() < 0.002) inp.crouch = true;
      }
    } else {
      followPath();
      inp.sprint = true;
    }
    const len = Math.hypot(wishX, wishZ);
    if (len > 1) { wishX /= len; wishZ /= len; }
    // Easy bots move a bit slower and more predictably
    const sp = 0.75 + d.aggression * 0.3;
    inp.wishX = wishX * Math.min(1, sp); inp.wishZ = wishZ * Math.min(1, sp);

    // ---------------- Aiming
    let aimYaw = bot.yaw, aimPitch = 0;
    if (target) {
      const aimPoint = target.chest(tmp).clone();
      if (w.type === 'projectile' && d.lead > 0) {
        const tt = dist / w.speed;
        aimPoint.addScaledVector(target.vel, tt * d.lead);
        if (w.gravity) aimPoint.y += 0.5 * w.gravity * tt * tt * Math.min(1, 0.6 + d.lead * 0.4);
      }
      const eye = bot.eye(tmp2);
      const dx = aimPoint.x - eye.x, dy = aimPoint.y - eye.y, dz = aimPoint.z - eye.z;
      aimYaw = Math.atan2(-dx, -dz);
      aimPitch = Math.atan2(dy, Math.hypot(dx, dz));
      // Error: wobble that shrinks as the bot settles on the target
      this.focus = Math.min(1, this.focus + dt * (0.4 + d.aggression));
      const speedFactor = 1 + Math.min(1.5, Math.hypot(target.vel.x, target.vel.z) / 6);
      const err = d.aimError * speedFactor * (1.4 - this.focus * 0.7);
      const ph = this.phase + t;
      aimYaw += err * (Math.sin(ph * 1.7) + Math.sin(ph * 3.1 + 1.3)) * 0.6;
      aimPitch += err * 0.7 * (Math.sin(ph * 2.3 + 0.7) + Math.sin(ph * 1.1)) * 0.5;
    } else if (this.wantsMove && (Math.abs(inp.wishX) + Math.abs(inp.wishZ)) > 0.1) {
      aimYaw = Math.atan2(-inp.wishX, -inp.wishZ);
    }
    const turn = d.turn * dt;
    const dy = angDiff(aimYaw, bot.yaw);
    bot.yaw += Math.max(-turn, Math.min(turn, dy * Math.min(1, dt * 12)));
    bot.pitch += Math.max(-turn, Math.min(turn, (aimPitch - bot.pitch) * Math.min(1, dt * 10)));

    // ---------------- Firing
    if (target && this.visible && t >= this.reactAt && !target.protectedNow(t)) {
      const yawErr = Math.abs(angDiff(aimYaw, bot.yaw));
      const tol = Math.atan2(0.9, Math.max(1, dist)) + d.aimError;
      const inRange = w.type === 'melee' ? dist < w.range + 0.4 : dist < band[2];
      if (t > this.hesitateUntil && Math.random() < d.hesitation * dt) this.hesitateUntil = t + 0.2 + Math.random() * 0.4;
      if (inRange && yawErr < tol && t > this.hesitateUntil) {
        if (w.charge) {
          // Bow: draw with aim, shoot once drawn enough
          inp.ads = true;
          inp.fire = ws.charge >= w.charge * (0.6 + d.aggression * 0.4);
        } else {
          inp.fire = true;
          inp.firePressed = t >= ws.nextFire;
        }
        if (!w.charge) inp.ads = w.id === 'sniper';
      }
    }
    return inp;
  }
}
