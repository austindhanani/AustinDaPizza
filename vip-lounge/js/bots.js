// Wandering bots with grid A* navigation.
import * as THREE from 'three';
import { buildAvatar, animateAvatar, randomLook } from './avatar.js';
import { textSprite, rand, pick, angleLerp, damp } from './util.js';
import { ROOM } from './world.js';

const CELL = 0.5;
const GX0 = ROOM.minX, GZ0 = ROOM.minZ;
const GW = Math.ceil((ROOM.maxX - ROOM.minX) / CELL), GH = Math.ceil((ROOM.balc.maxZ - ROOM.minZ) / CELL);

export class NavGrid {
  constructor(colliders) {
    this.blocked = new Uint8Array(GW * GH);
    const pad = 0.35;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const x = GX0 + (i + 0.5) * CELL, z = GZ0 + (j + 0.5) * CELL;
      let b = x < ROOM.minX + 0.5 || x > ROOM.maxX - 0.5 || z < ROOM.minZ + 0.5;
      if (!b) for (const c of colliders) if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) { b = true; break; }
      this.blocked[j * GW + i] = b ? 1 : 0;
    }
  }
  cell(x, z) { return [Math.floor((x - GX0) / CELL), Math.floor((z - GZ0) / CELL)]; }
  free(i, j) { return i >= 0 && j >= 0 && i < GW && j < GH && !this.blocked[j * GW + i]; }
  nearestFree(i, j) {
    if (this.free(i, j)) return [i, j];
    for (let r = 1; r < 8; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (this.free(i + di, j + dj)) return [i + di, j + dj];
    return null;
  }
  center(i, j) { return { x: GX0 + (i + 0.5) * CELL, z: GZ0 + (j + 0.5) * CELL }; }
  los(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (CELL * 0.5));
    for (let k = 1; k < n; k++) { const t = k / n; const [i, j] = this.cell(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); if (!this.free(i, j)) return false; }
    return true;
  }
  path(from, to) {
    const s = this.nearestFree(...this.cell(from.x, from.z)), e = this.nearestFree(...this.cell(to.x, to.z));
    if (!s || !e) return null;
    const N = GW * GH, g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const si = s[1] * GW + s[0], ei = e[1] * GW + e[0];
    const heap = [];
    const push = (idx, f) => { heap.push([f, idx]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const hfn = (idx) => Math.hypot((idx % GW) - e[0], Math.floor(idx / GW) - e[1]);
    g[si] = 0; push(si, hfn(si));
    let iter = 0;
    while (heap.length && iter++ < 20000) {
      const [, cur] = pop();
      if (cur === ei) break;
      if (closed[cur]) continue; closed[cur] = 1;
      const ci = cur % GW, cj = Math.floor(cur / GW);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!this.free(ni, nj)) continue;
        if (di && dj && (!this.free(ci + di, cj) || !this.free(ci, cj + dj))) continue;
        const nIdx = nj * GW + ni, ng = g[cur] + (di && dj ? 1.414 : 1);
        if (ng < g[nIdx]) { g[nIdx] = ng; came[nIdx] = cur; push(nIdx, ng + hfn(nIdx)); }
      }
    }
    if (came[ei] === -1 && si !== ei) return null;
    const raw = []; let c = ei;
    while (c !== -1) { raw.push(this.center(c % GW, Math.floor(c / GW))); if (c === si) break; c = came[c]; }
    raw.reverse();
    // String-pull smoothing
    const out = [raw[0]]; let k = 0;
    while (k < raw.length - 1) { let far = k + 1; for (let m = raw.length - 1; m > k + 1; m--) if (this.los(raw[k], raw[m])) { far = m; break; } out.push(raw[far]); k = far; }
    return out;
  }
}

const NAMES = ['NovaKid', 'PixelQueen', 'TurboTaco', 'xXGlitchXx', 'Sir Lagsalot', 'ByteMe', 'CaptainCombo', 'Lil Respawn', 'NeonNinja', 'Definitely Not A Bot', 'ZoomZoom', 'GG_Grandma'];
const LINES = {
  dance: ['THIS BEAT 🔥🔥', 'DJ Volt never misses!', 'wait for the drop...', 'my moves are OP', '*robot dance intensifies*', 'Turn it up!!'],
  sit: ['this couch is SO comfy', 'vip life 😎', 'just vibing', 'brb, emotionally attached to this couch', 'has anyone seen a duck?'],
  play: ['NEW HIGH SCORE!!', 'one more round...', 'the cat is watching me play', 'snake is harder than it looks', 'who keeps beating my score??'],
  look: ['that car is CLEAN', 'imagine driving that 😭', 'best view ever', 'I can see my house from here!', 'is that a UFO??', 'wow'],
  pool: ['nice shot!', 'pool shark mode ON', 'eight ball, corner pocket', 'that was on purpose'],
  walk: ['hey!', 'love your fit 🔥', 'have you tried the slushie?', 'GG', 'this lounge is insane', 'someone pressed the button again lol', 'VIP gang 👑'],
};

