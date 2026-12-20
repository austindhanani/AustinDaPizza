// ============================================================================
// The Minigame Arcade: a small 2D canvas engine and the six games.
// Each game works in its own "virtual" pixel size and is scaled to fit the
// screen, so it plays the same on a phone, tablet or computer.
// ============================================================================
import { state, save, addSnowflakes, sleighSpeed, teamIds } from './state.js';
import { MINIGAME_BY_ID, REINDEER, REINDEER_BY_ID, SLEIGH_BY_ID, AVATAR_BY_ID, TRAIL_BY_ID } from './data.js';
import { sfx } from './audio.js';

const $ = s => document.querySelector(s);
const hex = n => '#' + n.toString(16).padStart(6, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---- drawing helpers ------------------------------------------------------------
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function drawPresent(g, x, y, s, c1, c2, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = c1; rr(g, -s / 2, -s / 2, s, s, s * 0.12); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(-s / 2 + 2, -s / 2 + 2, s - 4, s * 0.18);
  g.fillStyle = c2; g.fillRect(-s * 0.09, -s / 2, s * 0.18, s); g.fillRect(-s / 2, -s * 0.09, s, s * 0.18);
  g.beginPath(); g.ellipse(-s * 0.16, -s / 2 - s * 0.08, s * 0.16, s * 0.1, -0.5, 0, 7); g.ellipse(s * 0.16, -s / 2 - s * 0.08, s * 0.16, s * 0.1, 0.5, 0, 7); g.fill();
  g.restore();
}
function drawGold(g, x, y, s, rot) {
  g.save(); g.shadowColor = '#ffd35a'; g.shadowBlur = 18; drawPresent(g, x, y, s, '#ffcf3a', '#fff6c8', rot); g.restore();
}
function drawCoal(g, x, y, s, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = '#262628';
  g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = s * (0.42 + (i % 2) * 0.12); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(-s * 0.12, -s * 0.12, s * 0.12, 0, 7); g.fill();
  g.restore();
}
function drawSnowflake(g, x, y, r, color = '#fff', lw = 3, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
    g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.22, -r * 0.75); g.moveTo(0, -r * 0.55); g.lineTo(r * 0.22, -r * 0.75); g.stroke();
  }
  g.restore();
}
function drawHouse(g, x, y, w, h, roof, wall, lit) {
  g.fillStyle = '#5a3a2a'; g.fillRect(x + w * 0.62, y - h * 0.18, w * 0.14, h * 0.3); // chimney
  g.fillStyle = wall; g.fillRect(x, y + h * 0.35, w, h * 0.65);
  g.fillStyle = roof; g.beginPath(); g.moveTo(x - w * 0.08, y + h * 0.4); g.lineTo(x + w / 2, y); g.lineTo(x + w * 1.08, y + h * 0.4); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - w * 0.08, y + h * 0.4); g.lineTo(x + w / 2, y); g.lineTo(x + w * 1.08, y + h * 0.4); g.lineTo(x + w * 0.98, y + h * 0.44); g.lineTo(x + w / 2, y + h * 0.1); g.lineTo(x + w * 0.02, y + h * 0.44); g.closePath(); g.fill();
  g.fillStyle = lit ? '#ffd76a' : '#24305e';
  g.fillRect(x + w * 0.14, y + h * 0.52, w * 0.24, h * 0.2); g.fillRect(x + w * 0.62, y + h * 0.52, w * 0.24, h * 0.2);
  g.fillStyle = '#7a1a1a'; g.fillRect(x + w * 0.42, y + h * 0.66, w * 0.16, h * 0.34);
}
function drawSleigh(g, x, y, s, body, trim, suit) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = trim; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-34, 16); g.lineTo(28, 16); g.quadraticCurveTo(40, 16, 38, 6); g.stroke(); // runner
  g.fillStyle = body; g.beginPath(); g.moveTo(-30, 12); g.lineTo(24, 12); g.quadraticCurveTo(34, 10, 32, -6); g.quadraticCurveTo(30, -12, 24, -6);
  g.lineTo(-10, -6); g.quadraticCurveTo(-24, -6, -30, -22); g.quadraticCurveTo(-38, -24, -36, -12); g.closePath(); g.fill();
  g.strokeStyle = trim; g.lineWidth = 2; g.stroke();
  g.fillStyle = suit; g.beginPath(); g.arc(-10, -14, 9, 0, 7); g.fill(); // Santa
  g.fillStyle = '#f2c4a0'; g.beginPath(); g.arc(-10, -26, 6, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(-10, -22, 5, 0, Math.PI); g.fill();
  g.fillStyle = suit; g.beginPath(); g.moveTo(-16, -30); g.lineTo(-4, -30); g.lineTo(-12, -40); g.closePath(); g.fill();
  g.fillStyle = '#8a5a2e'; g.beginPath(); g.arc(10, -12, 9, 0, 7); g.fill(); // sack
  g.restore();
}
function drawReindeerTop(g, x, y, ang, coat, antler, scale = 1, nose = null) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(scale, scale);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(2, 3, 17, 9, 0, 0, 7); g.fill();
  g.fillStyle = coat; g.beginPath(); g.ellipse(0, 0, 16, 8, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(15, 0, 6, 5, 0, 0, 7); g.fill();
  g.strokeStyle = antler; g.lineWidth = 2; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(14, 2 * s); g.lineTo(8, 10 * s); g.lineTo(4, 12 * s); g.moveTo(10, 7 * s); g.lineTo(13, 12 * s); g.stroke(); }
  g.fillStyle = nose || '#2a1a14'; g.beginPath(); g.arc(21, 0, nose ? 3 : 2, 0, 7); g.fill();
  g.restore();
}

class Snowfall {
  constructor(W, H, n = 60) { this.W = W; this.H = H; this.f = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: rand(1, 3), v: rand(20, 60), p: Math.random() * 6 })); }
  draw(g, dt, t) {
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (const s of this.f) {
      s.y += s.v * dt; s.x += Math.sin(t + s.p) * 10 * dt;
      if (s.y > this.H) { s.y = -5; s.x = Math.random() * this.W; }
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
    }
  }
}
function nightSky(g, W, H) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#0b1a45'); gr.addColorStop(0.6, '#24306e'); gr.addColorStop(1, '#4a4f86');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

class Particles {
  constructor() { this.p = []; }
  burst(x, y, colors, n = 14, sp = 160) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = rand(0.3, 1) * sp; this.p.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.4, 0.8), c: colors[i % colors.length] }); } }
  draw(g, dt) {
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i]; q.life -= dt; if (q.life <= 0) { this.p.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 300 * dt;
      g.globalAlpha = Math.min(1, q.life * 2); g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
}

// ---- shared player look ----------------------------------------------------------
function look() {
  const av = AVATAR_BY_ID[state.avatar] || AVATAR_BY_ID.default;
  const sl = SLEIGH_BY_ID[state.sleigh] || SLEIGH_BY_ID.classic;
  const tr = TRAIL_BY_ID[state.trail] || TRAIL_BY_ID.snowdust;
  const trail = tr.id === 'snowdust' ? ['#e8203a', '#1f9e4a', '#2a6fdb', '#ffd35a'] : tr.colors.map(hex); // default: festive colors
  return { suit: hex(av.style.suit === 0xffffff ? 0xd4141f : av.style.suit), trim: hex(av.style.trim), sleighBody: hex(sl.style.body), sleighTrim: hex(sl.style.trim), trail };
}

