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
  return l.BASE + l.PER_LEVEL * (level - 1);
}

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
  state.stats.games[game].wagered += amount;
  return null;
}

// Finish a round. `bet` = everything bet this round, `payout` = everything returned (bet included).
// Returns { net, xp, level } where level is the result of addXP.
export function settleRound(state, game, bet, payout) {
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

  // Remember recent bet sizes (for the level-up bonus cap).
  state.recentBets = [...(state.recentBets || []), bet].slice(-CONFIG.LEVEL_BONUS.AVG_BET_ROUNDS);

  const xp = xpForRound(bet, net);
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
