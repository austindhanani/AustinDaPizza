/*
 * 007 — AI opponents.
 *
 * The AI only uses public information: both loadouts, both fighters' loaded /
 * frozen state, and the player's PAST actions. Its move for a turn is chosen
 * before the player's move is known (Game calls choose() at the start of each
 * turn), so it can never read a hidden choice.
 *
 * Beginners (1–5) follow simple scripted habits. Levels 6–20 predict the
 * player from learned habits, simulate every (their move, my move) pair with
 * the real rules engine, and pick by expected value — sharper, more adaptive
 * and less error-prone the higher the level.
 */
(function (D) {
  'use strict';

  var Rules = D.Rules;

  function pick(list, rng) { return list[Math.floor(rng() * list.length) % list.length]; }

  function weightedPick(entries, rng) {
    var total = entries.reduce(function (s, e) { return s + e.w; }, 0);
    var r = rng() * total;
    for (var i = 0; i < entries.length; i++) { r -= entries[i].w; if (r <= 0) return entries[i].id; }
    return entries[entries.length - 1].id;
  }

  function loadedAttacks(f) {
    return Rules.availableActions(f).filter(function (id) { return D.ACTIONS[id].type === 'attack'; });
  }

  var STYLES = ['balanced', 'aggressive', 'defensive', 'hoarder'];

  function createBrain(levelNum, rng) {
    rng = rng || Math.random;
    var level = D.LEVELS[levelNum - 1];
    var cfg = level.ai;
    var brain = {
      level: level,
      cfg: cfg,
      history: {},
      lastPlayerAction: null,
      style: 'balanced',
      hospitalStats: { aiWins: 0, total: 0 },

      contextKey: function (state) {
        var k = (Rules.anyLoaded(state.player) ? 'L' : 'u') + (Rules.anyLoaded(state.ai) ? 'L' : 'u');
        if (cfg.pattern) k += '|' + (brain.lastPlayerAction || '-');
        return k;
      },

      // Called after the player's move is revealed, with the state BEFORE the turn.
      observe: function (stateBefore, playerAction) {
        var key = brain.contextKey(stateBefore);
        var bucket = brain.history[key] || (brain.history[key] = {});
        Object.keys(bucket).forEach(function (a) { bucket[a] *= cfg.decay; });
        bucket[playerAction] = (bucket[playerAction] || 0) + 1;
        // Also keep a coarse (pattern-free) bucket so new contexts aren't empty.
        if (cfg.pattern) {
          var coarse = key.split('|')[0];
          var cb = brain.history[coarse] || (brain.history[coarse] = {});
          Object.keys(cb).forEach(function (a) { cb[a] *= cfg.decay; });
          cb[playerAction] = (cb[playerAction] || 0) + 1;
        }
        brain.lastPlayerAction = playerAction;
      },

      observeHospital: function (winner) {
        brain.hospitalStats.total += 1;
        if (winner === 'ai') brain.hospitalStats.aiWins += 1;
      },

      // Milliseconds until the AI presses Hospital, or null if it fails to react.
      reactionDelay: function () {
        if (rng() < cfg.miss) return null;
        var j = (rng() * 2 - 1) * cfg.jitter;
        return Math.round(cfg.react * (1 + j));
      },

      choose: function (state) {
        var mine = Rules.availableActions(state.ai);
        if (cfg.styleShift && rng() < cfg.styleShift) brain.style = pick(STYLES, rng);
        if (cfg.policy === 'script') return brain.scripted(state, mine);
        return brain.expected(state, mine);
      },

      // ---------- Beginners: habits a new player can read and learn from ----------
      scripted: function (state, mine) {
        var sc = cfg.script;
        var me = state.ai;
        var can = function (id) { return mine.indexOf(id) !== -1; };
        if (me.frozen > 0) return can('shield') && rng() < 0.5 ? 'shield' : 'wait';
        if (rng() < sc.randomness) {
          var nonWait = mine.filter(function (id) { return id !== 'wait'; });
          return pick(nonWait.length ? nonWait : mine, rng);
        }
        var threat = loadedAttacks(state.player).length > 0;
        var attacks = loadedAttacks(me);
        if (attacks.length) {
          if (threat && can('shield') && rng() < sc.threatShield) return 'shield';
          return attacks[0];
        }
        if (can('shield') && rng() < (threat ? sc.threatShield : sc.shieldRate)) return 'shield';
        // Non-smart beginners sometimes dither instead of reloading.
        if (!sc.smartReload && rng() < 0.12) return 'wait';
        if (can('gunLoad')) return 'gunLoad';
        return pick(mine, rng);
      },

      // ---------- Strategists and up: predict, simulate, weigh ----------
      predict: function (state) {
        var opts = Rules.availableActions(state.player);
        var aiThreat = loadedAttacks(state.ai).length > 0;
        var prior = {};
        opts.forEach(function (id) {
          var t = D.ACTIONS[id].type;
          prior[id] = t === 'attack' ? 2.2 : t === 'reload' ? 1.6 : t === 'defend' ? (aiThreat ? 1.8 : 0.5) : 0.15;
        });
        normalize(prior);
        var key = brain.contextKey(state);
        var hist = brain.history[key];
        if (!hist || sum(hist, opts) < 1) hist = brain.history[key.split('|')[0]];
        var p = {};
        var hs = hist ? sum(hist, opts) : 0;
        // Confidence in history grows with the number of observations.
        var w = hs > 0 ? cfg.predict * Math.min(1, hs / 4) : 0;
        opts.forEach(function (id) {
          p[id] = (1 - w) * prior[id] + w * (hs > 0 ? (hist[id] || 0) / hs : 0);
        });
        normalize(p);
        return p;
      },

      hospitalWinChance: function () {
        var hs = brain.hospitalStats;
        return (hs.aiWins + cfg.hospitalConfidence * 2) / (hs.total + 2);
      },

      evaluate: function (res) {
        var s = res.state;
        if (s.winner === 'ai') return 1;
        if (s.winner === 'player') return -1;
        if (res.outcome === 'hospital') return 2 * brain.hospitalWinChance() - 1;
        var v = 0;
        D.AMMO_WEAPONS.forEach(function (w) {
          if (s.ai.loaded[w] > 0) v += w === 'laser' || w === 'potion' ? 0.14 : 0.11;
          if (s.player.loaded[w] > 0) v -= w === 'laser' || w === 'potion' ? 0.14 : 0.11;
        });
        if (s.player.frozen > 0) v += 0.35;
        if (s.ai.frozen > 0) v -= 0.35;
        return v;
      },

      bias: function (id, state) {
        var t = D.ACTIONS[id].type;
        var b = 0;
        if (t === 'defend') b += cfg.defenseBias;
        if (t === 'wait') b -= 0.08;
        if (brain.style === 'aggressive' && t === 'attack') b += 0.08;
        if (brain.style === 'defensive' && t === 'defend') b += 0.08;
        if (brain.style === 'hoarder' && t === 'reload') b += 0.08;
        // Baiting: when loaded, sometimes hold the shot and guard to draw a reload.
        if (cfg.bait && t === 'defend' && loadedAttacks(state.ai).length) b += cfg.bait * 0.5;
        return b;
      },

      expected: function (state, mine) {
        var options = mine.filter(function (id) {
          if (id === 'godStaff') return rng() < cfg.godUse;
          if (id === 'mirror') return rng() < cfg.mirrorUse;
          return true;
        });
        if (!options.length) options = ['wait'];
        if (rng() < cfg.mistake) {
          var nonWait = options.filter(function (id) { return id !== 'wait'; });
          return pick(nonWait.length ? nonWait : options, rng);
        }
        var pred = brain.predict(state);
        var scored = options.map(function (a) {
          var ev = 0;
          Object.keys(pred).forEach(function (o) {
            ev += pred[o] * brain.evaluate(Rules.resolveTurn(state, o, a));
          });
          return { id: a, ev: ev + brain.bias(a, state) };
        });
        var best = Math.max.apply(null, scored.map(function (s) { return s.ev; }));
        var entries = scored.map(function (s) { return { id: s.id, w: Math.exp((s.ev - best) / cfg.temp) }; });
        return weightedPick(entries, rng);
      }
    };
    return brain;
  }

  function sum(obj, keys) { return keys.reduce(function (s, k) { return s + (obj[k] || 0); }, 0); }
  function normalize(p) {
    var t = Object.keys(p).reduce(function (s, k) { return s + p[k]; }, 0) || 1;
    Object.keys(p).forEach(function (k) { p[k] /= t; });
  }

  D.AI = { createBrain: createBrain };
})(globalThis.D07 = globalThis.D07 || {});
