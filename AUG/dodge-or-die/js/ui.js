/* DODGE OR DIE — menus, shop, settings, HUD and results (DOM layer). */
(function (DOD) {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var UI = {
    current: null,
    stack: [],
    shopSel: 'default',
    lockerSel: 'default',
    confirmBuy: null,
    hudCache: { time: '', pts: '' },
  };

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------
  UI.init = function () {
    var self = this;
    this.thumbs = DOD.Preview.thumbnails(192);
    this.buildDifficulty();
    this.buildSettings();

    document.getElementById('ui').addEventListener('click', function (e) {
      var el = e.target.closest('[data-action]');
      if (!el) return;
      DOD.Audio.unlock();
      self.action(el.getAttribute('data-action'), el);
    });
    // hover blips on buttons
    document.getElementById('ui').addEventListener('pointerover', function (e) {
      var el = e.target.closest('.btn, .diff-card, .av-card, .seg, .tab');
      if (el && el !== self._lastHover) { self._lastHover = el; DOD.Audio.hover(); }
    });
    $('#hud-pause').addEventListener('click', function () { DOD.Game.pause(); });
    $('#shop-action').addEventListener('click', function () { self.shopAction(); });
    $('#locker-action').addEventListener('click', function () { self.lockerAction(); });
    this.setupTouch();
    this.setupRedeem();
    this.refreshPoints();
    this.refreshEquipped();
    this.show('menu', true);
    if (!DOD.Save.persistent) this.toast('Saving is blocked by this browser — progress lasts this session only.', 'bad', 5000);
  };

  UI.action = function (a, el) {
    var G = DOD.Game;
    switch (a) {
      case 'play': DOD.Audio.click(); this.show('difficulty'); break;
      case 'shop': DOD.Audio.click(); this.show('shop'); break;
      case 'settings': DOD.Audio.click(); this.show('settings'); break;
      case 'bests': DOD.Audio.click(); this.show('bests'); break;
      case 'back': DOD.Audio.back(); this.back(); break;
      case 'locker': DOD.Audio.click(); this.show('locker', false, true); break;
      case 'shop-from-locker': DOD.Audio.click(); this.show('shop', false, true); break;
      case 'locker-from-diff': DOD.Audio.click(); this.show('locker'); break;
      case 'start': DOD.Audio.click(); G.startRun(el.getAttribute('data-diff')); break;
      case 'resume': DOD.Audio.click(); G.resume(); break;
      case 'restart': DOD.Audio.click(); G.restartFromPause(); break;
      case 'pause-menu': DOD.Audio.back(); G.quitToMenu(); break;
      case 'again': DOD.Audio.click(); G.playAgain(); break;
      case 'results-menu': DOD.Audio.back(); G.quitToMenu(); break;
      case 'gfx': DOD.Audio.click(); this.setGraphics(el.getAttribute('data-gfx')); break;
      case 'redeem': DOD.Audio.click(); this.openRedeem(); break;
    }
  };

  // ---------------------------------------------------------------------------
  // Screen management
  // ---------------------------------------------------------------------------
  UI.show = function (name, reset, replace) {
    if (reset) this.stack = [];
    else if (this.current && !replace && this.current !== name) this.stack.push(this.current);
    this.current = name;
    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.getAttribute('data-screen') === name); });
    var inMenus = ['menu', 'difficulty', 'shop', 'locker', 'settings', 'bests'].indexOf(name) >= 0;
    $('#hud').classList.toggle('hidden', inMenus);
    if (inMenus) { $('#countdown').classList.add('hidden'); $('#touch-controls').classList.add('hidden'); }
    DOD.Preview.detach();
    this.confirmBuy = null;
    $('#redeem-modal').classList.add('hidden');
    if (name === 'difficulty') this.renderDifficulty();
    if (name === 'shop') { this.renderShop(); DOD.Preview.attach($('#shop-preview')); DOD.Preview.show(this.shopSel); }
    if (name === 'locker') {
      if (!DOD.Save.owns(this.lockerSel)) this.lockerSel = DOD.Save.data.equipped;
      this.renderLocker(); DOD.Preview.attach($('#locker-preview')); DOD.Preview.show(this.lockerSel);
    }
    if (name === 'settings') this.renderSettings();
    if (name === 'bests') this.renderBests();
    if (name === 'menu') { this.refreshPoints(); this.refreshEquipped(); }
    var focusEl = $('[data-screen="' + name + '"] .btn, [data-screen="' + name + '"] .diff-card');
    if (focusEl && name !== 'menu') try { focusEl.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  };

  UI.back = function () {
    var prev = this.stack.pop() || 'menu';
    this.show(prev, prev === 'menu', true);
  };

  UI.showMenu = function () {
    $('#hud').classList.add('hidden');
    DOD.Game.snapCamera = false;
    this.show('menu', true);
  };

  // ---------------------------------------------------------------------------
  // Points / equipped
  // ---------------------------------------------------------------------------
  UI.refreshPoints = function (bump) {
    var txt = DOD.formatPoints(DOD.Save.data.points);
    $$('.js-points').forEach(function (el) {
      el.textContent = txt;
      if (bump) { var pill = el.parentNode; pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); }
    });
  };

  UI.refreshEquipped = function () {
    var def = DOD.avatarById(DOD.Save.data.equipped);
    var thumb = this.thumbs && this.thumbs[def.id];
    $$('.js-equipped-name').forEach(function (el) { el.textContent = def.name; });
    $$('.js-equipped-thumb').forEach(function (el) { if (thumb) el.src = thumb; el.alt = def.name; });
  };

  // ---------------------------------------------------------------------------
  // Difficulty
  // ---------------------------------------------------------------------------
  UI.buildDifficulty = function () {
    var grid = $('#diff-grid');
    var skulls = { easy: '💀', medium: '💀💀', hard: '💀💀💀', impossible: '💀💀💀💀' };
    grid.innerHTML = DOD.DIFFICULTY_ORDER.map(function (id) {
      var d = DOD.DIFFICULTIES[id];
      return '<button class="diff-card" data-action="start" data-diff="' + id + '" style="--c:' + d.color + '">' +
        '<span class="dname">' + d.name + '</span>' +
        '<span class="dmult">×' + d.multiplier + ' POINTS</span>' +
        '<span class="dskulls">' + skulls[id] + '</span>' +
        '<span class="dblurb">' + d.blurb + '</span>' +
        '<span class="dbest">Best: <b class="js-best-' + id + '">—</b></span>' +
        '<span class="dgo">START ▶</span>' +
        '</button>';
    }).join('');
  };

  UI.renderDifficulty = function () {
    DOD.DIFFICULTY_ORDER.forEach(function (id) {
      var ms = DOD.Save.data.bests[id];
      var el = $('.js-best-' + id);
      if (el) el.textContent = ms > 0 ? DOD.formatTime(ms) : '—';
    });
    this.refreshPoints();
    this.refreshEquipped();
  };

  // ---------------------------------------------------------------------------
  // Shop
  // ---------------------------------------------------------------------------
  UI.cardHTML = function (def, mode, selected) {
    var S = DOD.Save;
    var owned = S.owns(def.id), equipped = S.data.equipped === def.id;
    var tag;
    if (equipped) tag = '<span class="av-tag equipped">EQUIPPED</span>';
    else if (owned) tag = '<span class="av-tag owned">' + (mode === 'shop' ? 'OWNED' : 'EQUIP') + '</span>';
    else if (def.price === 0) tag = '<span class="av-tag owned">FREE</span>';
    else tag = '<span class="av-tag price' + (S.data.points < def.price ? ' cant' : '') + '">★ ' + DOD.formatPoints(def.price) + '</span>';
    return '<button class="av-card tier-' + def.tier + (owned ? '' : ' locked') + (selected ? ' selected' : '') + '" data-id="' + def.id + '">' +
      '<img src="' + (this.thumbs[def.id] || '') + '" alt="' + def.name + '">' +
      (owned ? '' : '<span class="lock">🔒</span>') +
      '<span class="av-name">' + def.name + '</span>' + tag + '</button>';
  };

  UI.renderShop = function () {
    var self = this;
    var grid = $('#shop-grid');
    grid.innerHTML = DOD.AVATARS.map(function (d) { return self.cardHTML(d, 'shop', d.id === self.shopSel); }).join('');
    $$('.av-card', grid).forEach(function (c) {
      c.addEventListener('click', function () {
        self.shopSel = c.getAttribute('data-id'); self.confirmBuy = null;
        DOD.Audio.click(); self.renderShop(); DOD.Preview.show(self.shopSel);
      });
    });
    this.renderInfo($('#screen-shop'), this.shopSel, 'shop');
    this.refreshPoints();
  };

  UI.renderInfo = function (screen, id, mode) {
    var def = DOD.avatarById(id), S = DOD.Save;
    var owned = S.owns(id), equipped = S.data.equipped === id;
    $('.js-name', screen).textContent = def.name;
    $('.js-desc', screen).textContent = def.desc;
    $('.js-tier', screen).textContent = def.tier + (def.price ? ' · ★ ' + DOD.formatPoints(def.price) : ' · Free');
    var st = $('.js-status', screen);
    st.className = 'status js-status ' + (equipped ? 'equipped' : owned ? 'owned' : 'locked');
    st.textContent = equipped ? 'EQUIPPED' : owned ? 'OWNED' : 'LOCKED';
    if (mode !== 'shop') return;
    var price = $('.js-price', screen), btn = $('#shop-action');
    btn.disabled = false;
    if (owned) {
      price.innerHTML = '';
      btn.className = 'btn btn-wide ' + (equipped ? 'btn-dark' : 'btn-green');
      btn.textContent = equipped ? '✔ EQUIPPED' : 'EQUIP';
      btn.disabled = equipped;
    } else {
      var short = def.price - S.data.points;
      price.innerHTML = '★ ' + DOD.formatPoints(def.price) + (short > 0 ? '<span class="need">You need ' + DOD.formatPoints(short) + ' more points</span>' : '');
      if (short > 0) {
        btn.className = 'btn btn-wide btn-dark'; btn.textContent = '🔒 NOT ENOUGH POINTS'; btn.disabled = true;
      } else if (this.confirmBuy === id) {
        btn.className = 'btn btn-wide btn-green'; btn.textContent = 'CONFIRM — SPEND ★ ' + DOD.formatPoints(def.price);
      } else {
        btn.className = 'btn btn-wide btn-yellow'; btn.textContent = 'BUY FOR ★ ' + DOD.formatPoints(def.price);
      }
    }
  };

  UI.shopAction = function () {
    var id = this.shopSel, S = DOD.Save, def = DOD.avatarById(id);
    DOD.Audio.unlock();
    if (S.owns(id)) {
      if (S.equip(id)) { DOD.Audio.equip(); DOD.Game.player.setAvatar(id); this.toast(def.name + ' equipped!', 'good'); }
    } else if (S.data.points < def.price) {
      DOD.Audio.error();
    } else if (this.confirmBuy !== id) {
      this.confirmBuy = id; DOD.Audio.click();
      var self = this;
      clearTimeout(this._confirmTimer);
      this._confirmTimer = setTimeout(function () { if (self.confirmBuy === id) { self.confirmBuy = null; if (self.current === 'shop') self.renderInfo($('#screen-shop'), self.shopSel, 'shop'); } }, 4000);
    } else {
      this.confirmBuy = null;
      if (S.buy(id)) {
        DOD.Audio.buy();
        this.toast('Unlocked ' + def.name + '! Equip it any time.', 'good');
        this.refreshPoints(true);
        DOD.Preview.pop = 1;
      } else { DOD.Audio.error(); }
    }
    this.renderShop();
  };

  // ---------------------------------------------------------------------------
  // Locker (inventory / equip)
  // ---------------------------------------------------------------------------
  UI.renderLocker = function () {
    var self = this;
    var grid = $('#locker-grid');
    var owned = DOD.AVATARS.filter(function (d) { return DOD.Save.owns(d.id); });
    grid.innerHTML = owned.map(function (d) { return self.cardHTML(d, 'locker', d.id === self.lockerSel); }).join('') +
      (owned.length < DOD.AVATARS.length ? '<button class="av-card" data-action="shop-from-locker"><img alt="" src="' + this.thumbs.default + '" style="filter:grayscale(1) brightness(0.4)"><span class="av-name">+ ' + (DOD.AVATARS.length - owned.length) + ' more</span><span class="av-tag price">Visit Shop</span></button>' : '');
    $$('.av-card[data-id]', grid).forEach(function (c) {
      c.addEventListener('click', function () {
        self.lockerSel = c.getAttribute('data-id');
        DOD.Audio.click(); self.renderLocker(); DOD.Preview.show(self.lockerSel);
      });
    });
    this.renderInfo($('#screen-locker'), this.lockerSel, 'locker');
    var btn = $('#locker-action');
    var eq = DOD.Save.data.equipped === this.lockerSel;
    btn.className = 'btn btn-wide ' + (eq ? 'btn-dark' : 'btn-green');
    btn.textContent = eq ? '✔ EQUIPPED' : 'EQUIP';
    btn.disabled = eq;
    this.refreshPoints();
  };

  UI.lockerAction = function () {
    var id = this.lockerSel;
    if (DOD.Save.equip(id)) {
      DOD.Audio.equip();
      DOD.Game.player.setAvatar(id);
      this.toast(DOD.avatarById(id).name + ' equipped!', 'good');
      this.refreshEquipped();
      this.renderLocker();
    }
  };

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------
  var GFX_DESC = {
    low: 'Fastest. Reduced resolution, no real-time shadows, fewer particles.',
    medium: 'Balanced. Native resolution, shadows, tone mapping.',
    high: 'Sharp. High-DPI rendering, soft shadows, ball motion trails, avatar glow lights.',
    ultra: 'Maximum. Retina resolution, 4K shadow maps, dynamic launch-port lighting, extra particles.',
  };

  UI.buildSettings = function () {
    var self = this;
    $('#gfx-options').innerHTML = DOD.GRAPHICS_ORDER.map(function (id) {
      return '<button class="seg" data-action="gfx" data-gfx="' + id + '">' + DOD.GRAPHICS[id].name + '</button>';
    }).join('');
    var vol = $('#volume');
    vol.addEventListener('input', function () {
      var v = vol.value / 100;
      DOD.Audio.setVolume(v);
      DOD.Save.setSetting('volume', v);
      if (v > 0 && DOD.Save.data.settings.muted) { DOD.Save.setSetting('muted', false); DOD.Audio.setMuted(false); }
      self.renderSettings();
    });
    vol.addEventListener('change', function () { DOD.Audio.unlock(); DOD.Audio.click(); });
    $('#mute-btn').addEventListener('click', function () {
      DOD.Audio.unlock();
      var m = !DOD.Save.data.settings.muted;
      DOD.Save.setSetting('muted', m);
      DOD.Audio.setMuted(m);
      if (!m) DOD.Audio.click();
      self.renderSettings();
    });
  };

  UI.renderSettings = function () {
    var s = DOD.Save.data.settings;
    $$('#gfx-options .seg').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-gfx') === s.graphics); });
    $('#gfx-desc').textContent = GFX_DESC[s.graphics];
    var vol = $('#volume');
    vol.value = Math.round(s.volume * 100);
    vol.style.setProperty('--fill', Math.round(s.volume * 100) + '%');
    $('#volume-val').textContent = Math.round(s.volume * 100) + '%';
    var mb = $('#mute-btn');
    mb.textContent = s.muted ? '🔇 Unmute' : '🔊 Mute';
    mb.className = 'btn btn-small ' + (s.muted ? 'btn-red' : 'btn-dark');
  };

  UI.setGraphics = function (id) {
    if (!DOD.GRAPHICS[id]) return;
    DOD.Save.setSetting('graphics', id);
    DOD.Game.applyGraphics(id);
    this.renderSettings();
  };

  // ---------------------------------------------------------------------------
  // Best scores
  // ---------------------------------------------------------------------------
  UI.renderBests = function () {
    var b = DOD.Save.data.bests;
    $('#bests-list').innerHTML = DOD.DIFFICULTY_ORDER.map(function (id) {
      var d = DOD.DIFFICULTIES[id], ms = b[id];
      return '<div class="best-row' + (ms ? '' : ' none') + '" style="--c:' + d.color + '">' +
        '<div class="bn">' + d.name + '<small>×' + d.multiplier + '</small></div>' +
        '<div class="bt"><b>' + (ms ? DOD.formatTime(ms) : 'No run yet') + '</b>' +
        '<small>' + (ms ? '★ ' + DOD.formatPoints(DOD.pointsFor(ms, d.multiplier)) + ' points' : 'Survive to set a record') + '</small></div></div>';
    }).join('');
    var st = DOD.Save.data.stats;
    $('#bests-stats').textContent = 'Runs played: ' + st.runs + ' · Total time survived: ' + DOD.formatTime(st.totalMs);
  };

  // ---------------------------------------------------------------------------
  // In-run UI
  // ---------------------------------------------------------------------------
  UI.showRun = function (diff) {
    this.show('run', true);
    $('#hud').classList.remove('hidden');
    $('#hud-diff').textContent = diff.name;
    $('#hud-diff').style.color = diff.color;
    $('#hud-mult').textContent = '×' + diff.multiplier;
    $('#countdown').classList.remove('hidden');
    $('#countdown-text').textContent = '';
    if (this.isTouch) $('#touch-controls').classList.remove('hidden');
    this.hudCache.time = this.hudCache.pts = '';
  };

  UI.showCount = function (text, go) {
    var el = $('#countdown-text');
    el.textContent = text;
    el.className = '';
    void el.offsetWidth;
    el.className = go ? 'go' : 'pop';
  };

  UI.updateHud = function (ms, pts) {
    var t = DOD.formatTime(ms), p = DOD.formatPoints(pts);
    if (t !== this.hudCache.time) { this.hudCache.time = t; $('#hud-time').textContent = t; }
    if (p !== this.hudCache.pts) { this.hudCache.pts = p; $('#hud-points').textContent = p; }
  };

  UI.showPause = function (on, pts) {
    if (on) {
      $('#pause-info').textContent = DOD.Game.pausedFrom === 'playing'
        ? 'Time ' + DOD.formatTime(DOD.Game.runTime * 1000) + ' · ★ ' + DOD.formatPoints(pts) + ' so far. Everything is frozen.'
        : 'Everything is frozen.';
      $('#screen-pause').classList.add('active');
      $('#touch-controls').classList.add('hidden');
      var b = $('#screen-pause .btn'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    } else {
      $('#screen-pause').classList.remove('active');
      if (this.isTouch && DOD.Game.state !== 'menu') $('#touch-controls').classList.remove('hidden');
    }
  };

  UI.onDeath = function () {
    var f = $('#flash');
    f.classList.remove('hidden'); f.style.animation = 'none'; void f.offsetWidth; f.style.animation = '';
    setTimeout(function () { f.classList.add('hidden'); }, 650);
    $('#touch-controls').classList.add('hidden');
    $('#countdown').classList.add('hidden');
  };

  UI.showResults = function (r) {
    $('#res-time').textContent = DOD.formatTime(r.ms);
    $('#res-points').textContent = '+' + DOD.formatPoints(r.points);
    $('#res-diff').textContent = r.difficulty.name + ' ×' + r.difficulty.multiplier;
    $('#res-diff').style.color = r.difficulty.color;
    $('#res-best').textContent = DOD.formatTime(r.best);
    $('#res-newbest').classList.toggle('hidden', !r.isNewBest);
    $('#res-balance').textContent = 'Balance: ★ ' + DOD.formatPoints(r.balance) +
      (r.isNewBest && r.previousBest > 0 ? ' · Beat your old best by ' + DOD.formatTime(r.ms - r.previousBest) : '');
    this.show('results', true);
    $('#hud').classList.add('hidden');
    if (r.isNewBest) DOD.Audio.newBest(); else DOD.Audio.results();
    var b = $('#screen-results .btn'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    this.refreshPoints();
  };

  UI.toast = function (msg, kind, ms) {
    var t = $('#toast');
    t.textContent = msg;
    t.className = kind || '';
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(function () { t.classList.add('hidden'); }, ms || 2200);
  };

  // ---------------------------------------------------------------------------
  // Redeem codes (Shop + Settings)
  // ---------------------------------------------------------------------------
  UI.setupRedeem = function () {
    var self = this, input = $('#redeem-input');
    $('#redeem-submit').addEventListener('click', function () { self.submitRedeem(); });
    $('#redeem-close').addEventListener('click', function () { DOD.Audio.back(); self.closeRedeem(); });
    $('#redeem-modal').addEventListener('click', function (e) { if (e.target.id === 'redeem-modal') self.closeRedeem(); });
    input.addEventListener('keydown', function (e) {
      e.stopPropagation(); // typing must not drive the game's A/D/W controls
      if (e.key === 'Enter') { e.preventDefault(); self.submitRedeem(); }
      if (e.key === 'Escape') { e.preventDefault(); self.closeRedeem(); }
    });
    input.addEventListener('input', function () { $('#redeem-msg').textContent = ''; input.classList.remove('shake'); });
    // Escape closes the popup wherever focus is
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#redeem-modal').classList.contains('hidden')) { e.preventDefault(); e.stopPropagation(); self.closeRedeem(); }
    }, true);
  };

  UI.openRedeem = function () {
    var input = $('#redeem-input');
    input.value = '';
    input.classList.remove('shake');
    $('#redeem-msg').textContent = '';
    $('#redeem-msg').className = 'redeem-msg';
    $('#redeem-modal').classList.remove('hidden');
    try { input.focus(); } catch (e) { /* ignore */ }
  };

  UI.closeRedeem = function () {
    $('#redeem-modal').classList.add('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  };

  UI.submitRedeem = function () {
    var input = $('#redeem-input'), msg = $('#redeem-msg');
    var res = DOD.Save.redeem(input.value);
    if (res.ok) {
      DOD.Audio.buy();
      msg.className = 'redeem-msg good';
      msg.textContent = 'Code ' + res.code + ' redeemed! +★ ' + DOD.formatPoints(res.points) + ' points';
      input.value = '';
      this.refreshPoints(true);
      if (this.current === 'shop') this.renderShop();
      this.toast('+★ ' + DOD.formatPoints(res.points) + ' points!', 'good');
    } else {
      DOD.Audio.error();
      msg.className = 'redeem-msg bad';
      msg.textContent = res.reason === 'used' ? 'You already redeemed that code.'
        : res.reason === 'empty' ? 'Type a code first.' : 'That code doesn\'t exist.';
      input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
    }
  };

  // ---------------------------------------------------------------------------
  // Touch controls
  // ---------------------------------------------------------------------------
  UI.setupTouch = function () {
    this.isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var inp = DOD.Game.input;
    $$('.tc-btn').forEach(function (b) {
      var role = b.getAttribute('data-touch');
      var down = function (e) {
        e.preventDefault(); DOD.Audio.unlock(); b.classList.add('down');
        if (role === 'left') inp.left = true;
        else if (role === 'right') inp.right = true;
        else { if (!inp.jumpHeld) inp.jumpPressed = true; inp.jumpHeld = true; }
      };
      var up = function (e) {
        e.preventDefault(); b.classList.remove('down');
        if (role === 'left') inp.left = false;
        else if (role === 'right') inp.right = false;
        else inp.jumpHeld = false;
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    });
  };

  DOD.UI = UI;
})(window.DOD);
