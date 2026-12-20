// CHAOS ARENA: level layout, rendering, collision, raycasting and the bot nav grid.
// The whole playable map is a height field (no overhangs), built from boxes and ramps.
import * as THREE from '../lib/three.module.min.js';
import { mat } from './models.js';

// Christmas map: same layout, recoloured red, green, white and a little gold
const XMAS_TINT = { 0xff3d4f: 0xe3172f, 0x3d8bff: 0x169c45, 0x34d46a: 0xf2f6ff, 0xffcc1f: 0xffc83d, 0xffc83d: 0xffc83d };

export const HALF = 36; // arena spans -36..36 on X and Z
const WALL_H = 7;

export class Arena {
  constructor(theme = 'normal') {
    this.theme = theme;
    this.solids = []; // {x0,x1,z0,z1,y1,kind,color}
    this.ramps = [];  // {x0,x1,z0,z1,axis:'x'|'z',dir:+1|-1,h}
    this.spawns = [];
    this.group = new THREE.Group();
    this.decor = new THREE.Group();
    this.lights = new THREE.Group();
    this.layout();
    this.buildNav();
    this.buildMeshes();
  }
  get xmas() { return this.theme === 'xmas'; }
  tint(c) { return this.xmas ? (XMAS_TINT[c] ?? c) : c; }
  // Swap the look (e.g. when the Christmas event ends) without touching the layout
  retheme(theme) {
    if (theme === this.theme) return false;
    this.theme = theme;
    const dvis = this.decor.visible, lvis = this.lights.visible;
    this.group.traverse(o => { if (o.isMesh || o.isPoints || o.isInstancedMesh) { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); } } });
    this.group.clear();
    this.decor = new THREE.Group(); this.lights = new THREE.Group();
    this.buildMeshes();
    this.decor.visible = dvis; this.lights.visible = lvis;
    return true;
  }

  box(cx, cz, w, d, h, kind = 'wall', color) {
    this.solids.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, y1: h, kind, color });
  }
  // Ramp rising along +axis*dir to height h. Defined by its footprint.
  ramp(x0, x1, z0, z1, axis, dir, h) { this.ramps.push({ x0, x1, z0, z1, axis, dir, h }); }

  layout() {
    const H = HALF;
    // Perimeter
    this.box(0, -H - 0.5, 2 * H + 2, 1, WALL_H, 'perimeter');
    this.box(0, H + 0.5, 2 * H + 2, 1, WALL_H, 'perimeter');
    this.box(-H - 0.5, 0, 1, 2 * H + 2, WALL_H, 'perimeter');
    this.box(H + 0.5, 0, 1, 2 * H + 2, WALL_H, 'perimeter');

    // Centre stage: raised platform with a beacon and low cover
    this.box(0, 0, 12, 12, 2.4, 'platform', 0xffc83d);
    this.ramp(-2, 2, -14, -6, 'z', 1, 2.4);  // north ramp rises toward +z
    this.ramp(-2, 2, 6, 14, 'z', -1, 2.4);   // south ramp rises toward -z
    this.ramp(-14, -6, -2, 2, 'x', 1, 2.4);  // west ramp
    this.ramp(6, 14, -2, 2, 'x', -1, 2.4);   // east ramp
    this.box(0, 0, 1.6, 1.6, 9, 'beacon', 0xffc83d);
    this.box(-4.2, -4.2, 2.4, 0.6, 3.5, 'cover', 0xffc83d);
    this.box(4.2, 4.2, 2.4, 0.6, 3.5, 'cover', 0xffc83d);
    this.box(4.2, -4.2, 0.6, 2.4, 3.5, 'cover', 0xffc83d);
    this.box(-4.2, 4.2, 0.6, 2.4, 3.5, 'cover', 0xffc83d);

    // Corner towers (red NW, blue NE, green SW, yellow SE) with ramps toward the centre
    const towers = [
      { sx: -1, sz: -1, color: 0xff3d4f },
      { sx: 1, sz: -1, color: 0x3d8bff },
      { sx: -1, sz: 1, color: 0x34d46a },
      { sx: 1, sz: 1, color: 0xffcc1f },
    ];
    for (const t of towers) {
      const cx = t.sx * 28, cz = t.sz * 28;
      this.box(cx, cz, 9, 9, 3, 'tower', t.color);
      // ramp along x toward centre
      const rx0 = t.sx < 0 ? cx + 4.5 : cx - 4.5 - 10;
      this.ramp(rx0, rx0 + 10, cz + (t.sz < 0 ? 0 : -4), cz + (t.sz < 0 ? 4 : 0), 'x', t.sx, 3);
      // tower parapets
      this.box(cx, cz - t.sz * 4.2, 9, 0.6, 4.1, 'cover', t.color);
      this.box(cx + t.sx * 4.2, cz + t.sz * 2, 0.6, 5, 4.1, 'cover', t.color);
      // zone cover around tower base
      this.box(cx - t.sx * 2, cz - t.sz * 8.5, 5, 0.8, 1.6, 'cover', t.color);
      this.box(cx - t.sx * 12, cz + t.sz * 2.5, 0.8, 3, 1.6, 'cover', t.color);
    }

    // Mid lane walls
    for (const s of [-1, 1]) {
      this.box(s * 18, -7, 1, 7, 3.4, 'wall');
      this.box(s * 18, 7, 1, 7, 3.4, 'wall');
      this.box(-7, s * 19, 7, 1, 3.4, 'wall');
      this.box(7, s * 19, 7, 1, 3.4, 'wall');
    }
    // Outer lane barriers create long sightlines along the edges
    for (const s of [-1, 1]) {
      this.box(s * 31, 0, 1, 10, 2.2, 'wall');
      this.box(0, s * 31, 10, 1, 2.2, 'wall');
    }

    // Crates and stacks
    const crates = [
      [-10, -10, 1.3], [-11.4, -10, 1.3], [-10.7, -10, 2.6, 1.3], [10, 10, 1.3], [11.4, 10, 1.3], [10, 11.4, 1.3],
      [10, -11, 1.3], [-10, 11, 1.3], [-11.3, 11, 1.3],
      [-24, -8, 1.3], [-24, -6.7, 1.3], [24, 8, 1.3], [24, 6.7, 1.3], [24, -12, 2.6, 1.3], [-24, 12, 2.6, 1.3],
      [-6, -26, 1.3], [-7.3, -26, 1.3], [6, 26, 1.3], [7.3, 26, 1.3], [14, -31, 1.3], [-14, 31, 1.3],
      [-32, -18, 1.3], [32, 18, 1.3], [-32, 20, 1.3], [32, -20, 1.3], [-18, -30, 1.3], [18, 30, 1.3],
      [20, -2, 1.3], [-20, 2, 1.3], [2, -21.5, 1.3], [-2, 21.5, 1.3],
      [-16, 16, 1.3], [16, -16, 1.3], [-15, -17, 2.6, 1.6], [15, 17, 2.6, 1.6],
    ];
    for (const [x, z, h, s = 1.3] of crates) this.box(x, z, s, s, h, 'crate');

    // Low barriers in open areas
    const lows = [[-26, 0, 0.8, 5], [26, 0, 0.8, 5], [0, -27, 5, 0.8], [0, 27, 5, 0.8], [-12, -20, 3, 0.8], [12, 20, 3, 0.8], [20, -20, 0.8, 3], [-20, 20, 0.8, 3]];
    for (const [x, z, w, d] of lows) this.box(x, z, w, d, 1.1, 'barrier');

    // Spawn points: distributed and validated against geometry
    const cand = [];
    for (let x = -33; x <= 33; x += 5.5) for (let z = -33; z <= 33; z += 5.5) cand.push([x, z]);
    for (const [x, z] of cand) {
      if (Math.abs(x) < 7.5 && Math.abs(z) < 7.5) continue;
      if (!this.isClear(x, z, 1.2)) continue;
      this.spawns.push(new THREE.Vector3(x, this.heightAt(x, z), z));
    }
    // tower tops
    for (const t of towers) {
      const x = t.sx * 27, z = t.sz * 27;
      this.spawns.push(new THREE.Vector3(x, this.heightAt(x, z), z));
    }
  }

  // Area free of walls (only flat floor within radius)
  isClear(x, z, r) {
    const h = this.heightAt(x, z);
    for (let a = 0; a < 8; a++) {
      const sx = x + Math.cos(a * Math.PI / 4) * r, sz = z + Math.sin(a * Math.PI / 4) * r;
      if (Math.abs(this.heightAt(sx, sz) - h) > 0.05) return false;
    }
    return Math.abs(x) < HALF - 1 && Math.abs(z) < HALF - 1;
  }

  rampHeight(r, x, z) {
    let t;
    if (r.axis === 'x') t = (x - r.x0) / (r.x1 - r.x0);
    else t = (z - r.z0) / (r.z1 - r.z0);
    if (r.dir < 0) t = 1 - t;
    return Math.max(0, Math.min(1, t)) * r.h;
  }

  heightAt(x, z) {
    let h = 0;
    for (const s of this.solids) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y1 > h) h = s.y1;
    for (const r of this.ramps) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const rh = this.rampHeight(r, x, z); if (rh > h) h = rh; }
    return h;
  }

  // Circle (x,z,r) vs walls taller than feetY+step. Mutates pos. Returns true if collided.
  collide(pos, r, feetY, step) {
    let hit = false;
    for (let iter = 0; iter < 2; iter++) {
      for (const s of this.solids) {
        if (s.y1 <= feetY + step) continue;
        if (pushOut(pos, r, s.x0, s.x1, s.z0, s.z1)) hit = true;
      }
      for (const rp of this.ramps) {
        const cx = Math.max(rp.x0, Math.min(rp.x1, pos.x)), cz = Math.max(rp.z0, Math.min(rp.z1, pos.z));
        const dx = pos.x - cx, dz = pos.z - cz;
        if (dx * dx + dz * dz >= r * r) continue;
        if (this.rampHeight(rp, cx, cz) <= feetY + step) continue;
        if (pushOut(pos, r, rp.x0, rp.x1, rp.z0, rp.z1)) hit = true;
      }
    }
    return hit;
  }

  // Ray vs world. Returns distance to first hit (or maxDist) and fills normal if given.
  raycast(o, d, maxDist, normal) {
    let best = maxDist;
    let bn = null;
    // floor
    if (d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best) { best = t; bn = 'floor'; } }
    for (const s of this.solids) {
      const t = rayBox(o, d, s.x0, 0, s.z0, s.x1, s.y1, s.z1, best);
      if (t !== null && t < best) { best = t; bn = s; }
    }
    for (const r of this.ramps) {
      const t = this.rayRamp(o, d, r, best);
      if (t !== null && t < best) { best = t; bn = r; }
    }
    if (normal && bn) {
      if (bn === 'floor') normal.set(0, 1, 0);
      else {
        const px = o.x + d.x * best, py = o.y + d.y * best, pz = o.z + d.z * best;
        const top = bn.y1 ?? this.rampHeight(bn, px, pz);
        const dists = [[Math.abs(px - bn.x0), -1, 0, 0], [Math.abs(px - bn.x1), 1, 0, 0], [Math.abs(pz - bn.z0), 0, 0, -1], [Math.abs(pz - bn.z1), 0, 0, 1], [Math.abs(py - top), 0, 1, 0]];
        dists.sort((a, b) => a[0] - b[0]);
        normal.set(dists[0][1], dists[0][2], dists[0][3]);
      }
    }
    return best;
  }

  rayRamp(o, d, r, maxT) {
    const span = rayBoxSpan(o, d, r.x0, 0, r.z0, r.x1, r.h, r.z1);
    if (!span) return null;
    let [tin, tout] = span;
    if (tout < 0 || tin > maxT) return null;
    tin = Math.max(tin, 0);
    const f = t => (o.y + d.y * t) - this.rampHeight(r, o.x + d.x * t, o.z + d.z * t);
    const fin = f(tin), fout = f(tout);
    if (fin <= 0.001) return tin;
    if (fout < 0) return tin + (tout - tin) * fin / (fin - fout);
    return null;
  }

  hasLOS(a, b) {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    if (len < 1e-4) return true;
    d.divideScalar(len);
    return this.raycast(a, d, len) >= len - 0.05;
  }

  // ---------------------------------------------------------------- nav grid
  buildNav() {
    const N = HALF * 2;
    this.navN = N;
    this.navH = new Float32Array(N * N);
    this.navOK = new Uint8Array(N * N);
    const offs = [];
    for (let a = 0; a < 8; a++) offs.push([Math.cos(a * Math.PI / 4) * 0.55, Math.sin(a * Math.PI / 4) * 0.55]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - HALF + 0.5, z = j - HALF + 0.5;
      const h = this.heightAt(x, z);
      let ok = true;
      for (const [ox, oz] of offs) if (this.heightAt(x + ox, z + oz) > h + 0.55) { ok = false; break; }
      if (Math.abs(x) > HALF - 0.8 || Math.abs(z) > HALF - 0.8) ok = false;
      this.navH[j * N + i] = h;
      this.navOK[j * N + i] = ok ? 1 : 0;
    }
    this.heap = new Int32Array(N * N);
    this.gScore = new Float32Array(N * N);
    this.fScore = new Float32Array(N * N);
    this.came = new Int32Array(N * N);
    this.stamp = new Uint32Array(N * N);
    this.closed = new Uint32Array(N * N);
    this.searchId = 0;
  }

  cellOf(x, z) {
    const i = Math.max(0, Math.min(this.navN - 1, Math.floor(x + HALF)));
    const j = Math.max(0, Math.min(this.navN - 1, Math.floor(z + HALF)));
    return j * this.navN + i;
  }
  cellCenter(c, out) { const N = this.navN; out.set((c % N) - HALF + 0.5, this.navH[c], Math.floor(c / N) - HALF + 0.5); return out; }

  nearestOK(c) {
    if (this.navOK[c]) return c;
    const N = this.navN, ci = c % N, cj = Math.floor(c / N);
    for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (this.navOK[j * N + i]) return j * N + i;
    }
    return c;
  }

  canStep(a, b) { return this.navOK[b] && this.navH[b] - this.navH[a] <= 0.65; }

  // A* on the height grid. Returns array of Vector3 waypoints (cell centres) or null.
  findPath(from, to, maxIter = 2500) {
    const N = this.navN;
    const s = this.nearestOK(this.cellOf(from.x, from.z));
    const g = this.nearestOK(this.cellOf(to.x, to.z));
    if (s === g) return [];
    const id = ++this.searchId;
    const gx = g % N, gz = Math.floor(g / N);
    const hfn = c => { const dx = Math.abs((c % N) - gx), dz = Math.abs(Math.floor(c / N) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    let heapSize = 0;
    const heap = this.heap, fS = this.fScore, gS = this.gScore;
    const push = c => {
      let i = heapSize++; heap[i] = c;
      while (i > 0) { const p = (i - 1) >> 1; if (fS[heap[p]] <= fS[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
      const top = heap[0]; heap[0] = heap[--heapSize];
      let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heapSize && fS[heap[l]] < fS[heap[m]]) m = l; if (r < heapSize && fS[heap[r]] < fS[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
      return top;
    };
    this.stamp[s] = id; gS[s] = 0; fS[s] = hfn(s); this.came[s] = -1; push(s);
    let iter = 0, best = s, bestH = hfn(s);
    while (heapSize > 0 && iter++ < maxIter) {
      const c = pop();
      if (c === g) { best = g; break; }
      if (this.closed[c] === id) continue;
      this.closed[c] = id;
      const ci = c % N, cj = (c / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const n = j * N + i;
        if (!this.canStep(c, n)) continue;
        if (di && dj && (!this.canStep(c, cj * N + i) || !this.canStep(c, j * N + ci))) continue;
        const cost = gS[c] + (di && dj ? 1.414 : 1) + Math.max(0, this.navH[n] - this.navH[c]) * 0.5;
        if (this.stamp[n] !== id || cost < gS[n]) {
          this.stamp[n] = id; gS[n] = cost; this.came[n] = c;
          const h = hfn(n); fS[n] = cost + h; push(n);
          if (h < bestH) { bestH = h; best = n; }
        }
      }
    }
    const path = [];
    let c = best;
    while (c !== -1 && c !== s) { path.push(this.cellCenter(c, new THREE.Vector3())); c = this.came[c]; }
    path.reverse();
    return path;
  }

  // Straight-line walkability on the grid between two points (used for path smoothing)
  walkable(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    const steps = Math.ceil(dist / 0.5);
    let prev = this.cellOf(a.x, a.z);
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const c = this.cellOf(a.x + dx * t, a.z + dz * t);
      if (c === prev) continue;
      if (!this.canStep(prev, c)) return false;
      prev = c;
    }
    return true;
  }

  // ---------------------------------------------------------------- meshes
  buildMeshes() {
    const g = this.group;
    // Floor
    const X = this.xmas;
    const floorTex = X ? makeXmasFloorTexture() : makeFloorTexture();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);

    const texWall = X ? makePanelTexture('#17432a', '#1f5a37', '#0f2c1c') : makePanelTexture('#2b3245', '#38415a', '#1f2533');
    const texCrate = X ? makePresentTexture() : makeCrateTexture();
    const texPlat = X ? makePanelTexture('#d3dce3', '#e9eff3', '#aab7c1') : makePanelTexture('#4a4f5c', '#5a6070', '#3a3f4a');
    const buckets = new Map();
    const bucket = (key, material) => { if (!buckets.has(key)) buckets.set(key, { material, geos: [] }); return buckets.get(key).geos; };

    for (const s of this.solids) {
      const w = s.x1 - s.x0, d = s.z1 - s.z0, h = s.y1;
      const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      let geoBox;
      if (s.kind === 'crate') {
        geoBox = new THREE.BoxGeometry(w, h, d);
        if (h > w * 1.5) scaleUV(geoBox, w, h, d, w); // stacked crates repeat texture
        geoBox.translate(cx, h / 2, cz);
        bucket('crate', new THREE.MeshStandardMaterial({ map: texCrate, roughness: 0.8 })).push(geoBox);
        continue;
      }
      geoBox = new THREE.BoxGeometry(w, h, d);
      scaleUV(geoBox, w, h, d, 2);
      geoBox.translate(cx, h / 2, cz);
      if (s.kind === 'perimeter' || s.kind === 'wall') bucket('wall', new THREE.MeshStandardMaterial({ map: texWall, roughness: 0.7, metalness: 0.1 })).push(geoBox);
      else if (s.kind === 'platform' || s.kind === 'tower') {
        bucket('plat', new THREE.MeshStandardMaterial({ map: texPlat, roughness: 0.8 })).push(geoBox);
        // coloured trim along top edge
        const trim = new THREE.BoxGeometry(w + 0.04, 0.18, d + 0.04);
        trim.translate(cx, h - 0.09, cz);
        const tc = this.tint(s.color);
        bucket('glow' + tc, mat(tc, { emissive: tc, ei: X && tc === 0xf2f6ff ? 0.35 : 0.8 })).push(trim);
      } else if (s.kind === 'beacon') {
        bucket('beacon', mat(X ? 0x14492b : 0x2a2d38, { metal: 0.6, rough: 0.3 })).push(geoBox);
      } else if (s.kind === 'cover') { const tc = this.tint(s.color); bucket('cover' + tc, mat(shadeHex(tc, X && tc === 0xf2f6ff ? 0.9 : 0.75), { rough: 0.5 })).push(geoBox); }
      else if (s.kind === 'barrier') {
        bucket('barrier', mat(0xd8dde6, { rough: 0.5 })).push(geoBox);
        const stripe = new THREE.BoxGeometry(w + 0.02, 0.16, d + 0.02);
        stripe.translate(cx, h - 0.25, cz);
        bucket('stripe', X ? mat(0xe3172f, { emissive: 0x400008 }) : mat(0xff5a1f, { emissive: 0x401000 })).push(stripe);
      }
    }
    // Perimeter neon trim
    for (const s of this.solids.filter(s => s.kind === 'perimeter' || s.kind === 'wall')) {
      const w = s.x1 - s.x0, d = s.z1 - s.z0;
      const t = new THREE.BoxGeometry(w + 0.03, 0.12, d + 0.03);
      t.translate((s.x0 + s.x1) / 2, s.y1 - 0.4, (s.z0 + s.z1) / 2);
      bucket('neon', X ? mat(0xff2a3d, { emissive: 0xff2a3d, ei: 1.2 }) : mat(0x35e7ff, { emissive: 0x35e7ff, ei: 1.2 })).push(t);
    }
    for (const { material, geos } of buckets.values()) {
      const m = new THREE.Mesh(mergeGeos(geos), material);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    }

    // Ramps
    const rampMat = new THREE.MeshStandardMaterial({ map: X ? makeCandyRampTexture() : makeRampTexture(), roughness: 0.75 });
    for (const r of this.ramps) {
      const len = r.axis === 'x' ? r.x1 - r.x0 : r.z1 - r.z0;
      const wid = r.axis === 'x' ? r.z1 - r.z0 : r.x1 - r.x0;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(len, 0); shape.lineTo(len, r.h); shape.lineTo(0, 0);
      const eg = new THREE.ExtrudeGeometry(shape, { depth: wid, bevelEnabled: false });
      const m = new THREE.Mesh(eg, rampMat);
      // Shape lies in XY rising toward +X; extrude along +Z.
      if (r.axis === 'x') {
        if (r.dir > 0) { m.position.set(r.x0, 0, r.z0); }
        else { m.rotation.y = Math.PI; m.position.set(r.x1, 0, r.z1); }
      } else {
        if (r.dir > 0) { m.rotation.y = -Math.PI / 2; m.position.set(r.x1, 0, r.z0); }
        else { m.rotation.y = Math.PI / 2; m.position.set(r.x0, 0, r.z1); }
      }
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    }

    // Beacon glow ring + floating "20"
    const beaconTop = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.4, 24), mat(0xffd84d, { emissive: 0xffc83d, ei: 2 }));
    beaconTop.position.set(0, 9.2, 0); g.add(beaconTop);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshBasicMaterial({ map: makeTextTexture('20', '#ffd84d'), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    sign.position.set(0, 11.6, 0); g.add(sign);
    this.sign = sign;
    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 1.65), mat(0xffd84d, { emissive: 0xffc83d, ei: 1.5 }));
      band.position.set(0, 3.5 + i * 1.5, 0); g.add(band);
    }

    // Banners on perimeter walls
    const bannerTex = X ? makeTextTexture('MERRY CHRISTMAS', '#ff2a3d', 1024, 256) : makeTextTexture('CHAOS ARENA', '#35e7ff', 1024, 256);
    const killTex = X ? makeTextTexture('20 KILL', '#2bd96b', 1024, 256) : makeTextTexture('20 KILL', '#ff3ec9', 1024, 256);
    const banners = [[0, -HALF + 0.01, 0, bannerTex], [0, HALF - 0.01, Math.PI, killTex], [-HALF + 0.01, 0, Math.PI / 2, killTex], [HALF - 0.01, 0, -Math.PI / 2, bannerTex]];
    for (const [x, z, ry, tex] of banners) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      b.position.set(x, 4.6, z); b.rotation.y = ry; g.add(b);
    }

    // Decorative extras (graphics level >= 3): lamp posts on walls, stands, floating rings
    const lampM = mat(0xffffff, { emissive: 0xfff2c0, ei: 2 });
    const poleM = X ? mat(0x14492b, { metal: 0.4, rough: 0.5 }) : mat(0x22252e, { metal: 0.6, rough: 0.4 });
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.15, 3, 8), poleM, 28);
    const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), lampM, 28);
    let li = 0;
    const lm = new THREE.Matrix4();
    for (let i = -3; i <= 3; i++) {
      for (const [x, z] of [[i * 10, -HALF - 0.5], [i * 10, HALF + 0.5], [-HALF - 0.5, i * 10], [HALF + 0.5, i * 10]]) {
        poles.setMatrixAt(li, lm.makeTranslation(x, WALL_H + 1.5, z));
        lamps.setMatrixAt(li, lm.makeTranslation(x, WALL_H + 3.1, z));
        li++;
      }
    }
    this.decor.add(poles, lamps);
    // Crowd stands outside the walls
    const standM = X ? mat(0x173a26, { rough: 0.9 }) : mat(0x2a3044, { rough: 0.9 });
    const crowdCols = X ? [0xe3172f, 0x169c45, 0xffffff, 0xe3172f, 0x169c45, 0xffc83d] : [0xff3d4f, 0x3d8bff, 0xffcc1f, 0x34d46a, 0xff3ec9, 0xffffff];
    const crowdGeo = new THREE.BoxGeometry(0.5, 0.8, 0.5);
    const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshLambertMaterial(), 4 * 4 * 60);
    let ci = 0;
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let side = 0; side < 4; side++) {
      for (let row = 0; row < 4; row++) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(76, 1, 2.5), standM);
        const dist = HALF + 3 + row * 2.5, y = 1 + row * 1.6;
        stand.position.set(0, y, -dist);
        const holder = new THREE.Group(); holder.rotation.y = side * Math.PI / 2; holder.add(stand); this.decor.add(holder);
        for (let k = 0; k < 60; k++) {
          if (ci >= crowd.count) break;
          const x = -36 + k * 1.2 + Math.random() * 0.4;
          const v = new THREE.Vector3(x, y + 0.9, -dist).applyAxisAngle(new THREE.Vector3(0, 1, 0), side * Math.PI / 2);
          m4.makeTranslation(v.x, v.y, v.z);
          crowd.setMatrixAt(ci, m4);
          crowd.setColorAt(ci, col.setHex(crowdCols[(Math.random() * crowdCols.length) | 0]));
          ci++;
        }
      }
    }
    this.crowd = crowd;
    this.decor.add(crowd);
    // Floating rings over towers
    for (const [x, z, c0] of [[-28, -28, 0xff3d4f], [28, -28, 0x3d8bff], [-28, 28, 0x34d46a], [28, 28, 0xffcc1f]]) {
      const c = this.tint(c0);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 32), mat(c, { emissive: c, ei: 1.5 }));
      ring.position.set(x, 8, z); ring.rotation.x = Math.PI / 2; ring.userData.spin = true;
      this.decor.add(ring);
      const pl = new THREE.PointLight(c, 30, 22, 2);
      pl.position.set(x, 6, z); this.lights.add(pl);
    }
    const bl = new THREE.PointLight(0xffd84d, 50, 26, 2);
    bl.position.set(0, 7, 0); this.lights.add(bl);

    if (X) this.addSnow();
    g.add(this.decor);
    g.add(this.lights);
  }

  // Gentle snowfall over the Christmas map (part of the decor, so it follows the graphics level)
  addSnow() {
    const N = 1400, pos = new Float32Array(N * 3), span = HALF * 2 + 10;
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * span; pos[i * 3 + 1] = Math.random() * 22; pos[i * 3 + 2] = (Math.random() - 0.5) * span; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const flake = canvasTex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }, false);
    const snow = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: flake, transparent: true, depthWrite: false, color: 0xffffff }));
    snow.frustumCulled = false;
    this.snow = snow; this.decor.add(snow);
  }

  update(dt, t) {
    this.sign.rotation.y += dt * 0.8;
    this.sign.position.y = 11.6 + Math.sin(t * 1.5) * 0.25;
    if (this.decor.visible) for (const c of this.decor.children) if (c.userData.spin) c.rotation.z += dt * 0.6;
    if (this.snow && this.decor.visible) {
      const a = this.snow.geometry.attributes.position, p = a.array;
      for (let i = 0; i < p.length; i += 3) {
        p[i + 1] -= dt * (1.1 + (i % 7) * 0.12);
        p[i] += Math.sin(t * 0.7 + i) * dt * 0.25;
        if (p[i + 1] < 0) p[i + 1] += 22;
      }
      a.needsUpdate = true;
    }
  }
}

