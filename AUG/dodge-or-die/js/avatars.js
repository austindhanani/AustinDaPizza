/* DODGE OR DIE — blocky cartoon avatars. All cosmetic except God, which adds a double jump. */
(function (DOD) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Appearance definitions
  // ---------------------------------------------------------------------------
  var LOOKS = {
    default:   { skin: '#f7c99b', arms: 'skin', shirt: '#ff7b1c', pants: '#2f3e9e', shoes: '#1f2433', face: 'smile', shirtStyle: 'logo' },
    red:       { skin: '#ffd0c4', arms: 'shirt', shirt: '#e63946', pants: '#9d1c27', shoes: '#5c0f16', face: 'smile', shirtStyle: 'plain' },
    blue:      { skin: '#ffd8b8', arms: 'shirt', shirt: '#2f80ed', pants: '#1c4f9c', shoes: '#0f2c5c', face: 'smile', shirtStyle: 'plain' },
    yellow:    { skin: '#ffe8a8', arms: 'shirt', shirt: '#ffcf33', pants: '#d99a00', shoes: '#7a5600', face: 'grin',  shirtStyle: 'plain' },
    green:     { skin: '#e9d2b0', arms: 'shirt', shirt: '#2ec462', pants: '#1a8a43', shoes: '#0d4a24', face: 'smile', shirtStyle: 'plain' },
    pink:      { skin: '#ffe0ea', arms: 'shirt', shirt: '#ff7ab8', pants: '#e0458f', shoes: '#8f1f55', face: 'grin',  shirtStyle: 'plain' },
    neonRed:   { skin: '#2a0a10', arms: 'shirt', shirt: '#ff1f3d', pants: '#ff1f3d', shoes: '#ff6b7f', face: 'cool',  shirtStyle: 'neon', neon: '#ff2244', trail: 0xff2a4a },
    neonBlue:  { skin: '#0a1630', arms: 'shirt', shirt: '#1fa8ff', pants: '#1fa8ff', shoes: '#7fd3ff', face: 'cool',  shirtStyle: 'neon', neon: '#22aaff', trail: 0x2ab4ff },
    chef:      { skin: '#f7c99b', arms: 'shirt', shirt: '#f8f8f4', pants: 'check', shoes: '#222', face: 'chef', shirtStyle: 'chef' },
    astronaut: { skin: '#f7c99b', arms: 'shirt', shirt: '#eef1f6', pants: '#e2e6ee', shoes: '#9aa3b5', face: 'astronaut', shirtStyle: 'astronaut' },
    ninja:     { skin: '#16161c', arms: 'shirt', shirt: '#1d1e26', pants: '#16171e', shoes: '#0d0d12', face: 'ninja', shirtStyle: 'ninja' },
    king:      { skin: '#f7c99b', arms: 'shirt', shirt: '#b3122e', pants: '#5b1a8f', shoes: '#3b2416', face: 'king', shirtStyle: 'king' },
    // God: the Neon look in black & gold — glowing gold eyes, gold crown and wings
    god:       { skin: '#141418', arms: 'shirt', shirt: '#d99400', pants: '#d99400', shoes: '#ffd75e', face: 'goldEyes', faceGlow: 1.3,  shirtStyle: 'neon', neon: '#e8a000', neonBg: '#0b0b10', neonLine: '#ffd24a', skinGlow: 0.03, trail: 0xffc83a },
  };
  DOD.AVATAR_LOOKS = LOOKS;

  // ---------------------------------------------------------------------------
  // Materials & textures
  // ---------------------------------------------------------------------------
  function mat(color, opts) {
    opts = opts || {};
    var m = new THREE.MeshStandardMaterial({
      color: color,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.55,
      metalness: opts.metalness || 0,
      map: opts.map || null,
      transparent: !!opts.transparent,
      opacity: opts.opacity !== undefined ? opts.opacity : 1,
    });
    if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity || 1; if (opts.emissiveMap) m.emissiveMap = opts.emissiveMap; }
    return m;
  }

  var shirtCache = {};
  function shirtTexture(look) {
    var key = look.shirt + look.shirtStyle + (look.neonBg || '');
    if (shirtCache[key]) return shirtCache[key];
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = look.shirt; g.fillRect(0, 0, 256, 256);
    // gentle top-light shading
    var sh = g.createLinearGradient(0, 0, 0, 256);
    sh.addColorStop(0, 'rgba(255,255,255,0.12)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = sh; g.fillRect(0, 0, 256, 256);
    switch (look.shirtStyle) {
      case 'logo':
        g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 118, 58, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ff7b1c'; g.font = 'bold 88px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('D', 128, 122);
        g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, 0, 256, 18);
        break;
      case 'plain':
        g.fillStyle = 'rgba(0,0,0,0.14)';
        g.beginPath(); g.moveTo(84, 0); g.lineTo(128, 40); g.lineTo(172, 0); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 226, 256, 10);
        break;
      case 'neon':
        g.fillStyle = look.neonBg || '#0b0b10'; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = look.neonLine || '#fff'; g.lineWidth = 10;
        g.beginPath(); g.moveTo(40, 0); g.lineTo(40, 120); g.lineTo(128, 180); g.lineTo(216, 120); g.lineTo(216, 0); g.stroke();
        g.strokeStyle = look.neon; g.lineWidth = 22; g.globalAlpha = 0.6;
        g.beginPath(); g.moveTo(40, 0); g.lineTo(40, 120); g.lineTo(128, 180); g.lineTo(216, 120); g.lineTo(216, 0); g.stroke();
        g.globalAlpha = 1; g.fillStyle = look.neon; g.fillRect(0, 236, 256, 20);
        break;
      case 'chef':
        g.fillStyle = '#c9c9c0'; g.fillRect(124, 20, 8, 236);
        g.fillStyle = '#2c2c2c';
        for (var i = 0; i < 4; i++) { g.beginPath(); g.arc(96, 70 + i * 48, 8, 0, 7); g.fill(); g.beginPath(); g.arc(160, 70 + i * 48, 8, 0, 7); g.fill(); }
        break;
      case 'astronaut':
        g.fillStyle = '#c8cfdb'; g.fillRect(0, 150, 256, 16);
        g.fillStyle = '#2b59c3'; g.fillRect(150, 40, 70, 46);
        g.fillStyle = '#fff'; g.fillRect(150, 58, 70, 10);
        g.fillStyle = '#e63946'; g.fillRect(150, 40, 70, 8); g.fillRect(150, 78, 70, 8);
        g.fillStyle = '#ff8c1a'; g.beginPath(); g.arc(70, 64, 26, 0, 7); g.fill();
        g.fillStyle = '#3d4658'; g.fillRect(70, 186, 116, 40);
        g.fillStyle = '#7ef29a'; g.fillRect(82, 196, 18, 18); g.fillStyle = '#ffd166'; g.fillRect(110, 196, 18, 18); g.fillStyle = '#ff6b6b'; g.fillRect(138, 196, 18, 18);
        break;
      case 'ninja':
        g.strokeStyle = '#2c2d38'; g.lineWidth = 26;
        g.beginPath(); g.moveTo(30, 0); g.lineTo(150, 256); g.stroke();
        g.beginPath(); g.moveTo(226, 0); g.lineTo(106, 256); g.stroke();
        g.fillStyle = '#c81d25'; g.fillRect(0, 200, 256, 30);
        break;
      case 'king':
        g.fillStyle = '#ffd34d'; g.fillRect(112, 0, 32, 256);
        g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 256, 36);
        g.fillStyle = '#1a1a1a';
        for (var x = 16; x < 256; x += 40) { g.fillRect(x, 10, 6, 14); }
        g.fillStyle = '#ffd34d'; g.fillRect(0, 214, 256, 22);
        g.fillStyle = '#29b6f6'; g.beginPath(); g.arc(128, 225, 9, 0, 7); g.fill();
        break;
      case 'god':
        g.fillStyle = '#ffd34d';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 0); g.lineTo(256, 210); g.lineTo(256, 256); g.lineTo(200, 256); g.closePath(); g.fill();
        g.fillStyle = '#e8b52a'; g.fillRect(0, 216, 256, 14);
        break;
    }
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    shirtCache[key] = t;
    return t;
  }

  var checkTex = null;
  function checkTexture() {
    if (checkTex) return checkTex;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? '#1f1f1f' : '#f0f0ea'; g.fillRect(x * 8, y * 8, 8, 8);
    }
    checkTex = new THREE.CanvasTexture(c); checkTex.encoding = THREE.sRGBEncoding;
    checkTex.magFilter = THREE.NearestFilter;
    checkTex.wrapS = checkTex.wrapT = THREE.RepeatWrapping; checkTex.repeat.set(2, 3);
    return checkTex;
  }

  function mesh(geo, material, x, y, z) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // ---------------------------------------------------------------------------
  // Builder
  // ---------------------------------------------------------------------------
  /**
   * Builds an avatar. The model faces +Z with feet at y = 0 and is ~2.62 units tall.
   * Returns { root, parts, def, look, animate(state), setQuality(detail), dispose() }.
   */
  DOD.buildAvatar = function (id) {
    var def = DOD.avatarById(id);
    var look = LOOKS[def.id] || LOOKS.default;
    var neon = !!look.neon;
    var gold = !!look.gold;

    var skinOpts = gold ? { metalness: 0.65, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.35 } : {};
    var skinMat = neon ? mat(look.skin, { roughness: 0.3, emissive: look.neon, emissiveIntensity: look.skinGlow !== undefined ? look.skinGlow : 0.25 }) : mat(look.skin, skinOpts);
    var shirtCol = look.shirt;
    var neonBody = neon ? { roughness: 0.25, emissive: look.neon, emissiveIntensity: 0.85 } : {};
    var shirtSide = mat(shirtCol, neon ? neonBody : (gold ? { roughness: 0.5 } : {}));
    var shirtFront = mat('#ffffff', neon ? { roughness: 0.25, map: shirtTexture(look), emissive: '#ffffff', emissiveIntensity: 0.9, emissiveMap: shirtTexture(look) } : { map: shirtTexture(look) });
    var pantsMat = look.pants === 'check' ? mat('#ffffff', { map: checkTexture() }) : mat(look.pants, neon ? neonBody : {});
    var shoeMat = mat(look.shoes, neon ? { emissive: look.shoes, emissiveIntensity: 1.0 } : (gold ? { metalness: 0.7, roughness: 0.3 } : {}));
    var armMat = look.arms === 'skin' ? skinMat : shirtSide;
    var faceMat = mat('#ffffff', neon ? { map: DOD.Tex.face(look.skin, look.face), roughness: 0.3, emissive: '#ffffff', emissiveIntensity: look.faceGlow || 0.15, emissiveMap: DOD.Tex.face(look.skin, look.face) } : (gold ? { map: DOD.Tex.face(look.skin, look.face), metalness: 0.4, roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.25, emissiveMap: DOD.Tex.face(look.skin, look.face) } : { map: DOD.Tex.face(look.skin, look.face) }));

    var root = new THREE.Group();
    root.name = 'avatar_' + def.id;
    var body = new THREE.Group(); root.add(body);

    // --- Legs -----------------------------------------------------------------
    var legGeo = DOD.roundedBox(0.48, 1.0, 0.5, 0.07, 3);
    var shoeGeo = DOD.roundedBox(0.5, 0.22, 0.56, 0.07, 3);
    function makeLeg(x) {
      var pivot = new THREE.Group(); pivot.position.set(x, 1.0, 0);
      pivot.add(mesh(legGeo, pantsMat, 0, -0.5, 0));
      pivot.add(mesh(shoeGeo, shoeMat, 0, -0.9, 0.03));
      body.add(pivot);
      return pivot;
    }
    var legL = makeLeg(-0.25), legR = makeLeg(0.25);

    // --- Torso ----------------------------------------------------------------
    var torso = new THREE.Group(); torso.position.set(0, 1.5, 0); body.add(torso);
    var torsoGeo = DOD.roundedBox(1.0, 1.0, 0.5, 0.06, 3);
    // Box material order: +x, -x, +y, -y, +z(front), -z(back)
    torso.add(mesh(torsoGeo, [shirtSide, shirtSide, shirtSide, shirtSide, shirtFront, shirtSide]));

    // --- Arms -----------------------------------------------------------------
    var armGeo = DOD.roundedBox(0.48, 1.0, 0.48, 0.08, 3);
    function makeArm(x) {
      var pivot = new THREE.Group(); pivot.position.set(x, 1.95, 0);
      pivot.add(mesh(armGeo, armMat, 0, -0.45, 0));
      body.add(pivot);
      return pivot;
    }
    var armL = makeArm(-0.75), armR = makeArm(0.75);

    // --- Head -----------------------------------------------------------------
    var head = new THREE.Group(); head.position.set(0, 2.0, 0); body.add(head);
    var headGeo = DOD.roundedBox(0.66, 0.62, 0.62, 0.16, 4);
    var headMesh = mesh(headGeo, [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat], 0, 0.33, 0);
    head.add(headMesh);
    // neck stub
    head.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), skinMat, 0, 0.01, 0));

    var extras = { lights: [], spin: [], aura: null, trailColor: look.trail || null };

    function addGodExtras() {
        // glowing gold crown
        var crownMat = mat('#ffc21a', { metalness: 0.7, roughness: 0.25, emissive: '#e8a000', emissiveIntensity: 0.6 });
        var crown = new THREE.Group(); crown.position.set(0, 0.68, 0); head.add(crown);
        crown.add(mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.2, 8, 1, true), crownMat));
        for (var k = 0; k < 8; k++) {
          var ang = (k / 8) * Math.PI * 2;
          crown.add(mesh(new THREE.ConeGeometry(0.075, 0.26, 4), crownMat, Math.sin(ang) * 0.34, 0.22, Math.cos(ang) * 0.34));
          if (k % 2 === 0) crown.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3b0' }), Math.sin(ang) * 0.36, 0.02, Math.cos(ang) * 0.36));
        }
        // wings
        var wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0);
        wingShape.bezierCurveTo(0.4, 0.5, 1.1, 0.9, 1.5, 0.7);
        wingShape.bezierCurveTo(1.3, 0.45, 1.35, 0.3, 1.2, 0.15);
        wingShape.bezierCurveTo(1.05, 0.0, 1.1, -0.15, 0.9, -0.3);
        wingShape.bezierCurveTo(0.7, -0.45, 0.6, -0.55, 0.4, -0.6);
        wingShape.bezierCurveTo(0.3, -0.4, 0.15, -0.2, 0, 0);
        var wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2 });
        var wingMat = mat('#0c0c10', { roughness: 0.3, metalness: 0.2 });
        var wings = [];
        [1, -1].forEach(function (side) {
          var w = new THREE.Group(); w.position.set(side * 0.18, 0.25, -0.3); torso.add(w);
          var wm = mesh(wingGeo, wingMat); wm.scale.set(side * 0.9, 0.9, 0.9); wm.rotation.y = side * 0.35;
          w.add(wm); wings.push({ g: w, side: side });
        });
        extras.wings = wings;
        // aura sparkles
        var auraGroup = new THREE.Group(); root.add(auraGroup);
        var spMat = new THREE.SpriteMaterial({ map: DOD.Tex.blob(), color: '#ffe9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        for (var a = 0; a < 14; a++) {
          var spr = new THREE.Sprite(spMat); spr.scale.setScalar(0.18 + Math.random() * 0.14);
          spr.userData = { ang: Math.random() * Math.PI * 2, r: 0.8 + Math.random() * 0.5, y: Math.random() * 2.8, sp: 0.6 + Math.random() * 0.8 };
          auraGroup.add(spr);
        }
        extras.aura = auraGroup;
    }

    // --- Accessories ------------------------------------------------------------
    switch (def.id) {
      case 'default': {
        var capMat = mat('#e63946');
        var cap = mesh(new THREE.SphereGeometry(0.36, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat, 0, 0.56, 0);
        cap.scale.set(1.0, 0.75, 0.98);
        head.add(cap);
        var brim = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 16, 1, false, 0, Math.PI), capMat, 0, 0.58, -0.3);
        brim.rotation.y = Math.PI / 2; brim.scale.set(1, 1, 1.0);
        head.add(brim);
        head.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#ffffff'), 0, 0.83, 0));
        break;
      }
      case 'red': case 'blue': case 'yellow': case 'green': case 'pink': {
        // colour-matched sweatband + wristbands
        var band = mat(look.pants);
        var hb = mesh(DOD.roundedBox(0.7, 0.1, 0.66, 0.04, 2), band, 0, 0.5, 0);
        head.add(hb);
        armL.add(mesh(DOD.roundedBox(0.52, 0.12, 0.52, 0.04, 2), band, 0, -0.78, 0));
        armR.add(mesh(DOD.roundedBox(0.52, 0.12, 0.52, 0.04, 2), band, 0, -0.78, 0));
        break;
      }
      case 'neonRed': case 'neonBlue': case 'god': {
        var glowMat = new THREE.MeshBasicMaterial({ color: look.neon });
        // glowing edge rings on limbs
        [legL, legR].forEach(function (p) { p.add(mesh(DOD.roundedBox(0.52, 0.06, 0.54, 0.02, 1), glowMat, 0, -0.35, 0)); });
        [armL, armR].forEach(function (p) { p.add(mesh(DOD.roundedBox(0.52, 0.06, 0.52, 0.02, 1), glowMat, 0, -0.3, 0)); });
        // spiky neon hair (God wears a crown instead)
        var hairMat = new THREE.MeshBasicMaterial({ color: look.neon });
        for (var s = 0; s < (def.id === 'god' ? 0 : 5); s++) {
          var spike = mesh(new THREE.ConeGeometry(0.1, 0.32, 6), hairMat, -0.24 + s * 0.12, 0.72, -0.05 + (s % 2) * 0.05);
          spike.rotation.z = (2 - s) * 0.18;
          head.add(spike);
        }
        var light = new THREE.PointLight(look.neon, 1.4, 6, 2);
        light.position.set(0, 1.6, 0.6);
        root.add(light); extras.lights.push(light);
        if (def.id === 'god') addGodExtras();
        break;
      }
      case 'chef': {
        var white = mat('#ffffff', { roughness: 0.8 });
        head.add(mesh(new THREE.CylinderGeometry(0.33, 0.31, 0.38, 20), white, 0, 0.82, 0));
        var puffs = [[0, 1.12, 0, 0.3], [-0.2, 1.06, 0.08, 0.22], [0.2, 1.06, 0.08, 0.22], [0.14, 1.08, -0.16, 0.22], [-0.14, 1.08, -0.16, 0.22]];
        puffs.forEach(function (p) { head.add(mesh(new THREE.SphereGeometry(p[3], 14, 10), white, p[0], p[1], p[2])); });
        var scarf = mat('#e63946');
        torso.add(mesh(DOD.roundedBox(0.62, 0.14, 0.56, 0.05, 2), scarf, 0, 0.48, 0));
        var knot = mesh(new THREE.ConeGeometry(0.12, 0.26, 4), scarf, 0, 0.32, 0.27); knot.rotation.x = Math.PI; torso.add(knot);
        // apron
        torso.add(mesh(DOD.roundedBox(0.7, 0.55, 0.04, 0.02, 1), mat('#f2efe6'), 0, -0.22, 0.27));
        break;
      }
      case 'astronaut': {
        var glass = new THREE.MeshStandardMaterial({ color: '#bfe3ff', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false });
        var helmet = new THREE.Mesh(new THREE.SphereGeometry(0.58, 28, 20), glass);
        helmet.position.set(0, 0.36, 0.02); helmet.renderOrder = 2; head.add(helmet);
        var ring = mesh(new THREE.TorusGeometry(0.42, 0.07, 10, 24), mat('#d8dde6', { metalness: 0.5, roughness: 0.35 }), 0, -0.04, 0);
        ring.rotation.x = Math.PI / 2; head.add(ring);
        var suitGrey = mat('#c8cfdb', { roughness: 0.45 });
        var pack = mesh(DOD.roundedBox(0.84, 0.92, 0.36, 0.08, 2), suitGrey, 0, 0.02, -0.43); torso.add(pack);
        [-0.22, 0.22].forEach(function (x) {
          var tank = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.86, 14), mat('#ff8c1a'), x, 0.02, -0.64); torso.add(tank);
        });
        var ant = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), suitGrey, 0.28, 0.72, -0.43); torso.add(ant);
        var tip = mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }), 0.28, 0.98, -0.43); torso.add(tip);
        extras.spin.push({ obj: tip, blink: true });
        // gloves & boots trims
        [armL, armR].forEach(function (p) { p.add(mesh(DOD.roundedBox(0.54, 0.18, 0.54, 0.05, 2), suitGrey, 0, -0.78, 0)); });
        break;
      }
      case 'ninja': {
        var red = mat('#c81d25');
        head.add(mesh(DOD.roundedBox(0.7, 0.12, 0.66, 0.04, 2), red, 0, 0.55, 0));
        var tail1 = mesh(DOD.roundedBox(0.1, 0.42, 0.04, 0.02, 1), red, 0.08, 0.38, -0.36); tail1.rotation.z = 0.35; tail1.rotation.x = -0.3; head.add(tail1);
        var tail2 = mesh(DOD.roundedBox(0.1, 0.36, 0.04, 0.02, 1), red, -0.06, 0.4, -0.36); tail2.rotation.z = -0.25; tail2.rotation.x = -0.4; head.add(tail2);
        extras.spin.push({ obj: tail1, sway: 0.35 }, { obj: tail2, sway: -0.25 });
        // katana on back
        var katana = new THREE.Group(); katana.position.set(0, 0.05, -0.3); katana.rotation.z = 0.75; torso.add(katana);
        katana.add(mesh(DOD.roundedBox(0.09, 1.25, 0.06, 0.02, 1), mat('#2a2a33', { roughness: 0.4 }), 0, -0.1, 0));
        katana.add(mesh(DOD.roundedBox(0.07, 0.42, 0.07, 0.02, 1), red, 0, 0.72, 0));
        katana.add(mesh(DOD.roundedBox(0.24, 0.05, 0.12, 0.02, 1), mat('#c9a227', { metalness: 0.8, roughness: 0.3 }), 0, 0.5, 0));
        break;
      }
      case 'king': {
        var goldMat = mat('#ffcc33', { metalness: 0.85, roughness: 0.25, emissive: '#5a3c00', emissiveIntensity: 0.4 });
        var crown = new THREE.Group(); crown.position.set(0, 0.66, 0); head.add(crown);
        crown.add(mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.18, 8, 1, true), goldMat));
        for (var k = 0; k < 8; k++) {
          var ang = (k / 8) * Math.PI * 2;
          var sp = mesh(new THREE.ConeGeometry(0.07, 0.22, 4), goldMat, Math.sin(ang) * 0.32, 0.18, Math.cos(ang) * 0.32);
          crown.add(sp);
          if (k % 2 === 0) crown.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(k % 4 ? '#29b6f6' : '#e63946', { roughness: 0.15 }), Math.sin(ang) * 0.34, 0.02, Math.cos(ang) * 0.34));
        }
        // beard
        var beard = mesh(DOD.roundedBox(0.56, 0.3, 0.16, 0.07, 2), mat('#e8e4dc', { roughness: 0.9 }), 0, 0.08, 0.3); head.add(beard);
        // cape
        var capeGroup = new THREE.Group(); capeGroup.position.set(0, 0.5, -0.27); torso.add(capeGroup);
        var cape = mesh(new THREE.BoxGeometry(1.15, 1.9, 0.04), mat('#9b0f26', { roughness: 0.8 }), 0, -0.95, 0); capeGroup.add(cape);
        capeGroup.add(mesh(new THREE.BoxGeometry(1.2, 0.14, 0.08), mat('#f4f1ea', { roughness: 1 }), 0, -1.88, 0));
        capeGroup.add(mesh(DOD.roundedBox(1.15, 0.18, 0.62, 0.08, 2), mat('#f4f1ea', { roughness: 1 }), 0, 0.02, 0.27));
        extras.cape = capeGroup;
        break;
      }
    }

    // Neon: glow sprite behind character for a bloom-like look
    if (neon) {
      var gsm = new THREE.SpriteMaterial({ map: DOD.Tex.blob(), color: look.neon, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
      var gs = new THREE.Sprite(gsm); gs.scale.set(3.4, 4.0, 1); gs.position.set(0, 1.35, -0.3);
      root.add(gs); extras.glowSprite = gs;
    }

    var parts = { body: body, head: head, torso: torso, armL: armL, armR: armR, legL: legL, legR: legR };
    var phase = 0;

    function animate(st) {
      // st: { t, dt, speed (-1..1), grounded, vy, menu }
      var dt = st.dt || 0;
      var sp = Math.abs(st.speed || 0);
      phase += dt * (4 + sp * 10);
      var swing = Math.sin(phase);
      if (!st.grounded) {
        // jump pose
        var up = DOD.clamp((st.vy || 0) / 12, -1, 1);
        armL.rotation.x = lerpAngle(armL.rotation.x, -2.4 - up * 0.3, dt * 14);
        armR.rotation.x = lerpAngle(armR.rotation.x, -2.4 - up * 0.3, dt * 14);
        armL.rotation.z = lerpAngle(armL.rotation.z, -0.35, dt * 12);
        armR.rotation.z = lerpAngle(armR.rotation.z, 0.35, dt * 12);
        legL.rotation.x = lerpAngle(legL.rotation.x, -0.6, dt * 14);
        legR.rotation.x = lerpAngle(legR.rotation.x, 0.35, dt * 14);
        body.position.y = 0;
      } else if (sp > 0.08) {
        var amp = 0.35 + sp * 0.6;
        armL.rotation.x = swing * amp; armR.rotation.x = -swing * amp;
        legL.rotation.x = -swing * amp; legR.rotation.x = swing * amp;
        armL.rotation.z = lerpAngle(armL.rotation.z, 0, dt * 10);
        armR.rotation.z = lerpAngle(armR.rotation.z, 0, dt * 10);
        body.position.y = Math.abs(Math.cos(phase)) * 0.08 * sp;
      } else {
        var idle = Math.sin(st.t * 2.2);
        armL.rotation.x = lerpAngle(armL.rotation.x, idle * 0.06, dt * 8);
        armR.rotation.x = lerpAngle(armR.rotation.x, -idle * 0.06, dt * 8);
        armL.rotation.z = lerpAngle(armL.rotation.z, -0.06 - idle * 0.03, dt * 8);
        armR.rotation.z = lerpAngle(armR.rotation.z, 0.06 + idle * 0.03, dt * 8);
        legL.rotation.x = lerpAngle(legL.rotation.x, 0, dt * 10);
        legR.rotation.x = lerpAngle(legR.rotation.x, 0, dt * 10);
        body.position.y = Math.sin(st.t * 2.2) * 0.02;
        head.rotation.y = st.menu ? Math.sin(st.t * 0.7) * 0.25 : 0;
      }
      if (!st.menu) head.rotation.y = lerpAngle(head.rotation.y, 0, dt * 6);

      for (var i = 0; i < extras.spin.length; i++) {
        var s = extras.spin[i];
        if (s.bob) s.obj.position.y = 0.98 + Math.sin(st.t * 2) * 0.04;
        if (s.blink) s.obj.visible = Math.sin(st.t * 6) > -0.3;
        if (s.sway) s.obj.rotation.z = s.sway + Math.sin(st.t * 5 + i) * 0.15 + (st.speed || 0) * 0.4;
      }
      if (extras.cape) extras.cape.rotation.x = -0.08 - sp * 0.45 - (st.grounded ? 0 : 0.3) + Math.sin(st.t * 3) * 0.03;
      if (extras.wings) extras.wings.forEach(function (w) { w.g.rotation.y = w.side * (0.25 + Math.sin(st.t * (st.grounded ? 3 : 9)) * 0.25); });
      if (extras.aura) {
        extras.aura.children.forEach(function (spr) {
          var u = spr.userData; u.ang += dt * u.sp; u.y += dt * 0.5; if (u.y > 3) u.y = 0;
          spr.position.set(Math.cos(u.ang) * u.r, u.y, Math.sin(u.ang) * u.r);
          spr.material.opacity = Math.sin((u.y / 3) * Math.PI);
        });
      }
      if (extras.glowSprite) extras.glowSprite.material.opacity = 0.38 + Math.sin(st.t * 4) * 0.08;
    }

    function setQuality(detail) {
      extras.lights.forEach(function (l) { l.visible = detail >= 2; });
      if (extras.aura) extras.aura.visible = detail >= 1;
    }

    function dispose() {
      root.traverse(function (o) {
        if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
        if (o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.dispose(); });
        }
      });
    }

    return { root: root, parts: parts, def: def, look: look, extras: extras, animate: animate, setQuality: setQuality, dispose: dispose };
  };

  function lerpAngle(a, b, t) { return a + (b - a) * Math.min(1, t); }
})(window.DOD);
