import { drawMetalPanel, drawGlassPanel, drawPipe, drawWarningLight, drawScreen, roundRect } from './engine/draw.js';
import { GROUND_Y, GROUND_H } from './world/rooms.js';

export class Camera {
  constructor() { this.x = 0; this.y = 0; }
  follow(player, worldWidth, viewW, viewH, dt) {
    const targetX = player.centerX - viewW * 0.42;
    const targetY = player.centerY - viewH * 0.5;
    const lerpF = 1 - Math.pow(0.001, dt);
    this.x += (targetX - this.x) * lerpF;
    this.y += (targetY - this.y) * lerpF;
    this.x = Math.max(0, Math.min(worldWidth - viewW, this.x));
    this.y = Math.max(-420, Math.min(280, this.y));
  }
}

function accentForRoom(room) { return (room && room.accent) || '#34e2ff'; }

export function drawBackground(ctx, cam, viewW, viewH, room, t) {
  const accent = accentForRoom(room);
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, '#070b12');
  grad.addColorStop(0.55, '#0a1119');
  grad.addColorStop(1, '#04070a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  // distant glowing accent band tied to the current room's color
  ctx.save();
  ctx.globalAlpha = 0.10;
  const bandGrad = ctx.createRadialGradient(viewW * 0.5, viewH * 0.25, 40, viewW * 0.5, viewH * 0.25, viewW * 0.7);
  bandGrad.addColorStop(0, accent);
  bandGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.restore();

  // parallax grid floor/ceiling lines
  ctx.save();
  ctx.strokeStyle = 'rgba(120,180,210,0.05)';
  ctx.lineWidth = 1;
  const parallax = 0.35;
  const offsetX = -((cam.x * parallax) % 60);
  for (let x = offsetX; x < viewW + 60; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, viewH); ctx.stroke();
  }
  ctx.restore();

  // distant skyline of lab towers behind glass, parallax scrolled
  ctx.save();
  ctx.globalAlpha = 0.5;
  const towerParallax = 0.15;
  const baseY = GROUND_Y - cam.y + 40;
  for (let i = -2; i < 14; i++) {
    const tw = 60, th = 90 + (i % 4) * 40;
    const tx = i * 140 - ((cam.x * towerParallax) % 140);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(52,226,255,0.06)' : 'rgba(160,180,200,0.04)';
    ctx.fillRect(tx, baseY - th, tw, th);
  }
  ctx.restore();
}

function drawDecorItem(ctx, item, t, cam) {
  const x = item.x - cam.x, y = item.y - cam.y;
  switch (item.kind) {
    case 'pipe':
      drawPipe(ctx, item.x1 - cam.x, item.y1 - cam.y, item.x2 - cam.x, item.y2 - cam.y);
      break;
    case 'light':
      drawWarningLight(ctx, x, y, t, item.color);
      break;
    case 'screen':
      drawScreen(ctx, x, y, item.w, item.h, t, item.seed || 0);
      break;
    case 'stripe':
      ctx.save(); ctx.fillStyle = '#ffb703'; ctx.fillRect(x, y, item.w, item.h); ctx.restore();
      break;
    case 'sign':
      ctx.save();
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = 'rgba(255,183,3,0.85)';
      ctx.textAlign = 'left';
      ctx.fillText(item.text, x, y);
      ctx.restore();
      break;
    case 'window':
      drawGlassPanel(ctx, x, y, item.w, item.h);
      break;
    case 'duck':
      ctx.save();
      ctx.translate(x, y + Math.sin(t * 3) * 3);
      ctx.font = '26px sans-serif';
      ctx.fillText('🦆', -13, 10);
      ctx.restore();
      break;
    case 'scientist':
      ctx.save();
      ctx.font = '28px sans-serif';
      ctx.fillText('🧑‍🔬', x - 14, y + 10);
      ctx.font = '10px monospace';
      ctx.fillStyle = 'rgba(217,244,255,0.75)';
      ctx.textAlign = 'center';
      const bobble = Math.sin(t * 1.5 + item.x) > 0.7;
      if (bobble) ctx.fillText(item.line, x, y - 24);
      ctx.restore();
      break;
    default: break;
  }
}

