/* Lucky Chips: slot machine screen. 3 reels, 6 symbols, center payline.
   Results and payouts come from js/logic/slots.js. */
import { CONFIG } from '../config.js';
import * as Slots from './logic/slots.js';
import { createBetPanel } from './betpanel.js';
import * as Lucky from './logic/allin.js';

{
  const LC = window.LC;

  // Symbol index 0 is the most common and lowest paying; index 5 is the jackpot.
  const THEMES = [
    { id: 'classic', name: 'Classic Fruits', level: 1, icon: '🍒', symbols: ['🍒', '🍋', '🍇', '🔔', '💎', '7'] },
    { id: 'neon', name: 'Neon Nights', level: 3, icon: '👾', symbols: ['🎲', '🎧', '🕹️', '👾', '⚡', '🌟'] },
    { id: 'ocean', name: 'Ocean Treasure', level: 5, icon: '🐬', symbols: ['🐚', '🐠', '🦀', '🐙', '🐬', '💰'] },
    { id: 'space', name: 'Cosmic Spins', level: 8, icon: '🚀', symbols: ['🌙', '☄️', '🪐', '👽', '🚀', '🌠'] },
    { id: 'royal', name: 'Royal Fortune', level: 12, icon: '👑', symbols: ['🗝️', '💍', '🏆', '🦁', '🏰', '👑'] },
    { id: 'dragon', name: 'Lucky Dragon', level: 16, icon: '🐉', symbols: ['🍊', '🎋', '🏮', '🧧', '🀄', '🐉'] },
  ];
  LC.slotThemes = THEMES;

  const PAY3 = CONFIG.SLOTS.PAY_3_OF_A_KIND;
  const PAY2 = CONFIG.SLOTS.PAY_FIRST_2;
  const JACKPOT = CONFIG.SLOTS.JACKPOT_SYMBOL;
  const REEL_MS = [1100, 1500, 1900];

  let theme = THEMES[0];
  let reelSyms = [[0, 3, 1], [2, 4, 0], [1, 5, 3]]; // [top, middle, bottom] for each reel
  let spinning = false;
  let forced = null;
  let panel = null;
  const els = {};

  const pick = () => Slots.randomSymbol();

  function symHTML(i) {
    const g = theme.symbols[i];
    const cls = (g === '7' ? ' sym-seven' : '') + (i === JACKPOT ? ' jp' : '');
    return `<div class="sym${cls}">${g}</div>`;
  }
  function smallSym(i) {
    const g = theme.symbols[i];
    return `<span class="ps${g === '7' ? ' sym-seven' : ''}">${g}</span>`;
  }

  function renderReel(r) {
    const strip = els.strips[r];
    strip.style.transition = 'none';
    strip.style.transform = 'none';
    strip.innerHTML = reelSyms[r].map(symHTML).join('');
  }
  const renderReels = () => [0, 1, 2].forEach(renderReel);

  function setMsg(text, kind = '') {
    els.msg.textContent = text;
    els.msg.className = 'game-msg' + (kind ? ' ' + kind : '');
  }

  function renderBet() {
    const bet = panel.get();
    panel.lock(spinning);
    panel.setMain({ label: 'SPIN', disabled: spinning || bet < 1n || bet > LC.state.wallet });
  }

  function renderThemes() {
    const lvl = LC.state.level;
    els.themes.innerHTML = THEMES.map(t => {
      const locked = lvl < t.level;
      return `<button class="theme-btn${t.id === theme.id ? ' active' : ''}${locked ? ' locked' : ''}" data-theme="${t.id}" ${locked ? 'disabled' : ''}
        title="${locked ? `Reach level ${t.level} to unlock` : t.name}">
        <span class="tb-icon">${locked ? LC.icon('lock', { size: 20 }) : t.icon}</span>
        <span class="tb-text"><b>${t.name}</b><small>${locked ? `Unlocks at Lv ${t.level}` : t.id === theme.id ? 'Playing' : 'Unlocked'}</small></span>
      </button>`;
    }).join('');
  }

  function renderPaytable() {
    const rows = [5, 4, 3, 2, 1, 0].map(i => {
      const s = smallSym(i);
      return `<div class="pt-row${i === JACKPOT ? ' jp' : ''}">
        <span class="pt-syms">${s}${s}${s}</span><b>${PAY3[i]}×</b>
        <span class="pt-syms">${s}${s}<span class="ps any">?</span></span><b>${PAY2[i]}×</b>
      </div>`;
    }).join('');
    els.pay.innerHTML = `<p>${theme.name}: wins pay on the center line. Two of a kind must be on reels 1 and 2. Payouts are times your bet, bet included.</p>
      <div class="pt-grid">${rows}</div>`;
  }

  function applyTheme(id, silent) {
    const t = THEMES.find(x => x.id === id);
    if (!t || LC.state.level < t.level) return;
    theme = t;
    LC.state.slots.theme = t.id;
    LC.save();
    els.machine.dataset.theme = t.id;
    els.name.textContent = t.name;
    renderReels();
    renderThemes();
    renderPaytable();
    sync3d();
    if (!silent) setMsg(`${t.name}. Good luck!`);
  }

  // Animate one reel: the strip scrolls down and lands on [top, mid, bottom].
  function spinReel(r, mid, duration) {
    return new Promise(resolve => {
      const strip = els.strips[r];
      const top = pick();
      const bot = pick();
      const filler = Array.from({ length: 16 + r * 5 }, pick);
      const seq = [top, mid, bot, ...filler, ...reelSyms[r]];
      const len = seq.length;
      strip.classList.remove('landed');
      strip.style.transition = 'none';
      strip.innerHTML = seq.map(symHTML).join('');
      strip.style.transform = `translateY(${(-(len - 3) / len) * 100}%)`;
      void strip.offsetHeight; // apply the start position before animating
      strip.classList.add('spinning');
      strip.style.transition = `transform ${duration}ms cubic-bezier(0.18, 0.62, 0.22, 1)`;
      strip.style.transform = 'translateY(0)';
      setTimeout(() => strip.classList.remove('spinning'), duration * 0.78);
      setTimeout(() => {
        reelSyms[r] = [top, mid, bot];
        renderReel(r);
        strip.classList.add('landed');
        LC.sound.play('slots_stop');
        resolve();
      }, duration);
    });
  }

  // ---- 3D (STEP 7): the scene shows the current theme's symbols and the reels at rest.
  function sync3d() {
    if (!LC.three3d.active('slots')) return;
    LC.three3d.call('slots', 'setSymbols', theme.symbols);
    LC.three3d.call('slots', 'show', reelSyms);
  }
  // The 3D spin. Each reel that stops updates the 2D state too, so switching to Low later shows the same line.
  async function spin3d(result, times, tease, cinematic, onStop) {
    const done = new Set();
    const onReelStop = r => {
      if (done.has(r)) return;
      done.add(r);
      reelSyms[r] = [pick(), result[r], pick()];
      renderReel(r);
      LC.sound.play('slots_stop');
      onStop(r);
    };
    const run = () => LC.three3d.call('slots', 'spin', { result, stops: times, tease, cinematic, onReelStop }, 20000);
    await (cinematic ? LC.cine.run('slots', els.stage, run) : run());
    [0, 1, 2].forEach(onReelStop); // any reel the scene didn't report
  }

  async function spin() {
    if (spinning) return;
    const bet = panel.get();
    if (bet < 1n || bet > LC.state.wallet) {
      setMsg(bet < 1n ? 'Tap the chips to make a bet.' : 'That bet is more than your wallet.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    // Cinematic or not is rolled first, on its own, so it never hints at the result.
    const cinematic = LC.cine.roll('slots', { allIn: allInRound });
    // The result is decided first and saved with the bet, then the reels land on it.
    const result = forced || (allInRound ? Lucky.luckySlots(bet) : Slots.spin());
    const outcome = Slots.evaluate(result, bet);
    LC.state.stats.spins++;
    const roundId = LC.startRound('slots', bet, { result, payout: outcome.payout, jackpot: outcome.kind === 'jackpot' });
    if (!roundId) {
      LC.state.stats.spins--;
      return;
    }
    forced = null;
    panel.remember();
    if (allInRound) LC.allIn.begin();

    spinning = true;
    renderBet();
    els.machine.classList.remove('won');
    setMsg('');

    // Two high symbols on the first reels? Slow down reel 3 for suspense.
    const times = REEL_MS.slice();
    const tease = result[0] === result[1] && result[0] >= 4;
    if (tease) times[2] += 1300;

    const ticker = LC.sound.loop('slots_spin');
    let stopped = 0;
    const onStop = () => {
      stopped++;
      if (stopped === 2 && allInRound) LC.allIn.reveal();
      if (stopped === 2 && tease) {
        els.reels[2].classList.add('tease');
        LC.sound.play('slots_tension');
      }
      if (stopped === 3) ticker.stop();
    };
    if (LC.three3d.active('slots')) await spin3d(result, times, tease, cinematic, onStop);
    else await Promise.all(times.map((ms, r) => spinReel(r, result[r], ms).then(onStop)));
    ticker.stop();
    els.reels[2].classList.remove('tease');

    // Score the center line.
    const [a, b, c] = result;
    const { mult, kind, winners, payout } = outcome;
    if (kind === 'jackpot') LC.state.stats.jackpots++;
    winners.forEach(r => els.strips[r].children[1].classList.add('win'));
    if (mult) els.machine.classList.add('won');
    if (winners.length) LC.three3d.call('slots', 'highlight', winners);

    const g = theme.symbols[a];
    const net = LC.finishRound('slots', payout, { jackpot: kind === 'jackpot', stage: els.stage, allIn: allInRound }, roundId);
    allInRound = false;
    if (net === null) { spinning = false; renderBet(); return; }
    // Wins get a short line. Losses get no text: the next spin is ready right away.
    if (kind === 'jackpot') setMsg(`Three ${g}: ${PAY3[a]}×`, 'gold');
    else if (kind === 'three') setMsg(`Three ${g}: ${PAY3[a]}×`, 'good');
    else if (kind === 'pair') setMsg(`Pair of ${g}: ${PAY2[a]}×`, 'good');
    else setMsg('');
    void b; void c;

    spinning = false;
    renderBet();
  }
  let allInRound = false;

  LC.slots = {
    init() {
      els.machine = LC.$('#slotMachine');
      els.reels = LC.$$('#reels .reel');
      els.strips = LC.$$('#reels .strip');
      els.msg = LC.$('#slotMsg');
      els.stage = LC.$('#slotsStage');
      els.themes = LC.$('#themePicker');
      els.name = LC.$('#slotThemeName');
      els.pay = LC.$('#paytable');

      panel = createBetPanel(LC.$('#slotsPanel'), {
        game: 'slots', mainLabel: 'SPIN',
        onMain: spin,
        onAllIn: () => { allInRound = true; spin(); },
        onChange: renderBet,
      });
      const saved = THEMES.find(t => t.id === LC.state.slots.theme && LC.state.level >= t.level);
      applyTheme(saved ? saved.id : 'classic', true);
      renderBet();
      LC.on('chips', () => { if (!spinning) renderBet(); });

      els.themes.addEventListener('click', e => {
        const btn = e.target.closest('[data-theme]');
        if (btn && !btn.disabled && !spinning) applyTheme(btn.dataset.theme);
      });
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('slots', e)) return;
        if (e.code === 'Space' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON')) {
          e.preventDefault();
          spin();
        }
      });
      LC.on('level', renderThemes);
      LC.registerScreen('slots', {
        onShow() {
          renderThemes();
          LC.three3d.mount('slots', els.stage).then(s => { if (s) sync3d(); });
        },
        onHide() { LC.three3d.unmount('slots'); },
      });

      // A spin left unfinished by a closed page pays its saved result.
      LC.registerRecovery('slots', data => {
        if (data.jackpot) LC.state.stats.jackpots++;
        return { payout: LC.big(data.payout), text: data.result.map(i => theme.symbols[i]).join(' ') };
      });

      // Console helper (this computer only): LC.debug.forceSlots(5,5,5) makes the next spin a jackpot.
      if (LC.debug) LC.debug.forceSlots = (a = JACKPOT, b = a, c = a) => {
        forced = [a, b, c].map(n => Math.max(0, Math.min(5, n | 0)));
        return 'The next spin is rigged for testing: ' + forced.join(', ');
      };
    },
  };
}
