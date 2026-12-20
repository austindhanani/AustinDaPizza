// 2D arcade mini-games rendered in an overlay canvas.
import { storeGet, storeSet, rand, clamp } from './util.js';

const W = 480, H = 360;

export const GAMES = {
  snake: { title: 'NEON SNAKE', color: '#7dff6a', help: 'Arrows / WASD / swipe. Eat the orbs, don\'t bite yourself!' },
  orbdash: { title: 'ORB DASH', color: '#35e7ff', help: '← → / A D / tap sides. Grab blue orbs, dodge red meteors!' },
  whack: { title: 'WHACK-A-BOT', color: '#ffd25c', help: 'Click / tap bots (or keys 1-9). Gold = +5, bombs = -5. 30 seconds!' },
  skyhop: { title: 'SKY HOP', color: '#ff3ec9', help: 'Space / click / tap to flap through the neon gates.' },
  pong: { title: 'VIP PONG', color: '#ff7a00', help: 'W S / ↑ ↓ / drag. First to 5 beats the ping-pong bot!' },
};

function bg(g, c1 = '#070816', grid = 'rgba(53,231,255,0.07)') {
  g.fillStyle = c1; g.fillRect(0, 0, W, H);
  g.strokeStyle = grid; g.lineWidth = 1;
  for (let x = 0; x < W; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
}
function glowCircle(g, x, y, r, c) { g.shadowColor = c; g.shadowBlur = 16; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; }
function txt(g, s, x, y, size = 20, c = '#fff', align = 'center') { g.font = `bold ${size}px Arial`; g.fillStyle = c; g.textAlign = align; g.fillText(s, x, y); }

function makeSnake(sfx) {
  const C = 20, CW = W / C, CH = H / C;
  let snake, dir, nextDir, food, tick, over, score;
  const placeFood = () => { do { food = { x: Math.floor(rand(0, CW)), y: Math.floor(rand(0, CH)) }; } while (snake.some((s) => s.x === food.x && s.y === food.y)); };
  const reset = () => { snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }]; dir = nextDir = { x: 1, y: 0 }; tick = 0; over = false; score = 0; placeFood(); };
  reset();
  const setDir = (x, y) => { if (dir.x !== -x || dir.y !== -y) nextDir = { x, y }; };
  return {
    get score() { return score; }, get over() { return over; }, reset,
    key(k) { if (k === 'ArrowUp' || k === 'w') setDir(0, -1); if (k === 'ArrowDown' || k === 's') setDir(0, 1); if (k === 'ArrowLeft' || k === 'a') setDir(-1, 0); if (k === 'ArrowRight' || k === 'd') setDir(1, 0); },
    swipe(dx, dy) { if (Math.abs(dx) > Math.abs(dy)) setDir(Math.sign(dx), 0); else setDir(0, Math.sign(dy)); },
    update(dt) {
      if (over) return; tick += dt;
      const speed = Math.max(0.055, 0.11 - score * 0.002);
      while (tick > speed) {
        tick -= speed; dir = nextDir;
        const h = { x: (snake[0].x + dir.x + CW) % CW, y: (snake[0].y + dir.y + CH) % CH };
        if (snake.some((s) => s.x === h.x && s.y === h.y)) { over = true; sfx.tone(200, 0.5, 'sawtooth', 0.15, 0, 60); return; }
        snake.unshift(h);
        if (h.x === food.x && h.y === food.y) { score++; sfx.coin(); placeFood(); } else snake.pop();
      }
    },
    draw(g, t) {
      bg(g);
      glowCircle(g, food.x * C + C / 2, food.y * C + C / 2, 6 + Math.sin(t * 8) * 1.5, '#35e7ff');
      snake.forEach((s, i) => { g.shadowColor = '#7dff6a'; g.shadowBlur = 10; g.fillStyle = `hsl(${110 + i * 4},100%,${60 - Math.min(i, 20)}%)`; g.fillRect(s.x * C + 2, s.y * C + 2, C - 4, C - 4); });
      g.shadowBlur = 0;
    },
  };
}

