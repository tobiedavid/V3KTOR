// The 1.5.0 export fix and the 1.6.0 events, read out of the shipped app files (English and French) and run with made-up data.
// It adds raw data and changes nothing else (the data rules: raw data is never touched; the engine adapts what it asks, never how
// it reads the answer; interpretation lives only in the formula on top; always export all the raw data). Checks:
//   · the engine, the saved session record, the shared summary and the load classes are byte for byte as in 1.3.4, and the
//     results (computeResults), the check-in, every other function and every top-level line are byte for byte as in 1.4.0, except the
//     ones this change has to touch (listed in CHANGED below, each with its reason);
//   · the press-by-press log has one entry per word served, in the order served, warm-ups, queued taps, unanswered words and
//     words dropped at a pause included, with the hold and the clock of each answer;
//   · the CSV export writes the new columns (log, warm, queued, paused, carry, drift) before the check-in columns, empty for a
//     session that doesn't have them, and the CSV import gives back exactly what was exported;
//   · import keeps up to SESSION_CAP sessions, not 200;
//   · when storage is full, the press-by-press log of the oldest session goes before any word-by-word answers (resp);
//   · English and French have the same code and the same header.
// Run: node tests/raw.test.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };
const same0 = (m, got, want) => ok(JSON.stringify(got) === JSON.stringify(want), m + '\n  got  ' + JSON.stringify(got) + '\n  want ' + JSON.stringify(want));
const h16 = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

