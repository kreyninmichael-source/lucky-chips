/* Lucky Chips: every sound effect, made in code with ZzFX.
   ZzFX makes simple synth sounds, so each one gets as close to its description as it can.
   Put a file with the same name in assets/sounds/ (e.g. slots_jackpot.mp3) to replace any of them. */

// A readable way to write ZzFX settings. Times are in seconds, slide is "Hz per second / 500".
const P = ({ v = 1, f = 220, a = 0, s = 0, r = 0.1, shape = 0, curve = 1, slide = 0, dslide = 0, jump = 0, jumpT = 0, rep = 0,
  noise = 0, mod = 0, crush = 0, echo = 0, sv = 1, decay = 0, trem = 0, filter = 0 }) =>
  [v, 0, f, a, s, r, shape, curve, slide, dslide, jump, jumpT, rep, noise, mod, crush, echo, sv, decay, trem, filter];
const SINE = 0, TRI = 1, SAW = 2, TAN = 3, NOISE = 4;

// Notes (Hz). The pentatonic scale always sounds pleasant.
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32, 2637.02, 3135.96, 3520];
const C4 = 261.63, E4 = 329.63, G4 = 392, A4 = 440, CS5 = 554.37, C5 = 523.25, E5 = 659.25, G5 = 783.99, B5 = 987.77;
const C6 = 1046.5, E6 = 1318.51, G6 = 1567.98, C7 = 2093, E7 = 2637.02, G7 = 3135.96;

// Every sound, for the Sound test page. (crowd_cheer can only come from a file.)
export const SOUND_LIST = [
  { name: 'button_tap', label: 'Soft bubble pop' },
  { name: 'screen_swoosh', label: 'Light airy whoosh' },
  { name: 'error', label: 'Two soft low beeps' },
  { name: 'chip_place', label: 'Plastic clack (pitch depends on the chip)' },
  { name: 'chip_collect', label: 'Stack of chips sliding over' },
  { name: 'bet_lost', label: 'Soft sound when bet chips fade out' },
  { name: 'bank_deposit', label: 'Coins pour into a vault, heavy click' },
  { name: 'bank_withdraw', label: 'Vault door opens, coins spill out' },
  { name: 'cinematic_start', label: 'Deep whoosh as the black bars slide in' },
  { name: 'slowmo', label: 'Low stretched rumble', loop: true },
  { name: 'slots_spin', label: 'Prize wheel clicker while reels spin', loop: true },
  { name: 'slots_stop', label: 'Deep wooden thunk' },
  { name: 'slots_tension', label: 'Rising tone over 1.5 seconds' },
  { name: 'slots_jackpot', label: 'Two-tone siren with ringing bells' },
  { name: 'card_shuffle', label: 'Fast riffle' },
  { name: 'card_deal', label: 'Quick paper flick' },
  { name: 'card_flip', label: 'Crisp snap' },
  { name: 'roulette_spin', label: 'Low rumbling whoosh that slows down' },
  { name: 'roulette_ball', label: 'Ball rattles, slows, clack clack click' },
  { name: 'plinko_peg', label: 'Glassy ping (next pentatonic note each row)' },
  { name: 'plinko_land', label: 'Soft thud and a chime' },
  { name: 'mines_safe', label: 'Crystal ding (one note higher each tile)' },
  { name: 'mines_boom', label: 'Short explosion with a low rumble' },
  { name: 'crash_engine', label: 'Buzzy engine that rises in pitch', loop: true },
  { name: 'crash_explode', label: 'Burst of explosion noise' },
  { name: 'cashout', label: 'Cash register: bell and drawer' },
  { name: 'win_small', label: 'Two-note chime going up' },
  { name: 'win_big', label: 'Bright five-note fanfare' },
  { name: 'win_mega', label: 'Bass drop and sparkly fanfare' },
  { name: 'coin_count', label: 'Rapid ticks speeding up, ending with a ding' },
  { name: 'allin_heartbeat', label: 'Heartbeat that speeds up', loop: true },
  { name: 'allin_drumroll', label: 'Building snare drumroll', loop: true },
  { name: 'allin_win', label: 'Boom, fanfare (and crowd cheer)' },
  { name: 'allin_lose', label: 'Glass shatter, then silence' },
  { name: 'levelup', label: 'Rising whoosh with a sparkly twinkle' },
  { name: 'chest_open', label: 'Rattle, shake, burst and sparkle' },
  { name: 'rankup_division', label: 'Quick bright two-note sparkle' },
  { name: 'rankup_bronze', label: 'Small metal gong' },
  { name: 'rankup_silver', label: 'Bright ringing bell' },
  { name: 'rankup_gold', label: 'Triumphant brass hit' },
  { name: 'rankup_platinum', label: 'Shimmering synth chord' },
  { name: 'rankup_diamond', label: 'Fast crystal arpeggio' },
  { name: 'rankup_onyx', label: 'Deep dark boom with an echo' },
  { name: 'rankup_emerald', label: 'Cascade of magical chimes' },
  { name: 'rankup_ascendant', label: 'Rising airy choir pad' },
  { name: 'rankup_immortal', label: 'Huge impact with thunder' },
  { name: 'rankup_radiant', label: 'The big one: choir, impact, bells, sparkles' },
  { name: 'derank', label: 'Short soft descending tone' },
];
export const FILE_ONLY = ['crowd_cheer'];

