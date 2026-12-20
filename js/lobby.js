/* Lucky Chips: the game list on the Play tab (V3.5 "Lounge" look): a neon icon, the name and a Play button
   over a picture of the real 3D game. Also puts each game's neon icon next to its page title. */
import { GAME_INFO, NEW_GAMES, gameIcon } from './art.js';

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
      return `<button class="panel game-row" data-nav="${g}" style="--gi:${info.neon}" aria-label="Play ${info.name}">
        <span class="gr-shot" aria-hidden="true"><img src="assets/tiles/${g}.jpg" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>
        ${gameIcon(g)}
        <span class="gr-text"><span class="gr-name">${info.name}${tag}</span><span class="gr-desc">${info.desc}</span></span>
        <span class="gr-play" aria-hidden="true">PLAY</span>
      </button>`;
    }).join('');
  }

  // "Missions 2/3" on the Lounge card glides down to the missions card and makes it glow for a moment.
  document.getElementById('lhMissions')?.addEventListener('click', () => {
    const card = document.getElementById('missionsCard');
    if (!card) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
    card.classList.remove('flash');
    void card.offsetWidth; // restart the glow if tapped twice
    card.classList.add('flash');
  });

  // Each game page title gets its neon icon.
  for (const g of ORDER) {
    const title = document.querySelector(`.game-screen[data-game="${g}"] .game-title`);
    if (title && !title.querySelector('.gicon')) title.insertAdjacentHTML('afterbegin', gameIcon(g, 'sm'));
  }

  LC.setTileRenderer(render);
}
