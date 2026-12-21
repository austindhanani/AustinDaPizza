/* Core fight engine: loop, collisions, damage, effects, rendering, HUD, fight states. */
PF.Game = (function () {
  const C = PF.CONFIG, A = PF.Art, E = PF.Ent;
  const { W, H, GROUND, PLATFORMS } = A;
  const STEP = 1 / 60;

  let canvas, ctx, g = null, rafId = null, lastTs = 0, acc = 0;
  let hud = {};

  // ===================================================================
  //  Fight object (the "g" passed to every entity)
  // ===================================================================
  function createFight(bossId) {
    const save = PF.Save.data;
    const slots = PF.Progress.equippedList();
    const cp = PF.Progress.checkpointFor(bossId);
    const f = {
      bossId, info: PF.bossById(bossId), t: 0, state: 'intro', stateT: 0, fightTime: 0,
      dm: PF.bossDamageMult(bossId), q: A.Q,
      hazards: [], allyFx: [], particles: [], texts: [], decals: [], ambient: [], enemyList: [],
      shakeAmt: 0, shakeT: 0, flashCol: null, flashT: 0, flashMax: 0, hitstop: 0, slowmo: 1,
      icyT: 0, antiGravT: 0, darkT: 0, gravityMult: 1, inSoftZone: false, playerPath: [],
      stats: { damageDealt: 0, damageTaken: 0, abilities: 0 },
      checkpointStart: cp, paused: false, lastDotSfx: 0,
    };
    f.player = new PF.Player(slots, save.maxHp);
    f.boss = new PF.Bosses.Boss(bossId, f, cp || PF.bossMaxHp(bossId));
    f.enemyList.push(f.boss);
    f.background = A.buildArena(f.info.theme, A.Q);
    f.theme = A.THEMES[f.info.theme];
    initAmbient(f);
    Object.assign(f, FX);
    return f;
  }

  // Methods available to entities/scripts as g.xxx
  const FX = {
    D(base) { return Math.max(1, Math.round(base * this.dm)); },
    sfx(n) { PF.Audio.play(n); },
    shake(a, d) { if (!PF.Save.data.settings.screenShake) return; this.shakeAmt = Math.max(this.shakeAmt, a); this.shakeT = Math.max(this.shakeT, d); },
    flash(col, d) { this.flashCol = col; this.flashT = d; this.flashMax = d; },
    text(x, y, s, col, size) { this.texts.push(new E.FloatText(x, y, s, col, size)); if (this.texts.length > 40) this.texts.shift(); },
    burst(x, y, col, n, type) {
      const cnt = Math.max(1, Math.round(n * this.q.particles));
      for (let i = 0; i < cnt; i++) {
        const a = Math.random() * Math.PI * 2, sp = 80 + Math.random() * (type === 'spark' ? 520 : 300);
        this.particles.push(new E.Particle({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (type === 'feather' ? 120 : 60), color: col, type: type || 'circle',
          life: type === 'feather' ? 0.9 + Math.random() * 0.6 : type === 'smoke' ? 0.7 : 0.45 + Math.random() * 0.3,
          size: type === 'feather' ? 5 + Math.random() * 4 : type === 'smoke' ? 10 + Math.random() * 8 : type === 'star' ? 6 : type === 'coin' ? 7 : type === 'shard' ? 6 : 3 + Math.random() * 3,
          grav: type === 'feather' ? 160 : type === 'smoke' ? -40 : 700, drag: type === 'feather' ? 0.93 : 0.95,
        }));
      }
      if (this.particles.length > 700) this.particles.splice(0, this.particles.length - 700);
    },
    mark(x, w, dur, col) { this.decals.push({ kind: 'mark', x, w, t: 0, dur, col: col || '#ff3b3b' }); },
    lineMark(y, dir, x0, dur, col) { this.decals.push({ kind: 'line', y, dir, x0, t: 0, dur, col: col || '#ff3b3b' }); },
    arcMark(b, r, dur, col) { this.decals.push({ kind: 'arc', b, r, t: 0, dur, col: col || '#ff3b3b' }); },
    circleMark(x, y, r, dur, col) { this.decals.push({ kind: 'circle', x, y, r, t: 0, dur: Math.max(dur, 0.3), col: col || '#ff3b3b' }); },
    bandMark(y1, y2, dur, col) { this.decals.push({ kind: 'band', y1, y2, t: 0, dur, col: col || '#ff3b3b' }); },
    sweepFx(b, r, col) { this.decals.push({ kind: 'sweep', x: b.x, y: b.y - b.h * 0.55, dir: b.facing, r, t: 0, dur: 0.22, col }); },
    furySlash(x, y, k) { this.decals.push({ kind: 'fury', x, y, k, t: 0, dur: 0.25 }); },
    enemies() { return this.enemyList.filter((e) => !e.dead && e.hp > 0 && !e.untargetable && !e.hidden); },
    minionCount() { return this.enemyList.filter((e) => e.isMinion && !e.dead).length; },
    meleeHit(rect, dmg, srcX, opts) {
      if (E.rectsOverlap(rect, this.player.rect())) this.hurtPlayer(dmg, srcX, opts || {});
      if (this.q.particles > 0.5) this.decals.push({ kind: 'rect', rect, t: 0, dur: 0.12, col: '#ffffff' });
    },
    hurtPlayer(dmg, srcX, opts) {
      opts = opts || {};
      const p = this.player;
      if (this.state !== 'fight' || p.dead || dmg <= 0) return 0;
      if (opts.dot) {
        if (p.shieldT > 0 || p.invulnT > 0 || p.dashT > 0 || p.slamPhase > 0 || p.furyT >= 0 || p.ghostT > 0) return 0;
        let d = dmg * (p.ironT > 0 ? 1 - PF.pillowById('iron').ability.reduction : 1);
        d = Math.max(1, Math.round(d));
        p.hp = Math.max(0, p.hp - d); p.hurtT = Math.max(p.hurtT, 0.2);
        this.stats.damageTaken += d;
        this.text(p.x + (Math.random() - 0.5) * 30, p.y - 95, '-' + d, '#ff9a5a', 18);
        if (this.t - this.lastDotSfx > 0.25) { this.sfx('hurt'); this.lastDotSfx = this.t; }
        if (p.hp <= 0) p.dead = true;
        return d;
      }
      return p.takeHit(dmg, srcX, this, opts);
    },
    damageEnemy(e, dmg, dir, kb, opts) {
      opts = opts || {};
      if (e.dead || e.hp <= 0 || e.untargetable || this.state !== 'fight') return;
      let d = dmg;
      if (e.isBoss && e.def.onDamage) d = e.def.onDamage(e, this, d, opts);
      if (e.isBoss && e.pose === 'stun') d *= 1.25;
      const hx = opts.hitX != null ? opts.hitX : e.x - dir * e.w * 0.3;
      const hy = e.y - e.h * 0.55;
      if (d <= 0) { this.hitstop = Math.max(this.hitstop, 0.03); return; }
      d = Math.round(d);
      e.hp = Math.max(0, e.hp - d);
      this.stats.damageDealt += d;
      e.flashT = 0.09;
      const resist = e.kbResist || 0;
      if (kb) e.kbx += dir * kb * C.KNOCKBACK_SCALE * (1 - resist) * (opts.heavy ? 1.3 : 1);
      if (opts.launch) { if (!e.isBoss) e.vy = -700 * opts.launch; else if (!e.flying && e.onGround) { e.vy = -380 * opts.launch * (1 - resist); e.onGround = false; } }
      if (opts.slow) { e.slowT = opts.slow; e.slowFactor = opts.slowFactor || 0.5; this.text(e.x, e.y - e.h - 30, 'SLOWED', '#9fb3ff', 22); }
      if (opts.freeze) { e.freezeT = opts.freeze; this.text(e.x, e.y - e.h - 30, 'FROZEN!', '#bff3ff', 26); this.sfx('freeze'); this.burst(e.x, hy, '#e9fdff', 16, 'shard'); }
      const big = d >= (this.player.pillow.damage * this.player.dmgBoost * 2);
      this.text(e.x + (Math.random() - 0.5) * 40, e.y - e.h - 6, d.toLocaleString(), big ? '#ffd84a' : '#ffffff', big ? 32 : opts.quiet ? 18 : 24);
      if (!opts.quiet) {
        const pc = this.player.pillow.colors;
        this.burst(hx, hy, pc.main === '#0b0f1c' ? '#2f8bff' : pc.light, 8, 'feather');
        this.burst(hx, hy, opts.color || '#ffffff', 6, 'spark');
        this.particles.push(new E.Particle({ x: hx, y: hy, type: 'ring', size: big ? 50 : 32, color: 'rgba(255,255,255,0.9)', life: 0.22, vx: 0, vy: 0, grav: 0 }));
        this.sfx(opts.heavy || big ? 'heavyHit' : 'hit');
        this.hitstop = Math.max(this.hitstop, opts.heavy || big ? 0.085 : 0.045);
        this.shake(opts.heavy || big ? 8 : 3.5, 0.14);
      }
      if (e.hp <= 0 && !e.isBoss) { e.dead = true; this.burst(e.x, e.y - 40, '#ffe066', 14, 'star'); this.sfx('coin'); }
    },
  };

  // ===================================================================
  //  Ambient particles per theme
  // ===================================================================
  function initAmbient(f) {
    const n = Math.round(40 * f.q.ambient);
    for (let i = 0; i < n; i++) f.ambient.push(newAmbient(f, true));
  }
  function newAmbient(f, anywhere) {
    const type = f.theme.ambient;
    const a = { x: Math.random() * W, y: anywhere ? Math.random() * H : 0, vx: 0, vy: 0, s: 1 + Math.random() * 2.5, ph: Math.random() * 6, type };
    switch (type) {
      case 'embers': a.vy = -30 - Math.random() * 60; a.y = anywhere ? a.y : H + 10; break;
      case 'snow': a.vy = 40 + Math.random() * 50; a.vx = -10 - Math.random() * 20; a.y = anywhere ? a.y : -10; break;
      case 'rain': a.vy = 900 + Math.random() * 300; a.vx = -160; a.y = anywhere ? a.y : -20; break;
      case 'feathers': a.vy = 20 + Math.random() * 30; a.y = anywhere ? a.y : -10; a.s = 3 + Math.random() * 3; break;
      case 'shadow': a.vy = -15 - Math.random() * 25; a.y = anywhere ? a.y : H + 10; a.s = 6 + Math.random() * 12; break;
      case 'stars': a.vy = 0; break;
      default: a.vx = (Math.random() - 0.5) * 12; a.vy = -5 - Math.random() * 12; break;
    }
    return a;
  }
  function updateAmbient(f, dt) {
    for (let i = 0; i < f.ambient.length; i++) {
      const a = f.ambient[i];
      a.x += (a.vx + (a.type === 'feathers' || a.type === 'snow' ? Math.sin(f.t + a.ph) * 20 : 0)) * dt; a.y += a.vy * dt; a.ph += dt;
      if (a.y < -30 || a.y > H + 30 || a.x < -40 || a.x > W + 40) f.ambient[i] = newAmbient(f, false);
    }
  }
  function drawAmbient(f) {
    for (const a of f.ambient) {
      switch (a.type) {
        case 'embers': ctx.fillStyle = `rgba(255,${120 + (a.ph * 50 % 80) | 0},40,${0.5 + 0.5 * Math.sin(a.ph * 3)})`; ctx.fillRect(a.x, a.y, a.s, a.s); break;
        case 'snow': A.ellipse(ctx, a.x, a.y, a.s, a.s, 'rgba(255,255,255,0.85)'); break;
        case 'rain': ctx.strokeStyle = 'rgba(180,200,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x - 6, a.y + 22); ctx.stroke(); break;
        case 'feathers': ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.sin(a.ph) * 0.8); A.ellipse(ctx, 0, 0, a.s * 1.6, a.s * 0.5, 'rgba(255,230,242,0.7)'); ctx.restore(); break;
        case 'stars': A.ellipse(ctx, a.x, a.y * 0.8, a.s * 0.6, a.s * 0.6, `rgba(255,255,255,${0.3 + 0.7 * Math.abs(Math.sin(a.ph * 1.5))})`); break;
        case 'shadow': A.ellipse(ctx, a.x, a.y, a.s, a.s, 'rgba(70,40,140,0.12)'); break;
        case 'glitch': if (Math.sin(a.ph * 9) > 0.6) { ctx.fillStyle = a.s > 2 ? 'rgba(255,42,106,0.5)' : 'rgba(42,255,213,0.5)'; ctx.fillRect(a.x, a.y, a.s * 12, 2); } break;
        case 'sparkle': ctx.fillStyle = `rgba(255,240,180,${Math.abs(Math.sin(a.ph * 2)) * 0.8})`; A.star(ctx, a.x, a.y, a.s * 1.5, a.s * 0.5, 4, 0); ctx.fill(); break;
        default: A.ellipse(ctx, a.x, a.y, a.s * 0.8, a.s * 0.8, A.rgba(f.theme.accent, 0.25 + 0.25 * Math.sin(a.ph * 2)));
      }
    }
  }

  // ===================================================================
  //  Update
  // ===================================================================
  function update(dt) {
    const f = g;
    f.t += dt; f.stateT += dt;
    if (f.flashT > 0) f.flashT -= dt;
    if (f.shakeT > 0) { f.shakeT -= dt; if (f.shakeT <= 0) f.shakeAmt = 0; }
    updateAmbient(f, dt);
    f.particles = f.particles.filter((p) => p.update(dt));
    f.texts = f.texts.filter((t) => t.update(dt));
    f.decals = f.decals.filter((d) => (d.t += dt) < d.dur);

    if (PF.Input.consume('pause') && (f.state === 'fight' || f.state === 'intro')) { pause(); return; }

    if (f.state === 'intro') {
      updateIntro(f, dt);
      return;
    }
    if (f.hitstop > 0) { f.hitstop -= dt; return; }

    const wdt = dt * f.slowmo;
    if (f.state === 'fight') {
      f.fightTime += dt;
      f.icyT = Math.max(0, f.icyT - wdt);
      f.antiGravT = Math.max(0, f.antiGravT - wdt);
      f.darkT = Math.max(0, f.darkT - wdt);
      f.gravityMult = f.antiGravT > 0 ? 0.38 : 1;
      f.player.update(wdt, f);
      f.playerPath.push({ x: f.player.x, y: f.player.y, f: f.player.facing });
      if (f.playerPath.length > 300) f.playerPath.shift();
    }
    if (f.state === 'fight' || f.state === 'playerDying') {
      f.enemyList.forEach((e) => { if (!e.dead) e.update(wdt, f); });
      f.enemyList = f.enemyList.filter((e) => !e.dead || e.isBoss);
      f.hazards.forEach((h) => h.update(wdt, f));
      f.hazards = f.hazards.filter((h) => !h.dead);
      f.allyFx.forEach((a) => a.update(wdt, f));
      f.allyFx = f.allyFx.filter((a) => !a.dead);
    }
    if (f.state === 'fight') collide(f, wdt);

    if (f.state === 'fight') {
      if (f.boss.hp <= 0) beginBossDeath(f);
      else if (f.player.dead) { f.state = 'playerDying'; f.stateT = 0; f.slowmo = 0.4; PF.Audio.play('defeat'); f.shake(10, 0.4); }
    } else if (f.state === 'bossDying') {
      f.slowmo = f.stateT < 1.0 ? 0.3 : 1;
      if (Math.random() < 0.35) { f.burst(f.boss.x + (Math.random() - 0.5) * f.boss.w, f.boss.y - Math.random() * f.boss.h, ['#ffffff', f.info.color, '#ffe066'][Math.floor(Math.random() * 3)], 8, Math.random() < 0.5 ? 'feather' : 'spark'); if (Math.random() < 0.3) PF.Audio.play('hit'); }
      f.boss.flashT = Math.random() < 0.5 ? 0.05 : 0;
      f.player.vx *= 0.9;
      if (f.stateT > 2.3 && !f.ended) finishVictory(f);
    } else if (f.state === 'playerDying') {
      if (f.stateT > 1.6 && !f.ended) finishDefeat(f);
    }
  }

  function updateIntro(f, dt) {
    const b = f.boss, k = Math.min(1, f.stateT / 1.6);
    const style = f.info.intro;
    const home = b.flying ? { x: W - 300, y: 440 } : { x: W - 280, y: GROUND };
    b.facing = -1; b.pose = 'idle';
    b.fade = 1;
    switch (style) {
      case 'drop': b.x = home.x; b.y = k < 1 ? -200 + (home.y + 200) * Math.min(1, k * k * 1.2) : home.y; if (k >= 0.9 && !f.introImpact) { f.introImpact = true; f.shake(14, 0.4); PF.Audio.play('slam'); f.burst(b.x, GROUND - 5, '#ffffff', 24, 'smoke'); } break;
      case 'walk': b.x = W + 120 - (W + 120 - home.x) * k; b.y = home.y; b.pose = k < 1 ? 'walk' : 'idle'; b.walkPhase = f.t * 8; break;
      case 'rise': b.x = home.x; b.y = home.y; b.introClip = 1 - k; if (Math.random() < 0.6) f.burst(b.x + (Math.random() - 0.5) * b.w, GROUND, f.info.color, 2, 'smoke'); if (!f.introImpact) { f.introImpact = true; f.shake(6, 1.4); PF.Audio.play('roar'); } break;
      case 'fly': b.x = W + 300 - (W + 300 - home.x) * (1 - Math.pow(1 - k, 2)); b.y = 200 + (home.y - 200) * k; b.pose = 'fly'; break;
      case 'fade': b.x = home.x; b.y = home.y; b.fade = k; if (Math.random() < 0.5) f.burst(b.x + (Math.random() - 0.5) * 120, b.y - Math.random() * 200, '#dff7ff', 2, 'shard'); break;
      case 'teleport': b.x = home.x; b.y = home.y; b.fade = k > 0.55 ? 1 : 0; if (k > 0.5 && !f.introImpact) { f.introImpact = true; f.hazards.push(new E.Strike({ kind: 'lightning', x: b.x, w: 60, warn: 0.01, active: 0.3, dmg: 0 })); f.flash('#fff7c0', 0.3); PF.Audio.play('zap'); } break;
      case 'descend': b.x = home.x; b.y = -260 + (home.y + 260) * (1 - Math.pow(1 - k, 3)); break;
      case 'glitch': b.x = home.x; b.y = home.y; b.fade = k < 1 ? (Math.random() < 0.45 ? 0 : k) : 1; if (Math.random() < 0.5) f.burst(b.x + (Math.random() - 0.5) * 120, b.y - Math.random() * 200, Math.random() < 0.5 ? '#ff2a6a' : '#2affd5', 2, 'shard'); if (!f.introImpact && k > 0.3) { f.introImpact = true; f.flash('#ffffff', 0.2); PF.Audio.play('zap'); } break;
      case 'shadow': b.x = home.x; b.y = home.y; b.fade = k; if (Math.random() < 0.8) f.burst(b.x + (Math.random() - 0.5) * 80, b.y - Math.random() * 110, '#7b5cff', 2, 'smoke'); break;
    }
    f.player.x = 260; f.player.y = GROUND; f.player.facing = 1;
    f.hazards.forEach((h) => h.update(dt, f)); f.hazards = f.hazards.filter((h) => !h.dead);
    const skip = f.stateT > 0.6 && (PF.Input.consume('swing') || PF.Input.consume('jump') || PF.Input.consume('ability'));
    if (f.stateT > 3.0 || skip) startFight(f);
  }
  function startFight(f) {
    const b = f.boss;
    if (b.flying) { b.x = W - 300; b.y = 440; } else { b.x = W - 280; b.y = GROUND; }
    b.fade = 1; b.introClip = 0; b.pose = b.flying ? 'fly' : 'idle';
    f.state = 'fight'; f.stateT = 0; f.hazards = [];
    PF.Input.clearAll();
    hideIntroBanner();
    f.text(W / 2, 330, 'FIGHT!', '#ffffff', 64);
    PF.Audio.play('roar');
  }

  function collide(f, dt) {
    const p = f.player, pr = p.rect();
    f.inSoftZone = false;
    for (const h of f.hazards) {
      if (h.dead || h.spent) continue;
      if (h instanceof E.Zone) {
        if (!h.hits(pr)) continue;
        if (h.kind === 'soft') { f.inSoftZone = true; continue; }
        h.tickT = (h.tickT || 0) - dt;
        if (h.tickT <= 0 && h.dmg > 0) { f.hurtPlayer(h.dmg, null, { dot: true }); h.tickT = h.tick; }
        continue;
      }
      if (h.dmg <= 0) continue;
      if (!h.hits(pr)) continue;
      if (p.invulnerable && !(p.shieldT > 0)) continue;
      const taken = f.hurtPlayer(h.dmg, h.x != null ? h.x : null, { effect: h.effect, dur: h.effDur });
      if (h instanceof E.Proj) { h.dead = true; f.burst(h.x, h.y, h.color || '#fff', 8, 'circle'); }
      else if (taken > 0 || p.shieldT > 0) h.spent = true;
    }
    // boss / minion bodies
    for (const e of f.enemyList) {
      if (e.dead || e.hidden) continue;
      const er = E.enemyRect(e);
      if (!E.rectsOverlap(er, pr)) continue;
      const contact = e.isBoss ? (e.timeScale > 0 ? e.contact : 0) : e.contactDamage();
      if (contact > 0) { f.hurtPlayer(contact, e.x); continue; }
      if (e.isBoss && !e.flying && p.onGround && p.dashT <= 0) {
        const dir = Math.sign(p.x - e.x) || 1;
        p.x += dir * Math.min(Math.abs((e.w / 2 + p.w / 2) - Math.abs(p.x - e.x)), 420 * dt);
        if (p.x < p.w / 2 + 4 || p.x > W - p.w / 2 - 4) { p.x = Math.max(p.w / 2 + 4, Math.min(W - p.w / 2 - 4, p.x)); }
      }
    }
  }

  function beginBossDeath(f) {
    f.state = 'bossDying'; f.stateT = 0;
    f.hazards = []; f.decals = [];
    f.enemyList.forEach((e) => { if (e.isMinion) { e.dead = true; f.burst(e.x, e.y - 40, '#ffe066', 10, 'star'); } });
    f.boss.pose = 'stun'; f.boss.alertT = 0;
    PF.Audio.play('explosion'); f.shake(16, 1.2); f.flash('#ffffff', 0.3);
    f.text(W / 2, 260, 'K.O.!', '#ffd84a', 80);
  }
  function finishVictory(f) {
    f.ended = true;
    const res = PF.Progress.recordVictory(f.bossId, f.fightTime);
    commitStats(f);
    PF.Audio.play('victory'); PF.Audio.playMusic('victory');
    setHudVisible(false);
    PF.UI.showVictory(f.bossId, res, f);
  }
  function finishDefeat(f) {
    f.ended = true;
    PF.Progress.recordDefeat(f.bossId, f.boss.hp);
    commitStats(f);
    setHudVisible(false);
    PF.UI.showDefeat(f.bossId, f.boss.hp, f);
  }
  function recordUsage(f) {
    if (f.usageRecorded || f.state === 'intro') return;
    f.usageRecorded = true;
    PF.Progress.recordPillowsUsed([...f.player.usedPillows]);
  }
  function commitStats(f) {
    const s = PF.Save.data.stats;
    s.damageDealt += f.stats.damageDealt;
    s.playSeconds += Math.round(f.fightTime);
    PF.Save.persist();
    recordUsage(f);
  }

  // ===================================================================
  //  Render
  // ===================================================================
  function render() {
    const f = g;
    const pr = pixelRatio();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const sx = canvas.width / W;
    ctx.setTransform(sx, 0, 0, sx, 0, 0);
    if (f.shakeT > 0) ctx.translate((Math.random() - 0.5) * f.shakeAmt * 2, (Math.random() - 0.5) * f.shakeAmt * 2);
    ctx.drawImage(f.background, 0, 0, W, H);
    if (f.theme.ambient === 'rain' && f.q.bgDetail >= 1 && Math.sin(f.t * 0.7) > 0.995) { ctx.fillStyle = 'rgba(200,210,255,0.25)'; ctx.fillRect(0, 0, W, GROUND); }
    drawAmbient(f);
    // floor states
    if (f.icyT > 0) {
      const k = Math.min(1, f.icyT / 0.5);
      ctx.fillStyle = `rgba(190,235,255,${0.55 * k})`; ctx.fillRect(0, GROUND, W, 14);
      PLATFORMS.forEach((p) => { ctx.fillStyle = `rgba(210,240,255,${0.7 * k})`; ctx.fillRect(p.x, p.y, p.w, 8); });
      ctx.fillStyle = `rgba(255,255,255,${0.5 * k})`; for (let x = (f.t * 60) % 200; x < W; x += 200) ctx.fillRect(x, GROUND + 3, 60, 2);
    }
    if (f.antiGravT > 0) { ctx.fillStyle = `rgba(120,80,255,${0.12 * Math.min(1, f.antiGravT)})`; ctx.fillRect(0, 0, W, H); }
    drawDecals(f, true);
    f.hazards.forEach((h) => { if (h instanceof E.Zone) h.draw(ctx, f); });
    f.allyFx.forEach((a) => a.draw(ctx, f));
    f.hazards.forEach((h) => { if (h instanceof E.Strike && !h.fired) h.draw(ctx, f); });
    // boss (with intro effects)
    const b = f.boss;
    if (!(f.state === 'bossDying' && f.stateT > 1.8)) {
      ctx.save();
      if (f.state === 'bossDying') ctx.globalAlpha = Math.max(0, 1 - (f.stateT - 1.0) / 0.8);
      if (b.fade < 1) ctx.globalAlpha *= Math.max(0, b.fade);
      if (b.introClip > 0) { ctx.beginPath(); ctx.rect(0, 0, W, GROUND - b.h * 0 + 0); ctx.clip(); ctx.translate(0, b.h * b.introClip); }
      b.draw(ctx, f);
      ctx.restore();
    }
    f.enemyList.forEach((e) => { if (!e.isBoss && !e.dead) e.draw(ctx, f); });
    f.player.draw(ctx, f);
    f.hazards.forEach((h) => { if (!(h instanceof E.Zone) && !(h instanceof E.Strike && !h.fired)) h.draw(ctx, f); });
    drawDecals(f, false);
    if (f.darkT > 0) { // Shadow King's Eclipse: darkness with a small light around you
      const k = Math.min(1, f.darkT / 0.6, (4.5 - f.darkT) / 0.4 + 0.001);
      const px = f.player.x, py = f.player.y - 45;
      const gr = ctx.createRadialGradient(px, py, 60, px, py, 300);
      gr.addColorStop(0, 'rgba(5,2,15,0)'); gr.addColorStop(1, `rgba(5,2,15,${0.72 * Math.max(0, Math.min(1, k))})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      f.hazards.forEach((h) => { if (h instanceof E.Strike && !h.fired) h.draw(ctx, f); }); // keep warnings readable
    }
    f.particles.forEach((p) => p.draw(ctx));
    f.texts.forEach((t) => t.draw(ctx));
    if (f.flashT > 0 && f.flashCol) { ctx.globalAlpha = Math.min(0.5, f.flashT / f.flashMax * 0.5); ctx.fillStyle = f.flashCol; ctx.fillRect(-20, -20, W + 40, H + 40); ctx.globalAlpha = 1; }
    if (f.player.hp > 0 && f.player.hp / f.player.maxHp < 0.25 && f.state === 'fight') {
      const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.9);
      gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(255,0,0,${0.18 + 0.1 * Math.sin(f.t * 6)})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawDecals(f, ground) {
    for (const d of f.decals) {
      const k = d.t / d.dur, pulse = 0.5 + 0.5 * Math.sin(d.t * 22);
      if (ground && d.kind === 'mark') {
        ctx.strokeStyle = A.rgba(d.col, 0.6 + 0.4 * pulse); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(d.x, GROUND - 2, d.w / 2, 10, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = A.rgba(d.col, 0.15 + 0.25 * k); ctx.beginPath(); ctx.ellipse(d.x, GROUND - 2, d.w / 2 * k, 10 * k, 0, 0, 7); ctx.fill();
      } else if (ground && d.kind === 'line') {
        ctx.fillStyle = A.rgba(d.col, 0.15 + 0.2 * pulse);
        const x1 = d.dir > 0 ? d.x0 : 0, x2 = d.dir > 0 ? W : d.x0;
        ctx.fillRect(x1, d.y - 14, x2 - x1, 28);
        ctx.fillStyle = A.rgba(d.col, 0.7);
        for (let x = d.x0 + d.dir * 80; x > 0 && x < W; x += d.dir * 90) { ctx.beginPath(); ctx.moveTo(x, d.y - 12); ctx.lineTo(x + d.dir * 22, d.y); ctx.lineTo(x, d.y + 12); ctx.fill(); }
      } else if (ground && d.kind === 'band') {
        ctx.fillStyle = A.rgba(d.col, 0.12 + 0.18 * pulse); ctx.fillRect(0, d.y1, W, d.y2 - d.y1);
        ctx.strokeStyle = A.rgba(d.col, 0.7); ctx.setLineDash([12, 10]); ctx.lineWidth = 2; ctx.strokeRect(0, d.y1, W, d.y2 - d.y1); ctx.setLineDash([]);
      } else if (ground && d.kind === 'arc') {
        const b = d.b;
        ctx.fillStyle = A.rgba(d.col, 0.12 + 0.2 * pulse);
        ctx.beginPath(); ctx.moveTo(b.x, b.y - b.h * 0.5);
        ctx.arc(b.x, b.y - b.h * 0.5, d.r, b.facing > 0 ? -1.2 : Math.PI - 0.4 + 0.0, b.facing > 0 ? 0.4 : Math.PI + 1.2); ctx.closePath(); ctx.fill();
      } else if (ground && d.kind === 'circle') {
        ctx.strokeStyle = A.rgba(d.col, 0.5 + 0.4 * pulse); ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = A.rgba(d.col, 0.08 + 0.1 * k); ctx.fill();
      } else if (!ground && d.kind === 'sweep') {
        ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.dir, 1); A.glow(ctx, d.col, 16);
        ctx.strokeStyle = A.rgba(d.col, 0.8 * (1 - k)); ctx.lineWidth = 22 * (1 - k) + 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, d.r * 0.75, -1.3, 0.9); ctx.stroke(); A.noGlow(ctx); ctx.restore();
      } else if (!ground && d.kind === 'fury') {
        ctx.save(); ctx.translate(d.x, d.y); ctx.rotate((d.k % 2 ? 1 : -1) * 0.6 + d.k * 0.3);
        A.glow(ctx, '#2f8bff', 24);
        ctx.strokeStyle = d.k % 2 ? `rgba(5,7,13,${1 - k})` : `rgba(95,208,255,${1 - k})`; ctx.lineWidth = 16 * (1 - k) + 3;
        ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(90, 0); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 3; ctx.stroke(); A.noGlow(ctx); ctx.restore();
      } else if (!ground && d.kind === 'rect') {
        ctx.fillStyle = `rgba(255,255,255,${0.18 * (1 - k)})`; ctx.fillRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h);
      }
    }
  }

  // ===================================================================
  //  HUD (DOM)
  // ===================================================================
  function buildHud() {
    const f = g;
    hud.root = document.getElementById('hud');
    hud.pFill = document.getElementById('hud-p-fill');
    hud.pGhost = document.getElementById('hud-p-ghost');
    hud.pText = document.getElementById('hud-p-text');
    hud.bFill = document.getElementById('hud-b-fill');
    hud.bGhost = document.getElementById('hud-b-ghost');
    hud.bText = document.getElementById('hud-b-text');
    hud.bName = document.getElementById('hud-b-name');
    hud.coins = document.getElementById('hud-coins');
    hud.slots = document.getElementById('hud-slots');
    document.querySelector('.hud-player .hud-label').textContent = f.player.dmgBoost > 1 ? `YOU  ·  ⚔ ${f.player.dmgBoost}x DMG` : 'YOU';
    hud.bName.textContent = f.info.name.toUpperCase();
    hud.bName.style.color = f.info.color;
    hud.coins.textContent = PF.Save.data.coins.toLocaleString();
    hud.ghostP = 1; hud.ghostB = f.boss.hp / f.boss.maxHp;
    hud.slots.innerHTML = '';
    hud.slotEls = f.player.slots.map((id, i) => {
      const p = PF.pillowById(id);
      const el = document.createElement('div');
      el.className = 'hud-slot';
      el.innerHTML = `<div class="hud-slot-key">${i + 1}</div><canvas class="hud-slot-icon"></canvas><div class="hud-slot-info"><div class="hud-slot-name">${p.name}</div><div class="hud-slot-ab">${p.ability.name}</div></div><div class="hud-cd" title="${p.ability.name}"><span></span></div>`;
      if (f.player.slots.length > 1) el.addEventListener('pointerdown', (e) => { e.preventDefault(); f.player.switchTo(i, f); });
      hud.slots.appendChild(el);
      requestAnimationFrame(() => PF.BossArt.drawPillowPreview(el.querySelector('canvas'), id, 0, false));
      return el;
    });
    hud.slots.classList.toggle('single', f.player.slots.length === 1);
    // touch switch buttons
    const sw = document.getElementById('touch-switch');
    sw.innerHTML = '';
    if (f.player.slots.length > 1) {
      f.player.slots.forEach((id, i) => {
        const btn = document.createElement('button');
        btn.className = 'tbtn tswitch'; btn.textContent = String(i + 1);
        btn.style.setProperty('--pc', PF.pillowById(id).colors.main);
        PF.Input.bindTouchButton(btn, 'slot' + (i + 1));
        sw.appendChild(btn);
      });
    }
    // touch Quick Ability buttons (Q = next slot's ability, R = the slot after)
    hud.touchQuick = [];
    if (f.player.quick) {
      [['quick2', 'Q', 1], ['quick3', 'R', 2]].forEach(([action, label, offset]) => {
        const btn = document.createElement('button');
        btn.className = 'tbtn tswitch tquick'; btn.innerHTML = `<span>${label}</span>`;
        btn.setAttribute('aria-label', 'Quick ability ' + label);
        PF.Input.bindTouchButton(btn, action);
        sw.appendChild(btn);
        hud.touchQuick.push({ btn, offset, label });
      });
    }
    hud.touchAbility = document.getElementById('tb-ability');
    const hint = document.getElementById('hud-hint');
    const b = PF.Save.data.settings.bindings, kl = PF.keyLabel;
    hint.textContent = `${kl(b.left)}/${kl(b.right)} Move · ${kl(b.jump)} Jump · ${kl(b.swing)} Swing · ${kl(b.ability)} Ability${f.player.quick ? ` · ${kl(b.quick2)}/${kl(b.quick3)} Quick Abilities` : ''}${f.player.slots.length > 1 ? ' · 1-3 Switch' : ''} · Esc Pause`;
    hint.classList.toggle('hidden', touchEnabled()); hint.classList.remove('fade'); clearTimeout(hud.hintTimer);
    hud.hintTimer = setTimeout(() => hint.classList.add('fade'), 9000);
  }
  function updateHud() {
    const f = g; if (!f || !hud.pFill) return;
    const p = f.player, b = f.boss;
    const pk = p.hp / p.maxHp, bk = b.hp / b.maxHp;
    hud.ghostP += (pk - hud.ghostP) * 0.06; if (hud.ghostP < pk) hud.ghostP = pk;
    hud.ghostB += (bk - hud.ghostB) * 0.06; if (hud.ghostB < bk) hud.ghostB = bk;
    hud.pFill.style.width = (pk * 100).toFixed(2) + '%';
    hud.pGhost.style.width = (hud.ghostP * 100).toFixed(2) + '%';
    hud.pFill.classList.toggle('low', pk < 0.25);
    hud.pText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    hud.bFill.style.width = (bk * 100).toFixed(2) + '%';
    hud.bGhost.style.width = (hud.ghostB * 100).toFixed(2) + '%';
    hud.bText.textContent = `${Math.ceil(b.hp).toLocaleString()} / ${b.maxHp.toLocaleString()}${b.enraged ? '  ·  ENRAGED' : ''}`;
    const kb = PF.Save.data.settings.bindings, kl = PF.keyLabel;
    const keyFor = (i) => {
      if (i === p.active) return kl(kb.ability);
      if (!p.quick) return '';
      if (i === p.quickSlot(1)) return kl(kb.quick2);
      if (i === p.quickSlot(2)) return kl(kb.quick3);
      return '';
    };
    hud.slotEls.forEach((el, i) => {
      const id = p.slots[i], pil = PF.pillowById(id);
      const cd = p.cds[id] || 0, k = cd / pil.ability.cooldown;
      el.classList.toggle('active', i === p.active);
      const cdEl = el.lastChild;
      cdEl.style.setProperty('--cd', k.toFixed(3));
      cdEl.classList.toggle('ready', cd <= 0);
      cdEl.firstChild.textContent = cd > 0 ? Math.ceil(cd) : (keyFor(i) || '✓');
    });
    if (hud.touchAbility) {
      const cur = p.pillow, cd = p.cds[cur.id] || 0;
      hud.touchAbility.style.setProperty('--cd', (cd / cur.ability.cooldown).toFixed(3));
      hud.touchAbility.classList.toggle('ready', cd <= 0);
      hud.touchAbility.querySelector('span').textContent = cd > 0 ? Math.ceil(cd) : '★';
    }
    (hud.touchQuick || []).forEach((q) => {
      const i = p.quickSlot(q.offset), id = i >= 0 ? p.slots[i] : null;
      q.btn.classList.toggle('empty', !id);
      const cd = id ? p.cds[id] || 0 : 0;
      q.btn.style.setProperty('--cd', id ? (cd / PF.pillowById(id).ability.cooldown).toFixed(3) : 0);
      q.btn.classList.toggle('ready', !!id && cd <= 0);
      q.btn.firstChild.textContent = id && cd > 0 ? Math.ceil(cd) : q.label;
    });
  }
  function setHudVisible(v) {
    document.getElementById('hud').classList.toggle('hidden', !v);
    document.getElementById('touch').classList.toggle('hidden', !v || !touchEnabled());
  }
  function touchEnabled() {
    const mode = PF.Save.data.settings.touch;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  }

  function showIntroBanner(f) {
    const el = document.getElementById('intro-banner');
    const realm = f.info.realm === 'unknown';
    const list = realm ? PF.REALM_BOSSES() : PF.MAIN_BOSSES();
    const idx = list.findIndex((b) => b.id === f.bossId);
    el.style.setProperty('--bc', f.info.color);
    el.innerHTML = `<div class="ib-num">${realm ? 'THE UNKNOWN REALM · ' : 'BOSS '}${idx + 1} / ${list.length}</div><div class="ib-name">${f.info.name}</div><div class="ib-title">${f.info.title}</div>${f.checkpointStart ? `<div class="ib-cp">Checkpoint: resuming at ${f.checkpointStart.toLocaleString()} HP</div>` : ''}<div class="ib-skip">Press any action to skip</div>`;
    el.className = 'intro-banner show style-' + f.info.intro;
  }
  function hideIntroBanner() { document.getElementById('intro-banner').className = 'intro-banner'; }

  // ===================================================================
  //  Loop & lifecycle
  // ===================================================================
  function pixelRatio() {
    const q = A.Q, dpr = window.devicePixelRatio || 1;
    return q.renderScale > 1 ? Math.min(q.renderScale, Math.max(1, dpr)) : q.renderScale;
  }
  function resize() {
    if (!canvas) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const s = Math.min(vw / W, vh / H);
    const cw = Math.floor(W * s), ch = Math.floor(H * s);
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    const pr = pixelRatio();
    canvas.width = Math.max(320, Math.round(cw * pr)); canvas.height = Math.round(canvas.width * H / W);
    document.documentElement.style.setProperty('--game-w', cw + 'px');
    document.documentElement.style.setProperty('--game-h', ch + 'px');
  }
  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (!g) return;
    let dt = (ts - lastTs) / 1000; lastTs = ts;
    if (!(dt > 0)) dt = STEP;
    dt = Math.min(dt, 0.1);
    if (!g.paused) {
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 6) { update(STEP); acc -= STEP; steps++; }
      if (steps === 6) acc = 0;
    }
    render();
    updateHud();
  }

  function start(bossId) {
    canvas = canvas || document.getElementById('game');
    ctx = ctx || canvas.getContext('2d');
    A.setQuality(C.GRAPHICS[PF.Save.data.settings.graphics]);
    resize();
    g = createFight(bossId);
    PF.Input.clearAll();
    document.getElementById('game-wrap').classList.remove('hidden');
    buildHud();
    setHudVisible(true);
    showIntroBanner(g);
    PF.Audio.playMusic(bossId === 'shadow_champion' || PF.bossById(bossId).realm ? 'final' : 'battle');
    PF.Audio.play('roar');
    lastTs = performance.now(); acc = 0;
    if (!rafId) rafId = requestAnimationFrame(frame);
  }
  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null; g = null;
    hideIntroBanner();
    document.getElementById('game-wrap').classList.add('hidden');
    setHudVisible(false);
    document.getElementById('pause-menu').classList.add('hidden');
  }
  function pause() {
    if (!g || g.ended) return;
    g.paused = true; PF.Input.clearAll();
    document.getElementById('pause-menu').classList.remove('hidden');
  }
  function resume() {
    if (!g) return;
    g.paused = false; PF.Input.clearAll(); lastTs = performance.now();
    document.getElementById('pause-menu').classList.add('hidden');
  }
  function quitToMenu() {
    if (g && !g.ended && g.state !== 'intro' && g.boss.hp < g.boss.maxHp && g.boss.hp > 0) PF.Progress.saveCheckpoint(g.bossId, g.boss.hp);
    if (g && !g.ended) recordUsage(g);
    stop();
  }
  function applySettings() {
    A.setQuality(C.GRAPHICS[PF.Save.data.settings.graphics]);
    if (g) { g.q = A.Q; g.background = A.buildArena(g.info.theme, A.Q); g.ambient = []; initAmbient(g); buildHud(); setHudVisible(!g.ended); }
    resize();
  }

  window.addEventListener('resize', () => { resize(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && g && !g.paused && !g.ended) pause(); });

  return {
    start, stop, pause, resume, quitToMenu, applySettings, touchEnabled,
    get active() { return !!g && !g.paused; },
    get fight() { return g; },
    _update: (dt) => update(dt),
  };
})();
