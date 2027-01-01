# Chess Clock

A simple chess clock for iPad and phone. Plain HTML/CSS/JS, no build step, only relative paths. The owner is a beginner: explain in plain words.

- Public repo `dbugger85/chess-clock`, live at https://dbugger85.github.io/chess-clock/ (GitHub Pages from `main`); `git push` redeploys in about a minute. Commit and push only when asked, never put the claude.ai session link in commits
- `npm start` serves it at http://localhost:8000, `npm test` tests the clock logic
- `clock.js`: the clock, from timestamps only, no screen code. `app.js`: screen, taps, sound, wake lock, saving. `sw.js`: offline; update `FILES` when files change
- Looks as close as possible to the clock from the 2026 World Championship match (owner's wish): a red DGT 3000 with a white rocker, LCD with seven-segment digits (`lcd()` in `app.js`) written 1:23.07. No DGT or FIDE name or logo
- The two clocks are always side by side and the right way up (owner's wish: the device lies next to the board). The rocker half pressed last lies flat, the other stands up. Only the rocker counts as a press
- The first tap starts the *other* player's time (Black presses, White's time runs). Each player can have a different time
- Reopening the app in the middle of a game brings it back paused
- **Install app** in the time box: Chrome's own install box if it offers one, otherwise steps (Safari on iPhone/iPad); hidden once it runs as an app. It opens full screen (iPhone and iPad keep the line with time and battery). `icons/icon.svg` is in the owner's shared icon style (glossy gradient, glass disc, white symbol, like ProPoker); PNGs via `rsvg-convert`
- No browser dialogs, no full stop at the end of texts, tap targets 48 px or more