// =============================================================================
// 1. Present Shooter — houses fall from the sky; shoot presents up to hit
//    them before they reach the ground. A house that lands costs a life.
// =============================================================================
const ROOFS = ['#c8102e', '#1f6b34', '#2a4a8a', '#7a2a5a', '#8a5a1a'];
const WALLS = ['#e8d4b0', '#c8a27a', '#9fc4e8', '#f2c4c4', '#d8e8c8'];
class Shooter {
  constructor(a) {
    this.a = a; this.W = 480; this.H = 720;
    this.look = look();
    const team = sleighSpeed();
    this.moveSpeed = 300 + team * 2.5;           // faster sleigh team = faster sleigh
    this.fireDelay = 0.3 - Math.min(0.1, team * 0.0012);
    this.px = this.W / 2; this.lives = 3; this.score = 0; this.hits = 0; this.time = 0; this.cool = 0; this.flash = 0;
    this.spawnT = 0.8; this.shots = []; this.houses = []; this.fx = new Particles(); this.snow = new Snowfall(this.W, this.H, 40); this.pops = [];
  }
  get level() { return 1 + Math.floor(this.time / 15); }
  spawn() {
    const w = 52, x = rand(10, this.W - w - 10);
    const big = Math.random() < Math.min(0.3, this.time / 120);   // later on: bigger houses that need 2 hits
    this.houses.push({ x, y: -50, w: big ? 64 : w, h: big ? 58 : 46, hp: big ? 2 : 1, max: big ? 2 : 1,
      v: 40 + this.time * 1.1 + rand(0, 25), sway: rand(0, 6), roof: ROOFS[Math.floor(Math.random() * 5)], wall: WALLS[Math.floor(Math.random() * 5)] });
  }
  update(dt) {
    this.time += dt;
    const k = this.a.keys, b = this.a.btn;
    let mv = 0; if (k.has('ArrowLeft') || k.has('KeyA') || b.left) mv -= 1; if (k.has('ArrowRight') || k.has('KeyD') || b.right) mv += 1;
    if (mv) this.px += mv * this.moveSpeed * dt;
    else if (this.a.pointer.down) this.px += clamp(this.a.pointer.x - this.px, -this.moveSpeed * dt, this.moveSpeed * dt);
    this.px = clamp(this.px, 34, this.W - 34);
    this.cool -= dt; this.flash -= dt;
    if ((k.has('Space') || this.a.pointer.down || b.fire) && this.cool <= 0) {
      this.cool = this.fireDelay; sfx('throw');
      this.shots.push({ x: this.px + 8, y: this.H - 92, c: this.look.trail[this.shots.length % this.look.trail.length], r: Math.random() * 6 });
    }
    for (const s of this.shots) { s.y -= 660 * dt; s.r += dt * 8; }
    // houses fall faster and more often as time goes on
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawn(); this.spawnT = Math.max(0.45, 1.5 - this.time * 0.018) * rand(0.75, 1.25); }
    for (const h of this.houses) {
      h.y += h.v * dt; h.sway += dt;
      for (const s of this.shots) {
        if (!s.dead && h.hp > 0 && s.x > h.x - 6 && s.x < h.x + h.w + 6 && s.y > h.y && s.y < h.y + h.h) {
          s.dead = true; h.hp--;
          if (h.hp <= 0) {
            const pts = h.max > 1 ? 25 : 10; this.score += pts; this.hits++;
            this.fx.burst(h.x + h.w / 2, h.y + h.h / 2, ['#ffd76a', '#ffffff', s.c], 20); sfx(h.max > 1 ? 'goldhit' : 'hit');
            this.pops.push({ x: h.x + h.w / 2, y: h.y, t: '+' + pts, life: 0.8 });
          } else { sfx('click'); this.fx.burst(s.x, s.y, ['#fff'], 6, 80); }
        }
      }
      if (h.hp > 0 && h.y + h.h >= this.H - 40) {
        h.hp = 0; h.landed = true; this.lives--; this.flash = 0.35; sfx('bump');
        this.fx.burst(h.x + h.w / 2, this.H - 44, ['#ffffff', '#ff9aa2'], 22);
      }
    }
    this.houses = this.houses.filter(h => h.hp > 0);
    this.shots = this.shots.filter(s => s.y > -20 && !s.dead);
    if (this.lives <= 0) this.end();
  }
  end() {
    this.a.finish({ title: '🎁 Deliveries complete!', score: this.score, reward: Math.min(60, Math.floor(this.score / 12)),
      lines: [`Houses hit: ${this.hits}`, `Score: ${this.score}`, `Lasted ${Math.floor(this.time)}s`], bestValue: this.score, bestLabel: 'High score' });
  }
  draw(g, dt, t) {
    nightSky(g, this.W, this.H);
    g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(400, 60, 26, 0, 7); g.fill();
    this.snow.draw(g, dt, t);
    g.fillStyle = '#eef4ff'; g.fillRect(0, this.H - 40, this.W, 40);
    for (const h of this.houses) {
      g.save(); g.translate(h.x + h.w / 2, h.y + h.h / 2); g.rotate(Math.sin(h.sway * 2) * 0.06); g.translate(-h.w / 2, -h.h / 2);
      drawHouse(g, 0, 0, h.w, h.h, h.roof, h.wall, h.hp < h.max || Math.sin(t * 3 + h.sway) > 0);
      if (h.max > 1) { g.fillStyle = '#ffd35a'; g.font = 'bold 14px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.fillText('×' + h.hp, h.w / 2, -6); }
      g.restore();
    }
    for (const s of this.shots) drawPresent(g, s.x, s.y, 16, s.c, '#ffffff', s.r);
    drawSleigh(g, this.px, this.H - 70, 1.15, this.look.sleighBody, this.look.sleighTrim, this.look.suit);
    this.fx.draw(g, dt);
    g.font = 'bold 22px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd76a';
    for (const p of this.pops) { p.life -= dt; p.y -= 50 * dt; g.globalAlpha = Math.max(0, p.life); g.fillText(p.t, p.x, p.y); }
    g.globalAlpha = 1; this.pops = this.pops.filter(p => p.life > 0);
    if (this.flash > 0) { g.fillStyle = `rgba(255,60,80,${this.flash})`; g.fillRect(0, 0, this.W, this.H); }
  }
  hud() { return [['Score', this.score], ['Level', this.level], ['Lives', '❤️'.repeat(Math.max(0, this.lives)) || '—']]; }
}
Shooter.buttons = [{ id: 'left', label: '◀', hold: true }, { id: 'fire', label: '🎁 Fire', hold: true, wide: true }, { id: 'right', label: '▶', hold: true }];

