// The after-session check-in (1.4.0), read out of the shipped app files (English and French) and run with a made-up browser storage.
// Checks that it adds data and changes nothing else:
//   · the engine, the saved session record, the shared summary and the load classes are byte for byte as in 1.3.4;
//   · the check-in has its own store, one record per saved session, written once and completed once, never rewritten;
//   · a deleted session takes its check-in with it;
//   · the CSV export carries every raw value (one column each, plus the packed raw log), and empty cells for sessions without one;
//   · the CSV import gives back exactly the records it was exported from, and never replaces one already there;
//   · Skip leaves the answer columns empty but keeps what was touched in ci_raw.
// Run: node tests/checkin.test.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };

// 1.3.4, as merged (V3KTOR PR #20). If one of these has to change, it is a change to how words are served or what a session
// saves, and it needs its own reason (the data rules: the engine is left as it is; raw data is never touched).
const FROZEN = {
  'v3ktor_eng.html': { engine: '9263fb9f8d61c4fc', buildSessionData: '0e0c2f9375c45aed', shareBuild: '46165ff0ec8a53f7', loadOf: '8bfc3f4cf29fc107' },
  'v3ktor_fr.html': { engine: 'ce22165dfa49b9bb', buildSessionData: '0e0c2f9375c45aed', shareBuild: '46165ff0ec8a53f7', loadOf: '5a71e602c11547ec' },
};
const h16 = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
function fnText(lines, name) {
  const i = lines.findIndex(l => l.startsWith('function ' + name + '('));
  assert(i >= 0, name + ' not found');
  let j = i + 1; while (j < lines.length && !/^function |^const |^let |^\/\/ /.test(lines[j])) j++;
  return lines.slice(i, j).join('\n');
}
function storage() {
  const m = new Map();
  return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size; }, key: i => [...m.keys()][i] };
}
function load(file) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8'), lines = html.split('\n');
  const a = lines.findIndex(l => l.startsWith('// CHECK-IN (after the session)')), b = lines.findIndex(l => l.startsWith('// END CHECK-IN'));
  const c = lines.findIndex(l => l.startsWith('const _CSV_HEADER')), d = lines.findIndex(l => l.startsWith('async function _v3kDeriveKey('));
  assert(a > 0 && b > a && c > 0 && d > c, file + ': check-in or CSV block not found');
  const pre = 'var localStorage=__ls,CFG={ci:true},document={getElementById:()=>null,querySelectorAll:()=>[]};function saveCFG(){}function esc(s){return String(s);}' +
    'function misreadSet(){return new Set();}function loadWordNotes(){return{};}function saveWordNotes(){}var MOTOR_TRIALS=8;';
  const post = '\nreturn {ciLoad,ciAdd,ciComplete,ciForget,ciAfterSession,ciAdopt,ciFromCsv,ciCsvCells,CI_CSV_COLS,CI_KEY,CI_ROWS,_sessionsToCSV,_csvToSessions,_CSV_HEADER,_csvParseLine,_ciDone:ciDone,CFG};';
  const ls = storage();
  const api = new Function('__ls', pre + lines.slice(a, b + 1).join('\n') + '\n' + lines.slice(c, d).join('\n') + post)(ls);
  return { html, lines, api, ls };
}
// A few made-up sessions, newest first, with the fields the CSV writes.
function sessions(t0) {
  return [0, 1, 2].map(i => ({ ts: t0 - i * 864e5, mood: 'calm', n: 100, pos: 60, neg: 40, cfl: 3, rt: 700, vad: [60, 50, 55], maxRt: 2000, rec: 7, app: '1.4.0', pool: 'abcd1234',
    resp: [['bond', 1, 640, 0], ['loss', 0, 810, 1, 'l']] }));
}
const langs = {};
for (const file of Object.keys(FROZEN)) {
  const T = file + ': ';
  const { lines, api, ls } = langs[file] = load(file);
  // nothing that serves words, saves a session, shares it, or classes its load has moved
  const L0 = lines.findIndex(l => l.startsWith('// WARRINER:')), L1 = lines.findIndex(l => l.startsWith('function isConflict('));
  ok(h16(lines.slice(L0, L1).join('\n')) === FROZEN[file].engine, T + 'the engine is not byte for byte 1.3.4');
  for (const f of ['buildSessionData', 'shareBuild', 'loadOf']) ok(h16(fnText(lines, f)) === FROZEN[file][f], T + f + ' is not as in 1.3.4');
  // outside the check-in block, only its own buttons and these calls name it: delete, Escape, end of session, CSV out (2), CSV in, import (2)
  const outside = lines.filter((l, i) => (i < lines.findIndex(x => x.startsWith('// CHECK-IN (after the session)')) || i > lines.findIndex(x => x.startsWith('// END CHECK-IN'))) && /\bci[A-Z_]\w*\(|CI_KEY|_CI_FROM_CSV/.test(l));
  ok(outside.length === 11, T + 'the check-in is called from more places than expected: ' + outside.length);
  ok(api.CI_KEY === (file === 'v3ktor_fr.html' ? 'tc_ci_fr_v1' : 'tc_ci_en_v1') && api.CI_KEY.startsWith('tc_'), T + 'store key');

  const t0 = Date.parse('2026-12-20T18:30:00Z'), S = sessions(t0);
  // the record: written once when the session is saved; with the screen missing (or the switch off), shown stays null
  let after = 0;
  api.ciAfterSession(S[0], () => after++);
  let r = api.ciLoad()[0];
  ok(after === 1 && r.ts === S[0].ts && r.shown === null && r.ci === null && r.v === 1, T + 'a record per saved session, next called once');
  ok(r.tz === -new Date(S[0].ts).getTimezoneOffset(), T + 'time zone: local minus UTC');
  ok(api.ciAdd({ v: 1, ts: S[0].ts, start: 1, tz: 0, shown: 5, ci: null }) === false && api.ciLoad()[0].shown === null, T + 'a second record for the same session is refused');
  // answers, written once
  const rows = {}; api.CI_ROWS.forEach((k, i) => rows[k] = i === 2 ? [null, 0, null] : [i * 180, i + 1, 900 + i * 400]);
  const ci = { skip: 0, done: S[0].ts + 41000, rows, sleep: [2, 1, 5200], ev: [['job_off', '2026-12-19', S[0].ts + 30000, ''], ['other', '2026-12-20', S[0].ts + 35000, 'truck broke']] };
  // give the record a shown time and a start, as the screen would
  { const a = api.ciLoad(); a[0].shown = S[0].ts + 120; a[0].start = S[0].ts - 600000; ls.setItem(api.CI_KEY, JSON.stringify(a)); }
  ok(api.ciComplete(S[0].ts, ci) === true, T + 'answers written');
  ok(api.ciComplete(S[0].ts, Object.assign({}, ci, { skip: 1 })) === false && api.ciLoad()[0].ci.skip === 0, T + 'answers never rewritten');
  // a skipped check-in on the second session, with one row touched before Skip; none at all on the third (an older session)
  api.ciAdd({ v: 1, ts: S[1].ts, start: S[1].ts - 500000, tz: -420, shown: S[1].ts + 90, ci: null });
  const rows2 = {}; api.CI_ROWS.forEach(k => rows2[k] = [null, 0, null]); rows2.money = [120, 2, 3000];
  api.ciComplete(S[1].ts, { skip: 1, done: S[1].ts + 9000, rows: rows2, sleep: [null, 0, null], ev: [['fight', '2026-12-18', S[1].ts + 5000, '']] });
  const before = JSON.parse(ls.getItem(api.CI_KEY));

  // export
  const csv = api._sessionsToCSV(S), lns = csv.split('\n'), head = api._csvParseLine(lns[0]);
  ok(head.slice(-api.CI_CSV_COLS.length).join(',') === api.CI_CSV_COLS.join(','), T + 'check-in columns at the end of the header');
  ok(lns.slice(1).every(l => api._csvParseLine(l).length === head.length), T + 'every row as wide as the header');
  const col = (row, name) => api._csvParseLine(lns[1 + row])[head.indexOf(name)];
  ok(col(0, 'ci_body') === '0' && col(0, 'ci_home') === '' && col(0, 'ci_meaning') === '900' && col(0, 'ci_sleep_band') === '2', T + 'values, empty when not set');
  ok(col(0, 'ci_skipped') === '0' && col(0, 'ci_shown') === '1' && col(0, 'ci_ms_after_session') === '120' && col(0, 'ci_duration_ms') === String(41000 - 120), T + 'timing');
  ok(col(0, 'session_start') === new Date(S[0].ts - 600000).toISOString() && col(0, 'ci_version') === '1', T + 'start and version');
  ok(col(0, 'ci_raw').split('|').length === 7 && col(0, 'ci_raw').includes('home::0:') && col(0, 'ci_raw').endsWith('sleep:2:1:5200'), T + 'raw log, row:value:touches:ms');
  ok(col(0, 'ci_events') === `job_off:2026-12-19:${S[0].ts + 30000}:|other:2026-12-20:${S[0].ts + 35000}:truck broke`, T + 'events with their dates');
  ok(col(1, 'ci_skipped') === '1' && col(1, 'ci_money') === '' && col(1, 'ci_raw').includes('money:120:2:3000') && col(1, 'ci_events').startsWith('fight:'), T + 'skip: no answer columns, raw kept, events kept');
  ok(api.CI_CSV_COLS.every(c => col(2, c) === '') && col(2, 'app_version') === '1.4.0', T + 'an older session: empty check-in cells');

  // import into an empty phone gives back the same records and the version stamps
  const fresh = load(file), back = fresh.api._csvToSessions(csv);
  ok(back.length === 3 && back[0].app === '1.4.0' && back[0].pool === 'abcd1234', T + 'app_version and pool_hash read back');
  fresh.api.ciAdopt(back);
  ok(JSON.stringify(fresh.api.ciLoad()) === JSON.stringify(before), T + 'records round-trip exactly through the CSV');
  ok(JSON.stringify(Object.keys(back[0]).filter(k => /^ci|^_ci/.test(k))) === '[]', T + 'nothing of the check-in goes into the session record');
  // an import never replaces a record already there
  const other = load(file); other.api.ciAdd({ v: 1, ts: S[0].ts, start: null, tz: 60, shown: null, ci: null });
  other.api.ciAdopt(other.api._csvToSessions(csv));
  ok(other.api.ciLoad().find(x => x.ts === S[0].ts).tz === 60 && other.api.ciLoad().length === 2, T + 'import keeps the record already there');
  // an old export (no check-in columns) still imports and adds no record
  const oldCsv = lns.map(l => api._csvParseLine(l).slice(0, head.length - api.CI_CSV_COLS.length).map(v => /[",]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(',')).join('\n');
  const old = load(file), ob = old.api._csvToSessions(oldCsv); old.api.ciAdopt(ob);
  ok(ob.length === 3 && old.api.ciLoad().length === 0, T + 'an export without check-in columns imports as before');
  // delete
  api.ciForget(S[1].ts);
  ok(api.ciLoad().length === 1 && api.ciLoad()[0].ts === S[0].ts, T + 'a deleted session takes its check-in with it');
}
ok(langs['v3ktor_eng.html'].api.CI_CSV_COLS.join() === langs['v3ktor_fr.html'].api.CI_CSV_COLS.join(), 'the same columns in English and French');
ok(langs['v3ktor_eng.html'].api._CSV_HEADER === langs['v3ktor_fr.html'].api._CSV_HEADER, 'the same CSV header in English and French');
console.log(`checkin: ok (${checks} checks, English and French)`);
