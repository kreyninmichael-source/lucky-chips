/* Lucky Chips: start-up. Log in (or create an account), load that player's save,
   set up each game, then show the lobby. */
import './effects.js';
import './feel.js';
import './core.js';
import './three3d/engine.js'; // after core.js: it uses window.LC
import './three3d/cine.js';
import './slots.js';
import './blackjack.js';
import './roulette.js';
import './plinko.js';
import './mines.js';
import './crash.js';
import './w2/lobby.js';
import './w2/dice.js';
import './w2/wheel.js';
import './w2/tower.js';
import './w2/hilo.js';
import './pages.js';
import './settings.js';
import './lobby.js';
import './bank.js';
import './shop.js';
import './ranksui.js';
import './leaderboard.js';
import './themes.js';
import { start as startAccounts } from './account-ui.js';
import * as Cloud from './cloud.js';

{
  const LC = window.LC;

  async function boot() {
    LC.fx.init();
    LC.feel.init();
    LC.hydrateIcons();
    // 1. Who is playing? (Shows Create Account / Log In if nobody is logged in on this device.)
    let user;
    try {
      user = await startAccounts();
    } catch (e) {
      console.error(e);
      document.getElementById('authBody').innerHTML =
        '<p class="auth-error">Lucky Chips could not start. Check your internet connection and refresh the page.</p>';
      return;
    }

    // 2. Load their save (the newer of this device's copy and the online copy).
    LC.load(user, user.cloud);
    if (Cloud.isConfigured()) {
      LC.setCloudQueue(payload => Cloud.queueSave(user.uid, payload));
      // Upload right away when the page is hidden or closed.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) Cloud.flushNow().catch(() => {});
      });
      window.addEventListener('pagehide', () => { Cloud.flushNow().catch(() => {}); });
    }

    // 3. Set up the games and show the lobby.
    LC.slots.init();
    LC.blackjack.init();
    LC.roulette.init();
    LC.plinko.init();
    LC.mines.init();
    LC.crash.init();
    LC.world2.init();
    LC.dice.init();
    LC.wheel.init();
    LC.tower.init();
    LC.hilo.init();
    LC.pages.init();
    LC.settings.init();
    LC.bankUI.init();
    LC.shopUI.init();
    LC.ranksUI.init();
    LC.leaderboardUI.init();
    LC.themes.init();
    LC.start();
    const lk = document.getElementById('lkSettings');
    if (lk) lk.textContent = user.displayName;

    // 4. A brand new account: save it online now and add it to the public leaderboard.
    if (user.isNew && Cloud.isConfigured()) {
      LC.save(true);
      Cloud.flushNow().catch(e => console.warn('First online save failed, will retry.', e));
      Cloud.createLeaderboardEntry(user.uid, user.displayName, LC.state.wallet + LC.state.bank)
        .catch(e => console.warn('Leaderboard entry not created yet.', e));
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // Offline play and "Add to Home Screen" (only works when served over http/https).
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // When a new version is ready, a small banner offers to refresh (tap = switch to it and reload).
    const showUpdate = worker => {
      if (document.getElementById('updateBanner')) return;
      const b = document.createElement('button');
      b.id = 'updateBanner';
      b.className = 'update-banner';
      b.innerHTML = '<b>New update available</b><span>Tap to refresh</span>';
      b.addEventListener('click', () => { b.disabled = true; askedToUpdate = true; worker.postMessage('skipWaiting'); });
      document.body.appendChild(b);
    };
    // Reload only after the player tapped the banner (the very first visit also changes the controller).
    let askedToUpdate = false;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (askedToUpdate && !reloading) { reloading = true; location.reload(); } });
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(reg => {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
      });
      // Check for a new version now and then while the game stays open.
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    }).catch(e => console.warn('Service worker not registered', e)));
  }
}