// =============================================================================
// 2. Snowy Maze — easy maze, small prize
// =============================================================================
class Maze {
  constructor(a) {
    this.a = a; this.cols = 8; this.rows = 10; this.cs = 52; this.W = this.cols * this.cs + 32; this.H = this.rows * this.cs + 32;
    this.look = look(); this.time = 0; this.px = 0; this.py = 0; this.dx = 0; this.dy = 0; this.rep = 0;
    // depth-first maze
    const C = this.cols, R = this.rows;
    this.cells = Array.from({ length: C * R }, () => ({ n: true, e: true, s: true, w: true, v: false }));
    const at = (x, y) => this.cells[y * C + x];
    const stack = [[0, 0]]; at(0, 0).v = true;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const nb = [[0, -1, 'n', 's'], [1, 0, 'e', 'w'], [0, 1, 's', 'n'], [-1, 0, 'w', 'e']].filter(([dx, dy]) => x + dx >= 0 && x + dx < C && y + dy >= 0 && y + dy < R && !at(x + dx, y + dy).v);
      if (!nb.length) { stack.pop(); continue; }
      const [dx, dy, w1, w2] = nb[Math.floor(Math.random() * nb.length)];
      at(x, y)[w1] = false; at(x + dx, y + dy)[w2] = false; at(x + dx, y + dy).v = true; stack.push([x + dx, y + dy]);
    }
    this.vx = 0; this.vy = 0; // drawn position
    this.snow = new Snowfall(this.W, this.H, 30);
  }
  onKey(code) {
    const m = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[code];
    if (m) { this.move(...m); this.rep = 0.22; }
  }
  onSwipe(dx, dy) { if (Math.abs(dx) > Math.abs(dy)) this.move(Math.sign(dx), 0); else this.move(0, Math.sign(dy)); }
  move(dx, dy) {
    const c = this.cells[this.py * this.cols + this.px];
    const wall = dx > 0 ? c.e : dx < 0 ? c.w : dy > 0 ? c.s : c.n;
    if (wall) return;
    this.px += dx; this.py += dy; sfx('click');
    if (this.px === this.cols - 1 && this.py === this.rows - 1) {
      sfx('pickup');
      const t = Math.round(this.time * 10) / 10;
      this.a.finish({ title: '🎁 You found the present!', score: t, reward: t < 25 ? 15 : t < 45 ? 10 : 6, lines: [`Time: ${t}s`, 'Under 25s: 15 · under 45s: 10 · otherwise 6'], bestValue: t, lowerIsBetter: true, bestLabel: 'Best time', bestUnit: 's' });
    }
  }
  update(dt) {
    this.time += dt;
    const k = this.a.keys, b = this.a.btn;
    const held = (k.has('ArrowUp') || k.has('KeyW') || b.up) ? [0, -1] : (k.has('ArrowDown') || k.has('KeyS') || b.down) ? [0, 1] : (k.has('ArrowLeft') || k.has('KeyA') || b.left) ? [-1, 0] : (k.has('ArrowRight') || k.has('KeyD') || b.right) ? [1, 0] : null;
    if (held) { this.rep -= dt; if (this.rep <= 0) { this.move(...held); this.rep = 0.13; } } else this.rep = 0;
    this.vx += (this.px - this.vx) * Math.min(1, dt * 18); this.vy += (this.py - this.vy) * Math.min(1, dt * 18);
  }
  draw(g, dt, t) {
    const cs = this.cs, o = 16;
    g.fillStyle = '#eaf2ff'; g.fillRect(0, 0, this.W, this.H);
    this.snow.draw(g, dt, t);
    // goal
    drawPresent(g, o + (this.cols - 0.5) * cs, o + (this.rows - 0.5) * cs + Math.sin(t * 4) * 3, 26, '#e8203a', '#ffd35a');
    // walls: candy-cane stripes
    g.lineCap = 'round';
    const wallPath = () => {
      g.beginPath();
      this.cells.forEach((c, i) => {
        const x = o + (i % this.cols) * cs, y = o + Math.floor(i / this.cols) * cs;
        if (c.n) { g.moveTo(x, y); g.lineTo(x + cs, y); }
        if (c.w) { g.moveTo(x, y); g.lineTo(x, y + cs); }
        if (i % this.cols === this.cols - 1 && c.e) { g.moveTo(x + cs, y); g.lineTo(x + cs, y + cs); }
        if (Math.floor(i / this.cols) === this.rows - 1 && c.s) { g.moveTo(x, y + cs); g.lineTo(x + cs, y + cs); }
      });
    };
    wallPath(); g.strokeStyle = '#d4141f'; g.lineWidth = 7; g.stroke();
    wallPath(); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.setLineDash([5, 9]); g.stroke(); g.setLineDash([]);
    // Santa
    const x = o + (this.vx + 0.5) * cs, y = o + (this.vy + 0.5) * cs;
    g.fillStyle = this.look.suit; g.beginPath(); g.arc(x, y + 6, 13, 0, 7); g.fill();
    g.fillStyle = '#f2c4a0'; g.beginPath(); g.arc(x, y - 6, 9, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - 1, 8, 0, Math.PI); g.fill();
    g.fillStyle = this.look.suit; g.beginPath(); g.moveTo(x - 9, y - 11); g.lineTo(x + 9, y - 11); g.lineTo(x + 2, y - 25); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 2, y - 25, 3, 0, 7); g.fill();
  }
  hud() { return [['Time', this.time.toFixed(1) + 's']]; }
}
Maze.buttons = [{ id: 'left', label: '◀', hold: true }, { id: 'up', label: '▲', hold: true }, { id: 'down', label: '▼', hold: true }, { id: 'right', label: '▶', hold: true }];

// =============================================================================
// 3. Present Dropper — 2D present catcher
// =============================================================================
class Dropper {
  constructor(a) {
    this.a = a; this.W = 480; this.H = 720; this.look = look();
    this.px = this.W / 2; this.score = 0; this.caught = 0; this.time = 45; this.spawn = 0.6;
    this.items = []; this.fx = new Particles(); this.snow = new Snowfall(this.W, this.H, 40); this.pops = [];
  }
  update(dt) {
    const k = this.a.keys, b = this.a.btn;
    let mv = 0; if (k.has('ArrowLeft') || k.has('KeyA') || b.left) mv -= 1; if (k.has('ArrowRight') || k.has('KeyD') || b.right) mv += 1;
    if (mv) this.px += mv * 520 * dt; else if (this.a.pointer.down) this.px += clamp(this.a.pointer.x - this.px, -900 * dt, 900 * dt);
    this.px = clamp(this.px, 50, this.W - 50);
    this.time -= dt; this.spawn -= dt;
    const el = 45 - this.time;
    if (this.spawn <= 0) {
      this.spawn = Math.max(0.32, 0.85 - el * 0.012) * rand(0.7, 1.3);
      const r = Math.random(), kind = r < 0.15 ? 'coal' : r < 0.27 ? 'gold' : 'gift';
      const cols = [['#e8203a', '#fff'], ['#1f9e4a', '#ffd35a'], ['#2a6fdb', '#fff'], ['#b06bff', '#fff']][Math.floor(Math.random() * 4)];
      this.items.push({ x: rand(30, this.W - 30), y: -30, v: 170 + el * 6 + rand(0, 60), kind, cols, rot: rand(0, 6), spin: rand(-3, 3) });
    }
    for (const it of this.items) {
      it.y += it.v * dt; it.rot += it.spin * dt;
      if (!it.done && it.y > this.H - 140 && it.y < this.H - 90 && Math.abs(it.x - this.px) < 52) {
        it.done = true;
        if (it.kind === 'coal') { this.score = Math.max(0, this.score - 2); sfx('coal'); this.pops.push({ x: it.x, y: it.y, t: '-2', c: '#9aa', life: 0.8 }); this.fx.burst(it.x, it.y, ['#333', '#777'], 12); }
        else { const p = it.kind === 'gold' ? 3 : 1; this.score += p; this.caught++; sfx(p === 3 ? 'goldhit' : 'pickup'); this.pops.push({ x: it.x, y: it.y, t: '+' + p, c: p === 3 ? '#ffd35a' : '#fff', life: 0.8 }); this.fx.burst(it.x, it.y, p === 3 ? ['#ffd35a', '#fff'] : ['#fff', '#ff5a6a', '#5aff9a'], 12); }
      }
    }
    this.items = this.items.filter(it => !it.done && it.y < this.H + 40);
    if (this.time <= 0) {
      this.time = 0;
      this.a.finish({ title: '🛍️ Time\'s up!', score: this.score, reward: this.score > 0 ? Math.min(50, Math.max(3, Math.round(this.score * 1.1))) : 0, lines: [`Presents caught: ${this.caught}`, `Score: ${this.score}`], bestValue: this.score, bestLabel: 'High score' });
    }
  }
  draw(g, dt, t) {
    nightSky(g, this.W, this.H); this.snow.draw(g, dt, t);
    // rooftops
    g.fillStyle = '#2a2f5a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 90 - 20, this.H - 40); g.lineTo(i * 90 + 25, this.H - 90 - (i % 2) * 20); g.lineTo(i * 90 + 70, this.H - 40); g.fill(); }
    g.fillStyle = '#eef4ff'; g.fillRect(0, this.H - 44, this.W, 44);
    for (const it of this.items) {
      if (it.kind === 'coal') drawCoal(g, it.x, it.y, 30, it.rot);
      else if (it.kind === 'gold') drawGold(g, it.x, it.y, 32, it.rot);
      else drawPresent(g, it.x, it.y, 32, it.cols[0], it.cols[1], it.rot);
    }
    // Santa's sack
    const x = this.px, y = this.H - 95;
    g.fillStyle = '#8a5a2e'; g.beginPath(); g.moveTo(x - 48, y - 10); g.quadraticCurveTo(x - 56, y + 46, x, y + 48); g.quadraticCurveTo(x + 56, y + 46, x + 48, y - 10); g.closePath(); g.fill();
    g.fillStyle = '#6a4422'; g.beginPath(); g.ellipse(x, y - 10, 48, 10, 0, 0, 7); g.fill();
    g.strokeStyle = this.look.suit; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y - 10, 48, 10, 0, 0, 7); g.stroke();
    this.fx.draw(g, dt);
    g.font = 'bold 26px "Baloo 2", sans-serif'; g.textAlign = 'center';
    for (const p of this.pops) { p.life -= dt; p.y -= 50 * dt; g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.fillText(p.t, p.x, p.y); }
    g.globalAlpha = 1; this.pops = this.pops.filter(p => p.life > 0);
  }
  hud() { return [['Score', this.score], ['Caught', this.caught], ['Time', Math.ceil(this.time) + 's']]; }
}
Dropper.buttons = [{ id: 'left', label: '◀', hold: true, wide: true }, { id: 'right', label: '▶', hold: true, wide: true }];

