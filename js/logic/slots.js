/* Lucky Chips: slot machine logic (3 reels, 6 symbols, one center line). No screen code. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const C = () => CONFIG.SLOTS;

// Spin three reels. Returns three symbol indexes, e.g. [0, 0, 3].
export const spin = (rng = sharedRng) => [0, 1, 2].map(() => rng.weighted(C().WEIGHTS));

// A random symbol for decoration (the rows above and below the line).
export const randomSymbol = (rng = sharedRng) => rng.weighted(C().WEIGHTS);

// Score a spin. The payout includes the bet.
export function evaluate(result, bet) {
  const [a, b, c] = result;
  const cfg = C();
  let mult = 0;
  let kind = 'none';
  let winners = [];
  if (a === b && b === c) {
    mult = cfg.PAY_3_OF_A_KIND[a];
    kind = a === cfg.JACKPOT_SYMBOL ? 'jackpot' : 'three';
    winners = [0, 1, 2];
  } else if (a === b) {
    mult = cfg.PAY_FIRST_2[a];
    kind = 'pair';
    winners = [0, 1];
  }
  return { kind, mult, winners, payout: bet * BigInt(mult) };
}

// The exact long-run payback from the weights and paytable (e.g. 0.9596 = 95.96%).
export function exactReturn() {
  const cfg = C();
  const total = cfg.WEIGHTS.reduce((s, w) => s + w, 0);
  let rtp = 0;
  cfg.WEIGHTS.forEach((w, i) => {
    const p = w / total;
    rtp += p * p * p * cfg.PAY_3_OF_A_KIND[i];
    rtp += p * p * (1 - p) * cfg.PAY_FIRST_2[i];
  });
  return rtp;
}
