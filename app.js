import { newGame, isTime, isGame, press, pause, resume, settle, timeLeft, isRunning, isStarted, partOf, formatTime } from './clock.js';

const $ = (s) => document.querySelector(s);
const sides = [0, 1].map((p) => $(`.side[data-player="${p}"]`));
const presses = [0, 1].map((p) => $(`.press[data-player="${p}"]`));
const PRESETS = [[3, 2], [5, 0], [5, 3], [10, 0], [10, 5], [15, 10], [30, 0], [90, 30]];
// The game in parts: how many moves (0: the rest), minutes added when the part begins, extra seconds per move
const part = (moves, minutes, increment) => ({ moves, minutes, increment });
const TOURNAMENTS = [
  ['World Championship', '120 min for 40 moves, then 30 min, +30 sec from move 41', [part(40, 120, 0), part(0, 30, 30)]],
  ['Classical', '90 min for 40 moves, then 30 min, +30 sec from the start', [part(40, 90, 30), part(0, 30, 30)]],
  ['Long classical', '100 min for 40 moves, 50 min for 20, then 15 min, +30 sec from the start', [part(40, 100, 30), part(20, 50, 30), part(0, 15, 30)]],
];
const LOW = 10000; // the last ten seconds

// ---- What is remembered on this device ----
const KEY = 'chessclock';
let time = { minutes: [10, 10], increment: 0, advanced: false, parts: structuredClone(TOURNAMENTS[0][2]) }; // minutes: White, Black
let sound = true;
let game;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (isTime(saved.time)) time = { ...time, ...saved.time, advanced: saved.time.advanced === true };
  sound = saved.sound !== false;
  // Saved by version 1.1 or older, before a game had parts
  if (saved.game && !saved.game.parts) saved.game.parts = [part(0, 0, saved.game.increment / 1000)];
  // Closed in the middle of a game: come back paused, at the last saved time
  if (isGame(saved.game)) game = { ...saved.game, since: null };
} catch { /* first visit, or storage is blocked */ }
game ||= newGame(time);

function save() {
  const ranOut = settle(game, Date.now());
  try { localStorage.setItem(KEY, JSON.stringify({ time, sound, game })); } catch { /* storage is blocked */ }
  if (ranOut) { flagSound(); keepAwake(); draw(); } // the time ran out just now, as we saved
}

// ---- Sound ----
let audio;
function wakeAudio() {
  if (!sound) return;
  try {
    audio ||= new AudioContext();
    if (audio.state !== 'running') return audio.resume().catch(() => {});
  } catch { /* no sound on this device */ }
}
function beep(freq, length, volume = 0.3, delay = 0) {
  // While the sound is asleep, beeps would pile up and all play at once later
  if (!sound || audio?.state !== 'running') return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length);
}
const click = (player) => beep(player ? 900 : 700, 0.06);
const flagSound = () => [0, 0.25, 0.5].forEach((d) => beep(440, 0.22, 0.5, d));

// ---- A small vibration at every press (Android; iPhone and iPad don't let web pages do it) ----
let owed = false; // refused before the first finger is lifted, so it comes then
const buzz = () => { owed = !!navigator.vibrate && !navigator.vibrate(20); };

// ---- Keep the screen on while the clock runs ----
let lock = null;
let asking = false;
async function keepAwake() {
  if (!isRunning(game)) {
    lock?.release().catch(() => {});
    lock = null;
  } else if (!asking && (!lock || lock.released) && document.visibilityState === 'visible') {
    asking = true;
    try { lock = await navigator.wakeLock.request('screen'); } catch { /* not supported, or battery saver */ }
    asking = false;
    if (!isRunning(game)) keepAwake();
  }
}

