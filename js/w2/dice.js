/* Lucky Chips: Dice (World 2, played with Gems). The roll is decided first and saved with the bet;
   the number then spins and lands on it, and a marker slides along the track. */
import * as Dice from '../logic/dice.js';
import * as Lucky from '../logic/allin.js';
import { createBetPanel } from '../betpanel.js';

{
  const LC = window.LC;
  const els = {};
  let panel, busy = false, allInRound = false, roundId = null, pendingFinish = null;
  const S = () => LC.state.dice;
  const target = () => Dice.clampTarget(S().target);
  const mode = () => (S().mode === 'over' ? 'over' : 'under');
  const msg = (t, cls = '') => { els.msg.textContent = t; els.msg.className = `game-msg ${cls}`; };

  function renderInfo() {
    const t = target(), m = mode();
    els.range.value = String(t);
    const lo = m === 'under' ? 0 : t, hi = m === 'under' ? t : 100;
    els.win.style.left = `${lo}%`;
    els.win.style.width = `${hi - lo}%`;
    els.chance.textContent = `${Dice.chancePct(t, m)}%`;
    els.mult.textContent = `${Dice.multiplier(t, m)}×`;
    els.rule.textContent = `${m} ${t}.00`;
    els.mode.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    els.range.disabled = busy;
  }
  function renderButtons() {
    const bet = panel.get();
    panel.setMain({ label: 'ROLL', disabled: busy || bet < 1n || bet > LC.state.gems, allInDisabled: busy });
  }

  function finish(r, payout, id) {
    pendingFinish = null;
    const won = payout > 0n;
    els.roll.textContent = Dice.fmtRoll(r);
    els.roll.classList.toggle('win', won);
    els.roll.classList.toggle('lose', !won);
    LC.sound.play('slots_stop');
    const net = LC.finishRound('dice', payout, { stage: els.stage, allIn: allInRound, lostEls: [els.roll] }, id);
    allInRound = false;
    msg(net !== null && net > 0n ? `Rolled ${Dice.fmtRoll(r)} · ${Dice.multiplier(target(), mode())}×` : `Rolled ${Dice.fmtRoll(r)}`, won ? 'good' : '');
    busy = false;
    panel.lock(false);
    renderInfo();
    renderButtons();
  }

  async function roll() {
    if (busy) return;
    const bet = panel.get();
    if (bet < 1n || bet > LC.state.gems) {
      msg(bet < 1n ? 'Tap the chips to bet Gems.' : 'That is more Gems than you have.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    const t = target(), m = mode();
    const r = allInRound ? Lucky.luckyDice(t, m) : Dice.roll();
    const payout = Dice.payout(bet, r, t, m);
    const id = LC.startRound('dice', bet, { r, t, m, payout });
    if (!id) { allInRound = false; return; }
    roundId = id;
    panel.remember();
    busy = true;
    panel.lock(true);
    renderInfo();
    renderButtons();
    msg('');
    els.roll.classList.remove('win', 'lose');
    if (allInRound) LC.allIn.begin();
    LC.sound.play('slots_spin');
    pendingFinish = () => finish(r, payout, id);
    // The number flickers, slowing down, then lands; the marker slides to the result.
    els.ball.hidden = false;
    els.ball.style.left = `${r / 100}%`;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = still ? 150 : allInRound ? 1900 : 900;
    const t0 = performance.now();
    if (allInRound) setTimeout(() => LC.allIn.reveal(), dur * 0.5);
    await new Promise(res => {
      const step = now => {
        const k = Math.min(1, (now - t0) / dur);
        if (k < 1 && pendingFinish) {
          els.roll.textContent = Dice.fmtRoll(Math.floor(Math.random() * 10000));
          requestAnimationFrame(step);
        } else res();
      };
      requestAnimationFrame(step);
    });
    if (pendingFinish && roundId === id) pendingFinish();
  }

  LC.dice = {
    init() {
      ['roll', 'msg', 'stage'].forEach(k => { els[k] = LC.$(`#dice${k[0].toUpperCase()}${k.slice(1)}`); });
      els.range = LC.$('#diceTarget');
      els.win = LC.$('#diceWin');
      els.ball = LC.$('#diceBall');
      els.chance = LC.$('#diceChance');
      els.mult = LC.$('#diceMult');
      els.rule = LC.$('#diceRule');
      els.mode = LC.$('#diceMode');
      panel = createBetPanel(LC.$('#dicePanel'), {
        game: 'dice', currency: 'gems', mainLabel: 'ROLL',
        onMain: roll,
        onAllIn: () => { if (busy) return; allInRound = true; roll(); },
        onChange: renderButtons,
      });
      els.range.addEventListener('input', () => { if (busy) return; S().target = Dice.clampTarget(els.range.value); renderInfo(); });
      els.range.addEventListener('change', () => LC.save());
      els.mode.addEventListener('click', e => {
        const b = e.target.closest('[data-mode]');
        if (!b || busy) return;
        S().mode = b.dataset.mode;
        LC.save();
        renderInfo();
      });
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('dice', e)) return;
        if (e.code === 'Space') { e.preventDefault(); roll(); }
      });
      LC.on('chips', () => renderButtons());
      LC.registerScreen('dice', {
        onShow() { renderInfo(); renderButtons(); },
        finishNow() { if (pendingFinish) pendingFinish(); },
      });
      LC.registerRecovery('dice', d => ({ payout: LC.big(d.payout), text: `Rolled ${Dice.fmtRoll(d.r)}` }));
      renderInfo();
      renderButtons();
    },
  };
}
