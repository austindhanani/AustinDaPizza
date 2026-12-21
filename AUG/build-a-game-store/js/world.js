// 3D world: renderer, lighting, the store building, surroundings, placed items,
// placement ghost/grid, picking and wall cutaways.
(function () {
  'use strict';

  const T = THREE;
  const PI = Math.PI;
  const W = BGS.World = {};
  const TILE = BGS.TILE, H = BGS.FLOOR_H;
  const WALL_T = 0.25;

  let renderer, scene, camera, hemi, sun;
  let buildingGroup, envGroup, roofGroup, storeys = [], sideWalls = [];
  let posters = [], curState = null;   // wall poster frames: { key, mesh }
  const itemsRoot = [];
  const crowdRoot = [];   // simulated customers, one group per floor
  const itemObjs = new Map();
  let animated = [];
  let ghost = null, ghostDef = null, ghostValid = null, tileMarker, gridLines = null, selMarker;
  let hiddenUid = null;
  let view = { mode: 'home', floor: 0, exterior: false };
  let dims = { w: 5, d: 4 }, floors = 1;
  const raycaster = new T.Raycaster();
  const ndc = new T.Vector2();
  const tmpV = new T.Vector3();
  let quality = 'high';

  W.getCamera = function () { return camera; };
  W.crowdRoot = function (f) { return crowdRoot[f]; };
  W.getRenderer = function () { return renderer; };
  W.size = function () { return { x: dims.w * TILE, z: dims.d * TILE, floors: floors }; };

  // ---- Init -------------------------------------------------------------
  W.init = function (canvas) {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    scene = new T.Scene();
    scene.background = skyTexture();
    scene.fog = new T.Fog(0xcfe6ff, 140, 420);

    camera = new T.PerspectiveCamera(45, 1, 0.1, 1200);

    hemi = new T.HemisphereLight(0xe4f1ff, 0x6a7b55, 1.15);
    scene.add(hemi);
    sun = new T.DirectionalLight(0xfff0d8, 2.5);
    sun.castShadow = true;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);

    // Endless lawn
    const grass = BGS.Models.canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#6aa84f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(40,90,30,0.25)' : 'rgba(150,200,100,0.22)';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 3);
      }
    });
    grass.wrapS = grass.wrapT = T.RepeatWrapping;
    grass.repeat.set(120, 120);
    const ground = new T.Mesh(new T.PlaneGeometry(1600, 1600), new T.MeshStandardMaterial({ map: grass, roughness: 1 }));
    ground.rotation.x = -PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    buildingGroup = new T.Group();
    envGroup = new T.Group();
    scene.add(buildingGroup, envGroup);
    for (let f = 0; f < 2; f++) {
      itemsRoot[f] = new T.Group();
      itemsRoot[f].position.y = f * H;
      scene.add(itemsRoot[f]);
      crowdRoot[f] = new T.Group();
      crowdRoot[f].position.y = f * H;
      scene.add(crowdRoot[f]);
    }

    tileMarker = new T.Mesh(new T.PlaneGeometry(TILE * 0.94, TILE * 0.94),
      new T.MeshBasicMaterial({ color: 0x3cff8a, transparent: true, opacity: 0.45, depthWrite: false }));
    tileMarker.rotation.x = -PI / 2;
    tileMarker.renderOrder = 5;
    tileMarker.visible = false;
    scene.add(tileMarker);

    selMarker = new T.Mesh(new T.RingGeometry(0.8, 0.92, 48),
      new T.MeshBasicMaterial({ color: 0x35e7ff, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
    selMarker.rotation.x = -PI / 2;
    selMarker.renderOrder = 6;
    selMarker.visible = false;
    scene.add(selMarker);

    window.addEventListener('resize', W.resize);
    W.resize();
  };

  function skyTexture() {
    return BGS.Models.canvasTex(4, 512, function (g, w, h) {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#5aa7ff');
      gr.addColorStop(0.55, '#a9d4ff');
      gr.addColorStop(1, '#e8f4ff');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }

  // Horizontal shift of the rendered view (used on the homepage so the
  // store appears beside the menu card instead of behind it).
  let viewShift = 0;
  W.setViewShift = function (frac) { viewShift = frac; W.resize(); };

  W.resize = function () {
    if (!renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (viewShift && w >= 980) camera.setViewOffset(w, h, -viewShift * w, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };

  W.setQuality = function (q) {
    quality = q;
    const dpr = window.devicePixelRatio || 1;
    const shadows = q !== 'low';
    renderer.setPixelRatio(q === 'low' ? Math.min(dpr, 1) : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2));
    if (renderer.shadowMap.enabled !== shadows) {
      renderer.shadowMap.enabled = shadows;
      scene.traverse(function (o) {
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { m.needsUpdate = true; });
      });
    }
    const size = q === 'high' ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    W.resize();
  };

  // ---- Textures for the building ----------------------------------------
  const texCache = {};
  function floorTextures(theme) {
    if (texCache['floor' + theme.id]) return texCache['floor' + theme.id];
    const S = 256, half = S / 2;
    const map = BGS.Models.canvasTex(S, S, function (g) {
      if (theme.wood) {
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? theme.floorA : theme.floorB;
          g.fillRect(0, i * 32, S, 32);
          g.fillStyle = 'rgba(0,0,0,0.08)';
          for (let k = 0; k < 6; k++) g.fillRect(Math.random() * S, i * 32 + Math.random() * 30, 40 + Math.random() * 60, 1);
          g.fillStyle = theme.line;
          g.fillRect(0, i * 32, S, 2);
          g.fillRect(((i * 97) % S), i * 32, 2, 32);
        }
      } else {
        for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) {
          g.fillStyle = (x + y) % 2 ? theme.floorB : theme.floorA;
          g.fillRect(x * half, y * half, half, half);
        }
        if (theme.marble) {
          g.strokeStyle = 'rgba(160,140,110,0.35)'; g.lineWidth = 1.5;
          for (let i = 0; i < 9; i++) {
            g.beginPath(); g.moveTo(Math.random() * S, Math.random() * S);
            g.bezierCurveTo(Math.random() * S, Math.random() * S, Math.random() * S, Math.random() * S, Math.random() * S, Math.random() * S);
            g.stroke();
          }
        }
        if (theme.stars) {
          for (let i = 0; i < 70; i++) {
            g.fillStyle = 'rgba(255,255,255,' + (0.3 + Math.random() * 0.7) + ')';
            g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5);
          }
        }
        g.strokeStyle = theme.line; g.lineWidth = 3;
        g.strokeRect(0, 0, S, S);
        g.beginPath(); g.moveTo(half, 0); g.lineTo(half, S); g.moveTo(0, half); g.lineTo(S, half); g.stroke();
      }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    let emap = null;
    if (theme.glowLine) {
      emap = BGS.Models.canvasTex(S, S, function (g) {
        g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
        g.strokeStyle = theme.line; g.lineWidth = 3;
        g.strokeRect(0, 0, S, S);
        g.beginPath(); g.moveTo(half, 0); g.lineTo(half, S); g.moveTo(0, half); g.lineTo(S, half); g.stroke();
      });
      emap.wrapS = emap.wrapT = T.RepeatWrapping;
    }
    return (texCache['floor' + theme.id] = { map: map, emap: emap });
  }

  function plankTexture(color) {
    const key = 'plank' + color;
    if (texCache[key]) return texCache[key];
    const t = BGS.Models.canvasTex(256, 256, function (g, w, h) {
      const base = new T.Color(color);
      for (let row = 0; row < 8; row++) {
        g.fillStyle = '#' + base.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.08).getHexString();
        g.fillRect(0, row * 32, w, 32);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, row * 32 + 30, w, 2);
      }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return (texCache[key] = t);
  }

  function brickTexture(color) {
    const key = 'brick' + color;
    if (texCache[key]) return texCache[key];
    const t = BGS.Models.canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, w, h);
      const base = new T.Color(color);
      for (let row = 0; row < 8; row++) {
        for (let col = -1; col < 5; col++) {
          const c = base.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
          g.fillStyle = '#' + c.getHexString();
          const x = col * 64 + (row % 2) * 32;
          g.fillRect(x + 2, row * 32 + 2, 60, 28);
        }
      }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return (texCache[key] = t);
  }

  function signTexture(name, color) {
    return BGS.Models.canvasTex(1024, 192, function (g, w, h) {
      g.fillStyle = '#121528'; g.fillRect(0, 0, w, h);
      g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
      g.shadowColor = color; g.shadowBlur = 24;
      g.fillStyle = color;
      let size = 96;
      g.font = 'bold ' + size + 'px Arial Black, Arial, sans-serif';
      while (g.measureText(name).width > w - 80 && size > 30) { size -= 4; g.font = 'bold ' + size + 'px Arial Black, Arial, sans-serif'; }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, w / 2, h / 2 + 4);
    });
  }

  // ---- Building ---------------------------------------------------------
  function disposeGroup(group) {
    group.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          if (m.map && m.map.userData.owned) m.map.dispose();
          m.dispose();
        });
      }
    });
    group.clear();
  }

  function mesh(g, m, x, y, z, parent, shadow) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = shadow !== false;
    o.receiveShadow = true;
    (parent || buildingGroup).add(o);
    return o;
  }
  function std(color, o) {
    o = o || {};
    return new T.MeshStandardMaterial({
      color: color, roughness: o.r !== undefined ? o.r : 0.8, metalness: o.m || 0,
      map: o.map || null, emissive: o.e ? new T.Color(o.e) : new T.Color(0), emissiveIntensity: o.ei || 1,
      transparent: !!o.t, opacity: o.o !== undefined ? o.o : 1, depthWrite: !o.t
    });
  }

  W.buildStore = function (state) {
    disposeGroup(buildingGroup);
    disposeGroup(envGroup);
    storeys = [];
    sideWalls = [];
    posters = [];
    curState = state;

    dims = BGS.storeDims(state.level);
    floors = 1;
    const theme = BGS.THEMES.find(function (t) { return t.id === state.theme; }) || BGS.THEMES[0];
    const ext = theme.ext;   // the theme also styles the outside of the building
    const X = dims.w * TILE, Z = dims.d * TILE;

    // Shared materials for this build
    const ft = floorTextures(theme);
    let extMap = null;
    if (ext.brick) extMap = brickTexture(ext.wall);
    if (ext.wood) extMap = plankTexture(ext.wall);
    const mats = {
      floorMat: function (rx, rz, ox, oz) {
        const map = ft.map.clone(); map.needsUpdate = true; map.userData.owned = true;
        map.repeat.set(rx / 2, rz / 2); map.offset.set((ox || 0) / 2, (oz || 0) / 2);
        const m = std('#ffffff', { map: map, r: theme.marble ? 0.25 : 0.7 });
        if (ft.emap) {
          const em = ft.emap.clone(); em.needsUpdate = true; em.userData.owned = true;
          em.repeat.copy(map.repeat); em.offset.copy(map.offset);
          m.emissiveMap = em; m.emissive.set('#ffffff'); m.emissiveIntensity = 0.55;
        }
        return m;
      },
      interior: std(theme.wall, { r: 0.9 }),
      exterior: function (len) {
        if (!extMap) return std(ext.wall, { r: ext.metal ? 0.35 : 0.85, m: ext.metal ? 0.6 : 0 });
        const t = extMap.clone(); t.needsUpdate = true; t.userData.owned = true;
        t.repeat.set(len / 2.2, H / 1.1);
        return std('#ffffff', { map: t, r: 0.9 });
      },
      trim: std(ext.trim, { r: 0.5, e: ext.neon ? ext.trim : null, ei: 0.8 }),
      accent: std(theme.accent, { r: 0.5, e: theme.glowLine ? theme.accent : null, ei: 0.9 }),
      glass: std('#bfe3ff', { r: 0.05, m: 0.2, t: true, o: 0.28 }),
      window: std('#2c4a66', { r: 0.1, m: 0.6 }),
      frame: std('#2b2f36', { r: 0.4, m: 0.6 }),
      concrete: std('#c9c6bf', { r: 0.95 })
    };
    if (theme.stars) {
      const stars = BGS.Models.canvasTex(256, 256, function (g, w, h) {
        g.fillStyle = theme.wall; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(255,255,255,' + Math.random() + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
      });
      stars.wrapS = stars.wrapT = T.RepeatWrapping; stars.repeat.set(4, 1); stars.userData.owned = true;
      mats.interior = std('#ffffff', { map: stars, r: 0.9 });
    }

    // Foundation and ground floor
    mesh(new T.BoxGeometry(X + 0.9, 0.3, Z + 0.9), mats.concrete, X / 2, -0.15, Z / 2);
    const f0 = mesh(new T.PlaneGeometry(X, Z), mats.floorMat(dims.w, dims.d), X / 2, 0.02, Z / 2, null, false);
    f0.rotation.x = -PI / 2;

    for (let s = 0; s < floors; s++) {
      const storey = new T.Group();
      buildingGroup.add(storey);
      storeys.push(storey);
      buildWalls(storey, s, X, Z, mats, theme, ext);
    }


    buildRoof(X, Z, mats, ext, state);
    buildSurroundings(X, Z, mats, ext, state);

    // Sun and shadow frustum follow the building size.
    const cx = X / 2, cz = Z / 2, span = Math.max(X, Z) * 0.75 + 14;
    sun.position.set(cx + span * 0.7, span * 1.6 + 20, cz + span * 0.9);
    sun.target.position.set(cx, 0, cz);
    const sc = sun.shadow.camera;
    sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span;
    sc.near = 1; sc.far = span * 5 + 60;
    sc.updateProjectionMatrix();

    rebuildGrid();
    applyVisibility();
  };

  function wallMats(ext, intFace, mats, len) {
    const e = mats.exterior(len);
    const arr = [e, e, mats.trim, e, e, e];
    arr[intFace] = mats.interior;
    return arr;
  }

  // Each side gets a full-height version and a short stub used for cutaways.
  function sideEntry(storey, normal, center) {
    const full = new T.Group(), stub = new T.Group();
    storey.add(full, stub);
    stub.visible = false;
    const e = { full: full, stub: stub, normal: normal, center: center };
    sideWalls.push(e);
    return e;
  }

  function buildWalls(storey, s, X, Z, mats, theme, ext) {
    const yb = s * H;
    const t = WALL_T;
    const stubH = 0.45;

    // Back wall (z = 0), interior faces +z (index 4)
    let e = sideEntry(storey, new T.Vector3(0, 0, -1), new T.Vector3(X / 2, yb, 0));
    mesh(new T.BoxGeometry(X + 2 * t, H, t), wallMats(ext, 4, mats, X), X / 2, yb + H / 2, -t / 2, e.full);
    mesh(new T.BoxGeometry(X + 2 * t, stubH, t), wallMats(ext, 4, mats, X), X / 2, yb + stubH / 2, -t / 2, e.stub);
    decorateWall(e.full, s + '-back', mats, yb, X, function (u, y) { return new T.Vector3(u, y, 0.01); }, 0);

    // Left wall (x = 0), interior +x (index 0)
    e = sideEntry(storey, new T.Vector3(-1, 0, 0), new T.Vector3(0, yb, Z / 2));
    mesh(new T.BoxGeometry(t, H, Z), wallMats(ext, 0, mats, Z), -t / 2, yb + H / 2, Z / 2, e.full);
    mesh(new T.BoxGeometry(t, stubH, Z), wallMats(ext, 0, mats, Z), -t / 2, yb + stubH / 2, Z / 2, e.stub);
    decorateWall(e.full, s + '-left', mats, yb, Z, function (u, y) { return new T.Vector3(0.01, y, u); }, PI / 2);

    // Right wall (x = X), interior -x (index 1)
    e = sideEntry(storey, new T.Vector3(1, 0, 0), new T.Vector3(X, yb, Z / 2));
    mesh(new T.BoxGeometry(t, H, Z), wallMats(ext, 1, mats, Z), X + t / 2, yb + H / 2, Z / 2, e.full);
    mesh(new T.BoxGeometry(t, stubH, Z), wallMats(ext, 1, mats, Z), X + t / 2, yb + stubH / 2, Z / 2, e.stub);
    decorateWall(e.full, s + '-right', mats, yb, Z, function (u, y) { return new T.Vector3(X - 0.01, y, u); }, -PI / 2);
    // Exterior windows on the right side for some life
    for (let u = 3; u < Z - 2; u += 4.5) {
      mesh(new T.BoxGeometry(0.06, 1.6, 2.4), mats.window, X + t + 0.01, yb + 2.2, u, e.full, false);
      mesh(new T.BoxGeometry(0.1, 0.12, 2.6), mats.trim, X + t + 0.03, yb + 1.36, u, e.full);
      mesh(new T.BoxGeometry(0.1, 1.8, 0.12), mats.trim, X + t + 0.03, yb + 2.2, u - 1.25, e.full);
      mesh(new T.BoxGeometry(0.1, 1.8, 0.12), mats.trim, X + t + 0.03, yb + 2.2, u + 1.25, e.full);
    }

    // Front wall (z = Z), storefront glass, interior -z (index 5)
    e = sideEntry(storey, new T.Vector3(0, 0, 1), new T.Vector3(X / 2, yb, Z));
    const zc = Z + t / 2;
    const sill = 0.7, glassTop = 3.0;
    const doorW = s === 0 ? 2.2 : 0;
    const cx = X / 2;
    const spans = doorW ? [[-t, cx - doorW / 2], [cx + doorW / 2, X + t]] : [[-t, X + t]];
    spans.forEach(function (sp) {
      const len = sp[1] - sp[0], mid = (sp[0] + sp[1]) / 2;
      if (len <= 0.01) return;
      mesh(new T.BoxGeometry(len, sill, t), wallMats(ext, 5, mats, len), mid, yb + sill / 2, zc, e.full);
      mesh(new T.BoxGeometry(len, glassTop - sill, 0.06), mats.glass, mid, yb + (sill + glassTop) / 2, zc, e.full, false);
      const n = Math.max(1, Math.round(len / 2.4));
      for (let i = 0; i <= n; i++) {
        mesh(new T.BoxGeometry(0.1, glassTop - sill, t * 0.8), mats.frame, sp[0] + (len * i) / n, yb + (sill + glassTop) / 2, zc, e.full);
      }
    });
    mesh(new T.BoxGeometry(X + 2 * t, H - glassTop, t), wallMats(ext, 5, mats, X), cx, yb + (glassTop + H) / 2, zc, e.full);
    mesh(new T.BoxGeometry(X + 2 * t, 0.12, t + 0.1), mats.trim, cx, yb + glassTop, zc, e.full);
    mesh(new T.BoxGeometry(X + 2 * t, stubH, t), wallMats(ext, 5, mats, X), cx, yb + stubH / 2, zc, e.stub);

    if (s === 0) {
      // Double glass door with frame, handles, awning and OPEN sign
      [-1, 1].forEach(function (sd) {
        mesh(new T.BoxGeometry(doorW / 2 - 0.06, glassTop - 0.1, 0.05), mats.glass, cx + sd * doorW / 4, yb + (glassTop - 0.1) / 2, zc, e.full, false);
        mesh(new T.BoxGeometry(0.08, glassTop, t), mats.frame, cx + sd * doorW / 2, yb + glassTop / 2, zc, e.full);
        mesh(new T.BoxGeometry(0.05, 0.6, 0.08), std('#d9dde3', { m: 0.9, r: 0.2 }), cx + sd * 0.12, yb + 1.2, zc + 0.08, e.full);
      });
      mesh(new T.BoxGeometry(0.06, glassTop, t * 0.6), mats.frame, cx, yb + glassTop / 2, zc, e.full);
      const awning = mesh(new T.BoxGeometry(doorW + 1.4, 0.12, 1.4), mats.trim, cx, yb + glassTop + 0.25, Z + t + 0.6, e.full);
      awning.rotation.x = 0.18;
      const open = mesh(new T.PlaneGeometry(0.9, 0.36), std('#ff3344', { e: '#ff3344', ei: 1.6 }), cx - doorW / 2 - 1.2, yb + 2.2, Z + t + 0.04, e.full, false);
      open.material.map = BGS.Models.canvasTex(128, 52, function (g, w, h) {
        g.fillStyle = '#200'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#ff5566'; g.font = 'bold 36px Arial'; g.textAlign = 'center'; g.fillText('OPEN', w / 2, 40);
      });
      open.material.map.userData.owned = true;
      open.material.emissiveMap = open.material.map;
      open.material.color.set('#ffffff'); open.material.emissive.set('#ffffff');
    }
  }

  // Poster frames, baseboards, accent stripe and sconces on interior walls.
  // Each frame has a stable key (storey-side-index) so its painting is saved.
  function decorateWall(parent, keyBase, mats, yb, len, place, rotY, startOffset) {
    const base = mesh(new T.BoxGeometry(len, 0.14, 0.04), mats.accent, 0, 0, 0, parent, false);
    base.position.copy(place(len / 2, yb + 0.07)); base.rotation.y = rotY;
    const stripe = mesh(new T.BoxGeometry(len, 0.08, 0.03), mats.accent, 0, 0, 0, parent, false);
    stripe.position.copy(place(len / 2, yb + 3.55)); stripe.rotation.y = rotY;
    let i = 0;
    for (let u = (startOffset || 0) + 1.6; u < len - 1.0; u += 3.6) {
      const frame = mesh(new T.BoxGeometry(1.29, 1.69, 0.04), mats.frame, 0, 0, 0, parent, false);
      frame.position.copy(place(u, yb + 2.3)); frame.rotation.y = rotY;
      const key = keyBase + '-' + i;
      const p = mesh(new T.PlaneGeometry(1.15, 1.55), new T.MeshStandardMaterial({ map: BGS.Paintings.texture(curState.posters[key]), roughness: 0.6 }), 0, 0, 0, parent, false);
      p.position.copy(place(u, yb + 2.3)).add(new T.Vector3(Math.sin(rotY), 0, Math.cos(rotY)).multiplyScalar(0.025));
      p.rotation.y = rotY;
      p.userData.posterKey = key;
      posters.push({ key: key, mesh: p });
      const lamp = mesh(new T.BoxGeometry(0.5, 0.08, 0.12), std('#fff6dc', { e: '#fff1c4', ei: 1.4 }), 0, 0, 0, parent, false);
      lamp.position.copy(place(u, yb + 3.25)); lamp.rotation.y = rotY;
      i++;
    }
  }

  function buildRoof(X, Z, mats, ext, state) {
    roofGroup = new T.Group();
    buildingGroup.add(roofGroup);
    const top = floors * H;
    mesh(new T.BoxGeometry(X + 0.8, 0.3, Z + 0.8), std(ext.roof, { r: 0.9 }), X / 2, top + 0.15, Z / 2, roofGroup);
    const ph = 0.6, pt = 0.25;
    mesh(new T.BoxGeometry(X + 0.8, ph, pt), mats.trim, X / 2, top + 0.3 + ph / 2, -0.4 + pt / 2, roofGroup);
    mesh(new T.BoxGeometry(X + 0.8, ph, pt), mats.trim, X / 2, top + 0.3 + ph / 2, Z + 0.4 - pt / 2, roofGroup);
    mesh(new T.BoxGeometry(pt, ph, Z + 0.8), mats.trim, -0.4 + pt / 2, top + 0.3 + ph / 2, Z / 2, roofGroup);
    mesh(new T.BoxGeometry(pt, ph, Z + 0.8), mats.trim, X + 0.4 - pt / 2, top + 0.3 + ph / 2, Z / 2, roofGroup);
    // Rooftop AC units
    const acMat = std('#b9bec6', { m: 0.5, r: 0.5 });
    const fanMat = std('#3a3f47', { r: 0.6 });
    const nx = Math.max(1, Math.floor(X / 9)), nz = Math.max(1, Math.floor(Z / 9));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = ((i + 0.5) * X) / nx, z = ((j + 0.5) * Z) / nz * 0.7;
      mesh(new T.BoxGeometry(1.6, 0.9, 1.2), acMat, x, top + 0.75, z, roofGroup);
      mesh(new T.CylinderGeometry(0.4, 0.4, 0.05, 16), fanMat, x, top + 1.22, z, roofGroup);
    }
    // Big illuminated sign on the facade
    const signW = Math.min(X * 0.8, 16), signH = signW * 0.19;
    const tex = signTexture(state.storeName, state.signColor);
    tex.userData.owned = true;
    const sm = new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.4 });
    const sign = mesh(new T.PlaneGeometry(signW, signH), sm, X / 2, top + 0.6 + signH / 2, Z + 0.42, roofGroup, false);
    mesh(new T.BoxGeometry(signW + 0.2, signH + 0.2, 0.15), mats.frame, X / 2, sign.position.y, Z + 0.33, roofGroup);
  }

  function buildSurroundings(X, Z, mats, ext, state) {
    const g = envGroup;
    const walk = std('#d6d2ca', { r: 0.95 });
    const asphalt = std('#3b3e44', { r: 0.95 });
    const white = std('#f2f2f2', { r: 0.8 });
    // Sidewalk ring and front plaza
    mesh(new T.BoxGeometry(X + 6, 0.1, Z + 6), walk, X / 2, -0.07, Z / 2, g, false);
    const lotZ0 = Z + 3, lotD = 13, lotX0 = -3, lotX1 = X + 3;
    mesh(new T.BoxGeometry(lotX1 - lotX0, 0.06, lotD), asphalt, (lotX0 + lotX1) / 2, -0.06, lotZ0 + lotD / 2, g, false);
    // Parking stalls (two rows)
    for (let x = lotX0 + 1; x <= lotX1 - 1; x += 2.8) {
      mesh(new T.BoxGeometry(0.12, 0.02, 4.6), white, x, -0.025, lotZ0 + 2.6, g, false);
      mesh(new T.BoxGeometry(0.12, 0.02, 4.6), white, x, -0.025, lotZ0 + lotD - 2.6, g, false);
    }
    // Sidewalk + road
    const roadZ = lotZ0 + lotD + 2;
    mesh(new T.BoxGeometry(800, 0.1, 2), walk, X / 2, -0.07, lotZ0 + lotD + 1, g, false);
    mesh(new T.BoxGeometry(800, 0.06, 9), asphalt, X / 2, -0.06, roadZ + 4.5, g, false);
    for (let x = X / 2 - 300; x < X / 2 + 300; x += 6) {
      mesh(new T.BoxGeometry(2.6, 0.02, 0.16), std('#ffd75e', { r: 0.8 }), x, -0.025, roadZ + 4.5, g, false);
    }
    // Street lamps
    const poleMat = std('#2b2f36', { m: 0.7, r: 0.4 });
    const lampMat = std('#fff3d1', { e: '#ffe9b0', ei: 1.5 });
    for (let x = lotX0; x <= lotX1 + 0.1; x += Math.max(8, (lotX1 - lotX0) / Math.ceil((lotX1 - lotX0) / 12))) {
      mesh(new T.CylinderGeometry(0.08, 0.1, 5, 8), poleMat, x, 2.5, roadZ - 0.6, g);
      mesh(new T.BoxGeometry(0.9, 0.12, 0.3), poleMat, x, 5, roadZ - 0.3, g);
      mesh(new T.BoxGeometry(0.6, 0.06, 0.22), lampMat, x, 4.93, roadZ - 0.15, g, false);
    }
    // Pylon sign near the road
    const px = lotX1 + 2.2, pz = roadZ - 1.5;
    mesh(new T.BoxGeometry(0.4, 5.5, 0.4), poleMat, px, 2.75, pz, g);
    const ptex = signTexture(state.storeName, state.signColor);
    ptex.userData.owned = true;
    const pm = new T.MeshStandardMaterial({ map: ptex, emissiveMap: ptex, emissive: 0xffffff, emissiveIntensity: 1.1 });
    const board = new T.Mesh(new T.BoxGeometry(5.2, 1.0, 0.3), [mats.frame, mats.frame, mats.frame, mats.frame, pm, pm]);
    board.position.set(px, 6, pz);
    board.castShadow = true;
    g.add(board);
    // Hedges along the facade
    const hedge = std('#3f8a3f', { r: 0.9 });
    const doorX = X / 2;
    for (let x = 0.6; x < X - 0.4; x += 1.2) {
      if (Math.abs(x - doorX) < 2.4) continue;
      const b = mesh(new T.IcosahedronGeometry(0.5, 0), hedge, x, 0.35, Z + 0.85, g);
      b.scale.set(1.2, 0.8, 0.9);
    }
    // Trees around the property (instanced)
    const spots = [];
    for (let x = -8; x <= X + 8; x += 5.5) spots.push([x, -7 - Math.random() * 3]);
    for (let z = -2; z <= Z + 14; z += 5.5) { spots.push([-7 - Math.random() * 3, z]); spots.push([X + 8 + Math.random() * 3, z]); }
    for (let x = -30; x <= X + 30; x += 7) spots.push([x, roadZ + 13 + Math.random() * 6]);
    const trunks = new T.InstancedMesh(new T.CylinderGeometry(0.18, 0.26, 2, 7), std('#7a5233', { r: 1 }), spots.length);
    const leaves = new T.InstancedMesh(new T.IcosahedronGeometry(1.5, 0), std('#4f9a45', { r: 0.9 }), spots.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), pos = new T.Vector3();
    const tint = new T.Color();
    spots.forEach(function (p, i) {
      const s = 0.8 + Math.random() * 0.6;
      pos.set(p[0], s, p[1]); sc.set(s, s, s); q.setFromEuler(new T.Euler(0, Math.random() * PI, 0));
      m4.compose(pos, q, sc); trunks.setMatrixAt(i, m4);
      pos.set(p[0], s * 2.6, p[1]); sc.set(s, s * 1.15, s);
      m4.compose(pos, q, sc); leaves.setMatrixAt(i, m4);
      leaves.setColorAt(i, tint.setHSL(0.27 + Math.random() * 0.06, 0.5, 0.32 + Math.random() * 0.12));
    });
    trunks.castShadow = leaves.castShadow = true;
    g.add(trunks, leaves);
  }

  // ---- Grid overlay -----------------------------------------------------
  function rebuildGrid() {
    if (gridLines) { scene.remove(gridLines); gridLines.geometry.dispose(); gridLines.material.dispose(); }
    const pts = [];
    const X = dims.w * TILE, Z = dims.d * TILE;
    for (let i = 0; i <= dims.w; i++) pts.push(i * TILE, 0, 0, i * TILE, 0, Z);
    for (let j = 0; j <= dims.d; j++) pts.push(0, 0, j * TILE, X, 0, j * TILE);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    gridLines = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x2f7bff, transparent: true, opacity: 0.75, depthWrite: false }));
    gridLines.renderOrder = 4;
    gridLines.visible = false;
    scene.add(gridLines);
  }

  W.showGrid = function (on) {
    if (!gridLines) return;
    gridLines.visible = on;
    gridLines.position.y = view.floor * H + 0.03;
  };

  // ---- Items ------------------------------------------------------------
  W.syncItems = function (state) {
    const seen = new Set();
    state.placed.forEach(function (p) {
      seen.add(p.u);
      let obj = itemObjs.get(p.u);
      if (!obj) {
        obj = BGS.Models.create(p.k, p.id);
        obj.userData.uid = p.u;
        obj.userData.kind = p.k;
        obj.userData.pid = p.id;
        itemObjs.set(p.u, obj);
      }
      if (obj.parent !== itemsRoot[p.f]) itemsRoot[p.f].add(obj);
      const fp = BGS.footprint(BGS.itemDef(p.k, p.id), p.r);
      obj.position.set((p.x + fp.w / 2) * TILE, 0, (p.z + fp.d / 2) * TILE);
      obj.userData.span = Math.max(fp.w, fp.d);
      obj.rotation.y = p.r * PI / 2;
      obj.visible = p.u !== hiddenUid;
      if (p.text !== undefined && (obj.userData.signText !== p.text || obj.userData.signColor !== p.color)) applySignText(obj, p);
      if (p.k === 'p') {
        const fx = obj.getObjectByName('upgradeFx');
        const up = !!state.upgrades[p.id];
        if (up && !fx) obj.add(BGS.Models.upgradeFx());
        else if (!up && fx) obj.remove(fx);
      }
    });
    itemObjs.forEach(function (obj, uid) {
      if (!seen.has(uid)) { if (obj.parent) obj.parent.remove(obj); itemObjs.delete(uid); }
    });
    animated = [];
    itemsRoot.forEach(function (r) { BGS.Models.collectAnimated(r, animated); });
  };

  // Each sign gets its own texture showing the text typed for it.
  function applySignText(obj, p) {
    const old = obj.userData.signMat;
    const t = BGS.Models.signTexture(p.text, p.color || BGS.SIGN_COLORS[0]);
    const m = new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6 });
    ['signFace', 'signBack'].forEach(function (n) { const f = obj.getObjectByName(n); if (f) f.material = m; });
    if (old) { old.map.dispose(); old.dispose(); }
    obj.userData.signMat = m;
    obj.userData.signText = p.text;
    obj.userData.signColor = p.color;
  }

  W.setHiddenUid = function (uid) {
    hiddenUid = uid;
    itemObjs.forEach(function (obj, u) { obj.visible = u !== uid; });
  };

  W.itemWorldPos = function (uid, out) {
    const obj = itemObjs.get(uid);
    if (!obj || !obj.parent) return null;
    out = out || new T.Vector3();
    out.copy(obj.position);
    out.y += obj.parent.position.y;
    return out;
  };

  // ---- Ghost / markers --------------------------------------------------
  const ghostOk = new T.MeshBasicMaterial({ color: 0x3cff8a, transparent: true, opacity: 0.62, depthWrite: false });
  const ghostBad = new T.MeshBasicMaterial({ color: 0xff4d5a, transparent: true, opacity: 0.5, depthWrite: false });

  W.setGhost = function (kind, id) {
    ghostDef = BGS.itemDef(kind, id);
    W.clearGhost();
    ghost = BGS.Models.create(kind, id);
    ghost.traverse(function (o) { if (o.isMesh) { o.material = ghostOk; o.castShadow = false; o.renderOrder = 7; } });
    ghost.visible = false;
    ghostValid = true;
    scene.add(ghost);
  };

  // tile is the corner tile of the item's footprint.
  W.updateGhost = function (tile, rot, valid) {
    if (!ghost) return;
    if (!tile) { ghost.visible = false; tileMarker.visible = false; return; }
    const fp = BGS.footprint(ghostDef, rot);
    ghost.visible = true;
    ghost.position.set((tile.x + fp.w / 2) * TILE, view.floor * H, (tile.z + fp.d / 2) * TILE);
    ghost.rotation.y = rot * PI / 2;
    if (valid !== ghostValid) {
      ghostValid = valid;
      ghost.traverse(function (o) { if (o.isMesh) o.material = valid ? ghostOk : ghostBad; });
    }
    W.markTile(tile, valid, fp);
  };

  W.markTile = function (tile, valid, fp) {
    if (!tile) { tileMarker.visible = false; return; }
    fp = fp || { w: 1, d: 1 };
    tileMarker.visible = true;
    tileMarker.scale.set(fp.w, fp.d, 1);
    tileMarker.position.set((tile.x + fp.w / 2) * TILE, view.floor * H + 0.06, (tile.z + fp.d / 2) * TILE);
    tileMarker.material.color.set(valid ? 0x3cff8a : 0xff4d5a);
  };

  W.clearGhost = function () {
    if (ghost) scene.remove(ghost);
    ghost = null;
    tileMarker.visible = false;
  };

  W.setSelected = function (uid) {
    if (uid == null || !itemObjs.has(uid)) { selMarker.visible = false; selMarker.userData.uid = null; return; }
    selMarker.visible = true;
    selMarker.userData.uid = uid;
  };

  // ---- Picking ----------------------------------------------------------
  function setRay(cx, cy) {
    ndc.x = (cx / window.innerWidth) * 2 - 1;
    ndc.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
  }

  W.pickItem = function (cx, cy) {
    setRay(cx, cy);
    const root = itemsRoot[view.floor];
    if (!root.visible) return null;
    const hits = raycaster.intersectObjects(root.children, true);
    for (let i = 0; i < hits.length; i++) {
      let o = hits[i].object;
      while (o && o.userData.uid === undefined) o = o.parent;
      if (o && o.visible) return o.userData.uid;
    }
    return null;
  };

  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  // Poster frame under the pointer (only frames on walls currently shown).
  W.pickPoster = function (cx, cy) {
    setRay(cx, cy);
    const shown = posters.filter(function (p) {
      for (let o = p.mesh; o; o = o.parent) if (!o.visible) return false;
      return true;
    }).map(function (p) { return p.mesh; });
    const hit = raycaster.intersectObjects(shown, false)[0];
    if (!hit) return null;
    // Ignore a frame hidden behind an item standing in front of it.
    const items = raycaster.intersectObjects(itemsRoot[view.floor].children, true)[0];
    if (items && items.distance < hit.distance) return null;
    return hit.object.userData.posterKey;
  };

  W.updatePosters = function (state) {
    posters.forEach(function (p) {
      const tex = BGS.Paintings.texture(state.posters[p.key]);
      if (p.mesh.material.map !== tex) { p.mesh.material.map = tex; p.mesh.material.needsUpdate = true; }
    });
  };

  W.pickTile = function (cx, cy) {
    setRay(cx, cy);
    plane.constant = -(view.floor * H);
    if (!raycaster.ray.intersectPlane(plane, tmpV)) return null;
    const x = Math.floor(tmpV.x / TILE), z = Math.floor(tmpV.z / TILE);
    if (x < 0 || z < 0 || x >= dims.w || z >= dims.d) return null;
    return { x: x, z: z };
  };

  // ---- View / visibility -------------------------------------------------
  W.setView = function (v) {
    Object.assign(view, v);
    if (view.floor >= floors) view.floor = 0;
    applyVisibility();
    if (gridLines) gridLines.position.y = view.floor * H + 0.03;
  };
  W.getView = function () { return view; };

  function applyVisibility() {
    const interior = view.mode === 'store' && !view.exterior;
    if (roofGroup) roofGroup.visible = !interior;
    if (storeys[1]) storeys[1].visible = !interior || view.floor >= 1;
    itemsRoot[1].visible = floors > 1 && (!interior || view.floor >= 1);
    itemsRoot[0].visible = true;
    crowdRoot[1].visible = itemsRoot[1].visible;
    if (!interior) sideWalls.forEach(function (e) { e.full.visible = true; e.stub.visible = false; });
  }

  function updateCutaway() {
    const interior = view.mode === 'store' && !view.exterior;
    if (!interior) return;
    for (let i = 0; i < sideWalls.length; i++) {
      const e = sideWalls[i];
      tmpV.copy(camera.position).sub(e.center);
      tmpV.y = 0;
      const outside = tmpV.dot(e.normal) > 0;
      e.full.visible = !outside;
      e.stub.visible = outside;
    }
  }

  // ---- Frame ------------------------------------------------------------
  W.render = function (t, dt) {
    BGS.Models.animate(animated, t, dt);
    if (selMarker.visible) {
      const p = W.itemWorldPos(selMarker.userData.uid, tmpV);
      if (p) {
        selMarker.position.set(p.x, p.y + 0.07, p.z);
        const obj = itemObjs.get(selMarker.userData.uid);
        const s = (1 + Math.sin(t * 5) * 0.06) * (obj && obj.userData.span > 1 ? obj.userData.span * 0.85 : 1);
        selMarker.scale.set(s, s, s);
      }
    }
    updateCutaway();
    renderer.render(scene, camera);
  };
})();
