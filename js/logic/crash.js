/* Lucky Chips: Crash logic. No screen code.
   The crash point is picked BEFORE the rocket launches. The chance the rocket
   reaches multiplier X is (1 - house edge) / X, so every cash-out target pays back 97%. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const C = () => CONFIG.CRASH;

// Crash point in hundredths (e.g. 245 = 2.45x). 100 means it crashes right away.
export function crashPoint(rng = sharedRng) {
  const u = rng.float(); // [0, 1)
  const raw = Math.floor((100 * (1 - C().HOUSE_EDGE)) / (1 - u));
  return Math.max(100, Math.min(raw, C().MAX_MULTIPLIER * 100));
}

// Start a round. The bet must already have been taken from the wallet.
export const startRound = (bet, rng = sharedRng) => ({ bet, point: crashPoint(rng), phase: 'flying', cashedAt: null });

// Multiplier (in hundredths, rounded down) after `seconds` of flight.
export const multiplierAt = seconds => Math.floor(100 * Math.exp(C().GROWTH_PER_SECOND * Math.max(0, seconds)));

// Seconds of flight until the multiplier reaches `hundredths`.
export const secondsUntil = hundredths => Math.log(hundredths / 100) / C().GROWTH_PER_SECOND;

// Cash out at a multiplier (hundredths). Only allowed above 1.00x and before the crash point.
// Returns the payout (includes the bet), or null if it is too late.
export function cashOut(round, atHundredths) {
  if (round.phase !== 'flying') return null;
  const m = Math.floor(atHundredths);
  if (m <= 100 || m > round.point) return null;
  round.phase = 'cashed';
  round.cashedAt = m;
  return (round.bet * BigInt(m)) / 100n;
}

// The rocket reached its crash point without a cash-out.
export function crash(round) {
  if (round.phase === 'flying') round.phase = 'crashed';
  return 0n;
}

// Exact payback for a player who always cashes out at `target` hundredths.
export const exactReturn = (target = 200) => (target / 100) * Math.min(1, (1 - C().HOUSE_EDGE) / (target / 100));