// ---------------------------------------------------------------- one-shot sounds
export function defineSounds(A) {
  const z = A.z;
  // A clay poker chip hitting another: a sharp tick, a short ceramic ring and a little body knock.
  // f is the ring pitch (lower for bigger, heavier chips).
  const clack = (f, delay = 0, g = 1) => {
    z(P({ v: 0.5, f: 4000, s: 0.002, r: 0.008, shape: NOISE, noise: 3, filter: 2500 }), delay, g);
    z(P({ v: 0.32, f, s: 0, r: 0.045, shape: SINE }), delay, g);
    z(P({ v: 0.18, f: f * 1.47, s: 0, r: 0.03, shape: SINE }), delay, g);
    z(P({ v: 0.3, f: f / 4.2, s: 0.003, r: 0.03, shape: TRI }), delay, g);
  };
  // A metal coin: a bright ping with uneven overtones, like a real coin.
  const coin = (f, delay = 0, g = 1) => {
    z(P({ v: 0.16, f, s: 0, r: 0.25 }), delay, g);
    z(P({ v: 0.09, f: f * 2.76, s: 0, r: 0.16 }), delay, g);
    z(P({ v: 0.05, f: f * 5.4, s: 0, r: 0.09 }), delay, g);
    z(P({ v: 0.2, f: 5000, s: 0.001, r: 0.006, shape: NOISE, noise: 3, filter: 3000 }), delay, g);
  };
  // Paper on felt: a soft filtered rush.
  const paper = (delay = 0, g = 1, len = 0.06) => z(P({ v: 0.32, f: 2600, a: 0.006, s: 0.01, r: len, shape: NOISE, noise: 2.5, filter: 1800 }), delay, g);
  const ping = (f, delay = 0, g = 1, len = 0.25) => {
    z(P({ v: 0.3, f, s: 0.01, r: len, shape: SINE }), delay, g);
    z(P({ v: 0.08, f: f * 2.76, s: 0.005, r: len * 0.5, shape: SINE }), delay, g);
  };
  const bell = (f, delay = 0, g = 1, len = 0.9) => {
    z(P({ v: 0.32, f, s: 0.01, r: len, shape: SINE }), delay, g);
    z(P({ v: 0.12, f: f * 2.4, s: 0.01, r: len * 0.6, shape: SINE }), delay, g);
    z(P({ v: 0.06, f: f * 4.1, s: 0.005, r: len * 0.35, shape: SINE }), delay, g);
  };
  const boom = (delay = 0, g = 1, f = 60, len = 0.6) => {
    z(P({ v: 0.85, f, a: 0.005, s: 0.08, r: len, shape: NOISE, noise: 1.2, crush: 0.3, filter: -900 }), delay, g);
    z(P({ v: 0.6, f: f * 0.9, a: 0.005, s: 0.1, r: len, shape: SINE, slide: -0.04 }), delay, g);
  };
  const fanfare = (notes, step, delay = 0, g = 1, hold = 0.3) => notes.forEach((f, i) => {
    const last = i === notes.length - 1;
    z(P({ v: 0.28, f, a: 0.005, s: last ? hold : 0.06, r: last ? 0.45 : 0.12, shape: TRI }), delay + i * step, g);
    z(P({ v: 0.1, f: f * 2, a: 0.005, s: 0.04, r: last ? 0.35 : 0.08, shape: SAW, filter: -2600 }), delay + i * step, g);
  });
  const sparkle = (count, delay, span, base = 1568, g = 0.6) => {
    for (let i = 0; i < count; i++) {
      z(P({ v: 0.12, f: base * (1 + Math.random()), s: 0.005, r: 0.12, shape: SINE }), delay + Math.random() * span, g);
    }
  };
  const cheer = () => { /* crowd_cheer is file-only: played by the manager if the file exists */ };

  return {
    // A soft, round "pop" with a tiny click on top.
    button_tap: () => {
      z(P({ v: 0.34, f: 620, s: 0.008, r: 0.045, shape: SINE, slide: -1.2 }));
      z(P({ v: 0.12, f: 2600, s: 0.001, r: 0.008, shape: NOISE, noise: 1, filter: 2000 }));
    },
    screen_swoosh: () => z(P({ v: 0.26, f: 90, a: 0.08, s: 0.04, r: 0.11, shape: NOISE, slide: 2, noise: 1.5, filter: -2200 })),
    error: () => {
      z(P({ v: 0.28, f: 196, s: 0.07, r: 0.05, shape: TRI }));
      z(P({ v: 0.28, f: 165, s: 0.08, r: 0.06, shape: TRI }), 0.12);
    },
    chip_place: ({ value = 25 } = {}) => {
      const f = 4200 / (1 + 0.28 * Math.log10(Math.max(1, Number(value))));
      clack(f);
      clack(f * 0.97, 0.028, 0.45); // the chip settles with a second, softer tick
      z(P({ v: 0.16, f: 170, s: 0.004, r: 0.05, shape: TRI, slide: -0.4 })); // a little weight under the clack
      if (Number(value) >= 10000) [1568, 2093, 2637].forEach((n, i) => z(P({ v: 0.12, f: n, s: 0.01, r: 0.18 }), 0.04 + i * 0.05));
    },
    chip_collect: () => {
      const n = 5 + Math.floor(Math.random() * 4);
      z(P({ v: 0.18, f: 900, a: 0.03, s: 0.25, r: 0.12, shape: NOISE, noise: 2, filter: -2500 })); // the stack sliding on felt
      for (let i = 0; i < n; i++) clack(A.rand(2800, 4200), (i / n) * 0.4 + A.rand(0, 0.02), 0.75);
    },
    bet_lost: () => z(P({ v: 0.22, f: 180, s: 0.02, r: 0.12, slide: -0.3 })),
    bank_deposit: () => {
      for (let i = 0; i < 11; i++) coin(A.rand(2400, 3600) - i * 60, i * 0.045 + A.rand(0, 0.015), 0.9);
      z(P({ v: 0.65, f: 85, s: 0.02, r: 0.14, shape: TRI, curve: 2, slide: -0.2 }), 0.6); // the heavy vault latch
      z(P({ v: 0.4, f: 1800, s: 0.002, r: 0.02, shape: NOISE, noise: 2, filter: 1200 }), 0.6);
    },
    bank_withdraw: () => {
      z(P({ v: 0.4, f: 70, a: 0.05, s: 0.22, r: 0.1, shape: SAW, slide: 0.12, noise: 0.2, filter: -600 })); // the door swings
      z(P({ v: 0.4, f: 1800, s: 0.002, r: 0.02, shape: NOISE, noise: 2, filter: 1200 }), 0.25);
      for (let i = 0; i < 10; i++) coin(A.rand(2200, 3400), 0.3 + i * 0.04 + A.rand(0, 0.015), 0.9);
    },
    cinematic_start: () => {
      z(P({ v: 0.6, f: 60, a: 0.15, s: 0.3, r: 0.4, shape: NOISE, slide: 0.6, noise: 2, filter: -900 }));
      z(P({ v: 0.5, f: 55, a: 0.02, s: 0.2, r: 0.5, slide: -0.03 }));
    },
    slowmo: () => z(P({ v: 0.5, f: 45, a: 0.3, s: 1.6, r: 0.6, shape: SAW, slide: -0.01, rep: 0.12, trem: 0.5, noise: 0.3, filter: -500 })),
    slots_spin: () => { for (let i = 0; i < 30; i++) z(P({ v: 0.24, f: 1800, s: 0.003, r: 0.012, shape: TAN, noise: 0.5 }), i * 0.07); },
    slots_stop: () => {
      z(P({ v: 0.7, f: 130, s: 0.02, r: 0.09, shape: TRI, curve: 2, slide: -1 })); // the reel's weight landing
      z(P({ v: 0.32, f: 3000, s: 0.002, r: 0.012, shape: NOISE, noise: 2, filter: 1500 })); // the stop catch clicking in
      z(P({ v: 0.12, f: 1900, s: 0, r: 0.05 }), 0.005);
    },
    slots_tension: () => z(P({ v: 0.32, f: 330, a: 0.1, s: 1.25, r: 0.15, shape: TRI, slide: 0.6, rep: 0.09, trem: 0.25 })),
    slots_jackpot: () => {
      z(P({ v: 0.32, f: 620, a: 0.02, s: 1.9, r: 0.1, shape: TRI, jump: 280, jumpT: 0.25, rep: 0.5 }));
      for (let i = 0; i < 8; i++) bell(i % 2 ? C7 : G6, i * 0.25, 0.7, 0.5);
    },
    card_shuffle: () => {
      // a riffle: lots of tiny card clicks speeding up, then the bridge
      let t = 0;
      for (let i = 0; i < 34; i++) {
        z(P({ v: 0.2, f: A.rand(3000, 4200), s: 0.001, r: 0.007, shape: NOISE, noise: 3, filter: 2200 }), t);
        t += Math.max(0.008, 0.024 - i * 0.0005);
      }
      paper(t + 0.02, 1.1, 0.14);
    },
    card_deal: () => {
      paper(0, 1, 0.07);
      z(P({ v: 0.22, f: 3600, s: 0.001, r: 0.008, shape: NOISE, noise: 3, filter: 2500 }), 0.07); // it lands on the felt
    },
    card_flip: () => {
      z(P({ v: 0.42, f: 3800, s: 0.002, r: 0.014, shape: NOISE, noise: 3, filter: 2400 }));
      z(P({ v: 0.18, f: 260, s: 0.004, r: 0.03, shape: TRI }), 0.004);
    },
    // duration: how long the wheel spins (seconds).
    roulette_spin: ({ duration = 4 } = {}) => {
      const h = A.zloop(P({ v: 0.42, f: 80, a: 0.05, s: 1, r: 0.05, shape: NOISE, noise: 2, filter: -420 }), 0.9, 1.4);
      const t = A.now;
      h.src.playbackRate.setValueAtTime(1.4, t);
      h.src.playbackRate.exponentialRampToValueAtTime(0.45, t + duration);
      h.gain.gain.setValueAtTime(0.9, t);
      h.gain.gain.linearRampToValueAtTime(0.0001, t + duration + 0.3);
      h.src.stop(t + duration + 0.4);
    },
    // duration: seconds until the ball drops. cinematic: louder and deeper.
    roulette_ball: ({ duration = 3.5, cinematic = false } = {}) => {
      const g = cinematic ? 1.6 : 1;
      const base = cinematic ? 2100 : 3100;
      // the ball rolling around the track: a soft whir that slows and fades
      const roll = A.zloop(P({ v: 0.2, f: 2400, a: 0.05, s: 1, r: 0.05, shape: NOISE, noise: 2.5, filter: 1600 }), 0.55 * g, 1.3);
      const t0 = A.now;
      roll.src.playbackRate.setValueAtTime(1.3, t0);
      roll.src.playbackRate.exponentialRampToValueAtTime(0.5, t0 + duration);
      roll.gain.gain.setValueAtTime(0.55 * g, t0);
      roll.gain.gain.linearRampToValueAtTime(0.0001, t0 + duration - 0.25);
      roll.src.stop(t0 + duration);
      let t = 0;
      let gap = 0.03;
      while (t < duration - 0.35) {
        z(P({ v: 0.2, f: base + A.rand(0, 600), s: 0.002, r: 0.012, shape: TAN, noise: 0.5 }), t, g);
        t += gap;
        gap = Math.min(0.24, gap * 1.07 + A.rand(0, 0.01));
      }
      // clack clack click as it drops into the pocket
      clack(base * 0.55, duration - 0.3, g * 0.9);
      clack(base * 0.5, duration - 0.17, g * 0.8);
      z(P({ v: 0.35, f: base * 0.8, s: 0.002, r: 0.02, shape: TAN }), duration, g);
    },
    plinko_peg: ({ row = 0 } = {}) => ping(PENTA[row % PENTA.length], 0, 0.6, 0.18), // softer, so a long fall never gets tiring
    // multiplier: the slot it landed in.
    plinko_land: ({ multiplier = 1 } = {}) => {
      z(P({ v: 0.5, f: 90, s: 0.03, r: 0.12, shape: TRI, curve: 2, slide: -0.5 }));
      const bright = Math.min(3, Math.log10(Number(multiplier) + 1) * 1.5);
      const f = 660 * (1 + bright * 0.5);
      bell(f, 0.03, 0.6 + bright * 0.15, 0.5 + bright * 0.2);
      if (multiplier >= 9) sparkle(8, 0.1, 0.5, 1800);
    },
    // safeCount: how many safe tiles found so far in this round (1, 2, 3...).
    mines_safe: ({ safeCount = 1 } = {}) => {
      const f = PENTA[Math.min(PENTA.length - 1, Math.max(0, safeCount - 1))];
      z(P({ v: 0.3, f, s: 0.01, r: 0.35 }));
      z(P({ v: 0.1, f: f * 3, s: 0.01, r: 0.2 }));
      z(P({ v: 0.07, f: f * 4, s: 0.005, r: 0.25 }), 0.06); // a crystal sparkle just after
      z(P({ v: 0.14, f: 140, s: 0.004, r: 0.06, shape: TRI, slide: -0.3 })); // the tile pops open
    },
    mines_boom: () => {
      boom(0, 1, 60, 0.5);
      z(P({ v: 0.45, f: 40, a: 0.05, s: 0.2, r: 0.3, shape: SAW, noise: 0.4, filter: -300 }), 0.05);
    },
    crash_explode: () => { boom(0, 1.1, 80, 0.7); sparkle(6, 0.05, 0.3, 900, 0.4); },
    cashout: () => {
      // cha-ching: the register bell, the drawer sliding out, coins
      bell(2637, 0, 0.9, 0.6);
      bell(3520, 0.08, 0.6, 0.5);
      z(P({ v: 0.35, f: 300, a: 0.01, s: 0.14, r: 0.08, shape: NOISE, noise: 1.5, filter: -1400 }), 0.18);
      z(P({ v: 0.45, f: 110, s: 0.02, r: 0.07, shape: TRI }), 0.36);
      for (let i = 0; i < 5; i++) coin(A.rand(2600, 3600), 0.4 + i * 0.05, 0.7);
    },
    win_small: () => {
      z(P({ v: 0.34, f: G5, s: 0.06, r: 0.12, shape: TRI }));
      z(P({ v: 0.34, f: C6, s: 0.08, r: 0.2, shape: TRI }), 0.12);
    },
    win_big: () => fanfare([C5, E5, G5, C6, E6], 0.12, 0, 1, 0.3),
    win_mega: () => {
      z(P({ v: 0.75, f: 110, a: 0.01, s: 0.35, r: 0.4, slide: -0.12 }));
      boom(0, 0.6, 50, 0.6);
      fanfare([C5, E5, G5, C6, E6, G6, C7], 0.1, 0.55, 1, 0.5);
      sparkle(16, 0.6, 1.8, 1700);
    },
    // duration: how long the wallet rolls up (seconds).
    coin_count: ({ duration = 0.8 } = {}) => {
      let t = 0;
      let gap = 0.09;
      while (t < duration - 0.05) {
        z(P({ v: 0.14, f: 2400, s: 0.003, r: 0.02, shape: TAN }), t);
        t += gap;
        gap = Math.max(0.025, gap * 0.86);
      }
      z(P({ v: 0.35, f: 1760, s: 0.02, r: 0.4 }), duration);
    },
    allin_win: () => {
      boom(0, 1.2, 55, 0.8);
      fanfare([C5, E5, G5, C6, E6, G6, C7], 0.1, 0.45, 1, 0.5);
      sparkle(20, 0.5, 2, 1700);
      cheer();
    },
    allin_lose: () => {
      z(P({ v: 0.4, f: 3000, s: 0.02, r: 0.3, shape: NOISE, noise: 2, filter: 2500 }));
      for (let i = 0; i < 12; i++) z(P({ v: 0.14, f: A.rand(2500, 5500), s: 0.005, r: 0.08, noise: 0.2 }), A.rand(0, 0.35));
    },
    levelup: () => {
      z(P({ v: 0.3, f: 220, a: 0.05, s: 0.3, r: 0.15, shape: TRI, slide: 2.2, noise: 0.1 }));
      [G6, C7, E7, G7].forEach((n, i) => z(P({ v: 0.16, f: n, s: 0.01, r: 0.25 }), 0.45 + i * 0.06));
    },
    // rarity: 0 common, 1 rare, 2 epic, 3 legendary.
    chest_open: ({ rarity = 0 } = {}) => {
      for (let i = 0; i < 7; i++) z(P({ v: 0.3, f: A.rand(180, 320), s: 0.004, r: 0.05, shape: TAN, noise: 0.8 }), i * 0.07 + A.rand(0, 0.02));
      boom(0.6, 0.5 + rarity * 0.15, 90, 0.4);
      const base = 1046.5 * (1 + rarity * 0.25);
      const notes = 3 + rarity * 2;
      for (let i = 0; i < notes; i++) z(P({ v: 0.16, f: base * (1 + i * 0.25), s: 0.01, r: 0.3 }), 0.65 + i * 0.06);
      sparkle(6 + rarity * 6, 0.7, 0.6 + rarity * 0.2, base);
    },
    rankup_division: () => {
      z(P({ v: 0.3, f: E6, s: 0.04, r: 0.15 }));
      z(P({ v: 0.3, f: 1760, s: 0.05, r: 0.25 }), 0.1);
    },
    rankup_bronze: () => z(P({ v: 0.42, f: 220, s: 0.05, r: 1.2, mod: 2.1, decay: 0.05, sv: 0.6 })),
    rankup_silver: () => bell(C6, 0, 1.1, 1.3),
    rankup_gold: () => [C4, E4, G4, C5].forEach(f => z(P({ v: 0.22, f, a: 0.02, s: 0.3, r: 0.4, shape: SAW, filter: -2000 }))),
    rankup_platinum: () => [C5, E5, G5, B5].forEach(f => z(P({ v: 0.18, f, a: 0.05, s: 0.6, r: 0.5, shape: TRI, rep: 0.08, trem: 0.4 }))),
    rankup_diamond: () => [C6, E6, G6, C7, E7, G7].forEach((f, i) => z(P({ v: 0.22, f, s: 0.01, r: 0.25 }), i * 0.05)),
    rankup_onyx: () => z(P({ v: 0.75, f: 50, a: 0.01, s: 0.2, r: 1, slide: -0.03, noise: 0.3, echo: 0.25, filter: -600 })),
    rankup_emerald: () => { for (let i = 0; i < 12; i++) ping(PENTA[(i * 3) % PENTA.length + 0], i * 0.08 + A.rand(0, 0.02), 0.7, 0.35); },
    rankup_ascendant: () => [A4, CS5, E5, A4 * 2].forEach(f => z(P({ v: 0.16, f, a: 0.5, s: 0.8, r: 0.6, shape: TRI, slide: 0.05, rep: 0.2, trem: 0.25, noise: 0.02 }))),
    rankup_immortal: () => {
      z(P({ v: 0.9, f: 45, a: 0.01, s: 0.3, r: 1.2, shape: NOISE, noise: 1.5, crush: 0.3, filter: -700 }));
      z(P({ v: 0.6, f: 40, a: 0.01, s: 0.3, r: 1, slide: -0.02 }));
      z(P({ v: 0.4, f: 30, a: 0.3, s: 1.2, r: 0.8, shape: NOISE, noise: 2, filter: -250 }), 0.2);
    },
    rankup_radiant: () => {
      // a rising choir-style pad
      [C4, E4, G4, C5, E5].forEach(f => z(P({ v: 0.14, f, a: 1.4, s: 1, r: 0.3, shape: TRI, slide: 0.03, rep: 0.22, trem: 0.25, noise: 0.02 })));
      // the giant impact
      boom(2.5, 1.2, 50, 1);
      z(P({ v: 0.5, f: 30, a: 0.2, s: 1, r: 1, shape: NOISE, noise: 2, filter: -250 }), 2.6);
      // ringing bells
      [C6, G6, E6, C7, G6, E7].forEach((f, i) => bell(f, 2.6 + i * 0.3, 0.8, 1));
      // sparkles throughout
      sparkle(14, 0.2, 2.2, 1600, 0.4);
      sparkle(26, 2.6, 2.2, 1900, 0.7);
    },
    derank: () => {
      z(P({ v: 0.18, f: 523, s: 0.1, r: 0.2, shape: TRI, slide: -0.4 }));
      z(P({ v: 0.14, f: 392, s: 0.12, r: 0.25, shape: TRI, slide: -0.3 }), 0.18);
    },
  };
}

