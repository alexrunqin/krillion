// Shared by the tests: where the test site is, and how results are printed.
// The runner (run.js) starts the site and sets these; a test is not run on its own.
const path = require('path');
const { pathToFileURL } = require('url');

const origin = process.env.TEST_ORIGIN, site = process.env.TEST_SITE, out = process.env.TEST_OUT;
if (!origin || !site || !out) { console.error('Run the tests with: node tests/run.js'); process.exit(2); }

const show = (a) => a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ');

module.exports = {
  origin,                                      // http://127.0.0.1:PORT/
  site,                                        // folder the site is served from: game/, shots/, lock/
  out,                                         // folder for screenshots and other files a test writes
  root: path.join(__dirname, '..') + path.sep, // the repository
  fileUrl: (p) => pathToFileURL(p).href,
  log: (...a) => console.log(show(a)),         // compared with tests/expected/
  note: (...a) => console.log('~ ' + show(a)), // printed, never compared: timings and pixel positions
  fail: (e) => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); },
};
