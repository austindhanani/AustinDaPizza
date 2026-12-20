/* Progression rules: victories, rewards, shop, codes, equipping.
   Every mutation persists immediately (autosave). */
PF.Progress = (function () {
  const C = PF.CONFIG;
  const S = () => PF.Save.data;
  const save = () => PF.Save.persist();

  const LAST_MAIN_BOSS = 'shadow_champion';
  // The Unknown Realm opens once you own the Austin Pillow (the Shadow Champion's reward).
  function realmUnlocked() { return S().unlockedPillows.includes('austin'); }

  // ---- Limited-time shop pillows ----
  function limitedOfferActive(now) { return (now || Date.now()) < PF.LIMITED_OFFER.endsAt; }
  function limitedState(pillowId) {
    const item = PF.LIMITED_OFFER.items.find((i) => i.pillow === pillowId);
    if (!item) return { ok: false, reason: 'Not for sale' };
    if (S().unlockedPillows.includes(pillowId)) return { ok: false, owned: true, reason: 'Owned' };
    if (!limitedOfferActive()) return { ok: false, reason: 'This offer has ended' };
    if (S().coins < item.cost) return { ok: false, reason: 'Not enough coins' };
    return { ok: true, cost: item.cost };
  }
  function buyLimited(pillowId) {
    const st = limitedState(pillowId);
    if (!st.ok) return st;
    const d = S();
    d.coins -= st.cost;
    d.unlockedPillows.push(pillowId);
    save();
    return { ok: true };
  }

  function isBossUnlocked(id) { return S().unlockedBosses.includes(id); }
  function isBossDefeated(id) { return S().defeatedBosses.includes(id); }
  function isPillowUnlocked(id) { return S().unlockedPillows.includes(id); }

  function recordVictory(bossId, fightSeconds) {
    const d = S();
    const boss = PF.bossById(bossId);
    const idx = PF.bossIndex(bossId);
    const firstWin = !d.defeatedBosses.includes(bossId);
    const coins = firstWin ? boss.reward : PF.replayReward(bossId);
    let pillowUnlocked = null, nextBoss = null;
    d.coins += coins;
    d.stats.coinsEarned += coins;
    d.stats.wins += 1;
    if (fightSeconds && (!d.stats.bestTimes[bossId] || fightSeconds < d.stats.bestTimes[bossId])) {
      d.stats.bestTimes[bossId] = Math.round(fightSeconds * 10) / 10;
    }
    delete d.checkpoints[bossId];
    if (firstWin) {
      d.defeatedBosses.push(bossId);
      if (!d.unlockedPillows.includes(boss.pillow)) {
        d.unlockedPillows.push(boss.pillow);
        pillowUnlocked = boss.pillow;
      }
      const next = PF.BOSSES[idx + 1];
      if (next && !d.unlockedBosses.includes(next.id)) {
        d.unlockedBosses.push(next.id);
        nextBoss = next.id;
      }
    }
    save();
    return {
      coins, firstWin, pillowUnlocked, nextBoss,
      mainComplete: bossId === LAST_MAIN_BOSS,                // the 14th boss: the Unknown Realm opens
      realmJustUnlocked: firstWin && bossId === LAST_MAIN_BOSS,
      finalBoss: idx === PF.BOSSES.length - 1,                 // FINALBOSS_001
    };
  }

  function recordDefeat(bossId, bossHpRemaining) {
    const d = S();
    d.stats.losses += 1;
    d.checkpoints[bossId] = Math.max(1, Math.ceil(bossHpRemaining));
    save();
  }
  function saveCheckpoint(bossId, bossHpRemaining) {
    S().checkpoints[bossId] = Math.max(1, Math.ceil(bossHpRemaining));
    save();
  }
  function clearCheckpoint(bossId) { delete S().checkpoints[bossId]; save(); }
  function checkpointFor(bossId) {
    const v = S().checkpoints[bossId];
    if (!v) return null;
    return Math.min(v, PF.bossMaxHp(bossId));
  }

  // ---- Shop ----
  function healthUpgradeState(up) {
    const d = S();
    const room = C.PLAYER_MAX_HP_CAP - d.maxHp;
    if (room <= 0) return { ok: false, reason: 'MAX HP reached' };
    if (up.amount > room) return { ok: false, reason: `Exceeds ${C.PLAYER_MAX_HP_CAP} HP cap` };
    if (d.coins < up.cost) return { ok: false, reason: 'Not enough coins' };
    return { ok: true };
  }
  function buyHealth(upId) {
    const up = C.HEALTH_UPGRADES.find((u) => u.id === upId);
    if (!up) return { ok: false, reason: 'Unknown upgrade' };
    const st = healthUpgradeState(up);
    if (!st.ok) return st;
    const d = S();
    d.coins -= up.cost;
    d.maxHp = Math.min(C.PLAYER_MAX_HP_CAP, d.maxHp + up.amount);
    save();
    return { ok: true, maxHp: d.maxHp };
  }
  function buyTripleEquips() {
    const d = S();
    if (d.tripleEquips) return { ok: false, reason: 'Already owned' };
    if (d.coins < C.TRIPLE_EQUIPS_COST) return { ok: false, reason: 'Not enough coins' };
    d.coins -= C.TRIPLE_EQUIPS_COST;
    d.tripleEquips = true;
    save();
    return { ok: true };
  }

  // ---- Damage boosts: owned once each; the highest owned multiplier wins ----
  function damageMultiplier() {
    const d = S();
    const boost = C.DAMAGE_BOOSTS.find((b) => b.id === d.equippedBoost);
    return boost && (d.damageBoosts || []).includes(boost.id) ? boost.mult : 1;
  }
  function damageBoostState(boost) {
    const d = S();
    if ((d.damageBoosts || []).includes(boost.id)) return { ok: false, owned: true, reason: 'Owned' };
    if (d.coins < boost.cost) return { ok: false, reason: 'Not enough coins' };
    return { ok: true };
  }
  // Buying a boost bigger than the one in use equips it (bigger cancels smaller).
  function buyDamageBoost(id) {
    const boost = C.DAMAGE_BOOSTS.find((b) => b.id === id);
    if (!boost) return { ok: false, reason: 'Unknown item' };
    const st = damageBoostState(boost);
    if (!st.ok) return st;
    const d = S();
    d.coins -= boost.cost;
    d.damageBoosts = (d.damageBoosts || []).concat(id);
    if (boost.mult > damageMultiplier()) d.equippedBoost = id;
    save();
    return { ok: true, mult: damageMultiplier(), equipped: d.equippedBoost === id };
  }
  // Equip an owned boost, or null for no boost (1x).
  function equipBoost(id) {
    const d = S();
    if (id !== null && !(d.damageBoosts || []).includes(id)) return { ok: false, reason: 'Buy this boost first' };
    d.equippedBoost = id;
    save();
    return { ok: true, mult: damageMultiplier() };
  }

  // ---- Quick Abilities (needs Triple Equips) ----
  function quickAbilitiesState() {
    const d = S();
    if (d.quickAbilities) return { ok: false, owned: true, reason: 'Owned' };
    if (!d.tripleEquips) return { ok: false, reason: 'Buy Triple Equips first' };
    if (d.coins < C.QUICK_ABILITIES_COST) return { ok: false, reason: 'Not enough coins' };
    return { ok: true };
  }
  function buyQuickAbilities() {
    const st = quickAbilitiesState();
    if (!st.ok) return st;
    const d = S();
    d.coins -= C.QUICK_ABILITIES_COST;
    d.quickAbilities = true;
    save();
    return { ok: true };
  }

  // ---- Pillow stats ----
  // Count one match for every pillow held during a fight.
  function recordPillowsUsed(ids) {
    const m = S().stats.pillowMatches;
    ids.forEach((id) => { m[id] = (m[id] || 0) + 1; });
    save();
  }
  function mostPlayedPillow() {
    const m = S().stats.pillowMatches || {};
    let best = null;
    for (const id in m) if (PF.pillowById(id) && (!best || m[id] > m[best])) best = id;
    return best ? { id: best, matches: m[best] } : null;
  }
  // Best = the owned pillow with the most damage (knockback breaks ties).
  function bestOwnedPillow() {
    return PF.PILLOWS.filter((p) => S().unlockedPillows.includes(p.id))
      .sort((a, b) => b.damage - a.damage || b.knockback - a.knockback)[0];
  }
  function setFavourite(id) {
    if (id && !S().unlockedPillows.includes(id)) return { ok: false, reason: "You don't own that pillow" };
    S().favouritePillow = id || null;
    save();
    return { ok: true };
  }

  // ---- Codes ----
  function redeemCode(input) {
    const code = String(input || '').trim().toUpperCase();
    const d = S();
    if (!code) return { ok: false, msg: 'Please enter a code.' };
    if (!(code in C.CODES)) return { ok: false, msg: `"${code}" is not a valid code.` };
    if (d.redeemedCodes.includes(code)) return { ok: false, msg: `You have already redeemed "${code}".` };
    const amount = C.CODES[code];
    d.redeemedCodes.push(code);
    d.coins += amount;
    save();
    return { ok: true, amount, msg: `Code redeemed! +${amount.toLocaleString()} coins` };
  }

  // ---- Equipping ----
  function equip(pillowId, slot) {
    const d = S();
    slot = slot || 0;
    if (!d.unlockedPillows.includes(pillowId)) return { ok: false, reason: 'Pillow locked' };
    if (slot > 0 && !d.tripleEquips) return { ok: false, reason: 'Requires Triple Equips' };
    const existing = d.equipped.indexOf(pillowId);
    if (existing >= 0 && existing !== slot) {
      // swap so the same pillow is never in two slots
      d.equipped[existing] = d.equipped[slot];
    }
    d.equipped[slot] = pillowId;
    if (!d.equipped[0]) d.equipped[0] = d.equipped.find(Boolean) || 'basic';
    save();
    return { ok: true };
  }
  function unequip(slot) {
    const d = S();
    if (slot === 0) return { ok: false, reason: 'Slot 1 must hold a pillow' };
    d.equipped[slot] = null;
    save();
    return { ok: true };
  }
  function equippedList() {
    const d = S();
    return d.tripleEquips ? d.equipped.slice() : [d.equipped[0], null, null];
  }

  return {
    isBossUnlocked, isBossDefeated, isPillowUnlocked, realmUnlocked, limitedOfferActive, limitedState, buyLimited,
    recordVictory, recordDefeat, saveCheckpoint, clearCheckpoint, checkpointFor,
    healthUpgradeState, buyHealth, buyTripleEquips, redeemCode,
    recordPillowsUsed, mostPlayedPillow, bestOwnedPillow, setFavourite,
    damageMultiplier, damageBoostState, buyDamageBoost, equipBoost, quickAbilitiesState, buyQuickAbilities,
    equip, unequip, equippedList,
  };
})();
