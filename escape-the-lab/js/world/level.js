import { rectsOverlap, segmentIntersectsRect, clamp } from '../engine/physics.js';
import { audio } from '../engine/audio.js';
import { FallingPlatform } from '../entities/hazards.js';
import {
  ROOM_BUILDERS, ROOM_WIDTHS, INTRO_WIDTH, GROUND_Y, GROUND_H, buildIntro,
} from './rooms.js';

export const TOTAL_CHECKPOINTS = ROOM_BUILDERS.length;
export const PLAYER_SPAWN_Y = GROUND_Y - 42;
const DEFAULT_FALL_BOUNDS = { minY: -999999, maxY: GROUND_Y + GROUND_H + 240 };

// Overlap OR a swept check of this frame's movement path — needed so very high
// speed boosts (hundreds of px/frame) can't tunnel straight through a trigger
// that would otherwise only ever be a few dozen pixels wide.
function crossedTrigger(player, rect) {
  return rectsOverlap(player.rect, rect)
    || segmentIntersectsRect(player.sweepStartX, player.sweepStartY, player.centerX, player.centerY, rect);
}

export class Level {
  constructor() {
    this.time = 0;
    this.events = [];
    this.rooms = [];
    let x = 0;
    const intro = buildIntro(x, INTRO_WIDTH);
    intro.xStart = x; intro.xEnd = x + INTRO_WIDTH; intro.index = 0;
    this.rooms.push(intro);
    x += INTRO_WIDTH;
    ROOM_BUILDERS.forEach((build, i) => {
      const w = ROOM_WIDTHS[i];
      const room = build(x, w, i + 1);
      room.xStart = x; room.xEnd = x + w; room.index = i + 1;
      this.rooms.push(room);
      x += w;
    });
    this.worldWidth = x;
    this.finalRoom = this.rooms[this.rooms.length - 1];
    this.activatedCheckpoints = new Set([0]);
    this.currentCheckpointIndex = 0;
    this.collectedCoinIds = new Set();
    this.currentRoomIndex = 0;
    this.escaped = false;
    this.lockdownActive = false;
  }

  spawnPoint() {
    return { x: this.rooms[0].xStart + 40, y: PLAYER_SPAWN_Y, gravityDir: 1 };
  }

  checkpointSpawnPoint(index) {
    const room = this.rooms[index];
    if (!room) return this.spawnPoint();
    return { x: room.xStart + 70, y: PLAYER_SPAWN_Y, gravityDir: 1 };
  }

  roomAt(x) {
    for (const r of this.rooms) if (x >= r.xStart && x < r.xEnd) return r;
    return this.rooms[this.rooms.length - 1];
  }

  resetDynamicState() {
    for (const r of this.rooms) {
      (r.fallingPlatforms || []).forEach((f) => f.reset());
      (r.switches || []).forEach((s) => s.reset());
    }
  }

  update(dt, player, input) {
    this.time += dt;
    const t = this.time;

    const solids = [];
    const killRects = [];
    const updrafts = [];

    for (const r of this.rooms) {
      for (const p of r.platforms) { p.update(dt, t); solids.push(p); }
      for (const f of r.fallingPlatforms) { f.update(dt); solids.push(f); }
      for (const d of r.doors) solids.push(d);
      for (const k of r.killZones) { k.update(dt, t); killRects.push(k.rect); }
      for (const l of r.lasers) l.update(dt, t);
      for (const c of r.cameras) c.update(dt, t);
      for (const u of r.updrafts) { u.update(dt); updrafts.push(u); }
    }
    if (this.finalRoom.lockdownWall) {
      this.finalRoom.lockdownWall.update(dt);
      if (this.finalRoom.lockdownWall.armed) killRects.push(this.finalRoom.lockdownWall.rect);
    }

    player.update(dt, input, solids, killRects);
    for (const u of updrafts) u.apply(player, dt);

    if (player.ridingPlatform instanceof FallingPlatform) player.ridingPlatform.notifyStandingOn();

    for (const r of this.rooms) {
      for (const l of r.lasers) if (l.hits(player.rect)) player.kill();
      for (const c of r.cameras) if (c.checkAndMaybeKill(player, dt)) player.kill();
      for (const g of r.gravityGates || []) {
        // Which side of the gate's midline the player was on before vs. after this
        // frame's move — a sign change means a crossing happened, no matter how far
        // a single frame travels (a naive "inside the zone" range check can be
        // jumped clean over entirely at very high speed boosts).
        const gateMidX = g.x + g.w / 2;
        const wasLeft = player.sweepStartX < gateMidX;
        const isLeft = player.centerX < gateMidX;
        if (wasLeft !== isLeft && !player.flying) { player.gravityDir *= -1; audio.button(); }
      }
      if (r.checkpoint && !this.activatedCheckpoints.has(r.checkpoint.index)) {
        if (crossedTrigger(player, r.checkpoint.triggerRect)) {
          this.activatedCheckpoints.add(r.checkpoint.index);
          this.currentCheckpointIndex = r.checkpoint.index;
          const sp = this.checkpointSpawnPoint(r.index);
          player.setCheckpoint(sp.x, sp.y, sp.gravityDir);
          audio.checkpoint();
          this.events.push({ type: 'checkpoint', index: r.checkpoint.index, name: r.name });
          if (r.index === this.finalRoom.index && this.finalRoom.lockdownWall) {
            this.finalRoom.lockdownWall.arm();
            this.lockdownActive = true;
            this.events.push({ type: 'lockdown' });
          }
        }
      }
      for (const c of r.coins) {
        if (!this.collectedCoinIds.has(c.id) && rectsOverlap(player.rect, c.rect)) {
          this.collectedCoinIds.add(c.id);
          audio.coin();
          this.events.push({ type: 'coin', id: c.id });
        }
      }
      for (const s of r.switches) {
        if (s.checkActivate(player)) {
          this.events.push({ type: s.isFunny ? 'funny' : 'switch' });
        }
      }
      for (const d of r.doors) d.update(dt, t, r.switches);

      if (r.exitDoor && !this.escaped && crossedTrigger(player, r.exitDoor.triggerRect)) {
        if (this.activatedCheckpoints.has(this.finalRoom.checkpoint.index)) {
          this.escaped = true;
          this.events.push({ type: 'escape' });
        }
      }
    }

    const room = this.roomAt(player.x);
    if (room.index !== this.currentRoomIndex) {
      this.currentRoomIndex = room.index;
      this.events.push({ type: 'enterRoom', name: room.name, index: room.index });
    }
    const bounds = room.fallBounds || DEFAULT_FALL_BOUNDS;
    if (player.alive && (player.y > bounds.maxY || player.y < bounds.minY)) player.kill();

    return room;
  }

  drainEvents() {
    const ev = this.events;
    this.events = [];
    return ev;
  }
}
