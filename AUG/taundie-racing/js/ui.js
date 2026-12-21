/* Taundie Racing Legends — menus, showcase, game flow, main loop */
'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const S = () => TRL.state;
  const Race = TRL.Race;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isTouch = () => {
    const t = S().settings.touch;
    if (t === 'on') return true; if (t === 'off') return false;
    return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  };

  if (!window.THREE) {
    $('loading').classList.add('err');
    $('loadMsg').textContent = 'Could not load the 3D engine. Check your connection and reload.';
    return;
  }

  /* ---------- Renderer ---------- */
  let renderer, W = 0, H = 0;
  const showCam = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const raceCam = new THREE.PerspectiveCamera(62, 1, 0.3, 5000);

  function quality() {
    const q = S().settings.quality;
    if (q === 'auto') return isTouch() ? 'low' : 'high';
    return q;
  }
  function pixelRatio() {
    const q = quality(), d = window.devicePixelRatio || 1;
    return q === 'low' ? Math.min(d, 1.25) : Math.min(d, 2);
  }

  function initGL() {
    renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(pixelRatio());
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15 * TRL.BRIGHTNESS;
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(W, H, false);
    [showCam, raceCam].forEach(c => { c.aspect = W / H; c.updateProjectionMatrix(); });
    const fx = $('fx'); const r = Math.min(window.devicePixelRatio || 1, 1.5);
    fx.width = Math.round(W * r); fx.height = Math.round(H * r);
    frameShowcase();
  }

  /* ---------- Showcase (menu 3D scene) ---------- */
  const Show = { scene: new THREE.Scene(), model: null, key: '', angle: -0.6, spin: 0.25, drag: null, drop: 0, carId: null, custom: null };
  function buildShowcase() {
    const sc = Show.scene;
    sc.background = new THREE.Color('#07080b');
    sc.fog = new THREE.Fog('#07080b', 16, 46);
    // Studio reflections
    const pm = new THREE.PMREMGenerator(renderer);
    const studio = new THREE.Scene();
    studio.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), new THREE.MeshBasicMaterial({ color: '#0b0c10', side: THREE.BackSide })));
    const box = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
    box(30, 6, 0, 30, 0, '#ffffff'); box(24, 8, 22, 10, 12, '#fff0d0'); box(24, 8, -22, 10, -12, '#c9e2ff'); box(40, 3, 0, 4, -30, '#e8b64a'); box(40, 3, 0, 4, 30, '#e8b64a');
    sc.environment = pm.fromScene(studio, 0.03).texture;
    pm.dispose();
    // Floor
    const floorTex = TRL.canvasTex(512, 512, (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, '#2a2418'); r.addColorStop(0.35, '#131318'); r.addColorStop(1, '#07080b');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(232,182,74,0.12)'; g.lineWidth = 1;
      for (let k = 0; k < w; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 64), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45, metalness: 0.5, envMapIntensity: 0.12 }));
    floor.rotation.x = -Math.PI / 2; sc.add(floor);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#e8b64a' });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.025, 6, 96), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.01; sc.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.012, 6, 96), new THREE.MeshBasicMaterial({ color: '#7a5a1c' })); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.01; sc.add(ring2);
    // Light bars on the back wall
    const barMat = new THREE.MeshBasicMaterial({ color: '#e8b64a' });
    for (let k = -4; k <= 4; k++) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 9), barMat);
      b.position.set(k * 3.2, 4.5, -16 + Math.abs(k) * 0.8); b.rotation.z = 0.32; sc.add(b);
    }
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: TRL.Models.logoTex(), transparent: true, opacity: 0.16, depthWrite: false }));
    logo.position.set(0, 5.5, -17); sc.add(logo);
    // Lights
    sc.add(new THREE.HemisphereLight('#ffffff', '#1a1a1f', 0.5));
    const key = new THREE.SpotLight('#fff1d8', 1.5, 40, 0.5, 0.9); key.position.set(6, 9, 7); sc.add(key);
    const rim = new THREE.SpotLight('#e8b64a', 2.4, 40, 0.7, 0.5); rim.position.set(-7, 5, -7); sc.add(rim);
    const fill = new THREE.DirectionalLight('#7fb0ff', 0.5); fill.position.set(-6, 3, 6); sc.add(fill);
    // Dust
    const dust = []; for (let k = 0; k < 160; k++) dust.push((Math.random() - 0.5) * 30, Math.random() * 10, (Math.random() - 0.5) * 30);
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3));
    Show.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#e8b64a', size: 0.06, transparent: true, opacity: 0.5 }));
    sc.add(Show.dust);

    const cv = $('gl');
    cv.addEventListener('pointerdown', e => { Show.drag = { x: e.clientX, a: Show.angle }; Show.spin = 0; });
    window.addEventListener('pointermove', e => { if (Show.drag) Show.angle = Show.drag.a + (e.clientX - Show.drag.x) * 0.01; });
    window.addEventListener('pointerup', () => { if (Show.drag) { Show.drag = null; Show.spin = 0.25; } });
  }

  function showCar(id, custom) {
    // Leaving the case view mid-opening: finish it so the pull is never lost
    if (Show.caseAnim && !Show.caseAnim.done) { Show.caseAnim.done = true; Show.caseAnim.onDone(); }
    const key = id + JSON.stringify(custom || {});
    if (key === Show.key) return;
    dropCaseCard();
    Show.key = key; Show.carId = id;
    if (Show.model) Show.scene.remove(Show.model);
    const def = TRL.carById(id);
    Show.model = TRL.Models.build(def, custom || TRL.defaultCustom());
    Show.scene.add(Show.model);
    Show.drop = 1;
    frameShowcase();
  }

  function showCaseModel() {
    const color = TRL.CASES[caseSel].color;
    if (Show.key === 'case:' + color) return;
    dropCaseCard();
    Show.key = 'case:' + color; Show.carId = null;
    if (Show.model) Show.scene.remove(Show.model);
    Show.model = TRL.Models.buildCase(color); Show.scene.add(Show.model);
    Show.drop = 1; Show.caseAnim = null;
    // Item card that pops out of the case during openings
    const cardMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    Show.card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.25), cardMat); Show.card.visible = false;
    Show.scene.add(Show.card);
    frameShowcase();
  }
  function dropCaseCard() { if (Show.card) { Show.scene.remove(Show.card); Show.card.material.dispose(); Show.card = null; } }

  function frameShowcase() {
    if (!Show.model) return;
    const len = Show.model.userData.len;
    const portrait = W / H < 0.85;
    let dist = 6.2 + len * 1.05 + (Show.model.userData.def.shape.heli ? 2 : 0);
    if (['garage', 'dealer', 'custom'].includes(screen) && W > 820) dist *= 1.15;
    if (portrait) dist *= 1.55;
    Show.dist = dist;
    showCam.clearViewOffset();
    const sideScreens = ['garage', 'dealer', 'custom'];
    if (sideScreens.includes(screen)) {
      if (W > 820 || (H < 520 && W > H)) showCam.setViewOffset(W, H, Math.min(W * 0.22, W > 820 ? 215 : W * 0.27), W > 820 ? H * 0.17 : 0, W, H);
      else { const top = 90, stageH = (H - top) * 0.34; showCam.setViewOffset(W, H, 0, H / 2 - (top + stageH / 2) + H * 0.02, W, H); }
    } else if (screen === 'menu') {
      if (W <= 820 && !(H < 520)) showCam.setViewOffset(W, H, 0, H * 0.06, W, H);
      else showCam.setViewOffset(W, H, -W * 0.07, -H * 0.03, W, H);
    }
  }

  function renderShowcase(dt) {
    if (!Show.model) return;
    Show.angle += Show.spin * dt;
    const t = performance.now() / 1000;
    Show.drop = Math.max(0, Show.drop - dt * 2.5);
    Show.model.position.y = Show.drop * Show.drop * 1.5;
    Show.model.rotation.y = Show.angle;
    const u = Show.model.userData;
    if (u.rotor) u.rotor.rotation.y += dt * 6;
    if (u.tailRotor) u.tailRotor.rotation.x += dt * 18;
    if (u.flags) u.flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.3; });
    if (u.neon && u.neon.userData.rainbow) u.neon.material.color.setHSL((t * 0.2) % 1, 1, 0.55);
    u.wheels.forEach(w => { if (w.userData.front) w.rotation.y = Math.sin(t * 0.6) * 0.25; });
    if (u.isCase) {
      const a = Show.caseAnim, card = Show.card;
      if (a) {
        // Every case gets its own shake, lid pop and item card rising out
        const n = a.res.length, first = a.idx === 0, multi = n > 1;
        const SH = first ? 1.0 : 0.55, OP = 0.3, RISE = 0.55, HOLD = multi ? 0.8 : 0, CL = multi ? 0.3 : 0;
        const lt = (performance.now() - a.caseStart) / 1000;
        Show.spin = 0; Show.angle += (0.5 - Show.angle) * Math.min(1, dt * 6);
        Show.model.rotation.z = lt < SH ? Math.sin(lt * 40) * 0.05 * Math.min(1, lt * 3) : 0;
        const openT = Math.min(1, Math.max(0, (lt - SH) / OP)), closeT = multi ? Math.min(1, Math.max(0, (lt - SH - OP - RISE - HOLD) / CL)) : 0;
        u.lid.rotation.x = -1.9 * openT * (1 - closeT);
        u.glowMat.opacity = openT * (1 - closeT) * (0.75 + Math.sin(t * 8) * 0.1);
        if (!a.revealed && lt >= SH + OP * 0.4) { a.revealed = true; card.material.map = caseCardTex(a.res[a.idx]); card.material.needsUpdate = true; card.visible = true; a.onStep(a.idx); }
        if (card && card.visible) {
          const rise = Math.min(1, Math.max(0, (lt - SH - OP * 0.4) / RISE)), e = 1 - Math.pow(1 - rise, 3);
          card.position.set(0, (0.8 + e * 1.55 + Math.sin(t * 2.5) * 0.06) * (1 - closeT) + closeT * 0.8, 0.1);
          const sc = (0.3 + e * 1.9) * (1 - closeT * 0.9); card.scale.set(sc, sc, sc);
          card.material.opacity = 1 - closeT;
          card.lookAt(showCam.position);
        }
        if (multi ? lt >= SH + OP + RISE + HOLD + CL : lt >= SH + OP + RISE) {
          if (a.idx < n - 1) { a.idx++; a.caseStart = performance.now(); a.revealed = false; if (card) card.visible = false; }
          else if (!a.done) { a.done = true; a.onDone(); }
        }
      } else { // stay open showing the last prize until the next case
        const open = !!caseResults;
        u.lid.rotation.x += ((open ? -1.9 : 0) - u.lid.rotation.x) * Math.min(1, dt * 5);
        u.glowMat.opacity += ((open ? 0.45 : 0) - u.glowMat.opacity) * Math.min(1, dt * 4); Show.model.rotation.z = 0;
        if (card && card.visible) { card.position.y = 2.35 + Math.sin(t * 2.5) * 0.06; card.lookAt(showCam.position); }
      }
    }
    const d = Show.dist || 9;
    const tall = showCam.aspect < 0.85, cz = u.isCase ? (tall ? 1.7 : 1.45) : 1, ly = u.isCase ? (tall ? 2.0 : 1.7) : 0.6; // pull back so the item card fits above the case
    showCam.position.set(Math.sin(0.5) * d * cz, 1.4 + d * 0.12 + (cz - 1) * 2, Math.cos(0.5) * d * cz);
    showCam.lookAt(0, ly, 0);
    Show.dust.rotation.y = t * 0.02;
    renderer.toneMappingExposure = 1.15 * TRL.BRIGHTNESS;
    renderer.render(Show.scene, showCam);
  }

  /* ---------- Helpers ---------- */
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2700);
  }
  // Christmas cars show their Limited badge in red instead of orange
  const rarityColor = def => def.limited === 'christmas' ? '#ff3b3b' : TRL.RARITY[def.rarity].color;
  function rarityTag(def) { return `<span class="rarity ${def.rarity === 'Secret' ? 'secret' : def.rarity === 'Owner' ? 'owner' : ''}" style="color:${rarityColor(def)}">${def.rarity}</span>`; }
  function statBars(def, cmp) {
    const rows = [
      ['Speed', Math.min(100, TRL.effTop(def) / TRL.maxTop() * 100), TRL.fmtSpeed(TRL.effTop(def)) + ' ' + TRL.speedUnit().toLowerCase(), cmp && Math.min(100, TRL.effTop(cmp) / TRL.maxTop() * 100)],
      ['Accel', def.accel, def.accel, cmp && cmp.accel],
      ['Handling', def.handling, def.handling, cmp && cmp.handling],
    ];
    return '<div class="statrows">' + rows.map(([n, v, lab, c]) =>
      `<div class="statrow"><span>${n}</span><div class="bar">${c ? `<i class="cmp" style="width:${c}%"></i>` : ''}<i style="width:${v}%;${c ? 'opacity:.85' : ''}"></i></div><b>${lab}</b></div>`).join('') +
      `<div class="statrow"><span>Rarity</span><div>${rarityTag(def)}</div><b></b></div></div>`;
  }
  // Big trophy badge with the car's Overall rating
  const ovrBadge = (def, cmp) => `<div class="ovr"><span class="ovr-ic" aria-hidden="true">🏆</span><span class="ovr-l">Overall</span><b class="num">${TRL.fmtOverall(def)}</b>${cmp ? `<span class="ovr-cmp">yours ${TRL.fmtOverall(cmp)}</span>` : ''}</div>`;
  const ovrChip = def => `<span class="ovrchip num">OVR ${TRL.fmtOverall(def)}</span>`;
  function setDetail(listId, detailId, html, mobileHtml) {
    $(detailId).innerHTML = html;
    const list = $(listId);
    let md = list.querySelector('.mobile-detail');
    if (!md) { md = document.createElement('div'); md.className = 'detail mobile-detail'; list.prepend(md); }
    md.innerHTML = mobileHtml || html;
  }
  /* Default car order everywhere: cash cars by price (cheapest first), then snowflake cars by snowflakes, then free/event cars */
  const priceRank = c => c.xmasPrice ? [1, c.xmasPrice] : (c.limited || c.addonFor) ? [2, c.price] : [0, c.price];
  const byPrice = (a, b) => { const x = priceRank(a), y = priceRank(b); return x[0] - y[0] || x[1] - y[1] || a.name.localeCompare(b.name); };
  function recommended() {
    return TRL.EVENTS.find(e => S().results[e.id] !== 1) || TRL.EVENTS[TRL.EVENTS.length - 1];
  }

  function needXP() { return TRL.xpForLevel(S().level); }
  // Cash for a finishing position: a random roll inside the event's 1st-place range, scaled by place
  const rollPrize = (e, pos) => Math.round((e.prize[0] + Math.random() * (e.prize[1] - e.prize[0])) * TRL.PRIZE_SHARE[Math.min(7, pos - 1)] / 500) * 500;
  const prizeRange = (e, pos) => { const f = TRL.PRIZE_SHARE[Math.min(7, pos - 1)]; return [e.prize[0] * f, e.prize[1] * f]; };
  const fmtRange = ([a, b], full) => full ? TRL.fmtCashFull(a) + '–' + TRL.fmtCashFull(b) : TRL.fmtCash(a) + '–' + TRL.fmtCash(b);
  const styleCashFor = (e, style) => Math.round(style * e.prize[0] / 20000 / 10) * 10;

  /* ---------- Screens ---------- */
  let screen = 'menu';
  const screens = { menu: 'scrMenu', garage: 'scrGarage', dealer: 'scrDealer', custom: 'scrCustom', races: 'scrRaces', settings: 'scrSettings' };
  const history = [];
  function go(name, push = true) {
    if (push && screen !== name) history.push(screen);
    screen = name;
    for (const k in screens) $(screens[k]).hidden = k !== name;
    document.querySelectorAll('[data-cash]').forEach(e => { e.textContent = TRL.fmtCashFull(S().cash); });
    if (name === 'menu') { history.length = 0; renderMenu(); }
    if (name === 'garage') renderGarage();
    if (name === 'dealer') renderDealer();
    if (name !== 'custom') customCar = null;
    if (name === 'custom') renderCustom();
    if (name === 'races') renderRaces();
    if (name === 'settings') renderSettings();
    frameShowcase();
  }
  function back() { go(history.pop() || 'menu', false); }

  function renderMenu() {
    renderDailyBtn();
    const s = S(), def = TRL.carById(s.active);
    $('mCash').textContent = TRL.fmtCash(s.cash);
    $('btnXmas').hidden = !TRL.xmasOn();
    $('btnXmas').classList.toggle('hasgift', TRL.xmasOn() && TRL.XMAS.login.some(r => TRL.loginState(r) === 'ready'));
    $('mFlakes').textContent = fmtFlakes(s.snowflakes);
    $('mLevel').textContent = s.level;
    $('mLvlTxt').textContent = '· ' + s.xp + '/' + needXP() + ' XP';
    $('mXp').style.width = Math.min(100, s.xp / needXP() * 100) + '%';
    $('mWins').textContent = s.wins;
    $('mCarName').textContent = def.name;
    const r = $('mCarRarity'); r.textContent = def.rarity; r.style.color = rarityColor(def);
    r.classList.toggle('secret', def.rarity === 'Secret');
    r.classList.toggle('owner', def.rarity === 'Owner');
    $('mCarMeta').textContent = `${def.cls} · ${TRL.fmtSpeed(TRL.effTop(def))} ${TRL.speedUnit().toLowerCase()}${TRL.upLevel(def.id) > 1 ? ` · Upgrade Lv ${TRL.upLevel(def.id)}` : ''}`;
    $('mCarOvr').textContent = TRL.fmtOverall(def);
    const rec = recommended();
    $('playSub').textContent = rec ? rec.name : 'Quick race';
    showCar(s.active, s.custom[s.active]);
  }

  /* Garage */
  let gSel = null;
  function renderGarage() {
    const s = S();
    if (!gSel || !s.owned.includes(gSel)) gSel = s.active;
    const cars = TRL.CARS.filter(c => s.owned.includes(c.id)).sort(byPrice);
    $('gList').innerHTML = cars.map(c => `<button class="card ${c.id === gSel ? 'sel' : ''}" data-id="${c.id}">
      <div><div class="nm">${esc(c.name.replace('Taundie ', ''))}</div><div class="sub2">${ovrChip(c)} ${c.cls} · ${TRL.fmtSpeed(TRL.effTop(c))} ${TRL.speedUnit().toLowerCase()}${TRL.upLevel(c.id) > 1 ? ` · Lv ${TRL.upLevel(c.id)}` : ''}</div></div>
      <div class="right">${c.id === s.active ? '<span class="tag on">Active</span>' : `<span class="tag">${c.rarity}</span>`}</div></button>`).join('');
    $('gList').querySelectorAll('.card').forEach(b => b.onclick = () => { gSel = b.dataset.id; renderGarage(); });
    const def = TRL.carById(gSel);
    setDetail('gList', 'gDetail', `<div class="eyebrow">${def.cls}</div><h3 class="display">${esc(def.name)}</h3>${ovrBadge(def)}<p>${esc(def.blurb)}</p>${statBars(def)}
      ${def.addonFor ? `<div class="note">You fly it from the ${esc(TRL.carById(def.addonFor).name)}: in a race, press <kbd>F</kbd> (or the helicopter button) to park the limo and take off.</div>` : ''}
      <div class="btnrow">${def.addonFor ? '' : gSel === s.active ? '<button class="btn" disabled>Active car</button>' : '<button class="btn gold" data-act="select">Select car</button>'}
      <button class="btn" data-act="custom">Customize</button></div>
      ${gSel === 'monarch' ? heliAccessHTML() : ''}
      <div class="note">${s.owned.length} of ${TRL.CARS.length} cars owned.</div>`);
    document.querySelectorAll('#scrGarage [data-act]').forEach(b => b.onclick = () => {
      if (b.dataset.act === 'select') { s.active = gSel; TRL.save(); toast(def.name + ' is now your active car'); renderGarage(); }
      if (b.dataset.act === 'custom') { if (!def.addonFor) { s.active = gSel; TRL.save(); } customCar = gSel; go('custom'); }
    });
    wireHeliAccess(renderGarage);
    showCar(gSel, s.custom[gSel]);
  }

  /* ---------- Car grid (Garage and Dealership): every car in a box, with sort and filter ---------- */
  const thumbCache = {};
  let thumbKit = null;
  // Small picture of a car, rendered off-screen with the main renderer and cached
  function carThumb(id, custom) {
    const key = id + JSON.stringify(custom || {});
    if (thumbCache[key]) return thumbCache[key];
    if (!thumbKit) {
      const sc = new THREE.Scene(); sc.background = new THREE.Color('#15161d'); sc.environment = Show.scene.environment;
      sc.add(new THREE.HemisphereLight('#ffffff', '#30303a', 1.1));
      const dl = new THREE.DirectionalLight('#ffffff', 1.4); dl.position.set(4, 8, 6); sc.add(dl);
      const cam = new THREE.PerspectiveCamera(30, 240 / 150, 0.1, 100);
      const rt = new THREE.WebGLRenderTarget(240, 150, { samples: 4 });
      const cv = document.createElement('canvas'); cv.width = 240; cv.height = 150;
      thumbKit = { sc, cam, rt, cv, px: new Uint8Array(240 * 150 * 4) };
    }
    const k = thumbKit, def = TRL.carById(id), m = TRL.Models.build(def, custom || TRL.defaultCustom());
    m.rotation.y = -0.75; k.sc.add(m); m.updateMatrixWorld(true);
    // Frame the car itself (not its ground shadow), seen from the front three-quarter side
    const bb = new THREE.Box3(); m.traverse(o => { if (o.isMesh && o.renderOrder !== -1) bb.expandByObject(o); });
    const size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const d = Math.max(size.x, size.z, size.y * 1.6) * 1.42;
    k.cam.position.set(c.x + d * 0.55, c.y + d * 0.3, c.z + d * 0.78); k.cam.lookAt(c);
    const prevExp = renderer.toneMappingExposure;
    renderer.toneMappingExposure = 1.15 * TRL.BRIGHTNESS;
    renderer.setRenderTarget(k.rt); renderer.render(k.sc, k.cam);
    renderer.readRenderTargetPixels(k.rt, 0, 0, 240, 150, k.px);
    renderer.setRenderTarget(null); renderer.toneMappingExposure = prevExp;
    k.sc.remove(m);
    const g = k.cv.getContext('2d'), img = g.createImageData(240, 150);
    for (let y = 0; y < 150; y++) img.data.set(k.px.subarray((149 - y) * 960, (150 - y) * 960), y * 960); // flip upside down
    g.putImageData(img, 0, 0);
    return (thumbCache[key] = k.cv.toDataURL('image/jpeg', 0.85));
  }
  const GRID_SORTS = [['price', 'Price: $ then snowflakes'], ['az', 'A-Z'], ['za', 'Z-A'], ['ovrHi', 'Overall: high to low'], ['ovrLo', 'Overall: low to high'], ['drivenHi', 'Most driven: most to least'], ['drivenLo', 'Most driven: least to most']];
  const GRID_FILTERS = [['all', 'All'], ['normal', 'Normal cars only'], ['limited', 'Limited cars only'], ['over1m', 'Over $1M only'], ['under1m', 'Under $1M only'],
    ['ovr90', 'Overall 90+'], ['ovrUnder90', 'Overall under 90'], ['trucks', "SUVs, pickups and limos only"]];
  const gridPass = {
    all: () => true,
    normal: c => !c.limited && !c.codeOnly,
    limited: c => !!c.limited,
    over1m: c => !c.limited && c.price >= 1e6,
    under1m: c => !c.limited && !c.hidePrice && c.price < 1e6,
    ovr90: c => TRL.overall(c) >= 90,
    ovrUnder90: c => TRL.overall(c) < 90,
    trucks: c => /SUV|Pickup|Limo/i.test(c.cls),
  };
  let gridSort = 'price', gridFilter = 'all', gridMode = 'garage';
  function openGrid(mode) {
    gridMode = mode || gridMode;
    const s = S(), shop = gridMode === 'dealer', driven = id => (s.carRaces || {})[id] || 0;
    const ovr = c => TRL.overall(c), nm = c => c.name.replace('Taundie ', '');
    let cars = TRL.CARS.filter(c => shop ? TRL.carVisible(c) : s.owned.includes(c.id)).filter(gridPass[gridFilter]);
    const cmp = { price: byPrice, az: (a, b) => nm(a).localeCompare(nm(b)), za: (a, b) => nm(b).localeCompare(nm(a)), ovrHi: (a, b) => ovr(b) - ovr(a), ovrLo: (a, b) => ovr(a) - ovr(b),
      drivenHi: (a, b) => driven(b.id) - driven(a.id) || nm(a).localeCompare(nm(b)), drivenLo: (a, b) => driven(a.id) - driven(b.id) || nm(a).localeCompare(nm(b)) }[gridSort];
    cars.sort(cmp);
    const btn = c => {
      const owned = s.owned.includes(c.id);
      if (!shop) {
        if (c.addonFor) return '<button class="btn" disabled>Fly from the Monarch</button>';
        return c.id === s.active ? '<button class="btn" disabled>Active</button>' : `<button class="btn gold" data-gsel="${c.id}">Select</button>`;
      }
      if (owned) return '<button class="btn" disabled>Owned</button>';
      if (c.xmasPrice) return `<button class="btn gold" data-gxmas="${c.id}">\u2744 ${c.xmasPrice.toLocaleString('en-US')}</button>`;
      if (c.limited) return `<button class="btn" data-gview="${c.id}">Limited</button>`;
      const price = s.discount ? Math.round(c.price / 2) : c.price;
      return `<button class="btn ${s.cash >= price ? 'gold' : ''}" data-gbuy="${c.id}" ${s.cash >= price ? '' : 'disabled'}>Buy · ${TRL.fmtCash(price)}</button>`;
    };
    $('gridBox').innerHTML = `<div class="gridhead"><div><div class="eyebrow">${shop ? 'Dealership' : 'Garage'}</div><h3 class="display">${shop ? 'All cars' : 'Your cars'} · ${cars.length}</h3></div>
        <div class="gridctl"><label>Sort <select id="gridSort">${GRID_SORTS.map(([k, n]) => `<option value="${k}" ${k === gridSort ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Filter <select id="gridFilter">${GRID_FILTERS.map(([k, n]) => `<option value="${k}" ${k === gridFilter ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <button class="btn" id="gridClose">Close</button></div></div>
      <div class="cargrid">${cars.length ? cars.map(c => `<div class="gcard ${c.limited === 'christmas' ? 'xmas' : c.limited ? 'lim' : ''} ${c.id === s.active && !shop ? 'active' : ''}">
          <div class="gthumb" data-gview="${c.id}"><img data-thumb="${c.id}" alt="${esc(c.name)}"></div>
          <b>${esc(nm(c))}</b>
          <span>${ovrChip(c)} ${TRL.fmtSpeed(TRL.effTop(c))} ${TRL.speedUnit().toLowerCase()}${shop ? '' : ` · ${driven(c.id)} race${driven(c.id) === 1 ? '' : 's'}`}</span>
          ${btn(c)}</div>`).join('') : '<p class="note">No cars match this filter.</p>'}</div>`;
    $('mGrid').hidden = false;
    $('gridClose').onclick = () => { $('mGrid').hidden = true; };
    $('gridSort').onchange = e => { gridSort = e.target.value; openGrid(); };
    $('gridFilter').onchange = e => { gridFilter = e.target.value; openGrid(); };
    const box = $('gridBox');
    box.querySelectorAll('[data-gsel]').forEach(b => b.onclick = () => { s.active = b.dataset.gsel; gSel = s.active; TRL.save(); toast(TRL.carById(s.active).name + ' is now your active car'); renderGarage(); openGrid(); });
    box.querySelectorAll('[data-gview]').forEach(b => b.onclick = () => {
      $('mGrid').hidden = true;
      if (shop) { dSel = b.dataset.gview; renderDealer(); } else { gSel = b.dataset.gview; renderGarage(); }
    });
    box.querySelectorAll('[data-gxmas]').forEach(b => b.onclick = () => { $('mGrid').hidden = true; openXmas(); });
    box.querySelectorAll('[data-gbuy]').forEach(b => b.onclick = () => {
      $('mGrid').hidden = true; dSel = b.dataset.gbuy; renderDealer();
      const buy = document.querySelector('#dDetail [data-act="buy"]'); if (buy) buy.click();
    });
    // Fill the pictures a few at a time so the grid opens instantly
    const imgs = [...box.querySelectorAll('img[data-thumb]')];
    const step = () => {
      if ($('mGrid').hidden) return;
      for (let k = 0; k < 3 && imgs.length; k++) { const im = imgs.shift(), id = im.dataset.thumb; im.src = carThumb(id, s.owned.includes(id) ? s.custom[id] : null); }
      if (imgs.length) setTimeout(step, 16);
    };
    step();
  }

  /* Limited events: per-event look and end time */
  const EV_THEME = {
    halloween: { icon: '🎃', name: 'Halloween', col: '#ff7a1a', ends: () => TRL.HALLOWEEN.endsText },
    christmas: { icon: '🎄', name: 'Christmas', col: '#ff3b3b', ends: () => TRL.XMAS.endsText },
  };
  const fmtFlakes = n => Math.floor(n).toLocaleString('en-US');

  /* Christmas menu: snowflakes, the Christmastown Race and the snowflake shop */
  let xmasLast = ''; // last present or boost result shown in the menu
  let xmasTab = null; // 'race' | 'rewards' | 'login'
  function openXmas() {
    const s = S(), ev = TRL.eventById('xmas');
    if (!TRL.xmasOn()) { $('mXmas').hidden = true; toast('The Christmas event is over.'); renderMenu(); return; }
    const cars = TRL.CARS.filter(c => c.limited === 'christmas').sort((a, b) => a.xmasPrice - b.xmasPrice);
    const X = TRL.XMAS, SF = '\u2744', wrapOwned = s.parts.includes('paint:festive');
    const ready = X.login.filter(r => TRL.loginState(r) === 'ready');
    // Recovering a missed day costs half its cash and half its snowflakes
    const recoverCost = r => ({ cash: Math.round(r.cash / 2), flakes: Math.round(r.flakes / 2) });
    const canRecover = r => { const c = recoverCost(r); return s.cash >= c.cash && s.snowflakes >= c.flakes; };
    const recoverText = r => { const c = recoverCost(r); return [c.cash ? TRL.fmtCash(c.cash) : '', c.flakes ? SF + ' ' + fmtFlakes(c.flakes) : ''].filter(Boolean).join(' + '); };
    if (!xmasTab) xmasTab = ready.length ? 'login' : 'race';
    const boostCars = s.owned.map(TRL.carById).filter(c => !c.noUpgrades && TRL.upLevel(c.id) < 10);
    // Tabs keep the menu short: Race, Rewards (wrap, presents, boosts, cars) and Login rewards
    const xmasSections = () => `      <div class="seg xmastabs">${[['race', '🏁 Race'], ['rewards', '🎁 Rewards'], ['login', `📅 Login rewards${ready.length ? ` (${ready.length})` : ''}`]].map(([k, n]) => `<button class="${k === xmasTab ? 'on' : ''}" data-xtab="${k}">${n}</button>`).join('')}</div>
      ${xmasLast ? `<div class="levelup xmasreward"><b>${esc(xmasLast)}</b></div>` : ''}
      ${xmasTab === 'race' ? raceTab() : xmasTab === 'login' ? loginTab() : rewardsTab()}`;
    const raceTab = () => `      <p>Race the <b>Christmastown Race</b> as often as you like to earn snowflakes. Every other race pays a few too (${TRL.XMAS.raceFlakes.join(', ')} by place). Spend them in the Rewards tab.</p>
      <div class="xmasprize">${TRL.XMAS.flakes.map((f, i) => `<span><i>${ord(i + 1)}</i>❄ ${f}</span>`).join('')}</div>
      <div class="btnrow"><button class="btn gold" id="xmasPlay">Play Christmastown Race</button></div>`;
    const loginTab = () => `      <div class="eyebrow">Nov 25 to Dec 31</div>
      <div class="logintotal">Total you can earn: <b>${TRL.fmtCashFull(X.login.reduce((t, r) => t + r.cash, 0))}</b> and <b>${SF} ${fmtFlakes(X.login.reduce((t, r) => t + r.flakes, 0))} snowflakes</b>
        <span>Claimed so far: ${TRL.fmtCashFull(X.login.filter(r => s.xmasLogin.includes(r.key)).reduce((t, r) => t + r.cash, 0))} and ${SF} ${fmtFlakes(X.login.filter(r => s.xmasLogin.includes(r.key)).reduce((t, r) => t + r.flakes, 0))}</span></div>
      <p class="note" style="margin:0">Claim each day's reward on its day, or come back within 2 weeks to claim the ones you missed. After 2 weeks you can still recover a missed day by paying half of what it gives.</p>
      <div class="logintip">💡 Tip: the gold highlighted boxes are the best rewards</div>
      <div class="logingrid">${TRL.XMAS.login.map(r => { const stt = TRL.loginState(r); return `<div class="lday ${stt} ${X.loginBest.includes(r.key) ? 'best' : ''}" title="${stt}">
        <i>${r.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</i>
        <b>${[r.cash ? TRL.fmtCash(r.cash) : '', r.flakes ? SF + ' ' + fmtFlakes(r.flakes) : ''].filter(Boolean).join('<br>')}</b>
        ${stt === 'ready' ? `<button class="btn gold" data-xlogin="${r.key}">Claim</button>`
          : stt === 'expired' ? `<button class="btn" data-xrecover="${r.key}" ${canRecover(r) ? '' : 'disabled'}>Recover · ${recoverText(r)}</button>`
          : `<span>${{ claimed: 'Claimed ✓', locked: 'Locked' }[stt]}</span>`}</div>`; }).join('')}</div>
      <div class="btnrow">${ready.length ? `<button class="btn gold" data-xloginall>Claim all ready (${ready.length})</button>` : ''}
</div>`;
    const rewardsTab = () => `      <div class="xmascars">
        <div class="xmascar ${wrapOwned ? 'owned' : ''}"><div><b><span class="festsw"></span> Festive Wrap</b><span>A red and green paint for all your cars, forever. Equip it in Customization, Paint.</span></div>
          ${wrapOwned ? '<button class="btn" disabled>Owned ✓</button>' : `<button class="btn ${s.snowflakes >= X.wrapPrice ? 'gold' : ''}" data-xwrap ${s.snowflakes >= X.wrapPrice ? '' : 'disabled'}>${SF} ${fmtFlakes(X.wrapPrice)}</button>`}</div>
        <div class="xmascar present"><div><b>🎁 Christmas Present</b><span>${X.present.map(r => `${r.odds}% ${r.label}`).join(' · ')}</span></div>
          <button class="btn ${s.snowflakes >= X.presentPrice ? 'gold' : ''}" data-xpresent ${s.snowflakes >= X.presentPrice ? '' : 'disabled'}>Open · ${SF} ${fmtFlakes(X.presentPrice)}</button></div>
        ${s.xmasBoosts ? `<div class="xmascar boost"><div><b>🚀 Christmas Turbo Boost × ${s.xmasBoosts}</b><span>+5 upgrade levels on one car (stops at level 10). Use it before the event ends.</span>
          <select id="xBoostCar">${boostCars.map(c => `<option value="${c.id}">${esc(c.name.replace('Taundie ', ''))} · Lv ${TRL.upLevel(c.id)}</option>`).join('')}</select></div>
          <button class="btn gold" data-xboost ${boostCars.length ? '' : 'disabled'}>Use boost</button></div>` : ''}
      </div>
      <div class="eyebrow">Christmas cars</div>
      <div class="xmascars">${cars.map(c => {
        const owned = s.owned.includes(c.id), afford = s.snowflakes >= c.xmasPrice;
        return `<div class="xmascar ${owned ? 'owned' : ''}"><div><b>${esc(c.name)}</b><span>${ovrChip(c)} ${TRL.fmtSpeed(c.top)} ${TRL.speedUnit().toLowerCase()} · ${c.accel} accel · ${c.handling} handling${c.shape.canFly ? ' · flies' : ''}</span></div>
          <div class="xbtns"><button class="btn" data-xview="${c.id}">View in 3D</button>
          ${owned ? '<button class="btn" disabled>Owned ✓</button>' : `<button class="btn ${afford ? 'gold' : ''}" data-xbuy="${c.id}" ${afford ? '' : 'disabled'}>❄ ${fmtFlakes(c.xmasPrice)}</button>`}</div></div>`;
      }).join('')}</div>`;
    $('xmasBox').innerHTML = `<div class="eyebrow" style="color:#ff6b6b">🎄 Christmas event · ends ${esc(TRL.XMAS.endsText)}</div>
      <h3 class="display">Christmas</h3>
      <div class="xmasbal">❄ <b class="num">${fmtFlakes(s.snowflakes)}</b> snowflakes</div>
${xmasSections()}
      <div class="btnrow"><button class="btn" id="xmasClose">Close</button></div>`;
    $('mXmas').hidden = false;
    $('xmasClose').onclick = () => { $('mXmas').hidden = true; xmasLast = ''; xmasTab = null; };
    if ($('xmasPlay')) $('xmasPlay').onclick = () => { $('mXmas').hidden = true; openEvent(ev); };
    $('xmasBox').querySelectorAll('[data-xtab]').forEach(b => b.onclick = () => { xmasTab = b.dataset.xtab; xmasLast = ''; openXmas(); });
    const spend = n => { if (!TRL.xmasOn()) { toast('The Christmas event is over.'); openXmas(); return false; } if (s.snowflakes < n) return false; s.snowflakes -= n; return true; };
    const claimDays = list => {
      if (!TRL.xmasOn()) { toast('The Christmas event is over.'); openXmas(); return; }
      let cash = 0, fl = 0;
      for (const r of list) { if (TRL.loginState(r) !== 'ready') continue; s.xmasLogin.push(r.key); cash += r.cash; fl += r.flakes; }
      if (!cash && !fl) return;
      s.cash += cash; s.snowflakes += fl; TRL.save(); TRL.Audio.reward();
      xmasLast = `🎄 Login reward: ${[cash ? TRL.fmtCashFull(cash) : '', fl ? fmtFlakes(fl) + ' snowflakes' : ''].filter(Boolean).join(' and ')}!`;
      document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
      renderMenu(); openXmas();
    };
    $('xmasBox').querySelectorAll('[data-xlogin]').forEach(b => b.onclick = () => claimDays(X.login.filter(r => r.key === b.dataset.xlogin)));
    $('xmasBox').querySelectorAll('[data-xloginall]').forEach(b => b.onclick = () => claimDays(X.login));
    $('xmasBox').querySelectorAll('[data-xrecover]').forEach(b => b.onclick = () => {
      const r = X.login.find(x => x.key === b.dataset.xrecover), c = recoverCost(r);
      if (!TRL.xmasOn() || TRL.loginState(r) !== 'expired' || !canRecover(r)) return;
      const gets = [r.cash ? TRL.fmtCashFull(r.cash) : '', r.flakes ? fmtFlakes(r.flakes) + ' snowflakes' : ''].filter(Boolean).join(' and ');
      const pays = [c.cash ? TRL.fmtCashFull(c.cash) : '', c.flakes ? fmtFlakes(c.flakes) + ' snowflakes' : ''].filter(Boolean).join(' and ');
      confirmBox(`Recover ${r.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}?`, `Pay ${pays} to get ${gets}.`, 'Recover', () => {
        if (!canRecover(r) || TRL.loginState(r) !== 'expired') return;
        s.cash += r.cash - c.cash; s.snowflakes += r.flakes - c.flakes; s.xmasLogin.push(r.key); TRL.save(); TRL.Audio.reward();
        xmasLast = `🎄 Recovered: ${gets} (paid ${pays})`;
        document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
        renderMenu(); openXmas();
      });
    });
    $('xmasBox').querySelectorAll('[data-xwrap]').forEach(b => b.onclick = () => {
      if (wrapOwned || !spend(TRL.XMAS.wrapPrice)) return;
      s.parts.push('paint:festive'); TRL.save(); TRL.Audio.buy(); toast('Festive Wrap unlocked for all your cars!'); xmasLast = ''; renderMenu(); openXmas();
    });
    $('xmasBox').querySelectorAll('[data-xpresent]').forEach(b => b.onclick = () => {
      if (!spend(TRL.XMAS.presentPrice)) return;
      let r = Math.random() * 100, prize = TRL.XMAS.present[TRL.XMAS.present.length - 1];
      for (const it of TRL.XMAS.present) { r -= it.odds; if (r < 0) { prize = it; break; } }
      if (prize.kind === 'flakes') s.snowflakes += prize.amount;
      if (prize.kind === 'cash') { s.cash += prize.amount; s.snowflakes += prize.flakes || 0; }
      if (prize.kind === 'tickets') s.tickets += prize.amount;
      if (prize.kind === 'boost') s.xmasBoosts += prize.amount;
      TRL.save(); TRL.Audio.reward();
      xmasLast = `🎁 You unwrapped: ${prize.label}!`;
      document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
      renderMenu(); openXmas();
    });
    $('xmasBox').querySelectorAll('[data-xboost]').forEach(b => b.onclick = () => {
      const id = $('xBoostCar').value, c = TRL.carById(id);
      if (!TRL.xmasOn()) { toast('The Christmas event is over.'); openXmas(); return; }
      if (!s.xmasBoosts || !c) return;
      const from = TRL.upLevel(id), to = Math.min(10, from + 5);
      s.upgrades[id] = to; s.xmasBoosts--; TRL.save(); TRL.Audio.reward();
      xmasLast = `🚀 Turbo Boost: ${c.name.replace('Taundie ', '')} went from level ${from} to ${to}!`;
      renderMenu(); openXmas();
    });
    // Look at a Christmas car in 3D on its Dealership page
    $('xmasBox').querySelectorAll('[data-xview]').forEach(b => b.onclick = () => { $('mXmas').hidden = true; xmasLast = ''; dSel = b.dataset.xview; go('dealer'); });
    $('xmasBox').querySelectorAll('[data-xbuy]').forEach(b => b.onclick = () => {
      const c = TRL.carById(b.dataset.xbuy);
      if (!TRL.xmasOn()) { toast('The Christmas event is over.'); openXmas(); return; }
      if (s.owned.includes(c.id) || s.snowflakes < c.xmasPrice) return;
      confirmBox(`Get the ${esc(c.name)}?`, `❄ ${fmtFlakes(c.xmasPrice)} snowflakes will be taken from your ❄ ${fmtFlakes(s.snowflakes)}.`, 'Get it', () => {
        s.snowflakes -= c.xmasPrice; s.owned.push(c.id); s.custom[c.id] = TRL.defaultCustom(); TRL.save();
        TRL.Audio.buy(); toast(`${c.name} is in your garage! Merry Christmas!`);
        renderMenu(); openXmas();
      });
    });
  }

  /* Helicopter access: an add-on bought on the Monarch's page (needs the Monarch; 30% off with the Hyperion) */
  function heliAccessHTML() {
    const s = S(), heli = TRL.carById('heli'), price = TRL.heliPrice(), disc = s.owned.includes('hyperion');
    let btn;
    if (s.owned.includes('heli')) btn = '<button class="btn" disabled>Helicopter access owned ✓</button>';
    else if (!s.owned.includes('monarch')) btn = '<button class="btn" disabled>Buy the Monarch first</button>';
    else if (s.cash < price) btn = `<button class="btn" disabled>Need ${TRL.fmtCashFull(price - s.cash)} more</button>`;
    else btn = `<button class="btn gold" data-heli="buy">Buy helicopter access · ${TRL.fmtCashFull(price)}</button>`;
    return `<div class="heliaccess">
      <div class="eyebrow">🚁 Helicopter access</div>
      <b class="display">${disc && !s.owned.includes('heli') ? `<s>${TRL.fmtCashFull(TRL.HELI.price)}</s> ${TRL.fmtCashFull(price)}` : TRL.fmtCashFull(price)}</b>
      ${disc && !s.owned.includes('heli') ? '<div class="note" style="color:var(--good)">30% off because you own the Hyperion.</div>' : '<div class="note">30% off if you own the Hyperion.</div>'}
      <p>While driving the Monarch, press <kbd>F</kbd> to park the limo right where it is and take off in its helicopter. It flies with the same borders as the Hyperion (Q up, E down).</p>
      <div class="statrows">${[['Top speed', `${TRL.fmtSpeed(heli.top)} ${TRL.speedUnit().toLowerCase()}`], ['Acceleration', heli.accel], ['Handling', heli.handling], ['Overall', TRL.fmtOverall(heli)]].map(([k, v]) => `<div class="statrow" style="grid-template-columns:110px 1fr"><span>${k}</span><b style="text-align:left">${v}</b></div>`).join('')}</div>
      <div class="btnrow">${btn}</div></div>`;
  }
  function wireHeliAccess(rerender) {
    document.querySelectorAll('[data-heli="buy"]').forEach(b => b.onclick = () => {
      const s = S(), price = TRL.heliPrice();
      if (!s.owned.includes('monarch') || s.owned.includes('heli') || s.cash < price) return;
      confirmBox('Buy helicopter access?', `${TRL.fmtCashFull(price)} will be taken from your ${TRL.fmtCashFull(s.cash)}.${s.owned.includes('hyperion') ? ' (30% off for owning the Hyperion.)' : ''}`, 'Buy access', () => {
        s.cash -= price; s.owned.push('heli'); s.custom.heli = TRL.defaultCustom(); TRL.save();
        TRL.Audio.buy(); toast('Helicopter access unlocked! Press F while driving the Monarch.');
        document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
        Show.key = null; rerender();
      });
    });
  }

  /* Dealership */
  let dSel = null;
  function renderDealer() {
    const s = S();
    // Limited cars sit at the top while their event runs; they cannot be bought
    const cars = TRL.CARS.filter(TRL.carVisible).sort(byPrice);
    if (!dSel || !cars.some(c => c.id === dSel)) dSel = (cars.find(c => !c.limited && !s.owned.includes(c.id) && c.price <= s.cash) || cars.find(c => !c.limited && !s.owned.includes(c.id)) || cars[0]).id;
    $('dList').innerHTML = cars.map(c => {
      const owned = s.owned.includes(c.id), afford = s.cash >= (s.discount ? c.price / 2 : c.price);
      return `<button class="card ${c.id === dSel ? 'sel' : ''} ${owned || afford ? '' : 'locked'}" data-id="${c.id}">
        <div><div class="nm">${esc(c.name.replace('Taundie ', ''))}</div><div class="sub2">${ovrChip(c)} ${c.cls} · ${TRL.fmtSpeed(TRL.effTop(c))} ${TRL.speedUnit().toLowerCase()}${TRL.upLevel(c.id) > 1 ? ` · Lv ${TRL.upLevel(c.id)}` : ''}</div></div>
        <div class="right">${owned ? '<span class="tag on">Owned</span>' : c.limited ? `<span class="tag limited ${c.limited === 'christmas' ? 'xmas' : ''}">Limited</span>` : `<span style="color:${afford ? 'var(--gold-hi)' : 'var(--mute)'}">${c.price ? TRL.fmtCash(s.discount ? c.price / 2 : c.price) : 'Free'}</span>`}</div></button>`;
    }).join('');
    $('dList').querySelectorAll('.card').forEach(b => b.onclick = () => { dSel = b.dataset.id; renderDealer(); });
    $('dList').querySelectorAll('.card').forEach(b => { const c = TRL.carById(b.dataset.id); if (c.limited) b.classList.add('limitedcar', c.limited === 'christmas' ? 'xmascard' : 'x'); });
    const def = TRL.carById(dSel), owned = s.owned.includes(def.id);
    const price = s.discount ? Math.round(def.price / 2) : def.price, afford = s.cash >= price;
    let action;
    const lev = def.limited && TRL.LIMITED_EVENTS.find(e => e.reward === def.id), th = def.limited && EV_THEME[def.limited];
    if (owned && def.addonFor) action = `<button class="btn" disabled>Owned · fly it from the ${esc(TRL.carById(def.addonFor).name.replace('Taundie ', ''))} (press F)</button>`;
    else if (owned) action = s.active === def.id ? '<button class="btn" disabled>Owned · Active</button>' : '<button class="btn gold" data-act="select">Owned · Select</button>';
    else if (def.xmasPrice) action = TRL.xmasOn() ? `<button class="btn gold" data-act="xmas">Get it in the Christmas menu · ❄ ${fmtFlakes(def.xmasPrice)}</button>` : '<button class="btn" disabled>No longer available</button>';
    else if (def.limited) action = TRL.eventOn(def.limited) && lev ? `<button class="btn gold" data-act="limited">Get it free: finish the ${esc(lev.name)}</button>` : '<button class="btn" disabled>No longer available</button>';
    else if (!afford) action = `<button class="btn" disabled>Need ${TRL.fmtCashFull(price - s.cash)} more</button>`;
    else action = `<button class="btn gold" data-act="buy">Buy · ${TRL.fmtCashFull(price)}${s.discount && def.price ? ' (50% off)' : ''}</button>`;
    const active = TRL.carById(s.active);
    setDetail('dList', 'dDetail', `<div class="eyebrow">${def.cls}</div><h3 class="display">${esc(def.name)}</h3>${ovrBadge(def, def.id !== S().active ? TRL.carById(S().active) : null)}
      <div class="num" style="font-size:24px;color:var(--gold-hi);font-weight:700">${def.hidePrice ? '<span style="color:#fff">Owner exclusive</span>' : def.xmasPrice ? `<span style="color:#ff6b6b">❄ ${fmtFlakes(def.xmasPrice)} snowflakes · Limited until ${th.ends()}</span>` : def.limited ? `<span style="color:${TRL.RARITY.Limited.color}">Free · Limited until ${th.ends()}</span>` : def.price ? (s.discount && !owned ? `<s style="color:var(--mute);font-size:18px">${TRL.fmtCashFull(def.price)}</s> ${TRL.fmtCashFull(price)}` : TRL.fmtCashFull(def.price)) : 'Free starter car'}</div>
      ${s.discount && !owned && def.price ? '<div class="note" style="color:var(--good)">DISCOUNT code active: 50% off this purchase.</div>' : ''}
      <p>${esc(def.blurb)}</p>${statBars(def, def.id !== active.id ? active : null)}
      ${def.id !== active.id ? `<div class="note"><span style="color:var(--cyan)">Blue</span> bars show your current ${esc(active.name.replace('Taundie ', ''))}.</div>` : ''}
      <div class="btnrow">${action}</div>
      ${def.id === 'monarch' ? heliAccessHTML() : ''}`);
    wireHeliAccess(renderDealer);
    document.querySelectorAll('#scrDealer [data-act]').forEach(b => b.onclick = () => {
      if (b.dataset.act === 'select') { s.active = def.id; TRL.save(); renderDealer(); toast(def.name + ' selected'); }
      if (b.dataset.act === 'limited') openEvent(lev);
      if (b.dataset.act === 'xmas') openXmas();
      if (b.dataset.act === 'buy') confirmBox(`Buy ${esc(def.name)}?`, `${TRL.fmtCashFull(price)}${s.discount && def.price ? ' (50% off)' : ''} will be taken from your ${TRL.fmtCashFull(s.cash)}.`, 'Buy car', () => {
        s.cash -= price; if (def.price) s.discount = false; s.owned.push(def.id); s.custom[def.id] = TRL.defaultCustom(); s.active = def.id; TRL.save();
        Daily.add('buyCars', 1);
        TRL.Audio.buy(); toast(def.name + ' is in your garage and ready to race');
        go('dealer', false);
      });
    });
    showCar(dSel, owned ? s.custom[dSel] : null);
  }

  /* Customization */
  let cCat = 'paint', cMode = 'look';
  // Which owned car Customize works on: the one opened from the Garage (the helicopter is never your active car), else the active car
  let customCar = null;
  const customId = () => (customCar && S().owned.includes(customCar)) ? customCar : S().active;
  const isHeli = id => !!TRL.carById(id).shape.heliOnly;
  const partCats = id => isHeli(id) ? TRL.PART_CATS.filter(([k]) => k === 'paint' || k === 'tint')
    : TRL.carById(id).shape.wheelOnly ? TRL.PART_CATS.filter(([k]) => k === 'paint')
    : TRL.carById(id).shape.presentOnly ? [['paint', 'Wrap colour'], ['ribbon', 'Ribbon colour'], ['wheels', 'Wheels']] : TRL.PART_CATS;
  function renderCustomMode() {
    $('cMode').querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === cMode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $('cMode').querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { cMode = b.dataset.mode; renderCustom(); });
  }
  function renderCustom() {
    renderCustomMode();
    $('cTabs').hidden = cMode !== 'look';
    if (cMode === 'upgrades') return renderUpgrades();
    if (cMode === 'cases') return renderCases();
    const s = S(), id = customId(), def = TRL.carById(id), cu = s.custom[id] = s.custom[id] || TRL.defaultCustom();
    if (!partCats(id).some(([k]) => k === cCat)) cCat = 'paint';
    $('cTabs').innerHTML = partCats(id).map(([k, n]) => `<button class="tab ${k === cCat ? 'on' : ''}" data-cat="${k}" role="tab" aria-selected="${k === cCat}">${n}</button>`).join('');
    $('cTabs').querySelectorAll('.tab').forEach(b => b.onclick = () => { cCat = b.dataset.cat; renderCustom(); });
    const icon = { spoiler: 'W', kit: 'K', tint: 'T', decal: 'D' };
    $('cOpts').innerHTML = TRL.PARTS[cCat].filter(p => !p.xmasOnly || TRL.partOwned(cCat, p, id)).map(p => {
      const owned = TRL.partOwned(cCat, p, id), on = cu[cCat] === p.id, afford = s.cash >= p.price;
      let vis;
      if (cCat === 'paint') vis = `<span class="sw" style="background:${p.color2 ? `linear-gradient(135deg,${p.color} 50%,${p.color2} 50%)` : p.color || def.color};${p.finish === 'chrome' ? 'background-image:linear-gradient(135deg,rgba(255,255,255,.7),transparent 50%,rgba(255,255,255,.3))' : ''}"></span>`;
      else if (cCat === 'neon') vis = `<span class="sw" style="background:${p.color === 'rainbow' ? 'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)' : (p.color || '#222')};box-shadow:0 0 14px ${p.color && p.color !== 'rainbow' ? p.color : 'transparent'}"></span>`;
      else if (cCat === 'wheels') vis = `<span class="sw" style="background:radial-gradient(circle,#111 18%,${p.rim} 20%,${p.rim} 55%,#151515 58%)"></span>`;
      else if (cCat === 'ribbon') vis = `<span class="sw" style="background:${p.color}"></span>`;
      else if (cCat === 'tint') vis = `<span class="sw" style="background:${p.color};opacity:${0.35 + p.op * 0.65}"></span>`;
      else vis = `<span class="ic">${icon[cCat]}</span>`;
      return `<button class="opt ${on ? 'on' : ''} ${owned || afford ? '' : 'locked'}" data-id="${p.id}">${vis}<span>${esc(p.name)}</span>${on ? '<span class="lock" style="color:var(--gold)">Equipped</span>' : owned ? (p.price ? '<span class="lock" style="color:var(--good)">Owned</span>' : '<span class="lock" style="color:var(--mute)">Free</span>') : `<span class="lock" style="color:${afford ? 'var(--gold-hi)' : '#ffb36b'}">${TRL.fmtCash(p.price)}</span>`}</button>`;
    }).join('');
    $('cOpts').querySelectorAll('.opt').forEach(b => b.onclick = () => {
      const p = TRL.part(cCat, b.dataset.id);
      const cat = cCat;
      if (!TRL.partOwned(cat, p, id)) {
        if (s.cash < p.price) { toast(`${p.name} costs ${TRL.fmtCashFull(p.price)}. You need ${TRL.fmtCashFull(p.price - s.cash)} more.`); return; }
        confirmBox(`Buy ${esc(p.name)}?`, `${TRL.fmtCashFull(p.price)} will be taken from your ${TRL.fmtCashFull(s.cash)}. Once bought, you can use it on every car.`, 'Buy part', () => {
          s.cash -= p.price; s.parts.push(cat + ':' + p.id); cu[cat] = p.id; TRL.save();
          TRL.Audio.buy(); toast(`${p.name} bought and equipped`);
          document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
          renderCustom();
        });
        return;
      }
      cu[cat] = p.id; TRL.save(); renderCustom();
    });
    const nm = c => TRL.part(c, cu[c]).name;
    const btns = `<div class="btnrow"><button class="btn" data-act="reset">Reset to stock</button><button class="btn gold" data-act="done">Done</button></div>`;
    // Race number editor (shows on the Decals tab, or whenever the Race Number decal is on)
    const showNum = cu.decal === 'number' || cCat === 'decal';
    const numForm = showNum ? `<form class="numForm btnrow" autocomplete="off" style="align-items:center">
        <label class="eyebrow" style="flex-basis:100%">Your race number</label>
        <input class="codein numInput" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="${esc(cu.number || '27')}" aria-label="Race number" style="width:96px">
        <button class="btn gold" type="submit">Set number</button>
        ${cu.decal === 'number' ? '' : '<span class="note" style="flex-basis:100%">Equip the Race Number decal to show it on your car.</span>'}
      </form>` : '';
    setDetail('cScroll', 'cDetail', `<div class="eyebrow">Customizing</div><h3 class="display">${esc(def.name)}</h3>
      <div class="statrows">${partCats(id).map(([k, n]) => `<div class="statrow" style="grid-template-columns:110px 1fr"><span>${n}</span><b style="text-align:left;font-family:var(--f-body)">${esc(nm(k))}</b></div>`).join('')}</div>
      ${numForm}
      <div class="btnrow"><button class="btn" data-act="reset">Reset to stock</button><button class="btn gold" data-act="done">Done</button></div>
      <div class="note">Tap a part to try it. Parts with a price are bought once and then work on every car.</div>`,
      `<div class="row" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><div class="eyebrow">${partCats(id).find(c => c[0] === cCat)[1]}</div><b class="display" style="font-size:20px">${esc(nm(cCat))}</b></div>${btns}</div>${numForm}`);
    document.querySelectorAll('#scrCustom .numForm').forEach(f => f.onsubmit = ev => {
      ev.preventDefault();
      const v = f.querySelector('.numInput').value.trim();
      if (!/^[0-9]{1,3}$/.test(v)) { toast('Use 1 to 3 digits, like 7, 27 or 101'); return; }
      cu.number = v; TRL.save(); toast(`Race number set to ${v}`); renderCustom();
    });
    document.querySelectorAll('#scrCustom [data-act]').forEach(b => b.onclick = () => {
      if (b.dataset.act === 'reset') { s.custom[id] = TRL.defaultCustom(); TRL.save(); renderCustom(); }
      if (b.dataset.act === 'done') back();
    });
    showCar(id, cu);
  }

  /* Upgrades: 10 levels per car, paid with cash or a level-up ticket */
  function renderUpgrades() {
    const s = S(), id = customId(), def = TRL.carById(id), lvl = TRL.upLevel(id), next = TRL.UPGRADES[lvl];
    if (def.noUpgrades) {
      $('cOpts').innerHTML = `<div class="upgrades"><div class="upg-head"><div><div class="eyebrow">Upgrades</div><b class="display">No upgrades</b></div></div>
        <p class="note" style="margin:0">The ${esc(def.name)} has no upgrades. Its top speed stays at ${TRL.fmtSpeed(def.top)} ${TRL.speedUnit().toLowerCase()}. You can still change its paint and window tint in Appearance.</p></div>`;
      setDetail('cScroll', 'cDetail', `<div class="eyebrow">Upgrades</div><h3 class="display">${esc(def.name)}</h3><p>No upgrades for this one.</p>`);
      showCar(id, s.custom[id]);
      return;
    }
    const unit = TRL.speedUnit().toLowerCase(), sp = k => TRL.fmtSpeed(k);
    $('cOpts').innerHTML = `<div class="upgrades">
      <div class="upg-head"><div><div class="eyebrow">Upgrade level</div><b class="display">Level ${lvl} / 10</b></div>
        <div class="tickets" title="Earn 1 ticket for every daily task you complete">🎟️ <b class="num">${s.tickets}</b> ticket${s.tickets === 1 ? '' : 's'}</div></div>
      <div class="upg-ladder">${TRL.UPGRADES.map(u => `<div class="upg ${u.level <= lvl ? 'done' : ''} ${next && u.level === next.level ? 'next' : ''}">
        <span class="num">Lv ${u.level}</span><span>${u.level === 1 ? 'Standard stats' : `+${sp(u.kph)} ${unit} top speed`}</span>
        <b class="num">${u.level <= lvl ? '✓' : u.cost ? TRL.fmtCash(u.cost) : 'Free'}</b></div>`).join('')}</div>
      ${next ? `<div class="btnrow">
          <button class="btn gold" data-up="cash" ${s.cash < next.cost ? 'disabled' : ''}>Upgrade to Lv ${next.level} · ${TRL.fmtCashFull(next.cost)}</button>
          <button class="btn" data-up="ticket" ${s.tickets < 1 ? 'disabled' : ''}>Use 1 ticket</button></div>
        ${s.cash < next.cost ? `<div class="note warn">You need ${TRL.fmtCashFull(next.cost - s.cash)} more for the next level${s.tickets ? ', or use a ticket' : ''}.</div>` : ''}`
      : '<div class="note" style="color:var(--good)">Fully upgraded! This car is at Level 10.</div>'}
      <div class="note">Upgrades belong to this car only. Get level-up tickets by finishing daily tasks: 1 ticket per task.</div></div>`;
    $('cOpts').querySelectorAll('[data-up]').forEach(b => b.onclick = () => buyUpgrade(b.dataset.up));
    const bonus = TRL.upBonus(lvl);
    const summary = `<div class="eyebrow">Upgrades</div><h3 class="display">${esc(def.name)}</h3>${ovrBadge(def)}
      <div class="statrows"><div class="statrow" style="grid-template-columns:120px 1fr"><span>Upgrade level</span><b style="text-align:left">${lvl} / 10</b></div>
      <div class="statrow" style="grid-template-columns:120px 1fr"><span>Top speed</span><b style="text-align:left">${sp(TRL.effTop(def))} ${unit}${bonus ? ` <span style="color:var(--good)">(+${sp(bonus)})</span>` : ''}</b></div>
      <div class="statrow" style="grid-template-columns:120px 1fr"><span>Next level</span><b style="text-align:left">${next ? `+${sp(next.kph)} ${unit} · ${TRL.fmtCashFull(next.cost)}` : 'Maxed out'}</b></div></div>
      <div class="btnrow"><button class="btn gold" data-act="done">Done</button></div>`;
    setDetail('cScroll', 'cDetail', summary, `<div class="row" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><div class="eyebrow">${esc(def.name)}</div><b class="display" style="font-size:20px">Upgrade Lv ${lvl}/10 · ${sp(TRL.effTop(def))} ${unit}</b></div></div>`);
    document.querySelectorAll('#scrCustom [data-act="done"]').forEach(b => b.onclick = () => back());
    showCar(id, s.custom[id]);
  }
  function buyUpgrade(how) {
    const s = S(), id = customId(), lvl = TRL.upLevel(id), next = TRL.UPGRADES[lvl];
    if (!next) return;
    if (how === 'ticket') { if (s.tickets < 1) return; s.tickets--; }
    else { if (s.cash < next.cost) return; s.cash -= next.cost; }
    s.upgrades[id] = next.level; TRL.save();
    TRL.Audio.buy();
    toast(`${TRL.carById(id).name.replace('Taundie ', '')} upgraded to Level ${next.level}: +${TRL.fmtSpeed(next.kph)} ${TRL.speedUnit().toLowerCase()}${how === 'ticket' ? ' (ticket used)' : ''}`);
    document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
    renderUpgrades();
  }

  /* Customization cases */
  const CAT_NAME = { paint: 'Paint', neon: 'Neon', spoiler: 'Spoiler', wheels: 'Wheels', kit: 'Body kit' };
  let caseResults = null, caseOpening = false; // results of the last opening (array)
  let caseSel = 0; // which case type is selected (index into TRL.CASES)
  const caseKey = i => i === 0 ? 'cases' : 'cases' + (i + 1); // state field holding unopened cases of that type
  function partSwatch(cat, p) {
    if (cat === 'paint') return `<span class="sw" style="background:${p.color};${p.finish === 'chrome' ? 'background-image:linear-gradient(135deg,rgba(255,255,255,.7),transparent 50%,rgba(255,255,255,.3))' : ''}"></span>`;
    if (cat === 'neon') return `<span class="sw" style="background:${p.color === 'rainbow' ? 'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)' : p.color};box-shadow:0 0 14px ${p.color === 'rainbow' ? '#fff' : p.color}"></span>`;
    if (cat === 'wheels') return `<span class="sw" style="background:radial-gradient(circle,#111 18%,${p.rim} 20%,${p.rim} 55%,#151515 58%)"></span>`;
    return `<span class="ic">${cat === 'kit' ? 'K' : 'W'}</span>`;
  }
  function rollCase(c) {
    const s = S(), r = Math.random() * 100;
    let acc = 0, cat = c.odds[c.odds.length - 1][0];
    for (const [k, w] of c.odds) { acc += w; if (r < acc) { cat = k; break; } }
    const cars = s.owned.filter(id => !TRL.carById(id).addonFor), carId = cars[Math.floor(Math.random() * cars.length)];
    const pool = TRL.casePool(c, cat), fresh = pool.filter(p => !TRL.partOwned(cat, p, carId)), have = pool.filter(p => TRL.partOwned(cat, p, carId));
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    // 80% something new for that car, 20% something it already has (paid back); falls back if one side is empty
    const wantNew = Math.random() < TRL.CASE.newChance;
    if (!fresh.length || (!wantNew && have.length)) { s.cash += TRL.CASE.dupRefund; return { cat, p: pick(have.length ? have : pool), carId, dup: true }; }
    const p = pick(fresh);
    (s.carParts[carId] = s.carParts[carId] || []).push(cat + ':' + p.id);
    return { cat, p, carId, dup: false };
  }
  // Buy cases into your inventory; open them later
  function buyCases(n) {
    const s = S(), c = TRL.CASES[caseSel], k = caseKey(caseSel), cost = n * c.price;
    if (s.cash < cost) return;
    s.cash -= cost; s[k] += n; TRL.save();
    TRL.Audio.buy(); toast(`Bought ${n} × ${c.name} · you have ${s[k]}`);
    document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
    renderCases();
  }
  let caseShown = []; // pulls revealed so far in the current opening
  function openCases(n) {
    const s = S(), c = TRL.CASES[caseSel], k = caseKey(caseSel); n = Math.min(n, s[k]);
    if (caseOpening || n < 1) return;
    s[k] -= n; caseOpening = true; caseResults = null; caseShown = [];
    const res = []; for (let i = 0; i < n; i++) res.push(rollCase(c));
    TRL.save();
    document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
    showCaseModel(); Show.model.userData.lid.rotation.x = 0; if (Show.card) Show.card.visible = false;
    TRL.Audio.boostStart();
    const finish = () => { caseOpening = false; caseResults = res; caseShown = []; Show.caseAnim = null; Show.spin = 0.25; TRL.Audio.reward(); if (screen === 'custom' && cMode === 'cases') renderCases(); };
    Show.caseAnim = { res, idx: 0, caseStart: performance.now(), revealed: false, onDone: finish,
      onStep: i => { caseShown.push(res[i]); TRL.Audio.checkpoint(); if (i < n - 1) TRL.Audio.boostStart(); if (screen === 'custom' && cMode === 'cases') renderCases(); } };
    renderCases();
  }
  function skipCases() {
    const a = Show.caseAnim; if (!a || a.done) return;
    a.done = true; if (Show.card) { Show.card.material.map = caseCardTex(a.res[a.res.length - 1]); Show.card.material.needsUpdate = true; Show.card.visible = true; Show.card.scale.setScalar(2.2); }
    a.onDone();
  }
  // Item card picture: icon, item name and the car it is for (like a skin case reveal)
  const cardTexCache = {};
  function caseCardTex(r) {
    const key = r.cat + r.p.id + r.carId;
    if (cardTexCache[key]) return cardTexCache[key];
    const tier = r.p.price >= 300000 ? ['#ff3d5e', '#5a0a1a'] : r.p.price >= 100000 ? ['#ffb02e', '#5a3a06'] : r.p.price >= 30000 ? ['#b56bff', '#2e0f5a'] : ['#3fa9ff', '#0a2a5a'];
    const tex = TRL.canvasTex(256, 320, (g, w, h) => {
      const rr = (x, y, ww, hh, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + ww, y, x + ww, y + hh, rad); g.arcTo(x + ww, y + hh, x, y + hh, rad); g.arcTo(x, y + hh, x, y, rad); g.arcTo(x, y, x + ww, y, rad); g.closePath(); };
      g.clearRect(0, 0, w, h);
      g.shadowColor = tier[0]; g.shadowBlur = 22; rr(14, 14, w - 28, h - 28, 26); g.fillStyle = tier[0]; g.fill(); g.shadowBlur = 0;
      const bg = g.createLinearGradient(0, 20, 0, h - 20); bg.addColorStop(0, tier[1]); bg.addColorStop(1, '#05060a');
      rr(20, 20, w - 40, h - 40, 22); g.fillStyle = bg; g.fill();
      const cx = w / 2, cy = 135, p = r.p;
      if (r.cat === 'paint') {
        const gr = g.createRadialGradient(cx - 22, cy - 22, 6, cx, cy, 66); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, p.color); gr.addColorStop(1, p.color);
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 62, 0, 7); g.fill();
      } else if (r.cat === 'neon') {
        const col = p.color === 'rainbow' ? '#ff4fd8' : p.color;
        g.shadowColor = col; g.shadowBlur = 30; g.strokeStyle = col; g.lineWidth = 16; g.beginPath(); g.ellipse(cx, cy, 70, 34, 0, 0, 7); g.stroke(); g.shadowBlur = 0;
        g.fillStyle = '#111'; g.fillRect(cx - 50, cy - 16, 100, 26);
      } else if (r.cat === 'wheels') {
        g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, 64, 0, 7); g.fill();
        g.fillStyle = p.rim; g.beginPath(); g.arc(cx, cy, 44, 0, 7); g.fill();
        g.strokeStyle = '#111'; g.lineWidth = 6; for (let k = 0; k < p.spokes; k++) { const an = k / p.spokes * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(an) * 12, cy + Math.sin(an) * 12); g.lineTo(cx + Math.cos(an) * 42, cy + Math.sin(an) * 42); g.stroke(); }
        g.fillStyle = '#222'; g.beginPath(); g.arc(cx, cy, 10, 0, 7); g.fill();
      } else if (r.cat === 'spoiler') {
        g.fillStyle = '#d9dde6'; g.fillRect(cx - 80, cy - 34, 160, 18); g.fillStyle = '#9aa1ad'; g.fillRect(cx - 50, cy - 16, 12, 50); g.fillRect(cx + 38, cy - 16, 12, 50);
        g.fillStyle = '#e8b64a'; g.fillRect(cx - 86, cy - 44, 14, 40); g.fillRect(cx + 72, cy - 44, 14, 40);
      } else {
        g.fillStyle = '#d9dde6'; g.beginPath(); g.moveTo(cx - 90, cy + 26); g.lineTo(cx - 80, cy - 4); g.lineTo(cx - 30, cy - 14); g.lineTo(cx - 6, cy - 40); g.lineTo(cx + 46, cy - 40); g.lineTo(cx + 74, cy - 10); g.lineTo(cx + 92, cy); g.lineTo(cx + 92, cy + 26); g.closePath(); g.fill();
        g.fillStyle = '#111'; g.beginPath(); g.arc(cx - 48, cy + 28, 18, 0, 7); g.arc(cx + 52, cy + 28, 18, 0, 7); g.fill();
        g.fillStyle = '#e8b64a'; g.fillRect(cx - 92, cy + 22, 184, 6);
      }
      // Name with a thick outline, shrunk to fit
      let fs = 34; g.font = `italic 900 ${fs}px Arial Black, Arial, sans-serif`;
      while (g.measureText(p.name).width > w - 50 && fs > 18) { fs -= 2; g.font = `italic 900 ${fs}px Arial Black, Arial, sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 8; g.strokeStyle = '#05060a'; g.strokeText(p.name, cx, 238); g.fillStyle = '#fff'; g.fillText(p.name, cx, 238);
      g.font = '700 16px Arial, sans-serif'; g.fillStyle = '#cfe4ff';
      g.fillText(`${CAT_NAME[r.cat].toUpperCase()} · ${TRL.carById(r.carId).name.replace('Taundie ', '').toUpperCase()}`, cx, 276);
    });
    return (cardTexCache[key] = tex);
  }
  function equipPull(r) {
    const s = S(); s.custom[r.carId] = s.custom[r.carId] || TRL.defaultCustom(); s.custom[r.carId][r.cat] = r.p.id; TRL.save();
    toast(`${r.p.name} equipped on your ${TRL.carById(r.carId).name.replace('Taundie ', '')}`);
  }
  function renderCases() {
    const s = S(), c = TRL.CASES[caseSel], have = s[caseKey(caseSel)], price = c.price;
    const buyBtn = n => `<button class="btn ${n === 1 ? 'gold' : ''}" data-buy="${n}" ${s.cash < n * price ? 'disabled' : ''}>Buy ${n} · ${TRL.fmtCash(n * price)}</button>`;
    const openBtn = (n, label) => `<button class="btn ${n === 1 ? 'gold' : ''}" data-open="${n}" ${caseOpening || have < n || have < 1 ? 'disabled' : ''}>${label}</button>`;
    $('cOpts').innerHTML = `<div class="upgrades">
      <div class="seg casepick">${TRL.CASES.map((x, i) => `<button class="${i === caseSel ? 'on' : ''} case-${x.color}" data-case="${i}" ${caseOpening ? 'disabled' : ''}>Case ${i + 1} · ${s[caseKey(i)]}</button>`).join('')}</div>
      <div class="upg-head"><div><div class="eyebrow">Taundie case · ${c.color}</div><b class="display">${esc(c.name)}</b></div><div class="tickets casepill case-${c.color}">📦 <b class="num">${have}</b> case${have === 1 ? '' : 's'}</div></div>
      <p class="note" style="margin:0">${caseSel === 0 ? 'Each case holds one random paid customization item' : 'Premium case: only the expensive items (worth $50,000 or more), with much better odds on body kits. Each holds one'}, for one random car you own. It is free to use on that car.</p>
      <div class="eyebrow">Buy cases · ${TRL.fmtCashFull(price)} each</div>
      <div class="btnrow">${buyBtn(1)}${buyBtn(3)}${buyBtn(10)}</div>
      <div class="eyebrow">Open cases</div>
      <div class="btnrow">${openBtn(1, 'Open 1')}${openBtn(3, 'Open 3')}${openBtn(10, 'Open 10')}<button class="btn" data-open="all" ${caseOpening || have < 1 ? 'disabled' : ''}>Open all (${have})</button></div>
      ${have < 1 && !caseOpening ? '<div class="note">You have no cases of this type. Buy some above, then open them here.</div>' : ''}
      <div class="upg-ladder">${c.odds.map(([k, w]) => { const pool = TRL.casePool(c, k); return `<div class="upg"><span class="num">${w}%</span><span>${CAT_NAME[k]}<small class="caseitems">${pool.map(p => esc(p.name)).join(', ')}</small></span><b class="num">${pool.length} items</b></div>`; }).join('')}</div>
      <div class="note">${Math.round(TRL.CASE.newChance * 100)}% chance of an item that car does not have yet. ${100 - Math.round(TRL.CASE.newChance * 100)}% chance of one it already has, which pays ${TRL.fmtCashFull(TRL.CASE.dupRefund)} back instead.</div></div>`;
    $('cOpts').querySelectorAll('[data-case]').forEach(b => b.onclick = () => { if (caseOpening) return; caseSel = +b.dataset.case; caseResults = null; renderCases(); });
    $('cOpts').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buyCases(+b.dataset.buy));
    $('cOpts').querySelectorAll('[data-open]').forEach(b => b.onclick = () => openCases(b.dataset.open === 'all' ? have : +b.dataset.open));
    let detail;
    if (caseResults && caseResults.length === 1) {
      const r = caseResults[0], car = TRL.carById(r.carId), short = car.name.replace('Taundie ', '');
      detail = `<div class="eyebrow">You pulled</div>
        <div class="casewin">${partSwatch(r.cat, r.p)}<div><b class="display">${esc(r.p.name)}</b><span>${CAT_NAME[r.cat]} · worth ${TRL.fmtCashFull(r.p.price)}</span></div></div>
        <p>For your <b>${esc(car.name)}</b>${r.dup ? `. That car already had it, so you got ${TRL.fmtCashFull(TRL.CASE.dupRefund)} back.` : '. It is free to use on that car.'}</p>
        <div class="btnrow">${r.dup ? '' : `<button class="btn gold" data-equip="0">Equip on ${esc(short)}</button>`}</div>`;
    } else if (caseResults) {
      const refunds = caseResults.filter(r => r.dup).length;
      detail = `<div class="eyebrow">You opened ${caseResults.length} cases</div>
        <div class="pulls">${caseResults.map((r, i) => `<div class="pull">${partSwatch(r.cat, r.p)}<div><b>${esc(r.p.name)}</b><span>${CAT_NAME[r.cat]} · ${esc(TRL.carById(r.carId).name.replace('Taundie ', ''))}${r.dup ? ` · ${TRL.fmtCash(TRL.CASE.dupRefund)} back` : ''}</span></div>${r.dup ? '' : `<button class="btn" data-equip="${i}">Equip</button>`}</div>`).join('')}</div>
        ${refunds ? `<p class="note">${refunds} duplicate${refunds > 1 ? 's' : ''} refunded: +${TRL.fmtCashFull(refunds * TRL.CASE.dupRefund)}</p>` : ''}`;
    } else if (caseOpening && Show.caseAnim) {
      const n = Show.caseAnim.res.length, last = caseShown[caseShown.length - 1];
      detail = `<div class="eyebrow">Opening case ${Math.min(n, caseShown.length + (Show.caseAnim.revealed ? 0 : 1))} of ${n}</div>
        ${last ? `<div class="casewin">${partSwatch(last.cat, last.p)}<div><b class="display">${esc(last.p.name)}</b><span>${CAT_NAME[last.cat]} · ${esc(TRL.carById(last.carId).name.replace('Taundie ', ''))}</span></div></div>` : '<h3 class="display">Good luck!</h3>'}
        ${n > 1 ? `<div class="btnrow"><button class="btn" id="caseSkip">Skip to results</button></div>` : ''}`;
    } else detail = `<div class="eyebrow">Cases</div><h3 class="display">${caseOpening ? 'Opening…' : `${have} case${have === 1 ? '' : 's'} ready`}</h3><p>${caseOpening ? 'Good luck!' : have ? 'Open 1, 3, 10 or all of them at once.' : 'Buy cases, then open them whenever you like.'}</p>`;
    setDetail('cScroll', 'cDetail', detail);
    document.querySelectorAll('#scrCustom #caseSkip').forEach(b => b.onclick = skipCases);
    document.querySelectorAll('#scrCustom [data-equip]').forEach(b => b.onclick = () => { equipPull(caseResults[+b.dataset.equip]); b.disabled = true; b.textContent = 'Equipped'; });
    showCaseModel();
  }

  /* Races */
  const ENV_BG = {
    City: 'linear-gradient(135deg,#2a0f3a,#0b0620 60%,#ff2bd6 140%)',
    'Racing Circuit': 'linear-gradient(135deg,#1f5a2a,#0e1f12 60%,#e8b64a 150%)',
    Coastal: 'linear-gradient(135deg,#13436a,#e88a4a 120%)',
    Mountain: 'linear-gradient(135deg,#3b4a5c,#1a2a1c 70%,#d7e6f2 150%)',
    Desert: 'linear-gradient(135deg,#a8642a,#3a200c 70%,#ffd27a 150%)',
    Stadium: 'linear-gradient(135deg,#1a1440,#07081a 60%,#e8b64a 140%)',
    Spooky: 'linear-gradient(135deg,#2a0f3a,#0b0610 60%,#ff7a1a 140%)',
    Snow: 'linear-gradient(135deg,#2a4a7a,#0c1424 60%,#ff3b3b 150%)',
    Country: 'linear-gradient(135deg,#3f7a32,#14200e 65%,#9fd36a 150%)',
    Dirt: 'linear-gradient(135deg,#8a5a32,#2a1808 65%,#e0a050 150%)',
  };
  const TYPE_COL = { sprint: '#ff7a2e', circuit: '#e8b64a', highway: '#5fd4ff', time: '#39e07a', gp: '#ff3d5e' };
  let raceTab = 'track';
  function renderRaces() {
    const s = S();
    $('rTracks').innerHTML = TRL.TRACKS.filter(TRL.trackVisible).map(t => `<div class="trk" style="background:${ENV_BG[t.env]}">
      <b>${esc(t.name)}</b><span>${t.env} · ${esc(t.blurb)}</span></div>`).join('');
    // No "Next up" once every race has been raced
    const rec = TRL.EVENTS.every(e => s.results[e.id]) ? null : recommended();
    // Limited Halloween race on top while it runs
    const limited = TRL.limitedEvents().map(e => {
      const th = EV_THEME[e.limited];
      if (e.snowflakes) return `<button class="ev limited xmas" data-id="${e.id}" style="--evc:${th.col}">
        <div class="row"><span class="typ">${th.icon} Limited · until ${th.ends()}</span><span class="medal p1">❄ ${fmtFlakes(S().snowflakes)}</span></div>
        <h4>${esc(e.name)}</h4>
        <div class="info"><span>${esc(TRL.trackById(e.track).name)}</span><span>1-lap sprint · 8 racers</span></div>
        <div class="row"><span class="pay">1st: ❄ ${TRL.XMAS.flakes[0]} snowflakes</span><span class="note">Rivals ~${TRL.fmtSpeed(e.ai)} ${TRL.speedUnit().toLowerCase()}</span></div>
      </button>`;
      const car = TRL.carById(e.reward), got = s.owned.includes(car.id);
      return `<button class="ev limited" data-id="${e.id}" style="--evc:${th.col}">
        <div class="row"><span class="typ">${th.icon} Limited · until ${th.ends()}</span><span class="medal p1">${got ? 'Car claimed' : 'Free car'}</span></div>
        <h4>${esc(e.name)}</h4>
        <div class="info"><span>${esc(TRL.trackById(e.track).name)}</span><span>1-lap sprint</span></div>
        <div class="row"><span class="pay">${got ? `1st: ${fmtRange(e.prize)}` : `Finish it to win the ${esc(car.name.replace('Taundie ', ''))}`}</span><span class="note">Rivals ~${TRL.fmtSpeed(e.ai)} ${TRL.speedUnit().toLowerCase()}</span></div>
      </button>`;
    }).join('');
    // Tabs: Track races (the normal events, with "Next up") and Extras (special races + coming soon banner)
    $('rTabs').querySelectorAll('[data-rtab]').forEach(b => { b.classList.toggle('on', b.dataset.rtab === raceTab); b.onclick = () => { raceTab = b.dataset.rtab; renderRaces(); }; });
    $('rNote').textContent = raceTab === 'extras' ? 'Special races with their own rules and longer time limits.' : 'Every race is open. Later events pay more but have faster rivals.';
    if (raceTab === 'extras') {
      $('rEvents').innerHTML = TRL.EXTRA_EVENTS.map(e => {
        const trk = TRL.trackById(e.track).name;
        return `<button class="ev" data-id="${e.id}" style="--evc:#7fd36a">
          <div class="row"><span class="typ">Extra · ${e.obstacles ? 'Offroad' : e.ramps ? 'Ramps' : 'Long race'}</span>${e.timeLimit ? `<span class="medal">${Math.floor(e.timeLimit / 60)} min limit</span>` : ''}</div>
          <h4>${esc(e.name)}</h4>
          <div class="info"><span>${esc(trk)}</span><span>1 lap</span></div>
          <div class="xtra">${esc(e.blurb)}</div>
          <div class="row"><span class="pay">1st: ${fmtRange(e.prize)}</span><span class="note">Rivals ~${TRL.fmtSpeed(e.ai)} ${TRL.speedUnit().toLowerCase()}</span></div>
        </button>`;
      }).join('') + '<div class="soonbanner">More races coming soon!</div>';
      $('rEvents').querySelectorAll('.ev').forEach(b => b.onclick = () => openEvent(TRL.eventById(b.dataset.id)));
      return;
    }
    $('rEvents').innerHTML = limited + TRL.EVENTS.map(e => {
      const trk = TRL.trackById(e.track).name;
      const lapTxt = e.type === 'sprint' ? '1-lap sprint' : `${e.laps} lap${e.laps > 1 ? 's' : ''}`;
      return `<button class="ev ${rec && rec.id === e.id ? 'rec' : ''}" data-id="${e.id}" style="--evc:${TYPE_COL[e.type]}">
        <div class="row"><span class="typ">${TRL.RACE_TYPES[e.type].name}</span>${rec && rec.id === e.id ? '<span class="medal p1">Next up</span>' : ''}</div>
        <h4>${esc(e.name)}</h4>
        <div class="info"><span>${esc(trk)}</span><span>${lapTxt}</span></div>
        <div class="row"><span class="pay">1st: ${fmtRange(e.prize)}</span><span class="note">Rivals ~${TRL.fmtSpeed(e.ai)} ${TRL.speedUnit().toLowerCase()}</span></div>
      </button>`;
    }).join('');
    $('rEvents').querySelectorAll('.ev').forEach(b => b.onclick = () => {
      const e = TRL.eventById(b.dataset.id);
      openEvent(e);
    });
  }

  function openEvent(e) {
    const s = S(), car = TRL.carById(s.active);
    const isGP = e.type === 'gp';
    const trk = TRL.trackById(e.track).name + ' (' + TRL.trackById(e.track).env + ')';
    const slow = car.top < e.ai * 0.92;
    const rows = [0, 1, 2, 3].map(k => `<div><span>${['1st', '2nd', '3rd', '4th'][k]}${e.type === 'time' ? ' · ' + ['Gold', 'Silver', 'Bronze', 'No medal'][k] : ''}</span><b>${fmtRange(prizeRange(e, k + 1))} + ${xpFor(e, k + 1, isGP)} XP</b></div>`).join('');
    const rCar = e.reward && TRL.carById(e.reward), rGot = rCar && s.owned.includes(rCar.id);
    const eth = e.limited && EV_THEME[e.limited];
    $('evBox').innerHTML = `<div class="eyebrow" style="color:${e.limited ? eth.col : TYPE_COL[e.type]}">${e.limited ? `${eth.icon} Limited ${eth.name} event · ends ${eth.ends()}` : TRL.RACE_TYPES[e.type].name}</div>
      <h3 class="display">${esc(e.name)}</h3>
      <p>${e.blurb ? esc(e.blurb) : TRL.RACE_TYPES[e.type].desc}</p>
      ${e.timeLimit ? `<div class="note">Time limit: ${Math.floor(e.timeLimit / 60)} minutes. The race keeps going after the winner finishes.</div>` : ''}
      ${e.obstacles ? `<div class="note ${TRL.rideHeight(car) < TRL.TALL ? 'warn' : ''}">${TRL.rideHeight(car) < TRL.TALL ? 'Your car sits low: it will get stuck on rocks and logs. Steer round them, or bring a pickup or SUV.' : 'Your car is tall enough to drive over the rocks and logs.'}</div>` : ''}
      <div class="keys"><span class="eyebrow">Track</span><span>${esc(trk)}</span>
        <span class="eyebrow">Format</span><span>${e.type === 'sprint' ? 'One flat-out lap, start to finish' : e.laps + (e.laps > 1 ? ' laps' : ' lap')}${isGP ? ', one race' : ''}${e.type === 'time' ? ', solo' : ', 8 cars'}${e.type === 'highway' || TRL.trackById(e.track).env === 'City' ? ', live traffic' : ''}</span>
        <span class="eyebrow">Rivals</span><span>${e.type === 'time' ? 'The clock' : `Top speed around ${TRL.fmtSpeed(e.ai)} ${TRL.speedUnit().toLowerCase()}`}</span>
        <span class="eyebrow">Your car</span><span>${esc(car.name)} · ${TRL.fmtSpeed(car.top)} ${TRL.speedUnit().toLowerCase()}</span></div>
      ${slow ? `<div class="note warn">Your car is slower than these rivals. Drift, draft and use nitro well, or buy a faster car at the Dealership.</div>` : ''}
      ${rCar ? `<div class="levelup limitedreward"><b>${rGot ? 'You already own the ' + esc(rCar.name) : 'Free car: ' + esc(rCar.name)}</b><span>${rGot ? 'Race again any time for cash and XP until ' + eth.ends() + '.' : 'Finish this race in any position (before the time runs out) and it is yours to keep forever.'}</span></div>` : ''}
      ${e.snowflakes ? `<div class="levelup xmasreward"><b>❄ Snowflakes</b><span>${TRL.XMAS.flakes.map((f, i) => `${ord(i + 1)}: ${f}`).join(' · ')}. Race it as many times as you like. You have ❄ ${fmtFlakes(s.snowflakes)}.</span></div>` : ''}
      <div class="rewards">${rows}<div class="note">Plus style bonus cash for drifts, near misses and clean turns.</div></div>
      <div class="btnrow"><button class="btn gold" id="evGo">Start race</button><button class="btn" id="evCancel">Cancel</button></div>`;
    $('mEvent').hidden = false;
    $('evGo').onclick = () => { $('mEvent').hidden = true; if (e.limited && !TRL.eventOn(e.limited)) { toast('The ' + e.name + ' has ended.'); renderRaces(); return; } startEvent(e); };
    $('evCancel').onclick = () => { $('mEvent').hidden = true; };
  }

  function xpFor(e, pos, gp) {
    const idx = e.xpIdx !== undefined ? e.xpIdx : TRL.EVENTS.indexOf(e);
    return Math.round(TRL.BASE_XP[pos - 1] * (1 + idx * 0.12) * (gp ? 2.5 : 1));
  }

  /* Settings */
  function renderSettings() {
    const st = S().settings;
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-set="${key}" data-v="${v}" class="${st[key] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    $('sList').innerHTML = `
      <div class="setrow"><label>Racer name<small>Shown on the leaderboard as ${esc(TRL.racerName())}</small></label><button class="btn" id="sName">Edit name</button></div>
      <div class="setrow"><label>Codes<small>Enter a code to get bonus cash</small></label><button class="btn gold" id="sCodes">Redeem a code</button></div>
      <div class="setrow"><label for="volSlider">Sound volume<small>Engine, effects and menu sounds</small></label><input type="range" id="volSlider" min="0" max="1" step="0.05" value="${st.sound}"></div>
      <div class="setrow"><label>Graphics<small>Low is smoother on phones and older computers</small></label>${seg('quality', [['auto', 'Auto'], ['high', 'High'], ['low', 'Low']])}</div>
      <div class="setrow"><label>Speed units</label>${seg('units', [['kph', 'KPH'], ['mph', 'MPH']])}</div>
      <div class="setrow"><label>Theme<small>Colour of the menus and buttons</small></label><div class="themepick">${Object.entries(TRL.THEMES).map(([k, t]) => `<button data-set="theme" data-v="${k}" class="${(st.theme || 'gold') === k ? 'on' : ''}" title="${t[0]}" style="--tc:${t[1]}"><i></i>${t[0]}</button>`).join('')}</div></div>
      <div class="setrow"><label>Camera<small>Press V during a race to switch</small></label>${seg('camera', [['chase', 'Chase'], ['far', 'Far'], ['hood', 'Hood']])}</div>
      <div class="setgroup eyebrow">Hotkeys</div>
      <div class="setrow"><label>Driving keys<small>Arrow keys always work too</small></label>${seg('keyMove', [['wasd', 'W A S D'], ['ijkl', 'Lefty · I J K L']])}</div>
      <div class="setrow"><label>Nitro &amp; drift</label>${seg('keyBoost', [['space', 'Space nitro · Shift drift'], ['shift', 'Shift nitro · Space drift']])}</div>
      <div class="setrow"><label>Fly up / down<small>Flying cars only</small></label>${seg('keyFly', [['qe', 'Q up · E down'], ['eq', 'E up · Q down']])}</div>
      <div class="setrow"><label>Reset car</label>${seg('keyReset', [['R', 'R'], ['M', 'M'], ['P', 'P'], ['Z', 'Z']])}</div>
      <div class="setrow"><label>Touch controls<small>On-screen buttons for phones and tablets</small></label>${seg('touch', [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']])}</div>
      <div class="setrow"><label>Controls &amp; tutorial<small>See how to drive and use nitro again</small></label><button class="btn" id="sTut">Show tutorial</button></div>
      <div class="setrow"><label>Reset progress<small>Start over with $25,000 and the Lumion</small></label><button class="btn" id="sReset" style="border-color:rgba(255,75,58,.5);color:#ff8a7a">Reset</button></div>
      <div class="note" style="text-align:center;padding:8px">Taundie Racing Legends · Taundie is an original brand. Progress saves in this browser.</div>`;
    $('sCodes').onclick = openCodes;
    $('sName').onclick = openBoard;
    $('volSlider').oninput = e => { st.sound = +e.target.value; TRL.Audio.setVolume(st.sound); TRL.save(); };
    $('sList').querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      st[b.dataset.set] = b.dataset.v; TRL.save(); if (b.dataset.set === 'theme') TRL.applyTheme(); renderSettings();
      if (b.dataset.set === 'quality') resize();
    });
    $('sTut').onclick = () => showTutorial(0);
    $('sReset').onclick = () => confirmBox('Reset all progress?', 'Your cars, cash, level and wins will be erased. This cannot be undone.', 'Erase progress', () => {
      const keepSettings = S().settings;
      TRL.state = TRL.newSave(); TRL.state.settings = keepSettings; TRL.state.tutorialDone = true; TRL.save();
      toast('Progress reset'); go('menu');
    });
  }

  /* Leaderboard: global all-time records shared by everyone who plays the published game */
  const Board = {
    db: null, myId: null, readOnly: false, lastSent: '', queue: Promise.resolve(),
    async init() {
      try {
        if (!window.claude || !window.claude.use) return;
        const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
        if (!db || !user) return;
        const id = await user.id();
        if (!id) return;
        Board.db = db; Board.myId = id;
        Board.submit();
      } catch (e) { Board.db = null; }
    },
    // My public record row (only fields with real values)
    row() {
      const s = S(), r = s.records, row = { name: TRL.racerName(), wins: s.wins, level: s.level, cash: Math.round(s.cash), topKph: Math.round(r.topKph || 0), updated: Date.now() };
      for (const t of TRL.TRACKS) if (r.laps[t.id] > 0) row['lap_' + t.id] = Math.round(r.laps[t.id] * 100) / 100;
      return row;
    },
    submit() {
      if (!Board.db || Board.readOnly) return;
      const row = Board.row(), key = JSON.stringify(Object.assign({}, row, { updated: 0 }));
      if (key === Board.lastSent) return;
      Board.lastSent = key;
      Board.queue = Board.queue.then(() => Board.db.collection('leaderboard').doc(Board.myId).set(row)).catch(e => {
        if (e && e.code === 'invalid_argument') Board.readOnly = true;
        Board.lastSent = '';
      });
    },
  };
  const BOARD_TABS = [
    { id: 'wins', name: 'Most wins', field: 'wins', dir: 'desc', fmt: v => v.toLocaleString('en-US') + (v === 1 ? ' win' : ' wins') },
    { id: 'level', name: 'Highest level', field: 'level', dir: 'desc', fmt: v => 'Level ' + v.toLocaleString('en-US') },
    { id: 'money', name: 'Most money', field: 'cash', dir: 'desc', fmt: v => TRL.fmtCashFull(v) },
    { id: 'speed', name: 'Top speed', field: 'topKph', dir: 'desc', fmt: v => TRL.fmtSpeed(v) + ' ' + TRL.speedUnit().toLowerCase() },
    { id: 'laps', name: 'Fastest laps', dir: 'asc', fmt: v => TRL.fmtTime(v) },
  ];
  /* Leaderboard bots: average racers so the board never feels empty. Stats come from a fixed seed,
     so they stay the same for everyone, and grow a little each day like real players would. */
  const BOT_NAMES = ['NitroNate', 'DriftQueen', 'Kai_R', 'TurboTom77', 'ApexAva', 'LunaLaps', 'ZoomZach', 'MaxSpeedMia',
    'Rocket_Ray', 'GoldRushGabe', 'VortexVee', 'Sk8rSam', 'PixelPete', 'BlazeBella', 'Jett', 'DashDev',
    'CruiseControl', 'Ella_Vroom', 'Gearhead_G', 'SlipstreamSid', 'Mo_Torque', 'RedlineRuby', 'QuickQuinn', 'Tyler_Tires',
    'NovaRacer', 'BrakeLate_Ben', 'Zara_Zoom', 'OvertakeOlly', 'ChaseCarter', 'PitStopPia'];
  // Skill 0-1: most are average; the top two are the "really good" players
  const BOT_SKILL = [0.96, 0.9, 0.78, 0.72, 0.68, 0.64, 0.6, 0.56, 0.52, 0.48, 0.45, 0.41, 0.38, 0.34, 0.3, 0.26,
    0.7, 0.66, 0.62, 0.58, 0.54, 0.5, 0.47, 0.43, 0.39, 0.36, 0.32, 0.28, 0.24, 0.2];
  const BOARD_SIZE = 25; // every leaderboard shows the top 25
  const lapCache = {};
  function estLap(trackId, kph) { // rough lap time for a driver at this top speed
    const key = trackId + ':' + kph; if (lapCache[key]) return lapCache[key];
    const P = TRL.Track.buildPath(TRL.trackById(trackId)), N = P.N, vmax = kph / TRL.KPH_SCALE, aLat = 34 + kph * 0.04, v = new Float32Array(N);
    for (let i = 0; i < N; i++) { let c = 0; for (let k = -6; k <= 6; k++) c = Math.max(c, Math.abs(P.curv[(i + k + N) % N])); v[i] = Math.min(vmax, Math.sqrt(aLat / Math.max(c, 1e-4))); }
    for (let pass = 0; pass < 2; pass++) for (let k = N - 1; k >= 0; k--) { const nx = v[(k + 1) % N]; v[k] = Math.min(v[k], Math.sqrt(nx * nx + 2 * 16 * P.ds)); }
    let t = 0; for (let i = 0; i < N; i++) t += P.ds / Math.max(5, v[i]);
    return (lapCache[key] = t);
  }
  let botCache = null;
  function bots() {
    if (botCache) return botCache;
    const R = TRL.rng(2026), days = Math.max(0, Math.floor((Date.now() - Date.UTC(2026, 9, 6)) / 86400000));
    const tops = TRL.CARS.filter(c => c.rarity !== 'Secret' && !c.addonFor && !c.limited && !c.codeOnly).map(c => c.top).sort((a, b) => a - b);
    botCache = BOT_NAMES.map((name, i) => {
      const s = BOT_SKILL[i], elite = s > 0.85;
      const want = 200 + s * 330, topKph = tops.reduce((b, t) => Math.abs(t - want) < Math.abs(b - want) ? t : b, tops[0]);
      let cash = Math.round((elite ? 11e6 + s * 5e6 : 150000 + s * s * 9e6) + R() * 300000 + days * s * 40000);
      if (!elite) cash = Math.min(cash, 9800000);
      const row = { id: 'bot_' + i, name, wins: Math.round(5 + s * 55 + R() * 8 + days * (0.2 + s * 0.6)), level: Math.round(4 + s * 30 + R() * 4 + days * s * 0.3),
        cash: Math.round(cash / 1000) * 1000, topKph: Math.round(topKph * (0.92 + R() * 0.08)) };
      for (const t of TRL.TRACKS) row['lap_' + t.id] = Math.round(estLap(t.id, topKph) * (1.06 + (1 - s) * 0.3 + R() * 0.05) * 100) / 100;
      return row;
    });
    return botCache;
  }
  let boardTab = 'wins', boardTrack = 'city';
  async function openBoard() {
    const tab = BOARD_TABS.find(t => t.id === boardTab), field = tab.id === 'laps' ? 'lap_' + boardTrack : tab.field;
    const me = Board.row(), myVal = me[field];
    $('boardBox').innerHTML = `<div class="eyebrow">All-time records · Top ${BOARD_SIZE}</div><h3 class="display">Leaderboard</h3>
      <form class="nameForm btnrow" autocomplete="off"><label class="eyebrow" style="flex-basis:100%" for="boardName">Your racer name</label>
        <input id="boardName" class="codein" type="text" maxlength="20" placeholder="${esc(S().anonName)}" value="${esc(S().racerName)}" spellcheck="false" style="width:200px;text-transform:none;letter-spacing:.02em">
        <button class="btn gold" type="submit">Save name</button></form>
      <div class="tabs boardtabs" role="tablist">${BOARD_TABS.map(t => `<button class="tab ${t.id === boardTab ? 'on' : ''}" data-btab="${t.id}" role="tab">${t.name}</button>`).join('')}</div>
      ${tab.id === 'laps' ? `<div class="tabs boardtabs">${TRL.TRACKS.filter(TRL.trackVisible).map(t => `<button class="tab ${t.id === boardTrack ? 'on' : ''}" data-btrack="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : ''}
      <div id="boardList" class="boardlist"><p class="note">Loading records…</p></div>
      <div class="btnrow"><button class="btn" id="boardClose">Close</button></div>`;
    $('mBoard').hidden = false;
    Board.submit();
    $('boardClose').onclick = () => { $('mBoard').hidden = true; };
    $('boardBox').querySelectorAll('[data-btab]').forEach(b => b.onclick = () => { boardTab = b.dataset.btab; openBoard(); });
    $('boardBox').querySelectorAll('[data-btrack]').forEach(b => b.onclick = () => { boardTrack = b.dataset.btrack; openBoard(); });
    $('boardBox').querySelector('.nameForm').onsubmit = ev => {
      ev.preventDefault();
      const v = $('boardName').value.trim().replace(/\s+/g, ' ');
      if (v && !/^[A-Za-z0-9 _.\-]{2,20}$/.test(v)) { toast('Use 2-20 letters, numbers, spaces, dots, dashes or underscores'); return; }
      S().racerName = v; TRL.save(); Board.submit();
      toast(v ? `Racer name set to ${v}` : `Racer name cleared. You show as ${S().anonName}`);
      Board.queue.then(openBoard);
    };
    const list = $('boardList');
    const rowHTML = (rank, name, val, isMe) => `<div class="brow ${isMe ? 'me' : ''}"><span class="brank num">${rank}</span><span class="bname">${esc(name)}${isMe ? ' <i>(you)</i>' : ''}</span><b class="num">${val}</b></div>`;
    const botRows = bots().filter(r => typeof r[field] === 'number').map(r => ({ id: r.id, name: r.name, val: r[field] }));
    const show = rows => {
      const all = rows.concat(botRows).sort((x, y) => tab.dir === 'desc' ? y.val - x.val : x.val - y.val);
      const myIdx = all.findIndex(r => r.id === 'me' || r.id === Board.myId);
      $('boardList').innerHTML = all.slice(0, BOARD_SIZE).map((r, i) => rowHTML(i + 1, r.name, tab.fmt(r.val), i === myIdx)).join('') +
        (myIdx >= BOARD_SIZE ? `<p class="note">Your rank:</p>` + rowHTML(myIdx + 1, all[myIdx].name, tab.fmt(all[myIdx].val), true) : '') +
        (myIdx < 0 ? `<p class="note">${myVal ? `Your best (${tab.fmt(myVal)}) is not on the board yet.` : 'No record from you here yet. Go race!'}</p>` : '');
    };
    const mine = myVal > 0 ? [{ id: 'me', name: TRL.racerName(), val: myVal }] : [];
    if (!Board.db) {
      show(mine);
      $('boardList').insertAdjacentHTML('beforeend', '<p class="note">Sign in to Claude and open the published game to post to the global leaderboard.</p>');
      return;
    }
    try {
      let q = Board.db.collection('leaderboard');
      if (tab.id === 'laps') q = q.where(field, '>', 0);
      const snap = await q.orderBy(field, tab.dir).limit(50).get();
      if (!$('boardList')) return;
      const rows = []; snap.docs.forEach(d => { const v = d.data() || {}; if (typeof v[field] === 'number' && v[field] > 0) rows.push({ id: d.id, name: String(v.name || 'Anonymous').slice(0, 20), val: v[field] }); });
      // Show my latest numbers even if my saved row is a little behind
      const me = rows.find(r => r.id === Board.myId);
      if (me && myVal) me.val = tab.dir === 'desc' ? Math.max(me.val, myVal) : Math.min(me.val, myVal);
      else if (!me && mine.length) rows.push({ id: Board.myId, name: mine[0].name, val: myVal });
      show(rows);
      if (Board.readOnly) $('boardList').insertAdjacentHTML('beforeend', '<p class="note warn">You can see the leaderboard, but your scores can\'t be posted with view-only access. Ask the game\'s owner for Contributor access.</p>');
    } catch (e) {
      show(mine);
      $('boardList').insertAdjacentHTML('beforeend', '<p class="note warn">Could not reach the global leaderboard right now. Showing what is available.</p>');
    }
  }

  // Key labels for the current hotkeys, e.g. kb('nitro') -> '<kbd>Space</kbd>'
  function kb(action) {
    const k = TRL.keys(), v = k[action];
    return `<kbd>${TRL.keyName(Array.isArray(v) ? v[0] : v)}</kbd>`;
  }
  const moveKeys = () => { const k = TRL.keys(); return [k.up, k.left, k.down, k.right].map(TRL.keyName).join(' '); };

  /* Daily tasks */
  const Daily = {
    // Make sure there is a task set; start a new one once the cooldown is over
    ensure() {
      const s = S(), now = Date.now();
      if (s.daily && s.daily.resetAt && now >= s.daily.resetAt) s.daily = null;
      if (!s.daily) {
        s.daily = { tasks: TRL.DAILY.groups.map(g => Object.assign({ p: 0, done: false }, g[Math.floor(Math.random() * g.length)])), resetAt: 0, claimed: false };
        TRL.save();
      }
      return s.daily;
    },
    // Add progress of one kind; returns tasks that just finished
    add(kind, amount, absolute) {
      const d = Daily.ensure(), done = [];
      if (d.claimed) return done;
      for (const t of d.tasks) {
        if (t.done || t.kind !== kind) continue;
        t.p = absolute ? Math.max(t.p, amount) : t.p + amount;
        if (t.p >= t.n) { t.p = t.n; t.done = true; done.push(t); }
      }
      if (done.length) {
        S().tickets += done.length; // 1 level-up ticket per finished task
        done.forEach(t => toast(`Daily task complete: ${t.text} · +1 level-up ticket`));
        if (d.tasks.every(t => t.done)) Daily.claim();
      }
      TRL.save(); renderDailyBtn();
      return done;
    },
    claim() {
      const d = S().daily, R = TRL.DAILY.reward;
      d.claimed = true; d.resetAt = Date.now() + TRL.DAILY.resetMs;
      S().level += R.levels;
      const ups = addRewards(R.cash, R.xp);
      TRL.Audio.reward();
      toast(`All daily tasks done! +${TRL.fmtCashFull(R.cash)}, +${R.levels} level, +${R.xp.toLocaleString('en-US')} XP`);
      Daily.lastUps = ups;
      if (screen === 'menu') renderMenu();
    },
    fmtProgress(t) {
      if (t.kind === 'raceCash') return `${TRL.fmtCash(t.p)} / ${TRL.fmtCash(t.n)}`;
      if (t.kind === 'topSpeed') return `${TRL.fmtSpeed(t.p)} / ${TRL.fmtSpeed(t.n)} ${TRL.speedUnit().toLowerCase()}`;
      if (t.kind === 'xp') return `${t.p.toLocaleString('en-US')} / ${t.n.toLocaleString('en-US')} XP`;
      return `${t.p} / ${t.n}`;
    },
  };
  function renderDailyBtn() {
    const d = Daily.ensure(), b = $('btnDaily'); if (!b) return;
    const n = d.tasks.filter(t => t.done).length;
    b.querySelector('b').textContent = d.claimed ? fmtLeft(d.resetAt - Date.now()) : `${n}/3`;
    b.classList.toggle('done', !!d.claimed);
  }
  const fmtLeft = ms => { const sec = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
  function openDaily() {
    const d = Daily.ensure(), R = TRL.DAILY.reward;
    $('codesBox').innerHTML = `<div class="eyebrow">Daily tasks</div><h3 class="display">${d.claimed ? 'All done!' : 'Today\'s tasks'}</h3>
      <div class="codelist">${d.tasks.map((t, i) => `<div class="coderow task ${t.done ? 'tdone' : ''}"><div><span class="tnum">Task ${i + 1}</span><b>${esc(taskText(t))}</b>
        <div class="tbar"><i style="width:${Math.min(100, t.p / t.n * 100)}%"></i></div><span>${Daily.fmtProgress(t)}</span></div>${t.done ? '<i>✓ Done</i>' : ''}</div>`).join('')}</div>
      <div class="rewards"><div><span>Each task you finish</span><b>+1 level-up ticket</b></div><div><span>Reward for finishing all 3</span><b>${TRL.fmtCashFull(R.cash)} · +${R.levels} level · +${R.xp.toLocaleString('en-US')} XP</b></div>
      ${d.claimed ? `<div class="tot"><span>New tasks in</span><b id="dailyLeft">${fmtLeft(d.resetAt - Date.now())}</b></div>` : ''}</div>
      <p class="note">"Races" can be one race or several added together.</p>
      <div class="btnrow"><button class="btn" id="codesClose">Close</button></div>`;
    $('mCodes').hidden = false;
    $('codesClose').onclick = () => { $('mCodes').hidden = true; };
  }
  setInterval(() => {
    if (Race.active()) return;
    const before = S().daily;
    const d = Daily.ensure();
    renderDailyBtn();
    if (!$('mCodes').hidden && $('dailyLeft')) { if (before !== d) openDaily(); else $('dailyLeft').textContent = fmtLeft(d.resetAt - Date.now()); }
  }, 1000);

  /* Codes */
  // Applies a code to the save. Returns { ok, msg }.
  /* LEGEND7: put me 5 ahead of the current #1 on every board (5 more wins, levels, cash, kph; laps 5 s faster) */
  async function legendBoost() {
    const s = S(), r = s.records, tops = {};
    const fields = BOARD_TABS.filter(t => t.field).map(t => [t.field, 'desc']).concat(TRL.TRACKS.map(t => ['lap_' + t.id, 'asc']));
    const better = (f, dir, v) => { if (typeof v !== 'number' || !(v > 0)) return; if (tops[f] === undefined || (dir === 'desc' ? v > tops[f] : v < tops[f])) tops[f] = v; };
    bots().forEach(b => fields.forEach(([f, dir]) => better(f, dir, b[f])));
    if (Board.db) await Promise.all(fields.map(async ([f, dir]) => {
      try {
        let q = Board.db.collection('leaderboard'); if (dir === 'asc') q = q.where(f, '>', 0);
        const snap = await q.orderBy(f, dir).limit(3).get();
        snap.docs.forEach(d => { if (d.id !== Board.myId) better(f, dir, (d.data() || {})[f]); });
      } catch (e) { /* keep what we have */ }
    }));
    if (tops.wins !== undefined) s.wins = Math.max(s.wins, tops.wins + 5);
    if (tops.level !== undefined) s.level = Math.min(TRL.MAX_LEVEL, Math.max(s.level, tops.level + 5));
    if (tops.cash !== undefined) s.cash = Math.max(s.cash, tops.cash + 5);
    if (tops.topKph !== undefined) r.topKph = Math.max(r.topKph || 0, tops.topKph + 5);
    for (const t of TRL.TRACKS) { const v = tops['lap_' + t.id]; if (v !== undefined) r.laps[t.id] = Math.min(r.laps[t.id] || Infinity, Math.max(1, Math.round((v - 5) * 100) / 100)); }
    TRL.save(); Board.submit();
    document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
    if (screen === 'menu') renderMenu();
  }

  // Daily task text in the chosen speed units
  const taskText = t => t.kind === 'topSpeed' ? `Drive ${TRL.fmtSpeed(t.n)} ${TRL.speedUnit().toLowerCase()} in a race` : t.text;

  function redeemCode(raw) {
    const s = S(), code = String(raw || '').trim().toUpperCase();
    if (!code) return { ok: false, msg: 'Type a code first.' };
    const c = TRL.codeByName(code);
    if (!c) return { ok: false, msg: `"${code}" is not a valid code. Check the spelling and try again.` };
    if (c.expires && Date.now() > c.expires) return { ok: false, msg: `${code} has expired.` };
    if (c.kind === 'multi') {
      if (s.multiCodes) return { ok: false, msg: 'MULTIPLE is already on. Codes can be used as many times as you like.' };
      s.multiCodes = true;
    } else if (c.kind === 'cash2') {
      if (s.cash2) return { ok: false, msg: 'CASH2 is already on. You earn 2x cash from every race.' };
      s.cash2 = true;
    } else {
      if (s.codes.includes(code) && (!s.multiCodes || c.onceOnly)) return { ok: false, msg: `You already redeemed ${code} on this save.` };
      if (c.kind === 'discount') {
        if (s.discount) return { ok: false, msg: 'You already have 50% off waiting for your next car.' };
        s.discount = true;
      } else if (c.kind === 'levels') s.level = Math.min(TRL.MAX_LEVEL, s.level + c.amount);
      else if (c.kind === 'snowflakes') s.snowflakes += c.amount;
      else if (c.kind === 'car') {
        if (s.owned.includes(c.carId)) return { ok: false, msg: `You already own the ${TRL.carById(c.carId).name}.` };
        s.owned.push(c.carId); s.custom[c.carId] = TRL.defaultCustom();
      }
      else if (c.kind === 'legend') { s.cash += c.amount; s.level = Math.min(TRL.MAX_LEVEL, s.level + c.levels); legendBoost(); }
      else { s.cash += c.amount; if (c.wins) s.wins += c.wins; }
    }
    if (!s.codes.includes(code)) s.codes.push(code);
    TRL.save();
    TRL.Audio.buy();
    document.querySelectorAll('[data-cash]').forEach(el => { el.textContent = TRL.fmtCashFull(s.cash); });
    if (screen === 'menu') renderMenu();
    if (screen === 'dealer') renderDealer();
    const msgs = {
      cash: `Code ${code} redeemed: +${TRL.fmtCashFull(c.amount)} added to your cash${c.wins ? ` and +${c.wins} wins` : ''}.`,
      levels: `Code ${code} redeemed: +${c.amount} levels! You are now Level ${s.level}.`,
      snowflakes: `Code ${code} redeemed: +❄ ${(c.amount || 0).toLocaleString('en-US')} snowflakes! Spend them in the Christmas menu.`,
      car: `Code ${code} redeemed: the ${c.carId ? TRL.carById(c.carId).name : ''} is in your garage! Select it in the Garage to drive it.`,
      legend: `Code ${code} redeemed: +${TRL.fmtCashFull(c.amount)} and +${c.levels} levels. You are now #1 on every leaderboard!`,
      multi: 'MULTIPLE activated: every code can now be redeemed again and again.',
      cash2: 'CASH2 activated: every race now pays 2x cash.',
      discount: 'DISCOUNT activated: your next car purchase is 50% off.',
    };
    Board.submit(); // keep the leaderboard in step with code rewards
    toast(c.kind === 'cash' ? `+${TRL.fmtCashFull(c.amount)}${c.wins ? ` and +${c.wins} wins` : ''} from code ${code}` : c.kind === 'levels' ? `+${c.amount} levels · now Level ${s.level}` : msgs[c.kind].split(':')[0]);
    return { ok: true, msg: msgs[c.kind] };
  }
  function codeStatus(c) {
    const s = S();
    if (c.kind === 'multi') return s.multiCodes ? 'On' : '';
    if (c.kind === 'cash2') return s.cash2 ? 'On' : '';
    if (c.kind === 'discount' && s.discount) return 'Ready to use';
    return s.codes.includes(c.code) ? (s.multiCodes ? 'Used · can reuse' : 'Used') : '';
  }

  function openCodes() {
    $('codesBox').innerHTML = `<div class="eyebrow">Bonus cash</div><h3 class="display">Redeem a code</h3>
      <p>Type a code and press Redeem. ${S().multiCodes ? 'MULTIPLE is on, so codes work as many times as you like.' : 'Each code works once per save.'}</p>
      <form id="codeForm" autocomplete="off" class="btnrow">
        <input id="codeInput" class="codein" type="text" maxlength="20" placeholder="Enter code" aria-label="Code" spellcheck="false" autocapitalize="characters">
        <button class="btn gold" type="submit">Redeem</button>
      </form>
      <div class="note" id="codeMsg" role="status"></div>
      <div class="btnrow"><button class="btn" id="codesClose">Close</button></div>`;
    $('mCodes').hidden = false;
    setTimeout(() => $('codeInput').focus(), 50);
    $('codesClose').onclick = () => { $('mCodes').hidden = true; };
    $('codeForm').onsubmit = ev => {
      ev.preventDefault();
      const r = redeemCode($('codeInput').value), msg = $('codeMsg');
      msg.className = r.ok ? 'note' : 'note warn';
      msg.style.color = r.ok ? 'var(--good)' : '';
      msg.textContent = r.msg;
      if (r.ok) $('codeInput').value = '';
    };
  }

  // Secret list of every code, opened by double-clicking the TAUNDIE title
  function openCodeList(note) {
    $('codesBox').innerHTML = `<div class="eyebrow">Secret menu</div><h3 class="display">All codes</h3>
      <p>Tap Redeem next to a code to use it.</p>
      <div class="codelist">${TRL.CODES.filter(c => !c.hidden).map(c => {
        const st = codeStatus(c);
        return `<div class="coderow"><div><b class="num">${c.code}</b><span>${esc(c.desc)}</span></div>
          ${st ? `<i>${st}</i>` : ''}<button class="btn gold" data-code="${c.code}">Redeem</button></div>`;
      }).join('')}</div>
      <div class="note" id="codeMsg" role="status">${note || ''}</div>
      <div class="btnrow"><button class="btn" id="codesClose">Close</button></div>`;
    $('mCodes').hidden = false;
    $('codesClose').onclick = () => { $('mCodes').hidden = true; };
    $('codesBox').querySelectorAll('[data-code]').forEach(b => b.onclick = () => {
      const r = redeemCode(b.dataset.code);
      openCodeList(`<span style="color:${r.ok ? 'var(--good)' : '#ffb36b'}">${esc(r.msg)}</span>`);
    });
  }

  function confirmBox(title, text, okLabel, onOk) {
    $('confirmBox').innerHTML = `<h3 class="display">${title}</h3><p>${text}</p><div class="btnrow"><button class="btn gold" id="cfOk">${okLabel}</button><button class="btn" id="cfNo">Cancel</button></div>`;
    $('mConfirm').hidden = false;
    $('cfOk').onclick = () => { $('mConfirm').hidden = true; onOk(); };
    $('cfNo').onclick = () => { $('mConfirm').hidden = true; };
  }

  /* ---------- Tutorial ---------- */
  function showTutorial(step) {
    const steps = [
      () => `<div class="tut-art"><img src="assets/cover.webp" alt=""></div>
        <div class="eyebrow">Welcome, driver</div><h3 class="display">Taundie Racing Legends</h3>
        <p>Race rivals, earn cash and XP, buy faster Taundie cars and make them yours. You start with <b>$25,000</b> and the free <b>Taundie Lumion</b>.</p>`,
      () => `<div class="eyebrow">Step 1 · Controls</div><h3 class="display">How to drive</h3>
        <div class="keys">
          <span>${kb('up')} <kbd>↑</kbd></span><span>Accelerate</span>
          <span>${kb('down')} <kbd>↓</kbd></span><span>Brake, then reverse</span>
          <span>${kb('left')} ${kb('right')} <kbd>← →</kbd></span><span>Steer</span>
          <span>${kb('nitro')}</span><span>Nitro boost (hold)</span>
          <span>${kb('drift')}</span><span>Handbrake drift</span>
          <span>${kb('reset')}</span><span>Reset car onto the road</span>
          <span>${kb('flyUp')} ${kb('flyDown')}</span><span>Fly up / down (flying cars only)</span>
          <span><kbd>V</kbd> · <kbd>Esc</kbd></span><span>Change camera · Pause</span>
          <span><kbd>C</kbd></span><span>Roof up / down (convertibles)</span>
        </div>
        <div class="eyebrow">On phone or tablet</div>
        <div class="mob-demo"><div><span>◀</span><span>▶</span></div><div><span class="g" style="border-radius:8px;height:64px;width:40px">GAS</span><span style="border-radius:8px;width:62px;height:40px;border-color:#ff4b3a">BRAKE</span><span class="n">⚡</span></div></div>`,
      () => `<div class="eyebrow">Step 2 · Nitro</div><h3 class="display">Fill the nitro meter</h3>
        <p>Hold ${kb('nitro')} or tap <b>NITRO</b> to boost past your top speed. Earn nitro by:</p>
        <div class="boostlist"><div><b>Driving fast</b>Stay near top speed</div><div><b>Drifting</b>Brake while turning hard, or hold Shift</div>
        <div><b>Near misses</b>Pass cars and traffic closely</div><div><b>Clean turns</b>Take a corner fast without touching a wall</div></div>
        <p class="note">Drifts, near misses and clean turns also add style bonus cash at the finish.</p>`,
      () => `<div class="eyebrow">Step 3 · First race</div><h3 class="display">Neon Rookie Run</h3>
        <p>A sprint through Neon City at night. Drive through the glowing checkpoints and cross the finish line first. Finish in the top 4 to earn cash and XP.</p>
        <div class="rewards"><div><span>1st place</span><b>$40,000–$60,000 + 500 XP</b></div><div><span>2nd place</span><b>$30,000–$45,000 + 350 XP</b></div><div><span>3rd place</span><b>$20,000–$30,000 + 250 XP</b></div></div>
        <p class="note">Every race lasts about a minute, never more than 1:30.</p>`,
    ];
    const last = step === steps.length - 1;
    $('tutBox').innerHTML = steps[step]() + `<div class="tut-dots">${steps.map((_, k) => `<i class="${k === step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="btnrow" style="justify-content:space-between">
        <button class="btn" id="tutSkip">${last ? 'Explore menu' : 'Skip'}</button>
        <button class="btn gold" id="tutNext">${last ? 'Start first race' : 'Next'}</button></div>`;
    $('mTutorial').hidden = false;
    const done = () => {
      const st = S(); st.tutorialDone = true;
      // Christmas mini prize for finishing the tutorial (reaching the last page), once every 25 minutes
      if (last && TRL.xmasOn()) {
        const X = TRL.XMAS, wait = X.tutorialCooldownMin * 60000 - (Date.now() - (st.tutFlakeAt || 0));
        if (wait <= 0) { st.snowflakes += X.tutorialFlakes; st.tutFlakeAt = Date.now(); toast(`Tutorial complete: +\u2744 ${X.tutorialFlakes} snowflakes!`); renderMenu(); }
        else toast(`Tutorial complete. Snowflakes for the tutorial are on cooldown for ${Math.ceil(wait / 60000)} more minute${Math.ceil(wait / 60000) === 1 ? '' : 's'}.`);
      }
      TRL.save(); $('mTutorial').hidden = true;
    };
    $('tutSkip').onclick = done;
    $('tutNext').onclick = () => { if (last) { done(); startEvent(TRL.EVENTS[0]); } else showTutorial(step + 1); };
  }

  /* ---------- Race flow ---------- */
  function startEvent(e) {
    TRL.Audio.init();
    launch({ event: e, trackId: e.track, laps: e.laps, type: e.type }, res => showResults(e, res));
  }

  let lastLaunch = null;
  function launch(o, cb) {
    lastLaunch = { o, cb };
    $('loading').style.opacity = 1; $('loading').hidden = false;
    $('loadMsg').textContent = 'Loading ' + TRL.trackById(o.trackId).name;
    for (const k in screens) $(screens[k]).hidden = true;
    setTimeout(() => {
      try {
        Race.start(Object.assign({}, o, { renderer, camera: raceCam, quality: quality(), onFinish: cb }));
      } catch (err) {
        console.error(err);
        $('loadMsg').textContent = 'Something went wrong loading the track. Reload to try again.';
        return;
      }
      document.body.classList.add('racing');
      document.body.classList.toggle('touch', isTouch());
      $('touch').hidden = !isTouch();
      $('loading').style.opacity = 0;
      setTimeout(() => { $('loading').hidden = true; }, 400);
      TRL.Input.clearPressed();
    }, 60);
  }

  function exitRace(toScreen = 'menu') {
    Race.end();
    document.body.classList.remove('racing');
    ['mPause', 'mResults'].forEach(m => { $(m).hidden = true; });
    go(toScreen, false);
  }

  function addRewards(cash, xp) {
    const s = S(); s.cash += cash; s.xp += xp;
    const ups = [];
    while (s.xp >= TRL.xpForLevel(s.level) && s.level < TRL.MAX_LEVEL) {
      s.xp -= TRL.xpForLevel(s.level); s.level++;
      const bonus = s.level * 10000; s.cash += bonus;
      const L = s.level, un = [];
      ups.push({ level: L, bonus, un });
    }
    TRL.save();
    return ups;
  }
  const ord = n => { const sfx = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (sfx[(v - 20) % 10] || sfx[v] || sfx[0]); };

  function levelUpHTML(ups) {
    return ups.map(u => `<div class="levelup"><b>Level ${u.level}!</b><span>+${TRL.fmtCashFull(u.bonus)} level bonus${u.un.length ? ' · Unlocked: ' + esc(u.un.join(', ')) : ''}</span></div>`).join('');
  }

  function showResults(e, res) {
    const s = S(), pos = res.playerPos, k = Math.min(7, pos - 1);
    const prize = rollPrize(e, pos);
    const styleCash = styleCashFor(e, res.style);
    const firstWin = pos === 1 && s.results[e.id] !== 1 ? Math.round(prize * 0.5) : 0;
    const xp = xpFor(e, pos, e.type === 'gp');
    s.races++; if (pos === 1) s.wins++;
    s.carRaces[s.active] = (s.carRaces[s.active] || 0) + 1; // "most driven" in the car grids
    if (!s.results[e.id] || pos < s.results[e.id]) s.results[e.id] = pos;
    // Christmas: snowflakes by finishing place
    const flakes = !TRL.xmasOn() ? 0 : (e.snowflakes ? TRL.XMAS.flakes : TRL.XMAS.raceFlakes)[Math.min(7, pos - 1)];
    if (flakes) s.snowflakes += flakes;
    // Limited event reward car: finishing the race (any place) wins it
    const rewardCar = e.reward && !res.timeUp && !s.owned.includes(e.reward) ? TRL.carById(e.reward) : null;
    if (rewardCar) { s.owned.push(rewardCar.id); s.custom[rewardCar.id] = TRL.defaultCustom(); }
    const cash2 = S().cash2 ? prize + styleCash + firstWin : 0;
    const ups = addRewards(prize + styleCash + firstWin + cash2, xp);
    TRL.Audio.reward();
    // Daily task progress from this race
    // Personal records for the leaderboard
    const rec = S().records;
    rec.topKph = Math.max(rec.topKph || 0, res.topKph || 0);
    if (!res.timeUp && res.bestLap > 0 && (!rec.laps[e.track] || res.bestLap < rec.laps[e.track])) rec.laps[e.track] = res.bestLap;
    TRL.save();
    const dailyDone = [];
    if (pos === 1) dailyDone.push(...Daily.add('wins', 1));
    if (pos <= 3) dailyDone.push(...Daily.add('top3', 1));
    dailyDone.push(...Daily.add('xp', xp), ...Daily.add('raceCash', prize + styleCash + firstWin + cash2), ...Daily.add('passes', res.passes || 0), ...Daily.add('topSpeed', res.topKph || 0, true));
    const dailyUps = Daily.lastUps || []; Daily.lastUps = null;
    const isTT = e.type === 'time';
    const table = isTT
      ? `<table>${['Gold', 'Silver', 'Bronze'].map((m, i) => `<tr class="${res.medal === i ? 'me' : ''}"><td class="n">${i + 1}</td><td>${m} target</td><td class="t">${TRL.fmtTime(res.targets[i])}</td></tr>`).join('')}
         <tr class="me"><td class="n">★</td><td>Your time</td><td class="t">${res.timeUp ? 'Time up' : TRL.fmtTime(res.playerTime)}</td></tr></table>`
      : `<table>${res.order.map((r, i) => `<tr class="${r.isPlayer ? 'me' : ''}"><td class="n">${i + 1}</td><td>${esc(r.name)}<div class="car">${esc(r.car)}</div></td><td class="t">${r.isPlayer && res.timeUp ? 'Time up' : i === 0 ? TRL.fmtTime(r.time) : '+' + (r.time - res.order[0].time).toFixed(2)}</td></tr>`).join('')}</table>`;
    const title = isTT ? (res.medal >= 0 ? ['Gold medal', 'Silver medal', 'Bronze medal'][res.medal] : 'No medal') : (pos === 1 ? 'Victory!' : ord(pos) + ' place');
    $('resBox').innerHTML = `<div class="res-head"><div class="res-pos">${isTT ? (res.medal >= 0 ? '★' : '–') : pos + '<sup>' + ord(pos).slice(-2) + '</sup>'}</div>
      <div><div class="eyebrow">${esc(e.name)}</div><h3 class="display">${title}</h3><div class="note">${res.timeUp ? "Time ran out before you crossed the line" : `Time ${TRL.fmtTime(res.playerTime)} · Best lap ${TRL.fmtTime(res.bestLap)}`}</div></div></div>
      ${flakes ? `<div class="levelup xmasreward"><b>❄ +${flakes} snowflakes</b><span>You now have ❄ ${fmtFlakes(s.snowflakes)}. Spend them in the Christmas menu on the home screen.</span></div>` : ''}
      ${rewardCar ? `<div class="levelup limitedreward"><b>🎃 You won the ${esc(rewardCar.name)}!</b><span>It is in your garage now. Pick it in the Garage to drive it.</span></div>` : ''}
      ${table}
      <div class="rewards">
        <div><span>${isTT ? 'Medal prize' : ord(pos) + ' place prize'}</span><b>${TRL.fmtCashFull(prize)}</b></div>
        <div><span>Style bonus · ${res.drift} drift, ${res.nearMiss} near miss${res.nearMiss === 1 ? '' : 'es'}, ${res.cleanTurns} clean turn${res.cleanTurns === 1 ? '' : 's'}</span><b>${TRL.fmtCashFull(styleCash)}</b></div>
        ${firstWin ? `<div><span>First win bonus</span><b>${TRL.fmtCashFull(firstWin)}</b></div>` : ''}
        ${cash2 ? `<div><span>CASH2 code · 2x cash</span><b>${TRL.fmtCashFull(cash2)}</b></div>` : ''}
        <div class="tot"><span>Total</span><b>+${TRL.fmtCashFull(prize + styleCash + firstWin + cash2)} · +${xp} XP</b></div>
      </div>
      ${dailyDone.length ? `<div class="levelup" style="border-color:var(--good)"><b style="color:var(--good)">Daily task${dailyDone.length > 1 ? 's' : ''} done</b><span>${dailyDone.map(t => esc(taskText(t))).join(' · ')} · +${dailyDone.length} level-up ticket${dailyDone.length > 1 ? 's' : ''}${S().daily.claimed ? ` · All 3 complete: +${TRL.fmtCashFull(TRL.DAILY.reward.cash)}, +1 level, +3,000 XP` : ''}</span></div>` : ''}
      ${levelUpHTML(ups.concat(dailyUps))}
      <div class="btnrow"><button class="btn gold" id="resCont">Continue</button><button class="btn" id="resAgain">Race again</button></div>`;
    $('mResults').hidden = false;
    $('resCont').onclick = () => exitRace('races');
    $('resAgain').onclick = () => { exitRace('races'); startEvent(e); };
    Board.submit();
  }

  /* ---------- Pause ---------- */
  function pause(on) {
    if (!Race.active() || Race.state.done) return;
    Race.setPaused(on);
    $('mPause').hidden = !on;
    if (!on) return;
    const st = S().settings;
    $('pauseBox').innerHTML = `<div class="eyebrow">${esc(Race.state.event.name)}</div><h3 class="display">Paused</h3>
      <div class="keys"><span><kbd>${moveKeys()}</kbd></span><span>Drive</span><span>${kb('nitro')}</span><span>Nitro</span><span>${kb('drift')}</span><span>Drift</span><span>${kb('reset')}</span><span>Reset car</span><span><kbd>V</kbd></span><span>Camera</span>${Race.state.p.model.userData.conv ? '<span><kbd>C</kbd></span><span>Roof up / down</span>' : ''}${Race.state.p.canFly ? `<span>${kb('flyUp')} ${kb('flyDown')}</span><span>Fly up / down</span>` : ''}${Race.state.canHeli ? '<span><kbd>F</kbd></span><span>Take off in the helicopter</span>' : ''}${Race.state.p.def.id === 'wheel' ? '<span><kbd>C</kbd></span><span>Explosion</span><span><kbd>X</kbd></span><span>Ghost mode on / off</span><span><kbd>Z</kbd></span><span>Chicken nuggies</span>' : ''}</div>
      <div class="setrow"><label for="pVol">Volume</label><input type="range" id="pVol" min="0" max="1" step="0.05" value="${st.sound}"></div>
      <div class="btnrow"><button class="btn gold" id="pRes">Resume</button><button class="btn" id="pRestart">Restart</button><button class="btn" id="pCam">Camera: ${st.camera}</button><button class="btn" id="pQuit">Quit race</button></div>`;
    $('pVol').oninput = e => { st.sound = +e.target.value; TRL.Audio.setVolume(st.sound); TRL.save(); };
    $('pRes').onclick = () => pause(false);
    $('pRestart').onclick = () => { $('mPause').hidden = true; Race.end(); const l = lastLaunch; launch(l.o, l.cb); };
    $('pCam').onclick = () => { Race.cycleCamera(); pause(true); };
    $('pQuit').onclick = () => { exitRace('races'); };
  }

  /* ---------- Touch controls ---------- */
  function setupTouch() {
    const map = new Map();
    const setKey = (k, v) => {
      if (k === 'reset') { if (v) TRL.Input.press('KeyR'); return; }
      if (k === 'heli') { if (v) TRL.Input.press('KeyF'); return; }
      if (k === 'top') { if (v) TRL.Input.press('KeyC'); return; }
      if (k === 'boom' || k === 'ghost' || k === 'nug') { if (v) TRL.Input.press({ boom: 'KeyC', ghost: 'KeyX', nug: 'KeyZ' }[k]); return; }
      TRL.Input.touch[k] = v;
      const el = document.querySelector(`.tbtn[data-k="${k}"]`); if (el) el.classList.toggle('on', v);
    };
    const release = id => { const k = map.get(id); if (k) { map.delete(id); if (![...map.values()].includes(k)) setKey(k, false); } };
    document.querySelectorAll('.tbtn').forEach(b => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); TRL.Audio.init(); map.set(e.pointerId, b.dataset.k); setKey(b.dataset.k, true); });
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
    window.addEventListener('pointermove', e => {
      if (!map.has(e.pointerId)) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const k = el && el.closest && el.closest('.tbtn') ? el.closest('.tbtn').dataset.k : null;
      const cur = map.get(e.pointerId);
      if (k && k !== cur && (k === 'left' || k === 'right') && (cur === 'left' || cur === 'right')) { release(e.pointerId); map.set(e.pointerId, k); setKey(k, true); }
    });
    ['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, e => release(e.pointerId)));
    $('btnPause').addEventListener('click', () => pause(!Race.paused()));
  }

  /* ---------- Wiring ---------- */
  function wire() {
    document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    document.querySelectorAll('[data-back]').forEach(b => b.onclick = back);
    $('btnCodes').onclick = openCodes;
    $('btnStory').onclick = () => { $('mStory').hidden = false; };
    let updTab = 'major';
    const openUpdates = () => {
      const ev = TRL.currentEvent(), info = TRL.EVENT_INFO[ev];
      const list = updTab === 'major'
        ? `<div class="updlist">${TRL.UPDATES.slice(0, 3).map((u, i) => `<div class="upd"><span class="num">${i + 1}</span><div><b>${esc(u.title)}</b><p>${esc(u.text)}</p></div></div>`).join('')}</div>`
        : `<div class="updlist small">${TRL.CHANGES.slice(0, 10).map((c, i) => `<div class="upd"><span class="num">${i + 1}</span><div><p>${esc(c)}</p></div></div>`).join('')}</div>`;
      $('updatesBox').innerHTML = `<div class="eyebrow">What's new</div><h3 class="display">Latest updates</h3>
        <div class="seg updtabs"><button class="${updTab === 'major' ? 'on' : ''}" data-utab="major">Major</button><button class="${updTab === 'specific' ? 'on' : ''}" data-utab="specific">Specific</button></div>
        <p class="note" style="margin:0">${updTab === 'major' ? 'The 3 newest big updates.' : 'The 10 most recent changes, big and small.'}</p>
        ${list}
        <div class="updevent"><span>Current event</span><b>${esc(ev)}</b></div>
        ${info ? `<div class="eventinfo"><b>${esc(info[0])}</b>${info.slice(1).map(t => `<p>${esc(t)}</p>`).join('')}</div>` : ''}
        <div class="btnrow"><button class="btn gold" id="updClose">Close</button></div>`;
      $('mUpdates').hidden = false;
      $('updClose').onclick = () => { $('mUpdates').hidden = true; };
      $('updatesBox').querySelectorAll('[data-utab]').forEach(b => b.onclick = () => { updTab = b.dataset.utab; openUpdates(); });
    };
    $('btnUpdates').onclick = () => { updTab = 'major'; openUpdates(); };
    $('mUpdates').onclick = e => { if (e.target.id === 'mUpdates') $('mUpdates').hidden = true; };
    $('btnXmas').onclick = openXmas;
    $('gGridBtn').onclick = () => openGrid('garage');
    $('dGridBtn').onclick = () => openGrid('dealer');
    $('storyClose').onclick = () => { $('mStory').hidden = true; };
    $('mStory').onclick = e => { if (e.target.id === 'mStory') $('mStory').hidden = true; };
    $('btnDaily').onclick = openDaily;
    $('btnBoard').onclick = openBoard;
    // Double-click (or double-tap) the TAUNDIE title to see every code
    let lastTap = 0;
    $('brandTitle').addEventListener('click', () => {
      const now = performance.now();
      if (now - lastTap < 600) { lastTap = 0; openCodeList(); } else lastTap = now;
    });
    $('btnPlay').onclick = () => { const e = recommended(); if (e) openEvent(e); };
    document.addEventListener('pointerdown', () => TRL.Audio.init(), { once: false });
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button') && !Race.active()) TRL.Audio.click(); });
    window.addEventListener('keydown', e => {
      TRL.Audio.init();
      if (e.target && e.target.tagName === 'INPUT' && e.code !== 'Escape') return;
      const resetKey = TRL.keys().reset;
      if (e.code === 'Escape' || (e.code === 'KeyP' && resetKey !== 'KeyP')) {
        if (Race.active()) { if ($('mResults').hidden) pause(!Race.paused()); return; }
        if (!$('mEvent').hidden) { $('mEvent').hidden = true; return; }
        if (!$('mConfirm').hidden) { $('mConfirm').hidden = true; return; }
        if (!$('mCodes').hidden) { $('mCodes').hidden = true; return; }
        if (!$('mBoard').hidden) { $('mBoard').hidden = true; return; }
        if (!$('mTutorial').hidden) return;
        if (screen !== 'menu') back();
      }
      if (e.code === 'KeyM' && resetKey !== 'KeyM') { const st = S().settings; st.sound = st.sound > 0 ? 0 : 0.8; TRL.Audio.setVolume(st.sound); TRL.save(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && Race.active() && !Race.paused()) pause(true); });
    setupTouch();
  }

  /* ---------- Main loop ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    try {
      if (Race.active()) { Race.update(dt); Race.render(); }
      else renderShowcase(dt);
    } catch (err) { console.error(err); }
    requestAnimationFrame(frame);
  }

  function boot() {
    try {
      initGL();
      buildShowcase();
    } catch (err) {
      console.error(err);
      $('loading').classList.add('err');
      $('loadMsg').textContent = 'WebGL is not available on this device or browser.';
      return;
    }
    TRL.applyTheme();
    wire();
    // Halloween news in the top ticker while the event runs
    const tick = TRL.xmasOn() ? ['🎄 Christmas event · race Christmastown for snowflakes', `Limited until ${TRL.XMAS.endsText}`]
      : TRL.halloweenOn() ? ['🎃 Spooky Town Race · win the Pumpkin Mobile free', `Limited until ${TRL.HALLOWEEN.endsText}`] : null;
    if (tick) document.querySelectorAll('#banner .track').forEach(t => {
      const items = tick;
      // The ticker is two identical halves (for a seamless loop), so add the items to the start of each half
      const half = t.children.length / 2, at = [t.children[half], t.children[0]];
      at.forEach(ref => items.forEach(txt => { const sp = document.createElement('span'); sp.className = 'spooky'; sp.textContent = txt; t.insertBefore(sp, ref); }));
    });
    Board.init();
    go('menu', false);
    requestAnimationFrame(frame);
    setTimeout(() => {
      $('loading').style.opacity = 0;
      setTimeout(() => { $('loading').hidden = true; }, 400);
      if (!S().tutorialDone) showTutorial(0);
    }, 500);
  }
  boot();
})();
