const { chromium } = require('playwright');
const OUT = process.env.OUT || '.';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/menu.png' });
  await page.click('[data-nav=play]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/select.png' });
  await page.click('[data-boss-id=sleep_guardian]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '/intro.png' });
  await page.waitForTimeout(2500);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(600); await page.keyboard.up('KeyD');
  for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyS'); await page.waitForTimeout(150); }
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/fight.png' });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: OUT + '/fight2.png' });
  console.log(JSON.stringify(await page.evaluate(() => { const f = PF.Game.fight; return { state: f.state, php: f.player.hp, bhp: f.boss.hp, haz: f.hazards.length }; })));
  console.log(errors.join('\n') || 'NO ERRORS');
  await browser.close();
})();
