/*
 * 007 — menu screens: navigation, level select, shop,
 * codes, settings and tutorial.
 */
(function (D) {
  'use strict';

  var UI = {};
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function store() { return D.App.store; }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }

  // ------------------------------------------------------------ navigation
  var stack = ['menu'];
  var RENDER = {};
  UI.nav = {
    current: function () { return stack[stack.length - 1]; },
    show: function (name) {
      document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + name); });
      if (RENDER[name]) RENDER[name]();
      D.App.refreshCoins();
      if (name !== 'game' && D.Game.active() && UI.nav.current() !== 'game') { /* no-op */ }
    },
    go: function (name) {
      if (UI.nav.current() === name) return UI.nav.show(name);
      if (name === 'menu') stack = ['menu']; else stack.push(name);
      UI.nav.show(name);
    },
    back: function () {
      if (stack.length > 1) stack.pop();
      UI.nav.show(UI.nav.current());
    },
    reset: function (name) { stack = name === 'menu' ? ['menu'] : ['menu', name]; UI.nav.show(name); }
  };

  // ---------------------------------------------------------- toast / modal
  var toastTimer = 0;
  UI.toast = function (msg, isErr) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'toast' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2800);
  };

  UI.modal = function (html, onClick) {
    var m = $('modal'), c = $('modal-card');
    c.innerHTML = html;
    m.classList.remove('hidden');
    UI.modalHandler = onClick;
    var f = c.querySelector('[data-autofocus]') || c.querySelector('button');
    if (f) f.focus();
  };
  UI.closeModal = function () { $('modal').classList.add('hidden'); UI.modalHandler = null; };
  UI.modalOpen = function () { return !$('modal').classList.contains('hidden'); };

  // ------------------------------------------------------------------ menu
  function arsenalChips() {
    var f = D.Rules.createFighter(D.Shop.arsenal(store().profile));
    return f.equipped.map(function (id) {
      return '<span class="chip ok">' + D.ITEMS[id].icon + ' ' + esc(D.ITEMS[id].name) + '</span>';
    }).join('');
  }

  RENDER.menu = function () {
    var p = store().profile;
    var eq = D.Shop.arsenal(p);
    $('menu-arsenal').textContent = 'Your arsenal: ' + eq.map(function (id) { return D.ITEMS[id].name; }).join(', ');
    $('menu-hint').textContent = p.tutorialDone ? '' : 'New here? Try the Tutorial — or jump straight into Level 1.';
  };

  // ---------------------------------------------------------------- levels
  RENDER.levels = function () {
    $('levels-arsenal').innerHTML = '<b>Your arsenal (all usable every match):</b> ' + arsenalChips() +
      ' <button class="btn btn-small" data-go="shop">Get more</button>';
    $('level-groups').innerHTML = D.GROUPS.map(function (g, gi) {
      var lv = D.LEVELS.slice(g.levels[0] - 1, g.levels[1]);
      return '<div class="group-title"><h3>' + esc(g.name) + '</h3><span>Levels ' + g.levels[0] + '–' + g.levels[1] +
        ' · Hospital reactions: ' + esc(g.hospitalSpeed.toLowerCase()) + '</span></div><div class="level-grid">' +
        lv.map(function (l) {
          return '<button class="level-card g' + gi + '" data-level="' + l.n + '" type="button">' +
            '<span class="lv-num">' + l.n + '</span><span class="lv-name">' + esc(l.name) + '</span>' +
            '<span class="stars">' + '★'.repeat(Math.ceil(l.n / 4)) + '</span>' +
            '<span class="lv-reward">🪙 ' + l.reward + ' per win</span></button>';
        }).join('') + '</div>';
    }).join('');
  };

  UI.preMatch = function (n) {
    var l = D.LEVELS[n - 1];
    var ai = D.Shop.aiLoadoutFor(store(), n).map(function (id) { return D.ITEMS[id].icon + ' ' + esc(D.ITEMS[id].name); }).join(', ');
    UI.modal('<h2>Level ' + n + ': ' + esc(l.name) + '</h2>' +
      '<div class="kv"><b>Group</b><span>' + l.group + '</span><b>Hospital AI</b><span>' + l.hospitalSpeed + '</span>' +
      '<b>Reward</b><span class="price">🪙 ' + l.reward + ' coins per win</span><b>AI arsenal</b><span>' + ai + '</span></div>' +
      '<p><b>Your arsenal — every item is usable this match:</b></p><div class="fc-row">' + arsenalChips() + '</div>' +
      '<div class="btn-row"><button class="btn" data-m="cancel">Cancel</button><button class="btn" data-m="shop">🛒 Shop</button>' +
      '<button class="btn btn-primary" data-m="start" data-autofocus>▶ Start Match</button></div>',
      function (act) {
        if (act === 'start') { UI.closeModal(); D.Game.start(n); }
        else if (act === 'shop') { UI.closeModal(); UI.nav.go('shop'); }
        else UI.closeModal();
      });
  };

  // ------------------------------------------------------------------ shop
  RENDER.shop = function () {
    var p = store().profile;
    $('shop-grid').innerHTML = D.PRODUCTS.map(function (pr) {
      var all = D.Shop.ownsAll(p, pr);
      var cost = D.Shop.effectivePrice(p, pr.id);
      var priceHtml = pr.price === 0 ? 'FREE' : (!all && cost !== pr.price
        ? '<s>🪙 ' + fmt(pr.price) + '</s> 🪙 ' + fmt(cost) : '🪙 ' + fmt(pr.price));
      var contents = pr.items.map(function (id) {
        return '<span class="chip ' + (p.owned[id] ? 'ok' : '') + '">' + D.ITEMS[id].icon + ' ' + esc(D.ITEMS[id].name) +
          (p.owned[id] ? ' ✓' : '') + '</span>';
      }).join(' ');
      var note = !all && cost !== pr.price ? '<p class="item-desc">Credit applied for parts you already own.</p>' : '';
      return '<div class="item-card ' + (all ? 'owned' : '') + '">' +
        '<div class="item-head"><span class="item-icon">' + D.ITEMS[pr.items[0]].icon + '</span><div><div class="item-name">' + esc(pr.name) + '</div>' +
        '<div class="price">' + priceHtml + '</div></div></div>' +
        '<p class="item-desc">' + esc(pr.desc) + '</p><div>' + contents + '</div>' + note +
        '<div><span class="status ' + (all ? 'owned' : 'locked') + '">' + (all ? 'OWNED' : 'NOT OWNED') + '</span></div>' +
        '<div class="card-actions">' + (all ? '<span class="muted small">Ready in every match</span>'
          : '<button class="btn btn-primary" data-buy="' + pr.id + '"' + (p.coins < cost ? ' aria-disabled="true"' : '') + '>Buy for 🪙 ' + fmt(cost) + '</button>') +
        '</div></div>';
    }).join('');
  };

  UI.buy = function (id) {
    var pr = D.Shop.product(id);
    var cost = D.Shop.effectivePrice(store().profile, id);
    if (store().profile.coins < cost) { var r0 = D.Shop.buy(store(), id); UI.toast(r0.msg, true); D.Audio.play('error'); return; }
    UI.modal('<h2>Buy ' + esc(pr.name) + '?</h2><p>This costs <b class="price">🪙 ' + fmt(cost) + '</b>. You have 🪙 ' + fmt(store().profile.coins) + '.</p>' +
      '<div class="btn-row"><button class="btn" data-m="cancel">Cancel</button><button class="btn btn-primary" data-m="ok" data-autofocus>Confirm purchase</button></div>',
      function (a) {
        UI.closeModal();
        if (a !== 'ok') return;
        var r = D.Shop.buy(store(), id);
        UI.toast(r.msg, !r.ok);
        D.Audio.play(r.ok ? 'buy' : 'error');
        D.App.refreshCoins(r.ok);
        RENDER.shop();
      });
  };

  // ----------------------------------------------------------------- codes
  var codesTimer = 0;
  RENDER.codes = function () {
    var red = Object.keys(store().codes);
    var left = D.Shop.repeatTimeLeft(store(), D.CODES.GOD);
    $('code-history').innerHTML = (red.length
      ? '<p class="small"><b>Redeemed on this profile:</b> ' + red.map(function (c) { return '<span class="chip ok">' + esc(c) + ' ✓</span>'; }).join(' ') + '</p>' : '') +
      (left ? '<p class="small code-msg ok">⏱ 0308 can be redeemed again for ' + D.Shop.fmtLeft(left) + '.</p>' : '');
    // Keep the countdown live while this screen is open.
    clearTimeout(codesTimer);
    if (left) codesTimer = setTimeout(function () { if (UI.nav.current() === 'codes') RENDER.codes(); }, 1000);
  };
  UI.redeem = function () {
    var input = $('code-input');
    var r = D.Shop.redeem(store(), input.value);
    var msg = $('code-msg');
    msg.textContent = r.msg;
    msg.className = 'code-msg ' + (r.ok ? 'ok' : 'err');
    D.Audio.play(r.ok ? 'redeem' : 'error');
    if (r.ok) { input.value = ''; D.App.refreshCoins(true); }
    RENDER.codes();
  };

  // -------------------------------------------------------------- settings
  var GFX_DESC = {
    low: 'Low: no particles, no shake, no extra animation, 1× resolution. Best for older phones and computers.',
    medium: 'Medium: fewer particles, screen shake, simple animation, up to 1.5× resolution.',
    high: 'High: full particles, shake and animations, up to 2× resolution.',
    ultra: 'Ultra: double particles, glow effects and full device resolution.'
  };
  UI.PRESETS = {
    low: { particles: false, shake: false, extraAnims: false },
    medium: { particles: true, shake: true, extraAnims: false },
    high: { particles: true, shake: true, extraAnims: true },
    ultra: { particles: true, shake: true, extraAnims: true }
  };
  UI.capture = null;

  function bindLabel(tok) {
    if (!tok) return 'Unbound';
    return D.MOUSE_BUTTONS[tok] || (tok === ' ' ? 'Space' : tok);
  }
  UI.bindLabel = bindLabel;

  RENDER.settings = function () {
    var s = store().settings;
    $('binds-table').querySelector('tbody').innerHTML = D.ACTION_ORDER.map(function (a) {
      var k = s.keys[a];
      var capturing = UI.capture === a;
      var mouseOpts = '<option value="">None</option>' + Object.keys(D.MOUSE_BUTTONS).map(function (m) {
        return '<option value="' + m + '"' + (s.mouse[a] === m ? ' selected' : '') + '>' + D.MOUSE_BUTTONS[m] + '</option>';
      }).join('');
      return '<tr><td>' + D.ACTIONS[a].icon + ' ' + esc(D.ACTIONS[a].label) + '</td>' +
        '<td><button class="btn btn-small bind-btn' + (capturing ? ' capturing' : '') + (!k ? ' unbound' : '') + '" data-rebind="' + a + '">' +
        (capturing ? 'Press a key…' : esc(bindLabel(k))) + '</button></td>' +
        '<td><select data-mouse="' + a + '" aria-label="Mouse button for ' + esc(D.ACTIONS[a].label) + '">' + mouseOpts + '</select></td></tr>';
    }).join('');
    var left = Object.keys(s.mouse).filter(function (a) { return s.mouse[a] === 'Mouse0'; })[0] || '';
    $('left-click-select').innerHTML = '<option value="">Nothing</option>' + D.ACTION_ORDER.map(function (a) {
      return '<option value="' + a + '"' + (left === a ? ' selected' : '') + '>' + esc(D.ACTIONS[a].label) + '</option>';
    }).join('');
    var g = s.graphics;
    document.querySelectorAll('#gfx-presets button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-preset') === g.preset); });
    var base = UI.PRESETS[g.preset];
    var custom = base.particles !== g.particles || base.shake !== g.shake || base.extraAnims !== g.extraAnims;
    $('gfx-desc').textContent = GFX_DESC[g.preset] + (custom ? ' (Customized with the toggles below.)' : '');
    $('gfx-particles').checked = g.particles; $('gfx-shake').checked = g.shake; $('gfx-anims').checked = g.extraAnims;
    var so = s.sound;
    $('vol-music').value = Math.round(so.music * 100); $('vol-music-val').textContent = Math.round(so.music * 100) + '%';
    $('vol-sfx').value = Math.round(so.sfx * 100); $('vol-sfx-val').textContent = Math.round(so.sfx * 100) + '%';
    $('mute-music').textContent = so.musicMuted ? '🔇 Unmute' : '🔈 Mute';
    $('mute-sfx').textContent = so.sfxMuted ? '🔇 Unmute' : '🔈 Mute';
    var p = store().profile;
    $('data-summary').textContent = 'Coins: ' + fmt(p.coins) + ' · Items owned: ' + Object.keys(p.owned).length +
      ' · Wins: ' + p.stats.wins + ' · Losses: ' + p.stats.losses + ' · Codes redeemed: ' + Object.keys(store().codes).length;
  };

  function warn(text) {
    var w = $('bind-warning');
    if (!text) { w.classList.add('hidden'); return; }
    w.textContent = text; w.classList.remove('hidden');
  }

  // Assign a key token to an action. A key already used elsewhere is moved,
  // leaving the other action unbound (never two actions on one key).
  UI.assignKey = function (action, tok) {
    var keys = store().settings.keys;
    var clash = D.ACTION_ORDER.filter(function (a) { return a !== action && keys[a] === tok; })[0];
    if (clash) {
      keys[clash] = null;
      warn('⚠️ "' + bindLabel(tok) + '" was already used by ' + D.ACTIONS[clash].label + '. It is now bound to ' +
        D.ACTIONS[action].label + ', and ' + D.ACTIONS[clash].label + ' is unbound — give it a new key.');
    } else {
      var unbound = D.ACTION_ORDER.filter(function (a) { return !keys[a]; });
      warn(unbound.length && unbound.indexOf(action) === -1 ? '⚠️ Still unbound: ' + unbound.map(function (a) { return D.ACTIONS[a].label; }).join(', ') : '');
    }
    keys[action] = tok;
    store().saveSettings();
    D.App.refreshKeyLabels();
  };

  UI.assignMouse = function (action, tok) {
    var mouse = store().settings.mouse;
    if (!tok) delete mouse[action];
    else {
      var clash = Object.keys(mouse).filter(function (a) { return a !== action && mouse[a] === tok; })[0];
      if (clash) {
        delete mouse[clash];
        warn('⚠️ ' + D.MOUSE_BUTTONS[tok] + ' moved from ' + D.ACTIONS[clash].label + ' to ' + D.ACTIONS[action].label + '.');
      } else warn('');
      mouse[action] = tok;
    }
    store().saveSettings();
    D.App.refreshKeyLabels();
    RENDER.settings();
  };

  UI.restoreKeys = function () {
    store().settings.keys = Object.assign({}, D.DEFAULT_KEYS);
    store().settings.mouse = {};
    store().saveSettings();
    warn('');
    UI.toast('Default controls restored.');
    D.App.refreshKeyLabels();
    RENDER.settings();
  };

  UI.setPreset = function (preset) {
    var g = store().settings.graphics;
    g.preset = preset;
    Object.assign(g, UI.PRESETS[preset]);
    store().saveSettings(); D.App.applyGraphics(); RENDER.settings();
  };

  // --------------------------------------------------------------- tutorial
  var tutStep = 0;
  var practice = null;

  function demoState(p, a, setup) {
    var s = D.Rules.createMatch(1, D.EQUIPPABLE, D.EQUIPPABLE);
    if (setup) setup(s);
    return s;
  }
  function runDemo(label, pAct, aAct, setup) {
    var s = demoState(pAct, aAct, setup);
    var r = D.Rules.resolveTurn(s, pAct, aAct);
    var txt = D.Game.describe(r.events).text;
    return '<b>' + esc(label) + ':</b> ' + esc(txt);
  }

  var DEMOS = {
    gun: [
      ['Shoot unloaded', function () { var v = D.Rules.validateAction(D.Rules.createFighter(['gun']), 'gunShot'); return '<b>Shoot without loading:</b> ' + esc(v.reason) + ' Nothing happens — no turn used.'; }],
      ['Load, then shoot', function () {
        var s = D.Rules.createMatch(1, ['gun', 'shield'], ['gun', 'shield']);
        var r1 = D.Rules.resolveTurn(s, 'gunLoad', 'gunLoad');
        var r2 = D.Rules.resolveTurn(r1.state, 'gunShot', 'gunLoad');
        return '<b>Turn 1:</b> ' + esc(D.Game.describe(r1.events).text) + '<br><b>Turn 2:</b> ' + esc(D.Game.describe(r2.events).text);
      }]
    ],
    shield: [
      ['Gun vs Shield', function () { return runDemo('Gun vs Shield', 'gunShot', 'shield', function (s) { s.player.loaded.gun = 1; }); }],
      ['Gun vs nothing', function () { return runDemo('Gun vs a reloading AI', 'gunShot', 'gunLoad', function (s) { s.player.loaded.gun = 1; }); }]
    ],
    mirror: [
      ['Laser vs Shield', function () { return runDemo('Laser vs Shield', 'laserShot', 'shield', function (s) { s.player.loaded.laser = 1; }); }],
      ['Laser vs Mirror', function () { return runDemo('Laser vs Mirror', 'laserShot', 'mirror', function (s) { s.player.loaded.laser = 1; }); }]
    ],
    potion: [
      ['Potion vs Shield', function () { return runDemo('Potion vs Shield', 'potion', 'shield', function (s) { s.player.loaded.potion = 1; }); }],
      ['Potion vs Mirror', function () { return runDemo('Potion vs Mirror', 'potion', 'mirror', function (s) { s.player.loaded.potion = 1; }); }],
      ['Potion vs Mask', function () { return runDemo('Potion vs Potion Mask', 'potion', 'mask', function (s) { s.player.loaded.potion = 1; }); }]
    ],
    freeze: [
      ['Freeze hits', function () {
        var s = demoState(); s.player.loaded.freeze = 1; s.player.loaded.gun = 1;
        var r1 = D.Rules.resolveTurn(s, 'freezeShot', 'gunLoad');
        var opts = D.Rules.availableActions(r1.state.ai).map(function (a) { return D.ACTIONS[a].label; });
        return '<b>Freeze Ray vs reloading AI:</b> ' + esc(D.Game.describe(r1.events).text) + '<br><b>AI can now only choose:</b> ' + esc(opts.join(', '));
      }],
      ['Freeze vs Shield', function () { return runDemo('Freeze Ray vs Shield', 'freezeShot', 'shield', function (s) { s.player.loaded.freeze = 1; }); }],
      ['Freeze vs Mirror', function () { return runDemo('Freeze Ray vs Mirror', 'freezeShot', 'mirror', function (s) { s.player.loaded.freeze = 1; }); }]
    ]
  };

  var TUT = [
    { t: '1. Choose a level', b: '<p>Press <b>Play</b> to see all 20 levels in four groups: <b>Beginners</b>, <b>Strategists</b>, <b>Experts</b> and <b>Legend Age</b>. Every level is open from the start — the number only sets how smart and fast the AI is.</p><p>Each win pays <b>10 + 5 × (level − 1)</b> coins: Level 1 pays 10, Level 20 pays 105, every time.</p>', go: ['levels', '▶ Open Levels'] },
    { t: '2. Your arsenal', b: '<p>Every weapon and defense you own is available in <b>every</b> match — mix them however you like, turn by turn. Each weapon comes with its reload ability. You start with the free <b>Gun</b>, <b>Gun Reload</b> and <b>Shield</b>; buy more in the Shop.</p>', go: ['shop', '🛒 Open Shop'] },
    { t: '3. Simultaneous turns', b: '<p>Each turn, you and the AI choose at the <b>same time</b>. The AI locks in its move before seeing yours, then both are revealed together and resolved by the rules.</p><p>Invalid moves (like shooting an empty gun) are simply rejected with a message — <b>no turn is used, no penalty</b>.</p>', demo: 'sim' },
    { t: '4. Shooting the Gun', b: '<p>Press <b>Gun Shot</b> <kbd data-key-for="gunShot"></kbd> to fire. A hit on an unprotected opponent wins the match instantly.</p>', demo: 'gun' },
    { t: '5. Reload before EVERY shot', b: '<p>Every ammo weapon holds one charge. Use <b>Gun Load</b> <kbd data-key-for="gunLoad"></kbd> on one turn, then shoot on a later turn. Firing spends the charge, so you must reload again. You can\'t reload and shoot on the same turn.</p><p>Watch the <b>LOADED / empty</b> markers on both fighters — reloads are public, so you can read when the AI is armed.</p>', demo: 'gun' },
    { t: '6. Shield blocks the Gun', b: '<p><b>Shield</b> <kbd data-key-for="shield"></kbd> blocks the normal Gun and the Freeze Ray — but only on the turn you choose it. It does <b>not</b> stop the Laser Gun or the Potion.</p>', demo: 'shield' },
    { t: '7. Mirror beats the Laser', b: '<p>The <b>Laser Gun</b> <kbd data-key-for="laserShot"></kbd> burns through a Shield. The <b>Mirror</b> <kbd data-key-for="mirror"></kbd> is the only defense that counters it. A Mirror reflects the shot <b>back at the shooter</b>, who gets hit instead. It reflects the Gun, Potion and Freeze Ray too.</p>', demo: 'mirror' },
    { t: '8. Potion', b: '<p>The <b>Potion</b> <kbd data-key-for="potion"></kbd> (load with <kbd data-key-for="potionLoad"></kbd>) passes straight through a Shield. A <b>Mirror</b> or the <b>Potion Mask</b> <kbd data-key-for="mask"></kbd> stops it. The whole Potion bundle is just 100 coins.</p>', demo: 'potion' },
    { t: '9. Freeze Ray', b: '<p>Load with <kbd data-key-for="freezeLoad"></kbd>, fire with <kbd data-key-for="freezeShot"></kbd>. A hit doesn\'t eliminate — it <b>freezes</b> the opponent for one turn: they can still defend, but cannot attack. Shield blocks it, Mirror deflects it.</p><p>Plan ahead: load the Freeze Ray and the Gun, freeze them, then go for the Gun shot while they can\'t fire back.</p>', demo: 'freeze' },
    { t: '10. Hospital shoot-off', b: '<p>If you <b>both shoot on the same turn</b>, nothing lands yet — a Hospital shoot-off starts. Wait for <b>NOW!</b> then press <b>Hospital</b> <kbd data-key-for="hospital"></kbd> (or tap the big button). Whoever presses first wins the match. If nobody presses in time, it\'s a draw and the duel continues.</p><p>Beginner AIs react very, very slowly; Legend Age AIs are fast.</p>', demo: 'hospital' },
    { t: '11. Coins and the Shop', b: '<p>Win levels to earn coins, then spend them in the <b>Shop</b>. Everything is permanent. Bundles grant every item inside, and you\'re never charged twice for something you already own.</p><ul><li>Potion + Reload + Mask — 100</li><li>Mirror — 80</li><li>Freeze Ray + Reload — 390</li><li>Laser Gun + Reload — 400</li><li>Laser Gun + Reload + Mirror — 460</li><li>God Staff — 25,000 (no reloading, can never be blocked, instant win on a hit)</li></ul>', go: ['shop', '🛒 Open Shop'] },
    { t: '12. Redeem codes', b: '<p>Open <b>Codes</b> from the main menu or the Shop, type a code and press Redeem. Codes ignore capital letters and extra spaces, and each one works once per profile.</p>', go: ['codes', '🎟️ Open Codes'] },
    { t: '13. Customize your keys', b: '<p>In <b>Settings → Controls</b>, click any key to rebind it, choose mouse buttons for actions, or pick what a left-click in the arena does. Every key is always shown on the in-game buttons. <b>Restore Default Controls</b> puts everything back.</p><p>You\'re ready — good luck, agent!</p>', go: ['settings', '⚙️ Open Settings'] }
  ];

  RENDER.tutorial = function () {
    var st = TUT[tutStep];
    stopPractice();
    $('tut-progress').innerHTML = '<div style="width:' + ((tutStep + 1) / TUT.length * 100) + '%"></div>';
    $('tut-title').textContent = st.t;
    $('tut-body').innerHTML = st.b;
    $('tut-count').textContent = (tutStep + 1) + ' / ' + TUT.length;
    $('tut-prev').disabled = tutStep === 0;
    $('tut-next').textContent = tutStep === TUT.length - 1 ? '✓ Finish' : 'Next →';
    var demo = '';
    if (st.go) demo = '<button class="btn" data-go="' + st.go[0] + '">' + st.go[1] + '</button>';
    if (st.demo === 'sim') {
      demo = '<div class="demo-box"><p class="small muted">Try it — pick a move. The AI has already locked its choice.</p><div class="demo-buttons">' +
        ['gunLoad', 'shield', 'wait'].map(function (a) { return '<button class="btn btn-small" data-sim="' + a + '">' + D.ACTIONS[a].icon + ' ' + D.ACTIONS[a].label + '</button>'; }).join('') +
        '</div><div class="demo-out" id="demo-out"></div></div>';
    } else if (st.demo === 'hospital') {
      demo = '<div class="demo-box"><div class="demo-buttons"><button class="btn btn-primary" id="practice-start">▶ Practice vs Level 1 AI</button>' +
        '<button class="btn btn-small" id="practice-btn" disabled>🏥 HOSPITAL <kbd data-key-for="hospital"></kbd></button></div><div class="demo-out" id="demo-out"></div></div>';
    } else if (st.demo && DEMOS[st.demo]) {
      demo = '<div class="demo-box"><p class="small muted">Try it — these run the real combat rules.</p><div class="demo-buttons">' +
        DEMOS[st.demo].map(function (d, i) { return '<button class="btn btn-small" data-demo="' + st.demo + ':' + i + '">' + esc(d[0]) + '</button>'; }).join('') +
        '</div><div class="demo-out" id="demo-out"></div></div>';
    }
    $('tut-demo').innerHTML = demo;
    D.App.refreshKeyLabels();
  };

  UI.tutNav = function (dir) {
    if (dir > 0 && tutStep === TUT.length - 1) {
      store().profile.tutorialDone = true; store().saveProfile();
      UI.toast('Tutorial complete! Pick a level to play.');
      tutStep = 0; UI.nav.reset('levels'); return;
    }
    tutStep = Math.max(0, Math.min(TUT.length - 1, tutStep + dir));
    RENDER.tutorial();
  };

  UI.tutDemo = function (key) {
    var parts = key.split(':');
    $('demo-out').innerHTML = DEMOS[parts[0]][+parts[1]][1]();
    D.Audio.play('click');
  };

  UI.tutSim = function (pAct) {
    var s = D.Rules.createMatch(1, ['gun', 'shield'], ['gun', 'shield']);
    s.ai.loaded.gun = Math.random() < 0.5 ? 1 : 0;
    var aiAct = D.AI.createBrain(3).choose(s); // locked in before your choice is read
    var r = D.Rules.resolveTurn(s, pAct, aiAct);
    $('demo-out').innerHTML = 'You chose <b>' + D.ACTIONS[pAct].label + '</b>, AI chose <b>' + D.ACTIONS[aiAct].label + '</b>' +
      (s.ai.loaded.gun ? ' (it was loaded)' : '') + '. ' + esc(D.Game.describe(r.events).text);
  };

  function stopPractice() {
    if (practice) { practice.timers.forEach(clearTimeout); practice = null; }
  }
  UI.practiceStart = function () {
    stopPractice();
    var brain = D.AI.createBrain(1);
    practice = { armed: false, done: false, timers: [] };
    var out = $('demo-out'), btn = $('practice-btn');
    out.textContent = 'Both fired! Get ready…'; btn.disabled = false; btn.classList.remove('btn-primary');
    D.Audio.play('alarm');
    practice.timers.push(setTimeout(function () {
      practice.armed = true; practice.goAt = performance.now();
      out.textContent = 'NOW! Press HOSPITAL!'; btn.classList.add('btn-primary'); D.Audio.play('go');
      var d = brain.reactionDelay();
      if (d !== null) practice.timers.push(setTimeout(function () { UI.practicePress('ai'); }, d));
      practice.timers.push(setTimeout(function () { UI.practicePress(null); }, D.RULES.HOSPITAL_WINDOW_MS));
    }, 900 + Math.random() * 600));
  };
  UI.practicePress = function (who) {
    if (!practice || practice.done) return;
    if (!practice.armed) { if (who === 'player') $('demo-out').textContent = 'Not yet… wait for NOW!'; return; }
    practice.done = true;
    var ms = Math.round(performance.now() - practice.goAt);
    practice.timers.forEach(clearTimeout);
    $('practice-btn').classList.remove('btn-primary');
    $('demo-out').textContent = who === 'player' ? '✅ You pressed first in ' + ms + ' ms — you\'d win the match!'
      : who === 'ai' ? '❌ The AI pressed first (' + ms + ' ms). Try again!' : 'Nobody pressed — that\'s a draw; the duel would continue.';
    D.Audio.play(who === 'player' ? 'win' : who === 'ai' ? 'lose' : 'draw');
  };
  UI.practiceActive = function () { return !!practice && UI.nav.current() === 'tutorial'; };

  UI.RENDER = RENDER;
  D.UI = UI;
})(globalThis.D07 = globalThis.D07 || {});
