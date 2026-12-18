/* Lucky Chips: every number that controls the game lives here.
   Change a value, save, and refresh the page. Chip amounts are whole dollars
   (1 chip = $1, fake money only). Multipliers are "times the bet". */

export const CONFIG = {
  // ------------------------------------------------------------ wallet
  START_WALLET: 1000, // chips a brand new player starts with
  MIN_BET: 1, // smallest bet allowed in any game

  // ------------------------------------------------------------ XP
  // Round XP = RATE x (BET_SHARE x size(amount bet) + WIN_SHARE x size(profit))
  // size(x) = log10(x + 1) x SIZE_SCALE
  XP: {
    RATE: 1,
    BET_SHARE: 0.1,
    WIN_SHARE: 0.9,
    SIZE_SCALE: 10,
  },

  // ------------------------------------------------------------ levels
  // XP needed to go from level L to L+1 = BASE + PER_LEVEL x (L - 1).
  // (Temporary curve. STEP 5 replaces it with the long 10,000 level curve.)
  LEVELS: {
    MAX: 10000,
    BASE: 100,
    PER_LEVEL: 60,
  },

  // Each level up pays PERCENT_OF_TOTAL % of (wallet + bank), at least MIN,
  // but never more than AVG_BET_CAP x the average bet of the last AVG_BET_ROUNDS rounds.
  LEVEL_BONUS: {
    PERCENT_OF_TOTAL: 1,
    MIN: 1,
    AVG_BET_CAP: 20,
    AVG_BET_ROUNDS: 50,
  },

  // XP each achievement gives (achievements never give chips).
  ACHIEVEMENT_XP: {
    first_win: 25, first_jackpot: 150, hot_streak: 100, high_roller: 100, whale: 200,
    natural: 30, double_trouble: 40, lucky_number: 60, big_winner: 60, spin_doctor: 60,
    explorer: 50, rising_star: 100, regular: 200, ten_grand: 100, loyal: 100, comeback: 20,
  },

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
    PAY_3_OF_A_KIND: [5, 8, 15, 25, 50, 200], // pays back about 97.7%
    PAY_FIRST_2: [2, 2, 3, 3, 4, 6],
    JACKPOT_SYMBOL: 5,
    BET_STEPS: [1, 5, 10, 25, 50, 100, 250, 500, 1000],
  },

  // ------------------------------------------------------------ blackjack
  BLACKJACK: {
    DECKS: 6,
    RESHUFFLE_WHEN_LEFT: 0.25, // new shoe when 25% of the cards are left
    BLACKJACK_PAYS: [6, 5], // a natural blackjack pays 6 to 5
    DEALER_HITS_SOFT_17: true,
    DOUBLE_AFTER_SPLIT: false,
    DOUBLE_ONLY_ON: [10, 11], // double only on a first-two-card total of 10 or 11. Empty [] = any two cards.
    // These rules pay back about 97.8% with perfect play (measured over 2,000,000 hands).
    MAX_HANDS: 4, // split up to 3 times
    RESPLIT_ACES: false,
  },

  // ------------------------------------------------------------ plinko
  // One multiplier per landing slot, left to right (rows + 1 slots).
  // 16 rows: the edge slots (1,000x) are hit about once in 32,768 drops. Pays back about 96.3%.
  PLINKO: {
    ROWS: 16,
    MULTIPLIERS: [1000, 120, 25, 9, 4, 1.5, 0.4, 0.2, 0.2, 0.2, 0.4, 1.5, 4, 9, 25, 120, 1000],
  },

  // ------------------------------------------------------------ mines
  // Payout after N safe tiles = (1 - house edge) x the fair odds of surviving N picks.
  // Riskier games keep more for the player: the house edge goes from 5% with 1 mine
  // down to 2.5% with 24 mines (pays back 95% up to 97.5%).
  MINES: {
    TILES: 25,
    MIN_MINES: 1,
    MAX_MINES: 24,
    DEFAULT_MINES: 3,
    HOUSE_EDGE_FEWEST_MINES: 0.05,
    HOUSE_EDGE_MOST_MINES: 0.025,
  },

  // ------------------------------------------------------------ crash
  // The rocket crashes at a random multiplier. Chance it reaches X = (1 - house edge at X) / X.
  // Cashing out early is safer but pays back less: the house edge is 5% up to 1.5x and
  // shrinks to 2.5% at 10x and above (pays back 95% up to 97.5%). 5% of rockets crash at 1.00x.
  CRASH: {
    HOUSE_EDGE_LOW: 0.05,
    LOW_EDGE_UNTIL: 1.5,
    HOUSE_EDGE_HIGH: 0.025,
    HIGH_EDGE_FROM: 10,
    MAX_MULTIPLIER: 10000,
    GROWTH_PER_SECOND: 0.12, // multiplier = e^(GROWTH x seconds): 2x after about 5.8 seconds
  },
};

export default CONFIG;
