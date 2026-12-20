/* Lucky Chips: blackjack logic. No screen code.
   Rules come from CONFIG.BLACKJACK: 6 decks, blackjack pays 6:5, dealer hits soft 17,
   split up to 4 hands, split aces get one card each, no double after split.
   Every action returns a list of "events" (cards dealt) so the screen can animate them. */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const C = () => CONFIG.BLACKJACK;

// ----------------------------------------------------------------- cards
export function newShoe(rng = sharedRng) {
  const cards = [];
  for (let d = 0; d < C().DECKS; d++) {
    for (const s of SUITS) for (const r of RANKS) cards.push({ r, s, red: s === '♥' || s === '♦' });
  }
  rng.shuffle(cards);
  return { cards, size: cards.length };
}
export const needsShuffle = shoe => !shoe || shoe.cards.length < shoe.size * C().RESHUFFLE_WHEN_LEFT;
const draw = shoe => ({ ...shoe.cards.pop() });

export const cardValue = c => (c.r === 'A' ? 11 : c.r === 'J' || c.r === 'Q' || c.r === 'K' ? 10 : Number(c.r));

export function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += cardValue(c);
    if (c.r === 'A') aces++;
  }
  while (total > 21 && aces) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}
export const isBlackjack = cards => cards.length === 2 && handValue(cards).total === 21;

// ----------------------------------------------------------------- round
const newHand = (bet, cards = [], fromSplit = false) =>
  ({ cards, bet, doubled: false, done: false, fromSplit, splitAces: false });

// Deal a new round. The bet must already have been taken from the wallet.
export function startRound(shoe, bet) {
  const round = { hands: [newHand(bet)], dealer: [], active: 0, phase: 'player', events: [] };
  const ev = [];
  const give = (to, hidden = false) => {
    const card = draw(shoe);
    if (to === 'dealer') {
      card.hidden = hidden;
      round.dealer.push(card);
      ev.push({ to: 'dealer', card, hidden });
    } else {
      round.hands[0].cards.push(card);
      ev.push({ to: 'player', hand: 0, card });
    }
  };
  give('player'); give('dealer'); give('player'); give('dealer', true);

  // Dealer checks for blackjack when showing an ace or a ten-value card.
  const up = round.dealer[0];
  const dealerBJ = cardValue(up) >= 10 && isBlackjack(round.dealer);
  const playerBJ = isBlackjack(round.hands[0].cards);
  if (dealerBJ || playerBJ) {
    round.hands[0].done = true;
    ev.push(...reveal(round));
    round.phase = 'done';
  } else {
    round.hands[0].done = false;
  }
  round.events = ev;
  return round;
}

function reveal(round) {
  const hole = round.dealer.find(c => c.hidden);
  if (!hole) return [];
  hole.hidden = false;
  return [{ to: 'reveal', card: hole }];
}

export const activeHand = round => round.hands[round.active];

// Move to the next unfinished hand, or to the dealer's turn.
function advance(round) {
  while (round.active < round.hands.length && round.hands[round.active].done) round.active++;
  if (round.active < round.hands.length) return [];
  round.active = round.hands.length - 1;
  const allBust = round.hands.every(h => handValue(h.cards).total > 21);
  if (allBust) {
    round.phase = 'done';
    return reveal(round);
  }
  round.phase = 'dealer';
  return [];
}

// After a card: bust or 21 ends the hand automatically.
function afterCard(round, hand) {
  const v = handValue(hand.cards).total;
  if (v >= 21) hand.done = true;
  return hand.done ? advance(round) : [];
}

export const canHit = round => round.phase === 'player' && !activeHand(round).done;

export function canDouble(round, wallet) {
  if (round.phase !== 'player') return false;
  const h = activeHand(round);
  if (h.done || h.cards.length !== 2) return false;
  if (h.fromSplit && !C().DOUBLE_AFTER_SPLIT) return false;
  const only = C().DOUBLE_ONLY_ON;
  if (only && only.length && !only.includes(handValue(h.cards).total)) return false;
  return wallet >= h.bet;
}

export function canSplit(round, wallet) {
  if (round.phase !== 'player') return false;
  const h = activeHand(round);
  if (h.done || h.cards.length !== 2) return false;
  if (round.hands.length >= C().MAX_HANDS) return false;
  if (cardValue(h.cards[0]) !== cardValue(h.cards[1])) return false;
  if (h.splitAces && !C().RESPLIT_ACES) return false;
  return wallet >= h.bet;
}

export function hit(round, shoe) {
  if (!canHit(round)) return [];
  const idx = round.active;
  const hand = round.hands[idx];
  const card = draw(shoe);
  hand.cards.push(card);
  return [{ to: 'player', hand: idx, card }, ...afterCard(round, hand)];
}

export function stand(round) {
  if (!canHit(round)) return [];
  activeHand(round).done = true;
  return advance(round);
}

// The extra bet (same as the hand's bet) must already have been taken from the wallet.
export function double(round, shoe) {
  const idx = round.active;
  const hand = round.hands[idx];
  hand.bet *= 2n;
  hand.doubled = true;
  const card = draw(shoe);
  hand.cards.push(card);
  hand.done = true;
  return [{ to: 'player', hand: idx, card, doubled: true }, ...advance(round)];
}

