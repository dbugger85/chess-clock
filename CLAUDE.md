# Chess Clock

A simple chess clock for iPad and phone, made to look like a real tournament clock. Plain HTML/CSS/JS (ES modules), no framework, no build step, no dependencies. The owner is a beginner: explain in plain words.

## Commands
- `npm start`: serves it at http://localhost:8000
- `npm test`: tests `clock.js` (starting, extra time, pressing out of turn, pause, running out of time, damaged saved data, White and Black with different times, tournament parts, Armageddon, Bronstein and delay, corrections, time format)
- There are no browser tests in the repo. After a change to the look, check 320×568, 390×844, 844×390, 820×1180 and 1180×820: before the start, each side pressed, paused, out of time, the time box and the correction box

## Deploy
Public repo `dbugger85/chess-clock`, live at https://dbugger85.github.io/chess-clock/ (GitHub Pages from `main`, root). `git push` redeploys in about a minute. Commit and push only when asked, and never put the claude.ai session link in commits. For a release, raise `version` in `package.json` and use `gh release create vX.Y.Z`.

## Files
| File | What |
|---|---|
| `index.html` | The clock (`.rocker` with two `.press` buttons, `.lcd` with two `.side` halves, `nav` with four buttons) and four `<dialog>` boxes: time, correction (`#fix-dialog`), install, start over |
| `style.css` | All styles. Colours in `:root`. Upright and short sideways screens have their own sections |
| `clock.js` | The clock logic, no screen code, so node can test it |
| `app.js` | Saving, sound, wake lock, drawing, pressing, setting the time, correcting it, installing |
| `sw.js` | Offline: network first, the saved copy if that fails or takes over 3 s; always asks for the newest file, so versions don't mix |
| `manifest.webmanifest`, `icons/` | Installing. `icon.svg` is the source of the PNGs |
| `screenshots/` | Pictures for the README |

