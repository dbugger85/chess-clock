// The clock itself, with no screen code, so node can test it.
// Time is worked out from timestamps, so a slow or sleeping phone never makes it wrong.

export function newGame({ minutes, increment }) {
  return {
    left: minutes.map((m) => m * 60000), // ms left for player 1 and 2
    increment: increment * 1000,
    moves: [0, 0],
    turn: null, // 0 or 1: whose time runs, null before the first press
    since: null, // when the running stretch began, null when paused
    flagged: null, // who ran out of time
  };
}

export const isRunning = (g) => g.since !== null;
export const isStarted = (g) => g.turn !== null;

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
    g.turn = 1 - player;
    g.since = now;
    return true;
  }
  if (!isRunning(g) || g.turn !== player) return false;
  if (settle(g, now)) return false;
  g.left[player] += g.increment;
  g.moves[player] += 1;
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
