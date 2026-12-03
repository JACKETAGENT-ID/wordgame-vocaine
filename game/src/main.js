// Boot: keyboard-first play, clickable tiles, and ?shot= staging for screenshots.
// ?seed=N fixes the deal. ?shot=start|play|end stages that scene instead of play,
// renders it twice and sets window.__shotReady for a screenshot.
import { createGame, forgeWord, meltRack, nextRound, startGame } from './forge.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const status = document.getElementById('status');

const els = {
  coins: document.getElementById('coins'),
  round: document.getElementById('round'),
  orders: document.getElementById('orders'),
  rack: document.getElementById('rack'),
  word: document.getElementById('word'),
  feedback: document.getElementById('feedback'),
  heat: document.getElementById('heat'),
  log: document.getElementById('log'),
  best: document.getElementById('best'),
  endTally: document.getElementById('endTally'),
  onTile: (letter) => addLetter(letter),
};

let game = shot ? stageShot(shot, seed) : createGame(seed);
game.typed = '';

function draw() { render(game, els); }
function announce(message) { status.textContent = message; }

function addLetter(letter) {
  if (game.screen !== 'play') return;
  if (game.typed.length >= 7) return;
  if (!game.rack.includes(letter)) return;
  const used = [...game.typed].filter((c) => c === letter).length;
  const have = game.rack.filter((c) => c === letter).length;
  if (used >= have) return;
  game.typed += letter;
  draw();
}

function forge() {
  if (game.screen !== 'play' || !game.typed) return;
  const result = forgeWord(game, game.typed);
  announce(result.ok ? game.feedback : game.feedback);
  if (result.ok) game.typed = '';
  draw();
}

document.getElementById('startBtn').addEventListener('click', () => {
  startGame(game); announce('Round 1 — fill the orders.'); draw();
});
document.getElementById('forgeBtn').addEventListener('click', forge);
document.getElementById('meltBtn').addEventListener('click', () => { meltRack(game); draw(); });
document.getElementById('nextBtn').addEventListener('click', () => { nextRound(game); draw(); });
document.getElementById('againBtn').addEventListener('click', () => {
  game = createGame(Math.floor(Math.random() * 4294967296));
  game.typed = ''; startGame(game); draw();
});

document.addEventListener('keydown', (event) => {
  if (game.screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault(); startGame(game); draw(); return;
  }
  if (game.screen === 'end' && event.key === 'Enter') {
    game = createGame(Math.floor(Math.random() * 4294967296));
    game.typed = ''; startGame(game); draw(); return;
  }
  if (game.screen !== 'play') return;
  if (event.key === 'Enter') { forge(); return; }
  if (event.key === 'Backspace') { game.typed = game.typed.slice(0, -1); draw(); return; }
  if (event.key.toLowerCase() === 'm') { meltRack(game); draw(); return; }
  if (/^[a-zA-Z]$/.test(event.key)) addLetter(event.key.toUpperCase());
});

draw();
if (shot) {
  // Render twice (fonts/layout settle), then signal the screenshot taker.
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
  announce(shot === 'end' ? `Final tally. ${game.coins} coins.` : 'Word Forge.');
} else {
  announce('Word Forge. Press Enter or click to start.');
}
