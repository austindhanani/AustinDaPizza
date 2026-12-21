/* Taundie Racing Legends — procedural 3D car models with customization */
'use strict';

TRL.Models = (() => {
  const geoCache = {};
  const cached = (key, make) => geoCache[key] || (geoCache[key] = make());

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  // Shared textures
  const tex = {};
  function logoTex() {
    return tex.logo || (tex.logo = canvasTex(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const grd = g.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#fff1b8'); grd.addColorStop(0.5, '#e3ac38'); grd.addColorStop(1, '#8a5a12');
      g.fillStyle = grd;
      g.font = 'italic 900 92px Arial Black, Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('TL', w / 2, h / 2 + 4);
    }));
  }
  function glowTex() {
    return tex.glow || (tex.glow = canvasTex(128, 128, (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    }));
  }
  TRL.glowTex = glowTex;
  TRL.canvasTex = canvasTex;

  function decalTex(kind, accent, num) {
    num = String(num || '27');
    const key = 'decal_' + kind + accent + (kind === 'number' ? num : '');
    if (tex[key]) return tex[key];
    return (tex[key] = canvasTex(512, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      if (kind === 'flames') {
        for (let i = 0; i < 7; i++) {
          const y = 20 + i * 14, len = 260 + Math.sin(i * 1.7) * 90;
          const grd = g.createLinearGradient(w, 0, w - len, 0);
          grd.addColorStop(0, '#ffd400'); grd.addColorStop(0.5, '#ff6a00'); grd.addColorStop(1, 'rgba(220,20,20,0.9)');
          g.fillStyle = grd;
          g.beginPath(); g.moveTo(w, y - 10); g.quadraticCurveTo(w - len * 0.6, y - 26, w - len, y + 4);
          g.quadraticCurveTo(w - len * 0.55, y + 2, w, y + 18); g.fill();
        }
      } else if (kind === 'number') {
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, 56, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#111'; g.font = `900 ${num.length > 2 ? 54 : 76}px Arial Black, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(num, w / 2, h / 2 + 4);
      } else if (kind === 'logo') {
        g.fillStyle = 'rgba(0,0,0,0)';
        const grd = g.createLinearGradient(0, 0, w, 0);
        grd.addColorStop(0, '#fff1b8'); grd.addColorStop(0.5, '#e3ac38'); grd.addColorStop(1, '#a8741a');
        g.fillStyle = grd; g.font = 'italic 900 64px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('TAUNDIE', w / 2, h / 2 + 3);
        g.fillRect(40, 104, w - 80, 6);
      } else if (kind === 'bolt') {
        g.fillStyle = '#ffe14a'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(20, 60); g.lineTo(220, 30); g.lineTo(200, 62); g.lineTo(492, 40); g.lineTo(240, 100); g.lineTo(262, 72); g.lineTo(20, 76); g.closePath();
        g.fill(); g.stroke();
      } else if (kind === 'legend') {
        const grd = g.createLinearGradient(0, 0, w, 0);
        grd.addColorStop(0, accent); grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.beginPath(); g.moveTo(0, 30); g.lineTo(w, 70); g.lineTo(w, 90); g.lineTo(0, 100); g.fill();
        g.fillStyle = '#e3ac38'; g.beginPath(); g.moveTo(0, 104); g.lineTo(w, 92); g.lineTo(w, 98); g.lineTo(0, 114); g.fill();
        g.fillStyle = '#fff'; g.font = 'italic 900 40px Arial Black, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('LEGEND', 40, 64);
      }
    }));
  }

  /* Profile helpers: body side outline in (x = length, y = height) */
  function bodyShape(s) {
    const L = s.len, h0 = s.clear, half = L / 2;
    const sh = new THREE.Shape();
    sh.moveTo(-half, h0 + 0.12);
    sh.lineTo(-half + 0.15, h0);
    sh.lineTo(half - 0.25, h0);
    sh.lineTo(half, h0 + 0.1);
    sh.lineTo(half, h0 + s.nose * 0.55);
    sh.quadraticCurveTo(half - 0.05, h0 + s.nose, half - 0.3, h0 + s.nose + 0.05);
    sh.lineTo(half - s.hood, s.belt + h0 * 0.3);
    sh.lineTo(-half + s.deck, s.belt + h0 * 0.3);
    sh.lineTo(-half + 0.08, h0 + s.tail);
    sh.lineTo(-half, h0 + s.tail - 0.12);
    sh.closePath();
    return sh;
  }
  function topLine(s) {
    const L = s.len, h0 = s.clear, half = L / 2, b = s.belt + h0 * 0.3;
    return [[half - 0.3, h0 + s.nose + 0.05], [half - s.hood, b], [-half + s.deck, b], [-half + 0.08, h0 + s.tail]];
  }
  function cabinShape(s) {
    const L = s.len, half = L / 2, b = s.belt + s.clear * 0.3 - 0.02;
    const x0 = -half + L * s.cab[0], x1 = -half + L * s.cab[1];
    const sh = new THREE.Shape();
    sh.moveTo(x0, b);
    sh.lineTo(x0 + s.rakeR, s.roof);
    sh.lineTo(x1 - s.rakeF, s.roof);
    sh.lineTo(x1, b);
    sh.closePath();
    return sh;
  }

  function extrude(shape, depth, bevel, taper) {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, steps: 1, curveSegments: 6,
    });
    g.translate(0, 0, -depth / 2);
    g.rotateY(-Math.PI / 2); // length axis -> +z
    if (taper) {
      // Narrow the top (tumblehome) and pinch the nose and tail in plan view
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), z = p.getZ(i);
        const ty = Math.min(1, Math.max(0, (y - taper.y0) / (taper.y1 - taper.y0)));
        const tz = Math.pow(Math.min(1, Math.abs(z) / taper.half), 4);
        p.setX(i, p.getX(i) * (1 - taper.top * ty) * (1 - taper.ends * tz));
      }
    }
    g.computeVertexNormals();
    return g;
  }

  /* Smooth bodies (s.smooth): lofted rounded cross-sections instead of an extruded slab.
     sect(z) -> { hw, top, bot, mid, n } ; a0..a1 limits the arc (radians, 0 = right side, PI/2 = top) */
  function loft(zs, sect, a0 = -Math.PI / 2, a1 = Math.PI * 1.5, segs = 28) {
    const pos = [], idx = [], ring = segs + 1;
    zs.forEach(z => {
      const c = sect(z);
      for (let k = 0; k <= segs; k++) {
        const a = a0 + (a1 - a0) * k / segs, ca = Math.cos(a), sa = Math.sin(a);
        const ex = 2 / c.n, x = Math.sign(ca) * Math.pow(Math.abs(ca), ex) * c.hw * (sa > 0 ? (c.tuck || 1) : 1);
        let y = sa >= 0 ? c.mid + Math.pow(sa, ex) * (c.top - c.mid) : c.mid - Math.pow(-sa, ex) * (c.mid - c.bot);
        if (c.fend && sa > 0) y += c.fend * Math.pow(Math.abs(ca), 1.5) * Math.pow(sa, 0.5); // raised fenders over the wheels
        pos.push(x, y, z);
      }
    });
    for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < segs; k++) {
      const a = i * ring + k, b = a + ring;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Sleek coupe body: long rounded hood, gentle shoulder, short rounded tail, soft haunches over the wheels
  function smoothSect(s, W) {
    const half = s.len / 2, wb = s.len * 0.32;
    const bump = (z, c, w) => Math.exp(-Math.pow((z - c) / w, 2));
    return z => {
      const t = z / half, at = Math.min(1, Math.abs(t));
      // Plan view: squared-off but rounded corners, blunt nose and tail
      // Plan view: pointed wedge nose, squared tail
      const an = Math.min(1, Math.max(0, (t - 0.7) / 0.3)); // the nose narrows only ahead of the front wheels
      const plan = t > 0 ? (1 - Math.pow(an, 2.6)) * 0.3 + 0.7 * Math.pow(Math.max(0, 1 - Math.pow(an, 12)), 0.3) : Math.pow(Math.max(0, 1 - Math.pow(at, 7)), 0.22); // blunt, squared-off front
      const wf = bump(z, wb, 0.5), wr = bump(z, -wb, 0.55);
      const haunch = 1 + 0.08 * wf + 0.11 * wr;
      // Side profile: low nose, then the hood climbs quickly and stays high; short sloping tail
      const noseTop = s.clear + s.nose * 0.62, hoodTop = s.belt + 0.076;
      const top = noseTop + (hoodTop - noseTop) * smoothstep(1, 0.4, t) - (hoodTop - s.clear - s.tail) * smoothstep(-0.72, -1, t); // short, small tail
      const bot = s.clear + 0.05 + 0.08 * smoothstep(0.85, 1, at);
      // Front: keep the full height almost to the tip (no dip at the badge); rear rounds off as before
      const h = Math.max(0.04, t > 0 ? Math.pow(plan, 0.07) : Math.pow(plan, 0.25));
      return { hw: Math.max(0.02, W / 2 * plan * haunch), top: bot + (top - bot) * h, bot, mid: bot + (top - bot) * 0.52 * h, n: 12 + 22 * smoothstep(0.2, 0.85, t), tuck: 0.97, // the front half gets boxier toward the nose, like the Sentinel
        fend: (0.06 * wf + 0.07 * wr) * h }; // n 12: flat sides with crisp edges
    };
  }
  function smoothZs(z0, z1, N) { const zs = []; for (let i = 0; i <= N; i++) zs.push(z0 + (z1 - z0) * (0.5 - 0.5 * Math.cos(Math.PI * i / N))); return zs; }
  // Part of the smooth body's skin (scaled out slightly) for lights, intakes and trim that follow the curves
  function smoothPatch(s, W, z0, z1, a0, a1, scale = 1.01, N = 16) {
    const sect = smoothSect(s, W);
    return loft(smoothZs(z0, z1, N), z => { const c = sect(z); return Object.assign({}, c, { hw: c.hw * scale, top: c.mid + (c.top - c.mid) * scale, bot: c.mid - (c.mid - c.bot) * scale }); }, a0, a1, 20);
  }
  function smoothBody(s, W) { const h = s.len / 2; return loft(smoothZs(-h, h, 70), smoothSect(s, W)); }
  // Rounded glass canopy with a fastback roof line
  function smoothCabin(s, W, scale = 1, uMin = 0, uMax = 1, a0, a1) {
    const L = s.len, z0 = -L / 2 + L * s.cab[0], z1 = -L / 2 + L * s.cab[1], zs = [];
    const N = 34; for (let i = 0; i <= N; i++) { const u = uMin + (uMax - uMin) * (0.5 - 0.5 * Math.cos(Math.PI * i / N)); zs.push(z0 + (z1 - z0) * u); }
    return loft(zs, z => {
      const u = (z - z0) / (z1 - z0), uu = Math.pow(Math.min(1, Math.max(0, u)), 1.25);
      const arc = Math.pow(Math.max(0, Math.sin(Math.PI * uu)), 0.42);
      const base = s.belt + 0.02;
      return { hw: W / 2 * 0.84 * (0.72 + 0.28 * arc) * scale, top: base + (s.roof - base) * arc * scale + 0.001, bot: base - 0.2, mid: base, n: s.smooth ? 11 : 2.4, tuck: 0.84 };
    }, a0 !== undefined ? a0 : 0, a1 !== undefined ? a1 : Math.PI, 24);
  }

  // A candy cane lying along +z: striped straight part with the hook curling at the front end (hook curls toward +x)
  function candyCane(len, r, hookK = 0.16) {
    const g = new THREE.Group();
    const t = tex.cane || (tex.cane = canvasTex(32, 128, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e01b24';
      for (let y = -h; y < h * 2; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 16); c.lineTo(w, y + 28); c.lineTo(0, y + 12); c.fill(); }
    }));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.05 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12).rotateX(Math.PI / 2), mat);
    shaft.material.map = t.clone(); shaft.material.map.needsUpdate = true; shaft.material.map.repeat.set(1, len / (r * 9));
    g.add(shaft);
    const hr = len * hookK, hook = new THREE.Mesh(new THREE.TorusGeometry(hr, r, 10, 18, Math.PI).rotateX(Math.PI / 2), mat);
    hook.position.set(hr, 0, len / 2); g.add(hook); // arc reaches past the end of the shaft, like a real cane
    return g;
  }
  function pepTex() {
    return tex.pep || (tex.pep = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 6; k++) { g.fillStyle = '#e8222a'; g.beginPath(); g.moveTo(32, 32); g.arc(32, 32, 32, k * Math.PI / 3, k * Math.PI / 3 + Math.PI / 6); g.fill(); }
    }));
  }
  function paintMaterial(color, finish) {
    const m = new THREE.MeshStandardMaterial({ color });
    if (finish === 'matte') { m.metalness = 0.15; m.roughness = 0.75; }
    else if (finish === 'chrome') {
      // Liquid Silver, Taundie Gold, Rose Gold: bright, shiny and with a little self-glow so they pop even at night
      m.metalness = 0.86; m.roughness = 0.16; m.envMapIntensity = 2.0;
      m.emissive = new THREE.Color(color); m.emissiveIntensity = 0.12;
    }
    else if (finish === 'metallic') { m.metalness = 0.75; m.roughness = 0.28; }
    else { m.metalness = 0.45; m.roughness = 0.22; }
    return m;
  }

  const MAT = {};
  function mats() {
    if (MAT.ready) return MAT;
    MAT.tire = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9, metalness: 0 });
    MAT.dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.6, metalness: 0.3 });
    MAT.carbon = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.35, metalness: 0.6 });
    MAT.chrome = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, roughness: 0.08, metalness: 1 });
    MAT.head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff1ff, emissiveIntensity: 1.6 });
    MAT.caliper = new THREE.MeshStandardMaterial({ color: 0xd4161f, roughness: 0.4, metalness: 0.4 });
    MAT.flame = new THREE.MeshBasicMaterial({ color: 0x66c8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    MAT.flameCore = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    MAT.shadow = new THREE.MeshBasicMaterial({ map: glowTex(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });
    MAT.ready = true;
    return MAT;
  }


  function makeWheel(r, width, wheelPart, isFront) {
    const M = mats();
    const g = new THREE.Group();
    const spin = new THREE.Group(); g.add(spin);
    const tire = new THREE.Mesh(cached('tire', () => new THREE.CylinderGeometry(1, 1, 1, 22).rotateZ(Math.PI / 2)), M.tire);
    tire.scale.set(width, r, r); spin.add(tire);
    const rimMat = new THREE.MeshStandardMaterial({ color: wheelPart.rim, metalness: 0.9, roughness: 0.25 });
    const disc = new THREE.Mesh(cached('rim', () => new THREE.CylinderGeometry(1, 1, 1, 22).rotateZ(Math.PI / 2)), M.dark);
    disc.scale.set(width * 1.02, r * 0.7, r * 0.7); spin.add(disc);
    const hub = new THREE.Mesh(cached('rim', () => new THREE.CylinderGeometry(1, 1, 1, 22).rotateZ(Math.PI / 2)), rimMat);
    hub.scale.set(width * 1.08, r * 0.16, r * 0.16); spin.add(hub);
    const n = wheelPart.spokes;
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), rimMat);
      sp.scale.set(width * 1.06, r * 0.62, r * (n > 9 ? 0.06 : 0.11));
      sp.position.y = 0;
      const a = (i / n) * Math.PI * 2;
      sp.rotation.x = a;
      sp.position.set(0, Math.cos(a) * r * 0.31, Math.sin(a) * r * 0.31);
      spin.add(sp);
    }
    const lip = new THREE.Mesh(cached('lip', () => new THREE.TorusGeometry(1, 0.06, 6, 24).rotateY(Math.PI / 2)), rimMat);
    lip.scale.set(1, r * 0.7, r * 0.7); spin.add(lip);
    const cal = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.caliper);
    cal.scale.set(width * 0.5, r * 0.32, r * 0.22); cal.position.set(0, r * 0.32, isFront ? -r * 0.25 : r * 0.25);
    g.add(cal);
    g.userData.spin = spin;
    return g;
  }

  function addStrip(group, line, xOff, width, mat, lift = 0.012) {
    for (let i = 0; i < line.length - 1; i++) {
      const [z0, y0] = line[i], [z1, y1] = line[i + 1];
      const len = Math.hypot(z1 - z0, y1 - y0);
      const m = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), mat);
      m.scale.set(width, 0.01, len + 0.02);
      m.position.set(xOff, (y0 + y1) / 2 + lift, (z0 + z1) / 2);
      m.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
      group.add(m);
    }
  }

  /*
   * Build a car. def = car definition, custom = customization ids.
   * Returns a THREE.Group with userData refs for animation.
   */
  /* Helicopter: cabin, tail boom, skids, rotors, gold stripe and TL logos. hm = body paint material */
  function makeHeli(hm, glassMat) {
    const M = mats();
    const heli = new THREE.Group();
    const cabinH = new THREE.Mesh(cached('heliBody', () => new THREE.SphereGeometry(1, 16, 12)), hm);
    cabinH.scale.set(0.8, 0.62, 1.15); heli.add(cabinH);
    const glass = new THREE.Mesh(cached('heliGlass', () => new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)), glassMat);
    glass.scale.set(0.72, 0.5, 0.7); glass.position.set(0, 0.1, 0.5); glass.rotation.x = 0.9; heli.add(glass);
    const boom = new THREE.Mesh(cached('boom', () => new THREE.CylinderGeometry(0.08, 0.16, 2.2, 8).rotateX(Math.PI / 2)), hm);
    boom.position.set(0, 0.15, -1.9); heli.add(boom);
    const tail = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), hm);
    tail.scale.set(0.05, 0.6, 0.35); tail.position.set(0, 0.4, -2.9); heli.add(tail);
    for (const side of [-1, 1]) {
      const skid = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome);
      skid.scale.set(0.06, 0.06, 1.8); skid.position.set(side * 0.55, -0.62, 0); heli.add(skid);
    }
    const rotor = new THREE.Group();
    for (let i = 0; i < 2; i++) {
      const blade = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
      blade.scale.set(4.6, 0.03, 0.18); blade.rotation.y = i * Math.PI / 2; rotor.add(blade);
    }
    const mast = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome);
    mast.scale.set(0.1, 0.3, 0.1); mast.position.y = -0.15; rotor.add(mast);
    rotor.position.y = 0.82; heli.add(rotor);
    // Gold racing stripe, TL logo, tail rotor and landing lights on the helicopter
    const gold = new THREE.MeshStandardMaterial({ color: '#e3ac38', metalness: 1, roughness: 0.18 });
    const stripe = new THREE.Mesh(cached('heliBody', () => new THREE.SphereGeometry(1, 16, 12)), gold);
    stripe.scale.set(0.81, 0.1, 1.16); stripe.position.y = -0.12; heli.add(stripe);
    const boomStripe = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), gold);
    boomStripe.scale.set(0.07, 0.06, 1.9); boomStripe.position.set(0, 0.24, -1.95); heli.add(boomStripe);
    const logoMat = new THREE.MeshBasicMaterial({ map: logoTex(), transparent: true, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const lg = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), logoMat);
      lg.scale.set(0.55, 0.55, 1); lg.position.set(side * 0.8, 0.05, -0.15); lg.rotation.y = side * Math.PI / 2; heli.add(lg);
    }
    const tailRotor = new THREE.Group();
    for (let i = 0; i < 2; i++) {
      const tb = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
      tb.scale.set(0.03, 0.9, 0.1); tb.rotation.x = i * Math.PI / 2; tailRotor.add(tb);
    }
    tailRotor.position.set(0.08, 0.45, -2.95); heli.add(tailRotor);
    const beacon = new THREE.Mesh(cached('beacon', () => new THREE.SphereGeometry(0.07, 8, 6)), new THREE.MeshBasicMaterial({ color: '#ff2a2a' }));
    beacon.position.set(0, 0.75, -2.95); heli.add(beacon);
    return { heli, rotor, tailRotor, gold };
  }

  /* Standalone Taundie Monarch Helicopter (its own Garage page, and what you fly after pressing F) */
  function buildHeli(def, custom) {
    const M = mats();
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const paint = TRL.part('paint', custom.paint), tint = TRL.part('tint', custom.tint);
    const paintMat = paint.color ? paintMaterial(paint.color, paint.finish) : new THREE.MeshStandardMaterial({ color: def.color, metalness: 0.3, roughness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: tint.color, metalness: 0.9, roughness: 0.05, transparent: true, opacity: tint.op });
    const h = makeHeli(paintMat, glassMat);
    h.heli.position.set(0, 0.68, 0.9); body.add(h.heli);
    const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), M.shadow);
    sh.rotation.x = -Math.PI / 2; sh.scale.set(3, 5.4, 1); sh.position.set(0, 0.025, -0.4); sh.renderOrder = -1; g.add(sh);
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0.8 });
    g.userData = { wheels: [], tailMat, flames: [], neon: null, rotor: h.rotor, tailRotor: h.tailRotor, flags: null, thrusters: null, body, exhausts: [],
      len: 4.2, wid: 1.8, def, paintMat, wheelR: 0.3, isHeli: true };
    return g;
  }

  /* WHEEL: the owner's car is one giant glowing wheel (a monowheel). Paint colours the rim */
  function buildWheelCar(def, custom) {
    const M = mats();
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const R = 1.05, W = 0.62;
    const paint = TRL.part('paint', custom.paint);
    const rimCol = paint.color || '#2effd5';
    const rimMat = paint.color ? paintMaterial(paint.color, paint.finish) : new THREE.MeshStandardMaterial({ color: rimCol, metalness: 0.8, roughness: 0.2 });
    const glowMat = new THREE.MeshStandardMaterial({ color: '#0a0c10', emissive: rimCol, emissiveIntensity: 1.6 });
    const holder = new THREE.Group(); holder.position.y = R; body.add(holder);
    const spin = new THREE.Group(); holder.add(spin);
    const tire = new THREE.Mesh(cached('wTire', () => new THREE.TorusGeometry(R - 0.17, 0.2, 14, 48).rotateY(Math.PI / 2)), M.tire);
    tire.scale.set(W / 0.4, 1, 1); spin.add(tire);
    // Tread blocks round the tyre
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * Math.PI * 2, tb = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.tire);
      tb.scale.set(W * 1.02, 0.07, 0.12); tb.position.set(0, Math.cos(a) * (R - 0.01), Math.sin(a) * (R - 0.01)); tb.rotation.x = -a; spin.add(tb);
    }
    const rim = new THREE.Mesh(cached('wRim', () => new THREE.TorusGeometry(R - 0.38, 0.07, 10, 48).rotateY(Math.PI / 2)), rimMat);
    rim.scale.set(3, 1, 1); spin.add(rim);
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(cached('wGlow', () => new THREE.TorusGeometry(R - 0.3, 0.025, 8, 48).rotateY(Math.PI / 2)), glowMat);
      ring.position.x = side * (W / 2 + 0.01); spin.add(ring);
    }
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), rimMat);
      sp.scale.set(0.12, (R - 0.38) * 2, 0.1); sp.rotation.x = k * Math.PI / 6; spin.add(sp);
    }
    const hub = new THREE.Mesh(cached('wHub', () => new THREE.CylinderGeometry(0.22, 0.22, 1, 20).rotateZ(Math.PI / 2)), M.chrome);
    hub.scale.set(1, 1, 1); hub.scale.x = W * 0.9; spin.add(hub);
    // WHEEL badge on both sides of the hub (stays upright while the wheel turns)
    const badgeTex = canvasTex(256, 96, (c, w, h) => {
      c.fillStyle = '#05070a'; c.beginPath(); c.arc(w / 2, h / 2, h / 2, 0, 7); c.fill();
      c.font = 'italic 900 52px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = rimCol; c.shadowBlur = 16; c.fillStyle = rimCol; c.fillText('WHEEL', w / 2, h / 2 + 3);
    });
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, side: THREE.DoubleSide }));
      b.scale.set(0.9, 0.34, 1); b.position.x = side * (W * 0.46 + 0.02); b.rotation.y = side * Math.PI / 2; holder.add(b);
    }
    const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), M.shadow);
    sh.rotation.x = -Math.PI / 2; sh.scale.set(1.6, 2.8, 1); sh.position.y = 0.025; sh.renderOrder = -1; g.add(sh);
    const wheelObj = new THREE.Group(); wheelObj.userData = { spin, front: false, side: 1 };
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0.8 });
    g.userData = { wheels: [wheelObj], tailMat, flames: [], neon: null, rotor: null, tailRotor: null, flags: null, thrusters: null, body, exhausts: [],
      len: 2.2, wid: 1.0, def, paintMat: rimMat, wheelR: R, isWheel: true };
    return g;
  }

  /* Taundie Winter Express Train-Car: a cute little dark grey Polar-Express-style engine on monster-truck tyres */
  function buildExpress(def, custom) {
    const M = mats();
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const paint = TRL.part('paint', custom.paint);
    const grey = paint.color ? paintMaterial(paint.color, paint.finish) : new THREE.MeshStandardMaterial({ color: def.color, metalness: 0.15, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: '#4c515a', metalness: 0.15, roughness: 0.55 });
    const gold = new THREE.MeshStandardMaterial({ color: '#e8b64a', metalness: 1, roughness: 0.2 });
    const red = new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.4 });
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), m); o.scale.set(w, h, d); o.position.set(x, y, z); body.add(o); return o; };
    const Y = 0.95; // sits up high on the big tyres
    box(1.5, 0.22, 3.9, dark, 0, Y, 0); // chassis
    box(1.56, 0.06, 3.96, red, 0, Y + 0.12, 0); // red running board stripe
    // Long boiler with a round smokebox face, a squat cab and a coal tender at the back
    const boiler = new THREE.Mesh(cached('exBoiler', () => new THREE.CylinderGeometry(0.55, 0.55, 2.0, 22).rotateX(Math.PI / 2)), grey); boiler.position.set(0, Y + 0.68, 0.75); body.add(boiler);
    const face = new THREE.Mesh(cached('exFace', () => new THREE.CylinderGeometry(0.58, 0.58, 0.12, 22).rotateX(Math.PI / 2)), dark); face.position.set(0, Y + 0.68, 1.78); body.add(face);
    for (const z of [0.15, 0.75, 1.35]) { const b = new THREE.Mesh(cached('exBand', () => new THREE.CylinderGeometry(0.57, 0.57, 0.06, 22).rotateX(Math.PI / 2)), gold); b.position.set(0, Y + 0.68, z); body.add(b); }
    box(1.4, 1.2, 1.05, grey, 0, Y + 0.72, -0.7); // cab
    const cabRoof = new THREE.Mesh(cached('exRoof', () => new THREE.CylinderGeometry(0.8, 0.8, 1.2, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2)), dark);
    cabRoof.scale.set(1, 0.25, 1); cabRoof.position.set(0, Y + 1.32, -0.7); body.add(cabRoof);
    for (const x of [-0.71, 0.71]) box(0.02, 0.4, 0.5, new THREE.MeshStandardMaterial({ color: '#ffe7a0', emissive: '#ffcf6a', emissiveIntensity: 0.8 }), x, Y + 0.9, -0.7);
    box(1.3, 0.55, 0.85, dark, 0, Y + 0.38, -1.62); // tender
    box(1.1, 0.12, 0.7, new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.9 }), 0, Y + 0.7, -1.62); // coal
    // Tall straight smokestack with a gold rim, a steam dome and a bell
    const stack = new THREE.Mesh(cached('exStack', () => new THREE.CylinderGeometry(0.2, 0.17, 0.75, 14)), dark); stack.position.set(0, Y + 1.55, 1.42); body.add(stack);
    const rim = new THREE.Mesh(cached('exRim', () => new THREE.CylinderGeometry(0.27, 0.23, 0.12, 14)), gold); rim.position.set(0, Y + 1.95, 1.42); body.add(rim);
    const dome = new THREE.Mesh(cached('exDome', () => new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), gold); dome.position.set(0, Y + 1.2, 0.55); body.add(dome);
    // One big friendly headlamp and a red cow catcher
    const lamp = new THREE.Mesh(cached('exLamp', () => new THREE.CylinderGeometry(0.16, 0.16, 0.18, 16).rotateX(Math.PI / 2)), new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe9a8', emissiveIntensity: 2 }));
    lamp.position.set(0, Y + 1.32, 1.72); body.add(lamp);
    const cc = box(1.3, 0.4, 0.32, red, 0, Y - 0.05, 2.05); cc.rotation.x = 0.55;
    // A little holly wreath on the smokebox
    const wreath = new THREE.Mesh(cached('exWreath', () => new THREE.TorusGeometry(0.2, 0.05, 6, 16)), new THREE.MeshStandardMaterial({ color: '#1f7a3c' })); wreath.position.set(0, Y + 0.62, 1.85); body.add(wreath);
    const berry = new THREE.Mesh(cached('exBerry', () => new THREE.SphereGeometry(0.05, 8, 6)), red); berry.position.set(0, Y + 0.42, 1.88); body.add(berry);
    // Four chunky monster-truck tyres
    const wheels = [], wp = { rim: '#c8102e', spokes: 6 };
    for (const z of [1.25, -1.15]) for (const side of [-1, 1]) {
      const wh = makeWheel(0.55, 0.5, wp, z > 0); wh.position.set(side * 0.98, 0.55, z); wh.userData.front = z > 0; wh.userData.side = side; g.add(wh); wheels.push(wh);
    }
    const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), M.shadow);
    sh.rotation.x = -Math.PI / 2; sh.scale.set(2.8, 5.2, 1); sh.position.y = 0.025; sh.renderOrder = -1; g.add(sh);
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0.8 });
    g.userData = { wheels, tailMat, flames: [], neon: null, rotor: null, tailRotor: null, flags: null, thrusters: null, body, exhausts: [],
      len: 4.3, wid: 1.8, def, paintMat: grey, wheelR: 0.55, smokeStack: new THREE.Vector3(0, Y + 2.05, 1.42) };
    return g;
  }

  /* Taundie Christmas Train: a goofy little toy locomotive with googly eyes. Paint colours the boiler */
  function buildTrain(def, custom) {
    if (def.shape.express) return buildExpress(def, custom);
    const M = mats();
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const paint = TRL.part('paint', custom.paint);
    const red = paint.color ? paintMaterial(paint.color, paint.finish) : new THREE.MeshStandardMaterial({ color: '#d61f2c', metalness: 0.3, roughness: 0.35 });
    const green = new THREE.MeshStandardMaterial({ color: paint.color2 || '#1f9d48', metalness: 0.3, roughness: 0.35 });
    const gold = new THREE.MeshStandardMaterial({ color: '#e8b64a', metalness: 1, roughness: 0.2 });
    const black = new THREE.MeshStandardMaterial({ color: '#15151a', roughness: 0.5 });
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), m); o.scale.set(w, h, d); o.position.set(x, y, z); body.add(o); return o; };
    // Chassis, fat boiler (front) and a tall green cab (back)
    box(1.5, 0.2, 3.8, black, 0, 0.42, 0);
    const boiler = new THREE.Mesh(cached('trBoiler', () => new THREE.CylinderGeometry(0.62, 0.62, 2.1, 20).rotateX(Math.PI / 2)), red);
    boiler.position.set(0, 1.12, 0.65); body.add(boiler);
    for (const z of [0.05, 0.65, 1.25]) { const band = new THREE.Mesh(cached('trBand', () => new THREE.CylinderGeometry(0.64, 0.64, 0.08, 20).rotateX(Math.PI / 2)), gold); band.position.set(0, 1.12, z); body.add(band); }
    box(1.45, 1.55, 1.3, green, 0, 1.3, -1.15);
    box(1.6, 0.14, 1.5, red, 0, 2.12, -1.15); // roof
    for (const x of [-0.73, 0.73]) box(0.02, 0.5, 0.6, new THREE.MeshStandardMaterial({ color: '#ffe7a0', emissive: '#ffcf6a', emissiveIntensity: 0.6 }), x, 1.55, -1.1); // windows
    // Comically big wobbly chimney with a gold rim
    const stack = new THREE.Mesh(cached('trStack', () => new THREE.CylinderGeometry(0.42, 0.22, 1.1, 14)), black); stack.position.set(0, 2.15, 1.25); stack.rotation.z = 0.12; body.add(stack);
    const rim = new THREE.Mesh(cached('trRim', () => new THREE.TorusGeometry(0.42, 0.06, 8, 18).rotateX(Math.PI / 2)), gold); rim.position.set(0.07, 2.7, 1.25); body.add(rim);
    const dome = new THREE.Mesh(cached('trDome', () => new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), gold); dome.position.set(0, 1.72, 0.35); body.add(dome);
    // Googly eyes and a big smile on the front of the boiler
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), pupil = new THREE.MeshBasicMaterial({ color: '#000000' });
    const eyes = [];
    for (const x of [-0.26, 0.26]) {
      const e = new THREE.Mesh(cached('trEye', () => new THREE.SphereGeometry(0.2, 14, 10)), white); e.position.set(x, 1.3, 1.72); e.scale.z = 0.5; body.add(e);
      const pu = new THREE.Mesh(cached('trPupil', () => new THREE.SphereGeometry(0.09, 10, 8)), pupil); pu.position.set(x + (x < 0 ? 0.05 : -0.04), 1.25, 1.82); body.add(pu); eyes.push(pu);
    }
    const smile = new THREE.Mesh(cached('trSmile', () => new THREE.TorusGeometry(0.24, 0.035, 6, 16, Math.PI)), pupil); smile.position.set(0, 0.98, 1.74); smile.rotation.z = Math.PI; body.add(smile);
    // Cow catcher, bell and a red nose light
    const cc = box(1.3, 0.35, 0.3, gold, 0, 0.45, 2.0); cc.rotation.x = 0.5;
    const nose = new THREE.Mesh(cached('trNose', () => new THREE.SphereGeometry(0.11, 10, 8)), new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 1.5 })); nose.position.set(0, 1.13, 1.79); body.add(nose);
    // Candy cane stripes on the cab corners
    for (const x of [-0.74, 0.74]) for (let k = 0; k < 5; k++) box(0.04, 0.16, 0.06, k % 2 ? white : red, x, 0.65 + k * 0.3, -0.48);
    // Lots of little wheels (red rims) with gold side rods
    const wheelPart = { rim: '#d61f2c', spokes: 6 }, wheels = [];
    for (const z of [1.3, 0.35, -0.6, -1.5]) for (const side of [-1, 1]) {
      const wh = makeWheel(0.3, 0.2, wheelPart, z > 0); wh.position.set(side * 0.78, 0.3, z); wh.userData.front = false; wh.userData.side = side; g.add(wh); wheels.push(wh);
    }
    for (const side of [-1, 1]) box(0.04, 0.05, 2.9, gold, side * 0.9, 0.3, -0.1);
    const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), M.shadow);
    sh.rotation.x = -Math.PI / 2; sh.scale.set(2.4, 5, 1); sh.position.y = 0.025; sh.renderOrder = -1; g.add(sh);
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0.8 });
    g.userData = { wheels, tailMat, flames: [], neon: null, rotor: null, tailRotor: null, flags: null, thrusters: null, body, exhausts: [],
      len: 4.0, wid: 1.6, def, paintMat: red, wheelR: 0.3 };
    return g;
  }

  /* Taundie Presentmobile: a tiny one-seat gift box on four little wheels. Paint = wrap, Ribbon tab = ribbon */
  function buildPresent(def, custom) {
    const M = mats();
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const paint = TRL.part('paint', custom.paint), rib = TRL.part('ribbon', custom.ribbon || 'gold');
    const wrap = paint.color ? paintMaterial(paint.color, paint.finish) : new THREE.MeshStandardMaterial({ color: def.color, metalness: 0.25, roughness: 0.4 });
    const ribbon = new THREE.MeshStandardMaterial({ color: rib.color, metalness: rib.id === 'gold' || rib.id === 'silver' ? 0.7 : 0.15, roughness: 0.3 });
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), m); o.scale.set(w, h, d); o.position.set(x, y, z); body.add(o); return o; };
    const BW = 1.3, BH = 0.95, BL = 2.2, by = 0.24 + BH / 2;
    // The present: the box with a lid, a seat cut into the top, ribbons crossing over every side
    box(BW, BH, BL, wrap, 0, by, 0);
    box(BW + 0.08, 0.16, BL * 0.42, wrap, 0, 0.24 + BH + 0.02, BL * 0.29); // lid on the front half
    box(0.2, BH + 0.02, BL + 0.02, ribbon, 0, by, 0);           // ribbon front to back
    box(BW + 0.02, BH + 0.02, 0.2, ribbon, 0, by, BL * 0.29);    // ribbon across, under the bow
    box(0.21, 0.17, BL * 0.42 + 0.02, ribbon, 0, 0.24 + BH + 0.02, BL * 0.29);
    box(BW + 0.1, 0.17, 0.21, ribbon, 0, 0.24 + BH + 0.02, BL * 0.29);
    // One cosy seat and a little steering wheel in the open back half
    box(BW * 0.8, 0.06, BL * 0.42, M.dark, 0, 0.24 + BH - 0.02, -BL * 0.2);
    box(0.62, 0.22, 0.5, new THREE.MeshStandardMaterial({ color: '#2a1a14', roughness: 0.7 }), 0, 0.24 + BH + 0.08, -BL * 0.27);
    box(0.62, 0.55, 0.14, new THREE.MeshStandardMaterial({ color: '#2a1a14', roughness: 0.7 }), 0, 0.24 + BH + 0.3, -BL * 0.46);
    const sw = new THREE.Mesh(cached('pmWheel', () => new THREE.TorusGeometry(0.16, 0.03, 6, 16)), M.dark);
    sw.position.set(0, 0.24 + BH + 0.32, -BL * 0.02); sw.rotation.x = -0.9; body.add(sw);
    // Big bow on the lid with two loops and two tails
    const loopGeo = cached('pmLoop', () => new THREE.TorusGeometry(0.2, 0.065, 8, 18));
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(loopGeo, ribbon); loop.position.set(side * 0.2, 0.24 + BH + 0.28, BL * 0.29); loop.rotation.set(0, Math.PI / 2, side * 0.5); loop.scale.set(1, 1, 1); body.add(loop);
      const tail = box(0.12, 0.03, 0.42, ribbon, side * 0.16, 0.24 + BH + 0.12, BL * 0.29 + 0.25); tail.rotation.y = side * 0.5; tail.rotation.x = 0.35;
    }
    const knot = new THREE.Mesh(cached('pmKnot', () => new THREE.SphereGeometry(0.1, 10, 8)), ribbon); knot.position.set(0, 0.24 + BH + 0.2, BL * 0.29); body.add(knot);
    // Cute round headlights and tail lights
    const head = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: 1.4 });
    for (const x of [-0.42, 0.42]) { const h = new THREE.Mesh(cached('pmLamp', () => new THREE.SphereGeometry(0.1, 12, 8)), head); h.position.set(x, 0.62, BL / 2 + 0.01); h.scale.z = 0.4; body.add(h); }
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0.8 });
    for (const x of [-0.45, 0.45]) box(0.18, 0.1, 0.03, tailMat, x, 0.7, -BL / 2 - 0.01);
    // Four little wheels
    const wheelPart = TRL.part('wheels', custom.wheels), wheels = [];
    for (const z of [0.72, -0.72]) for (const side of [-1, 1]) {
      const wh = makeWheel(0.24, 0.2, wheelPart, z > 0); wh.position.set(side * (BW / 2 + 0.06), 0.24, z); wh.userData.front = z > 0; wh.userData.side = side; g.add(wh); wheels.push(wh);
    }
    const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), M.shadow);
    sh.rotation.x = -Math.PI / 2; sh.scale.set(2.1, 3.2, 1); sh.position.y = 0.025; sh.renderOrder = -1; g.add(sh);
    g.userData = { wheels, tailMat, flames: [], neon: null, rotor: null, tailRotor: null, flags: null, thrusters: null, body, exhausts: [],
      len: 2.3, wid: 1.4, def, paintMat: wrap, wheelR: 0.24 };
    return g;
  }

  function build(def, custom, opts = {}) {
    const M = mats();
    custom = custom || TRL.defaultCustom();
    if (def.shape.heliOnly) return buildHeli(def, custom);
    if (def.shape.wheelOnly) return buildWheelCar(def, custom);
    if (def.shape.trainOnly) return buildTrain(def, custom);
    if (def.shape.presentOnly) return buildPresent(def, custom);
    const s = def.shape;
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);

    const paint = TRL.part('paint', custom.paint);
    const color = paint.color || def.color;
    const finish = paint.color ? paint.finish : s.gloss ? 'gloss' : (def.id === 'obsidiangt' || s.matte ? 'matte' : (TRL.RARITY[def.rarity].rank >= 2 ? 'metallic' : 'gloss'));
    const paintMat = paintMaterial(color, finish);
    // Two-tone paints (Festive Wrap): second colour on the roof, spoilers, arches and add-ons; body stays the main colour
    const paint2Mat = paint.color2 ? paintMaterial(paint.color2, finish) : paintMat;
    const trimColor = s.trim || (s.chrome ? '#dfe3ea' : '#16171a');
    const trimMat = s.chrome ? M.chrome : new THREE.MeshStandardMaterial({ color: trimColor, metalness: 0.9, roughness: 0.25,
      emissive: s.glowTrim ? trimColor : '#000', emissiveIntensity: s.glowTrim ? 0.5 : 0 });

    const kit = custom.kit;
    const wideAdd = (kit === 'wide' || kit === 'legend') ? 0.12 : 0;
    const W = s.wid;

    const sporty = TRL.RARITY[def.rarity].rank >= 2 && !s.heli;
    const bodyGeo = s.smooth ? cached('sbody_' + def.id, () => smoothBody(s, W))
      : cached('body_' + def.id, () => extrude(bodyShape(s), W - 0.16, 0.08,
      { y0: s.clear + 0.3, y1: s.belt + 0.3, top: 0.1, ends: sporty ? 0.22 : 0.1, half: s.len / 2 + 0.1 }));
    const bodyMesh = new THREE.Mesh(bodyGeo, paintMat); body.add(bodyMesh);

    // Lower dark sill line for depth
    const sill = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon);
    sill.scale.set(W + 0.01, 0.1, s.len * 0.8); sill.position.y = s.clear + 0.07; if (!s.smooth) body.add(sill);

    // Cabin glass
    const tint = TRL.part('tint', custom.tint);
    const glassMat = new THREE.MeshStandardMaterial({ color: tint.color, metalness: 0.9, roughness: 0.05, transparent: true, opacity: tint.op });
    const cabGeo = s.smooth ? cached('scab_' + def.id, () => smoothCabin(s, W))
      : cached('cab_' + def.id, () => extrude(cabinShape(s), W * 0.8, 0.07, { y0: s.belt, y1: s.roof, top: 0.22, ends: 0, half: 99 }));
    const cab = new THREE.Mesh(cabGeo, glassMat);
    // Convertibles: the roof parts live in roofG (hinged at the back of the cabin, so it can fold away) and the
    // open-top parts in openG; TRL.isOpen picks which one shows. Cars that can't change keep the old behaviour.
    const open = TRL.isOpen(def);
    const roofG = new THREE.Group(), openG = new THREE.Group();
    const roofPivot = new THREE.Vector3(0, s.belt, -s.len / 2 + s.len * s.cab[0] + s.rakeR);
    roofG.position.copy(roofPivot); body.add(roofG); body.add(openG);
    const toRoof = m => { m.position.sub(roofPivot); roofG.add(m); };
    if (s.convCap) { toRoof(cab); roofG.visible = !open; openG.visible = open; }
    else if (!s.convertible) body.add(cab);
    if (paint.color2) { // two-tone wrap: green hood stripe and side skirts on the red body
      const tl = topLine(s);
      addStrip(body, tl.slice(0, 2), 0, W * 0.6, paint2Mat);
      for (const side of [-1, 1]) {
        const sk = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paint2Mat);
        sk.scale.set(0.04, (s.belt - s.clear) * 0.35, s.len * 0.78); sk.position.set(side * (W / 2 + 0.01), s.clear + 0.12 + (s.belt - s.clear) * 0.175, 0); body.add(sk);
      }
    }
    // Roof panel in paint color
    const x0 = -s.len / 2 + s.len * s.cab[0] + s.rakeR, x1 = -s.len / 2 + s.len * s.cab[1] - s.rakeF;
    const roof = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), s.softTop && s.convertible || s.classic ? new THREE.MeshStandardMaterial({ color: s.softTop, roughness: 0.9 }) : paint2Mat);
    roof.scale.set(W * 0.64, 0.05, Math.max(0.2, x1 - x0) * 0.9); roof.position.set(0, s.roof + 0.045, (x0 + x1) / 2);
    let softQuarters = null;
    if (roof.material.roughness === 0.9) { // fabric soft-top: thicker, slightly wider, with fabric rear quarters closing the back of the cabin
      roof.scale.set(W * 0.76, 0.09, Math.max(0.2, x1 - x0) * 0.98);
      softQuarters = [];
      for (const side of [-1, 1]) { const q = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), roof.material); q.scale.set(0.05, s.roof - s.belt, (x1 - x0) * 0.45); q.position.set(side * W * 0.37, (s.roof + s.belt) / 2, x0 + (x1 - x0) * 0.2); softQuarters.push(q); }
      const bw = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), roof.material); bw.scale.set(W * 0.74, s.roof - s.belt, 0.05); bw.position.set(0, (s.roof + s.belt) / 2, x0 - 0.02); softQuarters.push(bw);
    }
    if (s.smooth) body.add(new THREE.Mesh(cached('sroof_' + def.id, () => smoothCabin(s, W, 1.012, 0.2, 0.82, Math.PI * 0.3, Math.PI * 0.7)), paint2Mat)); // curved painted roof
    else if (s.convCap) { toRoof(roof); if (softQuarters) softQuarters.forEach(toRoof); }
    else if (!s.convertible) body.add(roof);
    // Pillar between windows (B pillar)
    const pillar = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
    pillar.scale.set(W * 0.75 + 0.16, (s.roof - s.belt) * 0.85, 0.08); pillar.position.set(0, (s.roof + s.belt) / 2, (x0 + x1) / 2 - 0.1); if (s.convCap) toRoof(pillar); else if (!s.smooth && !s.convertible) body.add(pillar);

    // Headlights
    const front = s.len / 2, rear = -s.len / 2;
    const genericFrom = body.children.length; // smooth bodies swap the generic lights, grille, tail and diffuser for curved ones
    const hy = s.clear + s.nose * 0.72;
    const headMat = s.iceLights ? (M.ice || (M.ice = new THREE.MeshStandardMaterial({ color: '#dff4ff', emissive: '#7cc8ff', emissiveIntensity: 2.2 }))) : M.head;
    if (s.lights === 'vert') {
      // Vertical LED headlight stacks beside the grille
      for (const side of [-1, 1]) {
        const hv = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), headMat);
        hv.scale.set(0.1, s.nose * 0.55, 0.06); hv.position.set(side * (W / 2 - 0.12), s.clear + s.nose * 0.5, front - 0.04); body.add(hv);
        const hh = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), headMat);
        hh.scale.set(0.3, 0.05, 0.06); hh.position.set(side * (W / 2 - 0.3), s.clear + s.nose * 0.78, front - 0.04); body.add(hh);
      }
    } else if (s.lights === 'bar') {
      const hb = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), headMat);
      hb.scale.set(W * 0.86, 0.05, 0.06); hb.position.set(0, hy, front - 0.06); body.add(hb);
    } else {
      for (const side of [-1, 1]) {
        const n = s.lights === 'dual' ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const hl = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), headMat);
          if (s.lights === 'slim') { hl.scale.set(0.5, 0.05, 0.3); hl.position.set(side * (W / 2 - 0.36), hy, front - 0.18); hl.rotation.y = side * 0.3; }
          else { hl.scale.set(0.2, 0.12, 0.08); hl.position.set(side * (W / 2 - 0.25 - k * 0.24), hy, front - 0.05); }
          body.add(hl);
        }
      }
    }
    // Grille / intake
    const grille = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
    grille.scale.set(W * 0.6, Math.max(0.08, s.nose * 0.32), 0.06); grille.position.set(0, s.clear + 0.14, front - 0.01); body.add(grille);
    if (s.bigGrille) {
      // Huge chrome grille with horizontal slats, full-size-SUV style
      const gh = s.nose * 0.62, gw = W * 0.66, gy = s.clear + 0.12 + gh / 2;
      const frame = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome);
      frame.scale.set(gw + 0.08, gh + 0.08, 0.05); frame.position.set(0, gy, front + 0.005); body.add(frame);
      const inner = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
      inner.scale.set(gw, gh, 0.05); inner.position.set(0, gy, front + 0.02); body.add(inner);
      for (let k = 0; k < 6; k++) {
        const slat = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome);
        slat.scale.set(gw, 0.035, 0.04); slat.position.set(0, gy - gh / 2 + (k + 0.5) * gh / 6, front + 0.045); body.add(slat);
      }
    }
    if (s.steps) {
      // Chrome running boards
      for (const side of [-1, 1]) {
        const step = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome);
        step.scale.set(0.18, 0.05, s.len * 0.42); step.position.set(side * (W / 2 + 0.06), s.clear - 0.05, -0.05); body.add(step);
      }
    }
    // Front badge
    const badge = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: logoTex(), transparent: true }));
    badge.scale.set(0.24, 0.24, 1); badge.position.set(0, s.clear + s.nose * 0.62 + 0.02, front + 0.002);
    badge.rotation.x = -0.2; body.add(badge);

    // Tail lights
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0.8 });
    const ty = s.clear + s.tail * 0.8;
    if (s.tail_l === 'vert') {
      // Tall vertical light blades running up the rear corners
      for (const side of [-1, 1]) {
        const tv = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), tailMat);
        tv.scale.set(0.09, (s.roof - s.clear) * 0.62, 0.05); tv.position.set(side * (W / 2 - 0.1), s.clear + (s.roof - s.clear) * 0.5, rear - 0.01); body.add(tv);
      }
    } else if (s.tail_l === 'bar') {
      const tb = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), tailMat);
      tb.scale.set(W * 0.92, 0.06, 0.05); tb.position.set(0, ty, rear - 0.01); body.add(tb);
    } else if (s.tail_l === 'x') {
      for (const side of [-1, 1]) for (const r of [-0.5, 0.5]) {
        const tx = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), tailMat);
        tx.scale.set(0.36, 0.045, 0.05); tx.position.set(side * (W / 2 - 0.32), ty, rear - 0.01); tx.rotation.z = r; body.add(tx);
      }
    } else {
      for (const side of [-1, 1]) {
        const tp = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), tailMat);
        tp.scale.set(0.34, 0.14, 0.05); tp.position.set(side * (W / 2 - 0.3), ty, rear - 0.01); body.add(tp);
      }
    }
    // Diffuser + exhausts
    const diff = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon);
    diff.scale.set(W * 0.8, 0.16, 0.2); diff.position.set(0, s.clear + 0.1, rear + 0.05); body.add(diff);
    const exhausts = [];
    const exX = TRL.RARITY[def.rarity].rank >= 3 ? [-0.18, 0.18] : [-(W / 2 - 0.4), W / 2 - 0.4];
    for (const ex of exX) {
      if (!def.electric) { // electric cars have no tailpipes
        const pipe = new THREE.Mesh(cached('pipe', () => new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10).rotateX(Math.PI / 2)), M.chrome);
        pipe.position.set(ex, s.clear + 0.14, rear - 0.02); body.add(pipe);
      }
      exhausts.push(new THREE.Vector3(ex, s.clear + 0.14, rear - 0.12));
    }

    if (s.smooth) {
      body.children.splice(genericFrom).forEach(o => o.parent = null);
      const sect = smoothSect(s, W), P = Math.PI;
      const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); body.add(m); return m; };
      // Sharp slanted LED headlights wrapping the nose corners
      for (const side of [-1, 1]) {
        add(cached('swHeadH' + side + def.id, () => smoothPatch(s, W, front - 0.52, front - 0.1, side > 0 ? -0.02 * P : 0.84 * P, side > 0 ? 0.16 * P : 1.02 * P, 1.01, 10)), M.dark);
        add(cached('swHead' + side + def.id, () => smoothPatch(s, W, front - 0.46, front - 0.14, side > 0 ? 0.08 * P : 0.86 * P, side > 0 ? 0.14 * P : 0.92 * P, 1.016, 10)), headMat);
      }
      // Dark lower intake across the nose, and a body-colour lip
      add(cached('swBumper' + def.id, () => smoothPatch(s, W, front - 0.52, front, -1.1 * P, 0.1 * P, 1.043, 14)), paintMat); // big front bumper
      add(cached('swIntake' + def.id, () => smoothPatch(s, W, front - 0.34, front - 0.02, -0.82 * P, -0.18 * P, 1.055, 10)), M.dark);
      add(cached('swGrille' + def.id, () => smoothPatch(s, W, front - 0.16, front - 0.04, -0.05 * P, 1.05 * P, 1.006, 6)), M.dark); // slim upper grille band across the nose
      for (const side of [-1, 1]) add(cached('swVent' + side + def.id, () => smoothPatch(s, W, front - 0.42, front - 0.24, side > 0 ? -0.22 * P : -0.92 * P, side > 0 ? -0.08 * P : -0.78 * P, 1.056, 8)), M.dark);
      // Full-width tail light band wrapping the rounded tail, and a dark diffuser below
      add(cached('swTail' + def.id, () => smoothPatch(s, W, rear, rear + 0.16, 0.14 * P, 0.86 * P, 1.012, 10)), tailMat);
      add(cached('swDiff' + def.id, () => smoothPatch(s, W, rear, rear + 0.3, -0.9 * P, -0.1 * P, 1.008, 10)), M.carbon);
      // Dark side sills between the wheels
      for (const side of [-1, 1]) add(cached('swSill' + side + def.id, () => smoothPatch(s, W, -s.len * 0.22, s.len * 0.2, side > 0 ? -0.2 * P : -0.88 * P, side > 0 ? -0.12 * P : -0.8 * P, 1.012, 12)), M.carbon);
      // Big flared wheel arches: dark arch liners hugging each wheel
      const wbz = s.len * 0.32;
      for (const z of [wbz, -wbz]) for (const side of [-1, 1]) {
        const cc = sect(z), arch = new THREE.Mesh(cached('swArch', () => new THREE.TorusGeometry(1, 0.045, 8, 22, Math.PI).rotateY(Math.PI / 2)), M.carbon);
        arch.scale.set(1, s.wheelR + 0.07, s.wheelR + 0.09); arch.position.set(side * (cc.hw - 0.04), s.wheelR, z); body.add(arch);
      }
      // Badge on the nose
      const c = sect(front - 0.2); badge.position.set(0, c.top + 0.012, front - 0.2); badge.rotation.set(-Math.PI / 2 + 0.35, 0, 0); badge.scale.set(0.2, 0.2, 1); body.add(badge);
      // Small mirrors on the doors
      for (const side of [-1, 1]) {
        const mr = new THREE.Mesh(cached('swMirror', () => new THREE.SphereGeometry(0.1, 12, 8)), paintMat);
        const zc = -s.len / 2 + s.len * s.cab[1] - 0.15, cc = sect(zc);
        mr.scale.set(0.9, 0.55, 1.2); mr.position.set(side * (cc.hw * 0.84), s.belt + 0.06, zc); body.add(mr);
      }
    }

    // Model-specific details
    if (s.trim) {
      const tl = topLine(s);
      addStrip(body, tl, W / 2 - 0.12, 0.05, trimMat, 0.01);
      addStrip(body, tl, -(W / 2 - 0.12), 0.05, trimMat, 0.01);
      const side = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), trimMat);
      side.scale.set(W + 0.02, 0.035, s.len * 0.55); side.position.set(0, s.clear + 0.32, 0); body.add(side);
    }
    if (s.scoops) {
      for (const side of [-1, 1]) {
        const sc = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
        sc.scale.set(0.04, 0.22, 0.7); sc.position.set(side * (W / 2 - 0.03), s.clear + 0.38, -0.25); sc.rotation.y = side * 0.12; body.add(sc);
      }
    }
    let thrusters = null;
    if (s.hyperion) {
      // White mesh side vents behind the front wheels, silver blade on the nose, LED slits
      const ventMat = new THREE.MeshStandardMaterial({ color: '#e9edf2', metalness: 0.6, roughness: 0.3 });
      for (const side of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          const v = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), ventMat);
          v.scale.set(0.02, 0.03, 0.55); v.position.set(side * (W / 2 + 0.005), s.clear + 0.2 + k * 0.06, 0.55 - k * 0.04); body.add(v);
        }
        const slit = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), headMat);
        slit.scale.set(0.34, 0.025, 0.05); slit.position.set(side * (W / 2 - 0.45), s.clear + 0.13, front - 0.02); slit.rotation.z = side * 0.12; body.add(slit);
      }
      const blade = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), trimMat);
      blade.scale.set(W * 0.95, 0.02, 0.1); blade.position.set(0, s.clear - 0.01, front - 0.05); body.add(blade);
      // Hover thrusters under the car (glow when flying)
      thrusters = [];
      const tMat = new THREE.MeshBasicMaterial({ map: glowTex(), color: '#6fd0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      for (const z of [s.len * 0.32, -s.len * 0.32]) for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(cached('thrRing', () => new THREE.CylinderGeometry(0.28, 0.32, 0.08, 16)), M.carbon);
        ring.position.set(side * (W / 2 - 0.45), s.clear - 0.02, z * 0.75); body.add(ring);
        const glow = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), tMat);
        glow.rotation.x = Math.PI / 2; glow.scale.set(0.9, 0.9, 1); glow.position.set(side * (W / 2 - 0.45), s.clear - 0.07, z * 0.75); body.add(glow);
        const jet = new THREE.Mesh(cached('jet', () => new THREE.ConeGeometry(0.22, 1, 12, 1, true).translate(0, -0.5, 0)), tMat);
        jet.position.set(side * (W / 2 - 0.45), s.clear - 0.06, z * 0.75); body.add(jet);
        thrusters.push(glow, jet);
      }
      thrusters.mat = tMat;
    }
    if (s.dominus) {
      // Gold V creases on the hood, gold-edged front intakes and splitter, glowing badge strip
      const goldM = trimMat;
      const hz0 = front - 0.35, hz1 = front - s.hood + 0.2, hy0 = s.clear + s.nose + 0.06, hy1 = s.belt + s.clear * 0.3 + 0.02;
      for (const side of [-1, 1]) {
        addStrip(body, [[hz0, hy0], [hz1, hy1]], side * 0.32, 0.035, goldM, 0.015);
        addStrip(body, [[hz0 - 0.15, hy0 + 0.02], [hz1 + 0.3, hy1 - 0.01]], side * 0.62, 0.03, goldM, 0.015);
        const intake = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
        intake.scale.set(0.5, 0.14, 0.05); intake.position.set(side * (W / 2 - 0.42), s.clear + 0.12, front - 0.02); intake.rotation.z = side * 0.25; body.add(intake);
        const edge = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), goldM);
        edge.scale.set(0.56, 0.025, 0.06); edge.position.set(side * (W / 2 - 0.42), s.clear + 0.21, front - 0.01); edge.rotation.z = side * 0.25; body.add(edge);
        const fang = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), goldM);
        fang.scale.set(0.025, 0.2, 0.06); fang.position.set(side * 0.38, s.clear + 0.14, front - 0.01); fang.rotation.z = side * -0.5; body.add(fang);
      }
      // Big angular ice-blue LED eyes
      const hy = s.clear + s.nose * 0.72;
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), headMat);
        eye.scale.set(0.7, 0.06, 0.08); eye.position.set(side * (W / 2 - 0.42), hy + 0.03, front - 0.12); eye.rotation.set(0, side * 0.35, side * -0.18); body.add(eye);
        const drl = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), headMat);
        drl.scale.set(0.035, 0.18, 0.06); drl.position.set(side * (W / 2 - 0.12), hy - 0.06, front - 0.22); drl.rotation.z = side * 0.4; body.add(drl);
      }
      // Raised center power bulge on the hood
      const hb = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paint2Mat);
      const hl = Math.hypot(hz0 - hz1, hy1 - hy0);
      hb.scale.set(0.5, 0.07, hl * 0.85); hb.position.set(0, (hy0 + hy1) / 2 + 0.03, (hz0 + hz1) / 2); hb.rotation.x = Math.atan2(hy1 - hy0, hz0 - hz1); body.add(hb);
      const lip = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), goldM);
      lip.scale.set(W * 0.9, 0.025, 0.12); lip.position.set(0, s.clear - 0.01, front - 0.04); body.add(lip);
    }
    if (s.blower) {
      // Chrome supercharger poking through the long hood
      const hz = front - s.hood * 0.45, hy = s.clear + (s.nose + s.belt) / 2 + 0.05;
      const base = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
      base.scale.set(0.62, 0.12, 0.7); base.position.set(0, hy + 0.04, hz); body.add(base);
      const blower = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome);
      blower.scale.set(0.5, 0.18, 0.55); blower.position.set(0, hy + 0.18, hz); body.add(blower);
      const scoop = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark);
      scoop.scale.set(0.42, 0.16, 0.22); scoop.position.set(0, hy + 0.34, hz + 0.12); scoop.rotation.x = -0.15; body.add(scoop);
      for (const side of [-1, 1]) {
        const pulley = new THREE.Mesh(cached('pulley', () => new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12).rotateX(Math.PI / 2)), M.chrome);
        pulley.position.set(side * 0.14, hy + 0.14, hz + 0.3); body.add(pulley);
      }
    }
    if (s.muscleStripes && custom.decal === 'none' && !TRL.part('paint', custom.paint).color) {
      // Factory hood-to-trunk stripes in black
      const sm = new THREE.MeshStandardMaterial({ color: '#111214', metalness: 0.4, roughness: 0.35 });
      const tl = topLine(s);
      for (const off of [-0.24, 0.24]) { addStrip(body, tl.slice(0, 2), off, 0.2, sm); addStrip(body, tl.slice(2), off, 0.2, sm); }
    }
    if (s.pickup) {
      // Open bed behind the cab: dark floor, raised side walls and a tailgate
      const bedTop = s.belt + s.clear * 0.3, bz0 = rear + 0.08, bz1 = x0 - 0.12, bl = bz1 - bz0, bc = (bz0 + bz1) / 2;
      const floor = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon);
      floor.scale.set(W * 0.86, 0.04, bl); floor.position.set(0, bedTop + 0.02, bc); body.add(floor);
      for (const side of [-1, 1]) { const w = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paint2Mat); w.scale.set(0.1, 0.34, bl); w.position.set(side * (W / 2 - 0.05), bedTop + 0.17, bc); body.add(w); }
      for (const z of [bz0, bz1]) { const w = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paint2Mat); w.scale.set(W - 0.02, 0.34, 0.08); w.position.set(0, bedTop + 0.17, z); body.add(w); }
      if (s.xmasTree) { // Christmas tree standing in the bed with a star and baubles
        const pine = new THREE.MeshStandardMaterial({ color: '#1d6a36', roughness: 0.8 });
        [[0.62, 0.8, 0.45], [0.48, 0.7, 0.9], [0.32, 0.6, 1.3]].forEach(([r, h, y]) => { const c = new THREE.Mesh(cached('tr' + r, () => new THREE.ConeGeometry(r, h, 10)), pine); c.position.set(0, bedTop + y, bc); body.add(c); });
        const star = new THREE.Mesh(cached('trStar', () => new THREE.OctahedronGeometry(0.14)), new THREE.MeshStandardMaterial({ color: '#ffd23a', emissive: '#ffb800', emissiveIntensity: 1.2 }));
        star.position.set(0, bedTop + 1.68, bc); body.add(star);
        ['#ff3b3b', '#4aa8ff', '#ffd23a', '#ff7ae0', '#ffffff', '#ff3b3b'].forEach((col, k) => { const a = k * 2.1, h = 0.45 + (k % 3) * 0.38, r = 0.5 - (k % 3) * 0.14;
          const b = new THREE.Mesh(cached('bauble', () => new THREE.SphereGeometry(0.07, 8, 6)), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 })); b.position.set(Math.cos(a) * r, bedTop + h, bc + Math.sin(a) * r); body.add(b); });
      }
    }
    if (s.festiveLights) { // a string of coloured bulbs along the body and bed
      const cols = ['#ff3b3b', '#39e07a', '#ffd23a', '#4aa8ff'].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 }));
      const by = s.belt + s.clear * 0.3 + 0.36;
      for (const side of [-1, 1]) for (let k = 0; k < 14; k++) {
        const z = -s.len / 2 + 0.2 + k * (s.len - 0.4) / 13, onBed = z < x0;
        const b = new THREE.Mesh(cached('bulb', () => new THREE.SphereGeometry(0.045, 6, 5)), cols[k % 4]);
        b.position.set(side * (W / 2 + 0.01), onBed ? by + Math.sin(k) * 0.03 : s.belt - 0.02 + (k % 2) * 0.05, z); body.add(b);
      }
      for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(cached('bulb', () => new THREE.SphereGeometry(0.045, 6, 5)), cols[k % 4]); b.position.set(-W * 0.32 + k * W * 0.09, s.roof + 0.08, x1 - 0.05); body.add(b); }
    }
    // Christmas event cars
    const B = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), mat); m.scale.set(w, h, d); m.position.set(x, y, z); body.add(m); return m; };
    if (s.snowmobile) {
      const ski = new THREE.MeshStandardMaterial({ color: '#202228', metalness: 0.6, roughness: 0.3 });
      for (const side of [-1, 1]) {
        B(0.22, 0.05, 1.7, ski, side * 0.55, 0.06, front - 0.7);
        const tip = B(0.22, 0.05, 0.4, ski, side * 0.55, 0.16, front + 0.22); tip.rotation.x = -0.6;
        B(0.06, 0.4, 0.06, M.chrome, side * 0.55, 0.3, front - 0.6);
      }
      const ws = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshStandardMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.45, metalness: 0.5, roughness: 0.05 }));
      ws.scale.set(W * 0.7, 0.5, 0.04); ws.position.set(0, s.belt + 0.55, x1 + 0.25); ws.rotation.x = -0.5; body.add(ws);
      B(W * 0.5, 0.12, s.len * 0.3, M.dark, 0, s.belt + 0.32, (x0 + x1) / 2 - 0.2); // seat
    }
    if (s.gingerbread) {
      const icing = new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.6 });
      const tl = topLine(s);
      for (const off of [-0.42, 0.42]) { addStrip(body, tl.slice(0, 2), off * W, 0.07, icing); addStrip(body, tl.slice(2), off * W, 0.07, icing); }
      for (const side of [-1, 1]) for (let k = 0; k < 9; k++) { // wavy icing along the sides
        B(0.03, 0.06, 0.26, icing, side * (W / 2 + 0.005), s.belt - 0.06 + (k % 2) * 0.07, -s.len * 0.38 + k * s.len * 0.095);
      }
      const gum = ['#ff3b3b', '#39e07a', '#ffd23a', '#4aa8ff'];
      gum.forEach((c, k) => { const g2 = new THREE.Mesh(cached('gum', () => new THREE.SphereGeometry(0.09, 10, 8)), new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 }));
        g2.position.set(0, s.roof + 0.1, x0 + (x1 - x0) * (0.15 + k * 0.23)); g2.scale.y = 0.7; body.add(g2); });
    }
    if (s.elfkart) {
      const cane = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }), red = new THREE.MeshStandardMaterial({ color: '#d61f2c', roughness: 0.4 });
      for (const side of [-1, 1]) for (let k = 0; k < 5; k++) B(0.06, 0.06 + k * 0.1, 0.06, k % 2 ? cane : red, side * W * 0.35, s.tail + 0.25 + k * 0.05, rear + 0.2);
      B(W * 0.85, 0.05, 0.3, red, 0, s.tail + 0.62, rear + 0.2); // candy cane spoiler
      for (let k = 0; k < 6; k++) B(W * 0.86 / 6 * 0.5, 0.055, 0.31, cane, -W * 0.43 + (k + 0.5) * W * 0.86 / 6, s.tail + 0.625, rear + 0.2);
      const bell = new THREE.Mesh(cached('bell', () => new THREE.SphereGeometry(0.11, 10, 8)), new THREE.MeshStandardMaterial({ color: '#e8b64a', metalness: 1, roughness: 0.2 }));
      bell.position.set(0, s.clear + s.nose + 0.08, front - 0.05); body.add(bell);
    }
    if (s.reindeer) {
      const antler = new THREE.MeshStandardMaterial({ color: '#d9c49a', roughness: 0.7 });
      const rz = (x0 + x1) / 2;
      for (const side of [-1, 1]) {
        const main = B(0.06, 0.6, 0.06, antler, side * 0.3, s.roof + 0.32, rz); main.rotation.z = -side * 0.35;
        for (let k = 0; k < 3; k++) { const tine = B(0.045, 0.28, 0.045, antler, side * (0.36 + k * 0.06), s.roof + 0.3 + k * 0.13, rz + 0.06); tine.rotation.z = -side * 1.0; tine.rotation.x = 0.3; }
      }
      const nose = new THREE.Mesh(cached('rdNose', () => new THREE.SphereGeometry(0.16, 14, 10)), new THREE.MeshStandardMaterial({ color: '#ff1a1a', emissive: '#ff1a1a', emissiveIntensity: 1.8 }));
      nose.position.set(0, s.clear + s.nose * 0.6, front + 0.12); body.add(nose);
    }
    if (s.sleigh) {
      const gold = new THREE.MeshStandardMaterial({ color: '#e8b64a', metalness: 1, roughness: 0.2 });
      for (const side of [-1, 1]) {
        B(0.08, 0.08, s.len * 0.95, gold, side * W * 0.42, 0.08, 0);
        const curl = new THREE.Mesh(cached('slCurl', () => new THREE.TorusGeometry(0.35, 0.045, 8, 16, Math.PI * 1.3).rotateY(Math.PI / 2)), gold);
        curl.position.set(side * W * 0.42, 0.42, front - 0.1); curl.rotation.x = 0.4; body.add(curl);
        for (const z of [-1, 0, 1]) B(0.05, 0.3, 0.05, gold, side * W * 0.42, 0.22, z * s.len * 0.3);
      }
      const sack = new THREE.Mesh(cached('sack', () => new THREE.SphereGeometry(0.55, 12, 10)), new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: 0.9 }));
      sack.scale.set(1.1, 0.9, 1); sack.position.set(0, s.belt + 0.45, rear + 0.75); body.add(sack);
      ['#39e07a', '#4aa8ff', '#ffd23a'].forEach((c, k) => B(0.32, 0.3, 0.32, new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }), (k - 1) * 0.38, s.belt + 0.2, rear + 0.35));
    }
    if (s.convertible || s.convCap) {
      // Open top: a low raked windshield and a steering wheel (in openG for cars that can switch)
      const og = s.convCap ? openG : body;
      const ws = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshStandardMaterial({ color: '#cfe6ff', metalness: 0.6, roughness: 0.05, transparent: true, opacity: 0.25 }));
      ws.scale.set(W * 0.8, 0.34, 0.02); ws.position.set(0, s.belt + 0.18, x1 + 0.05); ws.rotation.x = -0.45; og.add(ws);
      const wood = s.classic ? new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: 0.5 }) : M.chrome; // wood-rimmed wheel on the Classic
      const sw = new THREE.Mesh(cached('vsw', () => new THREE.TorusGeometry(0.17, 0.02, 6, 18)), wood); sw.position.set(-W * 0.2, s.belt + 0.22, x1 - 0.25); sw.rotation.x = -1.0; og.add(sw);
      if (s.classic) {
        // Cream bench seat and the folded vinyl top tucked under a boot cover behind it
        const bench = new THREE.MeshStandardMaterial({ color: '#c9a77a', roughness: 0.7 });
        const sb = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), bench); sb.scale.set(W * 0.74, 0.2, 0.12); sb.position.set(0, s.belt + 0.14, x0 + 0.2); og.add(sb);
        const boot = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshStandardMaterial({ color: s.softTop, roughness: 0.9 }));
        boot.scale.set(W * 0.7, 0.12, 0.36); boot.position.set(0, s.belt + 0.1, x0 - 0.12); og.add(boot);
      }
      if (s.rollHoops) for (const side of [-1, 1]) { // SpeedR roll hoops behind the two seats
        const hoop = new THREE.Mesh(cached('hoop', () => new THREE.TorusGeometry(0.17, 0.025, 6, 14, Math.PI)), M.carbon); hoop.position.set(side * W * 0.22, s.belt + 0.05, x0 + 0.15); og.add(hoop);
      }
    }
    if (s.classic) {
      // Wide chrome egg-crate grille
      for (let r = 0; r < 3; r++) { const b = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome); b.scale.set(W * 0.6, 0.025, 0.04); b.position.set(0, s.clear + 0.2 + r * 0.1, front + 0.035); body.add(b); }
      for (let c = 0; c < 7; c++) { const b = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome); b.scale.set(0.025, 0.22, 0.04); b.position.set(-W * 0.3 + c * W * 0.1, s.clear + 0.3, front + 0.035); body.add(b); }
    }
    if (s.smallFins) for (const side of [-1, 1]) { // subtle rear tailfins along the rear fenders
      const fin = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paintMat);
      fin.scale.set(0.05, 0.1, 0.9); fin.position.set(side * (W / 2 - 0.1), s.clear + s.tail + 0.04, rear + 0.5); fin.rotation.x = 0.1; body.add(fin);
    }
    if (s.aggroGrille) { // SpeedR: wide dark trapezoid grille and lower splitter
      const gr = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark); gr.scale.set(W * 0.62, s.nose * 0.38, 0.05); gr.position.set(0, s.clear + s.nose * 0.32, front + 0.02); body.add(gr);
      const sp = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon); sp.scale.set(W * 0.9, 0.035, 0.18); sp.position.set(0, s.clear + 0.02, front - 0.02); body.add(sp);
    }
    if (s.vintage) {
      // 1950s details: big round chrome-ringed headlights, chrome bumpers, side spear and tall tail fins
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(cached('vRing', () => new THREE.TorusGeometry(0.15, 0.035, 8, 20)), M.chrome); ring.position.set(side * (W / 2 - 0.3), s.clear + s.nose * 0.7, front + 0.02); body.add(ring);
        const lamp = new THREE.Mesh(cached('vLamp', () => new THREE.SphereGeometry(0.14, 14, 10)), headMat); lamp.scale.z = 0.4; lamp.position.set(side * (W / 2 - 0.3), s.clear + s.nose * 0.7, front + 0.01); body.add(lamp);
        const spear = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome); spear.scale.set(0.03, 0.04, s.len * 0.7); spear.position.set(side * (W / 2 + 0.005), s.clear + (s.belt - s.clear) * 0.55, -0.1); body.add(spear);
      }
      for (const z of [front + 0.04, rear - 0.04]) { const bp = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome); bp.scale.set(W * 1.02, 0.12, 0.12); bp.position.set(0, s.clear + 0.16, z); body.add(bp); }
      const grillV = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome); grillV.scale.set(W * 0.5, 0.14, 0.04); grillV.position.set(0, s.clear + s.nose * 0.45, front + 0.03); body.add(grillV);
    }
    if (s.candycane) {
      // Dual kidney grille with chrome surrounds
      for (const side of [-1, 1]) {
        const kid = new THREE.Mesh(cached('kidney', () => new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16).rotateX(Math.PI / 2)), M.dark); kid.scale.set(1, 1.35, 1); kid.position.set(side * 0.16, s.clear + s.nose * 0.62, front + 0.03); body.add(kid);
        const sur = new THREE.Mesh(cached('kidRing', () => new THREE.TorusGeometry(0.13, 0.022, 6, 20)), M.chrome); sur.scale.set(1, 1.35, 1); sur.position.set(side * 0.16, s.clear + s.nose * 0.62, front + 0.05); body.add(sur);
        // Angel-eye halo headlights in frosty ice-blue
        const halo = new THREE.MeshStandardMaterial({ color: '#dff4ff', emissive: '#7fd4ff', emissiveIntensity: 2.4 });
        for (const k of [0, 1]) { const ring = new THREE.Mesh(cached('angel', () => new THREE.TorusGeometry(0.08, 0.016, 6, 18)), halo); ring.position.set(side * (W / 2 - 0.27 - k * 0.2), s.clear + s.nose * 0.74, front + 0.02); body.add(ring); }
        // Wide lower air intakes and hood power bulges
        const intake = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.dark); intake.scale.set(0.42, 0.14, 0.05); intake.position.set(side * (W / 2 - 0.35), s.clear + 0.12, front + 0.02); body.add(intake);
        addStrip(body, topLine(s).slice(0, 2), side * 0.28, 0.14, paintMat, 0.025); // subtle hood power bulges
      }
      // Candy cane red: roof, twin stripes over the hood and boot, and a red band along each side (factory paint only)
      if (!paint.color) {
        const red = new THREE.MeshStandardMaterial({ color: '#d4141f', metalness: 0.35, roughness: 0.25 });
        roof.material = red; const rf = body.children.find(o => o === roof); if (!rf) body.add(roof);
        const tl = topLine(s);
        for (const off of [-0.09, 0.09]) { addStrip(body, tl.slice(0, 2), off, 0.12, red, 0.085); addStrip(body, tl.slice(2), off, 0.12, red, 0.085); }
        paintMat.metalness = 0.08; paintMat.roughness = 0.18; // bright Alpine White gloss
        // Two candy canes lying flat on the roof, hooks curling outward
        for (const side of [-1, 1]) {
          const cc = candyCane((x1 - x0) * 0.85, 0.045, 0.1); cc.rotation.z = -Math.PI / 2; // hook curls down over the front of the roof
          cc.position.set(side * W * 0.18, s.roof + 0.1, (x0 + x1) / 2 - 0.08); body.add(cc);
        }
        // Candy canes laid flat against both doors (hook curling up)
        for (const side of [-1, 1]) {
          const cc = candyCane(s.len * 0.42, 0.035, 0.08); cc.rotation.z = -Math.PI / 2; cc.position.set(side * (W / 2 + 0.02), s.clear + (s.belt - s.clear) * 0.78, -0.1); body.add(cc);
        }
        for (const side of [-1, 1]) {
          const band = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), red);
          band.scale.set(0.03, 0.14, s.len * 0.82); band.position.set(side * (W / 2 + 0.005), s.clear + (s.belt - s.clear) * 0.45, -0.05); body.add(band);
        }
      }
      const lip = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon); lip.scale.set(W * 0.7, 0.035, 0.12); lip.position.set(0, s.clear + s.tail + 0.03, rear + 0.1); lip.rotation.x = 0.3; body.add(lip);
    }
    if (s.pumpkin) {
      // Jack-o-lantern face glowing on the nose
      const faceTex = cached('pumpkinFace', () => TRL.canvasTex(256, 128, (g, w, h) => {
        g.fillStyle = '#1a0800'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#ffd23a'; g.shadowColor = '#ff9a00'; g.shadowBlur = 18;
        const poly = pts => { g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); };
        poly([[36, 56], [70, 14], [96, 56]]); poly([[160, 56], [186, 14], [220, 56]]); poly([[116, 68], [128, 52], [140, 68]]);
        poly([[26, 80], [52, 100], [72, 84], [96, 108], [128, 88], [160, 108], [184, 84], [204, 100], [230, 80], [206, 122], [50, 122]]);
      }));
      const face = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: faceTex }));
      face.scale.set(W * 0.8, s.nose * 0.56, 1); face.position.set(0, s.clear + s.nose * 0.44, front + 0.1); body.add(face); // just ahead of the rounded nose
      // Pumpkin ribs running over the hood, roof line and deck
      const ribMat = new THREE.MeshStandardMaterial({ color: '#b84200', metalness: 0.3, roughness: 0.4 });
      const tl = topLine(s);
      for (const off of [-0.72, -0.36, 0.36, 0.72]) { addStrip(body, tl.slice(0, 2), off * W / 2, 0.07, ribMat); addStrip(body, tl.slice(2), off * W / 2, 0.07, ribMat); }
      // Deep pumpkin grooves running down both sides, so it reads as a round ribbed pumpkin
      const sideH = s.belt - 0.06;
      for (const side of [-1, 1]) for (const z of [-0.2, -0.07, 0.07, 0.2]) { // between the wheels
        const rib = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), ribMat);
        rib.scale.set(0.04, sideH, 0.07); rib.position.set(side * (W / 2 + 0.01), s.clear + 0.06 + sideH / 2, z * s.len); body.add(rib);
      }
      // Curly green stem and two leaves on the roof
      const stemMat = new THREE.MeshStandardMaterial({ color: '#3f6b1f', roughness: 0.7 });
      const rz = (x0 + x1) / 2;
      const stem = new THREE.Mesh(cached('pStem', () => new THREE.CylinderGeometry(0.07, 0.11, 0.42, 7)), stemMat);
      stem.position.set(0, s.roof + 0.24, rz); stem.rotation.x = -0.35; body.add(stem);
      const curl = new THREE.Mesh(cached('pCurl', () => new THREE.TorusGeometry(0.12, 0.025, 6, 14, Math.PI * 1.5)), stemMat);
      curl.position.set(0, s.roof + 0.46, rz - 0.12); curl.rotation.y = Math.PI / 2; body.add(curl);
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(cached('pLeaf', () => new THREE.SphereGeometry(0.2, 8, 5)), stemMat);
        leaf.scale.set(1, 0.12, 0.55); leaf.position.set(side * 0.2, s.roof + 0.1, rz + 0.04); leaf.rotation.z = side * 0.3; body.add(leaf);
      }
    }
    if (s.roofScoop) {
      const rs = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon);
      rs.scale.set(0.42, 0.16, 0.7); rs.position.set(0, s.roof + 0.14, (x0 + x1) / 2 - 0.2); body.add(rs);
    }
    if (s.fin) {
      const fin = new THREE.Mesh(cached('fin', () => {
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(1.4, 0); sh.lineTo(0.1, 0.32); sh.closePath();
        return extrude(sh, 0.03, 0.01);
      }), paint2Mat);
      fin.position.set(0, s.roof - 0.02, rear + s.len * (s.cab[0]) + 0.3); fin.rotation.y = Math.PI; body.add(fin);
    }
    if (s.rack) {
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.chrome);
        rail.scale.set(0.05, 0.06, (x1 - x0) * 0.9); rail.position.set(side * W * 0.32, s.roof + 0.12, (x0 + x1) / 2); body.add(rail);
      }
    }
    if (s.ducktail && custom.spoiler === 'none') {
      const dt = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paint2Mat);
      dt.scale.set(W * 0.9, 0.06, 0.3); dt.position.set(0, s.clear + s.tail + 0.02, rear + 0.2); dt.rotation.x = 0.25; body.add(dt);
    }
    let rotor = null, tailRotor = null, flags = null, roofHeli = null;
    if (s.heli) {
      // The roof helicopter wears the paint chosen for the Taundie Monarch Helicopter, once you own it
      const hc = (TRL.state && TRL.state.custom && TRL.state.custom.heli) || TRL.defaultCustom();
      const hp = TRL.part('paint', hc.paint);
      const hparts = makeHeli(hp.color ? paintMaterial(hp.color, hp.finish) : new THREE.MeshStandardMaterial({ color: '#f2f2f4', metalness: 0.3, roughness: 0.25 }), glassMat);
      const heli = hparts.heli, gold = hparts.gold; rotor = hparts.rotor; tailRotor = hparts.tailRotor;
      heli.position.set(0, s.roof + 0.75, -0.6);
      heli.scale.setScalar(0.62);
      body.add(heli); roofHeli = heli;

      // Gold crown hood ornament (it is the Monarch, after all)
      const crown = new THREE.Group();
      const band = new THREE.Mesh(cached('crownBand', () => new THREE.CylinderGeometry(0.13, 0.11, 0.09, 12, 1, true)), gold);
      crown.add(band);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        const spike = new THREE.Mesh(cached('crownSpike', () => new THREE.ConeGeometry(0.035, 0.12, 6)), gold);
        spike.position.set(Math.cos(a) * 0.12, 0.1, Math.sin(a) * 0.12); crown.add(spike);
        const gem = new THREE.Mesh(cached('crownGem', () => new THREE.SphereGeometry(0.022, 6, 4)), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ff2a4a' : '#3fb8ff' }));
        gem.position.set(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12); crown.add(gem);
      }
      crown.position.set(0, s.clear + s.nose + 0.12, front - 0.45); crown.scale.setScalar(1.3);
      body.add(crown);

      // Royal flags on the front fenders
      flags = [];
      const flagMat = new THREE.MeshStandardMaterial({ color: '#7a1020', side: THREE.DoubleSide, roughness: 0.6 });
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(cached('flagPole', () => new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6)), M.chrome);
        pole.position.set(side * (W / 2 - 0.15), s.clear + s.nose + 0.3, front - 0.35); body.add(pole);
        const flag = new THREE.Group();
        const cloth = new THREE.Mesh(cached('flagCloth', () => new THREE.PlaneGeometry(0.34, 0.2).translate(0, 0, -0.17).rotateY(Math.PI / 2)), flagMat);
        flag.add(cloth);
        const trimF = new THREE.Mesh(cached('flagTrim', () => new THREE.PlaneGeometry(0.34, 0.04).translate(0, -0.1, -0.17).rotateY(Math.PI / 2)), gold);
        flag.add(trimF);
        flag.position.set(side * (W / 2 - 0.15), s.clear + s.nose + 0.48, front - 0.35);
        body.add(flag); flags.push(flag);
      }

      // Gold pinstripe down both sides
      for (const side of [-1, 1]) {
        const pin = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), gold);
        pin.scale.set(0.012, 0.035, s.len * 0.86); pin.position.set(side * (W / 2 - 0.02), s.belt - 0.05, 0); body.add(pin);
      }
    }

    // Body kit
    if (kit !== 'stock') {
      const kitMat = kit === 'legend' ? trimMat.clone() : M.carbon;
      if (kit === 'legend') { kitMat.color.set('#e3ac38'); kitMat.metalness = 1; kitMat.roughness = 0.2; }
      const split = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), kitMat);
      split.scale.set(W + wideAdd * 2, 0.04, 0.32); split.position.set(0, s.clear - 0.02, front - 0.08); body.add(split);
      for (const side of [-1, 1]) {
        const skirt = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), kitMat);
        skirt.scale.set(0.08, 0.1, s.len * 0.5); skirt.position.set(side * (W / 2 + wideAdd), s.clear + 0.03, 0); body.add(skirt);
      }
      if (kit === 'street' || kit === 'legend') {
        const hoodScoop = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon);
        const hz = front - s.hood * 0.55;
        hoodScoop.scale.set(0.5, 0.08, 0.5); hoodScoop.position.set(0, s.clear + (s.nose + s.belt) / 2 + 0.06, hz); body.add(hoodScoop);
      }
      if (kit === 'legend') {
        for (const side of [-1, 1]) {
          const can = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), kitMat);
          can.scale.set(0.3, 0.03, 0.18); can.position.set(side * (W / 2 + 0.05), s.clear + 0.2, front - 0.25); can.rotation.z = side * -0.3; body.add(can);
        }
      }
    }
    // Wheel arches/flares for widebody
    const wb = s.len * (s.heli ? 0.36 : 0.32);
    const wheelZ = [wb, -wb];
    if (s.heli) wheelZ.push(-wb + 1.3);
    if ((wideAdd || s.flares) && !s.smooth) {
      // Bulging wheel arches; built-in muscular haunches on cars with flares
      const big = s.flares && !wideAdd;
      for (const z of [wb, -wb]) for (const side of [-1, 1]) {
        const fl = new THREE.Mesh(cached('flare', () => new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)), paint2Mat);
        if (big) { fl.scale.set(0.34, s.wheelR * 1.4, s.wheelR * (z < 0 ? 1.7 : 1.45)); fl.position.set(side * (W / 2 - 0.1), s.clear + s.wheelR * 0.85, z); }
        else { fl.scale.set(0.24, s.wheelR * 1.25, s.wheelR * 1.25); fl.position.set(side * (W / 2 + 0.02), s.clear + s.wheelR * 0.75, z); }
        body.add(fl);
      }
    }

    // Spoiler
    const sp = custom.spoiler;
    const deckY = s.clear + s.tail;
    if (sp === 'lip') {
      const lp = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paint2Mat);
      lp.scale.set(W * 0.85, 0.05, 0.18); lp.position.set(0, deckY + 0.03, rear + 0.12); lp.rotation.x = 0.3; body.add(lp);
    } else if (sp === 'duck') {
      const dt = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), paint2Mat);
      dt.scale.set(W * 0.9, 0.08, 0.38); dt.position.set(0, deckY + 0.06, rear + 0.24); dt.rotation.x = 0.35; body.add(dt);
    } else if (sp !== 'none' || s.wing) {
      const kind = sp === 'none' ? 'gt' : sp;
      const wingMat = kind === 'twin' ? M.carbon : (s.wing && sp === 'none' ? M.carbon : paint2Mat);
      const h = kind === 'swan' ? 0.45 : 0.35;
      const wing = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), wingMat);
      wing.scale.set(W * 0.95, 0.05, 0.42); wing.position.set(0, deckY + h, rear + 0.35); wing.rotation.x = 0.12; body.add(wing);
      if (kind === 'twin') {
        const w2 = wing.clone(); w2.position.y += 0.18; w2.position.z += 0.05; w2.scale.z = 0.3; body.add(w2);
      }
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.carbon);
        post.scale.set(0.05, h, 0.14);
        post.position.set(side * W * 0.28, deckY + h / 2 + (kind === 'swan' ? 0.15 : 0), rear + 0.38);
        if (kind === 'swan') { post.scale.y = h * 0.6; post.position.y = deckY + h * 0.7; }
        body.add(post);
        const ep = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), wingMat);
        ep.scale.set(0.03, 0.22 + (kind === 'twin' ? 0.18 : 0), 0.5); ep.position.set(side * W * 0.475, deckY + h + 0.04 + (kind === 'twin' ? 0.09 : 0), rear + 0.36); body.add(ep);
      }
    }

    // Decals
    const dec = custom.decal;
    if (dec === 'stripes' || dec === 'legend') {
      const sm = new THREE.MeshStandardMaterial({ color: dec === 'legend' ? '#e3ac38' : (isLight(color) ? '#111' : '#f4f4f4'), metalness: 0.4, roughness: 0.3 });
      const tl = topLine(s);
      const roofLine = [[x1 + s.rakeF * 0.15, s.roof + 0.02], [x0 + 0.05, s.roof + 0.02]];
      // No Legend Livery stripes on top of convertibles (the side livery still shows)
      if (!(dec === 'legend' && (s.convCap || s.convertible))) for (const off of [-0.2, 0.2]) {
        addStrip(body, tl.slice(0, 2), off, 0.22, sm); addStrip(body, tl.slice(2), off, 0.22, sm);
        if (s.convCap) { const n = body.children.length; addStrip(body, roofLine, off, 0.22, sm, 0.07); body.children.slice(n).forEach(toRoof); }
        else if (!s.convertible) addStrip(body, roofLine, off, 0.22, sm, 0.07);
      }
    }
    if (['flames', 'number', 'logo', 'bolt', 'legend'].includes(dec)) {
      const t = decalTex(dec, color, custom.number);
      const dm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), dm);
        let len = dec === 'number' ? 0.9 * 4 : s.len * 0.72, z = dec === 'number' ? 0 : 0.1;
        if (dec === 'legend') {
          // Legend Livery starts just behind the front wheel so it never cuts into it, and stops at the tail
          const front = wb - s.wheelR - 0.12, back = -s.len / 2 + 0.06;
          len = Math.min(len, front - back); z = front - len / 2;
        }
        p.scale.set(len, len / 4, 1);
        p.position.set(side * (W / 2 + 0.085), s.clear + (s.belt - s.clear) * 0.55, z);
        p.rotation.y = side * Math.PI / 2;
        if (side < 0) { p.scale.x *= -1; }
        body.add(p);
      }
    }

    // Wheels
    const wheelPart = TRL.part('wheels', custom.wheels);
    const wheels = [];
    const ww = 0.3 + (wideAdd ? 0.05 : 0);
    for (const z of (s.noWheels ? [] : wheelZ)) for (const side of [-1, 1]) {
      const wp = custom.wheels === 'stock' && s.candycane ? { rim: '#f2f2f2', spokes: 10 } : custom.wheels === 'stock' && s.vintage ? { rim: '#e3e6ea', spokes: 14 } : wheelPart;
      const wh = makeWheel(s.wheelR, ww, wp, z > 0);
      if (s.candycane && custom.wheels === 'stock') { // peppermint-swirl centre cap
        const cap = new THREE.Mesh(cached('pepCap', () => new THREE.CylinderGeometry(1, 1, 1, 16).rotateZ(Math.PI / 2)), new THREE.MeshBasicMaterial({ map: pepTex() }));
        cap.scale.set(ww * 1.12, s.wheelR * 0.2, s.wheelR * 0.2); wh.userData.spin.add(cap);
      }
      if (s.classic && custom.wheels === 'stock') { // chrome hubcaps
        const hub = new THREE.Mesh(cached('hubcap', () => new THREE.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2)), M.chrome);
        hub.scale.set(ww * 1.08, s.wheelR * 0.5, s.wheelR * 0.5); wh.userData.spin.add(hub);
      }
      if (s.vintage) { // whitewall tyres
        const ww2 = new THREE.Mesh(cached('wwall', () => new THREE.TorusGeometry(1, 0.12, 6, 24).rotateY(Math.PI / 2)), new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.8 }));
        ww2.scale.set(ww * 1.06, s.wheelR * 0.78, s.wheelR * 0.78); wh.userData.spin.add(ww2);
      }
      wh.position.set(side * (s.smooth ? smoothSect(s, W)(z).hw - 0.13 : W / 2 - 0.08 + wideAdd), s.wheelR, z);
      wh.userData.front = z > 0; wh.userData.side = side;
      g.add(wh); wheels.push(wh);
    }

    // Neon underglow
    const neonPart = TRL.part('neon', custom.neon);
    let neon = null;
    if (neonPart.color) {
      neon = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({
        map: glowTex(), color: neonPart.color === 'rainbow' ? '#ff00aa' : neonPart.color, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false }));
      neon.rotation.x = -Math.PI / 2; neon.scale.set(W * 2.2, s.len * 1.5, 1); neon.position.y = 0.04;
      neon.userData.rainbow = neonPart.color === 'rainbow';
      g.add(neon);
      const strip = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshBasicMaterial({ color: neon.material.color }));
      strip.scale.set(W * 0.9, 0.02, s.len * 0.7); strip.position.y = s.clear - 0.02; g.add(strip);
      neon.userData.strip = strip;
    }

    // Soft shadow
    if (!opts.noShadow) {
      const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), M.shadow);
      sh.rotation.x = -Math.PI / 2; sh.scale.set(W * 1.7, s.len * 1.25, 1); sh.position.y = 0.025; sh.renderOrder = -1;
      g.add(sh);
    }

    // Nitro flames
    const flames = [];
    for (const ex of exhausts) {
      const f = new THREE.Group();
      const outer = new THREE.Mesh(cached('flame', () => new THREE.ConeGeometry(0.14, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), M.flame);
      const inner = new THREE.Mesh(cached('flame', () => new THREE.ConeGeometry(0.14, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), M.flameCore);
      inner.scale.set(0.5, 0.5, 0.55);
      f.add(outer); f.add(inner); f.position.copy(ex); f.visible = false;
      g.add(f); flames.push(f);
    }

    if (s.hover) body.position.y = s.hover; // hovers just above the ground (no wheels)
    g.userData = { conv: s.convCap ? { roofG, openG, open } : null, wheels, tailMat, flames, neon, rotor, tailRotor, flags, thrusters, body, exhausts, roofHeli, hover: s.hover || 0, len: s.len, wid: W, def, paintMat, wheelR: s.wheelR };
    return g;
  }

  function isLight(hex) {
    const c = new THREE.Color(hex); return (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) > 0.55;
  }

  /* Simple traffic vehicles */
  const TRAFFIC_COLORS = ['#e6e6e6', '#2a2d33', '#9aa3ad', '#b02020', '#204a8a', '#e0b020', '#3a6b3a', '#6b4a2a', '#f2f2f2'];
  function buildTraffic(kind, rnd) {
    const M = mats();
    const g = new THREE.Group();
    const col = kind === 'taxi' ? '#f4c20d' : TRAFFIC_COLORS[Math.floor(rnd() * TRAFFIC_COLORS.length)];
    const mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.3, roughness: 0.5 });
    let L = 4.4, W = 1.85, H = 1.45;
    if (kind === 'van') { L = 5.2; W = 2.0; H = 2.3; }
    if (kind === 'truck') { L = 9; W = 2.45; H = 3.2; }
    if (kind === 'bus') { L = 11; W = 2.5; H = 3.1; }
    const b = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), mat);
    if (kind === 'truck') {
      const cabM = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), mat);
      cabM.scale.set(W, 2.4, 2.2); cabM.position.set(0, 1.6, L / 2 - 1.1); g.add(cabM);
      const box2 = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshStandardMaterial({ color: '#d9dde3', roughness: 0.7 }));
      box2.scale.set(W, H, L - 2.6); box2.position.set(0, H / 2 + 0.55, -1.2); g.add(box2);
    } else {
      b.scale.set(W, H * (kind === 'car' || kind === 'taxi' ? 0.5 : 0.9), L); b.position.y = 0.3 + b.scale.y / 2; g.add(b);
      const glass = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshStandardMaterial({ color: '#0d1218', metalness: 0.8, roughness: 0.1 }));
      if (kind === 'car' || kind === 'taxi') { glass.scale.set(W * 0.86, H * 0.4, L * 0.5); glass.position.set(0, 0.3 + H * 0.5 + H * 0.2, -0.15); }
      else { glass.scale.set(W * 1.01, H * 0.3, L * 0.92); glass.position.set(0, 0.3 + H * 0.62, 0); }
      g.add(glass);
      if (kind === 'taxi') { const sign = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe680', emissiveIntensity: 0.8 })); sign.scale.set(0.6, 0.18, 0.25); sign.position.set(0, 0.3 + H * 0.95, -0.1); g.add(sign); }
    }
    const tl = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2020, emissiveIntensity: 1 });
    for (const side of [-1, 1]) {
      const t = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), tl);
      t.scale.set(0.3, 0.14, 0.05); t.position.set(side * (W / 2 - 0.25), 0.75, -L / 2 - 0.01); g.add(t);
      const h = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), M.head);
      h.scale.set(0.3, 0.12, 0.05); h.position.set(side * (W / 2 - 0.25), 0.7, L / 2 + 0.01); g.add(h);
    }
    const nWheels = L > 6 ? 3 : 2;
    for (let i = 0; i < nWheels; i++) for (const side of [-1, 1]) {
      const w = new THREE.Mesh(cached('tire', () => new THREE.CylinderGeometry(1, 1, 1, 22).rotateZ(Math.PI / 2)), M.tire);
      const r = L > 6 ? 0.5 : 0.34;
      w.scale.set(0.3, r, r); w.position.set(side * (W / 2 - 0.1), r, L / 2 - 0.9 - i * (L - 1.8) / (nWheels - 1)); g.add(w);
    }
    const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), M.shadow);
    sh.rotation.x = -Math.PI / 2; sh.scale.set(W * 1.6, L * 1.2, 1); sh.position.y = 0.025; g.add(sh);
    g.userData = { len: L, wid: W };
    return g;
  }

  /* Customization case (blue = case 1, red = case 2): rugged hard case with ribbed lid, corner bumpers, latches and a handle */
  const CASE_COLORS = {
    blue: { main: '#2563eb', light: '#5aa2ff', em: '#1d4ed8', dark: '#173a9a', glow: '#7cc8ff', inner: '#bfe6ff' },
    red: { main: '#d11a2a', light: '#ff5a64', em: '#b0121e', dark: '#7a0c16', glow: '#ff7a6a', inner: '#ffd0c8' },
  };
  function buildCase(color) {
    const C = CASE_COLORS[color] || CASE_COLORS.blue;
    const g = new THREE.Group();
    const blue = new THREE.MeshStandardMaterial({ color: C.main, metalness: 0.35, roughness: 0.32 });
    const light = new THREE.MeshStandardMaterial({ color: C.light, metalness: 0.3, roughness: 0.25, emissive: C.em, emissiveIntensity: 0.25 });
    const dark = new THREE.MeshStandardMaterial({ color: C.dark, metalness: 0.4, roughness: 0.4 });
    const B = (w, h, d, m, x, y, z, parent) => { const b = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), m); b.scale.set(w, h, d); b.position.set(x, y, z); (parent || g).add(b); return b; };
    const W = 2.6, D = 1.4, HB = 0.5, HL = 0.36;
    // Lower shell with two raised bands and vertical ribs
    B(W, HB, D, blue, 0, HB / 2 + 0.02, 0);
    for (const y of [0.14, 0.4]) { B(W + 0.06, 0.07, D + 0.06, light, 0, y, 0); }
    for (const x of [-0.85, -0.3, 0.3, 0.85]) for (const z of [-1, 1]) B(0.12, HB, 0.06, dark, x, HB / 2 + 0.02, z * (D / 2 + 0.03));
    // Corner bumpers
    for (const x of [-1, 1]) for (const z of [-1, 1]) B(0.2, HB + HL + 0.04, 0.2, dark, x * (W / 2 - 0.02), (HB + HL) / 2 + 0.02, z * (D / 2 - 0.02));
    // Handle and latches on the front
    B(0.5, 0.06, 0.06, dark, 0, 0.32, D / 2 + 0.12); for (const x of [-0.22, 0.22]) B(0.06, 0.16, 0.12, dark, x, 0.32, D / 2 + 0.07);
    for (const x of [-0.6, 0.6]) B(0.18, 0.2, 0.06, light, x, HB + 0.02, D / 2 + 0.04);
    // Lid on a hinge at the back edge
    const lid = new THREE.Group(); lid.position.set(0, HB + 0.02, -D / 2); g.add(lid);
    B(W, HL, D, blue, 0, HL / 2, D / 2, lid);
    B(W + 0.06, 0.07, D + 0.06, light, 0, 0.08, D / 2, lid);
    for (const x of [-0.95, -0.35, 0.35, 0.95]) B(0.24, 0.06, D * 0.86, light, x, HL + 0.03, D / 2, lid); // raised straps
    B(W * 0.92, 0.04, 0.12, dark, 0, HL + 0.02, D * 0.12, lid); B(W * 0.92, 0.04, 0.12, dark, 0, HL + 0.02, D * 0.88, lid);
    // Glow inside, shown as the lid opens
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTex(), color: C.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), glowMat); glow.scale.set(5, 5, 1); glow.position.set(0, 1.4, 0.2); g.add(glow);
    const inner = new THREE.Mesh(cached('box', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshBasicMaterial({ color: C.inner }));
    inner.scale.set(W - 0.2, 0.02, D - 0.2); inner.position.y = HB + 0.01; g.add(inner);
    const sh = new THREE.Mesh(cached('plane', () => new THREE.PlaneGeometry(1, 1)), mats().shadow); sh.rotation.x = -Math.PI / 2; sh.scale.set(W * 1.5, D * 1.6, 1); sh.position.y = 0.02; g.add(sh);
    g.scale.setScalar(1.4);
    g.userData = { isCase: true, lid, glow, glowMat, wheels: [], len: 3.4, def: { shape: {} } };
    return g;
  }

  return { build, buildTraffic, logoTex, buildCase };
})();
