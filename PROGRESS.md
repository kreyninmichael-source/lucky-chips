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

## Decisions
- Steps run in this order: 1, 2, 0, 3, 4 … 12, Finish (accounts come after the bug fixes so they save the final BigInt format).
- Blackjack rules for a 95–98% payback: pays 6:5, dealer hits soft 17, double on 10 or 11 only, no double after split, split up to 4 hands, split aces get one card. Measured: about 97.8% with perfect play (2,000,000 hands).
- Plinko: 12 rows, multipliers 33/11/4/2/1.1/0.5/0.4 (97.4%). Mines: 5x5, 1–24 mines, 3% house edge (97%). Crash: 3% house edge (97% for any cash-out target), max 10,000x. Plinko, Mines and Crash have logic and tests now. Their screens come in STEP 2.
- Old slot themes (unlocked by level) are kept for now.
- Payout tests: "10,000 rounds" is shown for information (it swings a few percent by luck). Pass/fail uses the exact math and a 1,000,000-round run.
- Minimum bet is $1 in every game.

## Open questions for you
- **Economy (STEP 5 and 12):** each level-up can pay up to 20x the average bet, but while levels are cheap a level costs much less than that in losses. So a player with lots of chips gains money just by playing a lot (see the WARN test). STEP 5 and STEP 12 must fix it with the level curve, XP rate or the 20x cap.
- **Old saves (STEP 0):** the old version never had a checksum, so "fails its checksum" would apply to every old save. Start everyone fresh at $1,000, or import old saves that look reasonable?

## Next
- **STEP 2**: fix the remaining bugs:
  - Refreshing mid-round refunds the bet. Save the decided result instead, and finish the round on reload.
  - Lock the `LC.debug` console cheats so they don't work on the live site.
  - Add the Blackjack Split button and show multiple hands.
  - Build simple 2D screens for Plinko, Mines and Crash.
  - Add the service worker and app manifest (they don't exist yet).
  - Stop double taps from placing a bet twice.
  - Fix the AudioContext console warning.
  - Do the phone and laptop checks.

## How to test locally
Open Terminal and run: `cd ~/Desktop/test/lucky-chips && python3 -m http.server 8765`, then open http://localhost:8765 (game) and http://localhost:8765/tests.html (tests). Opening index.html directly no longer works, because the game now uses JavaScript modules.
