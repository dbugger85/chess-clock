// The clock itself, with no screen code, so node can test it.
// Time is worked out from timestamps, so a slow or sleeping phone never makes it wrong.

// A game has one or more parts: { moves, minutes, increment }. `moves` is how many
// moves the part lasts (0: the rest of the game), `minutes` is added when it begins,
// `increment` is the extra seconds after every move in it.
export function newGame({ minutes, increment, advanced, parts }) {
  return {
    // ms left for the left and right side. Until the first press we guess that White is on the left
    left: (advanced ? [parts[0].minutes, parts[0].minutes] : minutes).map((m) => m * 60000),
    parts: advanced ? structuredClone(parts) : [{ moves: 0, minutes: 0, increment }],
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
const isParts = (a) => Array.isArray(a) && a.length > 0 && a.every((p, i) => !!p && isMs(p.minutes) && isMs(p.increment)
  && Number.isInteger(p.moves) && (i === a.length - 1 ? p.moves === 0 : p.moves > 0));
export const isTime = (t) => !!t && isPair(t.minutes, (m) => m >= 1 && m <= 180 && Number.isInteger(m)) && isMs(t.increment)
  && (t.parts === undefined || (isParts(t.parts) && t.parts.length > 1 && t.parts[0].minutes >= 1));
export const isGame = (g) => !!g && isPair(g.left, isMs) && isPair(g.moves, isMs) && isParts(g.parts) && isPlayer(g.turn) && isPlayer(g.flagged);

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

export function timeLeft(g, player, now) {
  const used = isRunning(g) && g.turn === player ? Math.max(0, now - g.since) : 0;
  return Math.max(0, g.left[player] - used);
}

// Books the time used so far. Returns true if the time just ran out.
export function settle(g, now) {
  if (!isRunning(g)) return false;
  g.left[g.turn] = timeLeft(g, g.turn, now);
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
    if (player === 0) g.left.reverse(); // Black is on the left after all
    g.turn = 1 - player;
    g.since = now;
    return true;
  }
  if (!isRunning(g) || g.turn !== player) return false;
  if (settle(g, now)) return false;
  const { part } = partOf(g, player);
  g.left[player] += part.increment * 1000;
  g.moves[player] += 1;
  const next = partOf(g, player).part;
  if (next !== part) g.left[player] += next.minutes * 60000;
  g.turn = 1 - player;
  return true;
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
