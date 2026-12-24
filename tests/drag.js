// Dragging an answer by its grip to a new place in the list.
const { chromium } = require('playwright');
const fs = require('fs');
const { origin, site, out, log, fail } = require('./lib');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 1400 }, colorScheme: 'dark' });
  const a = await ctx.newPage(); const errs = []; a.on('pageerror', (e) => errs.push(e.message));
  await a.route('**/questions.json', (r) => r.fulfill({ contentType: 'application/json', body: fs.readFileSync(site + 'game/q-play.json') }));
  await a.goto(origin + 'game/#questions'); await a.waitForSelector('.editor');
  await a.locator('.qhead').nth(5).click();
  const texts = () => a.locator('.qcard.open .atext').evaluateAll((els) => els.map((e) => e.value));
  const tiers = () => a.locator('.qcard.open .tier-sel').evaluateAll((els) => els.map((e) => e.value));
  await a.locator('.qcard.open .grip').last().scrollIntoViewIfNeeded();
  const g = await a.locator('.qcard.open .grip').last().boundingBox(); const top = await a.locator('.qcard.open .arow').first().boundingBox();
  await a.mouse.move(g.x + 5, g.y + 5); await a.mouse.down(); await a.mouse.move(g.x + 5, top.y + 2, { steps: 10 }); await a.mouse.up();
  log('order drag last to top:', await texts(), await tiers(), '| status', await a.textContent('#save-status'));
  await a.click('#tabs [data-v="play"]'); await a.waitForSelector('#start-btn');
  await a.screenshot({ path: out + 'drag-home.png' });
  log('errors', errs);
  await browser.close();
})().catch(fail);
