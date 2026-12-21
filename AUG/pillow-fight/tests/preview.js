const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 760 } });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(300);
  await p.evaluate(() => {
    document.body.innerHTML = '<div id=w style="display:flex;flex-wrap:wrap;background:#333"></div>';
    for (const bo of PF.BOSSES) { const c = document.createElement('canvas'); c.style.width = '200px'; c.style.height = '240px'; c.style.margin = '4px'; document.getElementById('w').appendChild(c); PF.BossArt.drawPreview(c, bo.id, 0.4, false); }
  });
  await p.screenshot({ path: process.env.OUT + '/previews.png' }); await b.close();
})();
