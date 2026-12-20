/* Entities: particles, floating text, boss hazards, minions, player ability effects. */
PF.Ent = (function () {
  const A = PF.Art;
  const { GROUND, W } = A;
  const { rgba, ellipse, star, glow, noGlow, rr, shade } = A;

  // ---------- geometry ----------
  function rectsOverlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function circleRect(cx, cy, r, b) {
    const nx = Math.max(b.x, Math.min(cx, b.x + b.w)), ny = Math.max(b.y, Math.min(cy, b.y + b.h));
    return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < r * r;
  }
  function enemyRect(e) { return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h }; }

  // =====================================================================
  //  PARTICLES
  // =====================================================================
  class Particle {
    constructor(o) {
      Object.assign(this, { x: 0, y: 0, vx: 0, vy: 0, life: 0.6, size: 4, color: '#fff', type: 'circle', grav: 0, drag: 0.9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, fade: true, shrink: true }, o);
      this.max = this.life;
    }
    update(dt) {
      this.life -= dt; this.vy += this.grav * dt;
      const d = Math.pow(this.drag, dt * 60); this.vx *= d; this.vy *= d;
      this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vr * dt;
      if (this.type === 'feather') { this.vx += Math.sin(this.life * 8 + this.rot) * 30 * dt; }
      return this.life > 0;
    }
    draw(ctx) {
      const k = Math.max(0, this.life / this.max);
      ctx.globalAlpha = this.fade ? Math.min(1, k * 1.5) : 1;
      const s = this.shrink ? this.size * (0.3 + 0.7 * k) : this.size;
      switch (this.type) {
        case 'feather':
          ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rot);
          ctx.fillStyle = this.color; ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * 0.55, 0, 0, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-s * 1.6, 0); ctx.lineTo(s * 1.6, 0); ctx.stroke();
          ctx.restore(); break;
        case 'spark':
          ctx.strokeStyle = this.color; ctx.lineWidth = Math.max(1, s * 0.5); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.x - this.vx * 0.03, this.y - this.vy * 0.03); ctx.stroke(); break;
        case 'ring':
          ctx.strokeStyle = this.color; ctx.lineWidth = 3 * k + 1;
          ctx.beginPath(); ctx.arc(this.x, this.y, this.size * (1.6 - k), 0, 7); ctx.stroke(); break;
        case 'smoke':
          ellipse(ctx, this.x, this.y, this.size * (2 - k), this.size * (2 - k), this.color); break;
        case 'star':
          ctx.fillStyle = this.color; star(ctx, this.x, this.y, s, s * 0.45, 5, this.rot); ctx.fill(); break;
        case 'coin':
          ctx.save(); ctx.translate(this.x, this.y); ctx.scale(Math.cos(this.rot * 2), 1);
          ellipse(ctx, 0, 0, s, s, '#f2c230'); ellipse(ctx, 0, 0, s * 0.65, s * 0.65, '#ffe066'); ctx.restore(); break;
        case 'shard':
          ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rot); ctx.fillStyle = this.color;
          ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.5, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.5, 0); ctx.fill(); ctx.restore(); break;
        default:
          ellipse(ctx, this.x, this.y, s, s, this.color);
      }
      ctx.globalAlpha = 1;
    }
  }

  class FloatText {
    constructor(x, y, text, color, size, opts) { Object.assign(this, { x, y, text, color, size: size || 22, life: 0.9, vy: -90 }, opts || {}); this.max = this.life; }
    update(dt) { this.life -= dt; this.y += this.vy * dt; this.vy *= Math.pow(0.9, dt * 60); return this.life > 0; }
    draw(ctx) {
      const k = this.life / this.max;
      ctx.globalAlpha = Math.min(1, k * 2);
      const pop = 1 + Math.max(0, (k - 0.8)) * 2.5;
      ctx.font = `900 ${Math.round(this.size * pop)}px "Lilita One","Trebuchet MS",sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(this.text, this.x, this.y);
      ctx.fillStyle = this.color; ctx.fillText(this.text, this.x, this.y);
      ctx.globalAlpha = 1;
    }
  }

  // =====================================================================
  //  BOSS HAZARDS (hurt the player)
  // =====================================================================
  class Hazard {
    constructor(o) { Object.assign(this, { t: 0, dead: false, dmg: 10, hitOnce: true, effect: null, color: '#fff' }, o); }
    update() { }
    draw() { }
    hits() { return false; }
  }

  // Generic projectile
  class Proj extends Hazard {
    constructor(o) {
      super(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, r: 12, grav: 0, bounces: 0, life: 6, kind: 'orb', homing: 0, wallBounce: 0, spin: 0, rot: 0 }, o));
    }
    update(dt, g) {
      this.t += dt; if (this.t > this.life) { this.dead = true; return; }
      if (this.homing) {
        const p = g.player; const dx = p.x - this.x, dy = (p.y - 45) - this.y; const d = Math.hypot(dx, dy) || 1;
        const sp = Math.hypot(this.vx, this.vy) || this.speed || 200;
        this.vx += (dx / d * sp - this.vx) * this.homing * dt; this.vy += (dy / d * sp - this.vy) * this.homing * dt;
      }
      if (this.kind === 'bill') this.vy = Math.sin(this.t * 6 + this.x * 0.01) * 80 + (this.homing ? this.vy * 0.2 : 0);
      this.vy += this.grav * dt;
      this.x += this.vx * dt; this.y += this.vy * dt; this.rot += (this.spin || this.vx * 0.01) * dt;
      if (this.kind === 'snowball' && this.y + this.r >= GROUND - 1) this.r = Math.min(this.r + 10 * dt, 34);
      if (this.y + this.r > GROUND) {
        this.y = GROUND - this.r;
        if (this.onGround) { this.onGround(g, this); this.dead = true; return; }
        if (this.bounces > 0) { this.vy = -Math.abs(this.vy) * 0.78; this.bounces--; if (Math.abs(this.vy) < 120) this.vy = this.kind === 'snowball' ? 0 : -120; }
        else if (this.roll) { this.vy = 0; }
        else { this.dead = true; g.burst(this.x, this.y + this.r, this.color, 8, 'circle'); return; }
      }
      if (this.x < this.r || this.x > W - this.r) {
        if (this.wallBounce > 0) { this.vx = -this.vx; this.wallBounce--; this.x = Math.max(this.r, Math.min(W - this.r, this.x)); }
        else if (this.x < -80 || this.x > W + 80) this.dead = true;
      }
      if (this.trail && g.q.particles > 0.3 && Math.random() < g.q.particles * 0.6) g.particles.push(new Particle({ x: this.x, y: this.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.35, size: this.r * 0.5, color: this.trail }));
    }
    hits(rect) { return circleRect(this.x, this.y, this.r * 0.85, rect); }
    draw(ctx, g) {
      const r = this.r; ctx.save(); ctx.translate(this.x, this.y);
      switch (this.kind) {
        case 'cloud': {
          ctx.globalAlpha = 0.9; glow(ctx, '#b9a8ff', 14);
          for (const [x, y, s] of [[-r * 0.5, 0, 0.6], [r * 0.4, -r * 0.1, 0.7], [0, -r * 0.35, 0.65], [0, r * 0.15, 0.6]]) ellipse(ctx, x, y + Math.sin(g.t * 3 + x) * 2, r * s, r * s * 0.85, '#d9d0ff');
          noGlow(ctx); ctx.fillStyle = '#5a4aa8'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('z', 0, 5); break; }
        case 'pillow': ctx.rotate(this.rot); A.drawPillow(ctx, PF.pillowById('bed'), r * 2.4, r * 1.6, g.t); break;
        case 'fluff': {
          glow(ctx, '#ffb6d5', 10); for (let i = 0; i < 6; i++) { const a = i * 1.05 + this.rot; ellipse(ctx, Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.6, r * 0.6, i % 2 ? '#ffe3ef' : '#ffc4dd'); } noGlow(ctx); break; }
        case 'coin': ctx.scale(Math.cos(this.rot * 3), 1); glow(ctx, '#ffe066', 10); ellipse(ctx, 0, 0, r, r, '#d9a514'); ellipse(ctx, 0, 0, r * 0.75, r * 0.75, '#ffe066'); noGlow(ctx); ctx.fillStyle = '#b8860b'; ctx.font = `bold ${r * 1.2}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('$', 0, r * 0.42); break;
        case 'bill': ctx.rotate(Math.sin(this.t * 5) * 0.4); ctx.fillStyle = '#7fd08a'; ctx.strokeStyle = '#1f5a34'; ctx.lineWidth = 2; rr(ctx, -r * 1.4, -r * 0.7, r * 2.8, r * 1.4, 3); ctx.fill(); ctx.stroke(); ellipse(ctx, 0, 0, r * 0.45, r * 0.45, '#cfeed4'); ctx.fillStyle = '#1f5a34'; ctx.font = `bold ${r}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('$', 0, r * 0.35); break;
        case 'rock': ctx.rotate(this.rot); ctx.fillStyle = '#5a504a'; ctx.strokeStyle = '#1e1a18'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, rr2 = r * (0.8 + ((i * 37) % 10) / 30); ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); ctx.stroke(); break;
        case 'spear': ctx.rotate(Math.atan2(this.vy, this.vx)); ctx.strokeStyle = '#5c3a17'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(20, 0); ctx.stroke(); ctx.fillStyle = '#f0c08a'; ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(38, 0); ctx.lineTo(18, 6); ctx.fill(); break;
        case 'crescent': ctx.scale(Math.sign(this.vx) || 1, 1); glow(ctx, '#bfe4ff', 16); ctx.fillStyle = 'rgba(220,240,255,0.9)'; ctx.beginPath(); ctx.arc(0, 0, r, -1.3, 1.3); ctx.arc(-r * 0.45, 0, r * 0.85, 1.2, -1.2, true); ctx.fill(); noGlow(ctx); break;
        case 'crown': ctx.rotate(this.rot); glow(ctx, '#ffe066', 12); ctx.fillStyle = '#f2c230'; ctx.strokeStyle = '#7a5600'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r, r * 0.5); ctx.lineTo(-r, -r * 0.4); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(0, -r * 0.8); ctx.lineTo(r * 0.5, 0); ctx.lineTo(r, -r * 0.4); ctx.lineTo(r, r * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke(); noGlow(ctx); break;
        case 'shard': case 'diamond': case 'icicle': {
          ctx.rotate(Math.atan2(this.vy, this.vx) + Math.PI / 2);
          const c1 = this.kind === 'shard' ? '#3dffa0' : this.kind === 'diamond' ? '#e9fdff' : '#cfefff';
          glow(ctx, c1, 12); ctx.fillStyle = c1; ctx.strokeStyle = 'rgba(0,40,40,0.6)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(0, r * 1.4); ctx.lineTo(r * 0.55, 0); ctx.lineTo(0, -r * 1.1); ctx.lineTo(-r * 0.55, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); noGlow(ctx); break; }
        case 'snowball': { const gg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r); gg.addColorStop(0, '#ffffff'); gg.addColorStop(1, '#a9d8f0'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(60,110,150,0.5)'; ctx.lineWidth = 1.5; ctx.stroke(); break; }
        case 'lavaGlob': glow(ctx, '#ff5a1f', 16); ellipse(ctx, 0, 0, r, r, '#ff7b2a'); ellipse(ctx, -r * 0.3, -r * 0.3, r * 0.45, r * 0.45, '#ffd27a'); noGlow(ctx); break;
        case 'ball': { glow(ctx, '#ffe23d', 22); ellipse(ctx, 0, 0, r, r, 'rgba(255,240,140,0.85)'); noGlow(ctx); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { A.bolt(ctx, 0, 0, Math.cos(g.t * 9 + i * 2) * r * 1.4, Math.sin(g.t * 9 + i * 2) * r * 1.4, 6, 3); ctx.stroke(); } break; }
        case 'dark': { glow(ctx, '#7b5cff', 20); const gg = ctx.createRadialGradient(0, 0, 2, 0, 0, r); gg.addColorStop(0, '#2f8bff'); gg.addColorStop(0.5, '#3a1f8f'); gg.addColorStop(1, 'rgba(10,0,30,0.9)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); noGlow(ctx); break; }
        case 'star': ctx.rotate(this.rot); glow(ctx, '#ffd84a', 14); ctx.fillStyle = '#ffe680'; star(ctx, 0, 0, r, r * 0.45, 5, 0); ctx.fill(); noGlow(ctx); break;
        case 'goldbar': ctx.rotate(this.rot * 0.2); glow(ctx, '#ffd95a', 10); const gb = ctx.createLinearGradient(0, -r, 0, r); gb.addColorStop(0, '#fff2a8'); gb.addColorStop(1, '#a87a0c'); ctx.fillStyle = gb; ctx.strokeStyle = '#5e3f0c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r * 1.2, r * 0.5); ctx.lineTo(-r * 0.8, -r * 0.5); ctx.lineTo(r * 0.8, -r * 0.5); ctx.lineTo(r * 1.2, r * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke(); noGlow(ctx); break;
        default: glow(ctx, this.color, 12); ellipse(ctx, 0, 0, r, r, this.color); noGlow(ctx);
      }
      ctx.restore();
    }
  }

  // Telegraphed column strike (from the sky or the ground)
  class Strike extends Hazard {
    constructor(o) { super(Object.assign({ x: 0, w: 60, warn: 0.9, active: 0.35, kind: 'lightning', h: 120 }, o)); this.fired = false; }
    update(dt, g) {
      this.t += dt;
      if (!this.fired && this.t >= this.warn) {
        this.fired = true;
        const snd = { lightning: 'zap', spike: 'block', geyser: 'lava', shadowhand: 'block' }[this.kind];
        if (!this.isFalling()) { g.sfx(snd); if (this.kind === 'lightning') { g.flash(this.color && this.color !== '#ffe23d' ? this.color : '#fff7c0', 0.25); g.shake(6, 0.2); } }
      }
      if (this.fired && this.isFalling() && !this.landed && this.fallK() >= 1) {
        const heavy = ['pillow', 'rock', 'fist', 'meteor'].includes(this.kind);
        this.landed = true; g.shake(this.kind === 'pillow' || this.kind === 'fist' ? 14 : 5, 0.2); g.sfx(heavy ? 'slam' : 'block');
        const col = { goldbar: '#ffe066', rock: '#7a6a5a', fist: '#8a7458', meteor: '#ff7b2a', star: '#ffd84a', error: '#ff2a6a' }[this.kind] || '#e9fdff';
        g.burst(this.x, GROUND - 4, col, this.kind === 'fist' ? 26 : 14, this.kind === 'rock' || this.kind === 'fist' ? 'circle' : 'shard');
      }
      if (this.t > this.warn + this.active + (this.isFalling() ? 0.3 : 0)) this.dead = true;
    }
    isFalling() { return ['rock', 'goldbar', 'diamond', 'icicle', 'star', 'pillow', 'fist', 'meteor', 'error'].includes(this.kind); }
    fallK() { return Math.min(1, (this.t - this.warn) / 0.3); }
    hits(rect) {
      if (!this.fired) return false;
      if (this.isFalling()) {
        if (this.landed && this.t > this.warn + 0.3 + 0.08) return false;
        const y = -60 + (GROUND - 20 + 60) * this.fallK();
        const sz = this.kind === 'pillow' || this.kind === 'fist' ? this.w * 0.5 : this.w * 0.45;
        return rectsOverlap({ x: this.x - sz, y: y - sz, w: sz * 2, h: sz * 2 }, rect);
      }
      if (this.t > this.warn + this.active) return false;
      if (this.kind === 'lightning') return rectsOverlap({ x: this.x - this.w / 2, y: 0, w: this.w, h: GROUND }, rect);
      const k = Math.min(1, (this.t - this.warn) / 0.08);
      return rectsOverlap({ x: this.x - this.w / 2, y: GROUND - this.h * k, w: this.w, h: this.h * k }, rect);
    }
    draw(ctx, g) {
      const warnK = Math.min(1, this.t / this.warn);
      if (!this.fired) {
        // telegraph marker on the floor + faint column
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 22);
        const col = this.color || '#ff3b3b';
        ctx.fillStyle = rgba(col, 0.12 + warnK * 0.18); ctx.fillRect(this.x - this.w / 2, this.isFalling() || this.kind === 'lightning' ? 0 : GROUND - this.h, this.w, this.isFalling() || this.kind === 'lightning' ? GROUND : this.h);
        ctx.strokeStyle = rgba(col, 0.6 + pulse * 0.4); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(this.x, GROUND - 2, this.w / 2 * (0.4 + warnK * 0.6), 8, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = rgba(col, 0.25 + pulse * 0.3); ctx.beginPath(); ctx.ellipse(this.x, GROUND - 2, this.w / 2 * warnK, 7 * warnK, 0, 0, 7); ctx.fill();
        return;
      }
      const k = this.t - this.warn;
      switch (this.kind) {
        case 'lightning': {
          if (k > this.active) return;
          const lc = this.color || '#ffe23d';
          ctx.save(); glow(ctx, lc, 30);
          ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 7; A.bolt(ctx, this.x, 0, this.x, GROUND, 40, 9); ctx.stroke();
          ctx.strokeStyle = lc; ctx.lineWidth = 3; A.bolt(ctx, this.x + 5, 0, this.x, GROUND, 50, 9); ctx.stroke();
          noGlow(ctx); ctx.fillStyle = rgba(lc === '#ffe23d' ? '#fffac8' : lc, 0.4 * (1 - k / this.active)); ctx.fillRect(this.x - this.w / 2, 0, this.w, GROUND);
          ctx.restore(); break; }
        case 'spike': case 'geyser': case 'shadowhand': {
          if (k > this.active) return;
          const rise = Math.min(1, k / 0.08), fall = Math.max(0, 1 - (this.active - k) / 0.12);
          const h = this.h * rise * (1 - fall);
          ctx.save();
          if (this.kind === 'shadowhand') {
            glow(ctx, '#9f6bff', 22);
            const gg = ctx.createLinearGradient(0, GROUND - h, 0, GROUND); gg.addColorStop(0, '#5a2fb0'); gg.addColorStop(1, '#0a0418');
            ctx.fillStyle = gg; const x = this.x, hw = this.w / 2;
            ctx.beginPath(); ctx.moveTo(x - hw * 0.6, GROUND); ctx.lineTo(x - hw * 0.55, GROUND - h * 0.55);
            for (let f = 0; f < 4; f++) { const fx = x - hw * 0.55 + f * hw * 0.37; ctx.lineTo(fx, GROUND - h * (0.85 + (f % 2) * 0.12)); ctx.lineTo(fx + hw * 0.18, GROUND - h * (0.9 + (f % 2) * 0.1)); ctx.lineTo(fx + hw * 0.3, GROUND - h * 0.6); }
            ctx.lineTo(x + hw * 0.75, GROUND - h * 0.45); ctx.lineTo(x + hw * 0.6, GROUND); ctx.closePath(); ctx.fill();
            noGlow(ctx); ellipse(ctx, x, GROUND - h * 0.5, 5, 3, '#c9a8ff');
          } else if (this.kind === 'spike') {
            glow(ctx, '#3dffa0', 18);
            const gg = ctx.createLinearGradient(this.x - this.w / 2, 0, this.x + this.w / 2, 0); gg.addColorStop(0, '#0b5c36'); gg.addColorStop(0.5, '#8affc8'); gg.addColorStop(1, '#0f8a55');
            ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(this.x - this.w / 2, GROUND); ctx.lineTo(this.x - this.w * 0.1, GROUND - h); ctx.lineTo(this.x + this.w * 0.12, GROUND - h * 0.85); ctx.lineTo(this.x + this.w / 2, GROUND); ctx.fill();
          } else {
            glow(ctx, '#ff5a1f', 24);
            const gg = ctx.createLinearGradient(0, GROUND - h, 0, GROUND); gg.addColorStop(0, '#ffe08a'); gg.addColorStop(0.4, '#ff7b2a'); gg.addColorStop(1, '#b32a00');
            ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(this.x - this.w / 2, GROUND); ctx.quadraticCurveTo(this.x - this.w * 0.3, GROUND - h * 0.6, this.x - this.w * 0.15 + Math.sin(g.t * 30) * 4, GROUND - h); ctx.lineTo(this.x + this.w * 0.15, GROUND - h); ctx.quadraticCurveTo(this.x + this.w * 0.3, GROUND - h * 0.6, this.x + this.w / 2, GROUND); ctx.fill();
            if (Math.random() < g.q.particles) g.particles.push(new Particle({ x: this.x + (Math.random() - 0.5) * this.w, y: GROUND - h, vx: (Math.random() - 0.5) * 200, vy: -200 - Math.random() * 200, grav: 900, life: 0.6, size: 4, color: '#ffb03a' }));
          }
          noGlow(ctx); ctx.restore(); break; }
        default: { // falling objects
          const y = -60 + (GROUND - 20 + 60) * this.fallK();
          if (this.landed && k > 0.3 + this.active) return;
          ctx.save(); ctx.translate(this.x, y);
          if (this.kind === 'pillow') { A.drawPillow(ctx, PF.pillowById('god'), this.w * 1.1, this.w * 0.7, g.t); }
          else if (this.kind === 'fist') { drawFist(ctx, this.w); }
          else if (this.kind === 'meteor') {
            glow(ctx, '#ff7b2a', 26); ctx.fillStyle = 'rgba(255,140,40,0.55)';
            ctx.beginPath(); ctx.moveTo(-this.w * 0.4, 0); ctx.lineTo(0, -this.w * 1.6); ctx.lineTo(this.w * 0.4, 0); ctx.fill(); noGlow(ctx);
            new Proj({ kind: 'rock', r: this.w * 0.4, rot: g.t * 3 }).draw(ctx, g);
            ctx.fillStyle = 'rgba(255,170,60,0.6)'; ctx.beginPath(); ctx.arc(0, 0, this.w * 0.28, 0, 7); ctx.fill();
          } else if (this.kind === 'error') { drawErrorBlock(ctx, this.w, g.t); }
          else if (this.kind === 'rock') { new Proj({ kind: 'rock', r: this.w * 0.45, rot: g.t }).draw(ctx, g); }
          else { const kk = this.kind; const fake = new Proj({ kind: kk === 'star' ? 'star' : kk === 'goldbar' ? 'goldbar' : kk, r: this.w * 0.35, vx: 0, vy: 1 }); fake.x = 0; fake.y = 0; fake.draw(ctx, g); }
          ctx.restore();
        }
      }
    }
  }

  // Ground-traveling shockwave (jump over it)
  class Wave extends Hazard {
    constructor(o) { super(Object.assign({ x: 0, dir: 1, speed: 520, h: 42, w: 46, life: 3, color: '#ffd95a', y: GROUND }, o)); }
    update(dt, g) {
      this.t += dt; this.x += this.dir * this.speed * dt;
      if (this.t > this.life || this.x < -60 || this.x > W + 60) this.dead = true;
      if (Math.random() < g.q.particles * 0.8) g.particles.push(new Particle({ x: this.x, y: this.y - 4, vx: -this.dir * 60 + (Math.random() - 0.5) * 60, vy: -Math.random() * 160, grav: 600, life: 0.4, size: 3.5, color: this.color }));
    }
    hits(rect) { return rectsOverlap({ x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h }, rect); }
    draw(ctx) {
      ctx.save(); glow(ctx, this.color, 18);
      const gg = ctx.createLinearGradient(0, this.y - this.h, 0, this.y); gg.addColorStop(0, rgba(this.color, 0)); gg.addColorStop(1, rgba(this.color, 0.95));
      ctx.fillStyle = gg; ctx.beginPath();
      ctx.moveTo(this.x - this.w / 2 - this.dir * 20, this.y); ctx.quadraticCurveTo(this.x - this.dir * 10, this.y - this.h * 1.2, this.x + this.w / 2 * this.dir, this.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(this.x - this.dir * 18, this.y); ctx.quadraticCurveTo(this.x - this.dir * 4, this.y - this.h, this.x + this.dir * this.w / 2, this.y); ctx.stroke();
      noGlow(ctx); ctx.restore();
    }
  }

  // Area zone: soft (slow), lava (damage), floorLava (whole floor), ice (slippery visual)
  class Zone extends Hazard {
    constructor(o) { super(Object.assign({ x: 0, w: 160, h: 26, warn: 0.6, life: 6, kind: 'soft', tick: 0.35, hitOnce: false, platformsToo: false }, o)); this.tickT = 0; }
    update(dt) { this.t += dt; if (this.t > this.warn + this.life) this.dead = true; }
    get activeNow() { return this.t >= this.warn && this.t < this.warn + this.life; }
    hits(rect) { return this.activeNow && rectsOverlap({ x: this.x - this.w / 2, y: GROUND - this.h, w: this.w, h: this.h }, rect); }
    draw(ctx, g) {
      const warnK = Math.min(1, this.t / Math.max(0.01, this.warn));
      const fadeOut = Math.min(1, (this.warn + this.life - this.t) / 0.5);
      ctx.save();
      if (!this.activeNow) {
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 20);
        ctx.fillStyle = rgba(this.kind === 'soft' ? '#ff8fc4' : this.kind === 'corrupt' ? '#ff2a6a' : '#ff3b1f', 0.15 + pulse * 0.25);
        ctx.fillRect(this.x - this.w / 2 * warnK, GROUND - 8, this.w * warnK, 8);
        if (this.kind === 'floorLava') { ctx.fillStyle = rgba('#ff3b1f', 0.1 + pulse * 0.2); ctx.fillRect(0, GROUND - 30, W, 30); }
        ctx.restore(); return;
      }
      ctx.globalAlpha = fadeOut;
      if (this.kind === 'corrupt') {
        for (let i = 0; i < this.w; i += 12) {
          const hh = 6 + ((i * 7 + Math.floor(g.t * 20) * 13) % 22);
          ctx.fillStyle = ['#ff2a6a', '#2affd5', '#ffffff', '#000000'][(i / 12 + Math.floor(g.t * 15)) % 4 | 0];
          ctx.globalAlpha = fadeOut * 0.8; ctx.fillRect(this.x - this.w / 2 + i, GROUND - hh, 11, hh);
        }
        ctx.globalAlpha = fadeOut;
      } else if (this.kind === 'soft') {
        for (let i = 0; i < 7; i++) ellipse(ctx, this.x - this.w / 2 + 12 + i * (this.w - 24) / 6, GROUND - 6 + Math.sin(g.t * 3 + i) * 2, 20, 12, i % 2 ? '#ffd1e6' : '#ffe3ef');
        ctx.fillStyle = 'rgba(255,170,210,0.35)'; ctx.fillRect(this.x - this.w / 2, GROUND - 12, this.w, 12);
      } else {
        glow(ctx, '#ff5a1f', 20);
        const gg = ctx.createLinearGradient(0, GROUND - this.h, 0, GROUND + 6); gg.addColorStop(0, 'rgba(255,200,80,0.0)'); gg.addColorStop(0.35, '#ff7b2a'); gg.addColorStop(1, '#b32a00');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(this.x - this.w / 2, GROUND + 6);
        for (let x = 0; x <= this.w; x += 20) ctx.lineTo(this.x - this.w / 2 + x, GROUND - this.h * (0.6 + 0.4 * Math.sin(g.t * 6 + x * 0.1)));
        ctx.lineTo(this.x + this.w / 2, GROUND + 6); ctx.fill(); noGlow(ctx);
        if (Math.random() < g.q.particles * 0.5) g.particles.push(new Particle({ x: this.x + (Math.random() - 0.5) * this.w, y: GROUND - 10, vx: 0, vy: -60 - Math.random() * 80, life: 0.8, size: 3, color: '#ffb03a', grav: -20 }));
      }
      ctx.restore();
    }
  }

  // Expanding ring (freeze nova, celestial ring)
  class Ring extends Hazard {
    constructor(o) { super(Object.assign({ x: 0, y: GROUND - 40, r: 20, speed: 420, thick: 22, maxR: 300, color: '#9ff0ff' }, o)); this.hitDone = false; }
    update(dt) { this.t += dt; this.r += this.speed * dt; if (this.r > this.maxR) this.dead = true; }
    hits(rect) {
      const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
      const d = Math.hypot(cx - this.x, cy - this.y);
      return Math.abs(d - this.r) < this.thick + rect.w * 0.4;
    }
    draw(ctx) {
      ctx.save(); glow(ctx, this.color, 22);
      ctx.strokeStyle = rgba(this.color, 0.85 * (1 - this.r / this.maxR) + 0.15); ctx.lineWidth = this.thick;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.stroke();
      noGlow(ctx); ctx.restore();
    }
  }

  // Aimed beam with a tracking telegraph
  class Beam extends Hazard {
    constructor(o) { super(Object.assign({ x: 0, y: 0, angle: 0, len: 1600, width: 46, warn: 1.0, lock: 0.3, active: 0.55, color: '#bff3ff', hitOnce: true }, o)); }
    update(dt, g) {
      this.t += dt;
      if (this.origin) { const o = this.origin(); this.x = o.x; this.y = o.y; }
      if (this.t < this.warn - this.lock) { const p = g.player; const target = Math.atan2(p.y - 42 - this.y, p.x - this.x); let d = target - this.angle; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; this.angle += d * Math.min(1, dt * 6); }
      if (!this.fired && this.t >= this.warn) { this.fired = true; g.sfx('zap'); g.shake(8, 0.4); g.flash('#e9fdff', 0.15); }
      if (this.t > this.warn + this.active) this.dead = true;
    }
    hits(rect) {
      if (this.t < this.warn) return false;
      const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
      const dx = cx - this.x, dy = cy - this.y;
      const along = dx * Math.cos(this.angle) + dy * Math.sin(this.angle);
      const perp = Math.abs(-dx * Math.sin(this.angle) + dy * Math.cos(this.angle));
      return along > 0 && along < this.len && perp < this.width / 2 + rect.w * 0.35;
    }
    draw(ctx, g) {
      ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.angle);
      if (this.t < this.warn) {
        const locked = this.t > this.warn - this.lock;
        ctx.strokeStyle = locked ? 'rgba(255,60,60,0.95)' : 'rgba(255,90,90,0.55)'; ctx.lineWidth = locked ? 4 : 2;
        ctx.setLineDash([16, 10]); ctx.lineDashOffset = -g.t * 200; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(this.len, 0); ctx.stroke(); ctx.setLineDash([]);
      } else {
        const k = 1 - (this.t - this.warn) / this.active;
        glow(ctx, this.color, 40);
        ctx.fillStyle = rgba(this.color, 0.55 * k + 0.2); ctx.fillRect(0, -this.width / 2, this.len, this.width);
        ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillRect(0, -this.width / 5, this.len, this.width / 2.5);
        noGlow(ctx);
      }
      ctx.restore();
    }
  }

  // Gravity well: pulls the player in; touching the core hurts
  class GravityWell extends Hazard {
    constructor(o) { super(Object.assign({ x: 640, y: 420, life: 4.5, pull: 520, r: 38, hitOnce: true }, o)); }
    update(dt, g) {
      this.t += dt; if (this.t > this.life) this.dead = true;
      const p = g.player; const dx = this.x - p.x, dy = this.y - (p.y - 40); const d = Math.hypot(dx, dy) || 1;
      const ramp = Math.min(1, this.t / 0.6) * Math.min(1, (this.life - this.t) / 0.4);
      p.extVx += (dx / d) * this.pull * ramp;
      if (dy < 0) p.vy += (dy / d) * this.pull * 0.4 * ramp * dt * 60 * 0.05;
      if (Math.random() < g.q.particles) { const a = Math.random() * 6.28, rr2 = 120 + Math.random() * 80; g.particles.push(new Particle({ x: this.x + Math.cos(a) * rr2, y: this.y + Math.sin(a) * rr2, vx: -Math.cos(a) * 260, vy: -Math.sin(a) * 260, life: 0.45, size: 2.5, color: '#c9a8ff', drag: 1 })); }
    }
    hits(rect) { return this.t > 0.6 && circleRect(this.x, this.y, this.r, rect); }
    draw(ctx, g) {
      ctx.save();
      const ramp = Math.min(1, this.t / 0.6);
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = `rgba(201,168,255,${0.35 - i * 0.07})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(this.x, this.y, (this.r + 30 + i * 30) * (1 - ((g.t * 0.8 + i * 0.25) % 1) * 0.5), 0, 7); ctx.stroke(); }
      glow(ctx, '#a98bff', 30);
      const gg = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, this.r * ramp);
      gg.addColorStop(0, '#000'); gg.addColorStop(0.6, '#1a0d40'); gg.addColorStop(1, '#c9a8ff');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(this.x, this.y, this.r * ramp, 0, 7); ctx.fill();
      noGlow(ctx); ctx.restore();
    }
  }

  // Treasure chest: ticks then explodes into coins
  class Chest extends Hazard {
    constructor(o) { super(Object.assign({ x: 640, fuse: 1.4, radius: 150 }, o)); this.exploded = false; }
    update(dt, g) {
      this.t += dt;
      if (!this.exploded && this.t >= this.fuse) {
        this.exploded = true; g.sfx('explosion'); g.shake(10, 0.3);
        for (let i = 0; i < 8; i++) { const a = -Math.PI * (0.1 + 0.8 * i / 7); g.hazards.push(new Proj({ kind: 'coin', x: this.x, y: GROUND - 30, vx: Math.cos(a) * 380, vy: Math.sin(a) * 520, grav: 1100, r: 11, bounces: 1, dmg: this.dmg * 0.6, color: '#ffe066' })); }
        g.burst(this.x, GROUND - 30, '#ffe066', 30, 'coin');
      }
      if (this.t > this.fuse + 0.25) this.dead = true;
    }
    hits(rect) { return this.exploded && this.t < this.fuse + 0.15 && circleRect(this.x, GROUND - 30, this.radius, rect); }
    draw(ctx, g) {
      if (this.exploded) { ctx.save(); glow(ctx, '#ffe066', 30); ctx.fillStyle = `rgba(255,230,120,${0.6 * (1 - (this.t - this.fuse) / 0.25)})`; ctx.beginPath(); ctx.arc(this.x, GROUND - 30, this.radius, 0, 7); ctx.fill(); noGlow(ctx); ctx.restore(); return; }
      const shakeX = Math.sin(this.t * (20 + this.t * 30)) * (2 + this.t * 3);
      ctx.save(); ctx.translate(this.x + shakeX, GROUND);
      ctx.strokeStyle = `rgba(255,60,60,${0.3 + 0.4 * Math.abs(Math.sin(this.t * 12))})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -2, this.radius, 14, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#7a4a1a'; ctx.strokeStyle = '#2a1606'; ctx.lineWidth = 2.5; rr(ctx, -32, -46, 64, 46, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9a5f24'; ctx.beginPath(); ctx.moveTo(-32, -46); ctx.quadraticCurveTo(0, -70, 32, -46); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f2c230'; ctx.fillRect(-34, -40, 68, 6); ctx.fillRect(-5, -50, 10, 16);
      glow(ctx, '#ffe066', 14); ctx.fillStyle = '#ffe066'; ctx.fillRect(-28, -47, 56, 2); noGlow(ctx);
      ctx.restore();
    }
  }

  // Echo: replays the player's recent path as a damaging shadow
  class Echo extends Hazard {
    constructor(o) { super(Object.assign({ path: [], speed: 1, hitOnce: true, delay: 0.7 }, o)); this.i = 0; }
    update(dt) { this.t += dt; if (this.t > this.delay) this.i += dt * 60 * this.speed; if (this.i >= this.path.length) this.dead = true; }
    pos() { const p = this.path[Math.min(this.path.length - 1, Math.floor(this.i))]; return p; }
    hits(rect) { if (this.t < this.delay) return false; const p = this.pos(); return p && rectsOverlap({ x: p.x - 18, y: p.y - 80, w: 36, h: 80 }, rect); }
    draw(ctx, g) {
      const n = this.path.length; if (!n) return;
      ctx.save();
      ctx.strokeStyle = this.t < this.delay ? 'rgba(160,120,255,0.55)' : 'rgba(123,92,255,0.25)'; ctx.lineWidth = 3; ctx.setLineDash([6, 8]);
      ctx.beginPath(); for (let k = Math.floor(this.i); k < n; k += 3) { const p = this.path[k]; ctx.lineTo(p.x, p.y - 40); } ctx.stroke(); ctx.setLineDash([]);
      if (this.t >= this.delay) {
        const p = this.pos();
        if (p) PF.BossArt.shadow_champion(ctx, { x: p.x, y: p.y, facing: p.f, pose: 'run', walkPhase: g.t * 14, onGround: true }, g.t, 0.7);
      }
      ctx.restore();
    }
  }

  // =====================================================================
  //  MINIONS (enemies the player can hit)
  // =====================================================================
  class Minion {
    constructor(o) {
      Object.assign(this, { x: 0, y: GROUND, vx: 0, vy: 0, kbx: 0, w: 46, h: 70, hp: 100, maxHp: 100, facing: -1, dead: false, kind: 'soldier', t: 0, atkCd: 1.2, dmg: 10, speed: 140, kbResist: 0, isMinion: true, timeScale: 1, slowT: 0, freezeT: 0, distractT: 0, flashT: 0, life: 99 }, o);
      this.maxHp = this.hp;
    }
    update(dt, g) {
      const ts = this.freezeT > 0 || this.distractT > 0 ? 0 : this.slowT > 0 ? 0.5 : 1;
      this.freezeT -= dt; this.distractT -= dt; this.slowT -= dt; this.flashT -= dt;
      const sdt = dt * ts;
      this.t += sdt; this.life -= dt;
      if (this.life <= 0) { this.dead = true; g.burst(this.x, this.y - 30, '#7b5cff', 14, 'smoke'); return; }
      const p = g.player;
      if (this.kind === 'drone') {
        // star fighter drone: hovers above the player and fires shards
        const tx = p.x + (this.offset || 160), ty = GROUND - 290 + Math.sin(this.t * 2 + (this.offset || 0)) * 20;
        this.x += (tx - this.x) * Math.min(1, sdt * 1.5); this.y += (ty - this.y) * Math.min(1, sdt * 2);
        this.atkCd -= sdt; this.facing = Math.sign(p.x - this.x) || 1;
        if (this.atkCd <= 0 && ts > 0) {
          this.atkCd = 1.7; g.sfx('zap');
          const a = Math.atan2(p.y - 45 - this.y, p.x - this.x);
          g.hazards.push(new Proj({ kind: 'shard', x: this.x, y: this.y + 10, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 10, life: 3, dmg: this.dmg, color: '#7fd4ff' }));
        }
        this.x += this.kbx * dt; this.kbx *= Math.pow(0.86, dt * 60);
        return;
      }
      if (this.kind === 'clone') {
        // shadow clone: telegraph, then dash through the player
        if (this.t < this.prep) { this.facing = Math.sign(p.x - this.x) || 1; }
        else if (!this.dashing) { this.dashing = true; this.vx = this.facing * 820; g.sfx('throw'); }
        if (this.dashing) { this.x += this.vx * sdt; if (this.x < -60 || this.x > W + 60 || this.t > this.prep + 2.2) this.dead = true; }
      } else {
        this.facing = Math.sign(p.x - this.x) || this.facing;
        const dist = Math.abs(p.x - this.x);
        this.atkCd -= sdt;
        if (dist > 50) this.x += this.facing * this.speed * sdt;
        this.attacking = Math.max(0, (this.attacking || 0) - sdt);
      }
      this.x += this.kbx * dt; this.kbx *= Math.pow(0.86, dt * 60);
      this.vy += 2300 * dt; this.y += this.vy * dt;
      if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; }
      this.x = Math.max(20, Math.min(W - 20, this.x));
      if (this.kind === 'soldier' && this.atkCd <= 0 && Math.abs(p.x - this.x) < 70 && ts > 0) {
        this.atkCd = 1.6; this.attacking = 0.3;
        const r = { x: this.x + (this.facing > 0 ? 0 : -70), y: this.y - 70, w: 70, h: 70 };
        if (rectsOverlap(r, g.player.rect())) g.hurtPlayer(this.dmg, this.x);
      }
    }
    contactDamage() { return this.kind === 'clone' && this.dashing ? this.dmg : 0; }
    draw(ctx, g) {
      ctx.save();
      if (this.flashT > 0 && 'filter' in ctx) ctx.filter = 'brightness(2.5)';
      if (this.kind === 'drone') {
        ctx.save(); ctx.translate(this.x, this.y);
        glow(ctx, '#7fd4ff', 14); ellipse(ctx, 0, 6, 30, 9, '#3a4a6a'); noGlow(ctx);
        ellipse(ctx, 0, 0, 16, 12, '#9fdcff'); ellipse(ctx, -4, -4, 6, 4, 'rgba(255,255,255,0.8)');
        ctx.fillStyle = Math.sin(this.t * 12) > 0 ? '#ff4a5a' : '#ffd84a'; ctx.fillRect(-26, 5, 6, 3); ctx.fillRect(20, 5, 6, 3);
        ctx.restore();
      } else if (this.kind === 'clone') {
        if (!this.dashing) { ctx.strokeStyle = `rgba(160,120,255,${0.5 + 0.5 * Math.sin(this.t * 25)})`; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(this.x, this.y - 45); ctx.lineTo(this.x + this.facing * 400, this.y - 45); ctx.stroke(); ctx.setLineDash([]); }
        (this.art === 'shadow_king' ? PF.BossArt.shadowKingMini : PF.BossArt.shadow_champion)(ctx, { x: this.x, y: this.y, facing: this.facing, pose: this.dashing ? 'charge' : 'windup', walkPhase: this.t * 16, onGround: true }, g.t, 0.75);
      } else {
        const sw = this.attacking > 0;
        const fake = { x: this.x, y: this.y, facing: this.facing, pose: sw ? 'attack' : 'walk', poseT: 0, walkPhase: this.t * 12, seed: this.x };
        A.drawRig(ctx, this.x, this.y, A.poseFor(fake, g.t), {
          s: 0.7, f: this.facing, skin: '#f2c49b', top: '#d43a3a', bottom: '#8a1f1f', shoe: '#f2c230', outline: '#2a0606',
          head: (c) => { c.fillStyle = '#f2c230'; c.beginPath(); c.moveTo(-14, -8); c.lineTo(-14, -18); c.lineTo(-7, -12); c.lineTo(0, -22); c.lineTo(7, -12); c.lineTo(14, -18); c.lineTo(14, -8); c.fill(); },
          held: (c, tt) => { c.save(); c.translate(22, 0); A.drawPillow(c, PF.pillowById('gold'), 40, 28, tt); c.restore(); },
        }, g.t);
      }
      ctx.filter = 'none';
      if (this.freezeT > 0) { ctx.fillStyle = 'rgba(170,230,255,0.45)'; rr(ctx, this.x - this.w / 2 - 6, this.y - this.h - 6, this.w + 12, this.h + 8, 6); ctx.fill(); }
      if (this.kind !== 'clone') {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(this.x - 24, this.y - this.h - 14, 48, 6);
        ctx.fillStyle = '#ff5a5a'; ctx.fillRect(this.x - 23, this.y - this.h - 13, 46 * Math.max(0, this.hp / this.maxHp), 4);
      }
      ctx.restore();
    }
  }

  // =====================================================================
  //  PLAYER ABILITY EFFECTS (hurt enemies)
  // =====================================================================
  class AllyWave {
    constructor(o) { Object.assign(this, { x: 0, dir: 1, speed: 760, life: 1.4, dmg: 100, kb: 50, t: 0, dead: false, h: 70, w: 60, color: '#ffd95a', hitSet: new Set() }, o); }
    update(dt, g) {
      this.t += dt; this.x += this.dir * this.speed * dt;
      if (this.t > this.life || this.x < -80 || this.x > W + 80) this.dead = true;
      const r = { x: this.x - this.w / 2, y: GROUND - this.h, w: this.w, h: this.h };
      g.enemies().forEach((e) => { if (!this.hitSet.has(e) && rectsOverlap(r, enemyRect(e))) { this.hitSet.add(e); g.damageEnemy(e, this.dmg, this.dir, this.kb, { color: this.color }); } });
      if (Math.random() < g.q.particles) g.particles.push(new Particle({ x: this.x, y: GROUND - 6, vx: (Math.random() - 0.5) * 100, vy: -Math.random() * 300, grav: 900, life: 0.5, size: 4, color: this.color, type: Math.random() < 0.4 ? 'star' : 'circle' }));
    }
    draw(ctx) { Wave.prototype.draw.call({ x: this.x, y: GROUND, dir: this.dir, h: this.h, w: this.w, color: this.color }, ctx); }
  }
  class AllyBurst {
    constructor(o) { Object.assign(this, { x: 0, y: 0, radius: 200, dmg: 100, kb: 80, t: 0, life: 0.45, dead: false, color: '#e9fdff', done: false, launch: 0 }, o); }
    update(dt, g) {
      this.t += dt;
      if (!this.done) {
        this.done = true;
        g.enemies().forEach((e) => { const r = enemyRect(e); if (circleRect(this.x, this.y, this.radius, r)) g.damageEnemy(e, this.dmg, Math.sign(e.x - this.x) || 1, this.kb, { launch: this.launch, color: this.color, heavy: true }); });
      }
      if (this.t > this.life) this.dead = true;
    }
    draw(ctx) {
      const k = this.t / this.life;
      ctx.save(); glow(ctx, this.color, 30);
      ctx.strokeStyle = rgba(this.color, 1 - k); ctx.lineWidth = 14 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.radius * (0.3 + 0.7 * Math.sqrt(k)), 0, 7); ctx.stroke();
      ctx.fillStyle = rgba(this.color, 0.25 * (1 - k)); ctx.fill();
      noGlow(ctx); ctx.restore();
    }
  }
  class LavaPatch {
    constructor(o) { Object.assign(this, { x: 0, life: 2.4, dmg: 50, t: 0, dead: false, tickT: 0, w: 44 }, o); }
    update(dt, g) {
      this.t += dt; this.tickT -= dt; if (this.t > this.life) this.dead = true;
      if (this.tickT <= 0) {
        this.tickT = 0.35;
        const r = { x: this.x - this.w / 2, y: GROUND - 40, w: this.w, h: 40 };
        g.enemies().forEach((e) => { if (rectsOverlap(r, enemyRect(e)) && !(e.lavaUntil > g.t)) { e.lavaUntil = g.t + 0.35; g.damageEnemy(e, this.dmg, 0, 0, { quiet: true, color: '#ff9a3c' }); } });
      }
    }
    draw(ctx, g) {
      const k = Math.min(1, (this.life - this.t) / 0.5);
      ctx.save(); ctx.globalAlpha = k; glow(ctx, '#ff6a1a', 14);
      ellipse(ctx, this.x, GROUND - 3, this.w / 2, 7, '#ff7b2a'); ellipse(ctx, this.x, GROUND - 4, this.w / 3, 4, '#ffd27a');
      noGlow(ctx);
      if (Math.random() < g.q.particles * 0.3) g.particles.push(new Particle({ x: this.x + (Math.random() - 0.5) * this.w, y: GROUND - 6, vy: -80, life: 0.5, size: 2.5, color: '#ffb03a' }));
      ctx.restore();
    }
  }
  class CoinRain {
    constructor(o) { Object.assign(this, { x: 640, w: 360, t: 0, life: 2.2, dmg: 30, dead: false, distract: 2.2, tickT: 0, applied: false }, o); }
    update(dt, g) {
      this.t += dt; this.tickT -= dt;
      if (!this.applied) {
        this.applied = true;
        g.enemies().forEach((e) => { if (Math.abs(e.x - this.x) < this.w / 2 + e.w / 2 + 120) { e.distractT = Math.max(e.distractT || 0, this.distract); g.text(e.x, e.y - e.h - 30, 'DISTRACTED!', '#ffe066', 24); } });
      }
      for (let i = 0; i < 2; i++) if (Math.random() < Math.max(0.35, g.q.particles)) g.particles.push(new Particle({ x: this.x + (Math.random() - 0.5) * this.w, y: -10, vx: 0, vy: 380 + Math.random() * 200, grav: 600, life: 1.4, size: 8, color: '#ffe066', type: 'coin', drag: 1, shrink: false }));
      if (this.tickT <= 0) {
        this.tickT = 0.4; g.sfx('coin');
        g.enemies().forEach((e) => { if (Math.abs(e.x - this.x) < this.w / 2 + e.w / 2) g.damageEnemy(e, this.dmg, 0, 0, { quiet: true, color: '#ffe066', ignoreBlock: true }); });
      }
      if (this.t > this.life) this.dead = true;
    }
    draw() { }
  }

  // Titan's Fist: a giant stone fist drops onto a spot
  class AllyFist {
    constructor(o) { Object.assign(this, { x: 640, t: 0, fall: 0.35, dead: false, done: false }, o); }
    update(dt, g) {
      this.t += dt;
      if (!this.done && this.t >= this.fall) {
        this.done = true;
        g.allyFx.push(new AllyBurst({ x: this.x, y: GROUND - 60, radius: 170, dmg: this.dmg, kb: this.kb * 1.5, color: '#ffcf5a', heavy: true }));
        for (const d of [-1, 1]) g.allyFx.push(new AllyWave({ x: this.x + d * 60, dir: d, dmg: this.waveDmg, kb: 30, color: '#ffb03a', life: 0.8 }));
        g.burst(this.x, GROUND - 10, '#8a7458', 30, 'circle'); g.sfx('slam'); g.shake(16, 0.45);
      }
      if (this.t > this.fall + 0.45) this.dead = true;
    }
    draw(ctx) {
      const k = Math.min(1, this.t / this.fall);
      if (!this.done) { ctx.strokeStyle = `rgba(255,176,58,${0.4 + 0.4 * k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(this.x, GROUND - 2, 90 * k + 20, 10, 0, 0, 7); ctx.stroke(); }
      const y = -120 + (GROUND - 60 + 120) * k * k;
      ctx.save(); ctx.translate(this.x, y); ctx.globalAlpha = this.done ? Math.max(0, 1 - (this.t - this.fall) / 0.45) : 1; drawFist(ctx, 150); ctx.restore();
    }
  }
  // Void Collapse: a black hole that drags the enemy in, ticks, then explodes
  class AllyVoid {
    constructor(o) { Object.assign(this, { x: 640, y: 400, t: 0, life: 2.0, tickT: 0, dead: false }, o); }
    update(dt, g) {
      this.t += dt; this.tickT -= dt;
      g.enemies().forEach((e) => { const dx = this.x - e.x; e.kbx += Math.sign(dx) * Math.min(Math.abs(dx) * 4, 500) * dt * (1 - (e.kbResist || 0) * 0.5); });
      if (this.tickT <= 0 && this.t < this.life) {
        this.tickT = 0.2;
        g.enemies().forEach((e) => { if (circleRect(this.x, this.y, 160, enemyRect(e))) g.damageEnemy(e, this.tickDmg, 0, 0, { quiet: true, color: '#ff2a6a', ignoreBlock: true }); });
      }
      if (Math.random() < g.q.particles) { const a = Math.random() * 6.28, r = 140 + Math.random() * 60; g.particles.push(new Particle({ x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r, vx: -Math.cos(a) * 300, vy: -Math.sin(a) * 300, life: 0.45, size: 2.5, color: Math.random() < 0.5 ? '#ff2a6a' : '#2affd5', drag: 1 })); }
      if (this.t >= this.life && !this.dead) {
        this.dead = true;
        g.allyFx.push(new AllyBurst({ x: this.x, y: this.y, radius: 240, dmg: this.finalDmg, kb: this.kb * 2, color: '#ff2a6a', launch: 0.8, heavy: true }));
        g.sfx('explosion'); g.shake(16, 0.4); g.flash('#ffffff', 0.2);
      }
    }
    draw(ctx, g) {
      const k = Math.min(1, this.t / 0.3);
      ctx.save();
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = i % 2 ? 'rgba(42,255,213,0.5)' : 'rgba(255,42,106,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(this.x, this.y, (90 + i * 25) * k, (40 + i * 10) * k, g.t * (2 + i), 0, 7); ctx.stroke(); }
      glow(ctx, '#ff2a6a', 30);
      const gg = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, 60 * k);
      gg.addColorStop(0, '#000'); gg.addColorStop(0.75, '#000'); gg.addColorStop(1, 'rgba(255,42,106,0.8)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(this.x, this.y, 60 * k, 0, 7); ctx.fill(); noGlow(ctx);
      ctx.restore();
    }
  }
  // Pumpkin Bomb: lobbed jack-o'-lantern that explodes on contact or landing
  class AllyBomb {
    constructor(o) { Object.assign(this, { t: 0, dead: false, r: 18, rot: 0 }, o); }
    explode(g) {
      this.dead = true;
      g.allyFx.push(new AllyBurst({ x: this.x, y: this.y, radius: this.radius, dmg: this.dmg, kb: this.kb, color: '#ff9a3c', heavy: true }));
      g.burst(this.x, this.y, '#ff7a1a', 22, 'circle'); g.burst(this.x, this.y, '#2a6a1a', 8, 'shard'); g.sfx('explosion'); g.shake(9, 0.25);
    }
    update(dt, g) {
      this.t += dt; this.vy += 1400 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.rot += this.vx * 0.012 * dt;
      if (this.y >= GROUND - this.r || this.x < 0 || this.x > W || this.t > 3) return this.explode(g);
      if (g.enemies().some((e) => circleRect(this.x, this.y, this.r, enemyRect(e)))) this.explode(g);
    }
    draw(ctx) {
      ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rot);
      glow(ctx, '#ff9a3c', 14);
      const gg = ctx.createRadialGradient(-6, -6, 2, 0, 0, this.r); gg.addColorStop(0, '#ffc27a'); gg.addColorStop(1, '#d4500a');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(0, 0, this.r * 1.15, this.r, 0, 0, 7); ctx.fill(); noGlow(ctx);
      ctx.fillStyle = '#2a6a1a'; ctx.fillRect(-2, -this.r - 6, 4, 8);
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-4, -9); ctx.lineTo(-1, -3); ctx.fill(); ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(4, -9); ctx.lineTo(1, -3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-5, 9); ctx.lineTo(0, 5); ctx.lineTo(5, 9); ctx.lineTo(10, 4); ctx.lineTo(0, 7); ctx.fill();
      ctx.restore();
    }
  }
  function drawFist(ctx, w) {
    const s = w / 150;
    ctx.save(); ctx.scale(s, s);
    const gg = ctx.createLinearGradient(-70, 0, 70, 0); gg.addColorStop(0, '#b8a080'); gg.addColorStop(1, '#4a3a2a');
    ctx.fillStyle = gg; ctx.strokeStyle = '#1e1610'; ctx.lineWidth = 4;
    A.rr(ctx, -40, -150, 80, 90, 14); ctx.fill(); ctx.stroke();                 // wrist
    A.rr(ctx, -70, -70, 140, 80, 26); ctx.fill(); ctx.stroke();                 // fist
    ctx.lineWidth = 3; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 35, -66); ctx.lineTo(i * 35, -10); ctx.stroke(); }
    ctx.strokeStyle = '#ffb03a'; glow(ctx, '#ffb03a', 14); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-50, -110); ctx.lineTo(-20, -95); ctx.lineTo(-30, -80); ctx.stroke(); noGlow(ctx);
    ctx.restore();
  }
  function drawErrorBlock(ctx, w, t) {
    const h = w;
    for (const [dx, col] of [[-4, 'rgba(255,42,106,0.7)'], [4, 'rgba(42,255,213,0.7)']]) { ctx.fillStyle = col; ctx.fillRect(-w / 2 + dx, -h / 2, w, h); }
    ctx.fillStyle = '#000'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(w * 0.3)}px monospace`; ctx.textAlign = 'center'; ctx.fillText(Math.sin(t * 20) > 0 ? 'ERR' : '0x0', 0, w * 0.1);
  }

  return { AllyFist, AllyVoid, AllyBomb, drawFist, drawErrorBlock, Particle, FloatText, Hazard, Proj, Strike, Wave, Zone, Ring, Beam, GravityWell, Chest, Echo, Minion, AllyWave, AllyBurst, LavaPatch, CoinRain, rectsOverlap, circleRect, enemyRect };
})();
