# Lucky Chips: handoff for the 3D rendering work

You are helping build **Lucky Chips**, a fake-money casino game for the browser (plain HTML, CSS and JavaScript ES modules, no build step, hosted on GitHub Pages, accounts and saves in Firebase).
The owner is a beginner, so explain anything they need to do in plain words.

**How the work is split:**
- **Claude Code** writes the skeleton: game logic, saving, the shared 3D engine, cinematic rounds, settings, and the code inside each game that calls your scene.
- **You** write the **rendering**: what each 3D scene looks like and how it animates.

The original instructions are in `PROMPT.md`. Read STEP 7 (3D animations), STEP 8 (Roulette) and the DESIGN SPEC (colors, style).
What's already done is in `PROGRESS.md`.

## How to run it

1. Unzip the folder.
2. In a terminal, from inside the folder, run `python3 -m http.server 8765`.
3. Open http://localhost:8765. Opening `index.html` directly does not work, because the game uses JavaScript modules.
4. Logic tests: open http://localhost:8765/tests.html, or run `node js/tests/run-node.mjs --quick`.

The game asks you to make an account. It's a test account on the owner's free Firebase project.
On localhost, `LC.debug` helpers work in the browser console, for example:
- `LC.debug.forceSlots(5,5,5)`
- `LC.debug.rank('Gold 1')`
- `LC.debug.addChips(1e6)`

## Rules you must keep (from the owner's prompt)

- **Results are decided before any animation.** The scene is told the result and must land on it exactly. It never picks a result.
- **No randomness that affects results** inside rendering code. Visual-only randomness (sparkles, a wobble) is fine with `Math.random()`.
- Every game number goes in `config.js`.
- Every color, font, size and timing goes in `theme.css`, as CSS variables.
- Scene code reads colors through `api.color('--name')`.
- Game logic lives in `js/logic/` (no screen code). **Don't change any logic files.**
- **Use Three.js from `lib/three/three.module.js`** (version 187, already downloaded, works offline).
  - It is passed to your scene as the `THREE` argument. Don't import Three.js from the internet.
  - Don't add other libraries.
- Fake money only. No payment code, no ads.
- The 2D version of every game stays as the **Low** graphics setting. Don't delete the 2D code.
- **Performance:** 60 fps on High on a laptop, at least 30 fps on Medium on a normal phone.
  - Keep draw calls low (use InstancedMesh for pegs and similar repeated objects).
  - Medium has no or cheap shadows and a pixel ratio of 1.
  - Reuse geometries and materials, and free them in `dispose()`.
- Normal rounds take about 2–3 seconds (Roulette about 4). Cinematic rounds take 6–8 seconds.

## Files

| File | What it is |
|---|---|
| `index.html` | All screens. Each game has a `.game-stage` element where its picture goes. |
| `style.css`, `theme.css` | Layout, and every color, size and timing (CSS variables). |
| `config.js` | Every game number (payouts, odds, levels, ranks, `CINEMATIC` chance, ...). |
| `js/core.js` | Wallet, rounds (`LC.startRound` / `LC.finishRound`), popups, levels, ranks, screens. |
| `js/slots.js`, `js/roulette.js`, `js/plinko.js`, `js/mines.js`, `js/crash.js`, `js/blackjack.js` | Each game's screen code: the 2D drawing, the bet panel, round flow. |
| `js/logic/*.js` | Pure game rules: results, payouts, ranks, etc. **Don't change these.** `logic/roulette.js` has `WHEEL_ORDER`, the real European wheel order. |
| `js/effects.js` | 2D celebrations (confetti, coins, win overlays). |
| `js/sound.js`, `js/sounds.js` | Sounds. Play one with `api.sound('name')`. Names are listed in `js/sounds.js`. |
| `js/three3d/` | **The 3D folder.** Claude Code adds `engine.js` and `cine.js` here; you write one scene file per game. |
| `lib/three/` | Three.js. |

## Status (updated by Claude Code): the skeleton is built

