// DOM user interface: homepage stats, HUD, shop, side panels, settings, toasts.
(function () {
  'use strict';

  const UI = BGS.UI = {};
  const G = BGS.Game;
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };
  UI.$ = $;

  // ---- Icons ------------------------------------------------------------
  const ICONS = {
    store: '<path d="M3 9l1.5-5h15L21 9M3 9h18a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 12v8h14v-8M10 20v-5h4v5"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.4 11h10.2L20 7H6.2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    home: '<path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5v11"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 9h6v6H9z"/>',
    brush: '<path d="M14 4l6 6-8.5 8.5a3 3 0 0 1-2 .9L5 20l.6-4.5a3 3 0 0 1 .9-2L14 4zM12 6l6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    save: '<path d="M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
    move: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    place: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
    storeIn: '<path d="M4 4h16v6H4zM6 10v10h12V10M10 14h4"/>',
    people: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 3.5a3 3 0 0 1 0 7M21 21v-2a6 6 0 0 0-4-5.6"/>',
    text: '<path d="M4 6V4h16v2M12 4v16M9 20h6"/>'
  };
  UI.icon = function (name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || '') + '</svg>';
  };
  UI.hydrateIcons = function (root) {
    $$('i[data-icon]', root).forEach(function (el) {
      if (!el.firstChild) el.innerHTML = UI.icon(el.getAttribute('data-icon'));
    });
  };
  function ic(name) { return '<i data-icon="' + name + '">' + UI.icon(name) + '</i>'; }
  UI.ic = ic;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  UI.esc = esc;
  function thumb(kind, id) { return BGS.Models.thumbnails[kind + ':' + id] || ''; }
  UI.thumb = thumb;
  const fmt = BGS.fmt;

  // ---- Toasts -----------------------------------------------------------
  UI.toast = function (msg, type, action) {
    const box = $('#toasts');
    const t = document.createElement('div');
    t.className = 'toast ' + (type || '');
    t.innerHTML = '<span>' + msg + '</span>';
    if (action) {
      const b = document.createElement('button');
      b.className = 'btn sm primary';
      b.textContent = action.label;
      b.onclick = function () { action.fn(); dismiss(); };
      t.appendChild(b);
    }
    box.appendChild(t);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    let gone = false;
    function dismiss() {
      if (gone) return; gone = true;
      t.classList.add('out');
      setTimeout(function () { t.remove(); }, 300);
    }
    setTimeout(dismiss, action ? 4200 : 2600);
  };

  UI.confirm = function (title, text, yes) {
    return new Promise(function (resolve) {
      $('#confirmTitle').textContent = title;
      $('#confirmText').textContent = text;
      $('#confirmYes').textContent = yes || 'Confirm';
      const m = $('#confirm');
      m.classList.remove('hidden');
      function done(v) { m.classList.add('hidden'); $('#confirmYes').onclick = $('#confirmNo').onclick = null; resolve(v); }
      $('#confirmYes').onclick = function () { done(true); };
      $('#confirmNo').onclick = function () { done(false); };
    });
  };

  // ---- Stats ------------------------------------------------------------
  let shownMoney = null;
  UI.frameStats = function (dt) {
    const target = G.state.money;
    if (shownMoney === null || Math.abs(target - shownMoney) < 1 || target < shownMoney) shownMoney = target;
    else shownMoney += (target - shownMoney) * Math.min(1, dt * 8);
    const m = fmt(shownMoney);
    setText('#homeMoney', m); setText('#hudMoney', m); setText('#shopMoney', m); setText('#paintMoney', m);
  };
  UI.updateStats = function () {
    const rate = fmt(G.income()) + '/s';
    setText('#homeRate', rate); setText('#hudRate', rate);
    setText('#homeLevel', G.state.level + ' / ' + BGS.MAX_LEVEL);
    setText('#hudLevel', 'Lv ' + G.state.level);
    setText('#homeStoreName', G.state.storeName);
    // Badge: owned items that aren't displayed anywhere yet.
    const invTotal = Object.keys(G.state.inv).filter(function (id) { return !G.placedCount('p', id); }).length +
      Object.keys(G.state.decoInv).filter(function (id) { return !G.placedCount('d', id); }).length;
    const badge = $('#invBadge');
    badge.textContent = invTotal > 99 ? '99+' : invTotal;
    badge.classList.toggle('hidden', invTotal === 0);
    $('#expandBadge').classList.toggle('hidden', !(G.state.level < BGS.MAX_LEVEL && G.state.money >= BGS.levelCost(G.state.level)));
  };
  function setText(sel, v) { const el = $(sel); if (el && el.textContent !== v) el.textContent = v; }
  UI.bump = function (sel) {
    const el = $(sel); if (!el) return;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  };

  // Enable/disable any element carrying a data-cost based on current money.
  UI.refreshAffordability = function (root) {
    $$('[data-cost]', root).forEach(function (el) {
      const cost = Number(el.getAttribute('data-cost'));
      el.disabled = el.hasAttribute('data-block') || G.state.money < cost;
    });
  };

  // ---- Shop -------------------------------------------------------------
  // Tabs: product categories ('console', 'accessory', 'tablet', 'phone'),
  // 'd' for decorations and 'b' for cash boosts.
  let shopTab = 'console';
  const cards = new Map();
  const NOTES = {
    product: 'Buy each product once, then place it as many times as you like. Each product earns once and can be upgraded once to triple its earnings.',
    d: 'Decorations are purely cosmetic: they make your store look amazing but never change earnings. Carpets lie on the floor, so you can put products on top of them.',
    b: 'Cash boosts multiply all of your income for good. Boosts don\'t stack: your strongest boost is the one that counts.'
  };

  UI.openShop = function (tab) {
    if (tab === 'p') tab = 'console';
    if (tab) shopTab = tab;
    $('#shop').classList.remove('hidden');
    renderShop();
  };
  UI.closeShop = function () { $('#shop').classList.add('hidden'); };
  UI.shopOpen = function () { return !$('#shop').classList.contains('hidden'); };

  const boostThumbs = {};
  function boostThumb(b) {
    if (boostThumbs[b.id]) return boostThumbs[b.id];
    const c = document.createElement('canvas');
    c.width = c.height = 168;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 168, 168);
    gr.addColorStop(0, '#ffe680'); gr.addColorStop(1, '#ff9d2e');
    g.fillStyle = gr; g.fillRect(0, 0, 168, 168);
    g.fillStyle = '#3a2600'; g.font = '900 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('×' + b.mult, 84, 76);
    g.font = '800 22px Arial'; g.fillText('CASH', 84, 128);
    return (boostThumbs[b.id] = c.toDataURL());
  }

  function renderShop() {
    $$('#shopTabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === shopTab); });
    const kind = shopTab === 'd' ? 'd' : shopTab === 'b' ? 'b' : 'p';
    $('#shopNote').textContent = NOTES[kind === 'p' ? 'product' : kind];
    const grid = $('#shopGrid');
    grid.innerHTML = '';
    grid.scrollTop = 0;
    cards.clear();
    const list = kind === 'p'
      ? BGS.PRODUCTS.filter(function (p) { return p.cat === shopTab; }).sort(function (a, b) { return a.price - b.price; })
      : kind === 'd' ? BGS.DECOR : BGS.BOOSTS;
    list.forEach(function (def) {
      const card = document.createElement('div');
      card.className = 'card';
      const tag = kind === 'p' ? def.year : kind === 'd' ? (def.size ? def.size[0] + '×' + def.size[1] + ' tiles' : 'Cosmetic') : 'Permanent';
      card.innerHTML =
        '<div class="top"><img alt="" src="' + (kind === 'b' ? boostThumb(def) : thumb(kind, def.id)) + '">' +
        '<div><h3>' + esc(def.name) + '</h3><span class="year">' + tag + '</span>' +
        '<div class="price">' + fmt(def.price) + '</div></div></div>' +
        (kind !== 'd' ? '<div class="earn"></div>' : '') +
        '<div class="owned"></div>' +
        '<button class="btn buy block" data-buy></button>' +
        (kind === 'p' ? '<button class="btn gold block" data-up></button>' : '');
      grid.appendChild(card);
      const ref = { def: def, kind: kind, el: card, buy: $('[data-buy]', card), up: $('[data-up]', card), earn: $('.earn', card), owned: $('.owned', card) };
      cards.set(def.id, ref);
      ref.buy.onclick = function () { UI.onBuy(ref.kind, def.id); };
      if (ref.up) ref.up.onclick = function () { UI.onUpgrade(def.id); };
      refreshCard(ref);
    });
  }

  function refreshCard(ref) {
    const def = ref.def, s = G.state;
    const owned = ref.kind === 'b' ? (s.boosts[def.id] ? 1 : 0) : G.ownedCount(ref.kind, def.id);
    const placed = ref.kind === 'b' ? 0 : G.placedCount(ref.kind, def.id);
    ref.buy.setAttribute('data-cost', def.price);
    if (owned) {
      ref.buy.innerHTML = ic('check') + ' Owned';
      ref.buy.setAttribute('data-block', '');
    } else {
      ref.buy.innerHTML = ic('cart') + ' Buy · ' + fmt(def.price);
      ref.buy.removeAttribute('data-block');
    }
    const where = placed > 1 ? 'Displayed ' + placed + '×' : placed ? 'Placed in store' : owned ? 'In inventory' : 'One per store';
    if (ref.kind === 'b') {
      const active = G.multiplier() === def.mult && owned;
      ref.earn.innerHTML = '<span>Multiplies all income by <b>' + def.mult + '×</b></span>';
      ref.owned.innerHTML = '<span>' + (owned ? (active ? 'Active' : 'Owned (a stronger boost is active)') : 'Buy once, lasts forever') + '</span>' +
        (active ? '<span class="pill on">● Active</span>' : owned ? '<span class="pill">Owned</span>' : '<span class="pill">Not owned</span>');
    } else if (ref.kind === 'p') {
      const up = !!s.upgrades[def.id];
      ref.earn.innerHTML = up
        ? '<span>Earns <b>' + fmt(def.eps * 3) + '/sec</b></span><span class="pill up">★ Upgraded ×3</span>'
        : '<span>Earns <b>' + fmt(def.eps) + '/sec</b></span><span class="muted small">Upgraded: ' + fmt(def.eps * 3) + '/s</span>';
      const status = placed > 0 ? '<span class="pill on">● Earning</span>' : owned > 0 ? '<span class="pill off">Not placed</span>' : '<span class="pill">Not owned</span>';
      ref.owned.innerHTML = '<span>' + where + '</span>' + status;
      const cost = G.upgradeCost(def.id);
      if (up) {
        ref.up.innerHTML = ic('check') + ' Upgraded — earning ' + fmt(def.eps * 3) + '/sec';
        ref.up.setAttribute('data-block', '');
        ref.up.setAttribute('data-cost', 0);
      } else if (owned < 1) {
        ref.up.innerHTML = ic('lock') + ' Upgrade ×3 · ' + fmt(cost) + ' — buy it first';
        ref.up.setAttribute('data-block', '');
        ref.up.setAttribute('data-cost', cost);
      } else {
        ref.up.innerHTML = ic('up') + ' Upgrade ×3 earnings · ' + fmt(cost);
        ref.up.removeAttribute('data-block');
        ref.up.setAttribute('data-cost', cost);
      }
    } else {
      const locked = s.level < def.level;
      ref.owned.innerHTML = '<span>' + where + '</span>' + (locked ? '<span class="pill off">' + ic('lock') + ' Level ' + def.level + '</span>' : '<span class="pill">No effect on earnings</span>');
      if (locked) ref.buy.setAttribute('data-block', '');
    }
    UI.refreshAffordability(ref.el);
  }

  // ---- Painting picker --------------------------------------------------
  let paintKey = null;
  UI.openPaintings = function (key) {
    paintKey = key;
    $('#paintings').classList.remove('hidden');
    renderPaintings();
  };
  UI.paintingsOpen = function () { return !$('#paintings').classList.contains('hidden'); };

  function renderPaintings() {
    const current = G.state.posters[paintKey] || 'black';
    $('#paintNote').textContent = 'Pick a painting for this frame. Each painting costs ' + fmt(BGS.POSTER_COST) + '; switching back to black is free.';
    const grid = $('#paintGrid');
    grid.innerHTML = '';
    const groups = [['Default', ['black']], ['Scenes', []], ['GameVerse', []]];
    BGS.Paintings.list.forEach(function (p) {
      if (p.id === 'black') return;
      groups[p.id.indexOf('gv:') === 0 ? 2 : 1][1].push(p.id);
    });
    groups.forEach(function (gp) {
      grid.insertAdjacentHTML('beforeend', '<div class="section-title paint-head">' + gp[0] + '</div>');
      gp[1].forEach(function (id) {
        const p = BGS.Paintings.byId[id];
        const isCur = id === current;
        const cost = id === 'black' ? 0 : BGS.POSTER_COST;
        const b = document.createElement('button');
        b.className = 'paint' + (isCur ? ' sel' : '');
        b.innerHTML = '<img alt="" src="' + BGS.Paintings.preview(id) + '"><b>' + esc(p.name) + '</b><span>' +
          (isCur ? 'Hanging now' : cost ? fmt(cost) : 'Free') + '</span>';
        if (!isCur && cost) b.setAttribute('data-cost', cost);
        if (isCur) b.disabled = true;
        b.onclick = function () { UI.onPickPainting(paintKey, id); };
        grid.appendChild(b);
      });
    });
    UI.refreshAffordability(grid);
  }

  UI.refreshShop = function (full) {
    if (UI.paintingsOpen()) UI.refreshAffordability($('#paintGrid'));
    if (!UI.shopOpen()) return;
    if (full) cards.forEach(refreshCard);
    else UI.refreshAffordability($('#shopGrid'));
  };

  // ---- Side panels ------------------------------------------------------
  let panel = null;
  UI.openPanel = function (name) {
    if (panel === name) { UI.closePanel(); return; }
    panel = name;
    $('#panel').classList.remove('hidden');
    document.body.classList.add('panel-open');
    $$('.toolbar [data-panel]').forEach(function (b) { b.classList.toggle('active', b.dataset.panel === name); });
    UI.renderPanel();
  };
  UI.closePanel = function () {
    panel = null;
    $('#panel').classList.add('hidden');
    document.body.classList.remove('panel-open');
    $$('.toolbar [data-panel]').forEach(function (b) { b.classList.remove('active'); });
  };
  UI.currentPanel = function () { return panel; };

  UI.renderPanel = function () {
    if (!panel) return;
    const body = $('#panelBody');
    const scroll = body.scrollTop;
    const titles = { inventory: 'Inventory', expand: 'Expand Store', customize: 'Customize', earnings: 'Earnings' };
    $('#panelTitle').textContent = titles[panel];
    body.innerHTML = '';
    ({ inventory: renderInventory, expand: renderExpand, customize: renderCustomize, earnings: renderEarnings })[panel](body);
    UI.refreshAffordability(body);
    body.scrollTop = scroll;
  };

  UI.refreshPanelLight = function () {
    if (!panel) return;
    UI.refreshAffordability($('#panelBody'));
  };

  function renderInventory(body) {
    const s = G.state;
    const prods = BGS.PRODUCTS.filter(function (p) { return s.inv[p.id] > 0; });
    const decs = BGS.DECOR.filter(function (d) { return s.decoInv[d.id] > 0; });
    if (!prods.length && !decs.length) {
      body.innerHTML = '<div class="empty">' + ic('box') + '<p>Your inventory is empty.<br>Buy products in the Shop, then place them in your store to start earning.</p><button class="btn primary" data-go="shop">' + ic('cart') + ' Open Shop</button></div>';
      $('[data-go]', body).onclick = function () { UI.onOpenShop(); };
      return;
    }
    body.insertAdjacentHTML('beforeend', '<p class="muted small" style="margin:2px 2px 10px">Tap <b>Place</b>, then tap free tiles in your store. You can place an item as many times as you like, but each product earns only once.</p>');
    if (prods.length) {
      body.insertAdjacentHTML('beforeend', '<div class="section-title">Products</div>');
      prods.forEach(function (p) {
        const earning = G.placedCount('p', p.id) > 0;
        row(body, 'p', p, s.inv[p.id],
          (earning ? '<span class="pill on">● Earning ' + fmt(G.productEps(p.id)) + '/s</span>' : '<span class="pill off">Place to earn ' + fmt(G.productEps(p.id)) + '/s</span>') +
          (s.upgrades[p.id] ? ' <span class="pill up">★</span>' : ''));
      });
    }
    if (decs.length) {
      body.insertAdjacentHTML('beforeend', '<div class="section-title">Decorations</div>');
      decs.forEach(function (d) { row(body, 'd', d, s.decoInv[d.id], '<span class="pill">Cosmetic</span>'); });
    }
  }

  function row(body, kind, def, count, sub) {
    const r = document.createElement('div');
    r.className = 'list-row';
    r.innerHTML = '<img alt="" src="' + thumb(kind, def.id) + '"><div class="meta"><b>' + esc(def.name) + '</b><span>' + sub + '</span></div>' +
      '<button class="btn sm primary">' + ic('place') + ' Place</button>';
    $('button', r).onclick = function () { UI.onPlace(kind, def.id); };
    body.appendChild(r);
  }

  function milestones() {
    const list = [];
    BGS.THEMES.forEach(function (t) { if (t.level > 1) list.push({ level: t.level, text: 'Theme: ' + t.name, icon: 'brush' }); });
    BGS.DECOR.forEach(function (d) { if (d.level > 1) list.push({ level: d.level, text: 'Decoration: ' + d.name, icon: 'star' }); });
    list.push({ level: BGS.MAX_LEVEL, text: 'Maximum store size — Gaming Empire!', icon: 'star' });
    return list.sort(function (a, b) { return a.level - b.level; });
  }
  UI.milestones = milestones;

  function renderExpand(body) {
    const s = G.state;
    const d = BGS.storeDims(s.level);
    const maxed = s.level >= BGS.MAX_LEVEL;
    const nd = maxed ? d : BGS.storeDims(s.level + 1);
    const cost = maxed ? 0 : BGS.levelCost(s.level);
    body.innerHTML =
      '<div class="level-hero"><div class="lbl">Store Level</div><div class="lv">' + s.level + '<span style="font-size:22px;opacity:.6"> / ' + BGS.MAX_LEVEL + '</span></div>' +
      '<div class="progress"><div style="width:' + (s.level / BGS.MAX_LEVEL * 100) + '%"></div></div></div>' +
      '<div class="kv">' +
      '<span>Floor size</span><b>' + d.w + ' × ' + d.d + ' tiles' + (maxed ? '' : ' → <span class="c-rate">' + nd.w + ' × ' + nd.d + '</span>') + '</b>' +
      '<span>Display spaces</span><b>' + spaces(s.level) + (maxed ? '' : ' → <span class="c-rate">' + spaces(s.level + 1) + '</span>') + '</b>' +
      (maxed ? '' : '<span>Upgrade cost</span><b class="c-money">' + fmt(cost) + '</b>') +
      '</div>' +
      (maxed ? '<div class="empty"><b>Your gaming empire is complete!</b><br>Your store is at its maximum size.</div>'
        : '<div class="btn-row"><button class="btn primary" data-lv="1" data-cost="' + cost + '">' + ic('expand') + ' Expand Store · ' + fmt(cost) + '</button>' +
          '<button class="btn" data-lv="max" data-cost="' + cost + '" title="Buy as many levels as you can afford">Max</button></div>') +
      '<p class="muted small" style="margin:10px 2px">Every store upgrade physically enlarges your building, adding new space for displays. Higher levels unlock themes and decorations.</p>' +
      '<div class="section-title">Upcoming unlocks</div><div id="unlockList"></div>';
    $$('[data-lv]', body).forEach(function (b) { b.onclick = function () { UI.onLevelUp(b.dataset.lv === 'max'); }; });
    const ul = $('#unlockList', body);
    const ms = milestones().filter(function (m) { return m.level > s.level; }).slice(0, 6);
    if (!ms.length) ul.innerHTML = '<div class="unlock got">Everything unlocked!</div>';
    ms.forEach(function (m) {
      ul.insertAdjacentHTML('beforeend', '<div class="unlock"><span class="lvtag">Lv ' + m.level + '</span>' + ic(m.icon) + '<span>' + esc(m.text) + '</span></div>');
    });
  }

  function spaces(level) {
    const d = BGS.storeDims(level);
    return d.w * d.d;
  }

  function renderCustomize(body) {
    const s = G.state;
    body.innerHTML =
      '<div class="section-title">Store name</div>' +
      '<div class="name-row"><input id="nameInput" maxlength="24" value="' + esc(s.storeName) + '"><button class="btn primary" id="nameSave">' + ic('check') + ' Save</button></div>' +
      '<div class="section-title">Store theme · inside &amp; outside</div><div class="opt-grid" id="themeGrid"></div>' +
      '<div class="section-title">Sign color</div><div class="colors" id="signColors"></div>' +
      '<p class="muted small" style="margin-top:14px">Tip: tap any poster frame on your walls to hang a painting (' + fmt(BGS.POSTER_COST) + ' each).</p>' +
      '<p class="muted small">Customization is cosmetic only and never affects earnings.</p>';
    const save = function () {
      const v = $('#nameInput', body).value.trim().slice(0, 24);
      if (!v) return;
      UI.onCustomize('storeName', v);
    };
    $('#nameSave', body).onclick = save;
    $('#nameInput', body).onkeydown = function (e) { if (e.key === 'Enter') { save(); e.target.blur(); } };
    BGS.THEMES.forEach(function (t) {
      opt($('#themeGrid', body), t, s.theme === t.id, [t.floorA, t.wall, t.accent, t.ext.wall, t.ext.trim, t.ext.roof], function () { UI.onCustomize('theme', t.id); });
    });
    BGS.SIGN_COLORS.forEach(function (c) {
      const b = document.createElement('button');
      b.className = 'color' + (s.signColor === c ? ' sel' : '');
      b.style.background = c;
      b.title = c;
      b.onclick = function () { UI.onCustomize('signColor', c); };
      $('#signColors', body).appendChild(b);
    });
  }

  function opt(grid, def, selected, colors, onPick) {
    const locked = G.state.level < def.level;
    const b = document.createElement('button');
    b.className = 'opt' + (selected ? ' sel' : '') + (locked ? ' locked' : '');
    b.innerHTML = '<div class="sw">' + colors.map(function (c) { return '<div style="background:' + c + '"></div>'; }).join('') + '</div>' +
      '<b>' + esc(def.name) + '</b><span>' + (locked ? '🔒 Unlocks at Level ' + def.level : selected ? 'Active' : 'Unlocked') + '</span>';
    b.onclick = function () {
      if (locked) { UI.toast('Reach Store Level ' + def.level + ' to unlock ' + esc(def.name), 'bad'); BGS.Audio.play('error'); return; }
      onPick();
    };
    grid.appendChild(b);
  }

  function renderEarnings(body) {
    const s = G.state;
    const ids = G.earningIds();
    body.innerHTML =
      '<div class="level-hero"><div class="lbl">Total income</div><div class="lv lv-income">' + fmt(G.income()) + '/s</div>' +
      (G.multiplier() > 1 ? '<div class="lbl" style="margin-top:6px">' + fmt(G.baseIncome()) + '/s × ' + G.multiplier() + ' cash boost</div>' : '') + '</div>' +
      '<p class="muted small" style="margin:6px 2px 10px">Each product earns once it is placed in your store. Upgrade a product to triple its earnings.</p>';
    const owned = BGS.PRODUCTS.filter(function (p) { return G.ownedCount('p', p.id) > 0; });
    if (!owned.length) {
      body.insertAdjacentHTML('beforeend', '<div class="empty">You don\'t own any products yet.<br><button class="btn primary" data-go>' + ic('cart') + ' Open Shop</button></div>');
      $('[data-go]', body).onclick = function () { UI.onOpenShop(); };
      return;
    }
    owned.forEach(function (p) {
      const placed = G.placedCount('p', p.id);
      const earning = ids.indexOf(p.id) >= 0;
      const up = !!s.upgrades[p.id];
      const r = document.createElement('div');
      r.className = 'list-row';
      r.innerHTML = '<img alt="" src="' + thumb('p', p.id) + '"><div class="meta"><b>' + esc(p.name) + '</b><span>' +
        (earning ? '<span class="pill on">' + fmt(G.productEps(p.id)) + '/s</span>' : '<span class="pill off">Not placed — earning $0</span>') +
        (up ? ' <span class="pill up">★ ×3</span>' : '') + '</span></div>' +
        (up ? '' : '<button class="btn sm gold" data-cost="' + G.upgradeCost(p.id) + '" title="Triple earnings">' + ic('up') + ' ' + fmt(G.upgradeCost(p.id)) + '</button>');
      const b = $('button', r);
      if (b) b.onclick = function () { UI.onUpgrade(p.id); };
      body.appendChild(r);
    });
  }

  // ---- Settings ---------------------------------------------------------
  UI.openSettings = function () {
    const st = G.state.settings;
    $$('#setQuality button').forEach(function (b) { b.classList.toggle('active', b.dataset.v === st.quality); });
    $('#setMusic').value = st.music; $('#outMusic').textContent = Math.round(st.music * 100) + '%';
    $('#setSfx').value = st.sfx; $('#outSfx').textContent = Math.round(st.sfx * 100) + '%';
    $('#setSens').value = st.sensitivity; $('#outSens').textContent = Number(st.sensitivity).toFixed(1) + '×';
    $('#setInvert').checked = !!st.invertZoom;
    $('#setSwap').checked = !!st.swapMouse;
    $('#settings').classList.remove('hidden');
  };

  UI.bindSettings = function (onChange) {
    const st = function () { return G.state.settings; };
    $$('#setQuality button').forEach(function (b) {
      b.onclick = function () {
        st().quality = b.dataset.v;
        $$('#setQuality button').forEach(function (x) { x.classList.toggle('active', x === b); });
        onChange();
      };
    });
    $('#setMusic').oninput = function (e) { st().music = Number(e.target.value); $('#outMusic').textContent = Math.round(st().music * 100) + '%'; onChange(); };
    $('#setSfx').oninput = function (e) { st().sfx = Number(e.target.value); $('#outSfx').textContent = Math.round(st().sfx * 100) + '%'; onChange(); };
    $('#setSfx').onchange = function () { BGS.Audio.play('buy'); };
    $('#setSens').oninput = function (e) { st().sensitivity = Number(e.target.value); $('#outSens').textContent = st().sensitivity.toFixed(1) + '×'; onChange(); };
    $('#setInvert').onchange = function (e) { st().invertZoom = e.target.checked; onChange(); };
    $('#setSwap').onchange = function (e) { st().swapMouse = e.target.checked; onChange(); };
    $('#btnSaveNow').onclick = function () {
      const ok = G.save();
      UI.toast(ok ? 'Game saved' : 'Could not save (storage unavailable)', ok ? 'good' : 'bad');
    };
    $('#btnReset').onclick = function () {
      UI.confirm('Reset all progress?', 'Your money, products, upgrades and store level will be erased and you will start over with $500. This cannot be undone.', 'Reset').then(function (yes) {
        if (yes) { G.reset(); $('#settings').classList.add('hidden'); UI.toast('Progress reset. Good luck, tycoon!', 'good'); }
      });
    };
  };

  // ---- Mode bar ---------------------------------------------------------
  UI.setModeBar = function (cfg) {
    const bar = $('#modeBar');
    if (!cfg) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    bar.classList.remove('hidden');
    bar.innerHTML = (cfg.img ? '<img alt="" src="' + cfg.img + '">' : '') +
      '<div class="info"><b>' + cfg.title + '</b><span>' + (cfg.sub || '') + '</span></div><div class="btns"></div>';
    const btns = $('.btns', bar);
    (cfg.buttons || []).forEach(function (b) {
      const el = document.createElement('button');
      el.className = 'btn sm ' + (b.cls || '');
      el.innerHTML = (b.icon ? ic(b.icon) : '') + '<span>' + b.label + '</span>';
      el.onclick = b.onClick;
      btns.appendChild(el);
    });
  };
})();
