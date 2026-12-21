// Visual + stability sweep: fights every boss for a while with a scripted player.
const { chromium } = require('playwright');
const OUT = process.env.OUT || '.';
const ONLY = process.env.ONLY;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(500);
  await page.evaluate(() => { const d = PF.Save.data; d.unlockedBosses = PF.BOSSES.map(b => b.id); d.unlockedPillows = PF.PILLOWS.map(p => p.id); d.maxHp = 1000; PF.Save.persist(); });
  const ids = await page.evaluate(() => PF.BOSSES.map(b => b.id));
  for (const id of ids) {
    if (ONLY && !ONLY.split(',').includes(id)) continue;
    await page.evaluate((id) => PF.UI.startBoss(id), id);
    await page.waitForTimeout(150);
    await page.evaluate(() => { const f = PF.Game.fight; f.stateT = 99; });
    await page.waitForTimeout(100);
    const shots = [1.5, 3.5, 5.5, 8, 11];
    let tPrev = 0;
    for (const ts of shots) {
      // simulate (ts - tPrev) seconds with a wandering, swinging player that never dies
      await page.evaluate((secs) => {
        const f = PF.Game.fight; const steps = Math.round(secs * 60);
        for (let i = 0; i < steps; i++) {
          const p = f.player; p.hp = p.maxHp;
          const dx = f.boss.x - p.x;
          PF.Input.held.left = dx < -140; PF.Input.held.right = dx > 140;
          PF.Input.held.swing = Math.abs(dx) < 200;
          if (i % 50 === 0) PF.Input.pressed.jump = true;
          PF.Game._update(1 / 60);
        }
        PF.Input.held.left = PF.Input.held.right = PF.Input.held.swing = false;
      }, ts - tPrev);
      tPrev = ts;
      await page.waitForTimeout(60);
      await page.screenshot({ path: `${OUT}/b_${id}_${ts}.png` });
    }
    const st = await page.evaluate(() => { const f = PF.Game.fight; return { state: f.state, bhp: Math.round(f.boss.hp), max: f.boss.maxHp, haz: f.hazards.length, x: Math.round(f.boss.x), y: Math.round(f.boss.y), atk: f.boss.lastAttack, dealt: f.stats.damageDealt, taken: f.stats.damageTaken }; });
    console.log(id, JSON.stringify(st));
    await page.evaluate(() => { PF.Game.quitToMenu(); PF.UI.goMenu(); });
  }
  console.log(errors.join('\n') || 'NO ERRORS');
  await browser.close();
})();
