# Lucky Chips "big_update": progress

Work happens on the `big_update` git branch. At the start of every session, read the update prompt and this file first, then continue from "Next".

## Done
- **Setup**: created the `big_update` branch. Downloaded and saved locally: Three.js 0.187.0 (`lib/three/`), ZzFX 1.4.0 (`lib/zzfx/`), Lilita One and Nunito 600/800 (`assets/fonts/`, with their licenses). Empty `assets/sounds/` and `assets/music/` folders are ready for your files.
- **STEP 1: Roulette exploit and game logic**
  - `config.js` holds every game number. `js/logic/rng.js` is the one shared random helper.
  - Game logic modules with no screen code, using BigInt for every chip amount: `js/logic/` chips, player (wallet, bets, XP, levels, level-up bonus), achievements, roulette, slots, blackjack, plinko, mines, crash.
  - Roulette now has every bet type (split, street, corner, line, dozen, column, high/low, plus the old ones) with the right payouts. The screen offers dozens, columns and high/low. Split, street, corner and line are in the logic and tests; you tap them on the table from STEP 8.
  - The exploit's real cause was XP: every bet gave XP and level-ups paid chips. XP now uses the STEP 5 formula (10% bet, 90% profit, log sized), so a push gives no winning XP. Level-ups use the STEP 5 bonus (1% of total chips, capped at 20x the average bet). Achievements give XP, not chips.
  - The existing Slots, Blackjack and Roulette screens use the logic modules. Saves are in a new format (`luckyChips.save.v2`). Old saves are converted, and the old save is kept so STEP 0 can move it into accounts.
  - `tests.html` (open it from the local server) plus `node js/tests/run-node.mjs` in a terminal.

- **STEP 2: All other bugs**
  - **Rounds are saved before the result is shown.** Every game decides its result first and saves it together with the bet. Refreshing or closing the page mid-round finishes that round on the next load with the same result (a small note tells you what happened). No more refunds, so a refresh can't undo a loss or repeat a win.
  - **Leaving a game mid-round** finishes it on its own. Slots, Roulette and Plinko just play out. For Blackjack, Mines and Crash, the Back button first asks "Leave this round?" (the only popup besides Delete account). Blackjack: your hands stand and the dealer plays. Mines: you cash out what you found, or get your bet back if you haven't opened a tile. Crash: you cash out right away. The browser's own back button does the same without asking.
  - **Blackjack Split**: a SPLIT button (or the P key) for pairs, up to 4 hands, shown side by side with the active hand highlighted.
  - **Plinko, Mines and Crash** have simple 2D screens and lobby tiles, using the logic from STEP 1.
  - **No double taps**: each game allows one round at a time, so fast repeated taps take only one bet. Mines and Crash can only cash out once.
  - **Testing helpers** (`LC.debug`) only exist on http://localhost, never on the live site.
  - **Offline and install**: `sw.js` service worker (network first, falls back to saved copies offline), `manifest.webmanifest` and app icons in `assets/icons/`.
  - Fixed: the sound warning in the browser console, a white band under long pages, and stats now list all six games.
  - Checked in a real browser on laptop (1280px) and phone (390px) sizes: every game, refresh mid-round in all six, leaving mid-round, split, double taps, offline. No console errors.

- **Tuning (your request after STEP 2)**: Plinko, Mines and Crash are riskier with bigger rewards for risk; Slots pays a bit more. All are still inside 95–98% (see Decisions).

## Decisions
- Steps run in this order: 1, 2, 0, 3, 4 … 12, Finish (accounts come after the bug fixes so they save the final BigInt format).
- Blackjack rules for a 95–98% payback: pays 6:5, dealer hits soft 17, double on 10 or 11 only, no double after split, split up to 4 hands, split aces get one card. Measured: about 97.8% with perfect play (2,000,000 hands).
- Plinko: 16 rows, slots 1000/120/25/9/4/1.6/0.4/0.2/0.2 from the edge to the middle (97.7%). About 4 in 5 drops lose a little; the 1,000x edge is about 1 in 32,768.
- Mines: 5x5, 1–24 mines. House edge 4% with 1 mine, shrinking to 2% with 24 mines (risk is rewarded). 24 mines + the 1 gem = 24.5x (the most a 1-in-25 chance can pay without the game losing money). 22 mines + all 3 gems = about 2,250x.
- You asked for 1,000x on 24 mines with 1 gem. Not done: a 1-in-25 chance paying 1,000x would give players about $40 back for every $1 bet, so everyone would just do that. The big multipliers come from finding several gems among many mines instead.
- Crash: 4% of rockets crash at 1.00x. Cashing out at 1.5x or lower pays back 96%, rising to 98% at 10x and above (waiting is rewarded). Max 10,000x.
- You then asked for "slightly easier to make money": Plinko, Mines and Crash each pay back about 1% more than the first tuning (above). Slots stays at 97.7%. Roulette and Blackjack keep their table rules.
- Slots: three of symbol 1 now pay 5x (was 4x). Pays back 97.7% (was 96%).
- Old saves (STEP 0): **start everyone fresh at $1,000** (your choice A). Old browser saves are not moved into accounts.
- Crash: closing or refreshing the page mid-flight counts as not cashing out (the bet is lost). Leaving with the in-game Back button cashes out at that moment.
- Mines: leaving or refreshing before opening any tile returns the bet. After at least one gem, it cashes out.
- A blackjack payout that isn't a whole number (6:5 on $3 = $3.60) rounds down to whole chips.
- Players can still change their own save in the browser's developer tools; no browser game can fully stop that. The leaderboard security rule in STEP 9 blocks impossible jumps.
- When a new file is added, add it to the PRECACHE list in `sw.js` so it works offline.
- Old slot themes (unlocked by level) are kept for now.
- Payout tests: "10,000 rounds" is shown for information (it swings a few percent by luck). Pass/fail uses the exact math and a 1,000,000-round run.
- Minimum bet is $1 in every game.

## Open questions for you
- **Economy (STEP 5 and 12):** each level-up can pay up to 20x the average bet, but while levels are cheap a level costs much less than that in losses. So a player with lots of chips gains money just by playing a lot (see the WARN test). STEP 5 and STEP 12 must fix it with the level curve, XP rate or the 20x cap.

## Next
- **STEP 0: Accounts and safety** (Firebase). I'll walk you through creating the free Firebase project step by step.

## How to test locally
Open Terminal and run: `cd ~/Desktop/test/lucky-chips && python3 -m http.server 8765`, then open http://localhost:8765 (game) and http://localhost:8765/tests.html (tests). Opening index.html directly no longer works, because the game now uses JavaScript modules.
