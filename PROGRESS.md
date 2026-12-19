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

- **STEP 0: Accounts and safety**
  - Firebase project **lucky-chips-31c6e** on the free Spark plan. Logins: Email/Password. Database: Firestore (default database, production mode).
  - First screen: Create Account / Log In. Username 3–12 letters and numbers, not case sensitive, bad words blocked, no duplicates. Password: at least 8 characters, typed twice, strength meter, show/hide button.
  - After creating an account: "There is no way to recover your password. Write it down somewhere safe." with a checkbox that must be ticked.
  - Behind the scenes each account is `username@luckychips.invalid`. The `.invalid` ending can never receive email (safer than a real-looking domain, which someone could buy). No email function is ever called.
  - Saves: this device right away, online (Firestore `saves/{uid}`) at most every 30 seconds and when the page is hidden. On login the newer of the two wins. A save only gets a new time when something actually changed, so an old device can't overwrite newer progress.
  - New accounts get a public leaderboard entry (`leaderboard/{uid}`: username, level, total chips) so the STEP 9 "no impossible jumps" rule has a starting point.
  - Settings page (lobby link for now): Log Out, Delete my account (asks for the password again; removes the account, save and leaderboard entry).
  - `firestore.rules` published. `PRIVACY.md` and `ADMIN.md` written. `.gitignore` covers secret files; the git history was checked (nothing secret in it). Firebase SDK 13.5.1 saved in `lib/firebase/`.
  - You ran the Rules Playground: reading another player's save, editing another player's score and deleting an entry were all **Denied**.
  - The API key is locked to: kreyninmichael-source.github.io, lucky-chips-31c6e.firebaseapp.com, localhost:8765 and 127.0.0.1:8765. Checked: another website gets "Permission denied", your addresses work.
  - Tested against the real project with throwaway accounts (all deleted afterwards): account creation, login with different capitals, wrong password, duplicate username, the password warning, saving online, two devices (newest wins), staying logged in, log out, delete account (wrong and right password), and 9 security checks (another player can't read, change or delete your data, can't use your name, the 30-second limit, nothing else writable).

- **STEP 3: New look, navigation and sound**
  - `theme.css` holds every color, font, size and timing as variables. Lilita One + Nunito fonts, Lucide icons (`js/icons.js`, SVGs in `assets/icons/lucide/`), no emoji icons in menus.
  - Top bar (name, wallet rolling 0.6–2.5 s, "Bank $X", level ring), 5 tabs (bottom on phones, top on laptops), Play tab with Continue button and SVG game tiles (NEW/HOT tags), Me tab (Stats, Achievements, Shop, Settings). Bank, Ranks and Shop pages are placeholders until STEPS 4 and 6.
  - Shared bet panel in all 6 games (`js/betpanel.js`): chips with the spec colors, Clear, Undo, Rebet, Double, 10/25/50%, number pad, main button + ALL IN (basic: bets the whole wallet; STEP 4 adds the heartbeat, drumroll and 3x XP). Roulette chips go on the last tapped table spot; the table clears after each spin and Rebet puts the bets back.
  - Chunky buttons with press and tap-bounce animation; tap sound and screen swoosh everywhere.
  - Win celebrations per the spec (small glow + float, BIG WIN, MEGA WIN, JACKPOT / ALL IN WIN, PUSH, skip after 1 s); losses fade quietly with no text. One popup at a time (queue).
  - Sound manager (`js/sound.js`) + every spec sound generated with ZzFX (`js/sounds.js`), file override from `assets/sounds/`, music from `assets/music/` with 1 s crossfades and ducking. Settings: music/effects sliders, mute, Sound test page.
  - Browser check passed (laptop + phone): tabs, every game, bet panel buttons, number pad, roulette spots, ALL IN, celebrations, no console errors.

