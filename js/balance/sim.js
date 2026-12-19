/* Lucky Chips balance simulator (STEP 12). Not part of the game: balance.html and a terminal use it.
   It plays pretend players through the REAL game logic (js/logic) with the REAL numbers (config.js):
   real payouts, real XP, real level-up bonuses, real ranks, achievements, missions and the broke gift.
   Three play styles, about 1 hour a day:
     careful: small bets (about 1% of the wallet), safe games, puts winnings in the bank often, never ALL IN
     normal:  medium bets (about 3%), a mix of all six games, ALL IN once in a while
     risky:   big bets (about 12%), risky choices (Crash 5x, 8 mines, Plinko), ALL IN often */
import { CONFIG } from '../../config.js';
import { createRng } from '../logic/rng.js';
import * as Player from '../logic/player.js';
import * as Ranks from '../logic/ranks.js';
import * as Ach from '../logic/achievements.js';
import * as Slots from '../logic/slots.js';
import * as R from '../logic/roulette.js';
import * as BJ from '../logic/blackjack.js';
import * as Plinko from '../logic/plinko.js';
import * as Crash from '../logic/crash.js';
import * as Mines from '../logic/mines.js';

export const ROUNDS_PER_HOUR = 400; // about 9 seconds a round, animations included
export const CHECKPOINTS = [
  { label: '5 minutes', hours: 5 / 60 },
  { label: '1 hour (day 1)', hours: 1 },
  { label: '1 week', hours: 7 },
  { label: '30 days', hours: 30 },
];
export const STYLES = {
  careful: { betPct: 0.01, games: ['slots', 'blackjack', 'roulette', 'crash'], allInEvery: 0, bankShare: 0.5, crashAt: 150, mines: [3, 2] },
  normal: { betPct: 0.03, games: ['slots', 'blackjack', 'roulette', 'plinko', 'mines', 'crash'], allInEvery: 1200, bankShare: 0.35, crashAt: 200, mines: [3, 4] },
  risky: { betPct: 0.12, games: ['slots', 'plinko', 'mines', 'crash', 'roulette'], allInEvery: 50, bankShare: 0, crashAt: 500, mines: [8, 3] },
};

function newPlayer() {
  const s = {
    wallet: BigInt(CONFIG.START_WALLET), bank: 0n, xp: 0, level: 1, recentBets: [], pending: {},
    stats: Player.newStats(), achievements: {}, rank: 0,
  };
  Ranks.ensureRank(s);
  return s;
}

// One round of one game. Returns the payout (bet included).
function playRound(rng, shoe, game, bet, style) {
  switch (game) {
    case 'slots': return Slots.evaluate(Slots.spin(rng), bet).payout;
    case 'roulette': return R.payout(new Map([['red', bet]]), R.spin(rng));
    case 'blackjack': return BJ.autoPlayRound(shoe, bet, rng).totalPayout;
    case 'plinko': return Plinko.payout(bet, Plinko.drop(rng).slot);
    case 'crash': {
      const point = Crash.crashPoint(rng);
      return point >= style.crashAt ? (bet * BigInt(style.crashAt)) / 100n : 0n;
    }
    case 'mines': {
      const [count, picks] = style.mines;
      const round = Mines.startRound(bet, count, rng);
      const order = Array.from({ length: CONFIG.MINES.TILES }, (_, i) => i).sort(() => rng.float() - 0.5);
      for (let i = 0; i < picks; i++) {
        if (Mines.reveal(round, order[i]) === 'boom') return 0n;
      }
      return Mines.cashOut(round) || 0n;
    }
    default: return bet;
  }
}