// =============================================================================
// 4. Reindeer Racing — your own sleigh and team on a straight track.
//    W/S: speed up / brake · A/D: move sideways · bump rivals and block them.
// =============================================================================
const RACE_LEVELS = {
  easy: { label: 'Easy', length: 3800, team: [2, 3], pool: ['Default', 'Common'], speed: [170, 200], rewards: { 1: 20, 2: 14, 3: 10, 4: 6 } },
  medium: { label: 'Medium', length: 5000, team: [4, 5], pool: ['Common', 'Uncommon', 'Rare'], speed: [215, 250], rewards: { 1: 35, 2: 25, 3: 18, 4: 10 } },
  hard: { label: 'Hard', length: 6200, team: [6, 8], pool: ['Uncommon', 'Rare', 'Legendary', 'Mythic'], speed: [265, 305], rewards: { 1: 50, 2: 35, 3: 25, 4: 15 } },
};
const SLEIGH_W = 40, SLEIGH_L = 50, ROW_L = 30;
const RS = 1.55, SW = SLEIGH_W * RS, SL = SLEIGH_L * RS, RL = ROW_L * RS; // racers are drawn RS× bigger

/** Top-down sleigh with its reindeer team (lead pair in front), facing up the screen. */
function drawSleighTeam(g, x, y, rc, t) {
  const rows = Math.ceil(rc.team.length / 2);
  // harness
  g.strokeStyle = '#c9a227'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x, y - SLEIGH_L / 2); g.lineTo(x, y - SLEIGH_L / 2 - rows * ROW_L + 6); g.stroke();
  rc.team.forEach((def, i) => {
    const row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
    const ry = y - SLEIGH_L / 2 - (rows - row) * ROW_L + 12;  // slot 1-2 = lead pair (front)
    const rx = x + side * 11 + Math.sin(t * 12 + i) * (rc.v > 20 ? 1.2 : 0);
    g.beginPath(); g.moveTo(x, ry + 8); g.lineTo(rx, ry + 2); g.stroke();
    const L = def.look;
    drawReindeerTop(g, rx, ry, -Math.PI / 2, hex(L.coat), hex(L.antler), 0.62, L.noseGlow ? '#ff2a2a' : null);
  });
  // sleigh body
  const st = rc.sleigh.style;
  g.strokeStyle = hex(st.runner); g.lineWidth = 3; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 17, y + SLEIGH_L / 2); g.lineTo(x + s * 17, y - SLEIGH_L / 2 + 4); g.quadraticCurveTo(x + s * 17, y - SLEIGH_L / 2 - 8, x + s * 9, y - SLEIGH_L / 2 - 6); g.stroke(); }
  g.fillStyle = st.pattern === 'candy' ? '#ffffff' : hex(st.body);
  rr(g, x - 15, y - SLEIGH_L / 2 + 2, 30, SLEIGH_L - 4, 9); g.fill();
  if (st.pattern === 'candy') { g.save(); rr(g, x - 15, y - SLEIGH_L / 2 + 2, 30, SLEIGH_L - 4, 9); g.clip(); g.strokeStyle = '#e41f2f'; g.lineWidth = 4; for (let k = -40; k < 60; k += 10) { g.beginPath(); g.moveTo(x - 15, y + k - 30); g.lineTo(x + 15, y + k - 10); g.stroke(); } g.restore(); }
  g.strokeStyle = hex(st.trim); g.lineWidth = 2.5; rr(g, x - 15, y - SLEIGH_L / 2 + 2, 30, SLEIGH_L - 4, 9); g.stroke();
  g.fillStyle = hex(st.seat); rr(g, x - 11, y + 2, 22, 14, 4); g.fill();
  g.fillStyle = '#8a5a2e'; g.beginPath(); g.arc(x + 4, y - 9, 7, 0, 7); g.fill();          // gift sack
  g.fillStyle = rc.suit; g.beginPath(); g.arc(x - 3, y + 8, 7.5, 0, 7); g.fill();          // Santa from above
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 3, y + 8, 3, 0, 7); g.fill();
}

