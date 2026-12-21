'use strict';
// One round of CLASSIFIED: players, roles, movement, combat, revival,
// meetings, and win conditions. All timers use simulated round time, so
// pausing (not calling update) freezes everything.
CL.Game = (function () {
  const U = CL.U, D = CL.DATA, M = CL.Map;

  class Game {
    constructor(opts) {
      this.difficulty = opts.difficulty;
      this.D = D.DIFF[opts.difficulty];
      this.id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      this.time = 0;
      this.phase = 'setup'; // setup | active | meeting | ended
      this.players = [];
      this._byId = new Map();
      this.bullets = [];
      this.bombs = [];
      this.fx = [];
      this.particles = [];
      this.dogtags = [];
      this.pendingMeeting = null;
      this.meeting = null;
      this.ended = false;
      this.winner = null;
      this.notices = [];
      this.alarmT = 0;
      this.shake = 0;
      this.fxScale = opts.fxScale || 1;
      this.doctorCount = 1;
      M.resetDoors();
      this.createPlayers(opts.save);
    }

    byId(id) { return this._byId.get(id); }
    get human() { return this.players[0]; }
    isActive() { return this.phase === 'active' && !this.ended; }
    aliveCount() { let n = 0; for (const p of this.players) if (p.alive) n++; return n; }

    createPlayers(save) {
      const names = U.shuffle(D.NAMES.slice()).slice(0, D.PLAYERS);
      const humanAvatar = D.AVATARS.find(a => a.id === save.avatar) || D.AVATARS[0];
      const botColors = U.shuffle(D.AVATARS.filter(a => a.id !== humanAvatar.id).map(a => a.color));
      const spawns = this.spawnPoints(D.PLAYERS);
      for (let i = 0; i < D.PLAYERS; i++) {
        const human = i === 0;
        const c = new CL.Character({
          id: i, name: names[i], isHuman: human,
          color: human ? humanAvatar.color : botColors[i - 1],
          skinTone: U.pick(D.SKIN_TONES),
          personality: human ? 'brave' : U.pick(D.PERSONALITIES),
          speed: human ? save.speed : D.BASE_SPEED * this.D.botSpeed * U.rand(0.95, 1.05),
          skins: human ? { murderer: save.equipped.murderer, sheriff: save.equipped.sheriff, doctor: save.equipped.doctor } : { murderer: 'default', sheriff: 'default', doctor: 'default' },
        });
        c.x = spawns[i].x; c.f = spawns[i].f; c.y = M.floorY(c.f);
        // Every player gets their own meetings; the human adds any bought in the shop.
        c.meetingsLeft = D.MEETINGS_PER_ROUND + (human ? save.extraMeetings || 0 : 0);
        c.hasBombPack = human && !!save.bombPack;
        c.facing = Math.random() < 0.5 ? -1 : 1;
        this.players.push(c);
        this._byId.set(c.id, c);
      }
    }

    spawnPoints(n) {
      const pts = [];
      let guard = 0;
      while (pts.length < n && guard++ < 2000) {
        const p = M.randomPoint();
        if (pts.every(q => q.f !== p.f || Math.abs(q.x - p.x) > 180)) pts.push(p);
      }
      while (pts.length < n) pts.push(M.randomPoint());
      return pts;
    }

    // humanChoice: a role id when the player owns Choose Your Role, else null.
    assignRoles(humanChoice) {
      this.doctorCount = Math.random() < D.TWO_DOCTOR_CHANCE ? 2 : 1;
      const pool = ['murderer', 'sheriff'];
      for (let i = 0; i < this.doctorCount; i++) pool.push('doctor');
      while (pool.length < D.PLAYERS) pool.push('innocent');
      if (humanChoice && pool.includes(humanChoice)) {
        pool.splice(pool.indexOf(humanChoice), 1);
        U.shuffle(pool);
        this.human.role = humanChoice;
        for (let i = 1; i < D.PLAYERS; i++) this.players[i].role = pool[i - 1];
      } else {
        U.shuffle(pool);
        this.players.forEach((p, i) => { p.role = pool[i]; });
      }
      for (const p of this.players) {
        p.resetCombat();
        p.heals = p.role === 'doctor' ? D.HEALS_PER_DOCTOR : 0;
        if (!p.isHuman) p.brain = new CL.Brain(p, this);
      }
    }

    start() { this.phase = 'active'; }

    notice(text, kind = 'info') { this.notices.push({ text, kind }); }

    sfx(name, x, y, vol) { CL.Audio.play(name, { x, y, vol }); }

    notify(e) {
      for (const p of this.players) if (p.brain && p.alive) p.brain.onEvent(e);
    }

    // Bots see what is in front of them (noFov: any direction, for "could they turn and see?").
    canSeePoint(a, x, y, range, noFov) {
      if (!a.alive) return false;
      const ex = a.x, ey = a.y - 50;
      const dx = x - ex, dy = y - ey;
      if (dx * dx + dy * dy > range * range || Math.abs(dy) > 200) return false;
      if (!noFov && a.brain && !a.climbing && dx * a.facing < -8) return false;
      return M.segmentBlocked(ex, ey, x, y) < 0;
    }
    canSee(a, b, range, noFov) {
      if (!a.alive || !b.alive) return false;
      return this.canSeePoint(a, b.x, b.y - 38, range, noFov);
    }

    // ---------- update ----------
    update(dt) {
      if (this.phase === 'meeting') { this.updateMeeting(dt); return; }
      if (this.phase !== 'active') return;
      this.time += dt;
      const t = this.time;
      for (const p of this.players) if (p.brain && p.alive) p.brain.update(dt);
      for (const p of this.players) this.moveChar(p, dt);
      const opened = M.updateDoors(dt, this.players);
      if (opened) this.sfx('door', opened.x, M.floorY(opened.f) - 60, 0.6);
      for (const p of this.players) {
        if (!p.alive) continue;
        p.stats.aliveTime += dt;
        if (p.reloadUntil && t >= p.reloadUntil) {
          p.reloadUntil = 0;
          p.mag = D.GUN.mag;
          if (p.isHuman) this.sfx('reloadDone');
        }
      }
      this.updateBullets(dt);
      if (this.ended) return;
      this.updateBombs();
      if (this.ended) return;
      this.updateStillness(dt);
      if (this.ended) return;
      if (this.alarmT > 0) this.alarmT -= dt;
      // Match clock: only runs during active play (frozen while paused or in a meeting).
      if (t >= D.MATCH_TIME) {
        this.timeUp = true;
        this.notice('Time is up!', 'alarm');
        this.endRound(this.players.some(p => p.alive && p.role !== 'murderer') ? 'team' : 'murderer');
        return;
      }
      if (this.pendingMeeting && t >= this.pendingMeeting.at) {
        const c = this.pendingMeeting.caller;
        this.pendingMeeting = null;
        if (c.alive && this.isActive() && c.meetingsLeft > 0) this.startMeeting(c);
        else { this.alarmT = 0; this.notice('Emergency meeting cancelled', 'warn'); }
      }
    }

    // Visual effects keep animating even while the round is frozen for UI.
    updateFx(dt) {
      for (const f of this.fx) f.age += dt;
      this.fx = this.fx.filter(f => f.age < f.dur);
      for (const p of this.particles) {
        p.age += dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 1 - 2.5 * dt; p.vy = p.vy * (1 - 2.5 * dt) + (p.g || 0) * dt;
      }
      this.particles = this.particles.filter(p => p.age < p.life);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    }

    moveChar(c, dt) {
      if (!c.alive) { c.moving = false; return; }
      const inp = c.input;
      const px = c.speedPx;
      const ox = c.x, oy = c.y;
      if (c.climbing) {
        const L = c.climbing;
        if (inp.climb) {
          c.y += inp.climb * px * 0.7 * dt;
          const top = M.floorY(L.upper), bot = M.floorY(L.lower);
          if (c.y <= top) { c.y = top; c.f = L.upper; c.climbing = null; }
          else if (c.y >= bot) { c.y = bot; c.f = L.lower; c.climbing = null; }
        }
      } else {
        if (inp.climb) {
          const L = M.ladderAt(c.x, c.f, inp.climb);
          if (L) {
            c.climbing = L;
            c.x = L.x;
          }
        }
        if (!c.climbing && inp.move) {
          const nx = c.x + inp.move * px * dt;
          c.x = M.moveX(c.f, c.x, nx);
          if (!c.isHuman || !this.humanAimFacing) c.facing = inp.move > 0 ? 1 : -1;
        }
      }
      const d = Math.abs(c.x - ox) + Math.abs(c.y - oy);
      c.moving = d > 0.05;
      if (c.moving) c.walkPhase += d * 0.09;
    }

    updateStillness(dt) {
      for (const p of this.players) {
        if (!p.alive || p.role !== 'innocent') continue;
        if (Math.abs(p.x - p.anchorX) + Math.abs(p.y - p.anchorY) > 1.5) {
          p.anchorX = p.x; p.anchorY = p.y; p.stillT = 0;
        } else {
          p.stillT += dt;
          if (p.stillT > D.STILL_LIMIT) {
            if (p.isHuman) this.notice('You stood still for too long!', 'bad');
            this.eliminate(p, 'stillness', null);
            if (this.ended) return;
          }
        }
      }
    }
    resetStillness() {
      for (const p of this.players) { p.stillT = 0; p.anchorX = p.x; p.anchorY = p.y; }
    }

    // ---------- actions (shared by human input and bots) ----------
    equip(c, w) {
      if (!c.alive || c.role !== 'murderer' || !this.isActive()) return false;
      if (w !== 'gun' && w !== 'knife' && !(w === 'bomb' && c.hasBombPack)) return false;
      if (c.weapon === w) return false;
      c.weapon = w;
      if (c.isHuman) this.sfx('equip');
      return true;
    }
    toggleDisguise(c) {
      if (!c.alive || c.role !== 'murderer' || !this.isActive()) return false;
      c.disguised = !c.disguised;
      this.addFx('puff', c.x, c.y - 34, { dur: 0.5 });
      this.burst(c.x, c.y - 34, 10, ['#b7a6d9', '#d8cff0', '#8f7fb8'], 90, 0.5);
      this.sfx('disguise', c.x, c.y, c.isHuman ? 1 : 0.6);
      return true;
    }
    startReload(c) {
      if (!c.alive || c.role !== 'murderer' || c.reloadUntil || c.mag >= D.GUN.mag || !this.isActive()) return false;
      c.reloadStart = this.time;
      c.reloadUntil = this.time + D.GUN.reload;
      this.sfx('reload', c.x, c.y, c.isHuman ? 1 : 0.5);
      return true;
    }

    // opts.weapon overrides the equipped weapon; opts.quick = disguised quick attack
    // (weapon flashes only briefly and the disguise stays on, even after a kill).
    attack(c, tx, ty, opts = {}) {
      if (!this.isActive() || !c.alive || c.climbing) return false;
      const t = this.time;
      if (c.role !== 'sheriff' && c.role !== 'murderer' && c.role !== 'doctor') return false;
      c.facing = tx >= c.x ? 1 : -1;
      const ox = c.x + c.facing * 8, oy = c.y - 38;
      let ang = Math.atan2(ty - oy, tx - ox);
      // Keep the aim in front of the character.
      if (c.facing > 0) ang = U.clamp(ang, -1.3, 1.3);
      else ang = ang > 0 ? U.clamp(ang, Math.PI - 1.3, Math.PI) : U.clamp(ang, -Math.PI, -Math.PI + 1.3);
      c.aim = ang;
      // Sheriff revolver and Doctor blaster: unlimited ammo, different cooldowns.
      if (c.role === 'sheriff' || c.role === 'doctor') {
        if (t < c.nextFire) return false;
        const sheriff = c.role === 'sheriff';
        c.nextFire = t + (sheriff ? D.SHERIFF_GUN : D.MEDIC_GUN).cooldown;
        c.attackT = t;
        this.fireBullet(c, sheriff ? 'sheriff' : 'medic', ang);
        return true;
      }
      const w = opts.weapon || c.weapon;
      const quick = !!opts.quick && c.disguised;
      const show = quick ? D.QUICK_SHOW : 0.5;
      if (w === 'gun') {
        if (c.reloadUntil) { if (c.isHuman) this.sfx('empty'); return false; }
        if (c.mag <= 0) { this.startReload(c); return false; }
        if (t < c.nextFire) return false;
        c.mag--;
        c.nextFire = t + D.GUN.cooldown;
        c.attackT = t;
        c.flashWeapon = 'gun';
        c.showWeaponUntil = t + show;
        this.fireBullet(c, 'murder', ang, quick);
        if (c.mag === 0) this.startReload(c);
        return true;
      }
      if (w === 'knife') {
        if (t < c.nextKnife) return false;
        c.nextKnife = t + D.KNIFE.cooldown; // cooldown applies to misses too
        c.swingT = t;
        c.flashWeapon = 'knife';
        c.showWeaponUntil = t + show;
        this.knifeSwing(c, quick);
        return true;
      }
      if (w === 'bomb') return this.placeBomb(c);
      return false;
    }

    fireBullet(c, kind, ang, quick) {
      const cos = Math.cos(ang), sin = Math.sin(ang);
      const mx = c.x + cos * 30, my = c.y - 38 + sin * 30;
      const spec = kind === 'sheriff' ? D.SHERIFF_GUN : kind === 'medic' ? D.MEDIC_GUN : D.GUN;
      const skin = (D.SKINS[kind === 'sheriff' ? 'sheriff' : kind === 'medic' ? 'doctor' : 'murderer'].find(s => s.id === c.skinFor()) || {});
      this.bullets.push({ x: mx, y: my, px: mx, py: my, vx: cos * spec.bulletSpeed, vy: sin * spec.bulletSpeed, owner: c, kind, quick, travelled: 0, range: spec.range, color: skin.tracer || '#fff' });
      this.addFx('flash', mx, my, { dur: 0.08, ang, color: kind === 'sheriff' ? '#9fd0ff' : kind === 'medic' ? '#ffffff' : '#ffb070' });
      this.shake = Math.max(this.shake, c.isHuman ? 3 : 0);
      this.sfx(kind === 'murder' ? 'gun' : kind, c.x, c.y);
      this.notify({ type: 'shot', actor: c, kind, quick, x: c.x, y: c.y, f: c.f });
    }

    updateBullets(dt) {
      const keep = [];
      for (const b of this.bullets) {
        const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
        const tw = M.segmentBlocked(b.x, b.y, nx, ny);
        let hit = null, th = Infinity;
        for (const p of this.players) {
          if (!p.alive || p === b.owner) continue;
          const t = U.segRect(b.x, b.y, nx, ny, p.x - 15, p.y - 66, 30, 66);
          if (t >= 0 && t < th) { th = t; hit = p; }
        }
        b.px = b.x; b.py = b.y;
        if (hit && (tw < 0 || th <= tw)) {
          b.x += (nx - b.x) * th; b.y += (ny - b.y) * th;
          this.addFx('spark', b.x, b.y, { dur: 0.2, color: b.color });
          this.onBulletHit(b, hit);
          if (this.ended) return;
          continue;
        }
        if (tw >= 0) {
          const ix = b.x + (nx - b.x) * tw, iy = b.y + (ny - b.y) * tw;
          this.addFx('spark', ix, iy, { dur: 0.25, color: b.color });
          this.burst(ix, iy, 5, ['#ffe3a0', '#ffffff', b.color], 160, 0.25);
          this.sfx('hit', ix, iy, 0.5);
          continue;
        }
        b.x = nx; b.y = ny;
        b.travelled += Math.hypot(b.vx, b.vy) * dt;
        if (b.travelled < b.range) keep.push(b);
      }
      this.bullets = keep;
    }

    onBulletHit(b, target) {
      const shooter = b.owner;
      // Sheriff and Doctor shots: hitting anyone but the Murderer eliminates the shooter too.
      if (b.kind === 'sheriff' || b.kind === 'medic') {
        if (target.role === 'murderer') {
          this.eliminate(target, b.kind, shooter);
        } else {
          // Wrong target: both the victim and the Sheriff are eliminated.
          this.eliminate(target, b.kind, shooter);
          if (!this.ended && shooter.alive) {
            if (shooter.isHuman) this.notice('You shot an innocent! You are eliminated too.', 'bad');
            this.eliminate(shooter, 'misfire', null);
          }
        }
      } else {
        this.eliminate(target, 'gun', shooter, { keepDisguise: b.quick });
      }
    }

    knifeSwing(c, quick) {
      let best = null, bd = Infinity;
      for (const p of this.players) {
        if (!p.alive || p === c || p.climbing || c.climbing || p.f !== c.f) continue;
        const dx = (p.x - c.x) * c.facing;
        if (dx < -10 || dx > D.KNIFE.range + 14) continue;
        if (M.segmentBlocked(c.x, c.y - 40, p.x, p.y - 40) >= 0) continue;
        if (Math.abs(dx) < bd) { bd = Math.abs(dx); best = p; }
      }
      this.addFx('swipe', c.x + c.facing * 26, c.y - 38, { dur: 0.22, dir: c.facing, color: (D.SKINS.murderer.find(s => s.id === c.skinFor()) || {}).blade || '#fff' });
      this.sfx('knife', c.x, c.y);
      this.notify({ type: 'swing', actor: c, kind: 'murder', quick, x: c.x, y: c.y, f: c.f });
      if (best) this.eliminate(best, 'knife', c, { keepDisguise: quick });
    }

    // ---------- bomb pack ----------
    placeBomb(c) {
      const B = D.BOMB, t = this.time;
      if (c.role !== 'murderer' || !c.hasBombPack || c.climbing) return false;
      if (c.bombs <= 0) { if (c.isHuman) { this.notice('Bomb pack is empty', 'warn'); this.sfx('empty'); } return false; }
      if (t < c.nextBomb) { if (c.isHuman) this.sfx('empty'); return false; }
      c.bombs--;
      c.nextBomb = t + B.cooldown;
      this.bombs.push({ x: c.x - c.facing * 18, y: M.floorY(c.f), f: c.f, owner: c, at: t + B.fuse, t0: t });
      this.sfx('equip', c.x, c.y);
      this.notify({ type: 'plant', actor: c, x: c.x, y: c.y, f: c.f });
      return true;
    }
    updateBombs() {
      if (!this.bombs.length) return;
      const keep = [];
      for (const b of this.bombs) {
        if (this.time < b.at) { keep.push(b); continue; }
        this.explode(b);
        if (this.ended) return;
      }
      this.bombs = keep;
    }
    explode(b) {
      const B = D.BOMB;
      this.addFx('boom', b.x, b.y - 20, { dur: 0.7, r: B.radius });
      this.burst(b.x, b.y - 20, 30, ['#ffb03a', '#ff5a2a', '#fff2a0', '#5a5a5a'], 320, 0.8);
      this.shake = Math.max(this.shake, 14);
      this.sfx('boom', b.x, b.y);
      this.notify({ type: 'boom', x: b.x, y: b.y, f: b.f });
      // The blast is blocked by walls and closed doors. The bomber is immune to their own bomb.
      for (const p of this.players) {
        if (!p.alive || p === b.owner) continue;
        if (Math.hypot(p.x - b.x, (p.y - 30) - (b.y - 20)) > B.radius) continue;
        if (M.segmentBlocked(b.x, b.y - 20, p.x, p.y - 30) >= 0) continue;
        this.eliminate(p, 'bomb', b.owner, { keepDisguise: true });
        if (this.ended) return;
      }
    }

    // ---------- elimination / revival ----------
    eliminate(p, cause, killer, opts = {}) {
      if (!p.alive || this.ended) return;
      const x = p.x, y = p.y;
      const f = p.climbing ? M.floorAtY(p.y) : p.f;
      if (killer) this.notify({ type: 'kill', actor: killer, victim: p, method: cause, x, y, f });
      p.alive = false;
      p.climbing = null;
      p.moving = false;
      p.reloadUntil = 0;
      p.stats.deaths++;
      p.stats.causes.push(cause);
      p.stats.deathT = this.time;
      p.deathSpot = { x, f };
      if (killer && killer !== p) {
        killer.stats.kills++;
        if (killer.role === 'doctor' && p.role === 'murderer') killer.stats.gotMurderer = true;
        if (killer.role === 'murderer') {
          // The disguise ends after a kill, except for quick attacks and bombs.
          if (!opts.keepDisguise) killer.disguised = false;
          if (killer.brain) killer.brain.onKilled(p);
        }
      }
      this.dogtags = this.dogtags.filter(d => d.id !== p.id);
      this.dogtags.push({ id: p.id, x, y: M.floorY(f), f, t: this.time, color: p.color });
      this.poof(x, y - 34, p.color);
      this.shake = Math.max(this.shake, 6);
      this.sfx('poof', x, y);
      this.notify({ type: 'death', victim: p, cause, killer, x, y, f });
      if (p.isHuman) this.notice(cause === 'vote' ? 'You were voted out.' : 'You have been eliminated.', 'bad');
      else if (this.phase === 'active') this.notice('An operative is down — ' + this.aliveCount() + ' active', 'warn');
      this.checkWin();
    }

    revive(doc, target) {
      if (!this.isActive()) return { ok: false, msg: 'Revival is only possible during an active round' };
      if (!doc || !doc.alive || doc.role !== 'doctor') return { ok: false, msg: 'Only a living Doctor can revive' };
      if (doc.heals <= 0) return { ok: false, msg: 'No heals left' };
      if (!target || target.alive) return { ok: false, msg: 'That player is not eliminated' };
      if (target.role === 'murderer') return { ok: false, msg: 'The Murderer can never be revived' };
      if (target === doc) return { ok: false, msg: 'You cannot revive yourself' };
      const spot = target.deathSpot || { x: target.x, f: target.f };
      target.alive = true;
      target.f = spot.f;
      target.x = U.clamp(spot.x, M.MINX, M.MAXX);
      target.y = M.floorY(spot.f);
      target.resetCombat();
      target.reviveT = this.time;
      target.stats.revived++;
      if (target.brain) target.brain.onRevived();
      doc.heals--;
      doc.stats.healsUsed++;
      this.dogtags = this.dogtags.filter(d => d.id !== target.id);
      this.addFx('revive', target.x, target.y, { dur: 1.2 });
      this.burst(target.x, target.y - 30, 26, ['#7dffb0', '#ffffff', '#4fe0c8', '#fff59a'], 140, 1.0, -60);
      this.sfx('revive', target.x, target.y, 1);
      this.notify({ type: 'revive', actor: doc, victim: target });
      if (target.isHuman) this.notice('A Doctor revived you!', 'good');
      else if (doc.isHuman) this.notice(target.name + ' has been revived', 'good');
      else this.notice('An operative has been revived — ' + this.aliveCount() + ' active', 'good');
      this.checkWin();
      return { ok: true, msg: target.name + ' revived' };
    }

    checkWin() {
      if (this.ended) return;
      const m = this.players.find(p => p.role === 'murderer');
      if (!m) return;
      if (!m.alive) return this.endRound('team');
      if (this.players.every(p => p === m || !p.alive)) return this.endRound('murderer');
    }

    endRound(winner) {
      if (this.ended) return;
      this.ended = true;
      this.winner = winner;
      this.pendingMeeting = null;
      this.alarmT = 0;
      this.endTime = this.time;
      this.bullets = [];
      this.bombs = [];
      if (this.phase !== 'meeting') this.phase = 'ended';
    }

    timeLeft() { return Math.max(0, D.MATCH_TIME - this.time); }

    // Reward per the table, plus kill bonuses that are paid whether or not you win.
    rewardBreakdown() {
      const h = this.human, R = D.REWARDS[this.difficulty];
      let base, bonus = 0, bonusText = '';
      if (h.role === 'murderer') {
        base = this.winner === 'murderer' ? R.murderer : 0;
        bonus = h.stats.kills * D.KILL_BONUS.murderer;
        if (h.stats.kills) bonusText = `${h.stats.kills} kill${h.stats.kills > 1 ? 's' : ''} \u00d7 $${D.KILL_BONUS.murderer}`;
      } else if (h.role === 'sheriff') {
        base = this.winner === 'team' ? R.sheriff : 0;
      } else {
        base = h.alive ? R.survive : R.die;
        if (h.role === 'doctor' && h.stats.gotMurderer) { bonus = D.KILL_BONUS.doctor; bonusText = 'Shot the Murderer'; }
      }
      return { base, bonus, bonusText, total: base + bonus };
    }
    reward() { return this.rewardBreakdown().total; }

    results() {
      const causeName = { bomb: 'bomb', knife: 'knife', gun: 'gunshot', sheriff: 'sheriff shot', medic: 'doctor shot', misfire: 'misfire', stillness: 'stood still', vote: 'voted out' };
      return this.players.map(p => {
        let status;
        if (p.alive) status = p.stats.revived ? 'Revived → Survived' : 'Survived';
        else {
          const c = causeName[p.stats.causes[p.stats.causes.length - 1]] || '';
          status = (p.stats.revived ? 'Revived → Eliminated' : 'Eliminated') + (c ? ' (' + c + ')' : '');
        }
        return {
          id: p.id, name: p.name, isHuman: p.isHuman, color: p.color, role: p.role, alive: p.alive, status,
          kills: p.stats.kills, heals: p.stats.healsUsed, survival: p.stats.aliveTime,
        };
      });
    }

    // ---------- emergency meetings ----------
    requestMeeting(c) {
      if (!this.isActive()) return { ok: false, msg: 'Not available right now' };
      if (!c.alive) return { ok: false, msg: 'Eliminated players cannot call meetings' };
      if (c.meetingsLeft <= 0) return { ok: false, msg: c.isHuman ? 'You have no emergency meetings left this round' : 'none left' };
      if (this.pendingMeeting) return { ok: false, msg: 'A meeting is already being called' };
      this.pendingMeeting = { caller: c, at: this.time + 1.3 };
      this.alarmT = 1.3;
      this.sfx('alarm');
      this.notice(c.isHuman ? 'You called an EMERGENCY MEETING' : 'EMERGENCY MEETING CALLED', 'alarm');
      return { ok: true };
    }

    startMeeting(caller) {
      this.phase = 'meeting';
      caller.meetingsLeft--;
      this.alarmT = 0;
      this.bullets = [];
      const voters = this.players.filter(p => p.alive);
      const m = {
        caller, voters, t: 0, dur: D.MEETING_VOTE_TIME, stage: 'voting',
        votes: new Map(), statements: [], schedule: [], resultT: 0, outcome: null, version: 0,
      };
      const bots = U.shuffle(voters.filter(p => p.brain));
      bots.forEach((b, i) => {
        if (i < 7) m.schedule.push({ at: 0.9 + i * 1.15, type: 'say', who: b });
        const lo = this.difficulty === 'hard' ? 6 : 7;
        m.schedule.push({ at: U.rand(lo, 17), type: 'vote', who: b });
      });
      m.schedule.sort((a, b) => a.at - b.at);
      m.lastSay = bots.length ? 0.9 + Math.min(6, bots.length - 1) * 1.15 : 0;
      this.meeting = m;
      this.sfx('meeting');
    }

    castVote(voter, targetId) {
      const m = this.meeting;
      if (!m || m.stage !== 'voting') return false;
      if (!voter.alive || !m.voters.includes(voter) || m.votes.has(voter.id)) return false;
      if (targetId != null) {
        const t = this.byId(targetId);
        if (!t || !t.alive || !m.voters.includes(t) || t === voter) return false;
      }
      m.votes.set(voter.id, targetId == null ? null : targetId);
      m.version++;
      this.sfx('vote', undefined, undefined, voter.isHuman ? 1 : 0.4);
      if (voter.isHuman && targetId != null) {
        for (const p of m.voters) if (p.brain && !m.votes.has(p.id)) p.brain.hearStatement(voter, targetId, 1);
      }
      return true;
    }

    updateMeeting(dt) {
      const m = this.meeting;
      if (!m) { this.phase = this.ended ? 'ended' : 'active'; return; }
      m.t += dt;
      if (m.stage === 'voting') {
        while (m.schedule.length && m.schedule[0].at <= m.t) this.runMeetingItem(m.schedule.shift());
        const allVoted = m.voters.every(p => !p.alive || m.votes.has(p.id));
        if (m.t >= m.dur || (allVoted && m.t > m.lastSay + 0.5)) this.resolveMeeting();
      } else if (m.stage === 'result') {
        m.resultT += dt;
        if (m.resultT >= 5.5) this.endMeeting();
      }
    }

    runMeetingItem(it) {
      const m = this.meeting;
      const b = it.who;
      if (!b.alive) return;
      if (it.type === 'say') {
        const s = b.brain.makeStatement(m);
        const st = { speaker: b, text: s.text, accuse: s.accuse, strength: s.strength || 0 };
        m.statements.push(st);
        for (const p of m.voters) if (p.brain && p !== b) p.brain.hearStatement(b, st.accuse, st.strength);
        m.version++;
      } else if (it.type === 'vote' && !m.votes.has(b.id)) {
        this.castVote(b, b.brain.chooseVote(m));
      }
    }

    resolveMeeting() {
      const m = this.meeting;
      if (!m || m.stage !== 'voting') return;
      // Everyone still pending (bots who haven't voted yet) votes now.
      for (const it of m.schedule) if (it.type === 'vote' && it.who.alive && !m.votes.has(it.who.id)) this.castVote(it.who, it.who.brain.chooseVote(m));
      m.schedule = [];
      const tally = new Map();
      for (const [, tid] of m.votes) if (tid != null) tally.set(tid, (tally.get(tid) || 0) + 1);
      let max = 0, leaders = [];
      for (const [id, n] of tally) {
        if (n > max) { max = n; leaders = [id]; } else if (n === max) leaders.push(id);
      }
      m.tally = tally;
      m.stage = 'result';
      m.resultT = 0;
      m.version++;
      if (max === 0) m.outcome = { type: 'none' };
      else if (leaders.length > 1) m.outcome = { type: 'tie' };
      else {
        const v = this.byId(leaders[0]);
        m.outcome = { type: 'eject', victim: v, role: v.role };
        for (const p of this.players) if (p.brain && p !== v) p.brain.onEject(v, v.role, m.statements);
        this.eliminate(v, 'vote', null);
      }
      this.sfx('voteResult');
    }

    endMeeting() {
      this.meeting = null;
      this.phase = this.ended ? 'ended' : 'active';
      this.resetStillness();
    }

    // Used when spectating with "skip": resolve the meeting instantly.
    fastForwardMeeting() {
      const m = this.meeting;
      if (!m) return;
      if (m.stage === 'voting') {
        while (m.schedule.length) this.runMeetingItem(m.schedule.shift());
        this.resolveMeeting();
      }
      this.endMeeting();
    }

    // ---------- fx ----------
    addFx(type, x, y, o = {}) { this.fx.push(Object.assign({ type, x, y, age: 0, dur: 0.5 }, o)); }
    burst(x, y, n, colors, speed, life, g = 0) {
      n = Math.round(n * this.fxScale);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = speed * U.rand(0.3, 1);
        this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: U.rand(2, 4), life: life * U.rand(0.6, 1.2), age: 0, color: U.pick(colors), g });
      }
    }
    poof(x, y, color) {
      const n = Math.round(14 * this.fxScale) + 4;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = U.rand(40, 150);
        this.particles.push({ x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 12, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, r: U.rand(9, 18), life: U.rand(0.5, 0.9), age: 0, color: i % 4 === 0 ? color : (i % 2 ? '#f4f4f4' : '#d6d9de'), cloud: true, g: -20 });
      }
      this.burst(x, y, 10, ['#fff59a', '#ffffff', '#ffd23f'], 220, 0.6);
      this.addFx('poof', x, y, { dur: 0.6, color });
    }
  }
  return Game;
})();