function pushOut(pos, r, x0, x1, z0, z1) {
  const cx = Math.max(x0, Math.min(x1, pos.x)), cz = Math.max(z0, Math.min(z1, pos.z));
  let dx = pos.x - cx, dz = pos.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    pos.x = cx + dx / d * r; pos.z = cz + dz / d * r;
  } else {
    // centre inside box: push out along shortest axis
    const l = pos.x - x0, rr = x1 - pos.x, f = pos.z - z0, b = z1 - pos.z;
    const m = Math.min(l, rr, f, b);
    if (m === l) pos.x = x0 - r; else if (m === rr) pos.x = x1 + r; else if (m === f) pos.z = z0 - r; else pos.z = z1 + r;
  }
  return true;
}

function rayBoxSpan(o, d, x0, y0, z0, x1, y1, z1) {
  let tmin = -Infinity, tmax = Infinity;
  for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < a || oo > b) return null; continue; }
    let t1 = (a - oo) / dd, t2 = (b - oo) / dd;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return [tmin, tmax];
}

export function rayBox(o, d, x0, y0, z0, x1, y1, z1, maxT = Infinity) {
  let tmin = 0, tmax = maxT;
  if (Math.abs(d.x) < 1e-9) { if (o.x < x0 || o.x > x1) return null; }
  else { let t1 = (x0 - o.x) / d.x, t2 = (x1 - o.x) / d.x; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
  if (Math.abs(d.y) < 1e-9) { if (o.y < y0 || o.y > y1) return null; }
  else { let t1 = (y0 - o.y) / d.y, t2 = (y1 - o.y) / d.y; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
  if (Math.abs(d.z) < 1e-9) { if (o.z < z0 || o.z > z1) return null; }
  else { let t1 = (z0 - o.z) / d.z, t2 = (z1 - o.z) / d.z; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
  return tmin;
}

function shadeHex(hex, f) { return new THREE.Color(hex).multiplyScalar(f).getHex(); }

function scaleUV(g, w, h, d, s) {
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s);
  }
}

function mergeGeos(geos) {
  const parts = geos.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    uv.set(p.attributes.uv.array, o * 2);
    o += p.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function makeFloorTexture() {
  return canvasTex(1024, 1024, (g, W) => {
    const s = W / (HALF * 2); // px per metre
    g.fillStyle = '#3a4152'; g.fillRect(0, 0, W, W);
    // quadrant tints
    const q = [['#5a2e3a', 0, 0], ['#2e3f63', W / 2, 0], ['#2e5a3f', 0, W / 2], ['#5f5427', W / 2, W / 2]];
    for (const [c, x, y] of q) { g.fillStyle = c; g.globalAlpha = 0.55; g.fillRect(x, y, W / 2, W / 2); }
    g.globalAlpha = 1;
    // tiles
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2;
    for (let i = 0; i <= HALF * 2; i += 2) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, W); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(W, i * s); g.stroke(); }
    // centre rings
    g.strokeStyle = 'rgba(255,216,77,0.6)'; g.lineWidth = 6;
    for (const r of [10, 15]) { g.beginPath(); g.arc(W / 2, W / 2, r * s, 0, Math.PI * 2); g.stroke(); }
    // lanes
    g.strokeStyle = 'rgba(53,231,255,0.35)'; g.lineWidth = 5; g.setLineDash([20, 16]);
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, W / 2 - 15 * s); g.moveTo(W / 2, W / 2 + 15 * s); g.lineTo(W / 2, W); g.stroke();
    g.beginPath(); g.moveTo(0, W / 2); g.lineTo(W / 2 - 15 * s, W / 2); g.moveTo(W / 2 + 15 * s, W / 2); g.lineTo(W, W / 2); g.stroke();
    g.setLineDash([]);
    // edge hazard
    g.fillStyle = 'rgba(255,90,31,0.5)';
    for (let i = 0; i < W; i += 24) { g.fillRect(i, 0, 12, 10); g.fillRect(i, W - 10, 12, 10); g.fillRect(0, i, 10, 12); g.fillRect(W - 10, i, 10, 12); }
  }, false);
}

