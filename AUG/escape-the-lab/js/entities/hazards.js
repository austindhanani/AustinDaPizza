import { rectsOverlap, segmentIntersectsRect, clamp } from '../engine/physics.js';
import { drawMetalPanel, drawGlassPanel, drawHazardStripe, drawWarningLight, roundRect } from '../engine/draw.js';
import { audio } from '../engine/audio.js';

let idCounter = 0;
const nextId = () => `e${idCounter++}`;

// ---------- motion helpers ----------
export function oscillate(ax, ay, speed, phase = 0) {
  return (t) => ({ dx: ax * Math.sin(t * speed + phase), dy: ay * Math.sin(t * speed + phase) });
}
export function crusherWave(amplitude, period, phase = 0) {
  // Long safe (retracted) window, quick slam, short hold, quick rise — plenty of
  // time to walk through between slams.
  return (t) => {
    let p = ((t + phase) % period) / period;
    if (p < 0) p += 1;
    let f = 0;
    if (p < 0.58) f = 0;
    else if (p < 0.66) f = (p - 0.58) / 0.08;
    else if (p < 0.8) f = 1;
    else f = 1 - (p - 0.8) / 0.2;
    return { dx: 0, dy: amplitude * clamp(f, 0, 1) };
  };
}

// ---------- base rect entity (platforms + moving hazards share this) ----------
class MotionRect {
  constructor({ x, y, w, h, motion = null, solid = false }) {
    this.id = nextId();
    this.baseX = x; this.baseY = y; this.w = w; this.h = h;
    this.motion = motion;
    this.solid = solid;
    this.offset = { dx: 0, dy: 0 };
    this.delta = { dx: 0, dy: 0 };
  }
  get rect() { return { x: this.baseX + this.offset.dx, y: this.baseY + this.offset.dy, w: this.w, h: this.h }; }
  update(dt, t) {
    if (!this.motion) return;
    const prev = this.offset;
    const next = this.motion(t);
    this.delta = { dx: next.dx - prev.dx, dy: next.dy - prev.dy };
    this.offset = next;
  }
}

export class Platform extends MotionRect {
  constructor(opts) {
    super({ ...opts, solid: true });
    this.style = opts.style || 'metal'; // metal | glass | hazard
    this.label = opts.label || null;
  }
  draw(ctx, t) {
    const r = this.rect;
    if (this.style === 'glass') drawGlassPanel(ctx, r.x, r.y, r.w, r.h);
    else drawMetalPanel(ctx, r.x, r.y, r.w, r.h, { hazard: this.style === 'hazard' });
  }
}

export class FallingPlatform extends MotionRect {
  constructor(opts) {
    super({ ...opts, solid: true });
    this.state = 'idle'; // idle -> shaking -> gone -> (respawns to idle)
    this.timer = 0;
  }
  reset() { this.state = 'idle'; this.timer = 0; this.solid = true; }
  notifyStandingOn() {
    if (this.state === 'idle') { this.state = 'shaking'; this.timer = 0.75; }
  }
  update(dt) {
    if (this.state === 'shaking') {
      this.timer -= dt;
      if (this.timer <= 0) { this.state = 'gone'; this.solid = false; this.timer = 1.8; }
    } else if (this.state === 'gone') {
      this.timer -= dt;
      if (this.timer <= 0) this.reset();
    }
  }
  draw(ctx) {
    const r = this.rect;
    if (this.state === 'gone') return;
    let shakeX = 0, shakeY = 0;
    if (this.state === 'shaking') {
      const s = (0.45 - this.timer) * 40;
      shakeX = Math.sin(s) * 2; shakeY = Math.cos(s * 1.3) * 1.5;
    }
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawMetalPanel(ctx, r.x, r.y, r.w, r.h, { hazard: true });
    ctx.restore();
  }
}

