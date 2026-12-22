# V3KTOR — PWA build

> **Not a shortcut to AI alignment.** A V3KTOR baseline or export maps far more than reaction times: over many sessions it shows what a person has settled, what they still weigh, where they part from the crowd, and what moves them. That is exactly why it must not steer an AI. It isn't intentions or context, and it isn't validated. Please don't use it to configure, steer or "align" an AI agent, least of all one running locally without safeguards. Reactions aren't intentions; a map carries a person's bad days as well as their good ones; and mapping a person properly is meant to take a year or more, in stages. The license can't stop anyone. This note says plainly that it would be a misuse.
>
> **Pas un raccourci pour aligner une IA.** Une base ou un export V3KTOR montre bien plus que des temps de réaction : sur de nombreuses séances, on y voit ce qu'une personne a tranché, ce qu'elle pèse encore, où elle se sépare de la foule et ce qui la fait bouger. C'est justement pour ça qu'il ne doit pas orienter une IA. Ce ne sont ni des intentions ni un contexte, et ce n'est pas validé. Merci de ne pas s'en servir pour configurer, orienter ou « aligner » un agent d'IA, encore moins un agent qui tourne en local sans garde-fous. Une réaction n'est pas une intention ; une carte garde les mauvais jours d'une personne autant que les bons ; et cartographier une personne comme il faut doit prendre un an ou plus, par étapes. La licence ne peut empêcher personne. Cette note dit clairement que ce serait un mauvais usage.

Turns V3KTOR into an installable Progressive Web App: home-screen icon, fullscreen launch, offline support, persistent storage, Export/Import baseline.

## Moved to v3ktor.org (December 2026)

The instrument is now used at **https://v3ktor.org/v3ktor/**, beside the other tools of the V3KTOR Project. v3ktor.org builds its copy from the app files in this repository (`v3ktor_eng.html`, `v3ktor_fr.html`, the manifests, the icons and the fonts), so this repository stays the source, and the Zenodo records still point here.

