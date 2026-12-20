// Procedural low-poly athletes and rackets, with skins, accessories, and pose animation.
import * as THREE from '../vendor/three.module.min.js';

const geoCache = {};
function geo(key, make) { return geoCache[key] || (geoCache[key] = make()); }

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: opts.rough ?? 0.6, metalness: opts.metal ?? 0.05,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
  });
}

function mesh(g, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
}

let stringTex = null;
function stringTexture() {
  if (stringTex) return stringTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 1.2;
  for (let i = 4; i < 64; i += 6) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke();
  }
  stringTex = new THREE.CanvasTexture(c);
  return stringTex;
}

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

export function buildRacket(def) {
  const g = new THREE.Group();
  const glow = def.glow && def.glow !== 0x000000;
  const frameMat = mat(def.frame, { metal: 0.4, rough: 0.35, emissive: glow ? def.glow : 0x000000, ei: glow ? 0.45 : 0 });
  const accentMat = mat(def.accent, { metal: 0.3, rough: 0.4 });
  g.add(mesh(geo('handle', () => new THREE.CylinderGeometry(0.022, 0.025, 0.24, 8)), mat(def.grip), 0, 0.1, 0));
  const throat = mesh(geo('throat', () => new THREE.CylinderGeometry(0.014, 0.02, 0.14, 6)), frameMat, 0, 0.28, 0);
  g.add(throat);
  const head = mesh(geo('rhead', () => new THREE.TorusGeometry(0.12, 0.017, 8, 28)), frameMat, 0, 0.5, 0);
  head.scale.set(1, 1.3, 1);
  g.add(head);
  const inner = mesh(geo('rinner', () => new THREE.TorusGeometry(0.104, 0.006, 6, 28)), accentMat, 0, 0.5, 0);
  inner.scale.set(1, 1.3, 1);
  g.add(inner);
  const strings = new THREE.Mesh(
    geo('rstr', () => new THREE.CircleGeometry(0.105, 24)),
    new THREE.MeshBasicMaterial({ map: stringTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  );
  strings.position.y = 0.5;
  strings.scale.set(1, 1.3, 1);
  g.add(strings);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: def.move.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.position.y = 0.45;
  halo.scale.setScalar(0.9);
  halo.visible = false;
  g.add(halo);
  return { group: g, halo };
}

export class Character {
  constructor(skin, racketDef, opts = {}) {
    this.skin = skin;
    this.root = new THREE.Group();
    this.inner = new THREE.Group();
    this.root.add(this.inner);
    this.phase = Math.random() * 6;
    this.time = 0;
    const shirt = opts.shirt ?? skin.shirt;
    const em = skin.emissive ?? 0x000000;
    const ei = skin.emissive ? 0.35 : 0;
    const skinM = mat(skin.skin, { emissive: em, ei });
    const shirtM = mat(shirt, { emissive: em, ei: ei * 0.6 });
    const shortsM = mat(skin.shorts);
    const shoeM = mat(skin.shoes);
    const hairM = mat(skin.hair);
    const I = this.inner;

    const torso = mesh(geo('torso', () => new THREE.CapsuleGeometry(0.2, 0.34, 4, 12)), shirtM, 0, 1.22, 0);
    torso.scale.z = 0.72;
    I.add(torso);
    this.torso = torso;
    // Waistband only; each shorts leg is attached to its thigh below so it moves with the leg.
    I.add(mesh(geo('waist', () => new THREE.CylinderGeometry(0.195, 0.19, 0.14, 12)), shortsM, 0, 0.94, 0));
    I.add(mesh(geo('neck', () => new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8)), skinM, 0, 1.52, 0));

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 1.68;
    I.add(this.headGroup);
    const H = this.headGroup;
    if (skin.acc !== 'robot') {
      H.add(mesh(geo('head', () => new THREE.SphereGeometry(0.17, 18, 14)), skinM));
      const hair = mesh(geo('hair', () => new THREE.SphereGeometry(0.178, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.1)), hairM, 0, 0.02, -0.01);
      H.add(hair);
      const eyeM = mat(skin.acc === 'lava' ? 0xffab00 : 0x1a1a1a, { emissive: skin.acc === 'lava' ? 0xff6d00 : 0, ei: 1 });
      for (const sx of [-1, 1]) H.add(mesh(geo('eye', () => new THREE.SphereGeometry(0.024, 8, 6)), eyeM, sx * 0.06, 0.02, 0.155));
    }

    // Legs.
    this.legs = [];
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.1, 0.84, 0);
      pivot.add(mesh(geo('leg', () => new THREE.CapsuleGeometry(0.075, 0.46, 4, 8)), skinM, 0, -0.32, 0));
      pivot.add(mesh(geo('shortsLeg', () => new THREE.CylinderGeometry(0.1, 0.092, 0.26, 10)), shortsM, sx * 0.005, -0.1, 0));
      pivot.add(mesh(geo('sock', () => new THREE.CylinderGeometry(0.068, 0.064, 0.12, 8)), mat(0xffffff), 0, -0.68, 0));
      pivot.add(mesh(geo('shoe', () => new THREE.BoxGeometry(0.13, 0.09, 0.26)), shoeM, 0, -0.78, 0.04));
      I.add(pivot);
      this.legs.push(pivot);
    }

    // Arms: shoulder (yaw) -> pitch -> arm. Right arm is on local -x (character faces +z).
    const makeArm = (sx) => {
      const yaw = new THREE.Group();
      yaw.position.set(sx * 0.28, 1.42, 0);
      const pitch = new THREE.Group();
      yaw.add(pitch);
      pitch.add(mesh(geo('sleeve', () => new THREE.CapsuleGeometry(0.075, 0.1, 4, 8)), shirtM, 0, -0.06, 0));
      pitch.add(mesh(geo('arm', () => new THREE.CapsuleGeometry(0.06, 0.34, 4, 8)), skinM, 0, -0.24, 0));
      const hand = new THREE.Group();
      hand.position.y = -0.46;
      hand.add(mesh(geo('hand', () => new THREE.SphereGeometry(0.065, 8, 6)), skinM));
      pitch.add(hand);
      I.add(yaw);
      return { yaw, pitch, hand };
    };
    this.armR = makeArm(-1);
    this.armL = makeArm(1);

    this.racketHolder = new THREE.Group();
    this.racketHolder.rotation.set(Math.PI - 0.5, Math.PI / 2, 0);
    this.armR.hand.add(this.racketHolder);
    this.setRacket(racketDef);

    this._addAccessory(skin, shirtM);
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  setRacket(def) {
    if (this.racket) this.racketHolder.remove(this.racket.group);
    this.racket = buildRacket(def);
    this.racketDef = def;
    this.racketHolder.add(this.racket.group);
  }

  _addAccessory(skin, shirtM) {
    const H = this.headGroup, I = this.inner;
    const accM = mat(skin.accColor, { metal: 0.2 });
    switch (skin.acc) {
      case 'headband': {
        const band = mesh(geo('band', () => new THREE.TorusGeometry(0.172, 0.028, 8, 24)), accM, 0, 0.06, 0);
        band.rotation.x = Math.PI / 2;
        H.add(band);
        break;
      }
      case 'ninja': {
        const mask = mesh(geo('mask', () => new THREE.CylinderGeometry(0.176, 0.176, 0.1, 16, 1, true)), mat(0x111111), 0, -0.06, 0);
        mask.material.side = THREE.DoubleSide;
        H.add(mask);
        const band = mesh(geo('band', () => new THREE.TorusGeometry(0.172, 0.028, 8, 24)), accM, 0, 0.07, 0);
        band.rotation.x = Math.PI / 2;
        H.add(band);
        for (const s of [-1, 1]) {
          const tail = mesh(geo('tail', () => new THREE.BoxGeometry(0.04, 0.2, 0.02)), accM, s * 0.04, -0.02, -0.2);
          tail.rotation.z = s * 0.3; tail.rotation.x = 0.4;
          H.add(tail);
        }
        break;
      }
      case 'pirate': {
        const black = mat(0x1a1a1a);
        const brim = mesh(geo('brim', () => new THREE.CylinderGeometry(0.26, 0.26, 0.03, 20)), black, 0, 0.13, 0);
        brim.scale.z = 0.7;
        H.add(brim);
        H.add(mesh(geo('crown', () => new THREE.CylinderGeometry(0.13, 0.16, 0.14, 16)), black, 0, 0.2, 0));
        H.add(mesh(geo('skull', () => new THREE.SphereGeometry(0.03, 8, 6)), mat(0xffffff), 0, 0.2, 0.14));
        H.add(mesh(geo('patch', () => new THREE.BoxGeometry(0.07, 0.06, 0.03)), black, 0.06, 0.02, 0.16));
        // Striped shirt.
        for (let i = 0; i < 3; i++) {
          const s = mesh(geo('stripe', () => new THREE.TorusGeometry(0.19, 0.018, 6, 20)), mat(0xd32f2f), 0, 1.08 + i * 0.13, 0);
          s.rotation.x = Math.PI / 2; s.scale.y = 0.75;
          I.add(s);
        }
        break;
      }
      case 'robot': {
        const metal = mat(skin.skin, { metal: 0.8, rough: 0.3 });
        H.add(mesh(geo('rhead2', () => new THREE.BoxGeometry(0.32, 0.3, 0.3)), metal));
        H.add(mesh(geo('visor', () => new THREE.BoxGeometry(0.26, 0.07, 0.02)), mat(0x00e5ff, { emissive: 0x00e5ff, ei: 1.2 }), 0, 0.03, 0.155));
        H.add(mesh(geo('ant', () => new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6)), metal, 0, 0.23, 0));
        H.add(mesh(geo('antTip', () => new THREE.SphereGeometry(0.035, 8, 6)), mat(0xff1744, { emissive: 0xff1744, ei: 1 }), 0, 0.32, 0));
        I.add(mesh(geo('chest', () => new THREE.BoxGeometry(0.16, 0.1, 0.02)), mat(0x00e5ff, { emissive: 0x00e5ff, ei: 0.8 }), 0, 1.3, 0.15));
        break;
      }
      case 'astronaut': {
        const glass = mesh(geo('helm', () => new THREE.SphereGeometry(0.25, 20, 16)),
          mat(0x9fd8ff, { transparent: true, opacity: 0.32, metal: 0.6, rough: 0.05 }), 0, 0.01, 0);
        glass.castShadow = false;
        H.add(glass);
        const collar = mesh(geo('collar', () => new THREE.TorusGeometry(0.17, 0.04, 8, 20)), mat(0xbdbdbd, { metal: 0.6 }), 0, -0.2, 0);
        collar.rotation.x = Math.PI / 2;
        H.add(collar);
        I.add(mesh(geo('pack', () => new THREE.BoxGeometry(0.32, 0.4, 0.16)), mat(0xf5f5f5), 0, 1.25, -0.2));
        I.add(mesh(geo('packS', () => new THREE.BoxGeometry(0.33, 0.05, 0.17)), accM, 0, 1.3, -0.2));
        I.add(mesh(geo('flag', () => new THREE.BoxGeometry(0.1, 0.06, 0.01)), accM, 0.1, 1.38, 0.15));
        break;
      }
      case 'knight': {
        const steel = mat(0xb0bec5, { metal: 0.85, rough: 0.25 });
        H.add(mesh(geo('khelm', () => new THREE.CylinderGeometry(0.2, 0.19, 0.34, 16)), steel, 0, 0.02, 0));
        H.add(mesh(geo('kslit', () => new THREE.BoxGeometry(0.22, 0.03, 0.03)), mat(0x111111), 0, 0.04, 0.19));
        const plume = mesh(geo('plume', () => new THREE.ConeGeometry(0.06, 0.3, 8)), accM, 0, 0.32, -0.04);
        plume.rotation.x = -0.4;
        H.add(plume);
        for (const s of [-1, 1]) {
          I.add(mesh(geo('pauldron', () => new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2)), steel, s * 0.27, 1.44, 0));
        }
        I.add(mesh(geo('crest', () => new THREE.BoxGeometry(0.14, 0.18, 0.02)), accM, 0, 1.25, 0.15));
        break;
      }
      case 'superstar': {
        const black = mat(0x111111, { metal: 0.5, rough: 0.2 });
        for (const s of [-1, 1]) H.add(mesh(geo('lens', () => new THREE.BoxGeometry(0.09, 0.05, 0.02)), black, s * 0.06, 0.03, 0.165));
        H.add(mesh(geo('bridge', () => new THREE.BoxGeometry(0.05, 0.015, 0.02)), black, 0, 0.04, 0.17));
        const hairM = mat(this.skin.hair);
        for (let i = 0; i < 5; i++) {
          const spike = mesh(geo('spike', () => new THREE.ConeGeometry(0.05, 0.16, 6)), hairM, (i - 2) * 0.06, 0.18, -0.02);
          spike.rotation.z = (2 - i) * 0.25;
          H.add(spike);
        }
        const chain = mesh(geo('chain', () => new THREE.TorusGeometry(0.12, 0.015, 6, 20)), mat(0xffd700, { metal: 0.9, rough: 0.2 }), 0, 1.44, 0.04);
        chain.rotation.x = Math.PI / 2 - 0.3;
        I.add(chain);
        break;
      }
      case 'lava': {
        const rock = mat(0x2b1b17, { rough: 0.9 });
        for (const s of [-1, 1]) {
          const horn = mesh(geo('horn', () => new THREE.ConeGeometry(0.045, 0.2, 8)), rock, s * 0.12, 0.16, 0);
          horn.rotation.z = -s * 0.5;
          H.add(horn);
        }
        const crackM = mat(0xff6d00, { emissive: 0xff3d00, ei: 1.5 });
        for (let i = 0; i < 4; i++) {
          const c = mesh(geo('crack', () => new THREE.BoxGeometry(0.03, 0.18, 0.01)), crackM, (i - 1.5) * 0.08, 1.2 + (i % 2) * 0.08, 0.15);
          c.rotation.z = (i % 2 ? 0.5 : -0.5);
          I.add(c);
        }
        break;
      }
      default: break;
    }
  }

  // st: { move 0..1, swing -1|0..1, kind fore|back|serve, jump, celebrate, serveReady, toss, armed, slowed }
  update(dt, st) {
    this.time += dt;
    const ms = st.move || 0;
    this.phase += dt * (4 + ms * 11);
    const sp = Math.sin(this.phase);
    this.legs[0].rotation.x = sp * 0.8 * ms;
    this.legs[1].rotation.x = -sp * 0.8 * ms;
    let bob = Math.abs(sp) * 0.05 * ms;
    let twist = 0;

    let ryaw = -0.35, rpitch = -0.75, lyaw = 0.3, lpitch = -0.5 - sp * 0.5 * ms;
    if (st.swing >= 0) {
      const p = st.swing;
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      if (st.kind === 'serve') {
        rpitch = -3.0 + e * 2.6;
        ryaw = -0.2;
        twist = -0.3 + e * 0.5;
      } else if (st.kind === 'back') {
        ryaw = 1.9 - e * 3.3;
        rpitch = -1.45;
        twist = 0.6 - e * 1.0;
      } else {
        ryaw = -1.9 + e * 3.2;
        rpitch = -1.4;
        twist = -0.6 + e * 1.0;
      }
    } else if (st.serveReady) {
      rpitch = -2.8; ryaw = -0.4; twist = -0.3;
    }
    if (st.toss) { lpitch = -2.9; lyaw = 0.1; }
    if (st.celebrate) {
      const w = Math.sin(this.time * 14);
      rpitch = -2.9; lpitch = -2.9; ryaw = -0.3 + w * 0.25; lyaw = 0.3 - w * 0.25;
      bob += Math.abs(Math.sin(this.time * 7)) * 0.35;
    }
    const k = Math.min(1, dt * 18);
    const lerp = (a, b) => a + (b - a) * k;
    if (st.swing >= 0) {
      this.armR.yaw.rotation.y = ryaw; this.armR.pitch.rotation.x = rpitch;
    } else {
      this.armR.yaw.rotation.y = lerp(this.armR.yaw.rotation.y, ryaw);
      this.armR.pitch.rotation.x = lerp(this.armR.pitch.rotation.x, rpitch);
    }
    this.armL.yaw.rotation.y = lerp(this.armL.yaw.rotation.y, lyaw);
    this.armL.pitch.rotation.x = lerp(this.armL.pitch.rotation.x, lpitch);
    this.inner.rotation.y = lerp(this.inner.rotation.y, twist);
    this.inner.position.y = bob + (st.jump || 0);
    this.inner.rotation.x = lerp(this.inner.rotation.x, ms * 0.12);

    const halo = this.racket.halo;
    halo.visible = !!st.armed;
    if (halo.visible) halo.scale.setScalar(0.8 + Math.sin(this.time * 12) * 0.15);
  }

  // World position of the racket head center.
  racketHeadWorld(out) {
    return this.racket.group.localToWorld(out.set(0, 0.5, 0));
  }
}
