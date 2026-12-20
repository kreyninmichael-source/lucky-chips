/* Lucky Chips: every number that controls the game lives here.
   Change a value, save, and refresh the page. Chip amounts are whole dollars
   (1 chip = $1, fake money only). Multipliers are "times the bet". */

export const CONFIG = {
  // ------------------------------------------------------------ wallet
  START_WALLET: 1000, // chips a brand new player starts with
  MIN_BET: 1, // smallest bet allowed in any game

  // ------------------------------------------------------------ XP
  // Round XP = RATE x (BET_SHARE x size(amount bet) + WIN_SHARE x size(profit))
  // size(x) = log10(x + 1) x SIZE_SCALE. Roulette counts only the money really at risk.
  XP: {
    RATE: 1,
    BET_SHARE: 0.1,
    WIN_SHARE: 0.9,
    SIZE_SCALE: 10,
  },

  // ------------------------------------------------------------ levels
  // XP needed to go from level L to L+1 = BASE + LINEAR x L + SQUARE x L x L (rounded).
  // Tuned for a regular player (about 1 hour a day): level 10 in ~30 minutes, level 50 on day one,
  // level 100 in ~5 days, level 1,000 in ~2 months, level 10,000 takes years.
  LEVELS: {
    MAX: 10000,
    BASE: 137,
    LINEAR: 0.245,
    SQUARE: 0.00009,
  },

  // Every LEVEL_REWARD_EVERY levels: a cosmetic item (at least this rarity) and a level badge.
  LEVEL_REWARD_EVERY: 100,
  // Extra level badges (badge only, no item) on the way to level 100.
  LEVEL_BADGES_EARLY: [10, 25, 50],
  LEVEL_REWARD_MIN_RARITY: 'rare',

  // Each level up pays PERCENT_OF_TOTAL % of (wallet + bank), at least MIN,
  // but never more than AVG_BET_CAP x the average bet of the last AVG_BET_ROUNDS rounds.
  LEVEL_BONUS: {
    PERCENT_OF_TOTAL: 0.5, // a little more each level (was 0.3); 1% made chips run away
    MIN: 1,
    AVG_BET_CAP: 20,
    AVG_BET_ROUNDS: 50,
  },

  // ------------------------------------------------------------ ranks (STEP 6)
  // 60 ranks. A rank needs BOTH the level AND total chips (wallet + bank, right now).
  // Lose chips below the requirement and you drop a rank (levels never go down).
  // Each rank needs about 1.66x the chips of the one before (your choice: the top ranks need quadrillions).
  // Chips are written with _ between groups of 3 digits so they are easy to read: '1_000_000' = $1,000,000.
  RANKS: [
    // Balanced with balance.html (with rank perks and rank rewards). A normal player, 1 hour a day:
    // first rank up in about 3 minutes, a rank up every 20-30 minutes on day 1, Gold in about a week,
    // Diamond in about a month; only the luckiest reach Emerald in the first month; Radiant 10 takes a year or more.
    { tier: 'Wood', levels: [1, 2, 10, 22, 32], chips: ['0', '0', '0', '0', '0'] },
    { tier: 'Bronze', levels: [34, 44, 54, 65, 75], chips: ['510', '640', '760', '900', '1_200'] },
    { tier: 'Silver', levels: [85, 92, 99, 105, 112], chips: ['1_500', '1_900', '2_200', '2_600', '3_000'] },
    { tier: 'Gold', levels: [119, 144, 170, 200, 230], chips: ['3_400', '5_100', '7_600', '11_000', '15_300'] },
    { tier: 'Platinum', levels: [264, 306, 348, 400, 459], chips: ['21_200', '34_000', '51_000', '76_500', '119_000'] },
    { tier: 'Diamond', levels: [527, 578, 629, 680, 731], chips: ['210_000', '340_000', '550_000', '850_000', '1_350_000'] },
    { tier: 'Onyx', levels: [1100, 1180, 1260, 1340, 1420], chips: ['3_000_000', '6_000_000', '12_000_000', '25_000_000', '50_000_000'] },
    { tier: 'Emerald', levels: [1900, 2050, 2200, 2350, 2500], chips: ['100_000_000', '250_000_000', '600_000_000', '1_500_000_000', '4_000_000_000'] },
    { tier: 'Ascendant', levels: [2650, 2900, 3150, 3450, 3800], chips: ['10_000_000_000', '30_000_000_000', '80_000_000_000', '200_000_000_000', '500_000_000_000'] },
    { tier: 'Immortal', levels: [4200, 4700, 5200, 5700, 6200], chips: ['1_200_000_000_000', '3_000_000_000_000', '7_000_000_000_000', '15_000_000_000_000', '30_000_000_000_000'] },
    { tier: 'Radiant', levels: [6700, 7000, 7300, 7700, 8100, 8500, 8900, 9300, 9650, 10000], chips: ['60_000_000_000_000', '120_000_000_000_000', '250_000_000_000_000', '450_000_000_000_000', '700_000_000_000_000', '1_000_000_000_000_000', '1_500_000_000_000_000', '2_200_000_000_000_000', '3_300_000_000_000_000', '5_000_000_000_000_000'] },
  ],

  // Rank perks (your request: players should always progress, unlike a real casino).
  // One value per tier, Wood first, Radiant last. Higher tiers keep more and win more.
  RANK_PERKS: {
    CASHBACK: [5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 11], // % of every lost bet you get back right away
    WIN_BONUS: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6], // % added to every win's profit
  },
  // Chips paid the FIRST time you reach each rank (dropping and climbing back pays nothing).
  // Reward = the bigger of BASE x GROWTH^rank and PCT_OF_CHIPS% of that rank's chip requirement; a new tier pays TIER_MULT x.
  GAME_MEDALS: [100, 1000, 10000], // rounds in one game for a bronze, silver and gold medal
  RANK_REWARD: { BASE: 50, GROWTH: 1.2, PCT_OF_CHIPS: 10, TIER_MULT: 3 },

  // XP each achievement gives (achievements never give chips).
  ACHIEVEMENT_XP: {
    safety_net: 150, cushioned: 1500, boosted: 400, first_reward: 100, reward_collector: 800,
    high_roller: 600, whale: 2500,
    slots_master: 1200, roulette_master: 1200, blackjack_master: 1200, plinko_master: 1200, mines_master: 1200, crash_master: 1200,
    medal_collector: 3000,
    first_win: 25, streak_5: 100, streak_10: 300, explorer: 60, big_winner: 60, mega_winner: 200,
    first_allin_win: 150, fearless: 400, heartbreak: 30, first_jackpot: 250, spin_doctor: 80,
    natural: 40, double_trouble: 50, split_decision: 60, lucky_number: 80, zero_hero: 150,
    pachinko_pro: 80, edge_lord: 500, gem_hunter: 120, minesweeper: 400, to_the_moon: 250, paper_hands: 30,
    high_roller: 100, whale: 300, ten_grand: 100, millionaire: 400, safe_keeper: 40, fashionista: 60,
    collector: 300, busy_day: 150, treasure: 80, rising_star: 100, regular: 200, veteran: 500, comeback: 20,
    // STEP 6: ranks
    rank_first: 50, bounce_back: 100, tier_bronze: 150, tier_silver: 250, tier_gold: 400, tier_platinum: 600,
    tier_diamond: 900, tier_onyx: 1300, tier_emerald: 1800, tier_ascendant: 2500, tier_immortal: 3500, tier_radiant: 5000,
    // STEP 6: more levels, chips and play
    level_100: 800, level_500: 2000, level_1000: 3500, level_5000: 8000, level_max: 15000,
    marathon: 300, tycoon: 800, billionaire: 800, trillionaire: 1500, quadrillionaire: 3000,
    unstoppable: 600, dedicated: 500, treasure_hunter: 300, mega_machine: 400,
  },

  // ALL IN: XP for a winning ALL IN round is multiplied by this.
  ALL_IN_WIN_XP_MULT: 3,

  // V4: ALL IN is lucky. V4.3 tuned it down so it stays a real risk (it makes money about 55-80% of the time).
  // When you bet your whole wallet:
  // - Lucky Draw: the game draws up to *_TRIES results and keeps the first one you win (the animation
  //   plays that real result). Crash takes the best of CRASH_DRAWS rockets. Mines can't blow up until
  //   your cash-out would be above MINES_SHIELD_UP_TO x (a cap, so 24 mines + 1 pick is never risk-free).
  // - A win pays WIN_BONUS_PCT % more of its profit. A loss still gives back LOSS_REFUND_PCT % (the ALL IN Shield).
  ALL_IN: {
    SLOTS_TRIES: 4,
    ROULETTE_TRIES: 2,
    PLINKO_TRIES: 4,
    BLACKJACK_TRIES: 2,
    CRASH_DRAWS: 2,
    MINES_SHIELD_UP_TO: 1.3,
    WIN_BONUS_PCT: 25,
    LOSS_REFUND_PCT: 25,
    // World 2 games
    DICE_TRIES: 2,
    WHEEL_TRIES: 2,
    TOWER_SHIELD_UP_TO: 1.3, // like Mines: no trap while the cash-out stays at or under this
    HILO_SHIELD_UP_TO: 1.3, // a wrong guess is forgiven while the cash-out stays at or under this
  },

  // ===================================================================== V4: Gems and World 2
  // Gems are the second currency. World 2 (the Space Station) is played with Gems.
  GEMS: {
    START: 50, // every player starts with this many
    PER_LEVEL: 3, // earned for every level up
    MISSION: 25, // earned for every daily mission finished
    BIG_WIN: 10, // a World 1 win of BIG_WIN_AT x or more
    MEGA_WIN: 40, // a World 1 win of MEGA_WIN_AT x or more
    CHIPS_PER_GEM: 100, // the Bank exchange: 1 Gem = $100, both ways
  },
  // Dice: roll 0.00 to 99.99. Bet it lands under (or over) a number you pick; the less likely, the more it pays.
  DICE: { RETURN: 1.06, MIN_TARGET: 2, MAX_TARGET: 98, DEFAULT_TARGET: 50 },
  // Prize Wheel: 20 segments. Pays back about 105% to 108% at every risk.
  WHEEL: {
    RISKS: {
      low: [1.5, 1.2, 0, 1.2, 1.2, 1.5, 1.2, 1.2, 0, 1.2, 1.5, 1.2, 1.2, 0, 1.2, 1.5, 1.2, 1.2, 1.2, 1.2],
      medium: [0, 1.5, 0, 2, 0, 1.5, 3, 0, 1.5, 0, 2, 0, 0, 0, 3.5, 0, 1.5, 2, 0, 3],
      high: [0, 0, 0, 0, 0, 0, 0, 0, 0, 21, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    DEFAULT_RISK: 'medium',
  },
  // Tower: climb 8 floors by picking a safe door on each one. Cash out any time.
  // After N floors you get RETURN x the fair odds of surviving N floors (106%).
  TOWER: {
    FLOORS: 8,
    RETURN: 1.06,
    LEVELS: { easy: { doors: 4, traps: 1 }, medium: { doors: 3, traps: 1 }, hard: { doors: 2, traps: 1 }, expert: { doors: 3, traps: 2 } },
    DEFAULT_LEVEL: 'medium',
  },
  // Hi-Lo: guess if the next card is higher-or-same or lower-or-same (Ace low, King high, cards drawn from
  // an endless deck). Each right guess multiplies the win by the fair odds; the cash-out is RETURN x that.
  HILO: { RETURN: 1.06 },

  // Going broke: if the wallet AND the bank are both $0, the player gets this many chips.
  BROKE_GIFT: 500,

  // ------------------------------------------------------------ shop (cosmetics only)
  // Prices by rarity. Every shop item uses the price of its rarity.
  SHOP_PRICES: {
    common: 5000,
    rare: 50000,
    epic: 1000000,
    legendary: 100000000,
  },

  // ------------------------------------------------------------ mystery chests
  CHEST_EVERY_LEVELS: 10, // a mystery chest every 10 levels
  // Chance (percent) of each rarity when a chest opens.
  CHEST_ODDS: { common: 60, rare: 28, epic: 10, legendary: 2 },
  // If every item is already owned, a chest gives this much XP instead.
  CHEST_DUPLICATE_XP: 300,

  // ------------------------------------------------------------ daily missions (XP only)
  MISSIONS_PER_DAY: 3,
  MISSION_XP: { easy: 120, medium: 250, hard: 500 },

  // ------------------------------------------------------------ 3D and cinematic rounds (STEP 7)
  // Every ALL IN is cinematic. Other rounds are cinematic about 1 in 8 times, decided by a separate
  // random roll BEFORE the result (so it never gives away a win). Players can turn the random ones off.
  CINEMATIC: {
    CHANCE: 0.125,
    SLOWMO: 0.3, // slow motion speed for the final moment (0.3 = 30% speed)
    EXTREME_SLOWMO: 0.1, // the very last moment (roulette's last bounce)
    SKIP_AFTER_SECONDS: 1, // tap to skip after this long
  },

  // Win celebration sizes, by how many times the bet came back.
  BIG_WIN_AT: 5, // 5x to 24x = Big win
  MEGA_WIN_AT: 25, // 25x and up = Mega win

  // ------------------------------------------------------------ roulette
  // European wheel, 37 pockets. Payouts are "to 1" on top of the returned bet.
  ROULETTE: {
    // When the ball lands on 0, bets on the outside of the table (red/black, odd/even, low/high,
    // dozens, columns) come back instead of being lost: those bets then break even on average,
    // and the rank win bonus puts them in the player's favor. Number bets keep real wheel odds,
    // so covering every number can never make free money.
    ZERO_RETURNS_OUTSIDE: true,
    // A spin you come out ahead on pays this much more of its profit (red: about 107%, one number: about 109%).
    // It counts only the whole spin's profit, so betting both sides or covering every number never gets it.
    WIN_BONUS_PCT: 15,
    PAYOUTS: {
      straight: 35,
      split: 17,
      street: 11,
      corner: 8,
      line: 5,
      dozen: 2,
      column: 2,
      red: 1, black: 1, odd: 1, even: 1, low: 1, high: 1,
    },
  },

  // ------------------------------------------------------------ slots
  // Symbol 0 is the most common, symbol 5 is the jackpot.
  // Payouts include the bet (a 4x win on $10 returns $40).
  SLOTS: {
    WEIGHTS: [26, 22, 17, 14, 11, 10],
    PAY_3_OF_A_KIND: [6, 9, 15, 27, 50, 210],
    PAY_FIRST_2: [3, 3, 4, 4, 5, 7], // with this, slots pay back about 116.9% (V4.3: a little less than 120.6%)
    JACKPOT_SYMBOL: 5,
    BET_STEPS: [1, 5, 10, 25, 50, 100, 250, 500, 1000],
  },

  // ------------------------------------------------------------ blackjack
  BLACKJACK: {
    DECKS: 6,
    RESHUFFLE_WHEN_LEFT: 0.25, // new shoe when 25% of the cards are left
    BLACKJACK_PAYS: [5, 2], // a natural blackjack pays 2.5 to 1
    DEALER_HITS_SOFT_17: false, // the dealer stands on all 17s
    DOUBLE_AFTER_SPLIT: true,
    DOUBLE_ONLY_ON: [], // [] = double on any first two cards. e.g. [10, 11] = only on those totals.
    // These rules pay back about 108% with perfect play (odds in the player's favor).
    WIN_BONUS_PCT: 8, // a round you come out ahead on pays 8% more of its profit
    MAX_HANDS: 4, // split up to 3 times
    RESPLIT_ACES: false,
  },

  // ------------------------------------------------------------ plinko
  // One multiplier per landing slot, left to right (rows + 1 slots).
  // 16 rows: the edge slots (1,000x) are hit about once in 32,768 drops. Pays back about 109.2%.
  PLINKO: {
    ROWS: 16,
    MULTIPLIERS: [1000, 120, 25, 9, 4.2, 1.7, 0.5, 0.4, 0.3, 0.4, 0.5, 1.7, 4.2, 9, 25, 120, 1000], // about 111.5%
  },

  // ------------------------------------------------------------ mines
  // Payout after N safe tiles = (1 - house edge) x the fair odds of surviving N picks.
  // The "house edge" is negative here, so the odds favor the player: from -10% with 1 mine
  // to -12% with 24 mines (pays back 110% up to 112%; riskier boards pay more).
  MINES: {
    TILES: 25,
    MIN_MINES: 1,
    MAX_MINES: 24,
    DEFAULT_MINES: 3,
    HOUSE_EDGE_FEWEST_MINES: -0.1,
    HOUSE_EDGE_MOST_MINES: -0.12,
  },

  // ------------------------------------------------------------ crash
  // The rocket crashes at a random multiplier, picked before launch.
  // INSTANT_CRASH of rockets crash at 1.00x, so no cash-out target ever wins every time.
  // Cashing out at X pays back RETURN at X: 110% up to 1.5x, rising to 114% at 10x and above
  // (odds in the player's favor; waiting longer is rewarded). Very small targets pay a little less,
  // because 2% of rockets crash at 1.00x (so no target wins every time).
  CRASH: {
    INSTANT_CRASH: 0.02,
    RETURN_LOW: 1.10,
    LOW_UNTIL: 1.5,
    RETURN_HIGH: 1.14,
    HIGH_FROM: 10,
    MAX_MULTIPLIER: 10000,
    GROWTH_PER_SECOND: 0.12, // multiplier = e^(GROWTH x seconds): 2x after about 5.8 seconds
  },
};

export default CONFIG;
