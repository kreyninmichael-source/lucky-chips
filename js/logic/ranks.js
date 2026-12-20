/* Lucky Chips: rank rules (STEP 6). No screen code.
   Reaching a rank needs BOTH a level AND total chips (wallet + bank). Requirements come from CONFIG.RANKS.
   V4: ranks never go down. Once reached, a rank is kept even if chips are lost (levels never go down either),
   and moving chips between the wallet and the bank never changes the rank. */
import { CONFIG } from '../../config.js';
import { totalChips } from './player.js';

// Every rank, lowest first: { index, tier, tierIndex, division, name, level, chips (BigInt) }.
export const TIERS = CONFIG.RANKS.map(t => t.tier);
export const RANKS = CONFIG.RANKS.flatMap((t, tierIndex) =>
  t.levels.map((level, i) => ({
    tier: t.tier,
    tierIndex,
    division: i + 1,
    divisions: t.levels.length,
    name: `${t.tier} ${i + 1}`,
    level,
    chips: BigInt(String(t.chips[i]).replace(/_/g, '')),
  })),
).map((r, index) => ({ ...r, index }));
export const TOP = RANKS.length - 1;

export const rankAt = index => RANKS[Math.max(0, Math.min(TOP, index | 0))];
export const tierKey = index => rankAt(index).tier.toLowerCase();

// The best rank this level and total chips meet (both requirements).
export function rankFor(level, total) {
  for (let i = TOP; i > 0; i--) {
    const r = RANKS[i];
    if (level >= r.level && total >= r.chips) return i;
  }
  return 0;
}
export const currentRankFor = state => rankFor(state.level, totalChips(state));

// Make sure a save has rank fields. A save from before ranks gets its rank quietly (no animation).
export function ensureRank(state) {
  const st = state.stats;
  if (typeof state.rank !== 'number') state.rank = currentRankFor(state);
  st.bestRank = Math.max(typeof st.bestRank === 'number' ? st.bestRank : 0, state.rank);
  state.rank = st.bestRank; // ranks never go down: a save that dropped before V4 gets its best rank back
  if (typeof st.rankUps !== 'number') st.rankUps = 0;
  if (typeof st.deranks !== 'number') st.deranks = 0;
  if (typeof st.rankBacks !== 'number') st.rankBacks = 0;
  return state;
}

// Chips paid the first time a player reaches rank `index` (see CONFIG.RANK_REWARD).
export function rankReward(index) {
  const c = CONFIG.RANK_REWARD;
  const r = rankAt(index);
  if (!c || !r || index <= 0) return 0n;
  const base = BigInt(Math.round(c.BASE * Math.pow(c.GROWTH, index)));
  const pct = (r.chips * BigInt(Math.round(c.PCT_OF_CHIPS * 100))) / 10000n;
  const amt = base > pct ? base : pct;
  return r.division === 1 ? amt * BigInt(c.TIER_MULT) : amt;
}

// Update the rank after anything changed. Returns null if it didn't change, otherwise
// { from, to, up, ranks (how many), newTier (crossed into a higher tier), radiantFirst, regained }.
export function updateRank(state) {
  ensureRank(state);
  const from = state.rank;
  const to = Math.max(from, currentRankFor(state)); // never down
  if (to === from) return null;
  const st = state.stats;
  state.rank = to;
  const up = to > from;
  let regained = false;
  let reward = 0n;
  if (up) {
    st.rankUps += to - from;
    regained = from < st.bestRank; // climbing back toward a rank they had before
    if (regained) st.rankBacks += 1;
    // First time at a rank: pay its reward (ranks reached before pay nothing again).
    for (let r = st.bestRank + 1; r <= to; r++) reward += rankReward(r);
    if (reward > 0n) {
      state.wallet += reward;
      st.rankRewards = (st.rankRewards || 0) + (to - Math.max(from, st.bestRank));
      st.rankRewardChips = (st.rankRewardChips || 0n) + reward;
    }
    st.bestRank = Math.max(st.bestRank, to);
  } else {
    st.deranks += 1;
  }
  const radiant = TIERS.indexOf('Radiant');
  return {
    from,
    to,
    up,
    ranks: Math.abs(to - from),
    newTier: up && rankAt(to).tierIndex > rankAt(from).tierIndex,
    radiantFirst: up && rankAt(to).tierIndex === radiant && rankAt(from).tierIndex < radiant,
    regained,
    reward,
  };
}

// How close the player is to the next rank: { next, level: [have, need], chips: [have, need] } or null at the top.
export function progress(state) {
  const r = typeof state.rank === 'number' ? state.rank : currentRankFor(state);
  if (r >= TOP) return null;
  const next = RANKS[r + 1];
  return { next, level: [state.level, next.level], chips: [totalChips(state), next.chips] };
}

// Tiers the player has ever reached (by their best rank): ['Wood', 'Bronze', ...].
export const tiersReached = state => TIERS.slice(0, rankAt(state.stats.bestRank || 0).tierIndex + 1);
