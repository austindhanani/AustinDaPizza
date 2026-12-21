/*
 * DASHCORE — canvas renderer. Draws environments (with smooth colour blending),
 * parallax decoration, ground, obstacles, the cube, and particles.
 * Graphics quality controls resolution, glow, particles and background detail.
 */
(function () {
  'use strict';

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // Distance-based zones. Each has its own palette and music track (index + 1).
  const ENVS = [
    { name: 'NEON DRIFT',    at: 0,    top: '#140f3d', bot: '#3b1c78', ground: '#1d1650', line: '#00e5ff', deco: '#7b5cff' },
    { name: 'MAGENTA RUSH',  at: 400,  top: '#3a0a33', bot: '#a3195b', ground: '#2c0624', line: '#ffd23f', deco: '#ff5fa2' },
    { name: 'EMERALD PULSE', at: 900,  top: '#03241f', bot: '#0b6e4f', ground: '#041c18', line: '#b6ff3b', deco: '#2fe0a0' },
    { name: 'SOLAR FLARE',   at: 1600, top: '#2e0d00', bot: '#c2410c', ground: '#240a00', line: '#ffe14d', deco: '#ff8a3d' },
    { name: 'DEEP CYBER',    at: 2500, top: '#00122a', bot: '#00628f', ground: '#000d1e', line: '#ff4ff8', deco: '#3ad7ff' },
    { name: 'VOID CROWN',    at: 3500, top: '#0b0016', bot: '#3a0d63', ground: '#080011', line: '#ffcc00', deco: '#c77dff' }
  ].map((e) => Object.assign(e, {
    c: { top: hex(e.top), bot: hex(e.bot), ground: hex(e.ground), line: hex(e.line), deco: hex(e.deco) }
  }));

  /** Zone index for a distance. After the last zone the cycle repeats every 1000 m. */
  function envIndexFor(d) {
    const last = ENVS[ENVS.length - 1].at;
    if (d < last) {
      let i = 0;
      for (let k = 0; k < ENVS.length; k++) if (d >= ENVS[k].at) i = k;
      return i;
    }
    return (ENVS.length - 1 + Math.floor((d - last) / 1000)) % ENVS.length;
  }

  const QUALITY = {
    low:    { dpr: 1,   glow: false, softGlow: false, particles: 0,   deco: 0, grid: false, pulse: false, shake: false, explode: 10 },
    medium: { dpr: 1.5, glow: false, softGlow: true,  particles: 0.5, deco: 1, grid: true,  pulse: false, shake: true,  explode: 22 },
    high:   { dpr: 2,   glow: true,  softGlow: true,  particles: 1,   deco: 2, grid: true,  pulse: true,  shake: true,  explode: 40 }
  };

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.quality = QUALITY.high;
    this.qualityName = 'high';
    const e = ENVS[0].c;
    this.col = { top: e.top.slice(), bot: e.bot.slice(), ground: e.ground.slice(), line: e.line.slice(), deco: e.deco.slice() };
    this.target = 0;
    this.resize();
  }

  Renderer.prototype.setQuality = function (name) {
    this.qualityName = QUALITY[name] ? name : 'medium';
    this.quality = QUALITY[this.qualityName];
    this.resize();
  };

  Renderer.prototype.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.dpr);
    const w = window.innerWidth, h = window.innerHeight;
    this.W = w; this.H = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    // Landscape: ~16+ blocks visible. Portrait phones: ~12 so the cube isn't tiny.
    const portrait = h > w;
    this.scale = Math.max(14, Math.min(h / 9.5, w / (portrait ? 12 : 16)));
    this.groundY = Math.round(Math.min(h * 0.74, h / 2 + 3.6 * this.scale));
    this.viewBlocks = w / this.scale;
    this.playerScreenX = Math.min(w * (portrait ? 0.2 : 0.28), 5.5 * this.scale);
  };

  Renderer.prototype.setEnv = function (i, instant) {
    this.target = i;
    if (instant) {
      const e = ENVS[i].c;
      for (const k in this.col) this.col[k] = e[k].slice();
    }
  };

  Renderer.prototype.update = function (dt) {
    const e = ENVS[this.target].c;
    const k = 1 - Math.exp(-dt * 1.6); // ~2 s smooth blend
    for (const key in this.col) {
      const c = this.col[key], t = e[key];
      for (let j = 0; j < 3; j++) c[j] += (t[j] - c[j]) * k;
    }
  };

  const rgb = (c, a) => a === undefined
    ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
    : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  /**
   * Draw a frame.
   * view = { camX, player:{x,y,angle,sx,sy,visible}, skin, obs, particles,
   *          time, pulse, shake, flash, bestX }
   */
  Renderer.prototype.draw = function (view) {
    const ctx = this.ctx, q = this.quality, W = this.W, H = this.H, S = this.scale, G = this.groundY;
    const col = this.col;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    let shx = 0, shy = 0;
    if (q.shake && view.shake > 0) {
      shx = (Math.random() - 0.5) * view.shake * S * 0.5;
      shy = (Math.random() - 0.5) * view.shake * S * 0.5;
    }

    // ---- background ----
    const pulse = q.pulse ? (view.pulse || 0) : 0;
    const bg = ctx.createLinearGradient(0, 0, 0, G);
    bg.addColorStop(0, rgb(col.top));
    bg.addColorStop(1, rgb(col.bot.map((v) => Math.min(255, v + pulse * 18))));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(shx, shy);

    const camX = view.camX;
    const toX = (x) => (x - camX) * S + this.playerScreenX;
    const toY = (y) => G - y * S;

    // ---- parallax decoration ----
    if (q.deco > 0) this.drawDeco(ctx, camX, view.time, pulse);

    // ---- ground ----
    ctx.fillStyle = rgb(col.ground);
    ctx.fillRect(-20, G, W + 40, H - G + 20);
    if (q.grid) {
      ctx.strokeStyle = rgb(col.line, 0.10);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const start = Math.floor(camX - this.playerScreenX / S) - 1;
      for (let i = start; i < start + this.viewBlocks + 3; i++) {
        const x = Math.round(toX(i)) + 0.5;
        ctx.moveTo(x, G); ctx.lineTo(x - S * 0.6, H);
      }
      for (let r = 1; r < 6; r++) { const y = G + r * r * S * 0.18; ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    }
    // floor line
    this.glowLine(ctx, 0, G, W, G, rgb(col.line), Math.max(2, S * 0.06), 1 + pulse);
    const fade = ctx.createLinearGradient(0, G, 0, G + S * 1.2);
    fade.addColorStop(0, rgb(col.line, 0.18)); fade.addColorStop(1, rgb(col.line, 0));
    ctx.fillStyle = fade; ctx.fillRect(0, G, W, S * 1.2);

    // ---- best distance marker ----
    if (view.bestX > 0) {
      const bx = toX(view.bestX);
      if (bx > -50 && bx < W + 50) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx, G); ctx.lineTo(bx, G - S * 5); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = `800 ${Math.max(11, S * 0.32)}px Orbitron, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('BEST', bx, G - S * 5.2);
      }
    }

    // ---- obstacles ----
    const obs = view.obs || [];
    const minX = camX - this.playerScreenX / S - 2, maxX = minX + this.viewBlocks + 4;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.x + o.w < minX) continue;
      if (o.x > maxX) break;
      if (o.t === 'b') this.drawBlock(ctx, toX(o.x), toY(o.y + o.h), o.w * S, o.h * S);
      else this.drawSpike(ctx, toX(o.x), toY(o.y), S);
    }

    // ---- particles ----
    const parts = view.particles || [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = p.size * S * (p.shrink ? a : 1);
      ctx.save();
      ctx.translate(toX(p.x), toY(p.y));
      ctx.rotate(p.rot || 0);
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // ---- player ----
    const pl = view.player;
    if (pl && pl.visible !== false) {
      const cx = toX(pl.x + 0.5), cy = toY(pl.y + 0.5);
      ctx.save();
      ctx.translate(cx, cy + S * 0.5);
      ctx.scale(pl.sx || 1, pl.sy || 1);
      ctx.translate(0, -S * 0.5);
      ctx.rotate(pl.angle || 0);
      if (pl.alpha !== undefined) ctx.globalAlpha = pl.alpha;
      if (q.glow) { ctx.shadowColor = view.skin.color; ctx.shadowBlur = S * (0.45 + pulse * 0.4); }
      view.skin.draw(ctx, S, view.time);
      ctx.restore();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // practice-mode hit flash
    if (view.flash > 0) {
      ctx.fillStyle = `rgba(255,60,90,${Math.min(0.18, view.flash) * 0.8})`;
      ctx.fillRect(0, 0, W, H);
    }
  };

  Renderer.prototype.glowLine = function (ctx, x0, y0, x1, y1, color, width, intensity) {
    const q = this.quality;
    ctx.strokeStyle = color;
    if (q.softGlow) {
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = width * 4;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (q.glow) { ctx.shadowColor = color; ctx.shadowBlur = 14 * (intensity || 1); }
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.shadowBlur = 0;
  };

  Renderer.prototype.drawBlock = function (ctx, x, y, w, h) {
    const S = this.scale, q = this.quality;
    const line = rgb(this.col.line);
    ctx.fillStyle = '#05040c';
    ctx.fillRect(x, y, w, h);
    // inner tile pattern
    ctx.strokeStyle = rgb(this.col.line, 0.22);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < Math.round(w / S); i++) { ctx.moveTo(x + i * S, y); ctx.lineTo(x + i * S, y + h); }
    for (let j = 1; j < Math.round(h / S); j++) { ctx.moveTo(x, y + j * S); ctx.lineTo(x + w, y + j * S); }
    ctx.stroke();
    const ins = S * 0.22;
    ctx.strokeStyle = rgb(this.col.line, 0.35);
    ctx.strokeRect(x + ins, y + ins, w - ins * 2, h - ins * 2);
    // bright outline
    if (q.glow) { ctx.shadowColor = line; ctx.shadowBlur = S * 0.35; }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, S * 0.07);
    ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
    ctx.shadowBlur = 0;
    // top highlight in the zone accent
    ctx.fillStyle = line;
    ctx.fillRect(x, y, w, Math.max(2, S * 0.07));
  };

  Renderer.prototype.drawSpike = function (ctx, x, baseY, S) {
    const q = this.quality;
    const line = rgb(this.col.line);
    ctx.beginPath();
    ctx.moveTo(x + S * 0.04, baseY);
    ctx.lineTo(x + S * 0.5, baseY - S * 0.98);
    ctx.lineTo(x + S * 0.96, baseY);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, baseY - S, 0, baseY);
    g.addColorStop(0, '#1a1428'); g.addColorStop(1, '#05040c');
    ctx.fillStyle = g;
    ctx.fill();
    if (q.glow) { ctx.shadowColor = line; ctx.shadowBlur = S * 0.35; }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, S * 0.07);
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.shadowBlur = 0;
    // inner accent triangle
    ctx.beginPath();
    ctx.moveTo(x + S * 0.32, baseY - S * 0.12);
    ctx.lineTo(x + S * 0.5, baseY - S * 0.5);
    ctx.lineTo(x + S * 0.68, baseY - S * 0.12);
    ctx.closePath();
    ctx.fillStyle = rgb(this.col.line, 0.55);
    ctx.fill();
  };

  // Deterministic parallax squares (no allocation per frame).
  Renderer.prototype.drawDeco = function (ctx, camX, time, pulse) {
    const W = this.W, G = this.groundY, S = this.scale;
    const layers = this.quality.deco === 2 ? [0.12, 0.3] : [0.2];
    ctx.lineWidth = Math.max(1.5, S * 0.05);
    for (let li = 0; li < layers.length; li++) {
      const f = layers[li];
      const spacing = S * (li === 0 ? 4.2 : 3.1);
      const off = (camX * S * f) % spacing;
      const n = Math.ceil(W / spacing) + 2;
      const baseIndex = Math.floor((camX * S * f) / spacing);
      for (let i = -1; i < n; i++) {
        const id = baseIndex + i;
        const r = Math.abs(Math.sin(id * 12.9898 + li * 78.233) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(id * 39.3468 + li * 11.135) * 24634.6345) % 1;
        const size = S * (0.6 + r * (li === 0 ? 2.2 : 1.2)) * (1 + pulse * 0.08);
        const x = i * spacing - off + spacing * 0.5;
        const y = G * (0.12 + r2 * 0.62);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * (r - 0.5) * 0.6 + id);
        ctx.strokeStyle = rgb(this.col.deco, li === 0 ? 0.16 : 0.26);
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        if (r > 0.7) { ctx.fillStyle = rgb(this.col.deco, 0.07); ctx.fillRect(-size / 2, -size / 2, size, size); }
        ctx.restore();
      }
    }
  };

  window.DCRender = { Renderer, ENVS, envIndexFor, QUALITY };
})();
