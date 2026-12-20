/* DODGE OR DIE — difficulty progression and ball launch patterns.
 *
 * Every ball flies dead straight out of its port (no angles). The wall has
 * 13 lanes 1.5 units apart and three rows:
 *   row 0 (low)  — skims the floor: jump over it or sidestep
 *   row 1 (body) — torso height: you must sidestep
 *   row 2 (high) — flies over a standing player, but hits you if you jump
 * Patterns "aim" by choosing which port to fire, then telegraph it so the
 * player can read the lane before the ball comes.
 */
(function (DOD) {
  'use strict';

  var A = DOD.ARENA;
  var COLS = A.portCols.length;
  var LOW = 0, BODY = 1, HIGH = 2;

  function Spawner(ports, balls, arena) {
    this.ports = ports;
    this.balls = balls;
    this.arena = arena;
    this.queue = [];
    this.diff = DOD.DIFFICULTIES.easy;
    this.reset(this.diff);
  }

  Spawner.prototype.reset = function (diff) {
    this.diff = diff;
    this.queue.length = 0;
    this.nextPattern = 0.35;  // first telegraph shortly after GO
    this.lockUntil = 0;
    this.lastPattern = null;
  };

  /** Smooth 0..1 progression ramp for the current run time. */
  Spawner.prototype.ramp = function (t) {
    return 1 - Math.exp(-t / this.diff.rampTime);
  };

  Spawner.prototype.params = function (t) {
    var d = this.diff, r = this.ramp(t);
    return {
      r: r,
      speed: DOD.lerp(d.speedStart, d.speedEnd, r),
      interval: DOD.lerp(d.intervalStart, d.intervalEnd, r),
      maxBalls: Math.round(DOD.lerp(d.maxBallsStart, d.maxBallsEnd, r)),
      telegraph: DOD.lerp(d.telegraphStart, d.telegraphEnd, r),
    };
  };

  Spawner.prototype.port = function (col, row) {
    return this.ports[row * COLS + DOD.clamp(col, 0, COLS - 1)];
  };

  Spawner.prototype.pickPattern = function (r, exclusiveOK) {
    var d = this.diff, weights = [], total = 0;
    for (var name in d.patterns) {
      if (!PATTERNS[name]) continue;
      var w = d.patterns[name] * (1 + (d.patternRampBoost[name] || 0) * r);
      if (!exclusiveOK && PATTERNS[name].exclusive) w = 0;
      if (name === this.lastPattern && PATTERNS[name].exclusive) w *= 0.25; // avoid repeats of big patterns
      if (w > 0) { weights.push([name, w]); total += w; }
    }
    var x = Math.random() * total;
    for (var i = 0; i < weights.length; i++) { x -= weights[i][1]; if (x <= 0) return weights[i][0]; }
    return weights.length ? weights[weights.length - 1][0] : 'aimed';
  };

  /** Time for a ball to travel from the wall to the player at `speed`. */
  function travelTime(speed) { return (A.playerZ - (A.wallZ + 1.25)) / speed; }

  /**
   * Would an exclusive pattern that arrives at `arrive` seconds from now collide
   * (in time) with balls already in flight or queued? If so it could be unfair.
   */
  Spawner.prototype.clearWindow = function (arrive) {
    var bs = this.balls.balls;
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (!b.active || b.vel.z <= 0 || b.pos.z > A.playerZ) continue;
      var ta = (A.playerZ - b.pos.z) / b.vel.z;
      if (Math.abs(ta - arrive) < 0.55) return false;
    }
    return this.queue.length === 0;
  };

  Spawner.prototype.update = function (dt, t, player) {
    var p = this.params(t);

    // Fire queued shots whose telegraph has finished
    for (var i = this.queue.length - 1; i >= 0; i--) {
      var s = this.queue[i];
      if (t >= s.fireAt) {
        this.queue.splice(i, 1);
        this.fire(s);
      }
    }

    this.nextPattern -= dt;
    if (this.nextPattern > 0 || t < this.lockUntil) return;

    var budget = p.maxBalls - this.balls.activeCount() - this.queue.length;
    if (budget <= 0) { this.nextPattern = 0.05; return; }

    var T = travelTime(p.speed);
    var exclusiveOK = this.clearWindow(p.telegraph + T) && budget >= 3;
    var name = this.pickPattern(p.r, exclusiveOK);
    var pat = PATTERNS[name];
    if (pat.size > budget && !pat.exclusive) { name = 'aimed'; pat = PATTERNS.aimed; }
    this.lastPattern = name;

    var shots = pat.build(this, p, player);
    var self = this;
    var maxDelay = 0;
    // one speed per pattern keeps walls and sweeps lined up (fair to read)
    var speed = p.speed * (1 + DOD.rand(-1, 1) * (0.03 + 0.07 * p.r));
    shots.forEach(function (sh) {
      var delay = sh.delay || 0;
      maxDelay = Math.max(maxDelay, delay);
      sh.fireAt = t + p.telegraph + delay;
      sh.speed = speed;
      sh.port.charge(p.telegraph + delay);
      self.queue.push(sh);
    });
    if (shots.length) DOD.Audio.charge();

    // Unpredictable spacing: interval jitter grows with the ramp
    var jitter = 0.12 + 0.28 * p.r;
    this.nextPattern = p.interval * (pat.weight || 1) * (1 + DOD.rand(-jitter, jitter)) + maxDelay;
    if (pat.exclusive) this.lockUntil = t + p.telegraph + maxDelay + 0.7;
  };

  /** Fires one ball dead straight out of its port, perpendicular to the wall. */
  Spawner.prototype.fire = function (s) {
    var from = s.port.muzzle;
    var target = new THREE.Vector3(from.x, from.y, A.playerZ);
    var b = this.balls.launch(from, target, s.speed);
    if (b) {
      s.port.fire();
      this.arena.onFire(s.port);
      DOD.Audio.launch(DOD.clamp(from.x / 10, -1, 1));
      // muzzle smoke
      var parts = this.balls.particles, m = from;
      parts.burst(4, function () {
        return { pos: new THREE.Vector3(m.x + DOD.rand(-0.3, 0.3), m.y + DOD.rand(-0.3, 0.3), m.z + 0.3), vel: new THREE.Vector3(DOD.rand(-1, 1), DOD.rand(0.5, 1.5), DOD.rand(1, 3)), color: '#aab2c0', size: 0.6, grow: 1.5, life: 0.6, drag: 2, opacity: 0.5 };
      });
    } else {
      s.port.reset();
    }
  };

  Spawner.prototype.stop = function () {
    this.queue.length = 0;
    this.ports.forEach(function (pt) { pt.chargeT = 0; });
  };

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  /** Index of the lane closest to world x. */
  function colAt(x) {
    var best = 0, bd = 1e9;
    for (var i = 0; i < COLS; i++) {
      var d = Math.abs(A.portCols[i] - x);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  /** Where to aim: the player's x, sometimes led by their movement, plus jitter. */
  function aimX(sp, p, pl) {
    var x = pl.x;
    if (Math.random() < sp.diff.leadChance) x += pl.vx * (travelTime(p.speed) + p.telegraph) * DOD.rand(0.35, 0.7);
    return x + DOD.rand(-1, 1) * sp.diff.aimJitter;
  }

  // ---------------------------------------------------------------------------
  // Patterns. Each returns a list of shots { port, delay }.
  // "exclusive" patterns (walls / sweeps) only fire when nothing else will
  // arrive at the same moment, so there's always a fair way out.
  // ---------------------------------------------------------------------------
  var PATTERNS = {
    // a body-height ball down the player's lane: sidestep it
    aimed: {
      size: 1,
      build: function (sp, p, pl) { return [{ port: sp.port(colAt(aimX(sp, p, pl)), BODY) }]; },
    },
    // a low ball down the player's lane: jump it or sidestep
    low: {
      size: 1,
      build: function (sp, p, pl) { return [{ port: sp.port(colAt(aimX(sp, p, pl)), LOW) }]; },
    },
    // a high ball: harmless if you stay grounded, deadly if you jump
    high: {
      size: 1, weight: 0.8,
      build: function (sp, p, pl) { return [{ port: sp.port(colAt(pl.x), HIGH) }]; },
    },
    // any row, a lane near the player — keeps you guessing
    random: {
      size: 1, weight: 0.7,
      build: function (sp, p, pl) {
        return [{ port: sp.port(colAt(pl.x) + DOD.randInt(-4, 4), DOD.randInt(0, 2)) }];
      },
    },
    // two neighbouring lanes at once: a 3-unit-wide block to get out of
    double: {
      size: 2, weight: 1.2,
      build: function (sp, p, pl) {
        var c = colAt(aimX(sp, p, pl)), d = Math.random() < 0.5 ? -1 : 1;
        if (c + d < 0 || c + d >= COLS) d = -d;
        return [{ port: sp.port(c, BODY) }, { port: sp.port(c + d, BODY) }];
      },
    },
    // a fast run of lanes heading the way you're moving — turn back through it
    chase: {
      size: 4, weight: 1.5,
      build: function (sp, p, pl) {
        var c = colAt(pl.x);
        var dir = Math.abs(pl.vx) > 1 ? Math.sign(pl.vx) : (Math.random() < 0.5 ? -1 : 1);
        if (c + dir * 3 < 0 || c + dir * 3 >= COLS) dir = -dir;
        var gap = DOD.lerp(0.16, 0.1, p.r);
        var shots = [];
        for (var i = 0; i < 4; i++) shots.push({ port: sp.port(c - dir + i * dir, BODY), delay: i * gap });
        return shots;
      },
    },
    // body balls two lanes either side and a low ball in your lane: jump, or run wide
    pincer: {
      size: 3, weight: 1.3,
      build: function (sp, p, pl) {
        var c = colAt(pl.x);
        return [{ port: sp.port(c - 2, BODY) }, { port: sp.port(c + 2, BODY) }, { port: sp.port(c, LOW) }];
      },
    },
    // every low port at once: jump!
    lowWall: {
      size: COLS, exclusive: true, weight: 1.6,
      build: function (sp, p, pl) {
        var shots = [];
        for (var c = 0; c < COLS; c++) shots.push({ port: sp.port(c, LOW) });
        return shots;
      },
    },
    // low ports fire one after another across the wall: time your jump
    sweepLow: {
      size: COLS, exclusive: true, weight: 1.8,
      build: function (sp, p, pl) {
        var dir = Math.random() < 0.5 ? 1 : -1;
        var gap = DOD.lerp(0.075, 0.05, p.r);
        var shots = [];
        for (var i = 0; i < COLS; i++) {
          var c = dir > 0 ? i : COLS - 1 - i;
          shots.push({ port: sp.port(c, LOW), delay: i * gap });
        }
        return shots;
      },
    },
    // a body-height wall with a gap within reach: find it
    gapWall: {
      size: COLS - 2, exclusive: true, weight: 1.7,
      build: function (sp, p, pl) {
        var T = travelTime(p.speed) + p.telegraph;
        var reach = DOD.PLAYER.maxSpeed * T * 0.55;
        var gx = DOD.clamp(pl.x + DOD.rand(-reach, reach), -A.halfWidth + 1.5, A.halfWidth - 1.5);
        var width = p.r < 0.5 ? 3 : 2;              // the gap narrows as the run goes on
        var start = DOD.clamp(colAt(gx) - Math.floor(width / 2), 0, COLS - width);
        var shots = [];
        for (var c = 0; c < COLS; c++) {
          if (c >= start && c < start + width) continue;
          shots.push({ port: sp.port(c, BODY) });
        }
        return shots;
      },
    },
  };
  DOD.PATTERNS = PATTERNS;
  DOD.Spawner = Spawner;
})(window.DOD);
