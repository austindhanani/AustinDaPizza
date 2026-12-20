/*
 * DASHCORE — core game logic (physics, collision, level generation, validation).
 * DOM-free so it can run in the browser and in Node (for automated tests).
 *
 * World units are "blocks": the cube is 1x1, ground is y = 0, y grows upward.
 * 1 block of travel = 1 metre of distance.
 */
(function (global) {
  'use strict';

  const C = {
    STEP: 1 / 120,          // fixed physics step (s)
    GRAVITY: 84,            // blocks / s^2
    JUMP_V: 19.6,           // initial jump velocity -> ~2.29 blocks high, ~0.47 s airtime
    MAX_FALL: 40,
    BASE_SPEED: 10.4,       // blocks / s at the start
    MAX_SPEED: 14.2,        // blocks / s at full difficulty
    RAMP_DIST: 3200,        // distance over which speed ramps up
    HB_INSET_X: 0.1,        // player hitbox is inset horizontally (forgiving)
    HB_TOP: 0.9,            // player hitbox height
    SPIKE_HB_W: 0.34,       // spikes use a small inner hitbox (like the genre standard)
    SPIKE_HB_H: 0.6,
    LAND_TOL: 0.14,         // how far below a block top you may be and still land on it
    BUFFER_TIME: 0.12,      // a press slightly before landing still jumps (once)
    COYOTE_TIME: 0.07,      // can still jump just after running off a block edge
    START_X: 0,
    FIRST_CHUNK: 22,        // empty run-up at the start of a run
    VALIDATE_MARGIN: 0.05   // validator uses slightly bigger hitboxes => guaranteed slack
  };

  C.AIR_TIME = (2 * C.JUMP_V) / C.GRAVITY;
  C.JUMP_HEIGHT = (C.JUMP_V * C.JUMP_V) / (2 * C.GRAVITY);
  // "High Jump" perk: jump height scales with v^2, so 70% higher = sqrt(1.7) x launch speed.
  C.HIGH_JUMP_MUL = Math.sqrt(1.7);

  function speedAt(x) {
    const t = Math.min(1, Math.max(0, x) / C.RAMP_DIST);
    return C.BASE_SPEED + (C.MAX_SPEED - C.BASE_SPEED) * t;
  }

  /** 0..1 difficulty for a distance. */
  function difficultyAt(x) {
    return Math.min(1, Math.max(0, x) / 3000);
  }

  function createPlayer(jumpMul) {
    return { x: C.START_X, y: 0, vy: 0, grounded: true, coyote: 0, jumpMul: jumpMul || 1 };
  }

  function clonePlayer(p) {
    return { x: p.x, y: p.y, vy: p.vy, grounded: p.grounded, coyote: p.coyote, jumpMul: p.jumpMul };
  }

  /**
   * Advance the player one fixed step.
   * obs must be sorted by x. Returns { hit, jumped, landed }.
   * The caller decides what a hit means (crash in Endless, ignored in Practice).
   */
  function step(p, obs, wantJump, margin) {
    const dt = C.STEP;
    const m = margin || 0;
    const wasGrounded = p.grounded;
    let jumped = false;

    p.x += speedAt(p.x) * dt;

    if (wantJump && (p.grounded || p.coyote > 0)) {
      p.vy = C.JUMP_V * (p.jumpMul || 1);
      p.grounded = false;
      p.coyote = 0;
      jumped = true;
    }

    const prevY = p.y;
    p.vy -= C.GRAVITY * dt;
    if (p.vy < -C.MAX_FALL) p.vy = -C.MAX_FALL;
    p.y += p.vy * dt;

    let grounded = false;
    if (p.y <= 0) { p.y = 0; p.vy = 0; grounded = true; }

    const px0 = p.x + C.HB_INSET_X - m;
    const px1 = p.x + 1 - C.HB_INSET_X + m;
    let hit = false;

    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.x > px1 + 0.01) break;          // sorted: nothing further can touch
      if (o.x + o.w < px0) continue;
      if (o.t === 'b') {
        const top = o.y + o.h;
        if (px1 > o.x && px0 < o.x + o.w && p.y < top && p.y + C.HB_TOP + m > o.y) {
          if (p.vy <= 0 && prevY >= top - C.LAND_TOL) {
            p.y = top; p.vy = 0; grounded = true;   // landed on top
          } else {
            hit = true;                              // hit the side
          }
        }
      } else {
        const cx = o.x + 0.5;
        const sx0 = cx - C.SPIKE_HB_W / 2 - m;
        const sx1 = cx + C.SPIKE_HB_W / 2 + m;
        const sy1 = o.y + C.SPIKE_HB_H + m;
        if (px1 > sx0 && px0 < sx1 && p.y - m < sy1 && p.y + C.HB_TOP > o.y) hit = true;
      }
    }

    if (grounded) {
      p.coyote = 0;
    } else if (wasGrounded && !jumped) {
      p.coyote = C.COYOTE_TIME;
    } else {
      p.coyote = Math.max(0, p.coyote - dt);
    }
    p.grounded = grounded;

    return { hit, jumped, landed: grounded && !wasGrounded };
  }

  /**
   * Exhaustive search over jump timings (every physics step) to prove a chunk
   * can be cleared. Starts grounded at startX on the floor. Returns the earliest
   * x at which the player can be standing on the floor past `endX`, or -1.
   */
  function validate(obs, startX, endX, jumpMul) {
    let states = [{ x: startX, y: 0, vy: 0, grounded: true, coyote: 0, jumpMul: jumpMul || 1 }];
    const limit = endX + 14;
    const maxTicks = ((limit - startX) / C.BASE_SPEED) / C.STEP + 10;
    let guard = 0;
    while (states.length && guard++ < maxTicks) {
      const next = new Map();
      for (let i = 0; i < states.length; i++) {
        const s = states[i];
        for (let j = 0; j < 2; j++) {
          const jump = j === 1;
          if (jump && !s.grounded) continue;   // bot never relies on coyote/buffer
          const n = clonePlayer(s);
          const r = step(n, obs, jump, C.VALIDATE_MARGIN);
          if (r.hit) continue;
          if (n.grounded && n.y === 0 && n.x >= endX) return n.x;
          const key = Math.round(n.y * 200) + '|' + Math.round(n.vy * 20) + '|' + (n.grounded ? 1 : 0);
          if (!next.has(key)) next.set(key, n);
        }
      }
      states = Array.from(next.values());
      if (states.length && states[0].x > limit) return -1;
    }
    return -1;
  }

  // ---------- Obstacle patterns ----------
  // S(x, y) = spike, B(x, y, w, h) = block. Coordinates relative to the pattern start.
  const S = (x, y) => ({ t: 's', x, y: y || 0, w: 1, h: 1 });
  const B = (x, y, w, h) => ({ t: 'b', x, y, w, h });

  // air = horizontal distance covered during one full jump at the current speed.
  const PATTERNS = [
    { id: 'spike1',     min: 0,    w: 4, make: () => [S(0)] },
    { id: 'spike2',     min: 0,    w: 3, make: () => [S(0), S(1)] },
    { id: 'block1',     min: 0,    w: 3, make: () => [B(0, 0, 1, 1)] },
    { id: 'block2',     min: 40,   w: 2, make: () => [B(0, 0, 2, 1)] },
    { id: 'blockLong',  min: 80,   w: 2, make: () => [B(0, 0, 4, 1)] },
    { id: 'blockSpike', min: 120,  w: 3, make: () => [B(0, 0, 1, 1), S(1)] },
    { id: 'spike3',     min: 180,  w: 3, make: () => [S(0), S(1), S(2)] },
    { id: 'twoHop',     min: 250,  w: 3, make: (air) => [S(0), S(Math.ceil(air) + 1)] },
    { id: 'stepUp',     min: 300,  w: 3, make: () => [B(0, 0, 2, 1), B(2, 0, 2, 2)] },
    { id: 'spikeBlock', min: 400,  w: 2, make: () => [S(0), S(1), B(2, 0, 2, 1)] },
    { id: 'platSpike',  min: 450,  w: 3, make: () => [B(0, 0, 7, 1), S(3, 1)] },
    { id: 'bridge',     min: 600,  w: 3, make: (air) => {
        const k = Math.max(3, Math.floor(air * 0.75));
        const out = [B(0, 0, 1, 1)];
        for (let i = 1; i < k; i++) out.push(S(i));
        out.push(B(k, 0, 2, 1));
        return out;
      } },
    { id: 'tripleHop',  min: 800,  w: 3, make: (air) => {
        const g = Math.ceil(air) + 1;
        return [S(0), S(g), S(g * 2)];
      } },
    { id: 'doubleDouble', min: 900, w: 3, make: (air) => {
        const g = Math.ceil(air) + 1;
        return [S(0), S(1), S(g + 1), S(g + 2)];
      } },
    { id: 'stairs3',    min: 1000, w: 2, make: () => [B(0, 0, 2, 1), B(2, 0, 2, 2), B(4, 0, 2, 3)] },
    { id: 'platSpike2', min: 1100, w: 3, make: (air) => {
        const g = Math.ceil(air) + 1;
        return [B(0, 0, 4 + g + 3, 1), S(3, 1), S(3 + g, 1)];
      } },
    { id: 'pillarHop',  min: 1300, w: 3, make: () => [B(0, 0, 1, 1), B(3, 0, 1, 2), B(6, 0, 1, 1)] },
    { id: 'stepSpike',  min: 1500, w: 3, make: () => [B(0, 0, 2, 1), B(2, 0, 3, 2), S(3, 2), S(6)] },
    { id: 'gauntlet',   min: 1800, w: 2, make: (air) => {
        const g = Math.ceil(air) + 1;
        return [S(0), S(1), S(2), S(g + 2), S(g + 3)];
      } }
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Endless generator. Every chunk (flat gap + pattern) is proven passable by
   * `validate` starting from the earliest point the previous chunk lets the
   * player be back on the floor. Failed candidates fall back to simpler ones.
   */
  function Generator(rng) {
    this.rng = rng || Math.random;
    this.reset();
  }

  Generator.prototype.reset = function () {
    this.cursor = C.FIRST_CHUNK;   // end of the last placed obstacle
    this.entryX = C.START_X;       // earliest proven "back on the floor" position
    this.lastId = '';
    this.jumpMul = this.jumpMul || 1;   // generated levels are proven for the player's actual jump
    this.stats = { chunks: 0, rejected: 0, fallback: 0 };
  };

  Generator.prototype.gapFor = function (d) {
    const t = difficultyAt(d);
    const base = 8.5 - 3.5 * t;              // 8.5 -> 5 blocks of flat floor
    const extra = this.rng() * (4 - 2 * t);  // random slack, shrinks with difficulty
    return base + extra;
  };

  Generator.prototype.pick = function (d) {
    const pool = PATTERNS.filter((p) => p.min <= d && p.id !== this.lastId);
    let total = 0;
    for (const p of pool) total += p.w * (d - p.min < 300 && p.min > 0 ? 1.6 : 1); // favour freshly unlocked
    let r = this.rng() * total;
    for (const p of pool) {
      r -= p.w * (d - p.min < 300 && p.min > 0 ? 1.6 : 1);
      if (r <= 0) return p;
    }
    return pool[pool.length - 1];
  };

  /** Appends the next chunk's obstacles to `out` (kept sorted). */
  Generator.prototype.next = function (out) {
    const d = this.cursor;
    const start = Math.ceil(this.cursor + this.gapFor(d));
    const air = speedAt(start) * C.AIR_TIME * this.jumpMul;

    let chosen = null;
    let landing = -1;
    for (let attempt = 0; attempt < 4 && !chosen; attempt++) {
      const pat = this.pick(d);
      const obs = place(pat.make(air), start);
      const end = chunkEnd(obs);
      const res = validate(obs, Math.min(this.entryX, start - 1), end, this.jumpMul);
      if (res >= 0) { chosen = { pat, obs, end }; landing = res; }
      else this.stats.rejected++;
    }
    if (!chosen) {
      // Guaranteed-safe fallback: single spike with plenty of room.
      const obs = place([S(0)], start + 3);
      const end = chunkEnd(obs);
      landing = validate(obs, Math.min(this.entryX, start - 1), end, this.jumpMul);
      if (landing < 0) landing = end + air; // cannot happen with sane constants
      chosen = { pat: PATTERNS[0], obs, end };
      this.stats.fallback++;
    }

    for (const o of chosen.obs) { o.pat = chosen.pat.id; out.push(o); }
    out.sort((a, b) => a.x - b.x);
    this.cursor = chosen.end;
    this.entryX = landing;
    this.lastId = chosen.pat.id;
    this.stats.chunks++;
    return chosen;
  };

  function place(list, x0) {
    return list.map((o) => ({ t: o.t, x: o.x + x0, y: o.y, w: o.w, h: o.h })).sort((a, b) => a.x - b.x);
  }

  function chunkEnd(obs) {
    let e = 0;
    for (const o of obs) e = Math.max(e, o.x + o.w);
    return e;
  }

  const api = { C, speedAt, difficultyAt, createPlayer, clonePlayer, step, validate, Generator, PATTERNS, mulberry32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.DCLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