// Functions 1.5.0 changes, and why. Anything else that moves fails the test.
const CHANGED = {
  _launchCalibrationCore: 'sets the session clock origin (_rawT0, _rawWall) and empties the drop list',
  rec: 'each answer keeps the time its word\'s clock started (on)',
  renderWord: 'a word dropped at a pause is logged, not only counted',
  resumeTest: 'a word dropped at a pause is logged, not only counted',
  showResults: 'attaches the log (raw) to the session after buildSessionData, which is unchanged',
  saveSession: 'storage full: the log goes before any word-by-word answers',
  _sessionsToCSV: 'writes the new columns',
  _csvToSessions: 'reads the new columns back',
  importFromClipboard: 'keeps SESSION_CAP sessions on import, not 200',
  handleImportCSVFile: 'keeps SESSION_CAP sessions on import, not 200',
  pauseToResults: 'ending early from the pause screen logs the word that was on screen as dropped',
  _rawDrop: 'new', rawLog: 'new (1.6.0: x and y on each entry, the events and the screen size beside the log)',
  openPause: '1.6.0: the pause screen opening is logged', doBreak: '1.6.0: a break\'s start and end are logged',
  _motorRec: '1.6.0: each thumb-check arrow keeps its clock and where the press landed; presses between arrows are logged',
  _mouseRec: '1.6.0: a mouse press keeps where it landed',
  switchDashboardTab: '1.7.0: the Hierarchy tab (tests/hierarchy.test.js)',
  navBack: '1.7.0: Back and Escape stop a running versus test (tests/hierarchy.test.js)',
  swipeBackHandler: '1.7.0: a left swipe does nothing during a versus test; 1.7.1: one step back in the TEST choice screen (tests/hierarchy.test.js)',
  rawEvents: 'new (1.6.0)', _rawXY: 'new (1.6.0)', _rawXYs: 'new (1.6.0)', _rawAt: 'new (1.6.0)', _rawStray: 'new (1.6.0)', _rawMark: 'new (1.6.0)', _rawEnd: 'new (1.6.0)',
};
// 1.3.4 (V3KTOR PR #20) and 1.4.0 (V3KTOR PR #21), as merged; between and css from main after Claude's code note (#22) and 1.7.1, with the stylesheet's lines checked by css only (1.7.2).
const FROZEN = {
  'v3ktor_eng.html': { engine: '9263fb9f8d61c4fc', buildSessionData: '0e0c2f9375c45aed', shareBuild: '46165ff0ec8a53f7', loadOf: '8bfc3f4cf29fc107',
    computeResults: 'd4b5cb93c89667b3', checkin: '0615597913ba9876', rest: '04f6d738582b6658', between: '6ef462e7b537f41f', css: '2a1f79e407f4b3ac' },
  'v3ktor_fr.html': { engine: 'ce22165dfa49b9bb', buildSessionData: '0e0c2f9375c45aed', shareBuild: '46165ff0ec8a53f7', loadOf: '5a71e602c11547ec',
    computeResults: 'd4b5cb93c89667b3', checkin: '9a570cbd1a90e813', rest: '22e9b335c4b77667', between: '0ff133f41cfa2c96', css: '9b659754e4be35fd' },
};
// Top-level functions by name (a second one of the same name gets #2), each up to the next top-level function, const, let or comment.
function functions(lines) {
  const out = {};
  lines.forEach((l, i) => {
    const m = /^(?:async )?function ([\w$]+)\(/.exec(l); if (!m) return;
    let j = i + 1; while (j < lines.length && !/^(async )?function |^const |^let |^\/\/ /.test(lines[j])) j++;
    let k = m[1], c = 1; while (out[k] !== undefined) k = m[1] + '#' + (++c);
    out[k] = lines.slice(i, j).join('\n');
  });
  return out;
}
// The lines the Hierarchy tab (1.7.0) adds or changes outside its functions: its CSS, its screen, its tab and view, its texts
// and its block. tests/hierarchy.test.js checks what they hold.
function hierarchyLines(lines) {
  const out = new Set(), span = (a, b) => { if (a >= 0 && b >= a) for (let k = a; k <= b; k++) out.add(k); };
  const at = p => lines.findIndex(l => l.startsWith(p)), atT = p => lines.findIndex(l => l.trim().startsWith(p));
  span(at('/* hierarchy (1.7.0) */'), at('/* after-session check-in */') - 1);
  span(at('<div class="sc" id="hi-choice"'), at('<div class="sc" id="ci-screen"') - 1);
  span(atT('<button class="dashboard-tab" id="dash-tab-hier"'), atT('<button class="dashboard-tab" id="dash-tab-hier"'));
  span(atT('<div class="dashboard-view" id="dash-view-hier"'), atT('<div class="dashboard-view" id="dash-view-hier"') + 2);
  span(at('const HI_TXT='), at('// END HIERARCHY'));
  return out;
}
// The stylesheet, whole (at-rules included), as it was, except that for the buttons 1.7.2 brought to one look (listed
// below) their font, size, spacing, corners and padding are taken out, and a rule left with nothing else drops out. So
// nothing that lays out, shows or hides anything a session uses can change unseen. The Hierarchy's own block is left out.
const LOOK = /^(font-family|font-size|letter-spacing|border-radius|padding)$/;
const LOOK_SEL = new Set(['.mood-go', '.mood-skip', '.mood-step', '.mood-tag', '.ci-band', '.del-btn', '.ws-mis', '#saved-clear,#saved-restore', '#bk-set']);
// 1.7.2 removed style rules that nothing used: they leave the hash, and the check below shows nothing in the app names them
const DEAD_SEL = new Set(['.mood-grid', '.mood-btn', '.mood-btn:active', '.btn-row', '#racine-panel', '.racine-back', '.racine-calib-flips', '.racine-calib-flips.show',
  '.shoot-star', '.shoot-trail', '.shoot-trail.in', '.about-link', '.about-link:active', '.faq-footer', '.faq-footer-lbl', '.hinge-word',
  '.fm-block', '.fm-line', '.fm-you', '.fm-em', '.fm-eq', '.fm-sub']);
const DEAD_KF = ['breathe', 'wordIn'];
function deadLine(l) { const m = /^([^{@]+)\{[^{}]*\}$/.exec(l); return (m && DEAD_SEL.has(m[1])) || DEAD_KF.some(k => l.startsWith('@keyframes ' + k + '{')); }
function cssCore(lines) {
  const a = lines.findIndex(l => l === '<style>'), b = lines.findIndex(l => l === '</style>'), hi = hierarchyLines(lines);
  const css = lines.slice(a + 1, b).filter((l, i) => !hi.has(a + 1 + i) && !deadLine(l)).join('\n');
  return css.replace(/([^{}]*)\{([^{}]*)\}/g, (m, sel, body) => { const s = sel.trim(); if (!LOOK_SEL.has(s)) return s + '{' + body + '}';
    const rest = body.split(';').filter(d => d.trim() && !LOOK.test(d.slice(0, d.indexOf(':')).trim())).join(';'); return rest ? s + '{' + rest + '}' : ''; }).replace(/\s+/g, ' ');
}
function styleLines(lines) { const a = lines.findIndex(l => l === '<style>'), b = lines.findIndex(l => l === '</style>'), out = new Set(); for (let k = a; k <= b; k++) out.add(k); return out; }
function block(lines, from, to) {
  const a = lines.findIndex(l => l.startsWith(from)), b = lines.findIndex(l => l.startsWith(to));
  assert(a >= 0 && b > a, from + ' block not found'); return lines.slice(a, b + 1);
}
function storage(limit) {
  const m = new Map();
  return { getItem: k => m.has(k) ? m.get(k) : null, removeItem: k => m.delete(k), seed: (k, v) => m.set(k, String(v)),
    setItem: (k, v) => { v = String(v); if (limit && v.length > limit) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } m.set(k, v); } };
}
function load(file) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8'), lines = html.split('\n'), F = functions(lines);
  const raw = block(lines, '// PRESS-BY-PRESS LOG (1.5.0)', '// END PRESS-BY-PRESS LOG').join('\n') + '\n' + block(lines, '// PRESS-BY-PRESS EVENTS (1.6.0)', '// END PRESS-BY-PRESS EVENTS').join('\n');
  const ci = block(lines, '// CHECK-IN (after the session)', '// END CHECK-IN').join('\n');
  const c = lines.findIndex(l => l.startsWith('const _CSV_HEADER')), d = lines.findIndex(l => l.startsWith('async function _v3kDeriveKey('));
  const pre = 'var localStorage=__ls,CFG={ci:true,privacy:true},document={getElementById:()=>null,querySelectorAll:()=>[]};function saveCFG(){}function esc(s){return String(s);}' +
    'function misreadSet(){return new Set();}function loadWordNotes(){return{};}function saveWordNotes(){}var MOTOR_TRIALS=8;' +
    'var responses=[],_rawT0=0,_rawWall=0,_rawDrops=[],_rawEv=[],_rawVp="",_motor={trials:[]},_testActive=true,_paused=false,__now=0,engine={shownCount:0,earnedWords:new Set(),reason:{}};' +
    'var innerWidth=400,innerHeight=800,__rz=[];function nowMs(){return __now;}function addEventListener(t,h){if(t==="resize")__rz.push(h);}';
  const post = '\nreturn {rawLog,_rawDrop,rawEvents,_rawStray,_rawMark,_rawEnd,_rawXY,_sessionsToCSV,_csvToSessions,_csvParseLine,set:o=>{if("responses" in o)responses=o.responses;if("engine" in o)engine=o.engine;if("t0" in o){_rawT0=o.t0;_rawWall=o.wall;}if("drops" in o)_rawDrops=o.drops;if("ev" in o)_rawEv=o.ev;if("vp" in o)_rawVp=o.vp;if("motor" in o)_motor=o.motor;if("now" in o)__now=o.now;if("paused" in o)_paused=o.paused;if("active" in o)_testActive=o.active;if("resize" in o){innerWidth=o.resize[0];innerHeight=o.resize[1];__rz.forEach(h=>h());}}};';
  const ls = storage();
  const api = new Function('__ls', pre + ci + '\n' + raw + '\n' + lines.slice(c, d).join('\n') + post)(ls);
  return { html, lines, F, raw, ci, api };
}
// storage-full behaviour, with saveSession as shipped
function saver(F, limit) {
  const ls = storage(limit), toasts = [];
  const fn = new Function('__ls', '__t', 'var localStorage=__ls,LS_KEY="k",LS_FULL="f",CFG={privacy:true},_storeFull=false;' +
    'function loadSessions(){try{return JSON.parse(localStorage.getItem(LS_KEY)||"[]");}catch(e){return[];}}function shareSessions(){}' +
    'function showCopyToast(m){__t.push(m);}function storeFull(){__t.push("FULL");}var SESSION_CAP=1000;' + F.saveSession + '\nreturn saveSession;')(ls, toasts);
  return { save: fn, ls, toasts, all: () => JSON.parse(ls.getItem('k') || '[]') };
}

