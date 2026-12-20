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
    // ranks (STEP 6)
    bestRank: 0, rankUps: 0, deranks: 0, rankBacks: 0,
    // rank perks and rewards
    cashbackTotal: 0n, winBonusTotal: 0n, rankRewards: 0, rankRewardChips: 0n, biggestBet: 0n,
    games: Object.fromEntries(GAMES.map(g => [g, gameStats()])),
  };
}

// ------------------------------------------------------------- totals
export const totalChips = state => state.wallet + (state.bank || 0n);

// ------------------------------------------------------------- XP
// size(x) grows much slower than x: log10(x + 1) x SIZE_SCALE.
export const size = amount => log10(maxBig(0n, amount) + 1n) * CONFIG.XP.SIZE_SCALE;

// XP for one round. `profit` = what came back minus what was bet. Only profit above 0 counts as winning.
export function xpForRound(bet, profit) {
  const x = CONFIG.XP;
  return x.RATE * (x.BET_SHARE * size(bet) + x.WIN_SHARE * size(maxBig(0n, profit)));
}

export function xpToNext(level) {
  const l = CONFIG.LEVELS;
  return Math.round(l.BASE + l.LINEAR * level + l.SQUARE * level * level);
}

// Total XP needed to get from level 1 to `level`.
export function totalXpTo(level) {
  let t = 0;
  for (let l = 1; l < level; l++) t += xpToNext(l);
  return t;
}

// Level reward levels up to `upTo`: one every LEVEL_REWARD_EVERY levels (100, 200, ...).
export function rewardLevels(upTo) {
  const every = CONFIG.LEVEL_REWARD_EVERY;
  return Array.from({ length: Math.floor(Math.min(upTo, CONFIG.LEVELS.MAX) / every) }, (_, i) => (i + 1) * every);
}
export const levelBadges = state => [...CONFIG.LEVEL_BADGES_EARLY.filter(l => l <= state.level), ...rewardLevels(state.level)];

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

// Add XP. Level ups add their bonus to the wallet.
// Returns { levels, bonus, from, to } (levels = how many levels were gained).
export function addXP(state, amount) {
  const from = state.level;
  let bonus = 0n;
  if (!(amount > 0) || isMaxLevel(state)) return { levels: 0, bonus, from, to: from };
  state.xp += amount;
  while (!isMaxLevel(state) && state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    const b = levelBonus(state);
    state.wallet += b;
    state.stats.bonusChips += b;
    bonus += b;
  }
  if (isMaxLevel(state)) state.xp = 0;
  return { levels: state.level - from, bonus, from, to: state.level };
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
  if (amount > (state.stats.biggestBet || 0n)) state.stats.biggestBet = amount;
  state.stats.games[game].wagered += amount;
  return null;
}

// Finish a round. `bet` = everything bet this round, `payout` = everything returned (bet included).
// opts: { allIn: true for an ALL IN round (a win then earns ALL_IN_WIN_XP_MULT x XP),
//         xpBet: the money really at risk, if less than the bet (Roulette with bets on both sides) }
// Returns { net, xp, level } where level is the result of addXP.
// The tier (0 = Wood ... 10 = Radiant) of a rank index, straight from CONFIG.RANKS.
export function tierOfRank(rank) {
  let i = 0;
  for (let t = 0; t < CONFIG.RANKS.length; t++) {
    i += CONFIG.RANKS[t].levels.length;
    if (rank < i) return t;
  }
  return CONFIG.RANKS.length - 1;
}
// Your rank's perks right now: { cashback, winBonus } in percent.
export function rankPerks(state) {
  const t = tierOfRank(typeof state.rank === 'number' ? state.rank : 0);
  return { cashback: CONFIG.RANK_PERKS.CASHBACK[t] || 0, winBonus: CONFIG.RANK_PERKS.WIN_BONUS[t] || 0, tier: t };
}

export function settleRound(state, game, bet, payout, opts = {}) {
  const st = state.stats;
  const gs = st.games[game];
  // Rank perks: a win gets the rank's bonus on its profit; a loss gives back the rank's cashback.
  const perks = rankPerks(state);
  let winBonus = 0n, cashback = 0n, allInBonus = 0n, shield = 0n;
  // ALL IN (V4): a win pays CONFIG.ALL_IN.WIN_BONUS_PCT more of its profit; a loss gives back LOSS_REFUND_PCT.
  const A = CONFIG.ALL_IN || {};
  if (opts.allIn && payout > bet && A.WIN_BONUS_PCT > 0) {
    allInBonus = ((payout - bet) * BigInt(A.WIN_BONUS_PCT)) / 100n;
  } else if (opts.allIn && payout < bet && A.LOSS_REFUND_PCT > 0) {
    shield = ((bet - payout) * BigInt(A.LOSS_REFUND_PCT)) / 100n;
    st.allInShield = (st.allInShield || 0n) + shield;
  }
  if (payout > bet && perks.winBonus > 0) {
    winBonus = ((payout - bet) * BigInt(perks.winBonus)) / 100n;
    payout += winBonus;
    st.winBonusTotal = (st.winBonusTotal || 0n) + winBonus;
  } else if (payout < bet && perks.cashback > 0) {
    cashback = ((bet - payout) * BigInt(perks.cashback)) / 100n;
    st.cashbackTotal = (st.cashbackTotal || 0n) + cashback;
  }
  state.pending[game] = maxBig(0n, (state.pending[game] || 0n) - bet);
  if (state.pending[game] === 0n) delete state.pending[game];

  payout += allInBonus;
  state.wallet += payout + cashback + shield;
  const net = payout - bet; // the cashback is reported on its own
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
  return { net, xp, level, winBonus, cashback, allInBonus, shield };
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
