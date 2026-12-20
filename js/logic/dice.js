/* Lucky Chips: Dice logic (World 2). No screen code.
   A roll is 0 to 9999, shown as 0.00 to 99.99. "Under X" wins when the roll is below X.00,
   "Over X" wins when it is X.00 or more. The payout is CONFIG.DICE.RETURN / chance, so every
   choice pays back the same (112%): rare wins pay a lot, likely wins pay a little. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const C = () => CONFIG.DICE;
export const clampTarget = t => Math.max(C().MIN_TARGET, Math.min(C().MAX_TARGET, Math.round(Number(t) || C().DEFAULT_TARGET)));
// Chance of winning, in whole percent (2..98).
export const chancePct = (target, mode) => (mode === 'over' ? 100 - clampTarget(target) : clampTarget(target));
// Multiplier in basis points (1x = 10000), rounded down.
export const multBp = (target, mode) => Math.floor((C().RETURN * 10000 * 100) / chancePct(target, mode));
export const multiplier = (target, mode) => multBp(target, mode) / 10000;
export const roll = (rng = sharedRng) => rng.int(10000);
export const wins = (r, target, mode) => (mode === 'over' ? r >= clampTarget(target) * 100 : r < clampTarget(target) * 100);
export const payout = (bet, r, target, mode) => (wins(r, target, mode) ? (bet * BigInt(multBp(target, mode))) / 10000n : 0n);
export const exactReturn = (target, mode) => (chancePct(target, mode) / 100) * (multBp(target, mode) / 10000);
export const fmtRoll = r => (r / 100).toFixed(2);
