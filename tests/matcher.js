// The answer matcher on its own: what counts as the answer, what is asked back as a near match, what misses.
const fs = require('fs');
const { root, log } = require('./lib');
const src = fs.readFileSync(root + 'src/app.js', 'utf8');
const a = src.indexOf('  /* ---------- matching ---------- */'), b = src.indexOf('  /* ---------- sound:');
if (a < 0 || b < a) throw new Error('The matcher was not found in src/app.js');
const mod = new Function(src.slice(a, b) + '\nreturn { matchAnswer, norm, lev };')();
const Q = (prompt, list) => ({ prompt, answers: list.map((x, i) => typeof x === 'string' ? { text: x, alts: '', tier: Math.max(1, 6 - i) } : Object.assign({ alts: '', tier: Math.max(1, 6 - i) }, x)) });
const T = (q, g) => { const m = mod.matchAnswer(q, g); return m.kind + (m.idx != null ? ':' + q.answers[m.idx].text : ''); };
const cases = [
  [Q("Name a song that's ours", ["Don't Stop Me Now", 'Yellow', 'Golden hour']), ['i dont know', "i don't know", 'not now', 'yelow', 'golden', 'stop', 'yellow!']],
  [Q("Name a film we've seen in a cinema", ['Star Wars', 'Past Lives', 'Dune']), ['star trek', 'done', 'pasta', 'starwars', 'dune 2', 'past life']],
  [Q("Name a place we've eaten together", ['Night market', 'Christmas market', 'Pizza Express', 'Pizza', 'Ichiran ramen', 'Tacos', 'The Crown pub', 'Fish and chips', 'Sky Bar', '7-Up float', 'Ice-skating cafe']),
    ['night market in taipei', 'the night market stall', 'pizza express soho', 'pizza place', 'market', 'markets', 'ramen place', 'taco', 'taco truck', 'the pub', 'chip shop', 'the bar', 'sky bar rooftop', '7 up float', '7up float', 'ice skating cafe', 'skating', 'burger king', 'a place', 'eaten']],
  [Q("Name a city we've stayed in", ['Lisbon', 'Paris', 'Kyoto', 'Bali', 'LA', 'Tromsø', 'Łódź', 'Straße', '2019', 'Café Crème']), ['Lisobn', 'Pairs', 'Kytoo', 'Kyot', 'Bari', 'la', 'l.a.', 'tromso', 'lodz', 'strasse', '2018', '2019', 'cafe creme']],
  [Q('Name a nickname', ['パパ', 'Bug', 'ラーメン', '北京烤鸭', 'เสือ', 'A-ha']), ['ババ', 'パパ', 'ぱぱ', 'らーめん', '北京', '烤鸭', 'เสื้อ', 'เสือ', 'bug', 'bugs', 'bag', 'aha', 'a ha']],
  [Q('Name something we do on Sundays', ['Walking the dog', 'Car boot sale', 'Rock-climbing', 'French toast at Balthazar', 'Toast']), ['walk the dog', 'dog walk', 'the dog', 'french toast', 'toast', 'rock climbing', 'climbing', 'boot sale', 'sundays']],
  [Q('Name a film we have seen', ['Spider-Man: No Way Home', 'Star Wars: A New Hope', 'Toy Story 3', 'Dune']), ['spiderman', 'starwars', 'spider man', 'toy story 2', 'toy story 3', 'dune', 'dnue', 'xxxxx']],
  [Q('Name something we love doing', ['Travelling', 'D&D night', 'The B&B in Whitby', 'M&S picnic', 'Hiking', 'Disneyland Paris']), ['travel', 'd&d', 'b&b', 'bnb', 'm&s', 'me and you', 'disney land', 'hike', 'rock n roll']],
  [Q('Name an emoji we overuse', ['❤️', '👍', '🙏🏽', '😂']), ['👍🏽', '🙏', '☀️', '❤', '😂', '🇫🇮']],
  [Q('Name a date', ['1/12', '11/2', '14 Feb', '7:30pm']), ['11/2', '1/12', '112', '12 feb', '730pm', '14 feb']],
];
for (const [q, gs] of cases) { log('\n' + q.prompt + '  [' + q.answers.map((x) => x.text).join(' | ') + ']'); for (const g of gs) log('   ' + g.padEnd(26) + ' -> ' + T(q, g)); }
