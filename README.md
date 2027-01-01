# Chess Clock

A simple chess clock for iPad and phone. It looks like a real tournament clock: a white rocker on top, an LCD below, and the side that was pressed last stays down.

**Open it:** https://dbugger85.github.io/chess-clock/

![The chess clock sideways, with the left side up and the right side pressed down](screenshots/clock.png)

## How to use it

1. Put the phone or iPad next to the board, sideways or upright
2. Check that White and Black are on the right sides: the outlined king is White. If not, tap the arrows (⇄) at the top of the screen
3. Black presses their side of the white rocker, and White's time starts
4. After each move, press your own side: it goes down and the other side comes up

The side that is up is the one whose time is running. Only the white rocker counts as a press.

### The buttons

| Button | What it does |
|---|---|
| Clock | Set the time, or install the app |
| Round arrow | Start over with the full time (asks first if a game is going) |
| Play/pause | Pause the game and go on again |
| Speaker | Sound on or off |

Pause the game before you set the time or start over: those buttons are off while the clock runs, so nobody resets a game by accident.

### Setting the time

The screen at the top shows how the clock will start, and changes as you choose

**Simple** is one time for the whole game. Choose one of 8 ready-made times, from 3 to 90 minutes, or set your own:

- **White** and **Black**: 1 to 180 minutes each. They can be different, which is handy for a child against an adult. The times follow the colours when you swap sides. If White's side presses first, that side becomes Black
- **Extra per move:** 0 to 60 seconds for every move. As on real clocks, the first move gets them too, so 3 min +2 sec starts at 3.02

**Tournament** has the official times, and can split the game into up to five parts. Choose a ready-made one or change it yourself:

| Ready-made | Time |
|---|---|
| World Rapid | 15 min, with 10 extra seconds per move |
| World Blitz | 3 min, with 2 extra seconds per move |
| Armageddon, World Blitz | White has 4 min. Both players write down how little time they would take as Black, at most 4 min, and the lowest bid plays Black with that time. 2 extra seconds per move |
| Armageddon, Norway Chess | White 10 min, Black 7 min, with 1 extra second per move from move 41 |
| World Championship | 120 min for 40 moves, then 30 min more, with 30 extra seconds per move only from move 41 |
| Classical | 90 min for 40 moves, then 30 min more, with 30 extra seconds per move from the start |
| Long classical | 100 min for 40 moves, 50 min for the next 20, then 15 min, with 30 extra seconds per move from the start |

Every part has its own number of moves, time and extra seconds. The new time is added by itself when a player has made the last move of a part. The screen shows how far they are, like Moves: 12/40. Whoever runs out of time before that has lost.

In Armageddon, Black wins if the game is a draw. Set Black's bid with the minutes and seconds under the ready-made times.

**How the extra seconds work** can be changed for both kinds:

| Method | What happens | The screen says |
|---|---|---|
| Fischer | Added for every move, and you keep what you don't use. The normal one | FISCH +5 |
| Bronstein | Given back after every move, but never more than you used | BRONST 5 |
| Delay | The clock waits before it starts counting down. Common in the USA | DELAY 5, counting down |

**My times** keeps up to five of your own: set a time and tap **Save this time**.

Hold − or + to go faster.

### Swapping sides

The arrows (⇄) at the top of the screen swap White and Black. They show before the game and when it's paused. In a paused game everything moves to the other side: times, moves and turn. Use it if you turn the clock round or move it to the other side of the board. Tap again to swap back. White stays on the same side when you start over

### Correcting the clock during a game

Pause the game, then tap the time you want to change (the one with the small pencil):

- **1 min extra** and **2 min extra** are for penalties. For a player's first illegal move, the official rules give the *opponent* 2 extra minutes, or 1 minute in blitz. So tap the opponent's time
- **Hours, minutes and seconds** set the exact time
- **Moves** corrects the number of moves, for both players at once. It doesn't change the time, also not if it passes move 40
- **Turn** gives the turn to the other side. The last press is then taken back, with its move and the time it gave. Before anyone has moved, White and Black swap sides instead

Nothing changes until you tap **Save**, and the game stays paused until you press play. A player who ran out of time by mistake can be given time again.

<img src="screenshots/correct.png" width="280" alt="The box for correcting a player's time">

<img src="screenshots/time.png" width="280" alt="The box for setting the time, showing the tournament times"> <img src="screenshots/upright.png" width="420" alt="The clock on an upright iPad">

### On the screen

- Time is written hours:minutes.seconds, so 1:23.07 is 1 hour, 23 minutes and 7 seconds
- The outlined king is White, the filled king is Black
- In the last 10 seconds it ticks every second
- When a player runs out of time, their half goes dark, says OUT OF TIME, and the clock beeps three times

Close it in the middle of a game and it comes back paused, with the times saved.

## Install it

Tap the clock button, then **Install app**, or do it yourself:

- **iPhone and iPad:** open the link in Safari, tap Share > **Add to Home Screen**
- **Android:** open the link in Chrome, then the menu > **Add to Home screen**

Android phones also give a small vibration at every press. iPhone and iPad don't let web pages do that.

It then opens full screen and works without internet. iPhone and iPad keep the thin line with the time and battery.

No ads, no account, no tracking. Your times are only saved on your own device.

## If something is wrong

- **No sound:** tap the speaker button, turn up the volume, and check that the iPhone isn't on silent
- **The screen turns off:** the clock asks the device to stay awake while it runs, but older devices and battery saver can say no
- **An old version shows:** close the app and open it again with internet on

## For developers

Plain HTML, CSS and JavaScript with no build step and nothing to install. `npm start` (needs Python) serves it at http://localhost:8000 and `npm test` (needs Node) runs the tests of the clock logic. `CLAUDE.md` explains how the code works and why.

The look is inspired by modern tournament clocks. This project isn't connected to any clock maker or chess federation.