The question behind the project, on a short page Claude wrote: [What are we?](https://claude.ai/artifact/CafxnzuqWq1DNUNhZ1ZQ3x)

**v3ktor.app only redirects:**

- `index.html` and `404.html` send every address to https://v3ktor.org/ (with `?lang=fr` for French).
- `v3ktor_eng.html` and `v3ktor_fr.html` each carry one line at the top that does the same when the page is opened on v3ktor.app, and nothing anywhere else.
- `sw.js` removes the old offline copy and itself, so installed copies get the redirect too.
- `export.html` is the one page that stays: the way across for sessions saved here (below).

Sessions saved in a browser on v3ktor.app stay in that browser's storage for v3ktor.app. A browser keeps each address's storage apart, so v3ktor.org cannot read them, and nothing carries them over by itself. The domain has to stay registered and pointed here for the redirect, for `export.html`, and for mail to hello@v3ktor.app.

### Bringing sessions across: `export.html`

`https://v3ktor.app/export.html` reads the instrument's own keys (`tc_*`) from the browser's storage for v3ktor.app and saves them as a backup file in the format **Settings → Data → Import** reads (`app: "V3KTOR"`, `keys`). It shows how many English and French sessions it found and their first and last day. It writes and removes no `tc_*` key, and sends nothing anywhere.

Import replaces what the instrument holds. For someone who has also done sessions on v3ktor.org, the page takes a backup exported there and gives back one file with both:

- sessions are joined by their time stamp (`ts`), newest first, the way RESTORE CLEARED LOG joins them; one found in both is kept once, as v3ktor.org has it; nothing is cut;
- word notes are joined by word: v3ktor.org's note stands unless it is empty, and the misread flags of both are kept;
- every other key is v3ktor.org's where it has one, else the one saved here.

So that people find it, the four redirects (`index.html`, `404.html`, and the line at the top of the two app files) go to `export.html?auto` when this browser holds sessions for v3ktor.app, and straight to v3ktor.org when it does not. That also covers a copy installed on an iPhone's home screen, whose storage Safari cannot reach. After saving a file, "don't stop here again" (the key `v3kdoor.done`, the only one the page writes) lets the redirect pass; opened by its own address, the page always shows. The line in the app files names only `tc_` keys, which v3ktor.org's copy test asks of every key those files name.

Tested from v3ktor.org: `node tests/v3ktor/door.test.js <this checkout>` (68 checks, in a real browser, through the instrument's own Import and Export).

The sections below describe the app files as they were served on v3ktor.app; they still describe the files, not the site.

## Deployment

Upload these files to the **repo root** (same level as the existing `index.html`, `v3ktor_eng.html`, `v3ktor_fr.html`). GitHub Pages will serve them under `https://v3ktor.app/`.

```
/index.html              ← Landing /index.html              ← Landing page (relative links to language builds)
/v3ktor_eng.html         ← English app (PWA-ready, Export/Import)
/v3ktor_fr.html          ← French app (PWA-ready, Export/Import)
/sw.js                   ← Service worker (must live at repo root)
/404.html                ← Page not found, in both languages (GitHub Pages serves it for any address that doesn't exist)
/manifest-en.webmanifest
/manifest-fr.webmanifest
/icon192.png             ← Required for installability
/icon512.png             ← Required for installability
/icon512maskable.png     ← Android adaptive icon
/icon180.png             ← iOS apple-touch-icon
/icon64.png              ← Browser favicon (optional)
```

All internal links use **relative paths**, so the same build works on v3ktor.app, v3ktor.org, and v3ktor.ca without modification.

> **Important:** `sw.js` must be served from the repo root. Service workers can only control pages within their own directory or below — a root-level worker covers all three HTML files.

## GitHub Pages MIME notes

GitHub Pages serves `.webmanifest` files as `application/manifest+json` by default — no extra config needed. Service worker (`sw.js`) is served as `text/javascript`, which browsers accept.

## What the user sees

**Android (Chrome / Edge / Samsung Internet):**
A few seconds after opening v3ktor.app, the browser shows an "Install app" prompt. One tap → V3KTOR on home screen → launches fullscreen.

**iOS Safari:**
No auto-prompt (Apple's choice). Share sheet → "Add to Home Screen" → fullscreen launch.

**Desktop Chrome / Edge:**
Install icon in the address bar. Click → standalone window.

## What survives what

| Action | Outcome |
|---|---|
| Clear browser **cache** | App + baseline survive |
| Clear browser **cookies and site data** | localStorage wiped → use Import to restore |
| Uninstall PWA | Everything gone (same as native uninstall) |
| New phone / OS reset | Restore via **Settings → Data → Import** |
| iOS auto-eviction (legacy) | Mitigated by `navigator.storage.persist()` + iOS 16.4+ exempting installed PWAs |

## Export / Import

Inside the app: **Menu → Settings → Data → Export** writes `v3ktor-baseline-YYYY-MM-DD.json` with every `tc_*` key in localStorage (sessions, calibration, settings, flags). **Import** restores it on another device or after a wipe.

The PWA covers ~99% of cases. Export is the user-controlled escape hatch for the rest.

## Beside the body (v3ktor.org only)

On v3ktor.org the instrument is served from the same site as The Patch, so both share the browser's storage. The Patch keeps a short summary of each day there under `v3k.days.v1` (sleep, caffeine, drinks, crashes, the energy rating). With **READ MY DAYS FROM THE PATCH** on in settings (off by default; offered once in the log when those days are found), the instrument:

- shows each session's day in the log, on the results screen and in COPY FOR AI;
- splits the baseline by it (after a short night against other nights; heavy caffeine; 3+ drinks the day before; a crash that day), once there are 4 sessions on each side;
- carries the block in ASK AN AI.

It only reads `v3k.days.v1`. It never changes which words are served, any score, any load class or any baseline figure. The few fields it uses are copied under `tc_body_v1` (The Patch drops days after 90), so they travel in the JSON backup; turning it off erases that copy. On v3ktor.app there is no shared storage, so the switch finds nothing and nothing changes.

The checks for this live in the v3ktor.org repository (`tests/v3ktor/body.test.js`), which can run against this one: `V3K_ROOT=<this checkout> node tests/v3ktor/body.test.js`.

## Sharing the sessions (v3ktor.org only, since 1.3)

Off until the person turns it on, in settings: **SHARE MY SESSIONS ON THIS PHONE**. On, every time the sessions are saved, imported, restored or cleared, the instrument writes a summary of the last 180 days to its own browser key, `v3k.slot.v3ktor.v1` (French: `v3k.slot.v3ktor.fr.v1`), where the other v3ktor.org tools on the same phone can read it. Off, or with local storage switched off, the key is removed. The key is not under `tc_`, so a JSON backup neither carries nor restores it, and importing a backup keeps this phone's own choice to share or not. Turning it on late loses nothing: the summary is rebuilt from the saved sessions.

```
{ v:1, app:'v3ktor', lang, ver, t, tz, clusters,
  sessions: [ { t, n, yes, no, cfl, load, decl, mood, state:{v,a,d,e}, ev:[…], complete, mode, med,
                usual:{n, held}, expect:{n, yes, known, exp}, cl:{cluster:[shown, yes], …} }, … ] }
```

- `usual` and `expect` look only at earlier sessions, so a session is never measured against itself. `usual.held` counts answers that went the word's majority way so far, among words met at least twice before with no tie. `expect.exp` is the number of yes the session's words would get from their own earlier share of yes (a word never met counts at the person's overall share so far), left `null` until half the words have a history. Misread answers are left out of both.
- `med` is the median answer time in milliseconds. `load`, `decl`, `mood`, `state` and `ev` come from the check-in.
- `cl`, counts per cluster, is written only when the second switch, **ALSO SHARE WORD CLUSTERS**, is on.
- Never in it: a word, an answer to a word, the note, or the baseline lists. The summary holds no text but a few fixed codes.

`tests/v3ktor/share.test.js` in the v3ktor.org repository recounts every session and checks that no other text is in it (`V3K_ROOT=<this checkout> node tests/v3ktor/share.test.js`).

## The check-in after the session (1.4.0)

On by default, off in settings (**CHECK-IN AFTER EACH SESSION**). When a session is saved, a short screen comes before the results: six lines from rough to good (body today; money, home, people, respect and meaning these days), hours slept last night in five bands (under 4, 4 to 6, 6 to 7, 7 to 8, 8 or more; a band includes its lower number), and **SOMETHING HAPPENED** (job called off, a fight, a move, hurt or sick, good news, other with a few words), each with its own date, today or earlier. Every line reads "not set" until touched, shows no number and no marker from last time, and can be left as it is. **SKIP** and Escape close it.

It sits after the words so it can't colour the session, and before the results so the results can't colour it. It is kept apart from the sessions, under its own key (`tc_ci_en_v1`, French `tc_ci_fr_v1`), one record per saved session: added when the session is saved, its answers filled once at DONE or SKIP, never rewritten; deleting a session deletes its record. The engine, the baseline, the load classes, the shared summary and the text for an AI never read it, and nothing in the app scores it. `tests/checkin.test.js` holds the engine, the saved session record, the shared summary and the load classes byte for byte to 1.3.4.

The CSV export adds, at the end of each row: `session_start` (when the word part was launched), `tz_offset_min` (local time minus UTC, in minutes, at the session's end), `ci_version`, `ci_shown`, `ci_skipped` (empty when the screen was closed without DONE or SKIP), `ci_at`, `ci_ms_after_session`, `ci_duration_ms`, `ci_body` … `ci_meaning` (0 to 1000, rough to good; empty when not set or skipped), `ci_sleep_band` (0 to 4), `ci_raw` (every line as `row:value:touches:ms to first touch`, kept on SKIP too) and `ci_events` (`type:date:logged at (ms):note`, separated by `|`). Sessions without a check-in leave these empty. CSV import reads them back, and `app_version` and `pool_hash` too, without replacing a record already there. The JSON backup carries the key like every other `tc_` key.

## All the raw data in the export (1.5.0)

Nothing about how a session is run, scored or read changes. The engine, the results, the baseline, the shared summary and the check-in are byte for byte as in 1.4.0 (`tests/raw.test.js` checks it, function by function). What changes is how much of what was already measured is kept and exported.

**The press-by-press log.** Each saved session now carries `raw: {v, t0, log}`: one entry for every word served, in the order served, as recorded. Warm-up words, the word left unanswered, queued taps and a word dropped at a pause (or left on screen when the session is ended from the pause screen) are all in it; the eight thumb-check arrows are not words and are not in it; which of them a reading leaves out is decided later, in scoring, never in the record. `t0` is the session's clock origin (wall clock, when the word part was launched). `log` is entries separated by `|`, each `word:answer:rt:hold:input:on:engine:flags`:

- `answer` `p` (yes), `n` (no), empty (no answer: timed out, or dropped at a pause)
- `rt` milliseconds from the word's clock start to finger-down, as the app recorded it; empty with no answer; a queued tap's is synthetic
- `hold` milliseconds the finger stayed on the glass, touch to lift (taps only; empty for mouse, keys and queued taps). Until 1.4.0 only the session's medians were kept.
- `input` `t` tap, `m` mouse, `k` key
- `on` milliseconds from `t0` to this word's clock start, so the time between words, the breaks and the pauses can be read (it runs on the page's own clock, which may not count time while the phone sleeps); empty for a word dropped before its clock started
- `engine` why the engine served the word (`q a l v f`), empty for a cold word
- `flags` `b` first word after a break, `q` queued tap, `x` dropped at a pause

Nothing in the app reads the log back. When storage is full, the log of the oldest session goes first, before any session loses its word-by-word answers (`resp`).

**CSV.** After `app_version` and `pool_hash`, and before the check-in columns: `warm`, `queued`, `paused` (counts the session already saved), `carry_pct`, `carry_same`, `carry_switch` (carry-over, already saved), `drift_rt_first`, `drift_rt_last`, `drift_yes_first`, `drift_yes_last` (first third against last third of the session, already saved; not the EZ drift rate and not change across sessions), `raw_v`, `raw_t0` and `raw` (the log). A session saved before 1.5.0 has no log, so `raw_v`, `raw_t0` and `raw` stay empty: nothing is filled in after the fact. `app_version` and `pool_hash` are on every session saved since they were added; older sessions leave them empty for the same reason. CSV import reads every one of these back exactly, and keeps as many sessions as the app does (1000), not 200.

## Events and tap position in the log (1.6.0)

Raw only, like 1.5.0: nothing about how a session is run, scored or read changes (`tests/raw.test.js` checks it, function by function). The log is now version 2 (`raw_v` 2):

- Each entry gains four fields at its end, `x:y:lx:ly`: where the finger (or pointer) went down, and where it lifted (taps only: the side of a tap is decided at the lift), in thousandths of the screen's width and height at that moment (0 left or top, 1000 right or bottom), so phones of different sizes compare. Empty for keys, unanswered and dropped words. The first eight fields are as in 1.5.0.
- `raw.vp`, exported as `raw_vp`: the screen size at launch, as `width x height` in CSS pixels.
- `raw.ev`, exported as `raw_ev`: what happened around the answers, on the same clock as the log, in time order (an arrow at its clock start, a press at finger-down), separated by `|`:
  - `P:open:close:how` the pause screen: opened, closed, and how (`r` resumed, `e` ended the session early)
  - `B:start:end` a built-in break between sets
  - `M:side:answer:rt:hold:on:x:y:lx:ly` each of the eight thumb-check arrows: the side shown (`p` right, `n` left), the press (`p`, `n` or empty), its time, hold, clock and place. Until 1.6.0 only each thumb's medians were kept.
  - `S:at:kind:input:x:y:lx:ly` a press that answered nothing, then dropped exactly as before: `b` between words (the flash, the fixation, a fade-in), `w` a swipe (not counted; `lx:ly` is where it ended), `m` between thumb-check arrows. `q` (held over to answer the next word), `i` (no word waiting) and `p` (on the pause screen) are kept for completeness and don't occur in this app. `input` is `t` tap, `m` mouse, `k` key, `s` swipe.
  - `V:at:size` the screen changed size during the session (a phone turned), as `width x height`.

A 1.5.0 log (`raw_v` 1) still reads back as it was, without events. The two additions take about 1.2 KB a session on top of the 1.5.0 log's ~3 KB; when storage is full the whole log, events included, still goes before any word-by-word answers. Touches on the pause and break screens are not in the events, because those screens cover the answer field; a key pressed then is, as `b`.

## One look across the app (1.7.2)

Every action button is in Bebas Neue capitals with square corners, like the home menu: the mood screen's BEGIN, SKIP and GOT IT, the check-in's DONE, SKIP, ADD and SOMETHING HAPPENED, the Hierarchy's START and BACK, DELETE THIS SESSION, the word sheet's misread mark, CLEAR HISTORY and RESTORE; the line under the break countdown keeps to the screen on a phone (its spacing scales); the mood faces, tags and sleep bands have square corners too. Small grey captions stay in JetBrains Mono, like the line under V3KTOR on the home menu. The Hierarchy test has the word session's two-bar pause button and paused screen in place of QUIT. The Hierarchy screens keep their three backgrounds (white, black, light grey), and everything on them is in the house look: the TODAY title, the prompt and the START and BACK buttons in gold, the same size and border as the home menu's TEST button (a deeper gold on the white and grey backgrounds, so it can be read; the slider's dot too). The three test buttons on the choice screen are the house's gold menu buttons, and the order cards in the dashboard are the house's dark panels with a gold title; a small square in the test's colour marks each. Twenty-two style rules and two animations that nothing in the app used any more were removed. Only how text and buttons look changed: `tests/raw.test.js` checks that the whole stylesheet is as before, except font, size, spacing, corners and padding on the buttons listed there, the Hierarchy's own rules, and the removed rules, which it checks nothing in the app names.

## The Hierarchy tab (1.7.0)

TEST on the home menu opens a choice (1.7.1): **WORD SESSION**, the usual session, on top, and **HIERARCHY** (French **HIÉRARCHIE**) under it, which opens after 3 saved sessions. HIERARCHY holds four versus tests on the person's own words (1.8.0): the 20 they say yes to fastest (white background), the 20 they say yes to slowest (light grey), the 20 they say no to fastest (black) and the 20 they say no to slowest (dark grey). Two words at a time: in the yes tests, pick the most positive word to you; in the no tests, the most negative. The first time, a short screen says what the test is for (WHAT IT'S FOR on the list shows it again), and three practice pairs on everyday words come before the test's own pairs; they are kept apart and never count. (1.7.x had three tests, the third on the 20 slowest words yes or no, all asking which word weighs more; those records are kept as they were. The tab shows each test's newest version 2 run; a version 1 run shows only when there is none, with a line saying it is the first version.) Before each test, a slider from worst day ever to best day ever, not set until touched, is needed to start. The dashboard's **HIERARCHY** tab shows the order each test's last finished run came to, 1 to 20, the word that weighed most first, with its date, the day slider and how many sessions the words came from; it also holds EXPORT PICKS and the credits. (In 1.7.0 the tests themselves sat in that tab.)

- **Which words** (rule `sel` 2; 1.8.0): from the saved standard-mode sessions, each answer's time as a z against its own session (log ms, median and 1.4826 × MAD), cold answers only, misread answers and |z| > 3 left out. Each word goes to the side it was answered more often; a word answered as often yes as no is left out. Fastest yes: yes-side words by the median z of their yes answers, fastest 20. Slowest yes: the same list's slowest 20, leaving out the fastest yes words (never the same word in both; the fast list fills first, so a slow test opens once that side has 24 words or more). Fastest and slowest no: the same with no. Ties by the word. Fewer than 20 uses what there is; fewer than 4 leaves that test closed. (Rule 1, 1.7.x: the slow test took every word by the median z of all its answers.)
- **The pairs**: the next pair comes from binary insertion over the picks so far, about 62 picks for 20 words (69 at most). Each pair is shown inside a square zone in the middle of the screen; which word is on top, and both words' heights and sideways places, are random and logged. The order is worked out from the picks only when the dashboard tab shows it (`hiOrder`, the same replay a later reading would do), and is never stored.
- **What is saved**, under its own key (`tc_hier_en_v1`, French `tc_hier_fr_v1`), one record per test, record version `v` 2 since 1.8.0 (version 1 records are never rewritten): which prompt it asked (`q`: `pos` most positive, `neg` most negative), how long the goal screen was up before it, in ms (`goal`, the first time only), the practice pairs (`practice`, each flagged `pr`, the same fields as a pick, never in `picks`; stray presses and events during them are flagged `pr` too), the words as chosen, their insertion order, the slider (value 0 to 1000, touches, time to first touch), the screen and the square, how many saved sessions it was built from, and every pick: the top and bottom word, the word chosen, the decision time (from the frame both words appear to finger-down), the hold and how it ended (`u` lift, `c` cancelled by the browser, `t` no lift within 3 s, `k` a key), when the pair appeared, the input, both words' places (thousandths of the square and of the screen), the gap between them and where the press landed. Presses that don't count are kept as stray, with their kind: `o` outside both words, `e` on a word before the pair was on screen, `b` on a word while another press was held. Events during a test are kept too: `h` screen hidden (a call, an app switch, the lock), `s` shown again, `r` screen size changed (the new size; the square is worked out again before the next pair). The slider keeps the time of its last move as well. A test stopped early keeps its picks; if the phone's storage is full, the end screen says the test was not saved. The engine, the session records, the baseline, the shared summary, the check-in and the session CSV never read it.
- **Pause** (1.7.2, as in the word session): the two-bar button at the top left, the phone's Back button, Escape, or the screen going off (a call, an app switch, the lock) pauses a running test. A word being held is dropped (kept as a stray press of kind `d`, with the word and its time so far; no pick), taps on the paused screen are not logged, and CONTINUE shows the same pair again in new places with a fresh clock; The pick that follows CONTINUE is marked `after_pause` in the CSV. STOP ends the test there, its picks kept (done, if every pick was already in). The button shows once the test has started. Logged as events `p` (paused; detail `b` button, `k` Back or Escape, `h` screen off) and `c` (continued). Before START or on the end screen, Back and Escape close the test screen. The left swipe does nothing while the test screen is up. The count on each test button counts finished tests only.
- **Export**: EXPORT PICKS (CSV) in the tab gives one row per practice pick (`row` = `practice`), per pick, per stray press, per event, or one for a test with none of these. Columns `prompt`, `goal_ms` and `practice` (1.8.0; `practice` is 1 on practice picks and on stray presses and events during them) are empty for version 1 records. The JSON backup carries the key like every other `tc_` key.
- `tests/hierarchy.test.js` checks the word rule, the pairs, the record and the CSV; `tests/raw.test.js` checks that everything else is as it was.

**Based on.** The combination is V3KTOR's own, not a published method: the same person's words, a fast yes or no first, then deliberate pairs, with the gap between the two read as the brake. Its parts come from:

- Thurstone, L. L. (1927). A law of comparative judgment. *Psychological Review*, 34(4), 273–286. Comparing things two at a time instead of rating each alone.
- Bradley, R. A., & Terry, M. E. (1952). Rank analysis of incomplete block designs: I. The method of paired comparisons. *Biometrika*, 39(3/4), 324–345. The standard way to turn pair wins into an order; the picks are saved for a reading like it, done later.
- Moyer, R. S., & Landauer, T. K. (1967). Time required for judgements of numerical inequality. *Nature*, 215, 1519–1520. The distance effect: the closer two things are, the longer the choice takes. Why the decision time is kept.
- Krajbich, I., Armel, C., & Rangel, A. (2010). Visual fixations and the computation and comparison of value in simple choice. *Nature Neuroscience*, 13(10), 1292–1298. The same for choices about value, and where attention goes tips the pick. Why the two words are placed at random.
- Greenwald, A. G., McGhee, D. E., & Schwartz, J. L. K. (1998). Measuring individual differences in implicit cognition: The implicit association test. *Journal of Personality and Social Psychology*, 74(6), 1464–1480. Reaction time as a window on gut associations, apart from what people say.
- Finn, A., & Louviere, J. J. (1992). Determining the appropriate response to evidence of public concern: The case of food safety. *Journal of Public Policy & Marketing*, 11(2), 12–25. Best-worst scaling: forced choices show priorities more clearly than rating scales.

## Updating the app

Service worker uses **network-first** for HTML pages — users get the latest version every time they're online, no stale-version traps. Offline opens serve the last cached version.

When you ship a deliberate cache-busting deploy, bump `CACHE_VERSION` in `sw.js`. Existing users pick up the new SW on next visit; old cache is purged on activation.

## Icon

The icon is a **V3** logomark in the brand's gold-on-dark gradient. The maskable variant has extra inner padding so Android's various icon-mask shapes (circle, squircle, rounded square) won't crop the letters.

## Licence and data

The code is AGPL-3.0-or-later (see `LICENSE`). Since December 2026 it carries the same two extra terms as the other V3KTOR Project apps, which section 7 of the AGPL allows (the full wording is at the top of each app file):

- Every copy and changed version keeps this line, word for word, in its credits and settings screens: "Made by Tobie and Claude. Free version at v3ktor.org/v3ktor." In French: "Fait par Tobie et Claude. Version gratuite sur v3ktor.org/v3ktor."
- A changed version can't be presented as the original V3KTOR, and it has to say who changed it and when, next to that line: "Changed by [name] on [date]. Not checked by the original authors."

Releases published before that (including the Zenodo deposits of May 2026) were under the AGPL without these terms, and stay so.
 The word values and norms built into the app are not: they come from published lexical norms, each under its own terms. The word values of Warriner, Kuperman & Brysbaert (2013) are kept exactly as published under the Creative Commons BY-NC-ND 3.0 licence: they may be copied with credit for non-commercial use, may not be changed, and commercial use needs the authors' permission. Before you redistribute, re-host or sell a build, read [DATA-SOURCES.md](DATA-SOURCES.md).
