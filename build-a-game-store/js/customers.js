// "Open hours" simulation: purely visual shoppers who walk in through the front
// door, wander between displays (pathfinding around them), stop to look, then
// leave. They never affect earnings.
(function () {
  'use strict';

  const T = THREE;
  const PI = Math.PI;
  const TILE = BGS.TILE;
  const C = BGS.Customers = { enabled: false };
  const G = BGS.Game;

  let people = [];
  let grid = null;          // grid[f][x * d + z]: 0 free, 1 blocked, 2 playground (kids only)
  let dims = { w: 0, d: 0 }, floors = 1;
  let spawnTimer = 0;

  // ---- Appearance --------------------------------------------------------
  const SKIN = ['#ffdbc4', '#f1c27d', '#e0ac69', '#c68642', '#a1665e', '#8d5524', '#5c3a21', '#3b2416'];
  const HAIR = ['#1c1410', '#3b2a1e', '#6a4e35', '#a7744a', '#d8b46a', '#f0e2b6', '#b5502d', '#8a8a8a', '#e8e8e8', '#ff5ca8', '#3fa9ff'];
  const SHIRT = ['#e8434f', '#2f6fe0', '#3ec46d', '#f2c230', '#9b59b6', '#ff8c1a', '#1abc9c', '#ffffff', '#2b2f36', '#ff7bb0', '#7f8c8d', '#8e44ad', '#00bcd4'];
  const PANTS = ['#2b3a5a', '#1c1f26', '#5a6b8a', '#6b4a2f', '#c9b28a', '#3a4a3a', '#7a2e2e', '#e8e8ec', '#4a4a52'];
  const SHOES = ['#ffffff', '#1c1f26', '#e8434f', '#2f6fe0', '#6b4a2f', '#f2c230', '#3ec46d'];
  const HATS = ['#e8434f', '#2f6fe0', '#1c1f26', '#f2c230', '#3ec46d', '#ffffff', '#ff8c1a', '#9b59b6'];

  const mats = {};
  function m(color) {
    return mats[color] || (mats[color] = new T.MeshStandardMaterial({ color: color, roughness: 0.8 }));
  }
  const geos = {};
  function box(w, h, d) { const k = 'b' + w + h + d; return geos[k] || (geos[k] = new T.BoxGeometry(w, h, d)); }
  function sph(r, ws, hs, phiLen, thetaLen) {
    const k = 's' + r + ws + hs + (thetaLen || 0);
    return geos[k] || (geos[k] = new T.SphereGeometry(r, ws, hs, 0, phiLen || PI * 2, 0, thetaLen || PI));
  }
  function cyl(rt, rb, h, s) { const k = 'c' + rt + rb + h; return geos[k] || (geos[k] = new T.CylinderGeometry(rt, rb, h, s || 10)); }
  function cone(r, h) { const k = 'k' + r + h; return geos[k] || (geos[k] = new T.ConeGeometry(r, h, 6)); }

  function part(parent, g, color, x, y, z) {
    const mesh = new T.Mesh(g, m(color));
    mesh.position.set(x || 0, y || 0, z || 0);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // Replace a group's direct child meshes with one vertex-coloured mesh.
  const crowdMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const tmpCol = new T.Color();
  function mergeGroup(group) {
    const meshes = group.children.filter(function (c) { return c.isMesh; });
    if (!meshes.length) return;
    const pos = [], nor = [], col = [];
    meshes.forEach(function (mesh) {
      mesh.updateMatrix();
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      g.applyMatrix4(mesh.matrix);
      const pa = g.attributes.position.array, na = g.attributes.normal.array;
      tmpCol.copy(mesh.material.color);
      for (let i = 0; i < pa.length; i++) { pos.push(pa[i]); nor.push(na[i]); }
      for (let i = 0; i < pa.length / 3; i++) col.push(tmpCol.r, tmpCol.g, tmpCol.b);
      g.dispose();
      group.remove(mesh);
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const merged = new T.Mesh(geo, crowdMat);
    merged.castShadow = true;
    group.add(merged);
  }

  function makePerson() {
    const skin = pick(SKIN), hair = pick(HAIR), shirt = pick(SHIRT), pants = pick(PANTS), shoes = pick(SHOES);
    const shorts = Math.random() < 0.25, shortSleeves = Math.random() < 0.5;
    const root = new T.Group();
    const body = new T.Group();
    root.add(body);

    // Legs swing from the hips; shorts show skin below the knee.
    const legs = [-1, 1].map(function (s) {
      const hip = new T.Group();
      hip.position.set(s * 0.1, 0.84, 0);
      body.add(hip);
      part(hip, box(0.14, shorts ? 0.36 : 0.76, 0.16), pants, 0, shorts ? -0.18 : -0.38, 0);
      if (shorts) part(hip, box(0.11, 0.42, 0.12), skin, 0, -0.57, 0);
      part(hip, box(0.14, 0.09, 0.26), shoes, 0, -0.8, 0.04);
      return hip;
    });
    part(body, box(0.44, 0.58, 0.25), shirt, 0, 1.13, 0);
    part(body, box(0.44, 0.08, 0.26), pants, 0, 0.86, 0);
    const arms = [-1, 1].map(function (s) {
      const sh = new T.Group();
      sh.position.set(s * 0.28, 1.38, 0);
      body.add(sh);
      part(sh, box(0.11, shortSleeves ? 0.22 : 0.5, 0.13), shirt, 0, shortSleeves ? -0.1 : -0.24, 0);
      if (shortSleeves) part(sh, box(0.09, 0.32, 0.1), skin, 0, -0.37, 0);
      part(sh, box(0.09, 0.08, 0.1), skin, 0, -0.55, 0);
      return sh;
    });
    part(body, cyl(0.06, 0.06, 0.08), skin, 0, 1.46, 0);

    // Head and face
    const head = new T.Group();
    head.position.set(0, 1.62, 0);
    body.add(head);
    part(head, sph(0.155, 16, 12), skin);
    [-1, 1].forEach(function (s) {
      part(head, sph(0.022, 8, 6), '#1a1a22', s * 0.055, 0.02, 0.138);
      part(head, box(0.05, 0.012, 0.01), hair, s * 0.055, 0.065, 0.142);
    });
    const smile = Math.random() < 0.6;
    part(head, box(smile ? 0.07 : 0.05, 0.014, 0.01), '#8a2b2b', 0, -0.055, 0.148);
    part(head, sph(0.02, 6, 4), skin, 0, -0.005, 0.155);

    // Hair styles
    const style = Math.floor(Math.random() * 6);
    if (style !== 0) part(head, sph(0.165, 16, 10, PI * 2, PI * 0.55), hair, 0, 0.01, -0.01);
    if (style === 2) part(head, box(0.3, 0.28, 0.08), hair, 0, -0.14, -0.12);                 // long
    if (style === 3) part(head, sph(0.075, 10, 8), hair, 0, 0.12, -0.13);                       // bun
    if (style === 4) for (let i = 0; i < 7; i++) {                                              // spiky
      const c = part(head, cone(0.04, 0.12), hair, Math.cos(i) * 0.08, 0.15, Math.sin(i) * 0.08 - 0.02);
      c.rotation.set(Math.sin(i) * 0.5, 0, -Math.cos(i) * 0.5);
    }
    if (style === 5) for (let i = 0; i < 9; i++) {                                              // curly
      part(head, sph(0.06, 8, 6), hair, Math.cos(i * 0.7) * 0.12, 0.1 + (i % 3) * 0.02, Math.sin(i * 0.7) * 0.12 - 0.03);
    }

    // Hats
    const hatRoll = Math.random();
    const hatCol = pick(HATS);
    if (hatRoll < 0.18) {          // cap
      part(head, sph(0.17, 14, 8, PI * 2, PI * 0.5), hatCol, 0, 0.03, 0);
      part(head, box(0.2, 0.02, 0.14), hatCol, 0, 0.04, 0.18);
    } else if (hatRoll < 0.3) {    // beanie
      part(head, sph(0.172, 14, 8, PI * 2, PI * 0.5), hatCol, 0, 0.02, 0);
      part(head, cyl(0.172, 0.172, 0.05, 16), hatCol, 0, 0.03, 0);
      part(head, sph(0.04, 8, 6), '#ffffff', 0, 0.19, 0);
    } else if (hatRoll < 0.36) {   // sun hat
      part(head, cyl(0.3, 0.3, 0.02, 20), hatCol, 0, 0.06, 0);
      part(head, cyl(0.13, 0.16, 0.12, 16), hatCol, 0, 0.12, 0);
    }

    // Size: mostly adults, sometimes kids.
    const kid = Math.random() < 0.15;
    const s = kid ? 0.62 + Math.random() * 0.1 : 0.9 + Math.random() * 0.16;
    root.scale.setScalar(s);

    // What they carry: 20% push a cart, 30% hold shopping bags, 50% nothing.
    const roll = Math.random();
    const carry = roll < 0.2 && !kid ? 'cart' : roll < 0.5 ? 'bags' : null;
    let cart = null;
    if (carry === 'cart') cart = makeCart(root);
    if (carry === 'bags') {
      const n = Math.random() < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) addBag(arms[i === 0 ? 1 : 0]);
    }

    // Fold each moving part into one mesh so big crowds stay fast to draw.
    [body, head].concat(legs, arms).forEach(mergeGroup);
    if (cart) mergeGroup(cart);
    return { root: root, body: body, legs: legs, arms: arms, head: head, kid: kid, carry: carry };
  }

  const BAGS = ['#c8a26b', '#e8434f', '#2f6fe0', '#ffcc33', '#ffffff', '#3ec46d', '#ff7bb0', '#1c1f26'];
  // A shopping bag hanging from the hand at the end of an arm.
  function addBag(arm) {
    const c = pick(BAGS);
    part(arm, box(0.24, 0.3, 0.12), c, 0, -0.78, 0.02);
    part(arm, box(0.25, 0.04, 0.13), '#ffffff', 0, -0.66, 0.02);
    part(arm, box(0.02, 0.1, 0.02), '#2b2f36', -0.05, -0.6, 0.02);
    part(arm, box(0.02, 0.1, 0.02), '#2b2f36', 0.05, -0.6, 0.02);
  }

  // Shopping cart pushed in front of the shopper.
  function makeCart(root) {
    const cart = new T.Group();
    cart.position.set(0, 0, 0.42);
    root.add(cart);
    const metal = '#c9ced6', plastic = pick(['#e8434f', '#2f6fe0', '#3ec46d', '#ff8c1a']);
    const zf = 0.62, zb = 0.0, yb = 0.48, yt = 0.95, hw = 0.24;
    // Basket frame and bars
    [yb, yt].forEach(function (y) {
      part(cart, box(hw * 2, 0.025, 0.025), metal, 0, y, zb);
      part(cart, box(hw * 2, 0.025, 0.025), metal, 0, y, zf);
      part(cart, box(0.025, 0.025, zf - zb), metal, -hw, y, (zf + zb) / 2);
      part(cart, box(0.025, 0.025, zf - zb), metal, hw, y, (zf + zb) / 2);
    });
    for (let i = 0; i <= 4; i++) {
      const x = -hw + (i / 4) * hw * 2;
      part(cart, box(0.015, yt - yb, 0.015), metal, x, (yb + yt) / 2, zf);
      part(cart, box(0.015, yt - yb, 0.015), metal, x, (yb + yt) / 2, zb);
    }
    for (let i = 1; i < 4; i++) {
      const z = zb + (i / 4) * (zf - zb);
      part(cart, box(0.015, yt - yb, 0.015), metal, -hw, (yb + yt) / 2, z);
      part(cart, box(0.015, yt - yb, 0.015), metal, hw, (yb + yt) / 2, z);
    }
    part(cart, box(hw * 2, 0.02, zf - zb), metal, 0, yb, (zf + zb) / 2);
    // Handle, legs, wheels
    part(cart, box(hw * 2 + 0.06, 0.045, 0.045), plastic, 0, yt + 0.06, zb - 0.06);
    [-hw, hw].forEach(function (x) {
      part(cart, box(0.025, 0.12, 0.025), metal, x, yt + 0.02, zb - 0.04);
      part(cart, box(0.025, yb - 0.08, 0.025), metal, x, yb / 2 + 0.02, zb + 0.05);
      part(cart, box(0.025, yb - 0.08, 0.025), metal, x, yb / 2 + 0.02, zf - 0.05);
      part(cart, box(0.04, 0.08, 0.08), '#1c1f26', x, 0.05, zb + 0.05);
      part(cart, box(0.04, 0.08, 0.08), '#1c1f26', x, 0.05, zf - 0.05);
    });
    // A few things already in the basket
    for (let i = 0; i < 3; i++) {
      if (Math.random() < 0.7) part(cart, box(0.16, 0.12 + Math.random() * 0.12, 0.16), pick(BAGS.concat(SHIRT)), -0.12 + i * 0.12, yb + 0.1, 0.18 + (i % 2) * 0.22);
    }
    return cart;
  }

  // ---- Grid & pathfinding -----------------------------------------------
  function rebuildGrid() {
    dims = G.dims();
    floors = G.floors();
    grid = [];
    for (let f = 0; f < 2; f++) {
      const g = new Uint8Array(dims.w * dims.d);
      if (floors > 1) for (let z = 0; z < 3; z++) g[0 * dims.d + z] = 1;   // stairs
      grid.push(g);
    }
    G.state.placed.forEach(function (p) {
      const def = BGS.itemDef(p.k, p.id);
      if (def.floor) return;     // carpets are walkable
      const fp = BGS.footprint(def, p.r);
      for (let x = p.x; x < p.x + fp.w; x++) for (let z = p.z; z < p.z + fp.d; z++) {
        if (x < dims.w && z < dims.d) grid[p.f][x * dims.d + z] = def.play ? 2 : 1;
      }
    });
  }

  function free(f, x, z, kid) {
    if (x < 0 || z < 0 || x >= dims.w || z >= dims.d) return false;
    const v = grid[f][x * dims.d + z];
    return v === 0 || (kid && v === 2);
  }

  // A* over tiles with 8-way moves (no corner cutting). Returns tiles or null.
  function findPath(f, sx, sz, tx, tz, kid) {
    const W = dims.w, D = dims.d, N = W * D;
    const start = sx * D + sz, goal = tx * D + tz;
    if (start === goal) return [[tx, tz]];
    const gScore = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    gScore[start] = 0;
    const h = function (i) { const dx = Math.abs(((i / D) | 0) - tx), dz = Math.abs((i % D) - tz); return Math.max(dx, dz) + 0.41 * Math.min(dx, dz); };
    // Binary min-heap of [f, node]
    const heap = [[h(start), start]];
    const push = function (item) {
      heap.push(item);
      let i = heap.length - 1;
      while (i > 0) { const pi = (i - 1) >> 1; if (heap[pi][0] <= heap[i][0]) break; const t = heap[pi]; heap[pi] = heap[i]; heap[i] = t; i = pi; }
    };
    const pop = function () {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m;
        }
      }
      return top;
    };
    while (heap.length) {
      const cur = pop()[1];
      if (closed[cur]) continue;
      if (cur === goal) {
        const out = [];
        for (let c = cur; c !== -1; c = came[c]) out.push([(c / D) | 0, c % D]);
        return out.reverse();
      }
      closed[cur] = 1;
      const cx = (cur / D) | 0, cz = cur % D;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (!free(f, nx, nz, kid)) continue;
        if (dx && dz && (!free(f, cx + dx, cz, kid) || !free(f, cx, cz + dz, kid))) continue;
        const n = nx * D + nz;
        if (closed[n]) continue;
        const ng = gScore[cur] + (dx && dz ? 1.41 : 1);
        if (ng < gScore[n]) {
          gScore[n] = ng;
          came[n] = cur;
          push([ng + h(n), n]);
        }
      }
    }
    return null;
  }

  function tileCenter(x, z) { return new T.Vector3((x + 0.5) * TILE, 0, (z + 0.5) * TILE); }
  function toTile(v) { return { x: Math.max(0, Math.min(dims.w - 1, Math.floor(v.x / TILE))), z: Math.max(0, Math.min(dims.d - 1, Math.floor(v.z / TILE))) }; }

  function nearestFree(f, x, z) {
    for (let r = 0; r < Math.max(dims.w, dims.d); r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) === r && free(f, x + dx, z + dz)) return { x: x + dx, z: z + dz };
      }
    }
    return null;
  }

  // A free tile next to a random item on the floor, plus the point to look at.
  function browseTarget(f) {
    const items = G.state.placed.filter(function (p) { return p.f === f && !BGS.itemDef(p.k, p.id).floor; });
    for (let tries = 0; tries < 8 && items.length; tries++) {
      const p = pick(items);
      const fp = BGS.footprint(BGS.itemDef(p.k, p.id), p.r);
      const spots = [];
      for (let x = p.x - 1; x <= p.x + fp.w; x++) for (let z = p.z - 1; z <= p.z + fp.d; z++) {
        const inside = x >= p.x && x < p.x + fp.w && z >= p.z && z < p.z + fp.d;
        const edge = (x === p.x - 1 || x === p.x + fp.w) !== (z === p.z - 1 || z === p.z + fp.d);
        if (!inside && edge && free(f, x, z)) spots.push({ x: x, z: z });
      }
      if (spots.length) {
        const s = pick(spots);
        return { tile: s, look: new T.Vector3((p.x + fp.w / 2) * TILE, 0, (p.z + fp.d / 2) * TILE) };
      }
    }
    // No displays: just wander to a random free tile.
    for (let tries = 0; tries < 20; tries++) {
      const x = Math.floor(Math.random() * dims.w), z = Math.floor(Math.random() * dims.d);
      if (free(f, x, z)) return { tile: { x: x, z: z }, look: null };
    }
    return null;
  }

  // ---- Shoppers ----------------------------------------------------------
  // Crowd size grows with the store: about 10 shoppers at the starting size,
  // up to 200 (arriving in groups of up to 20) at the maximum size.
  const MIN_AREA = 20, MAX_AREA = 55 * 53;
  function sizeFrac() {
    return Math.max(0, Math.min(1, (dims.w * dims.d * floors - MIN_AREA) / (MAX_AREA - MIN_AREA)));
  }
  C.target = function () { return Math.round(10 + 190 * sizeFrac()); };
  function maxGroup() { return Math.round(2 + 18 * sizeFrac()); }

  function randomFreeTile(f) {
    for (let tries = 0; tries < 40; tries++) {
      const x = Math.floor(Math.random() * dims.w), z = Math.floor(Math.random() * dims.d);
      if (free(f, x, z)) return { x: x, z: z };
    }
    return nearestFree(f, Math.floor(dims.w / 2), Math.floor(dims.d / 2));
  }

  // A batch of shoppers, each popping in at their own random free spot.
  function spawnGroup(n) {
    const shadows = C.target() <= 60;
    for (let i = 0; i < n; i++) {
      const tile = randomFreeTile(0);
      if (tile) spawn(0, shadows, tile);
    }
  }

  function spawn(f, shadows, tile) {
    const look = makePerson();
    if (!shadows) look.root.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
    const p = {
      f: f, look: look, root: look.root, path: [], speed: 3.6 + Math.random() * 1.6,
      state: 'enter', wait: 0, visits: 0, maxVisits: (look.kid ? 8 : 6) + Math.floor(Math.random() * 7), kid: look.kid,
      phase: Math.random() * 10, lookAt: null, goal: null,
      size: look.root.scale.x, grow: 0
    };
    // Appear at the spot (scaling up), facing a random way.
    p.root.position.copy(tileCenter(tile.x, tile.z));
    p.root.position.x += (Math.random() - 0.5) * 0.8;
    p.root.position.z += (Math.random() - 0.5) * 0.8;
    p.root.rotation.y = Math.random() * PI * 2;
    p.root.scale.setScalar(0.001);
    p.wait = 0.2 + Math.random() * 0.6;
    p.state = 'look';
    W().crowdRoot(f).add(p.root);
    people.push(p);
  }
  function W() { return BGS.World; }

  function goTo(p, tile) {
    const here = toTile(p.root.position);
    const tiles = findPath(p.f, here.x, here.z, tile.x, tile.z, p.kid);
    if (!tiles) return false;
    p.path = tiles.slice(1).map(function (t) {
      const c = tileCenter(t[0], t[1]);
      c.x += (Math.random() - 0.5) * 0.4; c.z += (Math.random() - 0.5) * 0.4;
      return c;
    });
    p.goal = tile;
    return true;
  }

  function nextAction(p) {
    if (p.visits >= p.maxVisits) {
      // Done shopping: shrink away where they stand.
      p.state = 'leave';
      p.path = [];
      p.grow = 1;
      return;
    }
    if (p.kid && Math.random() < 0.75 && goPlay(p)) return;
    const t = browseTarget(p.f);
    p.state = 'walk';
    p.lookAt = t ? t.look : null;
    if (!t || !goTo(p, t.tile)) { p.state = 'look'; p.wait = 1 + Math.random(); }
  }

  // Kids head into a playground and play at one of its spots.
  const axisY = new T.Vector3(0, 1, 0);
  function goPlay(p) {
    const grounds = G.state.placed.filter(function (q) { return q.f === p.f && BGS.itemDef(q.k, q.id).play; });
    if (!grounds.length) return false;
    const q = pick(grounds);
    const fp = BGS.footprint(BGS.itemDef(q.k, q.id), q.r);
    const s = pick(BGS.Models.PLAY_SPOTS);
    const pt = new T.Vector3(s[0], 0, s[1]).applyAxisAngle(axisY, q.r * PI / 2);
    pt.x += (q.x + fp.w / 2) * TILE; pt.z += (q.z + fp.d / 2) * TILE;
    if (!goTo(p, toTile(pt))) return false;
    p.path.push(pt);
    p.state = 'toPlay';
    p.lookAt = null;
    return true;
  }

  function remove(p) {
    if (p.root.parent) p.root.parent.remove(p.root);
    p.root.traverse(function (o) { if (o.isMesh) o.geometry.dispose(); });
  }

  function animate(p, dt, moving) {
    p.phase += dt * (moving ? p.speed * 3.2 : 0);
    const swing = moving ? Math.sin(p.phase) * 0.7 : 0;
    p.look.legs[0].rotation.x = swing;
    p.look.legs[1].rotation.x = -swing;
    if (p.look.carry === 'cart') {
      // Both hands on the cart handle.
      p.look.arms[0].rotation.x = p.look.arms[1].rotation.x = -1.15;
    } else {
      const armSwing = p.look.carry === 'bags' ? 0.35 : 0.8;
      p.look.arms[0].rotation.x = -swing * armSwing;
      p.look.arms[1].rotation.x = swing * armSwing;
    }
    p.look.body.position.y = moving ? Math.abs(Math.cos(p.phase)) * 0.03 : 0;
  }

  function turnTo(p, dx, dz, dt) {
    const target = Math.atan2(dx, dz);
    let d = target - p.root.rotation.y;
    while (d > PI) d -= PI * 2;
    while (d < -PI) d += PI * 2;
    p.root.rotation.y += d * Math.min(1, dt * 8);
  }

  C.update = function (dt) {
    if (!C.enabled) return;
    if (!grid) rebuildGrid();
    const target = C.target();
    spawnTimer -= dt;
    if (people.length < target && spawnTimer <= 0) {
      spawnGroup(Math.min(target - people.length, 1 + Math.floor(Math.random() * maxGroup())));
      spawnTimer = 0.25 + Math.random() * 0.35;
    }

    for (let i = people.length - 1; i >= 0; i--) {
      const p = people[i];
      if (p.grow < 1 && p.state !== 'leave') {
        p.grow = Math.min(1, p.grow + dt / 0.35);
        p.root.scale.setScalar(p.size * (1 - Math.pow(1 - p.grow, 3)));
      }
      if (p.path.length) {
        const wp = p.path[0];
        const dx = wp.x - p.root.position.x, dz = wp.z - p.root.position.z;
        const dist = Math.hypot(dx, dz);
        const step = p.speed * dt;
        if (dist <= step) { p.root.position.x = wp.x; p.root.position.z = wp.z; p.path.shift(); }
        else { p.root.position.x += dx / dist * step; p.root.position.z += dz / dist * step; }
        if (dist > 0.01) turnTo(p, dx, dz, dt);
        animate(p, dt, true);
        continue;
      }
      animate(p, dt, false);
      if (p.state === 'leave') {
        p.grow -= dt / 0.35;
        if (p.grow <= 0) { remove(p); people.splice(i, 1); continue; }
        p.root.scale.setScalar(p.size * p.grow);
        continue;
      }
      if (p.state === 'toPlay') { p.state = 'play'; p.wait = 4 + Math.random() * 5; p.visits++; }
      if (p.state === 'play') {
        // Jump around with arms up.
        p.phase += dt * 7;
        p.look.body.position.y = Math.abs(Math.sin(p.phase)) * 0.35;
        p.look.arms[0].rotation.x = p.look.arms[1].rotation.x = -2.6 + Math.sin(p.phase * 2) * 0.3;
        p.root.rotation.y += dt * 1.5;
        p.wait -= dt;
        if (p.wait <= 0) { p.look.body.position.y = 0; nextAction(p); }
        continue;
      }
      if (p.state === 'enter' || p.state === 'walk') {
        // Mostly keep walking to the next spot; only now and then stop for a look.
        p.visits++;
        if (p.lookAt && Math.random() < 0.2) { p.state = 'look'; p.wait = 1 + Math.random() * 1.5; }
        else { nextAction(p); continue; }
      }
      if (p.state === 'look') {
        if (p.lookAt) turnTo(p, p.lookAt.x - p.root.position.x, p.lookAt.z - p.root.position.z, dt);
        p.look.head.rotation.y = Math.sin(performance.now() / 900 + p.phase) * 0.25;
        p.wait -= dt;
        if (p.wait <= 0) { p.look.head.rotation.y = 0; nextAction(p); }
      }
    }
  };

  // Store layout changed: rebuild the walk grid and re-route shoppers.
  C.refresh = function () {
    if (!C.enabled) return;
    rebuildGrid();
    const maxX = dims.w * TILE, maxZ = dims.d * TILE;
    people.forEach(function (p) {
      // Anyone now outside the store (e.g. after a reset shrank it) disappears.
      const pos = p.root.position;
      if (pos.x < 0 || pos.z < 0 || pos.x > maxX || pos.z > maxZ) {
        if (p.state !== 'leave') { p.state = 'leave'; p.path = []; p.grow = 1; }
        return;
      }
      if (p.state === 'walk' && p.goal) {
        if (!free(p.f, p.goal.x, p.goal.z) || !goTo(p, p.goal)) { p.path = []; p.state = 'look'; p.wait = 0.2; p.lookAt = null; }
      }
    });
  };

  C.setEnabled = function (on) {
    C.enabled = on;
    if (on) { rebuildGrid(); spawnTimer = 0; }
    else { people.forEach(remove); people = []; }
  };

  C.count = function () { return people.length; };
})();
