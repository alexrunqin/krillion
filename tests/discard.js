// Discarding edits after a publish, and the card that asks about a near match when the clock runs out.
const { chromium } = require('playwright');
const fs = require('fs');
const { origin, site, log, fail } = require('./lib');
const base = origin + 'game/';
const file = site + 'game/questions.json';
(async () => {
  fs.copyFileSync(site + 'game/q-play.json', file);
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const a = await ctx.newPage(); a.on('pageerror', (e) => errors.push(e.message));
  await a.goto(base + '#questions'); await a.waitForSelector('.editor');
  const texts = () => a.locator('.qcard.open .atext').evaluateAll((els) => els.map((e) => e.value));
  const n0 = (await texts()).length;
  await a.locator('.qcard.open .atext').nth(n0 - 1).press('Enter'); await a.keyboard.type('Porto added');
  await a.click('#save-btn'); await a.waitForSelector('#pub-panel');
  await a.waitForFunction(() => { const c = document.getElementById('pub-copy'); return c && !c.disabled; });
  await a.click('#pub-copy'); await a.waitForTimeout(300);
  const copied = await a.evaluate(() => navigator.clipboard.readText());
  fs.writeFileSync(file, copied);
  log('published has Porto:', copied.includes('Porto added'));
  // a trial edit, then discard twice
  await a.locator('.qcard.open .atext').nth(0).press('End'); await a.keyboard.type(' zz');
  const d = a.locator('button', { hasText: 'Discard changes' }); await d.click(); await a.locator('button.armed').click();
  await a.waitForTimeout(800);
  log('after discard:', (await texts()).slice(-2), '| status:', await a.textContent('#save-status'), '| panel open:', await a.locator('#pub-panel').count());
  // pending card: Yes is not focused straight after a live clock-out
  fs.copyFileSync(site + 'game/q-play.json', file);
  const pctx = await browser.newContext({ viewport: { width: 1000, height: 800 } });
  const p = await pctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install(); await p.goto(base); await p.waitForSelector('#again-btn, .btn');
  await p.locator('.btn', { hasText: /Start/ }).first().click(); await p.clock.runFor(3200);
  await p.fill('.inp', 'ramen pla'); await p.clock.runFor(26000); await p.waitForSelector('#yes-btn');
  log('pending card focus on:', await p.evaluate(() => document.activeElement.id || document.activeElement.tagName));
  await p.clock.runFor(1500); await p.keyboard.press('Space'); await p.keyboard.press('Enter'); await p.clock.runFor(500);
  log('still asking after stray keys:', await p.locator('#yes-btn').count() === 1);
  await p.click('#yes-btn'); await p.waitForSelector('.award'); await p.clock.runFor(3000);
  log('yes locks:', (await p.textContent('.award')).replace(/\s+/g, ' '));
  log('errors:', errors);
  await browser.close();
})().catch(fail);
