// The clock itself, with no screen code, so node can test it.
// Time is worked out from timestamps, so a slow or sleeping phone never makes it wrong.

// A game has one or more parts: { moves, minutes, increment }. `moves` is how many
// moves the part lasts (0: the rest of the game), `minutes` is added when it begins,
// `increment` is the extra seconds for every move in it, also the first one, as on real clocks.
// The first part can have `black`: another number of minutes for Black (2.75 is 2:45).
// How the extra seconds work is the `method`:
// - fischer: added for every move, and you keep what you don't use
// - bronstein: given back after every move, but never more than you used
// - delay: the clock waits that long before it starts counting down
export const METHODS = ['fischer', 'bronstein', 'delay'];
export function newGame({ minutes, increment, advanced, parts, method = 'fischer' }, white = 0) {
  const all = advanced ? structuredClone(parts) : [{ moves: 0, minutes: 0, increment }];
  const extra = method === 'delay' ? 0 : all[0].increment * 1000;
  return {
    // ms left for the left and right side
    left: (advanced ? [parts[0].minutes, parts[0].black ?? parts[0].minutes] : minutes).map((m) => Math.round(m * 60000) + extra)[white ? 'reverse' : 'slice'](),
    white, // which side is White until the first press, then see isWhite()
    parts: all,
    method,
    spent: 0, // ms used on the move being played
    bonus: 0, // ms the last press gave, so that press can be taken back
    moves: [0, 0],
    turn: null, // 0 or 1: whose time runs, null before the first press
    since: null, // when the running stretch began, null when paused
    flagged: null, // who ran out of time
  };
}

// Is this a whole, sensible time setting or saved game? Saved data can be damaged.
const isMs = (n) => Number.isFinite(n) && n >= 0;
const isPlayer = (p) => p === null || p === 0 || p === 1;
const isPair = (a, ok) => Array.isArray(a) && a.length === 2 && a.every(ok);
// Only the last part lasts the rest of the game
const isParts = (a) => Array.isArray(a) && a.length > 0 && a.every((p, i) => !!p && isMs(p.minutes) && isMs(p.increment) && (p.black === undefined || (isMs(p.black) && p.black > 0))
  && Number.isInteger(p.moves) && (i === a.length - 1 ? p.moves === 0 : p.moves > 0));
export const isTime = (t) => !!t && isPair(t.minutes, (m) => m >= 1 && m <= 180 && Number.isInteger(m)) && isMs(t.increment)
  && (t.method === undefined || METHODS.includes(t.method))
  && (t.parts === undefined || (isParts(t.parts) && t.parts[0].minutes >= 1));
export const isGame = (g) => !!g && isPair(g.left, isMs) && isPair(g.moves, isMs) && isParts(g.parts) && METHODS.includes(g.method) && isMs(g.spent) && isMs(g.bonus)
  && isPlayer(g.turn) && isPlayer(g.flagged) && (g.white === 0 || g.white === 1);

// The most a clock can show, 9:59:59. Extra seconds stop there, as on real clocks
export const MOST = 35999000;

export const isRunning = (g) => g.since !== null;
export const isStarted = (g) => g.turn !== null;

// The part a player is in, and the move it ends at (0: it never ends)
export function partOf(g, player) {
  let end = 0;
  for (const part of g.parts) {
    end += part.moves;
    if (!part.moves) return { part, end: 0 };
    if (g.moves[player] < end) return { part, end };
  }
}

const sinceLast = (g, now) => (isRunning(g) ? Math.max(0, now - g.since) : 0);

// With the delay method: ms until the time starts counting down for this player
export function delayLeft(g, player, now) {
  if (g.method !== 'delay') return 0;
  const used = g.turn === player ? g.spent + sinceLast(g, now) : 0;
  return Math.max(0, partOf(g, player).part.increment * 1000 - used);
}

export function timeLeft(g, player, now) {
  if (g.turn !== player) return g.left[player];
  const passed = sinceLast(g, now);
  const free = g.method === 'delay' ? Math.max(0, partOf(g, player).part.increment * 1000 - g.spent) : 0;
  return Math.max(0, g.left[player] - Math.max(0, passed - free));
}

// Books the time used so far. Returns true if the time just ran out.
export function settle(g, now) {
  if (!isRunning(g)) return false;
  g.left[g.turn] = timeLeft(g, g.turn, now);
  g.spent += sinceLast(g, now);
  g.since = now;
  if (g.left[g.turn] > 0) return false;
  g.flagged = g.turn;
  g.since = null;
  return true;
}

// A player presses their own side. Returns true if it counted.
export function press(g, player, now) {
  if (g.flagged !== null) return false;
  if (!isStarted(g)) {
    if (player === g.white) g.left.reverse(); // Black is on this side after all
    g.turn = 1 - player;
    g.since = now;
    return true;
  }
  if (!isRunning(g) || g.turn !== player) return false;
  if (settle(g, now)) return false;
  const { part } = partOf(g, player);
  g.moves[player] += 1;
  const next = partOf(g, player).part;
  const before = g.left[player];
  // The extra seconds for the next move are given now
  if (g.method === 'fischer') g.left[player] += next.increment * 1000;
  if (g.method === 'bronstein') g.left[player] += Math.min(g.spent, part.increment * 1000) + (next.increment - part.increment) * 1000;
  if (next !== part) g.left[player] += next.minutes * 60000;
  g.left[player] = Math.min(MOST, g.left[player]);
  g.bonus = Math.max(0, g.left[player] - before);
  g.spent = 0;
  g.turn = 1 - player;
  return true;
}

// ---- Corrections, while the clock is paused ----
// White moves first, so with equal moves it is White's turn
export const isWhite = (g, player) => (!isStarted(g) ? g.white === player : g.moves[0] === g.moves[1] ? g.turn === player : g.turn !== player);

// Everything on the left goes to the right, and the other way round
export function swapSides(g) {
  const other = (p) => (p === null ? null : 1 - p);
  g.left.reverse();
  g.moves.reverse();
  g.turn = other(g.turn);
  g.flagged = other(g.flagged);
  g.white = other(g.white);
}

// Gives the turn to the other side. Their last press is taken back, with its move and
// what it gave. If nobody has moved yet, the wrong side pressed first: the colours swap.
export function switchTurn(g) {
  const other = 1 - g.turn;
  if (g.moves[other] > 0) {
    g.moves[other] -= 1;
    g.left[other] = Math.max(1000, g.left[other] - g.bonus);
  } else {
    g.left.reverse();
  }
  g.bonus = 0;
  g.spent = 0;
  g.turn = other;
}

// A copy of the game with corrections: { switched, moves: how many more or fewer for both
// players, time: [ms more or less per side] }. A player who gets time again is back in the game.
export function corrected(g, { switched, moves, time }) {
  const c = structuredClone(g);
  if (switched) switchTurn(c);
  if (moves) { c.moves = c.moves.map((m) => Math.max(0, m + moves)); c.bonus = 0; }
  c.left = c.left.map((ms, p) => (time[p] ? Math.min(MOST, Math.max(1000, ms + time[p])) : ms));
  if (c.flagged !== null && c.left[c.flagged] > 0) c.flagged = null;
  return c;
}

export function pause(g, now) {
  settle(g, now);
  g.since = null;
}

export function resume(g, now) {
  if (isStarted(g) && g.flagged === null && !isRunning(g)) g.since = now;
}

export function formatTime(ms) {
  const s = Math.ceil(ms / 1000);
  const two = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