function makeXmasFloorTexture() {
  return canvasTex(1024, 1024, (g, W) => {
    const s = W / (HALF * 2);
    g.fillStyle = '#b8c3cb'; g.fillRect(0, 0, W, W); // packed snow
    const q = [['#8c0f1d', 0, 0], ['#0f5a2e', W / 2, 0], ['#0f5a2e', 0, W / 2], ['#8c0f1d', W / 2, W / 2]];
    for (const [c, x, y] of q) { g.fillStyle = c; g.globalAlpha = 0.68; g.fillRect(x, y, W / 2, W / 2); }
    g.globalAlpha = 1;
    // snow drifts
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * W, Math.random() * W, 6 + Math.random() * 26, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2;
    for (let i = 0; i <= HALF * 2; i += 2) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, W); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(W, i * s); g.stroke(); }
    g.strokeStyle = 'rgba(255,200,61,0.8)'; g.lineWidth = 6;
    for (const r of [10, 15]) { g.beginPath(); g.arc(W / 2, W / 2, r * s, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 5; g.setLineDash([20, 16]);
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, W / 2 - 15 * s); g.moveTo(W / 2, W / 2 + 15 * s); g.lineTo(W / 2, W); g.stroke();
    g.beginPath(); g.moveTo(0, W / 2); g.lineTo(W / 2 - 15 * s, W / 2); g.moveTo(W / 2 + 15 * s, W / 2); g.lineTo(W, W / 2); g.stroke();
    g.setLineDash([]);
    // candy-cane border
    for (let i = 0; i < W; i += 24) { g.fillStyle = (i / 24) % 2 ? '#ffffff' : '#e3172f'; g.fillRect(i, 0, 24, 10); g.fillRect(i, W - 10, 24, 10); g.fillRect(0, i, 10, 24); g.fillRect(W - 10, i, 10, 24); }
  }, false);
}

