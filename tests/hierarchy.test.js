// The Hierarchy tab (1.7.0), read out of the shipped app files (English and French) and run with made-up sessions.
// Checks:
//   · the words for each test follow the rule written in the code (sel 1): cold answers only, misread and lapses left out,
//     per-session z of log time, majority direction, 20 at most, ties by the word;
//   · the next pair comes from binary insertion over the picks so far, so a steady chooser recovers their own order in at
//     most 69 picks for 20 words (about 62 on average), and nothing but the picks is needed to know where a test stands;
//   · a test's record keeps every pick and stray press raw, under its own key, never in the sessions;
//   · the CSV has one row per pick, per stray press, per event (screen hidden/shown, size change), or one for a test with none;
//   · it opens only after 3 saved sessions; TEST on the home menu opens a choice (word session, or the Hierarchy tests); the
//     dashboard tab shows the order each test's picks came to (hiOrder, the same replay a later reading would do); the four tabs' text can shrink on a small phone;
//   · the test pauses like the word session (two-bar button, Back, Escape, screen off; CONTINUE or STOP), a left swipe
//     does nothing; a stopped test is not counted as done; a held word dropped by a pause is kept as a stray of kind d;
//   · English and French run the same code, with the same texts' keys and the same citations.
// Engine, scoring, check-in and the session export staying as they were is checked in tests/raw.test.js.
// Run: node tests/hierarchy.test.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };
const same = (m, got, want) => ok(JSON.stringify(got) === JSON.stringify(want), m + '\n  got  ' + JSON.stringify(got) + '\n  want ' + JSON.stringify(want));
function storage() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), keys: () => [...m.keys()] }; }
function load(file) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8'), lines = html.split('\n');
  const a = lines.findIndex(l => l.startsWith('const HI_TXT=')), b = lines.findIndex(l => l.startsWith('// END HIERARCHY'));
  assert(a > 0 && b > a, file + ': hierarchy block not found');
  const ls = storage();
  const pre = 'var localStorage=__ls,__S=[],__mr={},CFG={privacy:true},LS_KEY=__key,APP_VERSION="t",innerWidth=400,innerHeight=800;' +
    'function baselineSessions(){return __S.filter(s=>s.mode!=="pressure");}function misreadSet(ts){return new Set(__mr[ts]||[]);}function esc(s){return String(s);}' +
    'function nowMs(){return 0;}function fmtLocal(){return "2026-12-21 10:00";}function _csvEscape(v){if(v===null||v===undefined)return"";const s=String(v);return /[",\\r\\n]/.test(s)?\'"\'+s.replace(/"/g,\'""\')+\'"\':s;}';
  const post = '\nreturn {hiPickWords,hiNext,hiAvailable,hiCSV,hiLoad,hiSave,hiOrder,HI_KEY,HI_TXT,HI_CITES,HI_CSV_COLS,HI_MIN_SESSIONS,set:(S,mr)=>{__S=S;__mr=mr||{};}};';
  const api = new Function('__ls', '__key', pre + lines.slice(a, b + 1).join('\n') + post)(ls, file === 'v3ktor_fr.html' ? 'tc_fr_v3' : 'tc_en_v3');
  return { html, lines, api, ls, block: lines.slice(a + 1, b + 1).join('\n') };
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// made-up sessions: 40 words; w0..w19 mostly yes, w20..w39 mostly no; each word has its own usual speed
function sessions(n) {
  const R = rng(7), out = [];
  for (let s = 0; s < n; s++) {
    const resp = [];
    for (let i = 0; i < 40; i++) { const yes = i < 20 ? i !== s + 5 : i === s + 25;   /* one answer against the word's usual in each session */ resp.push(['w' + i, yes ? 1 : 0, Math.round(500 + i * 12 + R() * 6), 0]); }
    resp.push(['fed', 1, 300, 1, 'q']);   // engine-served: left out
    resp.push(['lapse', 1, 30000, 0]);    // a lapse: left out
    out.push({ ts: 1e12 + s * 864e5, mode: 'standard', complete: 1, resp });
  }
  out.push({ ts: 2e12, mode: 'pressure', complete: 1, resp: [['press', 1, 100, 0]] });   // pressure mode: left out
  return out;
}
const L = {};
for (const file of ['v3ktor_eng.html', 'v3ktor_fr.html']) {
  const T = file + ': ', { html, lines, api, ls } = L[file] = load(file);
  ok(api.HI_KEY === (file === 'v3ktor_fr.html' ? 'tc_hier_fr_v1' : 'tc_hier_en_v1'), T + 'its own store key, a tc_ key apart from the sessions');
  ok(/APP_VERSION='1\.7\.2'/.test(html), T + 'version 1.7.2');
  // wiring
  ok(html.includes(`<button class="dashboard-tab" id="dash-tab-hier" onclick="switchDashboardTab('hier')">`) && html.includes('<div class="racine-content" id="hier-content"></div>'), T + 'tab and view in the dashboard');
  ok(html.includes("  ['baseline','calib','log','hier'].forEach(t=>{") && html.includes("else if(tab==='hier'){renderHierarchy();}"), T + 'the tab switches and renders');
  ok(html.includes('/* hierarchy (1.7.0) */\n.dashboard-tabs .dashboard-tab{min-width:0;padding:14px 2px;font-size:clamp('), T + 'the tab text rule outranks the original .dashboard-tab rule (four tabs fit a small phone)');
  ok(html.includes("function navBack(){\n  const m=document.getElementById('v3k-modal');if(m&&m.classList.contains('show')){const c=document.getElementById('v3k-modal-cancel');if(c)c.click();return true;}\n  if(hiIsOpen()){hiBack();return true;}\n"), T + 'Back and Escape go to the test first (after an open question box)');
  ok(html.includes('function swipeBackHandler(){\n  if(hiIsOpen())return true;\n'), T + 'a left swipe does nothing while the test screen is up');
  ok(html.includes("k=done.filter(r=>r.type===t&&r.end==='done').length"), T + 'the count on a test button counts finished tests only');
  ok(/\.hi-word\{[^}]*touch-action:none;/.test(html), T + 'a finger that moves while holding a word keeps the press');
  ok(html.includes('    <button class="sbtn" onclick="hiChoiceOpen()">TEST</button>') && html.includes('<div class="sc" id="hi-choice" style="display:none"><div class="menu-wrap" id="hi-choice-wrap"></div></div>'), T + 'TEST opens the choice screen, laid out like the home menu');
  ok(html.includes("function hiChoiceWord(){hiChoiceClose();startFromMenu();}"), T + 'WORD SESSION starts the usual session, as TEST did before');
  ok(html.includes('function swipeBackHandler(){\n  if(hiIsOpen())return true;\n  if(hiChoiceOpenNow()){hiChoiceBack();return true;}\n'), T + 'Back, Escape and the swipe go one step back in the choice screen');
  ok(!/no ranking/i.test(api.HI_TXT.intro) && !/aucun classement/i.test(api.HI_TXT.intro), T + 'the intro no longer says no ranking is shown');
  ok(html.includes(`<div class="hi-pause" id="hi-pause-btn" role="button" tabindex="0" aria-label="Pause" onclick="hiPause('b')"><span></span><span></span></div>`) && !html.includes('hi-quit'), T + 'the test has the word session\'s two-bar pause button, no QUIT');
  ok(html.includes("function hiBack(){const o=_hiOpen;if(!o)return;if(o.paused)return;if(!o.rec.sq||o.rec.done){hiClose();return;}hiPause('k');}"), T + 'Back and Escape pause a running test, as in the word session');
  ok(html.includes("_hiOpen.paused||!k&&e.target&&e.target.closest&&e.target.closest('.hi-word,.hi-pause,#hi-pause')"), T + 'taps on the paused screen are not stray presses');
  ok(html.includes("if(o.rec.sq&&!o.rec.done&&!hiNext(o.rec.order,o.rec.picks)){_hiFinish('done');return;}"), T + 'STOP with every pick already in finishes the test as done');
  ok(html.includes("if(document.hidden)hiPause('h');"), T + 'the screen going off pauses the test, as in the word session');
  ok(['.mood-go', '.hi-btn'].every(c => { const m = html.match(new RegExp('\\n' + c.replace('.', '\\.') + '\\{([^}]*)\\}')); return m && /border-radius:2px/.test(m[1]) && /font-family:'Bebas Neue'/.test(m[1]); }), T + 'action buttons in Bebas Neue with square corners, like the home menu');
  ok(html.includes('<div class="sc" id="hi-screen" style="display:none">') && /#hi-screen\.hi-no\{background:#000;/.test(html) && /#hi-screen\.hi-yes\{background:#f2f2ea;/.test(html) && /#hi-screen\.hi-slow\{background:#c8c8c2;/.test(html), T + 'no test black, yes test white, slowest light grey');
  // locked before 3 sessions
  api.set(sessions(2)); ok(!api.hiAvailable().open && api.HI_MIN_SESSIONS === 3, T + 'locked with 2 sessions');
  api.set(sessions(3)); const av = api.hiAvailable(); ok(av.open && av.n === 3, T + 'open with 3 sessions (pressure mode not counted)');
  // the words
  const yes = av.words.yes, no = av.words.no, slow = av.words.slow;
  ok(yes.length === 20 && no.length === 20 && slow.length === 20, T + '20 words each');
  ok(yes.every(w => +w.slice(1) < 20) && no.every(w => +w.slice(1) >= 20), T + 'yes words answered yes more often, no words no more often');
  ok(![...yes, ...no, ...slow].some(w => w === 'fed' || w === 'lapse' || w === 'press'), T + 'engine-served, lapses and pressure mode left out');
  same(T + 'fastest yes first; the slowest list the slow end', [yes[0], no[0], slow[0]], ['w0', 'w20', 'w39']);
  // misread answers are left out
  const S3 = sessions(3), mr = {}; S3.slice(0, 3).forEach(s => mr[s.ts] = ['w0']); api.set(S3, mr);
  ok(!api.hiAvailable().words.yes.includes('w0'), T + 'a word flagged misread in every session drops out');
  // fewer words than 20: uses what there is
  api.set([0, 1, 2].map(k => ({ ts: 3e12 + k * 864e5, mode: 'standard', complete: 1, resp: [0, 1, 2, 3, 4, 5, 6].map(i => ['v' + i, i < 5 ? 1 : 0, 500 + i * 12 + k, 0]) })));
  same(T + 'fewer than 20: what there is', [api.hiAvailable().words.yes.length, api.hiAvailable().words.no.length], [5, 2]);
  // binary insertion: a steady chooser gets their order back, in at most 69 picks
  const R = rng(3);
  const counts = [];
  for (let trial = 0; trial < 50; trial++) {
    const words = Array.from({ length: 20 }, (_, i) => 'x' + i), order = words.slice().sort(() => R() - 0.5), value = {};
    words.forEach(w => value[w] = R());
    const picks = []; let nx, guard = 0;
    while ((nx = api.hiNext(order, picks)) && guard++ < 500) picks.push({ w: value[nx.a] > value[nx.b] ? nx.a : nx.b });
    ok(!nx && picks.length <= 69, T + 'ends within 69 picks (binary insertion, 20 words): ' + picks.length); counts.push(picks.length);
    // rebuild the final order from the picks alone, the way a later reading would
    const sorted = [order[0]]; let k = 1, lo = 0, hi = 1, p = 0;
    while (k < order.length) { if (lo >= hi) { sorted.splice(lo, 0, order[k]); k++; lo = 0; hi = sorted.length; continue; } const mid = (lo + hi) >> 1; if (picks[p].w === order[k]) hi = mid; else lo = mid + 1; p++; }
    same(T + 'the order recovered', sorted, words.slice().sort((a, b) => value[b] - value[a]));
    same(T + 'the order the dashboard shows is the same', api.hiOrder({ order, picks }), sorted);
    if (trial === 0) { same(T + 'odd records: no order, no picks, a stopped test', [api.hiOrder({}), api.hiOrder({ order: ['a', 'b'] }), api.hiOrder({ order, picks: picks.slice(0, 3) }).length < 20, api.hiOrder({ order: ['a', 'b'], picks: [null] })], [[], ['a'], true, ['a']]); }
  }
  { const m = counts.reduce((t, x) => t + x, 0) / counts.length; ok(m > 55 && m < 66, T + 'about 62 picks on average: ' + m); }
  // a pair is always two different words of the test
  { const order = ['a', 'b', 'c', 'd'], seen = []; let nx, picks = []; while ((nx = api.hiNext(order, picks))) { seen.push(nx); picks.push({ w: nx.a }); }
    ok(seen.every(p => p.a !== p.b && order.includes(p.a) && order.includes(p.b)), T + 'each pair: two different words of the test'); }
  // the record and its CSV
  const rec = { v: 1, app: '1.7.0', type: 'no', sel: 1, t: Date.parse('2026-12-21T17:00:00Z'), tz: -360, words: ['a', 'b', 'c'], order: ['b', 'a', 'c'], vp: '400x800', sq: { x: 20, y: 200, s: 360 },
    ns: 3, slider: { v: 230, touches: 2, ms: 1800, last: 2100 }, start: 2500, done: Date.parse('2026-12-21T17:01:00Z'), end: 'done',
    picks: [{ top: 'a', bot: 'b', w: 'a', rt: 812, hold: 104, at: 2600, in: 't', tx: 412, ty: 230, bx: 601, by: 780, gap: 550, tvx: 421, tvy: 353, bvx: 591, bvy: 601, px: 430, py: 351, up: 'u' },
      { top: 'c', bot: 'a', w: 'a', rt: 1400, hold: null, at: 3700, in: 'k', tx: 500, ty: 120, bx: 380, by: 690, gap: 570, tvx: 500, tvy: 304, bvx: 392, bvy: 560, px: null, py: null, up: 'k', ap: 1 }],
    stray: [{ at: 3100, x: 100, y: 900, in: 't', k: 'o' }, { at: 3150, x: 430, y: 351, in: 't', k: 'd', w: 'c', rt: 640 }], ev: [{ k: 'h', at: 3200 }, { k: 'r', at: 3300, d: '800x400' }] };
  api.hiSave([rec, { v: 1, app: '1.7.0', type: 'yes', sel: 1, t: rec.t - 5000, tz: -360, words: ['p', 'q', 'r', 's'], order: ['p', 'q', 'r', 's'], vp: '400x800', sq: { x: 20, y: 200, s: 360 }, slider: { v: 900, touches: 1, ms: 700 }, start: 900, done: rec.t - 4000, end: 'quit', picks: [], stray: [] }]);
  same(T + 'records under the hierarchy key only', ls.keys(), [api.HI_KEY]);
  const csv = api.hiCSV(api.hiLoad()).split('\n'), head = csv[0].split(',');
  same(T + 'CSV header', head, api.HI_CSV_COLS);
  ok(csv.length === 1 + 1 + 2 + 2 + 2, T + 'one row for the empty test, one per pick, one per stray press, one per event');
  const row = i => { const f = []; let cur = '', q = false; const s = csv[i]; for (let j = 0; j < s.length; j++) { const c = s[j]; if (q) { if (c === '"') { if (s[j + 1] === '"') { cur += '"'; j++; } else q = false; } else cur += c; } else if (c === ',') { f.push(cur); cur = ''; } else if (c === '"') q = true; else cur += c; } f.push(cur); return f; };
  const col = (i, n) => row(i)[head.indexOf(n)];
  same(T + 'oldest test first; an empty test keeps its slider', [col(1, 'type'), col(1, 'row'), col(1, 'slider'), col(1, 'end')], ['yes', 'none', '900', 'quit']);
  same(T + 'a pick as recorded', ['type', 'row', 'i', 'top', 'bottom', 'chosen', 'rt', 'hold', 'at_ms', 'input', 'top_y', 'bottom_y', 'gap', 'press_x', 'slider', 'words', 'order'].map(n => col(2, n)),
    ['no', 'pick', '1', 'a', 'b', 'a', '812', '104', '2600', 't', '230', '780', '550', '430', '230', 'a|b|c', 'b|a|c']);
  same(T + 'a key pick: no hold, no press position', [col(3, 'hold'), col(3, 'input'), col(3, 'press_x')], ['', 'k', '']);
  same(T + 'a stray press', [col(4, 'row'), col(4, 'at_ms'), col(4, 'press_x'), col(4, 'press_y'), col(4, 'chosen'), col(4, 'kind')], ['stray', '3100', '100', '900', '', 'o']);
  same(T + 'how a hold ended; sessions and the last slider move', [col(2, 'hold_end'), col(3, 'hold_end'), col(2, 'n_sessions'), col(2, 'slider_last_ms')], ['u', 'k', '3', '2100']);
  same(T + 'events: screen hidden, size changed', [6, 7].map(i => [col(i, 'row'), col(i, 'i'), col(i, 'at_ms'), col(i, 'kind'), col(i, 'detail'), col(i, 'chosen')]),
    [['event', '1', '3200', 'h', '', ''], ['event', '2', '3300', 'r', '800x400', '']]);
  ok(csv.every((l, i) => row(i).length === head.length), T + 'every row as long as the header');
  same(T + 'a held word dropped by a pause: its word and time kept, no pick', [col(5, 'row'), col(5, 'kind'), col(5, 'chosen'), col(5, 'rt'), col(5, 'top')], ['stray', 'd', 'c', '640', '']);
  same(T + 'the pick after CONTINUE is marked', [col(2, 'after_pause'), col(3, 'after_pause')], ['', '1']);
}
const [en, fr] = [L['v3ktor_eng.html'], L['v3ktor_fr.html']];
ok(en.block === fr.block, 'the same Hierarchy code in English and French');
same('the same text keys', Object.keys(en.api.HI_TXT).sort(), Object.keys(fr.api.HI_TXT).sort());
ok(en.api.HI_TXT.cites.length === en.api.HI_CITES.length && fr.api.HI_TXT.cites.length === fr.api.HI_CITES.length && en.api.HI_CITES.length === 6, 'six citations, each with a line in both languages');
console.log(`hierarchy: ok (${checks} checks, English and French)`);
