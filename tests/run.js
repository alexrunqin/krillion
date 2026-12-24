#!/usr/bin/env node
// Runs the browser tests against index.html and compares what each one prints with tests/expected/.
//
//   node tests/run.js               run every test
//   node tests/run.js play editor   run some of them
//   node tests/run.js --update      accept what the tests print now as the expected output
//   node tests/run.js --screens     photograph every screen instead (add --only=d or --only=m, --scale=2)
//
// Needs Node and Playwright with Chromium. The site is copied to a temporary folder and served
// from there, so the real questions.json is never touched.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process');

const here = __dirname, root = path.join(here, '..');
const TESTS = ['matcher', 'play', 'editor', 'drag', 'phone', 'discard', 'widths'];
const args = process.argv.slice(2), flag = (n) => args.includes('--' + n);
const opt = (n, d) => { const a = args.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const picked = args.filter((a) => !a.startsWith('--'));
const unknown = picked.filter((n) => !TESTS.includes(n));
if (unknown.length) { console.error('No such test: ' + unknown.join(', ') + '. Tests: ' + TESTS.join(', ')); process.exit(2); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bubillion-tests-'));
const site = path.join(tmp, 'site') + path.sep, out = path.join(tmp, 'out') + path.sep;
const fixture = (n) => path.join(here, 'fixtures', n);
// A locked file that only has to bring up the lock screen; nothing opens it.
const placeholder = { v: 1, locked: true, kdf: 'PBKDF2-SHA256', cipher: 'AES-256-GCM', iter: 310000,
  salt: Buffer.alloc(16).toString('base64'), iv: Buffer.alloc(12).toString('base64'), hint: 'What I say at every door', data: Buffer.alloc(64).toString('base64') };

function setUp() {
  fs.mkdirSync(out, { recursive: true });
  for (const d of ['game', 'shots', 'lock']) {
    fs.mkdirSync(path.join(site, d), { recursive: true });
    fs.copyFileSync(path.join(root, 'index.html'), path.join(site, d, 'index.html'));
  }
  fs.copyFileSync(fixture('play.json'), path.join(site, 'game', 'q-play.json'));
  fs.copyFileSync(fixture('screens.json'), path.join(site, 'shots', 'questions.json'));
  fs.writeFileSync(path.join(site, 'lock', 'questions.json'), JSON.stringify(placeholder, null, 2));
}
const reset = () => fs.copyFileSync(fixture('play.json'), path.join(site, 'game', 'questions.json'));

const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(site, p);
  if (!file.startsWith(site)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
});

const run = (file, argv, env) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(here, file)].concat(argv), { env });
  let text = '';
  child.stdout.on('data', (d) => { text += d; });
  child.stderr.on('data', (d) => { text += d; });
  child.on('close', (code) => resolve({ code, text }));
});
// Lines that start with "~" are notes (timings, pixel positions) and are left out of the comparison.
const lines = (t) => t.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => !l.startsWith('~')).join('\n').replace(/\n+$/, '').split('\n');

(async () => {
  setUp();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = Object.assign({}, process.env, { TEST_ORIGIN: 'http://127.0.0.1:' + server.address().port + '/', TEST_SITE: site, TEST_OUT: out });
  let failed = 0;
  if (flag('screens')) {
    const r = await run('screens.js', [opt('only', 'all'), opt('scale', '1')], env);
    process.stdout.write(r.text);
    failed = r.code ? 1 : 0;
  } else {
    for (const name of picked.length ? picked : TESTS) {
      reset();
      const t0 = Date.now(), r = await run(name + '.js', [], env), secs = Math.round((Date.now() - t0) / 1000);
      const file = path.join(here, 'expected', name + '.txt'), got = lines(r.text);
      if (flag('update') && !r.code) { fs.writeFileSync(file, got.join('\n') + '\n'); console.log('saved  ' + name + ' (' + secs + 's)'); continue; }
      const want = fs.existsSync(file) ? lines(fs.readFileSync(file, 'utf8')) : null;
      const same = want && want.length === got.length && want.every((l, i) => l === got[i]);
      if (!r.code && same) { console.log('pass   ' + name + ' (' + secs + 's)'); continue; }
      failed++;
      console.log('FAIL   ' + name + ' (' + secs + 's)' + (r.code ? ', exit code ' + r.code : '') + (want ? '' : ', no expected output yet: run with --update'));
      let shown = 0;
      for (let i = 0; want && i < Math.max(want.length, got.length) && shown < 12; i++) {
        if (want[i] === got[i]) continue;
        shown++;
        if (want[i] != null) console.log('   - ' + want[i]);
        if (got[i] != null) console.log('   + ' + got[i]);
      }
      if (r.code || !want) console.log(r.text.split('\n').slice(-12).map((l) => '   | ' + l).join('\n'));
    }
  }
  server.close();
  console.log('Screenshots and other files: ' + out);
  process.exit(failed ? 1 : 0);
})();
