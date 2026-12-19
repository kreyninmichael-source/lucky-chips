/* Lucky Chips: achievement rules. No screen code.
   Rewards are XP (from CONFIG.ACHIEVEMENT_XP), never chips. Hidden ones show as "???" until unlocked.
   Rank achievements (one for each tier) read the best rank ever reached, so dropping a rank never takes one away. */
import { CONFIG } from '../../config.js';
import { approx } from './chips.js';
import { addXP, totalChips } from './player.js';
import { ownedCount } from './shop.js';
import { RANKS, TIERS } from './ranks.js';

const n = approx;
const st = s => s.stats;
const g = (s, game) => s.stats.games[game] || { rounds: 0 };
const rounds = s => Object.values(s.stats.games).reduce((a, x) => a + (x.rounds || 0), 0);
const bestTier = s => RANKS[Math.min(RANKS.length - 1, s.stats.bestRank || 0)].tierIndex;
const TIER_NAMES = {
  Bronze: 'Bronze Age', Silver: 'Silver Lining', Gold: 'Gold Rush', Platinum: 'Platinum Club', Diamond: 'Diamond Mind',
  Onyx: 'Dark Horse', Emerald: 'Emerald Crown', Ascendant: 'Ascended', Immortal: 'Immortal', Radiant: 'Radiant',
};
const tierAchievement = tier => {
  const t = TIERS.indexOf(tier);
  return { id: `tier_${tier.toLowerCase()}`, name: TIER_NAMES[tier], desc: `Reach ${tier} rank`, rankTier: tier, prog: s => [Math.min(bestTier(s), t), t] };
};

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
  { id: 'rising_star', name: 'Rising Star', desc: 'Reach level 5', prog: s => [s.level, 5] },
  { id: 'regular', name: 'Casino Regular', desc: 'Reach level 10', prog: s => [s.level, 10] },
  { id: 'veteran', name: 'Veteran', desc: 'Reach level 50', prog: s => [s.level, 50] },
  { id: 'level_100', name: 'Centurion', desc: 'Reach level 100', prog: s => [s.level, 100] },
  { id: 'level_500', name: 'Seasoned Pro', desc: 'Reach level 500', prog: s => [s.level, 500] },
  { id: 'level_1000', name: 'Legend', desc: 'Reach level 1,000', prog: s => [s.level, 1000] },
  { id: 'level_5000', name: 'Living Legend', desc: 'Reach level 5,000', prog: s => [s.level, 5000] },
  { id: 'level_max', name: 'Maxed Out', desc: 'Reach level 10,000, the max level', prog: s => [s.level, CONFIG.LEVELS.MAX] },
  { id: 'comeback', name: 'Comeback Kid', desc: 'Go broke and get back in the game', hidden: true, test: s => (st(s).brokeGifts || 0) >= 1 },
  // ranks (STEP 6)
  { id: 'rank_first', name: 'Moving Up', desc: 'Rank up for the first time', test: s => (st(s).bestRank || 0) >= 1 },
  ...TIERS.slice(1).map(tierAchievement),
  { id: 'bounce_back', name: 'Bounce Back', desc: 'Win back a rank you dropped', hidden: true, test: s => (st(s).rankBacks || 0) >= 1 },
  // more chips and play (STEP 6)
  { id: 'billionaire', name: 'Billionaire', desc: 'Have $1 billion in total (wallet + bank)', prog: s => [n(totalChips(s)), 1e9] },
  { id: 'trillionaire', name: 'Trillionaire', desc: 'Have $1 trillion in total (wallet + bank)', prog: s => [n(totalChips(s)), 1e12] },
  { id: 'quadrillionaire', name: 'Quadrillionaire', desc: 'Have $1 quadrillion in total (wallet + bank)', prog: s => [n(totalChips(s)), 1e15] },
  { id: 'tycoon', name: 'Tycoon', desc: 'Bet $1 billion in total', prog: s => [n(st(s).totalBet), 1e9] },
  { id: 'marathon', name: 'Marathon', desc: 'Play 1,000 rounds', prog: s => [rounds(s), 1000] },
  { id: 'mega_machine', name: 'Mega Machine', desc: 'Get 5 Mega Wins', prog: s => [st(s).megaWins || 0, 5] },
  { id: 'unstoppable', name: 'Unstoppable', desc: 'Win 15 rounds in a row', hidden: true, test: s => (st(s).bestWinStreak || 0) >= 15 },
  { id: 'dedicated', name: 'Dedicated', desc: 'Finish all daily missions on 7 days', prog: s => [st(s).missionDays || 0, 7] },
  { id: 'treasure_hunter', name: 'Treasure Hunter', desc: 'Open 10 mystery chests', prog: s => [st(s).chestsOpened || 0, 10] },
  // rank perks and rewards
  { id: 'safety_net', name: 'Safety Net', desc: 'Get $1,000 back in cashback', prog: s => [n(st(s).cashbackTotal || 0n), 1000] },
  { id: 'cushioned', name: 'Cushioned', desc: 'Get $1,000,000 back in cashback', prog: s => [n(st(s).cashbackTotal || 0n), 1000000] },
  { id: 'boosted', name: 'Boosted', desc: 'Earn $10,000 from rank win bonuses', prog: s => [n(st(s).winBonusTotal || 0n), 10000] },
  { id: 'first_reward', name: 'Rewarded', desc: 'Collect your first rank reward', test: s => (st(s).rankRewards || 0) >= 1 },
  { id: 'reward_collector', name: 'Reward Collector', desc: 'Collect 25 rank rewards', prog: s => [st(s).rankRewards || 0, 25] },
  // big bets
  { id: 'high_roller', name: 'High Roller', desc: 'Bet $100,000 in one round', prog: s => [n(st(s).biggestBet || 0n), 100000] },
  { id: 'whale', name: 'Whale', desc: 'Bet $100,000,000 in one round', prog: s => [n(st(s).biggestBet || 0n), 100000000] },
  // game masters (also a gold-medal path: see Game medals on the Me tab)
  ...['slots', 'roulette', 'blackjack', 'plinko', 'mines', 'crash'].map(g => ({
    id: `${g}_master`, name: `${g[0].toUpperCase() + g.slice(1)} Master`, desc: `Play 1,000 rounds of ${g[0].toUpperCase() + g.slice(1)}`,
    prog: s => [(st(s).games[g] || {}).rounds || 0, 1000],
  })),
  { id: 'medal_collector', name: 'Medal Collector', desc: 'Earn a silver medal in every game (1,000 rounds each)', prog: s => [Object.values(st(s).games).filter(x => x.rounds >= 1000).length, 6] },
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
      unlocked.push({ achievement: a, level, xp: xpReward(a) });
      found = true;
    }
  }
  return unlocked;
}
