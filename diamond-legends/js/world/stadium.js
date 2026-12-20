// The 3D ballpark: field, walls, stands, crowd, lights, scoreboard.
import * as THREE from '../../vendor/three.module.min.js';
import * as T from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const B = 19.4; // 90 ft base path / sqrt(2)

export const FIELD = {
  home: V(0, 0, 0),
  first: V(-B, 0, B),
  second: V(0, 0, 2 * B),
  third: V(B, 0, B),
  mound: V(0, 0, 18.44),
};
// Index 0 = home, 1..3 = bases; base 4 is home again.
export const BASES = [FIELD.home, FIELD.first, FIELD.second, FIELD.third, FIELD.home];
export const WALL_H = 3.2;

// Distance from home to the outfield wall at angle theta (radians from the CF line).
export function fenceDist(theta) {
  return 100 + 22 * Math.cos(2 * Math.max(-Math.PI / 4, Math.min(Math.PI / 4, theta)));
}
export const isFair = (x, z) => z >= Math.abs(x) - 0.01;

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts });
}

function flat(shape, material, y) {
  const g = new THREE.ShapeGeometry(shape, 48);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, material);
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

// Shapes are authored in (x, z) and rotated flat; ShapeGeometry rotateX(+90°) maps shape y -> world z.
function shapeFrom(points) {
  const s = new THREE.Shape();
  points.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z)));
  return s;
}

function circleShape(cx, cz, r) {
  const s = new THREE.Shape();
  s.absarc(cx, cz, r, 0, Math.PI * 2, false);
  return s;
}

function worldUV(geo, scale) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / scale, pos.getZ(i) / scale);
  uv.needsUpdate = true;
}

