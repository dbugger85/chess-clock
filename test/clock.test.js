import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, press, pause, resume, settle, timeLeft, isRunning, formatTime, isTime, isGame, partOf, delayLeft, corrected, isWhite, swapSides, MOST } from '../clock.js';

const game = (o = {}) => newGame({ minutes: [5, 5], increment: 3, ...o });

test('the first press starts the other player, with no move or extra time', () => {
  const g = game();
  press(g, 1, 1000);
  assert.equal(g.turn, 0);
  assert.deepEqual(g.moves, [0, 0]);
  assert.equal(timeLeft(g, 0, 11000), 293000);
  assert.equal(timeLeft(g, 1, 11000), 303000); // 5 min and the 3 sec for the first move
});

test('a move adds the extra seconds and hands over the turn', () => {
  const g = game();
  press(g, 1, 0);
  assert.equal(press(g, 0, 10000), true);
  assert.equal(g.left[0], 296000);
  assert.deepEqual(g.moves, [1, 0]);
  assert.equal(timeLeft(g, 1, 15000), 298000);
});

test('pressing out of turn or while paused does nothing', () => {
  const g = game();
  press(g, 1, 0);
  assert.equal(press(g, 1, 500), false);
  pause(g, 1000);
  assert.equal(press(g, 0, 2000), false);
  assert.equal(timeLeft(g, 0, 60000), 302000);
  resume(g, 60000);
  assert.equal(timeLeft(g, 0, 61000), 301000);
});

test('time runs out and a late press does not save it', () => {
  const g = game({ minutes: [1, 2] });
  press(g, 1, 0);
  assert.equal(settle(g, 62999), false);
  assert.equal(press(g, 0, 63001), false);
  assert.equal(g.flagged, 0);
  assert.equal(isRunning(g), false);
  resume(g, 70000);
  assert.equal(isRunning(g), false);
  assert.equal(g.left[1], 123000);
});

test('damaged saved data is spotted', () => {
  assert.equal(isGame(JSON.parse(JSON.stringify(game()))), true);
  assert.equal(isTime({ minutes: [5, 10], increment: 0 }), true);
  for (const bad of [undefined, null, {}, { ...game(), left: [null, 5] }, { ...game(), moves: [1] }, { ...game(), turn: 2 }]) assert.equal(isGame(bad), false);
  for (const bad of [undefined, null, {}, { minutes: ['a'] }, { minutes: [0, 5], increment: 0 }]) assert.equal(isTime(bad), false);
});

test('White and Black get their own time, whichever side presses first', () => {
  const a = game({ minutes: [10, 3] });
  press(a, 1, 0); // right is Black
  assert.deepEqual(a.left, [603000, 183000]);
  const b = game({ minutes: [10, 3] });
  press(b, 0, 0); // left is Black
  assert.deepEqual(b.left, [183000, 603000]);
});

test('tournament: time is added after the last move of a part, and extra time starts in the next', () => {
  const parts = [{ moves: 2, minutes: 120, increment: 0 }, { moves: 1, minutes: 30, increment: 30 }, { moves: 0, minutes: 15, increment: 10 }];
  const g = newGame({ advanced: true, parts });
  const left = [];
  press(g, 1, 0);
  for (let i = 0; i < 4; i++) { press(g, 0, 0); left.push(g.left[0] / 1000); press(g, 1, 0); }
  // move 1: nothing, move 2: +30 min and 30 sec for move 3, move 3: +15 min and 10 sec for move 4, move 4: +10 sec
  assert.deepEqual(left, [7200, 9030, 9940, 9950]);
  assert.deepEqual(g.left[1], g.left[0]);
  assert.equal(partOf(g, 0).end, 0);
  assert.equal(isGame(JSON.parse(JSON.stringify(g))), true);
});

test('tournament: running out before the last move of a part loses', () => {
  const g = newGame({ advanced: true, parts: [{ moves: 1, minutes: 1, increment: 0 }, { moves: 0, minutes: 30, increment: 30 }] });
  press(g, 1, 0);
  assert.equal(press(g, 0, 60000), false);
  assert.equal(g.flagged, 0);
});

test('Bronstein gives back what you used, but never more than the extra seconds', () => {
  const g = game({ method: 'bronstein', increment: 5 });
  press(g, 1, 0);
  press(g, 0, 2000);
  assert.equal(g.left[0], 305000);
  press(g, 1, 14000); // used 12 sec: 5 back
  assert.equal(g.left[1], 298000);
});

test('delay waits before it counts down, also across a pause', () => {
  const g = game({ method: 'delay', increment: 5 });
  press(g, 1, 0);
  assert.equal(timeLeft(g, 0, 4000), 300000);
  assert.equal(delayLeft(g, 0, 4000), 1000);
  settle(g, 2000);
  pause(g, 4000);
  resume(g, 100000);
  assert.equal(timeLeft(g, 0, 103000), 298000);
  press(g, 0, 103000);
  assert.equal(g.left[0], 298000);
  assert.equal(delayLeft(g, 1, 103000), 5000);
});