function makeOrbDash(sfx) {
  let px, items, spawn, over, score, time, left, right;
  const reset = () => { px = W / 2; items = []; spawn = 0; over = false; score = 0; time = 0; left = right = false; };
  reset();
  return {
    get score() { return score; }, get over() { return over; }, reset,
    key(k, down) { if (k === 'ArrowLeft' || k === 'a') left = down; if (k === 'ArrowRight' || k === 'd') right = down; },
    pointer(x, y, down) { left = down && x < W / 2; right = down && x >= W / 2; },
    update(dt) {
      if (over) return; time += dt;
      px = clamp(px + ((right ? 1 : 0) - (left ? 1 : 0)) * 300 * dt, 20, W - 20);
      spawn -= dt;
      if (spawn < 0) { spawn = Math.max(0.18, 0.6 - time * 0.01); items.push({ x: rand(15, W - 15), y: -20, v: rand(120, 180) + time * 4, bad: Math.random() < 0.55, r: rand(8, 14) }); }
      for (const it of items) {
        it.y += it.v * dt;
        if (!it.hit && Math.hypot(it.x - px, it.y - (H - 30)) < it.r + 14) {
          it.hit = true;
          if (it.bad) { over = true; sfx.tone(150, 0.6, 'sawtooth', 0.2, 0, 40); } else { score += 10; sfx.coin(); }
        }
      }
      items = items.filter((i) => i.y < H + 30 && !i.hit);
    },
    draw(g, t) {
      bg(g, '#05040f', 'rgba(255,62,201,0.06)');
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect((i * 97) % W, (i * 53 + t * 60 * (1 + (i % 3))) % H, 2, 2); }
      for (const it of items) {
        if (it.bad) { glowCircle(g, it.x, it.y, it.r, '#ff4545'); g.fillStyle = 'rgba(255,140,60,0.6)'; g.fillRect(it.x - 3, it.y - it.r - 14, 6, 12); }
        else glowCircle(g, it.x, it.y, it.r * 0.8, '#35e7ff');
      }
      g.shadowColor = '#35e7ff'; g.shadowBlur = 18; g.fillStyle = '#e8f6ff';
      g.beginPath(); g.moveTo(px, H - 48); g.lineTo(px - 16, H - 16); g.lineTo(px + 16, H - 16); g.closePath(); g.fill(); g.shadowBlur = 0;
      glowCircle(g, px, H - 12, 4 + Math.random() * 3, '#ff9a3c');
    },
  };
}

function makeWhack(sfx) {
  let holes, over, score, time, spawn;
  const reset = () => { holes = Array.from({ length: 9 }, () => ({ up: 0, type: null })); over = false; score = 0; time = 30; spawn = 0; };
  reset();
  const hit = (i) => {
    const h = holes[i]; if (!h || h.up <= 0 || h.hitT) return;
    h.hitT = 0.25;
    if (h.type === 'bomb') { score = Math.max(0, score - 5); sfx.tone(120, 0.3, 'sawtooth', 0.2); }
    else { score += h.type === 'gold' ? 5 : 1; sfx.tone(h.type === 'gold' ? 1320 : 660, 0.1, 'square', 0.12); }
  };
  const pos = (i) => ({ x: 100 + (i % 3) * 140, y: 90 + Math.floor(i / 3) * 100 });
  return {
    get score() { return score; }, get over() { return over; }, reset,
    key(k, down) { if (down && k >= '1' && k <= '9') hit(+k - 1); },
    pointer(x, y, down, tap) { if (!tap) return; holes.forEach((h, i) => { const p = pos(i); if (Math.hypot(x - p.x, y - p.y + 10) < 45) hit(i); }); },
    update(dt) {
      if (over) return; time -= dt; if (time <= 0) { time = 0; over = true; sfx.achievement(); return; }
      spawn -= dt;
      if (spawn < 0) { spawn = rand(0.25, 0.6); const free = holes.filter((h) => h.up <= 0); if (free.length) { const h = free[Math.floor(Math.random() * free.length)]; h.up = rand(0.7, 1.1); h.hitT = 0; const r = Math.random(); h.type = r < 0.12 ? 'gold' : r < 0.27 ? 'bomb' : 'bot'; } }
      for (const h of holes) { if (h.up > 0) h.up -= dt; if (h.hitT > 0) { h.hitT -= dt; if (h.hitT <= 0) h.up = 0; } }
    },
    draw(g) {
      bg(g, '#0b0716', 'rgba(255,210,92,0.06)');
      txt(g, `TIME ${time.toFixed(1)}`, W - 12, 26, 16, '#ffd25c', 'right');
      holes.forEach((h, i) => {
        const p = pos(i);
        g.fillStyle = '#1b1530'; g.beginPath(); g.ellipse(p.x, p.y + 30, 50, 16, 0, 0, Math.PI * 2); g.fill();
        if (h.up > 0) {
          const c = h.type === 'gold' ? '#ffd25c' : h.type === 'bomb' ? '#ff4545' : '#35e7ff';
          g.save(); g.beginPath(); g.rect(p.x - 60, p.y - 70, 120, 100); g.clip();
          const rise = Math.min(1, h.up * 4) * (h.hitT ? 0.6 : 1);
          const y = p.y + 30 - rise * 55;
          if (h.type === 'bomb') { glowCircle(g, p.x, y, 22, '#333'); g.fillStyle = c; g.fillRect(p.x - 2, y - 32, 4, 12); glowCircle(g, p.x, y - 34, 4, '#ffb000'); }
          else {
            g.shadowColor = c; g.shadowBlur = 14; g.fillStyle = c; g.fillRect(p.x - 22, y - 22, 44, 40); g.shadowBlur = 0;
            g.fillStyle = '#071018'; g.fillRect(p.x - 14, y - 12, 10, h.hitT ? 3 : 10); g.fillRect(p.x + 4, y - 12, 10, h.hitT ? 3 : 10);
            g.fillRect(p.x - 2, y - 32, 4, 10); glowCircle(g, p.x, y - 34, 4, '#ff3ec9');
          }
          g.restore();
        }
        g.fillStyle = '#2a2145'; g.beginPath(); g.ellipse(p.x, p.y + 34, 52, 12, 0, 0, Math.PI); g.fill();
        txt(g, String(i + 1), p.x + 46, p.y + 46, 11, 'rgba(255,255,255,0.3)');
      });
    },
  };
}

