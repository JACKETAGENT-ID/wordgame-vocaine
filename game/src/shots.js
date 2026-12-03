// Screenshot scenes behind ?shot=start|play|end. Each plays the real rules forward
// from a fresh seeded game with a simple autopilot, so every frame is a real game
// state and the same seed always gives the same frame.
import { createGame, findWord, forgeWord, meltRack, nextRound, startGame } from './forge.js';

/** Forge one word, melting the rack for fresh ingots when no word fits. */
function forgeBest(game) {
  for (let melt = 0; melt < 4; melt += 1) {
    const word = findWord(game);
    if (word) return forgeWord(game, word);
    meltRack(game);
  }
  return null;
}

/** Stage `name` on a fresh game and return it ready to render. */
export function stageShot(name, seed) {
  const game = createGame(seed);
  if (name !== 'play' && name !== 'end') return game; // title: how-to screen
  startGame(game);
  // Play scene: forge two real words in round 1, leaving orders + feedback visible.
  for (let i = 0; i < 2; i += 1) if (!forgeBest(game)) break;
  if (name === 'play') return game;
  // End scene: play all 5 rounds to the final tally.
  for (let round = 1; round <= 5; round += 1) {
    for (let tries = 0; tries < 12; tries += 1) {
      if (game.orders.every((o) => o.filled)) break;
      if (!forgeBest(game)) break;
    }
    nextRound(game);
  }
  return game;
}
