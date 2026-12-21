/*
 * 007 — persistence.
 *
 * Three separate localStorage records:
 *   d07.profile  — coins, owned items, tutorial flag, stats
 *   d07.codes    — redeemed code flags (kept apart from the inventory)
 *   d07.codeTimes — when each code was first redeemed (for repeat windows)
 *   d07.settings — keybinds, mouse binds, graphics, sound
 * Every record is validated on load; anything missing or corrupt falls back
 * to safe defaults instead of breaking the game.
 */
(function (D) {
  'use strict';

  var KEYS = { profile: 'd07.profile', codes: 'd07.codes', codeTimes: 'd07.codeTimes', settings: 'd07.settings' };

  function memoryStorage() {
    var m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; }
    };
  }

  function defaultProfile() {
    var owned = {};
    D.FREE_ITEMS.forEach(function (id) { owned[id] = true; });
    return { version: 1, coins: 0, owned: owned, tutorialDone: false,
      stats: { wins: 0, losses: 0 } };
  }

  function defaultSettings() {
    return {
      keys: Object.assign({}, D.DEFAULT_KEYS),
      mouse: {},
      graphics: { preset: 'high', particles: true, shake: true, extraAnims: true },
      sound: { music: 0.4, sfx: 0.7, musicMuted: false, sfxMuted: false }
    };
  }

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function num01(v, d) { return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : d; }
  function bool(v, d) { return typeof v === 'boolean' ? v : d; }

  function validateProfile(raw) {
    var p = defaultProfile();
    if (!isObj(raw)) return p;
    if (typeof raw.coins === 'number' && isFinite(raw.coins) && raw.coins >= 0) p.coins = Math.floor(raw.coins);
    if (isObj(raw.owned)) {
      Object.keys(raw.owned).forEach(function (id) { if (D.ITEMS[id] && raw.owned[id] === true) p.owned[id] = true; });
    }
    // A weapon owned without its reload (corrupt save) gets the reload so it's usable.
    D.WEAPONS.forEach(function (w) { var r = D.ITEMS[w].reload; if (p.owned[w] && r) p.owned[r] = true; });
    p.tutorialDone = bool(raw.tutorialDone, false);
    if (isObj(raw.stats)) {
      ['wins', 'losses'].forEach(function (k) {
        if (typeof raw.stats[k] === 'number' && raw.stats[k] >= 0) p.stats[k] = Math.floor(raw.stats[k]);
      });
    }
    return p;
  }

  function validateCodes(raw) {
    var c = {};
    if (!isObj(raw)) return c;
    Object.keys(D.CODES).forEach(function (k) {
      var code = D.CODES[k];
      if (raw[code] === true) c[code] = true;
    });
    return c;
  }

  function validateCodeTimes(raw) {
    var t = {};
    if (!isObj(raw)) return t;
    Object.keys(D.CODES).forEach(function (k) {
      var v = raw[D.CODES[k]];
      if (typeof v === 'number' && isFinite(v) && v > 0) t[D.CODES[k]] = v;
    });
    return t;
  }

  function validToken(t) {
    return typeof t === 'string' && t.length > 0 && t.length <= 20 && t !== 'Escape' && t !== 'Tab';
  }

  function validateSettings(raw) {
    var s = defaultSettings();
    if (!isObj(raw)) return s;
    if (isObj(raw.keys)) {
      var used = {};
      var keys = {};
      D.ACTION_ORDER.forEach(function (a) {
        var t = raw.keys[a];
        if (t === null) { keys[a] = null; return; }
        if (validToken(t) && !used[t]) { keys[a] = t; used[t] = 1; } else keys[a] = undefined;
      });
      // Fill gaps with defaults only where the default key isn't already taken.
      D.ACTION_ORDER.forEach(function (a) {
        if (keys[a] === undefined) {
          var d = D.DEFAULT_KEYS[a];
          if (!used[d]) { keys[a] = d; used[d] = 1; } else keys[a] = null;
        }
      });
      s.keys = keys;
    }
    if (isObj(raw.mouse)) {
      var usedM = {};
      D.ACTION_ORDER.forEach(function (a) {
        var m = raw.mouse[a];
        if (D.MOUSE_BUTTONS[m] && !usedM[m]) { s.mouse[a] = m; usedM[m] = 1; }
      });
    }
    if (isObj(raw.graphics)) {
      var g = raw.graphics;
      if (['low', 'medium', 'high', 'ultra'].indexOf(g.preset) !== -1) s.graphics.preset = g.preset;
      s.graphics.particles = bool(g.particles, s.graphics.particles);
      s.graphics.shake = bool(g.shake, s.graphics.shake);
      s.graphics.extraAnims = bool(g.extraAnims, s.graphics.extraAnims);
    }
    if (isObj(raw.sound)) {
      var so = raw.sound;
      s.sound.music = num01(so.music, s.sound.music);
      s.sound.sfx = num01(so.sfx, s.sound.sfx);
      s.sound.musicMuted = bool(so.musicMuted, false);
      s.sound.sfxMuted = bool(so.sfxMuted, false);
    }
    return s;
  }

  function readJSON(storage, key) {
    try {
      var txt = storage.getItem(key);
      return txt ? JSON.parse(txt) : null;
    } catch (e) { return null; }
  }

  function create(storage) {
    if (!storage) {
      try { storage = globalThis.localStorage; storage.setItem('d07.probe', '1'); storage.removeItem('d07.probe'); }
      catch (e) { storage = memoryStorage(); }
    }
    var store = {
      storage: storage,
      profile: validateProfile(readJSON(storage, KEYS.profile)),
      codes: validateCodes(readJSON(storage, KEYS.codes)),
      codeTimes: validateCodeTimes(readJSON(storage, KEYS.codeTimes)),
      settings: validateSettings(readJSON(storage, KEYS.settings)),
      saveProfile: function () { write(KEYS.profile, store.profile); },
      saveCodes: function () { write(KEYS.codes, store.codes); write(KEYS.codeTimes, store.codeTimes); },
      saveSettings: function () { write(KEYS.settings, store.settings); },
      saveAll: function () { store.saveProfile(); store.saveCodes(); store.saveSettings(); },
      resetProgress: function () {
        store.profile = defaultProfile();
        store.codes = {};
        store.codeTimes = {};
        store.saveProfile(); store.saveCodes();
      }
    };
    function write(key, val) {
      try { storage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage full / blocked: keep playing */ }
    }
    return store;
  }

  D.Save = {
    KEYS: KEYS,
    create: create,
    memoryStorage: memoryStorage,
    defaultProfile: defaultProfile,
    defaultSettings: defaultSettings,
    validateProfile: validateProfile,
    validateSettings: validateSettings,
    validateCodes: validateCodes,
    validateCodeTimes: validateCodeTimes
  };
})(globalThis.D07 = globalThis.D07 || {});
