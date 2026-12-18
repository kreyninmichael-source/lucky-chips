/* Lucky Chips: start-up. Loads the save, sets up each game, then shows the lobby. */
import './audio.js';
import './effects.js';
import './core.js';
import './slots.js';
import './blackjack.js';
import './roulette.js';
import './plinko.js';
import './mines.js';
import './crash.js';
import './pages.js';

{
  const LC = window.LC;

  function boot() {
    LC.load();
    LC.fx.init();
    LC.slots.init();
    LC.blackjack.init();
    LC.roulette.init();
    LC.plinko.init();
    LC.mines.init();
    LC.crash.init();
    LC.pages.init();
    LC.start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // Offline play and "Add to Home Screen" (only works when served over http/https).
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service worker not registered', e)));
  }
}
