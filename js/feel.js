// Game feel: small touches that make every tap and win land.
// - Phones that support it give a tiny vibration on taps and a stronger one on wins
//   (only while sound effects are on, so a muted game is also a still one).
// - Chips pop when you add them to a bet.
// Strengths come from theme.css (--haptic-*). No game logic lives here.
import { getSettings } from './sound.js';

const LC = window.LC;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cssNum = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;

function haptic(kind = 'tap') {
  if (!navigator.vibrate) return;
  const s = getSettings();
  if (s.muted || s.sfx <= 0) return;
  const ms = cssNum(`--haptic-${kind}`);
  if (!ms) return;
  try {
    navigator.vibrate(kind === 'big' ? [ms, 60, ms] : ms);
  } catch { /* some browsers block vibration until the first tap; nothing to do */ }
}

function bump(el, cls) {
  if (reduced()) return;
  el.classList.remove(cls);
  void el.offsetWidth; // restart the animation
  el.classList.add(cls);
}

LC.feel = {
  haptic,
  init() {
    // One listener for the whole page: pointerdown answers before the click lands.
    document.addEventListener('pointerdown', e => {
      const t = e.target.closest('.btn, .chip, .mtile, .bcell, .tile, .game-row, .lh-btn, .icon-btn, .tab');
      if (!t || t.disabled) return;
      haptic('tap');
      if (t.classList.contains('chip') && t.closest('.bp-chips')) bump(t, 'chip-bump');
    }, { passive: true });

    // Wins vibrate in proportion to their size.
    const celebrate = LC.fx.celebrate;
    LC.fx.celebrate = opts => {
      if (opts && opts.net > 0n) {
        const big = opts.jackpot || opts.allIn || opts.ratio >= LC.config.BIG_WIN_AT;
        haptic(big ? 'big' : 'win');
      }
      return celebrate(opts);
    };
  },
};