// ---------------------------------------------------------------- sounds that keep going until stopped
export function defineLoops(A) {
  const z = A.z;
  // Run `fn` again and again on the audio clock, so the beat stays perfectly even even when the page is busy.
  // fn(delay) schedules its sounds `delay` seconds from now and returns the seconds until the next beat.
  const repeat = fn => {
    let alive = true;
    let timer = null;
    let next = A.now + 0.02;
    const pump = () => {
      if (!alive) return;
      while (next < A.now + 0.12) next += Math.max(0.015, fn(Math.max(0, next - A.now)));
      timer = setTimeout(pump, 25);
    };
    pump();
    return { stop() { alive = false; clearTimeout(timer); } };
  };
  // A smooth, endless tone made of oscillators (no loop point, so no click).
  const drone = ({ freqs, type = 'sawtooth', cutoff = 800, q = 1, vol = 0.2, fadeIn = 0.15, lfo = 0 }) => {
    const ctx = A.ctx;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, A.now);
    out.gain.exponentialRampToValueAtTime(vol, A.now + fadeIn);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = q;
    filter.connect(out);
    out.connect(A.out);
    const oscs = freqs.map(f => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(filter); o.start(); return o; });
    let wob = null;
    let stopped = false;
    if (lfo) {
      wob = ctx.createOscillator();
      const depth = ctx.createGain();
      wob.frequency.value = lfo;
      depth.gain.value = vol * 0.35;
      wob.connect(depth);
      depth.connect(out.gain);
      wob.start();
    }
    return {
      oscs, filter, out,
      stop(fade = 0.15) {
        if (stopped) return; // stopping twice is fine
        stopped = true;
        const t = A.now;
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
        out.gain.exponentialRampToValueAtTime(0.0001, t + fade);
        [...oscs, wob].filter(Boolean).forEach(o => o.stop(t + fade + 0.05));
      },
    };
  };
  return {
    // A mechanical tick-tock as the reels pass, over a soft whir.
    slots_spin: () => {
      let n = 0;
      const whir = drone({ freqs: [92, 92.6], type: 'triangle', cutoff: 520, vol: 0.05, fadeIn: 0.08 });
      const ticks = repeat(d => {
        const tock = n++ % 2;
        z(P({ v: 0.2, f: tock ? 1350 : 1650, s: 0.002, r: 0.018, shape: TAN, noise: 0.35 }), d, tock ? 0.85 : 1);
        return 0.072;
      });
      return { set() {}, stop() { ticks.stop(); whir.stop(0.12); } };
    },
    // set(multiplier) raises the pitch as the multiplier climbs.
    // A rumbling rocket engine that rises smoothly as the multiplier climbs.
    crash_engine: () => {
      const base = [55, 55.8, 110.4];
      const e = drone({ freqs: base, cutoff: 420, q: 1.6, vol: 0.16, fadeIn: 0.25, lfo: 9 });
      return {
        set(m) {
          const k = Math.min(4, 1 + Math.log(Math.max(1, m)) * 0.75);
          e.oscs.forEach((o, i) => o.frequency.setTargetAtTime(base[i] * k, A.now, 0.08));
          e.filter.frequency.setTargetAtTime(Math.min(4000, 420 * k * 1.4), A.now, 0.1);
        },
        stop() { e.stop(0.25); },
      };
    },
    // Two low thumps like a heartbeat, starting slow and getting faster.
    allin_heartbeat: () => {
      let gap = 1.0;
      return repeat(d => {
        z(P({ v: 0.7, f: 55, s: 0.04, r: 0.12, slide: -0.05 }), d);
        z(P({ v: 0.55, f: 50, s: 0.04, r: 0.14, slide: -0.05 }), d + 0.18);
        gap = Math.max(0.42, gap * 0.93);
        return gap;
      });
    },
    // A snare drumroll that builds up.
    allin_drumroll: () => {
      let gap = 0.08;
      let vol = 0.4;
      return repeat(d => {
        z(P({ v: 0.32, f: 1000, s: 0.005, r: 0.05, shape: NOISE, noise: 2, filter: 800 }), d, vol);
        gap = Math.max(0.035, gap * 0.97);
        vol = Math.min(1.3, vol * 1.03);
        return gap;
      });
    },
    // A deep, slowly wobbling hum for slow motion.
    slowmo: () => {
      const h = drone({ freqs: [45, 67.5, 90.3], type: 'sawtooth', cutoff: 300, q: 2, vol: 0.18, fadeIn: 0.35, lfo: 2.2 });
      return { set() {}, stop() { h.stop(0.6); } };
    },
  };
}
