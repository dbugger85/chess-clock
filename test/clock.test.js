import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, press, pause, resume, settle, timeLeft, isRunning, formatTime } from '../clock.js';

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

test('time format', () => {
  assert.equal(formatTime(300000), '5:00');
  assert.equal(formatTime(299001), '5:00');
  assert.equal(formatTime(10000), '0:10');
  assert.equal(formatTime(1), '0:01');
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(5400000), '1:30:00');
});
