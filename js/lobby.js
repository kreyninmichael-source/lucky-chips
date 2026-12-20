/* Lucky Chips: the game tiles on the Play tab. */
import { ART, GAME_INFO, NEW_GAMES } from './art.js';

{
  const LC = window.LC;
  const ORDER = ['slots', 'blackjack', 'roulette', 'plinko', 'mines', 'crash'];

  // NEW: one of this update's new games, until the player has tried it.
  // HOT: the game the player has played the most (once they've played it 20+ times).
  function tags(state) {
    const games = state.stats.games;
    let hot = null;
    let most = 19;
    for (const g of ORDER) if (games[g] && games[g].rounds > most) { most = games[g].rounds; hot = g; }
    const out = {};
    for (const g of ORDER) {
      if (NEW_GAMES.includes(g) && !(games[g] && games[g].rounds > 0)) out[g] = 'new';
      else if (g === hot) out[g] = 'hot';
    }
    return out;
  }

  function render(grid, state) {
    const t = tags(state);
    grid.innerHTML = ORDER.map(g => {
      const info = GAME_INFO[g];
      const tag = t[g] ? `<span class="tile-tag ${t[g]}">${t[g].toUpperCase()}</span>` : '';
      return `<button class="panel tile" data-nav="${g}" style="--tile-bg:${info.bg};--tile-glow:${info.glow}" aria-label="Play ${info.name}">
        <span class="tile-art" aria-hidden="true">${ART[g]}<img class="tile-shot" src="assets/tiles/${g}.jpg" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>
        <span class="tile-name">${info.name}</span>
        <span class="tile-desc">${info.desc}</span>
        ${tag}
      </button>`;
    }).join('');
  }

  LC.setTileRenderer(render);
}