// Simulate one player for `hours` of play. Calls snap(hourMark, state, extra) at each checkpoint.
export function simulatePlayer(styleName, seed, hours, onCheckpoint) {
  const style = STYLES[styleName];
  const rng = createRng(seed);
  const shoe = BJ.newShoe(rng);
  const s = newPlayer();
  const marks = CHECKPOINTS.filter(c => c.hours <= hours).map(c => Math.round(c.hours * ROUNDS_PER_HOUR));
  const total = Math.round(hours * ROUNDS_PER_HOUR);
  let rankUps = 0, firstRankUpAt = null, broke = false, day1Ups = 0;
  let sessionStart = s.wallet;
  for (let n = 1; n <= total; n++) {
    // a new day (= a new 1-hour session): missions give XP (easy + medium for everyone, hard for most)
    if ((n - 1) % ROUNDS_PER_HOUR === 0) {
      if (n > 1) Player.addXP(s, CONFIG.MISSION_XP.easy + CONFIG.MISSION_XP.medium + (styleName === 'careful' ? 0 : CONFIG.MISSION_XP.hard));
      sessionStart = s.wallet;
    }
    // out of chips: take from the bank, or get the broke gift
    if (s.wallet < 1n) {
      if (s.bank > 0n) { const w = s.bank / 4n > 0n ? s.bank / 4n : s.bank; s.bank -= w; s.wallet += w; }
      else { Player.giveBrokeGift(s); broke = true; }
    }
    const allIn = style.allInEvery > 0 && rng.int(style.allInEvery) === 0;
    let bet = allIn ? s.wallet : BigInt(Math.max(1, Math.floor(Number(s.wallet) * style.betPct * (0.5 + rng.float()))));
    if (bet > s.wallet) bet = s.wallet;
    if (bet < 1n) continue;
    const game = style.games[rng.int(style.games.length)];
    Player.placeBet(s, game, bet);
    const payout = playRound(rng, shoe, game, bet, style);
    Player.settleRound(s, game, bet, payout, { allIn });
    if (n % 25 === 0) Ach.checkAll(s);
    // careful and normal players put part of their winnings in the bank
    if (style.bankShare && s.wallet > sessionStart * 13n / 10n && rng.int(10) === 0) {
      const amt = BigInt(Math.floor(Number(s.wallet - sessionStart) * style.bankShare));
      if (amt > 0n) { s.wallet -= amt; s.bank += amt; sessionStart = s.wallet; }
    }
    const r = Ranks.updateRank(s);
    if (r && r.up) {
      rankUps += r.to - r.from;
      if (firstRankUpAt === null) firstRankUpAt = n;
      if (n <= ROUNDS_PER_HOUR) day1Ups += r.to - r.from;
    }
    if (marks.includes(n)) onCheckpoint(n, s, { rankUps, firstRankUpAt, broke, day1Ups });
  }
  return s;
}

const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
const avg = arr => arr.reduce((a, b) => a + b, 0) / (arr.length || 1);

// Run `players` players of one style. Returns one table row per checkpoint.
export function runStyle(styleName, players = 1000, seedBase = 1) {
  const hours = CHECKPOINTS[CHECKPOINTS.length - 1].hours;
  const at = CHECKPOINTS.map(() => ({ level: [], total: [], rank: [], ups: [], broke: 0, first: [], day1Ups: [] }));
  for (let p = 0; p < players; p++) {
    simulatePlayer(styleName, seedBase * 100003 + p * 7919, hours, (n, s, x) => {
      const i = CHECKPOINTS.findIndex(c => Math.round(c.hours * ROUNDS_PER_HOUR) === n);
      const row = at[i];
      row.level.push(s.level);
      row.total.push(Number(s.wallet + s.bank));
      row.rank.push(s.rank);
      row.ups.push(x.rankUps);
      if (x.broke) row.broke++;
      row.first.push(x.firstRankUpAt === null ? Infinity : x.firstRankUpAt);
      row.day1Ups.push(x.day1Ups);
    });
  }
  return CHECKPOINTS.map((c, i) => {
    const row = at[i];
    const top = Math.max(...row.rank);
    return {
      checkpoint: c.label,
      avgLevel: Math.round(avg(row.level)), medLevel: pct(row.level, 0.5), topLevel: pct(row.level, 0.9),
      avgTotal: avg(row.total), medTotal: pct(row.total, 0.5), topTotal: pct(row.total, 0.9),
      avgRank: Math.round(avg(row.rank)), medRank: pct(row.rank, 0.5), topRank: pct(row.rank, 0.9), bestRank: top,
      rankUps: avg(row.ups),
      brokePct: (row.broke / players) * 100,
      firstRankUp5min: (row.first.filter(f => f <= Math.round(ROUNDS_PER_HOUR / 12)).length / players) * 100,
      minutesPerRankUpDay1: c.hours >= 1 ? 60 / Math.max(0.01, avg(row.day1Ups)) : null,
      emeraldPlus: (row.rank.filter(r => Ranks.rankAt(r).tierIndex >= 7).length / players) * 100,
      radiant: row.rank.filter(r => Ranks.rankAt(r).tier === 'Radiant').length,
    };
  });
}
export const rankName = i => Ranks.rankAt(i).name;