// ---------- kill zones (crushers, toxic floor, fan blades, lockdown wall) ----------
export class KillZone extends MotionRect {
  constructor(opts) {
    super({ ...opts, solid: false });
    this.kind = opts.kind || 'generic';
  }
  draw(ctx, t) {
    const r = this.rect;
    if (this.kind === 'crusher') {
      ctx.save();
      drawMetalPanel(ctx, r.x, r.y, r.w, r.h, { rivets: false });
      drawHazardStripe(ctx, r.x, r.y + r.h - 10, r.w, 10);
      ctx.fillStyle = 'rgba(255,56,96,0.5)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(r.x + 10 + i * ((r.w - 20) / 3), r.y + r.h - 5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (this.kind === 'toxic') {
      ctx.save();
      const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      grad.addColorStop(0, '#7cff3a');
      grad.addColorStop(0.15, '#3d9e1c');
      grad.addColorStop(1, '#0c2606');
      ctx.fillStyle = grad;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#baff6e';
      for (let i = 0; i < r.w / 26; i++) {
        const bx = r.x + 13 + i * 26;
        const by = r.y + 6 + Math.sin(t * 3 + i) * 4;
        ctx.beginPath(); ctx.arc(bx, by, 3 + Math.sin(t * 2 + i) * 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (this.kind === 'fan') {
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
      ctx.rotate(t * 22);
      ctx.fillStyle = '#8fa4b3';
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.fillRect(-4, 0, 8, r.h / 2);
      }
      ctx.fillStyle = '#3a4756';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (this.kind === 'lockdown') {
      ctx.save();
      const grad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
      grad.addColorStop(0, 'rgba(255,56,96,0.05)');
      grad.addColorStop(1, 'rgba(255,56,96,0.9)');
      ctx.fillStyle = grad;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.restore();
    } else {
      ctx.save();
      drawHazardStripe(ctx, r.x, r.y, r.w, r.h);
      ctx.restore();
    }
  }
}

// ---------- lasers ----------
export class Laser {
  constructor({ x1, y1, x2, y2, mode = 'pulse', period = 2.2, onFraction = 0.45, phase = 0, pivot = null, rotSpeed = 1.2, angleMin = -0.6, angleMax = 0.6, length = 200 }) {
    this.id = nextId();
    this.mode = mode;
    this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2;
    this.period = period; this.onFraction = onFraction; this.phase = phase;
    this.pivot = pivot; this.rotSpeed = rotSpeed; this.angleMin = angleMin; this.angleMax = angleMax; this.length = length;
    this.on = mode === 'sweep';
    this.warning = false;
    this._wasOn = this.on;
  }
  update(dt, t) {
    if (this.mode === 'pulse') {
      let p = ((t + this.phase) % this.period) / this.period;
      if (p < 0) p += 1;
      this.warning = p >= this.onFraction - 0.18 && p < this.onFraction;
      const wasOn = this.on;
      this.on = p < this.onFraction;
      if (this.on && !wasOn) audio.laserZap();
    } else if (this.mode === 'sweep') {
      const span = this.angleMax - this.angleMin;
      const p = (Math.sin(t * this.rotSpeed + this.phase) + 1) / 2;
      const angle = this.angleMin + span * p;
      this.x1 = this.pivot.x; this.y1 = this.pivot.y;
      this.x2 = this.pivot.x + Math.cos(angle) * this.length;
      this.y2 = this.pivot.y + Math.sin(angle) * this.length;
      this.on = true;
    }
  }
  hits(rect) {
    if (!this.on) return false;
    return segmentIntersectsRect(this.x1, this.y1, this.x2, this.y2, rect);
  }
  draw(ctx, t) {
    ctx.save();
    if (this.mode === 'pulse' && this.pivot) {
      ctx.fillStyle = '#3a4756';
      ctx.beginPath(); ctx.arc(this.x1, this.y1, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(this.x2, this.y2, 9, 0, Math.PI * 2); ctx.fill();
    }
    if (this.on) {
      ctx.strokeStyle = 'rgba(255,56,96,0.25)';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(this.x1, this.y1); ctx.lineTo(this.x2, this.y2); ctx.stroke();
      ctx.strokeStyle = '#ff3860';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ff3860';
      ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(this.x1, this.y1); ctx.lineTo(this.x2, this.y2); ctx.stroke();
    } else if (this.warning) {
      ctx.strokeStyle = 'rgba(255,183,3,0.6)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(this.x1, this.y1); ctx.lineTo(this.x2, this.y2); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(this.x1, this.y1); ctx.lineTo(this.x2, this.y2); ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------- security camera ----------
export class SecurityCamera {
  constructor({ x, y, range = 260, halfAngle = 0.34, angleMin, angleMax, speed = 0.9, phase = 0 }) {
    this.id = nextId();
    this.x = x; this.y = y;
    this.range = range; this.halfAngle = halfAngle;
    this.angleMin = angleMin; this.angleMax = angleMax; this.speed = speed; this.phase = phase;
    this.angle = angleMin;
    this.grace = 0;
    this.alert = 0;
  }
  update(dt, t) {
    const span = this.angleMax - this.angleMin;
    const p = (Math.sin(t * this.speed + this.phase) + 1) / 2;
    this.angle = this.angleMin + span * p;
  }
  sees(player) {
    const dx = player.centerX - this.x, dy = player.centerY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.range) return false;
    const ang = Math.atan2(dy, dx);
    let diff = Math.atan2(Math.sin(ang - this.angle), Math.cos(ang - this.angle));
    return Math.abs(diff) <= this.halfAngle;
  }
  checkAndMaybeKill(player, dt) {
    if (this.sees(player)) {
      this.grace += dt;
      this.alert = clamp(this.alert + dt * 4, 0, 1);
      if (this.grace > 0.6) return true;
    } else {
      this.grace = 0;
      this.alert = clamp(this.alert - dt * 3, 0, 1);
    }
    return false;
  }
  draw(ctx, t) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    const coneColor = this.alert > 0.05 ? `rgba(255,56,96,${0.1 + this.alert * 0.25})` : 'rgba(255,183,3,0.10)';
    ctx.fillStyle = coneColor;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, this.range, -this.halfAngle, this.halfAngle);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = '#232d38';
    roundRect(ctx, -10, -8, 20, 16, 4);
    ctx.fill();
    ctx.rotate(this.angle);
    ctx.fillStyle = this.alert > 0.5 ? '#ff3860' : '#34e2ff';
    ctx.beginPath(); ctx.arc(10, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ---------- updraft / fan wind zone ----------
export class UpdraftZone {
  constructor({ x, y, w, h, force = 900 }) {
    this.id = nextId();
    this.x = x; this.y = y; this.w = w; this.h = h; this.force = force;
    this.t = 0;
  }
  update(dt) { this.t += dt; }
  apply(player, dt) {
    if (rectsOverlap(player.rect, this)) {
      player.vy -= this.force * dt;
      player.updraft = 1;
    }
  }
  draw(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120,220,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = this.y + this.h - ((this.t * 140 + i * this.h / 3) % this.h);
      ctx.beginPath();
      ctx.moveTo(this.x + this.w * 0.3, yy);
      ctx.lineTo(this.x + this.w * 0.5, yy - 14);
      ctx.lineTo(this.x + this.w * 0.7, yy);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------- switches + doors ----------
export class Switch {
  constructor({ x, y, w = 20, h = 26, group = 'a' }) {
    this.id = nextId();
    this.x = x; this.y = y; this.w = w; this.h = h; this.group = group;
    this.active = false;
  }
  reset() { this.active = false; }
  checkActivate(player) {
    if (this.active) return false;
    // Swept check too — at very high speed boosts a single frame's end position
    // can land entirely on the far side of the switch without ever overlapping it.
    const crossed = rectsOverlap(player.rect, this)
      || segmentIntersectsRect(player.sweepStartX, player.sweepStartY, player.centerX, player.centerY, this);
    if (crossed) {
      this.active = true;
      audio.switchOn();
      return true;
    }
    return false;
  }
  draw(ctx) {
    ctx.save();
    drawMetalPanel(ctx, this.x - 4, this.y, this.w + 8, this.h, { rivets: false });
    ctx.fillStyle = this.active ? '#3dff8a' : '#ff3860';
    roundRect(ctx, this.x, this.y + 6, this.w, this.h - 12, 4);
    ctx.fill();
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = this.active ? 14 : 6;
    ctx.fill();
    ctx.restore();
  }
}

export class Door extends MotionRect {
  constructor({ x, y, w, h, requires = [] }) {
    super({ x, y, w, h, solid: true });
    this.requires = requires; // switches that must all be active
    this.open = false;
  }
  update(dt, t, switches) {
    const shouldOpen = this.requires.every((sw) => sw.active);
    if (shouldOpen && !this.open) { this.open = true; audio.door(); }
    if (!shouldOpen && this.open) this.open = false;
    this.solid = !this.open;
    const target = this.open ? -this.h : 0;
    this.offset.dy += (target - this.offset.dy) * Math.min(1, dt * 6);
    this.delta = { dx: 0, dy: 0 };
  }
  draw(ctx) {
    const r = this.rect;
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.baseX, this.baseY, this.w, this.h);
    ctx.clip();
    drawMetalPanel(ctx, r.x, r.y, r.w, r.h, { hazard: true, rivets: false });
    ctx.restore();
  }
}

// ---------- lockdown wall (final room chaser) ----------
export class LockdownWall {
  constructor({ startX, y, h, speed = 92 }) {
    this.id = nextId();
    this.startX = startX; this.x = startX; this.y = y; this.h = h; this.w = 40;
    this.speed = speed;
    this.armed = false;
  }
  arm() { this.armed = true; }
  update(dt) { if (this.armed) this.x += this.speed * dt; }
  get rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  draw(ctx, t) {
    const r = this.rect;
    ctx.save();
    const grad = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
    grad.addColorStop(0, 'rgba(255,56,96,0.05)');
    grad.addColorStop(1, 'rgba(255,20,40,0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(r.x - 260, r.y, r.w + 260, r.h);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(255,${80 + i * 10},90,${0.5 - i * 0.07})`;
      ctx.fillRect(r.x + r.w + i * 8, r.y, 3, r.h);
    }
    ctx.restore();
  }
}

// ---------- coins ----------
export class Coin {
  constructor({ x, y, roomIndex }) {
    this.id = nextId();
    this.x = x; this.y = y; this.r = 9;
    this.roomIndex = roomIndex;
  }
  get rect() { return { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 }; }
  draw(ctx, t, collected) {
    if (collected) return;
    ctx.save();
    const bob = Math.sin(t * 4 + this.x * 0.05) * 3;
    ctx.translate(this.x, this.y + bob);
    const spin = Math.abs(Math.sin(t * 2 + this.x));
    ctx.scale(0.3 + spin * 0.7, 1);
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath(); ctx.arc(0, 0, this.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c98f0a';
    ctx.beginPath(); ctx.arc(0, 0, this.r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ---------- checkpoint beacon ----------
export class CheckpointBeacon {
  constructor({ x, y, index, gravityDir = 1 }) {
    this.id = nextId();
    this.x = x; this.y = y; this.w = 18; this.h = 60;
    this.index = index;
    this.gravityDir = gravityDir;
  }
  get rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  // Detection uses a tall column instead of the visible beacon's box so a high jump
  // arc (or a gravity-flipped ceiling walk) can never sail clean over the trigger.
  get triggerRect() { return { x: this.x - 10, y: -20000, w: this.w + 20, h: 40000 }; }
  draw(ctx, t, activated) {
    ctx.save();
    const color = activated ? '#3dff8a' : '#34e2ff';
    ctx.fillStyle = '#232d38';
    ctx.fillRect(this.x + this.w / 2 - 3, this.y, 6, this.h);
    drawWarningLight(ctx, this.x + this.w / 2, this.y + 6, t, activated ? '#3dff8a' : '#34e2ff');
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3);
    ctx.beginPath();
    ctx.ellipse(this.x + this.w / 2, this.y + this.h, 16, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export class ExitDoor {
  constructor({ x, y, w = 60, h = 110 }) {
    this.id = nextId();
    this.x = x; this.y = y; this.w = w; this.h = h;
  }
  get rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  // Same reasoning as CheckpointBeacon — the finish line must never be jumpable-over.
  get triggerRect() { return { x: this.x - 10, y: -20000, w: this.w + 20, h: 40000 }; }
  draw(ctx, t) {
    ctx.save();
    drawMetalPanel(ctx, this.x, this.y, this.w, this.h, { rivets: true });
    ctx.strokeStyle = '#3dff8a';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#3dff8a';
    ctx.shadowBlur = 10 + 6 * Math.sin(t * 4);
    ctx.strokeRect(this.x + 6, this.y + 6, this.w - 12, this.h - 12);
    ctx.fillStyle = '#3dff8a';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', this.x + this.w / 2, this.y - 8);
    ctx.restore();
  }
}
