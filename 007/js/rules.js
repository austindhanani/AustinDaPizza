/*
 * 007 — centralized combat rules engine.
 *
 * Pure functions only: no DOM, no timers, no randomness. The UI and the AI both
 * go through validateAction / resolveTurn / resolveHospital, so every button,
 * key and AI decision obeys exactly the same rules.
 *
 * Resolution order for one turn (both actions are already locked in):
 *   1. Validate both actions (invalid actions never reach this point).
 *   2. Reloads add a charge.
 *   3. Attacks spend their charge (God Staff needs none).
 *   4. Both attacked  -> Hospital shoot-off (no shot resolves yet).
 *      One attacked   -> check the defender's chosen defense against COUNTERS,
 *                        then apply the weapon's effect if unprotected.
 *   5. Freeze timers: a fighter that was frozen this turn thaws by one; a fresh
 *      Freeze Ray hit then sets the target's timer for its next turn.
 */
(function (D) {
  'use strict';

  var R = D.RULES;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function ok() { return { ok: true }; }
  function fail(reason) { return { ok: false, reason: reason }; }

  // Normalizes a fighter's item list: known items only, reload abilities added
  // for every ammo weapon so a weapon is never unreloadable.
  function normalizeEquipped(list) {
    var seen = {};
    var out = [];
    (list || []).forEach(function (id) {
      if (D.EQUIPPABLE.indexOf(id) !== -1 && !seen[id]) { seen[id] = 1; out.push(id); }
    });
    out.slice().forEach(function (id) {
      var r = D.ITEMS[id].reload;
      if (r && !seen[r]) { seen[r] = 1; out.push(r); }
    });
    return out;
  }

  function createFighter(equipped) {
    return { equipped: normalizeEquipped(equipped), loaded: { gun: 0, laser: 0, potion: 0, freeze: 0 }, frozen: 0, alive: true };
  }

  function createMatch(level, playerEquipped, aiEquipped) {
    return { level: level, turn: 1, phase: 'select', winner: null,
      player: createFighter(playerEquipped), ai: createFighter(aiEquipped) };
  }

  function has(f, item) { return f.equipped.indexOf(item) !== -1; }
  function needsReload(w) { return !!D.ITEMS[w].reload; }
  function isLoaded(f, w) { return !needsReload(w) || f.loaded[w] > 0; }
  function anyLoaded(f) {
    return D.AMMO_WEAPONS.some(function (w) { return has(f, w) && f.loaded[w] > 0; }) || has(f, 'godStaff');
  }

  function reloadActionFor(w) {
    for (var id in D.ACTIONS) { if (D.ACTIONS[id].type === 'reload' && D.ACTIONS[id].weapon === w) return id; }
    return null;
  }

  function validateAction(f, actionId) {
    var a = D.ACTIONS[actionId];
    if (!a) return fail('Unknown action.');
    if (a.type === 'hospital') return fail('Hospital is only used during a simultaneous-shot shoot-off.');
    if (a.type === 'wait') return ok();
    if (a.type === 'attack') {
      var wn = D.ITEMS[a.weapon].name;
      if (!has(f, a.weapon)) return fail('You don\'t own the ' + wn + ' yet — get it in the Shop.');
      if (f.frozen > 0) return fail('Frozen! You cannot attack this turn — but you can still defend.');
      if (!isLoaded(f, a.weapon)) return fail(wn + ' is not loaded. Use ' + D.ACTIONS[reloadActionFor(a.weapon)].label + ' first.');
      return ok();
    }
    if (a.type === 'reload') {
      var name = D.ITEMS[a.weapon].name;
      if (!has(f, a.weapon) || !has(f, D.ITEMS[a.weapon].reload)) return fail('You don\'t own the ' + name + ' yet — get it in the Shop.');
      if (f.frozen > 0 && !R.FROZEN_CAN_RELOAD) return fail('Frozen! You cannot reload this turn — but you can still defend.');
      if (f.loaded[a.weapon] >= R.MAX_AMMO) return fail(name + ' is already loaded.');
      return ok();
    }
    if (a.type === 'defend') {
      if (!has(f, a.item)) return fail('You don\'t own the ' + D.ITEMS[a.item].name + ' yet — get it in the Shop.');
      return ok();
    }
    return fail('That action is not available.');
  }

  function availableActions(f) {
    return D.ACTION_ORDER.filter(function (id) { return validateAction(f, id).ok; });
  }

  function other(side) { return side === 'player' ? 'ai' : 'player'; }

  // Returns the counter ('block' | 'deflect') a defense gives against a weapon, or null.
  function counterFor(weapon, defenseItem) {
    if (!defenseItem) return null;
    return (R.COUNTERS[weapon] && R.COUNTERS[weapon][defenseItem]) || null;
  }

  function resolveTurn(state, playerAction, aiAction) {
    if (state.phase !== 'select') throw new Error('Turn cannot resolve in phase ' + state.phase);
    var s = clone(state);
    var acts = { player: playerAction, ai: aiAction };
    var events = [{ type: 'reveal', player: playerAction, ai: aiAction }];
    ['player', 'ai'].forEach(function (side) {
      var v = validateAction(s[side], acts[side]);
      if (!v.ok) throw new Error('Invalid ' + side + ' action ' + acts[side] + ': ' + v.reason);
    });

    var wasFrozen = { player: s.player.frozen > 0, ai: s.ai.frozen > 0 };
    var newlyFrozen = {};
    var outcome = 'continue';

    // 2. Reloads
    ['player', 'ai'].forEach(function (side) {
      var a = D.ACTIONS[acts[side]];
      if (a.type === 'reload') {
        s[side].loaded[a.weapon] = Math.min(R.MAX_AMMO, s[side].loaded[a.weapon] + 1);
        events.push({ type: 'reload', who: side, weapon: a.weapon });
      } else if (a.type === 'wait') {
        events.push({ type: 'wait', who: side, frozen: wasFrozen[side] });
      }
    });

    // 3. Attacks spend charge
    var attackers = ['player', 'ai'].filter(function (side) { return D.ACTIONS[acts[side]].type === 'attack'; });
    attackers.forEach(function (side) {
      var w = D.ACTIONS[acts[side]].weapon;
      if (needsReload(w)) s[side].loaded[w] -= 1;
      events.push({ type: 'attack', who: side, weapon: w });
    });

    // reflected: the shot was bounced back by a Mirror, so `attacker` is the
    // Mirror's owner and `target` the fighter who fired it.
    function applyEffect(weapon, attacker, target, reflected) {
      var effect = R.EFFECT[weapon];
      events.push({ type: 'hit', who: attacker, target: target, weapon: weapon, effect: effect, reflected: !!reflected });
      if (effect === 'eliminate') {
        s[target].alive = false;
        s.winner = attacker;
        s.phase = 'over';
        outcome = attacker === 'player' ? 'playerWin' : 'aiWin';
        events.push({ type: 'win', who: attacker, weapon: weapon });
      } else if (effect === 'freeze') {
        newlyFrozen[target] = true;
        events.push({ type: 'freeze', target: target, turns: R.FREEZE_TURNS });
      }
    }

    if (attackers.length === 2) {
      // 4a. Simultaneous shots -> Hospital. Nothing lands until it's decided.
      s.phase = 'hospital';
      s.hospital = { player: D.ACTIONS[acts.player].weapon, ai: D.ACTIONS[acts.ai].weapon };
      outcome = 'hospital';
      events.push({ type: 'hospital' });
    } else if (attackers.length === 1) {
      // 4b. One attacker vs the defender's choice.
      var atk = attackers[0];
      var tgt = other(atk);
      var weapon = D.ACTIONS[acts[atk]].weapon;
      var ta = D.ACTIONS[acts[tgt]];
      var defItem = ta.type === 'defend' ? ta.item : null;
      var counter = counterFor(weapon, defItem);
      if (counter) {
        events.push({ type: counter, who: tgt, attacker: atk, weapon: weapon, item: defItem });
        if (counter === 'deflect' && R.MIRROR_REFLECTS_DAMAGE) applyEffect(weapon, tgt, atk, true);
      } else {
        if (defItem) events.push({ type: 'pierce', who: tgt, attacker: atk, weapon: weapon, item: defItem });
        applyEffect(weapon, atk, tgt);
      }
    }

    // Defenses raised with nothing to stop
    ['player', 'ai'].forEach(function (side) {
      var a = D.ACTIONS[acts[side]];
      if (a.type === 'defend' && attackers.indexOf(other(side)) === -1) {
        events.push({ type: 'guard', who: side, item: a.item });
      }
    });

    // 5. Freeze timers
    ['player', 'ai'].forEach(function (side) {
      if (wasFrozen[side]) s[side].frozen = Math.max(0, s[side].frozen - 1);
      if (newlyFrozen[side]) s[side].frozen = R.FREEZE_TURNS;
      if (wasFrozen[side] && s[side].frozen === 0) events.push({ type: 'thaw', who: side });
    });

    s.turn += 1;
    return { state: s, events: events, outcome: outcome };
  }

  // winner: 'player' | 'ai' | null (nobody pressed before the window closed -> draw)
  function resolveHospital(state, winner) {
    if (state.phase !== 'hospital') throw new Error('No Hospital shoot-off in progress');
    var s = clone(state);
    var events = [];
    var outcome;
    var weapon = s.hospital ? s.hospital[winner] : null;
    delete s.hospital;
    if (winner === 'player' || winner === 'ai') {
      s.winner = winner;
      s.phase = 'over';
      s[other(winner)].alive = false;
      outcome = winner === 'player' ? 'playerWin' : 'aiWin';
      events.push({ type: 'hospitalWin', who: winner, weapon: weapon });
      events.push({ type: 'win', who: winner, weapon: weapon });
    } else {
      s.phase = 'select';
      outcome = 'continue';
      events.push({ type: 'hospitalDraw' });
    }
    return { state: s, events: events, outcome: outcome };
  }

  D.Rules = {
    normalizeEquipped: normalizeEquipped,
    createFighter: createFighter,
    createMatch: createMatch,
    validateAction: validateAction,
    availableActions: availableActions,
    resolveTurn: resolveTurn,
    resolveHospital: resolveHospital,
    counterFor: counterFor,
    has: has,
    isLoaded: isLoaded,
    anyLoaded: anyLoaded,
    needsReload: needsReload,
    reloadActionFor: reloadActionFor,
    other: other
  };
})(globalThis.D07 = globalThis.D07 || {});