function makeSkyHop(sfx) {
  let y, vy, gates, over, score, spawn, started;
  const reset = () => { y = H / 2; vy = 0; gates = []; over = false; score = 0; spawn = 0.5; started = false; };
  reset();
  const flap = () => { if (over) return; started = true; vy = -260; sfx.tone(700, 0.08, 'triangle', 0.08, 0, 1000); };
  return {
    get score() { return score; }, get over() { return over; }, reset,
    key(k, down) { if (down && (k === ' ' || k === 'ArrowUp' || k === 'w')) flap(); },
    pointer(x, yy, down, tap) { if (tap) flap(); },
    update(dt) {
      if (over || !started) return;
      vy += 700 * dt; y += vy * dt;
      spawn -= dt;
      if (spawn < 0) { spawn = 1.5; gates.push({ x: W + 30, gap: rand(80, H - 120), passed: false }); }
      for (const gt of gates) {
        gt.x -= 150 * dt;
        if (!gt.passed && gt.x < 100) { gt.passed = true; score++; sfx.coin(); }
        if (Math.abs(gt.x - 100) < 30 && (y < gt.gap || y > gt.gap + 110)) over = true;
      }
      if (y > H - 10 || y < 0) over = true;
      if (over) sfx.tone(300, 0.5, 'sawtooth', 0.15, 0, 60);
      gates = gates.filter((g) => g.x > -50);
    },
    draw(g, t) {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a0b3d'); gr.addColorStop(1, '#ff3ec955'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(20,10,50,0.9)'; const bx = ((i * 110 - t * 30) % (W + 110) + W + 110) % (W + 110) - 60; g.fillRect(bx, H - 60 - (i % 3) * 30, 70, 200); }
      for (const gt of gates) {
        g.shadowColor = '#ff3ec9'; g.shadowBlur = 16; g.fillStyle = '#2b0f3d'; g.strokeStyle = '#ff3ec9'; g.lineWidth = 3;
        g.fillRect(gt.x - 24, 0, 48, gt.gap); g.strokeRect(gt.x - 24, -5, 48, gt.gap + 5);
        g.fillRect(gt.x - 24, gt.gap + 110, 48, H); g.strokeRect(gt.x - 24, gt.gap + 110, 48, H);
        g.shadowBlur = 0;
      }
      glowCircle(g, 100, y, 13, '#35e7ff');
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.ellipse(100, y, 22, 6, -0.4, 0, Math.PI * 2); g.stroke();
      if (!started) txt(g, 'TAP / SPACE TO START', W / 2, H / 2 + 60, 18, '#fff');
    },
  };
}