- `js/three3d/engine.js` (the shared engine) and `js/three3d/cine.js` (cinematic rounds) are done.
- Every game calls its scene. Settings has **Graphics: Auto / Low / Medium / High** and **Cinematic moments** On/Off.
- Each `js/three3d/<game>3d.js` file is a **working placeholder** (plain shapes, correct timing). It shows how the contract is used. **Replace each one with the real scene**; keep the same exported `create` and function names.
- Test in the browser console (localhost only):
  - `LC.state.settings.graphics = 'high'; LC.three3d.reset()` turns on 3D, then open a game.
  - `LC.debug.cinematic()` makes the next round cinematic.
- If a scene throws or is missing a function, the game carries on (the engine catches it and logs a warning), so check the console.

## The 3D contract

Claude Code builds the engine and calls these functions. You write the scene files so they match.

Each scene file is `js/three3d/<game>3d.js` and exports one function:

```js
export function create(THREE, api) {
  // build the scene...
  return {
    scene,        // a THREE.Scene
    camera,       // a THREE.PerspectiveCamera
    update(dt, realDt) {},  // every frame. dt is slowed down in slow motion; realDt is real time (seconds)
    resize(width, height) {},
    setDramatic(on) {},     // cinematic lighting on/off (darker ambient, a spotlight on the action)
    dispose() {},
    // ...plus the game functions below
  };
}
```

### What `api` gives you (from the engine)

- `api.quality`: `'medium'` or `'high'`.
- `api.color('--rank-gold')`: a CSS variable from `theme.css` as a THREE.Color-ready string.
- `api.time('--t3d-camera')`: a timing from `theme.css`, in milliseconds.
- `api.tween({ ms, ease, update(k), real })`: returns a Promise.
  - `update(k)` is called with k going from 0 to 1.
  - It runs in slowed-down time unless `real: true`.
  - Eases: `'linear'`, `'out'`, `'inOut'`, `'outBack'`, `'outBounce'`.
- `api.wait(ms)`: a Promise that waits that long (in slowed-down time).
- `api.slowmo(scale)`: slow motion. Use `CONFIG.CINEMATIC.SLOWMO`, or `EXTREME_SLOWMO` for the very last moment; `api.slowmo(1)` sets normal speed. The engine plays the slowmo sound once.
- `api.skipping()`: true when the player tapped to skip a cinematic. Finish quickly and jump the camera to its end position.
- `api.sound(name, opts)`: plays a game sound.
- `api.textTexture({ text, font, color, bg, w, h })`: a canvas texture with text (for numbers, symbols and card faces).
- `api.times('--t3d-slots-reels')`: a list of timings in milliseconds.
- `api.config`: the game numbers from `config.js` (read only), e.g. `api.config.PLINKO.ROWS`, `api.config.CINEMATIC.SLOWMO`.
- `api.canvas()`: the WebGL canvas. **It is shared by all six games** (it moves into whichever game is open), so if you listen for taps on it, ignore them unless `api.showing()` is true.
- `api.showing()`: true while this game's scene is on screen.
- `update(dt, realDt)` is only called while your game is on screen. Tweens keep running in the background.

### Functions each scene must have

All of these return Promises that resolve when the animation is finished.

**Slots** (`slots3d.js`): 3 reels, 6 symbols, one center payline.
- `setSymbols(symbols)`: 6 symbol strings (emoji or '7') for the current theme. Index 5 is the jackpot.
- `show(reels)`: the reels at rest. `reels` is `[[top, mid, bottom] x 3]` symbol indexes.
- `spin({ result, stops, tease, cinematic, onReelStop })`
  - `result = [a, b, c]` are the middle symbols to land on.
  - `stops` is the stop time in ms for each reel.
  - `tease = true` means reel 3 spins longer.
  - Call `onReelStop(r)` as each reel stops.
  - Cinematic: the camera pushes in on reel 3, which ticks one symbol at a time, clicks into place, then the camera pulls back.
- `highlight(reels)`: glow the winning reels' middle symbols.