export function buildStadium(scene, settings) {
  const root = new THREE.Group();
  scene.add(root);
  const quality = settings.quality;
  const updaters = [];

  // ---------- Sky + far skyline ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.MeshBasicMaterial({ map: T.skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  root.add(sky);
  const skyline = new THREE.Mesh(
    new THREE.CylinderGeometry(520, 520, 70, 64, 1, true),
    new THREE.MeshBasicMaterial({ map: T.skylineTexture(), transparent: true, side: THREE.BackSide, fog: false })
  );
  skyline.material.map.repeat.set(4, 1);
  skyline.position.set(0, 30, 40);
  root.add(skyline);

  // ---------- Ground ----------
  const grassTex = T.grassTexture();
  const grassMat = mat('#ffffff', { map: grassTex, roughness: 0.95, side: THREE.DoubleSide });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldUVPlane(ground.geometry, 9);
  root.add(ground);

  const dirtTex = T.dirtTexture();
  const dirtMat = mat('#ffffff', { map: dirtTex, roughness: 1, side: THREE.DoubleSide });

  // Infield dirt: wedge from home bounded by a 29m arc around the mound.
  const arc = [];
  const R = 29;
  const a0 = Math.atan2(27.5 - 18.44, 27.5); // where the arc meets the 3B line
  for (let i = 0; i <= 40; i++) {
    const a = a0 + (Math.PI - 2 * a0) * (i / 40);
    arc.push([Math.cos(a) * R, 18.44 + Math.sin(a) * R]);
  }
  const dirtPts = [[2.2, -1.6], [28.6, 26.8], ...arc, [-28.6, 26.8], [-2.2, -1.6]];
  const dirt = flat(shapeFrom(dirtPts), dirtMat, 0.02);
  worldUV(dirt.geometry, 8);
  root.add(dirt);

  // Infield grass square (inset from base paths).
  const k = 0.86;
  const cz = B;
  const sq = [[0, cz - B * k], [-B * k, cz], [0, cz + B * k], [B * k, cz]];
  const ig = flat(shapeFrom(sq), grassMat, 0.04);
  worldUV(ig.geometry, 9);
  root.add(ig);

  // Dirt circles: home plate area, mound, base cutouts.
  for (const [x, z, r] of [[0, 0, 4.2], [0, 18.44, 2.9], [-B, B, 2.2], [B, B, 2.2], [0, 2 * B, 2.4]]) {
    const c = flat(circleShape(x, z, r), dirtMat, 0.06);
    worldUV(c.geometry, 8);
    root.add(c);
  }
  // Base paths beyond the dirt toward the foul lines are covered by the wedge already.

  // Warning track (ring band inside the wall).
  const trackMat = mat('#ffffff', { map: T.trackTexture(), roughness: 1, side: THREE.DoubleSide });
  const track = new THREE.Shape();
  const N = 64;
  const outer = [], inner = [];
  for (let i = 0; i <= N; i++) {
    const th = -Math.PI / 4 - 0.25 + (Math.PI / 2 + 0.5) * (i / N);
    const r = fenceDist(th);
    outer.push([Math.sin(th) * r, Math.cos(th) * r]);
    inner.push([Math.sin(th) * (r - 5), Math.cos(th) * (r - 5)]);
  }
  outer.forEach(([x, z], i) => (i ? track.lineTo(x, z) : track.moveTo(x, z)));
  inner.reverse().forEach(([x, z]) => track.lineTo(x, z));
  const trackMesh = flat(track, trackMat, 0.03);
  worldUV(trackMesh.geometry, 6);
  root.add(trackMesh);

  // ---------- Chalk ----------
  const chalk = new THREE.MeshBasicMaterial({ color: '#f4f4ee' });
  const line = (x1, z1, x2, z2, w = 0.1) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), chalk);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.atan2(x2 - x1, z2 - z1);
    m.position.set((x1 + x2) / 2, 0.08, (z1 + z2) / 2);
    root.add(m);
  };
  const poleR = fenceDist(Math.PI / 4);
  const pd = poleR / Math.SQRT2;
  line(0.3, 0.3, pd, pd, 0.12);
  line(-0.3, 0.3, -pd, pd, 0.12);
  // Batter's boxes and catcher's box.
  for (const s of [1, -1]) {
    const x0 = s * 0.45, x1 = s * 1.67;
    line(x0, -0.9, x0, 0.9); line(x1, -0.9, x1, 0.9);
    line(x0, -0.9, x1, -0.9); line(x0, 0.9, x1, 0.9);
  }
  line(-0.55, -0.9, -0.55, -3.2); line(0.55, -0.9, 0.55, -3.2); line(-0.55, -3.2, 0.55, -3.2);
  // Coach's boxes (decor).
  // Runner's lane along 1B line.
  line(-B * 0.5 - 0.7, B * 0.5 - 0.7, -B + 0.2, B - 1.6, 0.07);

  // Bases + plate + mound.
  const baseMat = mat('#ffffff', { roughness: 0.5 });
  for (const b of [FIELD.first, FIELD.second, FIELD.third]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.4), baseMat);
    m.position.set(b.x, 0.08, b.z);
    m.rotation.y = Math.PI / 4;
    m.castShadow = true;
    root.add(m);
  }
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeFrom([[-0.22, 0], [0.22, 0], [0.22, -0.22], [0, -0.43], [-0.22, -0.22]]), { depth: 0.03, bevelEnabled: false }), baseMat);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(0, 0.1, 0.22);
  root.add(plate);
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.9, 0.26, 32), dirtMat);
  mound.position.set(0, 0.13, 18.44);
  mound.receiveShadow = true;
  root.add(mound);
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.04, 0.15), baseMat);
  rubber.position.set(0, 0.28, 18.44);
  root.add(rubber);

  // ---------- Boundary (walls + stands) ----------
  // Closed path around the field: outfield wall arc, then foul-territory walls and backstop.
  const path = [];
  const D = 16; // foul territory width
  for (let i = 0; i <= 48; i++) {
    const th = Math.PI / 4 - (Math.PI / 2) * (i / 48);
    const r = fenceDist(th);
    path.push({ x: Math.sin(th) * r, z: Math.cos(th) * r, out: true });
  }
  const off = D / Math.SQRT2;
  // 1B side (negative x): parallel to the foul line, then arc behind home, then the 3B side.
  for (let i = 0; i <= 8; i++) {
    const t = pd - 4 - (pd - 4) * (i / 8);
    path.push({ x: -t - off, z: t - off, out: false });
  }
  for (let i = 1; i < 16; i++) {
    const a = Math.PI * 1.25 + (Math.PI * 0.5) * (i / 16);
    path.push({ x: Math.cos(a) * D, z: Math.sin(a) * D, out: false, back: true });
  }
  for (let i = 0; i <= 8; i++) {
    const t = (pd - 4) * (i / 8);
    path.push({ x: t + off, z: t - off, out: false });
  }
  path.push({ ...path[0] });

  const wallMat = mat('#ffffff', { map: T.wallTexture(), roughness: 0.9 });
  const lowWallMat = mat('#1d4a35');
  const seatsMat = mat('#ffffff', { map: T.seatTexture(), roughness: 0.9 });
  const concrete = mat('#5b6270');

  // Wall ribbon.
  {
    const pos = [], uv = [], idx = [];
    let u = 0;
    path.forEach((p, i) => {
      const h = p.out ? WALL_H : 1.4;
      if (i) u += Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) / 8;
      pos.push(p.x, 0, p.z, p.x, h, p.z);
      uv.push(u, 0, u, 1);
      if (i) {
        const a = (i - 1) * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const wall = new THREE.Mesh(g, wallMat);
    wall.material.side = THREE.DoubleSide;
    wall.receiveShadow = true;
    root.add(wall);
  }

  // Backstop netting behind home.
  {
    const netMat = new THREE.MeshBasicMaterial({ color: '#cfd6e0', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
    const pts = path.filter((p) => p.back);
    const pos = [], idx = [];
    pts.forEach((p, i) => {
      pos.push(p.x, 1.4, p.z, p.x, 9, p.z);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    root.add(new THREE.Mesh(g, netMat));
  }

  // Stands: sloped seating bowl extruded outward from the wall.
  const crowdSpots = [];
  {
    const pos = [], uv = [], idx = [];
    const outward = (i) => {
      const p = path[i];
      // Outward = away from field centroid.
      const cx = 0, czc = 40;
      const v = new THREE.Vector2(p.x - cx, p.z - czc).normalize();
      return v;
    };
    path.forEach((p, i) => {
      const n = outward(i);
      const depth = p.out ? 18 : 34;
      const rise = p.out ? 11 : 22;
      const base = p.out ? WALL_H : 1.4;
      const ix = p.x + n.x * 1.2, iz = p.z + n.y * 1.2;
      const ox = p.x + n.x * depth, oz = p.z + n.y * depth;
      pos.push(ix, base, iz, ox, base + rise, oz);
      uv.push(i / 4, 0, i / 4, 1);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      // Crowd seat positions along the slope.
      const rows = p.out ? 7 : 14;
      for (let r = 0; r < rows; r++) {
        const t = (r + 0.5) / rows;
        crowdSpots.push({ x: ix + (ox - ix) * t, y: base + rise * t, z: iz + (oz - iz) * t, nx: n.x, nz: n.y, out: p.out, i });
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    seatsMat.map.repeat.set(1, 6);
    const stands = new THREE.Mesh(g, seatsMat);
    stands.material.side = THREE.DoubleSide;
    stands.receiveShadow = true;
    root.add(stands);

    // Back wall / facade of the stands.
    const fpos = [], fidx = [];
    path.forEach((p, i) => {
      const n = outward(i);
      const depth = p.out ? 18 : 34;
      const top = (p.out ? WALL_H + 11 : 1.4 + 22) + (p.out ? 2 : 6);
      const ox = p.x + n.x * depth, oz = p.z + n.y * depth;
      fpos.push(ox, 0, oz, ox, top, oz);
      if (i) { const a = (i - 1) * 2; fidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
    fg.setIndex(fidx);
    fg.computeVertexNormals();
    const facade = new THREE.Mesh(fg, concrete);
    facade.material.side = THREE.DoubleSide;
    root.add(facade);
  }

  // ---------- Crowd (instanced; bobbing done in the vertex shader) ----------
  const crowdUniforms = { uTime: { value: 0 }, uExcite: { value: 0.15 } };
  const density = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1;
  const spots = crowdSpots.filter(() => Math.random() < density * 0.92);
  const per = 3; // fans per spot along the row
  const count = spots.length * per;
  const bodyGeo = new THREE.BoxGeometry(0.5, 0.75, 0.35);
  bodyGeo.translate(0, 0.38, 0);
  const headGeo = new THREE.SphereGeometry(0.16, 8, 6);
  headGeo.translate(0, 0.92, 0);
  const crowdMat = (base) => {
    const m = new THREE.MeshLambertMaterial({ color: base });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = crowdUniforms.uTime;
      sh.uniforms.uExcite = crowdUniforms.uExcite;
      sh.vertexShader = 'uniform float uTime; uniform float uExcite;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float ph = float(gl_InstanceID) * 1.731;
         float jump = max(0.0, sin(uTime * (6.0 + mod(ph, 3.0)) + ph)) * uExcite;
         transformed.y += jump * 0.45;`
      );
    };
    return m;
  };
  const bodies = new THREE.InstancedMesh(bodyGeo, crowdMat('#ffffff'), count);
  const heads = new THREE.InstancedMesh(headGeo, crowdMat('#ffffff'), count);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const shirtPalette = ['#e8e8e8', '#20242c', '#2c5aa0', '#b8282e', '#f2c230', '#3d8f4a', '#7a4fa0', '#e0782a'];
  const skins = ['#f1c9a5', '#e0ac7e', '#c68b5e', '#a8693f', '#8d5524', '#6b3e1f'];
  const teamShirtIdx = [];
  let n = 0;
  for (const s of spots) {
    const along = new THREE.Vector2(-s.nz, s.nx);
    for (let j = 0; j < per; j++) {
      const o = (j - 1) * 1.1 + (Math.random() - 0.5) * 0.3;
      dummy.position.set(s.x + along.x * o, s.y, s.z + along.y * o);
      dummy.rotation.set(0, Math.atan2(-s.nx, -s.nz), 0);
      const sc = 0.9 + Math.random() * 0.25;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      bodies.setMatrixAt(n, dummy.matrix);
      heads.setMatrixAt(n, dummy.matrix);
      const teamFan = Math.random() < 0.45;
      if (teamFan) teamShirtIdx.push(n);
      bodies.setColorAt(n, col.set(shirtPalette[Math.floor(Math.random() * shirtPalette.length)]));
      heads.setColorAt(n, col.set(skins[Math.floor(Math.random() * skins.length)]));
      n++;
    }
  }
  bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  root.add(bodies, heads);

  // ---------- Dugouts ----------
  const dugouts = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    const t0 = 9, t1 = 23;
    const mid = (t0 + t1) / 2;
    const cx = s * (mid + off) + s * 1.2 * 0.7, czz = mid - off - 1.2 * 0.7;
    g.position.set(cx, 0, czz);
    g.rotation.y = s > 0 ? -Math.PI / 4 + Math.PI : Math.PI / 4 + Math.PI;
    const len = t1 - t0;
    const pit = new THREE.Mesh(new THREE.BoxGeometry(len, 2.6, 3.4), mat('#1a1e26'));
    pit.position.set(0, 0.6, -1.7);
    g.add(pit);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 0.3, 3.8), mat('#2b3240'));
    roof.position.set(0, 2.0, -1.6);
    g.add(roof);
    const front = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.2), mat('#c9ced6'));
    front.position.set(0, 1.0, 0.05);
    g.add(front);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(len - 1, 0.4, 0.6), mat('#6a4a2a'));
    bench.position.set(0, 0.2, -2.6);
    g.add(bench);
    root.add(g);
    dugouts.push({ group: g, roof });
  }

  // ---------- Foul poles ----------
  const poleMat = mat('#ffd400', { emissive: '#665500', roughness: 0.4 });
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 24, 8), poleMat);
    p.position.set(s * pd, 12, pd);
    root.add(p);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 18), new THREE.MeshBasicMaterial({ color: '#ffd400', transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    screen.position.set(s * pd + s * 0.5, 14, pd - 0.5);
    screen.rotation.y = s * Math.PI / 4;
    root.add(screen);
  }

  // Distance markers on the wall.
  for (const [th, label] of [[Math.PI / 4 - 0.03, '328'], [Math.PI / 8, '375'], [0, '400'], [-Math.PI / 8, '375'], [-Math.PI / 4 + 0.03, '328']]) {
    const r = fenceDist(th) - 0.06;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshBasicMaterial({ map: T.textTexture(label, { w: 256, h: 96, font: 'bold 80px Impact, Arial Black' }), transparent: true }));
    m.position.set(Math.sin(th) * r, 1.8, Math.cos(th) * r);
    m.lookAt(0, 1.8, 0);
    root.add(m);
  }

  // ---------- Scoreboard ----------
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 1024;
  sbCanvas.height = 512;
  const sbTex = new THREE.CanvasTexture(sbCanvas);
  sbTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Group();
  board.position.set(0, 0, 146);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(42, 22, 2), mat('#1b1f27'));
  frame.position.y = 30;
  board.add(frame);
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ map: sbTex, toneMapped: false }));
  screenMesh.position.set(0, 30, -1.05);
  screenMesh.rotation.y = Math.PI;
  board.add(screenMesh);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(2, 20, 2), concrete);
    leg.position.set(s * 14, 10, 0);
    board.add(leg);
  }
  const crown = new THREE.Mesh(new THREE.BoxGeometry(30, 4, 2), mat('#b8282e'));
  crown.position.set(0, 43, 0);
  board.add(crown);
  root.add(board);
  let crownLabel = null;
  const setBoardName = (name) => {
    if (crownLabel) board.remove(crownLabel);
    crownLabel = new THREE.Mesh(new THREE.PlaneGeometry(29, 3.6), new THREE.MeshBasicMaterial({ map: T.textTexture(name.toUpperCase(), { w: 1024, h: 128, font: 'bold 84px Impact, Arial Black' }), transparent: true, toneMapped: false }));
    crownLabel.position.set(0, 43, -1.05);
    crownLabel.rotation.y = Math.PI;
    board.add(crownLabel);
  };

  // ---------- Light towers ----------
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fffbe6', toneMapped: false });
  const glowTex = T.glowTexture('#fff8dc');
  const towerSpots = [[-62, -8], [62, -8], [-108, 70], [108, 70], [-58, 140], [58, 140]];
  for (const [x, z] of towerSpots) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1, 52, 8), concrete);
    pole.position.y = 26;
    g.add(pole);
    const bank = new THREE.Group();
    bank.position.y = 54;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 0.8), mat('#2b2f38'));
    bank.add(panel);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.75, 12), lampMat);
      l.position.set(-5 + c * 2, -2 + r * 2, 0.45);
      bank.add(l);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff4d0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
    glow.scale.set(34, 22, 1);
    glow.position.z = 1.5;
    bank.add(glow);
    g.add(bank);
    bank.lookAt(0, 0, 40);
    root.add(g);
  }

  // ---------- Lighting ----------
  const hemi = new THREE.HemisphereLight('#b9c8ff', '#2d4a22', 0.85);
  root.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3dd', 2.4);
  sun.position.set(-30, 70, -20);
  sun.target.position.set(0, 0, 30);
  root.add(sun, sun.target);
  sun.castShadow = settings.shadows && quality !== 'low';
  if (sun.castShadow) {
    const size = quality === 'high' ? 2048 : 1024;
    sun.shadow.mapSize.set(size, size);
    const sc = sun.shadow.camera;
    sc.left = -70; sc.right = 70; sc.top = 80; sc.bottom = -50;
    sc.near = 10; sc.far = 200;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
  }
  const fill = new THREE.DirectionalLight('#9fb4ff', 0.6);
  fill.position.set(50, 40, 120);
  root.add(fill);

  scene.fog = new THREE.Fog('#1d2440', 260, 700);

  // Shadow follow: keep the shadow frustum near the action.
  function focusShadow(x, z) {
    if (!sun.castShadow) return;
    sun.target.position.set(x, 0, z);
    sun.position.set(x - 30, 70, z - 50);
  }

  function setTeams(home, away) {
    const c1 = new THREE.Color(home.primary), c2 = new THREE.Color(home.secondary), c3 = new THREE.Color(away.primary);
    teamShirtIdx.forEach((i, j) => bodies.setColorAt(i, j % 7 === 0 ? c3 : j % 3 === 0 ? c2 : c1));
    bodies.instanceColor.needsUpdate = true;
    crown.material.color.set(home.primary);
    // Each home park gets its own wall padding and seat tint.
    wallMat.color.set('#ffffff').lerp(new THREE.Color(home.primary), 0.45);
    seatsMat.color.set('#ffffff').lerp(new THREE.Color(home.secondary), 0.25);
    dugouts.forEach((d, i) => d.roof.material.color.set(i === 0 ? home.primary : away.primary));
    setBoardName(home.stadium || 'Diamond Park');
  }

  let excite = 0.12, exciteTarget = 0.12;
  function cheer(level = 1, dur = 3) {
    exciteTarget = Math.max(exciteTarget, level);
    clearTimeout(cheer._t);
    cheer._t = setTimeout(() => (exciteTarget = 0.12), dur * 1000);
  }

  function update(dt, time) {
    excite += (exciteTarget - excite) * Math.min(1, dt * 3);
    crowdUniforms.uTime.value = time;
    crowdUniforms.uExcite.value = excite;
    for (const u of updaters) u(dt, time);
  }

  // Practice: empty stands.
  function setCrowdVisible(v) { bodies.visible = heads.visible = v; }

  return { root, update, setTeams, cheer, setCrowdVisible, focusShadow, scoreboard: { canvas: sbCanvas, texture: sbTex } };
}

function worldUVPlane(geo, scale) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / scale, pos.getY(i) / scale);
  uv.needsUpdate = true;
}
