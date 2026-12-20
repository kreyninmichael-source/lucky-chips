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

- **Leveling after STEP 5:** you tried much faster leveling ($1 = 1 XP, level 1 billion and so on), then asked to undo all of it and keep levels "fair and normal". **Levels are back to the STEP 5 design above** (much harder than the fast versions). Kept from that time because they aren't about level speed: Roulette XP counts only the money really at risk (red + black can't farm XP), the level-up animation never blocks taps, short notes (~2 s), several achievements at once show as one note, and mystery chests show a short note + a dot on the Me tab instead of a pop-up.

- **STEP 6: Ranks**
  - 60 ranks (Wood 1–5 up to Radiant 1–10) in config.js RANKS, each with a level AND a total chips requirement (wallet + bank). Level requirements are the prompt's. **Chips (your request): about 1.66x per rank, so the top ranks need quadrillions:** Wood 2 $1,000 · Bronze 1 $7,500 · Silver 1 $93K · Gold 1 $1.2M · Platinum 1 $14M · Diamond 1 $180M · Onyx 1 $2.2B · Emerald 1 $28B · Ascendant 1 $350B · Immortal 1 $4.3T · Radiant 1 $54T · Radiant 10 $5 quadrillion (level 10,000). STEP 12 may tune them.
  - Rank logic in js/logic/ranks.js (no screen code). Ranks update live after every change; dropping below the chips requirement deranks; moving chips between the wallet and the bank never changes the rank.
  - Badges (js/rankart.js): SVG shields that get fancier each tier (rim, wings, bigger wings, gem, diamond, spikes, glow, halo, flames, Radiant star shield with rotating rays). Stars show the division; Radiant shows its number.
  - The badge is next to your name everywhere: top bar (on phones it sits on the avatar), Me tab, leaderboard rows, stats.
  - Ranks tab: your rank big at the top, two progress bars for the next rank (level and total chips), how much you must keep to stay, then every rank with its badge and requirements (yours highlighted, a check on passed ranks, "dropped" on ones you lost).
  - Animations: division up = the top bar badge pops, a star flies onto it, a tier-color ring bursts, "+1 RANK" floats up (1.5 s, doesn't stop the game). New tier = full screen: the old badge cracks and shatters, the new one rises with light rays, the tier name slams in, tier-color confetti and that tier's sound (3.5 s). Radiant 1 = white flash, star shield with gold rays, gold particles and coins, "RADIANT" letter by letter (6 s). Radiant 2–10 use the tier animation in gold. Several ranks at once = one animation with "+N RANKS". Derank = the badge shrinks, a gray note for 3 s and the derank sound.
  - **More badges and achievements (your request):** rank badges for each tier reached (11, kept even if you drop), and extra level badges at 10, 25 and 50 (the every-100 badges and items stay). 61 achievements now (was 35): Moving Up, one per tier from Bronze to Radiant (they show the tier badge), Bounce Back (secret), levels 100/500/1,000/5,000/10,000, Billionaire, Trillionaire, Quadrillionaire, Tycoon, Marathon, Mega Machine, Unstoppable (secret), Dedicated, Treasure Hunter. Rank achievements use your best rank ever.
  - Stats page: rank now, best rank, rank ups, rank drops.
  - Testing helper (localhost only): `LC.debug.rank('Gold 1')` jumps to a rank.
  - Tests: 60 ranks rising, both requirements needed, derank / bank moves / bounce back, multi-rank jumps and tier flags, first rank up for new players, rank achievements kept after a drop, old saves get their rank quietly, the new level badges.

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
- **Economy (STEP 12):** each level up can pay up to 20x the average bet (1% of total chips). Together with the 102% odds, chips grow fast: the WARN test shows +$4.9M after 10,000 spins of $400 from $1M. STEP 12's simulator will measure this for real players and tune only config numbers (rank chip goals, the XP curve, XP_RATE and the 20x cap).

- **Sleek pass over STEPS 0–6 (your request: "significantly more satisfying, nicer and sleeker")**
  - New `polish.css` (loaded after style.css) and new theme.css variables for easing curves, glass panels, shadows, haptic strengths and the laptop side-panel width.
  - **Every game fits one screen.** Phones: the game area takes the space left between the top bar and the bet panel, and the reels, mines grid, Plinko board, Crash graph, blackjack cards and roulette wheel shrink to fit. Small phones (iPhone SE size) get smaller chips and buttons. Laptops: the bet panel sits in a column beside the game, so SPIN/DROP/DEAL are always visible (Roulette keeps its wide table with the panel underneath). Checked at 1280×860, 390×844 and 375×667.
  - Fixed: the Roulette wheel was blank on phones when the page was opened straight on the Roulette screen (it now redraws whenever its box changes size). Plinko and Crash redraw the same way.
  - Look: glass panels with thin edges, a slowly drifting background light, a glossier top bar and tab bar (a gold pill marks the current tab), shiny buttons with a light sweep across the main button, gold gradient bet amount and celebration titles, tiles that lift with a shine on hover.
  - Feel: everything you press shrinks a little right away, chips pop when added, screens come into focus with a short blur, cards and tiles come in one after another, a win gives the game a small punch and a sweep of light, mines tiles flip over, progress bars shine. Phones that support it vibrate slightly on taps and more on wins (`js/feel.js`; only while sound effects are on). All movement stops with the system's "reduce motion" setting.
  - Second round: new login screen (big gold logo that flips, floating chips behind the card), the Crash number warms from white to gold to red and grows as it climbs (and shakes when it crashes), Mines gems burst into sparkles and a mine shakes the screen.
  - Moved the Slots paytable into the game area. No game rules, odds or numbers changed.
  - Tests: all logic tests pass; the 24-step browser check, the ranks check and a play-through of all six games on three screen sizes pass with no console errors.

- **STEP 7: 3D (Claude's skeleton part; ChatGPT writes the real scenes)**
  - `js/three3d/engine.js`: loads Three.js only when a 3D game opens; one shared renderer; quality Low (2D), Medium (pixel ratio 1, no shadows), High (antialias, shadows, sharper); Auto picks Low without WebGL2, Medium on phones/small or low-memory devices, High otherwise. Frame loop with slow motion, tweens, waits and the `api` from HANDOFF-3D.md. A scene that fails or hangs never blocks a round (15–25 s guard), and if WebGL stops the games switch back to 2D.
  - `js/three3d/cine.js`: every ALL IN is cinematic; other rounds 1 in 8 (config.js CINEMATIC.CHANCE), rolled on its own before the result. Black bars, cinematic_start sound, the page around the game blurs and darkens, dramatic lighting, slow motion (slowmo sound), tap the game to skip after 1 s. Crash: tapping only skips the camera ride; Cash Out stays sharp and works.
  - Settings: Graphics (Auto / Low / Medium / High, shows what Auto picked) and Cinematic moments On/Off (Off = only ALL IN). Saved with the account.
  - All six games call their scene and keep the 2D version for Low. Sounds that would give a result away (Mines gem/boom) wait for the 3D flip.
  - Placeholder scenes (plain shapes, correct timings) for all six games, so everything can be tested now; ChatGPT replaces them.
  - Tests: logic tests pass; every game in 3D (normal + cinematic round) on laptop and phone sizes with no console errors; the 24-step check passes on Low.

- **STEP 8: Roulette (and real 3D looks for every game)**
  - You asked Claude to do the 3D looks too (not only the skeleton). HANDOFF-3D.md still works if you want ChatGPT to redo any scene.
  - 3D wheel: wooden bowl, sloped ball track with gold diamond deflectors, polished gold rim and turret, silver pocket walls, red/black/green pockets in the real European order, glossy white ball, soft studio reflections, shadows on High. Normal spin 4 s (the wheel slows, the ball bounces 4 times and drops in; the winning pocket glows). Cinematic 8 s: camera above, swoops to ball level, slow-motion bounces, extreme slow motion on the last, holds, pulls back.
  - Table: tap the lines between numbers for split, corner, street and line bets (102 spots, laptop and phone layouts). Hovering or pressing any bet spot lights the numbers it covers in gold. Chips land with chip_place.
  - History: last 20 numbers in their colors, plus Hot (3 most common) and Cold (3 least common) of the last 50 spins, saved with your account.
  - After a spin: the winning number flashes gold 3 times, losing chips slide off the table, coins fly from winning spots to your wallet with chip_collect. Rebet and Double were already there.
  - Other games in 3D: Slots is a lacquered cabinet with gold trim, chasing bulbs, white reel drums, glass and a glowing payline (bulbs race while spinning and flash on a win). Plinko has a framed backboard, silver pegs that flash gold when hit, glowing slot boxes. Mines has glossy tiles, a spinning emerald or a bomb on open tiles. Crash flies over a glowing planet with a lit engine, fins and parallax stars. Blackjack has a felt table with a rail and a card shoe.
  - Tests: logic tests pass; all six games in 3D (normal + cinematic) with no console errors and 60 fps on a laptop; the ball lands in the right pocket; the 24-step check passes on Low.

- **STEP 9: Shared leaderboard**
  - Leaderboard tab with 4 boards: Total Chips, Level, Rank (rank first, then total chips) and Biggest Win. Top 50, gold/silver/bronze crowns for the top 3, your own row with a gold border, and "Your place" always at the bottom (counted on the server when you're not in the top 50).
  - Each row: place, rank badge, username, total chips (or biggest win on that board), level.
  - Tap any row: that player's stats card (username, rank, level, wallet, bank, total chips, biggest win, total won, total lost, win rate, total bets, ALL IN wins and losses, favorite game, games played, achievements).
  - Your entry updates at most once every 30 seconds, and after a rank up as soon as the 30 seconds allow. New accounts show on all four boards right away.
  - No Firebase changes were needed: the rules published in STEP 0 already allow these fields. No new database index is needed either.
  - **The leaderboard rules in simple words:**
    1. Only logged-in players can see the leaderboard.
    2. You can only change your own entry, and only under your own username.
    3. You can update it at most once every 30 seconds.
    4. Only clearly impossible jumps are blocked: your total chips can't grow by more than 10,000 times your old total plus $10,000 in one update. Example: from $1,000 you can jump up to $10,010,000 in one update, so a real lucky streak is never blocked.
    5. A brand new entry can't start above $10,010,000.
    6. The check uses a rounded copy of your total (the exact amount is saved as text, because the rules can't do math on text numbers).
    7. Nobody can delete or change anyone else's entry. Your entry is removed only when you delete your own account.
  - Tests: all four boards, your place, the stats card, the 30-second update arriving online with every field, phone and laptop, no console errors; logic tests and the 24-step check pass.

- **STEP 10: Themes**
  - Settings → Theme: Auto, Classic, Winter, Spring, Summer, Fall, Brandon (with color swatches). Auto follows the real season (Winter Dec–Feb, Spring Mar–May, Summer Jun–Aug, Fall Sep–Nov) and shows which one it picked. Changes happen instantly and are saved with your account.
  - Colors for each theme are in theme.css (background, panels, primary buttons, accent, background glows). Chip, rank and rarity colors, win green, loss red and bank blue never change.
  - Winter: 60 snowflakes drifting down, frost in panel corners, icicles under the top bar, cool blue 3D lighting.
  - Spring: 25 pink petals floating and spinning, small flowers on lobby tile corners, soft pink 3D lighting.
  - Summer: a big soft sun glow low on the screen, 30 twinkling gold sparkles, palm silhouettes in the lobby, warm orange 3D lighting.
  - Fall: 20 leaves in four colors falling and turning, pumpkins in the lobby corners, light fog at the bottom, amber 3D lighting.
  - Brandon: the background cycles through the rainbow every 6 s, rainbow panel borders, a BRANDON sign on the Play tab (each letter shifting color, a border of blinking bulbs), rainbow trails on flying chips, a rainbow sparkle trail behind the mouse on laptops, rainbow confetti on every win, 3D lights cycling through the rainbow. Text stays on dark panels so it's readable.
  - Settings → Effects On/Off: Off turns off the falling particles and the trails for slower phones. They also stay off when the device asks for reduced motion.
  - Lobby music changes with the theme when you add a file such as assets/music/lobby_winter.mp3 (until then Classic music plays, or none).
  - Tests: every theme on phone and laptop, Effects Off, Winter lighting in 3D, no console errors; logic tests and the 24-step check pass.

- **STEP 12: Balance, with your new direction (players always progress)**
  - Simulator: balance.html (open from the local server) uses the real game logic with 1,000 pretend players per play style for 30 days.
  - You asked that money be easier to make and that ranks matter. New, all in config.js:
    - **Rank perks:** every loss gives some chips back right away (cashback: Wood 4% up to Radiant 10%), and every win gets a bonus on its profit (Wood +1% up to Radiant +6%). Shown on the Ranks tab ("Your perks" and what the next tier adds); cashback floats up in blue after a losing round.
    - **Rank rewards:** chips the first time you reach each rank (a new tier pays 3×). Dropping a rank and climbing back pays nothing, so it can't be farmed.
    - **Rank table** re-spaced for the new money flow (levels and chips both count). Level-up bonus 0.3% of your chips (was 1%).
  - Results (typical player = the middle one): careful players Gold 1 after a week ($9K) and Diamond 2 after a month ($1.4M); normal players keep growing ($3.4K after a week, $86K after a month; top 10% Gold 3 → Diamond 5); only 0.5% reach Emerald in the first month; nobody reaches Radiant; Radiant 10 = level 10,000 + $5 quadrillion (a year or more). Risky players who go ALL IN every few minutes still go broke a lot (the $100 gift and cashback help them back).
  - **More achievements (75 now):** Safety Net and Cushioned (cashback), Boosted (win bonuses), Rewarded and Reward Collector (rank rewards), High Roller and Whale (big bets), a Master for each of the six games (1,000 rounds), Medal Collector.
  - **More badges:** Game medals on the Me tab: bronze at 100 rounds, silver at 1,000, gold at 10,000 in each game.
  - Stats page shows cashback earned, win bonuses earned and rank rewards.
  - Tests: all logic tests pass (new ones for perks and rewards); the 24-step check, 3D rounds and a perks check in the browser pass with no console errors.

- **Sound fixes (your report: glitchy, the repeating one)**
  - The Crash engine and the slow-motion hum looped a short sample that clicked at every loop point: they are now smooth oscillator tones (the engine rumbles and rises with the multiplier).
  - Slot reel ticks, the ALL IN heartbeat and drumroll are timed on the audio clock (perfectly even, even when the page is busy); the reel is a tick-tock over a soft whir.
  - Sounds with a random pitch were rebuilt on every play: they now reuse a few prebuilt versions. At most 28 sounds at once, and the same sound twice within 25 ms plays once, so fast taps don't distort.
  - Fuller sound: a soft room echo, a round "pop" for buttons, more weight on chip taps, a crystal sparkle on Mines gems, softer Plinko pegs.

- **FINISH (release)**
  - "New update available, tap to refresh" banner when a new version is ready (checks every 30 minutes while open; it only reloads after you tap it). Cache version bumped to v3-big-update so phones download the new files.
  - All logic tests pass; the 24-step browser check passes; the banner was tested with a pretend new version.
  - Merged big_update into main and pushed to GitHub: the live site updates about a minute later.

- **V3.1: slightly easier (your request)**
  - Ranks Bronze through Diamond need about 15% fewer levels and chips (Onyx and up unchanged, so the top is just as hard).
  - The out-of-chips gift is $200 (was $100).
  - Simulator (1,000 players each): a typical normal player now reaches Gold 2 after a week (was Silver 4) and Diamond 2 after a month (was Platinum 3), with about $600K instead of $86K; fewer go broke (33% vs 40%); only 1.3% reach Emerald in the first month; nobody reaches Radiant.
  - Tried raising cashback and win bonuses too, but that made it much easier, not slightly, so they stay the same.

- **V3.2: odds in the players' favor in every game (your request)**
  - Slots 105.9% (pairs of common symbols pay a bit more) · Blackjack about 104% (a natural pays 5 to 2) · Plinko 104.7% (the 3 middle slots pay 0.25x instead of 0.2x) · Mines 104-106% · Crash 103-106%, and only 3% of rockets crash instantly (was 4%).
  - Roulette: when the ball lands on 0, bets on the outside of the table come back (message "0 Green · your outside bets came back"; those chips stay on the table). Outside bets break even before rank bonuses and come out ahead with them. Number bets keep real wheel odds, so covering every number never makes free money, and red + black together earns no money and no XP.
  - Onyx and Emerald need a bit more level, so Emerald stays rare (1% of normal players in the first month).
  - Simulator (1,000 players each): a typical normal player reaches Gold 4 after a week ($18K) and Diamond 5 after a month; going broke drops from 33% to 19%; careful players never go broke; nobody reaches Radiant.
  - The offline helper now checks with the server for fresh files, so after an update phones never mix old and new code.
  - All tests pass, including the 1,000,000-round checks (Blackjack measured 103.6%); the 0 rule was checked in the browser.

- **V3.3: odds well in the players' favor (your request)**
  - Measured over 1,000,000 rounds each: Slots 115% (pairs pay more) · Crash 110.6% (only 2% instant crashes) · Plinko 108.5% · Mines 108.6% · Blackjack 106.1% · Roulette 104.8% on red.
  - Roulette and Blackjack: a round you come out ahead on pays a bonus on its profit (Roulette +10%, Blackjack +5%). It counts the whole round, so betting both sides or covering every number never gets it (covering all 37 numbers still loses 2.7%).
  - Money grows fast now: a typical normal player has about $200K after a week and trillions after a month; only 3% go broke in the first week. Onyx and Emerald need more levels so Emerald stays rare (under 1% in the first month); nobody reaches Radiant (it needs level 10,000).
  - All tests pass, including the 1,000,000-round checks.

- **V3.4: sleeker graphics + slightly easier money (your request)**
  - Glow effect on High graphics: bulbs, signs, gold, gems, flames and the winning pocket give off a soft light (Medium/phones skip it to stay fast).
  - Lobby tiles show the real 3D games (pictures in assets/tiles/, made with tools/capture.html, a page not linked from the game), framed in thin gold; they grow a little on hover. The old drawings stay underneath in case a picture can't load.
  - 3D game areas: rounded corners, a thin gold frame and a soft dark edge. Slimmer, glossier buttons; the bet panel has the gold edge too.
  - Slots: a lit "LUCKY CHIPS" sign on the cabinet, glowing bulbs, deeper red 7s. Mines: beveled glossy tiles, glowing gems and bombs, a gold rim. Crash: a striped planet with a glowing atmosphere, nebula clouds, a glowing exhaust trail. Blackjack: real-looking card faces, a patterned "LC" card back, a burgundy shoe with a gold rim.
  - Fixed: 3D Slots could show a different symbol on the payline than the one the game paid for (the reels turned the wrong way when lining up). Fixed: a camera left mid-move by a cinematic now goes back to its spot when the game opens.
  - Money: the level-up bonus is 0.5% of your chips (was 0.3%) and the out-of-chips gift is $300 (was $200). Emerald needs a bit more level so it stays rare (0.5% in the first month).

- **V3.5: the looks you picked from the design sheet (tools/design-options.html)**
  - Rank badges are now faceted **crystals** (all 11 tiers): side shards from Silver, a sparkle from Platinum, a crown of shards at Onyx, a glow at Emerald, a halo at Ascendant, flames at Immortal, turning light rays at Radiant. Stars still show the division.
  - **Neon game icons** (glowing outlines) in the lobby list and next to each game's title.
  - **Lounge home page**: a big card with your chips, bank, rank and a level dial, quick buttons (Missions 2/3 glides down to today's missions, Bank, Shop), then a list of games over pictures of the real 3D games, then the missions.
  - **Glowing level dial** in the top bar and on the Lounge card: 24 segments light up as XP fills, the next one pulses, all gold at max level.
  - **Neon chips** are the free default look. The old flat chips are still free in the shop as "Classic Chips"; the old epic Neon item became "Hyper Neon Chips" (the colors slowly cycle). Players who equipped another design keep it.
  - New dev page tools/art-preview.html shows every rank badge and game icon (not linked from the game).

- **V3.6: seamless and clean**
  - Buttons and "on" tabs use a deeper shade of the theme color, so pastel themes (like Winter's light blue) stay rich and readable.
  - The Lounge card follows the theme's colors instead of always being purple.
  - Stats: money amounts are the same size as the other numbers (a style was shrinking them); the per-game table shows the neon game icons.
  - Me page: only the newest 11 level badges show, the rest behind "+N more".
  - Slots: the camera sits a little further back so the sign and the bottom lights both fit.
  - Tables have a slimmer rim. Bank card and Deposit use bank and piggy-bank icons (the vault icon looked like an X).

- **V3.7: even easier to make money**
  - Paybacks: Slots 120.6% (was 114.5%), Plinko 115.6% (was 109.2%), Crash 114–118% (was 108–112%), Mines 114–116% (was 108–110%), Blackjack about 110% (win bonus 12%, was 5%), Roulette red 109.7% (win bonus 20%, was 10%).
  - Cashback on losses is 1 point higher at every tier (Wood 5% ... Radiant 11%). Out-of-chips gift $500 (was $300). Level-up bonus stays 0.5% (0.8% made chips snowball).
  - So ranks still mean something: Emerald needs level 1,900 to 2,500 and Ascendant 2,650 to 3,800 (higher than before). Simulator, 1,000 normal players: about $9.6M after a week (was about $335K), and 0.3% reach Emerald in the first month.

- **V3.8: iPhone and iPad**
  - Hover lifts (chips, Me page buttons) only happen with a mouse or trackpad, so nothing stays lifted after a tap; taps get a quick press instead.
  - Long-pressing a button or chip no longer selects its text or pops up a menu; no whole-page bounce when you pull past the top.
  - Pop-ups fit between the notch and the home bar (dvh plus safe areas).
  - iPad: the Lounge card and game rows are bigger and descriptions wrap onto two lines instead of being cut off.
  - Blackjack on tall screens (phones, upright iPads): the camera looks down more steeply so the table fills the screen instead of the empty wall.
  - Checked at iPhone SE (375x667), iPhone 15 (393x852) and iPad (820x1180) sizes in the browser; needs a final check on a real iPhone/iPad.

- **V4.0: lucky ALL IN (branch v4)**
  - Lucky Draw (js/logic/allin.js): an ALL IN round draws a few fair results and keeps the first one you win; the animation plays that real result. Slots 12 tries, Roulette 4, Plinko 10, Blackjack 4 (shuffles the rest of the shoe until basic strategy wins), Crash = best of 4 rockets, Mines can't blow up until the cash-out would pass 2x.
  - ALL IN wins pay +25% of their profit (ALL IN bonus); ALL IN losses give 50% back (ALL IN Shield). Both float up on screen.
  - Makes money on ALL IN: Slots 92%, Roulette red 93%, Plinko 91%, Crash at 2x 97%, Blackjack 94%, Mines (2x or less) 100%. Roulette single numbers stay long shots (10%).
  - Can't be abused: covering every roulette number never wins, and 24 mines + 1 pick (29x) is not protected.
  - ALL IN button shows a LUCKY tag with a slow glint. New tests in the ALL IN group.

- **V4.1: ranks never go down.** Once reached, a rank is kept even if chips are lost; saves that dropped before get their best rank back.
- **V4.2: Gems and World 2, the Space Station**
  - Gems (◆) are a second currency. Every player starts with 50. Earned: +3 per level up, +25 per daily mission, +10 for a Big Win and +40 for a Mega Win in the Casino. Bank: Gem exchange, 1 Gem = $100 both ways.
  - World switch (Casino / Space Station) at the top of the Play tab. In World 2 the top bar shows Gems (chips underneath) and the background turns into space (stars, a planet, no seasonal snow).
  - Four new Gem games, each about 112-115% payback with the same rank perks and lucky ALL IN:
    - Dice: roll under or over a number you pick (2 to 98), 1.14x to 56x.
    - Prize Wheel: low, medium or high risk, 20 segments, up to 23x.
    - Tower: 8 floors, easy/medium/hard/expert, cash out any time, up to 7,348x.
    - Hi-Lo: higher-or-same or lower-or-same, endless deck, cash out any time.
  - ALL IN in World 2: Dice and the Wheel use the Lucky Draw (94% and 99% wins); Tower and Hi-Lo can't fail until the cash-out passes 2x.
  - Results are decided and saved before they are shown (a refresh can't change them); leaving mid-round cashes out. Code: js/logic/{gems,dice,wheel,tower,hilo}.js, js/w2/*.js, world2.css. Tests in the Gems group.
  - World 2 games are 2D for now (no 3D scenes yet).

- **V4.3: a real risk again (your request: "the adrenaline of risk")**
  - Lucky ALL IN toned down: fewer tries (Slots 4, Roulette 2, Plinko 4, Blackjack 2, Crash best of 2, Dice 2, Wheel 2); Mines, Tower and Hi-Lo only protected up to 1.3x; the ALL IN Shield gives back 25% (was 50%). ALL IN now makes money about 55-80% of the time (was 90-100%).
  - Paybacks a little lower: Slots 116.9%, Plinko 111.5%, Crash 110-114%, Mines 110-112%, Blackjack about 108% (win bonus 8%), Roulette red about 107% (win bonus 15%). World 2: Dice, Tower and Hi-Lo 106%, Prize Wheel 105-108% (high risk top prize 21x).

## Next
- **STEP 11: skipped (your choice).**
- **Done.** Play at https://kreyninmichael-source.github.io/lucky-chips/ . For future changes: work on a branch, test locally, then merge into main and push.
- 3D tip: Settings → Graphics. Auto picks Medium on phones and High on laptops; Low is the 2D version. On localhost, `LC.debug.cinematic()` makes the next round cinematic.

## Things to know
- Never click "Upgrade", "Blaze" or "Get $300" in Firebase. Everything runs on the free plan.
- The game now needs a login. On http://localhost:8765 the testing helpers (`LC.debug`) still work, and they change that account's real online save.

## How to test locally
Open Terminal and run: `cd ~/Desktop/test/lucky-chips && python3 -m http.server 8765`, then open http://localhost:8765 (game) and http://localhost:8765/tests.html (tests). Opening index.html directly no longer works, because the game now uses JavaScript modules.
