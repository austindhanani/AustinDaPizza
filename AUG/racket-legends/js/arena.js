// Stadium: court surface + lines, net, stands with an animated instanced crowd, banners, lights.
import * as THREE from '../vendor/three.module.min.js';
import { HALF_L, SERVICE_Z, NET_POST_OUT, netHeightAt } from './physics.js';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function bannerTexture() {
  return canvasTex(1024, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, '#ff1f6b'); grd.addColorStop(0.5, '#7b2ff7'); grd.addColorStop(1, '#00c6ff');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.font = 'italic 900 64px Arial Black, Arial, sans-serif';
    g.textBaseline = 'middle';
    const words = ['RACKET LEGENDS', '★', 'ACE!', '★'];
    let x = 20;
    for (let i = 0; x < w; i++) {
      const word = words[i % words.length];
      g.fillStyle = i % 4 === 0 ? '#fff' : '#ffe94d';
      g.fillText(word, x, h / 2 + 4);
      x += g.measureText(word).width + 36;
    }
  });
}

function netTexture() {
  const t = canvasTex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(20,20,20,0.9)';
    g.lineWidth = 3;
    g.strokeRect(0, 0, 64, 64);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function skyTexture() {
  return canvasTex(8, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#2b5bd7');
    grd.addColorStop(0.45, '#6fb6ff');
    grd.addColorStop(0.6, '#ffd6a5');
    grd.addColorStop(1, '#ff9a8b');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
}

export function buildArena(halfW, quality = 'high', shadows = true) {
  const group = new THREE.Group();
  const outW = halfW + 6, outL = HALF_L + 7;

  // Sky dome.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(160, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }),
  );
  group.add(sky);

  // Lights.
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x3a5a40, 1.1);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
  sun.position.set(-12, 30, 14);
  sun.target.position.set(0, 0, 0);
  group.add(sun, sun.target);
  if (shadows && quality !== 'low') {
    sun.castShadow = true;
    const s = quality === 'high' ? 2048 : 1024;
    sun.shadow.mapSize.set(s, s);
    const cam = sun.shadow.camera;
    cam.left = -outW - 4; cam.right = outW + 4; cam.top = outL + 4; cam.bottom = -outL - 4;
    cam.near = 1; cam.far = 80;
    sun.shadow.bias = -0.0005;
    cam.updateProjectionMatrix();
  }

  // Ground & court.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(outW * 2 + 40, outL * 2 + 40),
    new THREE.MeshStandardMaterial({ color: 0x1f5e45, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  group.add(ground);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(outW * 2, outL * 2),
    new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.85 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.01;
  apron.receiveShadow = true;
  group.add(apron);

  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, HALF_L * 2),
    new THREE.MeshStandardMaterial({ color: 0x1e63c4, roughness: 0.8 }),
  );
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  group.add(court);

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0x222222 });
  const line = (x, z, w, l) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lineMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.004, z);
    m.receiveShadow = true;
    group.add(m);
  };
  const lw = 0.06;
  line(0, HALF_L, halfW * 2 + lw, 0.1);
  line(0, -HALF_L, halfW * 2 + lw, 0.1);
  line(halfW, 0, lw, HALF_L * 2);
  line(-halfW, 0, lw, HALF_L * 2);
  line(0, SERVICE_Z, halfW * 2, lw);
  line(0, -SERVICE_Z, halfW * 2, lw);
  line(0, 0, lw, SERVICE_Z * 2);
  line(0, HALF_L - 0.15, lw, 0.3);
  line(0, -HALF_L + 0.15, lw, 0.3);

  // Net.
  const netSpan = halfW + NET_POST_OUT;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x263238, metalness: 0.6, roughness: 0.4 });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.12, 10), postMat);
    post.position.set(s * netSpan, 0.56, 0);
    post.castShadow = true;
    group.add(post);
  }
  const segs = 24;
  const netGeo = new THREE.PlaneGeometry(netSpan * 2, 1, segs, 1);
  const pos = netGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const top = pos.getY(i) > 0;
    pos.setY(i, top ? netHeightAt(x, halfW) : 0.02);
  }
  netGeo.computeVertexNormals();
  const nt = netTexture();
  nt.repeat.set(netSpan * 2 / 0.08, 1 / 0.08);
  const net = new THREE.Mesh(netGeo, new THREE.MeshStandardMaterial({
    map: nt, transparent: true, side: THREE.DoubleSide, alphaTest: 0.2, color: 0xffffff,
  }));
  net.castShadow = true;
  group.add(net);
  const tapePts = [];
  for (let i = 0; i <= segs; i++) {
    const x = -netSpan + (i / segs) * netSpan * 2;
    tapePts.push(new THREE.Vector3(x, netHeightAt(x, halfW), 0));
  }
  const tape = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tapePts), 48, 0.03, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
  );
  tape.castShadow = true;
  group.add(tape);

  // Umpire chair.
  const chair = new THREE.Group();
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.6 });
  const legGeo = new THREE.BoxGeometry(0.08, 1.8, 0.08);
  for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
    const l = new THREE.Mesh(legGeo, postMat); l.position.set(x, 0.9, z); chair.add(l);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.8), chairMat); seat.position.y = 1.85; chair.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.8), chairMat); back.position.set(0.4, 2.2, 0); chair.add(back);
  chair.position.set(netSpan + 1.2, 0, 0);
  chair.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(chair);

  // Advertising boards around the court.
  const bt = bannerTexture();
  bt.wrapS = THREE.RepeatWrapping;
  const boardMat = (len) => {
    const t = bt.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(len / 12, 1);
    return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.6 });
  };
  const board = (len, x, z, ry) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.12), boardMat(len));
    b.position.set(x, 0.45, z); b.rotation.y = ry;
    b.castShadow = true; b.receiveShadow = true;
    group.add(b);
  };
  board(outW * 2, 0, -outL, 0);
  board(outW * 2, 0, outL, Math.PI);
  board(outL * 2, -outW, 0, Math.PI / 2);
  board(outL * 2, outW, 0, -Math.PI / 2);

  // Stands + crowd.
  const standMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.9 });
  const rows = quality === 'low' ? 4 : 7;
  const crowdSpots = [];
  const addStand = (len, cx, cz, nx, nz) => {
    for (let r = 0; r < rows; r++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(nx ? 1.2 : len, 0.5 + r * 0.55, nz ? 1.2 : len), standMat);
      const off = 1.4 + r * 1.2;
      step.position.set(cx + nx * off, (0.5 + r * 0.55) / 2, cz + nz * off);
      step.receiveShadow = true;
      group.add(step);
      const density = quality === 'high' ? 1.4 : quality === 'medium' ? 1.0 : 0.6;
      const n = Math.floor(len / 0.55 * density * 0.75);
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.12) continue;
        const along = -len / 2 + 0.3 + (i / n) * (len - 0.6) + (Math.random() - 0.5) * 0.15;
        crowdSpots.push({
          x: cx + nx * off + (nx ? (Math.random() - 0.5) * 0.3 : along),
          y: 0.5 + r * 0.55,
          z: cz + nz * off + (nz ? (Math.random() - 0.5) * 0.3 : along),
          ry: Math.atan2(-nx, -nz),
        });
      }
    }
  };
  addStand(outW * 2 + 2, 0, -outL, 0, -1);
  addStand(outW * 2 + 2, 0, outL, 0, 1);
  addStand(outL * 2 + 2, -outW, 0, -1, 0);
  addStand(outL * 2 + 2, outW, 0, 1, 0);

  const fanGeo = new THREE.CapsuleGeometry(0.17, 0.35, 3, 6);
  const fanMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const crowd = new THREE.InstancedMesh(fanGeo, fanMat, crowdSpots.length);
  const palette = [0xff1744, 0x2979ff, 0xffea00, 0x00e676, 0xff9100, 0xd500f9, 0xffffff, 0x00e5ff, 0xf06292, 0x8d6e63];
  const col = new THREE.Color();
  const phases = new Float32Array(crowdSpots.length);
  crowdSpots.forEach((s, i) => {
    col.setHex(palette[(Math.random() * palette.length) | 0]);
    crowd.setColorAt(i, col);
    phases[i] = Math.random() * Math.PI * 2;
  });
  group.add(crowd);

  // Light towers.
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8e1, emissiveIntensity: 1.2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 18, 8), postMat);
    const x = sx * (outW + 11), z = sz * (outL + 11);
    pole.position.set(x, 9, z);
    group.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 0.4), lampMat);
    lamp.position.set(x, 18, z);
    lamp.lookAt(0, 0, 0);
    group.add(lamp);
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  let excitement = 0.2, time = 0;
  function update(dt) {
    time += dt;
    excitement = Math.max(0.12, excitement - dt * 0.35);
    for (let i = 0; i < crowdSpots.length; i++) {
      const s = crowdSpots[i];
      const hop = Math.max(0, Math.sin(time * (6 + excitement * 6) + phases[i])) * (0.04 + excitement * 0.45);
      v.set(s.x, s.y + 0.35 + hop, s.z);
      e.set(0, s.ry, Math.sin(time * 3 + phases[i]) * 0.08 * excitement);
      q.setFromEuler(e);
      m4.compose(v, q, sc);
      crowd.setMatrixAt(i, m4);
    }
    crowd.instanceMatrix.needsUpdate = true;
  }
  update(0);

  return {
    group,
    update,
    cheer(amount = 1) { excitement = Math.min(1.2, excitement + amount); },
    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        }
      });
    },
  };
}
