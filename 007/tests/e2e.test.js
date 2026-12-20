// Browser tests for 007 (Playwright + Chromium).
// Run from the repo root:  node 007/tests/e2e.test.js
'use strict';
const path = require('path');
const http = require('http');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
fs.mkdirSync(path.join(__dirname, 'screenshots'), { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n      ')); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'expected truthy'); }

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch();
  const errors = [];

  async function newPage(opts) {
    const ctx = await browser.newContext(opts || { viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL);
    return { ctx, page };
  }
  async function startLevel(page, n) {
    await page.evaluate(n => { D07.UI.nav.reset('levels'); D07.UI.preMatch(n); }, n);
    await page.click('[data-m="start"]');
    await page.waitForFunction(() => D07.Game.active() && D07.Game.state.phase === 'select');
  }
  const idle = page => page.waitForFunction(() => D07.Game.state && (D07.Game.state.phase !== 'select' || !D07.Game.busy));

  const { ctx, page } = await newPage();

  console.log('Menus');
  await test('main menu has Play, Shop, Settings, Codes, Tutorial, coins', async () => {
    for (const t of ['Play', 'Shop', 'Settings', 'Codes', 'Tutorial']) ok(await page.isVisible(`#screen-menu button:has-text("${t}")`), t);
    ok((await page.textContent('#screen-menu [data-coins]')).includes('0 wins'));
  });
  await test('2. all 20 levels listed and selectable with rewards', async () => {
    await page.click('#screen-menu >> text=Play');
    eq(await page.locator('.level-card').count(), 20);
    ok((await page.textContent('[data-level="1"]')).includes('10 per win'));
    ok((await page.textContent('[data-level="20"]')).includes('105 per win'));
    for (const g of ['Beginners', 'Strategists', 'Experts', 'Legend Age']) ok(await page.isVisible(`.group-title h3:has-text("${g}")`), g);
    await page.click('[data-level="17"]');
    ok(await page.isVisible('#modal-card:has-text("Your arsenal")'), 'pre-match shows arsenal');
    await page.click('[data-m="cancel"]');
  });
  await test('Codes reachable from Shop', async () => {
    await page.evaluate(() => D07.UI.nav.go('shop'));
    await page.click('#screen-shop >> text=Redeem Codes');
    ok(await page.isVisible('#code-input'));
  });

  console.log('Combat via UI');
  await test('6/7. unloaded shot rejected with message; reload then shot', async () => {
    await startLevel(page, 1);
    await page.keyboard.press('w');
    ok((await page.textContent('#combat-msg')).includes('not loaded'));
    eq(await page.evaluate(() => D07.Game.state.turn), 1, 'no turn used');
    await page.evaluate(() => { D07.Game.pendingAi = 'gunLoad'; });
    await page.keyboard.press('d'); await idle(page);
    eq(await page.evaluate(() => D07.Game.state.player.loaded.gun), 1);
    ok((await page.textContent('#card-player')).includes('LOADED'));
  });
  await test('3. winning Level 1 awards 10 coins exactly once', async () => {
    const before = await page.evaluate(() => D07.App.store.profile.coins);
    await page.evaluate(() => { D07.Game.pendingAi = 'wait'; }); // AI already loaded last turn
    await page.keyboard.press('w');
    await page.waitForSelector('#end:not(.hidden)');
    ok((await page.textContent('#end')).includes('VICTORY'));
    // try to double-award: replay finish hooks / extra clicks
    await page.keyboard.press('w'); await page.keyboard.press('w');
    await page.waitForTimeout(300);
    eq(await page.evaluate(() => D07.App.store.profile.coins), before + 10);
  });
  await test('5/33. replay awards again; menu reachable after match', async () => {
    await page.click('[data-end="replay"]');
    await page.waitForFunction(() => D07.Game.state && D07.Game.state.phase === 'select');
    const before = await page.evaluate(() => D07.App.store.profile.coins);
    await page.evaluate(() => { D07.Game.state.player.loaded.gun = 1; D07.Game.pendingAi = 'gunLoad'; D07.Game.renderHud(); });
    await page.click('#act-grid [data-action="gunShot"]');
    await page.waitForSelector('#end:not(.hidden)');
    eq(await page.evaluate(() => D07.App.store.profile.coins), before + 10);
    await page.click('[data-end="menu"]');
    ok(await page.isVisible('#screen-menu'));
  });
  await test('4. winning Level 20 awards 105 coins', async () => {
    await startLevel(page, 20);
    const before = await page.evaluate(() => D07.App.store.profile.coins);
    await page.evaluate(() => { D07.Game.state.player.loaded.gun = 1; D07.Game.pendingAi = 'gunLoad'; });
    await page.keyboard.press('w');
    await page.waitForSelector('#end:not(.hidden)');
    eq(await page.evaluate(() => D07.App.store.profile.coins), before + 105);
  });
  await test('losing awards nothing', async () => {
    await startLevel(page, 2);
    const before = await page.evaluate(() => D07.App.store.profile.coins);
    await page.evaluate(() => { D07.Game.state.ai.loaded.gun = 1; D07.Game.pendingAi = 'gunShot'; });
    await page.keyboard.press('d');
    await page.waitForSelector('#end:not(.hidden)');
    ok((await page.textContent('#end')).includes('DEFEATED'));
    eq(await page.evaluate(() => D07.App.store.profile.coins), before);
  });
  await test('16. simultaneous shots open Hospital; pressing H first wins', async () => {
    await startLevel(page, 1);
    const before = await page.evaluate(() => D07.App.store.profile.coins);
    await page.evaluate(() => { D07.Game.state.player.loaded.gun = 1; D07.Game.state.ai.loaded.gun = 1; D07.Game.pendingAi = 'gunShot'; });
    await page.keyboard.press('w');
    await page.waitForSelector('#hospital:not(.hidden)');
    eq(await page.evaluate(() => D07.Game.state.winner), null, 'no shot resolved before reaction');
    await page.keyboard.press('h'); // too early: ignored, no penalty
    eq(await page.evaluate(() => D07.Game.state.phase), 'hospital');
    await page.waitForSelector('#hosp-btn.armed');
    await page.keyboard.press('h');
    await page.waitForSelector('#end:not(.hidden)', { timeout: 5000 });
    eq(await page.evaluate(() => D07.Game.state.winner), 'player');
    eq(await page.evaluate(() => D07.App.store.profile.coins), before + 10);
  });
  await test('Hospital timeout = draw, match continues', async () => {
    await startLevel(page, 1);
    await page.evaluate(() => {
      D07.Game.brain.reactionDelay = () => null;
      D07.RULES.HOSPITAL_WINDOW_MS = 600;
      D07.Game.state.player.loaded.gun = 1; D07.Game.state.ai.loaded.gun = 1; D07.Game.pendingAi = 'gunShot';
    });
    await page.keyboard.press('w');
    await page.waitForSelector('#hospital:not(.hidden)');
    await page.waitForSelector('#hospital.hidden', { state: 'attached', timeout: 6000 });
    const st = await page.evaluate(() => [D07.Game.state.phase, D07.Game.state.winner, D07.Game.busy]);
    eq(st.join(), 'select,,false');
    await page.evaluate(() => { D07.RULES.HOSPITAL_WINDOW_MS = 5000; });
  });
  await test('AI wins Hospital when it presses first', async () => {
    await startLevel(page, 20);
    await page.evaluate(() => {
      D07.Game.brain.reactionDelay = () => 50;
      D07.Game.state.player.loaded.gun = 1; D07.Game.state.ai.loaded.gun = 1; D07.Game.pendingAi = 'gunShot';
    });
    await page.keyboard.press('w');
    await page.waitForSelector('#end:not(.hidden)', { timeout: 6000 });
    eq(await page.evaluate(() => D07.Game.state.winner), 'ai');
  });

  console.log('Shop & codes via UI');
  await test('AUSTIN via UI: +250,000 once, persists after reload', async () => {
    await page.evaluate(() => D07.UI.nav.reset('codes'));
    const before = await page.evaluate(() => D07.App.store.profile.coins);
    await page.fill('#code-input', '  Austin ');
    await page.click('#code-form button[type=submit]');
    ok((await page.textContent('#code-msg')).includes('250,000'));
    eq(await page.evaluate(() => D07.App.store.profile.coins), before + 250000);
    await page.reload();
    await page.evaluate(() => D07.UI.nav.reset('codes'));
    await page.fill('#code-input', 'AUSTIN');
    await page.keyboard.press('Enter');
    ok((await page.textContent('#code-msg')).includes('already been redeemed'));
    eq(await page.evaluate(() => D07.App.store.profile.coins), before + 250000);
  });
  await test('typing in code box does not trigger gameplay keys', async () => {
    await page.fill('#code-input', '');
    await page.type('#code-input', 'whdsqa');
    eq(await page.inputValue('#code-input'), 'whdsqa');
  });
  await test('buy God Staff in shop (25,000), then 0308 gives 15,000', async () => {
    await page.evaluate(() => D07.UI.nav.reset('shop'));
    const before = await page.evaluate(() => D07.App.store.profile.coins);
    await page.click('[data-buy="godStaff"]');
    await page.click('[data-m="ok"]');
    eq(await page.evaluate(() => D07.App.store.profile.coins), before - 25000);
    ok(await page.evaluate(() => D07.App.store.profile.owned.godStaff));
    await page.click('#screen-shop >> text=Redeem Codes');
    await page.fill('#code-input', '0308'); await page.keyboard.press('Enter');
    ok((await page.textContent('#code-msg')).includes('15,000'));
    eq(await page.evaluate(() => D07.App.store.profile.coins), before - 25000 + 15000);
    ok((await page.textContent('#code-history')).includes('can be redeemed again'), 'countdown shown');
    await page.fill('#code-input', '0308'); await page.keyboard.press('Enter');
    ok((await page.textContent('#code-msg')).includes('redeemed again'));
    eq(await page.evaluate(() => D07.App.store.profile.coins), before - 25000 + 30000);
    await page.evaluate(() => { D07.UI.nav.reset('levels'); D07.UI.preMatch(20); });
    ok(!(await page.textContent('#modal-card .kv')).includes('God Staff'), 'Level 20 AI arsenal has no God Staff');
    await page.click('[data-m="start"]');
    ok(!(await page.evaluate(() => D07.Game.state.ai.equipped.includes('godStaff'))));
    await page.evaluate(() => { D07.Game.abort(); D07.UI.nav.reset('codes'); });
    // every win now counts as 10, shown beside the coins
    const w0 = await page.evaluate(() => D07.App.store.profile.stats.wins);
    await startLevel(page, 1);
    await page.evaluate(() => { D07.Game.state.player.loaded.gun = 1; D07.Game.pendingAi = 'gunLoad'; });
    await page.keyboard.press('w');
    await page.waitForSelector('#end:not(.hidden)');
    eq(await page.evaluate(() => D07.App.store.profile.stats.wins), w0 + 10);
    ok((await page.textContent('#end')).includes('+10 wins'));
    ok((await page.textContent('#screen-game [data-coins]')).includes((w0 + 10) + ' wins'));
    await page.evaluate(() => { D07.Game.abort(); D07.UI.nav.reset('menu'); });
  });
  await test('shop bundles via UI grant items; owned shows no buy button', async () => {
    await page.evaluate(() => D07.UI.nav.reset('shop'));
    for (const id of ['potionBundle', 'freezeBundle', 'laserMirrorBundle']) {
      await page.click(`[data-buy="${id}"]`); await page.click('[data-m="ok"]');
      eq(await page.locator(`[data-buy="${id}"]`).count(), 0, id + ' buy hidden after purchase');
    }
    eq(await page.locator('[data-buy="laserBundle"]').count(), 0, 'laser bundle owned via 460 bundle');
    eq(await page.locator('[data-buy="mirror"]').count(), 0);
    const owned = await page.evaluate(() => D07.App.store.profile.owned);
    for (const k of ['potion', 'potionReload', 'mask', 'freeze', 'freezeReload', 'laser', 'laserReload', 'mirror']) ok(owned[k], k);
  });
  await test('27. God Staff usable every turn without reload', async () => {
    await startLevel(page, 16);
    ok(await page.evaluate(() => D07.Rules.validateAction(D07.Game.state.player, 'godStaff').ok));
    ok((await page.textContent('#act-grid [data-action="godStaff"]')).includes('no reload'));
    await page.evaluate(() => { D07.Game.pendingAi = 'mirror'; });
    await page.keyboard.press('g');
    await page.waitForSelector('#end:not(.hidden)');
    eq(await page.evaluate(() => D07.Game.state.winner), 'player', 'Mirror cannot block the God Staff');
    await page.evaluate(() => { D07.Game.abort(); D07.UI.nav.reset('menu'); });
  });

  console.log('Controls');
  await test('18/34. all 12 default keybinds trigger their action and show in HUD', async () => {
    await startLevel(page, 1);
    const map = { H: 'hospital', W: 'gunShot', D: 'gunLoad', S: 'shield', Q: 'potion', A: 'potionLoad', X: 'mask', E: 'laserShot', R: 'laserLoad', F: 'mirror', Z: 'freezeShot', C: 'freezeLoad' };
    await page.evaluate(() => { window.__acts = []; const o = D07.Game.input; D07.Game.input = a => { window.__acts.push(a); }; window.__restore = () => { D07.Game.input = o; }; });
    for (const k of Object.keys(map)) await page.keyboard.press(k.toLowerCase());
    await page.keyboard.press('Shift+W'); // uppercase works the same
    const acts = await page.evaluate(() => window.__acts);
    eq(acts.join(), Object.values(map).join() + ',gunShot');
    for (const [k, a] of Object.entries(map)) eq((await page.textContent(`#screen-game kbd[data-key-for="${a}"]`)).trim(), k, a + ' HUD key');
    await page.evaluate(() => window.__restore());
  });
  await test('19. rebinding a key works in game and persists after restart; duplicate warns', async () => {
    await page.evaluate(() => { D07.Game.abort(); D07.UI.nav.reset('settings'); });
    await page.click('[data-rebind="gunShot"]');
    await page.keyboard.press('p');
    ok((await page.textContent('[data-rebind="gunShot"]')).includes('P'));
    await page.click('[data-rebind="gunLoad"]');
    await page.keyboard.press('s'); // S belongs to Shield
    ok(await page.isVisible('#bind-warning'), 'duplicate warning');
    ok((await page.textContent('[data-rebind="shield"]')).includes('Unbound'));
    await page.reload();
    const keys = await page.evaluate(() => D07.App.store.settings.keys);
    eq(keys.gunShot, 'P'); eq(keys.gunLoad, 'S'); eq(keys.shield, null);
    await startLevel(page, 1);
    eq((await page.textContent('#screen-game kbd[data-key-for="gunShot"]')).trim(), 'P');
    await page.evaluate(() => { D07.Game.pendingAi = 'gunLoad'; });
    await page.keyboard.press('s'); await idle(page);
    eq(await page.evaluate(() => D07.Game.state.player.loaded.gun), 1, 'S now loads');
    await page.evaluate(() => { D07.Game.pendingAi = 'wait'; });
    await page.keyboard.press('p');
    await page.waitForSelector('#end:not(.hidden)');
    eq(await page.evaluate(() => D07.Game.state.winner), 'player');
  });
  await test('left mouse button bound to an action fires it in the arena', async () => {
    await page.evaluate(() => { D07.Game.abort(); D07.UI.nav.reset('settings'); });
    await page.selectOption('#left-click-select', 'gunLoad');
    await startLevel(page, 1);
    ok((await page.textContent('#screen-game kbd[data-key-for="gunLoad"]')).includes('Left'));
    await page.evaluate(() => { D07.Game.pendingAi = 'gunLoad'; });
    await page.mouse.click(640, 300);
    await idle(page);
    eq(await page.evaluate(() => D07.Game.state.player.loaded.gun), 1);
  });
  await test('restore defaults', async () => {
    await page.evaluate(() => { D07.Game.abort(); D07.UI.nav.reset('settings'); });
    await page.click('#btn-restore-keys');
    const s = await page.evaluate(() => D07.App.store.settings);
    eq(s.keys.gunShot, 'W'); eq(s.keys.shield, 'S'); eq(Object.keys(s.mouse).length, 0);
  });
  await test('32. graphics & sound settings persist', async () => {
    await page.click('[data-tab="graphics"]');
    await page.click('[data-preset="low"]');
    await page.click('[data-tab="sound"]');
    await page.fill('#vol-music', '25'); await page.dispatchEvent('#vol-music', 'change');
    await page.click('#mute-sfx');
    await page.reload();
    const s = await page.evaluate(() => D07.App.store.settings);
    eq(s.graphics.preset, 'low'); eq(s.graphics.particles, false); eq(s.sound.music, 0.25); eq(s.sound.sfxMuted, true);
    ok(await page.evaluate(() => document.body.classList.contains('no-anim')));
  });
  await test('tutorial: 13 steps, demos run, completion saved', async () => {
    await page.evaluate(() => D07.UI.nav.reset('tutorial'));
    for (let i = 0; i < 12; i++) {
      const demo = page.locator('[data-demo]').first();
      if (await demo.count()) { await demo.click(); ok((await page.textContent('#demo-out')).length > 5); }
      await page.click('#tut-next');
    }
    ok((await page.textContent('#tut-count')).includes('13 / 13'));
    await page.click('#tut-next');
    ok(await page.evaluate(() => D07.App.store.profile.tutorialDone));
  });
  await test('reset progress requires confirmation', async () => {
    await page.evaluate(() => D07.UI.nav.reset('settings'));
    await page.click('[data-tab="data"]');
    await page.click('#btn-reset');
    await page.click('[data-m="cancel"]');
    ok(await page.evaluate(() => D07.App.store.profile.coins > 0), 'cancel keeps progress');
    await page.click('#btn-reset'); await page.click('[data-m="reset"]');
    eq(await page.evaluate(() => D07.App.store.profile.coins), 0);
    eq(await page.evaluate(() => Object.keys(D07.App.store.profile.owned).sort().join()), 'gun,gunReload,shield');
  });
  await ctx.close();

  console.log('Mobile & sizes');
  await test('20. mobile: touch buttons play a full match, no overlap', async () => {
    const m = await newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const p = m.page;
    await p.tap('#screen-menu >> text=Play');
    await p.tap('[data-level="1"]');
    await p.tap('[data-m="start"]');
    await p.waitForFunction(() => D07.Game.active());
    await p.evaluate(() => { D07.Game.pendingAi = 'gunLoad'; });
    await p.tap('#act-grid [data-action="gunLoad"]'); await idle(p);
    eq(await p.evaluate(() => D07.Game.state.player.loaded.gun), 1);
    // hospital via touch
    await p.evaluate(() => { D07.Game.state.ai.loaded.gun = 1; D07.Game.pendingAi = 'gunShot'; D07.Game.renderHud(); });
    await p.tap('#act-grid [data-action="gunShot"]');
    await p.waitForSelector('#hosp-btn.armed');
    await p.tap('#hosp-btn', { force: true }); // pulsing button never 'stable' for Playwright
    await p.waitForSelector('#end:not(.hidden)');
    eq(await p.evaluate(() => D07.Game.state.winner), 'player');
    const r = await p.evaluate(() => {
      const a = document.getElementById('arena').getBoundingClientRect();
      const c = document.getElementById('controls').getBoundingClientRect();
      return { arenaH: a.height, overlap: a.bottom > c.top + 1, scrollW: document.documentElement.scrollWidth };
    });
    ok(r.arenaH >= 180, 'arena visible ' + r.arenaH); ok(!r.overlap, 'controls overlap arena'); ok(r.scrollW <= 390, 'no horizontal scroll');
    await p.screenshot({ path: path.join(__dirname, 'screenshots', 'mobile.png') });
    await m.ctx.close();
  });
  await test('35. playable at several window sizes (buttons on-screen, no h-scroll)', async () => {
    for (const [w, h] of [[1920, 1080], [1024, 768], [800, 500], [667, 375], [360, 640]]) {
      const m = await newPage({ viewport: { width: w, height: h } });
      const p = m.page;
      await startLevel(p, 5);
      const r = await p.evaluate(() => {
        const ctl = document.getElementById('controls').getBoundingClientRect();
        const ar = document.getElementById('arena').getBoundingClientRect();
        return { sw: document.documentElement.scrollWidth, ctlTop: ctl.top, ctlBottom: ctl.bottom, arH: ar.height, vh: innerHeight };
      });
      ok(r.sw <= w, `${w}x${h} h-scroll`); ok(r.ctlTop < r.vh, `${w}x${h} controls on screen`); ok(r.arH >= 120, `${w}x${h} arena ${r.arH}`);
      await p.evaluate(() => { D07.Game.pendingAi = 'gunLoad'; });
      await p.click('#act-grid [data-action="gunLoad"]'); await idle(p);
      eq(await p.evaluate(() => D07.Game.state.player.loaded.gun), 1, `${w}x${h}`);
      await p.screenshot({ path: path.join(__dirname, 'screenshots', `game-${w}x${h}.png`) });
      await m.ctx.close();
    }
  });

  await test('no page errors during the run', async () => { eq(errors.length, 0, errors.join(' | ')); });
  await browser.close();
  server.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
