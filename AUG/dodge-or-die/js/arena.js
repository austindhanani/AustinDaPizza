/* DODGE OR DIE — the indoor room, the mechanical shooting wall and its launch ports. */
(function (DOD) {
  'use strict';

  var A = DOD.ARENA;

  function std(color, o) {
    o = o || {};
    var m = new THREE.MeshStandardMaterial({ color: color, roughness: o.roughness !== undefined ? o.roughness : 0.6, metalness: o.metalness || 0, map: o.map || null });
    if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.emissiveIntensity || 1; }
    return m;
  }
  function add(parent, geo, material, x, y, z, cast, receive) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = cast !== false; m.receiveShadow = receive !== false;
    parent.add(m);
    return m;
  }

  function signTexture() {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 160;
    var g = c.getContext('2d');
    g.fillStyle = '#1b1f2a'; g.fillRect(0, 0, 1024, 160);
    g.strokeStyle = '#ffc300'; g.lineWidth = 10; g.strokeRect(8, 8, 1008, 144);
    g.font = '900 104px "Lilita One", "Arial Black", Impact, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ff3b3b'; g.shadowBlur = 24;
    g.fillStyle = '#ff4d4d'; g.fillText('DODGE OR DIE', 512, 86);
    g.shadowBlur = 0; g.fillStyle = '#ffe3e3'; g.fillText('DODGE OR DIE', 512, 82);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return t;
  }

  // ---------------------------------------------------------------------------
  // Launch port
  // ---------------------------------------------------------------------------
  function Port(parent, col, row, x, y, shared) {
    this.col = col; this.row = row;
    this.muzzle = new THREE.Vector3(x, y, A.wallZ + 1.25);
    this.chargeT = 0;     // remaining telegraph time
    this.chargeDur = 0;
    this.flash = 0;       // 0..1 muzzle flash fade
    this.recoil = 0;

    var g = new THREE.Group(); g.position.set(x, y, A.wallZ); parent.add(g);
    this.group = g;
    add(g, DOD.roundedBox(1.4, 0.96, 0.6, 0.1, 2), shared.housing, 0, 0, 0.3);
    // indicator ring (own material so it can glow independently)
    this.ringMat = std('#9aa5b8', { metalness: 0.8, roughness: 0.3, emissive: '#ff9a1a', emissiveIntensity: 0 });
    // barrel assembly (recoils)
    var barrel = new THREE.Group(); barrel.position.set(0, 0, 0.6); g.add(barrel); this.barrel = barrel;
    var tube = add(barrel, shared.tubeGeo, shared.barrel, 0, 0, 0.32); tube.rotation.x = Math.PI / 2;
    var rim = add(barrel, shared.rimGeo, this.ringMat, 0, 0, 0.66, false); // glows while charging
    this.holeMat = new THREE.MeshBasicMaterial({ color: '#07080b' });
    var hole = add(barrel, shared.holeGeo, this.holeMat, 0, 0, 0.67, false, false);
    // status lamp
    this.lampMat = std('#2a2f3a', { roughness: 0.3, emissive: '#ff3b3b', emissiveIntensity: 0 });
    add(g, shared.lampGeo, this.lampMat, -0.56, 0.34, 0.64, false);
    // flash sprite
    this.flashMat = new THREE.SpriteMaterial({ map: DOD.Tex.blob(), color: '#fff2b0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.flashSprite = new THREE.Sprite(this.flashMat);
    this.flashSprite.position.set(0, 0, 1.4); this.flashSprite.scale.setScalar(0.01);
    g.add(this.flashSprite);
    // charge glow sprite (inside the barrel)
    this.chargeMat = new THREE.SpriteMaterial({ map: DOD.Tex.blob(), color: '#ff7a00', transparent: true, opacity: 0, depthWrite: false });
    this.chargeSprite = new THREE.Sprite(this.chargeMat);
    this.chargeSprite.position.set(0, 0, 1.25); this.chargeSprite.scale.setScalar(1.2);
    g.add(this.chargeSprite);
  }
  Port.prototype.charge = function (dur) {
    this.chargeT = dur; this.chargeDur = dur;
  };
  Port.prototype.fire = function () {
    this.chargeT = 0; this.flash = 1; this.recoil = 1;
  };
  Port.prototype.reset = function () {
    this.chargeT = 0; this.flash = 0; this.recoil = 0; this.update(0);
  };
  Port.prototype.update = function (dt) {
    var charging = this.chargeT > 0;
    if (charging) this.chargeT = Math.max(0, this.chargeT - dt);
    var cp = charging ? 1 - this.chargeT / Math.max(0.001, this.chargeDur) : 0;
    this.flash = Math.max(0, this.flash - dt * 5);
    this.recoil = Math.max(0, this.recoil - dt * 4);
    // ring: amber pulsing while charging, white-hot on fire
    var pulse = charging ? (0.6 + 0.4 * Math.sin(cp * 30)) * (0.6 + cp * 1.6) : 0;
    this.ringMat.emissiveIntensity = Math.max(pulse, this.flash * 3);
    this.ringMat.emissive.setRGB(1, 0.6 + this.flash * 0.4, 0.1 + this.flash * 0.9);
    this.lampMat.emissiveIntensity = charging ? (Math.sin(cp * 40) > 0 ? 2.5 : 0.3) : this.flash * 2;
    this.chargeMat.opacity = charging ? 0.35 + cp * 0.6 : 0;
    this.chargeSprite.scale.setScalar(charging ? 0.8 + cp * 1.2 : 0.01);
    // barrel mouth glows from deep red to hot yellow as it charges
    if (charging) this.holeMat.color.setRGB(0.6 + cp * 0.4, 0.12 + cp * 0.7, cp * 0.25);
    else if (this.flash > 0) this.holeMat.color.setRGB(this.flash, this.flash * 0.9, this.flash * 0.6);
    else this.holeMat.color.setRGB(0.027, 0.03, 0.043);
    this.flashMat.opacity = this.flash;
    this.flashSprite.scale.setScalar(0.01 + this.flash * 2.2);
    this.barrel.position.z = 0.6 - Math.sin(this.recoil * Math.PI) * 0.28;
  };

  // ---------------------------------------------------------------------------
  // Arena
  // ---------------------------------------------------------------------------
  DOD.buildArena = function (scene) {
    var root = new THREE.Group(); root.name = 'arena'; scene.add(root);
    var W = A.roomHalfWidth, H = A.ceilingY, zFront = A.wallZ, zBack = A.backZ;
    var depth = zBack - zFront, zMid = (zBack + zFront) / 2;

    // Floor
    var floorMat = std('#ffffff', { map: DOD.Tex.floor(), roughness: 0.85 });
    var floor = add(root, new THREE.PlaneGeometry(W * 2, depth), floorMat, 0, 0, zMid, false, true);
    floor.rotation.x = -Math.PI / 2;

    // Lane markings around the player's strip
    var laneMat = new THREE.MeshBasicMaterial({ color: '#3b82f6', transparent: true, opacity: 0.18, depthWrite: false });
    var lane = add(root, new THREE.PlaneGeometry(A.halfWidth * 2 + 1.4, 3.2), laneMat, 0, 0.01, A.playerZ, false, false);
    lane.rotation.x = -Math.PI / 2;
    var edgeMat = new THREE.MeshBasicMaterial({ color: '#ffc300' });
    [-1, 1].forEach(function (s) {
      var e = add(root, new THREE.PlaneGeometry(0.18, 3.2), edgeMat, s * (A.halfWidth + 0.7), 0.012, A.playerZ, false, false);
      e.rotation.x = -Math.PI / 2;
    });
    [-1.6, 1.6].forEach(function (dz) {
      var e = add(root, new THREE.PlaneGeometry(A.halfWidth * 2 + 1.4, 0.08), edgeMat, 0, 0.012, A.playerZ + dz, false, false);
      e.rotation.x = -Math.PI / 2;
    });
    // hazard strip in front of the wall
    var hz = add(root, new THREE.PlaneGeometry(W * 2, 1.2), std('#ffffff', { map: DOD.Tex.hazard(), roughness: 0.7 }), 0, 0.013, zFront + 1.6, false, true);
    hz.rotation.x = -Math.PI / 2;

    // Side walls
    var sideMat = std('#ffffff', { map: DOD.Tex.sideWall(), roughness: 0.8 });
    [-1, 1].forEach(function (s) {
      var w = add(root, new THREE.PlaneGeometry(depth, H), sideMat, s * W, H / 2, zMid, false, true);
      w.rotation.y = -s * Math.PI / 2;
      // support pillars
      for (var z = zFront + 6; z < zBack; z += 9) {
        add(root, new THREE.BoxGeometry(0.6, H, 0.8), std('#56627c', { roughness: 0.6 }), s * (W - 0.3), H / 2, z);
      }
    });
    // Back wall (behind camera)
    var back = add(root, new THREE.PlaneGeometry(W * 2, H), std('#6f7f9e', { roughness: 0.9 }), 0, H / 2, zBack, false, true);
    back.rotation.y = Math.PI;

    // Ceiling + light panels
    var ceil = add(root, new THREE.PlaneGeometry(W * 2, depth), std('#ffffff', { map: DOD.Tex.ceiling(), roughness: 0.9 }), 0, H, zMid, false, false);
    ceil.rotation.x = Math.PI / 2;
    var panelMat = std('#ffffff', { emissive: '#fff8e6', emissiveIntensity: 1.1 });
    for (var pz = zFront + 5; pz < zBack - 1; pz += 7) {
      [-5, 5].forEach(function (px) { add(root, new THREE.BoxGeometry(3.5, 0.1, 1.4), panelMat, px, H - 0.05, pz, false, false); });
    }
    // ceiling beams
    for (var bz = zFront + 2; bz < zBack; bz += 7) {
      add(root, new THREE.BoxGeometry(W * 2, 0.5, 0.4), std('#46516a'), 0, H - 0.25, bz, false, false);
    }

    // --- The shooting wall ------------------------------------------------------
    var wall = new THREE.Group(); root.add(wall);
    var metal = std('#ffffff', { map: DOD.Tex.metal(), metalness: 0.55, roughness: 0.45 });
    add(wall, new THREE.BoxGeometry(W * 2, H, 1), metal, 0, H / 2, zFront - 0.5, false, true);
    // frame & pillars
    var frameMat = std('#3d4556', { metalness: 0.5, roughness: 0.45 });
    [-1, 1].forEach(function (s) {
      add(wall, new THREE.BoxGeometry(1.4, H, 1.4), frameMat, s * (W - 0.7), H / 2, zFront + 0.1);
      var hzp = add(wall, new THREE.BoxGeometry(1.42, 2.2, 1.42), std('#ffffff', { map: DOD.Tex.hazard() }), s * (W - 0.7), 1.1, zFront + 0.1);
    });
    add(wall, new THREE.BoxGeometry(W * 2, 0.9, 1.3), frameMat, 0, 6.05, zFront + 0.15);
    add(wall, new THREE.BoxGeometry(W * 2, 0.2, 1.0), std('#ffffff', { map: DOD.Tex.hazard() }), 0, 0.1, zFront + 0.1);
    // pipes
    var pipeMat = std('#b0573a', { metalness: 0.6, roughness: 0.4 });
    [6.9, 7.4].forEach(function (y, i) {
      var p = add(wall, new THREE.CylinderGeometry(0.18, 0.18, W * 2, 14), i ? pipeMat : std('#4f8a5b', { metalness: 0.5, roughness: 0.45 }), 0, y, zFront + 0.35);
      p.rotation.z = Math.PI / 2;
    });
    for (var vx = -10; vx <= 10; vx += 4) {
      add(wall, new THREE.CylinderGeometry(0.26, 0.26, 0.3, 14), frameMat, vx, 6.9, zFront + 0.4).rotation.x = Math.PI / 2;
    }
    // sign
    var sign = add(wall, new THREE.PlaneGeometry(9, 1.4), new THREE.MeshBasicMaterial({ map: signTexture() }), 0, 8.5, zFront + 0.05, false, false);
    // warning lights on the frame
    var beaconMats = [];
    [-7.5, 7.5].forEach(function (x) {
      var bm = std('#ff2a2a', { emissive: '#ff2a2a', emissiveIntensity: 0.5 });
      beaconMats.push(bm);
      add(wall, new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), bm, x, 8.5, zFront + 0.1, false, false);
    });

    // Ports
    var shared = {
      housing: std('#2e3442', { metalness: 0.6, roughness: 0.4 }),
      barrel: std('#596377', { metalness: 0.75, roughness: 0.3 }),
      tubeGeo: new THREE.CylinderGeometry(0.45, 0.47, 0.7, 20),
      rimGeo: new THREE.TorusGeometry(0.43, 0.05, 8, 24),
      holeGeo: new THREE.CircleGeometry(0.4, 20),
      lampGeo: new THREE.SphereGeometry(0.07, 8, 6),
    };
    var ports = [];
    A.portRows.forEach(function (y, r) {
      A.portCols.forEach(function (x, c) { ports.push(new Port(wall, c, r, x, y, shared)); });
    });

    // --- Lights -------------------------------------------------------------------
    var hemi = new THREE.HemisphereLight('#e6efff', '#5a4a3c', 0.5);
    scene.add(hemi);
    var amb = new THREE.AmbientLight('#ffffff', 0.08); scene.add(amb);
    var sun = new THREE.DirectionalLight('#fff4e0', 0.62);
    sun.position.set(7, 18, 9);
    sun.target.position.set(0, 0, -8);
    sun.castShadow = true;
    var sc = sun.shadow.camera;
    sc.left = -14; sc.right = 14; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 60;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
    scene.add(sun); scene.add(sun.target);
    var wallFill = new THREE.DirectionalLight('#cfe0ff', 0.2);
    wallFill.position.set(-4, 6, 10); wallFill.target.position.set(0, 3, zFront);
    scene.add(wallFill); scene.add(wallFill.target);

    // Pool of port flash lights (fixed count to avoid shader recompiles; Ultra only)
    var flashLights = [];
    for (var i = 0; i < 3; i++) {
      var pl = new THREE.PointLight('#ffcf73', 0, 9, 2);
      pl.position.set(0, 2, zFront + 2);
      scene.add(pl); flashLights.push({ light: pl, t: 0 });
    }
    var flashIdx = 0;

    var t = 0;
    var quality = DOD.GRAPHICS.high;

    return {
      root: root,
      ports: ports,
      sun: sun,
      onFire: function (port) {
        if (!quality.portLights) return;
        var f = flashLights[flashIdx]; flashIdx = (flashIdx + 1) % flashLights.length;
        f.light.position.set(port.muzzle.x, port.muzzle.y, port.muzzle.z + 1.2); f.t = 1;
      },
      update: function (dt, alarm) {
        t += dt;
        for (var i = 0; i < ports.length; i++) ports[i].update(dt);
        for (var j = 0; j < flashLights.length; j++) {
          var f = flashLights[j]; f.t = Math.max(0, f.t - dt * 6);
          f.light.intensity = quality.portLights ? f.t * 2.2 : 0;
        }
        var b = alarm ? (Math.sin(t * 8) > 0 ? 2.2 : 0.2) : 0.4 + Math.sin(t * 1.5) * 0.15;
        beaconMats.forEach(function (m) { m.emissiveIntensity = b; });
      },
      resetPorts: function () { ports.forEach(function (p) { p.reset(); }); },
      setQuality: function (q) {
        quality = q;
        sun.castShadow = q.shadows;
        if (sun.shadow.map && sun.shadow.mapSize.x !== q.shadowSize) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
        sun.shadow.radius = q.softShadows ? 3 : 1;
      },
    };
  };
})(window.DOD);
