/* Lucky Chips: achievement rules. No screen code.
   Rewards are XP (from CONFIG.ACHIEVEMENT_XP), never chips.
   STEP 4 replaces this list with about 30 achievements. */
import { CONFIG } from '../../config.js';
import { approx } from './chips.js';
import { addXP } from './player.js';

const n = approx;

export const ACHIEVEMENTS = [
  { id: 'first_win', name: "Beginner's Luck", desc: 'Win your first round in any game', test: s => s.stats.totalWon > 0n },
  { id: 'first_jackpot', name: 'First Jackpot', desc: 'Line up 3 jackpot symbols on the slots', test: s => s.stats.jackpots >= 1 },
  { id: 'hot_streak', name: 'Hot Streak', desc: 'Win 5 blackjack hands in a row', prog: s => [s.stats.bjBestStreak, 5] },
  { id: 'high_roller', name: 'High Roller', desc: 'Bet $10,000 in total', prog: s => [n(s.stats.totalBet), 10000] },
  { id: 'whale', name: 'Whale', desc: 'Bet $100,000 in total', prog: s => [n(s.stats.totalBet), 100000] },
  { id: 'natural', name: 'Natural', desc: 'Get dealt a blackjack', test: s => s.stats.blackjacks >= 1 },
  { id: 'double_trouble', name: 'Double Trouble', desc: 'Win a blackjack hand after doubling down', test: s => s.stats.doubleWins >= 1 },
  { id: 'lucky_number', name: 'Lucky Number', desc: 'Hit a single number in roulette', test: s => s.stats.straightWins >= 1 },
  { id: 'big_winner', name: 'Big Winner', desc: 'Land a Big Win (5x your bet or more)', test: s => s.stats.bigWins >= 1 },
  { id: 'spin_doctor', name: 'Spin Doctor', desc: 'Spin the slots 100 times', prog: s => [s.stats.spins, 100] },
  { id: 'explorer', name: 'Explorer', desc: 'Play every game', prog: s => [Object.values(s.stats.games).filter(g => g.rounds > 0).length, Object.keys(s.stats.games).length] },
  { id: 'rising_star', name: 'Rising Star', desc: 'Reach level 5', prog: s => [s.level, 5] },
  { id: 'regular', name: 'Casino Regular', desc: 'Reach level 10', prog: s => [s.level, 10] },
  { id: 'ten_grand', name: 'Ten Grand', desc: 'Have $10,000 at once', prog: s => [n(s.stats.peakChips), 10000] },
  { id: 'loyal', name: 'Loyal Player', desc: 'Claim the daily bonus 7 days in a row', prog: s => [s.daily ? s.daily.streak : 0, 7] },
  { id: 'comeback', name: 'Comeback Kid', desc: 'Claim a free refill after going broke', test: s => s.stats.refills >= 1 },
];

export const xpReward = a => CONFIG.ACHIEVEMENT_XP[a.id] || 0;

export function isDone(state, a) {
  if (a.test) return !!a.test(state);
  const [cur, target] = a.prog(state);
  return cur >= target;
}

// Unlock everything newly earned. Returns [{ achievement, level }] for each unlock.
export function checkAll(state) {
  const unlocked = [];
  let found = true;
  while (found) {
    found = false;
    for (const a of ACHIEVEMENTS) {
      if (state.achievements[a.id] || !isDone(state, a)) continue;
      state.achievements[a.id] = Date.now();
      const level = addXP(state, xpReward(a));
      unlocked.push({ achievement: a, level });
      found = true;
    }
  }
  return unlocked;
}
