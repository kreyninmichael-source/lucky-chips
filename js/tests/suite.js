/* Lucky Chips: tests that use the REAL game logic and config.js.
   Run them by opening tests.html (or `node js/tests/run-node.mjs` in a terminal).
   Each test returns { pass, detail }. pass: true / false, or 'info' for numbers that are only shown. */
import { CONFIG } from '../../config.js';
import { createRng } from '../logic/rng.js';
import { big, fmtShort, fmtFull, toJSON, fromJSON, log10 } from '../logic/chips.js';
import * as Roulette from '../logic/roulette.js';
import * as Slots from '../logic/slots.js';
import * as BJ from '../logic/blackjack.js';
import * as Plinko from '../logic/plinko.js';
import * as Mines from '../logic/mines.js';
import * as Crash from '../logic/crash.js';
import * as Player from '../logic/player.js';
import * as Lucky from '../logic/allin.js';
import * as Gems from '../logic/gems.js';
import * as Dice from '../logic/dice.js';
import * as Wheel from '../logic/wheel.js';
import * as Tower from '../logic/tower.js';
import * as Hilo from '../logic/hilo.js';
// Game win bonuses (Roulette, Blackjack) off, for tests that check the exact base payouts.
const noBonus = fn => () => { const r = CONFIG.ROULETTE.WIN_BONUS_PCT, b = CONFIG.BLACKJACK.WIN_BONUS_PCT; CONFIG.ROULETTE.WIN_BONUS_PCT = 0; CONFIG.BLACKJACK.WIN_BONUS_PCT = 0; try { return fn(); } finally { CONFIG.ROULETTE.WIN_BONUS_PCT = r; CONFIG.BLACKJACK.WIN_BONUS_PCT = b; } };
// Rank perks off, for tests that check exact payouts.
// ALL IN bonus and shield off, for tests that check other ALL IN rules exactly.
const noAllInExtras = fn => () => { const keep = CONFIG.ALL_IN; CONFIG.ALL_IN = { ...keep, WIN_BONUS_PCT: 0, LOSS_REFUND_PCT: 0 }; try { return fn(); } finally { CONFIG.ALL_IN = keep; } };
const noPerks = fn => () => { const keep = CONFIG.RANK_PERKS; CONFIG.RANK_PERKS = { CASHBACK: [0], WIN_BONUS: [0] }; try { return fn(); } finally { CONFIG.RANK_PERKS = keep; } };
import * as Account from '../logic/account.js';
import * as Shop from '../logic/shop.js';
import * as Missions from '../logic/missions.js';
import * as Ranks from '../logic/ranks.js';
import * as Ach from '../logic/achievements.js';

const pct = x => (x * 100).toFixed(2) + '%';
const yieldNow = () => new Promise(r => setTimeout(r, 0));
const inRange = (x, lo, hi) => x >= lo && x <= hi;
const LONG = 1000000;
// Every game pays back more than is bet (your choice: odds well in the players' favor, about 105-115%).
// Roulette: outside bets break even (0 returns them) and number bets keep real wheel odds,
// so covering every number can never be free money.
const RANGE = [1.0, 1.22];
const SHORT = 10000;

function newState(wallet = 1000) {
  return {
    wallet: big(wallet), bank: 0n, xp: 0, level: 1, recentBets: [], pending: {},
    achievements: {}, stats: Player.newStats(), cosmetics: Shop.defaultCosmetics(), missions: null,
  };
}

// Run `rounds` rounds of `play(rng)` -> [bet, payout]. Returns the payback (returned / bet)
// and its normal luck margin (standard error), so results can be compared with the exact math.
async function payback(rounds, seed, play) {
  const rng = createRng(seed);
  let bet = 0n;
  let back = 0n;
  let sumSq = 0;
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    const [b, p] = play(rng);
    bet += b;
    back += p;
    const x = Number((p * 10000n) / b) / 10000;
    sum += x;
    sumSq += x * x;
    if (i % 50000 === 49999) await yieldNow();
  }
  const mean = sum / rounds;
  const se = Math.sqrt(Math.max(0, sumSq / rounds - mean * mean) / rounds);
  return { r: Number((back * 1000000n) / bet) / 1000000, se };
}

function rouletteBets(entries) {
  return new Map(entries.map(([k, v]) => [k, big(v)]));
}

// A blackjack shoe that deals these cards in this order (player, dealer, player, dealer hole, then the rest).
const card = r => ({ r, s: '♠', red: false });
const riggedShoe = ranks => ({ cards: ranks.map(card).reverse(), size: 312 });

// ------------------------------------------------------------- games used by the payout tests
const PLAY = {
  roulette: rng => {
    const bets = rouletteBets([['red', 10]]);
    return [10n, Roulette.payout(bets, Roulette.spin(rng))];
  },
  slots: rng => [10n, Slots.evaluate(Slots.spin(rng), 10n).payout],
  blackjack: (() => {
    let shoe = null;
    return rng => {
      if (!shoe) shoe = BJ.newShoe(rng);
      const r = BJ.autoPlayRound(shoe, 100n, rng);
      return [r.totalBet, r.totalPayout];
    };
  })(),
  plinko: rng => [100n, Plinko.payout(100n, Plinko.drop(rng).slot)],
  mines: rng => {
    const mines = 1 + rng.int(10); // 1 to 10 mines, 1 to 5 picks (every choice pays back 97%; this keeps luck swings small)
    const round = Mines.startRound(1000n, mines, rng);
    const target = 1 + rng.int(Math.min(5, Mines.safeTilesTotal(round)));
    for (let t = 0; t < 25; t++) { // mines are already random, so tapping in order is fine
      if (Mines.reveal(round, t) === 'boom') return [1000n, 0n];
      if (round.revealed.length >= target) break;
    }
    return [1000n, Mines.cashOut(round)];
  },
  crash: rng => {
    const round = Crash.startRound(1000n, rng);
    const target = 101 + rng.int(900); // cash out somewhere from 1.01x to 10.00x
    const p = target <= round.point ? Crash.cashOut(round, target) : Crash.crash(round);
    return [1000n, p];
  },
};

// `exact` = the exact long-run payback for the choices this test makes (null for blackjack,
// which has no simple formula). `mix` describes those choices when they vary.
function paybackTests(game, exact, seedBase, mix = '') {
  const label = { roulette: 'Roulette', slots: 'Slots', blackjack: 'Blackjack', plinko: 'Plinko', mines: 'Mines', crash: 'Crash' }[game];
  const tests = [];
  if (exact !== null) {
    tests.push({
      group: label, name: `Exact payback from the math is ${game === 'roulette' ? 'in the player’s favor on outside bets (about 107% on red)' : 'in the player’s favor (100–122%)'}${mix ? ' (' + mix + ')' : ''}`,
      run: () => ({ pass: inRange(exact, ...(game === 'roulette' ? [1.0, 1.14] : RANGE)), detail: `Exact: ${pct(exact)}` }),
    });
  }
  tests.push({
    group: label, name: `10,000 rounds: real payout percentage`,
    run: async () => {
      const { r } = await payback(SHORT, seedBase, PLAY[game]);
      return { pass: 'info', detail: `${pct(r)} paid back. (10,000 rounds can swing a few percent by luck. The 1,000,000-round test is the real check.)` };
    },
  });
  tests.push({
    group: label,
    name: exact !== null ? '1,000,000 rounds: the real payout matches the exact math (within normal luck)' : '1,000,000 rounds: payout is in the player’s favor (100–122%)',
    long: true,
    run: async () => {
      const { r, se } = await payback(LONG, seedBase + 1, PLAY[game]);
      if (exact === null) return { pass: inRange(r, RANGE[0], RANGE[1]), detail: `${pct(r)} paid back over 1,000,000 rounds (luck margin ±${pct(se * 2)}).` };
      const ok = Math.abs(r - exact) <= Math.max(3 * se, 0.001);
      return { pass: ok, detail: `${pct(r)} paid back over 1,000,000 rounds. Exact math: ${pct(exact)}. Normal luck margin: ±${pct(3 * se)}.` };
    },
  });
  return tests;
}

