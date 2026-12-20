/* Lucky Chips: Hi-Lo logic (World 2). No screen code.
   Cards come from an endless deck: every rank (Ace = 1 ... King = 13) is equally likely each time.
   Guess 'hi' (next card is the same or higher) or 'lo' (same or lower). Each right guess multiplies the
   win by the fair odds of that guess; the cash-out is RETURN x that, so any way of playing pays back 112%. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const SUITS = ['♠', '♥', '♦', '♣'];
export const RANK_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const draw = (rng = sharedRng) => {
  const r = 1 + rng.int(13);
  const s = SUITS[rng.int(4)];
  return { r, s, red: s === '♥' || s === '♦' };
};
// How many of the 13 ranks win this guess from rank r.
export const winningRanks = (r, guess) => (guess === 'hi' ? 14 - r : r);
export const chance = (r, guess) => winningRanks(r, guess) / 13;
export const isRight = (from, to, guess) => (guess === 'hi' ? to >= from : to <= from);

export function startRound(bet, rng = sharedRng) {
  return { bet, card: draw(rng), history: [], num: 1n, den: 1n, phase: 'playing' }; // playing | boom | cashed
}
// Exact multiplier [numerator, denominator] right now (RETURN applied once guesses have been made).
export function multiplierFraction(round) {
  if (!round.history.length) return [1n, 1n];
  const keep = BigInt(Math.round(CONFIG.HILO.RETURN * 10000));
  return [BigInt(round.num) * keep, BigInt(round.den) * 10000n];
}
export function multiplier(round) {
  const [n, d] = multiplierFraction(round);
  return Number((n * 1000000n) / d) / 1000000;
}
// The multiplier if the next guess is right (for showing on the buttons).
export function nextMultiplier(round, guess) {
  const w = winningRanks(round.card.r, guess);
  const keep = CONFIG.HILO.RETURN;
  return (Number(round.num) * 13) / (Number(round.den) * w) * keep;
}
// Guess. Returns { right, card } or null. ALL IN shield: while the cash-out after this guess stays at or
// under round.shieldUpTo, a wrong card is drawn again until it is a right one.
export function guess(round, g, rng = sharedRng) {
  if (round.phase !== 'playing' || (g !== 'hi' && g !== 'lo')) return null;
  const from = round.card.r;
  const w = winningRanks(from, g);
  let card = draw(rng);
  const after = (Number(round.num) * 13) / (Number(round.den) * w) * CONFIG.HILO.RETURN;
  if (!isRight(from, card.r, g) && round.shieldUpTo && after <= round.shieldUpTo) {
    for (let i = 0; i < 60 && !isRight(from, card.r, g); i++) card = draw(rng);
  }
  const right = isRight(from, card.r, g);
  round.history.push({ from: round.card, guess: g, to: card, right });
  round.card = card;
  if (right) {
    round.num = BigInt(round.num) * 13n;
    round.den = BigInt(round.den) * BigInt(w);
  } else round.phase = 'boom';
  return { right, card };
}
export const canCashOut = round => round.phase === 'playing' && round.history.length > 0;
export function cashOutValue(round) {
  const [n, d] = multiplierFraction(round);
  return (round.bet * n) / d;
}
