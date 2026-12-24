// Nothing may run off the side of the page: every main screen, at seven widths from 320 to 1440.
// A line is printed only for a screen that has a problem.
const { chromium } = require('playwright');
const { origin, log, fail } = require('./lib');
(async () => {
  const browser = await chromium.launch();
  for (const w of [320, 360, 375, 414, 768, 1024, 1440]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const check = async (n) => {
      await new Promise((r) => setTimeout(r, 500));
      const r = await p.evaluate(() => {
        const vw = document.documentElement.clientWidth, bad = [];
        for (const el of document.querySelectorAll('#app *')) {
          if (el.closest('.burst') || el.closest('.misses') || el.classList.contains('g-band')) continue;
          const b = el.getBoundingClientRect();
          if (b.width && (b.right > vw + 1 || b.left < -1)) bad.push(el.tagName + '.' + String(el.className && el.className.baseVal != null ? el.className.baseVal : el.className).slice(0, 30) + ' ' + Math.round(b.left) + '..' + Math.round(b.right));
        }
        return { sw: document.documentElement.scrollWidth, vw: vw, bad: bad.slice(0, 5) };
      });
      if (r.sw > r.vw || r.bad.length) log(w, n, r);
    };
    await p.clock.install();
    await p.goto(origin + 'shots/'); await p.waitForSelector('#start-btn'); await check('home');
    await p.click('#start-btn'); await p.clock.runFor(3100);
    await p.fill('#guess', 'something quite long that is wrong'); await p.keyboard.press('Enter');
    await p.fill('#guess', 'noodle'); await p.keyboard.press('Enter'); await check('ask');
    await p.clock.runFor(700); await p.keyboard.press('Enter'); await p.waitForSelector('.award'); await p.clock.runFor(3500); await check('reveal');
    for (const g of ['porto', 'zzz', 'pasta', 'the bear', 'babe', 'japan']) {
      await p.click('#next-btn'); await p.clock.runFor(3100);
      await p.fill('#guess', g); await p.keyboard.press('Enter');
      if (g === 'zzz') { await p.clock.runFor(26000); }
      await p.waitForSelector('.award'); await p.clock.runFor(4000);
      if (g === 'zzz') await check('miss');
    }
    await p.click('#next-btn'); await p.clock.runFor(6000); await check('recap');
    await p.locator('.could details').first().evaluate((d) => { d.open = true; }); await check('recap-open');
    await p.goto(origin + 'shots/#questions'); await p.waitForSelector('.editor'); await check('editor');
    await p.locator('.editor > details.settings > summary').click(); await check('editor-settings');
    const v = await ctx.newPage(); await v.goto(origin + 'lock/'); await v.waitForSelector('#pass');
    const lw = await v.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (lw[0] > lw[1]) log(w, 'lock', lw);
    log(w, 'done', errors.length ? errors : '');
    await ctx.close();
  }
  await browser.close();
})().catch(fail);
