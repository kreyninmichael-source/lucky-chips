/* Lucky Chips: the ALL IN Lucky Draw (V4). No screen code.
   When a round is ALL IN, each game draws up to CONFIG.ALL_IN.*_TRIES results and keeps the first one
   the player wins. Each draw is an ordinary fair draw, so whatever is kept is a real result that the
   animation simply plays. If no draw wins, the last one stands (and the ALL IN Shield refunds part of it). */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';
import * as Slots from './slots.js';
import * as R from './roulette.js';
import * as Plinko from './plinko.js';
import * as Crash from './crash.js';
import * as BJ from './blackjack.js';
import * as Dice from './dice.js';
import * as Wheel from './wheel.js';

const C = () => CONFIG.ALL_IN;
const tries = k => Math.max(1, Math.floor(C()[k] || 1));

// Slots: a reel result (3 symbols) that pays more than the bet, if one comes up.
export function luckySlots(bet, rng = sharedRng) {
  let result;
  for (let i = 0; i < tries('SLOTS_TRIES'); i++) {
    result = Slots.spin(rng);
    if (Slots.evaluate(result, bet).payout > bet) return result;
  }
  return result;
}

// Roulette: a pocket that pays more than everything on the table. Covering every number or both
// colors can never come out ahead, so those bets get no help.
export function luckyRoulette(bets, rng = sharedRng) {
  const total = R.totalBet(bets);
  let n;
  for (let i = 0; i < tries('ROULETTE_TRIES'); i++) {
    n = R.spin(rng);
    if (R.payout(bets, n) > total) return n;
  }
  return n;
}

// Plinko: a drop that lands on a multiplier above 1x.
export function luckyPlinko(bet, rng = sharedRng) {
  let d;
  for (let i = 0; i < tries('PLINKO_TRIES'); i++) {
    d = Plinko.drop(rng);
    if (Plinko.payout(bet, d.slot) > bet) return d;
  }
  return d;
}

// Crash: the rocket flies as far as the best of CRASH_DRAWS rockets.
export function luckyCrashPoint(rng = sharedRng) {
  let best = 0;
  for (let i = 0; i < tries('CRASH_DRAWS'); i++) best = Math.max(best, Crash.crashPoint(rng));
  return best;
}

// Blackjack: shuffle the cards left in the shoe until the coming round is one that basic strategy wins.
// Changes shoe.cards in place (the shoe was already random; this only picks one of its orders).
export function luckyShoe(shoe, bet, rng = sharedRng) {
  for (let i = 0; i < tries('BLACKJACK_TRIES'); i++) {
    const copy = { cards: shoe.cards.map(c => ({ ...c })), size: shoe.size };
    const res = BJ.autoPlayRound(copy, bet, rng);
    if (res.totalPayout > res.totalBet) return true;
    rng.shuffle(shoe.cards);
  }
  return false;
}

// Mines: the cap for an ALL IN round (stored on the round, see Mines.reveal).
export const minesShield = () => C().MINES_SHIELD_UP_TO || 0;

// ---------------------------------------------------------------- World 2
// Dice: a roll that wins the chosen target.
export function luckyDice(target, mode, rng = sharedRng) {
  let r;
  for (let i = 0; i < tries('DICE_TRIES'); i++) {
    r = Dice.roll(rng);
    if (Dice.wins(r, target, mode)) return r;
  }
  return r;
}
// Prize Wheel: a segment above 1x.
export function luckyWheel(risk, rng = sharedRng) {
  let i0;
  for (let i = 0; i < tries('WHEEL_TRIES'); i++) {
    i0 = Wheel.spin(risk, rng);
    if (Wheel.multiplierAt(risk, i0) > 1) return i0;
  }
  return i0;
}
export const towerShield = () => C().TOWER_SHIELD_UP_TO || 0;
export const hiloShield = () => C().HILO_SHIELD_UP_TO || 0;
