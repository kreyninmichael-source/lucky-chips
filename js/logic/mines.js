/* Lucky Chips: Mines logic. No screen code.
   All mine positions are placed BEFORE the first tile is tapped.
   After N safe tiles the cash-out pays (1 - house edge) x the fair odds of surviving N picks.
   The house edge is smaller when there are more mines, so risk is rewarded. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const C = () => CONFIG.MINES;

// Start a round. The bet must already have been taken from the wallet.
export function startRound(bet, mineCount, rng = sharedRng) {
  const tiles = C().TILES;
  const mines = Math.max(C().MIN_MINES, Math.min(C().MAX_MINES, Math.floor(mineCount)));
  const order = rng.shuffle(Array.from({ length: tiles }, (_, i) => i));
  return {
    bet,
    mines,
    minePositions: new Set(order.slice(0, mines)),
    revealed: [],
    phase: 'playing', // playing | cleared (every safe tile found) | boom | cashed
  };
}

// House edge for this many mines: from HOUSE_EDGE_FEWEST_MINES (1 mine) to HOUSE_EDGE_MOST_MINES (24 mines).
export function edgeFor(mines) {
  const c = C();
  const f = (mines - c.MIN_MINES) / Math.max(1, c.MAX_MINES - c.MIN_MINES);
  return c.HOUSE_EDGE_FEWEST_MINES + (c.HOUSE_EDGE_MOST_MINES - c.HOUSE_EDGE_FEWEST_MINES) * Math.max(0, Math.min(1, f));
}

// Multiplier as an exact fraction [numerator, denominator] (BigInt) after `safe` safe picks.
export function multiplierFraction(mines, safe) {
  const tiles = BigInt(C().TILES);
  const m = BigInt(mines);
  let num = 1n;
  let den = 1n;
  for (let i = 0n; i < BigInt(safe); i++) {
    num *= tiles - i;
    den *= tiles - m - i;
  }
  const keepBp = BigInt(Math.round((1 - edgeFor(mines)) * 10000));
  return [num * keepBp, den * 10000n];
}

// The same multiplier as a plain number, for showing on screen (e.g. 1.21).
export function multiplier(mines, safe) {
  if (safe === 0) return 1;
  const [n, d] = multiplierFraction(mines, safe);
  return Number((n * 1000000n) / d) / 1000000;
}

export const safeTilesTotal = round => C().TILES - round.mines;
export const canCashOut = round =>
  (round.phase === 'playing' && round.revealed.length > 0) || round.phase === 'cleared';

// Tap a tile. Returns 'safe', 'boom' or null if the tap is not allowed.
export function reveal(round, tile) {
  if (round.phase !== 'playing') return null;
  if (!(tile >= 0 && tile < C().TILES) || round.revealed.includes(tile)) return null;
  round.revealed.push(tile);
  // ALL IN shield: while the cash-out after this pick stays at or under round.shieldUpTo, a mine under
  // this tile moves to another hidden tile instead of going off.
  if (round.minePositions.has(tile) && round.shieldUpTo && multiplier(round.mines, round.revealed.length) <= round.shieldUpTo) {
    const free = [];
    for (let i = 0; i < C().TILES; i++) if (!round.minePositions.has(i) && !round.revealed.includes(i)) free.push(i);
    if (free.length) {
      round.minePositions.delete(tile);
      round.minePositions.add(free[sharedRng.int(free.length)]);
    }
  }
  if (round.minePositions.has(tile)) {
    round.phase = 'boom';
    return 'boom';
  }
  if (round.revealed.length === safeTilesTotal(round)) round.phase = 'cleared'; // found every safe tile
  return 'safe';
}

// Current cash-out value (includes the bet), rounded down.
export function cashOutValue(round) {
  if (round.phase === 'boom') return 0n;
  const safe = round.revealed.length;
  if (!safe) return round.bet;
  const [n, d] = multiplierFraction(round.mines, safe);
  return (round.bet * n) / d;
}

// Cash out. Returns the payout, or null if cashing out is not allowed
// (no safe tile yet, already exploded, or already paid).
export function cashOut(round) {
  if (!canCashOut(round)) return null;
  const value = cashOutValue(round);
  round.phase = 'cashed';
  return value;
}
