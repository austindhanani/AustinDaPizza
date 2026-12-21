// Match engine: combatants, physics, weapons, projectiles, eliminations, respawns and win logic.
import * as THREE from '../lib/three.module.min.js';
import { WEAPONS, AVATARS, BOT_NAMES, DIFFICULTIES, MATCH_TIME, KILL_TARGET, COMBATANTS, COINS_PER_KILL, RESPAWN_TIME, SPAWN_PROTECTION, RANKED_BONUS, RANKS, BOT_RANK_ODDS } from './data.js';
import { Combatant, RADIUS } from './combatant.js';
import { BotBrain } from './bot.js';
import { buildProjectile } from './models.js';
import { play } from './audio.js';
import { Save, KILLS_PER_LEVEL } from './save.js';
import { toast } from './ui.js';
import { autoShootAllowed } from './controls.js';
import { showPromotion } from './rankfx.js';
import { HALF } from './arena.js';

const STEP = 0.55;
const BOW_MIN_DRAW = 0.4; // an undrawn rapid-fire arrow: 70% damage, ~67% speed
const GRAVITY = 24;
const JUMP_V = 8.2;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), nrm = new THREE.Vector3();

// Independent weighted roll per bot using the selected difficulty's odds
function rollBotRank(diffId) {
  const odds = BOT_RANK_ODDS[diffId] || BOT_RANK_ODDS.easy;
  let r = Math.random() * 100;
  for (let i = 0; i < RANKS.length; i++) { r -= odds[i]; if (r < 0) return RANKS[i]; }
  return RANKS[odds.findLastIndex(p => p > 0)]; // guard against float rounding; never a 0% rank
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

export class Game {
  constructor({ scene, camera, viewmodel, arena, effects, controls, hud }) {
    this.scene = scene;
    this.camera = camera;
    this.vm = viewmodel;
    this.arena = arena;
    this.effects = effects;
    this.controls = controls;
    this.hud = hud;
    this.combatants = [];
    this.player = null;
    this.brains = new Map();
    this.projectiles = [];
    this.stuck = [];
    this.state = 'idle';
    this.time = 0;
    this.elapsed = 0;
    this.demo = false;
    this.onEnd = null;
    this.shake = 0;
    this.fov = 75;
    this.recoilPitch = 0;
    this.stepT = 0;
    this.lastInput = { lookDX: 0, lookDY: 0 };
    this.thinkDt = 0.15;
    this.sensitivity = 1;
    this.orbitT = 0;
    this.charShadows = true;
  }

  setCharacterShadows(on) {
    this.charShadows = on;
    for (const c of this.combatants) { c.shadows = on; c.model.traverse(o => { if (o.isMesh) o.castShadow = on; }); }
  }

  // ------------------------------------------------------------------ lifecycle
  clear() {
    for (const c of this.combatants) this.scene.remove(c.model);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const s of this.stuck) this.scene.remove(s.mesh);
    this.combatants = []; this.projectiles = []; this.stuck = []; this.brains.clear();
    this.player = null;
    this.effects.clear();
    this.state = 'idle';
    this.paused = false;
  }

  startMatch({ demo = false, ranked = false } = {}) {
    this.clear();
    this.demo = demo;
    this.ranked = !demo && ranked;
    const diff = DIFFICULTIES.find(d => d.id === Save.data.settings.difficulty) || DIFFICULTIES[0];
    this.diff = diff;
    const playerAvatar = AVATARS.find(a => a.id === Save.data.avatar) || AVATARS[0];
    const others = shuffle(AVATARS.filter(a => a.id !== playerAvatar.id));
    const names = shuffle(BOT_NAMES.slice());
    let id = 0;
    if (!demo) {
      this.player = new Combatant({ id: id++, name: Save.data.username, isPlayer: true, avatar: playerAvatar, maxHp: Save.maxHp, upgrades: Save.data.upgrades, skins: Save.data.weaponSkins, accessory: Save.data.accessory });
      this.combatants.push(this.player);
    }
    const botCount = demo ? 9 : COMBATANTS - 1;
    for (let i = 0; i < botCount; i++) {
      const b = new Combatant({ id: id++, name: names[i], isPlayer: false, avatar: others[i % others.length], maxHp: demo ? 150 : diff.botHp });
      b.rank = this.ranked ? rollBotRank(diff.id) : null; // cosmetic only: doesn't change how the bot plays
      if (!demo) { b.fireMul = diff.fireMul || 1; b.statCache.clear(); }
      this.combatants.push(b);
      this.brains.set(b, new BotBrain(b, demo ? DIFFICULTIES[2] : diff));
    }
    // Shield bubbles for spawn protection
    for (const c of this.combatants) {
      if (!c.shield) {
        c.shield = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5fe8ff, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
        c.shield.position.y = 0.95;
        c.model.add(c.shield);
      }
      c.shadows = this.charShadows;
      c.model.traverse(o => { if (o.isMesh) o.castShadow = this.charShadows; });
      this.scene.add(c.model);
    }
    // Initial spawns: shuffled distinct points
    const spawns = shuffle(this.arena.spawns.slice());
    this.combatants.forEach((c, i) => {
      const sp = spawns[i % spawns.length];
      c.pos.copy(sp);
      c.yaw = this.spawnYaw(sp);
      c.pitch = 0;
      c.hp = c.maxHp;
      c.protectUntil = 0;
    });
    if (this.player) {
      this.handColor = playerAvatar.kind === 'neon' ? playerAvatar.glow : playerAvatar.kind === 'basic' ? playerAvatar.color : AVATAR_SLEEVE[playerAvatar.kind] ?? playerAvatar.color;
      this.vm.setWeapon(0, Save.skinFor(0), this.handColor);
      this.player.firstPerson = true;
      this.player.model.visible = false;
    }
    this.time = 0;
    this.elapsed = 0;
    this.countdown = demo ? 0 : 3;
    this.lastBeep = 4;
    this.state = demo ? 'active' : 'countdown';
    this.rewardsGranted = false;
    this.rankedBonusGranted = false;
    this.statsRecorded = false;
    this.coinsFromKills = 0;
    this.result = null;
    this.rankDirty = true;
    this.ranking = this.combatants.slice();
    this.shake = 0; this.recoilPitch = 0;
    this.sensitivity = Save.data.settings.sensitivity;
    if (this.player) Save.data.stats.streak = Save.data.stats.streak || 0;
    this.hud.reset(this);
  }

  // Leaving mid-match: no win, keep earned coins, record the match as played/lost.
  abandon() {
    if (!this.demo && this.player && (this.state === 'active' || this.state === 'countdown')) this.recordStats(false, false);
    this.clear();
  }

  // ------------------------------------------------------------------ main update
  update(dt) {
    if (this.paused) return; // pause freezes the whole match: bots, projectiles and the timer
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const t = this.time;
    if (this.state === 'idle') return;

    if (this.state === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n < this.lastBeep && n > 0) { this.lastBeep = n; play('beep'); this.hud.showCountdown(n); }
      if (this.countdown <= 0) { this.state = 'active'; play('go'); this.hud.showCountdown('FIGHT!'); }
    }

    const active = this.state === 'active';
    if (active) {
      this.elapsed += dt;
      if (this.elapsed >= MATCH_TIME) { this.elapsed = MATCH_TIME; this.endMatch(); }
    }

    // Player input
    let pin = null;
    if (this.player) {
      pin = this.controls.read();
      this.lastInput = pin;
      const p = this.player;
      const zoomK = this.fov / 75;
      const sens = 0.0022 * this.sensitivity * zoomK;
      p.yaw -= pin.lookDX * sens;
      p.pitch -= pin.lookDY * sens * (Save.data.settings.invertY ? -1 : 1);
      // recoil recovery
      if (this.recoilPitch > 0) { const r = Math.min(this.recoilPitch, dt * 0.25); this.recoilPitch -= r; p.pitch -= r * 0.6; }
      p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch));
      const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      // local (mx right, mz forward) -> world
      pin.wishX = pin.mx * cy - pin.mz * sy;
      pin.wishZ = -pin.mx * sy - pin.mz * cy;
      if (!active || !p.alive) { pin.wishX = pin.wishZ = 0; pin.jump = false; pin.fire = pin.firePressed = false; }
      else this.autoShoot(pin, dt);
    }

    if (this.state === 'active' || this.state === 'countdown') {
      for (const c of this.combatants) {
        let inp;
        if (c.isPlayer) inp = pin;
        else {
          if (!active) { c.vel.x = c.vel.z = 0; this.simulate(c, IDLE, dt); continue; }
          inp = this.brains.get(c).update(this, dt);
        }
        if (!c.alive) {
          if (active && t >= c.respawnAt) this.respawn(c);
          continue;
        }
        this.simulate(c, inp, dt);
        if (active) this.updateWeapon(c, inp, dt);
      }
      this.separate();
      if (active) this.updateProjectiles(dt);
      if (this.rankDirty || ((t * 2) | 0) !== this.lastRankTick) { this.rank(); this.lastRankTick = (t * 2) | 0; }
    }

    // Models & shields
    for (const c of this.combatants) {
      c.updateModel(dt, t);
      if (c.shield) c.shield.visible = c.alive && c.protectedNow(t) && active;
    }
    for (let i = this.stuck.length - 1; i >= 0; i--) {
      const s = this.stuck[i];
      if (t > s.until) { this.scene.remove(s.mesh); this.stuck.splice(i, 1); }
    }
    this.updateCamera(dt);
    this.effects.update(dt);
    this.hud.update(this, dt);
  }

  // Auto shoot (touch screens only): once the crosshair has been on a reachable, visible enemy for the
  // chosen reaction time, hold fire for the player. The FIRE button keeps working as normal.
  autoShoot(pin, dt) {
    const st = Save.data.settings;
    this.autoOn = autoShootAllowed() && st.autoShoot;
    if (!this.autoOn) { this.autoT = 0; return; }
    const p = this.player, w = p.weapon();
    const eye = p.eye(v1), dir = p.aimDir(v2);
    const reach = w.type === 'melee' ? w.range + 0.5 : w.range;
    const wall = this.arena.raycast(eye, dir, reach);
    const hit = this.rayCombatants(eye, dir, wall, p, 0.12);
    const onTarget = hit && !hit.c.protectedNow(this.time);
    this.autoT = onTarget ? (this.autoT || 0) + dt : 0;
    if (onTarget && this.autoT >= (st.autoShootDelay || 0.5)) { pin.fire = true; pin.firePressed = true; }
  }

  // ------------------------------------------------------------------ physics
  simulate(c, inp, dt) {
    const ground = c.onGround;
    c.crouching = !!inp.crouch && ground;
    const w = c.weapon();
    let speed = 6.4;
    if (c.crouching) speed = 3.3;
    else if (inp.sprint && !inp.ads) speed = 8.8;
    if (inp.ads && c.isPlayer && w.type !== 'melee' && !w.charge) speed *= 0.7;
    if (w.charge && c.wstate.charging) speed *= 0.75;
    const dx = inp.wishX * speed, dz = inp.wishZ * speed;
    const accel = (ground ? 55 : 14) * dt;
    const ax = dx - c.vel.x, az = dz - c.vel.z;
    const al = Math.hypot(ax, az);
    if (al > accel) { c.vel.x += ax / al * accel; c.vel.z += az / al * accel; } else { c.vel.x = dx; c.vel.z = dz; }
    if (inp.jump && ground && !c.crouching) {
      c.vel.y = JUMP_V; c.onGround = false;
      if (c.isPlayer) play('jump', 0.6);
    }
    c.vel.y -= GRAVITY * dt;

    const hs = Math.hypot(c.vel.x, c.vel.z) * dt;
    const steps = Math.max(1, Math.ceil(hs / 0.25));
    for (let i = 0; i < steps; i++) {
      c.pos.x += c.vel.x * dt / steps;
      c.pos.z += c.vel.z * dt / steps;
      this.arena.collide(c.pos, RADIUS, c.pos.y, STEP);
    }
    c.pos.y += c.vel.y * dt;
    const h = this.arena.heightAt(c.pos.x, c.pos.z);
    if (c.pos.y <= h) {
      if (!ground && c.vel.y < -9 && c.isPlayer) play('land', 0.7);
      c.pos.y = h; c.vel.y = 0; c.onGround = true;
    } else if (ground && c.vel.y <= 0 && c.pos.y - h < 0.5) {
      c.pos.y = h; c.vel.y = 0; c.onGround = true; // stick to ramps / small drops
    } else c.onGround = false;
    const lim = HALF - RADIUS;
    c.pos.x = Math.max(-lim, Math.min(lim, c.pos.x));
    c.pos.z = Math.max(-lim, Math.min(lim, c.pos.z));

    if (c.isPlayer && c.onGround) {
      const sp = Math.hypot(c.vel.x, c.vel.z);
      if (sp > 1) { this.stepT -= dt * sp / 6.4; if (this.stepT <= 0) { this.stepT = 0.4; play('step', 0.7); } }
    }
  }

  separate() {
    const cs = this.combatants;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i]; if (!a.alive) continue;
      for (let j = i + 1; j < cs.length; j++) {
        const b = cs[j]; if (!b.alive) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dz * dz, min = RADIUS * 2;
        if (d2 < min * min && d2 > 1e-6 && Math.abs(a.pos.y - b.pos.y) < 1.6) {
          const d = Math.sqrt(d2), push = (min - d) / 2;
          a.pos.x -= dx / d * push; a.pos.z -= dz / d * push;
          b.pos.x += dx / d * push; b.pos.z += dz / d * push;
        }
      }
    }
  }

  // ------------------------------------------------------------------ weapons
  updateWeapon(c, inp, dt) {
    const w = c.weapon(), s = c.wstate, t = this.time;
    if (s.reloading && t >= s.reloadEnd) {
      s.reloading = false; s.ammo = w.mag;
      if (c.isPlayer) play('reloadDone', 0.8);
    }
    if (inp.reload && w.mag > 0 && s.ammo < w.mag && !s.reloading) this.startReload(c);
    if (w.mag > 0 && s.ammo <= 0 && !s.reloading && s.burstLeft === 0) this.startReload(c);
    if (s.pendingMelee && t >= s.pendingMelee) { s.pendingMelee = 0; this.meleeHit(c, w); }
    if (c.isPlayer && inp.firePressed) s.buffer = t + 0.2;

    if (w.charge) {
      // Bow: aim (RMB / AIM) draws the string; fire (LMB / FIRE) shoots, rapidly while held.
      // Each arrow uses the current draw, then the draw starts over.
      if (inp.ads) {
        if (!s.charging && c.isPlayer) play('bowDraw', 0.8);
        s.charging = true;
        s.charge = Math.min(w.charge, s.charge + dt);
      } else { s.charging = false; s.charge = 0; }
      if ((inp.fire || t <= (s.buffer || 0)) && t >= s.nextFire) {
        s.buffer = 0;
        this.fireShot(c, w, Math.max(BOW_MIN_DRAW, s.charge / w.charge), inp);
        s.charge = 0; s.nextFire = t + w.interval;
      }
      return;
    }
    if (s.burstLeft > 0 && t >= s.burstNext) {
      if (s.ammo > 0) { this.fireShot(c, w, 1, inp); s.burstLeft--; s.burstNext = t + w.burstGap; }
      else s.burstLeft = 0;
    }
    if (s.reloading || t < s.nextFire) return;
    let trigger;
    if (w.type === 'melee' || w.auto) trigger = inp.fire;
    else if (c.isPlayer) trigger = inp.fire || t <= (s.buffer || 0); // holding fire keeps shooting every weapon
    else trigger = inp.firePressed;
    if (!trigger) return;
    s.buffer = 0;
    if (w.mag > 0 && s.ammo <= 0) { if (c.isPlayer) play('empty'); this.startReload(c); return; }
    if (w.type === 'melee') {
      s.nextFire = t + w.interval;
      s.pendingMelee = t + 0.12;
      c.swingT = 0.35;
      c.protectUntil = 0;
      if (c.isPlayer) { this.vm.fire(w); play(w.sound); }
      else this.playAt(w.sound, c.pos);
      return;
    }
    if (w.burst) {
      s.burstLeft = Math.min(w.burst, s.ammo) - 1;
      s.burstNext = t + w.burstGap;
      s.nextFire = t + w.interval + w.burstGap * w.burst;
      this.fireShot(c, w, 1, inp);
      return;
    }
    s.nextFire = t + w.interval;
    this.fireShot(c, w, 1, inp);
  }

  startReload(c) {
    const w = c.weapon(), s = c.wstate;
    s.reloading = true; s.reloadStart = this.time; s.reloadEnd = this.time + w.reload; s.burstLeft = 0;
    if (c.isPlayer) play('reload', 0.9); else this.playAt('reload', c.pos, 0.4);
  }

  muzzleOf(c, out) {
    if (c.isPlayer) return this.vm.muzzleWorld(out, this.camera);
    if (c.weaponModel) { c.model.updateMatrixWorld(true); return out.setFromMatrixPosition(c.weaponModel.userData.muzzle.matrixWorld); }
    return c.eye(out);
  }

  fireShot(c, w, chargeK, inp) {
    const s = c.wstate, t = this.time;
    c.protectUntil = 0;
    if (w.mag > 0) s.ammo--;
    s.lastFire = t;
    c.recoilT = 0.12;
    const eye = c.eye(v1);
    const dir = c.aimDir(v2);
    const moving = Math.hypot(c.vel.x, c.vel.z) > 2 || !c.onGround;
    let spread = w.spread * (moving ? 1.5 : 1) * (c.crouching ? 0.75 : 1);
    if (c.isPlayer && inp.ads) spread *= w.scopedSpread !== undefined ? 0 : 0.55;
    if (spread > 0) {
      // random direction inside a cone
      const r = spread * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
      const up = Math.abs(dir.y) > 0.99 ? v3.set(1, 0, 0) : v3.set(0, 1, 0);
      const right = v4.crossVectors(dir, up).normalize();
      const up2 = up.crossVectors(right, dir).normalize();
      dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up2, Math.sin(a) * r).normalize();
    }
    const muzzle = this.muzzleOf(c, new THREE.Vector3());
    if (c.isPlayer) {
      play(w.sound);
      this.vm.fire(w);
      const kick = w.recoil * (0.7 + Math.random() * 0.5);
      c.pitch += kick; this.recoilPitch += kick * 0.5;
      c.yaw += (Math.random() - 0.5) * w.recoil * 0.4;
    } else this.playAt(w.sound, c.pos);

    if (w.type === 'hitscan') {
      const wt = this.arena.raycast(eye, dir, w.range, nrm);
      const hit = this.rayCombatants(eye, dir, wt, c, 0);
      const end = eye.clone().addScaledVector(dir, hit ? hit.t : wt);
      if (w.god) {
        this.effects.tracer(muzzle, end, 0xffe066, 0.16, 0.35);
        this.effects.tracer(muzzle, end, 0xffffff, 0.05, 0.3);
        this.effects.godBlast(end);
        this.effects.flash(muzzle, 0xfff3a0, 0.2, 0.6, 0.2);
      } else {
        this.effects.tracer(muzzle, end, w.tracer || 0xffe9a0, w.beam ? 0.035 : 0.018, w.beam ? 0.09 : 0.06);
        this.effects.muzzle(muzzle, w.beam ? w.tracer : 0xffd27a, w.beam ? 0.07 : 0.1);
      }
      if (hit) { this.effects.blood(end); this.applyDamage(hit.c, c, w.dmg, end); }
      else if (wt < w.range) { this.effects.impact(end, nrm); if (c.isPlayer || end.distanceTo(this.listener()) < 15) this.playAt('impact', end, 0.6); }
      return;
    }
    // projectile
    const speed = w.speed * (w.charge ? 0.45 + 0.55 * chargeK : 1);
    const dmg = w.charge ? Math.round(w.dmg * (0.5 + 0.5 * chargeK)) : w.dmg;
    const mesh = buildProjectile(w.proj, w.color);
    const p = {
      owner: c, w, dmg, mesh,
      pos: eye.clone().addScaledVector(dir, 0.3),
      vel: dir.clone().multiplyScalar(speed),
      gravity: w.gravity || 0,
      splash: w.splash || 0,
      bounces: w.bounces || 0,
      radius: w.proj === 'disc' ? 0.18 : w.proj === 'rocket' ? 0.12 : 0.06,
      age: 0, life: w.range / speed + 1.2,
      offset: muzzle.clone().sub(eye),
      trail: w.proj === 'rocket' || w.proj === 'laser' || w.proj === 'grenade',
    };
    p.mesh.position.copy(muzzle);
    this.scene.add(p.mesh);
    this.projectiles.push(p);
    this.effects.muzzle(muzzle, w.color || 0xffd27a, 0.09);
  }

  rayCombatants(o, d, maxT, exclude, inflate) {
    let best = null, bt = maxT;
    for (const c of this.combatants) {
      if (c === exclude || !c.alive) continue;
      const r = RADIUS + inflate;
      const tt = rayBoxAABB(o, d, c.pos.x - r, c.pos.y, c.pos.z - r, c.pos.x + r, c.pos.y + c.height() + inflate, c.pos.z + r, bt);
      if (tt !== null && tt < bt) { bt = tt; best = c; }
    }
    return best ? { c: best, t: bt } : null;
  }

  meleeHit(c, w) {
    if (!c.alive) return;
    const eye = c.eye(v1);
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    let best = null, bd = Infinity;
    for (const o of this.combatants) {
      if (o === c || !o.alive) continue;
      const ch = o.chest(v2);
      const dx = ch.x - eye.x, dz = ch.z - eye.z, dy = ch.y - eye.y;
      const hd = Math.hypot(dx, dz);
      const reach = hd - RADIUS;
      if (reach > w.range || Math.abs(dy) > 1.8) continue;
      const dot = (dx * fx + dz * fz) / Math.max(0.01, hd);
      if (dot < w.arc && hd > 0.8) continue;
      if (!this.arena.hasLOS(eye, ch)) continue;
      if (hd < bd) { bd = hd; best = o; }
    }
    if (best) {
      const p = best.chest(new THREE.Vector3());
      this.effects.blood(p);
      this.effects.burst(p, { count: 8, colors: [0xffffff, 0xffd84d], speed: 4, size: 0.07, life: 0.3 });
      if (c.isPlayer || best.isPlayer) play('meleeHit'); else this.playAt('meleeHit', p);
      this.applyDamage(best, c, w.dmg, p);
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.vel.y -= p.gravity * dt;
      const len = p.vel.length() * dt;
      const dir = v1.copy(p.vel).normalize();
      const wt = this.arena.raycast(p.pos, dir, len, nrm);
      const hit = this.rayCombatants(p.pos, dir, wt, p.owner, p.radius);
      let remove = false;
      if (hit) {
        const at = p.pos.clone().addScaledVector(dir, hit.t);
        if (p.splash) this.explode(at, p.owner, p.dmg, p.splash, hit.c);
        else { this.effects.blood(at); this.applyDamage(hit.c, p.owner, p.dmg, at); }
        remove = true;
      } else if (wt < len) {
        const at = p.pos.clone().addScaledVector(dir, wt);
        if (p.bounces > 0) {
          p.bounces--;
          p.pos.copy(at).addScaledVector(nrm, 0.05);
          p.vel.reflect(nrm);
          this.effects.impact(at, nrm, p.w.color || 0xffffff);
          this.playAt('impact', at, 0.8);
          continue;
        }
        if (p.splash) this.explode(at.addScaledVector(dir, -0.1), p.owner, p.dmg, p.splash, null);
        else {
          this.effects.impact(at, nrm, p.w.color || 0xffe0a0);
          if (p.w.proj === 'arrow' || p.w.proj === 'bolt') {
            p.mesh.position.copy(at);
            this.stuck.push({ mesh: p.mesh, until: this.time + 4 });
            if (this.stuck.length > 30) this.scene.remove(this.stuck.shift().mesh);
            this.projectiles.splice(i, 1);
            continue;
          }
        }
        remove = true;
      } else {
        p.pos.addScaledVector(p.vel, dt);
        if (p.age > p.life) { if (p.splash) this.explode(p.pos, p.owner, p.dmg, p.splash, null); remove = true; }
      }
      if (remove) { this.scene.remove(p.mesh); this.projectiles.splice(i, 1); continue; }
      // visuals: blend from muzzle to the true path
      const k = Math.max(0, 1 - p.age / 0.15);
      p.mesh.position.copy(p.pos).addScaledVector(p.offset, k);
      p.mesh.lookAt(v2.copy(p.mesh.position).add(p.vel));
      if (p.mesh.userData.spin) p.mesh.userData.spin.rotation.y += dt * 25;
      if (p.trail && Math.random() < this.effects.quality) {
        const col = p.w.proj === 'laser' ? p.w.color : p.w.proj === 'rocket' ? 0xffa030 : 0x999999;
        this.effects.spawn(p.mesh.position, v3.set((Math.random() - 0.5) * 0.5, 0.3, (Math.random() - 0.5) * 0.5), col, p.w.proj === 'rocket' ? 0.14 : 0.06, 0.35, -1, 1);
      }
    }
  }

  explode(pos, owner, dmg, radius, direct) {
    this.effects.explosion(pos, radius);
    this.playAt('explosion', pos, 1.2);
    const lp = this.listener();
    const ld = lp.distanceTo(pos);
    if (ld < radius * 3) this.shake = Math.max(this.shake, 0.35 * (1 - ld / (radius * 3)));
    const from = pos.clone(); from.y += 0.3;
    for (const c of this.combatants) {
      if (c === owner || !c.alive) continue;
      if (c === direct) { this.applyDamage(c, owner, dmg, pos); continue; }
      const ch = c.chest(v3);
      const d = ch.distanceTo(pos);
      if (d > radius) continue;
      if (!this.arena.hasLOS(from, ch)) continue;
      this.applyDamage(c, owner, dmg * (1 - 0.6 * d / radius), ch.clone());
    }
  }

  // ------------------------------------------------------------------ damage & eliminations
  applyDamage(target, attacker, amount, at) {
    if (!target.alive || this.state !== 'active' || target === attacker) return;
    const t = this.time;
    if (target.protectedNow(t)) {
      this.effects.flash(target.chest(v4).clone(), 0x5fe8ff, 0.6, 1.2, 0.15);
      if (attacker.isPlayer) this.hud.damageNumber(at || target.chest(v4), 'SHIELD', false, true);
      return;
    }
    if (target.isPlayer && !attacker.isPlayer) amount *= this.diff.playerDmg || 1; // easier difficulties soften bot damage to you
    amount = Math.max(1, Math.round(amount));
    const dealt = Math.min(amount, target.hp);
    target.hp -= amount;
    attacker.damage += dealt;
    target.lastAttacker = attacker;
    target.lastHurtAt = t;
    const brain = this.brains.get(target);
    if (brain) brain.onDamaged(attacker, this);
    const killed = target.hp <= 0;
    if (attacker.isPlayer) {
      this.hud.hitMarker(killed);
      const hp = target.eye(v4).clone(); hp.y += 0.35;
      this.hud.damageNumber(hp, amount, killed);
      play('hit');
    }
    if (target.isPlayer) {
      const ang = Math.atan2(attacker.pos.x - target.pos.x, attacker.pos.z - target.pos.z) - target.yaw;
      this.hud.hurt(ang, amount / target.maxHp);
      play('hurt', 0.8);
    }
    this.rankDirty = true;
    if (killed) this.eliminate(target, attacker);
  }

  eliminate(v, k) {
    if (!v.alive) return; // never credit the same elimination twice
    const t = this.time;
    v.hp = 0;
    v.alive = false;
    v.deathTime = t;
    v.respawnAt = t + RESPAWN_TIME;
    v.deaths++;
    v.killedBy = k;
    v.vel.set(0, 0, 0);
    v.wstate.charging = false; v.wstate.burstLeft = 0; v.wstate.pendingMelee = 0;
    const usedIndex = k.weaponIndex;
    const usedWeapon = WEAPONS[usedIndex];
    k.kills++;
    k.weaponIndex = (k.weaponIndex + 1) % WEAPONS.length; // God Staff wraps back to the Assault Rifle
    k.resetWeaponState();
    const next = WEAPONS[k.weaponIndex];
    if (!k.isPlayer) k.equipModel();
    this.effects.killEffect(v.pos, k.isPlayer ? Save.effectFor(usedIndex) : 'sparks'); // the effect equipped on the weapon that got the kill
    this.hud.killFeed(k, v, usedWeapon.name);
    if (k.isPlayer) {
      Save.data.stats.kills++;
      if (Save.data.stats.kills % KILLS_PER_LEVEL === 0) toast(`⬆ LEVEL UP! You're now LV ${Save.level}`);
      for (const skin of Save.recordWeaponKill(usedIndex)) {
        toast(`🏆 ${skin.name.toUpperCase()} WRAP UNLOCKED for the ${usedWeapon.name}!`);
        setTimeout(() => play('buy'), 300);
      }
      if (this.ranked) {
        // ranked kills only count in ranked matches; a promotion plays its animation right away
        const promoted = Save.addRankedKill();
        if (promoted) showPromotion(promoted, { rankedKills: Save.data.rankedKills, inMatch: true });
      }
      Save.data.stats.streak++;
      const modeSt = Save.modeStats(this.ranked);
      modeSt.streak++; modeSt.bestStreak = Math.max(modeSt.bestStreak, modeSt.streak);
      Save.data.stats.bestStreak = Math.max(Save.data.stats.bestStreak, Save.data.stats.streak);
      const ms = Save.modeStats(this.ranked);
      ms.kills++;
      ms.coinsEarned += COINS_PER_KILL;
      Save.earn(COINS_PER_KILL); // also saves
      this.coinsFromKills += COINS_PER_KILL;
      play('kill');
      setTimeout(() => play('equip'), 120);
      this.vm.setWeapon(k.weaponIndex, Save.skinFor(k.weaponIndex), this.handColor);
      if (k.kills < KILL_TARGET) this.hud.notify('ELIMINATION!', `NEXT WEAPON: ${next.name.toUpperCase()}`, next.god ? '#ffd84d' : '#4dff88', `+${COINS_PER_KILL} COINS`);
    } else if (!v.isPlayer) {
      this.playAt('death', v.pos, 0.3);
    }
    if (v.isPlayer) {
      Save.data.stats.deaths++;
      Save.modeStats(this.ranked).deaths++;
      Save.data.stats.streak = 0;
      Save.modeStats(this.ranked).streak = 0;
      Save.save();
      play('death');
      this.hud.death(k, usedWeapon.name);
    }
    this.rankDirty = true;
    if (k.kills >= KILL_TARGET && this.state === 'active') this.endMatch();
  }

  respawn(c) {
    const sp = this.pickSpawn(c);
    c.pos.copy(sp);
    c.vel.set(0, 0, 0);
    c.hp = c.maxHp;
    c.alive = true;
    c.onGround = true;
    c.protectUntil = this.time + SPAWN_PROTECTION;
    c.yaw = this.spawnYaw(sp);
    c.pitch = 0;
    c.resetWeaponState();
    c.model.scale.setScalar(1);
    c.parts.body.rotation.x = 0;
    if (c.isPlayer) {
      this.vm.setWeapon(c.weaponIndex, Save.skinFor(c.weaponIndex), this.handColor);
      this.hud.respawned();
      this.recoilPitch = 0;
    } else {
      c.equipModel();
      this.brains.get(c).reset();
    }
  }

  pickSpawn(c) {
    const t = this.time;
    const enemies = this.combatants.filter(o => o !== c && o.alive);
    const scored = this.arena.spawns.map(sp => {
      let minD = Infinity;
      for (const e of enemies) { const d = e.pos.distanceTo(sp); if (d < minD) minD = d; }
      if (sp.usedAt && t - sp.usedAt < 2.5) minD -= 30;
      return { sp, minD };
    }).sort((a, b) => b.minD - a.minD);
    const eyeP = new THREE.Vector3();
    const top = scored.slice(0, 8);
    shuffle(top);
    top.sort((a, b) => (b.minD > 14) - (a.minD > 14));
    for (const { sp } of top) {
      eyeP.set(sp.x, sp.y + 1.6, sp.z);
      let seen = false;
      for (const e of enemies) {
        if (e.pos.distanceTo(sp) > 28) continue;
        if (this.arena.hasLOS(e.eye(v3), eyeP)) { seen = true; break; }
      }
      if (!seen) { sp.usedAt = t; return sp; }
    }
    const sp = scored[0].sp;
    sp.usedAt = t;
    return sp;
  }

  // Face the most open direction, preferring the arena centre
  spawnYaw(sp) {
    const eye = v1.set(sp.x, sp.y + 1.6, sp.z);
    const toCentre = Math.atan2(sp.x, sp.z);
    let best = toCentre, bestScore = -Infinity;
    for (let i = 0; i < 12; i++) {
      const yaw = toCentre + (i - 6) / 12 * Math.PI * 2;
      const d = v2.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      const open = this.arena.raycast(eye, d, 40);
      const score = Math.min(open, 25) - Math.abs(i - 6) * 0.6;
      if (score > bestScore) { bestScore = score; best = yaw; }
    }
    return best;
  }

  rank() {
    this.ranking = this.combatants.slice().sort((a, b) => b.kills - a.kills || Math.round(b.damage) - Math.round(a.damage) || a.id - b.id);
    this.rankDirty = false;
  }

  // ------------------------------------------------------------------ match end
  endMatch() {
    if (this.state === 'ended') return;
    this.state = 'ended';
    this.rank();
    if (this.demo) { setTimeout(() => { if (this.demo && this.state === 'ended') this.startMatch({ demo: true }); }, 2500); return; }
    const top = this.ranking[0];
    const winners = this.ranking.filter(c => c.kills === top.kills && Math.round(c.damage) === Math.round(top.damage));
    const victory = winners.includes(this.player);
    const shared = winners.length > 1;
    let bonus = 0;
    if (victory && !this.rewardsGranted) {
      this.rewardsGranted = true;
      bonus = this.diff.bonus;
      Save.modeStats(this.ranked).coinsEarned += bonus;
      Save.earn(bonus);
    }
    const levels = this.recordStats(victory);
    let rankedBonus = 0;
    if (this.ranked && !this.rankedBonusGranted) {
      this.rankedBonusGranted = true; // +10 for every completed ranked match, win or lose
      rankedBonus = RANKED_BONUS;
      Save.modeStats(true).coinsEarned += rankedBonus;
      Save.earn(rankedBonus);
    }
    this.result = {
      victory, shared, winners, winner: winners[0],
      rank: this.ranking.indexOf(this.player) + 1,
      kills: this.player.kills, deaths: this.player.deaths, damage: Math.round(this.player.damage),
      duration: this.elapsed, coinsFromKills: this.coinsFromKills, bonus, rankedBonus, total: this.coinsFromKills + bonus + rankedBonus,
      ranked: this.ranked, rankedKills: Save.data.rankedKills, rankNow: Save.rank,
      difficulty: this.diff, ranking: this.ranking.slice(), levels, level: Save.level,
      byKills: top.kills >= KILL_TARGET,
    };
    this.controls.unlock();
    this.hud.matchOver(this.result);
    play(victory ? 'victory' : 'defeat');
    const result = this.result;
    setTimeout(() => { if (this.result === result) this.onEnd?.(result); }, 1800); // skip if another match started meanwhile
  }

  // Returns the levels gained this match
  recordStats(victory, finished = true) {
    if (this.statsRecorded || !this.player) return 0;
    this.statsRecorded = true;
    const st = Save.data.stats;
    if (finished) {
      st.matches++;
      st.finished++;
      if (victory) st.wins++; else st.losses++;
    } else st.abandoned++; // leaving early doesn't count as a match or a loss, so win rate is untouched
    st.bestMatchKills = Math.max(st.bestMatchKills, this.player.kills);
    st.timePlayed += Math.round(this.elapsed);
    st.damage += Math.round(this.player.damage);
    const ms = Save.modeStats(this.ranked);
    if (finished) { ms.matches++; if (victory) ms.wins++; else ms.losses++; } else ms.abandoned++;
    ms.bestMatchKills = Math.max(ms.bestMatchKills, this.player.kills);
    ms.timePlayed += Math.round(this.elapsed);
    ms.damage += Math.round(this.player.damage);
    const before = st.kills - this.player.kills;
    const levels = (finished ? 1 : 0) + Math.floor(st.kills / KILLS_PER_LEVEL) - Math.floor(before / KILLS_PER_LEVEL);
    Save.save();
    return levels;
  }

  // ------------------------------------------------------------------ camera & audio helpers
  listener() { return this.camera.position; }

  playAt(name, pos, vol = 1) {
    const l = this.camera.position;
    const d = l.distanceTo(pos);
    const att = Math.pow(Math.max(0, 1 - d / 70), 1.6) * vol * 0.9;
    if (att < 0.03) return;
    const rx = Math.cos(this.camYaw || 0), rz = -Math.sin(this.camYaw || 0);
    const pan = Math.max(-1, Math.min(1, ((pos.x - l.x) * rx + (pos.z - l.z) * rz) / Math.max(1, d)));
    play(name, att, pan * 0.8);
  }

  updateCamera(dt) {
    const cam = this.camera;
    let targetFov = 75;
    const p = this.player;
    if (this.demo || !p) {
      // spectator orbit for the menu background
      this.orbitT += dt * 0.08;
      cam.position.set(Math.sin(this.orbitT) * 40, 22, Math.cos(this.orbitT) * 40);
      cam.lookAt(0, 2, 0);
      this.camYaw = this.orbitT;
    } else if (p.alive || this.state === 'countdown') {
      p.eye(cam.position);
      cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
      this.camYaw = p.yaw;
      const w = p.weapon();
      const ads = this.lastInput.ads && w.type !== 'melee' && !w.god && !w.charge && p.alive; // the Bow draws instead of zooming
      if (ads) targetFov = w.zoom || 58;
      this.scoped = ads && !!w.zoom;
    } else {
      // death cam: rise above and look at the killer
      const k = Math.min(1, (this.time - p.deathTime) / 0.8);
      const from = v1.copy(p.pos); from.y += 1.6 + k * 3;
      from.x += Math.sin(p.yaw) * k * 3; from.z += Math.cos(p.yaw) * k * 3;
      cam.position.copy(from);
      const look = p.killedBy && p.killedBy.alive ? p.killedBy.chest(v2) : v2.copy(p.pos);
      cam.lookAt(look);
      this.scoped = false;
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      cam.position.x += (Math.random() - 0.5) * this.shake * 0.6;
      cam.position.y += (Math.random() - 0.5) * this.shake * 0.6;
    }
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 14);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    if (p && !this.demo) {
      const w = p.weapon(), s = p.wstate;
      this.vm.update(dt, {
        speed: Math.hypot(p.vel.x, p.vel.z), onGround: p.onGround, lookDX: this.lastInput.lookDX || 0, lookDY: this.lastInput.lookDY || 0,
        ads: this.lastInput.ads && p.alive, scoped: this.scoped, alive: p.alive && this.state !== 'ended',
        reloadK: s.reloading ? (this.time - s.reloadStart) / (s.reloadEnd - s.reloadStart) : -1,
        charge: w.charge ? s.charge / w.charge : 0, ammo: s.ammo, ready: this.time >= s.nextFire,
      });
    }
  }
}

const IDLE = { wishX: 0, wishZ: 0, jump: false, crouch: false, sprint: false, fire: false, firePressed: false, reload: false, ads: false };
const AVATAR_SLEEVE = { spy: 0x1d1f27, ninja: 0x15161b, warrior: 0xe0a878, knight: 0xb9c0cc, king: 0x6a2bb8, queen: 0xd6336c, chef: 0xf7f7f7, robot: 0x8d99a8, pirate: 0xf2ece0, astronaut: 0xf0f0f0, skeleton: 0x101014, superhero: 0x1f4fd8, banana: 0x5a3a12 };

function rayBoxAABB(o, d, x0, y0, z0, x1, y1, z1, maxT) {
  let tmin = 0, tmax = maxT;
  const dd = [d.x, d.y, d.z], oo = [o.x, o.y, o.z], lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dd[i]) < 1e-9) { if (oo[i] < lo[i] || oo[i] > hi[i]) return null; continue; }
    let t1 = (lo[i] - oo[i]) / dd[i], t2 = (hi[i] - oo[i]) / dd[i];
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return tmin;
}