class Race {
  constructor(a, opts) {
    this.a = a; this.W = 480; this.H = 720;
    this.level = RACE_LEVELS[opts.level] ? opts.level : 'easy'; this.L = RACE_LEVELS[this.level];
    this.left = 50; this.right = this.W - 50; this.time = 0; this.done = false; this.cam = 0; this.place = 1;
    const myTeam = state.team.filter(Boolean).map(id => REINDEER_BY_ID[id]);
    const team = myTeam.length ? myTeam : [REINDEER_BY_ID.rein];
    const stat = sleighSpeed() || 10;
    const lk = look();
    this.me = { you: true, name: 'You', team, sleigh: SLEIGH_BY_ID[state.sleigh] || SLEIGH_BY_ID.classic, suit: lk.suit, max: 150 + stat * 3.3, x: 0, d: 0, v: 0 };
    const rivals = [];
    const sleighs = Object.values(SLEIGH_BY_ID), suits = ['#d4141f', '#138a3e', '#5b1f8a', '#1a1c22', '#2a6fdb', '#ff7a2e'];
    for (let i = 0; i < 3; i++) {
      const n = Math.round(rand(this.L.team[0], this.L.team[1]));
      const pool = REINDEER.filter(r => this.L.pool.includes(r.rarity));
      const t = Array.from({ length: n }, () => pool[Math.floor(Math.random() * pool.length)]);
      const names = ['Elf Jingle', 'Elf Sprinkles', 'Elf Tinsel', 'Elf Snowdrop', 'Elf Pudding', 'Elf Holly'];
      rivals.push({ name: names[(i * 2 + Math.floor(Math.random() * 2)) % names.length], team: t, sleigh: sleighs[Math.floor(Math.random() * sleighs.length)], suit: suits[Math.floor(Math.random() * suits.length)],
        max: rand(this.L.speed[0], this.L.speed[1]) + i * 8, x: 0, d: 0, v: 0, tx: 0, think: 0 });
    }
    this.racers = [this.me, ...rivals];
    // starting grid: 4 lanes
    const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    this.racers.forEach((r, i) => { r.x = this.left + 48 + lanes[i] * ((this.right - this.left - 96) / 3); r.tx = r.x; r.len = SL + Math.ceil(r.team.length / 2) * RL; });
    // snow piles to steer around
    this.obs = [];
    for (let d = 500; d < this.L.length - 300; d += rand(260, 420)) this.obs.push({ d, x: rand(this.left + 30, this.right - 30) });
    this.trees = Array.from({ length: 30 }, (_, i) => ({ side: i % 2, k: rand(0, 1), off: i * 140 + rand(0, 80) }));
    this.fx = new Particles(); this.bumpT = 0;
  }
  // a racer occupies x±halfW and from d-SL/2 (back) to d-SL/2+len (front of lead reindeer)
  back(r) { return r.d - SL / 2; }
  front(r) { return r.d - SL / 2 + r.len; }
  update(dt) {
    this.time += dt;
    const k = this.a.keys, b = this.a.btn, me = this.me;
    const go = k.has('KeyW') || k.has('ArrowUp') || b.go, brake = k.has('KeyS') || k.has('ArrowDown') || b.brake;
    let side = 0; if (k.has('KeyA') || k.has('ArrowLeft') || b.left) side -= 1; if (k.has('KeyD') || k.has('ArrowRight') || b.right) side += 1;
    if (!me.finishT) {
      if (go) me.v += (me.max - me.v) * Math.min(1, dt * 1.6);
      else if (brake) me.v = Math.max(0, me.v - 400 * dt);
      else me.v = Math.max(0, me.v - 60 * dt);
      me.x += side * (140 + me.v * 0.35) * dt;
    } else me.v *= 0.97;
    // rivals: keep their lane, steer around anything slower right ahead
    for (const r of this.racers) {
      if (r.you) continue;
      if (r.finishT) { r.v *= 0.97; continue; }
      r.v += ((r.slow > 0 ? r.max * 0.5 : r.max) - r.v) * Math.min(1, dt * 1.2);
      r.think -= dt;
      if (r.think <= 0) {
        r.think = 0.25;
        const blockers = [...this.racers.filter(o => o !== r && o.d > r.d && o.d - r.d < 260 && o.v < r.v + 10), ...this.obs.filter(o => o.d > this.front(r) && o.d - this.front(r) < 220)];
        const blocked = blockers.some(o => Math.abs(o.x - r.tx) < SW + 4);
        if (blocked) {
          const opts = [r.x - 90, r.x + 90, r.x - 180, r.x + 180].filter(x => x > this.left + SW / 2 && x < this.right - SW / 2 && !blockers.some(o => Math.abs(o.x - x) < SW + 4));
          if (opts.length) r.tx = opts[0];
        }
      }
      r.x += clamp(r.tx - r.x, -160 * dt, 160 * dt);
    }
    for (const r of this.racers) {
      r.slow = (r.slow || 0) - dt;
      r.d += r.v * dt;
      r.x = clamp(r.x, this.left + SW / 2, this.right - SW / 2);
      for (const o of this.obs) if (!o.hit && Math.abs(o.x - r.x) < SW / 2 + 14 && o.d > this.back(r) && o.d < this.front(r)) {
        o.hit = true; r.v *= 0.45; r.slow = 0.6;
        if (r.you) { sfx('bump'); this.fx.burst(o.x, this.sy(o.d), ['#fff', '#dfe8ff'], 18); }
      }
    }
    // sleigh-to-sleigh contact: side hits shove sideways, nose-to-tail blocks the one behind
    for (let i = 0; i < this.racers.length; i++) for (let j = i + 1; j < this.racers.length; j++) {
      const p = this.racers[i], q = this.racers[j];
      const ox = SW - Math.abs(p.x - q.x);
      const od = Math.min(this.front(p), this.front(q)) - Math.max(this.back(p), this.back(q));
      if (ox <= 0 || od <= 0) continue;
      if (ox < od * 0.6) {             // side-by-side: push apart
        const s = p.x < q.x ? -1 : 1;
        p.x += s * ox / 2; q.x -= s * ox / 2;
        if (!q.you) q.tx = q.x; if (!p.you) p.tx = p.x;
      } else {                         // one ran into the other's tail
        const [ahead, behind] = p.d > q.d ? [p, q] : [q, p];
        behind.d = this.back(ahead) - behind.len + SL / 2;
        behind.v = Math.min(behind.v, ahead.v * 0.85);
      }
      if ((p.you || q.you) && this.bumpT <= 0) { this.bumpT = 0.35; sfx('bump'); this.fx.burst((p.x + q.x) / 2, this.sy(Math.max(this.back(p), this.back(q))), ['#fff', '#ffd35a'], 10, 90); }
    }
    this.bumpT -= dt;
    for (const r of this.racers) if (!r.finishT && this.front(r) >= this.L.length) { r.finishT = this.time; if (r.you) sfx('ring'); }
    const order = this.racers.slice().sort((p, q) => (p.finishT || 1e9) - (q.finishT || 1e9) || q.d - p.d);
    this.place = order.indexOf(me) + 1;
    this.cam += (me.d - this.cam) * Math.min(1, dt * 8);
    if (me.finishT && !this.done) {
      this.done = true;
      const place = this.place, tt = Math.round(me.finishT * 10) / 10;
      setTimeout(() => this.a.game === this && this.a.finish({ title: ['', '🥇 1st Place!', '🥈 2nd Place!', '🥉 3rd Place!', '4th Place'][place], place, score: tt, reward: this.L.rewards[place],
        lines: [`Difficulty: ${this.L.label}`, `Time: ${tt}s`, `Team: ${me.team.length} reindeer · speed ${sleighSpeed()}`], bestValue: place === 1 ? { easy: 1, medium: 2, hard: 3 }[this.level] : null, bestLabel: 'Hardest race won' }), 1200);
    }
  }
  sy(d) { return this.H * 0.8 - (d - this.cam); }
  draw(g, dt, t) {
    const W = this.W, H = this.H;
    g.fillStyle = '#eef4ff'; g.fillRect(0, 0, W, H);
    // track surface + edges
    g.fillStyle = '#e2d6c2'; g.fillRect(this.left, 0, this.right - this.left, H);
    g.fillStyle = '#c8102e'; g.fillRect(this.left - 5, 0, 5, H); g.fillRect(this.right, 0, 5, H);
    // lane dashes scroll with the camera
    g.fillStyle = 'rgba(255,255,255,0.8)';
    const laneW = (this.right - this.left) / 4, off = (this.cam % 60 + 60) % 60;
    for (let l = 1; l < 4; l++) for (let y = -60 + off; y < H; y += 60) g.fillRect(this.left + l * laneW - 2, y, 4, 30);
    // trees on the snowy banks
    for (const tr of this.trees) {
      const span = 30 * 140;
      const y = ((this.cam * 1.0 + tr.off) % span + span) % span - 100;
      const sy = H - y, x = tr.side ? this.right + 20 + tr.k * 30 : this.left - 20 - tr.k * 30;
      g.fillStyle = '#1d6b3a'; g.beginPath(); g.moveTo(x, sy - 30); g.lineTo(x + 17, sy + 8); g.lineTo(x - 17, sy + 8); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, sy - 30); g.lineTo(x + 8, sy - 13); g.lineTo(x - 8, sy - 13); g.fill();
    }
    // start and finish lines
    for (const [d, label] of [[0, ''], [this.L.length, 'FINISH']]) {
      const y = this.sy(d); if (y < -40 || y > H + 40) continue;
      for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(this.left + i * (this.right - this.left) / 24, y - 12 + j * 12, (this.right - this.left) / 24 + 1, 12); }
      if (label) { g.fillStyle = '#c8102e'; g.font = 'bold 28px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.fillText('🏁 FINISH 🏁', W / 2, y - 22); }
    }
    // snow piles
    for (const o of this.obs) { const y = this.sy(o.d); if (y < -30 || y > H + 30) continue; g.fillStyle = o.hit ? 'rgba(255,255,255,0.6)' : '#fff'; g.beginPath(); g.ellipse(o.x, y, 28, 16, 0, 0, 7); g.fill(); g.strokeStyle = '#b8c8e8'; g.lineWidth = 2; g.stroke(); }
    // racers (furthest first so nearer ones overlap correctly)
    for (const r of this.racers.slice().sort((p, q) => q.d - p.d)) {
      const y = this.sy(r.d); if (y < -300 || y > H + 80) continue;
      g.save(); g.translate(r.x, y); g.scale(RS, RS); drawSleighTeam(g, 0, 0, r, t); g.restore();
      g.font = `bold ${r.you ? 14 : 12}px "Baloo 2", sans-serif`; g.textAlign = 'center';
      g.fillStyle = r.you ? '#c8102e' : '#24305e'; g.fillText(r.you ? 'YOU' : r.name, r.x, y + SL / 2 + 14);
    }
    // progress strip on the right edge
    const top = 70, bot = H - 70;
    g.fillStyle = 'rgba(14,20,52,0.55)'; rr(g, W - 20, top - 8, 12, bot - top + 16, 6); g.fill();
    for (const r of this.racers) {
      const k = clamp(this.front(r) / this.L.length, 0, 1);
      g.fillStyle = r.you ? '#ff3b4b' : '#ffffff'; g.beginPath(); g.arc(W - 14, bot - k * (bot - top), r.you ? 6 : 4, 0, 7); g.fill();
    }
    this.fx.draw(g, dt);
  }
  hud() {
    const k = Math.round(clamp(this.front(this.me) / this.L.length, 0, 1) * 100);
    return [['Position', `${this.place}/4`], ['Progress', k + '%'], ['Speed', Math.round(this.me.v / 4)]];
  }
}
Race.levels = RACE_LEVELS;
Race.buttons = [{ id: 'left', label: '◀', hold: true }, { id: 'brake', label: '▼', hold: true }, { id: 'go', label: '▲ Go', hold: true, wide: true }, { id: 'right', label: '▶', hold: true }];