- **STEP 4: Wallet, bank, chips, ALL IN and shop** (plus a polish pass you asked for)
  - Bank tab: wallet and bank cards, Deposit / Withdraw with 10%, 25%, 50%, All and a typed amount; coins fly between the cards with bank_deposit / bank_withdraw. Locked during a round.
  - Cash Out in every game: whole wallet into the bank, cashout sound, coins fly to the top bar, back to Play. Off during a round or with an empty wallet.
  - Going broke: empty wallet + chips in the bank -> "Out of chips! Withdraw from your bank?" (shown after a losing round or when opening a game, not right after a Cash Out). Both empty -> automatic $100 gift with a popup.
  - Daily bonus and free refills removed. The only free chips: the $100 broke gift and level-up bonuses.
  - ALL IN: music cuts out, heartbeat, drumroll for the final moment (last reel, ball drop, dealer's turn, last Plinko rows); win = ALL IN WIN celebration + 3x XP; loss = glass shatter, music fades back. Stats: ALL IN wins, losses, biggest ALL IN win (+ achievements). The full cinematic comes in STEP 7.
  - Shop (Me tab): 29 cosmetics in 5 groups (felts, card backs, chip designs, avatar frames, win effects), prices by rarity from config.js, "Bought!" glow, Equip; equipped items show in every game.
  - Mystery chest every 10 levels (odds 60/28/10/2 in config.js): shakes, glows, bursts, item flies out on a light beam. Duplicates impossible; if you own everything you get XP.
  - 3 daily missions (one easy, one medium, one hard) on the Play tab, XP only, new at midnight.
  - 35 achievements (6 secret ones show "???"). Rank-tier achievements get added in STEP 6.
  - Polish: glowing background with a dot pattern, deeper panels, avatar in the top bar, wallet pill, greeting on the Play tab, one-line tile text, disabled buttons no longer drop out of line.
  - Tested: logic tests for bank, broke gift, ALL IN XP, shop, chest odds, missions; browser check on laptop and phone, no console errors.

- **Tuning (your request after STEP 2)**: Plinko, Mines and Crash are riskier with bigger rewards for risk; Slots pays a bit more. All are still inside 95–98% (see Decisions).

- **STEP 5: XP and levels**
  - XP formula from the prompt (already used since STEP 1): 10% from the bet size, 90% from the profit, log sized; pushes give no winning XP; missions, chests and achievements give XP. XP_RATE and the formula numbers are in config.js.
  - New level curve (config.js LEVELS): XP for the next level = 137 + 0.245 x L + 0.00009 x L². Estimated for a regular player (~1 hour a day, ~3,000 XP an hour at first): level 10 in ~30 min, 50 on day one (~2 h), 100 in ~4–5 h (5 days), 1,000 in ~55 h (2 months), 10,000 in ~4,000 h (years). STEP 12 measures this with the real game logic.
  - Max level 10,000: the ring stays full and shows MAX.
  - Level-up bonus: 1% of wallet + bank, at least $1, never more than 20x the average bet of the last 50 rounds (from STEP 1).
  - Level-up animation: the level circle bursts with gold sparkles; LEVEL UP, the new number and "+$bonus" pop up for 1.5 s with the levelup sound. Several level ups at once show one animation with the final level and the total bonus.
  - Every 100 levels: a level badge (shown on the Me tab) and a cosmetic item, Rare or better (notice + it's in your Shop). Tap the level circle to see your XP.
  - Tests: level curve always rising, milestone times, several levels at once, max level, the every-100 reward.

- **Leveling (your requests after STEP 5, latest version):**
  - **Every $1 bet = 1 XP**, win or lose. Roulette counts only the money really at risk (so red + black can't farm XP).
  - **Each level costs 5% more than the last.** Level 1→2 = 10 XP. Total bet to reach level 7 ≈ $68, 100 ≈ $25K, 200 ≈ $3.2M, 300 ≈ $430M, 500 ≈ $7.4T, 700 ≈ $130 quadrillion. Max level 1 billion.
  - Level-up bonus chips every level (1% of total, capped at 20x the average bet). A mystery chest every 25 levels (a short note + a dot on the Me tab, opened in the Shop). A badge + free Rare-or-better item every 100 levels.
  - **Feel-good feedback ("make it dopamine inducing but slightly hard"):** achievement, mission and chest rewards are now a % of a level at your current level (a hard mission is always about 4–5 levels), so they never stop feeling big. "+N XP" pops from the level ring after every round, with "3 in a row" and a flame on win streaks. The ring glows when you're 85% of the way to the next level. The big LEVEL UP animation plays at most every 20 seconds; in between, the ring bursts with a chime and "+N levels · +$bonus" floats up. All of these numbers are in config.js.
  - Fewer, shorter notifications: notes last ~2 seconds, several achievements at once show as one note, chests don't pop up.
  - Odds stay fair: no fake near-misses or other tricks.
- **Ranks (for STEP 6, your request):** make ranks much harder, with the top ranks in the **quadrillions** of chips (instead of the prompt's $10 trillion for Radiant 10), with rank level requirements that fit the 5%-per-level curve.

## Decisions
- Steps run in this order: 1, 2, 0, 3, 4 … 12, Finish (accounts come after the bug fixes so they save the final BigInt format).
- Blackjack (now): pays 2:1, dealer stands on soft 17, double any two cards, double after split, split up to 4 hands, split aces get one card. About 101.6% with perfect play. (Before: 6:5 and hits soft 17, about 97.8%.)
- Plinko: 16 rows, slots 1000/120/25/9/4/1.6/0.4/0.2/0.2 from the edge to the middle (97.7%). (Mines, Crash and Slots numbers below were raised again after STEP 4.) About 4 in 5 drops lose a little; the 1,000x edge is about 1 in 32,768.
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
- **Odds now favor the player (your decision, replaces the prompt's 95–98% rule):** every game except Roulette pays back about 102% over time, so players slowly gain chips by playing. Slots 102.1% (three cherries 6x, three lemons 9x, three bells 27x, jackpot 210x), Blackjack about 101.6% (pays 2:1, dealer stands on soft 17, double any two cards, double after split), Plinko 102.0%, Mines 101.5–102.5% (negative house edge, riskier boards pay more), Crash 101–103% for cash-outs at 1.5x and up, with 4% instant crashes so no target wins every time. **Roulette keeps real casino odds (97.3%)**, because a favorable roulette would let anyone cover every number for guaranteed free chips. STEP 12 keeps these odds and balances levels, ranks and bonuses around them.
- **More realistic look and sound (your request):** felt tables with a woven texture, wooden rail and gold inlay; card-stock cards; poker chips with a bevel, center inlay and lighting; a chrome slot frame with glass reflection; shiny metal Plinko pegs; 3D Mines tiles. Remade sounds: clay chip clacks, paper card deals and riffle shuffle, a rolling roulette ball, mechanical reel stops, metal coins, a cash-register cha-ching. Real audio files can still replace any sound (assets/sounds/).
- Earlier, before the 102% change: Slots now pays back 98.0% (three bells 26x), Mines 97–98% (house edge 3% with 1 mine down to 2% with 24), Crash 97–98% (3% instant crashes). Plinko 97.7%, Roulette 97.3% and Blackjack about 97.8% are unchanged. Every game is now at or near the 98% top of your 95–98% rule.
- The "Continue" button on the Play tab was removed (your request).
- Shop items are paid from the wallet only (like ALL IN). Chips in the bank must be withdrawn first.
- The "Out of chips" popup waits until you open a game or lose a round, instead of appearing right after a deliberate Cash Out.
- Payout tests: "10,000 rounds" is shown for information (it swings a few percent by luck). Pass/fail uses the exact math and a 1,000,000-round run.
- Minimum bet is $1 in every game.

## Open questions for you
- **Economy (STEP 12):** with the new curve, levels come every ~15–30 rounds, and each can pay up to 20x the average bet (1% of total chips). Together with the 102% odds, chips grow fast: the WARN test shows +$4.9M after 10,000 spins of $400 from $1M. STEP 12's simulator will measure this for real players and tune only config numbers (rank chip goals, the XP curve, XP_RATE and the 20x cap).

## Next
- **STEP 6: Ranks** (60 ranks from Wood to Radiant, top ranks in the quadrillions, badges, the Ranks tab, rank up and derank animations, rank-tier achievements).

## Things to know
- Never click "Upgrade", "Blaze" or "Get $300" in Firebase. Everything runs on the free plan.
- The game now needs a login. On http://localhost:8765 the testing helpers (`LC.debug`) still work, and they change that account's real online save.

## How to test locally
Open Terminal and run: `cd ~/Desktop/test/lucky-chips && python3 -m http.server 8765`, then open http://localhost:8765 (game) and http://localhost:8765/tests.html (tests). Opening index.html directly no longer works, because the game now uses JavaScript modules.
