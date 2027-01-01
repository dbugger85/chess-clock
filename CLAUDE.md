# Chess Clock

A simple chess clock for iPad and phone, made to look like a real tournament clock. Plain HTML/CSS/JS (ES modules), no framework, no build step, no dependencies. The owner is a beginner: explain in plain words.

## Commands
- `npm start`: serves it at http://localhost:8000
- `npm test`: tests `clock.js` (starting, extra time, pressing out of turn, pause, running out of time, damaged saved data, White and Black with different times, tournament parts, time format)
- There are no browser tests in the repo. After a change to the look, check 320×568, 390×844, 844×390, 820×1180 and 1180×820: before the start, each side pressed, paused, out of time, and the time box

## Deploy
Public repo `dbugger85/chess-clock`, live at https://dbugger85.github.io/chess-clock/ (GitHub Pages from `main`, root). `git push` redeploys in about a minute. Commit and push only when asked, and never put the claude.ai session link in commits. For a release, raise `version` in `package.json` and use `gh release create vX.Y.Z`.

## Files
| File | What |
|---|---|
| `index.html` | The clock (`.rocker` with two `.press` buttons, `.lcd` with two `.side` halves, `nav` with four buttons) and three `<dialog>` boxes: time, install, start over |
| `style.css` | All styles. Colours in `:root`. Upright and short sideways screens have their own sections |
| `clock.js` | The clock logic, no screen code, so node can test it |
| `app.js` | Saving, sound, wake lock, drawing, pressing, setting the time, installing |
| `sw.js` | Offline: network first, the saved copy if that fails or takes over 3 s; always asks for the newest file, so versions don't mix |
| `manifest.webmanifest`, `icons/` | Installing. `icon.svg` is the source of the PNGs |
| `screenshots/` | Pictures for the README |

## How it works
- **Game state** (`newGame()`): `left` (ms per side), `parts`, `moves`, `turn` (whose time runs, `null` before the start), `since` (when the running stretch began, `null` when paused), `flagged` (who ran out). Player 0 is the left side, 1 the right.
- **Parts**: `{ moves, minutes, increment }`. A simple game has one part, a tournament two or three, and the last has `moves: 0` (the rest of the game). `partOf()` finds a player's part from their own move count. The press that ends a part gives that part's `increment` plus the next part's `minutes`. Games saved by 1.1 or older get their one part when `app.js` loads.
- **Time setting**: `{ minutes: [White, Black], increment, advanced, parts }`. Both the simple and the tournament setting are remembered, and `advanced` says which one is used.
- **Time** comes from `Date.now()`, never from counting ticks, so a slow or sleeping device can't make it wrong. `settle()` books the time used so far; `tick()` runs every 50 ms.
- **First press**: starts the *other* player's time, with no move counted and no extra time. So whoever presses first is Black. White is assumed on the left until then, so `press()` swaps the two times if the left side presses first. Who is White is worked out in `draw()` from the turn and the move counts, not stored.
- **Pressing** counts on `pointerdown` (as the finger lands), not on `click`. A press after the time is up doesn't count.
- **Saving**: `localStorage` key `chessclock` holds `{ time, sound, game }`, saved at every press, every second while running, and when the page is hidden. Reopening always comes back paused. Damaged saved data is ignored (`isTime`, `isGame`). `save()` can be where the time runs out, so it also announces it. In the background without closing, the clock keeps running.
- **LCD**: `lcd()` draws seven-segment digits as SVG. There is room for hours on both sides if either has an hour or more, otherwise the digits are bigger.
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

Not tried on a real iPhone or iPad by Claude: sound, vibration (Android), staying awake and installing there are only checked in Chromium or by reading the code.
