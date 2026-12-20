/* Player controller, swings and the 15 pillow special abilities. */
PF.Player = (function () {
  const C = PF.CONFIG, A = PF.Art, E = PF.Ent;
  const { GROUND, W, PLATFORMS } = A;

  class Player {
    constructor(slots, maxHp) {
      Object.assign(this, {
        x: 260, y: GROUND, vx: 0, vy: 0, extVx: 0, dashVx: 0, facing: 1, onGround: true, w: 36, h: 94,
        hp: maxHp, maxHp, invT: 0, hurtT: 0, frozenT: 0, slowT: 0,
        swing: null, swingQueue: [], swingCd: 0, windupT: 0, pendingSwing: null,
        coyote: 0, jumpBuf: 0, walkPhase: 0, landT: 0,
        ironT: 0, shieldT: 0, lavaT: 0, lavaDropT: 0, dashT: 0, dashHit: null, invulnT: 0,
        slamPhase: 0, furyT: -1, furyStep: 0, ghostT: 0, ghostBonus: 0, pendingDash: null, dashColor: '#ffe23d',
        dead: false,
      });
      this.slots = slots.filter(Boolean);
      this.dmgBoost = PF.Progress.damageMultiplier();
      this.pendingSlot = -1;
      this.quick = !!PF.Save.data.quickAbilities;
      this.castPillow = null; this.castAb = null; this.lavaDmg = 0;
      this.active = 0;
      this.usedPillows = new Set(this.slots.slice(0, 1)); // for the Most Played stat
      this.cds = {};
      this.slots.forEach((id) => { this.cds[id] = 0; });
    }
    get pillow() { return PF.pillowById(this.slots[this.active]); }
    rect() { return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }; }
    get busy() { return this.dashT > 0 || this.slamPhase > 0 || this.furyT >= 0; }
    get invulnerable() { return this.invT > 0 || this.invulnT > 0 || this.dashT > 0 || this.slamPhase > 0 || this.furyT >= 0 || this.ghostT > 0; }

    switchTo(i, g) {
      if (i < 0 || i >= this.slots.length) return false;
      if (i === this.active) { this.pendingSlot = -1; return false; }
      // mid-ability (dash, slam, fury, power windup): remember the press and switch right after
      if (this.busy || this.windupT > 0) { this.pendingSlot = i; return false; }
      this.pendingSlot = -1;
      this.swingQueue = [];
      this.active = i;
      this.usedPillows.add(this.slots[i]);
      g.sfx('click');
      g.text(this.x, this.y - 110, this.pillow.name, '#ffffff', 20);
      g.burst(this.x + this.facing * 26, this.y - 60, this.pillow.colors.main, 10, 'feather');
      return true;
    }

    update(dt, g) {
      const I = PF.Input;
      // timers
      for (const k of ['invT', 'hurtT', 'frozenT', 'slowT', 'ironT', 'shieldT', 'lavaT', 'invulnT', 'swingCd', 'ghostT']) this[k] = Math.max(0, this[k] - dt);
      for (const id in this.cds) this.cds[id] = Math.max(0, this.cds[id] - dt);

      // pillow switching (Triple Equips)
      if (I.consume('slot1')) this.switchTo(0, g);
      if (I.consume('slot2')) this.switchTo(1, g);
      if (I.consume('slot3')) this.switchTo(2, g);
      if (this.pendingSlot >= 0 && !this.busy && this.windupT <= 0) this.switchTo(this.pendingSlot, g);

      const frozen = this.frozenT > 0;
      const canAct = !frozen && !this.busy && !this.dead;

      // --- horizontal movement ---
      let dir = 0;
      if (!frozen && !this.dead) { if (I.held.left) dir -= 1; if (I.held.right) dir += 1; }
      if (this.swing || this.windupT > 0) dir *= 0.55;
      if (dir !== 0 && !this.swing && this.windupT <= 0 && !this.busy) this.facing = dir;
      const speed = C.MOVE_SPEED * (this.slowT > 0 ? 0.5 : 1) * (g.inSoftZone ? 0.45 : 1);
      const target = dir * speed;
      const icy = g.icyT > 0 && this.onGround;
      const accel = this.onGround ? (icy ? 2.2 : 22) : 11;
      this.vx += (target - this.vx) * Math.min(1, accel * dt);
      if (this.dashT > 0) {
        this.dashT -= dt;
        this.vx = this.dashVx; this.vy = 0;
        this.dashHitCheck(g);
        if (Math.random() < g.q.particles) g.burst(this.x, this.y - 40, this.dashColor, 2, 'spark');
        if (this.dashT <= 0) { this.vx = this.dashVx * 0.25; }
      }

      // --- jump ---
      if (I.consume('jump')) this.jumpBuf = 0.13;
      this.jumpBuf -= dt;
      this.coyote = this.onGround ? 0.1 : this.coyote - dt;
      if (this.jumpBuf > 0 && this.coyote > 0 && canAct) {
        this.vy = -C.JUMP_VELOCITY; this.onGround = false; this.coyote = 0; this.jumpBuf = 0;
        g.sfx('jump'); g.burst(this.x, this.y, '#ffffff', 6, 'smoke');
      }
      if (!I.held.jump && this.vy < -300 && this.slamPhase === 0 && this.dashT <= 0 && !this.bounced) this.vy *= Math.pow(0.82, dt * 60);

      // --- gravity / integrate ---
      const grav = C.GRAVITY * (g.gravityMult || 1) * (this.slamPhase === 2 ? 2.2 : 1);
      if (this.dashT <= 0) this.vy += grav * dt;
      this.vy = Math.min(this.vy, 1900);
      const prevY = this.y;
      this.x += (this.vx + this.extVx) * dt;
      this.extVx = 0;
      this.y += this.vy * dt;
      this.x = Math.max(this.w / 2 + 4, Math.min(W - this.w / 2 - 4, this.x));
      const wasOnGround = this.onGround;
      this.onGround = false;
      if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; this.onGround = true; }
      else if (this.vy >= 0) {
        for (const p of PLATFORMS) {
          if (this.x > p.x - 6 && this.x < p.x + p.w + 6 && prevY <= p.y + 1 && this.y >= p.y) { this.y = p.y; this.vy = 0; this.onGround = true; break; }
        }
      }
      if (this.onGround && !wasOnGround) {
        this.bounced = false;
        g.sfx('land'); this.landT = 0.12;
        if (this.slamPhase === 2) this.finishDivineSlam(g);
      }
      if (this.slamPhase === 1 && this.vy > -100) { this.slamPhase = 2; this.vy = 900; }
      this.landT = Math.max(0, this.landT - dt);
      if (this.onGround && Math.abs(this.vx) > 30) this.walkPhase += dt * Math.abs(this.vx) * 0.04;

      // --- lava trail ---
      if (this.lavaT > 0) {
        this.lavaDropT -= dt;
        if (this.lavaDropT <= 0 && this.onGround && this.y >= GROUND - 1) {
          this.lavaDropT = 0.1;
          g.allyFx.push(new E.LavaPatch({ x: this.x, dmg: this.lavaDmg }));
        }
      }

      // --- Austin's Fury ---
      if (this.furyT >= 0) this.updateFury(dt, g);

      // --- swings (taps are buffered briefly so quick touches always register) ---
      if (I.consume('swing')) this.swingBuf = 0.15;
      this.swingBuf = (this.swingBuf || 0) - dt;
      if (this.windupT > 0) {
        this.windupT -= dt;
        if (Math.random() < g.q.particles) g.burst(this.x + this.facing * 20, this.y - 80, this.pillow.colors.accent, 1, 'spark');
        if (this.windupT <= 0 && this.pendingSwing) { this.startSwing(this.pendingSwing, g); this.pendingSwing = null; }
        if (this.windupT <= 0 && this.pendingDash) { this.startDash(this.pendingDash, g); this.pendingDash = null; }
      }
      if (this.swing) {
        const s = this.swing;
        s.t += dt;
        if (!s.hit && s.t >= s.dur * 0.32) { s.hit = true; this.swingHitCheck(s, g); }
        if (s.t >= s.dur) {
          this.swing = null;
          if (this.swingQueue.length) this.startSwing(this.swingQueue.shift(), g);
        }
      } else if (canAct && (I.held.swing || this.swingBuf > 0) && this.swingCd <= 0 && this.windupT <= 0) {
        this.startSwing({ dur: C.SWING_DURATION, mult: 1, kbMult: 1 }, g);
        this.swingCd = C.SWING_COOLDOWN; this.swingBuf = 0;
      }

      // --- ability ---
      if (I.consume('ability') && canAct) this.useAbility(g);
      // --- quick abilities: Q = next slot's ability, R = the slot after, cast with the held pillow ---
      const q2 = I.consume('quick2'), q3 = I.consume('quick3');
      if ((q2 || q3) && canAct) {
        if (!this.quick) this.tell(g, PF.Save.data.tripleEquips ? 'Buy Quick Abilities in the Shop to use Q / R' : 'Q / R need Triple Equips + Quick Abilities (Shop)');
        else if (this.slots.length < 2) this.tell(g, 'Equip pillows in slots 2 and 3 (Pillows menu) to use Q / R');
        else { if (q2) this.useQuick(1, g); if (q3) this.useQuick(2, g); }
      }
    }

    startSwing(o, g) {
      this.swing = Object.assign({ t: 0, hit: false, dur: C.SWING_DURATION, mult: 1, kbMult: 1 }, o);
      // Ghost Fade: the first real swing after fading hits harder
      if (this.ghostBonus && this.swing.mult > 0) { this.swing.mult *= this.ghostBonus; this.ghostBonus = 0; this.swing.color = '#cfe0ff'; }
      g.sfx('swing');
    }

    dmgOf(p, mult) { return Math.round(p.damage * (mult == null ? 1 : mult) * this.dmgBoost); }

    swingHitCheck(s, g) {
      const p = this.pillow;
      const reach = C.SWING_REACH * (s.reachMult || 1);
      const r = { x: this.facing > 0 ? this.x - 10 : this.x - reach + 10, y: this.y - 130, w: reach, h: 140 };
      let any = false;
      g.enemies().forEach((e) => {
        if (E.rectsOverlap(r, E.enemyRect(e))) {
          any = true;
          g.damageEnemy(e, this.dmgOf(p, s.mult), this.facing, p.knockback * s.kbMult, { slow: s.slow, slowFactor: s.slowFactor, freeze: s.freeze, color: s.color || p.colors.main, heavy: s.mult >= 2.5, swing: true, hitX: this.x + this.facing * reach * 0.7 });
        }
      });
      if (!any) g.burst(this.x + this.facing * 70, this.y - 60, p.colors.light, 3, 'feather');
    }

    dashHitCheck(g) {
      const r = { x: this.x - 40, y: this.y - 100, w: 80, h: 110 };
      g.enemies().forEach((e) => {
        if (!this.dashHit.has(e) && E.rectsOverlap(r, E.enemyRect(e))) {
          this.dashHit.add(e);
          const p = this.castPillow;
          g.damageEnemy(e, this.dmgOf(p, this.castAb.mult), Math.sign(this.dashVx), p.knockback * (this.dashKb || 1), { color: this.dashColor, heavy: true });
        }
      });
    }

    // Slot index whose ability Q (offset 1) or R (offset 2) casts, or -1 if that slot is empty.
    quickSlot(offset) {
      const i = (this.active + offset) % 3;
      return i < this.slots.length && i !== this.active ? i : -1;
    }
    useQuick(offset, g) {
      const i = this.quickSlot(offset);
      if (i < 0) { this.tell(g, `Slot ${((this.active + offset) % 3) + 1} is empty, so equip a pillow there`); return false; }
      return this.useAbility(g, i);
    }
    // short on-screen explanation when a key press can't do anything (throttled)
    tell(g, msg) {
      g.sfx('error');
      if (g.t - (this.toldAt || -9) < 1.2 && this.told === msg) return;
      this.toldAt = g.t; this.told = msg;
      g.text(this.x, this.y - 130, msg, '#ffb4b4', 18);
    }

    // Cast the ability of the pillow in `slot` (default: the held one) using the HELD pillow's stats.
    useAbility(g, slot) {
      const p = this.pillow;
      const src = PF.pillowById(this.slots[slot == null ? this.active : slot]);
      if (!src) return false;
      const ab = src.ability;
      if (this.cds[src.id] > 0) { this.tell(g, `${ab.name} recharging: ${Math.ceil(this.cds[src.id])}s`); return false; }
      if (this.swing || this.windupT > 0) return false;
      this.cds[src.id] = ab.cooldown;
      this.castPillow = p; this.castAb = ab;
      g.sfx('ability');
      g.text(this.x, this.y - 120, ab.name.toUpperCase() + '!', src.colors.accent === '#ffffff' ? src.colors.main : src.colors.accent, 24);
      g.stats.abilities++;
      const boss = g.boss;
      switch (ab.id) {
        case 'double_bonk':
          this.startSwing({ dur: 0.2, mult: ab.mult }, g); this.swingQueue = [{ dur: 0.2, mult: ab.mult }];
          break;
        case 'sleepy_slam':
          this.startSwing({ dur: 0.36, mult: ab.mult, kbMult: 1.3, slow: ab.slowDuration, slowFactor: ab.slowFactor, color: '#9fb3ff', reachMult: 1.15 }, g);
          break;
        case 'cloud_bounce': {
          const away = boss ? (Math.sign(this.x - boss.x) || -this.facing) : -this.facing;
          this.vy = -1050; this.vx = away * 620; this.onGround = false; this.bounced = true;
          this.invulnT = ab.invuln;
          for (let i = 0; i < 10; i++) g.particles.push(new E.Particle({ x: this.x + (Math.random() - 0.5) * 60, y: this.y - 5, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 60, life: 0.8, size: 14, color: 'rgba(255,240,250,0.8)', type: 'smoke' }));
          g.sfx('jump');
          break; }
        case 'iron_defense': this.ironT = ab.duration; g.sfx('block'); break;
        case 'power_swing':
          this.windupT = ab.windup; this.pendingSwing = { dur: 0.34, mult: ab.mult, kbMult: 2, color: '#ffd59a', reachMult: 1.2 };
          break;
        case 'quick_combo':
          this.startSwing({ dur: 0.16, mult: ab.mult }, g); this.swingQueue = [{ dur: 0.16, mult: ab.mult }, { dur: 0.18, mult: ab.mult, kbMult: 1.5 }];
          break;
        case 'golden_shockwave':
          this.startSwing({ dur: 0.22, mult: 0, kbMult: 0, reachMult: 0.01 }, g);
          g.allyFx.push(new E.AllyWave({ x: this.x + this.facing * 30, dir: this.facing, dmg: this.dmgOf(p, ab.mult), kb: p.knockback, color: '#ffd95a' }));
          g.sfx('shockwave'); g.shake(5, 0.2);
          break;
        case 'money_rain':
          g.allyFx.push(new E.CoinRain({ x: boss ? boss.x : this.x + this.facing * 200, dmg: this.dmgOf(p, ab.mult), distract: ab.distract }));
          g.sfx('purchase');
          break;
        case 'emerald_shield': this.shieldT = ab.duration; g.sfx('shield'); break;
        case 'diamond_burst':
          g.allyFx.push(new E.AllyBurst({ x: this.x, y: this.y - 45, radius: ab.radius, dmg: this.dmgOf(p, ab.mult), kb: p.knockback * 2.2, launch: 1, color: '#bff3ff' }));
          g.burst(this.x, this.y - 45, '#e9fdff', 26, 'shard'); g.sfx('explosion'); g.shake(8, 0.25);
          break;
        case 'lava_trail': this.lavaT = ab.duration; this.lavaDropT = 0; this.lavaDmg = this.dmgOf(p, ab.mult); g.sfx('lava'); break;
        case 'freeze_strike':
          this.startSwing({ dur: 0.3, mult: ab.mult, freeze: ab.freeze, color: '#bff3ff', reachMult: 1.15 }, g);
          break;
        case 'thunder_dash':
          this.startDash({ dur: 0.18, distance: ab.distance, color: '#ffe23d', kb: 1 }, g);
          g.sfx('zap'); g.flash('#fff7c0', 0.1);
          break;
        case 'divine_slam':
          this.slamPhase = 1; this.vy = -900; this.onGround = false;
          g.sfx('magic');
          break;
        case 'austins_fury':
          this.furyT = 0; this.furyStep = 0; g.sfx('magic'); g.flash('#2f8bff', 0.15);
          break;
        // ---- Unknown Realm pillows ----
        case 'shadow_strike': {
          // vanish, reappear on the far side of the enemy, then slash
          const target = boss && !boss.hidden ? boss : null;
          g.burst(this.x, this.y - 45, '#3a1f6b', 14, 'smoke');
          if (target) {
            const side = Math.sign(this.x - target.x) || -this.facing;
            this.x = Math.max(30, Math.min(A.W - 30, target.x - side * (target.w / 2 + 46)));
            this.facing = Math.sign(target.x - this.x) || this.facing;
          }
          this.invulnT = Math.max(this.invulnT, 0.5);
          g.burst(this.x, this.y - 45, '#9f6bff', 14, 'smoke'); g.sfx('teleport');
          this.startSwing({ dur: 0.26, mult: ab.mult, kbMult: 1.3, color: '#9f6bff', reachMult: 1.25 }, g);
          break; }
        case 'super_charge':
          this.windupT = ab.windup; this.pendingDash = { dur: 0.3, distance: 520, color: '#ffd84a', kb: 2.2 };
          g.sfx('magic');
          break;
        case 'titans_fist': {
          const tx = boss && !boss.hidden ? boss.x : this.x + this.facing * 220;
          g.allyFx.push(new E.AllyFist({ x: tx, dmg: this.dmgOf(p, ab.mult), kb: p.knockback, waveDmg: this.dmgOf(p, ab.mult * 0.2) }));
          g.sfx('roar');
          break; }
        case 'supernova':
          g.allyFx.push(new E.AllyBurst({ x: this.x, y: this.y - 45, radius: ab.radius, dmg: this.dmgOf(p, ab.mult), kb: p.knockback * 1.8, launch: 0.8, color: '#ff8ae0', life: 0.7 }));
          g.burst(this.x, this.y - 45, '#ffffff', 30, 'star'); g.burst(this.x, this.y - 45, '#7fd4ff', 24, 'spark');
          g.sfx('explosion'); g.shake(14, 0.4); g.flash('#e0c8ff', 0.25);
          break;
        case 'void_collapse': {
          const vx = boss && !boss.hidden ? boss.x : this.x + this.facing * 260;
          const vy = boss && !boss.hidden ? boss.y - boss.h / 2 : this.y - 60;
          g.allyFx.push(new E.AllyVoid({ x: vx, y: vy, tickDmg: this.dmgOf(p, ab.mult), finalDmg: this.dmgOf(p, ab.finisher), kb: p.knockback }));
          g.sfx('magic');
          break; }
        // ---- Limited-time pillows ----
        case 'pumpkin_bomb':
          this.startSwing({ dur: 0.22, mult: 0, kbMult: 0, reachMult: 0.01 }, g);
          g.allyFx.push(new E.AllyBomb({ x: this.x + this.facing * 30, y: this.y - 80, vx: this.facing * 520, vy: -620, dmg: this.dmgOf(p, ab.mult), radius: ab.radius, kb: p.knockback * 1.5 }));
          g.sfx('throw');
          break;
        case 'ghost_fade':
          this.ghostT = ab.duration; this.ghostBonus = ab.mult;
          g.burst(this.x, this.y - 45, '#e8f0ff', 16, 'smoke'); g.sfx('teleport');
          break;
      }
      return true;
    }

    startDash(o, g) {
      this.dashT = o.dur; this.dashVx = this.facing * o.distance / o.dur; this.dashHit = new Set();
      this.dashColor = o.color; this.dashKb = o.kb || 1;
      if (o.color !== '#ffe23d') { g.sfx('roar'); g.shake(8, 0.25); }
    }

    finishDivineSlam(g) {
      this.slamPhase = 0;
      const p = this.castPillow, ab = this.castAb;
      const dmg = this.dmgOf(p, ab.mult);
      g.allyFx.push(new E.AllyBurst({ x: this.x, y: this.y - 20, radius: ab.radius, dmg, kb: p.knockback * 1.6, color: '#ffe680', launch: 0.6 }));
      g.allyFx.push(new E.AllyWave({ x: this.x, dir: 1, dmg: Math.round(dmg * 0.25), kb: 30, color: '#fff3b0', life: 0.7 }));
      g.allyFx.push(new E.AllyWave({ x: this.x, dir: -1, dmg: Math.round(dmg * 0.25), kb: 30, color: '#fff3b0', life: 0.7 }));
      g.burst(this.x, this.y - 10, '#ffd84a', 30, 'star'); g.sfx('explosion'); g.shake(14, 0.4); g.flash('#fff6dc', 0.2);
      this.invulnT = Math.max(this.invulnT, 0.3);
    }

    updateFury(dt, g) {
      const p = this.castPillow, ab = this.castAb;
      this.furyT += dt;
      const STEP = 0.12;
      while (this.furyStep < 5 && this.furyT >= this.furyStep * STEP) {
        const k = this.furyStep++;
        const r = { x: this.facing > 0 ? this.x - 20 : this.x - 200, y: this.y - 150, w: 220, h: 160 };
        this.swing = { t: 0, dur: STEP, hit: true, mult: 1 };
        g.sfx(k % 2 ? 'swing' : 'zap');
        g.furySlash(this.x + this.facing * 80, this.y - 60, k);
        g.enemies().forEach((e) => { if (E.rectsOverlap(r, E.enemyRect(e))) g.damageEnemy(e, this.dmgOf(p, ab.mult), this.facing, p.knockback * 0.4, { color: k % 2 ? '#000000' : '#2f8bff', ignoreBlock: true }); });
        this.x += this.facing * 14;
      }
      if (this.furyStep >= 5 && this.furyT >= 5 * STEP + 0.15) {
        g.allyFx.push(new E.AllyBurst({ x: this.x + this.facing * 60, y: this.y - 60, radius: 240, dmg: this.dmgOf(p, ab.finisher), kb: p.knockback * 2, color: '#2f8bff', launch: 0.8 }));
        g.burst(this.x + this.facing * 60, this.y - 60, '#2f8bff', 30, 'spark'); g.burst(this.x + this.facing * 60, this.y - 60, '#05070d', 20, 'smoke');
        g.sfx('explosion'); g.shake(14, 0.35); g.flash('#2f8bff', 0.2);
        this.furyT = -1; this.swing = null; this.invulnT = 0.3;
      }
    }

    // Returns damage actually taken.
    takeHit(dmg, srcX, g, opts) {
      opts = opts || {};
      if (this.dead) return 0;
      if (this.invulnerable) return 0;
      if (this.shieldT > 0) {
        g.text(this.x, this.y - 100, 'SHIELDED', '#7af0b5', 22); g.sfx('block');
        g.burst(this.x, this.y - 45, '#3dffa0', 10, 'shard');
        this.invT = 0.4;
        return 0;
      }
      let d = dmg;
      if (this.ironT > 0) d *= 1 - PF.pillowById('iron').ability.reduction;
      d = Math.max(1, Math.round(d));
      this.hp = Math.max(0, this.hp - d);
      this.invT = C.PLAYER_IFRAMES; this.hurtT = 0.7;
      const dir = Math.sign(this.x - (srcX == null ? this.x - this.facing : srcX)) || 1;
      if (!opts.noKb && this.frozenT <= 0) { this.vx = dir * 420; this.vy = Math.min(this.vy, -380); this.onGround = false; }
      if (opts.effect === 'slow') { this.slowT = Math.max(this.slowT, opts.dur || 1.5); g.text(this.x, this.y - 130, 'DROWSY', '#b9a8ff', 18); }
      if (opts.effect === 'freeze') { this.frozenT = opts.dur || 1.2; this.vx = 0; g.text(this.x, this.y - 130, 'FROZEN!', '#9ff0ff', 22); g.sfx('freeze'); }
      // cancel ability windups when hit
      this.windupT = 0; this.pendingSwing = null; this.swingQueue = [];
      g.text(this.x, this.y - 95, '-' + d, '#ff5a5a', 24);
      g.sfx('hurt'); g.shake(6, 0.2); g.flash('#ff2a2a', 0.12);
      g.burst(this.x, this.y - 45, '#ff7a7a', 8, 'circle');
      g.stats.damageTaken += d;
      if (this.hp <= 0) this.dead = true;
      return d;
    }

    draw(ctx, g) {
      const t = g.t;
      const blink = this.invT > 0 && Math.floor(this.invT * 20) % 2 === 0;
      ctx.save();
      if (blink) ctx.globalAlpha = 0.45;
      if (this.ghostT > 0) ctx.globalAlpha = 0.28 + 0.12 * Math.sin(g.t * 12);
      if (this.dashT > 0) {
        for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.2 * (4 - i) / 3; A.drawFighter(ctx, Object.assign({}, this, { x: this.x - Math.sign(this.dashVx) * i * 30 }), t, null, this.pillow); }
        ctx.globalAlpha = 1;
      }
      // swing smear
      if (this.swing && this.swing.t > this.swing.dur * 0.22 && this.swing.t < this.swing.dur * 0.8) {
        const k = (this.swing.t - this.swing.dur * 0.22) / (this.swing.dur * 0.58);
        const cx = this.x + this.facing * 6, cy = this.y - 66;
        const a0 = -Math.PI * 0.85, a1 = a0 + Math.PI * 1.15 * k;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(this.facing, 1);
        A.glow(ctx, this.swing.color || this.pillow.colors.main, 14);
        ctx.strokeStyle = A.rgba(this.swing.color && this.swing.color[0] === '#' ? this.swing.color : this.pillow.colors.main, 0.55);
        ctx.lineWidth = 26; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, 62, Math.max(a0, a1 - 1.6), a1); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 6; ctx.stroke();
        A.noGlow(ctx); ctx.restore();
      }
      const look = this.frozenT > 0 ? Object.assign({}, A.PLAYER_LOOK, { top: '#9fd8ff', bottom: '#7fb8e0' }) : null;
      A.drawFighter(ctx, this, t, look, this.pillow);
      ctx.globalAlpha = 1;
      // buffs
      if (this.shieldT > 0) {
        A.glow(ctx, '#3dffa0', 20);
        ctx.strokeStyle = `rgba(61,255,160,${0.5 + 0.3 * Math.sin(t * 10)})`; ctx.lineWidth = 4;
        ctx.fillStyle = 'rgba(61,255,160,0.12)';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + t; ctx.lineTo(this.x + Math.cos(a) * 64, this.y - 45 + Math.sin(a) * 64); }
        ctx.closePath(); ctx.fill(); ctx.stroke(); A.noGlow(ctx);
      }
      if (this.ironT > 0) {
        ctx.strokeStyle = `rgba(200,210,220,${0.4 + 0.3 * Math.sin(t * 8)})`; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
        A.rr(ctx, this.x - 30, this.y - 100, 60, 102, 12); ctx.stroke(); ctx.setLineDash([]);
      }
      if (this.frozenT > 0) { ctx.fillStyle = 'rgba(170,230,255,0.45)'; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; A.rr(ctx, this.x - 32, this.y - 100, 64, 102, 6); ctx.fill(); ctx.stroke(); }
      if (this.slowT > 0) { ctx.fillStyle = 'rgba(200,190,255,0.85)'; ctx.font = 'bold 16px sans-serif'; ctx.fillText('z', this.x + 18, this.y - 100 - (t * 30 % 20)); }
      if (this.windupT > 0) { A.glow(ctx, '#ffd59a', 20); ctx.strokeStyle = 'rgba(255,213,154,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(this.x, this.y - 45, 50 + this.windupT * 60, 0, 7); ctx.stroke(); A.noGlow(ctx); }
      if (this.furyT >= 0) { A.glow(ctx, '#2f8bff', 30); ctx.strokeStyle = 'rgba(47,139,255,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(this.x, this.y - 45, 60, 0, 7); ctx.stroke(); A.noGlow(ctx); }
      ctx.restore();
    }
  }
  return Player;
})();
