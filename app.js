import { newGame, press, pause, resume, settle, timeLeft, isRunning, isStarted, formatTime } from './clock.js';

const $ = (s) => document.querySelector(s);
const sides = [0, 1].map((p) => $(`.side[data-player="${p}"]`));
const presses = [0, 1].map((p) => $(`.press[data-player="${p}"]`));
const PRESETS = [[3, 2], [5, 0], [5, 3], [10, 0], [10, 5], [15, 10], [30, 0], [90, 30]];
const LOW = 10000; // the last ten seconds

// ---- What is remembered on this device ----
const KEY = 'chessclock';
let time = { minutes: [10, 10], increment: 0 };
let sound = true;
let game;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  time = saved.time;
  sound = saved.sound;
  game = saved.game;
  // Closed in the middle of a game: come back paused, at the last saved time
  game.since = null;
} catch { /* first visit, or storage is blocked */ }
game ||= newGame(time);

function save() {
  settle(game, Date.now());
  try { localStorage.setItem(KEY, JSON.stringify({ time, sound, game })); } catch { /* storage is blocked */ }
}

// ---- Sound ----
let audio;
function wakeAudio() {
  if (!sound) return;
  try {
    audio ||= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* no sound on this device */ }
}
function beep(freq, length, volume = 0.3, delay = 0) {
  if (!sound || !audio) return;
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
  const white = started ? (game.moves[0] === game.moves[1] ? game.turn : 1 - game.turn) : null;
  const texts = [0, 1].map((p) => formatTime(timeLeft(game, p, now)));
  const long = texts.some((t) => t.length > 5);
  sides.forEach((el, p) => {
    const timeEl = el.querySelector('.time');
    if (timeEl.dataset.text !== texts[p] + long) {
      timeEl.dataset.text = texts[p] + long;
      const { html, box } = lcd(texts[p], long);
      timeEl.setAttribute('viewBox', box);
      timeEl.setAttribute('aria-label', `Player ${p + 1}: ${texts[p]}`);
      timeEl.innerHTML = html;
    }
    el.classList.toggle('out', game.flagged === p);
    setText(el.querySelector('.mode'), game.flagged === p ? 'OUT OF TIME' : game.increment ? `FISCH +${game.increment / 1000}` : '');
    setText(el.querySelector('.moves'), started ? `Moves: ${game.moves[p]}` : '');
    const king = el.querySelector('.king').classList;
    king.toggle('white', started && white === p);
    king.toggle('black', started && white !== p);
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
  wakeAudio();
  const before = game.flagged;
  if (press(game, player, Date.now())) click(player);
  else if (game.flagged !== before) flagSound();
  else return;
  changed();
}
presses.forEach((el, p) => {
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) tap(p); }); // counts as the finger lands
  el.addEventListener('click', (e) => { if (e.detail === 0) tap(p); }); // keyboard
});
// iPhone and iPad only allow sound once a finger has been lifted
document.addEventListener('pointerup', () => { wakeAudio(); keepAwake(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());

$('#play').onclick = () => {
  if (isRunning(game)) pause(game, Date.now()); else resume(game, Date.now());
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
const STEPS = {
  p1: { name: 'Player 1', get: () => draft.minutes[0], set: (v) => { draft.minutes[0] = clamp(v, 1, 180); }, unit: 'min' },
  p2: { name: 'Player 2', get: () => draft.minutes[1], set: (v) => { draft.minutes[1] = clamp(v, 1, 180); }, unit: 'min' },
  inc: { name: 'Extra per move', get: () => draft.increment, set: (v) => { draft.increment = clamp(v, 0, 60); }, unit: 'sec' },
};

for (const el of document.querySelectorAll('.stepper')) {
  const step = STEPS[el.dataset.key];
  const button = (sign, dir, word) => {
    const b = document.createElement('button');
    b.textContent = sign;
    b.setAttribute('aria-label', `${step.name}: ${word}`);
    const go = () => { step.set(step.get() + dir); drawDraft(); };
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
  el.append(button('−', -1, 'less'), document.createElement('output'), button('+', 1, 'more'));
}
for (const [min, inc] of PRESETS) {
  const b = document.createElement('button');
  b.innerHTML = `<b>${min} min</b><small>${inc ? `+${inc} sec` : 'no extra'}</small>`;
  b.onclick = () => { draft = { minutes: [min, min], increment: inc }; drawDraft(); };
  $('#presets').append(b);
}
function drawDraft() {
  for (const el of document.querySelectorAll('.stepper')) {
    const step = STEPS[el.dataset.key];
    el.querySelector('output').textContent = `${step.get()} ${step.unit}`;
  }
  [...$('#presets').children].forEach((b, i) => {
    const [min, inc] = PRESETS[i];
    b.classList.toggle('chosen', draft.minutes.every((m) => m === min) && draft.increment === inc);
  });
}
$('#settings').onclick = () => {
  draft = structuredClone(time);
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
