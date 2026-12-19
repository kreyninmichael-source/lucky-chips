/* Lucky Chips: rank rules (STEP 6). No screen code.
   A rank needs BOTH a level AND total chips (wallet + bank, right now). Requirements come from CONFIG.RANKS.
   Ranks update live: lose chips below the requirement and the player drops (deranks). Levels never go down,
   and moving chips between the wallet and the bank never changes the rank (it uses the total). */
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
  if (typeof st.rankUps !== 'number') st.rankUps = 0;
  if (typeof st.deranks !== 'number') st.deranks = 0;
  if (typeof st.rankBacks !== 'number') st.rankBacks = 0;
  return state;
}

// Update the rank after anything changed. Returns null if it didn't change, otherwise
// { from, to, up, ranks (how many), newTier (crossed into a higher tier), radiantFirst, regained }.
export function updateRank(state) {
  ensureRank(state);
  const from = state.rank;
  const to = currentRankFor(state);
  if (to === from) return null;
  const st = state.stats;
  state.rank = to;
  const up = to > from;
  let regained = false;
  if (up) {
    st.rankUps += to - from;
    regained = from < st.bestRank; // climbing back toward a rank they had before
    if (regained) st.rankBacks += 1;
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