export class Bot {
  constructor(scene, name, look, opts = {}) {
    this.name = name; this.look = look;
    this.av = buildAvatar(look);
    this.obj = new THREE.Group(); this.obj.add(this.av.root); scene.add(this.obj);
    this.tag = textSprite(name, { size: 34, height: 0.22, color: opts.tagColor || '#ffffff', bg: 'rgba(10,8,25,0.6)' });
    this.tag.position.y = 2.35; this.obj.add(this.tag);
    this.bubble = null; this.bubbleT = 0;
    this.state = 'idle'; this.pose = 'idle'; this.timer = rand(0.5, 3); this.path = null; this.poi = null;
    this.phase = Math.random() * 10; this.facing = 0; this.speed = rand(1.6, 2.2);
    this.static = !!opts.static;
    this.scene = scene;
  }
  say(text, dur = 3.5) {
    if (this.bubble) this.obj.remove(this.bubble);
    this.bubble = textSprite(text, { size: 36, height: 0.26, color: '#111', bg: 'rgba(255,255,255,0.92)' });
    this.bubble.position.y = 2.7; this.obj.add(this.bubble); this.bubbleT = dur;
  }
  place(x, z, y = 0, face = 0) { this.obj.position.set(x, y, z); this.facing = face; this.obj.rotation.y = face; }
}

