// The Hierarchy tab (1.7.0), read out of the shipped app files (English and French) and run with made-up sessions.
// Checks:
//   · the words for each test follow the rule written in the code (sel 2, 1.8.0): cold answers only, misread and lapses left out,
//     per-session z of log time, each word on its majority side (a tie left out), fastest 20 and slowest 20 on each side,
//     the slow list never sharing a word with the fast one, ties by the word;
//   · four tests (fastest and slowest yes, fastest and slowest no), the yes tests asking for the most positive word and the no
//     tests the most negative; the first time, a goal screen and three practice pairs kept apart from the picks (record version 2);
//     records of version 1 (yes, no, slow) are read and shown as they were;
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
  const post = '\nreturn {hiPickWords,hiNext,hiAvailable,hiCSV,hiLoad,hiSave,hiOrder,HI_KEY,HI_TXT,HI_CITES,HI_CSV_COLS,HI_MIN_SESSIONS,HI_TYPES,HI_V,HI_SEL,HI_PRAC,set:(S,mr)=>{__S=S;__mr=mr||{};}};';
  const api = new Function('__ls', '__key', pre + lines.slice(a, b + 1).join('\n') + post)(ls, file === 'v3ktor_fr.html' ? 'tc_fr_v3' : 'tc_en_v3');
  return { html, lines, api, ls, block: lines.slice(a + 1, b + 1).join('\n') };
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// made-up sessions: 80 words; w0..w39 mostly yes, w40..w79 mostly no; each word has its own usual speed, slower as i grows
function sessions(n) {
  const R = rng(7), out = [];
  for (let s = 0; s < n; s++) {
    const resp = [];
    for (let i = 0; i < 80; i++) { const yes = i < 40 ? i !== s + 5 : i === s + 45;   /* one answer against the word's usual in each session */ resp.push(['w' + i, yes ? 1 : 0, Math.round(500 + i * 12 + R() * 6), 0]); }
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
  ok(/APP_VERSION='1\.8\.0'/.test(html), T + 'version 1.8.0');
  // wiring
  ok(html.includes(`<button class="dashboard-tab" id="dash-tab-hier" onclick="switchDashboardTab('hier')">`) && html.includes('<div class="racine-content" id="hier-content"></div>'), T + 'tab and view in the dashboard');
  ok(html.includes("  ['baseline','calib','log','hier'].forEach(t=>{") && html.includes("else if(tab==='hier'){renderHierarchy();}"), T + 'the tab switches and renders');
  ok(html.includes('/* hierarchy (1.7.0) */\n.dashboard-tabs .dashboard-tab{min-width:0;padding:14px 2px;font-size:clamp('), T + 'the tab text rule outranks the original .dashboard-tab rule (four tabs fit a small phone)');
  ok(html.includes("function navBack(){\n  const m=document.getElementById('v3k-modal');if(m&&m.classList.contains('show')){const c=document.getElementById('v3k-modal-cancel');if(c)c.click();return true;}\n  if(hiIsOpen()){hiBack();return true;}\n"), T + 'Back and Escape go to the test first (after an open question box)');
  ok(html.includes('function swipeBackHandler(){\n  if(hiIsOpen())return true;\n'), T + 'a left swipe does nothing while the test screen is up');
  ok(html.includes("k=done.filter(r=>r.type===t&&r.end==='done'&&r.v>=2).length"), T + 'the count on a test button counts finished tests of this version only');
  ok(/\.hi-word\{[^}]*touch-action:none;/.test(html), T + 'a finger that moves while holding a word keeps the press');
  ok(html.includes('    <button class="sbtn" onclick="hiChoiceOpen()">TEST</button>') && html.includes('<div class="sc" id="hi-choice" style="display:none"><div class="menu-wrap" id="hi-choice-wrap"></div></div>'), T + 'TEST opens the choice screen, laid out like the home menu');
  ok(html.includes("function hiChoiceWord(){hiChoiceClose();startFromMenu();}"), T + 'WORD SESSION starts the usual session, as TEST did before');
  ok(html.includes('function swipeBackHandler(){\n  if(hiIsOpen())return true;\n  if(hiChoiceOpenNow()){hiChoiceBack();return true;}\n'), T + 'Back, Escape and the swipe go one step back in the choice screen');
  ok(!/no ranking/i.test(api.HI_TXT.intro) && !/aucun classement/i.test(api.HI_TXT.intro), T + 'the intro no longer says no ranking is shown');
  ok(html.includes(`<div class="hi-pause" id="hi-pause-btn" role="button" tabindex="0" aria-label="Pause" onclick="hiPause('b')"><span></span><span></span></div>`) && !html.includes('hi-quit'), T + 'the test has the word session\'s two-bar pause button, no QUIT');
  ok(html.includes("const o=_hiOpen;if(!o)return;if(o.paused)return;if(!o.rec.sq||o.rec.done){hiClose();return;}hiPause('k');}"), T + 'Back and Escape pause a running test, as in the word session');
  ok(html.includes("_hiOpen.paused||!k&&e.target&&e.target.closest&&e.target.closest('.hi-word,.hi-pause,#hi-pause')"), T + 'taps on the paused screen are not stray presses');
  ok(html.includes("if(o.rec.sq&&!o.rec.done&&!hiNext(o.rec.order,o.rec.picks)){_hiFinish('done');return;}"), T + 'STOP with every pick already in finishes the test as done');
  ok(html.includes("if(document.hidden)hiPause('h');"), T + 'the screen going off pauses the test, as in the word session');
  ok(['.mood-go', '.hi-btn'].every(c => { const m = html.match(new RegExp('\\n' + c.replace('.', '\\.') + '\\{([^}]*)\\}')); return m && /border-radius:2px/.test(m[1]) && /font-family:'Bebas Neue'/.test(m[1]); }), T + 'action buttons in Bebas Neue with square corners, like the home menu');
  ok(html.includes('<div class="sc" id="hi-screen" style="display:none">') && /#hi-screen\.hi-no\{background:#000;/.test(html) && /#hi-screen\.hi-yes\{background:#f2f2ea;/.test(html) && /#hi-screen\.hi-syes\{background:#c8c8c2;/.test(html) && /#hi-screen\.hi-sno\{background:#3a3a37;/.test(html), T + 'yes white, no black, slowest yes light grey, slowest no dark grey');
  same(T + 'four tests, in this order', api.HI_TYPES, ['yes', 'syes', 'no', 'sno']);
  ok(api.HI_V === 2 && api.HI_SEL === 2, T + 'record version 2, word rule 2');
  ok(html.includes("q:type==='yes'||type==='syes'?'pos':'neg'") && html.includes("textContent=rec.q==='pos'?HI_TXT.promptYes:HI_TXT.promptNo"), T + 'yes tests ask for the most positive word, no tests the most negative, and the record says which');
  ok(/POSITIVE|POSITIF/.test(api.HI_TXT.promptYes) && /NEGATIVE|NÉGATIF/.test(api.HI_TXT.promptNo), T + 'the two prompts');
  ok(html.includes("const past=hiLoad().filter(r=>r&&r.v>=2),first=!past.length,prac=past.some(r=>Array.isArray(r.practice)&&r.practice.length>=HI_PRAC)?HI_PRAC:0;") && html.includes('if(first)hiGoal(true);'),
    T + 'the goal screen before the first test of this version; practice until three practice pairs have been done once');
  ok(html.includes("const into=c.pr?rec.practice:rec.picks;") && html.includes("if(c.pr){into[into.length-1].pr=1;o.prac++;}") && html.includes("nx=pr?{a:pw[0],b:pw[1]}:hiNext(rec.order,rec.picks)"),
    T + 'practice picks go to rec.practice, flagged, never to rec.picks, so the order and the next pair never see them');
  ok(api.HI_TXT.pracWords.length === 3 && api.HI_TXT.pracWords.every(p => p.length === 2 && p[0] !== p[1]) && api.HI_PRAC === 3, T + 'three practice pairs of everyday words');
  ok(api.HI_TXT.goal.length === 3 && html.includes('<div id="hi-goal" style="display:none">') && html.includes('onclick="hiGoal(null)"'), T + 'the goal screen, also from WHAT IT’S FOR on the list');
  ok(html.includes("function hiIsOpen(){return !!_hiOpen||hiGoalOpen();}") && html.includes("if(hiGoalOpen()){const g=_hiGoal;_hiGoal=null;document.getElementById('hi-goal').style.display='none';if(g.first)hiClose();return;}"),
    T + 'Back on the goal screen closes it (and the test it came before)');
  ok(html.includes("HI_TYPES.concat(done.some(x=>x.type==='slow'&&x.end==='done')?['slow']:[])"), T + 'a finished first-version slow test still shows in the tab');
  ok(html.includes("r=fin.find(x=>x.v>=2)||fin[0]") && html.includes("old=r&&!(r.v>=2)?") && api.HI_TXT.oldV1.length > 10, T + 'the tab shows the newest version 2 run; a version 1 run only when there is none, marked as the first version');
  ok(html.includes('<div id="hi-goal" style="display:none"><div class="mood-hint-box"></div></div>') && html.includes('${HI_TXT.goal.map(p=>'), T + 'the goal screen\'s text has one copy, in HI_TXT');
  // locked before 3 sessions
  api.set(sessions(2)); ok(!api.hiAvailable().open && api.HI_MIN_SESSIONS === 3, T + 'locked with 2 sessions');
  api.set(sessions(3)); const av = api.hiAvailable(); ok(av.open && av.n === 3, T + 'open with 3 sessions (pressure mode not counted)');
  // the words
  const yes = av.words.yes, no = av.words.no, syes = av.words.syes, sno = av.words.sno, n = w => +w.slice(1);
  ok([yes, syes, no, sno].every(l => l.length === 20), T + '20 words each');
  ok(yes.every(w => n(w) < 20) && syes.every(w => n(w) >= 20 && n(w) < 40) && no.every(w => n(w) >= 40 && n(w) < 60) && sno.every(w => n(w) >= 60), T + 'yes tests: words answered yes more often; no tests: no more often; fast and slow ends');
  ok(![...yes, ...syes, ...no, ...sno].some(w => w === 'fed' || w === 'lapse' || w === 'press'), T + 'engine-served, lapses and pressure mode left out');
  same(T + 'fastest first in the fast lists, slowest first in the slow ones', [yes[0], syes[0], no[0], sno[0]], ['w0', 'w39', 'w40', 'w79']);
  // a word answered as often yes as no goes to neither side
  api.set([0, 1, 2, 3].map(k => ({ ts: 4e12 + k * 864e5, mode: 'standard', complete: 1, resp: [['tie', k % 2, 900, 0]].concat([0, 1, 2, 3, 4, 5].map(i => ['u' + i, i < 3 ? 1 : 0, 500 + i * 12 + k, 0])) })));
  { const w = api.hiAvailable().words; ok(!Object.values(w).some(l => l.includes('tie')), T + 'a tie goes to neither side'); }
  // a short side: the slow list takes what the fast one left, never the same word
  api.set([0, 1, 2].map(k => ({ ts: 5e12 + k * 864e5, mode: 'standard', complete: 1, resp: Array.from({ length: 25 }, (_, i) => ['y' + i, 1, 500 + i * 12 + k, 0]).concat([['z0', 0, 600, 0]]) })));
  { const w = api.hiAvailable().words; ok(w.yes.length === 20 && w.syes.length === 5 && !w.syes.some(x => w.yes.includes(x)) && w.syes[0] === 'y24', T + 'with 25 yes words: 20 fastest, the other 5 slowest first'); }
  // misread answers are left out
  const S3 = sessions(3), mr = {}; S3.slice(0, 3).forEach(s => mr[s.ts] = ['w0']); api.set(S3, mr);
  ok(!api.hiAvailable().words.yes.includes('w0'), T + 'a word flagged misread in every session drops out');
  // fewer words than 20: uses what there is
  api.set([0, 1, 2].map(k => ({ ts: 3e12 + k * 864e5, mode: 'standard', complete: 1, resp: [0, 1, 2, 3, 4, 5, 6].map(i => ['v' + i, i < 5 ? 1 : 0, 500 + i * 12 + k, 0]) })));
  same(T + 'fewer than 20: what there is, nothing left for the slow lists', ['yes', 'no', 'syes', 'sno'].map(t => api.hiAvailable().words[t].length), [5, 2, 0, 0]);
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
  same(T + 'a version 1 record: no prompt, no goal time', [col(2, 'hi_version'), col(2, 'prompt'), col(2, 'goal_ms')], ['1', '', '']);
  // a version 2 record: practice rows first, flagged, apart from the picks
  const p2 = { top: 'bread', bot: 'river', w: 'river', rt: 900, hold: 90, at: 1200, in: 't', tx: 400, ty: 200, bx: 600, by: 800, gap: 600, tvx: 410, tvy: 340, bvx: 590, bvy: 610, px: 600, py: 610, up: 'u', pr: 1 };
  const rec2 = Object.assign({}, rec, { v: 2, sel: 2, type: 'syes', q: 'pos', t: rec.t + 60000, goal: 5400, practice: [p2, Object.assign({}, p2, { w: 'bread', ap: 1 })], picks: rec.picks.slice(0, 1), stray: [{ at: 1500, x: 50, y: 950, in: 't', k: 'o', pr: 1 }], ev: [] });
  api.hiSave([rec2].concat(api.hiLoad()));
  const c2 = api.hiCSV(api.hiLoad()).split('\n'), r2 = i => { const f = []; let cur = '', q = false; const s = c2[i]; for (let j = 0; j < s.length; j++) { const c = s[j]; if (q) { if (c === '"') { if (s[j + 1] === '"') { cur += '"'; j++; } else q = false; } else cur += c; } else if (c === ',') { f.push(cur); cur = ''; } else if (c === '"') q = true; else cur += c; } f.push(cur); return f; };
  const k2 = c2.length - 4, v2 = (i, nme) => r2(i)[head.indexOf(nme)];
  ok(c2.length === csv.length + 4, T + 'two practice rows, one pick and one stray press for the new record');
  same(T + 'practice rows, then the pick; version, prompt and goal time on each', [k2, k2 + 1, k2 + 2].map(i => [v2(i, 'row'), v2(i, 'i'), v2(i, 'chosen'), v2(i, 'type'), v2(i, 'hi_version'), v2(i, 'sel'), v2(i, 'prompt'), v2(i, 'goal_ms'), v2(i, 'after_pause'), v2(i, 'practice')]),
    [['practice', '1', 'river', 'syes', '2', '2', 'pos', '5400', '', '1'], ['practice', '2', 'bread', 'syes', '2', '2', 'pos', '5400', '1', '1'], ['pick', '1', 'a', 'syes', '2', '2', 'pos', '5400', '', '']]);
  same(T + 'a stray press during the practice pairs is marked practice', [v2(k2 + 3, 'row'), v2(k2 + 3, 'kind'), v2(k2 + 3, 'practice')], ['stray', 'o', '1']);
  ok(c2.every((l, i) => r2(i).length === head.length), T + 'every row as long as the header, with the new record too');
  same(T + 'the order shown never sees practice picks', api.hiOrder(rec2), api.hiOrder(Object.assign({}, rec2, { practice: [] })));
}
const [en, fr] = [L['v3ktor_eng.html'], L['v3ktor_fr.html']];
ok(en.block === fr.block, 'the same Hierarchy code in English and French');
same('the same text keys', Object.keys(en.api.HI_TXT).sort(), Object.keys(fr.api.HI_TXT).sort());
ok(en.api.HI_TXT.cites.length === en.api.HI_CITES.length && fr.api.HI_TXT.cites.length === fr.api.HI_CITES.length && en.api.HI_CITES.length === 6, 'six citations, each with a line in both languages');
console.log(`hierarchy: ok (${checks} checks, English and French)`);