export function drawWorld(ctx, level, cam, viewW, viewH, t) {
  const margin = 200;
  for (const room of level.rooms) {
    if (room.xEnd < cam.x - margin || room.xStart > cam.x + viewW + margin) continue;
    for (const d of room.decor) drawDecorItem(ctx, d, t, cam);
    for (const p of room.platforms) drawEntity(ctx, p, cam, t);
    for (const f of room.fallingPlatforms) drawEntity(ctx, f, cam, t);
    for (const d of room.doors) drawEntity(ctx, d, cam, t);
    for (const k of room.killZones) drawEntity(ctx, k, cam, t);
    for (const u of room.updrafts) drawEntityXY(ctx, u, cam, t);
    for (const sw of room.switches) drawEntityXY(ctx, sw, cam, t);
    for (const c of room.cameras) drawEntityXY(ctx, c, cam, t);
    for (const l of room.lasers) drawLaser(ctx, l, cam, t);
    for (const coin of room.coins) {
      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      coin.draw(ctx, t, level.collectedCoinIds.has(coin.id));
      ctx.restore();
    }
    if (room.checkpoint) {
      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      room.checkpoint.draw(ctx, t, level.activatedCheckpoints.has(room.checkpoint.index));
      ctx.restore();
    }
    if (room.exitDoor) {
      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      room.exitDoor.draw(ctx, t);
      ctx.restore();
    }
    if (room.lockdownWall) {
      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      room.lockdownWall.draw(ctx, t);
      ctx.restore();
    }
  }
}

function drawEntity(ctx, e, cam, t) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  e.draw(ctx, t);
  ctx.restore();
}
function drawEntityXY(ctx, e, cam, t) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  e.draw(ctx, t);
  ctx.restore();
}
function drawLaser(ctx, l, cam, t) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  l.draw(ctx, t);
  ctx.restore();
}

const TRAIL_RAINBOW = (i, t) => `hsl(${(t * 120 + i * 30) % 360},90%,60%)`;