// Crates become wrapped presents: red paper, gold ribbon
function makePresentTexture() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#c8142a'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 * 16; x < 256; x += 32) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    g.fillStyle = '#ffc83d'; g.fillRect(110, 0, 36, 256); g.fillRect(0, 110, 256, 36);
    g.fillStyle = '#e0a520'; g.fillRect(110, 0, 4, 256); g.fillRect(142, 0, 4, 256); g.fillRect(0, 110, 256, 4); g.fillRect(0, 142, 256, 4);
    g.strokeStyle = '#7a0b18'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 250);
  });
}

function makeCandyRampTexture() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#f2f5f8'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#e3172f';
    for (let i = 0; i < 4; i++) g.fillRect(0, i * 32 + 10, 128, 10);
    g.fillStyle = '#169c45';
    for (let i = 0; i < 4; i++) g.fillRect(0, i * 32 + 22, 128, 3);
  });
}

function makePanelTexture(a, b, line) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    g.fillStyle = b; g.fillRect(8, 8, 112, 112); g.fillRect(136, 136, 112, 112);
    g.strokeStyle = line; g.lineWidth = 6; g.strokeRect(0, 0, 256, 256); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (const [x, y] of [[16, 16], [240, 16], [16, 240], [240, 240], [144, 144], [112, 112]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  });
}

function makeCrateTexture() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#b07a3e'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#9a672f';
    for (let i = 0; i < 8; i++) g.fillRect(0, i * 32 + 2, 256, 3);
    g.strokeStyle = '#6b4520'; g.lineWidth = 22; g.strokeRect(11, 11, 234, 234);
    g.lineWidth = 18; g.beginPath(); g.moveTo(20, 20); g.lineTo(236, 236); g.stroke();
    g.strokeStyle = '#d19a55'; g.lineWidth = 3; g.strokeRect(22, 22, 212, 212);
  });
}

function makeRampTexture() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#545a68'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ffc83d';
    for (let i = 0; i < 4; i++) g.fillRect(0, i * 32 + 12, 128, 6);
  });
}

function makeTextTexture(text, color, w = 512, h = 256) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    let fs = h * 0.7;
    g.font = `900 ${fs}px Impact, "Arial Black", sans-serif`;
    const tw = g.measureText(text).width;
    if (tw > w * 0.9) { fs *= w * 0.9 / tw; g.font = `900 ${fs}px Impact, "Arial Black", sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 24;
    g.fillStyle = color; g.fillText(text, w / 2, h / 2);
    g.shadowBlur = 0; g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.strokeText(text, w / 2, h / 2);
  }, false);
}
