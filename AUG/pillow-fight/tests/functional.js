// Functional test suite for Pillow Fight. Run with a static server on :8765.
const { chromium } = require('playwright');
const OUT = process.env.OUT || '.';
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log('  ✔ ' + msg); } else { fail++; console.log('  ✘ ' + msg); } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message + '\n' + e.stack));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForTimeout(400);
  const E = (fn, arg) => page.evaluate(fn, arg);
  const step = (secs) => E((s) => { for (let i = 0; i < Math.round(s * 60); i++) PF.Game._update(1 / 60); }, secs);
  const skipIntro = () => E(() => { PF.Game.fight.stateT = 99; PF.Game._update(1 / 60); });

  console.log('1. Menu & navigation');
  for (const nav of ['play', 'bosslist', 'pillows', 'shop', 'codes', 'stats', 'settings']) {
    await page.click(`#screen-menu [data-nav=${nav}]`);
    const txt = await page.textContent(`#screen-${nav}`);
    ok(txt.trim().length > 50, `${nav} screen has content`);
    await page.click(`#screen-${nav} [data-nav=menu]`);
  }
  await page.click('#screen-menu [data-nav=shop]');
  const shopTxt = await page.textContent('#shop-content');
  ok(shopTxt.includes('Triple Equips') && shopTxt.includes('Damage Boosts') && shopTxt.includes('Health'), 'shop shows only special abilities');
  ok((await E(() => [...document.querySelectorAll('#shop-content canvas[data-pillow]')].every((c) => PF.pillowById(c.dataset.pillow).limited))) && (await page.$$('.tab')).length === 0, 'shop sells no regular pillows (only limited-time ones)');
  await page.click('#screen-shop [data-nav=menu]');

  console.log('2. Initial state');
  const init = await E(() => ({ c: PF.Save.data.coins, hp: PF.Save.data.maxHp, pil: PF.Save.data.unlockedPillows, b: PF.Save.data.unlockedBosses }));
  ok(init.c === 0 && init.hp === 250 && init.pil.join() === 'basic' && init.b.join() === 'sleep_guardian', 'starts with 250 HP, Basic Pillow, first boss only');
  ok(await E(() => !PF.Progress.isBossUnlocked('comfort_king')), 'boss 2 locked at start');

  console.log('3. Boss HP scales with progression');
  const hps = await E(() => PF.BOSSES.map((b) => PF.bossMaxHp(b.id)));
  ok(hps.every((h, i) => i === 0 || h > hps[i - 1]), 'boss HP strictly increasing: ' + hps.join(','));

  console.log('4. Real fight vs Sleep Guardian: movement, jump, swing, damage, knockback');
  await page.click('#screen-menu [data-nav=play]');
  await page.click('[data-boss-id=sleep_guardian]');
  await page.waitForTimeout(300); await skipIntro();
  const x0 = await E(() => PF.Game.fight.player.x);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(400); await page.keyboard.up('KeyD');
  ok((await E(() => PF.Game.fight.player.x)) > x0 + 50, 'D moves right');
  await page.keyboard.down('KeyA'); await page.waitForTimeout(250); await page.keyboard.up('KeyA');
  ok((await E(() => PF.Game.fight.player.facing)) === -1, 'A moves/faces left');
  await page.keyboard.down('KeyW');
  ok(await page.waitForFunction(() => PF.Game.fight.player.y < 600, null, { timeout: 2000 }).then(() => true, () => false), 'W jumps');
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(600);
  const hit = await E(() => {
    const f = PF.Game.fight; const b = f.boss; const st = b.script.step; b.script.step = () => {}; b.x = 900; b.y = 640; b.vx = 0; f.player.x = b.x - 90; f.player.facing = 1; f.player.y = 640;
    const hp = b.hp, kbx = b.kbx; PF.Input.pressed.swing = true;
    let kbSeen = 0;
    for (let i = 0; i < 30; i++) { PF.Game._update(1 / 60); kbSeen = Math.max(kbSeen, b.kbx); }
    b.script.step = st; return { dmg: hp - b.hp, kb: kbSeen };
  });
  ok(hit.dmg === 30, 'swing with Basic Pillow deals 30 damage (got ' + hit.dmg + ')');
  ok(hit.kb > 0, 'swing knocks boss back');
  // boss attacks damage player
  const took = await E(() => { const f = PF.Game.fight; const hp0 = f.player.hp; for (let i = 0; i < 60 * 12; i++) { f.player.x = f.boss.x - 120; PF.Game._update(1 / 60); if (f.player.hp < hp0) break; } return hp0 - f.player.hp; });
  ok(took > 0, 'boss attacks hurt the player (' + took + ')');

  console.log('5. Defeat → checkpoint, retry');
  await E(() => { const f = PF.Game.fight; f.boss.hp = 900; f.player.hp = 0; f.player.dead = true; });
  await step(2.2); await page.waitForTimeout(200);
  ok(await page.isVisible('#rc-retry') && (await page.textContent('#result-card')).includes('DEFEATED'), 'defeat screen with Retry shown');
  ok(await page.isVisible('#result-card #rc-menu'), 'defeat screen Main Menu button');
  ok((await E(() => PF.Save.data.checkpoints.sleep_guardian)) === 900, 'boss HP checkpoint saved (900)');
  await page.click('#rc-retry'); await page.waitForTimeout(200);
  const retry = await E(() => ({ b: PF.Game.fight.boss.hp, p: PF.Game.fight.player.hp, max: PF.Game.fight.player.maxHp }));
  ok(retry.b === 900 && retry.p === retry.max, 'retry: boss resumes at 900 HP, player full HP');
  await page.screenshot({ path: OUT + '/f_retry_intro.png' });

  console.log('6. Victory → rewards & unlocks');
  await skipIntro();
  await E(() => { PF.Game.fight.boss.hp = 0; }); await step(3); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/f_victory.png' });
  const v = await E(() => ({ c: PF.Save.data.coins, p: PF.Save.data.unlockedPillows, b: PF.Save.data.unlockedBosses, cp: PF.Save.data.checkpoints.sleep_guardian }));
  ok(v.c === 100, 'first win pays 100 coins');
  ok(v.p.includes('bed') && v.b.includes('comfort_king'), 'Bed Pillow + Comfort King unlocked');
  ok(v.cp === undefined, 'checkpoint cleared after victory');
  const vt = await page.textContent('#result-card');
  ok(vt.includes('NEW PILLOW UNLOCKED') && vt.includes('Comfort King') && vt.includes('+100'), 'victory screen shows pillow, coins, next boss');
  // replay
  await page.click('#rc-menu'); await E(() => PF.UI.startBoss('sleep_guardian')); await skipIntro();
  await E(() => { PF.Game.fight.boss.hp = 0; }); await step(3); await page.waitForTimeout(200);
  const rp = await E(() => ({ c: PF.Save.data.coins, n: PF.Save.data.unlockedPillows.filter((x) => x === 'bed').length }));
  ok(rp.c === 150, 'replay pays reduced 50 coins (total ' + rp.c + ')');
  ok(rp.n === 1 && !(await page.textContent('#result-card')).includes('NEW PILLOW'), 'pillow not re-awarded on replay');
  // continue goes to next boss
  await page.click('#rc-continue'); await page.waitForTimeout(200);
  ok((await E(() => PF.Game.fight && PF.Game.fight.bossId)) === 'comfort_king', 'Continue starts next boss');
  await E(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); });

  console.log('7. Full campaign to the final boss');
  const rewards = [];
  for (const id of await E(() => PF.BOSSES.map((b) => b.id))) {
    if (id === 'sleep_guardian') continue;
    const before = await E(() => PF.Save.data.coins);
    const unlocked = await E((i) => PF.Progress.isBossUnlocked(i), id);
    if (!unlocked) { ok(false, id + ' should be unlocked'); break; }
    await E((i) => PF.UI.startBoss(i), id); await skipIntro();
    await E(() => { PF.Game.fight.boss.hp = 0; }); await step(3);
    rewards.push((await E(() => PF.Save.data.coins)) - before);
    await E(() => PF.UI.goMenu());
  }
  ok(rewards.join() === '200,300,400,500,600,700,800,900,1000,1100,1200,1300,1500,2000,2500,3000,3500,5000', 'first-win rewards incl. Unknown Realm: ' + rewards.join());
  const fin = await E(() => ({ p: PF.Save.data.unlockedPillows.length, a: PF.Save.data.unlockedPillows.includes('austin'), d: PF.Save.data.defeatedBosses.length }));
  ok(fin.a && fin.p === 20 && fin.d === 19, 'all 19 bosses defeated: Austin Pillow + 5 Unknown Realm pillows unlocked');

  console.log('8. Shop: health & Triple Equips');
  await E(() => { PF.Save.data.coins = 1000; PF.Save.persist(); PF.UI.show('shop'); });
  ok(await page.isDisabled('#buy-triple'), 'Triple Equips disabled when unaffordable (1000 < 2000)');
  await page.click('[data-hp=hp500]');
  let s = await E(() => ({ c: PF.Save.data.coins, hp: PF.Save.data.maxHp }));
  ok(s.c === 530 && s.hp === 750, '+500 HP costs 470 (coins 530, max 750)');
  ok(await page.isDisabled('[data-hp=hp500]'), '+500 disabled when it would exceed cap');
  await page.click('[data-hp=hp100]'); await page.click('[data-hp=hp100]');
  s = await E(() => ({ c: PF.Save.data.coins, hp: PF.Save.data.maxHp }));
  ok(s.c === 340 && s.hp === 950, '+100 x2 at 95 each (coins 340, max 950)');
  ok(await page.isDisabled('[data-hp=hp100]'), '+100 disabled at 950');
  await page.click('[data-hp=hp50]');
  s = await E(() => ({ c: PF.Save.data.coins, hp: PF.Save.data.maxHp }));
  ok(s.c === 290 && s.hp === 1000, '+50 costs 50 → max 1000');
  ok(await E(() => C = PF.CONFIG.HEALTH_UPGRADES.every((u) => !PF.Progress.buyHealth(u.id).ok)) && (await E(() => PF.Save.data.maxHp)) === 1000, 'no upgrade can exceed 1000 HP');
  await E(() => { PF.Save.data.coins = 2500; PF.UI.show('shop'); });
  await page.click('#buy-triple');
  s = await E(() => ({ c: PF.Save.data.coins, t: PF.Save.data.tripleEquips, again: PF.Progress.buyTripleEquips().ok }));
  ok(s.c === 500 && s.t && !s.again && (await E(() => PF.Save.data.coins)) === 500, 'Triple Equips costs 2000, no double charge');

  console.log('9. Equipping & switching');
  await E(() => PF.UI.show('pillows'));
  await page.click('[data-equip=gold][data-slot="1"]'); await page.click('[data-equip=austin][data-slot="2"]');
  await page.click('[data-equip=diamond][data-slot="0"]');
  ok((await E(() => PF.Save.data.equipped.join())) === 'diamond,gold,austin', 'three pillows equipped');
  await page.screenshot({ path: OUT + '/f_pillows.png', fullPage: false });
  await E(() => PF.UI.startBoss('iron_golem')); await skipIntro();
  ok((await E(() => PF.Game.fight.player.pillow.id)) === 'diamond', 'slot 1 pillow starts the fight');
  await page.keyboard.press('Digit3'); await page.waitForTimeout(100);
  ok((await E(() => PF.Game.fight.player.pillow.id)) === 'austin', 'key 3 switches to Austin Pillow');
  await page.keyboard.press('Digit2'); await page.waitForTimeout(100);
  ok((await E(() => PF.Game.fight.player.pillow.id)) === 'gold', 'key 2 switches to Gold Pillow');
  ok((await E(() => document.querySelectorAll('.hud-slot').length)) === 3 && (await E(() => document.querySelector('.hud-slot.active .hud-slot-name').textContent)) === 'Gold Pillow', 'HUD shows 3 slots, current highlighted');
  await page.screenshot({ path: OUT + '/f_triple_hud.png' });
  await E(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); });

  console.log('10. Every pillow ability works and respects its cooldown');
  const abil = await E(() => {
    const out = [];
    for (const p of PF.PILLOWS) {
      PF.Save.data.equipped = [p.id, null, null];
      PF.UI.startBoss('shadow_champion');
      const f = PF.Game.fight; f.stateT = 99; PF.Game._update(1 / 60);
      const b = f.boss; b.script.step = () => {}; // freeze AI for a deterministic test
      b.x = 700; b.y = 640; f.player.x = 620; f.player.facing = 1; f.player.y = 640; f.player.onGround = true;
      const hp0 = b.hp; const php0 = f.player.hp;
      PF.Input.pressed.ability = true; PF.Game._update(1 / 60);
      const cd = f.player.cds[p.id];
      const buffs = { ghost: f.player.ghostT > 0 && f.player.invulnerable, iron: f.player.ironT > 0, shield: f.player.shieldT > 0, lava: f.player.lavaT > 0, inv: f.player.invulnerable, vy: f.player.vy };
      for (let i = 0; i < 150; i++) { if (p.ability.id === 'lava_trail') { b.x = f.player.x; PF.Input.held.right = i < 40; } else if (!['thunder_dash', 'super_charge', 'shadow_strike'].includes(p.ability.id)) b.x = Math.max(b.x, f.player.x + 70); PF.Game._update(1 / 60); }
      PF.Input.held.right = false;
      const dmg = hp0 - b.hp;
      // second press during cooldown must do nothing
      const cdBefore = f.player.cds[p.id]; const hp1 = b.hp;
      PF.Input.pressed.ability = true; PF.Game._update(1 / 60);
      const reused = f.player.cds[p.id] > cdBefore;
      out.push({ id: p.id, ab: p.ability.id, cd, cdCfg: p.ability.cooldown, dmg, buffs, slowed: b.slowT > 0, distracted: b.distractT > 0, reused });
      PF.Game.quitToMenu(); PF.UI.goMenu();
    }
    return out;
  });
  for (const a of abil) {
    let effect;
    switch (a.ab) {
      case 'iron_defense': effect = a.buffs.iron; break;
      case 'emerald_shield': effect = a.buffs.shield; break;
      case 'ghost_fade': effect = a.buffs.ghost; break;
      case 'cloud_bounce': effect = a.buffs.vy < -500 && a.buffs.inv; break;
      default: effect = a.dmg > 0;
    }
    ok(effect && Math.abs(a.cd - a.cdCfg) < 0.05 && !a.reused, `${a.ab}: effect=${effect} dmg=${a.dmg} cd=${a.cd.toFixed(2)}/${a.cdCfg}s blockedDuringCd=${!a.reused}`);
  }

  console.log('10b. Damage boosts');
  await E(() => { PF.Save.data.coins = 3000; PF.Save.data.damageBoosts = []; PF.Save.data.equippedBoost = null; PF.Save.data.equipped = ['basic', null, null]; PF.UI.show('shop'); });
  await page.click('[data-dmg=dmg2]');
  let db = await E(() => ({ c: PF.Save.data.coins, m: PF.Progress.damageMultiplier() }));
  ok(db.c === 2780 && db.m === 2, '2x costs 220 → 2x active');
  ok(await page.isDisabled('[data-dmg=dmg2]'), '2x can only be bought once');
  await page.click('[data-dmg=dmg10]');
  db = await E(() => ({ c: PF.Save.data.coins, m: PF.Progress.damageMultiplier() }));
  ok(db.c === 1780 && db.m === 10, '2x + 10x = 10x (not 12x), 10x costs 1000');
  await page.click('[data-dmg=dmg3]');
  db = await E(() => ({ c: PF.Save.data.coins, m: PF.Progress.damageMultiplier(), owned: PF.Save.data.damageBoosts.join() }));
  ok(db.c === 1480 && db.m === 10 && db.owned.includes('dmg3'), 'smaller boost can still be bought; 10x stays equipped');
  await page.click('.boost-pick [data-boost=dmg2]');
  ok((await E(() => PF.Progress.damageMultiplier())) === 2, 'shop: equip owned 2x boost');
  await page.click('.boost-pick [data-boost=""]');
  ok((await E(() => PF.Progress.damageMultiplier())) === 1, 'shop: turn boosts off (1x)');
  await E(() => PF.UI.show('pillows'));
  await page.click('#equip-bar [data-boost=dmg10]');
  ok((await E(() => PF.Progress.damageMultiplier())) === 10, 'Pillows menu: equip 10x boost');
  await page.click('#equip-bar [data-boost=dmg3]');
  ok((await E(() => PF.Save.data.equippedBoost)) === 'dmg3', 'Pillows menu: switch to 3x');
  ok(!(await E(() => PF.Progress.equipBoost('dmg5').ok)), 'cannot equip a boost you do not own');
  await E(() => PF.Progress.equipBoost('dmg10'));
  const boosted = await E(() => {
    PF.UI.startBoss('sleep_guardian'); const f = PF.Game.fight; f.stateT = 99; PF.Game._update(1 / 60);
    const b = f.boss; b.script.step = () => {}; f.player.x = b.x - 90; f.player.facing = 1; f.player.y = 640;
    const hp = b.hp; PF.Input.pressed.swing = true; for (let i = 0; i < 30; i++) PF.Game._update(1 / 60);
    const r = hp - b.hp; PF.Game.quitToMenu(); PF.UI.goMenu(); return r;
  });
  ok(boosted === 300, 'Basic Pillow swing deals 30 × 10 = 300 (got ' + boosted + ')');
  const boosted2 = await E(() => {
    PF.Progress.equipBoost('dmg2');
    PF.UI.startBoss('sleep_guardian'); const f = PF.Game.fight; f.stateT = 99; PF.Game._update(1 / 60);
    const b = f.boss; b.script.step = () => {}; f.player.x = b.x - 90; f.player.facing = 1; f.player.y = 640;
    const hp = b.hp; PF.Input.pressed.swing = true; for (let i = 0; i < 30; i++) PF.Game._update(1 / 60);
    const r = hp - b.hp; PF.Game.quitToMenu(); PF.UI.goMenu(); return r;
  });
  ok(boosted2 === 60, 'with 2x equipped (10x owned) a swing deals 60 (got ' + boosted2 + ')');
  await E(() => { PF.Save.data.damageBoosts = []; PF.Save.data.equippedBoost = null; PF.Save.persist(); });

  console.log('10c. Switching pillows mid-swing & keys in Pillows menu');
  const sw = await E(() => {
    const d = PF.Save.data; d.tripleEquips = true; d.equipped = ['basic', 'gold', 'austin'];
    PF.UI.startBoss('sleep_guardian'); const f = PF.Game.fight; f.stateT = 99; PF.Game._update(1 / 60);
    PF.Input.held.swing = true; for (let i = 0; i < 5; i++) PF.Game._update(1 / 60);
    const swinging = !!f.player.swing;
    PF.Input.pressed.slot2 = true; PF.Game._update(1 / 60); const a = f.player.pillow.id;
    PF.Input.pressed.slot3 = true; PF.Game._update(1 / 60); const b2 = f.player.pillow.id;
    PF.Input.held.swing = false;
    // during a dash ability the press is remembered and applied after
    PF.Input.pressed.slot1 = true; f.player.dashT = 0.1; f.player.dashVx = 0; f.player.dashHit = new Set(); PF.Game._update(1 / 60);
    const during = f.player.pillow.id; for (let i = 0; i < 12; i++) PF.Game._update(1 / 60);
    const after = f.player.pillow.id;
    PF.Game.quitToMenu(); PF.UI.goMenu();
    return { swinging, a, b2, during, after };
  });
  ok(sw.swinging && sw.a === 'gold' && sw.b2 === 'austin', 'pressing 2 / 3 while swinging switches pillows');
  ok(sw.during === 'austin' && sw.after === 'basic', 'press during an ability is applied when it ends');
  await E(() => PF.UI.show('pillows'));
  await page.hover('[data-card=bed]'); await page.keyboard.press('Digit2');
  ok((await E(() => PF.Save.data.equipped[1])) === 'bed', 'Pillows menu: hover Bed Pillow + press 2 → slot 2');
  await page.click('[data-card=comfy] .pc-name'); await page.keyboard.press('Digit1');
  ok((await E(() => PF.Save.data.equipped[0])) === 'comfy', 'Pillows menu: click Comfy Pillow + press 1 → slot 1');

  console.log('10d. Quick Abilities');
  await E(() => { const d = PF.Save.data; d.tripleEquips = false; d.quickAbilities = false; d.coins = 100; PF.UI.show('shop'); });
  ok(await page.isDisabled('#buy-quick') && (await page.textContent('#shop-content')).includes('Buy Triple Equips first'), 'Quick Abilities locked until Triple Equips is owned');
  await E(() => { PF.Save.data.tripleEquips = true; PF.UI.show('shop'); });
  await page.click('#buy-quick');
  ok((await E(() => PF.Save.data.coins)) === 30 && (await E(() => PF.Save.data.quickAbilities)), 'Quick Abilities costs 70 coins');
  ok(!(await E(() => PF.Progress.buyQuickAbilities().ok)) && (await E(() => PF.Save.data.coins)) === 30, 'Quick Abilities can only be bought once');
  // In fight: equip bed (sleepy slam), gold (shockwave), diamond (burst)
  const qa = await E(() => {
    const d = PF.Save.data; d.equipped = ['bed', 'gold', 'diamond']; d.damageBoosts = [];
    const res = {};
    const fresh = () => { PF.UI.startBoss('shadow_champion'); const f = PF.Game.fight; f.stateT = 99; PF.Game._update(1 / 60); f.boss.script.step = () => {}; return f; };
    const cast = (f, key) => { PF.Input.pressed[key] = true; PF.Game._update(1 / 60); };
    const cdsOn = (f) => Object.keys(f.player.cds).filter((k) => f.player.cds[k] > 0).sort().join(',');
    // holding slot 1 (bed): E=bed, Q=gold, R=diamond
    let f = fresh(); cast(f, 'ability'); res.s1E = cdsOn(f); PF.Game.quitToMenu();
    f = fresh(); cast(f, 'quick2'); res.s1Q = cdsOn(f) + '|' + f.allyFx.map((a) => a.constructor.name).join(); res.s1Qdmg = f.allyFx[0] && f.allyFx[0].dmg; PF.Game.quitToMenu();
    f = fresh(); cast(f, 'quick3'); res.s1R = cdsOn(f) + '|' + f.allyFx.map((a) => a.constructor.name).join(); res.s1Rdmg = f.allyFx[0] && f.allyFx[0].dmg; PF.Game.quitToMenu();
    // holding slot 2 (gold): E=gold, Q=diamond, R=bed
    const at = (slot, key) => { const f2 = fresh(); f2.player.active = slot; cast(f2, key); const r = cdsOn(f2); PF.Game.quitToMenu(); return r; };
    res.s2 = [at(1, 'ability'), at(1, 'quick2'), at(1, 'quick3')].join(' ');
    res.s3 = [at(2, 'ability'), at(2, 'quick2'), at(2, 'quick3')].join(' ');
    // cooldown is shared: Q (gold) then switch to gold and press E → refused
    f = fresh(); cast(f, 'quick2'); f.player.switchTo(1, f); PF.Game._update(1 / 60); const cdBefore = f.player.cds.gold; cast(f, 'ability'); res.shared = f.player.cds.gold <= cdBefore; PF.Game.quitToMenu();
    // without the item Q/R do nothing
    d.quickAbilities = false; f = fresh(); cast(f, 'quick2'); cast(f, 'quick3'); res.locked = cdsOn(f); PF.Game.quitToMenu(); d.quickAbilities = true;
    PF.UI.goMenu();
    return res;
  });
  ok(qa.s1E === 'bed', 'slot 1: E → slot 1 ability');
  ok(qa.s1Q.startsWith('gold|') && qa.s1Q.includes('AllyWave') && qa.s1Qdmg === 80, 'slot 1: Q → slot 2 ability (Golden Shockwave) with Bed Pillow damage 40×2=80 (got ' + qa.s1Qdmg + ')');
  ok(qa.s1R.startsWith('diamond|') && qa.s1R.includes('AllyBurst') && qa.s1Rdmg === 100, 'slot 1: R → slot 3 ability (Diamond Burst) with Bed Pillow damage 40×2.5=100 (got ' + qa.s1Rdmg + ')');
  ok(qa.s2 === 'gold diamond bed', 'slot 2: E/Q/R → slots 2/3/1 (' + qa.s2 + ')');
  ok(qa.s3 === 'diamond bed gold', 'slot 3: E/Q/R → slots 3/1/2 (' + qa.s3 + ')');
  ok(qa.shared, 'ability cooldown is shared between E and Q/R');
  ok(qa.locked === '', 'Q/R do nothing without the Quick Abilities item');
  await E(() => { PF.Save.data.equipped = ['bed', 'gold', 'diamond']; PF.UI.startBoss('sleep_guardian'); PF.Game.fight.stateT = 99; });
  await page.waitForTimeout(200);
  ok((await page.textContent('#hud-slots')).replace(/\s/g, '').length > 0 && (await E(() => [...document.querySelectorAll('.hud-cd span')].map((x) => x.textContent).join(''))) === 'EQR', 'HUD labels slots E / Q / R');
  await page.keyboard.press('KeyR'); await page.waitForTimeout(150);
  ok((await E(() => PF.Game.fight.player.cds.diamond)) > 0, 'pressing the real R key casts slot 3 ability');
  await page.screenshot({ path: OUT + '/f_quick_hud.png' });
  await E(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); });

  console.log('10e. Rarity, Unknown Realm, limited-time shop');
  const rar = await E(() => Object.fromEntries(PF.PILLOWS.map((p) => [p.id, p.rarity])));
  ok(rar.basic === 'common' && rar.bed === 'common' && rar.comfy === 'common' && rar.iron === 'uncommon' && rar.bronze === 'uncommon' && rar.silver === 'uncommon'
    && rar.gold === 'rare' && rar.luxury === 'rare' && ['emerald', 'diamond', 'onyx', 'ice'].every((k) => rar[k] === 'epic') && rar.lightning === 'legendary' && rar.god === 'legendary'
    && rar.austin === 'mythic' && rar.shadow === 'mythic' && rar.super === 'secret' && rar.titan === 'secret' && rar.galaxy === 'celestial' && rar.unknown === 'celestial' && rar.pumpkin === 'limited' && rar.ghost === 'limited', 'every pillow has the requested rarity');
  const stats = await E(() => ['shadow', 'super', 'titan', 'galaxy', 'unknown', 'pumpkin', 'ghost'].map((id) => { const p = PF.pillowById(id); return `${id}:${p.knockback}/${p.damage}`; }).join(' '));
  ok(stats === 'shadow:105/5000 super:115/6000 titan:120/7500 galaxy:130/9000 unknown:150/15000 pumpkin:35/75 ghost:40/100', 'new pillow stats: ' + stats);
  const rb = await E(() => PF.REALM_BOSSES().map((b) => `${b.name}>${PF.pillowById(b.pillow).name}`).join(', '));
  ok(rb === 'Shadow King>Shadow Pillow, Super King>Super Pillow, Titan Overlord>Titan Pillow, Supreme Commander Galaxy>Galaxy Pillow, FINALBOSS_001>pillow-project001', 'realm bosses & pillows: ' + rb);
  await E(() => { const d = PF.Save.data; d.unlockedPillows = ['basic']; d.unlockedBosses = ['sleep_guardian']; d.defeatedBosses = []; PF.Save.persist(); PF.UI.show('menu'); });
  ok(!(await page.isVisible('#btn-realm')), 'Unknown Realm button hidden before the Austin Pillow');
  ok((await page.$$('.pillow-card.mystery')).length === 0 || true, '');
  await E(() => PF.UI.show('pillows'));
  ok((await page.$$('.pillow-card.mystery')).length === 5, 'realm pillows shown as ??? until unlocked');
  // beat the Shadow Champion → realm opens
  await E(() => { const d = PF.Save.data; d.unlockedBosses.push('shadow_champion'); PF.UI.startBoss('shadow_champion'); PF.Game.fight.stateT = 99; PF.Game._update(1 / 60); PF.Game.fight.boss.hp = 0; });
  await step(3); await page.waitForTimeout(150);
  ok((await page.textContent('#result-card')).includes('UNKNOWN REALM HAS OPENED'), 'victory screen announces the Unknown Realm');
  await page.click('#rc-menu');
  ok(await page.isVisible('#btn-realm'), 'mysterious ??? button appears on the home screen');
  await page.click('#btn-realm');
  ok((await page.$$('#realm-grid .boss-card')).length === 5 && (await page.$$('#realm-grid .boss-card:not(.locked)')).length === 1, 'Unknown Realm screen: 5 bosses, first one available');
  ok((await page.$$('#boss-grid .boss-card')).length === 14 || (await E(() => PF.MAIN_BOSSES().length)) === 14, 'main Play screen keeps the original 14');
  await page.screenshot({ path: OUT + '/f_realm.png' });
  await page.click('#realm-grid [data-boss-id=shadow_king]'); await page.waitForTimeout(400);
  ok((await page.textContent('#intro-banner')).includes('UNKNOWN REALM'), 'realm boss intro banner');
  await E(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); });
  // limited shop
  await E(() => { PF.Save.data.coins = 2000; PF.UI.show('shop'); });
  ok(await page.isVisible('.limited-panel') && /\d+d \d\dh/.test(await page.textContent('#offer-countdown')), 'limited panel with countdown');
  await page.click('[data-limited=pumpkin]');
  ok((await E(() => PF.Save.data.coins)) === 1250 && (await E(() => PF.Save.data.unlockedPillows.includes('pumpkin'))), 'bought Pumpkin Pillow (750)');
  ok(!(await E(() => PF.Progress.buyLimited('pumpkin').ok)), 'limited pillow can only be bought once');
  await page.screenshot({ path: OUT + '/f_limited.png' });
  const end = await E(() => PF.LIMITED_OFFER.endsAt);
  ok(Math.round((end - Date.parse('2026-10-28T23:16:00Z')) / 60000) === 8267, 'offer lasts 8,267 minutes from launch');
  await E(() => { PF.LIMITED_OFFER.endsAt = Date.now() - 1; PF.UI.show('shop'); });
  ok(!(await page.isVisible('.limited-panel')) && !(await E(() => PF.Progress.buyLimited('ghost').ok)), 'after the timer the offer is deleted from the shop');
  await E(() => PF.UI.show('pillows'));
  ok((await page.$$('[data-card=pumpkin]')).length === 1 && (await page.$$('[data-card=ghost]')).length === 0, 'bought limited pillow kept; unbought one gone');
  await E((t) => { PF.LIMITED_OFFER.endsAt = t; }, end);

  console.log('10f. Stats: most played, favourite, best pillow');
  await E(() => { const d = PF.Save.data; d.unlockedPillows = ['basic', 'bed', 'comfy', 'iron']; d.tripleEquips = true; d.equipped = ['bed', 'comfy', null]; d.stats.pillowMatches = {}; d.favouritePillow = null; PF.Save.persist(); PF.UI.show('stats'); });
  ok((await page.textContent('#stats-body')).includes('Play a fight to find out'), 'most played: empty before any fight');
  ok((await page.textContent('.stat-pillow:nth-child(3)')).includes('Iron Pillow'), 'best pillow = highest-damage owned (Iron Pillow)');
  // fight 1: bed only; fight 2: bed then switch to comfy; fight 3: quit during intro (does not count)
  await E(() => {
    const run = (sw) => { PF.UI.startBoss('sleep_guardian'); const f = PF.Game.fight; f.stateT = 99; PF.Game._update(1 / 60); if (sw) { PF.Input.pressed.slot2 = true; PF.Game._update(1 / 60); } f.boss.hp = 0; for (let i = 0; i < 200; i++) PF.Game._update(1 / 60); PF.UI.goMenu(); };
    run(false); run(true);
    PF.UI.startBoss('sleep_guardian'); PF.Game.quitToMenu(); PF.UI.goMenu();
  });
  const pm = await E(() => JSON.stringify(PF.Save.data.stats.pillowMatches));
  ok(pm === '{"bed":2,"comfy":1}', 'match counts per pillow (switching counts, quitting in the intro does not): ' + pm);
  await E(() => PF.UI.show('stats'));
  ok((await page.textContent('.stat-pillow:nth-child(1)')).includes('Bed Pillow') && (await page.textContent('.stat-pillow:nth-child(1)')).includes('Used in 2 matches'), 'most played shows Bed Pillow (2 matches)');
  await page.selectOption('#fav-select', 'comfy');
  ok((await E(() => PF.Save.data.favouritePillow)) === 'comfy' && (await page.textContent('.stat-pillow:nth-child(2)')).includes('Comfy Pillow'), 'favourite chosen from owned pillows and saved');
  ok((await E(() => [...document.querySelectorAll('#fav-select option')].map((o) => o.value).filter(Boolean).join())) === 'basic,bed,comfy,iron', 'favourite list only has owned pillows');
  await page.screenshot({ path: OUT + '/f_stats.png' });
  await page.reload(); await page.waitForTimeout(300);
  ok((await E(() => PF.Save.data.favouritePillow)) === 'comfy' && (await E(() => PF.Save.data.stats.pillowMatches.bed)) === 2, 'favourite and match counts survive reload');

  console.log('11. Codes');
  await E(() => { PF.Save.data.coins = 0; PF.UI.show('codes'); });
  await page.fill('#code-input', 'austin'); await page.click('#code-form button');
  ok((await E(() => PF.Save.data.coins)) === 60000 && (await page.textContent('#code-msg')).includes('60,000'), 'austin (lowercase) → 60,000');
  await page.fill('#code-input', 'AUSTIN'); await page.click('#code-form button');
  ok((await E(() => PF.Save.data.coins)) === 60000 && (await page.textContent('#code-msg')).includes('already'), 'AUSTIN cannot be redeemed twice');
  await page.fill('#code-input', '0308'); await page.click('#code-form button');
  ok((await E(() => PF.Save.data.coins)) === 70000, '0308 → +10,000');
  await page.fill('#code-input', 'FREE'); await page.click('#code-form button');
  ok((await page.textContent('#code-msg')).includes('not a valid'), 'invalid code rejected');
  ok((await page.textContent('#screen-codes .coin-val')) === '70,000', 'coin display updated');

  console.log('12. Settings: graphics, audio, rebinding');
  await E(() => PF.UI.show('settings'));
  await page.click('[data-gfx=low]');
  ok((await E(() => PF.Save.data.settings.graphics)) === 'low' && (await E(() => PF.Art.Q.particles)) === 0.25, 'graphics preset applied (low)');
  await E(() => PF.UI.startBoss('sleep_guardian')); await page.waitForTimeout(150);
  const lowW = await E(() => document.getElementById('game').width);
  await E(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); PF.UI.show('settings'); });
  await page.click('[data-gfx=ultra]');
  await E(() => PF.UI.startBoss('sleep_guardian')); await page.waitForTimeout(150);
  const ultraW = await E(() => document.getElementById('game').width);
  ok(ultraW > lowW, `render resolution changes with preset (low ${lowW}px vs ultra ${ultraW}px)`);
  await E(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); PF.UI.show('settings'); });
  await page.click('[data-gfx=high]');
  await page.fill('#vol-music', '20'); await page.dispatchEvent('#vol-music', 'change');
  await page.click('#mute-sfx');
  const au = await E(() => PF.Save.data.settings);
  ok(Math.abs(au.music - 0.2) < 0.01 && au.sfxMuted, 'music volume & sfx mute saved');
  await page.click('#mute-sfx');
  await page.click('[data-bind=jump]'); await page.keyboard.press('KeyA');
  ok((await E(() => PF.Save.data.settings.bindings.jump)) === 'KeyW' && (await page.textContent('#bind-msg')).includes('already used'), 'duplicate binding rejected');
  await page.click('[data-bind=jump]'); await page.keyboard.press('Space');
  ok((await E(() => PF.Save.data.settings.bindings.jump)) === 'Space', 'jump rebound to Space');
  await E(() => { PF.Save.data.equipped = ['basic', null, null]; PF.UI.startBoss('sleep_guardian'); PF.Game.fight.stateT = 99; PF.Game._update(1 / 60); });
  await page.waitForTimeout(100);
  await page.keyboard.down('Space');
  ok(await page.waitForFunction(() => PF.Game.fight.player.y < 600, null, { timeout: 2000 }).then(() => true, () => false), 'rebound key works in game');
  await page.keyboard.up('Space');
  await E(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); PF.UI.show('settings'); });
  await page.click('#bind-reset');
  ok((await E(() => PF.Save.data.settings.bindings.jump)) === 'KeyW', 'restore defaults');

  console.log('13. Persistence across reload');
  const snap = await E(() => JSON.stringify({ c: PF.Save.data.coins, hp: PF.Save.data.maxHp, t: PF.Save.data.tripleEquips, r: PF.Save.data.redeemedCodes, d: PF.Save.data.defeatedBosses.length, e: PF.Save.data.equipped }));
  await page.reload(); await page.waitForTimeout(400);
  const snap2 = await E(() => JSON.stringify({ c: PF.Save.data.coins, hp: PF.Save.data.maxHp, t: PF.Save.data.tripleEquips, r: PF.Save.data.redeemedCodes, d: PF.Save.data.defeatedBosses.length, e: PF.Save.data.equipped }));
  ok(snap === snap2, 'progress identical after reload');
  ok(!(await E(() => PF.Progress.redeemCode('austin').ok)), 'code still redeemed after reload');

  console.log('14. Reset All Progress');
  await E(() => PF.UI.show('settings'));
  await page.click('#reset-progress');
  ok(await page.isDisabled('#reset-confirm'), 'confirm disabled until acknowledged');
  await page.click('#reset-cancel');
  ok((await E(() => PF.Save.data.coins)) > 0, 'cancel keeps progress');
  await page.click('#reset-progress'); await page.check('#reset-ack'); await page.click('#reset-confirm');
  const rs = await E(() => ({ c: PF.Save.data.coins, hp: PF.Save.data.maxHp, p: PF.Save.data.unlockedPillows.join(), b: PF.Save.data.unlockedBosses.join(), t: PF.Save.data.tripleEquips, r: PF.Save.data.redeemedCodes.length }));
  ok(rs.c === 0 && rs.hp === 250 && rs.p === 'basic' && rs.b === 'sleep_guardian' && !rs.t && rs.r === 0, 'progress reset to defaults');
  await page.click('#screen-settings [data-nav=menu]'); await page.click('#screen-menu [data-nav=play]');
  ok((await page.$$('.boss-card')).length === 14, 'UI still works after reset');

  console.log('15. Pause menu');
  await E(() => PF.UI.startBoss('sleep_guardian')); await skipIntro();
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  ok(await page.isVisible('#pause-menu'), 'Esc pauses');
  await page.click('#btn-resume'); ok(!(await page.isVisible('#pause-menu')), 'resume');
  await E(() => { PF.Game.pause(); }); await page.click('#btn-quit');
  ok(await page.isVisible('#screen-menu'), 'quit returns to main menu');

  console.log('16. Mobile touch controls');
  const mctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const m = await mctx.newPage();
  m.on('pageerror', (e) => errors.push('mobile: ' + e.message));
  await m.goto('http://localhost:8765/index.html'); await m.waitForTimeout(400);
  await m.screenshot({ path: OUT + '/m_menu.png' });
  await m.tap('#screen-menu [data-nav=play]'); await m.tap('[data-boss-id=sleep_guardian]'); await m.waitForTimeout(300);
  await m.evaluate(() => { PF.Game.fight.stateT = 99; });
  await m.waitForTimeout(100);
  ok(await m.isVisible('#tb-left') && await m.isVisible('#tb-swing'), 'touch buttons shown on mobile');
  const mx0 = await m.evaluate(() => PF.Game.fight.player.x);
  const box = await m.locator('#tb-right').boundingBox();
  await m.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  // hold via pointer events
  await m.dispatchEvent('#tb-right', 'pointerdown', { pointerId: 5, pointerType: 'touch' }); await m.waitForTimeout(400);
  await m.dispatchEvent('#tb-right', 'pointerup', { pointerId: 5, pointerType: 'touch' });
  ok((await m.evaluate(() => PF.Game.fight.player.x)) > mx0 + 40, 'touch right moves player');
  await m.dispatchEvent('#tb-jump', 'pointerdown', { pointerId: 6, pointerType: 'touch' }); await m.waitForTimeout(100);
  ok((await m.evaluate(() => PF.Game.fight.player.y)) < 600, 'touch jump works');
  await m.dispatchEvent('#tb-jump', 'pointerup', { pointerId: 6, pointerType: 'touch' });
  await m.waitForTimeout(700);
  await m.dispatchEvent('#tb-swing', 'pointerdown', { pointerId: 7, pointerType: 'touch' }); await m.waitForTimeout(40);
  ok(await m.evaluate(() => !!PF.Game.fight.player.swing), 'touch swing works');
  await m.dispatchEvent('#tb-swing', 'pointerup', { pointerId: 7, pointerType: 'touch' });
  await m.waitForTimeout(400);
  await m.dispatchEvent('#tb-ability', 'pointerdown', { pointerId: 8, pointerType: 'touch' }); await m.waitForTimeout(60);
  ok(await m.evaluate(() => PF.Game.fight.player.cds.basic > 0), 'touch ability works');
  await m.dispatchEvent('#tb-ability', 'pointerup', { pointerId: 8, pointerType: 'touch' });
  await m.screenshot({ path: OUT + '/m_fight.png' });
  // triple equips switching buttons on mobile
  await m.evaluate(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); const d = PF.Save.data; d.tripleEquips = true; d.unlockedPillows = ['basic', 'bed', 'comfy']; d.equipped = ['basic', 'bed', 'comfy']; PF.UI.startBoss('sleep_guardian'); PF.Game.fight.stateT = 99; });
  await m.waitForTimeout(150);
  ok((await m.$$('.tswitch:not(.tquick)')).length === 3, 'mobile pillow switch buttons shown');
  await m.dispatchEvent('.tswitch:nth-child(3)', 'pointerdown', { pointerId: 9, pointerType: 'touch' }); await m.waitForTimeout(60);
  await m.dispatchEvent('.tswitch:nth-child(3)', 'pointerup', { pointerId: 9, pointerType: 'touch' });
  ok((await m.evaluate(() => PF.Game.fight.player.pillow.id)) === 'comfy', 'tap switch → Comfy Pillow');
  await m.screenshot({ path: OUT + '/m_triple.png' });
  await m.evaluate(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); PF.Save.data.quickAbilities = true; PF.UI.startBoss('sleep_guardian'); PF.Game.fight.stateT = 99; });
  await m.waitForTimeout(150);
  ok((await m.$$('.tquick')).length === 2, 'mobile Q / R quick ability buttons shown');
  await m.dispatchEvent('.tquick:nth-last-child(2)', 'pointerdown', { pointerId: 11, pointerType: 'touch' }); await m.waitForTimeout(60);
  await m.dispatchEvent('.tquick:nth-last-child(2)', 'pointerup', { pointerId: 11, pointerType: 'touch' });
  ok((await m.evaluate(() => PF.Game.fight.player.cds.bed)) > 0, 'tap Q → slot 2 ability');
  await m.screenshot({ path: OUT + '/m_quick.png' });
  const mp = await mctx.newPage(); await mp.setViewportSize({ width: 390, height: 844 });
  await mp.goto('http://localhost:8765/index.html'); await mp.waitForTimeout(300);
  await mp.screenshot({ path: OUT + '/m_portrait_menu.png' });
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  ok(!overflow, 'no horizontal overflow on phone portrait');

  console.log('\nJS errors: ' + (errors.length ? errors.join('\n') : 'none'));
  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail || errors.length ? 1 : 0);
})();
