/* Lucky Chips: slot machine. 3 reels, 6 symbols, center payline. */
(function () {
  'use strict';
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

  // Reel weights and payouts (× bet). Long-run return is about 96%.
  const WEIGHTS = [26, 22, 17, 14, 11, 10];
  const PAY3 = [4, 8, 15, 25, 50, 200]; // three of a kind
  const PAY2 = [2, 2, 3, 3, 4, 6]; // first two reels match
  const JACKPOT = 5;
  const BETS = [5, 10, 25, 50, 100, 250, 500, 1000];
  const REEL_MS = [1100, 1500, 1900];

  let theme = THEMES[0];
  let reelSyms = [[0, 3, 1], [2, 4, 0], [1, 5, 3]]; // [top, middle, bottom] for each reel
  let spinning = false;
  let forced = null;
  const els = {};

  const pick = () => LC.weighted(WEIGHTS);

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
    els.msg.className = 'slot-msg' + (kind ? ' ' + kind : '');
  }

  function renderBet() {
    const bet = LC.state.slots.bet;
    els.bet.textContent = LC.fmt(bet);
    els.down.disabled = spinning || bet <= BETS[0];
    els.up.disabled = spinning || bet >= BETS[BETS.length - 1];
    els.max.disabled = spinning;
    els.spin.disabled = spinning;
  }
  function setBet(v) {
    LC.state.slots.bet = v;
    LC.save();
    renderBet();
  }
  function stepBet(dir) {
    if (spinning) return;
    const bet = LC.state.slots.bet;
    let idx = BETS.indexOf(bet);
    if (idx === -1) idx = BETS.findIndex(b => b > bet) - (dir > 0 ? 1 : 0);
    const next = BETS[Math.max(0, Math.min(BETS.length - 1, idx + dir))];
    LC.audio.play('click');
    setBet(next);
  }
  function maxBet() {
    if (spinning) return;
    const affordable = BETS.filter(b => b <= LC.state.chips);
    LC.audio.play('chip');
    setBet(affordable.length ? affordable[affordable.length - 1] : BETS[0]);
  }

  function renderThemes() {
    const lvl = LC.state.level;
    els.themes.innerHTML = THEMES.map(t => {
      const locked = lvl < t.level;
      return `<button class="theme-btn${t.id === theme.id ? ' active' : ''}${locked ? ' locked' : ''}" data-theme="${t.id}" ${locked ? 'disabled' : ''}
        title="${locked ? `Reach level ${t.level} to unlock` : t.name}">
        <span class="tb-icon">${locked ? '🔒' : t.icon}</span>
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
    els.pay.innerHTML = `<h3>Paytable: ${theme.name}</h3>
      <p class="muted">Wins pay on the center line. 2 of a kind must be on reels 1 and 2. Payouts are multiples of your bet, and your bet is included.</p>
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
    if (!silent) {
      LC.audio.play('chip');
      setMsg(`${t.name} loaded. Good luck!`);
    }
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
        LC.audio.play('reelStop');
        resolve();
      }, duration);
    });
  }

  async function spin() {
    if (spinning) return;
    const bet = LC.state.slots.bet;
    if (bet > LC.state.chips) {
      setMsg(LC.state.chips >= BETS[0] ? 'Not enough chips for that bet. Lower it.' : 'You are out of chips.', 'bad');
      LC.audio.play('error');
      LC.fx.nudge(els.machine);
      return;
    }
    if (!LC.placeBet('slots', bet)) return;

    spinning = true;
    renderBet();
    els.machine.classList.remove('won');
    setMsg('Spinning…');
    LC.audio.play('spinStart');
    LC.state.stats.spins++;

    const result = forced || [pick(), pick(), pick()];
    forced = null;

    // Two high symbols on the first reels? Slow down reel 3 for suspense.
    const times = REEL_MS.slice();
    const tease = result[0] === result[1] && result[0] >= 4;
    if (tease) times[2] += 1300;

    const ticker = setInterval(() => LC.audio.play('tick'), 90);
    let stopped = 0;
    await Promise.all(times.map((ms, r) => spinReel(r, result[r], ms).then(() => {
      stopped++;
      if (stopped === 2 && tease) {
        els.reels[2].classList.add('tease');
        LC.audio.play('tease');
      }
    })));
    clearInterval(ticker);
    els.reels[2].classList.remove('tease');

    // Score the center line.
    const [a, b, c] = result;
    let mult = 0;
    let kind = 'none';
    let winners = [];
    if (a === b && b === c) {
      mult = PAY3[a];
      kind = a === JACKPOT ? 'jackpot' : 'three';
      winners = [0, 1, 2];
    } else if (a === b) {
      mult = PAY2[a];
      kind = 'pair';
      winners = [0, 1];
    }
    const payout = bet * mult;
    if (kind === 'jackpot') LC.state.stats.jackpots++;
    winners.forEach(r => els.strips[r].children[1].classList.add('win'));
    if (mult) els.machine.classList.add('won');

    const g = theme.symbols[a];
    const net = LC.settle('slots', bet, payout, { jackpot: kind === 'jackpot' });
    if (kind === 'jackpot') setMsg(`💥 JACKPOT! Three ${g} pay ${PAY3[a]}×: +${LC.fmt(net)} chips!`, 'jackpot');
    else if (kind === 'three') setMsg(`Three ${g}! ${PAY3[a]}× pays ${LC.fmt(payout)} (+${LC.fmt(net)})`, 'good');
    else if (kind === 'pair') setMsg(`Pair of ${g}: ${PAY2[a]}× pays ${LC.fmt(payout)} (+${LC.fmt(net)})`, 'good');
    else if (b === c || a === c) setMsg('So close! Pairs must start on the left reel.');
    else setMsg(['No win this time.', 'Spin again!', 'The next one could be it…'][LC.randInt(3)]);

    spinning = false;
    // Lower the bet automatically if the player can no longer cover it.
    if (LC.state.slots.bet > LC.state.chips) {
      const affordable = BETS.filter(x => x <= LC.state.chips);
      if (affordable.length) setBet(affordable[affordable.length - 1]);
    }
    renderBet();
  }

  LC.slots = {
    init() {
      els.machine = LC.$('#slotMachine');
      els.reels = LC.$$('#reels .reel');
      els.strips = LC.$$('#reels .strip');
      els.msg = LC.$('#slotMsg');
      els.bet = LC.$('#slotBet');
      els.down = LC.$('#slotBetDown');
      els.up = LC.$('#slotBetUp');
      els.max = LC.$('#slotMax');
      els.spin = LC.$('#spinBtn');
      els.themes = LC.$('#themePicker');
      els.name = LC.$('#slotThemeName');
      els.pay = LC.$('#paytable');

      if (!BETS.includes(LC.state.slots.bet)) LC.state.slots.bet = 10;
      const saved = THEMES.find(t => t.id === LC.state.slots.theme && LC.state.level >= t.level);
      applyTheme(saved ? saved.id : 'classic', true);
      renderBet();

      els.spin.addEventListener('click', spin);
      els.down.addEventListener('click', () => stepBet(-1));
      els.up.addEventListener('click', () => stepBet(1));
      els.max.addEventListener('click', maxBet);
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
      LC.registerScreen('slots', { onShow: renderThemes });

      // Console helper: LC.debug.forceSlots(5,5,5) makes the next spin a jackpot.
      LC.debug.forceSlots = (a = JACKPOT, b = a, c = a) => {
        forced = [a, b, c].map(n => Math.max(0, Math.min(5, n | 0)));
        return 'The next spin is rigged for testing: ' + forced.join(', ');
      };
    },
  };
})();
