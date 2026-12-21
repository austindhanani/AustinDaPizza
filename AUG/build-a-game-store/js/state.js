// Game state, economy rules, persistence and a tiny event bus.
(function () {
  'use strict';

  const SAVE_KEY = 'build-a-game-store-save-v1';
  const listeners = {};

  BGS.on = function (evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); };
  BGS.emit = function (evt, data) { (listeners[evt] || []).forEach(function (fn) { fn(data); }); };

  function defaultSettings() {
    return {
      quality: 'high', music: 0.4, sfx: 0.7, sensitivity: 1,
      invertZoom: false, swapMouse: false
    };
  }

  function newState() {
    return {
      v: 1,
      money: BGS.START_MONEY,
      level: 1,
      inv: {},          // product id -> 1 when owned (owned items can be placed any number of times)
      decoInv: {},      // decor id -> 1 when owned
      upgrades: {},     // product id -> true
      placed: [],       // { u, k: 'p'|'d', id, f, x, z, r } (x, z = corner tile)
      boosts: {},       // boost id -> true
      posters: {},      // poster slot key -> painting id
      nextUid: 1,
      theme: 'classic',
      signColor: BGS.SIGN_COLORS[0],
      storeName: 'My Game Store',
      totalEarned: 0,
      redeemed: [],     // shop codes already used
      settings: defaultSettings()
    };
  }

  const G = BGS.Game = { state: newState() };

  // ---- Persistence -------------------------------------------------------
  G.load = function () {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      const s = newState();
      Object.keys(s).forEach(function (k) { if (data[k] !== undefined) s[k] = data[k]; });
      s.settings = Object.assign(defaultSettings(), data.settings || {});
      s.level = Math.max(1, Math.min(BGS.MAX_LEVEL, s.level | 0));
      s.money = Math.max(0, Number(s.money) || 0);
      // Drop anything that no longer fits the data definitions.
      s.placed = (s.placed || []).filter(function (p) { return BGS.itemDef(p.k, p.id); });
      normalizeOwnership(s);
      G.state = s;
      // Items whose size changed may no longer fit: take them off the floor (still owned).
      const all = s.placed;
      s.placed = [];
      all.forEach(function (p) { if (G.canPlace(p.k, p.id, p.f, p.x, p.z, p.r)) s.placed.push(p); });
      return true;
    } catch (e) {
      console.warn('Save could not be loaded', e);
      return false;
    }
  };

  // Each item is bought once and then owned for good. Older saves counted
  // copies: anything placed is owned, and extra bought copies are refunded.
  function normalizeOwnership(s) {
    s.placed.forEach(function (p) { (p.k === 'p' ? s.inv : s.decoInv)[p.id] = 1; });
    [['p', s.inv], ['d', s.decoInv]].forEach(function (pair) {
      const inv = pair[1];
      Object.keys(inv).forEach(function (id) {
        const def = BGS.itemDef(pair[0], id);
        if (!def || !(inv[id] > 0)) { delete inv[id]; return; }
        s.money += (inv[id] - 1) * def.price;
        inv[id] = 1;
      });
    });
  }

  let dirty = false;
  G.save = function () {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(G.state));
      dirty = false;
      return true;
    } catch (e) { return false; }
  };
  G.markDirty = function () { dirty = true; };
  G.saveIfDirty = function () { if (dirty) G.save(); };

  G.reset = function () {
    const settings = G.state.settings;
    G.state = newState();
    G.state.settings = settings;
    G.save();
    BGS.emit('reset');
    changed('all');
  };

  function changed(what) {
    G.markDirty();
    BGS.emit('change', what);
  }
  G.changed = changed;

  // ---- Queries -----------------------------------------------------------
  G.placedCount = function (kind, id) {
    let n = 0;
    G.state.placed.forEach(function (p) { if (p.k === kind && p.id === id) n++; });
    return n;
  };
  G.invCount = function (kind, id) {
    const inv = kind === 'p' ? G.state.inv : G.state.decoInv;
    return inv[id] || 0;
  };
  G.ownedCount = function (kind, id) { return G.invCount(kind, id) > 0 ? 1 : 0; };

  G.productEps = function (id) {
    const p = BGS.productById[id];
    return p.eps * (G.state.upgrades[id] ? BGS.UPGRADE_EARN_MULT : 1);
  };
  G.upgradeCost = function (id) { return BGS.productById[id].price * BGS.UPGRADE_COST_MULT; };

  // Each product type earns once, no matter how many copies are placed.
  G.earningIds = function () {
    const set = {};
    G.state.placed.forEach(function (p) { if (p.k === 'p') set[p.id] = true; });
    return Object.keys(set);
  };
  // Strongest cash boost owned (boosts don't stack).
  G.multiplier = function () {
    let m = 1;
    BGS.BOOSTS.forEach(function (b) { if (G.state.boosts[b.id]) m = Math.max(m, b.mult); });
    return m;
  };
  G.baseIncome = function () {
    return G.earningIds().reduce(function (sum, id) { return sum + G.productEps(id); }, 0);
  };
  G.income = function () { return G.baseIncome() * G.multiplier(); };

  G.dims = function () { return BGS.storeDims(G.state.level); };
  G.floors = function () { return 1; };   // the store has a single floor

  function rectOf(p) {
    const fp = BGS.footprint(BGS.itemDef(p.k, p.id), p.r);
    return { x: p.x, z: p.z, w: fp.w, d: fp.d };
  }
  function overlaps(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;
  }
  function isFloorItem(p) { return !!BGS.itemDef(p.k, p.id).floor; }

  // Item covering a tile; standing items win over carpets underneath.
  G.tileOccupant = function (f, x, z) {
    const tile = { x: x, z: z, w: 1, d: 1 };
    let carpet = null;
    const list = G.state.placed;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.f !== f || !overlaps(rectOf(p), tile)) continue;
      if (!isFloorItem(p)) return p;
      carpet = carpet || p;
    }
    return carpet;
  };

  // Can item (kind, id) rotated r have its corner tile at (x, z) on floor f?
  // Carpets may only overlap standing items, and standing items only carpets.
  G.canPlace = function (kind, id, f, x, z, r, ignoreUid) {
    const def = BGS.itemDef(kind, id);
    const fp = BGS.footprint(def, r);
    const d = G.dims();
    if (f < 0 || f >= G.floors()) return false;
    if (x < 0 || z < 0 || x + fp.w > d.w || z + fp.d > d.d) return false;
    const rect = { x: x, z: z, w: fp.w, d: fp.d };
    const floorLayer = !!def.floor;
    return !G.state.placed.some(function (p) {
      return p.u !== ignoreUid && p.f === f && isFloorItem(p) === floorLayer && overlaps(rectOf(p), rect);
    });
  };

  G.findItem = function (uid) {
    return G.state.placed.find(function (p) { return p.u === uid; }) || null;
  };

  // ---- Actions (return {ok, msg}) ---------------------------------------
  function fail(msg) { return { ok: false, msg: msg }; }

  // Each product and decoration can be bought once.
  G.buyProduct = function (id) {
    const p = BGS.productById[id];
    if (G.ownedCount('p', id) > 0) return fail('You already own ' + p.name);
    if (G.state.money < p.price) return fail('Not enough money');
    G.state.money -= p.price;
    G.state.inv[id] = 1;
    changed('inventory');
    return { ok: true };
  };

  G.buyDecor = function (id) {
    const d = BGS.decorById[id];
    if (G.ownedCount('d', id) > 0) return fail('You already own ' + d.name);
    if (G.state.level < d.level) return fail('Unlocks at Store Level ' + d.level);
    if (G.state.money < d.price) return fail('Not enough money');
    G.state.money -= d.price;
    G.state.decoInv[id] = 1;
    changed('inventory');
    return { ok: true };
  };

  G.redeemCode = function (raw) {
    const code = String(raw || '').trim().toUpperCase();
    if (!code) return fail('Enter a code');
    const reward = BGS.CODES[code];
    if (!reward) return fail('"' + code + '" is not a valid code');
    if (G.state.redeemed.indexOf(code) >= 0) return fail('You already redeemed ' + code);
    G.state.redeemed.push(code);
    G.state.money += reward.money;
    changed('code');
    return { ok: true, code: code, money: reward.money };
  };

  G.buyBoost = function (id) {
    const b = BGS.boostById[id];
    if (G.state.boosts[id]) return fail('You already own ' + b.name);
    if (G.state.money < b.price) return fail('Not enough money');
    G.state.money -= b.price;
    G.state.boosts[id] = true;
    changed('boost');
    return { ok: true };
  };

  // Change the painting in one wall poster slot. Black is free, others cost money.
  G.setPoster = function (key, paintingId) {
    const cur = G.state.posters[key] || 'black';
    if (cur === paintingId) return { ok: true, same: true };
    const cost = paintingId === 'black' ? 0 : BGS.POSTER_COST;
    if (G.state.money < cost) return fail('Not enough money');
    G.state.money -= cost;
    if (paintingId === 'black') delete G.state.posters[key];
    else G.state.posters[key] = paintingId;
    changed('poster');
    return { ok: true, cost: cost };
  };

  G.buyUpgrade = function (id) {
    if (G.state.upgrades[id]) return fail('Already upgraded');
    if (G.ownedCount('p', id) < 1) return fail('Buy the product first');
    const cost = G.upgradeCost(id);
    if (G.state.money < cost) return fail('Not enough money');
    G.state.money -= cost;
    G.state.upgrades[id] = true;
    changed('upgrade');
    return { ok: true };
  };

  // silent: skip the change event (the caller sends one after a batch).
  G.buyLevel = function (silent) {
    const s = G.state;
    if (s.level >= BGS.MAX_LEVEL) return fail('Store is at max level');
    const cost = BGS.levelCost(s.level);
    if (s.money < cost) return fail('Not enough money');
    s.money -= cost;
    s.level++;
    if (!silent) changed('level');
    return { ok: true };
  };

  G.placeFromInventory = function (kind, id, f, x, z, r) {
    const inv = kind === 'p' ? G.state.inv : G.state.decoInv;
    if (!inv[id]) return fail('Buy it in the Shop first');
    if (!G.canPlace(kind, id, f, x, z, r || 0)) return fail("Can't place there");
    const item = { u: G.state.nextUid++, k: kind, id: id, f: f, x: x, z: z, r: r || 0 };
    if (BGS.itemDef(kind, id).sign) { item.text = 'OPEN'; item.color = BGS.SIGN_COLORS[0]; }
    G.state.placed.push(item);
    changed('placed');
    return { ok: true, item: item };
  };

  G.setSignText = function (uid, text, color) {
    const it = G.findItem(uid);
    if (!it || !BGS.itemDef(it.k, it.id).sign) return fail('That is not a sign');
    it.text = String(text).slice(0, BGS.SIGN_MAX_CHARS);
    if (color) it.color = color;
    changed('sign');
    return { ok: true };
  };

  G.moveItem = function (uid, f, x, z, r) {
    const it = G.findItem(uid);
    if (!it) return fail('Item missing');
    if (!G.canPlace(it.k, it.id, f, x, z, r, uid)) return fail("Can't place there");
    it.f = f; it.x = x; it.z = z; it.r = r;
    changed('placed');
    return { ok: true, item: it };
  };

  G.rotateItem = function (uid) {
    const it = G.findItem(uid);
    if (!it) return fail('Item missing');
    const r = (it.r + 1) % 4;
    // Turning a big item swaps its width and depth, so check it still fits.
    if (!G.canPlace(it.k, it.id, it.f, it.x, it.z, r, uid)) return fail('Not enough room to rotate it here');
    it.r = r;
    changed('placed');
    return { ok: true };
  };

  G.removeItem = function (uid) {
    const idx = G.state.placed.findIndex(function (p) { return p.u === uid; });
    if (idx < 0) return fail('Item missing');
    const it = G.state.placed[idx];
    G.state.placed.splice(idx, 1);
    changed('placed');
    return { ok: true };
  };

  // ---- Income ticking ----------------------------------------------------
  // Money is added once per second while the game is open. Long gaps (device
  // asleep, browser closed) are not paid out: there are no offline earnings.
  let lastTick = 0;
  let carry = 0;
  G.startTicking = function () {
    lastTick = performance.now();
    setInterval(function () {
      const now = performance.now();
      let dt = (now - lastTick) / 1000;
      lastTick = now;
      if (dt > 65) dt = 0;
      carry += dt;
      if (carry < 1) return;
      const secs = Math.floor(carry);
      carry -= secs;
      const inc = G.income();
      if (inc > 0) {
        const earned = inc * secs;
        G.state.money += earned;
        G.state.totalEarned += earned;
        G.markDirty();
      }
      BGS.emit('tick', { income: inc, secs: secs });
    }, 200);
  };
})();
