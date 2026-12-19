/* Lucky Chips: player logic: wallet, bets, rounds, XP, levels and level-up bonus.
   No screen code: every function takes the player's state object and changes it. */
import { CONFIG } from '../../config.js';
import { big, log10, percentOf, maxBig, minBig } from './chips.js';

export const GAMES = ['slots', 'blackjack', 'roulette', 'plinko', 'mines', 'crash'];

const gameStats = () => ({ rounds: 0, wins: 0, losses: 0, pushes: 0, wagered: 0n, won: 0n, lost: 0n, best: 0n });

export function newStats() {
  return {
    totalBet: 0n, totalWon: 0n, totalLost: 0n,
    biggestWin: 0n, biggestWinGame: null,
    peakChips: big(CONFIG.START_WALLET),
    bonusChips: 0n,
    spins: 0, jackpots: 0, bigWins: 0,
    blackjacks: 0, doubleWins: 0, bjStreak: 0, bjBestStreak: 0,
    straightWins: 0,
    // all games together
    winStreak: 0, bestWinStreak: 0, megaWins: 0,
    allInWins: 0, allInLosses: 0, biggestAllInWin: 0n,
    // game details (for achievements)
    splitWins: 0, zeroWins: 0, plinkoEdge: 0, maxGemsRound: 0, minesClears: 0,
    crashBest: 0, paperHands: 0,
    // bank, shop, missions, chests, broke gifts
    deposits: 0, purchases: 0, missionDays: 0, chestsOpened: 0, brokeGifts: 0,
    games: Object.fromEntries(GAMES.map(g => [g, gameStats()])),
  };
}

// ------------------------------------------------------------- totals
export const totalChips = state => state.wallet + (state.bank || 0n);

// ------------------------------------------------------------- XP
// XP for one round: every $1 bet is 1 XP, win or lose. (`profit` is kept for callers; it doesn't change XP.)
export function xpForRound(bet, profit = 0n) {
  void profit;
  return Number(maxBig(0n, bet)) * CONFIG.XP.PER_DOLLAR;
}
// Kept for older tests/tools: how "big" an amount is on a log scale.
export const size = amount => log10(maxBig(0n, amount) + 1n) * 10;

// XP for the next level: BASE x GROWTH^(level - 1). Each level costs 5% more than the last.
export function xpToNext(level) {
  const { BASE, GROWTH } = CONFIG.LEVELS;
  return BASE * Math.pow(GROWTH, level - 1);
}
// Total XP needed to get from level 1 to `level` (a formula, so huge jumps are instant to work out).
export function totalXpTo(level) {
  const { BASE, GROWTH } = CONFIG.LEVELS;
  return (BASE * (Math.pow(GROWTH, level - 1) - 1)) / (GROWTH - 1);
}

// Rewards (achievements, missions, chests) are given in percent of a level at the current level.
export const rewardXp = (state, percent) => (percent / 100) * xpToNext(state.level);

// The level reached with this much total XP.
export function levelForXp(total) {
  const { BASE, GROWTH, MAX } = CONFIG.LEVELS;
  let L = 1 + Math.floor(Math.log(1 + (total * (GROWTH - 1)) / BASE) / Math.log(GROWTH));
  if (!Number.isFinite(L)) L = MAX;
  L = Math.max(1, Math.min(MAX, L));
  const t = total * (1 + 1e-12) + 1e-9; // a bar filled to exactly 100% counts as full (rounding)
  while (L < MAX && totalXpTo(L + 1) <= t) L++;
  while (L > 1 && totalXpTo(L) > t) L--;
  return L;
}

// Level badges: one every LEVEL_REWARD_EVERY levels (100, 200, 300 ...).
export function rewardLevels(upTo) {
  const every = CONFIG.LEVEL_REWARD_EVERY;
  return Array.from({ length: Math.floor(Math.min(upTo, CONFIG.LEVELS.MAX) / every) }, (_, i) => (i + 1) * every);
}
export const levelBadges = state => rewardLevels(state.level);

export const isMaxLevel = state => state.level >= CONFIG.LEVELS.MAX;

// Average bet over the last rounds (BigInt, rounded down). 0 if no rounds yet.
export function averageRecentBet(state) {
  const list = state.recentBets || [];
  if (!list.length) return 0n;
  return list.reduce((s, b) => s + b, 0n) / BigInt(list.length);
}

// The chips one level up pays right now.
export function levelBonus(state) {
  const b = CONFIG.LEVEL_BONUS;
  const pct = percentOf(totalChips(state), b.PERCENT_OF_TOTAL);
  const cap = averageRecentBet(state) * BigInt(b.AVG_BET_CAP);
  return maxBig(big(b.MIN), minBig(pct, cap));
}

// Add XP. Every LEVEL_BONUS.EVERY levels, a level-up bonus goes into the wallet.
// Returns { levels, bonus, from, to } (levels = how many levels were gained).
export function addXP(state, amount) {
  const from = state.level;
  let bonus = 0n;
  if (!(amount > 0) || isMaxLevel(state)) return { levels: 0, bonus, from, to: from };
  const total = totalXpTo(state.level) + state.xp + amount;
  const to = levelForXp(total);
  state.level = to;
  state.xp = isMaxLevel(state) ? 0 : Math.max(0, total - totalXpTo(to));
  const every = CONFIG.LEVEL_BONUS.EVERY;
  let events = Math.floor(to / every) - Math.floor(from / every);
  while (events > 0) {
    const b = levelBonus(state);
    const cap = averageRecentBet(state) * BigInt(CONFIG.LEVEL_BONUS.AVG_BET_CAP);
    // Once the bonus hits its cap (or is the $1 minimum), every remaining bonus is the same: pay them all at once.
    if (cap === 0n || b >= cap) {
      const all = b * BigInt(events);
      state.wallet += all;
      state.stats.bonusChips += all;
      bonus += all;
      break;
    }
    state.wallet += b;
    state.stats.bonusChips += b;
    bonus += b;
    events--;
  }
  return { levels: to - from, bonus, from, to };
}

