/* Lucky Chips: Tower (World 2, played with Gems). Traps are placed on every floor before the first pick.
   Pick a safe door to climb a floor; the cash-out grows each floor. Hit a trap and the bet is lost. */
import { CONFIG } from '../../config.js';
import * as Tower from '../logic/tower.js';
import * as Lucky from '../logic/allin.js';
import { createBetPanel } from '../betpanel.js';

{
  const LC = window.LC;
  const els = {};
  let panel, round = null, roundId = null, allInRound = false;
  const S = () => LC.state.tower;
  const level = () => (CONFIG.TOWER.LEVELS[S().level] ? S().level : CONFIG.TOWER.DEFAULT_LEVEL);
  const playing = () => !!round && round.phase === 'playing' && LC.roundActive('tower');
  const msg = (t, cls = '') => { els.msg.textContent = t; els.msg.className = `game-msg ${cls}`; };
  const save = r => ({ ...r, traps: r.traps.map(f => [...f]) });

  function render() {
    const lv = round ? round.level : level();
    const L = CONFIG.TOWER.LEVELS[lv];
    const floors = CONFIG.TOWER.FLOORS;
    const at = round ? round.picks.length : -1;
    const ended = round && round.phase !== 'playing';
    let html = '';
    for (let f = floors - 1; f >= 0; f--) {
      const cur = playing() && f === at;
      const done = round && f < round.picks.length;
      const doors = Array.from({ length: L.doors }, (_, d) => {
        let cls = 'door', label = '';
        const isTrap = round && round.traps[f].includes(d);
        if (done && round.picks[f] === d) { cls += isTrap ? ' boom' : ' safe'; label = isTrap ? '💥' : '◆'; }
        else if (ended && isTrap && f <= at) { cls += ' trap-shown'; label = '💥'; }
        else if (ended && isTrap) { cls += ' trap-shown dim'; label = '💥'; }
        return `<button class="${cls}" data-f="${f}" data-d="${d}" ${cur ? '' : 'disabled'} aria-label="Floor ${f + 1}, door ${d + 1}">${label}</button>`;
      }).join('');
      html += `<div class="floor${cur ? ' current' : ''}${done ? ' done' : ''}" style="--doors:${L.doors}">
        <span class="floor-mult">${Tower.multiplier(lv, f + 1).toFixed(2)}×</span><div class="doors">${doors}</div></div>`;
    }
    els.grid.innerHTML = html;
    els.level.querySelectorAll('[data-level]').forEach(b => { b.classList.toggle('on', b.dataset.level === lv); b.disabled = playing(); });
    const bet = panel.get();
    if (playing()) {
      const can = Tower.canCashOut(round);
      panel.setMain({ label: can ? `CASH OUT ${LC.gems(Tower.cashOutValue(round))}` : 'CASH OUT', disabled: !can, allInDisabled: true });
      panel.lock(true);
    } else {
      panel.lock(false);
      panel.setMain({ label: 'START', disabled: bet < 1n || bet > LC.state.gems, allInDisabled: false });
    }
  }

  function start() {
    if (playing()) return;
    const bet = panel.get();
    if (bet < 1n || bet > LC.state.gems) {
      msg(bet < 1n ? 'Tap the chips to bet Gems.' : 'That is more Gems than you have.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    const next = Tower.startRound(bet, level());
    if (allInRound) next.shieldUpTo = Lucky.towerShield(); // ALL IN: no trap while the cash-out is small
    const id = LC.startRound('tower', bet, save(next));
    if (!id) { allInRound = false; return; }
    panel.remember();
    if (allInRound) LC.allIn.begin();
    round = next;
    roundId = id;
    LC.sound.play('chip_place', { value: 100 });
    msg('Pick a door on the bottom floor');
    render();
  }

  function pick(d) {
    if (!playing()) return;
    const f = round.picks.length;
    const res = Tower.pick(round, d);
    if (!res) return;
    if (res === 'boom') {
      LC.sound.play('mines_boom');
      LC.fx.flashRed();
      LC.fx.shake('big');
      render();
      LC.finishRound('tower', 0n, { stage: els.stage, allIn: allInRound }, roundId);
      allInRound = false;
      msg(`Trap on floor ${f + 1}`);
      render();
      return;
    }
    LC.sound.play('mines_safe', { safeCount: round.picks.length });
    LC.updateRound('tower', save(round));
    if (round.phase === 'top') { msg('You reached the top!', 'good'); cashOut(); return; }
    msg(`Floor ${round.picks.length} · ${Tower.multiplier(round.level, round.picks.length).toFixed(2)}× · keep climbing or cash out`);
    render();
  }

  function cashOut() {
    if (!round || !LC.roundActive('tower') || !Tower.canCashOut(round)) return;
    const payout = Tower.cashOutValue(round);
    const floors = round.picks.length;
    round.phase = round.phase === 'top' ? 'top' : 'cashed';
    LC.sound.play('cashout');
    const net = LC.finishRound('tower', payout, { stage: els.stage, allIn: allInRound }, roundId);
    allInRound = false;
    if (net !== null && round.phase !== 'top') msg(`Cashed out on floor ${floors}`, 'good');
    round = { ...round, phase: round.phase === 'top' ? 'top' : 'cashed' };
    render();
  }

  // Leaving mid-round: cash out what you climbed, or get the bet back if you haven't picked yet.
  function finishNow() {
    if (!playing()) return;
    if (round.picks.length) cashOut();
    else { LC.finishRound('tower', round.bet, { quiet: true }, roundId); allInRound = false; round = null; LC.allIn.stopLoops(); }
  }

  LC.tower = {
    init() {
      els.grid = LC.$('#towerGrid');
      els.level = LC.$('#towerLevel');
      els.msg = LC.$('#towerMsg');
      els.stage = LC.$('#towerStage');
      panel = createBetPanel(LC.$('#towerPanel'), {
        game: 'tower', currency: 'gems', mainLabel: 'START',
        onMain: () => (playing() ? cashOut() : start()),
        onAllIn: () => { if (playing()) return; allInRound = true; start(); },
        onChange: render,
      });
      els.grid.addEventListener('click', e => {
        const b = e.target.closest('.door');
        if (!b || b.disabled) return;
        pick(Number(b.dataset.d));
      });
      els.level.addEventListener('click', e => {
        const b = e.target.closest('[data-level]');
        if (!b || playing()) return;
        S().level = b.dataset.level;
        round = null;
        LC.save();
        render();
      });
      LC.on('chips', () => render());
      LC.registerScreen('tower', {
        onShow() {
          // A round saved in this session continues where it was.
          const d = LC.roundData('tower');
          if (d && !round) { round = { ...d, traps: d.traps.map(f => [...f]) }; roundId = LC.state.rounds.tower.id; }
          render();
        },
        leaveWarning: () => (playing() ? (round.picks.length ? `If you leave now, you cash out ${LC.gems(Tower.cashOutValue(round))}.` : 'If you leave now, your bet is returned.') : null),
        finishNow,
      });
      LC.registerRecovery('tower', d => {
        if (d.phase === 'boom') return { payout: 0n, text: 'You hit a trap' };
        if (!d.picks.length) return { payout: LC.big(d.bet), text: 'No floors climbed' };
        const [n, den] = Tower.multiplierFraction(d.level, d.picks.length);
        return { payout: (LC.big(d.bet) * n) / den, text: `Cashed out on floor ${d.picks.length}` };
      });
      render();
    },
  };
}
