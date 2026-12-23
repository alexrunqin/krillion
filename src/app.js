(function () {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (id) => document.getElementById(id);
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'value') e.value = v;
      else if (k === 'checked') e.checked = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return e;
  }
  // Pixel icons: every shape is whole squares on a 16-unit grid.
  const ICONS = {
    chev: 'M3 5h2v2h-2zM5 7h2v2h-2zM7 9h2v2h-2zM9 7h2v2h-2zM11 5h2v2h-2z',
    grip: 'M5 3h2v2h-2zM9 3h2v2h-2zM5 7h2v2h-2zM9 7h2v2h-2zM5 11h2v2h-2zM9 11h2v2h-2z',
    up: 'M7 3h2v10h-2zM5 5h2v2h-2zM9 5h2v2h-2zM3 7h2v2h-2zM11 7h2v2h-2z',
    down: 'M7 3h2v10h-2zM5 9h2v2h-2zM9 9h2v2h-2zM3 7h2v2h-2zM11 7h2v2h-2z',
    x: 'M3 3h2v2h-2zM5 5h2v2h-2zM7 7h2v2h-2zM9 9h2v2h-2zM11 11h2v2h-2zM11 3h2v2h-2zM9 5h2v2h-2zM5 9h2v2h-2zM3 11h2v2h-2z',
    plus: 'M7 3h2v10h-2zM3 7h10v2h-10z',
    play: 'M4 2h2v12h-2zM6 4h2v8h-2zM8 6h2v4h-2zM10 7h2v2h-2z',
    note: 'M6 2h7v2h-7zM6 4h2v7h-2zM11 4h2v6h-2zM3 10h5v3h-5zM8 9h5v3h-5z'
  };
  function icon(name) {
    const s = h('span', { class: 'ico', 'aria-hidden': 'true' });
    s.innerHTML = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="currentColor" d="' + ICONS[name] + '"/></svg>';
    return s;
  }
  // The heart that stands for a memory: the brand, the meter's marker, one per tier.
  function heart(cls) {
    const s = h('span', { class: 'hrt' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' });
    s.innerHTML = '<svg viewBox="0 0 7 6" shape-rendering="crispEdges"><path fill="currentColor" d="M1 0h2v1h-2zM4 0h2v1h-2zM0 1h7v2h-7zM1 3h5v1h-5zM2 4h3v1h-3zM3 5h1v1h-1z"/><path class="hl" d="M1 1h1v1h-1z"/></svg>';
    return s;
  }
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const uid = () => 'i' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const idKey = (t) => String(t).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function hashId(prefix, s) {
    let x = 5381;
    for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) >>> 0;
    return prefix + x.toString(36);
  }
  function store(kind) {
    return {
      get(k) { try { const v = window[kind].getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } },
      set(k, v) { try { window[kind].setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
      del(k) { try { window[kind].removeItem(k); } catch (e) {} }
    };
  }
  const ls = store('localStorage'), ss = store('sessionStorage');
  // Two homes. As a Claude artifact the questions are embedded in this page and
  // Save republishes it. As a plain website (GitHub Pages) they come from
  // questions.json beside the page, and the editor hands that file back to commit.
  const HOSTED = !!(window.claude && window.claude.use);
  // Every project site of one account shares an origin, so on a website the keys carry the page's folder.
  const NS = HOSTED ? 'rw-' : 'rw:' + location.pathname.replace(/[^/]*$/, '').toLowerCase() + ':';
  const K_PLAY = NS + 'play-v2', K_PREVIEW = NS + 'preview-v2', K_DRAFT = NS + 'draft-v1', K_UI = NS + 'ui-v1',
    K_AUTHOR = NS + 'author-v1', K_PASSES = NS + 'passes-v1', K_SOUND = NS + 'sound-v1', K_CACHE = NS + 'cache-v1';
  if (!HOSTED) {
    // Keys written before they were scoped: keep the passphrases and the draft, drop the rest.
    // (The draft only moves into a tab that is editing, so another game on this origin cannot swallow it.)
    const moving = ['passes-v1'].concat(location.hash === '#questions' || ss.get(K_AUTHOR) === 1 ? ['draft-v1'] : []);
    moving.forEach((k) => { const old = ls.get('rw-' + k); if (old != null && ls.get(NS + k) == null) ls.set(NS + k, old); });
    moving.concat(['author-v1', 'play-v1', 'play-v2', 'preview-v2', 'cache-v1', 'sound-v1']).forEach((k) => ls.del('rw-' + k));
  }
  // Who may edit: the host decides for an artifact. On a website it is whoever opened
  // #questions in this tab, and it ends with the tab, so the plain address is always the game.
  const authorStore = HOSTED ? ls : ss;
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- the six tiers ----------
     One axis: how sure the author was that their partner would say it.
     Level 6 surprises them most; level 1 is the first thing anyone would say. */
  const TIERS = {
    6: { name: 'Only us', pts: 100, sym: '\uD83D\uDC98', line: 'Nobody else on earth would get that.', help: 'The one you hope they remember. Pick one.' },
    5: { name: 'Front row', pts: 80, sym: '\u2764\uFE0F', line: "I wasn't sure you'd remember that.", help: "They'd have to dig for it." },
    4: { name: 'Keeper', pts: 60, sym: '\uD83E\uDDE1', line: 'You kept that one. So did I.', help: 'Might come to them.' },
    3: { name: 'Good memory', pts: 40, sym: '\uD83D\uDC9B', line: "Nice. That one's on the list.", help: 'Probably on their shortlist.' },
    2: { name: 'Called it', pts: 20, sym: '\uD83D\uDD2E', line: 'I had money on that one.', help: "Their go-to story. You'd have bet on it." },
    1: { name: 'No-brainer', pts: 10, sym: '\uD83E\uDD0D', line: 'First one I wrote down.', help: "The first thing they'll say." }
  };
  const LEVELS = [6, 5, 4, 3, 2, 1];
  const MISS_SYM = '\u2796';
  const NAME = 'Bubillion';
  const ROUND = 7, LEAD = 3000, TRIES = 3;
  const SECONDS = [0, 15, 25, 40, 60];
  // Where a finished round ends up, by share of its maximum.
  const VERDICTS = [[0.65, 'Framed on the wall'], [0.5, 'On the fridge'], [0.35, 'In the drawer'], [0.2, 'In a coat pocket'], [0, 'Lost in the wash']];
  const verdictFor = (score, max) => (VERDICTS.find((v) => score / max >= v[0]) || VERDICTS[VERDICTS.length - 1])[1];
  const validTier = (t) => (Number.isInteger(t) && t >= 1 && t <= 6 ? t : null);

  /* ---------- data ---------- */
  const DEFAULTS = { v: 2, rev: 0, intro: '', hint: '', seconds: 25, reveal: true, questions: [] };
  function adopt(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const d = Object.assign({}, DEFAULTS, raw);
    d.v = 2;
    d.seconds = raw.seconds != null && raw.seconds !== '' && SECONDS.includes(+raw.seconds) ? +raw.seconds : 25;
    d.reveal = raw.reveal !== false;
    delete d.tries;
    const seenQ = {};
    const unique = (seen, id) => { let x = id, n = 2; while (seen[x]) x = id + '-' + n++; seen[x] = 1; return x; };
    d.questions = (Array.isArray(raw.questions) ? raw.questions : []).filter((q) => q && typeof q === 'object').map((q, i) => {
      const prompt = q.prompt == null ? '' : String(q.prompt);
      const qid = unique(seenQ, String(q.id || hashId('q', idKey(prompt) || '#' + i)));
      const seenA = {};
      const answers = (Array.isArray(q.answers) ? q.answers : []).map((a, k) => {
          if (typeof a === 'string' || typeof a === 'number') a = { text: String(a) };
          a = a && typeof a === 'object' ? a : {};
          const text = a.text == null ? '' : String(a.text);
          const out = {
            id: unique(seenA, String(a.id || hashId('a', idKey(text) || '#' + k))),
            text: text,
            alts: Array.isArray(a.alts) ? a.alts.join(', ') : String(a.alts || ''),
            note: String(a.note || '')
          };
          const t = validTier(typeof a.tier === 'string' && a.tier.trim() ? +a.tier : a.tier);
          if (t) out.tier = t;
          return out;
        });
      // Tiers on only some answers: the rest take the nearest tier above them (else below),
      // so one missing value never re-scores the whole question by order.
      const isSet = (a) => a.text.trim() && a.tier;
      if (answers.some(isSet)) answers.forEach((a, k) => {
        if (!a.text.trim() || a.tier) return;
        let t = 0;
        for (let i = k - 1; i >= 0 && !t; i--) if (isSet(answers[i])) t = answers[i].tier;
        for (let i = k + 1; i < answers.length && !t; i++) if (isSet(answers[i])) t = answers[i].tier;
        a.tier = t;
      });
      return { id: qid, prompt: prompt, answers: answers };
    });
    return d;
  }
  let data;
  try { data = adopt(JSON.parse($('game-data').textContent)); }
  catch (e) { data = adopt(null); }
  /* S.load says how questions.json arrived: 'ok', 'missing' (no file yet: a new site),
     'local' (opened from disk), 'failed' (could not be reached) or 'unreadable' (not valid JSON).
     A failed load must never look like "every question was deleted", and must never let the
     editor publish over questions it could not see. */
  async function loadData() {
    if (HOSTED) return;
    let raw = null, state = 'ok';
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
      const res = await fetch('questions.json', { cache: 'no-store', signal: ctl.signal });
      const text = res.ok ? await res.text() : '';
      clearTimeout(t);
      if (res.status === 404) state = 'missing';
      else if (!res.ok) state = 'failed';
      else {
        try { raw = JSON.parse(text); } catch (e) { raw = null; }
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { raw = null; state = 'unreadable'; }
      }
    } catch (e) { state = location.protocol === 'file:' ? 'local' : 'failed'; }
    S.load = state;
    if (raw) ls.set(K_CACHE, raw);
    else if (state === 'failed' || state === 'unreadable') {
      // play on from the last good copy; the editor stays read-only until a real load
      raw = ls.get(K_CACHE);
      if (raw && typeof raw === 'object') S.stale = true; else { raw = null; S.loadFailed = true; }
    }
    if (!raw) return;
    if (raw.locked && raw.data) { S.locked = raw; await autoUnlock(); }
    else data = adopt(raw);
  }
  const loadBlocked = () => S.load === 'failed' || S.load === 'unreadable';

  /* ---------- passphrase lock (website only) ----------
     A locked questions.json holds the questions encrypted with AES-GCM under a key
     derived from the passphrase (PBKDF2-SHA256). The passphrase is never in the file. */
  const ITER = 310000;
  const canCrypt = () => !!(window.crypto && window.crypto.subtle);
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = (buf) => { const a = new Uint8Array(buf); let t = ''; for (let i = 0; i < a.length; i++) t += String.fromCharCode(a[i]); return btoa(t); };
  const unb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  // Capitals and spacing are ignored so a phone keyboard cannot lock anyone out.
  const normPass = (p) => String(p || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const keys = Object.create(null), salts = Object.create(null);
  const knownPasses = () => { const v = ls.get(K_PASSES); return (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x); };
  async function deriveKey(pass, salt, iter) {
    const id = iter + '|' + b64(salt) + '|' + pass;
    if (!keys[id]) {
      const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
      keys[id] = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }
    return keys[id];
  }
  async function lockData(obj, pass) {
    const salt = salts[pass] || (salts[pass] = crypto.getRandomValues(new Uint8Array(16)));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pass, salt, ITER);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, te.encode(JSON.stringify(obj)));
    return { v: 1, locked: true, kdf: 'PBKDF2-SHA256', cipher: 'AES-256-GCM', iter: ITER, salt: b64(salt), iv: b64(iv), hint: obj.hint || '', data: b64(ct) };
  }
  async function unlockData(env, pass) {
    const iter = Math.min(5000000, Math.max(1000, env.iter | 0 || ITER));
    const key = await deriveKey(pass, unb64(env.salt), iter);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.data));
    return JSON.parse(td.decode(pt));
  }
  function rememberPass(p) {
    if (!p) return;
    ls.set(K_PASSES, [p].concat(knownPasses().filter((x) => x !== p)).slice(0, 4));
  }
  function setUnlocked(obj, env, pass) {
    data = adopt(obj); S.pass = pass; S.locked = null;
    if ((env.iter | 0) === ITER) salts[pass] = unb64(env.salt);
    rememberPass(pass);
  }
  async function autoUnlock() {
    if (!canCrypt()) return;
    const cands = knownPasses();
    const sd = ls.get(K_DRAFT);
    if (sd && typeof sd === 'object' && normPass(sd.pass) && !cands.includes(normPass(sd.pass))) cands.push(normPass(sd.pass));
    for (const p of cands) {
      try { const obj = await unlockData(S.locked, p); setUnlocked(obj, S.locked, p); return; } catch (e) {}
    }
  }
  function lockCard(onOpen) {
    const env = S.locked, ok = canCrypt();
    const msg = h('p', { class: 'feedback', id: 'lock-msg', role: 'status' }, ok ? '' : 'This browser cannot unlock the game here. Open the site over https.');
    const input = h('input', { id: 'pass', class: 'inp big', type: 'text', maxlength: 100, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    const btn = h('button', { class: 'btn', type: 'submit', disabled: !ok }, 'Unlock');
    const form = h('form', { class: 'guess', onsubmit: async (e) => {
      e.preventDefault();
      const p = normPass(input.value);
      if (!p || btn.disabled) { input.focus(); return; }
      btn.disabled = true; msg.textContent = 'Unlocking\u2026';
      try { const obj = await unlockData(env, p); setUnlocked(obj, env, p); }
      catch (err) { btn.disabled = false; msg.textContent = 'That passphrase does not open it.'; input.focus(); input.select(); return; }
      try { onOpen(); } catch (err) { crash(err); }
    } },
      h('label', { class: 'lab', for: 'pass' }, 'Passphrase'),
      h('div', { class: 'guess-row' }, input, btn));
    const hint = String(env.hint || '').trim();
    return h('section', { class: 'panel' }, hudRow('For two', 'Locked'), heroBlock(),
      h('div', { class: 'panel-body' },
        h('p', { class: 'lede' }, 'This game is locked. Enter the passphrase to play.'),
        hint ? h('p', { class: 'from-note' }, 'Hint: ' + hint) : null,
        form, msg,
        h('p', { class: 'hint' }, 'This browser will remember the passphrase, so use your own device.')));
  }

  const SUGGESTIONS = [
    "Name a place we've eaten together",
    "Name a place we've visited",
    "Name a country we've been to together",
    "Name a city we've stayed in",
    "Name a show we've finished together",
    "Name a film we've seen in a cinema",
    "Name a nickname we've used for each other",
    "Name something we've cooked together"
  ];

  const blankPlay = () => ({ rounds: [], cur: null, showing: null, open: null });
  const S = {
    view: 'play', auto: true, canEdit: false,
    draft: null, dirty: false, saving: false, saveError: '', saved: false, sent: [],
    openQ: null, setOpen: false, pubOpen: false, openRows: {},
    locked: null, pass: '', newPass: '', load: 'ok', loadFailed: false, stale: false, base: null, moved: false,
    play: blankPlay(), animate: null
  };

  /* ---------- model ---------- */
  const filled = (q) => (q.answers || []).filter((a) => String(a.text || '').trim());
  // A question is "ranked by order" until every filled answer carries a tier of its own.
  const handSet = (q) => { const f = filled(q); return f.length > 0 && f.every((a) => validTier(a.tier)); };
  // Tiers from position: first is the top tier, last is the bottom, the rest spread over 5/4/3.
  function spread(i, n) {
    if (i === 0) return 6;
    if (i === n - 1) return 1;
    return 5 - Math.floor(((i - 1) + 0.5) * 3 / (n - 2));
  }
  function tiersOf(q) {
    const f = filled(q), hand = handSet(q), map = {};
    f.forEach((a, i) => { map[a.id] = hand ? a.tier : spread(i, f.length); });
    return map;
  }
  function clean(d) {
    return {
      v: 2,
      intro: String(d.intro || '').trim(),
      hint: String(d.hint || '').trim(),
      seconds: SECONDS.includes(+d.seconds) ? +d.seconds : 25,
      reveal: d.reveal !== false,
      questions: (d.questions || []).map((q) => {
        const hand = handSet(q);
        return {
          id: q.id,
          prompt: String(q.prompt || '').trim(),
          answers: (q.answers || [])
            .map((a) => {
              const o = { id: a.id, text: String(a.text || '').trim(), alts: String(a.alts || '').trim(), note: String(a.note || '').trim() };
              if (hand && o.text) o.tier = a.tier;
              return o;
            })
            .filter((a) => a.text || a.alts || a.note)
        };
      })
    };
  }
  const ser = (d) => JSON.stringify(clean(d));
  function D() { if (!S.draft) S.draft = clone(data); return S.draft; }
  function current() { return S.canEdit && S.draft ? S.draft : data; }
  function playableQ(q) {
    const prompt = String(q.prompt || '').trim(), f = filled(q);
    if (!prompt || !f.length) return null;
    const t = tiersOf(q);
    return { id: q.id, prompt: prompt, answers: f.map((a) => ({ id: a.id, text: a.text.trim(), alts: String(a.alts || ''), note: String(a.note || '').trim(), tier: t[a.id] })) };
  }
  const playable = (d) => (d.questions || []).map(playableQ).filter(Boolean);
  // Seven to a round; a leftover of one or two joins the round before it.
  function chunk(list) {
    const out = [];
    for (let i = 0; i < list.length; i += ROUND) out.push(list.slice(i, i + ROUND));
    if (out.length > 1 && out[out.length - 1].length <= 2) out[out.length - 2].push(...out.pop());
    return out;
  }

  /* ---------- matching ---------- */
  // Fold a typed answer down to what counts: case, accents, punctuation and spacing do not.
  function normBase(s) {
    // variation selectors and the zero-width joiner never count
    const raw = String(s).toLowerCase().replace(/[\ufe00-\ufe0f\u200d]|\ud83c[\udffb-\udfff]/g, '').trim(); // and skin tones
    const fold = { '\u00df': 'ss', '\u00f8': 'o', '\u0142': 'l', '\u0111': 'd', '\u00e6': 'ae', '\u0153': 'oe', '\u0131': 'i' };
    const n = raw.replace(/[\u00df\u00f8\u0142\u0111\u00e6\u0153\u0131]/g, (c) => fold[c]).normalize('NFKD')
      .replace(/[\u0300-\u036f\u0591-\u05c7\u064b-\u065f\u0670]/g, '').normalize('NFC')
      .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
      .replace(/(\p{N}),(?=\p{N}{3}(?!\p{N}))/gu, '$1')            // 10,000 is 10000
      .replace(/(\p{N})[.,:](?=\p{N})/gu, '$1 ')                   // 3.5, 7:30 keep their break
      .replace(/([\p{L}\p{N}])\+(?=\+|\s|$)/gu, '$1 plus').replace(/([\p{L}\p{N}])-(?=\s|$)/gu, '$1 minus')   // B+ is not B-
      .replace(/&/g, ' and ').replace(/[-\u2010-\u2015\/\u2044]/g, ' ')   // U+2044 is what NFKD makes of the slash in a vulgar fraction
      .replace(/[^\p{L}\p{N}\p{M}\s]/gu, '').replace(/\s+/g, ' ').trim();
    return /[\p{L}\p{N}]/u.test(n) ? n : raw.replace(/\s+/g, ' ');   // marks alone are not an answer
  }
  function norm(s) { return normBase(s).replace(/^(the|a|an) (?=.)/, '').replace(/^\u0627\u0644(?=\p{L}{2})/u, ''); }
  const squash = (t) => t.replace(/(\p{N}) (?=\p{N})/gu, '$1\u0001').replace(/ /g, '');
  // Edit distance where swapping two neighbouring letters counts as one slip.
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    let pp = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
      }
      pp = prev; prev = cur;
    }
    return prev[b.length];
  }
  const STOP = new Set(('the and for with that this from into over near your their our ours his her its was were have had been went got one two time when where what ' +
    'which who place thing something someone name named called together both just very really some any you not are but all can out did has now how new day get too ' +
    'yes she him they them there then than off our let lets think maybe know dont idk ' +
    'thats whats plus minus ' +
    'los las una del con por para der die das dem ein eine und mit bei von zum zur les une des aux chez dans avec \u092e\u0947\u0902').split(' '));
  // one key for hike/hikes/hiking, kiss/kisses/kissing, swim/swimming, party/parties
  const CVC = /^[^aeiou]*[aeiouy][^aeiouswxy]$/;   // hik, dat, win: a short stem that takes its e back
  const stem = (w0) => {
    let s = w0.replace(/^\u0627\u0644(?=\p{L}{2})/u, '');
    if (s.length > 4) s = s.replace(/ie[sd]$/, 'y');                              // parties, fried
    if (s.length > 3) s = s.replace(/([^s])s$/, '$1');                            // hikes, games; not kiss
    const t = /eed$/.test(s) ? s : s.replace(/(?:ing|ed)$/, '');
    if (t !== s && t.length >= 3 && /[aeiouy]/.test(t)) {
      const u = t.replace(/([^aeiouls])\1$/, '$1').replace(/^(.{2,}[^aeiou]e)ll$/, '$1l');                              // swimm, shopp; not kiss, call
      s = u === t && CVC.test(t) ? t + 'e' : u;                                   // hik -> hike
    }
    if (s.length > 3 && /e$/.test(s) && !CVC.test(s.slice(0, -1))) s = s.slice(0, -1);   // dance, noodle, movie; not hike, wine
    if (s.length > 3) s = s.replace(/y$/, 'i');
    return s;
  };
  // two-character words count when they carry something (tv, u2, 5k, la, 남산)
  const wordy = (w) => w.length >= 3 || /^(?:[a-z]\d|\d[a-z]|[b-df-hj-np-tv-xz]{2}|\p{Script=Hangul}{2})$/u.test(w);
  // ("b and b", as B&B has become by now, is one word: bnb)
  const words = (normed) => normed.replace(/(^| )(\p{L}) (?:and|n) (\p{L})(?=s? |s?$)/gu, '$1$2n$3').split(' ').filter((w) => wordy(w) && !STOP.has(w)).map(stem);
  const digits = (t) => t.replace(/\D/g, '');
  const nums = (t) => t.match(/\d+/g) || [];
  const NOSPACE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Hangul}]/u;
  const jamo = (t) => (/\p{Script=Hangul}/u.test(t) ? t.normalize('NFD') : t);   // a Hangul slip is one letter, not one block
  function formsOf(a) {
    return [a.text].concat(String(a.alts || '').split(/[,;\uFF0C\u3001\u060C\u061B]/)).map((t) => String(t).trim()).filter(Boolean)
      .flatMap((t) => { const u = t.normalize('NFC').replace(/\u00e4/gi, 'ae').replace(/\u00f6/gi, 'oe').replace(/\u00fc/gi, 'ue'); return u === t.normalize('NFC') ? [t] : [t, u]; })
      .map((t) => { const b = normBase(t); return { n: norm(t), q: squash(b) }; }).filter((f) => f.n);
  }
  /* Returns { kind, idx }.
     exact: locks at once.
     near:  asked back as "Did you mean ...?" and never locks by itself.
     vague: fits more than one answer; the player is asked to say more.
     none:  not on the list.
     When two rows fit equally well, the higher tier wins, in the player's favour. */
  function matchAnswer(q, guess) {
    const g = norm(guess), gq = squash(normBase(guess));
    if (!g) return { kind: 'none' };
    const F = q.answers.map(formsOf);
    const better = (i, best) => best < 0 || q.answers[i].tier > q.answers[best].tier;
    let best = -1;
    // the row typed as written comes before a row that only matches with the spaces taken out
    F.forEach((fs, i) => { if (fs.some((f) => f.n === g) && better(i, best)) best = i; });
    if (best < 0) F.forEach((fs, i) => { if (fs.some((f) => f.q === gq) && better(i, best)) best = i; });
    if (best >= 0) return { kind: 'exact', idx: best };

    // A slip of the keyboard: one edit for four letters and up, two for nine and up. Numbers must agree.
    let bestD = 9;
    const gj = jamo(g), gn = nums(g), lettered = /[\p{L}\p{N}]/u.test(g); // no letter slips between emoji
    F.forEach((fs, i) => fs.forEach((f) => {
      const fj = jamo(f.n);
      const L = Math.max(gj.length, fj.length), slack = L >= 9 ? 2 : L >= 4 ? 1 : 0;
      if (!lettered || !slack || digits(g) !== digits(f.n) || (gn.length === nums(f.n).length && gn.join() !== nums(f.n).join())) return;
      const d = lev(gj, fj);
      if (d <= slack && (d < bestD || (d === bestD && better(i, best)))) { bestD = d; best = i; }
    }));
    const typo = best >= 0 ? { kind: 'near', idx: best } : null;   // kept while the word step looks for a row that has the guess as its own words

    if (!typo && gq.length >= 2 && NOSPACE.test(gq)) {
      const pq = squash(normBase(q.prompt));   // a piece of the prompt is not a piece of the answer
      const hits = [];
      F.forEach((fs, i) => { if (fs.some((f) => f.q.length >= 2 && ((f.q.includes(gq) && !pq.includes(gq)) || gq.includes(f.q)))) hits.push(i); });
      if (hits.length === 1) return { kind: 'near', idx: hits[0] };
      if (hits.length > 1) return { kind: 'vague' };
    }
    // A memory rarely has one official name: "ramen place" should find "Ichiran ramen".
    // Rows are ranked by how many distinctive words they share with the guess; a tie goes
    // to the row whose own words are all in the guess, and otherwise the guess is too vague.
    const miss = typo || { kind: 'none' };
    const inPrompt = new Set(words(norm(q.prompt)));
    const gw = new Set(words(g).filter((w) => !inPrompt.has(w)));
    if (!gw.size) return miss;
    let top = 0, rows = [];
    F.forEach((fs, i) => {
      let score = 0, whole = false;
      fs.forEach((f) => {
        const aw = new Set(words(f.n)); if (!aw.size) return;
        let n = 0; aw.forEach((w) => { if (gw.has(w)) n++; });
        if (n > score || (n === score && n === aw.size)) { whole = n === aw.size; score = n; }
      });
      if (!score) return;
      if (score > top) { top = score; rows = []; }
      if (score === top) rows.push({ i: i, whole: whole });
    });
    if (!rows.length) { // "spiderman" for "Spider-Man: No Way Home", "disney land" for "Disneyland Paris"
      const hits = [];
      if (!typo && gq.length >= 5) F.forEach((fs, i) => { if (fs.some((f) => { const t = f.n.split(' '); return t.some((w, k) => w === gq || (k && t[k - 1] + w === gq)); })) hits.push(i); });
      return hits.length === 1 ? { kind: 'near', idx: hits[0] } : hits.length ? { kind: 'vague' } : miss;
    }
    if (rows.length > 1) { const w = rows.filter((x) => x.whole); if (w.length === 1) rows = w; }
    if (typo && !(rows.length === 1 && top === gw.size)) return typo;
    return rows.length === 1 ? { kind: 'near', idx: rows[0].i } : { kind: 'vague' };
  }

  /* ---------- sound: a few synthesised notes, off with one tap ---------- */
  const snd = { ctx: null, on: ls.get(K_SOUND) !== 0 };
  function tone(freq, dur, opts) {
    if (!snd.on) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = snd.ctx || (snd.ctx = new AC());
      if (ctx.state === 'suspended') ctx.resume();
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + ((opts && opts.at) || 0);
      const vol = (opts && opts.vol) || 0.05;
      o.type = (opts && opts.type) || 'sine';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  }
  const CLIMB = [392, 440, 523.25, 587.33, 659.25, 783.99];
  const sq = (f, dur, at, vol) => tone(f, dur, { vol: vol || 0.028, type: 'square', at: at || 0 });
  const sfx = {
    wake() { tone(440, 0.02, { vol: 0.0002 }); },
    tick() { sq(1318.5, 0.04, 0, 0.012); },
    reject() { sq(155.56, 0.09); sq(116.54, 0.14, 0.09); },
    ask() { sq(659.25, 0.06, 0, 0.02); sq(880, 0.09, 0.07, 0.02); },
    step(i) { sq(CLIMB[i], 0.11); },
    land(top) {
      const run = top ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [783.99, 1046.5];
      run.forEach((f, k) => sq(f, k === run.length - 1 ? 0.32 : 0.08, k * 0.075));
      tone(98, 0.12, { vol: 0.06, type: 'triangle' });
    },
    miss() { [311.13, 261.63, 196].forEach((f, k) => sq(f, 0.16, k * 0.13)); }
  };

  /* ---------- play state ----------
     Stored per browser. A round's questions are frozen when it is started, and each
     result keeps its own copy of the prompt, answer and tier, so later edits by the
     author never rewrite a finished round. The author's test runs use their own key. */
  const playKey = () => (S.canEdit ? K_PREVIEW : K_PLAY);
  let playStamp = null; // the last state this tab wrote or read, to notice another tab's writes
  function loadPlay(src) {
    const kept = ls.get(playKey()), p = src || kept;
    playStamp = (kept && typeof kept === 'object' && kept.stamp) || null; // what storage really holds, not what a snapshot says
    if (!p || typeof p !== 'object' || !Array.isArray(p.rounds)) return blankPlay();
    const nums = new Set();
    const rounds = p.rounds.filter((r) => r && typeof r === 'object' && r.id && Array.isArray(r.qids) && r.results && typeof r.results === 'object')
      .map((r) => {
        r = Object.assign({ secs: 25, attempt: 1 }, r, { retried: r.retried && typeof r.retried === 'object' ? r.retried : {} });
        // Stored results are trusted only as far as their shape: anything odd is dropped, not rendered.
        const results = {};
        r.qids.forEach((id) => {
          const x = r.results[id];
          if (!x || typeof x !== 'object' || typeof x.outcome !== 'string') return;
          const hit = x.outcome === 'hit';
          if (hit && !validTier(x.tier)) return;
          results[id] = Object.assign({}, x, {
            prompt: String(x.prompt || ''), text: String(x.text || ''), typed: String(x.typed || ''), note: String(x.note || ''),
            tier: hit ? x.tier : 0, pts: hit ? TIERS[x.tier].pts : 0, n: x.n | 0,
            misses: (Array.isArray(x.misses) ? x.misses : []).map(String), claims: (Array.isArray(x.claims) ? x.claims : []).map(String)
          });
        });
        r.results = results;
        if (!(Number.isInteger(r.n) && r.n > 0) || nums.has(r.n)) { let k = 1; while (nums.has(k)) k++; r.n = k; }
        nums.add(r.n);
        return r;
      });
    const find = (x) => (x && typeof x === 'object' && rounds.find((r) => r.id === x.rid)) || null;
    const cr = find(p.cur);
    const cur = cr && cr.qids.includes(p.cur.qid) && !cr.results[p.cur.qid] && Array.isArray(p.cur.misses)
      ? Object.assign({}, p.cur, { misses: p.cur.misses.map(String), draft: String(p.cur.draft || '') }) : null;
    return { rounds: rounds, cur: cur, showing: find(p.showing) ? p.showing : null, open: rounds.some((r) => r.id === p.open) ? p.open : null };
  }
  // playStamp only moves when the write really landed, so blocked storage never looks like another tab.
  function savePlay() { const st = S.play.stamp = uid(); if (ls.set(playKey(), S.play)) playStamp = st; }
  let quiet = false; // true while drawing another tab's state: such a render must not tidy up or write
  // The same game open in two tabs: whichever tab wrote last is the truth, and the other catches up.
  function syncPlay() {
    if (!$('view') || S.locked) return false; // not started yet
    const p = ls.get(playKey());
    if (((p && p.stamp) || null) === playStamp) return false;
    teardownLive(); S.play = loadPlay(); S.animate = null;
    if (S.view === 'play') { quiet = true; try { render(false, true); } finally { quiet = false; } }
    return true;
  }
  let syncT = 0;
  window.addEventListener('storage', (e) => {
    // The passphrase was forgotten in another tab: this one locks too, and takes its clear-text draft with it.
    if (!HOSTED && S.pass && (e.key === null || (e.key === K_PASSES && e.newValue === null))) { ls.del(K_DRAFT); location.reload(); return; }
    if (e.key === null || e.key === playKey()) { clearTimeout(syncT); syncT = setTimeout(syncPlay, 60); }
  });
  const roundById = (id) => S.play.rounds.find((r) => r.id === id) || null;
  function allRounds() {
    const qs = playable(current()), map = {}, used = {}, list = [], taken = new Set();
    qs.forEach((q) => { map[q.id] = q; });
    S.play.rounds.forEach((r) => {
      r.qids.forEach((id) => { used[id] = 1; });
      taken.add(r.n);
      // A started round keeps a question that has a result, or that can still be played.
      const active = r.qids.filter((id) => r.results[id] || map[id]);
      if (!active.length) return;
      const answered = active.filter((id) => r.results[id]);
      list.push({
        r: r, n: r.n, active: active, answered: answered.length, max: active.length * 100,
        score: answered.reduce((t, id) => t + (r.results[id].pts || 0), 0),
        done: answered.length === active.length,
        next: active.find((id) => !r.results[id]) || null
      });
    });
    // A round keeps the number it was started under; the rest take the lowest numbers still free.
    let k = 1;
    chunk(qs.filter((q) => !used[q.id])).forEach((c) => {
      const ids = c.map((q) => q.id);
      while (taken.has(k)) k++;
      taken.add(k);
      list.push({ r: null, n: k, active: ids, answered: 0, max: ids.length * 100, score: 0, done: false, next: ids[0] });
    });
    list.sort((x, y) => x.n - y.n);
    return { list: list, map: map };
  }
  const symbolOf = (x) => (x ? (x.tier ? TIERS[x.tier].sym : MISS_SYM) : '');
  const symbolsOf = (info) => info.active.map((id) => symbolOf(info.r && info.r.results[id]));

  /* The live question. Built once and patched in place, so the text field (and the
     phone keyboard that belongs to it) survives every rejection and clock update. */
  let live = null;
  function teardownLive() {
    if (!live) return;
    live.done = true;
    clearInterval(live.int);
    live = null;
  }
  function beginRound(info) {
    let r = info.r;
    if (!r) {
      r = { id: uid(), n: info.n, qids: info.active.slice(), secs: SECONDS.includes(+current().seconds) ? +current().seconds : 25, startedAt: Date.now(), results: {}, retried: {}, attempt: 1 };
      S.play.rounds.push(r);
    }
    beginQuestion(r, info.next);
  }
  // Always called straight from a tap, so the field can take focus and the keyboard opens.
  function beginQuestion(r, qid, carried) {
    const now = Date.now(), secs = r.secs | 0, lead = secs ? LEAD : 0;
    S.play.cur = { rid: r.id, qid: qid, secs: secs, shownAt: now, liveAt: now + lead, deadline: secs ? now + lead + secs * 1000 : 0, draft: '', misses: carried || [], left: TRIES };
    S.play.showing = null; S.play.open = null;
    savePlay();
    sfx.wake();
    render(true, true);
    window.scrollTo(0, 0); // a new question always starts at the top of the page, wherever the last screen was left
  }
  function resultBase(r, q, typed) {
    const c = S.play.cur;
    const misses = c && c.qid === q.id ? c.misses.slice() : [];
    return { prompt: q.prompt, typed: typed || '', misses: misses, n: q.answers.length, again: !!r.retried[q.id] };
  }
  function closeQuestion(r, qid) {
    S.play.cur = null;
    S.play.showing = { rid: r.id, qid: qid };
    const map = allRounds().map;
    const active = r.qids.filter((id) => r.results[id] || map[id]);
    if (active.every((id) => r.results[id])) {
      r.doneAt = Date.now();
      // The first finished go is the score of record; replays never replace it.
      if (!r.first) r.first = { score: active.reduce((t, id) => t + (r.results[id].pts || 0), 0), max: active.length * 100, symbols: active.map((id) => symbolOf(r.results[id])).join('') };
    }
    savePlay();
  }
  function resolveHit(r, q, idx, typed, auto) {
    if (r.results[q.id]) { S.play.cur = null; savePlay(); return; }
    const a = q.answers[idx];
    r.results[q.id] = Object.assign(resultBase(r, q, typed), { outcome: 'hit', text: a.text, aid: a.id, tier: a.tier, pts: TIERS[a.tier].pts, note: a.note || '', auto: !!auto });
    closeQuestion(r, q.id);
  }
  function resolveMiss(r, q, outcome, typed) {
    if (r.results[q.id]) { S.play.cur = null; savePlay(); return; }
    const res = Object.assign(resultBase(r, q, typed), { outcome: outcome, text: '', aid: null, tier: 0, pts: 0, claims: [] });
    if (typed && !res.misses.some((m) => norm(m) === norm(typed))) res.misses.push(typed);
    r.results[q.id] = res;
    closeQuestion(r, q.id);
  }
  /* The clock reached zero. Whatever is in the box is handed in: an answer on the list locks,
     a near miss is asked back once more (it never locks unseen), anything else is a miss.
     If the player was away (page hidden, asleep, closed or reloaded) they get one more go. */
  function expire(away) {
    const c = S.play.cur, r = c && roundById(c.rid), q = c && allRounds().map[c.qid];
    if (!r || !q) { S.play.cur = null; savePlay(); return; }
    const text = String(c.draft || '').trim();
    const m = text ? matchAnswer(q, text) : { kind: 'none' };
    if (m.kind === 'exact') { resolveHit(r, q, m.idx, text, true); return; }
    if (m.kind === 'near') { c.pending = { aid: q.answers[m.idx].id, text: text, away: !!away }; savePlay(); return; }
    if (away && !r.retried[q.id]) { c.away = true; savePlay(); return; }
    resolveMiss(r, q, 'timeout', text);
  }
  const carriedMisses = (c) => {
    const out = c.misses.slice(), d = String(c.draft || '').trim();
    if (d && !out.some((m) => norm(m) === norm(d))) out.push(d);
    return out;
  };

  const hudRow = (left, right) => h('div', { class: 'hud' }, h('span', null, left), h('span', { id: 'hud-right' }, right));
  const qLabel = (info, qid) => 'Question ' + (info.active.indexOf(qid) + 1) + '/' + info.active.length;
  // One slot per question: a heart in the colour of the tier it reached, a dash for a miss.
  const symEl = (x) => (x.tier ? heart() : h('i', { class: 'dash' }));
  function fillCell(cell, x) {
    cell.classList.add('done', 't' + (x.tier || 0)); cell.dataset.sym = symbolOf(x); cell.replaceChildren(symEl(x));
  }
  function strip(info, curId, freshId) {
    const r = info.r;
    return h('div', { class: 'strip', role: 'img', 'aria-label': info.answered + ' of ' + info.active.length + ' answered' },
      info.active.map((id) => {
        const x = r && r.results[id];
        const cell = h('span', { class: (id === curId ? 'cur' : '') + (id === freshId ? ' fresh' : ''), 'data-sym': '' });
        if (x && !(id === freshId && S.animate === id)) fillCell(cell, x); // the fresh one waits for its reveal to land
        return cell;
      }));
  }
  // A played round as a row of small hearts. A replayed round shows its first go, read back from its stored symbols.
  function tiersOfSymbols(str) {
    const out = []; let rest = String(str || '');
    while (rest) {
      const lv = LEVELS.find((l) => rest.startsWith(TIERS[l].sym));
      if (lv) { out.push(lv); rest = rest.slice(TIERS[lv].sym.length); }
      else if (rest.startsWith(MISS_SYM)) { out.push(0); rest = rest.slice(MISS_SYM.length); }
      else rest = rest.slice(1);
    }
    return out;
  }
  const miniStrip = (tiers, label) => h('span', { class: 'mini', role: 'img', 'aria-label': label },
    tiers.map((t) => h('i', { class: 't' + t }, t ? heart() : h('i', { class: 'dash' }))));
  // The meter beside the game: this round's score so far, out of its maximum. The notches
  // mark where the verdict at the end of the round changes.
  function gauge(info, score) {
    const max = info.max || 100, bands = info.active.length < 4 ? [] : VERDICTS.slice(0, -1);
    const fill = h('div', { class: 'g-fill' }), mark = h('div', { class: 'g-mark' }, heart());
    const notches = bands.map((v) => { const n = h('i', { class: 'g-band', 'data-name': v[1] }); n.style.bottom = (v[0] * 100) + '%'; return n; });
    const tube = h('div', { class: 'g-tube' }, fill, h('div', { class: 'g-ticks' }), notches, mark);
    tube.style.setProperty('--n', info.active.length);
    const el = h('div', { class: 'gauge', role: 'img' }, h('span', null, max), tube, h('span', null, '0'));
    el.set = (v) => {
      const p = Math.max(0, Math.min(1, v / max)) * 100;
      fill.style.height = p + '%'; mark.style.bottom = p + '%';
      notches.forEach((n, i) => n.classList.toggle('on', v / max >= bands[i][0]));
      el.setAttribute('aria-label', 'Round score ' + v + ' of ' + max);
    };
    el.set(score);
    return el;
  }
  // A handful of squares thrown outwards, for the answer nobody else would give.
  function burst() {
    const el = h('div', { class: 'burst', 'aria-hidden': 'true' }), cols = ['var(--pink)', 'var(--gold)', 'var(--ink)', 'var(--cyan)'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, d = 70 + (i % 4) * 22, p = h('i');
      p.style.setProperty('--x', Math.round(Math.cos(a) * d) + 'px'); p.style.setProperty('--y', Math.round(Math.sin(a) * d) + 'px');
      p.style.setProperty('--c', cols[i % 4]); p.style.animationDelay = ((i % 3) * 40) + 'ms';
      el.append(p);
    }
    return el;
  }
  // The title art: the two of us on a roof, the city behind, a heart that will not sit still.
  const heroBlock = () => h('div', { class: 'hero' }, h('h1', { class: 'hero-title' }, NAME), heart('bob'));

  function playView() {
    const P = S.play, wrap = h('div', { class: 'play' });
    const put = (card) => { wrap.append(card.gauge ? h('div', { class: 'stage' }, card, card.gauge) : card); return wrap; };
    if (S.canEdit) wrap.append(h('p', { class: 'note' },
      h('span', null, S.dirty ? 'Preview of your unsaved changes. This is your own test run.' : 'Preview. This is your own test run; your partner has their own.'),
      P.rounds.length ? h('button', { type: 'button', class: 'link', onclick: () => { teardownLive(); S.play = blankPlay(); savePlay(); render(true, true); } }, 'Clear my test run') : null));
    if (S.loadFailed) { wrap.append(failCard()); return wrap; }
    let R = allRounds();
    if (P.cur && (!R.map[P.cur.qid] || !roundById(P.cur.rid))) {
      // Another tab is on a question this tab has never loaded: this tab is the stale one.
      if (quiet) { wrap.append(staleCard()); return wrap; }
      P.cur = null; savePlay();
    }
    if (P.cur && P.cur.secs && P.cur.paused == null && !P.cur.away && !P.cur.pending && Date.now() >= P.cur.deadline) { expire(true); R = allRounds(); }
    const find = (rid) => R.list.find((x) => x.r && x.r.id === rid);
    if (P.showing) {
      const info = find(P.showing.rid);
      if (info && info.r.results[P.showing.qid]) return put(revealCard(info, P.showing.qid));
      P.showing = null;
    }
    if (P.cur) {
      const info = find(P.cur.rid), q = R.map[P.cur.qid];
      return put(P.cur.pending ? pendingCard(info, q) : P.cur.away ? awayCard(info, q) : P.cur.paused != null ? pausedCard(info, q) : askCard(info, q));
    }
    if (P.open) {
      const info = find(P.open);
      if (info && info.answered) return put(recapCard(info, R));
      P.open = null;
    }
    wrap.append(R.list.length ? homeCard(R) : emptyCard());
    if (R.list.length > 1 || R.list.some((x) => x.done)) wrap.append(roundList(R));
    return wrap;
  }

  function staleCard() {
    return h('section', { class: 'panel' }, hudRow('For two', 'Out of date'),
      h('div', { class: 'panel-body' },
        h('h1', { class: 'prompt' }, 'The questions have changed'),
        h('p', { class: 'lede' }, 'This tab has an older copy. Reload it to carry on here.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', id: 'again-btn', onclick: () => location.reload() }, 'Reload'))));
  }
  function failCard() {
    return h('section', { class: 'panel' }, hudRow('For two', 'Offline'),
      h('div', { class: 'panel-body' },
        h('h1', { class: 'prompt' }, 'Could not load the questions'),
        h('p', { class: 'lede' }, 'Check your connection and try again. Nothing you have played is lost.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Try again'))));
  }
  function emptyCard() {
    const body = h('div', { class: 'panel-body' },
      h('h1', { class: 'prompt' }, 'No questions yet'),
      S.canEdit
        ? h('p', { class: 'lede' }, 'A question shows up here once it has a prompt and at least one answer.')
        : h('p', { class: 'lede' }, 'The questions are still being written. Check back soon.'));
    if (S.canEdit) body.append(h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => setView('edit') }, 'Write the questions')));
    return h('section', { class: 'panel' }, hudRow('For two', 'Nothing yet'), body);
  }

  function homeCard(R) {
    const d = current(), list = R.list;
    const next = list.find((x) => !x.done), many = list.length > 1;
    const secs = next && next.r ? next.r.secs : (SECONDS.includes(+d.seconds) ? +d.seconds : 25);
    const body = h('div', { class: 'panel-body' });
    const intro = String(d.intro || '').trim();
    if (intro) body.append(h('p', { class: 'from-note' }, intro));
    body.append(h('p', { class: 'lede' }, 'I listed the answers I would accept and ranked them by how sure I was you would say each one. Your first answer on my list locks in. Surprise me and you score more.'));
    if (next) {
      const n = next.active.length;
      body.append(h('ul', { class: 'facts' },
        h('li', null, h('b', null, n), n === 1 ? 'question' : 'questions'),
        h('li', null, h('b', null, secs || TRIES), secs ? 'secs each' : 'tries each'),
        h('li', null, h('b', null, '100'), 'max each')));
      const label = (next.answered ? 'Carry on' : 'Start') + (many ? ' round ' + next.n : '');
      body.append(h('div', { class: 'row' }, h('button', { class: 'btn xl', type: 'button', id: 'start-btn', onclick: () => beginRound(next) }, icon('play'), label)));
    } else {
      body.append(h('p', { class: 'lede' }, 'You have played every round. More will show up here when they are written.'));
    }
    if (!HOSTED && S.pass && !S.canEdit) body.append(h('div', { class: 'row' },
      confirmBtn('Forget the passphrase on this browser', () => (ls.get(K_DRAFT) ? 'Tap again: unpublished edits here go too' : 'Tap again: your results so far stay on this browser'), 'link',
        () => { ls.del(K_PASSES); ls.del(K_DRAFT); ss.del(K_AUTHOR); location.reload(); })));
    const total = list.reduce((t, x) => t + x.active.length, 0);
    return h('section', { class: 'panel home' }, hudRow('For two', total + (total === 1 ? ' question' : ' questions')), heroBlock(), body);
  }
  function roundList(R) {
    return h('ul', { class: 'rounds', 'aria-label': 'Rounds' }, R.list.map((info) => {
      const n = info.active.length;
      let state, btn;
      if (info.done) {
        const first = info.r.attempt > 1 && info.r.first;
        const tiers = first ? tiersOfSymbols(first.symbols) : info.active.map((id) => (info.r.results[id] && info.r.results[id].tier) || 0);
        state = [h('b', null, first ? first.score + ' / ' + first.max : info.score + ' / ' + info.max),
          miniStrip(tiers, tiers.filter((t) => t).length + ' of ' + tiers.length + ' on the list'), first ? h('span', null, 'Replayed') : null];
        btn = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { S.play.open = info.r.id; savePlay(); render(true, true); window.scrollTo(0, 0); } }, 'Results');
      } else if (info.answered) {
        state = info.answered + ' of ' + n + ' answered, ' + info.score + ' so far';
        btn = h('button', { class: 'btn sm', type: 'button', onclick: () => beginRound(info) }, 'Carry on');
      } else {
        state = n + (n === 1 ? ' question' : ' questions') + ', out of ' + info.max;
        btn = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => beginRound(info) }, 'Start');
      }
      return h('li', null, h('span', { class: 'rname' }, 'Round ' + info.n), h('span', { class: 'rstate' }, state), btn);
    }));
  }

  function askCard(info, q) {
    const c = S.play.cur, r = info.r, secs = c.secs, idx = info.active.indexOf(q.id);
    const input = h('input', { id: 'guess', class: 'inp big', type: 'text', maxlength: 80, value: c.draft || '', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'send', 'aria-label': 'Your answer' });
    // On a phone the button shrinks to its arrow, so the field keeps the width.
    const btnLabel = h('span', { class: 'lbl' }, 'Lock in');
    const btn = h('button', { class: 'btn go', type: 'submit' }, btnLabel, icon('play'));
    const msg = h('p', { class: 'feedback', id: 'feedback', role: 'status' });
    const chips = h('ul', { class: 'misses', 'aria-label': 'Already tried' });
    const num = h('span', { class: 'num', 'aria-hidden': 'true' }), lab = h('span', { class: 'lab' });
    const line = h('div', { class: 'clock-line' });
    const onList = h('span', { class: 'count' }, q.answers.length + ' on my list');
    const triesEl = h('span', { class: 'hint', id: 'tries-left' }), pips = h('span', { class: 'pips', 'aria-hidden': 'true' });
    let timer;
    if (secs) timer = h('div', { class: 'timer lead', role: 'timer', 'aria-label': secs + ' second clock' }, h('div', { class: 'clock' }, num, lab, onList), h('div', { class: 'clock-track' }, line));
    else {
      timer = h('div', { class: 'timer' }, h('div', { class: 'clock' }, pips, triesEl, onList));
    }
    const L = live = { qid: q.id, done: false, suggest: null, input: input, lastS: null, started: false, zeroPending: false, queued: false };
    const paintChips = (fresh) => {
      chips.replaceChildren(...c.misses.slice(-6).map((m, k, all) => h('li', { class: fresh && k === all.length - 1 ? 'fresh' : '' }, m)));
      chips.scrollLeft = chips.scrollWidth;
    };
    // The reaction to a guess lands on the field itself, which is always in view above a phone keyboard.
    const nudge = (cls) => {
      const row = form.firstChild; row.classList.remove('no', 'ask'); void row.offsetWidth; row.classList.add(cls);
      msg.dataset.k = cls;
    };
    const paintTries = () => {
      if (secs) return;
      triesEl.textContent = c.left + (c.left === 1 ? ' try left' : ' tries left');
      pips.replaceChildren(...Array.from({ length: TRIES }, (_, k) => heart(k < c.left ? 'on' : '')));
    };
    const finishWith = (fn) => { if (L.done) return; teardownLive(); input.blur(); fn(); render(true, true); };
    const clearSuggest = () => { L.suggest = null; btnLabel.textContent = 'Lock in'; form.firstChild.classList.remove('ask'); };
    const clip = (t) => (t.length > 36 ? t.slice(0, 34).trimEnd() + '\u2026' : t); // keeps the line above the field to two lines
    function submit() {
      if (L.done) return;
      const now = Date.now();
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      // Pressed during the lead-in: hold it and hand it in the moment the clock starts.
      if (secs && now < c.liveAt) { L.queued = true; msg.dataset.k = 'ok'; msg.textContent = 'Got it. It goes in when the clock starts.'; return; }
      const m = matchAnswer(q, text), key = norm(text);
      if (m.kind === 'exact') { S.animate = q.id; finishWith(() => resolveHit(r, q, m.idx, text, false)); return; }
      if (m.kind === 'near') {
        const a = q.answers[m.idx];
        if (L.suggest && L.suggest.aid === a.id && L.suggest.forText === key) {
          if (now - L.suggest.shownAt < 500) return; // a double press must not confirm what was not read
          S.animate = q.id; finishWith(() => resolveHit(r, q, m.idx, text, false)); return;
        }
        L.suggest = { aid: a.id, forText: key, shownAt: now };
        msg.textContent = 'Did you mean \u201C' + clip(a.text) + '\u201D? Press again to lock it in.';
        btnLabel.textContent = 'Yes';
        sfx.ask(); nudge('ask'); input.focus(); return;
      }
      clearSuggest();
      if (m.kind === 'vague') { msg.textContent = 'More than one answer on my list fits that. Say a bit more.'; sfx.ask(); nudge('ask'); input.focus(); return; }
      input.value = ''; c.draft = '';
      // Saying the same wrong thing twice costs nothing more.
      if (c.misses.some((x) => norm(x) === key)) { msg.textContent = 'You already tried \u201C' + clip(text) + '\u201D.'; nudge('no'); savePlay(); input.focus(); return; }
      c.misses.push(text);
      msg.textContent = '\u201C' + clip(text) + '\u201D is not on my list.';
      sfx.reject(); nudge('no'); paintChips(true);
      if (!secs) {
        c.left -= 1;
        if (c.left <= 0) { savePlay(); finishWith(() => resolveMiss(r, q, 'miss', '')); return; }
        paintTries();
      }
      savePlay(); input.focus();
    }
    input.addEventListener('input', () => {
      c.draft = input.value; savePlay();
      form.firstChild.classList.remove('no');
      if (L.queued) { L.queued = false; msg.textContent = ''; }
      if (L.suggest && norm(input.value) !== L.suggest.forText) { clearSuggest(); msg.textContent = ''; }
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
    // Tapping the button must not take focus (and the keyboard) away from the field.
    btn.addEventListener('pointerdown', (e) => e.preventDefault());
    const form = h('form', { class: 'guess', onsubmit: (e) => { e.preventDefault(); submit(); } }, h('div', { class: 'guess-row' }, input, btn));

    function paint() {
      if (L.done || !secs) return;
      const now = Date.now();
      if (now < c.liveAt) {
        const s = Math.ceil((c.liveAt - now) / 1000);
        if (s !== L.lastS) { L.lastS = s; num.textContent = s; lab.textContent = 'Get ready'; }
        return;
      }
      const rem = Math.max(0, Math.min(secs * 1000, c.deadline - now));
      if (!L.started) {
        L.started = true; L.lastS = null;
        timer.classList.remove('lead'); lab.textContent = 'seconds';
        line.style.transition = 'none'; line.style.width = (rem / (secs * 1000) * 100) + '%';
        void line.offsetWidth;
        line.style.transition = 'width ' + rem + 'ms linear'; line.style.width = '0%';
        if (L.queued) { L.queued = false; msg.textContent = ''; submit(); if (L.done) return; }
      }
      const s = Math.ceil(rem / 1000);
      if (s !== L.lastS) {
        L.lastS = s; num.textContent = s;
        if (s <= 5 && s > 0) { timer.classList.add('hot'); if (!document.hidden) sfx.tick(); }
      }
      if (rem <= 0) {
        if (document.hidden) { L.zeroPending = true; return; } // settled when they come back
        // Zero is normally noticed within a tick. Noticing it late means the page was asleep, hidden or frozen.
        const away = L.zeroPending || now - c.deadline > 1500;
        // Woken late while visible: give another tab's queued writes a moment to arrive before settling.
        if (away && !L.zeroPending) { L.heldAt = L.heldAt || now; if (now - L.heldAt < 400) return; }
        c.draft = input.value;
        S.animate = q.id;
        finishWith(() => expire(away));
      }
    }
    if (secs) L.int = setInterval(paint, 100);
    L.paint = paint;

    const body = h('div', { class: 'panel-body' },
      strip(info, q.id),
      h('h1', { class: 'prompt' }, q.prompt),
      timer, msg, form, chips);
    if (!secs) body.append(h('div', { class: 'row' },
      confirmBtn('Give up on this one', 'Tap again to give up', 'link', () => finishWith(() => resolveMiss(r, q, 'gaveup', '')))));
    const card = h('section', { class: 'panel live' }, hudRow(qLabel(info, q.id), 'Score ' + info.score), body);
    card.gauge = gauge(info, info.score);
    L.card = card;
    paint(); paintChips(); paintTries();
    return card;
  }
  // Timers are throttled while a page is hidden, so the clock is settled on return.
  function onReturn() {
    if (document.hidden) return;
    if (S.view === 'play' && syncPlay()) return;
    if (live && !live.done && live.paint) live.paint();
  }
  document.addEventListener('visibilitychange', onReturn);
  window.addEventListener('pageshow', onReturn);
  window.addEventListener('focus', onReturn);

  function awayCard(info, q) {
    const r = info.r;
    const card = h('section', { class: 'panel' }, hudRow(qLabel(info, q.id), 'Score ' + info.score),
      h('div', { class: 'panel-body' },
        strip(info, q.id),
        h('h1', { class: 'prompt' }, 'Time ran out while you were away'),
        h('p', { class: 'lede' }, 'You get one more go at this question, with a fresh clock.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', id: 'again-btn', onclick: () => { r.retried[q.id] = 1; beginQuestion(r, q.id, carriedMisses(S.play.cur)); } }, 'One more go'),
          h('button', { class: 'link', type: 'button', onclick: () => { resolveMiss(r, q, 'timeout', String(S.play.cur.draft || '').trim()); render(true, true); } }, 'Take the zero'))));
    card.gauge = gauge(info, info.score);
    return card;
  }
  // Time ran out with a near miss in the box. It is asked back one last time rather than counted unseen.
  function pendingCard(info, q) {
    const r = info.r, c = S.play.cur, p = c.pending, idx = q.answers.findIndex((a) => a.id === p.aid);
    const no = () => {
      delete c.pending;
      if (p.away && !r.retried[q.id]) { c.away = true; savePlay(); } else { S.animate = q.id; resolveMiss(r, q, 'timeout', p.text); }
      render(true, true);
    };
    if (idx < 0) {
      // the answer it pointed at is gone
      if (quiet) return staleCard();
      delete c.pending;
      if (p.away && !r.retried[q.id]) { c.away = true; savePlay(); return awayCard(info, q); }
      resolveMiss(r, q, 'timeout', p.text); return revealCard(allRounds().list.find((x) => x.r === r), q.id);
    }
    const shownAt = Date.now(), tooSoon = () => Date.now() - shownAt < 800; // a key still in flight from typing must not answer it
    const card = h('section', { class: 'panel' }, hudRow(qLabel(info, q.id), "Time's up"),
      h('div', { class: 'panel-body' },
        strip(info, q.id),
        h('h1', { class: 'prompt small' }, q.prompt),
        h('p', { class: 'lede' }, 'Time ran out with \u201C' + p.text + '\u201D in the box.'),
        h('h2', { class: 'prompt' }, 'Did you mean \u201C' + q.answers[idx].text + '\u201D?'),
        h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', id: p.away ? 'again-btn' : 'yes-btn', onclick: () => { if (tooSoon()) return; S.animate = q.id; resolveHit(r, q, idx, p.text, false); render(true, true); } }, 'Yes, lock it in'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => { if (!tooSoon()) no(); } }, 'No'))));
    card.gauge = gauge(info, info.score);
    return card;
  }
  // The author saved while a question was open (hosted page reloads itself). Not the player's fault.
  function pausedCard(info, q) {
    const c = S.play.cur;
    const card = h('section', { class: 'panel' }, hudRow(qLabel(info, q.id), 'Score ' + info.score),
      h('div', { class: 'panel-body' },
        strip(info, q.id),
        h('h1', { class: 'prompt' }, 'The questions were just updated'),
        h('p', { class: 'lede' }, 'Your clock is paused. Carry on when you are ready.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', id: 'again-btn', onclick: () => {
            const now = Date.now();
            c.liveAt = now; c.deadline = now + Math.max(1000, c.paused | 0); delete c.paused;
            savePlay(); sfx.wake(); render(true, true);
          } }, 'Carry on'))));
    card.gauge = gauge(info, info.score);
    return card;
  }

  function nextStep(info) {
    const r = info.r;
    return () => {
      S.animate = null;
      const fresh = allRounds().list.find((x) => x.r === r);
      if (fresh && fresh.next) { beginQuestion(r, fresh.next); return; }
      S.play.showing = null; S.play.open = r.id; S.tally = r.id; savePlay(); render(true, true); window.scrollTo(0, 0);
    };
  }
  function revealCard(info, qid) {
    const r = info.r, x = r.results[qid], idx = info.active.indexOf(qid), hit = x.outcome === 'hit';
    const fresh = S.animate === qid, animate = fresh && !reducedMotion();
    const byClock = x.outcome === 'timeout' || x.auto; // the player may still be typing
    if (!animate) S.animate = null;
    const before = info.score - (x.pts || 0);
    // The ladder: six rungs, the best at the top. The answer climbs it as a tag and stops on its tier.
    const rungs = {};
    const ladder = hit ? h('div', { class: 'ladder', 'aria-hidden': 'true' }, LEVELS.map((lv) =>
      (rungs[lv] = h('div', { class: 'rung t' + lv + (!animate && lv <= x.tier ? ' lit' : '') + (!animate && lv === x.tier ? ' on' : '') },
        heart(), h('span', null, TIERS[lv].pts))))) : null;
    const tag = hit ? h('div', { class: 'tag t' + x.tier + (animate ? '' : ' landed'), hidden: animate }, x.text) : null;
    if (hit) { ladder.append(tag); ladder.style.setProperty('--row', animate ? 1 : x.tier); }
    const award = h('div', { class: 'award ' + (hit ? 't' + x.tier : 't0') },
      h('b', null, hit ? '+' + x.pts : '0'),
      h('span', null, hit ? TIERS[x.tier].name : x.outcome === 'timeout' ? "Time's up" : x.outcome === 'gaveup' ? 'Passed' : 'Not on the list'));
    const verdict = h('div', { class: 'verdict' });
    if (hit) {
      verdict.append(h('p', null, h('b', null, x.text)), h('p', { class: 'late' }, TIERS[x.tier].line));
      if (x.auto) verdict.append(h('p', { class: 'said' }, 'The clock ran out with \u201C' + x.typed + '\u201D in the box, so it counts.'));
      else if (norm(x.typed) !== norm(x.text)) verdict.append(h('p', { class: 'said' }, 'You typed \u201C' + x.typed + '\u201D. Counted as ' + x.text + '.'));
      if (x.again) verdict.append(h('p', { class: 'said' }, 'Second go at this one.'));
    } else {
      verdict.append(h('p', null, x.outcome === 'timeout' ? 'The clock ran out.' : x.outcome === 'gaveup' ? 'You passed on this one.' : 'Nothing you tried is on my list.'));
      verdict.append(h('p', { class: 'said' }, x.n + (x.n === 1 ? ' answer was' : ' answers were') + ' on the list.' + (current().reveal !== false ? ' They stay sealed until the round is over.' : '')));
    }
    const after = h('div', { class: 'after' });
    if (hit && x.note) after.append(h('p', { class: 'from-note' }, x.note));
    if (!hit && x.misses.length) {
      after.append(h('div', null,
        h('p', { class: 'hint claims-lab' }, 'Sure one of these really happened? Tap it and it goes in your results for me to see.'),
        h('div', { class: 'claims' }, x.misses.map((m) => {
          const b = h('button', { type: 'button', class: 'claim', 'aria-pressed': String((x.claims || []).includes(m)) }, m);
          b.addEventListener('click', () => {
            x.claims = x.claims || [];
            const k = x.claims.indexOf(m);
            if (k >= 0) x.claims.splice(k, 1); else x.claims.push(m);
            b.setAttribute('aria-pressed', String(k < 0)); savePlay();
          });
          return b;
        }))));
    }
    const last = !info.next;
    const next = h('button', { class: 'btn', type: 'button', id: 'next-btn', onclick: nextStep(info) }, last ? 'See your results' : 'Next question');
    after.append(h('div', { class: 'row' }, next));
    const wrap = h('div', { class: 'award-wrap' }, award, verdict);
    const card = h('section', { class: 'panel reveal' + (animate ? ' pre' : '') + (hit ? (x.tier === 6 ? ' best' : '') : ' miss') },
      hudRow(qLabel(info, qid), 'Score ' + (animate ? before : info.score)),
      h('div', { class: 'panel-body' },
        strip(info, null, qid),
        h('h1', { class: 'prompt small' }, x.prompt),
        ladder, wrap, after));
    const g = card.gauge = gauge(info, animate ? before : info.score);
    if (!animate) {
      if (fresh) {
        next.disabled = true;
        setTimeout(() => { if (card.isConnected) { if (hit) sfx.land(x.tier === 6); else sfx.miss(); } }, 0);
        setTimeout(() => {
          next.disabled = false;
          if (!card.isConnected) return;
          if (!byClock) next.focus({ preventScroll: true });
          next.scrollIntoView({ block: 'nearest' });
        }, byClock ? 1500 : 500);
      }
      return card;
    }

    // The climb: the tag goes up a rung at a time, lowest first, and the meter and the score rise
    // with it. It stops on its tier, and then the points land.
    next.disabled = true;
    const stepMs = 190;
    const steps = hit ? x.tier : 0;
    const right = card.querySelector('#hud-right');
    const landed = () => {
      if (!card.isConnected) return;
      card.classList.remove('pre'); award.classList.add('thunk');
      const cell = card.querySelector('.strip .fresh'); if (cell) fillCell(cell, x);
      right.textContent = 'Score ' + info.score; g.set(info.score);
      if (hit) { rungs[x.tier].classList.add('on'); tag.classList.add('landed'); sfx.land(x.tier === 6); if (x.tier === 6) wrap.append(burst()); }
      else { sfx.miss(); card.classList.add('shook'); }
      // After a clock-out Next stays out of reach of stray keys for a moment.
      setTimeout(() => {
        next.disabled = false; S.animate = null;
        if (!card.isConnected) return;
        if (!byClock) next.focus({ preventScroll: true });
        next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, byClock ? 1500 : 500);
    };
    for (let i = 0; i < steps; i++) setTimeout(() => {
      if (!card.isConnected) return;
      rungs[i + 1].classList.add('lit'); tag.hidden = false; ladder.style.setProperty('--row', i + 1); sfx.step(i);
      right.textContent = 'Score ' + (before + TIERS[i + 1].pts); g.set(before + TIERS[i + 1].pts);
    }, 250 + i * stepMs);
    setTimeout(landed, 250 + steps * stepMs + (hit ? 160 : 0));
    return card;
  }

  function resultsText(info) {
    const r = info.r, short = info.active.length < 4;
    const replay = r.attempt > 1 && r.first;
    const lines = [NAME + ' \u00B7 Round ' + info.n + ' \u00B7 ' + info.score + '/' + info.max + (short ? '' : ' \u00B7 ' + verdictFor(info.score, info.max)) +
      (replay ? ' \u00B7 replay (first go ' + r.first.score + '/' + r.first.max + ')' : ''),
      symbolsOf(info).join('')];
    info.active.forEach((id, i) => {
      const x = r.results[id]; if (!x) return;
      lines.push((i + 1) + '. ' + x.prompt + ': ' + (x.outcome === 'hit' ? x.text + ' (' + TIERS[x.tier].name + ', +' + x.pts + ')'
        : x.outcome === 'timeout' ? 'time ran out' : x.outcome === 'gaveup' ? 'passed' : 'not on the list') + (x.again ? ' [second go]' : ''));
      if (x.outcome === 'hit' && x.typed && norm(x.typed) !== norm(x.text)) lines.push('   Typed: ' + x.typed);
      if (x.misses && x.misses.length) lines.push('   Tried: ' + x.misses.join('; '));
      if (x.claims && x.claims.length) lines.push('   Says it happened: ' + x.claims.join('; '));
    });
    return lines.join('\n');
  }

  function recapCard(info, R) {
    const r = info.r, d = current(), short = info.active.length < 4, done = info.done;
    const replay = r.attempt > 1 && r.first;
    const body = h('div', { class: 'panel-body' });
    const copy = h('button', { class: 'btn', type: 'button', id: 'copy-btn', onclick: async () => {
      const text = resultsText(info);
      try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy results'; }, 1800); }
      catch (e) {
        if (!$('copybox')) copy.closest('.row').after(h('textarea', { id: 'copybox', class: 'inp copybox', readonly: true, 'aria-label': 'Results to copy', value: text }));
        $('copybox').focus(); $('copybox').select();
      }
    } }, 'Copy results');
    const share = navigator.share ? h('button', { class: 'btn ghost', type: 'button', id: 'share-btn', onclick: () => {
      try { Promise.resolve(navigator.share({ text: resultsText(info) })).catch(() => {}); } catch (e) {}
    } }, 'Send results') : null;
    const totalNum = h('span', null, String(info.score));
    const verdict = !short && done ? h('div', { id: 'verdict' }, h('p', { class: 'kicker' }, 'Where this one ends up'), h('h1', { class: 'prompt' }, verdictFor(info.score, info.max))) : null;
    const stripEl = strip(info, null);
    const g = gauge(info, info.score);
    body.append(h('p', { class: 'total', id: 'total' }, totalNum, h('small', null, ' / ' + info.max)));
    if (verdict) body.append(verdict);
    body.append(stripEl);
    if (replay) body.append(h('p', { class: 'hint' }, 'This is a replay. Your first go, the one that counts, scored ' + r.first.score + ' / ' + r.first.max + '.'));
    body.append(h('div', { class: 'row' }, copy, share));
    body.append(h('p', { class: 'hint' }, 'The results give me your score, your answers and everything you tried, so I can add what I missed.'));
    // Straight from the last question: the total is counted up one question at a time before the verdict lands.
    if (S.tally === r.id && done && !reducedMotion()) {
      const cells = Array.from(stripEl.children), pts = info.active.map((id) => r.results[id].pts || 0);
      let sum = 0;
      totalNum.textContent = '0'; g.set(0);
      if (verdict) verdict.style.visibility = 'hidden';
      cells.forEach((c) => { c.style.opacity = '.25'; });
      cells.forEach((c, i) => setTimeout(() => {
        if (!body.isConnected) return;
        sum += pts[i]; totalNum.textContent = String(sum); g.set(sum);
        c.style.opacity = ''; c.classList.add('fresh');
        if (pts[i]) sfx.step(Math.min(5, Math.round(pts[i] / 20))); else sfx.tick();
      }, 350 + i * 230));
      setTimeout(() => {
        if (!body.isConnected) return;
        totalNum.textContent = String(info.score); g.set(info.score);
        if (verdict) { verdict.style.visibility = ''; verdict.classList.add('land'); sfx.land(info.score / info.max >= VERDICTS[0][0]); }
      }, 350 + cells.length * 230 + 250);
    }
    S.tally = null;
    body.append(h('ol', { class: 'recap' }, info.active.map((id) => {
      const x = r.results[id];
      if (!x) return h('li', { class: 't0' }, h('span', { class: 'q' }, R.map[id] ? R.map[id].prompt : ''), h('span', { class: 'a none' }, 'Not played yet'), h('span', { class: 'pts' }, ''));
      const hit = x.outcome === 'hit';
      return h('li', { class: 't' + (hit ? x.tier : 0) }, h('span', { class: 'q' }, x.prompt),
        h('span', { class: 'a' + (hit ? '' : ' none') }, hit ? x.text : x.outcome === 'timeout' ? 'Time ran out' : x.outcome === 'gaveup' ? 'Passed' : 'Not on the list'),
        h('span', { class: 'pts' }, hit ? TIERS[x.tier].name + ' +' + x.pts : '0'),
        x.again ? h('span', { class: 'tried' }, 'Second go') : null,
        x.misses && x.misses.length ? h('span', { class: 'tried' }, 'Tried: ' + x.misses.join(', ')) : null,
        x.claims && x.claims.length ? h('span', { class: 'tried' }, 'You say it happened: ' + x.claims.join(', ')) : null);
    })));
    const upNext = R.list.find((x) => !x.done && x !== info);
    const home = () => { S.play.open = null; savePlay(); render(true, true); window.scrollTo(0, 0); };
    body.append(h('div', { class: 'row' },
      upNext ? h('button', { class: 'btn ghost', type: 'button', onclick: () => beginRound(upNext) }, (upNext.answered ? 'Carry on round ' : 'Start round ') + upNext.n) : null,
      h('button', { class: 'link', type: 'button', onclick: home }, R.list.length > 1 ? 'All rounds' : 'Back to the start')));

    if (done && d.reveal !== false) {
      const could = h('div', { class: 'could' }, h('h2', null, 'What you could have said'));
      info.active.forEach((id) => {
        const q = R.map[id], x = r.results[id]; if (!q) return;
        const dl = h('dl');
        LEVELS.forEach((lv) => {
          const seen = {}, rows = q.answers.filter((a) => a.tier === lv && !seen[norm(a.text)] && (seen[norm(a.text)] = 1));
          if (!rows.length) return;
          dl.append(h('dt', { class: 'tier-tag t' + lv }, TIERS[lv].pts + ' ' + TIERS[lv].name), h('dd', null, rows.map((a) => {
            const got = x && x.aid === a.id;
            if (lv === 6 && !got) {
              const b = h('button', { type: 'button', class: 'sealed' }, 'Tap to reveal');
              b.addEventListener('click', () => b.replaceWith(h('span', null, a.text)));
              return b;
            }
            return h('span', { class: got ? 'got' : '' }, a.text);
          })));
        });
        could.append(h('details', null, h('summary', null, q.prompt), dl));
      });
      if (could.children.length > 1) body.append(could);
    }
    // Only questions that still exist can be asked again; results for the rest stay as they are.
    const again = info.active.filter((id) => R.map[id]);
    if (done && again.length) body.append(h('div', { class: 'row' }, confirmBtn('Play this round again', 'Tap again to replay', 'link', () => {
      again.forEach((id) => { delete r.results[id]; });
      r.retried = {}; r.attempt = (r.attempt | 0) + 1; r.doneAt = null;
      S.play.open = null; savePlay();
      beginQuestion(r, again[0]);
    }), h('span', { class: 'hint' }, 'For fun: your first go stays the score that counts.')));
    const card = h('section', { class: 'panel' }, hudRow('Round ' + info.n + (replay ? ' \u00B7 replay' : ''), done ? 'Final score' : info.answered + ' of ' + info.active.length), body);
    card.gauge = g;
    return card;
  }

  /* ---------- editor ---------- */
  const newAnswer = (text, tier) => { const a = { id: uid(), text: text || '', alts: '', note: '' }; if (tier) a.tier = tier; return a; };
  function isDirty() {
    if (S.draft && ser(S.draft) !== ser(data)) return true;
    return !HOSTED && normPass(S.newPass) !== S.pass;
  }
  function touch() {
    // A question ranked by order never carries tiers, so a cleared-and-retyped list cannot wake up hand-set.
    if (S.draft) S.draft.questions.forEach((q) => { if (!handSet(q)) q.answers.forEach((a) => { delete a.tier; }); });
    S.dirty = isDirty();
    S.saveError = ''; S.saved = false;
    if (!S.dirty) { S.base = null; S.moved = false; }
    else if (S.base == null) S.base = ser(data);
    storeDraft();
    updateSaveBar();
    // The file on offer is out of date from this keystroke on: withdraw it until the new one is ready.
    if ($('pub-panel')) {
      pubSeq++; pubFile = null;
      const box = $('pub-box'); if (box) { box.hidden = true; box.value = ''; }
      const c = $('pub-copy'); if (c) { c.disabled = true; c.textContent = 'Preparing\u2026'; }
      clearTimeout(pubTimer); pubTimer = setTimeout(preparePub, 250);
    }
  }
  // base: what was published when these edits began. basePass: the lock in force then.
  function storeDraft() {
    if (!S.dirty) { ls.del(K_DRAFT); return; }
    ls.set(K_DRAFT, HOSTED ? { draft: S.draft, base: S.base } : { draft: S.draft, base: S.base, sent: S.sent, pass: S.newPass, basePass: S.pass });
  }
  function saveUi(extra) { ss.set(K_UI, Object.assign({ view: S.view, openQ: S.openQ }, extra || {})); }
  function confirmBtn(label, confirmLabel, cls, fn) {
    const b = h('button', { type: 'button', class: cls }, label);
    let armed = false, t;
    b.addEventListener('click', () => {
      if (armed) { clearTimeout(t); fn(); return; }
      armed = true; b.textContent = typeof confirmLabel === 'function' ? confirmLabel() : confirmLabel; b.classList.add('armed');
      t = setTimeout(() => { armed = false; b.textContent = label; b.classList.remove('armed'); }, 3000);
    });
    return b;
  }
  function qState(q) {
    const n = filled(q).length;
    if (!String(q.prompt || '').trim()) return { ok: false, label: 'Not in the game yet: needs a question' };
    if (!n) return { ok: false, label: 'Not in the game yet: needs an answer' };
    return { ok: true, label: n + (n === 1 ? ' answer' : ' answers') };
  }
  // Gentle, non-blocking advice. A hand-written list is short, so what is missing matters most.
  function qHints(q) {
    const f = filled(q), out = [];
    if (!f.length) return out;
    const t = tiersOf(q), hand = handSet(q);
    if (f.length < 5) out.push('Short list. Add the obvious answers too: anything true that is not listed scores nothing.');
    const tops = f.filter((a) => t[a.id] === 6).length;
    if (tops > 2) out.push(tops + ' answers are worth 100. The top tier works best as one hand-picked answer.');
    if (hand && f.length >= 3 && f.every((a) => t[a.id] === t[f[0].id])) out.push('Every answer is in the same tier, so every answer scores the same.');
    if (hand && !f.some((a) => t[a.id] <= 2)) out.push('Nothing in No-brainer or Called it yet, so their first guess may miss.');
    const seen = {}, dup = {};
    f.forEach((a) => formsOf(a).forEach((form) => { if (seen[form.n] && seen[form.n] !== a.id) dup[form.n] = 1; else seen[form.n] = a.id; }));
    if (hand && !tops) out.push('Nothing here is worth 100, so this question cannot reach full marks.');
    Object.keys(dup).slice(0, 2).forEach((form) => out.push('\u201C' + form + '\u201D is on two rows. The higher tier will count.'));
    return out;
  }

  function editView() {
    const d = D();
    const list = h('div', { class: 'qlist', id: 'qlist' }, d.questions.map(qcard));
    const notes = [];
    if (!HOSTED && loadBlocked()) notes.push(h('p', { class: 'note warn', role: 'alert' },
      h('span', null, (S.load === 'unreadable' ? 'The questions.json on the site is not valid JSON, so it could not be read. ' : 'The questions on the site could not be reached. ') +
        (S.stale ? 'Below is the last copy this browser loaded. ' : 'Below is a blank template, not your questions. ') + 'Publishing is off so nothing gets overwritten.'),
      h('button', { type: 'button', class: 'link', onclick: () => location.reload() }, 'Try again')));
    else if (!HOSTED && S.load === 'missing') notes.push(h('p', { class: 'note' }, 'There is no questions.json on the site yet. Publish to create it.'));
    else if (!HOSTED && S.load === 'local') notes.push(h('p', { class: 'note warn' }, 'This page was opened from a file, so it cannot read the questions.json beside it. Below is a blank template, not your questions. Open the site\u2019s address to edit them.'));
    if (S.moved && S.dirty) notes.push(h('p', { class: 'note warn', role: 'alert' },
      h('span', null, 'The published questions changed after you started these edits. Publishing now would replace them with what is below.'),
      confirmBtn('Use the published version', 'Tap again to drop your edits', 'link', discard),
      h('button', { type: 'button', class: 'link', onclick: () => { S.base = ser(data); S.moved = false; storeDraft(); render(true, true); } }, 'Keep my edits')));
    let partner = null;
    if (!HOSTED && /^https?:$/.test(location.protocol)) {
      const url = location.origin + location.pathname.replace(/index\.html?$/i, '');
      const b = h('button', { type: 'button', class: 'link', onclick: async () => {
        try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1800); } catch (e) { b.textContent = 'Copy it from the line above'; }
      } }, 'Copy');
      partner = h('p', { class: 'partner' }, h('span', { class: 'lab' }, 'Link for your partner'), h('code', null, url), b);
    }
    const view = h('div', { class: 'editor' },
      h('header', { class: 'ed-intro' },
        h('h1', null, 'Your questions'),
        h('p', null, 'For each question, list every true answer you can think of, with the one that would surprise you most at the top. Answers score by tier, from 100 down to 10. Anything you leave off the list scores nothing, so include the obvious ones.'),
        partner),
      notes, list, addBlock(d), settingsBlock(d), lockBlock(d), S.pubOpen ? publishPanel() : null, saveBar());
    refreshDividers(list);
    return view;
  }
  function rerenderList() {
    const list = $('qlist'); if (!list) return;
    list.replaceChildren(...D().questions.map(qcard));
    refreshDividers(list);
  }
  // Rounds are dealt seven at a time from the questions that are ready, in this order.
  function refreshDividers(list) {
    list = list || $('qlist'); if (!list) return;
    list.querySelectorAll('.rdiv').forEach((e) => e.remove());
    const chunks = chunk(playable(D()));
    chunks.forEach((c, i) => {
      const card = list.querySelector('#qc-' + CSS.escape(c[0].id)); if (!card) return;
      const n = c.length;
      card.before(h('div', { class: 'rdiv' }, h('b', null, 'Round ' + (i + 1)),
        h('span', null, n + (n === 1 ? ' question' : ' questions') + ', out of ' + n * 100 + (n < ROUND && i === chunks.length - 1 ? '. ' + (ROUND - n) + ' more make a full round' : ''))));
    });
  }
  function replaceCard(q) {
    const old = $('qc-' + q.id); if (!old) return;
    const tried = $('try-' + q.id), keep = tried ? tried.value : '';
    old.replaceWith(qcard(q, D().questions.indexOf(q)));
    if (keep && $('try-' + q.id)) { $('try-' + q.id).value = keep; updateTry(q); }
  }
  function refreshQ(q) {
    const card = $('qc-' + q.id); if (!card) return;
    const st = qState(q);
    card.querySelector('.qtitle').textContent = String(q.prompt || '').trim() || 'New question';
    const meta = card.querySelector('.qmeta');
    meta.textContent = st.label; meta.className = 'qmeta' + (st.ok ? '' : ' warn');
    updateRows(q); updateHints(q); updateTry(q); refreshDividers();
  }

  function qcard(q, i) {
    const open = S.openQ === q.id, st = qState(q);
    const card = h('section', { class: 'qcard' + (open ? ' open' : ''), id: 'qc-' + q.id });
    card.append(h('button', { type: 'button', class: 'qhead', 'aria-expanded': String(open), onclick: () => { S.openQ = open ? null : q.id; saveUi(); rerenderList(); } },
      h('span', { class: 'qnum' }, pad(i + 1)),
      h('span', { class: 'qtitle' }, String(q.prompt || '').trim() || 'New question'),
      h('span', { class: 'qmeta' + (st.ok ? '' : ' warn') }, st.label),
      icon('chev')));
    if (open) card.append(qbody(q, i));
    return card;
  }

  function qbody(q, i) {
    const qs = D().questions;
    if (!q.answers.length) for (let k = 0; k < 3; k++) q.answers.push(newAnswer());
    const pid = 'q-' + q.id + '-prompt', hand = handSet(q);
    const ol = h('ol', { class: 'alist', id: 'al-' + q.id }, q.answers.map((a) => arow(q, a)));
    const mode = h('p', { class: 'mode-line', id: 'mode-' + q.id });
    const body = h('div', { class: 'qbody' },
      h('label', { class: 'lab', for: pid }, 'Question'),
      h('input', { id: pid, class: 'inp big', type: 'text', maxlength: 140, autocomplete: 'off', placeholder: "Name a place we've eaten together", value: q.prompt,
        oninput: (e) => { q.prompt = e.target.value; refreshQ(q); touch(); } }),
      h('div', { class: 'ahead' }, h('span', { class: 'lab' }, 'Answers'), h('span', { class: 'hint' }, 'Enter adds a row. Paste a list to add several at once.')),
      mode,
      h('div', { class: 'cap top' }, 'Would surprise you most'),
      ol,
      h('div', { class: 'cap' }, 'The first thing they will say'),
      h('button', { type: 'button', class: 'btn ghost sm add-row', onclick: () => addAnswer(q, q.answers.length) }, icon('plus'), 'Add answer'),
      h('ul', { class: 'hints', id: 'hints-' + q.id }),
      h('details', { class: 'settings inner' },
        h('summary', null, 'What the six tiers mean'),
        h('ul', { class: 'legend' }, LEVELS.map((lv) => h('li', { class: 't' + lv }, h('b', null, TIERS[lv].pts), h('em', null, TIERS[lv].name), h('span', null, TIERS[lv].help))))),
      h('div', { class: 'tryit' },
        h('label', { class: 'lab', for: 'try-' + q.id }, 'Test an answer'),
        h('input', { id: 'try-' + q.id, class: 'inp', type: 'text', maxlength: 80, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Type what your partner might say', oninput: () => updateTry(q) }),
        h('output', { id: 'tryout-' + q.id, for: 'try-' + q.id })),
      h('div', { class: 'qfoot' },
        h('button', { type: 'button', class: 'link', disabled: i === 0, onclick: () => moveQuestion(q, -1) }, 'Move question up'),
        h('button', { type: 'button', class: 'link', disabled: i === qs.length - 1, onclick: () => moveQuestion(q, 1) }, 'Move question down'),
        confirmBtn('Delete question', 'Tap again to delete', 'link danger', () => {
          qs.splice(qs.indexOf(q), 1); S.openQ = null; saveUi(); render(true, true); touch();
        })));
    paintMode(q, mode, hand);
    updateRows(q, ol); updateHints(q, body.querySelector('.hints')); updateTry(q, body);
    return body;
  }
  function paintMode(q, el, hand) {
    el = el || $('mode-' + q.id); if (!el) return;
    if (hand == null) hand = handSet(q);
    if (hand) el.replaceChildren(h('span', null, 'Tiers are set by hand for this question.'),
      h('button', { type: 'button', class: 'link', onclick: () => { q.answers.forEach((a) => { delete a.tier; }); replaceCard(q); touch(); } }, 'Rank by order again'));
    else el.replaceChildren(h('span', null, 'Tiers follow the order: top of the list scores most. Change any tier to set them yourself.'));
  }

  function arow(q, a) {
    const tid = 'a-' + a.id + '-text';
    const li = h('li', { class: 'arow', 'data-a': a.id });
    const idx = () => q.answers.indexOf(a);
    const sel = h('select', { class: 'tier-sel', id: 'a-' + a.id + '-tier', 'aria-label': 'Tier', onchange: (e) => setTier(q, a, +e.target.value) },
      h('option', { value: '' }, '\u2014'),
      LEVELS.map((lv) => h('option', { value: lv }, TIERS[lv].pts + ' \u00B7 ' + TIERS[lv].name)));
    const extra = h('div', { class: 'extra' });
    const paintExtra = () => {
      const open = S.openRows[a.id] || a.alts || a.note;
      if (!open) {
        extra.replaceChildren(h('button', { type: 'button', class: 'link', onclick: () => { S.openRows[a.id] = 1; paintExtra(); $('a-' + a.id + '-alts').focus(); } }, '+ other names, a note'));
        return;
      }
      extra.replaceChildren(
        h('input', { id: 'a-' + a.id + '-alts', class: 'inp', type: 'text', maxlength: 160, autocomplete: 'off',
          placeholder: 'How else might they say it? Nickname, street, what you ate', 'aria-label': 'Other ways to say it, separated by commas', value: a.alts,
          oninput: (e) => { a.alts = e.target.value; updateHints(q); updateTry(q); touch(); } }),
        h('input', { id: 'a-' + a.id + '-note', class: 'inp', type: 'text', maxlength: 140, autocomplete: 'off',
          placeholder: 'A line they see when they get it', 'aria-label': 'Note shown when they get this answer', value: a.note,
          oninput: (e) => { a.note = e.target.value; touch(); } }));
    };
    paintExtra();
    li.append(
      h('button', { type: 'button', class: 'grip', 'aria-label': 'Drag to reorder', title: 'Drag to reorder', onpointerdown: (e) => startDrag(e, q, li) }, icon('grip')),
      h('input', { id: tid, class: 'inp atext', type: 'text', maxlength: 80, autocomplete: 'off', 'aria-label': 'Answer', value: a.text,
        oninput: (e) => {
          // In a hand-set list a blank row that gains text needs a tier of its own.
          const others = q.answers.filter((x) => x !== a && x.text.trim());
          const wasHand = others.length > 0 && others.every((x) => validTier(x.tier));
          a.text = e.target.value;
          if (wasHand && a.text.trim() && !validTier(a.tier)) a.tier = newRowTier(q, idx());
          refreshQ(q); touch();
        },
        onkeydown: (e) => {
          if (e.isComposing || e.keyCode === 229) return; // mid-composition keys belong to the input method
          if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) addAnswer(q, idx() + 1); }
          else if (e.key === 'Backspace' && !e.repeat && !a.text && !a.alts && !a.note && q.answers.length > 1) {
            e.preventDefault(); const k = idx(); q.answers.splice(k, 1); replaceCard(q); touch();
            focusEnd('a-' + q.answers[Math.max(0, k - 1)].id + '-text');
          } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            e.preventDefault(); moveAnswer(q, idx(), e.key === 'ArrowUp' ? -1 : 1, tid);
          }
        },
        onpaste: (e) => {
          const text = (e.clipboardData || window.clipboardData).getData('text') || '';
          if (!/[\r\n]/.test(text)) return;
          // list markers go, but "12.06.2019" and "-5 degrees" are answers, not markers
          const lines = text.split(/\r\n|\r|\n/).map((l) => l.replace(/^\s*(?:\u2022\s*|[-*]\s+|\d+[.)]\s+)/, '').trim()).filter(Boolean);
          if (lines.length < 2) return; // one line with a stray newline: the browser's own paste does the right thing
          e.preventDefault();
          const box = e.target;
          const hand = handSet(q), own = hand && a.text.trim() ? newRowTier(q, idx() + 1) : null; // the tier of the row the list lands on
          if (box.selectionStart === 0 && box.selectionEnd === box.value.length) a.text = ''; // pasting over the whole row replaces it
          const tier = hand ? (own || newRowTier(q, idx())) : null;
          let k = idx();
          if (!a.text.trim()) { a.text = lines.shift().slice(0, 80); if (tier && !validTier(a.tier)) a.tier = tier; }
          let lastId = a.id;
          lines.forEach((l) => { const na = newAnswer(l.slice(0, 80), tier); q.answers.splice(++k, 0, na); lastId = na.id; });
          replaceCard(q); touch(); focusEnd('a-' + lastId + '-text');
        } }),
      sel,
      h('div', { class: 'abtns' },
        h('button', { type: 'button', class: 'icon-btn mv up', 'aria-label': 'Move up', title: 'Move up', onclick: () => moveAnswer(q, idx(), -1) }, icon('up')),
        h('button', { type: 'button', class: 'icon-btn mv down', 'aria-label': 'Move down', title: 'Move down', onclick: () => moveAnswer(q, idx(), 1) }, icon('down')),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remove answer', title: 'Remove answer', onclick: () => {
          q.answers.splice(idx(), 1); replaceCard(q); touch();
        } }, icon('x'))),
      extra);
    return li;
  }
  // The tier a new or moved row should take in a hand-set list: its neighbour's.
  function neighbourTier(q, k) {
    for (let i = k - 1; i >= 0; i--) if (q.answers[i].text.trim() && validTier(q.answers[i].tier)) return q.answers[i].tier;
    for (let i = k + 1; i < q.answers.length; i++) if (q.answers[i].text.trim() && validTier(q.answers[i].tier)) return q.answers[i].tier;
    return 1;
  }
  // A new row joins its neighbour's tier, but never crowds the top one.
  function newRowTier(q, k) {
    const t = neighbourTier(q, k);
    return t === 6 && q.answers.some((x) => x.text.trim() && x.tier === 6) ? 5 : t;
  }
  const sortByTier = (q) => { q.answers = q.answers.map((a, i) => [a, i]).sort((x, y) => ((y[0].tier || 0) - (x[0].tier || 0)) || (x[1] - y[1])).map((x) => x[0]); };
  // Picking a tier by hand writes the current order-based tiers onto every row first.
  function setTier(q, a, lv) {
    if (!validTier(lv)) { updateRows(q); return; }
    if (!handSet(q)) {
      const t = tiersOf(q);
      q.answers.forEach((x, i) => { x.tier = t[x.id] || neighbourTier(q, i); });
    }
    a.tier = lv;
    // blank rows ride along with the row above them
    q.answers.forEach((x, i) => { if (!x.text.trim()) x.tier = i ? q.answers[i - 1].tier : (x.tier || lv); });
    sortByTier(q);
    replaceCard(q); touch();
    const s = $('a-' + a.id + '-tier'); if (s) s.focus();
  }
  function updateRows(q, ol) {
    ol = ol || $('al-' + q.id); if (!ol) return;
    const hand = handSet(q), t = tiersOf(q), rows = Array.from(ol.children);
    rows.forEach((row, k) => {
      const a = q.answers.find((x) => x.id === row.dataset.a); if (!a) return;
      const isFilled = !!a.text.trim(), sel = row.querySelector('.tier-sel');
      sel.value = isFilled ? String(t[a.id]) : '';
      sel.disabled = !isFilled;
      sel.classList.toggle('auto', !hand);
      LEVELS.forEach((lv) => sel.classList.toggle('t' + lv, isFilled && t[a.id] === lv));
      row.querySelector('.atext').placeholder = k === 0 ? 'The one that would surprise you most' : k === rows.length - 1 ? 'The most obvious answer' : 'Next most surprising';
      row.querySelector('.up').disabled = hand ? !isFilled || a.tier >= 6 : k === 0;
      row.querySelector('.down').disabled = hand ? !isFilled || a.tier <= 1 : k === rows.length - 1;
      row.querySelector('.up').title = hand ? 'Up a tier' : 'Move up';
      row.querySelector('.down').title = hand ? 'Down a tier' : 'Move down';
    });
    paintMode(q);
  }
  function updateHints(q, el) {
    el = el || $('hints-' + q.id); if (!el) return;
    el.replaceChildren(...qHints(q).map((t) => h('li', null, t)));
  }
  function updateTry(q, root) {
    const inp = root ? root.querySelector('#try-' + CSS.escape(q.id)) : $('try-' + q.id);
    const out = root ? root.querySelector('#tryout-' + CSS.escape(q.id)) : $('tryout-' + q.id);
    if (!inp || !out) return;
    const v = inp.value.trim(), pq = playableQ(q);
    if (!v) { out.textContent = 'See how a guess would score before your partner tries it.'; return; }
    if (!pq) { out.textContent = 'Add a question and at least one answer first.'; return; }
    const m = matchAnswer(pq, v), a = m.idx != null && pq.answers[m.idx];
    out.textContent = m.kind === 'exact' ? 'Locks in ' + a.text + ': ' + TIERS[a.tier].name + ', +' + TIERS[a.tier].pts + '.'
      : m.kind === 'near' ? 'Asks \u201CDid you mean ' + a.text + '?\u201D (' + TIERS[a.tier].name + ', +' + TIERS[a.tier].pts + ' if they say yes).'
      : m.kind === 'vague' ? 'Fits more than one answer, so they are asked to say more.'
      : +D().seconds === 0 ? 'Not on the list. It would cost one of their ' + TRIES + ' tries.'
      : 'Not on the list. It would cost them time and score nothing.';
  }
  function focusEnd(id) {
    const el = $(id); if (!el) return;
    el.focus();
    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
  }
  function addAnswer(q, at) {
    const a = newAnswer('', handSet(q) ? newRowTier(q, at) : null);
    q.answers.splice(at, 0, a);
    replaceCard(q); touch(); focusEnd('a-' + a.id + '-text');
  }
  // By order: swap places. By hand: step one tier up or down.
  function moveAnswer(q, k, dir, focusId) {
    const a = q.answers[k]; if (!a) return;
    if (handSet(q)) {
      if (!a.text.trim()) return;
      const to = a.tier - dir; if (to < 1 || to > 6) return;
      a.tier = to; sortByTier(q);
    } else {
      const to = k + dir; if (to < 0 || to >= q.answers.length) return;
      q.answers.splice(k, 1); q.answers.splice(to, 0, a);
    }
    replaceCard(q); touch();
    if (focusId) { focusEnd(focusId); return; }
    const row = document.querySelector('[data-a="' + a.id + '"]');
    const b = row && row.querySelector(dir < 0 ? '.up' : '.down');
    if (b) (b.disabled ? row.querySelector(dir < 0 ? '.down' : '.up') : b).focus();
  }
  function moveQuestion(q, dir) {
    const qs = D().questions, k = qs.indexOf(q), to = k + dir;
    if (to < 0 || to >= qs.length) return;
    qs.splice(k, 1); qs.splice(to, 0, q);
    rerenderList(); touch();
  }
  function startDrag(e, q, li) {
    if (e.button != null && e.button > 0) return;
    e.preventDefault();
    const list = li.parentNode;
    const orderNow = () => Array.from(list.children).map((r) => r.dataset.a);
    const before = orderNow().join();
    li.classList.add('dragging');
    const move = (ev) => {
      let target = null;
      for (const r of list.children) {
        if (r === li) continue;
        const b = r.getBoundingClientRect();
        if (ev.clientY < b.top + b.height / 2) { target = r; break; }
      }
      if (target) { if (li.nextElementSibling !== target) list.insertBefore(li, target); }
      else if (list.lastElementChild !== li) list.appendChild(li);
    };
    const end = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      li.classList.remove('dragging');
      const hand = handSet(q), order = orderNow();
      if (order.join() === before) return;
      q.answers.sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
      if (hand) {
        // a dragged row takes the tier of the rows it lands among
        const a = q.answers.find((x) => x.id === li.dataset.a), k = q.answers.indexOf(a);
        if (a && a.text.trim() && q.answers.some((x) => x !== a && x.text.trim() && validTier(x.tier))) { delete a.tier; a.tier = neighbourTier(q, k); }
        sortByTier(q); replaceCard(q);
      } else { updateRows(q); updateHints(q); updateTry(q); }
      touch();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  }

  function addQuestion(prompt) {
    const q = { id: uid(), prompt: prompt || '', answers: [] };
    D().questions.push(q); S.openQ = q.id; saveUi();
    render(true, true); touch();
    const card = $('qc-' + q.id);
    if (card && card.scrollIntoView) card.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
    focusEnd(prompt ? 'a-' + q.answers[0].id + '-text' : 'q-' + q.id + '-prompt');
  }
  function addBlock(d) {
    const used = d.questions.map((q) => norm(q.prompt));
    const free = SUGGESTIONS.filter((s) => !used.includes(norm(s)));
    return h('div', { class: 'addq' },
      h('button', { type: 'button', class: 'btn', id: 'add-question', onclick: () => addQuestion('') }, icon('plus'), 'Add a question'),
      free.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Question ideas' },
        free.map((s) => h('button', { type: 'button', class: 'chip', onclick: () => addQuestion(s) }, s))) : null);
  }

  function settingsBlock(d) {
    const det = h('details', { class: 'settings', ontoggle: (e) => { S.setOpen = e.target.open; } },
      h('summary', null, 'Game settings'),
      h('div', { class: 'set-grid' },
        h('div', null,
          h('label', { class: 'lab', for: 'set-intro' }, 'Note on the start screen'),
          h('textarea', { id: 'set-intro', class: 'inp', maxlength: 280, placeholder: 'Optional. A line your partner reads before starting.', value: d.intro || '',
            oninput: (e) => { d.intro = e.target.value; touch(); } })),
        h('div', null,
          h('label', { class: 'lab', for: 'set-seconds' }, 'Clock for each question'),
          (() => {
            const sel = h('select', { id: 'set-seconds', class: 'inp', onchange: (e) => { d.seconds = +e.target.value; touch(); } },
              SECONDS.map((n) => h('option', { value: n }, n ? n + ' seconds' : 'No clock, ' + TRIES + ' tries')));
            sel.value = String(SECONDS.includes(+d.seconds) ? +d.seconds : 25); return sel;
          })(),
          h('p', { class: 'hint under' }, 'With a clock they can guess as often as they like until it runs out. A round they have already started keeps the clock it started with.')),
        h('label', { class: 'check', for: 'set-reveal' },
          h('input', { id: 'set-reveal', type: 'checkbox', checked: d.reveal !== false, onchange: (e) => { d.reveal = e.target.checked; touch(); } }),
          h('span', null, 'Show every answer once a round is finished', h('br'), h('span', { class: 'hint' }, 'Turn this off to keep the answers they missed secret.')))));
    if (S.setOpen) det.open = true;
    return det;
  }

  function lockBlock(d) {
    if (HOSTED) return null;
    const box = h('section', { class: 'lockbox', 'aria-labelledby': 'lock-title' },
      h('h2', { id: 'lock-title' }, 'Passphrase lock'),
      h('p', { class: 'hint' }, 'With a passphrase, the questions file on the site is encrypted and the game asks for the passphrase before it starts. Capitals and extra spaces are ignored.'),
      h('div', null,
        h('label', { class: 'lab', for: 'set-pass' }, 'Passphrase'),
        h('input', { id: 'set-pass', class: 'inp', type: 'text', maxlength: 100, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
          placeholder: 'Leave empty for no lock', value: S.newPass,
          oninput: (e) => { S.newPass = e.target.value; updateLockState(); touch(); } })),
      h('div', null,
        h('label', { class: 'lab', for: 'set-hint' }, 'Hint on the lock screen'),
        h('input', { id: 'set-hint', class: 'inp', type: 'text', maxlength: 120, autocomplete: 'off',
          placeholder: 'Optional. Anyone can read the hint.', value: d.hint || '',
          oninput: (e) => { d.hint = e.target.value; touch(); } })),
      h('p', { class: 'state', id: 'lock-state', role: 'status' }));
    updateLockState(box.querySelector('#lock-state'));
    return box;
  }
  function updateLockState(el) {
    el = el || $('lock-state'); if (!el) return;
    const p = normPass(S.newPass);
    el.textContent = !p ? 'No lock: anyone with the address can read every question and answer.'
      : !canCrypt() ? 'This browser cannot encrypt here. Open the site over https to publish with a lock.'
      : p.length < 10 || /^[\d\s]+$/.test(p) || (!/\s/.test(p) && p.length < 16) ? 'Locked, but easy to guess. The file is public, so anyone can try passphrases against it for as long as they like. Use several unrelated words.'
      : 'Locked. The file is public, so use several unrelated words, not a name or a date. Tell your partner the passphrase yourself. It is remembered in this browser and never stored on the site.';
  }

  function saveBar() {
    return h('div', { class: 'savebar' },
      h('span', { class: 'status', id: 'save-status', role: 'status' }),
      confirmBtn('Discard changes', 'Tap again to discard', 'link', discard),
      h('button', { type: 'button', class: 'btn sm', id: 'save-btn', onclick: save }, HOSTED ? 'Save' : 'Publish changes'));
  }
  async function discard() {
    // Go back to what the site holds now (this tab may have published since it loaded), and withdraw
    // the file on offer: the next one has to come through Publish, which looks at the site again.
    if (!HOSTED && !loadBlocked()) await recheck(true);
    S.draft = clone(data); S.newPass = S.pass; S.dirty = false; S.saveError = ''; S.base = null; S.moved = false; S.sent = []; S.pubOpen = false;
    ls.del(K_DRAFT); render(true, true);
  }
  function repoInfo() {
    const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
    if (!m) return null;
    const seg = location.pathname.split('/').filter(Boolean)[0];
    return { owner: m[1], repo: seg && !/\.html?$/i.test(seg) ? seg : m[1] + '.github.io' };
  }
  let pubTimer = 0, pubSeq = 0, pubFile = null;
  async function preparePub() {
    const seq = ++pubSeq, copy = $('pub-copy'), note = $('pub-note');
    if (!copy) return;
    pubFile = null; copy.disabled = true; copy.textContent = 'Preparing\u2026';
    const obj = clean(S.draft || data), p = normPass(S.newPass);
    let text = null, err = '';
    try { text = JSON.stringify(p ? await lockData(obj, p) : obj, null, 2) + '\n'; }
    catch (e) { err = 'This browser cannot encrypt here. Open the site over https, or clear the passphrase.'; }
    if (seq !== pubSeq || !$('pub-copy')) return;
    pubFile = text; copy.textContent = 'Copy questions file'; copy.disabled = !text;
    note.textContent = err || (p ? 'The file is encrypted with your passphrase.' : 'The file is not locked: anyone can read it.');
  }
  function publishPanel() {
    const info = repoInfo();
    const box = h('textarea', { id: 'pub-box', class: 'inp copybox', readonly: true, hidden: true, rows: 8, 'aria-label': 'Questions file' });
    const copy = h('button', { type: 'button', class: 'btn sm', id: 'pub-copy', disabled: true, onclick: async () => {
      if (!pubFile) return;
      rememberPass(normPass(S.newPass));
      // Remember what was handed over, so finding exactly this on the site later is not "someone else changed it".
      S.sent = S.sent.concat(hashId('s', ser(S.draft || data))).slice(-6); storeDraft();
      try { await navigator.clipboard.writeText(pubFile); copy.textContent = 'Copied'; setTimeout(() => { if (pubFile) copy.textContent = 'Copy questions file'; }, 1800); }
      catch (e) { box.value = pubFile; box.hidden = false; box.focus(); box.select(); }
    } }, 'Preparing\u2026');
    const panel = h('section', { class: 'pub', id: 'pub-panel', 'aria-labelledby': 'pub-title' },
      h('h2', { id: 'pub-title' }, 'Put your changes on the site'),
      h('ol', null,
        h('li', null, copy, ' ', h('span', { class: 'hint', id: 'pub-note', role: 'status' }), box),
        info
          ? h('li', null, h('a', { href: 'https://github.com/' + info.owner + '/' + info.repo + '/edit/main/questions.json', target: '_blank', rel: 'noopener' }, 'Open questions.json on GitHub'),
              '. Select everything in the file, paste over it, and press Commit changes.')
          : h('li', null, 'Replace the contents of questions.json in the repository with what you copied, and commit.'),
        h('li', null, 'The site updates about a minute later. Reload this page to check.')),
      h('button', { type: 'button', class: 'link', onclick: () => { S.pubOpen = false; const p = $('pub-panel'); if (p) p.remove(); } }, 'Close'));
    setTimeout(preparePub, 0);
    return panel;
  }
  function updateSaveBar() {
    const st = $('save-status'); if (!st) return;
    const blocked = !HOSTED && loadBlocked();
    st.textContent = S.saving ? 'Saving\u2026' : S.saveError ? S.saveError
      : blocked ? 'Publishing is off until the questions load'
      : S.dirty ? (HOSTED ? 'Unsaved changes' : 'Changes not on the site yet')
      : S.saved ? 'Saved' : HOSTED ? 'No unsaved changes' : S.load === 'missing' ? 'Nothing on the site yet' : S.load === 'local' ? 'Opened from a file' : 'The site is up to date';
    $('save-btn').disabled = !S.dirty || S.saving || blocked;
    st.parentNode.querySelector('.link').hidden = !S.dirty || S.saving;
  }

  /* ---------- saving: the page republishes itself with the new questions ---------- */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function buildDocument(d) {
    const search = document.querySelector('meta[name="claude:search"]'), ico = $('app-icon');
    const json = JSON.stringify(d).replace(/</g, '\\u003c');
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(document.title || NAME) + '</title>\n<meta name="robots" content="noindex">\n' +
      (search ? '<meta name="claude:search" content="' + esc(search.getAttribute('content')) + '">\n' : '') +
      '<meta name="theme-color" content="#0f0a1c">\n' +
      (ico ? '<link id="app-icon" rel="icon" href="' + esc(ico.getAttribute('href')) + '">\n' : '') +
      '<style id="app-css">' + $('app-css').textContent + '</style>\n</head>\n<body>\n<div id="app"></div>\n' +
      '<scr' + 'ipt type="application/json" id="game-data">' + json + '</scr' + 'ipt>\n' +
      '<scr' + 'ipt id="app-js">' + $('app-js').textContent + '</scr' + 'ipt>\n</body>\n</html>\n';
  }
  const use = (name) => (window.claude && window.claude.use ? Promise.resolve(window.claude.use(name)).catch(() => null) : Promise.resolve(null));
  const artifactP = use('artifact');

  async function recheck(fresh) {
    if (location.protocol === 'file:') return;
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 5000);
      const res = await fetch('questions.json', { cache: 'no-store', signal: ctl.signal });
      const text = res.ok ? await res.text() : '';
      clearTimeout(timer);
      if (!res.ok) return;
      let raw = JSON.parse(text), pass = S.pass;
      if (raw && raw.locked && raw.data) {
        // fresh (a discard): the lock may be one this tab handed over since it loaded
        let obj = null;
        for (const p of (fresh ? [S.pass].concat(knownPasses()) : [S.pass])) { try { obj = await unlockData(raw, p); pass = p; break; } catch (e) {} }
        if (!obj) return;
        raw = obj;
      } else if (fresh) pass = '';
      if (S.load === 'missing') S.load = 'ok';
      const now = adopt(raw), t = ser(now);
      if (t === ser(data) && pass === S.pass) return;
      data = now; S.pass = pass;
      if (S.sent.includes(hashId('s', t))) S.base = t; else S.moved = true;
      S.dirty = isDirty(); storeDraft(); render(true, true);
    } catch (e) {}
  }
  async function save() {
    if (!S.dirty || S.saving) return;
    if (!HOSTED && loadBlocked()) return;
    if (!HOSTED) {
      // This tab may have been open a while: look at the site once more before offering a file to paste over it.
      await recheck();
      if (S.moved) { window.scrollTo(0, 0); return; }
      if (!S.dirty) return;
      S.pubOpen = true;
      if (!$('pub-panel')) $('save-btn').parentNode.before(publishPanel());
      $('pub-panel').scrollIntoView({ block: 'center' });
      $('pub-title').setAttribute('tabindex', '-1'); $('pub-title').focus();
      return;
    }
    S.saving = true; S.saveError = ''; updateSaveBar();
    const fail = (msg) => { S.saving = false; S.saveError = msg; storeDraft(); updateSaveBar(); };
    const art = await artifactP;
    if (!art) { fail('Saving is not available in this view. Your changes are kept in this browser.'); return; }
    const next = clean(S.draft); next.rev = (data.rev | 0) + 1;
    ls.set(K_DRAFT, { draft: S.draft, base: S.base, pending: next.rev });
    saveUi({ y: window.scrollY });
    try {
      await art.publish(buildDocument(next));
      // The editor on screen keeps working on S.draft, so it must stay the same object:
      // anything typed while the save was in flight is simply the next unsaved change.
      data = adopt(next); S.saving = false; S.moved = false;
      S.dirty = isDirty(); S.saved = !S.dirty; S.base = S.dirty ? ser(data) : null;
      storeDraft(); updateSaveBar();
    } catch (err) {
      const code = err && err.code;
      if (code === 'conflict') {
        // A newer version was saved elsewhere and the page is about to reload onto it. Keep the
        // draft as plain unsaved changes, and do not leave the bar stuck if no reload comes.
        ls.set(K_DRAFT, { draft: S.draft, base: S.base });
        setTimeout(() => { if (S.saving) fail('A newer version was saved elsewhere. Reload to see it; your changes are kept in this browser.'); }, 4000);
        return;
      }
      fail(code === 'too_large' ? 'That is too much text to save. Shorten some answers and try again.'
        : code === 'rate_limited' ? 'Saved too many times in a row. Wait a minute and try again.'
        : /^(not_writer|not_granted|not_declared|consent_required|capability_disabled|capability_removed)$/.test(code || '') ? 'You cannot save changes to this page from this view. Your changes are kept in this browser.'
        : 'Could not save. Check your connection and try again.');
    }
  }

  /* ---------- shell ---------- */
  function setView(v) {
    if (v === 'edit' && !S.canEdit) v = 'play';
    S.view = v; S.auto = false; saveUi();
    const name = v === 'edit' ? 'questions' : 'play';
    if (location.hash.slice(1) !== name) { try { location.hash = name; } catch (e) {} }
    render(true, true);
    window.scrollTo(0, 0);
  }
  function renderHeader() {
    const brand = $('brand'); let tabs = $('tabs'), mute = $('mute');
    if (!mute) {
      mute = h('button', { type: 'button', class: 'mute', id: 'mute', onclick: () => {
        snd.on = !snd.on; ls.set(K_SOUND, snd.on ? 1 : 0); renderHeader(); if (snd.on) sfx.ask();
      } });
      brand.after(mute);
    }
    mute.replaceChildren(icon('note'), snd.on ? 'On' : 'Off');
    mute.setAttribute('aria-label', snd.on ? 'Sound on' : 'Sound off');
    mute.setAttribute('aria-pressed', String(snd.on));
    if (!S.canEdit) { if (tabs) tabs.remove(); return; }
    if (!tabs) {
      tabs = h('nav', { id: 'tabs', class: 'tabs', 'aria-label': 'Mode' },
        h('button', { type: 'button', 'data-v': 'edit', onclick: () => setView('edit') }, 'Questions'),
        h('button', { type: 'button', 'data-v': 'play', onclick: () => setView('play') }, 'Play'));
      mute.after(tabs);
    }
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.v === S.view));
  }
  // While a question is live its card must not be rebuilt (that would drop the keyboard
  // and the typed text), so background re-renders wait unless they are forced.
  function render(interactive, force) {
    if (S.view === 'edit' && !S.canEdit) S.view = 'play';
    renderHeader();
    if (!force && live && !live.done && S.view === 'play' && live.card && live.card.isConnected) return;
    teardownLive();
    const main = $('view');
    main.replaceChildren(S.view === 'edit' ? editView() : playView());
    document.body.classList.toggle('in-question', S.view === 'play' && !!(live && live.input));
    document.documentElement.classList.toggle('editing', S.view === 'edit');
    if (S.view === 'edit') { updateSaveBar(); return; }
    if (live && live.input) { live.input.focus({ preventScroll: !interactive }); return; }
    if (interactive && $('again-btn')) $('again-btn').focus();
  }
  function shell(content) {
    $('app').replaceChildren(
      h('claude-header', { class: 'top', id: 'top' }, h('span', { class: 'brand', id: 'brand' }, heart(), h('span', null, NAME))),
      h('main', { id: 'view' }, content));
  }
  function start(hd) {
    hd = hd || {};
    if (S.locked) { shell(lockCard(() => start(hd))); return; }
    const ui = hd.ui || ss.get(K_UI) || {};
    const sd = hd.draft ? { draft: hd.draft, base: hd.base } : ls.get(K_DRAFT);
    S.newPass = S.pass;
    if (sd && typeof sd === 'object' && sd.draft && Array.isArray(sd.draft.questions) && !(sd.pending && (data.rev | 0) >= sd.pending)) {
      S.draft = adopt(sd.draft);
      // A passphrase held in a draft counts only if it was a change from the lock in force when it was
      // typed. A draft begun before the site was locked must never publish the questions unlocked.
      // (A draft from the first version has no basePass: its passphrase is kept only while the site has no lock.)
      if (!HOSTED && typeof sd.pass === 'string' && (typeof sd.basePass === 'string' ? normPass(sd.pass) !== sd.basePass : !S.pass && !!normPass(sd.pass))) S.newPass = sd.pass;
      S.dirty = isDirty();
      if (S.dirty) {
        const now = ser(data);
        S.base = typeof sd.base === 'string' ? sd.base : now;
        S.sent = Array.isArray(sd.sent) ? sd.sent.filter((x) => typeof x === 'string') : [];
        if (S.sent.includes(hashId('s', now))) S.base = now; // the site now holds a file this draft handed over
        S.moved = S.base !== now;
      }
    }
    if (!S.dirty) { S.draft = null; S.newPass = S.pass; S.base = null; S.moved = false; ls.del(K_DRAFT); }
    const hash = location.hash.slice(1);
    if (!HOSTED && hash === 'questions') authorStore.set(K_AUTHOR, 1);
    // An editing tab always carries #questions or #play. The plain address is the game, in any tab.
    else if (!HOSTED && hash !== 'play') { ss.del(K_AUTHOR); delete ui.view; }
    S.canEdit = authorStore.get(K_AUTHOR) === 1;
    S.play = loadPlay(hd.play && hd.canEdit === S.canEdit ? hd.play : null);
    // The page was reloaded under a live question by the author's save: hold the clock.
    if (hd.play && S.play.cur && S.play.cur.secs && hd.remaining > 0) S.play.cur.paused = hd.remaining;
    if (hash === 'questions' || hash === 'play') { S.view = hash === 'questions' ? 'edit' : 'play'; S.auto = false; }
    else if (ui.view) { S.view = ui.view; S.auto = false; }
    else S.view = S.canEdit ? 'edit' : 'play';
    const wantEdit = S.view === 'edit';
    S.openQ = ui.openQ !== undefined ? ui.openQ : (data.questions[0] || {}).id || null;

    shell(null);
    render(false, true);
    if (ui.y) { window.scrollTo(0, ui.y); saveUi(); }

    window.addEventListener('hashchange', () => {
      const name = location.hash.slice(1);
      if (!HOSTED && name === 'questions' && !S.canEdit) { authorStore.set(K_AUTHOR, 1); S.canEdit = true; teardownLive(); S.play = loadPlay(); }
      const v = name === 'questions' ? 'edit' : name === 'play' ? 'play' : null;
      if (v && v !== S.view && (v !== 'edit' || S.canEdit)) { S.view = v; S.auto = false; saveUi(); render(true, true); }
    });

    use('user').then(async (u) => {
      let can = null;
      if (u) { try { can = await u.canEdit(); } catch (e) {} }
      if (can !== true && can !== false) return;
      if (can) authorStore.set(K_AUTHOR, 1); else authorStore.del(K_AUTHOR);
      if (can === S.canEdit) return;
      teardownLive();
      S.canEdit = can;
      S.play = loadPlay();
      if (can && (S.auto || wantEdit)) S.view = 'edit';
      render(false, true);
    });
  }

  const hot = window.claude && window.claude.hot;
  try {
    if (hot && hot.snapshot) hot.snapshot(() => {
      const c = S.play.cur;
      if (c && live && live.input) c.draft = live.input.value;
      return {
        ui: { view: S.view, openQ: S.openQ }, draft: S.dirty ? S.draft : null, base: S.base, play: S.play, canEdit: S.canEdit,
        remaining: c && c.secs && !c.away && c.paused == null ? Math.max(0, c.deadline - Math.max(Date.now(), c.liveAt)) : (c && c.paused) || 0
      };
    });
  } catch (e) {}
  // Whatever goes wrong while starting, never leave a blank page: offer a way out that keeps the passphrase.
  function crash(err) {
    try { console.error(err); } catch (e) {}
    try {
      shell(h('section', { class: 'panel' }, hudRow('For two', 'Stuck'),
        h('div', { class: 'panel-body' },
          h('h1', { class: 'prompt' }, 'Something went wrong starting the game'),
          h('p', { class: 'lede' }, 'Try again first. If it keeps happening, the game data saved in this browser is damaged; resetting clears your progress and any unpublished edits on this browser, nothing else.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn', type: 'button', onclick: () => location.reload() }, 'Try again'),
            confirmBtn('Reset the game on this browser', 'Tap again to reset', 'link', () => { [K_PLAY, K_PREVIEW, K_DRAFT].forEach(ls.del); ss.del(K_UI); location.reload(); })))));
    } catch (e) {}
  }
  const boot = (d) => loadData().then(() => start(d)).catch(crash);
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
