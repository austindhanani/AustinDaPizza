'use strict';
// Bot brains. A bot only knows what it has perceived: what it saw (line of
// sight + range), what it heard (gunshots), and what was said in meetings.
// It never reads other players' secret roles.
CL.Brain = (function () {
  const U = CL.U, D = CL.DATA, M = CL.Map;
  const NOTE_RANK = { kill: 6, bomb: 6, shot: 5, armed: 5, knife: 4, near: 2, accused: 1, liar: 1 };

  class Brain {
    constructor(c, g) {
      this.c = c; this.g = g; this.d = g.D; this.p = c.personality;
      this.susp = Object.create(null);
      this.certain = Object.create(null);
      this.notes = Object.create(null);
      this.seen = Object.create(null);
      this.visible = [];
      this.knownSheriff = null;
      this.trusted = Object.create(null); // ids seen holding the Sheriff's blue gun or a Doctor's white gun
      this.goal = null;
      this.mode = 'wander';
      this.dwellUntil = 0;
      this.paceSwitch = 0; this.paceDir = 1;
      this.nextPerceive = U.rand(0, this.d.perceive);
      this.alert = null;
      this.fleeUntil = 0;
      this.lastX = c.x; this.stuckT = 0;
      this.climbDir = 0;
      // sheriff
      this.target = null; this.readyAt = 0; this.mistakeAt = U.rand(12, 25); this.holdFire = false;
      // murderer
      this.lastKillT = 0; this.redisguiseAt = 0; this.nextAttackAt = U.rand(...this.d.firstKill);
      this.useGun = false; this.witnesses = 0; this.aimReadyAt = 0;
      this.exposedTo = Object.create(null); // who may have seen me attack (murderer only)
      // doctor
      this.reviveAt = null;
      this.calledFor = Object.create(null);
    }
    get t() { return this.g.time; }

    addSusp(id, amt, type) {
      if (id === this.c.id || amt <= 0) return;
      if (this.trusted[id]) return; // seen with the blue or white gun: never suspected
      if (NOTE_RANK[type] >= 4) this.evidenceT = Object.assign(this.evidenceT || {}, { [id]: this.t });
      this.susp[id] = Math.min(100, (this.susp[id] || 0) + amt);
      const o = this.g.byId(id);
      const cur = this.notes[id];
      if (!cur || NOTE_RANK[type] >= NOTE_RANK[cur.type]) {
        this.notes[id] = { type, room: o ? M.roomAt(o.x, o.f).name : '', t: this.t };
      }
    }

    trust(id) {
      this.trusted[id] = true;
      delete this.susp[id]; delete this.certain[id]; delete this.notes[id];
    }

    // ---------- perception ----------
    perceive() {
      const g = this.g, c = this.c, d = this.d;
      this.visible.length = 0;
      for (const o of g.players) {
        if (o === c || !o.alive) continue;
        if (!g.canSee(c, o, d.sight)) continue;
        this.visible.push(o);
        this.seen[o.id] = { x: o.x, f: o.f, t: g.time };
        const w = o.visibleWeapon(g.time);
        if (w === 'sheriffGun' || w === 'medicGun') {
          // A blue or white gun marks the Sheriff or a Doctor: trust them completely.
          if (w === 'sheriffGun') this.knownSheriff = o.id;
          this.trust(o.id);
        } else if ((w === 'gun' || w === 'knife' || w === 'bomb') && c.role !== 'murderer' && Math.random() < d.notice) {
          this.addSusp(o.id, 95, 'armed');
          this.certain[o.id] = true;
        }
      }
      // Curious bots notice fresh dog tags and go look.
      if (this.p === 'curious' && !this.alert) {
        for (const tag of g.dogtags) {
          if (g.time - tag.t < 12 && g.canSeePoint(c, tag.x, tag.y - 10, d.sight)) {
            this.alert = { x: tag.x, f: tag.f, t: g.time, danger: false };
            break;
          }
        }
      }
      // Easy bots forget what they saw after a while.
      if (d.memory && this.evidenceT) {
        for (const id in this.certain) {
          if (g.time - (this.evidenceT[id] || 0) > d.memory) { delete this.certain[id]; this.susp[id] = Math.min(this.susp[id] || 0, 35); }
        }
      }
      // Slowly forget weak suspicions (never certainties).
      for (const id in this.susp) {
        if (this.certain[id]) continue;
        this.susp[id] = Math.max(0, this.susp[id] - d.suspDecay * d.perceive);
      }
    }

    onEvent(e) {
      const c = this.c, g = this.g, d = this.d;
      if (!c.alive) return;
      if (e.actor === c && c.role === 'murderer' && (e.type === 'shot' || e.type === 'swing' || e.type === 'kill')) {
        // Remember who was in a position to see me (their facing is observable).
        for (const o of g.players) {
          if (o !== c && o !== e.victim && o.alive && g.canSee(o, c, 1100)) this.exposedTo[o.id] = g.time;
        }
        return;
      }
      if (e.type === 'shot' || e.type === 'swing') {
        if (e.actor === c) return;
        if (e.type === 'shot') {
          const sameFloor = !c.climbing && Math.abs(e.y - c.y) < 140;
          if (Math.hypot(e.x - c.x, e.y - c.y) < (sameFloor ? 1300 : 650)) this.alert = { x: e.x, f: e.f, t: g.time, danger: true };
        }
        // A disguised quick attack is a blur: far less likely to be noticed.
        if (g.canSeePoint(c, e.actor.x, e.actor.y - 40, d.sight) && Math.random() < d.notice * (e.quick ? 0.3 : 1)) {
          if (e.kind === 'sheriff') this.knownSheriff = e.actor.id;
          else if (e.kind === 'murder' && c.role !== 'murderer') {
            this.addSusp(e.actor.id, e.type === 'shot' ? 85 : 75, e.type === 'shot' ? 'shot' : 'knife');
            this.certain[e.actor.id] = true;
          }
        }
      } else if (e.type === 'plant') {
        if (e.actor !== c && c.role !== 'murderer' && g.canSeePoint(c, e.actor.x, e.actor.y - 40, d.sight) && Math.random() < d.notice) {
          this.addSusp(e.actor.id, 100, 'bomb');
          this.certain[e.actor.id] = true;
        }
      } else if (e.type === 'boom') {
        if (Math.hypot(e.x - c.x, e.y - c.y) < 1400) this.alert = { x: e.x, f: e.f, t: g.time, danger: true };
      } else if (e.type === 'kill') {
        if (e.victim === c || e.actor === c) return;
        const seeActor = g.canSeePoint(c, e.actor.x, e.actor.y - 40, d.sight);
        const seeVictim = g.canSeePoint(c, e.x, e.y - 40, d.sight);
        if (seeActor || seeVictim) this.alert = { x: e.x, f: e.f, t: g.time, danger: true };
        if (seeActor && e.method === 'sheriff') this.knownSheriff = e.actor.id;
        else if (seeActor && e.method !== 'medic' && c.role !== 'murderer' && Math.random() < Math.max(d.notice, 0.8)) {
          this.addSusp(e.actor.id, 100, 'kill');
          this.certain[e.actor.id] = true;
        }
      } else if (e.type === 'death') {
        if (e.victim === c) return;
        delete this.susp[e.victim.id];
        if (c.role === 'murderer') return;
        // Who did I see near the spot shortly before an attack happened there?
        if (e.cause === 'knife' || e.cause === 'gun') {
          for (const id in this.seen) {
            if (+id === e.victim.id || (e.killer && this.certain[id])) continue;
            const s = this.seen[id];
            if (g.time - s.t < 7 && s.f === e.f && Math.abs(s.x - e.x) < 320) {
              this.addSusp(+id, 22 * (this.p === 'curious' ? 1.2 : 1), 'near');
            }
          }
        }
      }
    }

    // ---------- main update ----------
    update(dt) {
      const c = this.c;
      if (!c.alive) return;
      if (this.t >= this.nextPerceive) {
        this.perceive();
        this.nextPerceive = this.t + this.d.perceive * U.rand(0.8, 1.2);
        this.think();
      }
      this.act();
      this.steer(dt);
    }

    think() {
      const r = this.c.role;
      if (r !== 'murderer' && this.dodgeBombs()) return;
      if (r === 'murderer') this.thinkMurderer();
      else if (r === 'sheriff') this.thinkSheriff();
      else this.thinkCivilian();
      if (!this.goal && this.t >= this.dwellUntil) this.wander();
    }

    // Run from any live bomb in view.
    dodgeBombs() {
      const c = this.c, g = this.g;
      if (c.climbing) return false;
      for (const b of g.bombs) {
        if (b.f !== c.f || Math.abs(b.x - c.x) > D.BOMB.radius + 140) continue;
        if (!g.canSeePoint(c, b.x, b.y - 10, this.d.sight, true)) continue;
        this.mode = 'flee';
        this.fleeUntil = this.t + 2;
        this.goal = this.fleeGoal(b.x);
        return true;
      }
      return false;
    }

    wander() {
      const c = this.c, g = this.g;
      let p = null;
      if (this.p === 'cautious' && Math.random() < 0.6) {
        // Stick near other people for safety.
        const ids = Object.keys(this.seen).filter(id => {
          const o = g.byId(+id);
          return o && o.alive && (this.susp[id] || 0) < 35 && g.time - this.seen[id].t < 20;
        });
        if (ids.length) { const s = this.seen[U.pick(ids)]; p = { f: s.f, x: U.clamp(s.x + U.rand(-120, 120), M.MINX, M.MAXX) }; }
      }
      if (!p && this.p !== 'curious' && Math.random() < 0.45) p = M.randomPoint(c.f);
      if (!p) p = M.randomPoint();
      this.goal = p;
      this.mode = 'wander';
    }

    thinkCivilian() {
      const c = this.c, g = this.g, d = this.d;
      const fleeT = d.fleeAll ? 30 : this.p === 'cautious' ? 40 : this.p === 'brave' ? 75 : 60;
      const range = d.fleeAll ? 700 : this.p === 'cautious' ? 650 : 480;
      let threat = null, td = Infinity;
      for (const o of this.visible) {
        const w = o.visibleWeapon(g.time);
        const armed = w === 'gun' || w === 'knife' || w === 'bomb';
        const s = this.susp[o.id] || 0;
        const dd = Math.abs(o.x - c.x);
        if ((armed || s >= fleeT) && dd < range && dd < td) { threat = o; td = dd; }
      }
      if (threat) {
        this.mode = 'flee';
        this.fleeUntil = this.t + (this.p === 'cautious' ? 5 : 3);
        this.goal = this.fleeGoal(threat.x);
      } else if (this.mode === 'flee' && this.t < this.fleeUntil) {
        // keep running
      } else if (this.alert && !this.alert.handled && this.t - this.alert.t < 6) {
        this.alert.handled = true;
        const investigate = !this.alert.danger || (!d.fleeAll && (this.p === 'curious' || (this.p === 'brave' && Math.random() < 0.5)));
        if (investigate) { this.mode = 'investigate'; this.goal = { f: this.alert.f, x: U.clamp(this.alert.x + U.rand(-80, 80), M.MINX, M.MAXX) }; }
        else if (this.alert.f === c.f && !c.climbing) { this.mode = 'flee'; this.fleeUntil = this.t + 3; this.goal = this.fleeGoal(this.alert.x); }
      } else if (this.mode === 'flee') {
        this.mode = 'wander';
        this.goal = null;
      }

      // Witnessed something damning? Maybe call an emergency meeting.
      if (c.role !== 'sheriff') {
        for (const id in this.certain) {
          if (this.calledFor[id]) continue;
          const o = g.byId(+id);
          if (!o || !o.alive) continue;
          this.calledFor[id] = true;
          if (Math.random() < d.meetingChance * (this.p === 'cautious' ? 1.2 : 1)) {
            this.meetingPlan = { id: +id, at: this.t + U.rand(...d.meetingDelay) };
          }
        }
        // Call the planned meeting only once the delay passes, if it still seems needed.
        const mp = this.meetingPlan;
        if (mp && this.t >= mp.at) {
          this.meetingPlan = null;
          const o = g.byId(mp.id);
          if (o && o.alive && this.certain[mp.id]) g.requestMeeting(c);
        }
      }
      if (c.role === 'doctor') {
        this.thinkDoctor();
        // Doctors only fire their slow blaster at someone they are certain about.
        let tg = null;
        for (const o of this.visible) if (this.certain[o.id] && (this.susp[o.id] || 0) >= 90) { tg = o; break; }
        if (tg !== this.target) { this.target = tg; this.readyAt = tg ? this.t + U.rand(...d.react) : Infinity; }
        this.holdFire = tg ? Math.random() < d.bystanderCheck && this.lineHasBystander(tg) : false;
      }
    }

    fleeGoal(fromX) {
      const c = this.c;
      if (c.climbing) return this.goal;
      const away = c.x >= fromX ? 1 : -1;
      const gx = U.clamp(c.x + away * 700, M.MINX, M.MAXX);
      if (Math.abs(gx - c.x) < 160) {
        // Cornered: take a ladder to another floor.
        const floors = [c.f - 1, c.f + 1].filter(f => f >= 0 && f < M.NF);
        return M.randomPoint(U.pick(floors));
      }
      return { f: c.f, x: gx };
    }

    thinkDoctor() {
      const c = this.c, g = this.g, d = this.d;
      if (c.heals <= 0) { this.reviveAt = null; return; }
      const dead = g.players.filter(p => !p.alive && p.role !== 'murderer' && p !== c);
      if (!dead.length) { this.reviveAt = null; return; }
      if (this.reviveAt === null) {
        this.reviveAt = this.t + (Math.random() < d.doctorForget ? 20 : U.rand(...d.doctorDelay));
        return;
      }
      if (this.t < this.reviveAt) return;
      const sheriffDown = this.knownSheriff != null && dead.some(p => p.id === this.knownSheriff);
      const aliveCount = g.players.filter(p => p.alive).length;
      if (d.reserve && c.heals === 1 && dead.length < 2 && !sheriffDown && aliveCount > 4) {
        this.reviveAt = this.t + 5;
        return;
      }
      // Prefer the known sheriff, then people I trust, then the most recent fall.
      const ranked = dead
        .filter(p => (this.susp[p.id] || 0) < 80)
        .sort((a, b) => {
          const sa = (a.id === this.knownSheriff ? -1000 : 0) + (this.susp[a.id] || 0) - a.stats.deathT * 0.01;
          const sb = (b.id === this.knownSheriff ? -1000 : 0) + (this.susp[b.id] || 0) - b.stats.deathT * 0.01;
          return sa - sb;
        });
      const target = ranked[0];
      if (target) g.revive(c, target);
      this.reviveAt = null;
    }

    thinkSheriff() {
      const c = this.c, g = this.g, d = this.d;
      let best = null, bs = 0;
      for (const id in this.susp) {
        const o = g.byId(+id);
        if (!o || !o.alive || o === c) continue;
        if (this.susp[id] > bs) { bs = this.susp[id]; best = o; }
      }
      let target = best && bs >= d.sheriffThresh ? best : null;
      // Easy/medium sheriffs occasionally act on a hunch (this is how mistakes happen).
      if (!target && this.t >= this.mistakeAt) {
        this.mistakeAt = this.t + U.rand(15, 30);
        if (best && bs >= 15 && Math.random() < d.mistake) this.hunch = best;
      }
      if (!target && this.hunch && this.hunch.alive) target = this.hunch;
      if (target !== this.target) { this.target = target; this.readyAt = Infinity; }
      if (target) {
        const vis = this.visible.includes(target);
        if (vis) {
          if (this.readyAt === Infinity) this.readyAt = this.t + U.rand(...d.react);
          this.mode = 'engage';
          const side = c.x < target.x ? -1 : 1;
          this.goal = { f: target.f, x: U.clamp(target.x + side * 260, M.MINX, M.MAXX) };
          // Bystander check: would the bullet hit someone else first?
          this.holdFire = Math.random() < d.bystanderCheck && this.lineHasBystander(target);
        } else {
          this.readyAt = Infinity;
          this.mode = 'hunt';
          const s = this.seen[target.id];
          if (s && (!this.goal || this.goal.hunt !== s.t)) this.goal = { f: s.f, x: s.x, hunt: s.t };
        }
        return;
      }
      this.mode = this.mode === 'investigate' ? 'investigate' : 'wander';
      if (this.alert && !this.alert.handled && this.t - this.alert.t < 8) {
        this.alert.handled = true;
        this.mode = 'investigate';
        this.goal = { f: this.alert.f, x: this.alert.x };
      }
    }

    lineHasBystander(target) {
      const c = this.c, g = this.g;
      const x1 = c.x, y1 = c.y - 38, x2 = target.x, y2 = target.y - 35;
      for (const o of g.players) {
        if (o === c || o === target || !o.alive) continue;
        if (U.segRect(x1, y1, x2, y2, o.x - 15, o.y - 66, 30, 66) >= 0) return true;
      }
      return false;
    }

    thinkMurderer() {
      const c = this.c, g = this.g, d = this.d;
      if (!c.disguised && this.t >= this.redisguiseAt) g.toggleDisguise(c);
      if (c.mag < D.GUN.mag && !c.reloadUntil && !this.visible.length) g.startReload(c);
      const sh = this.knownSheriff != null ? g.byId(this.knownSheriff) : null;
      const exposed = !c.disguised || this.t - this.lastKillT < 10;
      if (sh && sh.alive && this.visible.includes(sh) && Math.abs(sh.x - c.x) < 500 && exposed && !(d === D.DIFF.hard && this.target === sh)) {
        this.mode = 'flee';
        this.goal = this.fleeGoal(sh.x);
        this.target = null;
        return;
      }
      if (g.timeLeft() < 90) this.nextAttackAt = Math.min(this.nextAttackAt, this.t + 2.5);
      if (this.t < this.nextAttackAt) {
        if (this.mode !== 'wander') { this.mode = 'wander'; this.goal = null; }
        this.target = null;
        return;
      }
      const tgt = this.target;
      const lost = !tgt || !tgt.alive || (!this.visible.includes(tgt) && this.t - ((this.seen[tgt.id] || {}).t || -99) > 8);
      if (lost) this.pickTarget();
      if (this.target) {
        this.mode = 'hunt';
        const vis = this.visible.includes(this.target);
        const s = this.seen[this.target.id];
        // Approach the target's back (its facing is observable).
        if (vis) this.goal = { f: this.target.f, x: U.clamp(this.target.x - this.target.facing * 34, M.MINX, M.MAXX) };
        else if (s) this.goal = { f: s.f, x: s.x };
        this.witnesses = this.countWitnesses(this.target);
      } else if (this.mode === 'hunt') {
        this.mode = 'wander'; this.goal = null;
      }
    }

    countWitnesses(target) {
      const c = this.c, g = this.g;
      let n = 0;
      for (const o of g.players) {
        if (o === c || o === target || !o.alive) continue;
        // Anyone with line of sight could turn around, unless they are clearly walking away.
        const walkingAway = Math.abs(o.input.move) === 1 && Math.sign(o.input.move) !== Math.sign(c.x - o.x);
        if (g.canSee(o, c, this.d.caution, !walkingAway)) n++;
      }
      return n;
    }

    pickTarget() {
      const c = this.c, g = this.g, d = this.d;
      let best = null, bs = -Infinity;
      for (const o of this.visible) {
        let s = -Math.abs(o.x - c.x) - 350 * this.countWitnesses(o);
        if (o.id === this.knownSheriff) s += d === D.DIFF.hard ? 250 : -200;
        // Smarter murderers go after anyone who may have seen them.
        if (d !== D.DIFF.easy && this.exposedTo[o.id] != null && g.time - this.exposedTo[o.id] < 60) s += 700;
        if (s > bs) { bs = s; best = o; }
      }
      if (!best) {
        let bt = -Infinity;
        for (const id in this.seen) {
          const o = g.byId(+id);
          const s = this.seen[id];
          if (o && o.alive && g.time - s.t < 15 && s.t > bt) { bt = s.t; best = o; }
        }
      }
      this.target = best;
      this.useGun = Math.random() < d.gunPref;
      this.aimReadyAt = this.t + U.rand(...d.react);
    }

    onKilled() {
      const d = this.d;
      this.lastKillT = this.t;
      this.nextAttackAt = this.t + U.rand(...d.killCooldown);
      this.redisguiseAt = this.t + U.rand(...d.redisguise);
      this.target = null;
      this.mode = 'wander';
      this.goal = M.randomPoint();
    }

    // Per-frame combat decisions (cheap checks only).
    act() {
      const c = this.c, g = this.g, d = this.d;
      if (c.climbing) return;
      if (c.role === 'doctor') {
        const tg = this.target;
        if (!tg || !tg.alive || this.holdFire || this.t < this.readyAt || this.t < c.nextFire) return;
        if (tg.climbing || tg.f !== c.f || Math.abs(tg.x - c.x) > 600 || !g.canSee(c, tg, d.sight)) return;
        const e = d.aimErr;
        g.attack(c, tg.x + U.rand(-e, e) * 0.5, tg.y - 34 + U.rand(-e, e) * 0.6);
        return;
      }
      if (c.role === 'sheriff') {
        const tg = this.target;
        if (this.mode !== 'engage' || !tg || !tg.alive || this.holdFire) return;
        if (this.t < this.readyAt || this.t < c.nextFire) return;
        if (tg.climbing || tg.f !== c.f || Math.abs(tg.x - c.x) > 720) return;
        if (!g.canSee(c, tg, d.sight)) return;
        const e = d.aimErr;
        g.attack(c, tg.x + U.rand(-e, e) * 0.5 + (tg.input.move * tg.speedPx * Math.abs(tg.x - c.x) / D.SHERIFF_GUN.bulletSpeed), tg.y - 34 + U.rand(-e, e) * 0.6);
        this.readyAt = this.t + U.rand(...d.react) * 0.5;
      } else if (c.role === 'murderer') {
        const tg = this.target;
        if (this.mode !== 'hunt' || !tg || !tg.alive) return;
        if (tg.climbing || tg.f !== c.f) return;
        // Running out of time makes the murderer take bigger risks.
        const left = g.timeLeft();
        const rush = left < 60 ? 2 : left < 120 ? 1 : 0;
        const tol = d.witnessTol + rush + Math.floor((this.t - Math.max(this.lastKillT, this.nextAttackAt)) / d.patience);
        const dist = Math.abs(tg.x - c.x);
        if (dist > 560) return;
        // Re-check witnesses right before striking, not just on the last think tick.
        this.witnesses = this.countWitnesses(tg);
        if (this.witnesses > tol) return;
        if (dist < 48) {
          // Careful murderers wait until the victim is facing away.
          const facingMe = tg.facing * (c.x - tg.x) > -12;
          const careful = d !== D.DIFF.easy && this.t - this.nextAttackAt < d.patience * (d === D.DIFF.hard ? 1 : 0.5);
          if (c.weapon !== 'knife') g.equip(c, 'knife');
          else if (this.t >= c.nextKnife && !(careful && facingMe)) g.attack(c, tg.x, tg.y - 35);
        } else if ((this.useGun || tg.brain && tg.brain.mode === 'flee') && dist < 520 && this.t >= this.aimReadyAt) {
          if (c.weapon !== 'gun') { g.equip(c, 'gun'); return; }
          if (c.reloadUntil || this.t < c.nextFire || c.mag <= 0) return;
          if (!g.canSee(c, tg, 900)) return;
          const e = d.aimErr;
          g.attack(c, tg.x + U.rand(-e, e) * 0.6, tg.y - 34 + U.rand(-e, e) * 0.6);
          this.aimReadyAt = this.t + U.rand(0.25, 0.6);
        }
      }
    }

    // ---------- movement ----------
    steer(dt) {
      const c = this.c;
      c.input.move = 0; c.input.climb = 0;
      if (c.climbing) { c.input.climb = this.climbDir || -1; return; }
      const goal = this.goal;
      if (!goal) {
        // Idle pacing so bots look alive (and innocents never stand still).
        if (this.t >= this.paceSwitch) { this.paceDir *= -1; this.paceSwitch = this.t + U.rand(0.35, 0.8); }
        c.input.move = this.paceDir * 0.4;
      } else if (goal.f === c.f) {
        const dx = goal.x - c.x;
        if (Math.abs(dx) > 6) c.input.move = Math.sign(dx);
        else { this.goal = null; this.dwellUntil = this.t + U.rand(0.4, 2.4); }
      } else {
        const L = M.ladderToward(c.f, goal.f, c.x, goal.x);
        if (!L) { this.goal = null; return; }
        const dx = L.x - c.x;
        if (Math.abs(dx) > 10) c.input.move = Math.sign(dx);
        else { this.climbDir = goal.f < c.f ? -1 : 1; c.input.climb = this.climbDir; }
      }
      // Stuck detection: if trying to move but not moving, pick something else.
      if (c.input.move !== 0 && Math.abs(c.x - this.lastX) < 0.2) {
        this.stuckT += dt;
        if (this.stuckT > 1.2) { this.stuckT = 0; this.goal = M.randomPoint(); }
      } else this.stuckT = 0;
      // Innocents must keep moving: nudge if dangerously still.
      if (c.role === 'innocent' && c.stillT > 2.5 && c.input.move === 0 && c.input.climb === 0) c.input.move = this.paceDir;
      this.lastX = c.x;
    }

    // ---------- meetings ----------
    makeStatement(m) {
      const c = this.c, g = this.g, d = this.d;
      const alive = m.voters.filter(p => p.alive && p !== c);
      if (c.role === 'murderer') {
        const accuser = m.statements.find(s => s.accuse === c.id);
        if (accuser && accuser.speaker.alive && Math.random() < (d === D.DIFF.hard ? 0.9 : 0.6)) {
          return { accuse: accuser.speaker.id, strength: 2, text: `${accuser.speaker.name} is lying! I saw ${accuser.speaker.name} sneaking around the ${U.pick(M.rooms).name} right before it happened.` };
        }
        const pool = alive.filter(p => p.id !== this.knownSheriff && !this.trusted[p.id]);
        if (pool.length && Math.random() < (d === D.DIFF.easy ? 0.5 : 0.35)) {
          const v = U.pick(pool);
          return { accuse: v.id, strength: 1, text: `I think ${v.name} was acting shady near the ${U.pick(M.rooms).name}.` };
        }
        return { accuse: null, text: U.pick(['I didn\'t see anything. Let\'s not rush this.', 'No idea. I was alone the whole time.', 'Could be anyone. Stay sharp.']) };
      }
      let best = null, bs = 0;
      for (const p of alive) { const s = this.susp[p.id] || 0; if (s > bs) { bs = s; best = p; } }
      if (best && bs >= 25 && this.notes[best.id]) {
        const n = this.notes[best.id];
        const room = n.room || 'facility';
        const T = {
          kill: [`I SAW ${best.name} take someone out in the ${room}!`, 3],
          bomb: [`${best.name} planted a BOMB in the ${room}!`, 3],
          armed: [`${best.name} was carrying a red weapon in the ${room}!`, 3],
          shot: [`${best.name} fired a red gun in the ${room}!`, 3],
          knife: [`${best.name} swung a knife at someone in the ${room}!`, 3],
          near: [`${best.name} was near the ${room} when someone went down.`, 1],
          accused: [`I agree, ${best.name} seems suspicious.`, 1],
          liar: [`${best.name} accused an innocent last time. Suspicious.`, 1],
        }[n.type] || [`${best.name} seems suspicious.`, 1];
        return { accuse: best.id, strength: T[1], text: T[0] };
      }
      if (alive.length && Math.random() < d.mistake) {
        const v = U.pick(alive);
        return { accuse: v.id, strength: 1, text: `Something about ${v.name} feels off to me.` };
      }
      if (this.alert && this.t - this.alert.t < 30 && this.alert.danger) return { accuse: null, text: `I heard gunfire near the ${M.roomAt(this.alert.x, this.alert.f).name}, but I didn't see who.` };
      const lines = {
        cautious: ['I didn\'t see anything. Let\'s stick together.', 'I\'ve been hiding near people. Nothing to report.'],
        brave: ['Nothing on my end. Whoever it is, we\'ll find them.', 'I was patrolling. Clean so far.'],
        curious: ['No solid leads yet. Keep your eyes open.', 'I checked a few rooms. Nothing conclusive.'],
      };
      return { accuse: null, text: U.pick(lines[this.p]) };
    }

    hearStatement(speaker, accuseId, strength) {
      const c = this.c;
      if (speaker === c || accuseId == null) return;
      if (accuseId === c.id) {
        if (c.role !== 'murderer') this.addSusp(speaker.id, 18, 'liar');
        return;
      }
      if (this.certain[speaker.id]) return;
      const trust = 1 - Math.min(1, (this.susp[speaker.id] || 0) / 60);
      this.addSusp(accuseId, strength * 12 * trust * this.d.gullible, 'accused');
    }

    chooseVote(m) {
      const c = this.c, d = this.d;
      const cands = m.voters.filter(p => p.alive && p !== c);
      if (!cands.length) return null;
      // Never vote out someone seen with the blue or white gun.
      const pickable = cands.filter(p => !this.trusted[p.id]);
      const randomPick = () => (pickable.length ? U.pick(pickable) : U.pick(cands)).id;
      if (c.role === 'murderer') {
        // Blend in: vote with the loudest accusation that isn't me.
        const counts = {};
        for (const s of m.statements) if (s.accuse != null && s.accuse !== c.id) counts[s.accuse] = (counts[s.accuse] || 0) + s.strength;
        for (const [vid, tid] of m.votes) if (tid != null && tid !== c.id) counts[tid] = (counts[tid] || 0) + 1;
        let best = null, bs = 0;
        for (const id in counts) { const o = this.g.byId(+id); if (o && o.alive && counts[id] > bs) { bs = counts[id]; best = o; } }
        if (best) return best.id;
        return Math.random() < 0.5 ? null : randomPick();
      }
      let best = null, bs = 0;
      for (const p of cands) { const s = this.susp[p.id] || 0; if (s > bs) { bs = s; best = p; } }
      if (best && bs >= d.voteThresh) return Math.random() < d.mistake ? randomPick() : best.id;
      if (this.p === 'cautious' && Math.random() < 0.75) return null;
      if (Math.random() < d.mistake * 2) return randomPick();
      return null;
    }

    // After an ejection: if the ejected player was not the murderer, distrust weak accusers.
    onEject(victim, role, statements) {
      if (role === 'murderer' || this.c.role === 'murderer') return;
      for (const s of statements) {
        if (s.accuse === victim.id && s.speaker !== this.c && s.strength < 3) this.addSusp(s.speaker.id, 12, 'liar');
      }
    }

    onRevived() {
      this.goal = null; this.mode = 'wander'; this.reviveAt = null; this.target = null;
      this.climbDir = 0;
    }
  }
  return Brain;
})();
