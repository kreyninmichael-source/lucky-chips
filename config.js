/* Lucky Chips: every number that controls the game lives here.
   Change a value, save, and refresh the page. Chip amounts are whole dollars
   (1 chip = $1, fake money only). Multipliers are "times the bet". */

export const CONFIG = {
  // ------------------------------------------------------------ wallet
  START_WALLET: 1000, // chips a brand new player starts with
  MIN_BET: 1, // smallest bet allowed in any game

  // ------------------------------------------------------------ XP
  // Every $1 bet is 1 XP, win or lose (your rule). Roulette counts only the money really at risk,
  // so covering both red and black can't farm XP.
  XP: {
    PER_DOLLAR: 1,
  },

  // ------------------------------------------------------------ levels
  // XP for the next level = BASE x GROWTH^(level - 1): level 1 -> 2 costs 10 XP ($10 bet),
  // and every level costs 5% more than the one before (your rule).
  // Total bet to reach: level 7 ~$68, 100 ~$25K, 200 ~$3.2M, 300 ~$430M, 500 ~$7.4T, 700 ~$130 quadrillion.
  LEVELS: {
    MAX: 1000000000,
    BASE: 10,
    GROWTH: 1.05,
  },

  // Every LEVEL_REWARD_EVERY levels: a level badge and a free cosmetic item (at least this rarity).
  LEVEL_REWARD_EVERY: 100,
  LEVEL_REWARD_MIN_RARITY: 'rare',

  // Every EVERY levels, a level-up bonus pays PERCENT_OF_TOTAL % of (wallet + bank), at least MIN,
  // but never more than AVG_BET_CAP x the average bet of the last AVG_BET_ROUNDS rounds.
  LEVEL_BONUS: {
    EVERY: 1,
    PERCENT_OF_TOTAL: 1,
    MIN: 1,
    AVG_BET_CAP: 20,
    AVG_BET_ROUNDS: 50,
  },

  // XP each achievement gives (achievements never give chips).
  // Achievement, mission and chest rewards are in PERCENT OF A LEVEL at the player's current level:
  // 100 = enough XP for one whole level, 500 = about 5 levels. So rewards feel just as big at level 300 as at level 3.
  ACHIEVEMENT_XP: {
    first_win: 25, streak_5: 100, streak_10: 300, explorer: 60, big_winner: 60, mega_winner: 200,
    first_allin_win: 150, fearless: 400, heartbreak: 30, first_jackpot: 250, spin_doctor: 80,
    natural: 40, double_trouble: 50, split_decision: 60, lucky_number: 80, zero_hero: 150,
    pachinko_pro: 80, edge_lord: 500, gem_hunter: 120, minesweeper: 400, to_the_moon: 250, paper_hands: 30,
    high_roller: 100, whale: 300, ten_grand: 100, millionaire: 400, safe_keeper: 40, fashionista: 60,
    collector: 300, busy_day: 150, treasure: 80, rising_star: 100, regular: 200, veteran: 500, comeback: 20,
  },

  // ALL IN: XP for a winning ALL IN round is multiplied by this.
  ALL_IN_WIN_XP_MULT: 3,

  // Going broke: if the wallet AND the bank are both $0, the player gets this many chips.
  BROKE_GIFT: 100,

  // ------------------------------------------------------------ shop (cosmetics only)
  // Prices by rarity. Every shop item uses the price of its rarity.
  SHOP_PRICES: {
    common: 5000,
    rare: 50000,
    epic: 1000000,
    legendary: 100000000,
  },

  // ------------------------------------------------------------ mystery chests
  CHEST_EVERY_LEVELS: 25, // a mystery chest every 25 levels
  // Chance (percent) of each rarity when a chest opens.
  CHEST_ODDS: { common: 60, rare: 28, epic: 10, legendary: 2 },
  // If every item is already owned, a chest gives XP instead (percent of a level, see ACHIEVEMENT_XP).
  CHEST_DUPLICATE_XP: 300,

  // ------------------------------------------------------------ daily missions (XP only)
  MISSIONS_PER_DAY: 3,
  MISSION_XP: { easy: 120, medium: 250, hard: 500 }, // percent of a level, see ACHIEVEMENT_XP

  // ------------------------------------------------------------ feel-good feedback
  BIG_LEVEL_UP_GAP_SECONDS: 20, // the big LEVEL UP animation plays at most this often; small bursts in between
  ALMOST_LEVEL_AT: 0.85, // the level ring glows when the next level is this close (85% of the way)
  SHOW_STREAK_FROM: 3, // "3 in a row" shows from this many wins in a row

  // Win celebration sizes, by how many times the bet came back.
  BIG_WIN_AT: 5, // 5x to 24x = Big win
  MEGA_WIN_AT: 25, // 25x and up = Mega win

  // ------------------------------------------------------------ roulette
  // European wheel, 37 pockets. Payouts are "to 1" on top of the returned bet.
  ROULETTE: {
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
    PAY_3_OF_A_KIND: [6, 9, 15, 27, 50, 210], // pays back about 102.1% (odds slightly in the player's favor)
    PAY_FIRST_2: [2, 2, 3, 3, 4, 6],
    JACKPOT_SYMBOL: 5,
    BET_STEPS: [1, 5, 10, 25, 50, 100, 250, 500, 1000],
  },

  // ------------------------------------------------------------ blackjack
  BLACKJACK: {
    DECKS: 6,
    RESHUFFLE_WHEN_LEFT: 0.25, // new shoe when 25% of the cards are left
    BLACKJACK_PAYS: [2, 1], // a natural blackjack pays 2 to 1
    DEALER_HITS_SOFT_17: false, // the dealer stands on all 17s
    DOUBLE_AFTER_SPLIT: true,
    DOUBLE_ONLY_ON: [], // [] = double on any first two cards. e.g. [10, 11] = only on those totals.
    // These rules pay back about 101.6% with perfect play (measured over 1,500,000 hands).
    MAX_HANDS: 4, // split up to 3 times
    RESPLIT_ACES: false,
  },

  // ------------------------------------------------------------ plinko
  // One multiplier per landing slot, left to right (rows + 1 slots).
  // 16 rows: the edge slots (1,000x) are hit about once in 32,768 drops. Pays back about 102%.
  PLINKO: {
    ROWS: 16,
    MULTIPLIERS: [1000, 120, 25, 9, 4.1, 1.7, 0.5, 0.2, 0.2, 0.2, 0.5, 1.7, 4.1, 9, 25, 120, 1000],
  },

  // ------------------------------------------------------------ mines
  // Payout after N safe tiles = (1 - house edge) x the fair odds of surviving N picks.
  // The "house edge" is negative here, so the odds favor the player: from -1.5% with 1 mine
  // to -2.5% with 24 mines (pays back 101.5% up to 102.5%; riskier boards pay more).
  MINES: {
    TILES: 25,
    MIN_MINES: 1,
    MAX_MINES: 24,
    DEFAULT_MINES: 3,
    HOUSE_EDGE_FEWEST_MINES: -0.015,
    HOUSE_EDGE_MOST_MINES: -0.025,
  },

  // ------------------------------------------------------------ crash
  // The rocket crashes at a random multiplier, picked before launch.
  // INSTANT_CRASH of rockets crash at 1.00x, so no cash-out target ever wins every time.
  // Cashing out at X pays back RETURN at X: 101% up to 1.5x, rising to 103% at 10x and above
  // (odds slightly in the player's favor; waiting longer is rewarded).
  CRASH: {
    INSTANT_CRASH: 0.04,
    RETURN_LOW: 1.01,
    LOW_UNTIL: 1.5,
    RETURN_HIGH: 1.03,
    HIGH_FROM: 10,
    MAX_MULTIPLIER: 10000,
    GROWTH_PER_SECOND: 0.12, // multiplier = e^(GROWTH x seconds): 2x after about 5.8 seconds
  },
};

export default CONFIG;