const langs = {};
for (const file of Object.keys(FROZEN)) {
  const T = file + ': ', X = FROZEN[file];
  const L = langs[file] = load(file), { lines, F, api } = L;
  // what must not move
  ok(h16(block(lines, '// WARRINER:', 'function isConflict(').slice(0, -1).join('\n')) === X.engine, T + 'the engine is not byte for byte 1.3.4');
  for (const f of ['buildSessionData', 'shareBuild', 'loadOf']) ok(h16(F[f]) === X[f], T + f + ' is not as in 1.3.4');
  ok(h16(F.computeResults) === X.computeResults, T + 'computeResults (the session\'s numbers) is not as in 1.4.0');
  ok(h16(L.ci) === X.checkin, T + 'the check-in is not as in 1.4.0');
  const HI = n => /^_?hi[A-Z]|^renderHierarchy$/.test(n.split('#')[0]);   // the Hierarchy tab's own functions (1.7.0), all new
  const rest = Object.keys(F).filter(n => !(n.split('#')[0] in CHANGED) && !HI(n)).sort().map(n => n + '\n' + F[n]).join('\n');
  ok(h16(rest) === X.rest, T + 'a function outside the list of changed ones moved');
  ok(Object.keys(CHANGED).every(n => n in F), T + 'every changed function is there');
  ok(/APP_VERSION='1\.([6-9]|\d\d)\./.test(L.html), T + 'version 1.6.0 or later');
  // where the log's raw values are taken
  ok(F.rec.includes('hold:inp.hold,on:Math.round(window._wt-_rawT0),xy:_rawXY(inp)}'), T + 'each answer keeps its hold, its clock and where it landed');
  ok(F.rec.includes("if(blocked){const _q=!!(dir&&currentWord&&_awaiting&&!_paused);if(_q)_queuedTap=dir;if(dir)_rawStray(_q?'q':'b',t0,_lastInput);_lastInput=null;return;}if(!currentWord||!_awaiting){if(dir)_rawStray('i',t0,_lastInput);return;}"), T + 'presses that answer nothing are logged, then dropped as before');
  ok(F._motorRec.includes("if(blocked||!_awaiting||!currentWord){if(dir)_rawStray('m',t0,_lastInput);return;}") && F._motorRec.includes('hold,on:Math.round(window._wt-_rawT0),xy:_xy,r0:_rawT0});'), T + 'thumb check logged');
  ok(F.openPause.includes("return;_rawMark('P');") && F.resumeTest.startsWith("function resumeTest(){_rawEnd('P','r');") && F.pauseToResults.startsWith("function pauseToResults(){_rawEnd('P','e');"), T + 'pause screen logged');
  ok(F._mouseRec.includes("_lastInput={type:'mouse',hold:null,x:e.clientX,y:e.clientY};"), T + 'mouse position kept');
  ok(F.doBreak.includes("_rawMark('B');") && F.doBreak.includes("_rawEnd('B');\n    _postBreak=true;"), T + 'breaks logged');
  ok(lines.filter(l => l.includes("_lastInput={type:'tap',hold:Math.round(_evTime(e)-_tDown),x:_tx,y:_ty,lx:x1,ly:y1};")).length === 1 && lines.filter(l => l.includes("if(absDx>=40&&absDx>absDy*1.2){_rawStray('w',_tDown,{type:'swipe',x:_tx,y:_ty,lx:x1,ly:y1});return;}")).length === 1, T + 'touch position kept; swipe logged, still not an answer');
  ok(F.showResults.includes('_lastSessionData=buildSessionData(R);try{_lastSessionData.raw=rawLog();}catch(e){}'), T + 'log attached after the record is built');
  ok(F.resumeTest.includes('_pausedDrops++;if(!_motor.active)_rawDrop(currentWord[0],window._wt);') && F.renderWord.includes('_rawDrop(currentWord[0],null)'), T + 'pause drops logged, never the thumb-check arrow');
  ok(F.pauseToResults.startsWith("function pauseToResults(){_rawEnd('P','e');_rawEnd('B');if(_awaiting&&currentWord&&!_motor.active)_rawDrop(currentWord[0],window._wt);"), T + 'ending early from the pause logs the word on screen');
  ok(F.saveSession.includes('attempt<=2*s.length;'), T + 'storage full: enough tries to strip every log and every answer list');
  // top-level lines outside functions (listeners, consts, lets) are as in 1.4.0 but for the version, the CSV header and the clock origin
  const inFn = new Set(); lines.forEach((l, i) => { if (/^(?:async )?function [\w$]+\(/.test(l)) { let j = i + 1; while (j < lines.length && !/^(async )?function |^const |^let |^\/\/ /.test(lines[j])) j++; for (let k = i; k < j; k++) inFn.add(k); } });
  const r0 = lines.findIndex(l => l.startsWith('// PRESS-BY-PRESS LOG (1.5.0)')), r1 = lines.findIndex(l => l.startsWith('// END PRESS-BY-PRESS LOG'));
  const e0 = lines.findIndex(l => l.startsWith('// PRESS-BY-PRESS EVENTS (1.6.0)')), e1 = lines.findIndex(l => l.startsWith('// END PRESS-BY-PRESS EVENTS'));
  const hiOut = hierarchyLines(lines), stOut = styleLines(lines);
  ok(h16(cssCore(lines)) === X.css, T + 'the stylesheet changed beyond how text and buttons look');
  { const a = lines.findIndex(l => l === '<style>'), b = lines.findIndex(l => l === '</style>'), out = lines.slice(0, a).concat(lines.slice(b + 1)).join('\n'), all = lines.join('\n');
    const names = [...DEAD_SEL].flatMap(x => x.split(/[.:#]/).filter(n => n && !['active', 'show', 'in'].includes(n)));
    ok(names.every(n => !new RegExp('(?<![\\w-])' + n + '(?![\\w-])').test(out)) && DEAD_KF.every(k => !all.includes(k)) && !lines.some(deadLine), T + 'the removed style rules: gone, and nothing in the app names them'); }
  // 1.7.1: the home menu's TEST button opens the choice screen (word session or Hierarchy); the only change to that line
  ok(lines.filter(l => l === '    <button class="sbtn" onclick="hiChoiceOpen()">TEST</button>').length === 1 && !lines.some(l => l.includes('onclick="startFromMenu()"')), T + 'TEST opens the choice screen');
  const between = lines.map(l => l === '    <button class="sbtn" onclick="hiChoiceOpen()">TEST</button>' ? '    <button class="sbtn" onclick="startFromMenu()">TEST</button>' : l).filter((l, i) => !inFn.has(i) && !(i >= r0 && i <= r1) && !(i >= e0 && i <= e1) && !hiOut.has(i) && !stOut.has(i) && l.trim() !== '' && !/^\s*\/\//.test(l) && !/APP_VERSION=|^const _CSV_HEADER|^let _rawT0=|^\s*if\(absDx>=40&&absDx>absDy\*1\.2\)|^\s*_lastInput=\{type:'tap',hold:Math\.round\(_evTime\(e\)-_tDown\)/.test(l));
  ok(h16(between.join('\n')) === X.between, T + 'a top-level line outside the functions moved');
  ok(/_rawT0=nowMs\(\);_rawWall=Date\.now\(\);_rawDrops=\[\];/.test(F._launchCalibrationCore), T + 'clock origin set at launch');
  // nothing reads the log back: only these functions name it (misreadSet's own cache has a .raw of its own, as in 1.4.0)
  const USERS = ['misreadSet', 'saveSession', '_launchCalibrationCore', 'resumeTest', 'pauseToResults', 'openPause', 'doBreak', '_motorRec', 'rawEvents', '_rawXY', '_rawXYs', '_rawAt', '_rawStray', '_rawMark', '_rawEnd', 'renderWord', 'rec', '_rawDrop', 'rawLog', 'showResults', '_sessionsToCSV', '_csvToSessions'];
  ok(Object.keys(F).filter(n => /\.raw\b|rawLog\(|rawEvents\(|_raw[A-Z]\w*/.test(F[n])).sort().join() === USERS.slice().sort().join(), T + 'the log is named somewhere unexpected');
  ok(!/\.raw\b/.test(F.computeResults + F.buildSessionData + F.shareBuild + F.loadOf + L.ci), T + 'no scoring, share or check-in code reads it');

  // the log, from made-up answers: 3 warm-ups, a timeout, a queued tap, an engine-served word, a key press, a break, a drop at a pause
  const R = (word, idx, o) => Object.assign({ word, direction: 'pos', rt: 600, timeout: false, injected: false, queued: false, postBreak: false, idx, input: 'tap', hold: 110, on: idx * 1500, xy: [750, 600] }, o);
  const responses = [R('bond', 1), R('loss', 2, { direction: 'neg', rt: 810, hold: 140, xy: [240, 612, 251, 610] }), R('home', 3), R('void', 4, { direction: null, rt: 2000, timeout: true, input: null, hold: null, xy: null }),
    R('kin', 5, { queued: true, rt: 250, hold: null }), R('loyal', 6, { injected: true }), R('cage', 8, { direction: 'neg', input: 'key', hold: null, postBreak: true, xy: null })];
  const eng = { shownCount: 7, earnedWords: new Set(['loyal', 'faith']), reason: { loyal: 'a', faith: 'f' } };
  api.set({ responses, engine: eng, t0: 1000, wall: Date.parse('2026-12-21T16:00:00.000Z'), drops: [] });
  api._rawDrop('faith', 1000 + 9600);
  const log = api.rawLog();
  ok(log.v === 2 && log.t0 === Date.parse('2026-12-21T16:00:00.000Z'), T + 'log version and wall-clock origin');
  const E = log.log.split('|');
  ok(E.length === 8, T + 'one entry per word served, the dropped one included');
  ok(E.map(e => e.split(':')[0]).join() === 'bond,loss,home,void,kin,loyal,faith,cage', T + 'in the order served');
  ok(E[0] === 'bond:p:600:110:t:1500:::750:600::' && E[1] === 'loss:n:810:140:t:3000:::240:612:251:610', T + 'warm-ups kept, with hold, clock, where the press went down and lifted');
  ok(E[3] === 'void::::' + ':6000::::::', T + 'an unanswered word: no answer, no time, no position');
  ok(E[4] === 'kin:p:250::t:7500::q:750:600::' && E[5] === 'loyal:p:600:110:t:9000:a::750:600::', T + 'queued tap flagged, engine reason kept');
  ok(E[6] === 'faith:::::9600:f:x::::' && E[7] === 'cage:n:600::k:12000::b::::', T + 'dropped at a pause; key press after a break, no position');
  ok(E.every(e => e.split(':').length === 12), T + 'twelve fields per entry; the first eight as in 1.5.0');
  // events: thumb check, a stray, a swipe, a break, a pause that resumed, one that ended the session
  const mot = { trials: [{ side: 'pos', dir: 'pos', rt: 410, ok: true, hold: 95, on: 300, xy: [820, 590, 830, 588], r0: 1000 }, { side: 'neg', dir: null, rt: null, ok: false, hold: null, on: 900, xy: null, r0: 1000 },
    { side: 'neg', dir: 'neg', rt: 380, ok: true, hold: 90, on: 700, xy: [100, 500, 100, 500], r0: 5 }] };   // the last one is from an earlier session
  api.set({ ev: [], motor: mot, vp: '400x800', now: 1000 + 1200 });
  api._rawStray('b', 1000 + 1100, { type: 'tap', x: 200, y: 400 });
  api._rawStray('w', 1000 + 1150, { type: 'swipe', x: 40, y: 80, lx: 160, ly: 84 });
  api.set({ now: 1000 + 15000 }); api._rawMark('B'); api.set({ now: 1000 + 20000, resize: [800, 400] }); api.set({ resize: [800, 400] }); api.set({ now: 1000 + 25000 }); api._rawEnd('B');
  api.set({ now: 1000 + 30000 }); api._rawMark('P'); api.set({ paused: true }); api._rawStray('b', 1000 + 31000, { type: 'tap', x: 0, y: 0 }); api.set({ paused: false, now: 1000 + 34000 }); api._rawEnd('P', 'r');
  api.set({ now: 1000 + 40000 }); api._rawMark('P'); api.set({ now: 1000 + 41000 }); api._rawEnd('P', 'e'); api._rawEnd('P', 'r');
  api.set({ active: false }); api._rawStray('b', 1000 + 50000, { type: 'tap', x: 1, y: 1 }); api._rawMark('B'); api.set({ active: true });
  const log2 = api.rawLog();
  same0(T + 'events in time order, each as recorded', log2.ev.split('|'), ['M:p:p:410:95:300:820:590:830:588', 'M:n::::900::::', 'S:1100:b:t:500:500::', 'S:1150:w:s:100:100:400:105', 'B:15000:25000', 'V:20000:800x400', 'P:30000:34000:r', 'S:31000:p:t:0:0::', 'P:40000:41000:e']);
  ok(log2.vp === '400x800' && log2.log === log.log, T + 'screen size kept; the log itself unchanged by events');
  ok(responses.every(r => !('drop' in r)) && responses[3].rt === 2000, T + 'building the log changes no answer');

  // CSV round trip, with an older session that has none of the new fields
  const t0 = Date.parse('2026-12-21T16:05:00Z');
  const S = [{ ts: t0, n: 100, pos: 60, neg: 40, cfl: 3, rt: 700, vad: [60, 50, 55], maxRt: 2000, rec: 7, app: '1.5.0', pool: 'abcd1234', resp: [['bond', 1, 640, 0]],
    warm: 4, queued: 1, paused: 1, carry: { pct: 6, nSame: 50, nSwitch: 45 }, drift: { rtFirst: 690, rtLast: 640, yesFirst: 62, yesLast: 58 }, raw: log2 },
    { ts: t0 - 864e5, n: 90, pos: 50, neg: 40, cfl: 2, rt: 720, vad: [55, 50, 50], maxRt: 2000, rec: 6, resp: [['loss', 0, 800, 0]] }];
  const csv = api._sessionsToCSV(S), lns = csv.split('\n'), head = api._csvParseLine(lns[0]);
  const NEW = ['warm', 'queued', 'paused', 'carry_pct', 'carry_same', 'carry_switch', 'drift_rt_first', 'drift_rt_last', 'drift_yes_first', 'drift_yes_last', 'raw_v', 'raw_t0', 'raw', 'raw_ev', 'raw_vp'];
  ok(head.slice(head.indexOf('pool_hash') + 1, head.indexOf('pool_hash') + 1 + NEW.length).join() === NEW.join() && head[head.length - 1] === 'ci_events', T + 'new columns after pool_hash, check-in columns still last');
  ok(lns.slice(1).every(l => api._csvParseLine(l).length === head.length), T + 'every row as wide as the header');
  const col = (row, name) => api._csvParseLine(lns[1 + row])[head.indexOf(name)];
  ok(col(0, 'raw') === log2.log && col(0, 'raw_v') === '2' && col(0, 'raw_t0') === '2026-12-21T16:00:00.000Z' && col(0, 'raw_ev') === log2.ev && col(0, 'raw_vp') === '400x800', T + 'the log and its events exported as recorded');
  ok(col(0, 'warm') === '4' && col(0, 'queued') === '1' && col(0, 'paused') === '1' && col(0, 'carry_pct') === '6' && col(0, 'drift_yes_last') === '58', T + 'saved engine state exported');
  ok(col(0, 'app_version') === '1.5.0' && col(0, 'pool_hash') === 'abcd1234', T + 'version and pool fingerprint on the row');
  ok(NEW.every(c => col(1, c) === '') && col(1, 'app_version') === '', T + 'an older session: the new columns are empty, nothing filled in');
  const back = api._csvToSessions(csv);
  for (const k of ['warm', 'queued', 'paused', 'carry', 'drift', 'raw']) ok(JSON.stringify(back[0][k]) === JSON.stringify(S[0][k]), T + k + ' reads back exactly');
  ok(['warm', 'queued', 'paused', 'carry', 'drift', 'raw'].every(k => !(k in back[1])), T + 'an older session reads back without them');
  // a file from before 1.5.0 still imports
  const cut = [head.indexOf('pool_hash') + 1, head.indexOf('pool_hash') + 1 + NEW.length];
  const oldCsv = lns.map(l => { const f = api._csvParseLine(l); f.splice(cut[0], NEW.length); return f.map(v => /[",]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(','); }).join('\n');
  const ob = api._csvToSessions(oldCsv);
  ok(ob.length === 2 && !('raw' in ob[0]) && ob[0].app === '1.5.0', T + 'an export without the new columns imports as before');
  // a 1.5.0 export (log v1, no event columns) reads back as v1, without events
  const v1 = lns.map((l, i) => { const f = api._csvParseLine(l); const hi = head.indexOf('raw_ev'); f.splice(hi, 2); if (i === 1) { f[head.indexOf('raw_v')] = '1'; f[head.indexOf('raw')] = log.log.split('|').map(e => e.split(':').slice(0, 8).join(':')).join('|'); } return f.map(v => /[",]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(','); }).join('\n');
  const b1 = api._csvToSessions(v1)[0];
  ok(b1.raw.v === 1 && !('ev' in b1.raw) && !('vp' in b1.raw) && b1.raw.log.split('|')[0] === 'bond:p:600:110:t:1500::', T + 'a 1.5.0 log reads back as it was');

  // import cap
  ok(!/\.slice\(0, ?200\)/.test(L.html) && (L.html.match(/\.slice\(0, SESSION_CAP\)/g) || []).length === 2 && /const SESSION_CAP=1000;/.test(L.html), T + 'import keeps SESSION_CAP (1000), not 200');

  // storage full: the oldest session's log goes first, then the others', then word-by-word answers as before
  const big = 'x'.repeat(4000);
  const mk = (ts, withRaw) => Object.assign({ ts, resp: [['w', 1, 600, 0]] }, withRaw ? { raw: { v: 1, t0: ts, log: big } } : {});
  { const sv = saver(F, 9500); sv.ls.setItem('k', JSON.stringify([mk(3, true), mk(2, true)])); sv.save(mk(4, true));
    const a = sv.all(); ok(a.length === 3 && !a[2].raw && a[1].raw && a[0].raw && a.every(x => x.resp), T + 'storage full: the oldest log goes first, answers stay');
    ok(sv.toasts.length === 1 && sv.toasts[0] !== 'FULL', T + 'storage full: says the log went, not the answers'); }
  { const sv = saver(F, 3000); sv.ls.setItem('k', JSON.stringify([mk(3, false)])); sv.save(mk(4, true));
    const a = sv.all(); ok(a.length === 2 && !a[0].raw && !a[1].raw && a[0].resp && a[1].resp, T + 'storage full: the new session\'s log goes before any answers'); }
  { const sv = saver(F, 50); sv.ls.setItem('k', JSON.stringify([mk(3, false)])); sv.save(mk(4, false));
    ok(sv.toasts[0] === 'FULL' && !sv.all()[1].resp, T + 'with no logs left, word-by-word answers go as before'); }
  { // every log and some answer lists have to go: still saved, never lost without a word
    const med = 'y'.repeat(300), mk2 = ts => ({ ts, resp: med, raw: { v: 1, t0: ts, log: med } }), init = [mk2(3), mk2(2), mk2(1)];
    const full = JSON.stringify([mk2(4)].concat(init)).length;
    for (const cut of [100, 700, 1300, 1500, 1900, 2300]) { const sv = saver(F, full - cut); sv.ls.seed('k', JSON.stringify(init)); sv.save(mk2(4));
      const a = sv.all(); ok(a.some(x => x.ts === 4) || sv.toasts.some(t => /not saved|non enregistr/.test(t)), T + 'storage full (' + cut + '): saved, or says it was not'); } }
}
const [en, fr] = [langs['v3ktor_eng.html'], langs['v3ktor_fr.html']];
ok(en.raw === fr.raw, 'the same log code in English and French');
for (const f of ['rec', 'resumeTest', 'renderWord', 'showResults', '_launchCalibrationCore']) ok(/_raw|rawLog/.test(en.F[f]) && /_raw|rawLog/.test(fr.F[f]), f + ': both languages log');
ok(en.lines.find(l => l.startsWith('const _CSV_HEADER')) === fr.lines.find(l => l.startsWith('const _CSV_HEADER')), 'the same CSV header in English and French');
console.log(`raw: ok (${checks} checks, English and French)`);