// ---- Drawing ----
// LCD digits made of seven segments, like the real clock: 1:23.07 and 54.30
const SEGMENTS = ['M8 4H52', 'M56 8V46', 'M56 54V92', 'M8 96H52', 'M4 54V92', 'M4 8V46', 'M8 50H52'];
const DIGITS = ['012345', '12', '01346', '01236', '1256', '02356', '023456', '012', '0123456', '012356'];
function lcd(text, long) { // long: make room for hours
  const slots = long ? 5 : 4;
  const clean = text.replace(/:/g, '');
  const at = (i) => (i - (slots - clean.length)); // right-aligned
  let x = 0;
  let out = '';
  for (let i = 0; i < slots; i++) {
    const d = clean[at(i)];
    const on = d === undefined ? '' : DIGITS[d];
    out += `<g transform="translate(${x} 0)">${SEGMENTS.map((s, n) => `<path d="${s}"${on.includes(n) ? '' : ' class="ghost"'}/>`).join('')}</g>`;
    x += 74;
    if (i === slots - 3) { // before the seconds: a dot
      out += `<path d="M${x - 1} 96h9"/>`;
      x += 18;
    } else if (long && i === 0) { // after the hours: a colon
      out += `<path d="M${x - 1} 30h9M${x - 1} 70h9"${clean.length === 5 ? '' : ' class="ghost"'}/>`;
      x += 18;
    }
  }
  return { html: `<g transform="translate(14 0) skewX(-7)">${out}</g>`, box: `-2 -4 ${x + 6} 108` };
}

function draw() {
  const now = Date.now();
  const started = isStarted(game);
  const over = game.flagged !== null;
  // White moves first, so with equal moves it is White's turn
  // Before the start, White is shown on the left if the two times are different
  const white = started ? (game.moves[0] === game.moves[1] ? game.turn : 1 - game.turn) : game.left[0] !== game.left[1] ? 0 : null;
  const texts = [0, 1].map((p) => formatTime(timeLeft(game, p, now)));
  const long = texts.some((t) => t.length > 5);
  sides.forEach((el, p) => {
    const timeEl = el.querySelector('.time');
    if (timeEl.dataset.text !== texts[p] + long) {
      timeEl.dataset.text = texts[p] + long;
      const { html, box } = lcd(texts[p], long);
      timeEl.setAttribute('viewBox', box);
      timeEl.setAttribute('aria-label', `${p ? 'Right' : 'Left'} side: ${texts[p]}`);
      timeEl.innerHTML = html;
    }
    const { part: { increment }, end } = partOf(game, p);
    el.classList.toggle('out', game.flagged === p);
    setText(el.querySelector('.mode'), game.flagged === p ? 'OUT OF TIME' : increment ? `FISCH +${increment}` : '');
    setText(el.querySelector('.moves'), started ? `Moves: ${game.moves[p]}${end ? `/${end}` : ''}` : '');
    const king = el.querySelector('.king').classList;
    king.toggle('white', white === p);
    king.toggle('black', white !== null && white !== p);
    presses[p].classList.toggle('down', started && game.turn !== p); // pressed last
    presses[p].classList.toggle('up', started && game.turn === p);
  });
  setText($('.status'), over ? '' : !started ? 'Black presses first' : isRunning(game) ? '▶\uFE0E' : 'Paused');
  const running = isRunning(game);
  $('#play').disabled = !started || over;
  $('#play').setAttribute('aria-label', running ? 'Pause' : 'Continue');
  $('#settings').disabled = running;
  $('#reset').disabled = running || !started;
  $('#sound').classList.toggle('off', !sound);
  $('#sound').setAttribute('aria-pressed', sound);
}
function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

// ---- The clock ticking ----
let lastBeep = null;
let lastSave = 0;
function tick() {
  if (!isRunning(game)) return;
  const now = Date.now();
  if (settle(game, now)) {
    flagSound();
    changed();
    return;
  }
  const ms = game.left[game.turn];
  const second = ms < LOW ? `${game.turn}:${Math.floor(ms / 1000)}` : null;
  if (second && second !== lastBeep) beep(1200, 0.04, 0.12);
  lastBeep = second;
  if (now - lastSave > 1000) { lastSave = now; save(); }
  draw();
}
setInterval(tick, 50);

