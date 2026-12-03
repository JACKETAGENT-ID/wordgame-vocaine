// Paints the forge into the DOM: orders, rack tiles, typed word, feedback, tally.
import { RARE, VALUES } from './words.js';
import { ROUNDS } from './forge.js';

export function render(game, els) {
  els.coins.textContent = `${game.coins} coins`;
  els.round.textContent = `Round ${game.round} / ${ROUNDS}`;
  els.orders.innerHTML = '';
  for (const order of game.orders) {
    const card = document.createElement('div');
    card.className = `order${order.filled ? ' filled' : ''}`;
    card.textContent = `${order.filled ? '✓ ' : '○ '}${order.text}${order.filled ? ` — ${order.filledBy}` : ''}`;
    els.orders.appendChild(card);
  }
  els.rack.innerHTML = '';
  for (const letter of game.rack) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `tile${RARE.has(letter) ? ' rare' : ''}${game.locked.has(letter) ? ' locked' : ''}`;
    tile.disabled = game.locked.has(letter);
    tile.innerHTML = `<span class="letter">${letter}</span><span class="value">${VALUES[letter]}</span>`;
    tile.title = game.locked.has(letter) ? `${letter} overheated — locked this turn` : `${letter}, ${VALUES[letter]} points`;
    tile.addEventListener('click', () => els.onTile(letter));
    els.rack.appendChild(tile);
  }
  els.word.textContent = game.typed || '— type a word —';
  els.feedback.textContent = game.feedback;
  els.log.innerHTML = '';
  for (const entry of game.log) {
    const row = document.createElement('div');
    row.className = 'log-row';
    row.textContent = `${entry.word} — ${entry.coins} coins${entry.rare ? ' (x2 heat)' : ''}${entry.quench ? ' (QUENCH)' : ''}${entry.orders ? ` ★ ${entry.orders} order${entry.orders > 1 ? 's' : ''}` : ''}`;
    els.log.appendChild(row);
  }
  const locked = [...game.locked];
  els.heat.textContent = locked.length
    ? `🔥 OVERHEATED: ${locked.join(', ')} locked this turn — forge other letters!`
    : 'Heat: calm. Forging the same letter twice in a row overheats it.';
  els.best.textContent = game.bestWord ? `Best word: ${game.bestWord} (${game.bestCoins} coins)` : 'Best word: —';
  els.endTally.textContent = game.screen === 'end'
    ? `Total coins: ${game.coins}  •  Orders filled: ${game.filled} / ${ROUNDS * 3}  •  Best word: ${game.bestWord || '—'} (${game.bestCoins} coins)  •  Words forged: ${game.forges}`
    : '';
  document.body.dataset.screen = game.screen;
}
