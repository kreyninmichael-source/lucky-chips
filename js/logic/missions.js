/* Lucky Chips: daily missions (XP only). No screen code.
   3 missions a day, picked from the list below. New missions every day at midnight on the player's device.
   The same player gets the same missions all day (they are picked with a seed from the date). */
import { CONFIG } from '../../config.js';
import { createRng } from './rng.js';
import { addXP, rewardXp } from './player.js';

// test(info) says how much a finished round adds. info: { game, bet, payout, net, ratio, extra }
export const POOL = [
  { id: 'play20', text: 'Play 20 rounds', target: 20, tier: 'easy', test: () => 1 },
  { id: 'win5', text: 'Win 5 rounds', target: 5, tier: 'easy', test: i => (i.net > 0n ? 1 : 0) },
  { id: 'games3', text: 'Play 3 different games', target: 3, tier: 'easy', kind: 'distinct', test: i => i.game },
  { id: 'roulette5', text: 'Win 5 roulette spins', target: 5, tier: 'medium', test: i => (i.game === 'roulette' && i.net > 0n ? 1 : 0) },
  { id: 'bj3', text: 'Win 3 blackjack hands', target: 3, tier: 'medium', test: i => (i.game === 'blackjack' && i.net > 0n ? 1 : 0) },
  { id: 'slots10', text: 'Spin the slots 10 times', target: 10, tier: 'easy', test: i => (i.game === 'slots' ? 1 : 0) },
  { id: 'gems10', text: 'Find 10 gems in Mines', target: 10, tier: 'medium', test: i => (i.game === 'mines' ? (i.extra.gems || 0) : 0) },
  { id: 'crash2x', text: 'Cash out at 2× or more in Crash', target: 1, tier: 'medium', test: i => (i.game === 'crash' && (i.extra.cashedAt || 0) >= 200 ? 1 : 0) },
  { id: 'plinko4x', text: 'Land a 4× or better in Plinko', target: 1, tier: 'medium', test: i => (i.game === 'plinko' && (i.extra.multiplier || 0) >= 4 ? 1 : 0) },
  { id: 'big5x', text: 'Hit a 5× win', target: 1, tier: 'medium', test: i => (i.net > 0n && i.ratio >= 5 ? 1 : 0) },
  { id: 'big10x', text: 'Hit a 10× win', target: 1, tier: 'hard', test: i => (i.net > 0n && i.ratio >= 10 ? 1 : 0) },
  { id: 'streak3', text: 'Win 3 rounds in a row', target: 3, tier: 'hard', kind: 'streak', test: i => (i.net > 0n ? 1 : i.net < 0n ? -1 : 0) },
  { id: 'play60', text: 'Play 60 rounds', target: 60, tier: 'hard', test: () => 1 },
];
export const missionDef = id => POOL.find(m => m.id === id);
// XP for a mission at the player's current level (rewards are percent of a level).
export const xpFor = (def, state) => rewardXp(state, CONFIG.MISSION_XP[def.tier] || 0);

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Make sure today's missions exist. Returns true if a new day started.
export function ensureToday(state, uid = '', today = dayKey()) {
  if (state.missions && state.missions.day === today) return false;
  const rng = createRng(seedOf(uid + today));
  const pool = POOL.slice();
  rng.shuffle(pool);
  // one easy, one medium and one hard when possible
  const pick = [];
  for (const tier of ['easy', 'medium', 'hard']) {
    const m = pool.find(p => p.tier === tier && !pick.includes(p));
    if (m) pick.push(m);
  }
  while (pick.length < CONFIG.MISSIONS_PER_DAY) pick.push(pool.find(p => !pick.includes(p)));
  state.missions = {
    day: today,
    list: pick.slice(0, CONFIG.MISSIONS_PER_DAY).map(m => ({ id: m.id, progress: 0, done: false, seen: [] })),
    allDone: false,
  };
  return true;
}

// Count a finished round towards today's missions. Returns [{ def, level }] for each mission completed now.
export function record(state, info) {
  if (!state.missions) return [];
  const finished = [];
  for (const m of state.missions.list) {
    if (m.done) continue;
    const def = missionDef(m.id);
    if (!def) continue;
    const v = def.test(info);
    if (def.kind === 'distinct') {
      if (v && !m.seen.includes(v)) m.seen.push(v);
      m.progress = m.seen.length;
    } else if (def.kind === 'streak') {
      m.progress = v > 0 ? m.progress + 1 : v < 0 ? 0 : m.progress;
    } else {
      m.progress += v;
    }
    if (m.progress >= def.target) {
      m.progress = def.target;
      m.done = true;
      const xp = xpFor(def, state);
      finished.push({ def, xp, level: addXP(state, xp) });
    }
  }
  if (!state.missions.allDone && state.missions.list.every(m => m.done)) {
    state.missions.allDone = true;
    state.stats.missionDays = (state.stats.missionDays || 0) + 1;
  }
  return finished;
}