// Exact payback for the mix of choices the Mines and Crash tests make.
const minesMix = () => { let t = 0; for (let m = 1; m <= 10; m++) t += 1 - Mines.edgeFor(m); return t / 10; };
const crashMix = () => { let t = 0; for (let x = 101; x <= 1000; x++) t += Crash.exactReturn(x); return t / 900; };

// ------------------------------------------------------------- the tests
export const TESTS = [
  // ---------------- roulette exploit
  {
    group: 'Roulette', name: '$100 on even, odd, red and black, ball lands on 2 (black, even): $400 back, profit $0',
    run: () => {
      const bets = rouletteBets([['even', 100], ['odd', 100], ['red', 100], ['black', 100]]);
      const total = Roulette.totalBet(bets);
      const back = Roulette.payout(bets, 2);
      return { pass: total === 400n && back === 400n && back - total === 0n, detail: `Bet ${fmtFull(total)}, got back ${fmtFull(back)}, profit ${fmtFull(back - total)}` };
    },
  },
  {
    group: 'Roulette', name: 'Same bets, ball lands on 0: outside bets come back ($400), a number bet loses',
    run: () => {
      const bets = rouletteBets([['even', 100], ['odd', 100], ['red', 100], ['black', 100]]);
      const back = Roulette.payout(bets, 0);
      const num = Roulette.payout(rouletteBets([['straight:5', 100]]), 0);
      return { pass: back === 400n && num === 0n, detail: `Outside bets got back ${fmtFull(back)} · $100 on 5 got back ${fmtFull(num)}` };
    },
  },
  {
    group: 'Roulette', name: 'The wallet pays for all bets the moment the spin starts',
    run: () => {
      const s = newState(1000);
      const bets = rouletteBets([['even', 100], ['odd', 100], ['red', 100], ['black', 100]]);
      const err = Player.placeBet(s, 'roulette', Roulette.totalBet(bets));
      return { pass: !err && s.wallet === 600n, detail: `Wallet after the spin starts: ${fmtFull(s.wallet)} (expected $600)` };
    },
  },
  {
    group: 'Roulette', name: 'Bets adding up to more than the wallet are refused',
    run: () => {
      const bets = rouletteBets([['red', 600], ['black', 600]]);
      const err = Roulette.validateBets(bets, 1000n);
      return { pass: !!err, detail: err || 'Not refused!' };
    },
  },
  {
    group: 'Roulette', name: 'Every bet type pays the right amount ($100 bets)',
    run: noBonus(() => {
      const cases = [
        ['straight:17', 17, 3600n], ['split:17-20', 20, 1800n], ['street:16-17-18', 18, 1200n],
        ['corner:16-17-19-20', 16, 900n], ['line:13-14-15-16-17-18', 13, 600n],
        ['dozen:2', 24, 300n], ['column:2', 17, 300n],
        ['red', 1, 200n], ['black', 2, 200n], ['odd', 3, 200n], ['even', 4, 200n], ['low', 18, 200n], ['high', 19, 200n],
        ['red', 0, 100n], ['low', 0, 100n], ['dozen:1', 0, 100n], ['column:1', 0, 100n], ['straight:0', 0, 3600n], ['split:17-20', 0, 0n],
      ];
      const bad = cases.filter(([k, n, want]) => Roulette.payout(rouletteBets([[k, 100]]), n) !== want);
      return { pass: bad.length === 0, detail: bad.length ? 'Wrong: ' + bad.map(b => `${b[0]} on ${b[1]}`).join(', ') : `${cases.length} cases correct (0 gives outside bets back)` };
    }),
  },
  {
    group: 'Roulette', name: 'Exact check: covering every spot on the table never makes money; covering every number loses exactly 1/37',
    run: () => {
      const bets = new Map([...Roulette.SPOTS.keys()].map(k => [k, 100n]));
      const total = Roulette.totalBet(bets);
      let back = 0n;
      for (let n = 0; n <= 36; n++) back += Roulette.payout(bets, n);
      const nums = new Map([...Array(37).keys()].map(n => [`straight:${n}`, 100n]));
      let numsBack = 0n;
      for (let n = 0; n <= 36; n++) numsBack += Roulette.payout(nums, n);
      const ok = back < total * 37n && numsBack === 3600n * 37n; // every number: exactly 36/37 comes back
      return { pass: ok, detail: `${Roulette.SPOTS.size} spots: ${pct(Number(back) / Number(total * 37n))} back · all 37 numbers: ${pct(Number(numsBack) / (3700 * 37))} back` };
    },
  },
  {
    group: 'Roulette', name: '10,000 spins betting on every spot: the player loses about 2.7%',
    run: async () => {
      const rng = createRng(37);
      const bets = new Map([...Roulette.SPOTS.keys()].map(k => [k, 1n]));
      const total = Roulette.totalBet(bets);
      let bet = 0n;
      let back = 0n;
      for (let i = 0; i < SHORT; i++) {
        bet += total;
        back += Roulette.payout(bets, Roulette.spin(rng));
      }
      const loss = 1 - Number(back) / Number(bet);
      return { pass: inRange(loss, 0.015, 0.04), detail: `Lost ${pct(loss)} of ${fmtShort(bet)} bet over 10,000 spins` };
    },
  },
  {
    group: 'Roulette', name: 'Hedging is no longer a trick: covering both sides earns far less XP than a normal bet of the same size',
    run: () => {
      // $400 spread over even/odd/red/black only ever gets its money back (profit 0), so it earns bet XP only.
      const hedged = Player.xpForRound(400n, 0n);
      // $400 on red alone: wins half the time (profit $400), loses the rest.
      const plain = 18 / 37 * Player.xpForRound(400n, 400n) + 19 / 37 * Player.xpForRound(400n, -400n);
      return { pass: hedged * 3 < plain, detail: `Hedged: ${hedged.toFixed(1)} XP per spin. $400 on red: ${plain.toFixed(1)} XP per spin on average.` };
    },
  },
  {
    group: 'Roulette', name: 'XP counts the money really at risk: $100 on red = about $100, $100 on red + $100 on black = $0',
    run: () => {
      const one = Roulette.riskOf(rouletteBets([['red', 100]]));
      const both = Roulette.riskOf(rouletteBets([['red', 100], ['black', 100]]));
      return { pass: one >= 95n && one <= 110n && both === 0n, detail: `Red only: ${fmtFull(one)} at risk · red + black: ${fmtFull(both)} at risk` };
    },
  },
  {
    group: 'Economy', name: 'Warning for STEP 5 and STEP 12: playing $400 a spin for 10,000 spins with a $1M wallet (level-up bonuses included)',
    run: async () => {
      const rng = createRng(4242);
      const s = newState(1000000);
      const start = s.wallet;
      const bets = rouletteBets([['red', 400]]);
      let levels = 0;
      for (let i = 0; i < SHORT; i++) {
        Player.placeBet(s, 'roulette', 400n);
        const r = Player.settleRound(s, 'roulette', 400n, Roulette.payout(bets, Roulette.spin(rng)));
        levels += r.level.levels;
      }
      const change = s.wallet - start;
      return {
        pass: change < 0n ? true : 'warn',
        detail: `Wallet change: ${fmtFull(change)} after ${levels} level ups. Each level up pays up to 20x the average bet, which is more than a level costs in losses while levels are cheap. STEP 5 and STEP 12 must fix this (level curve, XP rate or the 20x cap).`,
      };
    },
  },
  {
    group: 'Roulette', name: 'Hedging $1 on red and $1 on black for 20,000 spins never makes money or XP',
    run: async () => {
      const rng = createRng(99);
      const s = newState(1000);
      const bets = rouletteBets([['red', 1], ['black', 1]]);
      const xpBet = Roulette.riskOf(bets); // what the game uses for XP: the money really at risk
      for (let i = 0; i < 20000; i++) {
        if (s.wallet < 2n) break;
        Player.placeBet(s, 'roulette', 2n);
        Player.settleRound(s, 'roulette', 2n, Roulette.payout(bets, Roulette.spin(rng)), { xpBet });
      }
      return { pass: s.wallet <= 1000n && s.level === 1, detail: `Started with $1,000, ended with ${fmtFull(s.wallet)} at level ${s.level}` };
    },
  },
  ...paybackTests('roulette', (18 * (20 + Math.floor((10 * CONFIG.ROULETTE.WIN_BONUS_PCT) / 100)) + 10) / 370, 100), // $10 on red: a win returns $20 plus the win bonus on the $10 profit (whole chips, rounded down), 0 gives the $10 back

  // ---------------- wallet, XP, levels, big numbers
  {
    group: 'Wallet', name: 'Bets must be whole numbers above $0 and not more than the wallet',
    run: () => {
      const s = newState(100);
      const errors = [Player.placeBet(s, 'slots', 0n), Player.placeBet(s, 'slots', -5n), Player.placeBet(s, 'slots', 101n), Player.placeBet(s, 'slots', 10.5)];
      const ok = Player.placeBet(s, 'slots', 100n);
      return { pass: errors.every(Boolean) && ok === null && s.wallet === 0n, detail: `Refused 0, -5, 101 and 10.5. Accepted $100 (wallet now ${fmtFull(s.wallet)}).` };
    },
  },
  {
    group: 'Wallet', name: 'Getting your bet back (a push) gives no winning XP',
    run: () => {
      const s = newState(1000);
      Player.placeBet(s, 'roulette', 200n);
      const r = Player.settleRound(s, 'roulette', 200n, 200n);
      const betOnly = CONFIG.XP.RATE * CONFIG.XP.BET_SHARE * Player.size(200n);
      return { pass: Math.abs(r.xp - betOnly) < 1e-9, detail: `XP ${r.xp.toFixed(2)} (bet part only = ${betOnly.toFixed(2)})` };
    },
  },
  {
    group: 'Wallet', name: 'XP formula: 10% from the bet, 90% from the profit, both log-sized',
    run: () => {
      const x = CONFIG.XP;
      const want = x.RATE * (x.BET_SHARE * Math.log10(101) * x.SIZE_SCALE + x.WIN_SHARE * Math.log10(901) * x.SIZE_SCALE);
      const got = Player.xpForRound(100n, 900n);
      return { pass: Math.abs(got - want) < 1e-9, detail: `Bet $100, profit $900: ${got.toFixed(2)} XP` };
    },
  },
  {
    group: 'Wallet', name: 'Level-up bonus is capped at 20x the average bet',
    run: () => {
      const s = newState(1000);
      s.bank = 10000000n; // $10M parked in the bank
      s.recentBets = Array(50).fill(1n); // betting $1 every round
      const b = Player.levelBonus(s);
      return { pass: b === 20n, detail: `Bonus ${fmtFull(b)} (1% would have been ${fmtFull((s.wallet + s.bank) / 100n)})` };
    },
  },
  {
    group: 'Wallet', name: 'BigInt chips stay exact far above 9 quadrillion',
    run: noPerks(() => {
      const s = newState(0);
      s.wallet = 10n ** 30n + 1n;
      Player.placeBet(s, 'slots', 10n ** 29n);
      const r = Player.settleRound(s, 'slots', 10n ** 29n, 10n ** 29n * 200n);
      const want = 10n ** 30n + 1n - 10n ** 29n + 10n ** 29n * 200n + r.level.bonus; // plus any level-up bonus
      return { pass: s.wallet === want, detail: `Wallet ${fmtFull(s.wallet)}` };
    }),
  },
  {
    group: 'Wallet', name: 'Short money format: $999, $1.2K, $3.4M, $5.6B, $7.8T, $1.2Qa, $1.2Qi',
    run: () => {
      const cases = [[999n, '$999'], [1200n, '$1.2K'], [3400000n, '$3.4M'], [5600000000n, '$5.6B'], [7800000000000n, '$7.8T'],
        [1200000000000000n, '$1.2Qa'], [1200000000000000000n, '$1.2Qi'], [1000n, '$1K'], [999999n, '$999.9K']];
      const bad = cases.filter(([v, want]) => fmtShort(v) !== want);
      return { pass: !bad.length, detail: bad.length ? 'Wrong: ' + bad.map(([v]) => `${v} -> ${fmtShort(v)}`).join(', ') : cases.map(c => c[1]).join(', ') };
    },
  },
  {
    group: 'Wallet', name: 'Saving and loading keeps BigInt amounts exact',
    run: () => {
      const s = newState(0);
      s.wallet = 123456789012345678901234567890n;
      const back = fromJSON(toJSON(s));
      return { pass: back.wallet === s.wallet && typeof back.wallet === 'bigint', detail: fmtFull(back.wallet) };
    },
  },
  {
    group: 'Wallet', name: 'log10 works for huge numbers (used by XP)',
    run: () => ({ pass: Math.abs(log10(10n ** 40n) - 40) < 1e-9 && Math.abs(log10(12345n) - Math.log10(12345)) < 1e-9, detail: `log10(10^40) = ${log10(10n ** 40n)}` }),
  },

  // ---------------- accounts
  {
    group: 'Accounts', name: 'Usernames: 3 to 12 letters and numbers only',
    run: () => {
      const good = ['Bob', 'Lucky777', 'ABCdef123456'];
      const bad = ['ab', 'thirteenchars', 'has space', 'emoji😀', 'dash-name', ''];
      const okGood = good.every(n => Account.usernameError(n) === null);
      const okBad = bad.every(n => Account.usernameError(n) !== null);
      return { pass: okGood && okBad, detail: `Allowed: ${good.join(', ')} · Refused: ${bad.map(b => b || '(empty)').join(', ')}` };
    },
  },
  {
    group: 'Accounts', name: 'Bad words are blocked (also with numbers for letters), normal names are not',
    run: () => {
      const rot = w => w.replace(/[a-z]/g, c => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
      const blocked = ['shpxre', 'fu1g', 'nff', 'nffubyr', 'avttn'].map(rot).map(w => w[0].toUpperCase() + w.slice(1));
      const fine = ['Classic', 'Peacock', 'Skyscraper', 'Dickens', 'Torpedo', 'Grass', 'Analyst', 'Hello'];
      const wrongBlocks = fine.filter(n => Account.hasBadWord(n));
      const missed = blocked.filter(n => !Account.hasBadWord(n));
      return { pass: !wrongBlocks.length && !missed.length, detail: `Normal names allowed: ${fine.join(', ')}${wrongBlocks.length ? ' · WRONGLY BLOCKED: ' + wrongBlocks.join(', ') : ''}${missed.length ? ' · MISSED ' + missed.length : ''}` };
    },
  },
  {
    group: 'Accounts', name: 'Usernames are not case sensitive (LuckyMe and luckyme are the same account)',
    run: () => ({ pass: Account.normalizeUsername('LuckyMe') === Account.normalizeUsername(' luckyme '), detail: Account.normalizeUsername('LuckyMe') }),
  },
  {
    group: 'Accounts', name: 'Passwords: at least 8 characters, typed twice the same, with a strength meter',
    run: () => {
      const short = Account.passwordError('abc123', 'abc123');
      const mismatch = Account.passwordError('abcd1234', 'abcd1235');
      const ok = Account.passwordError('abcd1234', 'abcd1234');
      const weak = Account.passwordStrength('password');
      const strong = Account.passwordStrength('Purple-Tiger-42!');
      return { pass: !!short && !!mismatch && ok === null && weak.score <= 1 && strong.score === 4, detail: `"password" = ${weak.label}, "Purple-Tiger-42!" = ${strong.label}` };
    },
  },

  {
    group: 'Shop', name: 'A chest every 10 levels',
    run: () => ({ pass: Shop.chestsForLevels(9, 10) === 1 && Shop.chestsForLevels(10, 19) === 0 && Shop.chestsForLevels(5, 31) === 3, detail: 'Level 9→10: 1 chest · 5→31: 3 chests' }),
  },
  // ---------------- levels
  {
    group: 'Levels', name: 'Every level needs more XP than the last, up to level 10,000',
    run: () => {
      let ok = true;
      for (let l = 1; l < CONFIG.LEVELS.MAX; l++) if (Player.xpToNext(l + 1) < Player.xpToNext(l)) ok = false;
      return { pass: ok, detail: `Level 1→2: ${Player.xpToNext(1)} XP · 100→101: ${Player.xpToNext(100)} XP · 9,999→10,000: ${Player.xpToNext(9999).toLocaleString()} XP` };
    },
  },
  {
    group: 'Levels', name: 'Time to reach levels 10, 50, 100, 1,000 and 10,000 (regular player estimate)',
    run: () => {
      // a regular player earns about 3,000 XP an hour at first, a bit more as their bets grow (STEP 12 measures this properly)
      const rate = h => 3000 * (1 + Math.log10(1 + h / 5));
      const hoursFor = xp => { let h = 0, t = 0; while (t < xp && h < 1e5) { t += rate(h) * 0.1; h += 0.1; } return h; };
      const rows = [10, 50, 100, 1000, 10000].map(l => [l, Player.totalXpTo(l), hoursFor(Player.totalXpTo(l))]);
      const [h10, h50, h100, h1000, h10000] = rows.map(r => r[2]);
      const ok = h10 <= 0.75 && h50 <= 3 && h100 >= 3 && h100 <= 7 && h1000 >= 40 && h1000 <= 90 && h10000 > 1500;
      return { pass: ok, detail: rows.map(([l, x, h]) => `L${l.toLocaleString()}: ${x.toLocaleString()} XP ≈ ${h < 10 ? h.toFixed(1) : Math.round(h).toLocaleString()} h`).join(' · ') };
    },
  },
  {
    group: 'Levels', name: 'Several level ups at once add up into one result; max level stops at 10,000',
    run: () => {
      const s = newState(100000);
      s.recentBets = Array(50).fill(1000n);
      const r = Player.addXP(s, Player.totalXpTo(6));
      const m = newState(0);
      m.level = 9999;
      const top = Player.addXP(m, 1e12);
      const after = Player.addXP(m, 1e6);
      return { pass: r.levels === 5 && r.to === 6 && r.bonus > 0n && m.level === 10000 && m.xp === 0 && after.levels === 0, detail: `+5 levels at once, bonus ${fmtFull(r.bonus)} · max level ${m.level}` };
    },
  },
  {
    group: 'Levels', name: 'Every 100 levels: a level badge and a cosmetic item (Rare or better)',
    run: () => {
      const s = newState(0);
      s.level = 250;
      const badges = Player.levelBadges(s);
      const rng = createRng(3);
      let allRareUp = true;
      for (let i = 0; i < 10; i++) {
        const t = newState(0);
        const g = Shop.grantLevelReward(t, 'rare', rng);
        if (!g.item || g.item.rarity === 'common') allRareUp = false;
      }
      return { pass: badges.join() === '10,25,50,100,200' && allRareUp, detail: `Level 250 has badges ${badges.join(', ')} (items at 100 and 200)` };
    },
  },

  // ---------------- ranks (STEP 6)
  {
    group: 'Ranks', name: '60 ranks, Wood 1 to Radiant 10; each needs a higher level and never fewer chips; every tier needs more chips; the top needs quadrillions',
    run: () => {
      const R = Ranks.RANKS;
      let ok = R.length === 60 && R[0].name === 'Wood 1' && R[0].chips === 0n && R[0].level === 1 && R[59].name === 'Radiant 10' && R[59].level === CONFIG.LEVELS.MAX;
      for (let i = 1; i < R.length; i++) {
        if (R[i].chips < R[i - 1].chips || !(R[i].level > R[i - 1].level)) ok = false;
        if (R[i].division === 1 && R[i].tierIndex > 1 && !(R[i].chips > R[i - 1].chips)) ok = false; // a new tier always asks for more chips
      }
      const quad = R[59].chips >= 10n ** 15n;
      return { pass: ok && quad, detail: `Wood 2: level ${R[1].level}, ${fmtFull(R[1].chips)} · Gold 1: level ${R[15].level}, ${fmtShort(R[15].chips)} · Diamond 1: level ${R[25].level}, ${fmtShort(R[25].chips)} · Radiant 1: ${fmtShort(R[50].chips)} · Radiant 10: ${fmtShort(R[59].chips)}` };
    },
  },
  {
    group: 'Ranks', name: 'A rank needs BOTH the level and the total chips',
    run: () => {
      const richLow = Ranks.rankFor(1, 10n ** 18n); // lots of chips, level 1
      const highPoor = Ranks.rankFor(10000, 500n); // max level, $500
      const gold1 = Ranks.RANKS.find(r => r.name === 'Gold 1');
      const both = Ranks.rankFor(gold1.level, gold1.chips);
      const justShort = Ranks.rankFor(gold1.level, gold1.chips - 1n);
      return { pass: richLow === 0 && Ranks.rankAt(highPoor).tier === 'Wood' && Ranks.rankAt(both).name === 'Gold 1' && Ranks.rankAt(justShort).name === 'Silver 5', detail: `Level 1 with $1 quintillion: ${Ranks.rankAt(richLow).name} · level 10,000 with $500: ${Ranks.rankAt(highPoor).name} · exactly Gold 1: ${Ranks.rankAt(both).name} · $1 short: ${Ranks.rankAt(justShort).name}` };
    },
  },
  {
    group: 'Ranks', name: 'Ranks never go down: losing chips keeps the rank; bank moves never change it; an old save gets its best rank back',
    run: () => {
      const s = newState(0);
      const g1 = Ranks.RANKS.find(r => r.name === 'Gold 1');
      s.level = g1.level;
      s.wallet = g1.chips;
      Ranks.ensureRank(s);
      const start = s.rank;
      Player.deposit(s, g1.chips / 2n);
      const afterBank = Ranks.updateRank(s);
      s.wallet = 500n; s.bank = 0n;
      const down = Ranks.updateRank(s);
      const old = newState(500);
      old.level = g1.level; old.rank = 3; old.stats.bestRank = g1.index; // dropped under the old rules
      Ranks.ensureRank(old);
      return {
        pass: Ranks.rankAt(start).name === 'Gold 1' && afterBank === null && down === null && s.rank === start && old.rank === g1.index,
        detail: `Gold 1 → half to the bank: ${afterBank ? 'changed!' : 'no change'} → down to $500: ${Ranks.rankAt(s.rank).name} → old save: ${Ranks.rankAt(old.rank).name}`,
      };
    },
  },
  {
    group: 'Ranks', name: 'Jumping several ranks at once is one rank up; crossing a tier and reaching Radiant are flagged',
    run: () => {
      const s = newState(1000);
      Ranks.ensureRank(s);
      const plat = Ranks.RANKS.find(r => r.name === 'Platinum 2');
      s.level = plat.level; s.wallet = plat.chips;
      const r = Ranks.updateRank(s);
      const t = newState(0);
      const im5 = Ranks.RANKS.find(r => r.name === 'Immortal 5');
      t.level = im5.level; t.wallet = im5.chips;
      Ranks.ensureRank(t);
      const rad = Ranks.RANKS.find(r => r.name === 'Radiant 1');
      t.level = rad.level; t.wallet = rad.chips;
      const r2 = Ranks.updateRank(t);
      const div = newState(0);
      const s2 = Ranks.RANKS.find(r => r.name === 'Silver 2'), s3 = Ranks.RANKS.find(r => r.name === 'Silver 3');
      div.level = s2.level; div.wallet = s2.chips; Ranks.ensureRank(div);
      div.level = s3.level; div.wallet = s3.chips;
      const r3 = Ranks.updateRank(div);
      return {
        pass: r.up && r.ranks === plat.index && r.newTier && !r.radiantFirst && r2.radiantFirst && r2.newTier && r3.ranks === 1 && !r3.newTier && s.stats.bestRank === plat.index,
        detail: `Wood 1 → Platinum 2: +${r.ranks} ranks, new tier · Immortal 5 → Radiant 1: Radiant animation · Silver 2 → Silver 3: division`,
      };
    },
  },
  {
    group: 'Ranks', name: 'A new player ranks up within minutes: Wood 2 needs only level 2',
    run: () => {
      const s = newState(CONFIG.START_WALLET);
      Ranks.ensureRank(s);
      const startRank = s.rank;
      Player.addXP(s, Player.totalXpTo(2));
      const r = Ranks.updateRank(s);
      return { pass: startRank === 0 && r && Ranks.rankAt(r.to).name === 'Wood 2', detail: `Start: ${Ranks.rankAt(startRank).name} → level ${s.level} with ${fmtFull(s.wallet)}: ${r ? Ranks.rankAt(r.to).name : 'no change'}` };
    },
  },
  {
    group: 'Ranks', name: 'Rank achievements stay unlocked after losing chips (ranks never go down)',
    run: () => {
      const s = newState(0);
      const g = Ranks.RANKS.find(r => r.name === 'Gold 3');
      s.level = g.level; s.wallet = g.chips;
      Ranks.ensureRank(s);
      Ranks.updateRank(s);
      Ach.checkAll(s);
      const got = ['rank_first', 'tier_bronze', 'tier_silver', 'tier_gold'].every(id => s.achievements[id]);
      const notYet = !s.achievements.tier_platinum;
      s.wallet = 0n;
      Ranks.updateRank(s);
      Ach.checkAll(s);
      return { pass: got && notYet && s.achievements.tier_gold && Ranks.rankAt(s.rank).tier === 'Gold', detail: `Reached Gold 3: Moving Up, Bronze, Silver, Gold unlocked · lost every chip: still ${Ranks.rankAt(s.rank).name}, still unlocked · ${Ach.ACHIEVEMENTS.length} achievements in total` };
    },
  },
  {
    group: 'Ranks', name: 'Old saves get their rank quietly; badges at level 10, 25, 50 and every 100',
    run: () => {
      const s = newState(0);
      const d1 = Ranks.RANKS.find(r => r.name === 'Diamond 1');
      s.level = d1.level; s.wallet = d1.chips;
      delete s.rank; delete s.stats.bestRank;
      Ranks.ensureRank(s);
      const quiet = Ranks.updateRank(s) === null;
      const b = newState(0);
      b.level = 260;
      const badges = Player.levelBadges(b);
      return { pass: s.rank === d1.index && s.stats.bestRank === d1.index && quiet && badges.join() === '10,25,50,100,200', detail: `Old save at level ${d1.level} with ${fmtShort(s.wallet)}: ${Ranks.rankAt(s.rank).name}, no animation · level 260 badges: ${badges.join(', ')}` };
    },
  },

  {
    group: 'Ranks', name: 'Rank perks: a loss gives cashback, a win gets a bonus, both grow with the tier',
    run: () => {
      const s = newState(1000);
      Ranks.ensureRank(s); // Wood
      const wood = Player.rankPerks(s);
      Player.placeBet(s, 'slots', 100n);
      const lose = Player.settleRound(s, 'slots', 100n, 0n);
      Player.placeBet(s, 'slots', 100n);
      const win = Player.settleRound(s, 'slots', 100n, 300n);
      const top = newState(0);
      top.rank = Ranks.RANKS.length - 1;
      const rad = Player.rankPerks(top);
      const okLose = lose.cashback === BigInt(wood.cashback) && lose.net === -100n;
      const okWin = win.winBonus === (200n * BigInt(wood.winBonus)) / 100n;
      return { pass: okLose && okWin && rad.cashback > wood.cashback && rad.winBonus > wood.winBonus,
        detail: `Wood: lose $100 → $${lose.cashback} back (${wood.cashback}%); win $200 → +$${win.winBonus} (${wood.winBonus}%) · Radiant: ${rad.cashback}% back, +${rad.winBonus}%` };
    },
  },
  {
    group: 'Ranks', name: 'Rank rewards are paid the first time only; losing chips and earning them back pays nothing again',
    run: () => {
      const s = newState(0);
      Ranks.ensureRank(s);
      const g = Ranks.RANKS.find(r => r.name === 'Gold 1');
      s.level = g.level; s.wallet = g.chips;
      const first = Ranks.updateRank(s);
      const paid = first.reward;
      const expected = Array.from({ length: g.index }, (_, i) => Ranks.rankReward(i + 1)).reduce((a, b) => a + b, 0n);
      s.wallet = 0n; const lost = Ranks.updateRank(s); // no drop any more
      s.wallet = g.chips;
      const again = Ranks.updateRank(s) || { reward: 0n };
      return { pass: paid === expected && paid > 0n && lost === null && again.reward === 0n && s.stats.rankRewards === g.index,
        detail: `Wood 1 → Gold 1 pays ${fmtShort(paid)} (${g.index} rewards, a new tier pays ${CONFIG.RANK_REWARD.TIER_MULT}×) · chips lost and won back: ${fmtShort(again.reward)} more` };
    },
  },

  // ---------------- bank, broke, ALL IN
  {
    group: 'Bank', name: 'Deposit and withdraw move chips; not more than you have; not during a round',
    run: () => {
      const s = newState(1000);
      const e1 = Player.deposit(s, 400n);
      const e2 = Player.withdraw(s, 100n);
      const tooMuch = Player.deposit(s, 10000n);
      const midRound = Player.deposit(s, 1n, true);
      return { pass: !e1 && !e2 && !!tooMuch && !!midRound && s.wallet === 700n && s.bank === 300n, detail: `Wallet ${fmtFull(s.wallet)}, bank ${fmtFull(s.bank)}` };
    },
  },
  {
    group: 'Bank', name: 'Cash Out moves the whole wallet into the bank',
    run: () => {
      const s = newState(1234);
      const moved = Player.cashOut(s);
      return { pass: moved === 1234n && s.wallet === 0n && s.bank === 1234n, detail: `Moved ${fmtFull(moved)}` };
    },
  },
  {
    group: 'Bank', name: 'Going broke: offer a withdrawal if the bank has chips, otherwise the broke gift (once)',
    run: () => {
      const a = newState(0); a.bank = 500n;
      const b = newState(0);
      const offer = Player.brokeState(a);
      const gift = Player.giveBrokeGift(b);
      const again = Player.giveBrokeGift(b);
      return { pass: offer === 'withdraw' && gift === BigInt(CONFIG.BROKE_GIFT) && again === 0n && b.wallet === BigInt(CONFIG.BROKE_GIFT), detail: `Bank case: ${offer}. Empty case: +${fmtFull(gift)}` };
    },
  },
  {
    group: 'ALL IN', name: 'A winning ALL IN earns 3x XP and is counted in the stats',
    run: noPerks(noAllInExtras(() => {
      const a = newState(1000);
      Player.placeBet(a, 'slots', 1000n);
      const r1 = Player.settleRound(a, 'slots', 1000n, 2000n, { allIn: true });
      const b = newState(1000);
      Player.placeBet(b, 'slots', 1000n);
      const r2 = Player.settleRound(b, 'slots', 1000n, 2000n);
      return { pass: Math.abs(r1.xp - r2.xp * 3) < 1e-9 && a.stats.allInWins === 1 && a.stats.biggestAllInWin === 1000n, detail: `ALL IN XP ${r1.xp.toFixed(1)} vs normal ${r2.xp.toFixed(1)}` };
    })),
  },
  {
    group: 'ALL IN', name: 'ALL IN bonus and Shield: a win pays 25% more of its profit, a loss gives half back',
    run: noPerks(() => {
      const a = newState(1000);
      Player.placeBet(a, 'slots', 1000n);
      const w = Player.settleRound(a, 'slots', 1000n, 2000n, { allIn: true });
      const b = newState(1000);
      Player.placeBet(b, 'slots', 1000n);
      const l = Player.settleRound(b, 'slots', 1000n, 0n, { allIn: true });
      const c = newState(1000);
      Player.placeBet(c, 'slots', 1000n);
      Player.settleRound(c, 'slots', 1000n, 0n);
      const winPct = BigInt(CONFIG.ALL_IN.WIN_BONUS_PCT), refPct = BigInt(CONFIG.ALL_IN.LOSS_REFUND_PCT);
      const ok = a.wallet === 2000n + 1000n * winPct / 100n && b.wallet === 1000n * refPct / 100n && c.wallet === 0n && w.allInBonus > 0n && l.shield > 0n;
      return { pass: ok, detail: `ALL IN win: $1,000 -> ${fmtFull(a.wallet)} · ALL IN loss: ${fmtFull(b.wallet)} back · normal loss: ${fmtFull(c.wallet)}` };
    }),
  },
  {
    group: 'ALL IN', name: 'Lucky Draw: ALL IN makes money more often than not, but not every time (20,000 rounds per game)',
    run: () => {
      const rng = createRng(4242);
      const N = 20000, bet = 1000n;
      const rate = f => { let up = 0; for (let i = 0; i < N; i++) if (f() > bet) up++; return up / N; };
      const red = new Map([['red', bet]]);
      let shoe = BJ.newShoe(rng);
      const r = {
        Slots: rate(() => Slots.evaluate(Lucky.luckySlots(bet, rng), bet).payout),
        'Roulette (red)': rate(() => Roulette.payout(red, Lucky.luckyRoulette(red, rng))),
        Plinko: rate(() => Plinko.payout(bet, Lucky.luckyPlinko(bet, rng).slot)),
        'Crash (2x)': rate(() => (Lucky.luckyCrashPoint(rng) >= 200 ? bet * 2n : 0n)),
        Blackjack: rate(() => { if (BJ.needsShuffle(shoe)) shoe = BJ.newShoe(rng); Lucky.luckyShoe(shoe, bet, rng); return BJ.autoPlayRound(shoe, bet, rng).totalPayout; }),
      };
      return { pass: Object.values(r).every(x => x >= 0.5 && x <= 0.9), detail: Object.entries(r).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join(' · ') };
    },
  },
  {
    group: 'ALL IN', name: 'Lucky Draw can\u2019t be abused: covering every number never comes out ahead, and 24 mines + 1 pick still blows up',
    run: () => {
      const rng = createRng(77);
      const all = new Map();
      for (let n = 0; n <= 36; n++) all.set(`straight:${n}`, 100n);
      let ahead = 0;
      for (let i = 0; i < 2000; i++) if (Roulette.payout(all, Lucky.luckyRoulette(all, rng)) > 3700n) ahead++;
      let booms = 0;
      for (let i = 0; i < 2000; i++) {
        const round = Mines.startRound(1000n, 24, rng);
        round.shieldUpTo = Lucky.minesShield();
        if (Mines.reveal(round, rng.int(25)) === 'boom') booms++;
      }
      let safeSmall = 0;
      for (let i = 0; i < 2000; i++) {
        const round = Mines.startRound(1000n, 3, rng);
        round.shieldUpTo = Lucky.minesShield();
        if (Mines.reveal(round, rng.int(25)) === 'safe') safeSmall++;
      }
      return { pass: ahead === 0 && booms > 1800 && safeSmall === 2000, detail: `Every number covered, came out ahead: ${ahead}/2000 · 24 mines, first pick blew up: ${booms}/2000 · 3 mines, first pick safe: ${safeSmall}/2000` };
    },
  },

  // ---------------- World 2 (V4): Gems, Dice, Prize Wheel, Tower, Hi-Lo
  {
    group: 'Gems', name: 'Gems: start amount, earned per level up, the Bank exchange both ways, bets and payouts',
    run: noPerks(() => {
      const s = Gems.ensure(newState(100000));
      const start = s.gems;
      s.level = 11;
      const lvl = Gems.earnForLevels(s);
      const buyErr = Gems.buy(s, 100n);
      const afterBuy = [s.wallet, s.gems];
      const tooMuch = Gems.buy(s, 10n ** 9n);
      const sellErr = Gems.sell(s, 50n);
      const bet = Gems.placeBet(s, 'dice', 20n);
      const r = Gems.settleRound(s, 'dice', 20n, 50n);
      const rate = BigInt(CONFIG.GEMS.CHIPS_PER_GEM);
      const ok = start === BigInt(CONFIG.GEMS.START) && lvl === BigInt(10 * CONFIG.GEMS.PER_LEVEL) && !buyErr && afterBuy[0] === 100000n - 100n * rate
        && tooMuch && !sellErr && !bet && r.net === 30n && s.gemStats.games.dice.wins === 1 && r.xp > 0;
      return { pass: ok, detail: `Start ◆${start} · 10 level ups +◆${lvl} · ◆100 costs $${100n * rate} · won ◆30 on a ◆20 Dice bet, ${r.xp.toFixed(1)} XP` };
    }),
  },
  {
    group: 'Gems', name: 'Every World 2 game pays back 104% to 110% (exact math)',
    run: () => {
      const r = {
        'Dice under 50': Dice.exactReturn(50, 'under'), 'Dice under 2': Dice.exactReturn(2, 'under'), 'Dice over 90': Dice.exactReturn(90, 'over'),
        ...Object.fromEntries(Wheel.RISKS.map(k => [`Wheel ${k}`, Wheel.exactReturn(k)])),
        ...Object.fromEntries(Tower.LEVELS().map(k => [`Tower ${k} (3 floors)`, Tower.exactReturn(k, 3)])),
      };
      return { pass: Object.values(r).every(x => x >= 1.04 && x <= 1.1), detail: Object.entries(r).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join(' · ') };
    },
  },
  {
    group: 'Gems', name: 'Hi-Lo pays back about 106% whether you stop after 1, 3 or 5 right guesses (200,000 rounds each)',
    run: () => {
      const rng = createRng(909);
      const res = [1, 3, 5].map(k => {
        let back = 0n; const N = 200000;
        for (let i = 0; i < N; i++) {
          const r = Hilo.startRound(1000n, rng);
          for (let j = 0; j < k && r.phase === 'playing'; j++) Hilo.guess(r, r.card.r <= 7 ? 'hi' : 'lo', rng);
          back += r.phase === 'playing' ? Hilo.cashOutValue(r) : 0n;
        }
        return Number((back * 10000n) / (1000n * BigInt(N))) / 10000;
      });
      return { pass: res.every(x => x > 1.01 && x < 1.11), detail: res.map((x, i) => `stop after ${[1, 3, 5][i]}: ${(x * 100).toFixed(1)}%`).join(' · ') };
    },
  },
  {
    group: 'Gems', name: 'Tower: traps are placed first; a trap ends the round; the top floor pays the full multiplier',
    run: () => {
      const rng = createRng(31);
      const r = Tower.startRound(100n, 'hard', rng);
      let boom = null, floors = 0;
      for (let f = 0; f < CONFIG.TOWER.FLOORS; f++) {
        const safe = [0, 1].find(d => !r.traps[f].includes(d));
        if (Tower.pick(r, safe, rng) === 'safe') floors++;
      }
      const top = r.phase === 'top' && Tower.cashOutValue(r) === (100n * Tower.multiplierFraction('hard', 8)[0]) / Tower.multiplierFraction('hard', 8)[1];
      const r2 = Tower.startRound(100n, 'hard', rng);
      boom = Tower.pick(r2, r2.traps[0][0], rng);
      return { pass: floors === 8 && top && boom === 'boom' && r2.phase === 'boom', detail: `Climbed ${floors} safe floors (${Tower.multiplier('hard', 8).toFixed(0)}×) · picking the trap: ${boom}` };
    },
  },
  {
    group: 'Gems', name: 'ALL IN in World 2: Dice and the Wheel win most of the time; Tower and Hi-Lo are protected only up to 1.3×',
    run: () => {
      const rng = createRng(5150);
      const N = 20000;
      let d = 0, w = 0, t24 = 0, h = 0, hTried = 0;
      for (let i = 0; i < N; i++) {
        if (Dice.wins(Lucky.luckyDice(50, 'under', rng), 50, 'under')) d++;
        if (Wheel.multiplierAt('medium', Lucky.luckyWheel('medium', rng)) > 1) w++;
      }
      for (let i = 0; i < 2000; i++) {
        const r = Tower.startRound(100n, 'expert', rng); // 3.36x on the first floor: above the cap, not protected
        r.shieldUpTo = Lucky.towerShield();
        if (Tower.pick(r, rng.int(3), rng) === 'boom') t24++;
        const hr = Hilo.startRound(100n, rng);
        hr.shieldUpTo = Lucky.hiloShield();
        const g = hr.card.r <= 7 ? 'hi' : 'lo';
        if (Hilo.nextMultiplier(hr, g) > Lucky.hiloShield()) continue; // above the cap: not protected
        hTried++;
        if (Hilo.guess(hr, g, rng).right) h++;
      }
      return { pass: d / N > 0.65 && d / N < 0.9 && w / N > 0.65 && w / N < 0.95 && t24 > 1100 && hTried > 300 && h === hTried,
        detail: `Dice ${(100 * d / N).toFixed(1)}% · Wheel ${(100 * w / N).toFixed(1)}% · Tower expert first floor still traps ${t24}/2000 · Hi-Lo guesses paying 1.3× or less: right ${h}/${hTried}` };
    },
  },

  // ---------------- shop, chests, missions
  {
    group: 'Shop', name: 'Prices by rarity; buying takes wallet chips; can equip only owned items',
    run: () => {
      const s = newState(60000);
      const notOwned = Shop.equip(s, 'felt_blue');
      const e = Shop.buy(s, 'felt_purple'); // rare, $50,000
      const twice = Shop.buy(s, 'felt_purple');
      const poor = Shop.buy(s, 'felt_gold'); // epic, $1M
      const eq = Shop.equip(s, 'felt_purple');
      return { pass: !!notOwned && !e && !!twice && !!poor && !eq && s.wallet === 10000n && s.cosmetics.equipped.felt === 'felt_purple', detail: `Wallet after a Rare item: ${fmtFull(s.wallet)}` };
    },
  },
  {
    group: 'Shop', name: 'Mystery chest odds are about 60 / 28 / 10 / 2',
    run: () => {
      const rng = createRng(77);
      const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
      const n = 20000;
      for (let i = 0; i < n; i++) {
        const s = newState(0);
        s.cosmetics.chests = 1;
        counts[Shop.openChest(s, rng).rarity]++;
      }
      const p = k => counts[k] / n;
      const ok = Math.abs(p('common') - 0.6) < 0.015 && Math.abs(p('rare') - 0.28) < 0.015 && Math.abs(p('epic') - 0.1) < 0.01 && Math.abs(p('legendary') - 0.02) < 0.005;
      return { pass: ok, detail: Object.keys(counts).map(k => `${k} ${pct(p(k))}`).join(' · ') };
    },
  },
  {
    group: 'Missions', name: '3 missions a day, the same all day, new ones the next day; they give XP only',
    run: () => {
      const a = newState(1000);
      Missions.ensureToday(a, 'u1', '2026-12-18');
      const b = newState(1000);
      Missions.ensureToday(b, 'u1', '2026-12-18');
      const same = a.missions.list.map(m => m.id).join() === b.missions.list.map(m => m.id).join();
      const newDay = Missions.ensureToday(a, 'u1', '2026-12-19');
      const s = newState(1000);
      s.missions = { day: 'x', list: [{ id: 'play20', progress: 19, done: false, seen: [] }], allDone: false };
      const walletBefore = s.wallet;
      const done = Missions.record(s, { game: 'slots', bet: 1n, payout: 0n, net: -1n, ratio: 0, extra: {} });
      return { pass: same && newDay && a.missions.list.length === 3 && done.length === 1 && s.wallet - walletBefore === done[0].level.bonus, detail: `Today: ${b.missions.list.map(m => m.id).join(', ')}` };
    },
  },

  // ---------------- slots
  {
    group: 'Slots', name: 'Three jackpot symbols pay 210x, a pair on reels 1 and 2 pays its multiplier, other spins pay 0',
    run: () => {
      const j = Slots.evaluate([5, 5, 5], 10n);
      const p = Slots.evaluate([0, 0, 3], 10n);
      const n = Slots.evaluate([0, 3, 0], 10n);
      return { pass: j.payout === 2100n && j.kind === 'jackpot' && p.payout === 10n * BigInt(CONFIG.SLOTS.PAY_FIRST_2[0]) && n.payout === 0n, detail: `Jackpot ${fmtFull(j.payout)}, pair ${fmtFull(p.payout)}, no win ${fmtFull(n.payout)}` };
    },
  },
  ...paybackTests('slots', Slots.exactReturn(), 200),

  // ---------------- blackjack
  {
    group: 'Blackjack', name: 'A natural blackjack pays 2.5 to 1 ($100 bet returns $350)',
    run: noBonus(() => {
      const shoe = riggedShoe(['A', '9', 'K', '7']);
      const r = BJ.startRound(shoe, 100n);
      const s = BJ.settle(r);
      return { pass: r.phase === 'done' && s.totalPayout === 350n, detail: `Returned ${fmtFull(s.totalPayout)}` };
    }),
  },
  {
    group: 'Blackjack', name: 'Dealer stands on soft 17',
    run: noBonus(() => {
      // Player 10+8 = 18 stands. Dealer A + 6 = soft 17 and stands: player wins.
      const shoe = riggedShoe(['10', 'A', '8', '6', '2']);
      const r = BJ.startRound(shoe, 100n);
      BJ.stand(r);
      BJ.dealerPlay(r, shoe);
      const s = BJ.settle(r);
      return { pass: s.dealerTotal === 17 && s.totalPayout === 200n, detail: `Dealer stood on ${s.dealerTotal}` };
    }),
  },
  {
    group: 'Blackjack', name: 'Dealer blackjack ends the round right away (player loses the bet)',
    run: () => {
      const shoe = riggedShoe(['10', 'A', '9', 'K']);
      const r = BJ.startRound(shoe, 100n);
      const s = BJ.settle(r);
      return { pass: r.phase === 'done' && s.totalPayout === 0n, detail: `Phase: ${r.phase}, returned ${fmtFull(s.totalPayout)}` };
    },
  },
  {
    group: 'Blackjack', name: 'Doubling doubles the bet and deals exactly one card',
    run: noBonus(() => {
      const shoe = riggedShoe(['6', '9', '5', '7', 'K', '10']);
      const r = BJ.startRound(shoe, 100n);
      BJ.double(r, shoe);
      const h = r.hands[0];
      BJ.dealerPlay(r, shoe);
      const s = BJ.settle(r);
      return { pass: h.bet === 200n && h.cards.length === 3 && s.totalPayout === 400n, detail: `Hand ${BJ.handValue(h.cards).total}, bet ${fmtFull(h.bet)}, returned ${fmtFull(s.totalPayout)}` };
    }),
  },
  {
    group: 'Blackjack', name: 'Splitting makes two hands with their own bets. Split aces get one card each.',
    run: () => {
      const shoe = riggedShoe(['A', '9', 'A', '7', 'K', '5', '10']);
      const r = BJ.startRound(shoe, 50n);
      const can = BJ.canSplit(r, 1000n);
      BJ.split(r, shoe);
      const ok = can && r.hands.length === 2 && r.hands.every(h => h.bet === 50n && h.cards.length === 2 && h.done) && r.phase === 'dealer';
      BJ.dealerPlay(r, shoe);
      const s = BJ.settle(r);
      return { pass: ok && s.totalBet === 100n, detail: `Hands: ${s.hands.map(h => `${h.total} (${h.outcome})`).join(', ')}. A split 21 pays 1:1, not 6:5.` };
    },
  },
  {
    group: 'Blackjack', name: 'Going bust loses without the dealer drawing',
    run: () => {
      const shoe = riggedShoe(['10', '9', '6', '7', 'K']);
      const r = BJ.startRound(shoe, 100n);
      BJ.hit(r, shoe);
      const s = BJ.settle(r);
      return { pass: r.phase === 'done' && s.totalPayout === 0n && r.dealer.length === 2, detail: `Player ${BJ.handValue(r.hands[0].cards).total}, phase ${r.phase}` };
    },
  },
  ...paybackTests('blackjack', null, 300),

  // ---------------- plinko
  {
    group: 'Plinko', name: 'The landing slot is decided before the drop and matches the path',
    run: () => {
      const rng = createRng(5);
      let ok = true;
      for (let i = 0; i < 1000; i++) {
        const d = Plinko.drop(rng);
        if (d.path.length !== CONFIG.PLINKO.ROWS || d.slot !== d.path.reduce((a, b) => a + b, 0)) ok = false;
      }
      return { pass: ok && CONFIG.PLINKO.MULTIPLIERS.length === CONFIG.PLINKO.ROWS + 1, detail: `${CONFIG.PLINKO.ROWS} rows, ${CONFIG.PLINKO.MULTIPLIERS.length} slots` };
    },
  },
  ...paybackTests('plinko', Plinko.exactReturn(), 400),

  // ---------------- mines
  {
    group: 'Mines', name: 'Cash-out pays once only, and nothing after a mine',
    run: () => {
      const rng = createRng(8);
      const round = Mines.startRound(100n, 3, rng);
      const safe = [...Array(25).keys()].find(t => !round.minePositions.has(t));
      Mines.reveal(round, safe);
      const first = Mines.cashOut(round);
      const second = Mines.cashOut(round);
      const r2 = Mines.startRound(100n, 3, rng);
      const mine = [...r2.minePositions][0];
      Mines.reveal(r2, mine);
      const afterBoom = Mines.cashOut(r2);
      return { pass: first > 0n && second === null && afterBoom === null && Mines.reveal(r2, 0) === null, detail: `First cash-out ${fmtFull(first)}, second ${second}, after a mine ${afterBoom}` };
    },
  },
  {
    group: 'Mines', name: 'Exact check: every number of mines and picks pays back 100% to 118%',
    run: () => {
      let worst = 1;
      let best = 0;
      for (let m = 1; m <= 24; m++) {
        for (let k = 1; k <= 25 - m; k++) {
          // chance of surviving k picks x multiplier
          let pNum = 1n, pDen = 1n;
          for (let i = 0; i < k; i++) { pNum *= BigInt(25 - m - i); pDen *= BigInt(25 - i); }
          const [mn, md] = Mines.multiplierFraction(m, k);
          const rtp = Number((pNum * mn * 1000000n) / (pDen * md)) / 1000000;
          worst = Math.min(worst, rtp);
          best = Math.max(best, rtp);
        }
      }
      return { pass: inRange(worst, 1.0, 1.18) && inRange(best, 1.0, 1.18), detail: `Every combination pays back between ${pct(worst)} and ${pct(best)}` };
    },
  },
  {
    group: 'Mines', name: 'More mines = bigger rewards: 24 mines and 1 gem pays about 24x; 22 mines and all 3 gems pays over 2,000x',
    run: () => {
      const one = Mines.multiplier(24, 1);
      const three = Mines.multiplier(22, 3);
      const riskier = Mines.edgeFor(24) < Mines.edgeFor(1);
      return { pass: riskier && one > 24 && three > 2000, detail: `24 mines, 1 gem: ${one.toFixed(2)}x · 22 mines, 3 gems: ${three.toFixed(0)}x · house edge ${pct(Mines.edgeFor(1))} (1 mine) to ${pct(Mines.edgeFor(24))} (24 mines)` };
    },
  },
  ...paybackTests('mines', minesMix(), 500, '1 to 10 mines, 1 to 5 picks'),

  // ---------------- crash
  {
    group: 'Crash', name: 'Cashing out after the crash point is refused. At or below 1.00x is refused.',
    run: () => {
      const round = { bet: 100n, point: 250, phase: 'flying' };
      const late = Crash.cashOut({ ...round }, 251);
      const low = Crash.cashOut({ ...round }, 100);
      const ok = Crash.cashOut({ ...round }, 250);
      return { pass: late === null && low === null && ok === 250n, detail: `At 2.51x: ${late}, at 1.00x: ${low}, at 2.50x: ${fmtFull(ok)}` };
    },
  },
  {
    group: 'Crash', name: 'The real chance of reaching 1.00x, 2x and 10x matches the math',
    run: () => {
      const rng = createRng(11);
      const n = 200000;
      const hits = { 101: 0, 200: 0, 1000: 0 };
      for (let i = 0; i < n; i++) {
        const p = Crash.crashPoint(rng);
        for (const k of Object.keys(hits)) if (p >= Number(k)) hits[k]++;
      }
      const rows = Object.keys(hits).map(k => [k, hits[k] / n, Crash.survival(Number(k) / 100)]);
      const ok = rows.every(([, got, want]) => Math.abs(got - want) < 0.005);
      return { pass: ok, detail: rows.map(([k, got, want]) => `${(k / 100).toFixed(2)}x: ${pct(got)} (math ${pct(want)})`).join(' · ') };
    },
  },
  {
    group: 'Crash', name: 'Exact payback: no target wins every time (2% instant crashes); 1.5x and up pay back 110–114%',
    run: () => {
      const targets = [101, 150, 200, 500, 1000, 10000];
      const r = targets.map(t => Crash.exactReturn(t));
      const noFreeMoney = Crash.survival(1.01) < 1;
      const ok = noFreeMoney && r.slice(1).every(x => inRange(x, 1.0, 1.2)) && r.every((x, i) => i === 0 || x >= r[i - 1] - 1e-9);
      return { pass: ok, detail: targets.map((t, i) => `${(t / 100).toFixed(2)}x: ${pct(r[i])}`).join(' · ') };
    },
  },
  ...paybackTests('crash', crashMix(), 600, 'cash out anywhere from 1.01x to 10x'),
];
