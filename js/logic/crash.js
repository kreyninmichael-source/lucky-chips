/* Lucky Chips: Crash logic. No screen code.
   The crash point is picked BEFORE the rocket launches.
   A share of rockets (INSTANT_CRASH) crash at 1.00x. Otherwise the chance of reaching X is RETURN(X) / X,
   so cashing out at X pays back RETURN(X) (capped by the instant-crash chance for tiny targets). */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const C = () => CONFIG.CRASH;

// Payback for cashing out at multiplier x (a plain number like 2.5), e.g. 1.02 = 102%.
export function returnAt(x) {
  const c = C();
  if (x <= c.LOW_UNTIL) return c.RETURN_LOW;
  if (x >= c.HIGH_FROM) return c.RETURN_HIGH;
  const f = Math.log(x / c.LOW_UNTIL) / Math.log(c.HIGH_FROM / c.LOW_UNTIL);
  return c.RETURN_LOW + (c.RETURN_HIGH - c.RETURN_LOW) * f;
}

// Chance the rocket reaches multiplier x (never more than 1 - INSTANT_CRASH).
export const survival = x => Math.min(1 - C().INSTANT_CRASH, returnAt(x) / x);

// Crash point in hundredths (e.g. 245 = 2.45x). 100 means it crashes right away.
export function crashPoint(rng = sharedRng) {
  const u = rng.float(); // [0, 1)
  const max = C().MAX_MULTIPLIER;
  if (u >= survival(1)) return 100;
  if (u < survival(max)) return max * 100;
  // Find the multiplier where the chance of getting that far equals u.
  let lo = 1;
  let hi = max;
  for (let i = 0; i < 64; i++) {
    const mid = Math.sqrt(lo * hi);
    if (survival(mid) > u) lo = mid;
    else hi = mid;
  }
  return Math.max(100, Math.floor(lo * 100 + 1e-9));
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
export const exactReturn = (target = 200) => (target / 100) * survival(target / 100);
