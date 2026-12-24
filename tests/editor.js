// The question editor: rows, tiers, paste, drag and the answer tester; publishing with a passphrase and a
// visitor unlocking it; an old draft carried over; and saving when the page is a Claude artifact.
const { chromium } = require('playwright');
const fs = require('fs');
const { origin, site, out, root, fileUrl, log, fail } = require('./lib');
const base = origin + 'game/';
const file = site + 'game/questions.json';
(async () => {
  fs.copyFileSync(site + 'game/q-play.json', file);
  const browser = await chromium.launch();
  const errors = [];
  const watch = (p, tag) => { p.on('pageerror', (e) => errors.push(tag + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(tag + ' console: ' + m.text()); }); };
  const actx = await browser.newContext({ viewport: { width: 900, height: 1000 }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'] });
  const a = await actx.newPage(); watch(a, 'author');
  // an old draft without tiers, left in this browser by the previous version
  await a.addInitScript(() => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); } });
  await a.goto(base + '#questions'); await a.waitForSelector('.editor');
  log('status:', await a.textContent('#save-status'), '| dividers:', await a.locator('.rdiv').allTextContents());
  const tiers = () => a.locator('.qcard.open .tier-sel').evaluateAll((els) => els.map((e) => e.value + (e.classList.contains('auto') ? 'a' : 'h') + (e.disabled ? 'd' : '')));
  const texts = () => a.locator('.qcard.open .atext').evaluateAll((els) => els.map((e) => e.value));
  log('q1 open tiers (by order):', await tiers(), '| mode:', await a.textContent('.qcard.open .mode-line'));
  log('q1 hints:', await a.locator('.qcard.open .hints li').allTextContents());
  // Enter adds a row, type; order tiers respread
  await a.locator('.qcard.open .atext').nth(3).press('Enter');
  await a.keyboard.type('Corner cafe');
  log('after add:', await texts(), await tiers(), '| dirty:', await a.textContent('#save-status'));
  // Alt+ArrowUp moves by order
  await a.keyboard.press('Alt+ArrowUp');
  log('after alt-up:', await texts(), await tiers());
  // set a tier by hand -> hand mode, sorted
  await a.locator('.qcard.open .tier-sel').nth(3).selectOption('2');
  log('hand mode:', await texts(), await tiers(), '| mode:', await a.textContent('.qcard.open .mode-line'));
  // up arrow now moves a tier
  await a.locator('.qcard.open .arow').nth(4).locator('.up').click();
  log('tier up on last:', await texts(), await tiers());
  // new row in hand mode takes neighbour tier
  await a.locator('.qcard.open .atext').nth(0).press('Enter'); await a.keyboard.type('Rooftop bar');
  log('new row in hand mode:', await texts(), await tiers());
  // note + alts
  await a.locator('.qcard.open .arow').nth(0).locator('.extra .link').click();
  await a.keyboard.type('the stall, shilin'); await a.locator('.qcard.open .arow').nth(0).locator('input[id$="-note"]').fill('You dropped the dumpling. I still laugh.');
  // paste a list
  await a.locator('.qcard.open .atext').last().focus();
  await a.evaluate(() => { const el = document.activeElement; const dt = new DataTransfer(); dt.setData('text', '- Taco truck\n2. Sushi train\n\nThe canteen'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  log('after paste:', await texts(), await tiers());
  // tester
  await a.fill('.qcard.open .tryit input', 'shilin'); log('try exact alt:', await a.textContent('.qcard.open .tryit output'));
  await a.fill('.qcard.open .tryit input', 'sushi'); log('try token:', await a.textContent('.qcard.open .tryit output'));
  await a.fill('.qcard.open .tryit input', 'kfc'); log('try none:', await a.textContent('.qcard.open .tryit output'));
  // rank by order again and back
  await a.screenshot({ path: out + 'editor-editor.png', fullPage: true });
  // drag first row to the end (hand mode: takes the tier it lands in)
  await a.locator('.qcard.open .grip').first().scrollIntoViewIfNeeded();
  const gb = await a.locator('.qcard.open .grip').first().boundingBox(); const lb = await a.locator('.qcard.open .arow').nth(4).boundingBox();
  await a.mouse.move(gb.x + 5, gb.y + 5); await a.mouse.down(); await a.mouse.move(gb.x + 5, lb.y + lb.height - 4, { steps: 8 }); await a.mouse.up();
  log('after drag row 1 below row 5:', await texts(), await tiers());
  await a.locator('.qcard.open .mode-line .link').click();
  log('rank by order again:', await tiers(), '|', await a.textContent('.qcard.open .mode-line'));
  const g2 = await a.locator('.qcard.open .grip').nth(8).boundingBox(); const top = await a.locator('.qcard.open .arow').first().boundingBox();
  await a.mouse.move(g2.x + 5, g2.y + 5); await a.mouse.down(); await a.mouse.move(g2.x + 5, top.y + 2, { steps: 8 }); await a.mouse.up();
  log('order drag last to top:', await texts(), await tiers());
  await a.locator('.qcard.open .tier-sel').nth(1).selectOption('4');
  // settings
  await a.locator('.editor > details.settings > summary').click();
  await a.selectOption('#set-seconds', '15');
  // publish with a passphrase (made up for this test; the locked file only exists in the temporary folder)
  await a.fill('#set-pass', 'Two Tickets Please');
  await a.click('#save-btn'); await a.waitForSelector('#pub-copy:not([disabled])'); await a.click('#pub-copy');
  const locked = await a.evaluate(() => navigator.clipboard.readText());
  log('locked file keys:', Object.keys(JSON.parse(locked)).join(','), '| leaks:', /Night market|dumpling|eaten/i.test(locked));
  fs.writeFileSync(file, locked);
  await a.reload(); await a.waitForSelector('.editor');
  log('author after deploy:', await a.textContent('#save-status'));
  // clean browser: unlock, check tier + note survive in play
  const vctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 });
  const v = await vctx.newPage(); watch(v, 'visitor');
  await v.clock.install();
  await v.goto(base); await v.waitForSelector('#pass');
  await v.fill('#pass', 'two tickets  please'); await v.keyboard.press('Enter'); await v.waitForSelector('#start-btn');
  log('visitor facts:', await v.locator('.facts li').allTextContents());
  await v.click('#start-btn'); await v.clock.runFor(3100); await v.fill('#guess', 'the stall'); await v.keyboard.press('Enter'); await v.clock.runFor(3000);
  log('visitor reveal:', (await v.textContent('.award')).replace(/\s+/g, ' '), await v.locator('.verdict p').allTextContents(), '| note:', await v.locator('.after .from-note').allTextContents(), '| clock used: 15?');
  await v.screenshot({ path: out + 'editor-reveal-top.png' });
  // old draft migration: a v1 draft with tries and no tiers
  const dctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 });
  const dp = await dctx.newPage(); watch(dp, 'olddraft');
  fs.copyFileSync(site + 'game/q-play.json', file);
  await dp.addInitScript(() => { if (!localStorage.getItem('rw-author-v1')) { localStorage.setItem('rw-author-v1', '1'); localStorage.setItem('rw-draft-v1', JSON.stringify({ draft: { v: 1, intro: 'old', tries: 2, reveal: false, questions: [{ id: 'x1', prompt: 'Name a thing', answers: [{ id: 'a', text: 'One', alts: 'uno' }, { id: 'b', text: 'Two', alts: '' }, { id: 'c', text: '', alts: '' }, { id: 'd', text: 'Three', alts: '' }] }] }, pass: '' })); } });
  await dp.goto(base + '#questions'); await dp.waitForSelector('.editor');
  await dp.locator('.qhead').first().click().catch(() => {});
  if (!(await dp.locator('.qcard.open').count())) await dp.locator('.qhead').first().click();
  log('old draft:', await dp.locator('.qcard.open .atext').evaluateAll((els) => els.map((e) => e.value)), await dp.locator('.qcard.open .tier-sel').evaluateAll((els) => els.map((e) => e.value)), '| status:', await dp.textContent('#save-status'));
  await dp.screenshot({ path: out + 'editor-editor-phone.png', fullPage: true });
  log('phone overflow px:', await dp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
  await dp.click('#save-btn'); await dp.waitForSelector('#pub-copy:not([disabled])');
  const pubText = await dp.evaluate(() => new Promise((r) => { const o = navigator.clipboard.writeText; navigator.clipboard.writeText = (t) => { r(t); return Promise.resolve(); }; document.getElementById('pub-copy').click(); }));
  log('published from old draft:', pubText.replace(/\s+/g, ' '));
  // hosted mode
  const hctx = await browser.newContext({ viewport: { width: 900, height: 1000 } });
  const hp = await hctx.newPage(); watch(hp, 'hosted');
  await hctx.addInitScript(() => { window.claude = { use: async (n) => n === 'user' ? { canEdit: async () => true } : n === 'artifact' ? { publish: async (html) => { window.__published = html; return { version: 'v2' }; } } : null }; });
  await hp.goto(fileUrl(root + 'index.html')); await hp.waitForSelector('.editor');
  await hp.locator('.qcard.open .atext').first().fill('Hosted answer'); await hp.locator('.qcard.open .atext').nth(1).fill('Second');
  await hp.locator('.qcard.open .tier-sel').nth(1).selectOption('5');
  await hp.click('#save-btn'); await hp.waitForFunction(() => window.__published);
  await hp.locator('.qcard.open .atext').nth(1).fill('Second (fixed)'); await hp.locator('.qcard.open .atext').nth(1).press('Enter'); await hp.keyboard.type('Third row');
  log('hosted after-save edit status:', await hp.textContent('#save-status'), '| save enabled:', !(await hp.isDisabled('#save-btn')));
  await hp.evaluate(() => { window.__published = null; }); await hp.click('#save-btn'); await hp.waitForFunction(() => window.__published);
  log('hosted second save has it:', /Third row/.test(await hp.evaluate(() => window.__published)), /Second \(fixed\)/.test(await hp.evaluate(() => window.__published)));
  const pub = await hp.evaluate(() => window.__published);
  const m = /id="game-data">([^<]*)</.exec(pub);
  log('hosted: lockbox', await hp.locator('.lockbox').count(), '| status', await hp.textContent('#save-status'), '| data:', m && m[1].replace(/"id":"i[a-z0-9]+"/g, '"id":"(new)"').slice(0, 260));   // new answers get random ids
  fs.writeFileSync(out + 'republished.html', pub);
  const rp = await hctx.newPage(); watch(rp, 'republished'); await rp.goto(fileUrl(out + 'republished.html')); await rp.waitForSelector('.editor');
  log('republished loads; answers:', await rp.locator('.qcard.open .atext').evaluateAll((els) => els.map((e) => e.value)), await rp.locator('.qcard.open .tier-sel').evaluateAll((els) => els.map((e) => e.value)));
  // author preview is separate from real play
  await rp.click('#tabs [data-v="play"]'); await rp.waitForSelector('.note');
  log('preview note:', await rp.textContent('.note'));
  log('errors:', JSON.stringify(errors));
  await browser.close();
})().catch(fail);