test('Bronstein and delay give the same time in the end, as on real clocks', () => {
  const parts = [{ moves: 3, minutes: 5, increment: 4 }, { moves: 0, minutes: 2, increment: 9 }];
  const [b, d] = ['bronstein', 'delay'].map((method) => newGame({ advanced: true, parts, method }));
  let now = 0;
  for (const g of [b, d]) press(g, 1, now);
  for (let i = 0; i < 20; i++) {
    const p = b.turn;
    now += (i * 2711) % 17000;
    for (const g of [b, d]) { settle(g, now - 1); press(g, p, now); }
    assert.equal(b.left[p], d.left[p] + partOf(b, p).part.increment * 1000);
  }
});

const paused = (o) => { const g = game(o); press(g, 1, 0); press(g, 0, 10000); press(g, 1, 20000); press(g, 0, 30000); pause(g, 31000); return g; };
test('correction: a penalty gives time, and only that', () => {
  const g = paused();
  const c = corrected(g, { switched: false, moves: 0, time: [120000, 0] });
  assert.deepEqual(c, { ...g, left: [g.left[0] + 120000, g.left[1]] });
});

test('correction: switching the turn takes back the last press and what it gave', () => {
  const g = paused(); // left is White with 2 moves, right is Black with 1 and has the turn
  const c = corrected(g, { switched: true, moves: 0, time: [0, 0] });
  assert.equal(c.turn, 0);
  assert.deepEqual(c.moves, [1, 1]);
  assert.equal(c.left[0], g.left[0] - 3000);
  assert.equal(c.left[1], g.left[1]);
  assert.equal(isWhite(c, 0), true);
});

test('correction: the wrong side pressed first', () => {
  const g = game({ minutes: [10, 5] });
  press(g, 0, 0); // right became White
  pause(g, 0);
  const c = corrected(g, { switched: true, moves: 0, time: [0, 0] });
  assert.equal(isWhite(c, 0), true);
  assert.deepEqual(c.left, [603000, 303000]);
});

test('correction: moves keep the turn and colours, and time again undoes out of time', () => {
  const g = paused();
  const c = corrected(g, { switched: false, moves: 37, time: [0, 0] });
  assert.deepEqual(c.moves, [39, 38]);
  assert.equal(c.turn, 1);
  resume(g, 40000);
  settle(g, 9e6);
  assert.equal(g.flagged, 1);
  assert.equal(corrected(g, { switched: false, moves: 1, time: [0, 0] }).flagged, 1);
  const back = corrected(g, { switched: false, moves: 0, time: [0, 60000] });
  assert.equal(back.flagged, null);
  resume(back, 0);
  assert.equal(timeLeft(back, 1, 1000), 59000);
  assert.equal(isGame(JSON.parse(JSON.stringify(back))), true);
});

test('Armageddon: less time for Black, and extra seconds from move 41', () => {
  const g = newGame({ advanced: true, parts: [{ moves: 40, minutes: 10, black: 7, increment: 0 }, { moves: 0, minutes: 0, increment: 1 }] });
  press(g, 0, 0); // left is Black
  assert.deepEqual(g.left, [420000, 600000]);
  for (let i = 0; i < 78; i++) press(g, g.turn, 0);
  assert.deepEqual(g.left, [420000, 600000]);
  press(g, 1, 0);
  press(g, 0, 0);
  assert.deepEqual(g.moves, [40, 40]);
  assert.deepEqual(g.left, [421000, 601000]);
});

test('White on the right: the times follow, whoever presses first', () => {
  const t = { minutes: [10, 5], increment: 0 };
  const g = newGame(t, 1);
  assert.deepEqual(g.left, [300000, 600000]);
  assert.equal(isWhite(g, 1), true);
  press(g, 0, 0); // left is Black, as set
  assert.deepEqual(g.left, [300000, 600000]);
  assert.equal(isWhite(g, 1), true);
  const h = newGame(t, 1);
  press(h, 1, 0); // right is Black after all
  assert.deepEqual(h.left, [600000, 300000]);
  assert.equal(isWhite(h, 0), true);
  assert.deepEqual(t.minutes, [10, 5]);
});

test('swapping sides moves everything, and twice changes nothing', () => {
  const g = paused();
  const c = structuredClone(g);
  swapSides(c);
  assert.deepEqual([c.left, c.moves, c.turn], [[g.left[1], g.left[0]], [1, 2], 0]);
  assert.equal(isWhite(c, 1), isWhite(g, 0));
  resume(c, 0);
  assert.equal(press(c, 0, 1000), true);
  assert.deepEqual(c.moves, [2, 2]);
  const d = structuredClone(g);
  swapSides(d);
  swapSides(d);
  assert.deepEqual(d, g);
});

test('the time stops at 9:59:59, the most the screen can show', () => {
  for (const method of ['fischer', 'bronstein', 'delay']) {
    const g = game({ method, minutes: [180, 180], increment: 60 });
    press(g, 1, 0);
    for (let i = 0; i < 1000; i++) press(g, g.turn, 0);
    assert.ok(g.left.every((ms) => ms <= MOST));
    if (method === 'fischer') assert.deepEqual(g.left, [MOST, MOST]);
  }
  assert.equal(formatTime(MOST), '9:59:59');
});

test('time format', () => {
  assert.equal(formatTime(300000), '5:00');
  assert.equal(formatTime(299001), '5:00');
  assert.equal(formatTime(10000), '0:10');
  assert.equal(formatTime(1), '0:01');
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(5400000), '1:30:00');
});