// =============================================================================
// 5. Christmas Reaction Test
// =============================================================================
class Reaction {
  constructor(a) {
    this.a = a; this.W = 480; this.H = 640; this.rounds = 5; this.times = []; this.msg = '';
    this.next('wait');
  }
  next(s) {
    this.state = s;
    if (s === 'wait') { this.timer = rand(1.4, 4.2); this.x = rand(110, this.W - 110); this.y = rand(200, this.H - 160); }
    if (s === 'go') { this.t0 = performance.now(); }
    if (s === 'show') { this.timer = 1.0; }
  }
  press() {
    if (this.state === 'wait') { this.msg = 'Too early! Wait for the snowflake.'; sfx('error'); this.next('wait'); return; }
    if (this.state !== 'go') return;
    const ms = Math.round(performance.now() - this.t0);
    if (ms < 100) { this.msg = 'Too early! (under 100 ms is a guess)'; sfx('error'); this.next('wait'); return; } // faster than humanly possible
    this.times.push(ms); this.last = ms; this.msg = ''; sfx('ring');
    this.next('show');
  }
  onKey(code) { if (code === 'Space' || code === 'Enter') this.press(); }
  onTap() { this.press(); }
  update(dt) {
    if (this.state === 'wait') { this.timer -= dt; if (this.timer <= 0) { this.next('go'); sfx('pickup'); } }
    else if (this.state === 'go') { if (performance.now() - this.t0 > 2000) { this.times.push(2000); this.last = 2000; this.msg = 'Too slow!'; this.next('show'); } }
    else if (this.state === 'show') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.times.length >= this.rounds) {
          const avg = Math.round(this.times.reduce((p, q) => p + q, 0) / this.times.length), best = Math.min(...this.times);
          this.state = 'done';
          this.a.finish({ title: avg < 260 ? '⚡ Lightning fast!' : avg < 350 ? '❄️ Quick reflexes!' : '❄️ Nice try!', score: avg,
            reward: avg < 260 ? 30 : avg < 320 ? 22 : avg < 400 ? 15 : avg < 500 ? 10 : 5,
            lines: [`Average: ${avg} ms`, `Fastest: ${best} ms`, 'Under 260ms: 30 · 320: 22 · 400: 15 · 500: 10'], bestValue: avg, lowerIsBetter: true, bestLabel: 'Best average', bestUnit: ' ms' });
        } else this.next('wait');
      }
    }
  }
  draw(g, dt, t) {
    const go = this.state === 'go';
    g.fillStyle = go ? '#1f7ac8' : '#132056'; g.fillRect(0, 0, this.W, this.H);
    g.textAlign = 'center'; g.fillStyle = '#fff';
    g.font = 'bold 22px "Baloo 2", sans-serif';
    g.fillText(`Round ${Math.min(this.rounds, this.times.length + (this.state === 'show' ? 0 : 1))} of ${this.rounds}`, this.W / 2, 50);
    if (this.state === 'wait') {
      g.font = 'bold 34px "Baloo 2", sans-serif'; g.fillStyle = '#aab3d9'; g.fillText('Wait for the snowflake…', this.W / 2, this.H / 2);
      if (this.msg) { g.fillStyle = '#ff9aa2'; g.font = 'bold 22px "Baloo 2", sans-serif'; g.fillText(this.msg, this.W / 2, this.H / 2 + 50); }
    } else if (go) {
      g.save(); g.shadowColor = '#bfe8ff'; g.shadowBlur = 30; drawSnowflake(g, this.x, this.y, 70, '#ffffff', 9, t * 1.5); g.restore();
      g.font = 'bold 30px "Baloo 2", sans-serif'; g.fillText('NOW!', this.W / 2, this.H - 60);
    } else if (this.state === 'show') {
      g.font = 'bold 64px "Baloo 2", sans-serif'; g.fillStyle = this.last < 300 ? '#7ff0a4' : this.last < 450 ? '#ffd35a' : '#ff9aa2';
      g.fillText(this.last + ' ms', this.W / 2, this.H / 2);
      if (this.msg) { g.font = 'bold 22px "Baloo 2", sans-serif'; g.fillStyle = '#ff9aa2'; g.fillText(this.msg, this.W / 2, this.H / 2 + 50); }
    }
    g.font = '18px "Baloo 2", sans-serif'; g.fillStyle = '#aab3d9';
    g.fillText(this.times.map(x => x + 'ms').join('  ·  '), this.W / 2, this.H - 24);
  }
  hud() { const n = this.times.length; return [['Round', `${Math.min(this.rounds, n + 1)}/${this.rounds}`], ['Average', n ? Math.round(this.times.reduce((p, q) => p + q, 0) / n) + ' ms' : '—']]; }
}
Reaction.buttons = [];

