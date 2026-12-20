/* Lucky Chips: World 2, the Space Station lobby (V4). Gems on top, then the four Gem games.
   Each game row has a small space scene drawn in code behind it (no pictures to download). */
import { GAME_INFO, gameIcon } from '../art.js';

{
  const LC = window.LC;
  const ORDER = ['dice', 'wheel', 'tower', 'hilo'];

  // A little space scene per game: a planet, a ring and a few stars in the game's color.
  function scene(g) {
    const c = GAME_INFO[g].neon;
    const seed = g.length * 7;
    const stars = Array.from({ length: 14 }, (_, i) => {
      const x = (i * 53 + seed * 11) % 300, y = (i * 37 + seed * 5) % 120;
      return `<circle cx="${x}" cy="${y}" r="${i % 4 ? 0.9 : 1.6}" fill="#fff" opacity="${0.35 + (i % 3) * 0.2}"/>`;
    }).join('');
    return `<svg viewBox="0 0 300 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="pl-${g}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".25" stop-color="${c}"/><stop offset="1" stop-color="#0a0a24"/></radialGradient>
      <radialGradient id="gl-${g}"><stop offset="0" stop-color="${c}" stop-opacity=".45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
      <rect width="300" height="120" fill="#060a1c"/>${stars}
      <circle cx="225" cy="62" r="80" fill="url(#gl-${g})"/>
      <circle cx="225" cy="62" r="38" fill="url(#pl-${g})"/>
      <ellipse cx="225" cy="62" rx="64" ry="13" fill="none" stroke="${c}" stroke-opacity=".55" stroke-width="3" transform="rotate(-16 225 62)"/>
    </svg>`;
  }

  function render() {
    const grid = document.getElementById('w2Grid');
    if (!grid) return;
    grid.innerHTML = ORDER.map(g => {
      const info = GAME_INFO[g];
      return `<button class="panel game-row w2-row" data-nav="${g}" style="--gi:${info.neon}" aria-label="Play ${info.name}">
        <span class="gr-shot" aria-hidden="true">${scene(g)}</span>
        ${gameIcon(g)}
        <span class="gr-text"><span class="gr-name">${info.name}</span><span class="gr-desc">${info.desc}</span></span>
        <span class="gr-play" aria-hidden="true">PLAY</span>
      </button>`;
    }).join('');
  }

  // The world switch shows which world you are in.
  function markWorld() {
    const w = document.body.dataset.world || '1';
    document.querySelectorAll('[data-world-btn]').forEach(b => {
      const on = b.dataset.worldBtn === w;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
  }

  LC.world2 = {
    init() {
      render();
      // Each game page title gets its neon icon.
      for (const g of ORDER) {
        const t = document.querySelector(`.game-screen[data-game="${g}"] .game-title`);
        if (t && !t.querySelector('.gicon')) t.insertAdjacentHTML('afterbegin', gameIcon(g, 'sm'));
      }
      LC.registerScreen('world2', { onShow() { markWorld(); LC.afterChange(); } });
      // "Get Gems" opens the Bank on the Gem exchange.
      document.addEventListener('click', e => {
        if (e.target.closest('[data-bank-gems]')) setTimeout(() => LC.bankUI && LC.bankUI.openGems && LC.bankUI.openGems(), 300);
      });
      new MutationObserver(markWorld).observe(document.body, { attributes: true, attributeFilter: ['data-world'] });
      markWorld();
    },
  };
}
