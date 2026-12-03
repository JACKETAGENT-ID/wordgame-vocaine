// Word Forge rules: orders, rack, heat, quench and coins. Pure logic, no DOM.
import { BAG, RARE, VALUES, WORDS, wordPoints } from './words.js';

export const ROUNDS = 5;
export const RACK_SIZE = 7;
export const ORDER_BONUS = 15;
export const QUENCH_BONUS = 25;

/** Deterministic RNG so a seed always deals the same forge. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBag(rng) {
  const bag = [];
  for (const [letter, count] of Object.entries(BAG))
    for (let i = 0; i < count; i += 1) bag.push(letter);
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function pickOrder(rng, round) {
  const kind = Math.floor(rng() * 5);
  if (kind === 0) {
    const n = 4 + Math.floor(rng() * 3); // 4-6 letters
    return { kind: 'len', n, text: `Forge a ${n}-letter word`, check: (w) => w.length === n };
  }
  if (kind === 1) {
    const letter = LETTERS[Math.floor(rng() * 26)];
    return { kind: 'contains', letter, text: `Forge a word containing ${letter}`, check: (w) => w.includes(letter) };
  }
  if (kind === 2) {
    const letter = LETTERS[Math.floor(rng() * 26)];
    return { kind: 'starts', letter, text: `Forge a word starting with ${letter}`, check: (w) => w.startsWith(letter) };
  }
  if (kind === 3) {
    const n = 10 + round * 2;
    return { kind: 'points', n, text: `Forge a word worth ${n}+ points`, check: (w) => wordPoints(w) >= n };
  }
  return { kind: 'long', n: 7, text: 'Forge any 7-letter word', check: (w) => w.length >= 7 };
}

export function makeOrders(rng, round) {
  const orders = [];
  const seen = new Set();
  while (orders.length < 3) {
    const order = pickOrder(rng, round);
    const key = `${order.kind}:${order.n ?? ''}:${order.letter ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    orders.push({ ...order, filled: false, filledBy: '' });
  }
  return orders;
}

export function createGame(seed) {
  const rng = mulberry32(seed);
  const bag = buildBag(rng);
  const game = {
    seed, rng, bag, round: 1, coins: 0, filled: 0, forges: 0,
    bestWord: '', bestCoins: 0, rack: [], orders: [], log: [],
    feedback: 'Type a word from your ingots, then press Enter to forge it.',
    screen: 'title', locked: new Set(), prevLetters: new Set(), lastWord: '',
  };
  game.rack = drawRack(game);
  game.orders = makeOrders(rng, 1);
  return game;
}

export function drawRack(game) {
  const rack = [];
  while (rack.length < RACK_SIZE && game.bag.length > 0) rack.push(game.bag.pop());
  while (rack.length < RACK_SIZE) rack.push(LETTERS[Math.floor(game.rng() * 26)]);
  return rack;
}

function rackCounts(rack) {
  const counts = {};
  for (const letter of rack) counts[letter] = (counts[letter] ?? 0) + 1;
  return counts;
}

/** Why a word cannot be forged, or '' when it can. */
export function forgeError(game, word) {
  if (word.length < 3) return 'Too short — forge a word of 3 letters or more.';
  if (!WORDS.has(word.toLowerCase())) return `"${word}" is not in the forge's word list.`;
  const counts = rackCounts(game.rack);
  for (const ch of word) {
    if (game.locked.has(ch)) return `${ch} overheated — it is locked for this turn.`;
    if ((counts[ch] ?? 0) <= 0) return `No ${ch} ingot on your rack.`;
    counts[ch] -= 1;
  }
  return '';
}

/** Forge a word: score it, fill matching orders, consume ingots, draw fresh ones. */
export function forgeWord(game, word) {
  const error = forgeError(game, word);
  if (error) { game.feedback = error; return { ok: false, error }; }
  const points = wordPoints(word);
  const rare = [...word].some((ch) => RARE.has(ch));
  let coins = points;
  const bonuses = [];
  if (rare) { coins *= 2; bonuses.push('RARE-LETTER HEAT x2'); }
  if (word.length === RACK_SIZE) { coins += QUENCH_BONUS; bonuses.push(`QUENCH +${QUENCH_BONUS}`); }
  let orderBonus = 0;
  const filledNow = [];
  for (const order of game.orders) {
    if (!order.filled && order.check(word)) {
      order.filled = true; order.filledBy = word; orderBonus += ORDER_BONUS; filledNow.push(order.text);
    }
  }
  coins += orderBonus;
  game.coins += coins;
  game.filled += filledNow.length;
  game.forges += 1;
  if (coins > game.bestCoins) { game.bestCoins = coins; game.bestWord = word; }
  // Heat: a letter forged twice in a row overheats and locks for the next turn.
  const letters = new Set(word);
  const overheated = [...letters].filter((ch) => game.prevLetters.has(ch));
  game.locked = new Set(overheated);
  game.prevLetters = letters;
  game.lastWord = word;
  // Consume the ingots used, then draw fresh ones from the bag.
  const counts = rackCounts(game.rack);
  for (const ch of word) counts[ch] -= 1;
  game.rack = [];
  for (const [letter, n] of Object.entries(counts)) for (let i = 0; i < n; i += 1) game.rack.push(letter);
  while (game.rack.length < RACK_SIZE && game.bag.length > 0) game.rack.push(game.bag.pop());
  while (game.rack.length < RACK_SIZE) game.rack.push(LETTERS[Math.floor(game.rng() * 26)]);
  game.feedback = `Forged ${word} — ${points} pts${rare ? ' x2 rare heat' : ''}${filledNow.length ? `, order filled +${ORDER_BONUS}` : ''}${word.length === RACK_SIZE ? `, QUENCH +${QUENCH_BONUS}` : ''} = ${coins} coins.`;
  game.log.unshift({ word, coins, points, rare, quench: word.length === RACK_SIZE, orders: filledNow.length });
  game.log = game.log.slice(0, 5);
  return { ok: true, coins, points, rare, filled: filledNow };
}

/** Melt the rack for fresh ingots; clears any overheated locks. Costs nothing, ends the turn. */
export function meltRack(game) {
  game.bag.push(...game.rack);
  for (let i = game.bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(game.rng() * (i + 1));
    [game.bag[i], game.bag[j]] = [game.bag[j], game.bag[i]];
  }
  game.rack = drawRack(game);
  game.locked = new Set();
  game.prevLetters = new Set();
  game.feedback = 'Rack melted and re-cast — fresh ingots, heat cleared.';
}

export function nextRound(game) {
  if (game.round >= ROUNDS) { game.screen = 'end'; game.feedback = 'The forge cools. Final tally below.'; return false; }
  game.round += 1;
  game.orders = makeOrders(game.rng, game.round);
  game.locked = new Set();
  game.prevLetters = new Set();
  game.feedback = `Round ${game.round} — new orders from the town.`;
  return true;
}

export function startGame(game) {
  game.screen = 'play';
  game.feedback = 'Round 1 — fill the orders before the round ends.';
}

/** First forgeable word in the list, preferring one that fills an open order. */
export function findWord(game, preferOrder = true) {
  const tryList = (predicate) => {
    for (const word of WORDS) {
      const upper = word.toUpperCase();
      if (upper.length > RACK_SIZE) continue;
      if (forgeError(game, upper)) continue;
      if (predicate(upper)) return upper;
    }
    return '';
  };
  if (preferOrder) {
    const hit = tryList((w) => game.orders.some((o) => !o.filled && o.check(w)));
    if (hit) return hit;
  }
  return tryList(() => true);
}
export { VALUES };
