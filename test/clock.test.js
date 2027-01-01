import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, press, pause, resume, settle, timeLeft, isRunning, formatTime, isTime, isGame, partOf } from '../clock.js';

const game = (o = {}) => newGame({ minutes: [5, 5], increment: 3, ...o });

test('the first press starts the other player, with no move or extra time', () => {
  const g = game();
  press(g, 1, 1000);
  assert.equal(g.turn, 0);
  assert.deepEqual(g.moves, [0, 0]);
  assert.equal(timeLeft(g, 0, 11000), 290000);
  assert.equal(timeLeft(g, 1, 11000), 300000);
});

test('a move adds the extra seconds and hands over the turn', () => {
  const g = game();
  press(g, 1, 0);
  assert.equal(press(g, 0, 10000), true);
  assert.equal(g.left[0], 293000);
  assert.deepEqual(g.moves, [1, 0]);
  assert.equal(timeLeft(g, 1, 15000), 295000);
});

test('pressing out of turn or while paused does nothing', () => {
  const g = game();
  press(g, 1, 0);
  assert.equal(press(g, 1, 500), false);
  pause(g, 1000);
  assert.equal(press(g, 0, 2000), false);
  assert.equal(timeLeft(g, 0, 60000), 299000);
  resume(g, 60000);
  assert.equal(timeLeft(g, 0, 61000), 298000);
});

test('time runs out and a late press does not save it', () => {
  const g = game({ minutes: [1, 2] });
  press(g, 1, 0);
  assert.equal(settle(g, 59999), false);
  assert.equal(press(g, 0, 60001), false);
  assert.equal(g.flagged, 0);
  assert.equal(isRunning(g), false);
  resume(g, 70000);
  assert.equal(isRunning(g), false);
  assert.equal(g.left[1], 120000);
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
  assert.deepEqual(a.left, [600000, 180000]);
  const b = game({ minutes: [10, 3] });
  press(b, 0, 0); // left is Black
  assert.deepEqual(b.left, [180000, 600000]);
});

test('tournament: time is added after the last move of a part, and extra time starts in the next', () => {
  const parts = [{ moves: 2, minutes: 120, increment: 0 }, { moves: 1, minutes: 30, increment: 30 }, { moves: 0, minutes: 15, increment: 10 }];
  const g = newGame({ advanced: true, parts });
  const left = [];
  press(g, 1, 0);
  for (let i = 0; i < 4; i++) { press(g, 0, 0); left.push(g.left[0] / 1000); press(g, 1, 0); }
  // move 1: nothing, move 2: +30 min, move 3: +30 sec and +15 min, move 4: +10 sec
  assert.deepEqual(left, [7200, 9000, 9930, 9940]);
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

test('time format', () => {
  assert.equal(formatTime(300000), '5:00');
  assert.equal(formatTime(299001), '5:00');
  assert.equal(formatTime(10000), '0:10');
  assert.equal(formatTime(1), '0:01');
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(5400000), '1:30:00');
});
