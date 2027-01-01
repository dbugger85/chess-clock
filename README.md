# Chess Clock

A simple chess clock for iPad and phone. It looks like a real tournament clock: a white rocker on top, an LCD below, and the side that was pressed last stays down.

**Open it:** https://dbugger85.github.io/chess-clock/

![The chess clock with the left side up and the right side pressed down](screenshots/clock.png)

## How to use it

- Put the phone or iPad next to the board
- Black presses their side first, and White's time starts
- After each move, press your own side
- The clock button sets the time: 8 ready-made times, or your own, with extra seconds per move and a different time for each player
- Pause before you change the time or start over

Close it in the middle of a game and it comes back paused, with the times saved.

## Install it

Tap the clock button, then **Install app**, or do it yourself:

- **iPhone and iPad:** open the link in Safari, tap Share > **Add to Home Screen**
- **Android:** open the link in Chrome, then the menu > **Add to Home screen**

It then opens full screen and works without internet. No ads, no account, no tracking.

## For developers

Plain HTML, CSS and JavaScript with no build step. `npm start` serves it at http://localhost:8000 and `npm test` runs the tests.
