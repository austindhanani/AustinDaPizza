// Procedural 3D models for every product and decoration, plus shop thumbnails.
(function () {
  'use strict';

  const T = THREE;
  const PI = Math.PI;
  const M = BGS.Models = {};
  const TOP = 0.72; // height of the display pedestal top

  // ---- Caches & helpers --------------------------------------------------
  const geoCache = {};
  const matCache = {};
  function geo(key, fn) { return geoCache[key] || (geoCache[key] = fn()); }

  function mat(color, o) {
    o = o || {};
    const key = color + JSON.stringify(o);
    if (matCache[key]) return matCache[key];
    const m = new T.MeshStandardMaterial({
      color: color,
      roughness: o.r !== undefined ? o.r : 0.55,
      metalness: o.m !== undefined ? o.m : 0.05,
      emissive: o.e ? new T.Color(o.e) : new T.Color(0x000000),
      emissiveIntensity: o.ei !== undefined ? o.ei : 1,
      transparent: !!o.t,
      opacity: o.o !== undefined ? o.o : 1,
      side: o.ds ? T.DoubleSide : T.FrontSide,
      depthWrite: o.t ? false : true
    });
    if (o.map) m.map = o.map;
    if (o.emap) { m.emissiveMap = o.emap; }
    matCache[key] = m;
    return m;
  }
  M.mat = mat;
  function glow(color, ei) { return mat(color, { e: color, ei: ei || 1.4, r: 0.35 }); }
  const gold = function () { return mat('#e8b936', { m: 0.9, r: 0.25 }); };
  const chrome = function () { return mat('#d9dde3', { m: 0.95, r: 0.15 }); };

  function boxG(w, h, d) { return geo('b' + w + ',' + h + ',' + d, function () { return new T.BoxGeometry(w, h, d); }); }
  function cylG(rt, rb, h, s) { s = s || 24; return geo('c' + rt + ',' + rb + ',' + h + ',' + s, function () { return new T.CylinderGeometry(rt, rb, h, s); }); }
  function sphG(r, ws, hs) { return geo('s' + r + ',' + ws, function () { return new T.SphereGeometry(r, ws || 24, hs || 16); }); }
  function torG(R, t, rs, ts) { return geo('t' + R + ',' + t, function () { return new T.TorusGeometry(R, t, rs || 10, ts || 48); }); }
  function coneG(r, h, s) { return geo('k' + r + ',' + h + ',' + s, function () { return new T.ConeGeometry(r, h, s || 16); }); }

  // Box with rounded corners in the XY plane and bevelled Z edges.
  function rboxG(w, h, d, r) {
    return geo('r' + w + ',' + h + ',' + d + ',' + r, function () {
      const b = Math.min(r, d / 4, 0.03);
      const sw = w - 2 * b, sh = h - 2 * b;
      const rr = Math.max(0.002, Math.min(r - b, sw / 2 - 0.001, sh / 2 - 0.001));
      const s = new T.Shape();
      const x = -sw / 2, y = -sh / 2;
      s.moveTo(x + rr, y);
      s.lineTo(x + sw - rr, y);
      s.quadraticCurveTo(x + sw, y, x + sw, y + rr);
      s.lineTo(x + sw, y + sh - rr);
      s.quadraticCurveTo(x + sw, y + sh, x + sw - rr, y + sh);
      s.lineTo(x + rr, y + sh);
      s.quadraticCurveTo(x, y + sh, x, y + sh - rr);
      s.lineTo(x, y + rr);
      s.quadraticCurveTo(x, y, x + rr, y);
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5 });
      g.center();
      g.computeVertexNormals();
      return g;
    });
  }

  function add(parent, g, m, x, y, z, rx, ry, rz) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x || 0, y || 0, z || 0);
    mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    const glowing = m.emissiveIntensity > 0 && m.emissive && m.emissive.getHex() !== 0;
    mesh.castShadow = !m.transparent && !glowing;
    mesh.receiveShadow = !m.transparent;
    parent.add(mesh);
    return mesh;
  }
  M.helpers = { mat: mat, glow: glow, boxG: boxG, cylG: cylG, sphG: sphG, torG: torG, rboxG: rboxG, coneG: coneG, add: add };

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  M.canvasTex = canvasTex;

  function placardTex(def) {
    return canvasTex(256, 72, function (g, w, h) {
      g.fillStyle = '#101320'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffcc33'; g.fillRect(0, h - 6, w, 6);
      g.fillStyle = '#fff';
      g.font = 'bold 26px Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText(def.name.replace('GameVerse ', 'GV '), w / 2, 32);
      g.fillStyle = '#8fd3ff';
      g.font = '20px Arial, sans-serif';
      g.fillText(String(def.year), w / 2, 56);
    });
  }

  function screenTex(sky, ground, accent) {
    return canvasTex(128, 80, function (g, w, h) {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, sky); gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = ground; g.fillRect(0, h - 18, w, 18);
      g.fillStyle = accent;
      for (let i = 0; i < 6; i++) g.fillRect(10 + i * 20, h - 26 - (i % 3) * 8, 12, 8 + (i % 3) * 8);
      g.fillStyle = '#ff4d5a'; g.fillRect(24, h - 30, 8, 12);
      g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(100, 16, 8, 0, PI * 2); g.fill();
    });
  }

  // Self-lit material for in-game screens.
  function screenMat(sky, ground, accent) {
    const tex = screenTex(sky, ground, accent);
    return new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.3 });
  }

  function holoTex(color) {
    return canvasTex(128, 96, function (g, w, h) {
      g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
      g.strokeStyle = color; g.lineWidth = 3;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = color;
      g.font = 'bold 22px Arial';
      g.textAlign = 'center';
      g.fillText('PLAY', w / 2, 40);
      for (let i = 0; i < 5; i++) g.fillRect(16 + i * 20, 70 - i * 6, 12, 14 + i * 6);
    });
  }

  // ---- Shared parts ------------------------------------------------------
  function controller(body, accent, btns) {
    const g = new T.Group();
    const mb = mat(body, { r: 0.45 });
    add(g, rboxG(0.5, 0.24, 0.1, 0.09), mb, 0, 0.05, 0, -PI / 2);
    [-1, 1].forEach(function (s) {
      const grip = add(g, sphG(0.1, 16, 12), mb, s * 0.21, 0.04, 0.1);
      grip.scale.set(1, 0.6, 1.5);
    });
    const dark = mat('#22252c', { r: 0.6 });
    add(g, boxG(0.1, 0.03, 0.032), dark, -0.13, 0.105, -0.02);
    add(g, boxG(0.032, 0.03, 0.1), dark, -0.13, 0.105, -0.02);
    const cols = btns || ['#3ec46d', '#e8434f', '#2f8de4', '#f2c230'];
    [[0, -0.045], [0.045, 0], [0, 0.045], [-0.045, 0]].forEach(function (o, i) {
      add(g, cylG(0.022, 0.022, 0.03, 12), mat(cols[i], { r: 0.3 }), 0.13 + o[0], 0.105, -0.02 + o[1]);
    });
    [-0.06, 0.06].forEach(function (x) {
      add(g, cylG(0.018, 0.018, 0.05, 10), dark, x, 0.12, 0.06);
      add(g, cylG(0.035, 0.035, 0.018, 16), mat(accent, { r: 0.5 }), x, 0.148, 0.06);
    });
    return g;
  }

  function pedestal(def) {
    // Pedestal style follows the price tier.
    const pr = def.price;
    const i = pr <= 350 ? 0 : pr <= 6000 ? 5 : pr <= 200000 ? 10 : pr <= 1800000 ? 14 : 16;
    let base, top, strip = null;
    if (i <= 2) { base = '#4a5263'; top = '#9aa3b5'; }
    else if (i <= 7) { base = '#1f2229'; top = '#3a3f4b'; strip = '#2f8de4'; }
    else if (i <= 12) { base = '#eef1f6'; top = '#ffffff'; strip = '#35e7ff'; }
    else if (i <= 15) { base = '#17121f'; top = '#2a2236'; strip = '#c04dff'; }
    else { base = '#2a2210'; top = '#e8b936'; strip = '#ffd75e'; }
    const g = new T.Group();
    add(g, rboxG(1.22, 0.64, 1.22, 0.08), mat(base, { r: 0.5, m: i > 15 ? 0.4 : 0.1 }), 0, 0.32, 0);
    add(g, rboxG(1.3, 1.3, 0.08, 0.06), i > 15 ? gold() : mat(top, { r: 0.35 }), 0, TOP - 0.04, 0, -PI / 2);
    if (strip) add(g, boxG(1.235, 0.035, 1.235), glow(strip, 1.6), 0, 0.09, 0);
    const plac = new T.Mesh(geo('plac', function () { return new T.PlaneGeometry(0.86, 0.24); }),
      new T.MeshStandardMaterial({ map: placardTex(def), roughness: 0.4, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 }));
    plac.material.emissiveMap = plac.material.map;
    plac.material.emissiveIntensity = 0.35;
    plac.position.set(0, 0.38, 0.612);
    g.add(plac);
    return g;
  }

  function spin(obj, x, y, z) { obj.userData.spin = [x || 0, y || 0, z || 0]; return obj; }
  function bob(obj, amp, speed) { obj.userData.bob = { amp: amp, speed: speed, base: obj.position.y }; return obj; }

  // ---- Product builders --------------------------------------------------
  const builders = {
    gv_ctrl: function (g) {
      add(g, boxG(0.5, 0.04, 0.34), mat('#cfe8ff', { t: true, o: 0.35, r: 0.1 }), 0, TOP + 0.02, 0.05);
      add(g, boxG(0.46, 0.3, 0.03), mat('#cfe8ff', { t: true, o: 0.35, r: 0.1 }), 0, TOP + 0.17, -0.1, -0.35);
      const c = controller('#9da3ad', '#5a606b', ['#5a3cc4', '#c43c6e', '#3c8ec4', '#3cc48a']);
      c.scale.setScalar(1.45);
      c.position.set(0, TOP + 0.24, 0);
      c.rotation.x = 1.0;
      g.add(c);
    },
    gv_1: function (g) {
      const body = mat('#b8bcc6', { r: 0.6 });
      add(g, rboxG(0.82, 0.22, 0.68, 0.05), body, 0, TOP + 0.11, -0.08);
      add(g, cylG(0.22, 0.22, 0.025, 32), mat('#9196a2', { r: 0.5 }), -0.08, TOP + 0.225, -0.12);
      add(g, cylG(0.06, 0.06, 0.03, 16), mat('#7d8290'), -0.08, TOP + 0.235, -0.12);
      add(g, cylG(0.03, 0.03, 0.03, 12), mat('#d63a3a'), 0.28, TOP + 0.23, 0.08);
      add(g, cylG(0.03, 0.03, 0.03, 12), mat('#4a4f5a'), 0.28, TOP + 0.23, -0.04);
      [-0.22, -0.06].forEach(function (x) { add(g, boxG(0.1, 0.05, 0.02), mat('#2a2d33'), x, TOP + 0.09, 0.265); });
      const c = controller('#b8bcc6', '#7d8290');
      c.scale.setScalar(0.85); c.position.set(0.12, TOP, 0.42); c.rotation.y = -0.3;
      g.add(c);
    },
    gv_2: function (g) {
      const body = mat('#17191e', { r: 0.4 });
      add(g, rboxG(0.88, 0.17, 0.62, 0.03), body, 0, TOP + 0.085, -0.08);
      for (let i = 0; i < 5; i++) add(g, boxG(0.8, 0.012, 0.02), mat('#2b2f37'), 0, TOP + 0.175, -0.3 + i * 0.1);
      add(g, boxG(0.6, 0.02, 0.01), glow('#2f8de4', 2), 0, TOP + 0.09, 0.236);
      add(g, boxG(0.04, 0.04, 0.01), glow('#3ec46d', 2), 0.38, TOP + 0.09, 0.236);
      const c = controller('#1c1f25', '#3a3f4b');
      c.scale.setScalar(0.85); c.position.set(-0.1, TOP, 0.42); c.rotation.y = 0.25;
      g.add(c);
    },
    gv_3: function (g) {
      const gloss = mat('#0d0e12', { r: 0.12, m: 0.35 });
      add(g, boxG(0.86, 0.1, 0.62), gloss, 0, TOP + 0.05, -0.08);
      const dome = add(g, cylG(0.31, 0.31, 0.86, 40), gloss, 0, TOP + 0.1, -0.08, 0, 0, PI / 2);
      dome.scale.set(0.36, 1, 1);
      add(g, boxG(0.88, 0.035, 0.02), chrome(), 0, TOP + 0.1, 0.235);
      add(g, cylG(0.018, 0.018, 0.02, 12), glow('#5dff7a', 2.5), 0.35, TOP + 0.06, 0.236, PI / 2);
      const c = controller('#121318', '#30333b', ['#3ec46d', '#e8434f', '#2f8de4', '#f2c230']);
      c.scale.setScalar(0.85); c.position.set(0.15, TOP, 0.42); c.rotation.y = -0.2;
      g.add(c);
    },
    gv_lite: function (g) {
      add(g, boxG(0.5, 0.1, 0.3), mat('#cfd5df'), 0, TOP + 0.05, 0);
      const h = new T.Group();
      h.position.set(0, TOP + 0.33, 0); h.rotation.x = -0.32;
      add(h, rboxG(0.66, 0.38, 0.06, 0.1), mat('#e5e9f0', { r: 0.35 }), 0, 0, 0);
      add(h, boxG(0.42, 0.29, 0.01), mat('#2a2d33'), 0, 0.02, 0.028);
      add(h, new T.PlaneGeometry(0.32, 0.21), screenMat('#7cc6ff', '#3fae55', '#8a5a2b'), 0, 0.02, 0.034);
      const dark = mat('#3a3f4b');
      add(h, boxG(0.08, 0.025, 0.02), dark, -0.25, -0.02, 0.035);
      add(h, boxG(0.025, 0.08, 0.02), dark, -0.25, -0.02, 0.035);
      add(h, cylG(0.022, 0.022, 0.02, 12), mat('#e8434f'), 0.26, 0.0, 0.035, PI / 2);
      add(h, cylG(0.022, 0.022, 0.02, 12), mat('#2f8de4'), 0.22, -0.05, 0.035, PI / 2);
      g.add(h);
    },
    gv_go: function (g) {
      add(g, rboxG(0.7, 0.3, 0.16, 0.04), mat('#2a2d33'), 0, TOP + 0.15, -0.06, -PI / 2);
      add(g, boxG(0.66, 0.18, 0.14), mat('#2a2d33'), 0, TOP + 0.09, -0.04);
      const h = new T.Group();
      h.position.set(0, TOP + 0.38, -0.02); h.rotation.x = -0.18;
      add(h, rboxG(0.6, 0.34, 0.05, 0.03), mat('#1d2026', { r: 0.4 }), 0, 0, 0);
      add(h, rboxG(0.14, 0.34, 0.06, 0.06), mat('#2bb5ff', { r: 0.4 }), -0.37, 0, 0);
      add(h, rboxG(0.14, 0.34, 0.06, 0.06), mat('#ff4d5a', { r: 0.4 }), 0.37, 0, 0);
      add(h, new T.PlaneGeometry(0.5, 0.28), screenMat('#ffb36b', '#6b4bd6', '#ffffff'), 0, 0, 0.027);
      add(h, cylG(0.03, 0.03, 0.03, 12), mat('#22252c'), -0.37, 0.07, 0.04, PI / 2);
      add(h, cylG(0.03, 0.03, 0.03, 12), mat('#22252c'), 0.37, -0.06, 0.04, PI / 2);
      g.add(h);
    },
    gv_4: function (g) {
      add(g, boxG(0.2, 0.78, 0.56), mat('#14161a', { r: 0.3 }), 0, TOP + 0.4, -0.1);
      [-1, 1].forEach(function (s) {
        add(g, rboxG(0.08, 0.82, 0.62, 0.04), mat('#f2f3f5', { r: 0.3 }), s * 0.14, TOP + 0.42, -0.1);
      });
      add(g, boxG(0.02, 0.7, 0.012), glow('#2f8de4', 2.2), 0, TOP + 0.4, 0.185);
      add(g, cylG(0.3, 0.32, 0.03, 32), mat('#14161a'), 0, TOP + 0.015, -0.1);
      const c = controller('#f2f3f5', '#14161a', ['#2f8de4', '#2f8de4', '#2f8de4', '#2f8de4']);
      c.scale.setScalar(0.8); c.position.set(0.28, TOP, 0.38); c.rotation.y = -0.4;
      g.add(c);
    },
    gv_5: function (g) {
      add(g, rboxG(0.18, 0.86, 0.5, 0.05), mat('#121418', { r: 0.25 }), 0, TOP + 0.47, -0.1);
      [-1, 1].forEach(function (s) {
        add(g, rboxG(0.06, 0.98, 0.64, 0.12), mat('#fafbfd', { r: 0.25 }), s * 0.14, TOP + 0.5, -0.1, 0, 0, -s * 0.07);
        add(g, boxG(0.01, 0.8, 0.012), glow('#5ab0ff', 2.4), s * 0.1, TOP + 0.48, 0.16);
      });
      add(g, cylG(0.26, 0.3, 0.05, 32), mat('#fafbfd'), 0, TOP + 0.025, -0.1);
      const c = controller('#fafbfd', '#121418', ['#9aa3b5', '#9aa3b5', '#9aa3b5', '#9aa3b5']);
      c.scale.setScalar(0.8); c.position.set(-0.3, TOP, 0.38); c.rotation.y = 0.4;
      g.add(c);
    },
    gv_6: function (g) {
      const s = 0.56, y = TOP + 0.05 + s / 2;
      add(g, boxG(s, s, s), mat('#2a2f38', { m: 0.6, r: 0.3 }), 0, y, -0.05);
      const e = glow('#35e7ff', 2.2), t = 0.025;
      [-1, 1].forEach(function (a) {
        [-1, 1].forEach(function (b) {
          add(g, boxG(t, s + t, t), e, a * s / 2, y, -0.05 + b * s / 2);
          add(g, boxG(s + t, t, t), e, 0, y + a * s / 2, -0.05 + b * s / 2);
          add(g, boxG(t, t, s + t), e, a * s / 2, y + b * s / 2, -0.05);
        });
      });
      add(g, boxG(0.6, 0.05, 0.05), mat('#2a2f38'), 0, TOP + 0.025, -0.05);
      const plate = add(g, rboxG(0.44, 0.44, 0.04, 0.06), glow('#35e7ff', 1.2), 0, TOP + 0.98, -0.05, -PI / 2);
      bob(spin(plate, 0, 0, 0.8), 0.05, 2);
    },
    gv_7: function (g) {
      add(g, cylG(0.22, 0.26, 0.9, 40), mat('#f4f6fa', { r: 0.2 }), 0, TOP + 0.45, 0);
      add(g, cylG(0.225, 0.225, 0.04, 40), glow('#35e7ff', 2), 0, TOP + 0.7, 0);
      add(g, cylG(0.225, 0.225, 0.04, 40), glow('#35e7ff', 2), 0, TOP + 0.3, 0);
      const ring = new T.Group();
      ring.position.set(0, TOP + 0.55, 0);
      add(ring, torG(0.42, 0.025), glow('#7b5cff', 2), 0, 0, 0, PI / 2 - 0.35);
      spin(ring, 0, 1.2, 0);
      g.add(ring);
    },
    gv_8: function (g) {
      add(g, coneG(0.46, 0.62, 4), mat('#1a1b22', { m: 0.5, r: 0.3 }), 0, TOP + 0.31, 0, 0, PI / 4);
      add(g, coneG(0.47, 0.025, 4), glow('#ff3fd0', 2), 0, TOP + 0.02, 0, 0, PI / 4);
      add(g, sphG(0.05), glow('#ff3fd0', 3), 0, TOP + 0.64, 0);
      const hm = new T.MeshBasicMaterial({ map: holoTex('#ff7be6'), transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false });
      const holo = new T.Mesh(new T.PlaneGeometry(0.6, 0.45), hm);
      holo.position.set(0, TOP + 1.05, 0);
      bob(holo, 0.05, 1.5);
      g.add(holo);
    },
    gv_9: function (g) {
      add(g, cylG(0.4, 0.46, 0.12, 40), mat('#e8ecf2', { r: 0.25 }), 0, TOP + 0.06, 0);
      add(g, torG(0.36, 0.02), glow('#35e7ff', 2), 0, TOP + 0.13, 0, PI / 2);
      const orb = new T.Group();
      orb.position.set(0, TOP + 0.62, 0);
      add(orb, sphG(0.3, 32, 24), mat('#f6f8fc', { r: 0.1, m: 0.2 }), 0, 0, 0);
      add(orb, torG(0.305, 0.022), glow('#35e7ff', 2.4), 0, 0, 0, PI / 2);
      add(orb, sphG(0.06), glow('#35e7ff', 3), 0, 0, 0.29);
      spin(bob(orb, 0.06, 1.6), 0, 0.6, 0);
      g.add(orb);
    },
    gv_10: function (g) {
      const body = mat('#d9dee6', { m: 0.7, r: 0.25 });
      add(g, boxG(0.8, 0.08, 0.4), body, 0, TOP + 0.04, 0);
      [-0.3, 0.3].forEach(function (x) { add(g, rboxG(0.15, 0.9, 0.32, 0.05), body, x, TOP + 0.5, 0); });
      add(g, boxG(0.75, 0.08, 0.34), body, 0, TOP + 0.96, 0);
      const beam = add(g, cylG(0.07, 0.07, 0.8, 20), glow('#5dff7a', 2.6), 0, TOP + 0.5, 0);
      spin(beam, 0, 3, 0);
      add(g, cylG(0.12, 0.12, 0.8, 20), mat('#5dff7a', { t: true, o: 0.25, e: '#5dff7a', ei: 1 }), 0, TOP + 0.5, 0);
    },
    gv_x: function (g) {
      add(g, cylG(0.38, 0.42, 0.08, 6), mat('#15151b', { m: 0.6 }), 0, TOP + 0.04, 0);
      const x = new T.Group();
      x.position.set(0, TOP + 0.55, 0);
      const slab = mat('#22232b', { m: 0.7, r: 0.25 });
      add(x, rboxG(0.95, 0.15, 0.2, 0.06), slab, 0, 0, 0, 0, 0, 0.75);
      add(x, rboxG(0.95, 0.15, 0.2, 0.06), slab, 0, 0, 0, 0, 0, -0.75);
      add(x, boxG(0.8, 0.03, 0.21), glow('#ff3344', 2.2), 0, 0, 0, 0, 0, 0.75);
      add(x, boxG(0.8, 0.03, 0.21), glow('#ff3344', 2.2), 0, 0, 0, 0, 0, -0.75);
      add(x, sphG(0.1), glow('#ff3344', 3), 0, 0, 0);
      spin(x, 0, 0.7, 0);
      g.add(x);
    },
    gv_z: function (g) {
      add(g, boxG(0.7, 0.06, 0.4), mat('#1b1424', { m: 0.6 }), 0, TOP + 0.03, 0);
      const z = new T.Group();
      z.position.set(0, TOP + 0.55, 0);
      const body = mat('#2a1d3a', { m: 0.6, r: 0.3 });
      const e = glow('#c04dff', 2.4);
      add(z, boxG(0.6, 0.14, 0.18), body, 0, 0.33, 0);
      add(z, boxG(0.6, 0.14, 0.18), body, 0, -0.33, 0);
      add(z, boxG(0.82, 0.12, 0.17), body, 0, 0, 0, 0, 0, 0.83);
      add(z, boxG(0.6, 0.025, 0.19), e, 0, 0.33, 0);
      add(z, boxG(0.6, 0.025, 0.19), e, 0, -0.33, 0);
      add(z, boxG(0.8, 0.025, 0.18), e, 0, 0, 0, 0, 0, 0.83);
      bob(z, 0.04, 1.3);
      g.add(z);
    },
    gv_y: function (g) {
      add(g, cylG(0.32, 0.38, 0.1, 8), mat('#101c16', { m: 0.6 }), 0, TOP + 0.05, 0);
      const body = mat('#183027', { m: 0.6, r: 0.3 });
      const e = glow('#3dff9a', 2.4);
      add(g, boxG(0.14, 0.5, 0.14), body, 0, TOP + 0.35, 0);
      add(g, boxG(0.03, 0.46, 0.15), e, 0, TOP + 0.35, 0);
      [-1, 1].forEach(function (s) {
        add(g, boxG(0.12, 0.5, 0.12), body, s * 0.15, TOP + 0.78, 0, 0, 0, -s * 0.6);
        add(g, boxG(0.025, 0.46, 0.13), e, s * 0.15, TOP + 0.78, 0, 0, 0, -s * 0.6);
      });
      const orb = add(g, sphG(0.1), glow('#3dff9a', 3), 0, TOP + 1.15, 0);
      bob(orb, 0.06, 2);
    },
    gv_final: function (g) {
      add(g, cylG(0.36, 0.44, 0.14, 48), gold(), 0, TOP + 0.07, 0);
      const core = new T.Group();
      core.position.set(0, TOP + 0.65, 0);
      add(core, new T.IcosahedronGeometry(0.24, 1), mat('#ffd75e', { m: 0.9, r: 0.2, e: '#ff9d00', ei: 0.4 }), 0, 0, 0);
      const r1 = add(core, torG(0.42, 0.018), glow('#ffd75e', 2), 0, 0, 0, PI / 2);
      const r2 = add(core, torG(0.36, 0.018), glow('#ffffff', 2), 0, 0, 0, 0.6, 0.4, 0);
      const r3 = add(core, torG(0.3, 0.018), glow('#ffb347', 2), 0, 0, 0, -0.6, 0, 0.5);
      spin(r1, 0, 0, 1.4); spin(r2, 1.1, 0.4, 0); spin(r3, 0, 1.6, 0.6);
      spin(core, 0, 0.4, 0);
      bob(core, 0.05, 1.2);
      g.add(core);
      const crystal = add(g, new T.OctahedronGeometry(0.12, 0), mat('#e9f6ff', { e: '#9fdcff', ei: 1.5, r: 0.1, t: true, o: 0.9 }), 0, TOP + 1.22, 0);
      crystal.scale.set(1, 1.6, 1);
      bob(spin(crystal, 0, 1.5, 0), 0.07, 1.7);
    }
  };

  // Headphones on a display stand.
  builders.gv_pulse = function (g) {
    const dark = mat('#1c1f26', { r: 0.4 });
    add(g, cylG(0.2, 0.24, 0.05, 24), dark, 0, TOP + 0.025, 0);
    add(g, cylG(0.03, 0.03, 0.62, 10), mat('#9aa3b5', { m: 0.8, r: 0.3 }), 0, TOP + 0.34, 0);
    const h = new T.Group();
    h.position.set(0, TOP + 0.66, 0);
    const band = new T.Mesh(new T.TorusGeometry(0.27, 0.035, 10, 32, PI), dark);
    band.castShadow = true;
    h.add(band);
    add(h, new T.TorusGeometry(0.27, 0.02, 8, 24, PI * 0.6), glow('#35e7ff', 1.8), 0, 0.012, 0, 0, 0, PI * 0.2);
    [-1, 1].forEach(function (s) {
      add(h, cylG(0.12, 0.12, 0.09, 24), dark, s * 0.28, -0.04, 0, 0, 0, PI / 2);
      add(h, torG(0.09, 0.03, 8, 24), mat('#3a3f4b', { r: 0.9 }), s * 0.23, -0.04, 0, 0, PI / 2, 0);
      add(h, cylG(0.07, 0.07, 0.095, 20), glow('#35e7ff', 1.4), s * 0.285, -0.04, 0, 0, 0, PI / 2);
    });
    g.add(h);
  };

  // GameVerse Project phones: each model gets slimmer, rounder and fancier.
  const PHONE_STYLE = [
    { body: '#2b2f36', screen: ['#7cc6ff', '#3fae55', '#8a5a2b'], lenses: 1 },
    { body: '#e8e8ec', screen: ['#ffb36b', '#6b4bd6', '#ffffff'], lenses: 1 },
    { body: '#3a6ed8', screen: ['#9fe8ff', '#2e7d4f', '#ffe14d'], lenses: 2 },
    { body: '#1d1f24', screen: ['#ff7be6', '#2b1e66', '#35e7ff'], lenses: 3, glow: '#ff3fd0' },
    { body: '#c9a24a', screen: ['#ffd75e', '#8a3d00', '#ffffff'], lenses: 3, glow: '#ffd75e' }
  ];
  ['gv_p1', 'gv_p2', 'gv_p3', 'gv_p4', 'gv_p5'].forEach(function (id, i) {
    builders[id] = function (g) {
      const st = PHONE_STYLE[i];
      add(g, boxG(0.36, 0.06, 0.26), mat('#cfe8ff', { t: true, o: 0.35, r: 0.1 }), 0, TOP + 0.03, 0);
      const ph = new T.Group();
      ph.position.set(0, TOP + 0.44, 0);
      ph.rotation.x = -0.18;
      const h = 0.66 + i * 0.03, w = 0.34;
      add(ph, rboxG(w, h, 0.045, 0.04 + i * 0.015), mat(st.body, { r: 0.3, m: 0.4 }), 0, 0, 0);
      const bez = 0.05 - i * 0.008;
      add(ph, boxG(w - bez, h - bez * 1.6, 0.005), mat('#0b0c10', { r: 0.2 }), 0, 0, 0.024);
      add(ph, new T.PlaneGeometry(w - bez - 0.02, h - bez * 1.6 - 0.03), screenMat(st.screen[0], st.screen[1], st.screen[2]), 0, 0, 0.0275);
      for (let l = 0; l < st.lenses; l++) {
        add(ph, cylG(0.028, 0.028, 0.02, 16), mat('#0b0c10', { r: 0.1, m: 0.6 }), -w / 2 + 0.07, h / 2 - 0.07 - l * 0.065, -0.03, PI / 2);
      }
      if (st.glow) add(ph, boxG(0.006, h - 0.08, 0.05), glow(st.glow, 2), w / 2 + 0.002, 0, 0);
      g.add(ph);
    };
  });

  // GameVerse TechPlayte tablets, shown in landscape on a stand.
  const TABLET_STYLE = ['#b9bcc4', '#2b2f36', '#f2f3f5', '#3a6ed8', '#1d1f24', '#e8e3f8', '#c9a24a'];
  const TABLET_SCREENS = [
    ['#7cc6ff', '#3fae55', '#8a5a2b'], ['#ffb36b', '#6b4bd6', '#ffffff'], ['#9fe8ff', '#2e7d4f', '#ffe14d'],
    ['#ff9f7b', '#22324a', '#5dff7a'], ['#ff7be6', '#2b1e66', '#35e7ff'], ['#b18cff', '#140f36', '#ffffff'], ['#ffd75e', '#8a3d00', '#ffffff']
  ];
  ['gv_ta', 'gv_tb', 'gv_tc', 'gv_tq', 'gv_te', 'gv_tt', 'gv_tr'].forEach(function (id, i) {
    builders[id] = function (g) {
      const metal = mat('#9aa3b5', { m: 0.8, r: 0.3 });
      add(g, boxG(0.5, 0.04, 0.3), metal, 0, TOP + 0.02, -0.05);
      add(g, boxG(0.08, 0.36, 0.04), metal, 0, TOP + 0.2, -0.16, 0.35);
      const tb = new T.Group();
      tb.position.set(0, TOP + 0.42, -0.04);
      tb.rotation.x = -0.32;
      const w = 0.96, h = 0.64, bez = 0.07 - i * 0.008;
      add(tb, rboxG(w, h, 0.04, 0.05 + i * 0.006), mat(TABLET_STYLE[i], { r: 0.3, m: 0.5 }), 0, 0, 0);
      add(tb, boxG(w - bez, h - bez, 0.004), mat('#0b0c10', { r: 0.2 }), 0, 0, 0.021);
      const sc = TABLET_SCREENS[i];
      add(tb, new T.PlaneGeometry(w - bez - 0.03, h - bez - 0.03), screenMat(sc[0], sc[1], sc[2]), 0, 0, 0.0235);
      if (i >= 4) {
        const gc = ['#ff3fd0', '#b18cff', '#ffd75e'][i - 4];
        add(tb, boxG(w + 0.01, 0.012, 0.045), glow(gc, 2), 0, -h / 2, 0);
        add(tb, boxG(w + 0.01, 0.012, 0.045), glow(gc, 2), 0, h / 2, 0);
      }
      g.add(tb);
    };
  });

  // ---- Decoration builders ----------------------------------------------
  const decor = {
    d_plant: function (g) {
      add(g, cylG(0.3, 0.22, 0.45, 24), mat('#c4673f', { r: 0.8 }), 0, 0.225, 0);
      add(g, cylG(0.31, 0.31, 0.06, 24), mat('#a8552f', { r: 0.8 }), 0, 0.45, 0);
      add(g, cylG(0.28, 0.28, 0.02, 24), mat('#3b2a1e', { r: 1 }), 0, 0.47, 0);
      const leaf = mat('#3f9b4b', { r: 0.7 });
      const leaf2 = mat('#57b85f', { r: 0.7 });
      add(g, new T.IcosahedronGeometry(0.32, 0), leaf, 0, 0.85, 0);
      add(g, new T.IcosahedronGeometry(0.24, 0), leaf2, 0.15, 1.1, 0.05);
      add(g, new T.IcosahedronGeometry(0.22, 0), leaf2, -0.14, 1.0, -0.08);
      add(g, new T.IcosahedronGeometry(0.18, 0), leaf, 0.0, 1.3, 0);
    },
    d_bench: function (g) {
      const wood = mat('#a8713f', { r: 0.7 });
      const metal = mat('#30343b', { m: 0.7, r: 0.4 });
      for (let i = 0; i < 3; i++) add(g, boxG(1.4, 0.05, 0.13), wood, 0, 0.45, -0.15 + i * 0.15);
      for (let i = 0; i < 2; i++) add(g, boxG(1.4, 0.12, 0.04), wood, 0, 0.65 + i * 0.17, -0.27, -0.15);
      [-0.6, 0.6].forEach(function (x) {
        add(g, boxG(0.05, 0.45, 0.45), metal, x, 0.22, 0);
        add(g, boxG(0.05, 0.5, 0.05), metal, x, 0.7, -0.26, -0.15);
      });
    },
    d_lamp: function (g) {
      const metal = mat('#2b2e35', { m: 0.8, r: 0.3 });
      add(g, cylG(0.25, 0.28, 0.06, 24), metal, 0, 0.03, 0);
      add(g, cylG(0.025, 0.025, 1.6, 10), metal, 0, 0.85, 0);
      add(g, cylG(0.18, 0.3, 0.35, 24, true), mat('#fff1cf', { e: '#ffd38a', ei: 0.9, r: 0.8 }), 0, 1.75, 0);
      add(g, sphG(0.07), glow('#fff4d6', 3), 0, 1.65, 0);
    },
    d_beanbag: function (g) {
      const b = add(g, sphG(0.5, 24, 16), mat('#e8434f', { r: 0.9 }), 0, 0.3, 0);
      b.scale.set(1, 0.62, 1);
      const back = add(g, sphG(0.38, 20, 14), mat('#e8434f', { r: 0.9 }), 0, 0.55, -0.22);
      back.scale.set(1.1, 0.8, 0.6);
    },
    d_rug: function (g) {
      const tex = canvasTex(256, 256, function (c, w, h) {
        c.fillStyle = '#2b2160'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ffcc33'; c.lineWidth = 12; c.strokeRect(14, 14, w - 28, h - 28);
        c.fillStyle = '#ff3fd0';
        c.beginPath(); c.ellipse(w / 2, h / 2, 80, 46, 0, 0, PI * 2); c.fill();
        c.fillStyle = '#2b2160';
        c.fillRect(76, 118, 40, 14); c.fillRect(89, 105, 14, 40);
        c.beginPath(); c.arc(160, 116, 9, 0, PI * 2); c.arc(178, 134, 9, 0, PI * 2); c.fill();
      });
      add(g, rboxG(1.5, 1.5, 0.03, 0.15), new T.MeshStandardMaterial({ map: tex, roughness: 1 }), 0, 0.016, 0, -PI / 2);
    },
    d_arcade: function (g) {
      const body = mat('#2b1e66', { r: 0.5 });
      add(g, boxG(0.8, 1.9, 0.7), body, 0, 0.95, -0.05);
      [-0.41, 0.41].forEach(function (x) { add(g, boxG(0.03, 1.9, 0.72), mat('#ffcc33', { r: 0.4 }), x, 0.95, -0.05); });
      add(g, boxG(0.8, 0.12, 0.38), mat('#1a1240'), 0, 1.02, 0.42, 0.3);
      add(g, new T.PlaneGeometry(0.62, 0.48), screenMat('#14143c', '#ff3fd0', '#35e7ff'), 0, 1.42, 0.31, -0.25);
      add(g, boxG(0.8, 0.22, 0.05), glow('#ff3fd0', 1.6), 0, 1.8, 0.31);
      add(g, cylG(0.015, 0.015, 0.12, 8), mat('#111'), -0.15, 1.13, 0.44);
      add(g, sphG(0.04), mat('#e8434f'), -0.15, 1.2, 0.44);
      [0.06, 0.16, 0.26].forEach(function (x, i) {
        add(g, cylG(0.03, 0.03, 0.03, 12), glow(['#35e7ff', '#ffcc33', '#5dff7a'][i], 1.2), x, 1.1, 0.42, 0.3);
      });
    },
    d_statue: function (g) {
      add(g, boxG(1.2, 0.4, 1.2), mat('#e6e2da', { r: 0.4 }), 0, 0.2, 0);
      add(g, boxG(1.25, 0.06, 1.25), gold(), 0, 0.42, 0);
      const c = controller('#2f6fe0', '#ffcc33');
      c.scale.setScalar(2.6);
      c.position.set(0, 1.25, 0);
      c.rotation.x = PI / 2 - 0.15;
      spin(c, 0, 0, 0);
      const holder = new T.Group();
      holder.add(c);
      spin(holder, 0, 0.5, 0);
      g.add(holder);
    },
    d_fountain: function (g) {
      add(g, cylG(0.72, 0.76, 0.35, 40), mat('#d8d4cc', { r: 0.5 }), 0, 0.175, 0);
      add(g, cylG(0.62, 0.62, 0.02, 40), mat('#35e7ff', { e: '#1aa6ff', ei: 1.2, r: 0.1, t: true, o: 0.85 }), 0, 0.33, 0);
      add(g, cylG(0.1, 0.14, 0.9, 16), mat('#d8d4cc'), 0, 0.6, 0);
      add(g, cylG(0.3, 0.2, 0.1, 24), mat('#d8d4cc'), 0, 1.05, 0);
      const spray = add(g, coneG(0.28, 0.6, 20), mat('#9fe8ff', { e: '#35e7ff', ei: 1, t: true, o: 0.45 }), 0, 1.35, 0, PI);
      spin(spray, 0, 2, 0);
      add(g, torG(0.7, 0.03), glow('#ff3fd0', 2), 0, 0.36, 0, PI / 2);
    },
    d_trophy: function (g) {
      add(g, boxG(0.7, 0.6, 0.7), mat('#22252c', { r: 0.3, m: 0.3 }), 0, 0.3, 0);
      add(g, boxG(0.5, 0.1, 0.5), gold(), 0, 0.65, 0);
      add(g, cylG(0.05, 0.08, 0.3, 16), gold(), 0, 0.85, 0);
      const pts = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new T.Vector2(0.05 + Math.sin(t * PI * 0.5) * 0.28, t * 0.5)); }
      add(g, new T.LatheGeometry(pts, 32), mat('#e8b936', { m: 0.9, r: 0.2, ds: true }), 0, 1.0, 0);
      [-1, 1].forEach(function (s) { add(g, torG(0.1, 0.02), gold(), s * 0.33, 1.3, 0, 0, 0, 0); });
      const star = add(g, new T.OctahedronGeometry(0.08, 0), glow('#fff4b0', 2.5), 0, 1.7, 0);
      bob(spin(star, 0, 2, 0), 0.05, 2);
    },
    d_holo: function (g) {
      add(g, cylG(0.5, 0.6, 0.2, 40), mat('#15151b', { m: 0.7, r: 0.3 }), 0, 0.1, 0);
      add(g, torG(0.45, 0.025), glow('#35e7ff', 2.5), 0, 0.21, 0, PI / 2);
      const globe = new T.Group();
      globe.position.set(0, 1.0, 0);
      const wire = new T.Mesh(new T.IcosahedronGeometry(0.55, 2), new T.MeshBasicMaterial({ color: 0x35e7ff, wireframe: true, transparent: true, opacity: 0.6 }));
      globe.add(wire);
      add(globe, sphG(0.35, 24, 16), mat('#2a6bff', { e: '#2a6bff', ei: 0.8, t: true, o: 0.55 }), 0, 0, 0);
      spin(bob(globe, 0.05, 1.2), 0, 0.5, 0);
      g.add(globe);
      add(g, cylG(0.05, 0.4, 0.6, 24, true), mat('#35e7ff', { e: '#35e7ff', ei: 1, t: true, o: 0.15, ds: true }), 0, 0.5, 0);
    }
  };

  decor.d_couch = function (g) {
    const fabric = mat('#3d5a8a', { r: 0.95 });
    const cushion = mat('#4b6ba1', { r: 0.95 });
    const wood = mat('#5a3d28', { r: 0.7 });
    add(g, rboxG(2.9, 0.34, 1.0, 0.08), fabric, 0, 0.32, 0);
    add(g, rboxG(2.9, 0.75, 0.26, 0.1), fabric, 0, 0.72, -0.4);
    [-1, 1].forEach(function (s) {
      add(g, rboxG(0.26, 0.62, 1.0, 0.1), fabric, s * 1.4, 0.5, 0);
      add(g, rboxG(1.24, 0.16, 0.74, 0.07), cushion, s * 0.63, 0.56, 0.08);
      add(g, rboxG(1.2, 0.5, 0.16, 0.08), cushion, s * 0.63, 0.86, -0.22, -0.12);
      [-1, 1].forEach(function (t) { add(g, cylG(0.04, 0.03, 0.15, 8), wood, s * 1.36, 0.075, t * 0.4); });
    });
    add(g, rboxG(0.4, 0.4, 0.12, 0.08), mat('#ffcc33', { r: 0.9 }), -1.0, 0.82, -0.15, -0.2, 0.3);
  };

  // ---- Signs and attractions ---------------------------------------------
  function fitText(g, text, maxW, size, font) {
    g.font = font.replace('%s', size);
    while (g.measureText(text).width > maxW && size > 12) { size -= 2; g.font = font.replace('%s', size); }
    return size;
  }

  // Texture for a placed custom sign (each sign gets its own).
  // Greedy word wrap at the current font; words wider than a line are split.
  function wrapLines(g, text, maxW) {
    const lines = [];
    let cur = '';
    String(text).split(/\s+/).filter(Boolean).forEach(function (word) {
      while (g.measureText(word).width > maxW && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && g.measureText(word.slice(0, n)).width > maxW) n--;
        if (cur) { lines.push(cur); cur = ''; }
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      const next = cur ? cur + ' ' + word : word;
      if (cur && g.measureText(next).width > maxW) { lines.push(cur); cur = word; } else cur = next;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [' '];
  }

  // Texture for a placed custom sign (each sign gets its own). Uses the
  // largest font at which the wrapped text fits the board.
  M.signTexture = function (text, color) {
    return canvasTex(512, 256, function (g, w, h) {
      g.fillStyle = '#16193a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = color; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      const maxW = w - 70, maxH = h - 60;
      let size = 110, lines;
      for (; size > 14; size -= 2) {
        g.font = 'bold ' + size + 'px Arial Black, Arial';
        lines = wrapLines(g, text || ' ', maxW);
        if (lines.length * size * 1.08 <= maxH) break;
      }
      g.shadowColor = color; g.shadowBlur = Math.max(6, size / 6);
      lines.forEach(function (l, i) { g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.08); });
    });
  };

  function labelTex(text, bg, fg) {
    return canvasTex(256, 64, function (g, w, h) {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText(g, text, w - 20, 40, 'bold %spx Arial Black, Arial');
      g.fillText(text, w / 2, h / 2 + 2);
    });
  }
  function label(g, text, bg, fg, w, h, x, y, z, ry) {
    const t = labelTex(text, bg, fg);
    return add(g, new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35 }), x, y, z, 0, ry || 0, 0);
  }
  function stripes(a, b, n) {
    const t = canvasTex(128, 64, function (g, w, h) {
      for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * w / n, 0, w / n + 1, h); }
    });
    return new T.MeshStandardMaterial({ map: t, roughness: 0.8, side: T.DoubleSide });
  }
  // Striped canopy on four poles over a 2x1 stall.
  function canopy(g, a, b, h) {
    const pole = mat('#d9dde3', { m: 0.8, r: 0.3 });
    [[-1.35, -0.55], [1.35, -0.55], [-1.35, 0.55], [1.35, 0.55]].forEach(function (p) { add(g, cylG(0.04, 0.04, h, 8), pole, p[0], h / 2, p[1]); });
    const roof = add(g, boxG(3.0, 0.08, 1.4), stripes(a, b, 10), 0, h + 0.1, 0, 0.12);
    add(g, boxG(3.0, 0.22, 0.04), stripes(a, b, 10), 0, h - 0.02, 0.72);
    return roof;
  }
  function wheel(g, x, y, z, r) {
    add(g, cylG(r, r, 0.08, 18), mat('#22252c', { r: 0.8 }), x, y, z, 0, 0, PI / 2);
    add(g, cylG(r * 0.45, r * 0.45, 0.09, 12), mat('#d9dde3', { m: 0.8 }), x, y, z, 0, 0, PI / 2);
  }

  decor.d_sign = function (g) {
    const wood = mat('#6b4a2f', { r: 0.8 });
    [-0.55, 0.55].forEach(function (x) { add(g, boxG(0.08, 1.7, 0.08), wood, x, 0.85, 0); });
    add(g, boxG(1.36, 0.74, 0.08), mat('#2b2f36', { r: 0.5 }), 0, 1.45, 0);
    const t = M.signTexture('OPEN', '#ffcc33');
    const faceMat = new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6 });
    const face = add(g, new T.PlaneGeometry(1.24, 0.62), faceMat, 0, 1.45, 0.045);
    face.name = 'signFace';
    const back = add(g, new T.PlaneGeometry(1.24, 0.62), faceMat, 0, 1.45, -0.045, 0, PI, 0);
    back.name = 'signBack';
    add(g, boxG(1.4, 0.06, 0.4), wood, 0, 0.03, 0);
  };

  decor.d_popcorn = function (g) {
    add(g, boxG(2.2, 0.9, 1.0), stripes('#e8202e', '#ffffff', 12), 0, 0.65, 0);
    add(g, boxG(2.3, 0.06, 1.1), mat('#ffcc33', { r: 0.5 }), 0, 1.13, 0);
    add(g, boxG(1.4, 0.8, 0.8), mat('#e6f6ff', { t: true, o: 0.35, r: 0.05 }), 0, 1.56, 0);
    const corn = mat('#fff3b0', { r: 0.9 });
    for (let i = 0; i < 40; i++) {
      add(g, new T.IcosahedronGeometry(0.07, 0), corn, -0.6 + (i % 10) * 0.13, 1.24 + Math.floor(i / 10) * 0.08, -0.25 + ((i * 7) % 5) * 0.12);
    }
    [-0.8, 0.8].forEach(function (x) { wheel(g, x, 0.2, 0.52, 0.2); wheel(g, x, 0.2, -0.52, 0.2); });
    canopy(g, '#e8202e', '#ffffff', 2.15);
    label(g, 'POPCORN', '#e8202e', '#ffcc33', 1.6, 0.4, 0, 2.5, 0.75);
  };

  decor.d_icecream = function (g) {
    add(g, rboxG(2.2, 1.0, 1.0, 0.15), mat('#ffd1e3', { r: 0.6 }), 0, 0.7, 0);
    add(g, boxG(2.3, 0.08, 1.1), mat('#9fe8ff', { r: 0.5 }), 0, 1.24, 0);
    const scoops = ['#ffb3c7', '#fff1c4', '#7a4a2f', '#a8f0c6', '#c9b3ff'];
    for (let i = 0; i < 5; i++) {
      const x = -0.8 + i * 0.4;
      add(g, coneG(0.08, 0.28, 10), mat('#e0a35a', { r: 0.8 }), x, 1.42, 0.2, PI);
      add(g, sphG(0.1, 14, 10), mat(scoops[i], { r: 0.7 }), x, 1.6, 0.2);
    }
    [-0.8, 0.8].forEach(function (x) { wheel(g, x, 0.2, 0.52, 0.2); wheel(g, x, 0.2, -0.52, 0.2); });
    add(g, cylG(0.04, 0.04, 2.4, 8), mat('#d9dde3', { m: 0.8 }), 0.9, 1.2, -0.3);
    const umb = add(g, coneG(1.1, 0.5, 12), stripes('#ff7bb0', '#ffffff', 12), 0.9, 2.45, -0.3);
    umb.material.side = T.DoubleSide;
    label(g, 'ICE CREAM', '#ff7bb0', '#ffffff', 1.4, 0.35, -0.2, 0.75, 0.51);
  };

  decor.d_pizza = function (g) {
    const wood = mat('#a8713f', { r: 0.7 });
    add(g, boxG(2.4, 1.0, 1.0), wood, 0, 0.5, 0);
    add(g, boxG(2.5, 0.06, 1.1), mat('#e9e3d8', { r: 0.4 }), 0, 1.03, 0);
    const oven = add(g, sphG(0.55, 20, 12), mat('#b5523b', { r: 0.9 }), 0.55, 1.06, -0.1);
    oven.scale.set(1, 0.8, 1);
    add(g, boxG(0.4, 0.28, 0.05), glow('#ff8a2a', 2.2), 0.55, 1.2, 0.4);
    add(g, cylG(0.08, 0.08, 0.5, 10), mat('#5a4a44'), 0.75, 1.65, -0.25);
    add(g, cylG(0.36, 0.36, 0.03, 24), mat('#e9b25a', { r: 0.8 }), -0.6, 1.08, 0.1);
    add(g, cylG(0.32, 0.32, 0.035, 24), mat('#d8452b', { r: 0.8 }), -0.6, 1.09, 0.1);
    for (let i = 0; i < 7; i++) add(g, cylG(0.04, 0.04, 0.04, 10), mat(i % 2 ? '#a8231b' : '#fff1c4'), -0.6 + Math.cos(i) * 0.18, 1.11, 0.1 + Math.sin(i) * 0.18);
    canopy(g, '#2e9e55', '#ffffff', 2.15);
    label(g, 'PIZZA', '#d8452b', '#ffffff', 1.4, 0.4, 0, 2.5, 0.75);
  };

  decor.d_washroom = function (g) {
    const wall = mat('#e8ecf2', { r: 0.7 });
    add(g, boxG(2.9, 2.4, 2.6), wall, 0, 1.2, -0.1);
    add(g, boxG(3.1, 0.15, 2.8), mat('#4a515c', { r: 0.8 }), 0, 2.47, -0.1);
    [[-0.7, '#2f6fe0'], [0.7, '#ff5c9a']].forEach(function (d) {
      add(g, boxG(0.8, 1.8, 0.06), mat(d[1], { r: 0.5 }), d[0], 0.9, 1.21);
      add(g, cylG(0.04, 0.04, 0.06, 10), mat('#d9dde3', { m: 0.9 }), d[0] + 0.28, 0.95, 1.25, PI / 2);
    });
    const tex = canvasTex(256, 96, function (c, w, h) {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      [[64, '#2f6fe0', false], [192, '#ff5c9a', true]].forEach(function (p) {
        c.fillStyle = p[1];
        c.beginPath(); c.arc(p[0], 22, 12, 0, PI * 2); c.fill();
        if (p[2]) { c.beginPath(); c.moveTo(p[0], 38); c.lineTo(p[0] - 20, 74); c.lineTo(p[0] + 20, 74); c.fill(); }
        else c.fillRect(p[0] - 13, 38, 26, 36);
        c.fillRect(p[0] - 10, 74, 7, 18); c.fillRect(p[0] + 3, 74, 7, 18);
      });
      c.fillStyle = '#22252c'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('WC', w / 2, 60);
    });
    add(g, new T.PlaneGeometry(1.6, 0.6), new T.MeshStandardMaterial({ map: tex }), 0, 2.05, 1.205);
  };

  // ---- Kids playground (8x8 tiles) ---------------------------------------
  const PLAY = ['#ff4d4d', '#ffd23f', '#3fa9ff', '#4cd964', '#ff9f1a', '#b05cff', '#ff5cad'];

  // Where kids go to play, in the playground's own coordinates.
  M.PLAY_SPOTS = [
    [-2.6, 3.4], [-4.0, 4.0], [-3.4, 4.6], [3.2, 4.0], [4.4, 1.0], [4.4, 2.6],
    [4.7, 0.5], [-5.0, -2.2], [0, 1.2], [2.4, 2.2], [-0.8, 2.6], [0.8, -0.6]
  ];

  function tower(g, x, z, size, h, colors, roofCol) {
    const half = size / 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c, i) {
      add(g, cylG(0.12, 0.12, h + 1.5, 12), mat(colors[i % colors.length], { r: 0.4 }), x + c[0] * half, (h + 1.5) / 2, z + c[1] * half);
    });
    add(g, boxG(size, 0.16, size), mat('#ffffff', { r: 0.6 }), x, h, z);
    add(g, boxG(size - 0.1, 0.05, size - 0.1), mat(colors[2], { r: 0.8 }), x, h + 0.1, z);
    // Low safety panels with round portholes on two sides
    add(g, boxG(size, 0.7, 0.08), mat(colors[1], { r: 0.5 }), x, h + 0.45, z - half);
    add(g, boxG(0.08, 0.7, size), mat(colors[3], { r: 0.5 }), x - half, h + 0.45, z);
    add(g, cylG(0.18, 0.18, 0.1, 16), mat('#ffffff'), x, h + 0.45, z - half, PI / 2);
    add(g, coneG(size * 0.82, 1.3, 4), mat(roofCol, { r: 0.5 }), x, h + 2.15, z, 0, PI / 4);
    add(g, cylG(0.03, 0.03, 0.9, 6), mat('#d9dde3', { m: 0.8 }), x, h + 3.2, z);
    const flag = add(g, boxG(0.5, 0.3, 0.02), mat(colors[0], { r: 0.6, ds: true }), x + 0.27, h + 3.5, z);
    flag.userData.swing = { amp: 0.25, speed: 3, axis: 'y' };
  }

  // A chute between two points, made of segments so it can curve.
  function chute(g, pts, color, width) {
    const m1 = mat(color, { r: 0.35 });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new T.Vector3().fromArray(pts[i]), b = new T.Vector3().fromArray(pts[i + 1]);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b);
      const seg = new T.Group();
      seg.position.copy(mid);
      seg.lookAt(b);
      add(seg, boxG(width, 0.06, len + 0.04), m1, 0, 0, 0);
      add(seg, boxG(0.06, 0.28, len + 0.04), m1, -width / 2, 0.12, 0);
      add(seg, boxG(0.06, 0.28, len + 0.04), m1, width / 2, 0.12, 0);
      g.add(seg);
    }
  }

  decor.d_playhouse = function (g) {
    const S = 8 * BGS.TILE - 0.2, h = S / 2;
    // Soft rubber floor in bright squares
    const floorTex = canvasTex(256, 256, function (c, w) {
      const n = 8, sz = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        c.fillStyle = PLAY[(i * 3 + j * 2) % PLAY.length];
        c.fillRect(i * sz, j * sz, sz, sz);
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(i * sz + 3, j * sz + 3, sz - 6, sz - 6);
      }
    });
    add(g, boxG(S, 0.06, S), new T.MeshStandardMaterial({ map: floorTex, roughness: 1 }), 0, 0.03, 0);

    // Fence with an entrance gap at the front
    const rail = mat('#ffffff', { r: 0.5 });
    function fenceRun(x1, z1, x2, z2) {
      const len = Math.hypot(x2 - x1, z2 - z1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, ang = Math.atan2(x2 - x1, z2 - z1);
      [0.45, 0.9].forEach(function (y) { add(g, boxG(0.08, 0.1, len), rail, mx, y, mz, 0, ang, 0); });
      const n = Math.max(1, Math.round(len / 0.9));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        add(g, cylG(0.07, 0.07, 1.05, 8), mat(PLAY[i % PLAY.length], { r: 0.4 }), x1 + (x2 - x1) * t, 0.52, z1 + (z2 - z1) * t);
        add(g, sphG(0.11, 10, 8), mat(PLAY[(i + 3) % PLAY.length], { r: 0.4 }), x1 + (x2 - x1) * t, 1.1, z1 + (z2 - z1) * t);
      }
    }
    fenceRun(-h, -h, h, -h); fenceRun(-h, -h, -h, h); fenceRun(h, -h, h, h);
    fenceRun(-h, h, -1.5, h); fenceRun(1.5, h, h, h);

    // Entrance arch
    [-1.5, 1.5].forEach(function (x, i) { add(g, cylG(0.14, 0.14, 3.0, 12), mat(PLAY[i * 2], { r: 0.4 }), x, 1.5, h); });
    const arch = new T.Mesh(new T.TorusGeometry(1.5, 0.12, 10, 32, PI), mat(PLAY[1], { r: 0.4 }));
    arch.position.set(0, 3.0, h); arch.castShadow = true; g.add(arch);
    const signTex = canvasTex(512, 128, function (c, w, hh) {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, hh);
      c.font = '900 76px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const word = 'PLAY ZONE';
      let x = w / 2 - c.measureText(word).width / 2;
      for (let i = 0; i < word.length; i++) {
        c.fillStyle = PLAY[i % PLAY.length]; c.textAlign = 'left'; c.fillText(word[i], x, hh / 2 + 4); x += c.measureText(word[i]).width;
      }
    });
    add(g, new T.PlaneGeometry(2.6, 0.65), new T.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.3, side: T.DoubleSide }), 0, 3.1, h + 0.05);

    // Two towers joined by a bridge
    tower(g, -2.6, -2.4, 3.0, 2.0, ['#ff4d4d', '#ffd23f', '#3fa9ff', '#4cd964'], '#b05cff');
    tower(g, 2.4, -3.2, 2.4, 2.8, ['#ff9f1a', '#3fa9ff', '#ff5cad', '#ffd23f'], '#4cd964');
    const plank = mat('#ffcf8a', { r: 0.8 });
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, x = -1.1 + t * 2.3, y = 2.08 + t * 0.8;
      add(g, boxG(0.18, 0.06, 1.0), plank, x, y, -2.8, 0, 0, -0.33);
    }
    [-3.3, -2.3].forEach(function (z) {
      const r = add(g, cylG(0.035, 0.035, 2.5, 6), mat('#ff5cad'), 0.05, 3.1, z, 0, 0, PI / 2 - 0.33);
      r.castShadow = false;
    });

    // Wavy slide from the first tower down to the front
    chute(g, [[-2.6, 2.05, -0.9], [-2.6, 1.3, 0.4], [-2.6, 1.05, 1.0], [-2.6, 0.55, 2.2], [-2.6, 0.2, 3.0]], '#ffd23f', 0.8);

    // Spiral slide around a pole beside the tall tower
    const cx = 4.7, cz = -1.3, R = 1.05, turns = 1.4, steps = 26;
    add(g, cylG(0.1, 0.1, 3.2, 10), mat('#ff4d4d', { r: 0.4 }), cx, 1.6, cz);
    const sp = [];
    for (let i = 0; i <= steps; i++) {
      const a = PI + (i / steps) * turns * PI * 2;
      sp.push([cx + Math.cos(a) * R, 2.85 - (i / steps) * 2.6, cz + Math.sin(a) * R]);
    }
    sp.unshift([3.6, 2.85, -2.6]);
    chute(g, sp, '#3fa9ff', 0.7);

    // Tube slide out of the tall tower
    const tube = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 3.4, 20, 1, true), mat('#ff4d4d', { r: 0.3, ds: true, t: true, o: 0.85 }));
    tube.position.set(2.4, 1.55, -0.6); tube.rotation.x = PI / 2 - 0.62;
    g.add(tube);

    // Climbing wall with holds
    const wall = new T.Group();
    wall.position.set(-4.65, 1.0, -2.4); wall.rotation.z = 0.5;
    add(wall, boxG(0.12, 2.4, 2.6), mat('#4cd964', { r: 0.6 }), 0, 0, 0);
    for (let i = 0; i < 18; i++) add(wall, sphG(0.08, 8, 6), mat(PLAY[i % PLAY.length], { r: 0.5 }), -0.09, -1.0 + (i % 6) * 0.4, -1.0 + Math.floor(i / 6) * 0.9 + (i % 2) * 0.2);
    g.add(wall);

    // Rope net climber behind the tall tower
    const net = new T.Group();
    net.position.set(2.4, 1.4, -5.0); net.rotation.x = -0.55;
    const rope = mat('#ff9f1a', { r: 0.9 });
    for (let i = 0; i <= 6; i++) add(net, cylG(0.025, 0.025, 2.8, 5), rope, -1.2 + i * 0.4, 0, 0);
    for (let j = 0; j <= 7; j++) add(net, cylG(0.025, 0.025, 2.4, 5), rope, 0, -1.4 + j * 0.4, 0, 0, 0, PI / 2);
    g.add(net);

    // Monkey bars
    const mb = mat('#b05cff', { r: 0.4 });
    [[1.5, 3.7], [1.5, 4.7], [5.0, 3.7], [5.0, 4.7]].forEach(function (p) { add(g, cylG(0.08, 0.08, 2.2, 10), mb, p[0], 1.1, p[1]); });
    [3.7, 4.7].forEach(function (z) { add(g, cylG(0.05, 0.05, 3.5, 8), mat('#ffd23f'), 3.25, 2.2, z, 0, 0, PI / 2); });
    for (let i = 0; i <= 8; i++) add(g, cylG(0.035, 0.035, 1.0, 8), mat(PLAY[i % PLAY.length]), 1.6 + i * 0.41, 2.2, 4.2, PI / 2);

    // Ball pit
    const bx = -4.0, bz = 4.1, bw = 3.0, bd = 2.6;
    const pad = mat('#3fa9ff', { r: 0.7 });
    add(g, boxG(bw, 0.6, 0.2), pad, bx, 0.3, bz - bd / 2);
    add(g, boxG(bw, 0.6, 0.2), pad, bx, 0.3, bz + bd / 2);
    add(g, boxG(0.2, 0.6, bd), mat('#ff5cad', { r: 0.7 }), bx - bw / 2, 0.3, bz);
    add(g, boxG(0.2, 0.6, bd), mat('#ff5cad', { r: 0.7 }), bx + bw / 2, 0.3, bz);
    const balls = new T.InstancedMesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshStandardMaterial({ roughness: 0.4 }), 260);
    const m4 = new T.Matrix4(), col = new T.Color();
    for (let i = 0; i < 260; i++) {
      m4.makeTranslation(bx + (Math.random() - 0.5) * (bw - 0.4), 0.1 + Math.random() * 0.35, bz + (Math.random() - 0.5) * (bd - 0.4));
      balls.setMatrixAt(i, m4);
      balls.setColorAt(i, col.set(PLAY[i % PLAY.length]));
    }
    g.add(balls);

    // Swing set with swings that really swing
    const frame = mat('#ff4d4d', { r: 0.4 });
    [0.3, 3.5].forEach(function (z) {
      add(g, cylG(0.07, 0.07, 2.7, 8), frame, 5.6, 1.25, z, 0, 0, 0.28);
      add(g, cylG(0.07, 0.07, 2.7, 8), frame, 4.9, 1.25, z, 0, 0, -0.28);
    });
    add(g, cylG(0.07, 0.07, 3.4, 8), mat('#ffd23f'), 5.25, 2.55, 1.9, PI / 2);
    [1.2, 2.6].forEach(function (z, i) {
      const sw = new T.Group();
      sw.position.set(5.25, 2.5, z);
      add(sw, cylG(0.015, 0.015, 1.9, 4), mat('#d9dde3'), 0, -0.95, -0.22);
      add(sw, cylG(0.015, 0.015, 1.9, 4), mat('#d9dde3'), 0, -0.95, 0.22);
      add(sw, boxG(0.32, 0.05, 0.55), mat(PLAY[i + 3], { r: 0.5 }), 0, -1.9, 0);
      sw.userData.swing = { amp: 0.45, speed: 2.2 + i * 0.3, axis: 'z' };
      g.add(sw);
    });

    // Spring riders
    [[-0.9, 1.6, '#ffd23f'], [0.9, 2.3, '#4cd964']].forEach(function (s) {
      const ride = new T.Group();
      ride.position.set(s[0], 0, s[1]);
      add(ride, cylG(0.12, 0.12, 0.45, 8), mat('#9aa3b5', { m: 0.8 }), 0, 0.25, 0);
      const body = add(ride, sphG(0.3, 14, 10), mat(s[2], { r: 0.4 }), 0, 0.65, 0);
      body.scale.set(1.3, 0.8, 0.8);
      add(ride, sphG(0.17, 12, 8), mat(s[2], { r: 0.4 }), 0.38, 0.85, 0);
      ride.userData.swing = { amp: 0.15, speed: 4, axis: 'z' };
      g.add(ride);
    });
  };

  // ---- Go-kart race track (19x12 tiles) ----------------------------------
  // Oval "stadium" track: two straights joined by half circles.
  const TRACK = { L: 12, R: 6.6, hw: 1.7 };
  function stadiumShape(L, R, hole) {
    const s = hole ? new T.Path() : new T.Shape();
    s.moveTo(-L / 2, R);
    s.lineTo(L / 2, R);
    s.absarc(L / 2, 0, R, PI / 2, -PI / 2, true);
    s.lineTo(-L / 2, -R);
    s.absarc(-L / 2, 0, R, -PI / 2, PI / 2, true);
    return s;
  }
  // Point and heading at distance s along the track centre line, shifted by lane.
  function trackPoint(s, lane, out) {
    const L = TRACK.L, R = TRACK.R + lane, P = 2 * L + 2 * PI * R;
    s = ((s % P) + P) % P;
    if (s < L) { out.x = -L / 2 + s; out.z = R; out.h = PI / 2; return out; }
    s -= L;
    if (s < PI * R) { const a = s / R; out.x = L / 2 + Math.sin(a) * R; out.z = Math.cos(a) * R; out.h = PI / 2 + a; return out; }
    s -= PI * R;
    if (s < L) { out.x = L / 2 - s; out.z = -R; out.h = -PI / 2; return out; }
    s -= L;
    const a = s / R; out.x = -L / 2 - Math.sin(a) * R; out.z = -Math.cos(a) * R; out.h = -PI / 2 + a;
    return out;
  }

  decor.d_gokart = function (g) {
    const W = 19 * BGS.TILE - 0.2, D = 12 * BGS.TILE - 0.2;
    const L = TRACK.L, R = TRACK.R, hw = TRACK.hw;
    add(g, boxG(W, 0.04, D), mat('#4f9a45', { r: 1 }), 0, 0.02, 0);
    const outer = stadiumShape(L, R + hw);
    outer.holes.push(stadiumShape(L, R - hw, true));
    const road = new T.Mesh(new T.ShapeGeometry(outer, 24), mat('#34373d', { r: 0.95 }));
    road.rotation.x = PI / 2; road.position.y = 0.05; road.receiveShadow = true;
    road.material.side = T.DoubleSide;
    g.add(road);
    // Lane line
    const dash = mat('#ffffff', { r: 0.8 });
    const pt = {};
    const per = 2 * L + 2 * PI * R;
    for (let s = 0; s < per; s += 1.6) {
      trackPoint(s, 0, pt);
      add(g, boxG(0.1, 0.02, 0.7), dash, pt.x, 0.065, pt.z, 0, pt.h, 0);
    }
    // Red/white kerbs on both edges and tyre walls outside (instanced)
    const kerbs = new T.InstancedMesh(new T.BoxGeometry(0.3, 0.08, 0.5), new T.MeshStandardMaterial({ roughness: 0.6 }), 400);
    const tyres = new T.InstancedMesh(new T.TorusGeometry(0.2, 0.09, 6, 12), new T.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.9 }), 400);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), pos = new T.Vector3(), col = new T.Color();
    let k = 0, ty = 0;
    [hw + 0.1, -hw - 0.1].forEach(function (lane) {
      const P = 2 * L + 2 * PI * (R + lane);
      for (let s = 0; s < P && k < 400; s += 0.5) {
        trackPoint(s, lane, pt);
        pos.set(pt.x, 0.07, pt.z); q.setFromEuler(e.set(0, pt.h, 0));
        kerbs.setMatrixAt(k, m4.compose(pos, q, one));
        kerbs.setColorAt(k, col.set(Math.floor(s / 0.5) % 2 ? '#e8202e' : '#ffffff'));
        k++;
      }
    });
    kerbs.count = k;
    const PT = 2 * L + 2 * PI * (R + hw + 0.8);
    for (let s = 0; s < PT && ty < 400; s += 0.75) {
      trackPoint(s, hw + 0.8, pt);
      for (let layer = 0; layer < 2; layer++) {
        pos.set(pt.x, 0.12 + layer * 0.18, pt.z); q.setFromEuler(e.set(PI / 2, 0, 0));
        tyres.setMatrixAt(ty++, m4.compose(pos, q, one));
      }
    }
    tyres.count = ty;
    kerbs.castShadow = tyres.castShadow = true;
    g.add(kerbs, tyres);

    // Chequered start line
    const chk = canvasTex(64, 256, function (c, w, h) {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 32, y * 32, 32, 32); }
    });
    add(g, new T.PlaneGeometry(0.6, hw * 2), new T.MeshStandardMaterial({ map: chk }), 0, 0.07, R).rotation.x = -PI / 2;

    // Infield: grandstand, start gantry and painted logo
    const logo = canvasTex(512, 256, function (c, w, h) {
      c.fillStyle = '#4f9a45'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff'; c.font = '900 90px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('GO KARTS', w / 2, h / 2);
    });
    add(g, new T.PlaneGeometry(7, 3.5), new T.MeshStandardMaterial({ map: logo, roughness: 1 }), 0, 0.045, 1.2).rotation.x = -PI / 2;
    const stand = new T.Group();
    stand.position.set(0, 0, -2.2);
    for (let r = 0; r < 4; r++) {
      add(stand, boxG(8, 0.35, 0.7), mat('#d9dde3', { r: 0.6 }), 0, 0.18 + r * 0.35, -r * 0.7);
      for (let sx = 0; sx < 14; sx++) add(stand, boxG(0.4, 0.2, 0.35), mat(PLAY[(sx + r) % PLAY.length], { r: 0.5 }), -3.6 + sx * 0.55, 0.45 + r * 0.35, -r * 0.7 + 0.1);
    }
    add(stand, boxG(8.4, 0.12, 3.2), mat('#ff4d4d', { r: 0.5 }), 0, 2.9, -1.1);
    [-4, 4].forEach(function (x) { add(stand, cylG(0.08, 0.08, 2.9, 8), mat('#d9dde3', { m: 0.8 }), x, 1.45, 0.3); });
    g.add(stand);
    // Start gantry with lights over the straight
    [R - hw - 0.3, R + hw + 0.3].forEach(function (z) { add(g, boxG(0.18, 3.2, 0.18), mat('#2b2f36', { m: 0.6 }), 0.8, 1.6, z); });
    add(g, boxG(0.3, 0.4, hw * 2 + 0.8), mat('#2b2f36', { m: 0.6 }), 0.8, 3.2, R);
    for (let i = 0; i < 5; i++) add(g, sphG(0.09, 8, 6), glow(i < 3 ? '#ff3344' : '#3dff9a', 2.5), 0.95, 3.2, R - 0.9 + i * 0.45);

    // Karts racing laps in two lanes
    const KARTS = [['#ffcc33', '#e8202e'], ['#35a7ff', '#ffffff'], ['#e8202e', '#ffcc33'], ['#4cd964', '#1c1f24'], ['#b05cff', '#ffffff'], ['#ff9f1a', '#35a7ff']];
    KARTS.forEach(function (c, i) {
      const kart = new T.Group();
      add(kart, rboxG(0.6, 0.18, 1.0, 0.06), mat(c[0], { r: 0.35 }), 0, 0.2, 0, -PI / 2);
      add(kart, boxG(0.5, 0.06, 0.25), mat(c[0], { r: 0.35 }), 0, 0.22, 0.55);
      add(kart, boxG(0.36, 0.3, 0.26), mat('#22252c'), 0, 0.38, -0.15);
      add(kart, sphG(0.15, 12, 8), mat(c[1], { r: 0.3 }), 0, 0.68, -0.08);
      add(kart, boxG(0.22, 0.06, 0.04), mat('#111'), 0, 0.68, 0.06);
      [[-0.32, 0.32], [0.32, 0.32], [-0.32, -0.34], [0.32, -0.34]].forEach(function (w) { wheel(kart, w[0], 0.12, w[1], 0.12); });
      kart.position.y = 0.05;
      kart.userData.track = { lane: i % 2 ? 0.7 : -0.7, speed: 5 + (i % 3) * 0.6, off: i * 9 };
      g.add(kart);
    });
  };
  M.trackPoint = trackPoint;

  // Carpets are flat, sized to their tile footprint, each in its own colour.
  BGS.DECOR.filter(function (d) { return d.floor; }).forEach(function (def) {
    decor[def.id] = function (g) {
      const w = def.size[0] * BGS.TILE - 0.12, d = def.size[1] * BGS.TILE - 0.12;
      const tex = canvasTex(256, Math.round(256 * d / w), function (c, cw, ch) {
        const base = new T.Color(def.color);
        c.fillStyle = def.color; c.fillRect(0, 0, cw, ch);
        const light = '#' + base.clone().offsetHSL(0, 0, 0.18).getHexString();
        const dark = '#' + base.clone().offsetHSL(0, 0, -0.12).getHexString();
        c.strokeStyle = light; c.lineWidth = 10; c.strokeRect(14, 14, cw - 28, ch - 28);
        c.strokeStyle = dark; c.lineWidth = 4; c.strokeRect(30, 30, cw - 60, ch - 60);
        c.fillStyle = dark;
        for (let y = 50; y < ch - 50; y += 22) for (let x = 50 + (y % 44 ? 11 : 0); x < cw - 50; x += 22) c.fillRect(x, y, 4, 4);
      });
      add(g, boxG(w, 0.03, d), new T.MeshStandardMaterial({ map: tex, roughness: 1 }), 0, 0.035, 0);
    };
  });

  // ---- Public API --------------------------------------------------------
  const templates = {};
  function buildTemplate(kind, id) {
    const g = new T.Group();
    if (kind === 'p') {
      const def = BGS.productById[id];
      g.add(pedestal(def));
      builders[id](g);
    } else {
      decor[id](g);
    }
    return g;
  }

  M.create = function (kind, id) {
    const key = kind + ':' + id;
    if (!templates[key]) templates[key] = buildTemplate(kind, id);
    return templates[key].clone(true);
  };

  // Gold ring + floating star shown on upgraded products.
  M.upgradeFx = function () {
    const g = new T.Group();
    g.name = 'upgradeFx';
    add(g, torG(0.7, 0.03, 8, 48), glow('#ffd75e', 2.2), 0, 0.03, 0, PI / 2);
    const star = new T.Group();
    star.position.set(0, 2.05, 0);
    add(star, new T.OctahedronGeometry(0.11, 0), glow('#ffd75e', 2.5), 0, 0, 0);
    bob(spin(star, 0, 2.2, 0), 0.08, 2.2);
    g.add(star);
    return g;
  };

  // Collect animated sub-objects so the render loop can update them cheaply.
  M.collectAnimated = function (root, out) {
    root.traverse(function (o) { const u = o.userData; if (u.spin || u.bob || u.swing || u.track) out.push(o); });
    return out;
  };

  const kartPt = {};
  M.animate = function (list, t, dt) {
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      const s = o.userData.spin;
      if (s) { o.rotation.x += s[0] * dt; o.rotation.y += s[1] * dt; o.rotation.z += s[2] * dt; }
      const b = o.userData.bob;
      if (b) o.position.y = b.base + Math.sin(t * b.speed + o.id) * b.amp;
      const sw = o.userData.swing;
      if (sw) o.rotation[sw.axis] = Math.sin(t * sw.speed + o.id) * sw.amp;
      const tr = o.userData.track;
      if (tr) {
        trackPoint(tr.off + t * tr.speed, tr.lane, kartPt);
        o.position.x = kartPt.x; o.position.z = kartPt.z; o.rotation.y = kartPt.h;
      }
    }
  };

  // Render each item once into a small image for the shop and inventory.
  M.thumbnails = {};
  M.renderThumbnails = function () {
    const size = 192;
    let r;
    try {
      r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch (e) { return; }
    r.setSize(size, size);
    r.setPixelRatio(1);
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x445066, 1.6));
    const key = new T.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new T.DirectionalLight(0x9fc8ff, 1.2);
    rim.position.set(-4, 3, -3);
    scene.add(rim);
    const cam = new T.PerspectiveCamera(32, 1, 0.1, 50);
    const all = BGS.PRODUCTS.map(function (p) { return ['p', p.id]; })
      .concat(BGS.DECOR.map(function (d) { return ['d', d.id]; }));
    const box = new T.Box3(), center = new T.Vector3(), sz = new T.Vector3();
    all.forEach(function (pair) {
      const obj = M.create(pair[0], pair[1]);
      obj.rotation.y = -0.45;
      scene.add(obj);
      obj.updateMatrixWorld(true);
      box.setFromObject(obj);
      box.getCenter(center); box.getSize(sz);
      const dist = Math.max(sz.x, sz.y, sz.z) * 2.25 + 0.4;
      cam.position.set(center.x, center.y + dist * 0.38, center.z + dist);
      cam.lookAt(center);
      r.render(scene, cam);
      M.thumbnails[pair[0] + ':' + pair[1]] = r.domElement.toDataURL('image/png');
      scene.remove(obj);
    });
    r.dispose();
    if (r.forceContextLoss) r.forceContextLoss();
  };
})();
