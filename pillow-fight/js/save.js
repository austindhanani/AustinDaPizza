/* Persistence: browser localStorage (local to this browser/device only). */
PF.Save = (function () {
  const C = PF.CONFIG;

  function defaultSettings() {
    return {
      graphics: 'high',
      music: 0.6, sfx: 0.8, musicMuted: false, sfxMuted: false,
      bindings: Object.assign({}, C.DEFAULT_BINDINGS),
      touch: 'auto',          // auto | on | off
      screenShake: true,
    };
  }
  function defaultProgress() {
    return {
      coins: 0,
      unlockedBosses: ['sleep_guardian'],
      defeatedBosses: [],
      unlockedPillows: ['basic'],
      equipped: ['basic', null, null],
      tripleEquips: false,
      damageBoosts: [],       // ids of purchased damage boosts
      quickAbilities: false,
      // equippedBoost: id of the damage boost in use (null = 1x). Left unset here so
      // sanitize() can tell saves made before boosts were equippable.
      maxHp: C.PLAYER_START_HP,
      redeemedCodes: [],
      checkpoints: {},        // bossId -> boss HP remaining after a loss
      stats: { wins: 0, losses: 0, coinsEarned: 0, damageDealt: 0, playSeconds: 0, bestTimes: {}, pillowMatches: {} },
      favouritePillow: null,  // chosen on the Stats screen
    };
  }

  let data = null;
  let storageOk = true;

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(C.SAVE_KEY); } catch (e) { storageOk = false; }
    const base = Object.assign(defaultProgress(), { settings: defaultSettings(), version: 1 });
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        Object.assign(base, parsed);
        base.settings = Object.assign(defaultSettings(), parsed.settings || {});
        base.settings.bindings = Object.assign({}, C.DEFAULT_BINDINGS, (parsed.settings || {}).bindings || {});
        base.stats = Object.assign(defaultProgress().stats, parsed.stats || {});
      } catch (e) { console.warn('Save corrupted, starting fresh', e); }
    }
    data = sanitize(base);
    return data;
  }

  function sanitize(d) {
    d.coins = Math.max(0, Math.floor(Number(d.coins) || 0));
    d.maxHp = Math.min(C.PLAYER_MAX_HP_CAP, Math.max(C.PLAYER_START_HP, Number(d.maxHp) || C.PLAYER_START_HP));
    if (!d.unlockedPillows.includes('basic')) d.unlockedPillows.unshift('basic');
    if (!d.unlockedBosses.includes('sleep_guardian')) d.unlockedBosses.unshift('sleep_guardian');
    // saves that beat the Shadow Champion before the Unknown Realm existed get its first boss
    if (d.unlockedPillows.includes('austin') && !d.unlockedBosses.includes('shadow_king')) d.unlockedBosses.push('shadow_king');
    d.unlockedPillows = d.unlockedPillows.filter((id) => PF.pillowById(id));
    d.equipped = (d.equipped || []).slice(0, 3);
    while (d.equipped.length < 3) d.equipped.push(null);
    d.equipped = d.equipped.map((id) => (id && d.unlockedPillows.includes(id) ? id : null));
    d.damageBoosts = (d.damageBoosts || []).filter((id) => C.DAMAGE_BOOSTS.some((b) => b.id === id));
    if (d.equippedBoost === undefined) { // older saves: use the biggest boost owned
      const best = C.DAMAGE_BOOSTS.filter((b) => d.damageBoosts.includes(b.id)).sort((a, b) => b.mult - a.mult)[0];
      d.equippedBoost = best ? best.id : null;
    }
    if (!d.damageBoosts.includes(d.equippedBoost)) d.equippedBoost = null;
    if (!d.tripleEquips) { d.equipped[1] = null; d.equipped[2] = null; d.quickAbilities = false; }
    if (!d.equipped[0]) d.equipped[0] = d.equipped.find(Boolean) || 'basic';
    if (!d.unlockedPillows.includes(d.favouritePillow)) d.favouritePillow = null;
    d.stats.pillowMatches = d.stats.pillowMatches || {};
    if (!C.GRAPHICS[d.settings.graphics]) d.settings.graphics = 'high';
    return d;
  }

  function persist() {
    try { localStorage.setItem(C.SAVE_KEY, JSON.stringify(data)); storageOk = true; }
    catch (e) { storageOk = false; console.warn('Could not save', e); }
  }

  function resetProgress() {
    const settings = data.settings;   // settings & key bindings are kept
    data = Object.assign(defaultProgress(), { settings, version: 1 });
    persist();
    return data;
  }

  return {
    load, persist, resetProgress, defaultSettings,
    get data() { return data; },
    get storageOk() { return storageOk; },
  };
})();