function changed() { save(); keepAwake(); draw(); }

// ---- Tapping ----
function tap(player) {
  const awake = wakeAudio();
  const before = game.flagged;
  if (press(game, player, Date.now())) { buzz(); if (awake) awake.then(() => click(player)); else click(player); }
  else if (game.flagged !== before) flagSound();
  else return;
  changed();
}
presses.forEach((el, p) => {
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) tap(p); }); // counts as the finger lands
  el.addEventListener('click', (e) => { if (e.detail === 0) tap(p); }); // keyboard
});
// iPhone and iPad only allow sound once a finger has been lifted
document.addEventListener('pointerup', () => { wakeAudio(); keepAwake(); if (owed) buzz(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());

$('#play').onclick = () => {
  if (isRunning(game)) {
    pause(game, Date.now());
    if (game.flagged !== null) flagSound();
  } else resume(game, Date.now());
  changed();
};
$('#sound').onclick = () => { sound = !sound; wakeAudio(); click(0); changed(); };

function startOver() { game = newGame(time); changed(); }
$('#reset').onclick = () => (game.flagged !== null ? startOver() : $('#reset-dialog').showModal());
$('#reset-cancel').onclick = () => $('#reset-dialog').close();
$('#reset-ok').onclick = () => { $('#reset-dialog').close(); startOver(); };

// ---- Setting the time ----
let draft;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function stepper(name, unit, get, set) {
  const el = document.createElement('div');
  el.className = 'stepper';
  const button = (sign, dir, word) => {
    const b = document.createElement('button');
    b.textContent = sign;
    b.setAttribute('aria-label', `${name}: ${word}`);
    const go = () => { set(get() + dir); drawDraft(); };
    let timer;
    const stop = () => clearTimeout(timer);
    b.addEventListener('pointerdown', () => { // hold to go faster
      stop();
      go();
      const again = () => { go(); timer = setTimeout(again, 70); };
      timer = setTimeout(again, 450);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, stop));
    b.addEventListener('click', (e) => { if (e.detail === 0) go(); });
    return b;
  };
  const output = document.createElement('output');
  el.append(button('−', -1, 'less'), output, button('+', 1, 'more'));
  el.update = () => setText(output, `${get()} ${unit}`);
  return el;
}
function row(name, ...rest) {
  const el = document.createElement('div');
  el.className = 'row';
  el.innerHTML = `<span>${name}</span>`;
  el.append(stepper(name, ...rest));
  return el;
}

// Simple: one time for the whole game
$('#simple').append(
  row('White', 'min', () => draft.minutes[0], (v) => { draft.minutes[0] = clamp(v, 1, 180); }),
  row('Black', 'min', () => draft.minutes[1], (v) => { draft.minutes[1] = clamp(v, 1, 180); }),
  row('Extra per move', 'sec', () => draft.increment, (v) => { draft.increment = clamp(v, 0, 60); }),
);
for (const [min, inc] of PRESETS) {
  const b = document.createElement('button');
  b.innerHTML = `<b>${min} min</b><small>${inc ? `+${inc} sec` : 'no extra'}</small>`;
  b.onclick = () => { draft.minutes = [min, min]; draft.increment = inc; drawDraft(); };
  $('#presets').append(b);
}

// Tournament: the game in two or three parts
for (const [name, about, parts] of TOURNAMENTS) {
  const b = document.createElement('button');
  b.innerHTML = `<b>${name}</b><small>${about}</small>`;
  b.onclick = () => { draft.parts = structuredClone(parts); drawParts(); drawDraft(); };
  $('#tournaments').append(b);
}
function drawParts() {
  $('#parts').replaceChildren(...draft.parts.map((part, i) => {
    const el = document.createElement('section');
    el.innerHTML = '<div class="part-top"><h3></h3></div>';
    if (i > 0 && part.moves) {
      const remove = document.createElement('button');
      remove.textContent = 'Remove';
      remove.onclick = () => { draft.parts.splice(i, 1); drawParts(); drawDraft(); };
      el.firstChild.append(remove);
    }
    if (part.moves) el.append(row('Moves', '', () => part.moves, (v) => { part.moves = clamp(v, 1, 99); }));
    el.append(
      row(i ? 'Added time' : 'Time', 'min', () => part.minutes, (v) => { part.minutes = clamp(v, i ? 0 : 1, i ? 120 : 180); }),
      row('Extra per move', 'sec', () => part.increment, (v) => { part.increment = clamp(v, 0, 60); }),
    );
    return el;
  }));
  $('#add-part').hidden = draft.parts.length > 2;
}
$('#add-part').onclick = () => {
  draft.parts.splice(-1, 0, { moves: 20, minutes: 30, increment: draft.parts.at(-2).increment });
  drawParts();
  drawDraft();
};
$('#tab-simple').onclick = () => { draft.advanced = false; drawDraft(); };
$('#tab-advanced').onclick = () => { draft.advanced = true; drawDraft(); };

function drawDraft() {
  $('#simple').hidden = draft.advanced;
  $('#advanced').hidden = !draft.advanced;
  $('#tab-simple').setAttribute('aria-pressed', !draft.advanced);
  $('#tab-advanced').setAttribute('aria-pressed', draft.advanced);
  document.querySelectorAll('.stepper').forEach((el) => el.update());
  [...$('#presets').children].forEach((b, i) => {
    const [min, inc] = PRESETS[i];
    b.classList.toggle('chosen', draft.minutes.every((m) => m === min) && draft.increment === inc);
  });
  [...$('#tournaments').children].forEach((b, i) => b.classList.toggle('chosen', sameParts(draft.parts, TOURNAMENTS[i][2])));
  let from = 1;
  document.querySelectorAll('#parts h3').forEach((h, i) => {
    const { moves } = draft.parts[i];
    setText(h, moves ? `Move ${from} to ${from + moves - 1}` : `From move ${from}`);
    from += moves;
  });
}
const sameParts = (a, b) => a.length === b.length
  && a.every((p, i) => p.moves === b[i].moves && p.minutes === b[i].minutes && p.increment === b[i].increment);
$('#settings').onclick = () => {
  draft = structuredClone(time);
  drawParts();
  drawDraft();
  setText($('#time-ok'), isStarted(game) ? 'Start new game' : 'Use this time');
  $('#time-dialog').showModal();
  $('#time-dialog').scrollTop = 0;
};
$('#time-cancel').onclick = () => $('#time-dialog').close();
$('#time-ok').onclick = () => { time = draft; $('#time-dialog').close(); startOver(); };

// ---- Installing as an app ----
let installPrompt = null; // Chrome and Edge give us their own install box
const isApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('#install-row').hidden = isApp();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });
addEventListener('appinstalled', () => { installPrompt = null; $('#install-row').hidden = true; });
$('#install').onclick = () => {
  if (installPrompt) {
    installPrompt.prompt();
    installPrompt = null; // it can only be used once
    return;
  }
  const steps = isApple
    ? ['Open this page in Safari', 'Tap the Share button: the square with an arrow pointing up', 'Choose Add to Home Screen, then Add']
    : ['Open the browser menu', 'Choose Install app or Add to Home screen'];
  $('#install-steps').innerHTML = steps.map((s) => `<li>${s}</li>`).join('');
  $('#time-dialog').close();
  $('#install-dialog').showModal();
};
$('#install-ok').onclick = () => $('#install-dialog').close();

// ---- Leaving and coming back ----
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
  else { tick(); keepAwake(); draw(); }
});
addEventListener('pagehide', save);

draw();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