**Roulette** (`roulette3d.js`): a European wheel.
- Pockets are red `#C62828`, black `#1A1A1A` and green `#2E7D32`, in `WHEEL_ORDER`.
- A polished gold `#FFC83D` rim and a shiny white ball.
- `spin({ number, cinematic })` (about 4 s): the wheel slows down and the ball bounces a few times, then settles in the pocket for `number`.
  - Cinematic: the camera starts above the wheel, swoops down to ball level beside the ball, and the bounces play in slow motion (the last one in extreme slow motion).
  - Then the ball drops in, the camera holds for 0.5 s, and pulls back up to show the number.
- `idle()`: a slow idle rotation between spins.

**Plinko** (`plinko3d.js`): a 16-row board.
- `setMultipliers(list)`: 17 slot values (from `CONFIG.PLINKO.MULTIPLIERS`).
- `drop({ path, slot, cinematic, onPeg, onLand })`
  - `path` is 16 values, 0 = left and 1 = right; `slot` is where it lands.
  - Call `onPeg(row)` on each peg hit and `onLand(slot)` when it lands.
  - Several balls can be falling at once.
  - Cinematic: the camera follows behind the ball, slows near the bottom, and pans to the slot.

**Mines** (`mines3d.js`): a 5x5 grid.
- `setup()`, then `reset()` for a fresh board (all tiles closed).
- `onTap(fn)`: call `fn(index)` (0–24) when the player taps a tile. Use raycasting on the canvas, and support mouse and touch.
- `setEnabled(on)`: tiles can be tapped only while a round is running.
- `reveal(index, { gem, cinematic })`: flip one tile to a gem or a bomb. Taps are ignored while it plays. In a cinematic round only the **first** tap is cinematic (a 6–8 s flip on every tap would be too slow). The game waits for your Promise before playing the gem/boom sound.
  - Cinematic: the camera zooms in on that tile, the tile trembles, then flips slowly.
- `revealAll({ mines, opened })`: show every tile at the end. Both arguments are arrays of indexes.

**Crash** (`crash3d.js`): a rocket.
- `reset()`, `launch()`.
- `setMultiplier(x)`: called every frame while flying. Move the rocket up a curve, with a trail and a starfield.
- `crash()`: the explosion. `cashedOut(x)`: a small "cashed out" effect; the rocket keeps flying.
- `setCinematic(on)`: the camera rides right behind the rocket and shakes harder as `x` climbs. Crash has no slow motion: the multiplier follows real time. `setCinematic(false)` also comes when the player taps to skip, and 1.2 s after the crash.
- The player must still be able to press Cash Out during a cinematic. That button is 2D, outside your canvas.

**Blackjack** (`blackjack3d.js`): a felt table with the dealer at the top and the player at the bottom.
- Cards are `{ rank: 'A'|'2'..'10'|'J'|'Q'|'K', suit: 'S'|'H'|'D'|'C' }`.
- `deal({ seat: 'dealer'|'player', hand, index, card, faceDown })`: a card slides from the shoe to its place. `hand` is 0–3, because splits make up to 4 player hands.
- `split(hand)`: move the second card of hand `hand` into a new hand next to it.
- `flip({ index, card, cinematic })`: turn the dealer's face-down card.
  - Cinematic: a close-up on that card; the corner lifts slowly, then it flips in slow motion.
- `setActiveHand(hand)`: highlight the hand being played. `-1` means no highlight (only one hand, or not the player's turn).
- `clear()`: collect all cards.

### Where the scene appears

- The engine puts its canvas in a `.three-host` div inside each game's `.game-stage`.
- The 2D picture is hidden while 3D is on.
- The bet panel, buttons, messages and win overlays stay 2D, on top of or below the canvas.
- Leave the scene's background transparent (`alpha: true`) or match the theme.

## What to send back

- **Only the files you create or change**, with their full paths.
- Normally that's the six `js/three3d/<game>3d.js` files, plus new CSS variables for `theme.css` if you need colors or timings.
- Don't change `js/logic/`, `config.js` numbers, Firebase files, or `firestore.rules`.
- Claude Code will connect your files and test them.
