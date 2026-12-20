/* Lucky Chips: Gems, the second currency (V4). No screen code.
   World 2 games are played with Gems. Gems are earned in World 1 (level ups, daily missions, big wins)
   and can be exchanged with chips in the Bank (CONFIG.GEMS.CHIPS_PER_GEM, both ways).
   A Gem round works like a chip round: the bet is taken first, then settleRound pays it out, with the same
   rank perks and the same ALL IN bonus and Shield. XP counts each Gem as CHIPS_PER_GEM chips. */
import { CONFIG } from '../../config.js';
import { rankPerks, xpForRound, addXP } from './player.js';

const G = () => CONFIG.GEMS;
export const GAMES = ['dice', 'wheel', 'tower', 'hilo'];
const rate = () => BigInt(G().CHIPS_PER_GEM);

export function newStats() {
  const games = {};
  for (const g of GAMES) games[g] = { rounds: 0, wins: 0, losses: 0, pushes: 0, wagered: 0n, won: 0n, lost: 0n, best: 0n };
  return { games, earned: 0n, totalWon: 0n, totalLost: 0n, biggestWin: 0n, biggestWinGame: null, bought: 0n, sold: 0n };
}
export function ensure(state) {
  if (typeof state.gems !== 'bigint') state.gems = BigInt(G().START);
  if (!state.gemPending || typeof state.gemPending !== 'object') state.gemPending = {};
  const fresh = newStats();
  if (!state.gemStats || typeof state.gemStats !== 'object') state.gemStats = fresh;
  for (const g of GAMES) if (!state.gemStats.games[g]) state.gemStats.games[g] = fresh.games[g];
  if (typeof state.gemLevelSeen !== 'number') state.gemLevelSeen = state.level || 1;
  return state;
}

// Free Gems (level ups, missions, big wins). Returns the amount added.
export function earn(state, amount) {
  const a = BigInt(Math.max(0, Math.floor(Number(amount) || 0)));
  if (a <= 0n) return 0n;
  state.gems += a;
  state.gemStats.earned = (state.gemStats.earned || 0n) + a;
  return a;
}
// Gems for level ups since last time (call after anything that can level up). Returns the Gems added.
export function earnForLevels(state) {
  const seen = state.gemLevelSeen || state.level;
  state.gemLevelSeen = Math.max(seen, state.level);
  return state.level > seen ? earn(state, (state.level - seen) * G().PER_LEVEL) : 0n;
}

// Bank exchange. Returns an error message or null.
export function buy(state, gems, roundActive = false) {
  if (roundActive) return 'Finish your round first.';
  if (typeof gems !== 'bigint' || gems <= 0n) return 'Pick an amount above 0.';
  const cost = gems * rate();
  if (cost > state.wallet) return 'That costs more than your wallet.';
  state.wallet -= cost;
  state.gems += gems;
  state.gemStats.bought = (state.gemStats.bought || 0n) + gems;
  return null;
}
export function sell(state, gems, roundActive = false) {
  if (roundActive) return 'Finish your round first.';
  if (typeof gems !== 'bigint' || gems <= 0n) return 'Pick an amount above 0.';
  if (gems > state.gems) return 'That is more Gems than you have.';
  state.gems -= gems;
  state.wallet += gems * rate();
  state.gemStats.sold = (state.gemStats.sold || 0n) + gems;
  return null;
}
export const chipsFor = gems => gems * rate();

// Take a Gem bet. Returns an error message or null.
export function placeBet(state, game, amount) {
  if (typeof amount !== 'bigint' || amount <= 0n) return 'Make a bet first.';
  if (amount > state.gems) return 'That is more Gems than you have.';
  state.gems -= amount;
  state.gemPending[game] = (state.gemPending[game] || 0n) + amount;
  state.gemStats.games[game].wagered += amount;
  return null;
}

// Finish a Gem round (bet = everything bet, payout = everything returned). Same perks as chips.
// Returns { net, xp, level, winBonus, cashback, allInBonus, shield }.
export function settleRound(state, game, bet, payout, opts = {}) {
  const st = state.gemStats;
  const gs = st.games[game];
  const perks = rankPerks(state);
  const A = CONFIG.ALL_IN || {};
  let winBonus = 0n, cashback = 0n, allInBonus = 0n, shield = 0n;
  if (opts.allIn && payout > bet && A.WIN_BONUS_PCT > 0) allInBonus = ((payout - bet) * BigInt(A.WIN_BONUS_PCT)) / 100n;
  else if (opts.allIn && payout < bet && A.LOSS_REFUND_PCT > 0) shield = ((bet - payout) * BigInt(A.LOSS_REFUND_PCT)) / 100n;
  if (payout > bet && perks.winBonus > 0) { winBonus = ((payout - bet) * BigInt(perks.winBonus)) / 100n; payout += winBonus; }
  else if (payout < bet && perks.cashback > 0) cashback = ((bet - payout) * BigInt(perks.cashback)) / 100n;
  payout += allInBonus;
  state.gemPending[game] = (state.gemPending[game] || 0n) - bet;
  if (state.gemPending[game] <= 0n) delete state.gemPending[game];
  state.gems += payout + cashback + shield;
  const net = payout - bet;
  gs.rounds++;
  if (net > 0n) {
    gs.wins++; gs.won += net; st.totalWon += net;
    if (net > gs.best) gs.best = net;
    if (net > st.biggestWin) { st.biggestWin = net; st.biggestWinGame = game; }
  } else if (net < 0n) { gs.losses++; gs.lost -= net; st.totalLost -= net; }
  else gs.pushes++;
  // XP: a Gem counts as CHIPS_PER_GEM chips; an ALL IN win earns the usual ALL IN multiplier.
  const xp = xpForRound(bet * rate(), (net > 0n ? net : 0n) * rate()) * (opts.allIn && net > 0n ? CONFIG.ALL_IN_WIN_XP_MULT : 1);
  const level = addXP(state, xp);
  return { net, xp, level, winBonus, cashback, allInBonus, shield };
}

export const fmt = (n, short) => `◆${short(n)}`;