// The extra bet (same as the hand's bet) must already have been taken from the wallet.
export function split(round, shoe) {
  const idx = round.active;
  const hand = round.hands[idx];
  const aces = hand.cards[0].r === 'A';
  const second = newHand(hand.bet, [hand.cards.pop()], true);
  hand.fromSplit = true;
  round.hands.splice(idx + 1, 0, second);
  const ev = [{ to: 'split', hand: idx }];
  for (const [i, h] of [[idx, hand], [idx + 1, second]]) {
    const card = draw(shoe);
    h.cards.push(card);
    ev.push({ to: 'player', hand: i, card });
    if (aces) {
      h.splitAces = true;
      h.done = true; // split aces get one card only
    } else if (handValue(h.cards).total === 21) {
      h.done = true;
    }
  }
  ev.push(...advance(round));
  return ev;
}

// Dealer reveals and draws to 17 (hits soft 17 if the rule is on).
export function dealerPlay(round, shoe) {
  if (round.phase !== 'dealer') return [];
  const ev = reveal(round);
  for (;;) {
    const v = handValue(round.dealer);
    const hitSoft = C().DEALER_HITS_SOFT_17 && v.total === 17 && v.soft;
    if (v.total < 17 || hitSoft) {
      const card = draw(shoe);
      round.dealer.push(card);
      ev.push({ to: 'dealer', card, hidden: false });
    } else break;
  }
  round.phase = 'done';
  return ev;
}

// Work out every hand's result. Returns totals as BigInt.
export function settle(round) {
  const [num, den] = C().BLACKJACK_PAYS;
  const d = handValue(round.dealer).total;
  const dealerBJ = isBlackjack(round.dealer) && round.dealer.length === 2;
  const single = round.hands.length === 1;
  let totalBet = 0n;
  let totalPayout = 0n;
  const hands = round.hands.map(h => {
    const p = handValue(h.cards).total;
    const playerBJ = single && !h.fromSplit && isBlackjack(h.cards);
    let outcome;
    if (playerBJ && dealerBJ) outcome = 'push';
    else if (playerBJ) outcome = 'blackjack';
    else if (dealerBJ) outcome = 'lose';
    else if (p > 21) outcome = 'bust';
    else if (d > 21 || p > d) outcome = 'win';
    else if (p < d) outcome = 'lose';
    else outcome = 'push';
    let payout = 0n;
    if (outcome === 'blackjack') payout = h.bet + (h.bet * BigInt(num)) / BigInt(den);
    else if (outcome === 'win') payout = h.bet * 2n;
    else if (outcome === 'push') payout = h.bet;
    totalBet += h.bet;
    totalPayout += payout;
    return { outcome, payout, bet: h.bet, total: p };
  });
  // Coming out ahead on the whole round: a bonus on that profit (see CONFIG.BLACKJACK.WIN_BONUS_PCT).
  const pct = BigInt(C().WIN_BONUS_PCT || 0);
  if (pct > 0n && totalPayout > totalBet) totalPayout += ((totalPayout - totalBet) * pct) / 100n;
  return { hands, totalBet, totalPayout, dealerTotal: d, dealerBJ };
}

// ------------------------------------------------- basic strategy (for tests)
// A standard strategy chart for 6 decks, dealer hits soft 17, no double after split.
export function basicStrategy(round, wallet) {
  const h = activeHand(round);
  const up = cardValue(round.dealer[0]);
  const upV = up === 11 ? 11 : up; // ace = 11
  const v = handValue(h.cards);
  const dbl = canDouble(round, wallet);
  const spl = canSplit(round, wallet);
  const inR = (a, b) => upV >= a && upV <= b;

  if (spl) {
    const r = cardValue(h.cards[0]);
    if (r === 11 || r === 8) return 'split';
    if (r === 9 && (inR(2, 6) || inR(8, 9))) return 'split';
    if (r === 7 && inR(2, 7)) return 'split';
    if (r === 6 && inR(3, 6)) return 'split';
    if ((r === 2 || r === 3) && inR(4, 7)) return 'split';
  }
  if (v.soft && v.total <= 21) {
    const t = v.total;
    if (t >= 20) return 'stand';
    if (t === 19) return dbl && upV === 6 ? 'double' : 'stand';
    if (t === 18) {
      if (inR(2, 6)) return dbl ? 'double' : 'stand';
      if (inR(7, 8)) return 'stand';
      return 'hit';
    }
    if (t === 17) return dbl && inR(3, 6) ? 'double' : 'hit';
    if (t === 15 || t === 16) return dbl && inR(4, 6) ? 'double' : 'hit';
    if (t === 13 || t === 14) return dbl && inR(5, 6) ? 'double' : 'hit';
    return 'hit';
  }
  const t = v.total;
  if (t >= 17) return 'stand';
  if (t >= 13) return inR(2, 6) ? 'stand' : 'hit';
  if (t === 12) return inR(4, 6) ? 'stand' : 'hit';
  if (t === 11) return dbl ? 'double' : 'hit';
  if (t === 10) return dbl && inR(2, 9) ? 'double' : 'hit';
  if (t === 9) return dbl && inR(3, 6) ? 'double' : 'hit';
  return 'hit';
}

// Play one whole round with basic strategy (for tests and the balance simulator).
// Returns { totalBet, totalPayout }. Wallet is treated as unlimited.
export function autoPlayRound(shoe, bet, rng = sharedRng) {
  if (needsShuffle(shoe)) Object.assign(shoe, newShoe(rng));
  const round = startRound(shoe, bet);
  const unlimited = 1n << 200n;
  while (round.phase === 'player') {
    const move = basicStrategy(round, unlimited);
    if (move === 'split') split(round, shoe);
    else if (move === 'double') double(round, shoe);
    else if (move === 'stand') stand(round);
    else hit(round, shoe);
  }
  dealerPlay(round, shoe);
  return settle(round);
}