// =============================================================================
// 6. Ping Pong vs an elf bot
// =============================================================================
// speed: bot paddle px/s · err: aim error px · react: seconds between re-aims · fumble: chance to whiff a return
// speedErr: extra aim error per px/s of ball speed above 450 · ball: serve speed · accel: speed-up per hit · maxBall: speed cap
const PONG_LEVELS = {
  easy: { speed: 150, err: 70, react: 0.55, fumble: 0.4, ball: 230, accel: 1.02, maxBall: 420, reward: 15, label: 'Easy' },
  medium: { speed: 230, err: 46, react: 0.28, fumble: 0.06, speedErr: 0.1, ball: 300, accel: 1.045, maxBall: 640, reward: 30, label: 'Medium' },
  hard: { speed: 320, err: 5, react: 0.02, fumble: 0, speedErr: 0.2, ball: 360, accel: 1.09, maxBall: 980, reward: 50, label: 'Hard' },
};
class Pong {
  constructor(a, opts) {
    this.a = a; this.W = 480; this.H = 720; this.level = PONG_LEVELS[opts.level] ? opts.level : 'easy'; this.L = PONG_LEVELS[this.level];
    this.look = look(); this.pw = 92; this.px = this.W / 2; this.bx = this.W / 2; this.me = 0; this.bot = 0; this.win = 5;
    this.botTarget = this.W / 2; this.botT = 0; this.serve(1); this.fx = new Particles();
  }
  serve(dir) { this.ball = { x: this.W / 2, y: this.H / 2, vx: rand(-100, 100), vy: this.L.ball * dir, wait: 0.8 }; this.aim(); }
  /** Pick how far off the bot will be on its next return; Easy often whiffs completely. */
  aim() {
    const fast = Math.max(0, Math.hypot(this.ball.vx, this.ball.vy) - 450) * (this.L.speedErr || 0); // fast balls are harder to place
    this.err = Math.random() < this.L.fumble ? (Math.random() < 0.5 ? -1 : 1) * (this.pw / 2 + rand(25, 60)) : rand(-1, 1) * (this.L.err + fast);
  }
  update(dt) {
    const k = this.a.keys, b = this.a.btn, B = this.ball;
    let mv = 0; if (k.has('ArrowLeft') || k.has('KeyA') || b.left) mv -= 1; if (k.has('ArrowRight') || k.has('KeyD') || b.right) mv += 1;
    // follow whichever control was used last, with no lag: keys move fast, the mouse/finger is followed exactly
    if (mv) { this.px += mv * 720 * dt; this.keyT = performance.now(); }
    else if (this.a.pointer.active && (this.a.pointer.t || 0) > (this.keyT || 0)) this.px = this.a.pointer.x;
    this.px = clamp(this.px, this.pw / 2, this.W - this.pw / 2);
    // bot: re-aims every "react" seconds at where the ball will be (with a little error)
    this.botT -= dt;
    if (this.botT <= 0) {
      this.botT = this.L.react;
      if (B.vy < 0) {
        let x = B.x + B.vx * ((B.y - 60) / -B.vy);
        while (x < 0 || x > this.W) x = x < 0 ? -x : 2 * this.W - x; // bounce off walls
        this.botTarget = x + this.err;
      } else this.botTarget = this.W / 2;
    }
    this.bx += clamp(this.botTarget - this.bx, -this.L.speed * dt, this.L.speed * dt);
    this.bx = clamp(this.bx, this.pw / 2, this.W - this.pw / 2);
    if (B.wait > 0) { B.wait -= dt; return; }
    B.x += B.vx * dt; B.y += B.vy * dt;
    if (B.x < 10 || B.x > this.W - 10) { B.vx *= -1; B.x = clamp(B.x, 10, this.W - 10); sfx('click'); }
    const hit = (padX, padY, dir) => {
      if (Math.abs(B.y - padY) < 14 && Math.abs(B.x - padX) < this.pw / 2 + 10 && Math.sign(B.vy) === -dir) {
        const off = (B.x - padX) / (this.pw / 2);
        const sp = Math.min(this.L.maxBall, Math.hypot(B.vx, B.vy) * this.L.accel); // faster every hit
        const ang = off * 1.0;
        B.vx = Math.sin(ang) * sp; B.vy = Math.cos(ang) * sp * dir; B.y = padY + dir * 15;
        sfx('hit'); this.fx.burst(B.x, B.y, ['#fff', '#bfe8ff'], 8, 120);
        if (dir < 0) this.aim(); // player just hit: bot decides how well it will return
      }
    };
    hit(this.px, this.H - 50, -1); hit(this.bx, 50, 1);
    if (B.y < -20) { this.me++; sfx('ring'); this.point(1); }
    else if (B.y > this.H + 20) { this.bot++; sfx('coal'); this.point(-1); }
  }
  point(dir) {
    if (this.me >= this.win || this.bot >= this.win) {
      const won = this.me > this.bot;
      this.done = true;
      this.a.finish({ title: won ? `🏓 You beat the ${this.L.label} bot!` : `🏓 The ${this.L.label} bot won`, won, score: this.me, reward: won ? this.L.reward : 3 + this.me,
        lines: [`Score: ${this.me} – ${this.bot}`, `Difficulty: ${this.L.label}`], bestValue: won ? { easy: 1, medium: 2, hard: 3 }[this.level] : null, bestLabel: 'Hardest bot beaten', bestFormat: v => ['—', 'Easy', 'Medium', 'Hard'][v] });
      return;
    }
    this.serve(dir);
  }
  draw(g, dt, t) {
    const gr = g.createLinearGradient(0, 0, 0, this.H); gr.addColorStop(0, '#13466e'); gr.addColorStop(1, '#1d6aa0');
    g.fillStyle = gr; g.fillRect(0, 0, this.W, this.H);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 4; g.strokeRect(8, 8, this.W - 16, this.H - 16);
    g.setLineDash([14, 12]); g.beginPath(); g.moveTo(8, this.H / 2); g.lineTo(this.W - 8, this.H / 2); g.stroke(); g.setLineDash([]);
    drawSnowflake(g, this.W / 2, this.H / 2, 40, 'rgba(255,255,255,0.12)', 4, t * 0.2);
    g.font = 'bold 90px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillText(this.bot, this.W / 2, this.H / 2 - 40); g.fillText(this.me, this.W / 2, this.H / 2 + 110);
    // paddles
    g.fillStyle = '#1f9e4a'; rr(g, this.bx - this.pw / 2, 42, this.pw, 14, 7); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 13px "Baloo 2", sans-serif'; g.fillText('🧝 Elf bot (' + this.L.label + ')', this.bx, 34);
    g.fillStyle = this.look.suit; rr(g, this.px - this.pw / 2, this.H - 56, this.pw, 14, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    // ball
    const B = this.ball;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(B.x, B.y, 10, 0, 7); g.fill();
    drawSnowflake(g, B.x, B.y, 7, '#7fb8e8', 1.5, t * 4);
    this.fx.draw(g, dt);
  }
  hud() { return [['You', this.me], ['Bot', this.bot], ['Level', this.L.label]]; }
}
Pong.buttons = [{ id: 'left', label: '◀', hold: true, wide: true }, { id: 'right', label: '▶', hold: true, wide: true }];

const GAMES = { shooter: Shooter, maze: Maze, dropper: Dropper, race: Race, reaction: Reaction, pong: Pong };

// =============================================================================
// Arcade engine: screens, loop, input, results, rewards
// =============================================================================
export class Arcade {
  constructor(ui) {
    this.ui = ui;
    this.screen = $('#gameScreen'); this.canvas = $('#gameCanvas'); this.g = this.canvas.getContext('2d');
    this.overlay = $('#gameOverlay'); this.touchBar = $('#gameTouch');
    this.keys = new Set(); this.btn = {}; this.pointer = { x: 0, y: 0, down: false, active: false };
    this.game = null; this.raf = null; this.paused = false;
    window.addEventListener('keydown', e => {
      if (!this.isOpen()) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Escape' || e.code === 'KeyP') { if (this.game && !this.paused && this.phase === 'play') this.pause(); else if (this.paused) this.resume(); return; }
      if (!this.keys.has(e.code) && this.game && !this.paused && this.phase === 'play') this.game.onKey?.(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); if (this.phase === 'play') this.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.phase === 'play') this.pause(); });
    const toV = e => { const r = this.canvas.getBoundingClientRect(); return [((e.clientX - r.left) * this.dpr - this.ox) / this.sc, ((e.clientY - r.top) * this.dpr - this.oy) / this.sc]; };
    this.canvas.addEventListener('pointerdown', e => {
      [this.pointer.x, this.pointer.y] = toV(e); this.pointer.t = performance.now(); this.pointer.down = true; this.pointer.active = true; this.pointer.sx = e.clientX; this.pointer.sy = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
      if (this.game && this.phase === 'play' && !this.paused) this.game.onTap?.(this.pointer.x, this.pointer.y);
    });
    this.canvas.addEventListener('pointermove', e => { [this.pointer.x, this.pointer.y] = toV(e); this.pointer.t = performance.now(); if (e.pointerType === 'mouse') this.pointer.active = true; });
    const up = e => {
      if (this.pointer.down && this.game?.onSwipe && this.phase === 'play') { const dx = e.clientX - this.pointer.sx, dy = e.clientY - this.pointer.sy; if (Math.hypot(dx, dy) > 24) this.game.onSwipe(dx, dy); }
      this.pointer.down = false; if (e.pointerType !== 'mouse') this.pointer.active = false;
    };
    this.canvas.addEventListener('pointerup', up); this.canvas.addEventListener('pointercancel', up);
    $('#gameBack').addEventListener('click', () => { if (this.phase === 'play' && !this.paused) this.pause(); else this.close(); });
    $('#gamePause').addEventListener('click', () => this.paused ? this.resume() : this.pause());
    this.overlay.addEventListener('click', e => this.onOverlay(e));
    window.addEventListener('resize', () => this.fit());
  }

  isOpen() { return !this.screen.classList.contains('hidden'); }

  /** Show a game's intro card. */
  open(id) {
    const def = MINIGAME_BY_ID[id]; if (!def) return;
    this.id = id; this.def = def; this.stop();
    this.screen.classList.remove('hidden'); this.screen.style.setProperty('--gc', def.color);
    $('#gameTitle').innerHTML = `${def.icon} <span class="gtn">${def.name}</span>`; $('#gameStats').innerHTML = '';
    $('#gamePause').classList.add('hidden');
    this.touchBar.innerHTML = '';
    const st = state.minigames[id] || {};
    const extra = id === 'race' ? `<p class="gx">You race with your equipped sleigh and team: <b>${teamIds().length || 1} reindeer · speed ${sleighSpeed() || 10}</b>. Equip more and faster reindeer to go faster!</p>`
      : id === 'shooter' ? `<p class="gx">Sleigh team speed <b>${sleighSpeed()}</b> makes your sleigh move and shoot faster.</p>` : '';
    const levels = id === 'pong' ? PONG_LEVELS : id === 'race' ? RACE_LEVELS : null;
    const start = levels
      ? `<div class="row" style="justify-content:center">${Object.entries(levels).map(([k, L]) => `<button class="btn ${k === 'hard' ? '' : k === 'medium' ? 'gold' : 'green'}" data-g="start" data-level="${k}">${L.label}<small style="display:block;font-size:12px;opacity:.85">${L.reward ? `win ${L.reward}` : `1st ${L.rewards[1]}`} ❄</small></button>`).join('')}</div>`
      : `<button class="btn green big" data-g="start">▶ Start</button>`;
    this.overlay.innerHTML = `<div class="gcard"><div class="gicon">${def.icon}</div><h2>${def.name}</h2><p>${def.desc}</p><p class="gx">🎮 ${def.how}</p>${extra}
      <p class="gx">🏆 ${def.rewards}${this.bestText(id, st) ? ` · Best: ${this.bestText(id, st)}` : ''}</p>${start}</div>`;
    this.overlay.classList.remove('hidden');
    this.phase = 'intro';
    this.fit(); this.drawIdle();
  }