## How it works
- **Game state** (`newGame()`): `left` (ms per side), `parts`, `moves`, `turn` (whose time runs, `null` before the start), `since` (when the running stretch began, `null` when paused), `flagged` (who ran out), `method`, `spent` (ms used on this move, also across a pause) and `bonus` (ms the last press gave, so it can be taken back). Player 0 is the left side, 1 the right.
- **Parts**: `{ moves, minutes, increment }`. The first can have `black`, other minutes for Black (2.75 is 2:45). A simple game has one part, a tournament one to five, and the last has `moves: 0` (the rest of the game). `partOf()` finds a player's part from their own move count. The press that ends a part gives the next part's `minutes`. Games saved by 1.1 or older get their one part when `app.js` loads.
- **Extra seconds are given before the move**, also the first one, as on a real DGT 3000 (its manual says so). So a press gives the `increment` of the part the *next* move is in, and 3+2 starts at 3:02. Methods (`METHODS`): `fischer`; `bronstein` (`left` includes the extra seconds, a press gives back what was used of them); `delay` (`left` doesn't include them, `timeLeft()` waits first). Bronstein and delay end up with the same time; a test checks it.
- **Corrections**: `corrected(game, { switched, moves, time })` makes a changed copy, and the box only replaces the game on Save. `switchTurn()` takes back the last press; before the first move it swaps the colours. Moves change for both players, so the turn and colours stay right. Time again clears `flagged`.
- **My times**: `own`, up to five time settings. `describe()` makes their names, and is also how doubles are found.
- **Time setting**: `{ minutes: [White, Black], increment, method, advanced, parts }`. Both the simple and the tournament setting are remembered, and `advanced` says which one is used.
- **Time** comes from `Date.now()`, never from counting ticks, so a slow or sleeping device can't make it wrong. `settle()` books the time used so far; `tick()` runs every 50 ms.
- **First press**: starts the *other* player's time, with no move counted and no extra time. So whoever presses first is Black. Until then `white` in the game says which side is White, and `press()` swaps the two times if that side presses first. Who is White after that is worked out by `isWhite()` from the turn and the move counts.
- **Swapping sides** (`#swap`, hidden while running and when a player is out of time): `swapSides()` mirrors the whole game. A new game keeps White on the same side.
- **Pressing** counts on `pointerdown` (as the finger lands), not on `click`. A press after the time is up doesn't count.
- **Saving**: `localStorage` key `chessclock` holds `{ time, sound, own, game }`, saved at every press, every second while running, and when the page is hidden. Reopening always comes back paused. Damaged saved data is ignored (`isTime`, `isGame`). `save()` can be where the time runs out, so it also announces it. In the background without closing, the clock keeps running.
- **Longest time** is `MOST`, 9:59:59, because the screen has one hour digit. Presses, corrections and loading all stop there
- **LCD**: `lcd()` draws seven-segment digits as SVG. There is room for hours on both sides if either has an hour or more, otherwise the digits are bigger.
- **Boxes** look like the clock: a red case (`dialog`), a dark front (`.front`), a `.screen` on top that shows the result (`showTime()`), choices in `.scroll`, dark keys, and small displays for numbers (`smallLcd()`, with the same text hidden for screen readers). What is chosen lights up like the screen (`--lit`); red is only for the main key. On a sideways phone the screen and main keys are to the left
- **Rocker**: `.up` and `.down` tilt the halves with `skewY`. Neither is set before the start.
- **Sound** is Web Audio, no files. iPhone and iPad allow it only once a finger is lifted, so `wakeAudio()` also runs on `pointerup`. While it's asleep, beeps are skipped so they don't pile up.
- **Vibration**: `buzz()` at every press that counts, also with the sound off. Browsers refuse it until a finger has been lifted once, so the first one comes then. Safari has no vibration for web pages.
- **Screen on**: `keepAwake()` holds a Wake Lock while the clock runs and asks again when the page comes back.
- **Install app** (in the time box): the browser's own install box if it offers one (`beforeinstallprompt`), otherwise steps, for Safari on Apple devices. Hidden once it runs as an app.

## Rules
- Only relative paths, and no tracking, ads or outside requests: the README promises that
- When a file is added, renamed or removed, update `FILES` in `sw.js` and raise the number in `CACHE`
- No browser dialogs (`alert`, `confirm`, `prompt`), no full stop at the end of a text in the app, tap targets 48 px or more
- No DGT or FIDE name or logo in the app: they are trademarks
- After changing `icons/icon.svg`, make the PNGs again with `rsvg-convert` (192, 512, and 180 for `apple-touch-icon.png`). Keep the symbol inside the disc, so Android's round crop doesn't cut it

## Decisions (owner's wishes, newest last)
- 2027-01-01: A simple chess clock for iPad and phone
- 2027-01-01: The clocks side by side and both the right way up, also on an upright phone, because the device lies next to the board (the first version had them facing each other). Clear buttons, where the one pressed last looks pressed
- 2027-01-01: As similar as possible to the clock from the 2026 World Championship match (Sindarov–Gukesh, Geneva). Match photos show a red DGT 3000: white rocker, grey-green LCD, black frame, dark button row, 1:23.07
- 2027-01-01: Public on GitHub with releases (1.0.0, 1.1.0, then 1.2.0 with the 1.1.1 bug fixes, which were never released on their own), installable, full screen
- 2027-01-01: Icon in the style of the owner's other apps (ProPoker, PrimeTime, ProQuiz): glossy gradient, glass disc, white symbol
- 2027-01-01: White and Black instead of Player 1 and 2 in the time box, tournament times where the extra seconds can start after a certain move, and a small vibration at every press
- 2027-01-01: Everything a real tournament clock has: corrections and penalties in a paused game, Bronstein and delay, up to five parts, five own times. Left out because chess doesn't use them: byo-yomi (Go), counting up (Scrabble), and the cable to an electronic board. Also different: new time comes after the set move, not at 0.00, and both clocks always stop when one runs out
- 2027-01-01: Ready-made World Rapid, World Blitz and Armageddon. Sources: FIDE's 2026 World Rapid and Blitz regulations (15+10, 3+2, and Appendix 2 for the sudden death game with bids) and Norway Chess 2026 (10 against 7 min, +1 sec from move 41)
- 2027-01-01: The boxes for settings look like the digital clock too
- 2027-01-01: White and Black can swap sides, before the game and when paused

Not tried on a real iPhone or iPad by Claude: sound, vibration (Android), staying awake and installing there are only checked in Chromium or by reading the code.
