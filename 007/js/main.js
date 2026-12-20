/*
 * 007 — bootstrap: save loading, graphics settings, keyboard /
 * mouse / touch input routing and click delegation.
 */
(function (D) {
  'use strict';

  function $(id) { return document.getElementById(id); }
  var UI = D.UI, Game = D.Game;

  var App = D.App = {
    store: D.Save.create(),
    nav: UI.nav,
    gfx: function () {
      var g = App.store.settings.graphics;
      return {
        particles: g.particles, shake: g.shake, extraAnims: g.extraAnims,
        dpr: { low: 1, medium: 1.5, high: 2, ultra: 3 }[g.preset],
        particleMul: { low: 0.3, medium: 0.5, high: 1, ultra: 2 }[g.preset],
        glow: g.preset === 'ultra'
      };
    },
    applyGraphics: function () {
      document.body.classList.toggle('no-anim', !App.store.settings.graphics.extraAnims);
      D.Render.resize();
    },
    refreshCoins: function (bump) {
      var c = App.store.profile.coins.toLocaleString('en-US');
      var w = App.store.profile.stats.wins;
      var wl = w.toLocaleString('en-US') + (w === 1 ? ' win' : ' wins');
      document.querySelectorAll('[data-coins]').forEach(function (el) {
        el.innerHTML = '🪙 ' + c + '<span class="wins-count">🏆 ' + wl + '</span>';
        el.setAttribute('aria-label', c + ' coins, ' + wl);
        if (bump) { el.classList.add('bump'); setTimeout(function () { el.classList.remove('bump'); }, 250); }
      });
    },
    // Every on-screen key badge is filled from the live bindings.
    refreshKeyLabels: function () {
      var s = App.store.settings;
      document.querySelectorAll('[data-key-for]').forEach(function (el) {
        var a = el.getAttribute('data-key-for');
        var k = s.keys[a];
        var m = s.mouse[a];
        el.textContent = (k ? UI.bindLabel(k) : '—') + (m ? ' / ' + D.MOUSE_BUTTONS[m].replace(' Click', '') : '');
        el.title = k ? 'Key: ' + UI.bindLabel(k) : 'Unbound — set it in Settings';
      });
    }
  };

  // ------------------------------------------------------------- key tokens
  function keyToken(e) {
    if (e.key === ' ' || e.code === 'Space') return 'Space';
    if (e.key && e.key.length === 1) return e.key.toUpperCase();
    return e.key;
  }
  function actionForKey(tok) {
    var keys = App.store.settings.keys;
    for (var i = 0; i < D.ACTION_ORDER.length; i++) if (keys[D.ACTION_ORDER[i]] === tok) return D.ACTION_ORDER[i];
    return null;
  }
  function actionForMouse(tok) {
    var m = App.store.settings.mouse;
    for (var a in m) if (m[a] === tok) return a;
    return null;
  }
  function isTyping(el) {
    if (!el) return false;
    var t = el.tagName;
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
  }

  document.addEventListener('keydown', function (e) {
    // Rebinding capture takes priority.
    if (UI.capture) {
      e.preventDefault();
      var a = UI.capture;
      UI.capture = null;
      if (e.key !== 'Escape' && e.key !== 'Tab') UI.assignKey(a, keyToken(e));
      UI.RENDER.settings();
      return;
    }
    if (isTyping(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (UI.modalOpen()) UI.closeModal();
      else if (UI.nav.current() === 'game') confirmQuit();
      else if (UI.nav.current() !== 'menu') UI.nav.back();
      return;
    }
    if (UI.modalOpen()) return;
    var action = actionForKey(keyToken(e));
    if (!action) return;
    if (UI.nav.current() === 'tutorial' && action === 'hospital' && UI.practiceActive()) {
      e.preventDefault(); if (!e.repeat) UI.practicePress('player'); return;
    }
    if (UI.nav.current() !== 'game' || !Game.active()) return;
    e.preventDefault();
    if (e.repeat) return; // holding a key never repeats an action
    // Keys don't fire while focus is on an end-screen button (Enter/Space activate it instead).
    if (!$('end').classList.contains('hidden')) return;
    Game.input(action);
  });

  // Mouse bindings apply inside the arena (and the shoot-off overlay).
  $('arena').addEventListener('mousedown', function (e) {
    if (e.target.closest('button')) return; // on-screen buttons handle their own clicks
    var a = actionForMouse('Mouse' + e.button);
    if (!a || !Game.active()) return;
    e.preventDefault();
    Game.input(a);
  });
  $('arena').addEventListener('contextmenu', function (e) { if (actionForMouse('Mouse2')) e.preventDefault(); });
  $('arena').addEventListener('auxclick', function (e) { if (actionForMouse('Mouse' + e.button)) e.preventDefault(); });

  // Hospital buttons react on pointerdown so touch/mouse reaction isn't delayed.
  ['hosp-btn', 'act-hospital'].forEach(function (id) {
    $(id).addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      Game.input('hospital');
    });
    $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.repeat) Game.input('hospital'); });
  });

  // --------------------------------------------------------- click delegation
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, [data-go]');
    if (!t) return;
    var d = t.dataset;
    if (t.closest('#modal-card') && d.m) { if (UI.modalHandler) UI.modalHandler(d.m); return; }
    if (d.go) { D.Audio.play('click'); UI.nav.go(d.go); return; }
    if (t.hasAttribute('data-back')) { D.Audio.play('click'); UI.nav.back(); return; }
    if (d.level) { D.Audio.play('click'); UI.preMatch(+d.level); return; }
    if (d.buy) { UI.buy(d.buy); return; }
    if (d.action && d.action !== 'hospital' && t.closest('#screen-game')) { Game.input(d.action); return; }
    if (d.end) { endChoice(d.end); return; }
    if (d.rebind) { UI.capture = UI.capture === d.rebind ? null : d.rebind; UI.RENDER.settings(); return; }
    if (d.tab) {
      document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('active', b === t); });
      document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-panel') === d.tab); });
      return;
    }
    if (d.preset) { UI.setPreset(d.preset); return; }
    if (d.demo) { UI.tutDemo(d.demo); return; }
    if (d.sim) { UI.tutSim(d.sim); return; }
    switch (t.id) {
      case 'btn-quit': confirmQuit(); break;
      case 'btn-restore-keys': UI.restoreKeys(); break;
      case 'btn-test-sound': D.Audio.play('win'); break;
      case 'btn-reset': confirmReset(); break;
      case 'tut-prev': UI.tutNav(-1); break;
      case 'tut-next': UI.tutNav(1); break;
      case 'practice-start': UI.practiceStart(); break;
      case 'practice-btn': UI.practicePress('player'); break;
      case 'mute-music': toggleMute('musicMuted'); break;
      case 'mute-sfx': toggleMute('sfxMuted'); break;
    }
  });
  $('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') UI.closeModal(); });

  function endChoice(choice) {
    var lv = Game.level.n;
    Game.abort();
    if (choice === 'replay') Game.start(lv);
    else UI.nav.reset(choice === 'menu' ? 'menu' : 'levels');
  }

  function confirmQuit() {
    if (!Game.active()) { UI.nav.reset('levels'); return; }
    if (Game.state.phase === 'over') { endChoice('levels'); return; }
    UI.modal('<h2>Leave this match?</h2><p>The match will end with no win and no coins. Nothing you own is lost.</p>' +
      '<div class="btn-row"><button class="btn" data-m="stay" data-autofocus>Keep playing</button>' +
      '<button class="btn" data-m="levels">Level select</button><button class="btn btn-danger" data-m="menu">Main menu</button></div>',
      function (a) {
        UI.closeModal();
        if (a === 'stay') return;
        Game.abort();
        UI.nav.reset(a === 'menu' ? 'menu' : 'levels');
      });
  }

  function confirmReset() {
    UI.modal('<h2>Reset all progress?</h2><p>This permanently deletes your coins, purchased items and redeemed codes on this device. Settings and keybinds are kept.</p>' +
      '<div class="btn-row"><button class="btn" data-m="cancel" data-autofocus>Cancel</button><button class="btn btn-danger" data-m="reset">Yes, reset everything</button></div>',
      function (a) {
        UI.closeModal();
        if (a !== 'reset') return;
        App.store.resetProgress();
        App.refreshCoins();
        UI.RENDER.settings();
        UI.toast('Progress reset. You have the free Gun, Gun Reload and Shield.');
      });
  }

  // ---------------------------------------------------------------- settings
  $('code-form').addEventListener('submit', function (e) { e.preventDefault(); UI.redeem(); });
  $('binds-table').addEventListener('change', function (e) {
    var a = e.target.getAttribute('data-mouse');
    if (a) UI.assignMouse(a, e.target.value || null);
  });
  $('left-click-select').addEventListener('change', function (e) {
    var mouse = App.store.settings.mouse;
    Object.keys(mouse).forEach(function (a) { if (mouse[a] === 'Mouse0') delete mouse[a]; });
    if (e.target.value) UI.assignMouse(e.target.value, 'Mouse0');
    else { App.store.saveSettings(); App.refreshKeyLabels(); UI.RENDER.settings(); }
  });
  [['gfx-particles', 'particles'], ['gfx-shake', 'shake'], ['gfx-anims', 'extraAnims']].forEach(function (p) {
    $(p[0]).addEventListener('change', function (e) {
      App.store.settings.graphics[p[1]] = e.target.checked;
      App.store.saveSettings(); App.applyGraphics(); UI.RENDER.settings();
    });
  });
  [['vol-music', 'music'], ['vol-sfx', 'sfx']].forEach(function (p) {
    $(p[0]).addEventListener('input', function (e) {
      App.store.settings.sound[p[1]] = (+e.target.value) / 100;
      $(p[0] + '-val').textContent = e.target.value + '%';
      D.Audio.setSettings(App.store.settings.sound);
    });
    $(p[0]).addEventListener('change', function () { App.store.saveSettings(); if (p[1] === 'sfx') D.Audio.play('reload'); });
  });
  function toggleMute(k) {
    var so = App.store.settings.sound;
    so[k] = !so[k];
    App.store.saveSettings(); D.Audio.setSettings(so); UI.RENDER.settings();
  }

  // -------------------------------------------------------------------- boot
  D.Audio.init(App.store.settings.sound);
  D.Render.init($('arena-canvas'), App.gfx);
  App.applyGraphics();
  App.refreshCoins();
  App.refreshKeyLabels();
  App.store.saveAll(); // writes back validated (repaired) data
  UI.nav.show('menu');
})(globalThis.D07 = globalThis.D07 || {});