function drawArm(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#dfe8f0';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 15);
  ctx.stroke();
  ctx.fillStyle = '#dfe8f0';
  ctx.beginPath();
  ctx.arc(0, 15, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayer(ctx, player, cam, t, trailColor, emoteId = 'emote_wiggle') {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // trail
  player.trail.forEach((p, i) => {
    const alpha = Math.max(0, p.life / 0.35) * 0.5;
    const color = trailColor === 'rainbow' ? TRAIL_RAINBOW(i, t) : trailColor;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8 * (p.life / 0.35), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  ctx.save();
  const cx = player.x + player.w / 2, cy = player.y + player.h / 2;
  ctx.translate(cx, cy);
  ctx.scale(player.facing < 0 ? -1 : 1, player.gravityDir < 0 ? -1 : 1);
  const sx = player.gravityDir < 0 || player.facing < 0 ? 1 / player.squash : player.squash;
  ctx.scale(1 / player.squash, player.squash);
  const dancing = player.danceTimer > 0;
  if (dancing) {
    ctx.rotate(emoteId === 'emote_spin' ? t * 14 : Math.sin(t * 11) * 0.22);
  }
  const flicker = player.invuln > 0 ? (Math.floor(t * 20) % 2 === 0 ? 0.35 : 1) : 1;
  ctx.globalAlpha = flicker;

  // suit body (light armor plating so the character reads against the dark lab)
  ctx.fillStyle = '#dfe8f0';
  roundRect(ctx, -player.w / 2, -player.h / 2 + 6, player.w, player.h - 6, 6);
  ctx.fill();
  ctx.strokeStyle = '#7a92a3';
  ctx.lineWidth = 1.5;
  roundRect(ctx, -player.w / 2, -player.h / 2 + 6, player.w, player.h - 6, 6);
  ctx.stroke();
  // shoulder/torso shading
  ctx.fillStyle = 'rgba(52,80,100,0.35)';
  roundRect(ctx, -player.w / 2, player.h / 2 - 20, player.w, 14, 4);
  ctx.fill();
  // helmet
  ctx.fillStyle = '#2a3542';
  roundRect(ctx, -player.w / 2 + 1, -player.h / 2 + 2, player.w - 2, 16, 6);
  ctx.fill();
  // visor
  ctx.fillStyle = '#34e2ff';
  ctx.shadowColor = '#34e2ff';
  ctx.shadowBlur = 10;
  roundRect(ctx, -player.w / 2 + 4, -player.h / 2 + 7, player.w - 8, 8, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  // chest light (equals trail color accent)
  ctx.fillStyle = trailColor === 'rainbow' ? TRAIL_RAINBOW(0, t) : trailColor;
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(0, 6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // legs/boots
  ctx.fillStyle = '#2a3542';
  ctx.fillRect(-player.w / 2 + 3, player.h / 2 - 8, 7, 8);
  ctx.fillRect(player.w / 2 - 10, player.h / 2 - 8, 7, 8);

  // dance emote — visuals depend on which one is equipped
  if (dancing) {
    const shoulderY = -player.h / 2 + 20;
    let emoji = '🎶';
    if (emoteId === 'emote_spin') {
      emoji = '✨';
      drawArm(ctx, -player.w / 2, shoulderY, -1.3);
      drawArm(ctx, player.w / 2, shoulderY, 1.3);
    } else if (emoteId === 'emote_wave') {
      emoji = '👋';
      drawArm(ctx, -player.w / 2, shoulderY, 2.6); // resting arm
      drawArm(ctx, player.w / 2, shoulderY, -2.4 + Math.sin(t * 9) * 0.35); // raised, waving
    } else {
      drawArm(ctx, -player.w / 2, shoulderY, Math.sin(t * 13) * 1.1 - 0.6);
      drawArm(ctx, player.w / 2, shoulderY, Math.sin(t * 13 + Math.PI) * 1.1 + 0.6);
    }
    ctx.save();
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(emoji, Math.sin(t * 7) * 10, -player.h / 2 - 8);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

// ------------------------------ particles / victory FX ------------------------------
export class ParticleSystem {
  constructor() { this.particles = []; this.fxTimer = 0; }
  reset() { this.particles = []; this.fxTimer = 0; }
  popAt(x, y, color = '#ffd54a', count = 10) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 60 + Math.random() * 120;
      this.particles.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 40,
        life: 0.5 + Math.random() * 0.3, maxLife: 0.8, color, size: 2 + Math.random() * 2, gravity: 400,
      });
    }
  }
  update(dt) {
    for (const p of this.particles) {
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  draw(ctx, cam) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

const CONFETTI_COLORS = ['#ff3860', '#34e2ff', '#ffd54a', '#7cff3a', '#c34dff', '#ff8a3d'];

export class VictoryFX {
  constructor() { this.t = 0; this.pieces = []; this.burstTimer = 0; }
  start(effectId, viewW, viewH) {
    this.effectId = effectId; this.t = 0; this.pieces = []; this.burstTimer = 0;
    this.viewW = viewW; this.viewH = viewH;
    if (effectId === 'victory_confetti' || effectId === 'victory_ducks') {
      const count = 60;
      for (let i = 0; i < count; i++) this.pieces.push(this._spawnFaller(effectId, viewW, viewH, true));
    }
  }
  _spawnFaller(effectId, viewW, viewH, randomY = false) {
    return {
      x: Math.random() * viewW,
      y: randomY ? Math.random() * viewH : -20,
      vx: (Math.random() - 0.5) * 40,
      vy: 60 + Math.random() * 80,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 4,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      size: effectId === 'victory_ducks' ? 20 : 6 + Math.random() * 5,
    };
  }
  update(dt, viewW, viewH) {
    if (!this.effectId || this.effectId === 'victory_none') return;
    this.t += dt;
    if (this.effectId === 'victory_confetti' || this.effectId === 'victory_ducks') {
      for (const p of this.pieces) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.y > viewH + 20) { p.y = -20; p.x = Math.random() * viewW; }
      }
    } else if (this.effectId === 'victory_fireworks') {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstTimer = 0.55 + Math.random() * 0.4;
        const bx = viewW * (0.2 + Math.random() * 0.6), by = viewH * (0.2 + Math.random() * 0.4);
        const color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
        for (let i = 0; i < 26; i++) {
          const a = (Math.PI * 2 * i) / 26;
          const speed = 80 + Math.random() * 90;
          this.pieces.push({ x: bx, y: by, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.9, maxLife: 0.9, color, size: 3 });
        }
      }
      for (const p of this.pieces) { p.vy += 90 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      this.pieces = this.pieces.filter((p) => p.life > 0);
    }
  }
  draw(ctx, viewW, viewH) {
    if (!this.effectId || this.effectId === 'victory_none') return;
    ctx.save();
    if (this.effectId === 'victory_confetti') {
      for (const p of this.pieces) {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.6);
        ctx.restore();
      }
    } else if (this.effectId === 'victory_ducks') {
      ctx.font = '20px sans-serif';
      for (const p of this.pieces) {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.rot) * 0.3);
        ctx.fillText('🦆', -10, 8);
        ctx.restore();
      }
    } else if (this.effectId === 'victory_fireworks') {
      for (const p of this.pieces) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (this.effectId === 'victory_disco') {
      const hue = (this.t * 140) % 360;
      ctx.globalAlpha = 0.18 + 0.08 * Math.sin(this.t * 8);
      ctx.fillStyle = `hsl(${hue},90%,55%)`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.translate(viewW / 2, viewH / 2);
        ctx.rotate(this.t * 1.4 + (i * Math.PI) / 3);
        ctx.fillStyle = `hsl(${(hue + i * 60) % 360},90%,60%)`;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(-4, -600, 8, 1200);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
