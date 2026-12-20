/* DASHCORE — autosaving player progress & settings in localStorage. */
(function () {
  'use strict';
  const KEY = 'dashcore_save_v1';
  const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  const defaults = () => ({
    v: 1,
    bestDistance: 0,
    bestTime: 0,
    attempts: 0,
    unlocked: [0],
    selectedSkin: 0,
    graphics: isTouch ? 'medium' : 'high',
    musicVolume: 0.7,
    musicMuted: false,
    codeAustin: false,
    highJump: false,
    code0308: false,
    invincible: false
  });

  let data = defaults();
  let memoryOnly = false;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        data = Object.assign(defaults(), parsed);
        if (!Array.isArray(data.unlocked)) data.unlocked = [0];
        if (data.unlocked.indexOf(0) < 0) data.unlocked.push(0);
        if (['low', 'medium', 'high'].indexOf(data.graphics) < 0) data.graphics = 'medium';
        data.musicVolume = Math.min(1, Math.max(0, Number(data.musicVolume) || 0));
        data.bestDistance = Math.max(0, Number(data.bestDistance) || 0);
        data.bestTime = Math.max(0, Number(data.bestTime) || 0);
      }
    } catch (e) {
      memoryOnly = true;   // private mode / blocked storage: keep playing without saves
    }
    return data;
  }

  function save() {
    if (memoryOnly) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { memoryOnly = true; }
  }

  function set(patch) { Object.assign(data, patch); save(); }

  window.DCSave = { load, save, set, get data() { return data; } };
})();
