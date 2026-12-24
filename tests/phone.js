// A small phone with the keyboard up (375 x 390): the question and the answer box stay in view.
const { chromium } = require('playwright');
const fs = require('fs');
const { origin, site, out, log, note, fail } = require('./lib');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 390 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const data = JSON.parse(fs.readFileSync(site + 'game/q-play.json')); data.questions[0].prompt = "Name a place we've eaten together that we still talk about now";
  await p.route('**/questions.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(data) }));
  await p.clock.install();
  await p.goto(origin + 'game/'); await p.waitForSelector('#start-btn'); await p.click('#start-btn'); await p.clock.runFor(3200);
  await p.fill('#guess', 'kfc'); await p.keyboard.press('Enter'); await p.fill('#guess', 'subway'); await p.keyboard.press('Enter');
  await p.fill('#guess', 'ramen place'); await p.keyboard.press('Enter');
  const box = async (sel) => { const b = await p.locator(sel).boundingBox(); return b && [Math.round(b.y), Math.round(b.y + b.height)]; };
  const pr = await box('.prompt'), fb = await box('#feedback'), inp = await box('#guess'), chips = await box('.misses');
  note('prompt', pr, '| feedback', fb, '| input', inp, '| chips', chips);
  log('header shown:', await p.locator('#top').isVisible(), '| prompt in view:', pr[0] >= 0 && pr[1] <= 390, '| input in view:', inp[0] >= 0 && inp[1] <= 390,
    '| prompt above feedback above input:', pr[1] <= fb[0] + 1 && fb[1] <= inp[0] + 1, '| scrollY', await p.evaluate(() => scrollY));
  await p.screenshot({ path: out + 'phone-keyboard.png' });
  await p.clock.runFor(600); await p.keyboard.press('Enter'); await p.clock.runFor(3000);
  await p.setViewportSize({ width: 375, height: 667 });
  await p.screenshot({ path: out + 'phone-reveal.png' });
  log('errors', errs);
  await browser.close();
})().catch(fail);
