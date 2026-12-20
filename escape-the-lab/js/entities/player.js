import { rectsOverlap, clamp } from '../engine/physics.js';
import { audio } from '../engine/audio.js';

// Tuned on the forgiving side: floatier gravity, a bit more speed and jump height,
// and generous coyote/jump-buffer windows so timing mistakes are easy to recover from.
const GRAVITY = 1650;
const MOVE_SPEED = 340;
const JUMP_VELOCITY = 700;
const MAX_FALL = 1500;
const COYOTE_TIME = 0.16;
const JUMP_BUFFER = 0.18;
const FLY_SPEED = 380;
const DANCE_DURATION = 1.4;

export class Player {
  constructor(x, y) {
    this.w = 26;
    this.h = 42;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.onGround = false;
    this.gravityDir = 1; // 1 = normal (down), -1 = flipped (up)
    this.facing = 1;
    this.alive = true;
    this.spawnX = x; this.spawnY = y;
    this.spawnGravityDir = 1;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.invuln = 0;
    this.ridingPlatform = null;
    this.trail = [];
    this.speedBoostMul = 1;
    this.invincible = false;
    this.flying = false;
    this.extraJumpVel = 0;
    this.squash = 1; // visual squash/stretch
    this.lastGroundedPlatformType = null;
    this.updraft = 0;
    this.danceTimer = 0; // >0 while the silly dance emote is playing
    // Position at the start of the current frame's movement, before physics runs —
    // lets very high speed boosts still be swept-checked against triggers so they
    // can't tunnel straight through a checkpoint or the exit door.
    this.sweepStartX = x + this.w / 2;
    this.sweepStartY = y + this.h / 2;
  }

  get rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  get centerX() { return this.x + this.w / 2; }
  get centerY() { return this.y + this.h / 2; }

  setCheckpoint(x, y, gravityDir = 1) {
    this.spawnX = x; this.spawnY = y; this.spawnGravityDir = gravityDir;
  }

  respawn() {
    this.x = this.spawnX; this.y = this.spawnY;
    this.vx = 0; this.vy = 0;
    this.gravityDir = this.spawnGravityDir;
    this.alive = true;
    this.invuln = 1.6;
    this.ridingPlatform = null;
    // Teleporting to the checkpoint must not leave a stale sweep start behind —
    // otherwise the next frame's trigger check would sweep across the whole level.
    this.sweepStartX = this.centerX;
    this.sweepStartY = this.centerY;
  }

  kill() {
    if (!this.alive || this.invuln > 0 || this.invincible) return;
    this.alive = false;
    audio.death();
  }

  update(dt, input, solids, hazardKillZones) {
    if (!this.alive) return;
    this.sweepStartX = this.centerX;
    this.sweepStartY = this.centerY;
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);

    // silly dance emote — purely cosmetic, never blocks movement or physics
    if (input.consumeDanceEdge() && this.danceTimer <= 0) { this.danceTimer = DANCE_DURATION; audio.dance(); }
    if (this.danceTimer > 0) this.danceTimer = Math.max(0, this.danceTimer - dt);

    // horizontal input
    let move = 0;
    if (input.left) move -= 1;
    if (input.right) move += 1;
    if (move !== 0) this.facing = move;
    this.vx = move * MOVE_SPEED * this.speedBoostMul;

    const jumpEdge = input.consumeJumpEdge(); // always drain the edge, even while flying
    // Flying resolves vertical collisions in plain world-space (E always up, Q always
    // down) regardless of any gravity-flip zone the player happens to be standing in.
    const effGravityDir = this.flying ? 1 : this.gravityDir;

    if (this.flying) {
      this.jumpBuffer = 0;
      this.coyoteTimer = 0;
      let vDir = 0;
      if (input.up) vDir -= 1;
      if (input.down) vDir += 1;
      this.vy = vDir * FLY_SPEED;
    } else {
      // jump buffering + coyote time
      if (jumpEdge) this.jumpBuffer = JUMP_BUFFER;
      else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      this.coyoteTimer = this.onGround ? COYOTE_TIME : Math.max(0, this.coyoteTimer - dt);

      if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
        this.vy = -(JUMP_VELOCITY + this.extraJumpVel) * this.gravityDir;
        this.jumpBuffer = 0;
        this.coyoteTimer = 0;
        this.onGround = false;
        this.squash = 1.35;
        audio.jump();
      }

      // gravity + updraft assist (ventilation fans)
      const g = this.updraft > 0 ? GRAVITY * 0.15 : GRAVITY;
      this.vy += g * this.gravityDir * dt;
      this.vy = clamp(this.vy, -MAX_FALL, MAX_FALL);
    }
    this.updraft = 0;

    // ---- horizontal move + resolve ----
    this.x += this.vx * dt;
    for (const s of solids) {
      if (!s.solid) continue;
      const r = s.rect;
      if (rectsOverlap(this.rect, r)) {
        if (this.vx > 0) this.x = r.x - this.w;
        else if (this.vx < 0) this.x = r.x + r.w;
        this.vx = 0;
      }
    }

    // ---- vertical move + resolve ----
    const wasOnGround = this.onGround;
    this.onGround = false;
    let landedOn = null;
    this.y += this.vy * dt;
    for (const s of solids) {
      if (!s.solid) continue;
      const r = s.rect;
      if (rectsOverlap(this.rect, r)) {
        const movingDown = this.vy * effGravityDir > 0;
        if (movingDown) {
          if (effGravityDir === 1) this.y = r.y - this.h; else this.y = r.y + r.h;
          this.onGround = true;
          landedOn = s;
        } else {
          if (effGravityDir === 1) this.y = r.y + r.h; else this.y = r.y - this.h;
        }
        this.vy = 0;
      }
    }
    if (this.onGround && !wasOnGround) { this.squash = 0.72; audio.land(); }

    // carry player along with the platform they're standing on
    this.ridingPlatform = landedOn;
    if (landedOn && landedOn.delta) {
      this.x += landedOn.delta.dx;
      this.y += landedOn.delta.dy;
    }

    // hazard rects that instantly kill on touch (crushers, toxic floor, lockdown wall...)
    if (this.invuln <= 0 && hazardKillZones) {
      for (const hz of hazardKillZones) {
        if (rectsOverlap(this.rect, hz)) { this.kill(); break; }
      }
    }

    this.squash = clamp(this.squash + (1 - this.squash) * dt * 10, 0.6, 1.4);

    // trail particles (visual only, style depends on equipped cosmetic)
    this.trail.push({ x: this.centerX, y: this.centerY, life: 0.35 });
    for (const p of this.trail) p.life -= dt;
    this.trail = this.trail.filter((p) => p.life > 0);
  }
}
