/* Boss AI. Each boss is driven by a generator "script": attacks are written as
   sequences (telegraph -> attack -> recovery) using `yield seconds` / `yield` (1 frame). */
PF.Bosses = (function () {
  const A = PF.Art, E = PF.Ent, C = PF.CONFIG;
  const { GROUND, W } = A;
  const G = C.GRAVITY;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clampX = (x, m) => Math.max(m || 80, Math.min(W - (m || 80), x));

  // ---------- script runner ----------
  class Script {
    constructor(gen) { this.gen = gen; this.wait = 0; this.done = false; }
    step(dt) {
      if (this.done) return;
      this.wait -= dt;
      let guard = 0;
      while (this.wait <= 0 && !this.done && guard++ < 50) {
        const r = this.gen.next(dt);
        if (r.done) { this.done = true; break; }
        if (typeof r.value === 'number' && r.value > 0) this.wait += r.value;
        else { this.wait = 0; break; }
      }
    }
  }

  // ---------- helpers ----------
  const H = {
    dirTo: (b, g) => Math.sign(g.player.x - b.x) || b.facing,
    dist: (b, g) => Math.abs(g.player.x - b.x),
    face(b, g) { b.facing = H.dirTo(b, g); },
    *during(dur, fn) { let t = 0; while (t < dur) { const dt = (yield) || 0; t += dt; if (fn && fn(t, dt) === false) return; } },
    *tele(b, g, pose, dur, col) {
      b.pose = pose; b.poseT = 0; b.alertT = dur; b.alertCol = col || '#ff3b3b';
      g.sfx('telegraph');
      yield dur * (b.enraged ? 0.82 : 1);
      b.alertT = 0;
    },
    *walkTo(b, g, tx, speed, maxT) {
      tx = clampX(tx, b.w / 2 + 10);
      b.pose = 'walk';
      yield* H.during(maxT || 3, (t, dt) => { const d = tx - b.x; if (Math.abs(d) < 8) return false; b.facing = Math.sign(d); b.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt); b.walkPhase += dt * speed * 0.05; });
      b.pose = 'idle';
    },
    *approach(b, g, within, speed, maxT) {
      b.pose = 'walk';
      yield* H.during(maxT || 2, (t, dt) => { H.face(b, g); if (H.dist(b, g) < within) return false; b.x += b.facing * speed * dt; b.walkPhase += dt * speed * 0.05; });
      b.pose = 'idle';
    },
    *leap(b, g, tx, dur, contact) {
      tx = clampX(tx, b.w / 2 + 10);
      b.pose = 'jump'; b.poseT = 0;
      b.vx = (tx - b.x) / dur; b.vy = -G * dur / 2; b.onGround = false; b.y -= 1;
      b.facing = Math.sign(tx - b.x) || b.facing;
      if (contact) b.contact = contact;
      yield 0.05;
      let guard = 0;
      while (!b.onGround && guard++ < 600) yield;
      b.vx = 0; b.contact = 0;
    },
    // landing impact: melee box + optional ground waves
    slam(b, g, radius, dmg, waves, waveCol) {
      b.pose = 'slam'; b.poseT = 0;
      g.sfx('slam'); g.shake(10, 0.3);
      g.burst(b.x, GROUND - 6, '#ffffff', 16, 'smoke');
      g.meleeHit({ x: b.x - radius, y: GROUND - 70, w: radius * 2, h: 70 }, dmg, b.x);
      if (waves) for (const d of [-1, 1]) g.hazards.push(new E.Wave({ x: b.x + d * radius * 0.6, dir: d, dmg: waves.dmg, speed: waves.speed || 480, h: waves.h || 38, color: waveCol || '#ffd95a', life: waves.life || 2.5 }));
    },
    *hoverTo(b, g, tx, ty, dur, pose) {
      const sx = b.x, sy = b.y; b.pose = pose || 'fly';
      yield* H.during(dur, (t) => { const k = Math.min(1, t / dur); const e = k * k * (3 - 2 * k); b.x = sx + (tx - sx) * e; b.y = sy + (ty - sy) * e; if (Math.abs(tx - sx) > 5) b.facing = Math.sign(tx - sx); });
    },
  };

  // ---------- boss definitions (AI) ----------
  const DEFS = {};

  // 1 ─ SLEEP GUARDIAN
  DEFS.sleep_guardian = {
    w: 110, h: 185, speed: 85, kbResist: 0.3, gap: 1.15, prefDist: 280,
    attacks: [
      { n: 'clouds', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'cast', 0.75, '#b9a8ff'); g.sfx('magic');
        const n = b.enraged ? 4 : 3;
        for (let i = 0; i < n; i++) {
          g.hazards.push(new E.Proj({ kind: 'cloud', x: b.x + b.facing * 50, y: b.y - 170 + i * 30, vx: b.facing * (90 + i * 25), vy: -20, r: 30, homing: 0.55, speed: 115, life: 5.5, dmg: g.D(12), effect: 'slow', effDur: 1.8, color: '#d9d0ff' }));
          yield 0.25;
        }
        yield 0.5;
      } },
      { n: 'pillows', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.55);
        const n = b.enraged ? 4 : 3;
        for (let i = 0; i < n; i++) {
          b.pose = 'attack'; b.poseT = 0; g.sfx('throw');
          g.hazards.push(new E.Proj({ kind: 'pillow', x: b.x + b.facing * 60, y: b.y - 150, vx: b.facing * (280 + i * 80), vy: -540, grav: 1300, r: 20, bounces: 4, life: 5, dmg: g.D(16), color: '#c9d6ff', spin: 7 }));
          yield 0.3; b.pose = 'windup';
        }
        yield 0.35;
      } },
      { n: 'yawnSlam', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.5);
        const tx = clampX(g.player.x, 80); g.mark(tx, 180, 0.85, '#b9a8ff');
        yield* H.leap(b, g, tx, 0.85, g.D(18));
        H.slam(b, g, 95, g.D(22), { dmg: g.D(14), speed: 400, h: 32, life: 1.3 }, '#b9a8ff');
        yield 0.7;
      } },
    ],
  };

  // 2 ─ COMFORT KING
  DEFS.comfort_king = {
    w: 130, h: 170, speed: 75, kbResist: 0.4, gap: 1.05, prefDist: 300,
    attacks: [
      { n: 'fluff', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.6, '#ff8fc4');
        b.pose = 'attack'; b.poseT = 0; g.sfx('throw');
        const n = b.enraged ? 7 : 5;
        const ox = b.x + b.facing * 50, oy = b.y - 130;
        const base = Math.atan2(g.player.y - 50 - oy, g.player.x - ox);
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.17;
          g.hazards.push(new E.Proj({ kind: 'fluff', x: ox, y: oy, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, grav: 260, r: 15, life: 4, dmg: g.D(13), color: '#ffc4dd' }));
        }
        yield 0.7;
      } },
      { n: 'softZones', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.75, '#ff8fc4'); g.sfx('magic');
        const xs = [g.player.x, g.player.x + rand(220, 380), g.player.x - rand(220, 380)];
        if (b.enraged) xs.push(rand(100, W - 100));
        xs.forEach((x) => g.hazards.push(new E.Zone({ kind: 'soft', x: clampX(x, 90), w: 170, warn: 0.6, life: 6.5, dmg: 0 })));
        yield 0.6;
      } },
      { n: 'roll', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.7, '#ff8fc4');
        b.rolling = true; b.contact = g.D(20); g.sfx('roar');
        let dir = b.facing, bounced = 0;
        yield* H.during(3.2, (t, dt) => {
          b.x += dir * 680 * dt; b.rollAngle = (b.rollAngle || 0) + dir * 680 * dt / 70;
          if (b.x < b.w / 2 + 6 || b.x > W - b.w / 2 - 6) {
            g.shake(8, 0.2); g.sfx('slam'); g.burst(b.x, GROUND - 60, '#ffc4dd', 14, 'feather');
            if (bounced >= (b.enraged ? 2 : 1)) return false;
            dir = -dir; bounced++; b.x = clampX(b.x, b.w / 2 + 7);
          }
        });
        b.rolling = false; b.contact = 0; b.pose = 'stun'; b.poseT = 0;
        yield 0.8;
      } },
      { n: 'bellyBounce', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.45);
        const tx = clampX(g.player.x, 90); g.mark(tx, 200, 0.8, '#ff8fc4');
        yield* H.leap(b, g, tx, 0.8, g.D(18));
        H.slam(b, g, 100, g.D(20), { dmg: g.D(12), speed: 380, h: 30, life: 1.4 }, '#ffb6d5');
        g.hazards.push(new E.Zone({ kind: 'soft', x: b.x, w: 220, warn: 0.1, life: 4, dmg: 0 }));
        yield 0.6;
      } },
    ],
  };

  // 3 ─ IRON GOLEM
  DEFS.iron_golem = {
    w: 140, h: 195, speed: 60, kbResist: 0.8, gap: 1.2, prefDist: 230,
    onDamage(b, g, dmg, opts) {
      if (b.exposedT > 0) { if (Math.random() < 0.3) g.text(b.x, b.y - b.h - 20, 'CORE HIT!', '#ffcf5a', 20); return dmg * 1.5; }
      if (opts.swing && Math.random() < 0.25) { g.text(b.x, b.y - b.h - 20, 'ARMOR', '#c7ccd3', 18); g.sfx('block'); }
      return dmg * 0.75;
    },
    attacks: [
      { n: 'groundSlam', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.85, '#ff7b2a');
        H.slam(b, g, 110, g.D(26), { dmg: g.D(24), speed: 520, h: 44 }, '#ff9a3c');
        if (b.enraged) { yield 0.45; H.slam(b, g, 110, g.D(26), { dmg: g.D(24), speed: 600, h: 44 }, '#ff9a3c'); }
        b.exposedT = 2.6; g.text(b.x, b.y - b.h - 30, 'CORE EXPOSED!', '#ffcf5a', 22);
        b.pose = 'stun'; yield 1.2;
      } },
      { n: 'rockfall', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'slam', 0.6, '#ff7b2a'); g.sfx('slam'); g.shake(8, 0.4);
        const n = b.enraged ? 7 : 5;
        const xs = [g.player.x]; for (let i = 1; i < n; i++) xs.push(rand(60, W - 60));
        xs.forEach((x, i) => g.hazards.push(new E.Strike({ kind: 'rock', x: clampX(x, 40), w: 72, warn: 0.9 + i * 0.13, active: 0.1, dmg: g.D(22), color: '#ff7b2a' })));
        yield 0.9;
      } },
      { n: 'ironPunch', w: 3, *fn(b, g) {
        yield* H.approach(b, g, 260, 120, 1.6);
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.7, '#ff7b2a');
        b.pose = 'attack'; b.poseT = 0; g.sfx('heavyHit');
        yield* H.during(0.15, (t, dt) => { b.x = clampX(b.x + b.facing * 800 * dt, b.w / 2); });
        g.meleeHit({ x: b.facing > 0 ? b.x : b.x - 240, y: b.y - 150, w: 240, h: 110 }, g.D(28), b.x);
        g.shake(6, 0.2);
        yield 0.7;
      } },
      { n: 'jumpSlam', w: 1, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.5);
        const tx = clampX(g.player.x, 90); g.mark(tx, 240, 1.0, '#ff7b2a');
        yield* H.leap(b, g, tx, 1.0, g.D(26));
        H.slam(b, g, 130, g.D(30), { dmg: g.D(18), speed: 460, h: 36 }, '#ff9a3c');
        b.exposedT = 1.6;
        yield 0.9;
      } },
    ],
  };

  // 4 ─ BRONZE GLADIATOR
  DEFS.bronze_gladiator = {
    w: 90, h: 170, speed: 160, kbResist: 0.35, gap: 0.95, prefDist: 320,
    attacks: [
      { n: 'charge', w: 3, *fn(b, g) {
        H.face(b, g); g.lineMark(GROUND - 60, b.facing, b.x, 0.8, '#ff3b3b');
        yield* H.tele(b, g, 'windup', 0.8);
        b.pose = 'charge'; b.contact = g.D(26); g.sfx('roar');
        let hitWall = false;
        yield* H.during(2.5, (t, dt) => {
          b.x += b.facing * 980 * dt;
          if (Math.random() < g.q.particles) g.burst(b.x - b.facing * 30, GROUND - 4, '#d9bb8f', 1, 'smoke');
          if (b.x < b.w / 2 + 4 || b.x > W - b.w / 2 - 4) { hitWall = true; return false; }
        });
        b.contact = 0; b.x = clampX(b.x, b.w / 2 + 5);
        if (hitWall) { g.shake(12, 0.3); g.sfx('slam'); g.text(b.x, b.y - b.h - 20, 'DIZZY!', '#ffd59a', 24); b.pose = 'stun'; b.poseT = 0; yield 1.1; }
      } },
      { n: 'sweep', w: 3, *fn(b, g) {
        yield* H.approach(b, g, 190, 260, 1.4);
        H.face(b, g); g.arcMark(b, 270, 0.55, '#ff3b3b');
        yield* H.tele(b, g, 'windup', 0.55);
        b.pose = 'attack'; b.poseT = 0; g.sfx('swing');
        g.meleeHit({ x: b.facing > 0 ? b.x - 20 : b.x - 260, y: b.y - 160, w: 280, h: 160 }, g.D(24), b.x);
        g.sweepFx(b, 260, '#ffd59a');
        if (b.enraged) { yield 0.3; b.facing *= -1; g.arcMark(b, 270, 0.3, '#ff3b3b'); yield 0.3; g.sfx('swing'); g.meleeHit({ x: b.facing > 0 ? b.x - 20 : b.x - 260, y: b.y - 160, w: 280, h: 160 }, g.D(24), b.x); g.sweepFx(b, 260, '#ffd59a'); }
        yield 0.6;
      } },
      { n: 'spear', w: 2, *fn(b, g) {
        H.face(b, g); g.lineMark(GROUND - 46, b.facing, b.x, 0.6, '#ff3b3b');
        yield* H.tele(b, g, 'point', 0.6);
        b.pose = 'attack'; g.sfx('throw');
        g.hazards.push(new E.Proj({ kind: 'spear', x: b.x + b.facing * 50, y: GROUND - 46, vx: b.facing * 950, vy: 0, r: 16, life: 3, dmg: g.D(18), color: '#f0c08a' }));
        yield 0.55;
      } },
      { n: 'leapStrike', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.4);
        const tx = clampX(g.player.x, 70); g.mark(tx, 160, 0.7, '#d9954f');
        yield* H.leap(b, g, tx, 0.7, g.D(22));
        H.slam(b, g, 85, g.D(24), { dmg: g.D(14), speed: 520, h: 30, life: 1.2 }, '#ffd59a');
        yield 0.55;
      } },
    ],
  };

  // 5 ─ SILVER KNIGHT
  DEFS.silver_knight = {
    w: 90, h: 180, speed: 130, kbResist: 0.5, gap: 0.95, prefDist: 240,
    onDamage(b, g, dmg, opts) {
      const fromFront = Math.sign(g.player.x - b.x) === b.facing;
      if (b.blocking && fromFront && !opts.ignoreBlock) {
        g.text(b.x + b.facing * 40, b.y - b.h - 10, 'BLOCKED!', '#bcd3ff', 24); g.sfx('block');
        g.burst(b.x + b.facing * 50, b.y - 100, '#ffffff', 10, 'spark');
        b.counterReq = true;
        return 0;
      }
      return dmg;
    },
    attacks: [
      { n: 'shieldBlock', w: 3, *fn(b, g) {
        H.face(b, g); b.pose = 'block'; b.blocking = true; b.counterReq = false;
        g.text(b.x, b.y - b.h - 30, 'GUARD', '#bcd3ff', 20);
        yield* H.during(b.enraged ? 2.6 : 2.1, () => { H.face(b, g); if (b.counterReq) return false; });
        b.blocking = false;
        if (b.counterReq) {
          b.counterReq = false;
          yield* H.tele(b, g, 'windup', 0.28, '#7fc8ff');
          b.pose = 'attack'; g.sfx('swing');
          yield* H.during(0.15, (t, dt) => { b.x = clampX(b.x + b.facing * 1500 * dt, b.w / 2); });
          g.meleeHit({ x: b.facing > 0 ? b.x - 20 : b.x - 200, y: b.y - 160, w: 220, h: 160 }, g.D(30), b.x);
          g.sweepFx(b, 200, '#bfe4ff');
          yield 0.5;
        }
      } },
      { n: 'lunge', w: 3, *fn(b, g) {
        H.face(b, g); g.lineMark(GROUND - 90, b.facing, b.x, 0.5, '#ff3b3b');
        yield* H.tele(b, g, 'windup', 0.5, '#7fc8ff');
        b.pose = 'attack'; g.sfx('swing'); b.contact = g.D(24);
        yield* H.during(0.24, (t, dt) => { b.x = clampX(b.x + b.facing * 1500 * dt, b.w / 2); });
        g.meleeHit({ x: b.facing > 0 ? b.x : b.x - 130, y: b.y - 140, w: 130, h: 80 }, g.D(24), b.x);
        b.contact = 0; yield 0.55;
      } },
      { n: 'swordWave', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.45, '#7fc8ff');
        const waves = b.enraged ? 2 : 1;
        for (let i = 0; i < waves; i++) {
          b.pose = 'attack'; b.poseT = 0; g.sfx('swing');
          g.hazards.push(new E.Proj({ kind: 'crescent', x: b.x + b.facing * 60, y: GROUND - 34, vx: b.facing * 620, r: 34, life: 3, dmg: g.D(20), color: '#bfe4ff' }));
          yield 0.5; b.pose = 'windup';
        }
        yield 0.3;
      } },
      { n: 'shieldBash', w: 2, *fn(b, g) {
        yield* H.approach(b, g, 170, 220, 1.4);
        H.face(b, g); yield* H.tele(b, g, 'block', 0.4, '#7fc8ff');
        g.sfx('heavyHit'); b.contact = g.D(18);
        yield* H.during(0.18, (t, dt) => { b.x = clampX(b.x + b.facing * 900 * dt, b.w / 2); });
        g.meleeHit({ x: b.facing > 0 ? b.x : b.x - 110, y: b.y - 170, w: 110, h: 170 }, g.D(18), b.x);
        b.contact = 0; yield 0.5;
      } },
    ],
  };

  // 6 ─ PILLOW KING
  DEFS.pillow_king = {
    w: 100, h: 185, speed: 110, kbResist: 0.45, gap: 1.0, prefDist: 300,
    attacks: [
      { n: 'summon', w: 2, cond: (b, g) => g.minionCount() < 3, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.8, '#f2c230'); g.sfx('magic');
        g.text(b.x, b.y - b.h - 30, 'GUARDS!', '#ffe066', 26);
        const n = Math.min(b.enraged ? 3 : 2, 4 - g.minionCount());
        for (let i = 0; i < n; i++) {
          const x = i % 2 ? 60 : W - 60;
          g.enemyList.push(new E.Minion({ kind: 'soldier', x, y: GROUND - 300, hp: Math.round(b.maxHp * 0.04), dmg: g.D(12), speed: 150 + i * 20 }));
          g.burst(x, GROUND - 60, '#ffe066', 12, 'star');
        }
        yield 0.5;
      } },
      { n: 'goldenWaves', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.6, '#f2c230');
        const reps = b.enraged ? 3 : 2;
        for (let i = 0; i < reps; i++) {
          b.pose = 'slam'; b.poseT = 0; g.sfx('shockwave'); g.shake(7, 0.2);
          for (const d of [-1, 1]) g.hazards.push(new E.Wave({ x: b.x + d * 50, dir: d, dmg: g.D(22), speed: 560, h: 46, color: '#ffd95a' }));
          yield 0.6; b.pose = 'windup';
        }
        yield 0.3;
      } },
      { n: 'crown', w: 2, *fn(b, g) {
        H.face(b, g); g.lineMark(GROUND - 70, b.facing, b.x, 0.45, '#ff3b3b');
        yield* H.tele(b, g, 'windup', 0.45, '#f2c230');
        b.pose = 'attack'; g.sfx('throw');
        const pr = new E.Proj({ kind: 'crown', x: b.x + b.facing * 40, y: GROUND - 70, vx: b.facing * 980, r: 24, life: 2, dmg: g.D(18), spin: 14, hitOnce: true });
        const dir = b.facing; const base = pr.update.bind(pr);
        pr.update = function (dt, gg) { this.vx -= dir * 1150 * dt; base(dt, gg); };
        g.hazards.push(pr);
        yield 1.0;
      } },
      { n: 'royalLeap', w: 1, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.4);
        const tx = clampX(g.player.x, 80); g.mark(tx, 180, 0.8, '#f2c230');
        yield* H.leap(b, g, tx, 0.8, g.D(20));
        H.slam(b, g, 100, g.D(24), { dmg: g.D(16), speed: 520, h: 40 }, '#ffd95a');
        yield 0.6;
      } },
    ],
  };

  // 7 ─ MONEY LORD
  DEFS.money_lord = {
    w: 110, h: 180, speed: 120, kbResist: 0.4, gap: 0.95, prefDist: 320,
    attacks: [
      { n: 'coinSpray', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.5, '#ffe066');
        b.pose = 'attack'; g.sfx('coin');
        const n = b.enraged ? 11 : 8;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + b.facing * (0.2 + 1.05 * i / (n - 1));
          const sp = rand(420, 620);
          g.hazards.push(new E.Proj({ kind: 'coin', x: b.x + b.facing * 40, y: b.y - 130, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, grav: 1100, r: 12, bounces: 2, life: 4, dmg: g.D(12), color: '#ffe066' }));
        }
        yield 0.8;
      } },
      { n: 'bills', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'cast', 0.55, '#4fd17a');
        const n = b.enraged ? 7 : 5;
        for (let i = 0; i < n; i++) {
          g.sfx('throw');
          g.hazards.push(new E.Proj({ kind: 'bill', x: b.x + b.facing * 40, y: b.y - 150 + rand(-30, 30), vx: b.facing * 260, vy: 0, r: 14, homing: 0.45, speed: 260, life: 5, dmg: g.D(14), color: '#7fd08a' }));
          yield 0.22;
        }
        yield 0.5;
      } },
      { n: 'goldRain', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.7, '#ffe066');
        g.text(b.x, b.y - b.h - 30, 'MAKE IT RAIN!', '#ffe066', 28);
        const n = b.enraged ? 8 : 6;
        for (let i = 0; i < n; i++) {
          const x = i % 3 === 0 ? g.player.x : rand(60, W - 60);
          g.hazards.push(new E.Strike({ kind: 'goldbar', x: clampX(x, 40), w: 66, warn: 0.8, active: 0.1, dmg: g.D(24), color: '#ffe066' }));
          yield 0.16;
        }
        yield 0.8;
      } },
      { n: 'chest', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'point', 0.4, '#ffe066');
        g.sfx('coin');
        g.hazards.push(new E.Chest({ x: clampX(g.player.x, 80), fuse: 1.35, radius: 150, dmg: g.D(22) }));
        yield 1.0;
      } },
    ],
  };

  // 8 ─ EMERALD GUARDIAN
  DEFS.emerald_guardian = {
    w: 120, h: 195, speed: 80, kbResist: 0.6, gap: 1.0, prefDist: 300,
    onDamage(b, g, dmg) {
      if (b.shieldHp > 0) {
        b.shieldHp -= dmg; g.sfx('block'); g.burst(b.x + (g.player.x > b.x ? 70 : -70), b.y - 100, '#3dffa0', 8, 'shard');
        if (b.shieldHp <= 0) { b.shieldHp = 0; b.shieldBroken = true; g.text(b.x, b.y - b.h - 30, 'SHIELD SHATTERED!', '#8affc8', 26); g.sfx('explosion'); g.burst(b.x, b.y - 100, '#3dffa0', 30, 'shard'); }
        else g.text(b.x, b.y - b.h - 10, 'SHIELD', '#8affc8', 18);
        return 0;
      }
      return dmg;
    },
    attacks: [
      { n: 'spikeRow', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'slam', 0.6, '#3dffa0'); g.sfx('slam');
        for (let i = 0; i < 9; i++) {
          const x = b.x + b.facing * (95 + i * 82);
          if (x < 20 || x > W - 20) break;
          g.hazards.push(new E.Strike({ kind: 'spike', x, w: 74, h: 135, warn: 0.42 + i * 0.09, active: 0.6, dmg: g.D(22), color: '#3dffa0' }));
        }
        yield 1.1;
      } },
      { n: 'targetSpikes', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.45, '#3dffa0');
        const n = b.enraged ? 4 : 3;
        for (let i = 0; i < n; i++) { g.hazards.push(new E.Strike({ kind: 'spike', x: clampX(g.player.x, 40), w: 90, h: 160, warn: 0.65, active: 0.55, dmg: g.D(24), color: '#3dffa0' })); yield 0.5; }
        yield 0.4;
      } },
      { n: 'crystalShield', w: 2, cond: (b) => !b.shieldHp, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.5, '#3dffa0'); g.sfx('shield');
        b.shieldHp = Math.round(b.maxHp * 0.09); b.shieldMax = b.shieldHp; b.shieldBroken = false;
        g.text(b.x, b.y - b.h - 30, 'EMERALD BARRIER — BREAK IT!', '#8affc8', 22);
        let volley = 0.6;
        yield* H.during(7, (t, dt) => {
          if (b.shieldBroken) return false;
          volley -= dt;
          if (volley <= 0) {
            volley = b.enraged ? 1.0 : 1.3; H.face(b, g); g.sfx('throw');
            const ox = b.x + b.facing * 60, oy = b.y - 130, base = Math.atan2(g.player.y - 45 - oy, g.player.x - ox);
            for (let i = -1; i <= 1; i++) g.hazards.push(new E.Proj({ kind: 'shard', x: ox, y: oy, vx: Math.cos(base + i * 0.16) * 560, vy: Math.sin(base + i * 0.16) * 560, r: 11, life: 3, dmg: g.D(14), color: '#3dffa0' }));
          }
        });
        if (b.shieldBroken) { b.pose = 'stun'; b.poseT = 0; yield 2.0; }
        b.shieldHp = 0;
      } },
      { n: 'shardVolley', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'point', 0.5, '#3dffa0');
        const n = b.enraged ? 5 : 3; g.sfx('throw');
        const ox = b.x + b.facing * 60, oy = b.y - 130, base = Math.atan2(g.player.y - 45 - oy, g.player.x - ox);
        for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.14; g.hazards.push(new E.Proj({ kind: 'shard', x: ox, y: oy, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650, r: 12, life: 3, dmg: g.D(16), color: '#3dffa0' })); }
        yield 0.6;
      } },
    ],
  };

  // 9 ─ DIAMOND DRAGON (flies)
  const HOVER_Y = 440;
  DEFS.diamond_dragon = {
    w: 210, h: 120, speed: 200, kbResist: 0.5, gap: 0.9, flying: true, prefDist: 380,
    idle: function* (b, g, dur) {
      const tx = clampX(g.player.x + (b.x < g.player.x ? -1 : 1) * 340, 150);
      b.pose = 'fly';
      const sx = b.x, sy = b.y;
      yield* H.during(dur, (t) => { const k = Math.min(1, t / dur); b.x = sx + (tx - sx) * k; b.y = sy + (HOVER_Y + Math.sin(g.t * 2.2) * 18 - sy) * Math.min(1, k * 2); H.face(b, g); });
    },
    attacks: [
      { n: 'beam', w: 3, *fn(b, g) {
        const side = g.player.x > W / 2 ? 170 : W - 170;
        yield* H.hoverTo(b, g, side, 330, 0.7);
        H.face(b, g);
        const reps = b.enraged ? 2 : 1;
        for (let i = 0; i < reps; i++) {
          b.pose = 'cast'; b.alertT = 1.0; b.alertCol = '#bff3ff'; g.sfx('magic');
          const beam = new E.Beam({ warn: 1.0, lock: 0.3, active: 0.55, width: 52, dmg: g.D(30), origin: () => ({ x: b.x + b.facing * 152, y: b.y - 116 }) });
          beam.angle = Math.atan2(g.player.y - 45 - (b.y - 116), g.player.x - (b.x + b.facing * 152));
          g.hazards.push(beam);
          yield 1.6; b.alertT = 0;
        }
        b.pose = 'fly';
      } },
      { n: 'dive', w: 3, *fn(b, g) {
        yield* H.hoverTo(b, g, b.x, 170, 0.5);
        const tx = clampX(g.player.x, 120);
        g.mark(tx, 260, 0.75, '#bff3ff'); b.alertT = 0.75; g.sfx('roar');
        yield 0.75 * (b.enraged ? 0.8 : 1);
        b.pose = 'dive'; b.contact = g.D(32);
        const sx = b.x, sy = b.y; b.facing = Math.sign(tx - sx) || b.facing;
        yield* H.during(0.38, (t) => { const k = Math.min(1, t / 0.38); b.x = sx + (tx - sx) * k; b.y = sy + (GROUND - sy) * k * k; });
        b.contact = 0; b.y = GROUND; g.shake(14, 0.35); g.sfx('slam');
        g.meleeHit({ x: b.x - 140, y: GROUND - 90, w: 280, h: 90 }, g.D(30), b.x);
        g.burst(b.x, GROUND - 10, '#e9fdff', 24, 'shard');
        b.pose = 'stun'; b.poseT = 0; g.text(b.x, GROUND - 160, 'GROUNDED!', '#bff3ff', 22);
        yield 1.4;
        yield* H.hoverTo(b, g, b.x, HOVER_Y, 0.6);
      } },
      { n: 'diamondRain', w: 2, *fn(b, g) {
        b.pose = 'cast'; b.alertT = 0.6; g.sfx('roar'); yield 0.6;
        const n = b.enraged ? 11 : 8;
        for (let i = 0; i < n; i++) {
          const x = i % 3 === 0 ? g.player.x : rand(50, W - 50);
          g.hazards.push(new E.Strike({ kind: 'diamond', x: clampX(x, 30), w: 52, warn: 0.7, active: 0.1, dmg: g.D(20), color: '#bff3ff' }));
          yield 0.13;
        }
        b.pose = 'fly'; yield 0.6;
      } },
      { n: 'swoop', w: 2, *fn(b, g) {
        const fromLeft = g.player.x > W / 2;
        const sx = fromLeft ? -140 : W + 140, ex = fromLeft ? W + 140 : -140;
        yield* H.hoverTo(b, g, fromLeft ? 120 : W - 120, 200, 0.5);
        b.x = sx; b.y = GROUND - 20; b.facing = fromLeft ? 1 : -1; b.hidden = true;
        g.bandMark(GROUND - 150, GROUND, 1.0, '#ff3b3b'); g.text(W / 2, 250, 'GET HIGH!', '#bff3ff', 26); g.sfx('roar');
        yield 1.0;
        b.hidden = false; b.pose = 'dive'; b.contact = g.D(26);
        yield* H.during(1.4, (t) => { b.x = sx + (ex - sx) * Math.min(1, t / 1.4); });
        b.contact = 0;
        b.x = fromLeft ? W - 160 : 160; b.y = -120;
        yield* H.hoverTo(b, g, b.x, HOVER_Y, 0.7);
      } },
    ],
  };

  // 10 ─ LAVA BEAST
  DEFS.lava_beast = {
    w: 190, h: 150, speed: 120, kbResist: 0.55, gap: 0.95, prefDist: 300,
    attacks: [
      { n: 'lavaPools', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.6, '#ff5a1f');
        const targets = [g.player.x, g.player.x + rand(160, 260), g.player.x - rand(160, 260)];
        if (b.enraged) targets.push(rand(100, W - 100));
        b.pose = 'attack'; g.sfx('lava');
        targets.forEach((tx) => {
          tx = clampX(tx, 80);
          const ox = b.x + b.facing * 130, oy = b.y - 100, T = 0.85;
          g.hazards.push(new E.Proj({ kind: 'lavaGlob', x: ox, y: oy, vx: (tx - ox) / T, vy: (GROUND - oy) / T - 1100 * T / 2, grav: 1100, r: 16, life: 3, dmg: g.D(16), color: '#ff7b2a', trail: '#ff9a3c',
            onGround: (gg, pr) => { gg.hazards.push(new E.Zone({ kind: 'lava', x: pr.x, w: 170, h: 30, warn: 0, life: 5, tick: 0.3, dmg: g.D(9) })); gg.sfx('lava'); } }));
        });
        yield 0.9;
      } },
      { n: 'eruption', w: 2, cond: (b) => (b.eruptCd || 0) <= 0, *fn(b, g) {
        b.eruptCd = 3;
        yield* H.tele(b, g, 'cast', 0.6, '#ff5a1f'); g.sfx('roar'); g.shake(10, 1.2);
        g.text(W / 2, 220, 'THE FLOOR IS LAVA! GET ON A PLATFORM!', '#ffb03a', 30);
        g.hazards.push(new E.Zone({ kind: 'floorLava', x: W / 2, w: W + 40, h: 44, warn: 1.8, life: 2.6, tick: 0.25, dmg: g.D(12) }));
        yield 1.8; b.pose = 'cast'; g.sfx('explosion');
        yield 2.6;
      } },
      { n: 'geysers', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'slam', 0.5, '#ff5a1f');
        const n = b.enraged ? 6 : 4;
        for (let i = 0; i < n; i++) {
          const x = i === 0 ? g.player.x : rand(60, W - 60);
          g.hazards.push(new E.Strike({ kind: 'geyser', x: clampX(x, 40), w: 84, h: 220, warn: 0.85, active: 0.6, dmg: g.D(24), color: '#ff5a1f' }));
          yield 0.18;
        }
        yield 0.7;
      } },
      { n: 'lunge', w: 2, *fn(b, g) {
        H.face(b, g); g.lineMark(GROUND - 60, b.facing, b.x, 0.6, '#ff3b3b');
        yield* H.tele(b, g, 'windup', 0.6, '#ff5a1f');
        b.pose = 'charge'; b.contact = g.D(26); g.sfx('roar');
        yield* H.during(0.6, (t, dt) => { b.x = clampX(b.x + b.facing * 820 * dt, b.w / 2); if (Math.random() < 0.5) g.hazards.length < 60 && Math.random() < 0.15 && g.hazards.push(new E.Zone({ kind: 'lava', x: b.x - b.facing * 60, w: 70, h: 22, warn: 0, life: 2, tick: 0.3, dmg: g.D(7) })); });
        b.pose = 'attack'; g.meleeHit({ x: b.facing > 0 ? b.x + 40 : b.x - 160, y: b.y - 130, w: 120, h: 110 }, g.D(26), b.x);
        b.contact = 0; yield 0.6;
      } },
    ],
  };

  // 11 ─ FROST EMPEROR
  DEFS.frost_emperor = {
    w: 100, h: 200, speed: 100, kbResist: 0.45, gap: 0.95, prefDist: 330,
    attacks: [
      { n: 'snowballs', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.5, '#9ff0ff');
        const n = b.enraged ? 4 : 3;
        for (let i = 0; i < n; i++) {
          b.pose = 'attack'; b.poseT = 0; g.sfx('throw');
          const ox = b.x + b.facing * 50, oy = b.y - 150, T = 0.8 + i * 0.12;
          const tx = g.player.x + (i - 1) * 90;
          g.hazards.push(new E.Proj({ kind: 'snowball', x: ox, y: oy, vx: (tx - ox) / T, vy: (GROUND - 20 - oy) / T - 1100 * T / 2, grav: 1100, r: 16, roll: true, life: 4, dmg: g.D(16), color: '#ffffff' }));
          yield 0.28; b.pose = 'windup';
        }
        yield 0.4;
      } },
      { n: 'icyFloor', w: 2, cond: (b, g) => g.icyT <= 0, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.6, '#9ff0ff'); g.sfx('freeze');
        g.icyT = b.enraged ? 8 : 6;
        g.text(W / 2, 220, 'FROZEN FLOOR — SLIPPERY!', '#dff7ff', 28);
        for (let i = 0; i < 4; i++) { g.hazards.push(new E.Strike({ kind: 'icicle', x: rand(60, W - 60), w: 46, warn: 0.9 + i * 0.25, active: 0.1, dmg: g.D(18), color: '#9ff0ff' })); }
        yield 0.8;
      } },
      { n: 'freezeNova', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.95, '#9ff0ff');
        g.circleMark(b.x, b.y - 60, 330, 0.01, '#9ff0ff');
        g.sfx('freeze'); g.shake(6, 0.3);
        g.hazards.push(new E.Ring({ x: b.x, y: b.y - 60, r: 30, speed: 540, maxR: 330, thick: 20, dmg: g.D(20), effect: 'freeze', effDur: 1.2, color: '#9ff0ff' }));
        yield 0.9;
      } },
      { n: 'icicleRain', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.55, '#9ff0ff');
        const n = b.enraged ? 9 : 7;
        for (let i = 0; i < n; i++) { const x = i % 3 === 0 ? g.player.x : rand(40, W - 40); g.hazards.push(new E.Strike({ kind: 'icicle', x: clampX(x, 30), w: 46, warn: 0.75, active: 0.1, dmg: g.D(18), color: '#9ff0ff' })); yield 0.13; }
        yield 0.6;
      } },
    ],
  };

  // 12 ─ THUNDER GOD
  function* teleport(b, g, tx) {
    g.sfx('teleport');
    yield* H.during(0.28, (t) => { b.fade = 1 - t / 0.28; });
    b.fade = 0; b.untargetable = true;
    g.burst(b.x, b.y - 90, '#ffe23d', 16, 'spark');
    b.x = clampX(tx, 70);
    yield 0.15;
    g.hazards.push(new E.Strike({ kind: 'lightning', x: b.x, w: 50, warn: 0.01, active: 0.15, dmg: 0, color: '#ffe23d' }));
    b.untargetable = false;
    yield* H.during(0.2, (t) => { b.fade = t / 0.2; });
    b.fade = 1; H.face(b, g);
  }
  DEFS.thunder_god = {
    w: 100, h: 190, speed: 150, kbResist: 0.45, gap: 0.85, prefDist: 320,
    attacks: [
      { n: 'teleport', w: 2, *fn(b, g) {
        const tx = g.player.x > W / 2 ? rand(80, 380) : rand(W - 380, W - 80);
        yield* teleport(b, g, tx);
        yield 0.3;
      } },
      { n: 'markedLightning', w: 3, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.6, '#ffe23d');
        const n = b.enraged ? 7 : 5;
        for (let i = 0; i < n; i++) {
          const x = i % 2 === 0 ? g.player.x : rand(60, W - 60);
          g.hazards.push(new E.Strike({ kind: 'lightning', x: clampX(x, 40), w: 74, warn: 1.0, active: 0.28, dmg: g.D(28), color: '#ffe23d' }));
          yield 0.2;
        }
        yield 0.9;
      } },
      { n: 'ballLightning', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.5, '#ffe23d');
        b.pose = 'attack'; g.sfx('zap');
        g.hazards.push(new E.Proj({ kind: 'ball', x: b.x + b.facing * 60, y: GROUND - 42, vx: b.facing * 520, r: 24, wallBounce: 2, life: 6, dmg: g.D(20), color: '#ffe23d' }));
        if (b.enraged) g.hazards.push(new E.Proj({ kind: 'ball', x: b.x + b.facing * 60, y: GROUND - 230, vx: b.facing * 420, r: 22, wallBounce: 2, life: 6, dmg: g.D(20), color: '#ffe23d' }));
        yield 0.8;
      } },
      { n: 'thunderClap', w: 2, *fn(b, g) {
        yield* teleport(b, g, g.player.x + (g.player.facing > 0 ? -150 : 150));
        g.circleMark(b.x, b.y - 80, 180, 0.6, '#ffe23d');
        yield* H.tele(b, g, 'windup', 0.6, '#ffe23d');
        b.pose = 'slam'; g.sfx('zap'); g.flash('#fff7c0', 0.2); g.shake(10, 0.3);
        g.hazards.push(new E.Ring({ x: b.x, y: b.y - 80, r: 40, speed: 900, maxR: 180, thick: 26, dmg: g.D(26), color: '#ffe23d' }));
        if (Math.hypot(g.player.x - b.x, g.player.y - 45 - (b.y - 80)) < 180) g.hurtPlayer(g.D(26), b.x);
        yield 0.7;
      } },
    ],
  };

  // 13 ─ SUPREME PILLOW KING
  DEFS.supreme_pillow_king = {
    w: 120, h: 215, speed: 110, kbResist: 0.6, gap: 0.85, prefDist: 320,
    attacks: [
      { n: 'celestialShockwave', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'cast', 0.7, '#c9a8ff');
        const reps = b.enraged ? 3 : 2;
        for (let i = 0; i < reps; i++) {
          b.pose = 'slam'; b.poseT = 0; g.sfx('shockwave'); g.shake(9, 0.3); g.flash('#e9dcff', 0.1);
          for (const d of [-1, 1]) g.hazards.push(new E.Wave({ x: b.x + d * 60, dir: d, dmg: g.D(24), speed: 600, h: 52, color: '#c9a8ff' }));
          if (i === 0) for (let k = 0; k < 8; k++) { const a = -Math.PI * (0.08 + 0.84 * k / 7); g.hazards.push(new E.Proj({ kind: 'star', x: b.x, y: b.y - 170, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, grav: 300, r: 13, life: 4, dmg: g.D(16), spin: 6, color: '#ffd84a' })); }
          yield 0.55; b.pose = 'cast';
        }
        yield 0.3;
      } },
      { n: 'gravityWell', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.6, '#c9a8ff'); g.sfx('magic');
        g.text(W / 2, 200, 'GRAVITY WELL — RUN!', '#e9dcff', 26);
        const wx = clampX(g.player.x + (g.player.x < W / 2 ? 260 : -260), 200);
        g.hazards.push(new E.GravityWell({ x: wx, y: GROUND - 120, life: 4.5, pull: b.enraged ? 300 : 260, r: 40, dmg: g.D(30) }));
        for (let i = 0; i < 3; i++) {
          yield 1.1; H.face(b, g); b.pose = 'attack'; g.sfx('throw');
          g.hazards.push(new E.Proj({ kind: 'star', x: b.x, y: b.y - 150, vx: (g.player.x - b.x) * 0.9, vy: -350, grav: 600, r: 13, life: 4, dmg: g.D(16), spin: 6, color: '#ffd84a' }));
          b.pose = 'cast';
        }
        yield 0.8;
      } },
      { n: 'antiGravity', w: 2, cond: (b, g) => g.antiGravT <= 0, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.6, '#c9a8ff'); g.sfx('magic');
        g.antiGravT = 5.5; g.text(W / 2, 200, 'ANTI-GRAVITY!', '#e9dcff', 30);
        const n = b.enraged ? 10 : 8;
        for (let i = 0; i < n; i++) { const x = i % 2 ? g.player.x : rand(50, W - 50); g.hazards.push(new E.Strike({ kind: 'star', x: clampX(x, 30), w: 56, warn: 0.8, active: 0.1, dmg: g.D(22), color: '#ffd84a' })); yield 0.35; }
        yield 0.6;
      } },
      { n: 'heavenSmash', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'point', 0.45, '#ffd84a');
        const n = b.enraged ? 3 : 2;
        for (let i = 0; i < n; i++) { g.hazards.push(new E.Strike({ kind: 'pillow', x: clampX(g.player.x, 90), w: 170, warn: 0.8, active: 0.1, dmg: g.D(34), color: '#ffd84a' })); yield 0.7; }
        yield 0.5;
      } },
    ],
  };

  // 14 ─ SHADOW CHAMPION — fights like the player
  function* shadowCombo(b, g, hits, effect) {
    b.pose = 'run';
    yield* H.during(0.7, (t, dt) => { H.face(b, g); if (H.dist(b, g) < 110) return false; b.x = clampX(b.x + b.facing * 720 * dt, 40); b.walkPhase += dt * 30; });
    H.face(b, g); yield* H.tele(b, g, 'windup', 0.3, '#7b5cff');
    for (let i = 0; i < hits; i++) {
      b.swing = { t: 0, dur: 0.18 }; b.pose = 'attack'; g.sfx('swing');
      yield* H.during(0.06, (t, dt) => { b.swing.t += dt; b.x = clampX(b.x + b.facing * 300 * dt, 40); });
      g.meleeHit({ x: b.facing > 0 ? b.x - 10 : b.x - 140, y: b.y - 130, w: 150, h: 140 }, g.D(20), b.x, effect ? { effect, dur: 1.0 } : null);
      g.sweepFx(b, 120, '#7b5cff');
      yield* H.during(0.12, (t, dt) => { b.swing.t += dt; });
      b.swing = null;
    }
    b.pose = 'idle';
    yield 0.45;
  }
  DEFS.shadow_champion = {
    w: 52, h: 110, speed: 240, kbResist: 0.3, gap: 0.7, prefDist: 260,
    onDamage(b, g, dmg) {
      if (b.shieldHp > 0) { b.shieldHp -= dmg; g.sfx('block'); g.text(b.x, b.y - b.h - 10, 'SHADOW SHIELD', '#9f8bff', 18); if (b.shieldHp <= 0) { b.shieldHp = 0; g.burst(b.x, b.y - 60, '#7b5cff', 20, 'smoke'); } return 0; }
      return dmg;
    },
    attacks: [
      { n: 'mirrorCombo', w: 3, *fn(b, g) { yield* shadowCombo(b, g, 3); } },
      { n: 'clones', w: 2, cond: (b, g) => g.minionCount() === 0, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.6, '#7b5cff'); g.sfx('magic');
        g.text(W / 2, 200, 'SHADOW CLONES!', '#9f8bff', 28);
        const n = b.enraged ? 3 : 2;
        const xs = [50, W - 50, W / 2];
        for (let i = 0; i < n; i++) {
          g.enemyList.push(new E.Minion({ kind: 'clone', x: xs[i], y: GROUND, hp: 1, w: 50, h: 100, dmg: g.D(22), prep: 0.9 + i * 0.35, life: 5 }));
          g.burst(xs[i], GROUND - 50, '#7b5cff', 16, 'smoke');
        }
        yield 1.0;
      } },
      { n: 'darkOrbs', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.4, '#7b5cff');
        const n = b.enraged ? 5 : 3;
        for (let i = 0; i < n; i++) { g.sfx('throw'); b.pose = 'attack'; g.hazards.push(new E.Proj({ kind: 'dark', x: b.x + b.facing * 30, y: b.y - 80, vx: b.facing * 200, vy: -260 + i * 120, r: 16, homing: 0.9, speed: 300, life: 4.2, dmg: g.D(18), color: '#7b5cff' })); yield 0.18; }
        yield 0.5;
      } },
      { n: 'echo', w: 2, cond: (b, g) => g.playerPath.length > 90, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.4, '#7b5cff');
        g.text(g.player.x, g.player.y - 140, 'ECHO — KEEP MOVING!', '#9f8bff', 22);
        g.hazards.push(new E.Echo({ path: g.playerPath.slice(-150), delay: 0.6, dmg: g.D(18), speed: 1.2 }));
        yield 0.8;
      } },
      { n: 'mimic', w: 3, *fn(b, g) {
        const ab = g.player.pillow.ability;
        H.face(b, g);
        g.text(b.x, b.y - b.h - 34, 'SHADOW ' + ab.name.toUpperCase(), '#9f8bff', 24);
        const id = ab.id;
        if (['double_bonk', 'quick_combo', 'austins_fury', 'power_swing', 'sleepy_slam', 'freeze_strike'].includes(id)) {
          yield* shadowCombo(b, g, id === 'austins_fury' ? 5 : id === 'quick_combo' ? 3 : 2, id === 'freeze_strike' ? 'freeze' : id === 'sleepy_slam' ? 'slow' : null);
        } else if (id === 'golden_shockwave') {
          yield* H.tele(b, g, 'windup', 0.5, '#7b5cff'); g.sfx('shockwave');
          for (let i = 0; i < (b.enraged ? 2 : 1); i++) { g.hazards.push(new E.Wave({ x: b.x + b.facing * 40, dir: b.facing, dmg: g.D(22), speed: 640, h: 50, color: '#7b5cff' })); yield 0.45; }
        } else if (id === 'diamond_burst' || id === 'divine_slam') {
          yield* H.tele(b, g, 'windup', 0.35, '#7b5cff');
          const tx = clampX(g.player.x, 60); g.mark(tx, 240, 0.7, '#7b5cff');
          yield* H.leap(b, g, tx, 0.7, g.D(20));
          g.hazards.push(new E.Ring({ x: b.x, y: b.y - 40, r: 30, speed: 700, maxR: 230, thick: 22, dmg: g.D(24), color: '#7b5cff' }));
          g.sfx('explosion'); g.shake(10, 0.3); b.pose = 'slam'; yield 0.6;
        } else if (id === 'thunder_dash' || id === 'cloud_bounce') {
          H.face(b, g); g.lineMark(b.y - 50, b.facing, b.x, 0.5, '#7b5cff');
          yield* H.tele(b, g, 'windup', 0.5, '#7b5cff');
          b.pose = 'charge'; b.contact = g.D(24); g.sfx('zap');
          yield* H.during(0.6, (t, dt) => { b.x += b.facing * 1300 * dt; if (b.x < b.w / 2 || b.x > W - b.w / 2) return false; });
          b.x = clampX(b.x, b.w / 2); b.contact = 0; yield 0.4;
        } else if (id === 'iron_defense' || id === 'emerald_shield') {
          yield* H.tele(b, g, 'cast', 0.4, '#7b5cff'); g.sfx('shield');
          b.shieldHp = Math.round(b.maxHp * 0.05);
          for (let i = 0; i < 3; i++) { g.hazards.push(new E.Proj({ kind: 'dark', x: b.x, y: b.y - 90, vx: b.facing * 260, vy: -200, r: 15, homing: 0.8, speed: 300, life: 4, dmg: g.D(16), color: '#7b5cff' })); yield 0.4; }
        } else { // lava_trail / money_rain → raining dark energy
          yield* H.tele(b, g, 'cast', 0.5, '#7b5cff');
          for (let i = 0; i < 7; i++) { const x = i % 2 ? g.player.x : rand(50, W - 50); g.hazards.push(new E.Strike({ kind: 'lightning', x: clampX(x, 40), w: 60, warn: 0.85, active: 0.25, dmg: g.D(20), color: '#7b5cff' })); yield 0.18; }
          yield 0.5;
        }
      } },
      { n: 'risingSlash', w: 3, cond: (b, g) => g.player.y < GROUND - 60, *fn(b, g) {
        b.pose = 'run';
        yield* H.during(0.6, (t, dt) => { H.face(b, g); if (H.dist(b, g) < 30) return false; b.x = clampX(b.x + b.facing * 650 * dt, 40); });
        yield* H.tele(b, g, 'windup', 0.3, '#7b5cff');
        const h = Math.max(120, GROUND - g.player.y + 60);
        b.vy = -Math.sqrt(2 * G * h); b.onGround = false; b.y -= 1; b.pose = 'jump'; g.sfx('jump');
        b.swing = { t: 0, dur: 0.3 };
        b.contact = g.D(22);
        let guard = 0;
        while (!b.onGround && guard++ < 400) { const dt = (yield) || 0; if (b.swing) { b.swing.t += dt; if (b.swing.t > b.swing.dur) b.swing = null; } }
        b.contact = 0; b.swing = null;
        yield 0.4;
      } },
    ],
  };

  // ===================== THE UNKNOWN REALM =====================
  // 15 ─ SHADOW KING
  DEFS.shadow_king = {
    w: 110, h: 200, speed: 130, kbResist: 0.55, gap: 0.75, prefDist: 300,
    attacks: [
      { n: 'eclipse', w: 3, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.6, '#9f6bff'); g.sfx('roar');
        g.text(W / 2, 200, 'ECLIPSE!', '#c9a8ff', 32); g.darkT = 4.5;
        const n = b.enraged ? 8 : 6;
        for (let i = 0; i < n; i++) {
          const x = i % 2 === 0 ? g.player.x : rand(60, W - 60);
          g.hazards.push(new E.Strike({ kind: 'shadowhand', x: clampX(x, 40), w: 90, h: 170, warn: 0.75, active: 0.55, dmg: g.D(24), color: '#9f6bff' }));
          yield 0.32;
        }
        yield 0.6;
      } },
      { n: 'royalClones', w: 2, cond: (b, g) => g.minionCount() === 0, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.55, '#9f6bff'); g.sfx('magic');
        g.text(W / 2, 200, 'BOW TO THE KING!', '#c9a8ff', 28);
        const xs = [50, W - 50, W / 2];
        const n = b.enraged ? 3 : 2;
        for (let i = 0; i < n; i++) {
          g.enemyList.push(new E.Minion({ kind: 'clone', art: 'shadow_king', x: xs[i], y: GROUND, hp: 1, w: 60, h: 110, dmg: g.D(22), prep: 0.8 + i * 0.3, life: 5 }));
          g.burst(xs[i], GROUND - 50, '#9f6bff', 16, 'smoke');
        }
        yield 0.9;
      } },
      { n: 'nightWaves', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.55, '#9f6bff');
        const reps = b.enraged ? 4 : 3;
        for (let i = 0; i < reps; i++) {
          b.pose = 'slam'; b.poseT = 0; g.sfx('shockwave'); g.shake(6, 0.2);
          for (const d of [-1, 1]) g.hazards.push(new E.Wave({ x: b.x + d * 50, dir: d, dmg: g.D(22), speed: 560 + i * 60, h: 46, color: '#9f6bff' }));
          yield 0.5; b.pose = 'windup';
        }
        yield 0.3;
      } },
      { n: 'crownOrbit', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.5, '#9f6bff'); g.sfx('magic');
        const n = b.enraged ? 10 : 8;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.hazards.push(new E.Proj({ kind: 'dark', x: b.x + Math.cos(a) * 40, y: b.y - 120 + Math.sin(a) * 40, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 15, homing: 0.35, speed: 260, life: 4.5, dmg: g.D(18), color: '#9f6bff' })); }
        yield 1.0;
      } },
    ],
  };

  // 16 ─ SUPER KING
  DEFS.super_king = {
    w: 100, h: 195, speed: 220, kbResist: 0.5, gap: 0.7, prefDist: 320,
    attacks: [
      { n: 'laserEyes', w: 3, *fn(b, g) {
        H.face(b, g);
        const reps = b.enraged ? 2 : 1;
        for (let i = 0; i < reps; i++) {
          b.pose = 'cast'; b.alertT = 0.9; b.alertCol = '#ff3a3a'; g.sfx('magic');
          const beam = new E.Beam({ warn: 0.9, lock: 0.25, active: 0.5, width: 34, color: '#ff4a5a', dmg: g.D(28), origin: () => ({ x: b.x + b.facing * 22, y: b.y - 165 }) });
          beam.angle = Math.atan2(g.player.y - 45 - (b.y - 165), g.player.x - b.x);
          g.hazards.push(beam);
          yield 1.4; b.alertT = 0;
        }
        b.pose = 'idle';
      } },
      { n: 'superDash', w: 3, *fn(b, g) {
        H.face(b, g); g.lineMark(GROUND - 70, b.facing, b.x, 0.6, '#ff3b3b');
        yield* H.tele(b, g, 'windup', 0.6, '#ff4a5a');
        b.pose = 'fly'; b.contact = g.D(28); g.sfx('roar');
        yield* H.during(1.2, (t, dt) => { b.x += b.facing * 1400 * dt; if (b.x < b.w / 2 + 4 || b.x > W - b.w / 2 - 4) return false; });
        b.contact = 0; b.x = clampX(b.x, b.w / 2 + 5); g.shake(8, 0.2);
        if (b.enraged) { b.facing *= -1; g.lineMark(GROUND - 70, b.facing, b.x, 0.4, '#ff3b3b'); yield 0.45; b.contact = g.D(28); yield* H.during(1.2, (t, dt) => { b.x += b.facing * 1400 * dt; if (b.x < b.w / 2 + 4 || b.x > W - b.w / 2 - 4) return false; }); b.contact = 0; b.x = clampX(b.x, b.w / 2 + 5); }
        b.pose = 'idle'; yield 0.5;
      } },
      { n: 'skyDive', w: 2, *fn(b, g) {
        b.flying = true; b.pose = 'fly'; g.sfx('roar');
        yield* H.hoverTo(b, g, b.x, 120, 0.45, 'fly');
        const tx = clampX(g.player.x, 80); g.mark(tx, 240, 0.7, '#ff4a5a'); b.alertT = 0.7;
        yield 0.7 * (b.enraged ? 0.8 : 1);
        b.pose = 'dive'; b.contact = g.D(32); const sx = b.x, sy = b.y; b.facing = Math.sign(tx - sx) || b.facing;
        yield* H.during(0.3, (t) => { const k = Math.min(1, t / 0.3); b.x = sx + (tx - sx) * k; b.y = sy + (GROUND - sy) * k * k; });
        b.contact = 0; b.y = GROUND; b.flying = false; b.vy = 0;
        H.slam(b, g, 120, g.D(30), { dmg: g.D(20), speed: 620, h: 44 }, '#ff4a5a');
        yield 0.8;
      } },
      { n: 'heroLanding', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.4, '#ff4a5a');
        const tx = clampX(g.player.x, 80); g.mark(tx, 220, 0.9, '#ff4a5a');
        yield* H.leap(b, g, tx, 0.9, g.D(24));
        H.slam(b, g, 130, g.D(28), { dmg: g.D(22), speed: 560, h: 50 }, '#ffd84a');
        yield 0.6;
      } },
    ],
  };

  // 17 ─ TITAN OVERLORD
  DEFS.titan_overlord = {
    w: 170, h: 250, speed: 55, kbResist: 0.9, gap: 0.9, prefDist: 260,
    attacks: [
      { n: 'skyFists', w: 3, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.7, '#ffb03a'); g.sfx('roar'); g.shake(8, 0.6);
        const n = b.enraged ? 4 : 3;
        for (let i = 0; i < n; i++) { g.hazards.push(new E.Strike({ kind: 'fist', x: clampX(i === 0 ? g.player.x : rand(80, W - 80), 70), w: 140, warn: 0.95, active: 0.1, dmg: g.D(34), color: '#ffb03a' })); yield 0.45; }
        yield 0.7;
      } },
      { n: 'earthquake', w: 3, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.8, '#ffb03a');
        for (let i = 0; i < 2; i++) {
          H.slam(b, g, 140, g.D(30), { dmg: g.D(26), speed: 560 + i * 80, h: 54 }, '#ffb03a');
          g.shake(14, 0.5); yield 0.55; b.pose = 'windup';
        }
        for (let i = 0; i < (b.enraged ? 6 : 4); i++) g.hazards.push(new E.Strike({ kind: 'rock', x: rand(60, W - 60), w: 70, warn: 0.8 + i * 0.15, active: 0.1, dmg: g.D(22), color: '#ffb03a' }));
        b.pose = 'stun'; yield 1.0;
      } },
      { n: 'boulder', w: 2, *fn(b, g) {
        H.face(b, g); yield* H.tele(b, g, 'windup', 0.6, '#ffb03a');
        b.pose = 'attack'; g.sfx('throw');
        const n = b.enraged ? 2 : 1;
        for (let i = 0; i < n; i++) { const ox = b.x + b.facing * 80, oy = b.y - 220, T = 1.0 + i * 0.2, tx = g.player.x; g.hazards.push(new E.Proj({ kind: 'rock', x: ox, y: oy, vx: (tx - ox) / T, vy: (GROUND - 34 - oy) / T - 1100 * T / 2, grav: 1100, r: 34, bounces: 2, life: 5, dmg: g.D(30), color: '#8a7458' })); }
        yield 0.9;
      } },
      { n: 'titanSweep', w: 2, *fn(b, g) {
        yield* H.approach(b, g, 300, 110, 1.6);
        H.face(b, g); g.arcMark(b, 340, 0.75, '#ff3b3b');
        yield* H.tele(b, g, 'windup', 0.75, '#ffb03a');
        b.pose = 'attack'; g.sfx('heavyHit'); g.shake(10, 0.3);
        g.meleeHit({ x: b.facing > 0 ? b.x - 20 : b.x - 340, y: b.y - 220, w: 360, h: 220 }, g.D(34), b.x);
        g.sweepFx(b, 330, '#ffcf5a');
        yield 0.8;
      } },
    ],
  };

  // 18 ─ SUPREME COMMANDER GALAXY
  DEFS.supreme_commander_galaxy = {
    w: 110, h: 210, speed: 130, kbResist: 0.6, gap: 0.7, prefDist: 340,
    attacks: [
      { n: 'orbitalStrike', w: 3, *fn(b, g) {
        yield* H.tele(b, g, 'point', 0.55, '#7fd4ff');
        g.text(W / 2, 200, 'ORBITAL STRIKE INBOUND', '#bff3ff', 26);
        const n = b.enraged ? 9 : 7;
        for (let i = 0; i < n; i++) { const x = i % 2 === 0 ? g.player.x : rand(60, W - 60); g.hazards.push(new E.Strike({ kind: 'lightning', x: clampX(x, 40), w: 70, warn: 0.95, active: 0.3, dmg: g.D(30), color: '#7fd4ff' })); yield 0.2; }
        yield 0.8;
      } },
      { n: 'meteors', w: 3, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.55, '#ff8ae0'); g.sfx('roar');
        const n = b.enraged ? 11 : 8;
        for (let i = 0; i < n; i++) { const x = i % 3 === 0 ? g.player.x : rand(50, W - 50); g.hazards.push(new E.Strike({ kind: 'meteor', x: clampX(x, 40), w: 64, warn: 0.8, active: 0.1, dmg: g.D(26), color: '#ff7b2a' })); yield 0.17; }
        yield 0.6;
      } },
      { n: 'blackHole', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.6, '#a98bff'); g.sfx('magic');
        g.text(W / 2, 200, 'BLACK HOLE: RUN!', '#e9dcff', 26);
        const wx = clampX(g.player.x + (g.player.x < W / 2 ? 280 : -280), 200);
        g.hazards.push(new E.GravityWell({ x: wx, y: GROUND - 130, life: 5, pull: b.enraged ? 320 : 290, r: 46, dmg: g.D(34) }));
        for (let i = 0; i < 3; i++) { yield 1.2; g.hazards.push(new E.Strike({ kind: 'lightning', x: clampX(g.player.x, 40), w: 60, warn: 0.8, active: 0.25, dmg: g.D(24), color: '#7fd4ff' })); }
        yield 0.6;
      } },
      { n: 'drones', w: 2, cond: (b, g) => g.minionCount() < 2, *fn(b, g) {
        yield* H.tele(b, g, 'point', 0.6, '#7fd4ff'); g.sfx('zap');
        g.text(W / 2, 200, 'LAUNCH THE FIGHTERS!', '#bff3ff', 26);
        const n = b.enraged ? 3 : 2;
        for (let i = 0; i < n; i++) g.enemyList.push(new E.Minion({ kind: 'drone', x: b.x, y: b.y - 200, w: 60, h: 30, hp: Math.round(b.maxHp * 0.02), dmg: g.D(16), offset: (i - (n - 1) / 2) * 260, atkCd: 1 + i * 0.5, life: 14 }));
        yield 0.8;
      } },
    ],
  };

  // 19 ─ FINALBOSS_001 — glitches, and steals attacks from every other boss
  const STOLEN = [
    ['sleep_guardian', 'pillows'], ['iron_golem', 'groundSlam'], ['bronze_gladiator', 'charge'], ['money_lord', 'coinSpray'],
    ['emerald_guardian', 'spikeRow'], ['lava_beast', 'geysers'], ['frost_emperor', 'freezeNova'], ['thunder_god', 'markedLightning'],
    ['supreme_pillow_king', 'celestialShockwave'], ['shadow_champion', 'darkOrbs'], ['shadow_king', 'eclipse'], ['titan_overlord', 'skyFists'],
    ['supreme_commander_galaxy', 'meteors'], ['super_king', 'laserEyes'],
  ];
  DEFS.finalboss_001 = {
    w: 90, h: 200, speed: 200, kbResist: 0.6, gap: 0.6, prefDist: 300,
    attacks: [
      { n: 'stolen', w: 5, *fn(b, g) {
        const [bossId, atkName] = STOLEN[Math.floor(Math.random() * STOLEN.length)];
        const atk = DEFS[bossId].attacks.find((a) => a.n === atkName);
        g.text(b.x, b.y - b.h - 40, `COPYING: ${PF.bossById(bossId).name.toUpperCase()}`, '#ff2a6a', 22);
        g.sfx('teleport'); yield 0.35;
        yield* atk.fn(b, g);
        b.vy = 0;
      } },
      { n: 'glitchTeleport', w: 2, *fn(b, g) {
        for (let i = 0; i < (b.enraged ? 3 : 2); i++) {
          g.sfx('teleport');
          yield* H.during(0.2, (t) => { b.fade = Math.random() < 0.5 ? 0.2 : 1; });
          b.x = clampX(rand(80, W - 80), 70); b.fade = 1; H.face(b, g);
          g.burst(b.x, b.y - 100, '#ff2a6a', 12, 'shard'); g.burst(b.x, b.y - 100, '#2affd5', 12, 'shard');
          g.hazards.push(new E.Ring({ x: b.x, y: b.y - 80, r: 30, speed: 600, maxR: 170, thick: 18, dmg: g.D(22), color: '#ff2a6a' }));
          yield 0.4;
        }
      } },
      { n: 'errorBlocks', w: 3, *fn(b, g) {
        yield* H.tele(b, g, 'cast', 0.5, '#ff2a6a');
        g.text(W / 2, 200, 'FATAL ERROR', '#ff2a6a', 30); g.flash('#ffffff', 0.1);
        const n = b.enraged ? 12 : 9;
        for (let i = 0; i < n; i++) { const x = i % 3 === 0 ? g.player.x : rand(40, W - 40); g.hazards.push(new E.Strike({ kind: 'error', x: clampX(x, 30), w: 60, warn: 0.75, active: 0.1, dmg: g.D(26), color: '#ff2a6a' })); yield 0.14; }
        yield 0.6;
      } },
      { n: 'corruptZones', w: 2, *fn(b, g) {
        yield* H.tele(b, g, 'slam', 0.5, '#ff2a6a'); g.sfx('zap');
        const xs = [g.player.x, rand(100, W - 100), rand(100, W - 100)];
        if (b.enraged) xs.push(rand(100, W - 100));
        xs.forEach((x) => g.hazards.push(new E.Zone({ kind: 'corrupt', x: clampX(x, 90), w: 180, h: 30, warn: 0.7, life: 5, tick: 0.3, dmg: g.D(10) })));
        yield 0.7;
      } },
    ],
  };

  // ---------- Boss entity ----------
  class Boss {
    constructor(id, g, hp) {
      const def = DEFS[id], info = PF.bossById(id);
      Object.assign(this, {
        id, def, info, name: info.name, isBoss: true,
        x: W - 260, y: GROUND, vx: 0, vy: 0, kbx: 0, facing: -1, w: def.w, h: def.h,
        hp, maxHp: PF.bossMaxHp(id), pose: 'idle', poseT: 0, walkPhase: 0, seed: Math.random() * 6,
        flying: !!def.flying, kbResist: def.kbResist, onGround: true,
        slowT: 0, slowFactor: 0.5, freezeT: 0, distractT: 0, flashT: 0, alertT: 0, alertCol: '#ff3b3b',
        contact: 0, enraged: false, exposedT: 0, shieldHp: 0, fade: 1, dead: false,
      });
      if (this.flying) this.y = 440;
      this.lastAttack = null;
      this.script = new Script(this.brain(g));
    }
    get timeScale() { if (this.freezeT > 0 || this.distractT > 0) return 0; return this.slowT > 0 ? this.slowFactor : 1; }
    *brain(g) {
      yield 0.6;
      while (true) {
        const list = this.def.attacks.filter((a) => (!a.cond || a.cond(this, g)) && (a.n !== this.lastAttack || this.def.attacks.length < 2));
        const total = list.reduce((s, a) => s + a.w, 0);
        let r = Math.random() * total, atk = list[0];
        for (const a of list) { r -= a.w; if (r <= 0) { atk = a; break; } }
        this.lastAttack = atk.n;
        if (this.eruptCd) this.eruptCd--;
        yield* atk.fn(this, g);
        this.pose = this.flying ? 'fly' : 'idle'; this.contact = 0; this.alertT = 0;
        const gap = this.def.gap * (this.enraged ? 0.6 : 1) * rand(0.85, 1.2);
        if (this.def.idle) yield* this.def.idle(this, g, gap);
        else yield* this.idleMove(g, gap);
      }
    }
    *idleMove(g, dur) {
      const want = this.def.prefDist;
      const self = this;
      yield* H.during(dur, (t, dt) => {
        H.face(self, g);
        const d = H.dist(self, g);
        let mv = 0;
        if (d > want + 60) mv = 1; else if (d < want - 80) mv = -1;
        if (mv !== 0) {
          const nx = self.x + self.facing * mv * self.def.speed * dt;
          if (nx > self.w / 2 + 10 && nx < W - self.w / 2 - 10) { self.x = nx; self.pose = 'walk'; self.walkPhase += dt * self.def.speed * 0.05 * mv; }
          else self.pose = 'idle';
        } else self.pose = 'idle';
      });
    }
    update(dt, g) {
      for (const k of ['slowT', 'freezeT', 'distractT', 'flashT', 'exposedT']) this[k] = Math.max(0, this[k] - dt);
      const ts = this.timeScale, sdt = dt * ts;
      if (!this.enraged && this.hp <= this.maxHp * C.BOSS_ENRAGE_AT) {
        this.enraged = true; g.text(this.x, this.y - this.h - 40, 'ENRAGED!', '#ff4a4a', 34); g.sfx('roar'); g.shake(10, 0.5); g.flash('#ff2a2a', 0.15);
      }
      if (ts > 0) this.script.step(sdt);
      this.poseT += sdt;
      if (!this.flying) {
        this.vy += G * sdt; this.y += this.vy * sdt; this.x += this.vx * sdt;
        if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; this.onGround = true; } else this.onGround = false;
      }
      this.x += this.kbx * dt; this.kbx *= Math.pow(0.85, dt * 60);
      if (!this.hidden) this.x = Math.max(this.w / 2 + 2, Math.min(W - this.w / 2 - 2, this.x));
    }
    draw(ctx, g) {
      if (this.hidden) return;
      const t = g.t;
      // telegraph glow + "!" indicator
      if (this.alertT > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 24);
        const cy = this.y - this.h / 2;
        const gr = ctx.createRadialGradient(this.x, cy, 10, this.x, cy, this.h * 0.9);
        gr.addColorStop(0, A.rgba(this.alertCol, 0.35 * pulse + 0.1)); gr.addColorStop(1, A.rgba(this.alertCol, 0));
        ctx.fillStyle = gr; ctx.fillRect(this.x - this.h, cy - this.h, this.h * 2, this.h * 2);
      }
      ctx.save();
      if (this.flashT > 0 && 'filter' in ctx) ctx.filter = 'brightness(2.4) saturate(0.5)';
      if (this.freezeT > 0 && 'filter' in ctx) ctx.filter = 'hue-rotate(160deg) saturate(0.6) brightness(1.3)';
      PF.BossArt[this.id](ctx, this, t);
      ctx.filter = 'none';
      ctx.restore();
      // status overlays
      const top = this.y - this.h;
      if (this.freezeT > 0) { ctx.fillStyle = 'rgba(170,230,255,0.4)'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; A.rr(ctx, this.x - this.w / 2 - 10, top - 10, this.w + 20, this.h + 12, 8); ctx.fill(); ctx.stroke(); }
      if (this.slowT > 0) { ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = 'rgba(190,180,255,0.9)'; ctx.fillText('z z', this.x + 20, top - 10 - (t * 25) % 20); }
      if (this.distractT > 0) { ctx.font = '900 30px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe066'; ctx.fillText('$ $', this.x, top - 14 + Math.sin(t * 8) * 4); }
      if (this.pose === 'stun') { for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; ctx.fillStyle = '#ffe066'; A.star(ctx, this.x + Math.cos(a) * 34, top - 8 + Math.sin(a) * 8, 8, 3.5, 5, a); ctx.fill(); } }
      if (this.shieldHp > 0) {
        const k = this.shieldMax ? this.shieldHp / this.shieldMax : 1;
        const col = this.id === 'shadow_champion' ? '#7b5cff' : '#3dffa0';
        A.glow(ctx, col, 24);
        ctx.strokeStyle = A.rgba(col, 0.5 + 0.4 * k); ctx.lineWidth = 5; ctx.fillStyle = A.rgba(col, 0.12);
        ctx.beginPath(); ctx.ellipse(this.x, this.y - this.h / 2, this.w * 0.85, this.h * 0.62, 0, 0, 7); ctx.fill(); ctx.stroke(); A.noGlow(ctx);
      }
      if (this.alertT > 0) {
        ctx.save(); ctx.font = '900 40px "Lilita One",sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 6; ctx.strokeStyle = '#000'; const yy = top - 34 + Math.sin(t * 20) * 3;
        ctx.strokeText('!', this.x, yy); ctx.fillStyle = this.alertCol; ctx.fillText('!', this.x, yy); ctx.restore();
      }
    }
  }

  return { Boss, DEFS, H };
})();
