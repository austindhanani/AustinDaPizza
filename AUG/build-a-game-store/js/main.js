// App controller: boot, screens, placement/selection interaction, events and main loop.
(function () {
  'use strict';

  const G = BGS.Game, UI = BGS.UI, W = BGS.World, C = BGS.Cam, A = BGS.Audio;
  const $ = UI.$;
  const App = BGS.App = {};

  let screen = 'home';
  let mode = { type: 'select' };   // 'select' | 'place' {kind,id,rot} | 'move' {uid,kind,id,rot}
  let selected = null;
  let hoverTile = null;
  let builtKey = '';

  function isNarrow() { return window.innerWidth < 900; }
  function storeKey() {
    const s = G.state;
    return [s.level, s.theme, s.signColor, s.storeName].join('|');
  }

  // ---- Boot -------------------------------------------------------------
  function boot() {
    const hadSave = G.load();
    const canvas = $('#scene');
    try {
      W.init(canvas);
    } catch (e) {
      $('#loading p').textContent = 'WebGL is not available in this browser, so the 3D store cannot be displayed.';
      $('.spinner').remove();
      return;
    }
    C.init(W.getCamera(), canvas);
    C.onTap = onTap;
    C.onHover = onHover;
    C.onLongPress = onLongPress;
    applySettings();
    BGS.Models.renderThumbnails();
    BGS.Paintings.init().then(function () { start(hadSave); });
  }

  function start(hadSave) {
    UI.hydrateIcons(document);
    rebuildStore();
    W.syncItems(G.state);
    bindUI();
    UI.bindSettings(function () { applySettings(); G.markDirty(); });
    G.startTicking();
    UI.updateStats();
    goHome(true);

    setInterval(G.saveIfDirty, 5000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) G.save(); });
    window.addEventListener('pagehide', G.save);
    window.addEventListener('beforeunload', G.save);

    const unlockAudio = function () { A.init(); applyAudio(); };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    const loading = $('#loading');
    loading.style.opacity = '0';
    setTimeout(function () { loading.remove(); }, 500);
    if (!hadSave) setTimeout(function () { UI.toast('Welcome, tycoon! You have $500 to start your gaming store.', 'gold'); }, 700);

    let last = performance.now();
    function loop(now) {
      const prevFrame = last;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      C.update(dt);
      // Shoppers keep real-time pace even when the frame rate drops.
      BGS.Customers.update(Math.min(0.15, (now - prevFrame) / 1000));
      W.render(now / 1000, dt);
      UI.frameStats(dt);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function applyAudio() { A.setVolumes(G.state.settings.music, G.state.settings.sfx); }
  function applySettings() {
    const s = G.state.settings;
    W.setQuality(s.quality);
    applyAudio();
    C.settings.sensitivity = s.sensitivity;
    C.settings.invertZoom = s.invertZoom;
    C.settings.swapMouse = s.swapMouse;
  }

  // ---- Store building ---------------------------------------------------
  function rebuildStore() {
    W.buildStore(G.state);
    builtKey = storeKey();
    const size = W.size();
    C.setBounds({ minX: -4, maxX: size.x + 4, minZ: -4, maxZ: size.z + 8 }, Math.max(60, Math.max(size.x, size.z) * 2.6 + 24));
    W.setView({});
    // The rebuild hides the placement grid; keep it while placing or moving.
    if (mode.type !== 'select') W.showGrid(true);
  }

  function storeCamDist() {
    const s = W.size();
    // Portrait screens see less horizontally, so pull the camera back.
    const aspect = window.innerWidth / window.innerHeight;
    return Math.max(14, Math.max(s.x, s.z) * 1.05 + 4) * Math.max(1, 0.95 / aspect);
  }

  function recenter(instant) {
    const s = W.size();
    const v = W.getView();
    if (screen === 'home') C.focus(s.x / 2, s.floors * BGS.FLOOR_H * 0.4, s.z / 2, storeCamDist() * 1.35 + 8, null, 1.12, instant);
    else C.focus(s.x / 2, v.floor * BGS.FLOOR_H, s.z / 2, storeCamDist() * (v.exterior ? 1.3 : 1), 0.55, v.exterior ? 1.1 : 0.88, instant);
  }

  // ---- Screens ----------------------------------------------------------
  function goHome(instant) {
    screen = 'home';
    cancelMode();
    deselect();
    UI.closePanel();
    $('#hud').classList.add('hidden');
    $('#home').classList.remove('hidden');
    W.setView({ mode: 'home', exterior: false });
    W.setViewShift(0.2);
    C.autoRotate = 0.07;
    recenter(instant);
    UI.updateStats();
  }

  function goStore(skipTip) {
    if (screen === 'store') return;
    screen = 'store';
    $('#home').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    W.setView({ mode: 'store', exterior: false });
    W.setViewShift(0);
    $('#btnExterior').classList.remove('active');
    C.autoRotate = 0;
    recenter(false);
    if (!skipTip && !G.state.placed.length) {
      const hasInv = Object.keys(G.state.inv).length > 0;
      UI.toast(hasInv ? 'Open your Inventory and place a product to start earning.' : 'Tip: buy a product in the Shop, then place it here to start earning.', 'gold');
    }
  }

  function toggleExterior() {
    const ext = !W.getView().exterior;
    cancelMode();
    deselect();
    W.setView({ exterior: ext });
    $('#btnExterior').classList.toggle('active', ext);
    recenter(false);
    UI.toast(ext ? 'Exterior view — tap the eye again to go back inside' : 'Interior view', '');
  }

  // ---- Interaction ------------------------------------------------------
  function canInteract() { return screen === 'store' && !W.getView().exterior; }

  function onTap(x, y) {
    if (!canInteract()) return;
    if (mode.type === 'place' || mode.type === 'move') {
      const tile = W.pickTile(x, y);
      if (tile) { hoverTile = tile; refreshGhost(); attemptPlace(tile); }
      return;
    }
    let uid = W.pickItem(x, y);
    if (uid == null) {
      const posterKey = W.pickPoster(x, y);
      if (posterKey) { deselect(); A.play('click'); UI.openPaintings(posterKey); return; }
      const tile = W.pickTile(x, y);
      const occ = tile && G.tileOccupant(W.getView().floor, tile.x, tile.z);
      uid = occ ? occ.u : null;
    }
    if (uid != null) select(uid); else deselect();
  }

  function onHover(x, y) {
    if (!canInteract()) return;
    if (mode.type === 'place' || mode.type === 'move') {
      const tile = W.pickTile(x, y);
      if (!tile && !hoverTile) return;
      if (tile && hoverTile && tile.x === hoverTile.x && tile.z === hoverTile.z) return;
      hoverTile = tile;
      refreshGhost();
    } else {
      document.body.style.cursor = W.pickItem(x, y) != null || W.pickPoster(x, y) ? 'pointer' : '';
    }
  }

  function onLongPress(x, y) {
    if (!canInteract() || mode.type !== 'select') return;
    const uid = W.pickItem(x, y);
    if (uid != null) { select(uid); startMove(uid); }
  }

  // Big items are centred on the tile under the pointer: return their corner tile.
  function anchorFor(tile) {
    if (!tile) return null;
    const fp = BGS.footprint(BGS.itemDef(mode.kind, mode.id), mode.rot);
    return { x: tile.x - Math.floor((fp.w - 1) / 2), z: tile.z - Math.floor((fp.d - 1) / 2) };
  }

  function refreshGhost() {
    if (mode.type === 'select') return;
    const f = W.getView().floor;
    const a = anchorFor(hoverTile);
    const valid = !!a && G.canPlace(mode.kind, mode.id, f, a.x, a.z, mode.rot, mode.type === 'move' ? mode.uid : undefined);
    W.updateGhost(a, mode.rot, valid);
  }

  function attemptPlace(pointerTile) {
    const f = W.getView().floor;
    const tile = anchorFor(pointerTile);
    if (mode.type === 'place') {
      const wasEarning = mode.kind === 'p' && G.placedCount('p', mode.id) > 0;
      const res = G.placeFromInventory(mode.kind, mode.id, f, tile.x, tile.z, mode.rot);
      if (!res.ok) { A.play('error'); UI.toast(res.msg, 'bad'); return; }
      A.play('place');
      if (BGS.itemDef(mode.kind, mode.id).sign) {
        // Type the text for the sign that was just placed.
        const uid = res.item.u;
        cancelMode();
        select(uid, true);
        openSignEditor(uid);
        return;
      }
      if (mode.kind === 'p' && !wasEarning) {
        UI.toast(BGS.productById[mode.id].name + ' is now earning <b class="c-rate">' + BGS.fmt(G.productEps(mode.id) * G.multiplier()) + '/s</b>', 'good');
        UI.bump('#hudRate');
      }
      refreshGhost();
      updateModeBar();
    } else if (mode.type === 'move') {
      const uid = mode.uid;
      const res = G.moveItem(uid, f, tile.x, tile.z, mode.rot);
      if (!res.ok) { A.play('error'); UI.toast(res.msg, 'bad'); return; }
      A.play('place');
      cancelMode();
      select(uid, true);
    }
  }

  function startPlacing(kind, id) {
    if (UI.shopOpen()) UI.closeShop();
    if (screen !== 'store') goStore(true);
    if (W.getView().exterior) { W.setView({ exterior: false }); $('#btnExterior').classList.remove('active'); recenter(false); }
    if (G.invCount(kind, id) <= 0) { UI.toast('Buy it in the Shop first', 'bad'); return; }
    cancelMode();
    deselect();
    UI.closePanel();
    mode = { type: 'place', kind: kind, id: id, rot: 0 };
    W.setGhost(kind, id);
    W.showGrid(true);
    hoverTile = W.pickTile(window.innerWidth / 2, window.innerHeight / 2);
    refreshGhost();
    updateModeBar();
  }

  function startMove(uid) {
    const it = G.findItem(uid);
    if (!it) return;
    cancelMode();
    mode = { type: 'move', uid: uid, kind: it.k, id: it.id, rot: it.r };
    selected = null;
    W.setSelected(null);
    W.setHiddenUid(uid);
    W.setGhost(it.k, it.id);
    W.showGrid(true);
    const fp = BGS.footprint(BGS.itemDef(it.k, it.id), it.r);
    hoverTile = { x: it.x + Math.floor((fp.w - 1) / 2), z: it.z + Math.floor((fp.d - 1) / 2) };
    refreshGhost();
    A.play('pickup');
    updateModeBar();
  }

  function cancelMode() {
    if (mode.type === 'move') W.setHiddenUid(null);
    if (mode.type !== 'select') { W.clearGhost(); W.showGrid(false); }
    mode = { type: 'select' };
    hoverTile = null;
    updateModeBar();
  }

  function rotate() {
    if (mode.type !== 'select') {
      mode.rot = (mode.rot + 1) % 4;
      refreshGhost();
      A.play('click');
    } else if (selected != null) {
      const res = G.rotateItem(selected);
      if (res.ok) A.play('click');
      else { A.play('error'); UI.toast(res.msg, 'bad'); }
    }
  }

  function removeSelected() {
    if (selected == null) return;
    const it = G.findItem(selected);
    if (!it) return;
    G.removeItem(selected);
    A.play('remove');
    const def = BGS.itemDef(it.k, it.id);
    let msg = def.name + ' removed from the store';
    if (it.k === 'p' && G.placedCount('p', it.id) === 0) msg += ' — it stopped earning';
    UI.toast(msg, '');
    deselect();
  }

  function select(uid, silent) {
    selected = uid;
    W.setSelected(uid);
    if (!silent) A.play('click');
    updateModeBar();
  }
  function deselect() {
    selected = null;
    W.setSelected(null);
    updateModeBar();
  }

  function updateModeBar() {
    if (screen !== 'store') { UI.setModeBar(null); return; }
    const narrow = window.innerWidth < 520;
    if (mode.type === 'place') {
      const def = BGS.itemDef(mode.kind, mode.id);
      UI.setModeBar({
        img: UI.thumb(mode.kind, mode.id),
        title: 'Placing ' + UI.esc(def.name),
        sub: (narrow ? 'tap a tile' : 'click a free tile (R rotates)'),
        buttons: [
          { label: 'Rotate', icon: 'rotate', onClick: rotate },
          { label: 'Done', icon: 'check', cls: 'primary', onClick: cancelMode }
        ]
      });
    } else if (mode.type === 'move') {
      const def = BGS.itemDef(mode.kind, mode.id);
      UI.setModeBar({
        img: UI.thumb(mode.kind, mode.id),
        title: 'Moving ' + UI.esc(def.name),
        sub: narrow ? 'Tap a free tile' : 'Click a free tile · R rotates · Esc cancels',
        buttons: [
          { label: 'Rotate', icon: 'rotate', onClick: rotate },
          { label: 'Cancel', icon: 'x', onClick: cancelMode }
        ]
      });
    } else if (selected != null) {
      const it = G.findItem(selected);
      if (!it) { selected = null; W.setSelected(null); UI.setModeBar(null); return; }
      const def = BGS.itemDef(it.k, it.id);
      let sub;
      if (it.k === 'p') {
        sub = '<span class="c-rate">Earning ' + BGS.fmt(G.productEps(it.id)) + '/s</span>' + (G.state.upgrades[it.id] ? ' ★' : '') +
          (G.placedCount('p', it.id) > 1 ? ' · ' + G.placedCount('p', it.id) + ' displayed, earns once' : '');
      } else sub = def.sign ? '“' + UI.esc(it.text) + '”' : 'Decoration · cosmetic';
      const buttons = [
        { label: 'Move', icon: 'move', cls: 'primary', onClick: function () { startMove(selected); } },
        { label: 'Rotate', icon: 'rotate', onClick: rotate },
        { label: 'Remove', icon: 'trash', cls: 'danger', onClick: removeSelected },
        { label: '', icon: 'x', onClick: deselect }
      ];
      if (def.sign) buttons.splice(1, 0, { label: 'Text', icon: 'text', onClick: function () { openSignEditor(selected); } });
      UI.setModeBar({
        img: UI.thumb(it.k, it.id),
        title: UI.esc(def.name),
        sub: sub,
        buttons: buttons
      });
    } else UI.setModeBar(null);
  }

  // ---- Sign editor ------------------------------------------------------
  let signUid = null, signColor = null;
  function drawSignPreview() {
    const tex = BGS.Models.signTexture($('#signText').value || ' ', signColor);
    const c = $('#signPreview');
    c.getContext('2d').drawImage(tex.image, 0, 0, c.width, c.height);
    tex.dispose();
  }
  function openSignEditor(uid) {
    const it = G.findItem(uid);
    if (!it) return;
    signUid = uid;
    signColor = it.color || BGS.SIGN_COLORS[0];
    $('#signText').value = it.text || '';
    const box = $('#signColorsPick');
    box.innerHTML = '';
    BGS.SIGN_COLORS.forEach(function (c) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'color' + (c === signColor ? ' sel' : '');
      b.style.background = c;
      b.title = c;
      b.onclick = function () {
        signColor = c;
        box.querySelectorAll('.color').forEach(function (x) { x.classList.toggle('sel', x === b); });
        drawSignPreview();
      };
      box.appendChild(b);
    });
    $('#signEditor').classList.remove('hidden');
    drawSignPreview();
    setTimeout(function () { $('#signText').focus(); $('#signText').select(); }, 50);
  }

  // ---- UI callbacks -----------------------------------------------------
  UI.onBuy = function (kind, id) {
    if (kind === 'b') {
      const r = G.buyBoost(id);
      if (!r.ok) { A.play('error'); UI.toast(r.msg, 'bad'); return; }
      A.play('upgrade');
      UI.bump('#shopMoney');
      UI.toast(BGS.boostById[id].name + ' active! All income is now multiplied by ' + G.multiplier(), 'gold');
      return;
    }
    const res = kind === 'p' ? G.buyProduct(id) : G.buyDecor(id);
    const def = BGS.itemDef(kind, id);
    if (!res.ok) { A.play('error'); UI.toast(res.msg, 'bad'); return; }
    A.play('buy');
    UI.bump('#shopMoney');
    UI.toast('Bought ' + UI.esc(def.name) + ' — added to inventory', 'good',
      { label: 'Place now', fn: function () { startPlacing(kind, id); } });
  };

  UI.onUpgrade = function (id) {
    const res = G.buyUpgrade(id);
    const def = BGS.productById[id];
    if (!res.ok) { A.play('error'); UI.toast(res.msg, 'bad'); return; }
    A.play('upgrade');
    const placed = G.placedCount('p', id) > 0;
    UI.toast('★ ' + UI.esc(def.name) + ' upgraded! Now earns ' + BGS.fmt(G.productEps(id)) + '/s' + (placed ? '' : ' once placed'), 'gold');
    UI.bump('#hudRate');
  };

  UI.onLevelUp = function (max) {
    const before = G.state.level;
    let res;
    // Buy every level first, then rebuild the store once.
    do {
      res = G.buyLevel(true);
    } while (max && res.ok);
    const gained = G.state.level - before;
    if (!gained) { A.play('error'); UI.toast(res.msg, 'bad'); return; }
    G.changed('level');
    A.play('level');
    const d = G.dims();
    UI.toast('Store expanded to <b>Level ' + G.state.level + '</b> · ' + d.w + '×' + d.d + ' tiles', 'gold');
    const unlocked = UI.milestones().filter(function (m) { return m.level > before && m.level <= G.state.level; });
    if (unlocked.length > 2) UI.toast('Unlocked ' + unlocked.length + ' new themes and decorations', 'good');
    else unlocked.forEach(function (m) { UI.toast('Unlocked: ' + UI.esc(m.text), 'good'); });
  };

  function toggleCustomers() {
    const on = !BGS.Customers.enabled;
    BGS.Customers.setEnabled(on);
    const btn = $('#btnCustomers');
    btn.classList.toggle('active', on);
    btn.querySelector('span').textContent = on ? 'Close Store' : 'Simulate Open Hours';
    UI.toast(on ? 'Doors open! Shoppers are coming in to look around.' : 'Store closed. All shoppers have gone home.', on ? 'good' : '');
  }

  UI.onPickPainting = function (key, id) {
    const res = G.setPoster(key, id);
    if (!res.ok) { A.play('error'); UI.toast(res.msg, 'bad'); return; }
    $('#paintings').classList.add('hidden');
    if (res.same) return;
    A.play(id === 'black' ? 'click' : 'buy');
    UI.toast(id === 'black' ? 'Frame cleared' : 'Hung ' + UI.esc(BGS.Paintings.byId[id].name) + ' for ' + BGS.fmt(res.cost), 'good');
  };

  UI.onPlace = function (kind, id) { startPlacing(kind, id); };
  UI.onOpenShop = function () { openShop(); };
  UI.onCustomize = function (key, value) {
    G.state[key] = value;
    A.play('click');
    if (key === 'storeName') UI.toast('Store renamed to ' + UI.esc(value), 'good');
    G.changed('custom');
  };

  function openShop(tab) {
    A.play('click');
    UI.openShop(tab);
  }

  // ---- Events -----------------------------------------------------------
  BGS.on('change', function () {
    if (storeKey() !== builtKey) rebuildStore();
    else W.updatePosters(G.state);
    W.syncItems(G.state);
    BGS.Customers.refresh();
    UI.updateStats();
    UI.refreshShop(true);
    UI.renderPanel();
    updateModeBar();
  });

  BGS.on('reset', function () {
    cancelMode();
    deselect();
    rebuildStore();
    W.syncItems(G.state);
    recenter(false);
  });

  BGS.on('tick', function () {
    UI.updateStats();
    UI.refreshShop(false);
    UI.refreshPanelLight();
  });

  // ---- DOM bindings -----------------------------------------------------
  function bindUI() {
    document.addEventListener('click', function (e) {
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'store') { A.play('click'); goStore(); }
        else if (a === 'shop') openShop();
        else if (a === 'settings') { A.play('click'); UI.openSettings(); }
        else if (a === 'home') { A.play('click'); goHome(); }
        else if (a === 'exterior') { A.play('click'); toggleExterior(); }
        else if (a === 'recenter') { A.play('click'); recenter(false); }
        else if (a === 'customers') { A.play('click'); toggleCustomers(); }
        return;
      }
      const pnl = e.target.closest('[data-panel]');
      if (pnl) {
        A.play('click');
        if (mode.type !== 'select' && isNarrow()) cancelMode();
        UI.openPanel(pnl.dataset.panel);
        return;
      }
      const close = e.target.closest('[data-close]');
      if (close) {
        A.play('click');
        const what = close.dataset.close;
        if (what === 'panel') UI.closePanel();
        else $('#' + what).classList.add('hidden');
        return;
      }
      const tab = e.target.closest('#shopTabs [data-tab]');
      if (tab) { A.play('click'); UI.openShop(tab.dataset.tab); return; }
      // Clicking the dim backdrop closes a modal
      if (e.target.classList.contains('modal') && e.target.id !== 'confirm') e.target.classList.add('hidden');
    });

    window.addEventListener('keydown', function (e) {
      const t = e.target;
      if (e.code === 'Escape' && !$('#signEditor').classList.contains('hidden')) {
        $('#signEditor').classList.add('hidden');
        if (t && t.blur) t.blur();
        return;
      }
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.code === 'Escape') {
        if (!$('#confirm').classList.contains('hidden')) return;
        if (!$('#settings').classList.contains('hidden')) { $('#settings').classList.add('hidden'); return; }
        if (UI.paintingsOpen()) { $('#paintings').classList.add('hidden'); return; }
        if (!$('#signEditor').classList.contains('hidden')) { $('#signEditor').classList.add('hidden'); return; }
        if (UI.shopOpen()) { UI.closeShop(); return; }
        if (mode.type !== 'select') { cancelMode(); return; }
        if (selected != null) { deselect(); return; }
        if (UI.currentPanel()) { UI.closePanel(); return; }
        return;
      }
      if (UI.shopOpen() || UI.paintingsOpen() || !$('#settings').classList.contains('hidden') || !$('#signEditor').classList.contains('hidden')) return;
      if (screen !== 'store') return;
      switch (e.code) {
        case 'KeyR': rotate(); break;
        case 'Delete': case 'Backspace': if (mode.type === 'select') removeSelected(); break;
        case 'KeyM': if (selected != null) startMove(selected); break;
        case 'KeyI': UI.openPanel('inventory'); break;
        case 'KeyB': openShop(); break;
        case 'KeyF': recenter(false); break;
        case 'KeyV': toggleExterior(); break;
        default: return;
      }
      e.preventDefault();
    });

    $('#signText').addEventListener('input', drawSignPreview);
    $('#signForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const text = $('#signText').value.trim() || ' ';
      const res = G.setSignText(signUid, text, signColor);
      $('#signEditor').classList.add('hidden');
      $('#signText').blur();
      if (res.ok) { A.play('place'); UI.toast('Sign updated', 'good'); }
    });

    $('#codeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const input = $('#codeInput');
      const res = G.redeemCode(input.value);
      if (!res.ok) { A.play('error'); UI.toast(UI.esc(res.msg), 'bad'); return; }
      input.value = '';
      input.blur();
      A.play('upgrade');
      UI.bump('#shopMoney');
      UI.toast('Code ' + res.code + ' redeemed! +' + BGS.fmt(res.money), 'gold');
    });

    window.addEventListener('resize', updateModeBar);
  }

  App.state = function () { return { screen: screen, mode: mode, selected: selected }; };
  App.startPlacing = startPlacing;
  App.attemptPlaceAt = function (x, z) { attemptPlace({ x: x, z: z }); };
  App.goStore = goStore;
  App.goHome = goHome;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
