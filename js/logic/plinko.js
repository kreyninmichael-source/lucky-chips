/* Lucky Chips: Plinko logic. No screen code.
   The ball's whole path (left/right at every row) is picked BEFORE it is dropped.
   The animation just follows this path, so physics never decides the result. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';
import { mulDecimal } from './chips.js';

const C = () => CONFIG.PLINKO;

// Returns { path: [0/1 per row, 1 = right], slot: landing slot 0..ROWS }.
export function drop(rng = sharedRng) {
  const path = [];
  for (let r = 0; r < C().ROWS; r++) path.push(rng.int(2));
  return { path, slot: path.reduce((s, x) => s + x, 0) };
}

export const multiplierFor = slot => C().MULTIPLIERS[slot];

// Payout for a slot (includes the bet), rounded down to whole chips.
export const payout = (bet, slot) => mulDecimal(bet, multiplierFor(slot));

// The exact long-run payback from the multipliers.
export function exactReturn() {
  const n = C().ROWS;
  let choose = 1; // n choose k
  let rtp = 0;
  for (let k = 0; k <= n; k++) {
    rtp += (choose / 2 ** n) * C().MULTIPLIERS[k];
    choose = (choose * (n - k)) / (k + 1);
  }
  return rtp;
}