function makePong(sfx) {
  let py, by, bx, vx, vy, ps, bs, over, up, down, serve;
  const reset = () => { py = by = H / 2; ps = bs = 0; over = false; up = down = false; resetBall(1); };
  const resetBall = (d) => { bx = W / 2; by = H / 2; vx = 230 * d; vy = rand(-120, 120); serve = 0.8; };
  let byy = H / 2; // bot paddle
  reset();
  return {
    get score() { return ps * 10 + (ps >= 5 ? 50 : 0); }, get over() { return over; }, reset() { reset(); byy = H / 2; },
    key(k, d) { if (k === 'ArrowUp' || k === 'w') up = d; if (k === 'ArrowDown' || k === 's') down = d; },
    pointer(x, y, d) { if (d) py = clamp(y, 35, H - 35); },
    update(dt) {
      if (over) return;
      py = clamp(py + ((down ? 1 : 0) - (up ? 1 : 0)) * 320 * dt, 35, H - 35);
      byy += clamp(by - byy, -210 * dt, 210 * dt);
      if (serve > 0) { serve -= dt; return; }
      bx += vx * dt; by += vy * dt;
      if (by < 8 || by > H - 8) { vy *= -1; by = clamp(by, 8, H - 8); }
      if (vx < 0 && bx < 34 && bx > 18 && Math.abs(by - py) < 40) { vx = Math.abs(vx) * 1.06; vy += (by - py) * 5; sfx.clack(); }
      if (vx > 0 && bx > W - 34 && bx < W - 18 && Math.abs(by - byy) < 40) { vx = -Math.abs(vx) * 1.04; vy += (by - byy) * 4; sfx.clack(); }
      if (bx < -10) { bs++; sfx.tone(200, 0.3, 'square', 0.1); resetBall(1); }
      if (bx > W + 10) { ps++; sfx.coin(); resetBall(-1); }
      if (ps >= 5 || bs >= 5) { over = true; if (ps >= 5) sfx.achievement(); }
    },
    draw(g) {
      g.fillStyle = '#0a3d2a'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
      g.setLineDash([8, 8]); g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
      txt(g, String(ps), W / 2 - 50, 50, 36, '#ff7a00'); txt(g, String(bs), W / 2 + 50, 50, 36, '#35e7ff');
      g.shadowBlur = 12; g.shadowColor = '#ff7a00'; g.fillStyle = '#ff7a00'; g.fillRect(18, py - 35, 12, 70);
      g.shadowColor = '#35e7ff'; g.fillStyle = '#35e7ff'; g.fillRect(W - 30, byy - 35, 12, 70); g.shadowBlur = 0;
      glowCircle(g, bx, by, 7, '#fff');
      if (over) txt(g, ps >= 5 ? 'YOU WIN! 🏓' : 'BOT WINS!', W / 2, H / 2 + 80, 26, '#ffd25c');
    },
  };
}

const MAKERS = { snake: makeSnake, orbdash: makeOrbDash, whack: makeWhack, skyhop: makeSkyHop, pong: makePong };

/** Opens a mini-game in the overlay. Resolves via onClose(score). */
export function openGame(id, container, sfx, onClose) {
  const meta = GAMES[id];
  const game = MAKERS[id](sfx);
  let best = storeGet('best.' + id, 0);
  container.innerHTML = `
    <div class="panel arcade" style="--c:${meta.color}">
      <div class="arcade-head"><span class="arcade-title">${meta.title}</span><span class="arcade-score">SCORE <b class="sc">0</b> · BEST <b class="bs">${best}</b></span><button class="x">✕</button></div>
      <canvas width="${W}" height="${H}"></canvas>
      <div class="arcade-foot"><span>${meta.help}</span><button class="again">↻ Restart</button></div>
    </div>`;
  const cv = container.querySelector('canvas'), g = cv.getContext('2d');
  const scEl = container.querySelector('.sc'), bsEl = container.querySelector('.bs');
  let alive = true, last = performance.now(), t = 0, maxScore = 0, reported = false;
  const keys = (e, d) => { if (e.key === 'Escape') { close(); return; } if (d && (e.key === 'r' || e.key === 'R')) game.reset(); game.key && game.key(e.key.length === 1 ? e.key.toLowerCase() : e.key, d); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); e.stopPropagation(); };
  const kd = (e) => keys(e, true), ku = (e) => keys(e, false);
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
  const toLocal = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
  let downAt = null;
  cv.addEventListener('pointerdown', (e) => { const p = toLocal(e); downAt = p; cv.setPointerCapture(e.pointerId); game.pointer && game.pointer(p.x, p.y, true, true); });
  cv.addEventListener('pointermove', (e) => { if (!downAt) return; const p = toLocal(e); game.pointer && game.pointer(p.x, p.y, true, false); });
  cv.addEventListener('pointerup', (e) => { const p = toLocal(e); if (downAt && game.swipe && Math.hypot(p.x - downAt.x, p.y - downAt.y) > 20) game.swipe(p.x - downAt.x, p.y - downAt.y); downAt = null; game.pointer && game.pointer(p.x, p.y, false, false); });
  container.querySelector('.again').onclick = () => { sfx.click(); game.reset(); };
  container.querySelector('.x').onclick = () => close();
  function frame(now) {
    if (!alive) return;
    if (window.__augPaused) { last = now; requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    game.update(dt); game.draw(g, t);
    const s = game.score; maxScore = Math.max(maxScore, s); scEl.textContent = s;
    if (s > best) { best = s; bsEl.textContent = best; storeSet('best.' + id, best); }
    if (game.over) {
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, H / 2 - 40, W, 70);
      txt(g, 'GAME OVER', W / 2, H / 2, 30, meta.color); txt(g, 'Press ↻ Restart or R', W / 2, H / 2 + 24, 14, '#fff');
      if (!reported) { reported = true; onClose && onClose(maxScore, false); }
    } else reported = false;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function close() {
    if (!alive) return; alive = false;
    window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
    container.innerHTML = '';
    onClose && onClose(maxScore, true);
  }
  return close;
}
