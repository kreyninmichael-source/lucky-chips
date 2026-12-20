/* Lucky Chips: Tower logic (World 2). No screen code.
   Every floor has `doors` doors and `traps` traps, placed when the round starts. Pick a safe door to
   climb; hit a trap and the bet is lost. Cash out any time after the first floor.
   After N floors the cash-out is RETURN x the fair odds of surviving N floors. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const C = () => CONFIG.TOWER;
export const LEVELS = () => Object.keys(C().LEVELS);
export const levelOf = name => C().LEVELS[name] || C().LEVELS[C().DEFAULT_LEVEL];

export function startRound(bet, level, rng = sharedRng) {
  const L = levelOf(level);
  const traps = Array.from({ length: C().FLOORS }, () => rng.shuffle(Array.from({ length: L.doors }, (_, i) => i)).slice(0, L.traps));
  return { bet, level: C().LEVELS[level] ? level : C().DEFAULT_LEVEL, traps, picks: [], phase: 'playing' }; // playing | top | boom | cashed
}

// Exact multiplier [numerator, denominator] after `floors` safe floors.
export function multiplierFraction(level, floors) {
  const L = levelOf(level);
  const keep = BigInt(Math.round(C().RETURN * 10000));
  return [BigInt(L.doors) ** BigInt(floors) * keep, BigInt(L.doors - L.traps) ** BigInt(floors) * 10000n];
}
export function multiplier(level, floors) {
  if (floors === 0) return 1;
  const [n, d] = multiplierFraction(level, floors);
  return Number((n * 1000000n) / d) / 1000000;
}
export const floorNow = round => round.picks.length;
export const canCashOut = round => (round.phase === 'playing' && round.picks.length > 0) || round.phase === 'top';

// Pick door `door` on the current floor. Returns 'safe', 'boom' or null.
// ALL IN shield: while the cash-out after this floor stays at or under round.shieldUpTo, a trap behind
// the picked door moves to another door on that floor instead.
export function pick(round, door, rng = sharedRng) {
  if (round.phase !== 'playing') return null;
  const L = levelOf(round.level);
  if (!(door >= 0 && door < L.doors)) return null;
  const f = round.picks.length;
  const traps = round.traps[f];
  round.picks.push(door);
  if (traps.includes(door) && round.shieldUpTo && multiplier(round.level, f + 1) <= round.shieldUpTo) {
    const free = [];
    for (let i = 0; i < L.doors; i++) if (!traps.includes(i)) free.push(i);
    if (free.length) traps[traps.indexOf(door)] = free[rng.int(free.length)];
  }
  if (traps.includes(door)) { round.phase = 'boom'; return 'boom'; }
  if (round.picks.length === C().FLOORS) round.phase = 'top';
  return 'safe';
}
export function cashOutValue(round) {
  const [n, d] = multiplierFraction(round.level, round.picks.length);
  return (round.bet * n) / d;
}
// Payback when you always cash out after `floors` floors (for tests).
export function exactReturn(level, floors) {
  const L = levelOf(level);
  return Math.pow((L.doors - L.traps) / L.doors, floors) * multiplier(level, floors);
}
