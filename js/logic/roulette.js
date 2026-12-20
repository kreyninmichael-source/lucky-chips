/* Lucky Chips: European roulette logic (37 pockets, 0 to 36). No screen code.
   Bets are a Map of spot key -> BigInt amount. Every valid spot is listed in SPOTS. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

export const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const POCKETS = 37;

export const colorOf = n => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const keyOf = (type, nums) => `${type}:${[...nums].sort((x, y) => x - y).join('-')}`;

// Build every valid betting spot once.
function buildSpots() {
  const spots = new Map();
  const add = (type, numbers, key = keyOf(type, numbers), label = '') =>
    spots.set(key, { key, type, numbers: [...numbers].sort((a, b) => a - b), label });

  // Straight up: every single number.
  for (let n = 0; n <= 36; n++) add('straight', [n], `straight:${n}`, String(n));

  // Splits: two numbers next to each other on the table.
  // Table columns: 1,4,7... (col 1), 2,5,8... (col 2), 3,6,9... (col 3).
  for (let n = 1; n <= 36; n++) {
    if (n % 3 !== 0) add('split', [n, n + 1]); // side by side in the same row of 3
    if (n <= 33) add('split', [n, n + 3]); // one row further along
  }
  add('split', [0, 1]); add('split', [0, 2]); add('split', [0, 3]);

  // Streets: a row of three, plus the two zero trios (0-1-2, 0-2-3) that pay the same.
  for (let r = 0; r < 12; r++) add('street', [r * 3 + 1, r * 3 + 2, r * 3 + 3]);
  add('street', [0, 1, 2]); add('street', [0, 2, 3]);

  // Corners: four numbers in a square, plus "first four" (0-1-2-3) that pays the same.
  for (let n = 1; n <= 32; n++) if (n % 3 !== 0) add('corner', [n, n + 1, n + 3, n + 4]);
  add('corner', [0, 1, 2, 3]);

  // Lines: two rows of three next to each other.
  for (let r = 0; r < 11; r++) add('line', range(r * 3 + 1, r * 3 + 6));

  // Dozens and columns.
  for (let d = 1; d <= 3; d++) add('dozen', range((d - 1) * 12 + 1, d * 12), `dozen:${d}`, ['1st 12', '2nd 12', '3rd 12'][d - 1]);
  for (let c = 1; c <= 3; c++) add('column', range(1, 36).filter(n => (n - c) % 3 === 0), `column:${c}`, '2 to 1');

  // Even-money bets. 0 makes all of these lose.
  add('red', range(1, 36).filter(n => REDS.has(n)), 'red', 'Red');
  add('black', range(1, 36).filter(n => !REDS.has(n)), 'black', 'Black');
  add('odd', range(1, 36).filter(n => n % 2 === 1), 'odd', 'Odd');
  add('even', range(1, 36).filter(n => n % 2 === 0), 'even', 'Even');
  add('low', range(1, 18), 'low', '1 to 18');
  add('high', range(19, 36), 'high', '19 to 36');
  return spots;
}

export const SPOTS = buildSpots();

// Make the key for an inside bet from its numbers (e.g. splitKey(17, 20) -> "split:17-20").
export const spotKey = (type, numbers) => (type === 'straight' ? `straight:${numbers[0]}` : keyOf(type, numbers));

export const getSpot = key => SPOTS.get(key) || null;
export const payoutRatio = type => CONFIG.ROULETTE.PAYOUTS[type];

// Total of all bets.
export function totalBet(bets) {
  let t = 0n;
  for (const v of bets.values()) t += v;
  return t;
}

// Check a set of bets before a spin. Returns an error message or null.
export function validateBets(bets, wallet) {
  if (!bets.size) return 'Place a bet on the table first.';
  for (const [key, amt] of bets) {
    if (!SPOTS.has(key)) return `Unknown bet spot: ${key}`;
    if (typeof amt !== 'bigint' || amt <= 0n) return 'Every bet must be a whole number above $0.';
  }
  if (totalBet(bets) > wallet) return 'Your bets add up to more than your wallet.';
  return null;
}

// Pick the winning pocket.
export const spin = (rng = sharedRng) => rng.int(POCKETS);

const OUTSIDE_TYPES = new Set(['dozen', 'column', 'red', 'black', 'odd', 'even', 'low', 'high']);

// Total returned to the player for this result (winning bets + their winnings). Losing bets return 0.
export function payout(bets, result) {
  let total = 0n;
  for (const [key, amt] of bets) {
    const spot = SPOTS.get(key);
    if (!spot) continue;
    if (result === 0 && CONFIG.ROULETTE.ZERO_RETURNS_OUTSIDE && OUTSIDE_TYPES.has(spot.type)) { total += amt; continue; } // 0: outside bets come back
    if (!spot.numbers.includes(result)) continue;
    total += amt + amt * BigInt(payoutRatio(spot.type));
  }
  // Coming out ahead on the whole spin: a bonus on that profit (see CONFIG.ROULETTE.WIN_BONUS_PCT).
  const staked = totalBet(bets);
  const pct = BigInt(CONFIG.ROULETTE.WIN_BONUS_PCT || 0);
  if (pct > 0n && total > staked) total += ((total - staked) * pct) / 100n;
  return total;
}

// Which spots won (for highlighting).
export const winningKeys = (bets, result) =>
  [...bets.keys()].filter(k => SPOTS.has(k) && SPOTS.get(k).numbers.includes(result));

// The money really at risk in a set of bets: the average size of the win or loss over all 37 pockets.
// Betting $100 on red is $100 at risk; $100 on red plus $100 on black is only about $5 at risk
// (it's a push except on 0). XP and the level-up bonus cap use this, so covering both sides can't farm XP.
export function riskOf(bets) {
  const total = totalBet(bets);
  let sum = 0n;
  for (let n = 0; n < POCKETS; n++) {
    const net = payout(bets, n) - total;
    sum += net < 0n ? -net : net;
  }
  return sum / BigInt(POCKETS);
}
