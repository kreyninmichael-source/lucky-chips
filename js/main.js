/* Lucky Chips: start-up. Loads the save, sets up each game, then shows the lobby. */
import './audio.js';
import './effects.js';
import './core.js';
import './slots.js';
import './blackjack.js';
import './roulette.js';
import './pages.js';

{
  const LC = window.LC;

  function boot() {
    LC.load();
    LC.fx.init();
    LC.slots.init();
    LC.blackjack.init();
    LC.roulette.init();
    LC.pages.init();
    LC.start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
