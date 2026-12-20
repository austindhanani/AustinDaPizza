// Logic tests for 007. Run: node 007/tests/logic.test.js
'use strict';
const path = require('path');
['config', 'rules', 'ai', 'save', 'shop'].forEach(f => require(path.join(__dirname, '..', 'js', f + '.js')));
const D = globalThis.D07;
const { Rules, Shop, Save, AI } = D;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, msg) { if (a !== b) throw new Error((msg || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function truthy(v, msg) { if (!v) throw new Error(msg || 'expected truthy'); }

function freshStore() { return Save.create(Save.memoryStorage()); }
function match(p, a) { return Rules.createMatch(1, p || D.EQUIPPABLE, a || D.EQUIPPABLE); }
function set(state, side, w) { state[side].loaded[w] = 1; return state; }
const turn = (s, p, a) => Rules.resolveTurn(s, p, a);

console.log('Profile & levels');
test('1. new player owns free Gun, Gun Reload, Shield', () => {
  const s = freshStore();
  truthy(s.profile.owned.gun && s.profile.owned.gunReload && s.profile.owned.shield);
  eq(Object.keys(s.profile.owned).length, 3);
  eq(s.profile.coins, 0);
});
test('2. all 20 levels exist and have no lock', () => {
  eq(D.LEVELS.length, 20);
  D.LEVELS.forEach((l, i) => { eq(l.n, i + 1); truthy(!('locked' in l)); });
});
test('3/4. rewards: L1=10, L20=105, formula for all', () => {
  eq(D.LEVELS[0].reward, 10); eq(D.LEVELS[19].reward, 105);
  D.LEVELS.forEach(l => eq(l.reward, 10 + 5 * (l.n - 1)));
});
test('group names', () => {
  eq(D.LEVELS[0].group, 'Beginners'); eq(D.LEVELS[5].group, 'Strategists');
  eq(D.LEVELS[10].group, 'Experts'); eq(D.LEVELS[15].group, 'Legend Age');
});

console.log('Combat rules');
test('6. shooting without reload fails safely (no ammo change, no turn)', () => {
  const s = match();
  const v = Rules.validateAction(s.player, 'gunShot');
  eq(v.ok, false); truthy(/not loaded/.test(v.reason));
  eq(s.player.loaded.gun, 0);
  let threw = false; try { turn(s, 'gunShot', 'wait'); } catch (e) { threw = true; }
  truthy(threw, 'resolveTurn must refuse invalid actions');
});
test('7. reloading enables a later shot, shot consumes ammo', () => {
  let s = match();
  s = turn(s, 'gunLoad', 'wait').state;
  eq(s.player.loaded.gun, 1);
  truthy(Rules.validateAction(s.player, 'gunShot').ok);
  const r = turn(s, 'gunShot', 'gunLoad');
  eq(r.state.player.loaded.gun, 0);
  eq(r.outcome, 'playerWin', 'unprotected opponent eliminated');
});
test('cannot reload an already loaded weapon (no penalty)', () => {
  const s = set(match(), 'player', 'gun');
  eq(Rules.validateAction(s.player, 'gunLoad').ok, false);
});
test('8. Shield blocks normal Gun', () => {
  const r = turn(set(match(), 'player', 'gun'), 'gunShot', 'shield');
  eq(r.outcome, 'continue'); truthy(r.events.some(e => e.type === 'block' && e.item === 'shield'));
});
test('Mirror reflects the Gun back: the shooter dies', () => {
  const r = turn(set(match(), 'player', 'gun'), 'gunShot', 'mirror');
  eq(r.outcome, 'aiWin'); eq(r.state.player.alive, false); eq(r.state.ai.alive, true);
  truthy(r.events.some(e => e.type === 'deflect'));
  truthy(r.events.some(e => e.type === 'hit' && e.reflected && e.target === 'player'));
});
test('9. Shield does NOT block the Laser Gun', () => {
  eq(turn(set(match(), 'player', 'laser'), 'laserShot', 'shield').outcome, 'playerWin');
});
test('10. Mirror counters the Laser Gun', () => {
  const r = turn(set(match(), 'player', 'laser'), 'laserShot', 'mirror');
  eq(r.outcome, 'aiWin', 'laser bounced back kills the shooter'); truthy(r.events.some(e => e.type === 'deflect'));
  eq(turn(set(match(), 'ai', 'laser'), 'mirror', 'laserShot').outcome, 'playerWin', 'works for the player too');
});
test('Potion Mask does not block the Laser', () => {
  eq(turn(set(match(), 'ai', 'laser'), 'mask', 'laserShot').outcome, 'aiWin');
});
test('11. Potion passes through Shield', () => {
  eq(turn(set(match(), 'player', 'potion'), 'potion', 'shield').outcome, 'playerWin');
});
test('12. Mirror and Potion Mask counter the Potion', () => {
  eq(turn(set(match(), 'player', 'potion'), 'potion', 'mirror').outcome, 'aiWin');
  const r = turn(set(match(), 'player', 'potion'), 'potion', 'mask');
  eq(r.outcome, 'continue'); truthy(r.events.some(e => e.type === 'block' && e.item === 'mask'));
});
test('13. Freeze Ray requires reloading', () => {
  const s = match();
  eq(Rules.validateAction(s.player, 'freezeShot').ok, false);
  const s2 = turn(s, 'freezeLoad', 'wait').state;
  truthy(Rules.validateAction(s2.player, 'freezeShot').ok);
});
test('14. Freeze Ray hit freezes for one turn, does not eliminate', () => {
  const r = turn(set(match(), 'player', 'freeze'), 'freezeShot', 'gunLoad');
  eq(r.outcome, 'continue'); eq(r.state.ai.frozen, 1); eq(r.state.ai.alive, true);
  truthy(r.events.some(e => e.type === 'freeze'));
  // after the frozen turn passes it thaws
  const r2 = turn(r.state, 'wait', 'shield');
  eq(r2.state.ai.frozen, 0);
  truthy(Rules.validateAction(r2.state.ai, 'gunShot').ok, 'can attack again once thawed');
});
test('Freeze Ray: Shield blocks, Mirror deflects', () => {
  eq(turn(set(match(), 'player', 'freeze'), 'freezeShot', 'shield').state.ai.frozen, 0);
  const fm = turn(set(match(), 'player', 'freeze'), 'freezeShot', 'mirror');
  eq(fm.state.ai.frozen, 0); eq(fm.state.player.frozen, 1, 'reflected freeze freezes the shooter'); eq(fm.outcome, 'continue');
});
test('15. frozen fighters can defend but cannot attack', () => {
  let s = set(set(match(), 'player', 'freeze'), 'ai', 'gun');
  s = turn(s, 'freezeShot', 'shield').state; // blocked
  s = set(s, 'player', 'freeze');
  // AI loaded gun, gets frozen while reloading laser
  s = turn(s, 'freezeShot', 'laserLoad').state;
  eq(s.ai.frozen, 1);
  eq(Rules.validateAction(s.ai, 'gunShot').ok, false);
  eq(Rules.validateAction(s.ai, 'laserShot').ok, false);
  truthy(Rules.validateAction(s.ai, 'shield').ok);
  truthy(Rules.validateAction(s.ai, 'mirror').ok);
  truthy(Rules.availableActions(s.ai).every(id => D.ACTIONS[id].type !== 'attack'));
});
test('freeze example sequence: freeze then gun wins', () => {
  let s = match();
  s = turn(s, 'freezeLoad', 'gunLoad').state;
  s = turn(s, 'gunLoad', 'shield').state;
  s = turn(s, 'shield', 'gunShot').state;        // AI shot blocked
  s = turn(s, 'freezeShot', 'gunLoad').state;    // AI frozen
  eq(s.ai.frozen, 1);
  const r = turn(s, 'gunShot', 'wait');          // AI can't shoot back; it waits
  eq(r.outcome, 'playerWin');
});
test('16. simultaneous shooting triggers Hospital, no shot resolves', () => {
  const s = set(set(match(), 'player', 'gun'), 'ai', 'gun');
  const r = turn(s, 'gunShot', 'gunShot');
  eq(r.outcome, 'hospital'); eq(r.state.phase, 'hospital');
  eq(r.state.winner, null); eq(r.state.player.alive, true); eq(r.state.ai.alive, true);
  eq(Rules.resolveHospital(r.state, 'player').state.winner, 'player');
  eq(Rules.resolveHospital(r.state, 'ai').state.winner, 'ai');
  const d = Rules.resolveHospital(r.state, null);
  eq(d.outcome, 'continue'); eq(d.state.phase, 'select'); eq(d.state.winner, null);
});
test('Hospital only when both attack', () => {
  const s = set(match(), 'player', 'gun');
  truthy(turn(s, 'gunShot', 'gunLoad').outcome !== 'hospital');
  truthy(turn(match(), 'gunLoad', 'gunLoad').outcome !== 'hospital');
});
test('27. God Staff needs no reload and can never be blocked', () => {
  const s = match();
  truthy(Rules.validateAction(s.player, 'godStaff').ok);
  ['shield', 'mirror', 'mask', 'gunLoad', 'wait'].forEach(d => eq(turn(s, 'godStaff', d).outcome, 'playerWin', d));
  const r = turn(s, 'godStaff', 'gunLoad');
  eq(r.state.player.loaded.gun, 0, 'no ammo spent');
  // only a simultaneous attack (Hospital) stops it from landing
  eq(turn(set(s, 'ai', 'gun'), 'godStaff', 'gunShot').outcome, 'hospital');
});
test('unowned / unequipped items cannot be used', () => {
  const s = Rules.createMatch(1, ['gun', 'shield'], ['gun', 'shield']);
  ['laserShot', 'laserLoad', 'mirror', 'potion', 'mask', 'freezeLoad', 'godStaff'].forEach(a =>
    eq(Rules.validateAction(s.player, a).ok, false, a));
});
test('equipping a weapon always brings its reload', () => {
  const f = Rules.createFighter(['laser']);
  truthy(f.equipped.includes('laserReload'));
});

console.log('AI');
test('AI never picks an invalid action (all levels, many turns)', () => {
  let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let lv = 1; lv <= 20; lv++) {
    for (let g = 0; g < 15; g++) {
      const brain = AI.createBrain(lv, rng);
      let s = Rules.createMatch(lv, D.EQUIPPABLE, D.LEVELS[lv - 1].aiLoadout);
      for (let t = 0; t < 40 && s.phase === 'select'; t++) {
        const a = brain.choose(s);
        truthy(Rules.validateAction(s.ai, a).ok, `L${lv} chose invalid ${a}`);
        const opts = Rules.availableActions(s.player);
        const p = opts[Math.floor(rng() * opts.length)];
        brain.observe(s, p);
        const r = Rules.resolveTurn(s, p, a);
        s = r.state;
        if (s.phase === 'hospital') s = Rules.resolveHospital(s, null).state;
      }
    }
  }
});
test('AI loadouts follow the groups', () => {
  eq(D.LEVELS[0].aiLoadout.join(), 'gun,shield');
  truthy(D.LEVELS[7].aiLoadout.includes('potion') && D.LEVELS[7].aiLoadout.includes('mask'));
  truthy(D.LEVELS[12].aiLoadout.includes('laser') && D.LEVELS[12].aiLoadout.includes('mirror'));
  truthy(D.LEVELS[17].aiLoadout.includes('freeze'));
});
test('17. Hospital reaction gets faster across groups', () => {
  const avg = lv => { const b = AI.createBrain(lv, () => 0.5); return b.reactionDelay(); };
  for (let lv = 2; lv <= 20; lv++) truthy(avg(lv) < avg(lv - 1), 'level ' + lv);
  truthy(avg(1) >= 3000 && avg(5) >= 2000, 'beginners very slow');
  truthy(avg(6) >= 1000 && avg(10) >= 1000, 'strategists slow');
  truthy(avg(11) < 1000 && avg(15) >= 550, 'experts quicker');
  truthy(avg(16) < 550 && avg(20) >= 300, 'legend fast but human-beatable');
  const max = (lv) => D.LEVELS[lv - 1].ai.react * (1 + D.LEVELS[lv - 1].ai.jitter);
  truthy(max(1) < D.RULES.HOSPITAL_WINDOW_MS, 'reaction fits in window');
});
test('level 1 AI is beatable with the obvious read', () => {
  const brain = AI.createBrain(1, () => 0.99); // never random
  let s = Rules.createMatch(1, ['gun', 'shield'], D.LEVELS[0].aiLoadout);
  let wins = 0;
  for (let t = 0; t < 20 && s.phase === 'select'; t++) {
    const a = brain.choose(s);
    // shield when AI is loaded, otherwise shoot if loaded, else reload
    const p = s.ai.loaded.gun ? 'shield' : (s.player.loaded.gun ? 'gunShot' : 'gunLoad');
    brain.observe(s, p);
    s = Rules.resolveTurn(s, p, a).state;
  }
  eq(s.winner, 'player');
});

console.log('Shop & codes');
test('21. Potion bundle 100 grants Potion, Potion Reload, Potion Mask', () => {
  const s = freshStore(); s.profile.coins = 100;
  const r = Shop.buy(s, 'potionBundle');
  truthy(r.ok); eq(s.profile.coins, 0);
  truthy(s.profile.owned.potion && s.profile.owned.potionReload && s.profile.owned.mask);
});
test('22. Freeze Ray bundle 390 grants Freeze Ray + Reload', () => {
  const s = freshStore(); s.profile.coins = 390;
  truthy(Shop.buy(s, 'freezeBundle').ok); eq(s.profile.coins, 0);
  truthy(s.profile.owned.freeze && s.profile.owned.freezeReload);
});
test('23. Laser bundle 400 grants Laser + Reload', () => {
  const s = freshStore(); s.profile.coins = 400;
  truthy(Shop.buy(s, 'laserBundle').ok); eq(s.profile.coins, 0);
  truthy(s.profile.owned.laser && s.profile.owned.laserReload && !s.profile.owned.mirror);
});
test('24. Laser+Mirror bundle 460 grants all three', () => {
  const s = freshStore(); s.profile.coins = 460;
  truthy(Shop.buy(s, 'laserMirrorBundle').ok); eq(s.profile.coins, 0);
  truthy(s.profile.owned.laser && s.profile.owned.laserReload && s.profile.owned.mirror);
});
test('25. Mirror costs 80', () => {
  eq(Shop.product('mirror').price, 80);
  const s = freshStore(); s.profile.coins = 79;
  eq(Shop.buy(s, 'mirror').ok, false); eq(s.profile.coins, 79);
  s.profile.coins = 80; truthy(Shop.buy(s, 'mirror').ok); eq(s.profile.coins, 0);
});
test('no double charge: owned parts credited, owned products not re-bought', () => {
  const s = freshStore(); s.profile.coins = 1000;
  Shop.buy(s, 'mirror');
  eq(Shop.effectivePrice(s.profile, 'laserMirrorBundle'), 380);
  eq(Shop.buy(s, 'mirror').ok, false); eq(s.profile.coins, 920);
  Shop.buy(s, 'laserMirrorBundle'); eq(s.profile.coins, 540);
  eq(Shop.buy(s, 'laserBundle').ok, false); eq(s.profile.coins, 540);
});
test('26. God Staff purchasable for 25,000', () => {
  const s = freshStore(); s.profile.coins = 25000;
  truthy(Shop.buy(s, 'godStaff').ok); eq(s.profile.coins, 0); truthy(s.profile.owned.godStaff);
});
test('28. AUSTIN grants 250,000 exactly once (case-insensitive, trimmed)', () => {
  const s = freshStore();
  truthy(Shop.redeem(s, '  austin ').ok); eq(s.profile.coins, 250000);
  const r = Shop.redeem(s, 'AUSTIN'); eq(r.ok, false); truthy(r.already); eq(s.profile.coins, 250000);
});
test('29. 0308 grants God Staff + 1,000 if not owned', () => {
  const s = freshStore();
  const r = Shop.redeem(s, '0308'); truthy(r.ok); eq(r.coins, 1000);
  truthy(s.profile.owned.godStaff); eq(s.profile.coins, 1000);
  // repeat window: again within 10 minutes gives 15,000 (God Staff now owned)
  const t0 = s.codeTimes['0308'];
  const r2 = Shop.redeem(s, '0308', t0 + 5 * 60 * 1000); truthy(r2.ok); eq(r2.coins, 15000); eq(s.profile.coins, 16000);
  truthy(Shop.redeem(s, ' 0308 ', t0 + 9 * 60 * 1000).ok); eq(s.profile.coins, 31000);
  const r3 = Shop.redeem(s, '0308', t0 + 10 * 60 * 1000 + 1); eq(r3.ok, false); truthy(r3.already); eq(s.profile.coins, 31000);
  eq(Shop.winValue(s), 10, 'multiplier does not stack');
});
test('0308 turns on the x10 win multiplier (and only 0308 does)', () => {
  const s = freshStore();
  eq(Shop.winValue(s), 1);
  Shop.redeem(s, 'AUSTIN'); eq(Shop.winValue(s), 1);
  Shop.redeem(s, '0308'); eq(Shop.winValue(s), 10);
});
test('0308 removes the God Staff from Level 20 only', () => {
  const s = freshStore();
  truthy(Shop.aiLoadoutFor(s, 20).includes('godStaff'));
  Shop.redeem(s, '0308');
  truthy(!Shop.aiLoadoutFor(s, 20).includes('godStaff'));
  truthy(Shop.aiLoadoutFor(s, 20).includes('mirror'), 'rest of the arsenal kept');
  truthy(Shop.aiLoadoutFor(s, 19).includes('godStaff'));
});
test('0308 redeemed before repeat windows: window starts on next attempt', () => {
  const storage = Save.memoryStorage();
  storage.setItem('d07.codes', JSON.stringify({ '0308': true }));
  storage.setItem('d07.profile', JSON.stringify({ owned: { godStaff: true } }));
  const s = Save.create(storage);
  const now = 1e12;
  truthy(Shop.redeem(s, '0308', now).ok); eq(s.profile.coins, 15000);
  eq(Shop.redeem(s, '0308', now + 10 * 60 * 1000 + 1).ok, false);
});
test('30. 0308 grants 15,000 if God Staff already owned', () => {
  const s = freshStore(); s.profile.coins = 25000; Shop.buy(s, 'godStaff');
  const r = Shop.redeem(s, '0308'); truthy(r.ok); eq(r.coins, 15000); eq(s.profile.coins, 15000);
});
test('31. redeemed codes persist across restart, stored separately', () => {
  const storage = Save.memoryStorage();
  const s = Save.create(storage); Shop.redeem(s, 'AUSTIN'); Shop.redeem(s, '0308');
  truthy(JSON.parse(storage.getItem('d07.codes')).AUSTIN);
  truthy(!('AUSTIN' in JSON.parse(storage.getItem('d07.profile'))));
  const s2 = Save.create(storage);
  eq(s2.profile.coins, 251000); truthy(s2.profile.owned.godStaff);
  eq(Shop.redeem(s2, 'austin').ok, false); eq(s2.profile.coins, 251000);
  eq(s2.codeTimes['0308'], s.codeTimes['0308'], 'repeat window start persists');
  eq(Shop.redeem(s2, '0308', s.codeTimes['0308'] + 11 * 60 * 1000).ok, false); eq(s2.profile.coins, 251000);
});
test('invalid codes give an error and nothing else', () => {
  const s = freshStore(); const r = Shop.redeem(s, 'nope'); eq(r.ok, false); eq(s.profile.coins, 0);
});

console.log('Persistence');
test('19/32. settings (keys, graphics, sound) persist', () => {
  const storage = Save.memoryStorage();
  const s = Save.create(storage);
  s.settings.keys.gunShot = 'P'; s.settings.graphics.preset = 'low'; s.settings.sound.music = 0.1; s.settings.sound.sfxMuted = true;
  s.saveSettings();
  const s2 = Save.create(storage);
  eq(s2.settings.keys.gunShot, 'P'); eq(s2.settings.graphics.preset, 'low');
  eq(s2.settings.sound.music, 0.1); eq(s2.settings.sound.sfxMuted, true);
});
test('corrupted saves fall back safely', () => {
  const storage = Save.memoryStorage();
  storage.setItem('d07.profile', '{not json'); storage.setItem('d07.settings', '[1,2]');
  storage.setItem('d07.codes', '"x"');
  const s = Save.create(storage);
  eq(s.profile.coins, 0); truthy(s.profile.owned.gun); eq(s.settings.keys.hospital, 'H');
  const p = Save.validateProfile({ coins: -50, owned: { laser: true, bogus: true } });
  eq(p.coins, 0); truthy(p.owned.laserReload); truthy(!p.owned.bogus);
  const k = Save.validateSettings({ keys: { gunShot: 'H', hospital: 'H' } });
  const hs = Object.values(k.keys).filter(v => v === 'H').length; eq(hs, 1, 'no duplicate binding');
});
test('default keybinds are exact', () => {
  const exp = { hospital: 'H', gunShot: 'W', gunLoad: 'D', shield: 'S', potion: 'Q', potionLoad: 'A', mask: 'X', laserShot: 'E', laserLoad: 'R', mirror: 'F', freezeShot: 'Z', freezeLoad: 'C' };
  Object.keys(exp).forEach(a => eq(D.DEFAULT_KEYS[a], exp[a], a));
});
test('no loadout: every owned item is usable in a match at once', () => {
  const s = freshStore();
  eq(Shop.arsenal(s.profile).join(), 'gun,shield');
  s.profile.coins = 1000; Shop.buy(s, 'potionBundle'); Shop.buy(s, 'freezeBundle');
  const m = Rules.createMatch(1, Shop.arsenal(s.profile), ['gun', 'shield']);
  ['gunLoad', 'potionLoad', 'freezeLoad', 'shield', 'mask'].forEach(a => truthy(Rules.validateAction(m.player, a).ok, a));
  eq(Rules.validateAction(m.player, 'laserLoad').ok, false, 'unowned laser');
  // load several weapons over turns, then fire whichever you like
  let st = Rules.resolveTurn(m, 'gunLoad', 'wait').state;
  st = Rules.resolveTurn(st, 'potionLoad', 'wait').state;
  truthy(Rules.validateAction(st.player, 'gunShot').ok && Rules.validateAction(st.player, 'potion').ok);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