export class BotManager {
  constructor(scene, W, G) {
    this.scene = scene; this.W = W; this.G = G;
    this.nav = new NavGrid(W.colliders);
    this.bots = []; this.statics = [];
    const S = W.special;
    // Static characters
    const dj = new Bot(scene, 'DJ VOLT', { skin: '#7ee8ff', hair: 'mohawk', hairColor: '#ff3ec9', outfit: 'neon', color: '#35e7ff', hat: 'headphones', glasses: 'visor', extra: 'chain', aura: 'rainbow' }, { static: true, tagColor: '#35e7ff' });
    dj.place(S.dj.x, S.dj.z, S.dj.y, S.dj.face); dj.pose = 'djing'; this.statics.push(dj);
    const bt = new Bot(scene, 'Barista Bot', { skin: '#b28dff', hair: 'buzz', hairColor: '#111', outfit: 'tux', color: '#7c1d6f', hat: 'none', glasses: 'monocle', extra: 'bowtie', aura: 'none' }, { static: true, tagColor: '#ff3ec9' });
    bt.place(S.bartender.x, S.bartender.z, 0, 0); bt.pose = 'barista'; this.statics.push(bt); this.bartender = bt;
    const P = W.ping;
    for (const [k, nm] of [['a', 'PingPongPro'], ['b', 'SpinMaster']]) {
      const b = new Bot(scene, nm, randomLook(), { static: true });
      b.place(P[k].x, P[k].z, 0, P[k].face); b.pose = 'swing'; b.pingSide = k; this.statics.push(b);
      const paddle = new THREE.Group(); const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16), new THREE.MeshStandardMaterial({ color: k === 'a' ? '#e11d48' : '#111' }));
      pm.rotation.x = Math.PI / 2; pm.position.y = -0.12; paddle.add(pm); b.av.parts.handR.add(paddle);
    }
    // Wanderers
    const names = [...NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < 10; i++) {
      const b = new Bot(scene, names[i], randomLook());
      const p = this.randomFree();
      b.place(p.x, p.z, 0, rand(0, 6));
      this.bots.push(b);
    }
  }
  randomFree() {
    for (;;) { const x = rand(-28, 28), z = rand(-18, 18); const [i, j] = this.nav.cell(x, z); if (this.nav.free(i, j)) return { x, z }; }
  }
  choosePoi(b) {
    const W = this.W;
    const opts = W.pois.filter((p) => !p.taken && (!p.seat || !p.seat.by));
    const weights = { dance: 3, sit: 2, play: 2, look: 1.5, pool: 1.5 };
    let tot = 0; for (const p of opts) tot += weights[p.type] || 1;
    let r = Math.random() * tot;
    for (const p of opts) { r -= weights[p.type] || 1; if (r <= 0) return p; }
    return opts[0];
  }
  update(dt, t, mu, playerPos) {
    const party = this.G.partyMode;
    for (const b of this.statics) {
      let pose = b.pose === 'djing' ? (mu.sec === 'drop' || party ? 'dance' : 'play') : b.pose === 'barista' ? 'wipe' : 'swing';
      if (b.pingSide) { const tz = this.W.ping.ballZ; b.obj.position.z = damp(b.obj.position.z, tz, 6, dt); }
      if (b.cheerT > 0) { b.cheerT -= dt; pose = 'cheer'; }
      animateAvatar(b.av, pose, t, 1, b.phase);
      this.bubbleTick(b, dt);
    }
    for (const b of this.bots) {
      this.bubbleTick(b, dt);
      const o = b.obj.position;
      if (b.state === 'idle') {
        b.timer -= dt;
        if (b.timer <= 0) {
          const poi = this.choosePoi(b);
          const path = poi && this.nav.path(o, poi);
          if (path) { b.poi = poi; poi.taken = b; if (poi.seat) poi.seat.by = b; b.path = path; b.pi = 1; b.state = 'walk'; b.stuck = 0; }
          else b.timer = 1;
        }
        b.pose = party ? 'dance' : 'idle';
      } else if (b.state === 'walk') {
        const target = b.pi < b.path.length ? b.path[b.pi] : b.poi;
        const dx = target.x - o.x, dz = target.z - o.z, d = Math.hypot(dx, dz);
        if (d < 0.15) { if (b.pi < b.path.length) b.pi++; else { b.state = 'act'; b.timer = rand(10, 22); b.pose = this.poseFor(b.poi); if (Math.random() < 0.6) b.say(pick(LINES[b.poi.type] || LINES.walk)); } }
        else {
          const sp = Math.min(d, b.speed * dt);
          o.x += (dx / d) * sp; o.z += (dz / d) * sp;
          b.facing = angleLerp(b.facing, Math.atan2(dx, dz), Math.min(1, dt * 10));
          b.pose = 'walk';
          if (b.poi.seat && b.pi >= b.path.length) o.y = damp(o.y, b.poi.seat.y, 8, dt);
        }
        if (Math.random() < dt * 0.02) b.say(pick(LINES.walk));
      } else if (b.state === 'act') {
        b.facing = angleLerp(b.facing, b.poi.face, Math.min(1, dt * 5));
        b.timer -= dt;
        if (b.poi.type === 'pool' && this.W.pool && Math.random() < dt * 0.08 && !this.W.pool.moving()) { this.W.pool.shoot(rand(-1, 1), rand(-1, 1)); b.say(pick(LINES.pool)); }
        if (b.poi.type === 'dance' && mu.sec === 'drop' && Math.random() < dt * 0.05) b.say(pick(['DROP!!! 🔊', 'LET\'S GOOOO', '🔥🔥🔥']));
        if (b.timer <= 0) {
          b.poi.taken = null; if (b.poi.seat) b.poi.seat.by = null;
          b.state = 'idle'; b.timer = rand(0.3, 2); o.y = 0;
          // step off the seat to the nearest walkable spot
          const nf = this.nav.nearestFree(...this.nav.cell(o.x, o.z)); if (nf) { const c = this.nav.center(...nf); o.x = c.x; o.z = c.z; }
        }
      }
      // Wave at the player when close
      const pd = Math.hypot(playerPos.x - o.x, playerPos.z - o.z);
      if (pd < 2.2 && b.state !== 'act' && !b.waved) { b.waved = true; b.say(pick(['hey VIP! 👋', 'nice outfit!', 'welcome to the lounge!', 'yo!', 'sup ' + this.G.playerName()])); b.waveT = 1.6; }
      if (pd > 6) b.waved = false;
      let pose = b.pose;
      if (b.waveT > 0) { b.waveT -= dt; if (pose === 'idle' || pose === 'walk') pose = 'wave'; }
      if (party && b.state !== 'walk') pose = 'dance';
      if (b.cheerT > 0) { b.cheerT -= dt; if (b.state !== 'walk') pose = 'cheer'; }
      b.obj.rotation.y = b.facing;
      animateAvatar(b.av, pose, t, b.speed / 2, b.phase);
    }
    // Soft separation between bots and from the player
    const all = this.bots;
    for (let i = 0; i < all.length; i++) {
      const a = all[i].obj.position;
      if (all[i].state === 'act') continue;
      for (let j = 0; j < all.length; j++) { if (i === j) continue; const c = all[j].obj.position; const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001) { a.x += dx / d * (0.6 - d) * 0.5; a.z += dz / d * (0.6 - d) * 0.5; } }
    }
  }
  poseFor(p) {
    return p.type === 'dance' ? 'dance' : p.type === 'sit' ? 'sit' : p.type === 'play' ? 'play' : p.type === 'pool' ? 'idle' : p.pose || (Math.random() < 0.3 ? 'drink' : 'idle');
  }
  bubbleTick(b, dt) {
    if (b.bubble) { b.bubbleT -= dt; if (b.bubbleT <= 0) { b.obj.remove(b.bubble); b.bubble = null; } }
  }
  cheerAll(dur = 2.5) { for (const b of [...this.bots, ...this.statics]) b.cheerT = dur * rand(0.7, 1.2); }
  allBots() { return [...this.bots, ...this.statics]; }
}
