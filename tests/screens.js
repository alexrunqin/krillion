// Walk one round and photograph every screen, on a desktop (d-*.png) and on a phone (m-*.png).
// Run it with: node tests/run.js --screens [--only=d|m] [--scale=2]
const { chromium } = require('playwright');
const fs = require('fs');
const { origin, site, out, log, fail } = require('./lib');
const base = origin + 'shots/';
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null;
const scale = +(process.argv[3] || 1);
(async () => {
  const browser = await chromium.launch();
  for (const [name, vp] of [['d', { width: 1280, height: 800 }], ['m', { width: 390, height: 844 }]]) {
    if (only && only !== name) continue;
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: scale, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const settle = () => new Promise((r) => setTimeout(r, 1100));   // real time, for the CSS animations
    const shot = async (n, full) => { await settle(); await p.screenshot({ path: out + name + '-' + n + '.png', fullPage: !!full }); const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > vp.width) log(name, n, 'OVERFLOW', w); };
    await p.clock.install();
    await p.goto(base); await p.waitForSelector('#start-btn');
    await p.evaluate(() => document.fonts.ready);
    await shot('home');
    await p.click('#start-btn');
    await p.clock.runFor(1200);
    await shot('lead');
    await p.clock.runFor(1900);
    await p.keyboard.type('burger king'); await p.keyboard.press('Enter');
    await p.keyboard.type('kfc'); await p.keyboard.press('Enter');
    await p.clock.runFor(6000);
    await p.keyboard.type('the night mar');
    await shot('ask');
    await p.fill('#guess', 'noodle'); await p.keyboard.press('Enter');
    await p.clock.runFor(300);
    await shot('ask-near');
    await p.fill('#guess', 'the night market'); await p.keyboard.press('Enter');
    await p.waitForSelector('.award');
    await p.clock.runFor(700);
    await shot('reveal-mid');
    await p.clock.runFor(3000);
    await shot('reveal');
    await p.click('#next-btn'); await p.clock.runFor(3100);
    await p.fill('#guess', 'porto'); await p.keyboard.press('Enter');
    await p.waitForSelector('.award');
    await p.clock.runFor(1600);
    await new Promise((r) => setTimeout(r, 380)); await p.screenshot({ path: out + name + '-reveal-top-burst.png' });
    await p.clock.runFor(3000);
    await shot('reveal-top');
    await p.click('#next-btn'); await p.clock.runFor(3100);
    await p.fill('#guess', 'Titanic'); await p.keyboard.press('Enter');
    await p.fill('#guess', 'Avatar'); await p.keyboard.press('Enter');
    await p.clock.runFor(21000);
    await shot('ask-hot');
    await p.clock.runFor(5000);
    await p.waitForSelector('.award'); await p.clock.runFor(4000);
    await shot('reveal-miss');
    for (const g of ['pasta', 'the bear', 'babe', 'japan']) {
      await p.click('#next-btn'); await p.clock.runFor(3100);
      await p.fill('#guess', g); await p.keyboard.press('Enter');
      await p.waitForSelector('.award'); await p.clock.runFor(4000);
    }
    await p.click('#next-btn');
    await p.clock.runFor(1300);
    await shot('recap-mid');
    await p.clock.runFor(5000);
    await shot('recap');
    await p.locator('.could details').first().evaluate((d) => { d.open = true; });
    await shot('recap-full', true);
    await p.locator('.row .link', { hasText: /Back to the start|All rounds/ }).click();
    await p.waitForSelector('#app .home');
    await shot('home-after', true);
    // editor
    await p.goto(base + '#questions'); await p.waitForSelector('.editor');
    await p.clock.runFor(500);
    await shot('editor');
    await shot('editor-full', true);
    // a locked copy of the same game, for the lock screen (the passphrase is made up for this)
    if (name === 'd') {
      await p.locator('.editor > details.settings > summary').click();
      await p.fill('#set-pass', 'open sesame'); await p.fill('#set-hint', 'What I say at every door');
      await p.click('#save-btn'); await p.waitForSelector('#pub-copy:not([disabled])');
      await shot('publish', true);
      await p.click('#pub-copy');
      fs.writeFileSync(site + 'lock/questions.json', await p.evaluate(() => navigator.clipboard.readText()));
    }
    const v = await ctx.newPage();
    await v.goto(origin + 'lock/'); await v.waitForSelector('#pass');
    await v.fill('#pass', 'open ses');
    await new Promise((r) => setTimeout(r, 600)); await v.screenshot({ path: out + name + '-lock.png' });
    log(name, 'errors', errors);
    await ctx.close();
  }
  await browser.close();
})().catch(fail);
