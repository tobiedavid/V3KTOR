// The adaptive engine, read out of the shipped app files (English and French) and run with a seeded, made-up responder.
// Checks what the export's ENGINE DISCLOSURE tells a reader about the engine:
//   · an engine-served word comes at least INJECT_GAP words after the answer that earned it (unless the cold pool is spent);
//   · no engine-served word was met earlier in the same sitting (the cold pool's own rule);
//   · the pivot follows refusals in a row;
//   · dark probes are at least twenty words apart;
//   · warm-up answers (the first three words) never trigger a fast pull;
//   · a session still has its planned length and no word twice.
// Run: node tests/engine.test.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..');

function loadEngine(file) {
  const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
  const a = lines.findIndex(l => l.startsWith('// WARRINER:'));
  const b = lines.findIndex(l => l.startsWith('function isConflict('));
  assert(a > 0 && b > a, file + ': engine block not found');
  const pre = 'var CFG={pressure:false,maxRt:2000};function getMaxRT(){return 2000;}var __S=[];function loadSessions(){return __S;}' +
    'var SITTING_GAP=2*3600e3,_currentEvents=[],_currentState=null,LOAD_TAGS=new Set();';
  const post = '\nreturn {engine,initEngine,getNextWord,onResponse,WORD_MAP,INJECT_GAP,setSessions:s=>{__S=s;},CFG};';
  return new Function(pre + lines.slice(a, b).join('\n') + post)();
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const WARMUP = 3;
// One session. pNo: chance of a no; with lexicon, a no is likelier on a word the crowd rates negative.
function play(E, seed, { total = 120, pNo = 0.35, lexicon = false } = {}) {
  const R = rng(seed); Math.random = R;
  E.initEngine(total);
  const log = [], earnedAt = {};
  let w;
  while ((w = E.getNextWord())) {
    const k = E.engine.shownCount, coldLeft = E.engine.initialIdx < E.engine.initialPool.length;
    const wo = E.WORD_MAP[w[0]];
    const yes = lexicon ? R() < (wo.v > 0.5 ? 0.85 : 0.25) : R() > pNo;
    const rt = Math.round(Math.exp(Math.log(800) + 0.6 * (R() + R() + R() - 1.5)));
    const inj = E.engine.earnedWords.has(w[0]);
    const before = new Set([...E.engine.queue, ...E.engine.priority].map(x => x[0]));
    log.push({ k, w: w[0], inj, why: inj ? E.engine.reason[w[0]] : 'c', yes, rt, coldLeft, trig: inj ? earnedAt[w[0]] : null });
    // the app feeds warm-up answers in at the window's length (see rec); do the same
    E.onResponse(w[0], yes ? 'pos' : 'neg', k > WARMUP ? rt : 2000);
    [...E.engine.queue, ...E.engine.priority].forEach(x => { if (!before.has(x[0]) && earnedAt[x[0]] == null) earnedAt[x[0]] = k; });
  }
  return log;
}
let checks = 0;
for (const file of ['v3ktor_eng.html', 'v3ktor_fr.html']) {
  const E = loadEngine(file);
  const now = Date.now();
  for (let seed = 1; seed <= 200; seed++) {
    // half the runs have a session earlier in the same sitting (one hour ago), and one from last week
    const earlier = seed % 2 ? [] : Object.keys(E.WORD_MAP).filter((_, i) => i % 5 === seed % 5).slice(0, 110);
    const old = Object.keys(E.WORD_MAP).filter((_, i) => i % 7 === 0).slice(0, 110);
    E.setSessions([{ ts: now - 3600e3, mode: 'standard', resp: earlier.map(x => [x, 1, 700, 0]) }, { ts: now - 7 * 864e5, mode: 'standard', resp: old.map(x => [x, 0, 700, 0]) }].filter(s => s.resp.length));
    const log = play(E, seed, { pNo: [0.15, 0.35, 0.5][seed % 3], lexicon: seed % 4 === 0 });
    const tag = `${file} seed ${seed}`;
    assert.strictEqual(log.length, 120, tag + ': planned length');
    assert.strictEqual(new Set(log.map(r => r.w)).size, log.length, tag + ': a word twice');
    const earlierSet = new Set(earlier);
    log.forEach((r, i) => {
      if (!r.inj) return;
      if (r.coldLeft) assert(r.k - r.trig - 1 >= E.INJECT_GAP, `${tag}: ${r.why} word "${r.w}" served ${r.k - r.trig - 1} words after its trigger`);
      assert(!earlierSet.has(r.w), `${tag}: engine served "${r.w}", met earlier in the sitting`);
      assert(r.trig > WARMUP || r.why === 'v' || r.why === 'l', `${tag}: a warm-up answer triggered a fast pull ("${r.w}")`);
      if (r.why === 'v') { const t = r.trig - 1; assert(log[t].yes === false && log[t - 1].yes === false && log[t - 2].yes === false, `${tag}: pivot without three refusals in a row`); }
      checks++;
    });
    const probes = log.filter(r => r.why === 'l').map(r => r.trig);
    for (let i = 1; i < probes.length; i++) assert(probes[i] - probes[i - 1] >= 20, `${tag}: dark probes triggered ${probes[i] - probes[i - 1]} words apart`);
  }
}
console.log(`engine: ok (${checks} engine-served words checked, English and French)`);
