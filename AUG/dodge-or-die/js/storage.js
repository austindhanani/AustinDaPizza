/* DODGE OR DIE — persistent save data (localStorage with in-memory fallback). */
(function (DOD) {
  'use strict';

  var KEY = 'dodgeOrDie.save.v1';

  function defaults() {
    return {
      version: 1,
      points: 0,
      owned: ['default'],
      equipped: 'default',
      bests: { easy: 0, medium: 0, hard: 0, impossible: 0 }, // best survival in whole ms
      settings: { graphics: 'high', volume: 0.8, muted: false },
      stats: { runs: 0, totalMs: 0 },
      redeemed: [],   // codes already claimed
    };
  }

  function sanitize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    if (typeof raw.points === 'number' && isFinite(raw.points) && raw.points >= 0) d.points = Math.floor(raw.points);
    if (Array.isArray(raw.owned)) {
      raw.owned.forEach(function (id) {
        if (DOD.AVATARS.some(function (a) { return a.id === id; }) && d.owned.indexOf(id) < 0) d.owned.push(id);
      });
    }
    if (typeof raw.equipped === 'string' && d.owned.indexOf(raw.equipped) >= 0) d.equipped = raw.equipped;
    if (raw.bests && typeof raw.bests === 'object') {
      DOD.DIFFICULTY_ORDER.forEach(function (k) {
        var v = raw.bests[k];
        if (typeof v === 'number' && isFinite(v) && v >= 0) d.bests[k] = Math.floor(v);
      });
    }
    if (raw.settings && typeof raw.settings === 'object') {
      if (DOD.GRAPHICS[raw.settings.graphics]) d.settings.graphics = raw.settings.graphics;
      if (typeof raw.settings.volume === 'number') d.settings.volume = DOD.clamp(raw.settings.volume, 0, 1);
      d.settings.muted = !!raw.settings.muted;
    }
    if (Array.isArray(raw.redeemed)) {
      raw.redeemed.forEach(function (c) { if (typeof c === 'string' && d.redeemed.indexOf(c) < 0) d.redeemed.push(c); });
    }
    if (raw.stats && typeof raw.stats === 'object') {
      if (typeof raw.stats.runs === 'number') d.stats.runs = Math.max(0, Math.floor(raw.stats.runs));
      if (typeof raw.stats.totalMs === 'number') d.stats.totalMs = Math.max(0, Math.floor(raw.stats.totalMs));
    }
    return d;
  }

  var memoryFallback = null;

  function load() {
    try {
      var txt = window.localStorage.getItem(KEY);
      if (txt) return sanitize(JSON.parse(txt));
    } catch (e) { /* storage blocked or corrupt — fall through */ }
    if (memoryFallback) return sanitize(JSON.parse(memoryFallback));
    return defaults();
  }

  var Save = {
    data: null,
    persistent: true,
    init: function () {
      this.data = load();
      try {
        var probe = KEY + '.probe';
        window.localStorage.setItem(probe, '1');
        window.localStorage.removeItem(probe);
      } catch (e) { this.persistent = false; }
      this.write();
    },
    write: function () {
      var txt = JSON.stringify(this.data);
      memoryFallback = txt;
      try { window.localStorage.setItem(KEY, txt); } catch (e) { this.persistent = false; }
    },

    addPoints: function (n) { this.data.points += Math.max(0, Math.floor(n)); this.write(); },
    owns: function (id) { return this.data.owned.indexOf(id) >= 0; },
    /** Returns true if the purchase succeeded. */
    buy: function (id) {
      var av = DOD.avatarById(id);
      if (!av || this.owns(id) || this.data.points < av.price) return false;
      this.data.points -= av.price;
      this.data.owned.push(id);
      this.write();
      return true;
    },
    equip: function (id) {
      if (!this.owns(id)) return false;
      this.data.equipped = id;
      this.write();
      return true;
    },
    /** Records a finished run; returns { isNewBest, previousBest }. */
    recordRun: function (difficultyId, ms) {
      var prev = this.data.bests[difficultyId] || 0;
      var isNewBest = ms > prev;
      if (isNewBest) this.data.bests[difficultyId] = ms;
      this.data.stats.runs++;
      this.data.stats.totalMs += ms;
      this.write();
      return { isNewBest: isNewBest, previousBest: prev };
    },
    setSetting: function (key, value) { this.data.settings[key] = value; this.write(); },
    /** Redeems a code. Returns { ok, points } or { ok: false, reason: 'empty' | 'invalid' | 'used' }. */
    redeem: function (input) {
      var code = String(input || '').trim().toUpperCase();
      if (!code) return { ok: false, reason: 'empty' };
      var reward = DOD.CODES[code];
      if (!reward || !Object.prototype.hasOwnProperty.call(DOD.CODES, code)) return { ok: false, reason: 'invalid' };
      if (this.data.redeemed.indexOf(code) >= 0) return { ok: false, reason: 'used' };
      this.data.redeemed.push(code);
      this.data.points += reward.points;
      this.write();
      return { ok: true, code: code, points: reward.points };
    },
  };

  DOD.Save = Save;
})(window.DOD);
