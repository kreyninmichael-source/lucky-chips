/* Lucky Chips: achievement rules. No screen code.
   Rewards are XP (from CONFIG.ACHIEVEMENT_XP), never chips. Hidden ones show as "???" until unlocked.
   (STEP 6 adds one for reaching each new rank tier.) */
import { CONFIG } from '../../config.js';
import { approx } from './chips.js';
import { addXP, totalChips, rewardXp } from './player.js';
import { ownedCount } from './shop.js';

const n = approx;
const st = s => s.stats;
const g = (s, game) => s.stats.games[game] || { rounds: 0 };

export const ACHIEVEMENTS = [
  // winning
  { id: 'first_win', name: "Beginner's Luck", desc: 'Win your first round', test: s => st(s).totalWon > 0n },
  { id: 'streak_5', name: 'Hot Streak', desc: 'Win 5 rounds in a row', prog: s => [st(s).bestWinStreak || 0, 5] },
  { id: 'streak_10', name: 'On Fire', desc: 'Win 10 rounds in a row', prog: s => [st(s).bestWinStreak || 0, 10] },
  { id: 'explorer', name: 'Explorer', desc: 'Play every game', prog: s => [Object.values(st(s).games).filter(x => x.rounds > 0).length, Object.keys(st(s).games).length] },
  { id: 'big_winner', name: 'Big Winner', desc: 'Get a Big Win (5× or more)', test: s => st(s).bigWins >= 1 },
  { id: 'mega_winner', name: 'Mega Winner', desc: 'Get a Mega Win (25× or more)', test: s => (st(s).megaWins || 0) >= 1 },
  // ALL IN
  { id: 'first_allin_win', name: 'All In!', desc: 'Win an ALL IN', test: s => (st(s).allInWins || 0) >= 1 },
  { id: 'fearless', name: 'Fearless', desc: 'Win 5 ALL INs', prog: s => [st(s).allInWins || 0, 5] },
  { id: 'heartbreak', name: 'Heartbreak', desc: 'Lose an ALL IN', hidden: true, test: s => (st(s).allInLosses || 0) >= 1 },
  // slots
  { id: 'first_jackpot', name: 'Jackpot!', desc: 'Line up 3 jackpot symbols on the slots', test: s => st(s).jackpots >= 1 },
  { id: 'spin_doctor', name: 'Spin Doctor', desc: 'Spin the slots 100 times', prog: s => [st(s).spins, 100] },
  // blackjack
  { id: 'natural', name: 'Natural', desc: 'Get dealt a blackjack', test: s => st(s).blackjacks >= 1 },
  { id: 'double_trouble', name: 'Double Trouble', desc: 'Win a hand after doubling down', test: s => st(s).doubleWins >= 1 },
  { id: 'split_decision', name: 'Split Decision', desc: 'Win a hand after splitting', test: s => (st(s).splitWins || 0) >= 1 },
  // roulette
  { id: 'lucky_number', name: 'Lucky Number', desc: 'Hit a single number in roulette', test: s => st(s).straightWins >= 1 },
  { id: 'zero_hero', name: 'Zero Hero', desc: 'Win a bet on 0', hidden: true, test: s => (st(s).zeroWins || 0) >= 1 },
  // plinko
  { id: 'pachinko_pro', name: 'Plinko Pro', desc: 'Drop 100 Plinko balls', prog: s => [g(s, 'plinko').rounds, 100] },
  { id: 'edge_lord', name: 'Edge Lord', desc: 'Land the 1,000× slot in Plinko', hidden: true, test: s => (st(s).plinkoEdge || 0) >= 1 },
  // mines
  { id: 'gem_hunter', name: 'Gem Hunter', desc: 'Find 8 gems in one Mines round', prog: s => [st(s).maxGemsRound || 0, 8] },
  { id: 'minesweeper', name: 'Minesweeper', desc: 'Find every gem in a Mines round', hidden: true, test: s => (st(s).minesClears || 0) >= 1 },
  // crash
  { id: 'to_the_moon', name: 'To the Moon', desc: 'Cash out at 10× or more in Crash', test: s => (st(s).crashBest || 0) >= 1000 },
  { id: 'paper_hands', name: 'Paper Hands', desc: 'Cash out below 1.10× in Crash', hidden: true, test: s => (st(s).paperHands || 0) >= 1 },
  // chips
  { id: 'high_roller', name: 'High Roller', desc: 'Bet $10,000 in total', prog: s => [n(st(s).totalBet), 10000] },
  { id: 'whale', name: 'Whale', desc: 'Bet $1,000,000 in total', prog: s => [n(st(s).totalBet), 1000000] },
  { id: 'ten_grand', name: 'Ten Grand', desc: 'Have $10,000 in total (wallet + bank)', prog: s => [n(totalChips(s)), 10000] },
  { id: 'millionaire', name: 'Millionaire', desc: 'Have $1,000,000 in total (wallet + bank)', prog: s => [n(totalChips(s)), 1000000] },
  { id: 'safe_keeper', name: 'Safe Keeper', desc: 'Put chips in the bank', test: s => (st(s).deposits || 0) >= 1 },
  // shop, missions, chests
  { id: 'fashionista', name: 'Fashionista', desc: 'Buy something in the shop', test: s => (st(s).purchases || 0) >= 1 },
  { id: 'collector', name: 'Collector', desc: 'Own 10 shop items', prog: s => [ownedCount(s), 10] },
  { id: 'busy_day', name: 'Busy Day', desc: 'Finish all 3 daily missions in one day', test: s => (st(s).missionDays || 0) >= 1 },
  { id: 'treasure', name: 'Treasure!', desc: 'Open a mystery chest', test: s => (st(s).chestsOpened || 0) >= 1 },
  // levels
  { id: 'rising_star', name: 'Rising Star', desc: 'Reach level 25', prog: s => [s.level, 25] },
  { id: 'regular', name: 'Casino Regular', desc: 'Reach level 100', prog: s => [s.level, 100] },
  { id: 'veteran', name: 'Veteran', desc: 'Reach level 300', prog: s => [s.level, 300] },
  { id: 'comeback', name: 'Comeback Kid', desc: 'Go broke and get back in the game', hidden: true, test: s => (st(s).brokeGifts || 0) >= 1 },
];

// XP for an achievement at the player's current level (rewards are percent of a level).
export const xpReward = (a, state) => rewardXp(state, CONFIG.ACHIEVEMENT_XP[a.id] || 0);

export function isDone(state, a) {
  if (a.test) return !!a.test(state);
  const [cur, target] = a.prog(state);
  return cur >= target;
}

// Unlock everything newly earned. Returns [{ achievement, level, xp }] for each unlock.
export function checkAll(state) {
  const unlocked = [];
  let found = true;
  while (found) {
    found = false;
    for (const a of ACHIEVEMENTS) {
      if (state.achievements[a.id] || !isDone(state, a)) continue;
      state.achievements[a.id] = Date.now();
      const xp = xpReward(a, state);
      const level = addXP(state, xp);
      unlocked.push({ achievement: a, level, xp });
      found = true;
    }
  }
  return unlocked;
}