// ------------------------------------------------------------- bets
// Is this a valid bet right now? Returns an error message or null.
export function betError(state, amount) {
  if (typeof amount !== 'bigint') return 'Bets must be whole numbers.';
  if (amount < big(CONFIG.MIN_BET)) return `The smallest bet is $${CONFIG.MIN_BET}.`;
  if (amount > state.wallet) return 'That bet is more than your wallet.';
  return null;
}

// Take a bet from the wallet the moment the round starts. Returns an error message or null.
export function placeBet(state, game, amount) {
  const err = betError(state, amount);
  if (err) return err;
  state.wallet -= amount;
  state.pending[game] = (state.pending[game] || 0n) + amount;
  state.stats.totalBet += amount;
  state.stats.games[game].wagered += amount;
  return null;
}

// Finish a round. `bet` = everything bet this round, `payout` = everything returned (bet included).
// opts: { allIn: true for an ALL IN round (a win then earns ALL_IN_WIN_XP_MULT x XP),
//         xpBet: the money really at risk, if less than the bet (Roulette with bets on both sides) }
// Returns { net, xp, level } where level is the result of addXP.
export function settleRound(state, game, bet, payout, opts = {}) {
  const st = state.stats;
  const gs = st.games[game];
  state.pending[game] = maxBig(0n, (state.pending[game] || 0n) - bet);
  if (state.pending[game] === 0n) delete state.pending[game];

  state.wallet += payout;
  const net = payout - bet;
  gs.rounds++;
  if (net > 0n) {
    gs.wins++;
    gs.won += net;
    st.totalWon += net;
    if (net > gs.best) gs.best = net;
    if (net > st.biggestWin) { st.biggestWin = net; st.biggestWinGame = game; }
  } else if (net < 0n) {
    gs.losses++;
    gs.lost -= net;
    st.totalLost -= net;
  } else {
    gs.pushes++;
  }
  // Win streaks across all games (a push doesn't break or extend a streak).
  if (net > 0n) { st.winStreak = (st.winStreak || 0) + 1; st.bestWinStreak = Math.max(st.bestWinStreak || 0, st.winStreak); }
  else if (net < 0n) st.winStreak = 0;
  if (net > 0n && returnRatio(bet, payout) >= CONFIG.MEGA_WIN_AT) st.megaWins = (st.megaWins || 0) + 1;
  if (opts.allIn) {
    if (net > 0n) {
      st.allInWins = (st.allInWins || 0) + 1;
      if (net > (st.biggestAllInWin || 0n)) st.biggestAllInWin = net;
    } else if (net < 0n) st.allInLosses = (st.allInLosses || 0) + 1;
  }

  // Remember recent bet sizes (for the level-up bonus cap). Hedged bets count only what was really at risk.
  const xpBet = typeof opts.xpBet === 'bigint' && opts.xpBet < bet ? opts.xpBet : bet;
  state.recentBets = [...(state.recentBets || []), xpBet].slice(-CONFIG.LEVEL_BONUS.AVG_BET_ROUNDS);

  const xp = xpForRound(xpBet, net) * (opts.allIn && net > 0n ? CONFIG.ALL_IN_WIN_XP_MULT : 1);
  const level = addXP(state, xp);
  const total = totalChips(state);
  if (total > st.peakChips) st.peakChips = total;
  return { net, xp, level };
}

// How many times the bet came back, as a plain number (e.g. 2.5).
export function returnRatio(bet, payout) {
  if (bet <= 0n) return 0;
  return Number((payout * 1000n) / bet) / 1000;
}

// ------------------------------------------------------------- bank
// Moving chips between the wallet and the bank. Not allowed during a round.
// Returns an error message or null.
export function deposit(state, amount, roundActive = false) {
  if (roundActive) return 'Finish your round first.';
  if (typeof amount !== 'bigint' || amount <= 0n) return 'Pick an amount above $0.';
  if (amount > state.wallet) return 'That is more than your wallet.';
  state.wallet -= amount;
  state.bank += amount;
  state.stats.deposits = (state.stats.deposits || 0) + 1;
  return null;
}
export function withdraw(state, amount, roundActive = false) {
  if (roundActive) return 'Finish your round first.';
  if (typeof amount !== 'bigint' || amount <= 0n) return 'Pick an amount above $0.';
  if (amount > state.bank) return 'That is more than your bank.';
  state.bank -= amount;
  state.wallet += amount;
  return null;
}
// Cash Out: the whole wallet goes into the bank. Returns the amount moved, or an error message.
export function cashOut(state, roundActive = false) {
  const amount = state.wallet;
  const err = deposit(state, amount, roundActive);
  return err || amount;
}

// ------------------------------------------------------------- going broke
// 'withdraw' = the wallet is empty but the bank has chips; 'gift' = both are empty; null = fine.
export function brokeState(state) {
  if (state.wallet >= big(CONFIG.MIN_BET)) return null;
  return state.bank > 0n ? 'withdraw' : 'gift';
}
export function giveBrokeGift(state) {
  if (brokeState(state) !== 'gift') return 0n;
  const gift = big(CONFIG.BROKE_GIFT);
  state.wallet += gift;
  state.stats.bonusChips += gift;
  state.stats.brokeGifts = (state.stats.brokeGifts || 0) + 1;
  return gift;
}