  bestText(id, st) {
    if (st.best == null || st.best === 0 && id !== 'pong') return '';
    if (id === 'pong') return st.best ? ['—', 'Easy', 'Medium', 'Hard'][st.best] + ' beaten' : '';
    if (id === 'race') return Number.isInteger(st.best) && st.best >= 1 && st.best <= 3 ? ['—', 'Easy', 'Medium', 'Hard'][st.best] + ' won' : '';
    if (id === 'maze') return st.best + 's';
    if (id === 'reaction') return st.best + ' ms';
    return String(st.best);
  }

  start(opts = {}) {
    this.opts = opts;
    const G = GAMES[this.id];
    this.game = new G(this, opts);
    this.overlay.classList.add('hidden');
    this.paused = false; this.phase = 'count'; this.count = 3.2; this.lastCount = 4;
    $('#gamePause').classList.remove('hidden');
    this.touchBar.innerHTML = '';
    this.btn = {};
    if (isTouch() || this.id === 'maze' || this.id === 'race') {
      for (const b of (G.buttons || [])) {
        const el = document.createElement('button');
        el.className = 'gbtn' + (b.wide ? ' wide' : ''); el.textContent = b.label;
        const on = e => { e.preventDefault(); this.btn[b.id] = true; el.classList.add('down'); if (b.id in { up: 1, down: 1, left: 1, right: 1 } && this.game?.onKey) this.game.onKey({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[b.id]); };
        const off = () => { this.btn[b.id] = false; el.classList.remove('down'); };
        el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
        this.touchBar.appendChild(el);
      }
    }
    this.fit();
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(t => this.loop(t));
  }

  fit() {
    if (!this.isOpen()) return;
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * this.dpr)), h = Math.max(1, Math.round(r.height * this.dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const G = this.game || { W: 480, H: 720 };
    this.sc = Math.min(w / G.W, h / G.H); this.ox = (w - G.W * this.sc) / 2; this.oy = (h - G.H * this.sc) / 2;
    if (!this.game || this.paused || this.phase !== 'play') this.render(0, performance.now() / 1000);
  }

  drawIdle() { this.render(0, 0); }

  render(dt, t) {
    const g = this.g, c = this.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0b1030'; g.fillRect(0, 0, c.width, c.height);
    if (!this.game) return;
    g.setTransform(this.sc, 0, 0, this.sc, this.ox, this.oy);
    g.save(); g.beginPath(); g.rect(0, 0, this.game.W, this.game.H); g.clip();
    this.game.draw(g, dt, t);
    if (this.phase === 'count') {
      g.fillStyle = 'rgba(8,12,40,0.45)'; g.fillRect(0, 0, this.game.W, this.game.H);
      const n = Math.ceil(this.count);
      g.font = 'bold 120px "Mountains of Christmas", "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; g.fillText(n > 3 ? '3' : n > 0 ? String(n) : 'GO!', this.game.W / 2, this.game.H / 2); g.textBaseline = 'alphabetic';
    }
    g.restore();
  }

  loop(now) {
    this.raf = requestAnimationFrame(t => this.loop(t));
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.paused) return;
    if (this.phase === 'count') {
      this.count -= dt;
      const c = Math.ceil(this.count);
      if (c !== this.lastCount) { this.lastCount = c; if (c > 0 && c <= 3) sfx('countdown'); if (c <= 0) { sfx('go'); this.phase = 'play'; } }
    } else if (this.phase === 'play') this.game.update(dt);
    this.render(dt, now / 1000);
    this.hudT = (this.hudT || 0) + dt;
    if (this.hudT > 0.1 && this.game) { this.hudT = 0; const h = this.game.hud().map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join(''); if (h !== this._hud) { this._hud = h; $('#gameStats').innerHTML = h; } }
  }

  pause() {
    if (!this.game || this.phase === 'done') return;
    this.paused = true; this.keys.clear(); this.btn = {};
    this.overlay.innerHTML = `<div class="gcard"><h2>⏸ Paused</h2><div class="row" style="justify-content:center"><button class="btn green" data-g="resume">▶ Resume</button><button class="btn ghost" data-g="quit">Quit (no reward)</button></div></div>`;
    this.overlay.classList.remove('hidden');
  }
  resume() { this.paused = false; this.overlay.classList.add('hidden'); this.last = performance.now(); }

  onOverlay(e) {
    const b = e.target.closest('[data-g]'); if (!b) return;
    const a = b.dataset.g; sfx('click');
    if (a === 'start') this.start({ level: b.dataset.level });
    else if (a === 'resume') this.resume();
    else if (a === 'quit' || a === 'back') this.close();
    else if (a === 'again') { if (this.id === 'pong' || this.id === 'race') this.open(this.id); else this.start(this.opts || {}); }
  }

  finish(r) {
    if (this.phase !== 'play' && this.phase !== 'count') return; // quit or already finished
    this.phase = 'done';
    const id = this.id, mg = state.minigames[id] || (state.minigames[id] = { plays: 0, best: null });
    mg.plays = (mg.plays || 0) + 1;
    state.stats.gamesPlayed = (state.stats.gamesPlayed || 0) + 1;
    let newBest = false;
    if (r.bestValue != null) {
      if (r.lowerIsBetter) { if (mg.best == null || r.bestValue < mg.best) { newBest = mg.plays > 1; mg.best = r.bestValue; } }
      else if (r.bestValue > (mg.best || 0)) { newBest = mg.plays > 1; mg.best = r.bestValue; }
    }
    if (id === 'race' && r.place === 1) mg.wins = (mg.wins || 0) + 1;
    if (id === 'pong' && r.won) mg.wins = (mg.wins || 0) + 1;
    const reward = clamp(Math.floor(r.reward || 0), 0, this.def.reward);
    save();
    sfx('minigame');
    setTimeout(() => { if (reward) addSnowflakes(reward, 'minigame'); }, 500);
    if (reward) this.ui.confetti();
    const best = this.bestText(id, mg);
    setTimeout(() => {
      if (this.phase !== 'done') return;
      cancelAnimationFrame(this.raf);
      this.overlay.innerHTML = `<div class="gcard results"><div class="gicon">${this.def.icon}</div><div class="rt">${r.title}</div>
        <ul>${(r.lines || []).map(l => `<li>${l}</li>`).join('')}</ul>${newBest ? '<div class="newbest">🌟 New personal best!</div>' : ''}
        <div class="rr">${reward ? `+${reward} <span class="sf"></span>` : '<span class="muted" style="font-size:20px">No reward this time</span>'}</div>
        ${best ? `<div class="muted">Best: ${best}</div>` : ''}
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn ghost" data-g="back">Minigames</button><button class="btn green" data-g="again">↻ Play again</button></div></div>`;
      this.overlay.classList.remove('hidden');
      $('#gamePause').classList.add('hidden');
    }, 700);
  }

  stop() { cancelAnimationFrame(this.raf); this.game = null; this.paused = false; this.phase = 'idle'; this.keys.clear(); this.btn = {}; }

  close() {
    this.stop();
    this.screen.classList.add('hidden');
    this.overlay.classList.add('hidden');
    this.ui.showArcade();
  }
}
