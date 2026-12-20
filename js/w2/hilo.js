/* Lucky Chips: Hi-Lo (World 2, played with Gems). Guess if the next card is higher-or-same or
   lower-or-same. Each right guess grows the cash-out; a wrong guess loses the bet. */
import * as Hilo from '../logic/hilo.js';
import * as Lucky from '../logic/allin.js';
import { createBetPanel } from '../betpanel.js';

{
  const LC = window.LC;
  const els = {};
  let panel, round = null, roundId = null, allInRound = false, flipping = false;
  const playing = () => !!round && round.phase === 'playing' && LC.roundActive('hilo');
  const msg = (t, cls = '') => { els.msg.textContent = t; els.msg.className = `game-msg ${cls}`; };
  const save = r => ({ ...r, num: String(r.num), den: String(r.den) });
  const load = d => ({ ...d, num: BigInt(d.num), den: BigInt(d.den) });
  const cardHtml = c => (c ? `<span class="hc-face${c.red ? ' red' : ''}"><b>${Hilo.RANK_NAMES[c.r]}</b><i>${c.s}</i><em>${c.s}</em></span>` : '<span class="hc-back"></span>');

  function render() {
    els.card.innerHTML = cardHtml(round ? round.card : null);
    els.history.innerHTML = round ? round.history.map(h => `<span class="hh ${h.right ? 'ok' : 'bad'}${h.to.red ? ' red' : ''}">${Hilo.RANK_NAMES[h.to.r]}${h.to.s}</span>`).join('') : '';
    els.mult.textContent = `${round ? Hilo.multiplier(round).toFixed(2) : '1.00'}×`;
    const on = playing() && !flipping;
    for (const [btn, odds, g] of [[els.hi, els.hiOdds, 'hi'], [els.lo, els.loOdds, 'lo']]) {
      btn.disabled = !on;
      if (round && round.phase === 'playing') {
        const pct = Math.round(Hilo.chance(round.card.r, g) * 100);
        odds.textContent = `${pct}% · ${Hilo.nextMultiplier(round, g).toFixed(2)}×`;
      } else odds.textContent = '';
    }
    const bet = panel.get();
    if (playing()) {
      const can = Hilo.canCashOut(round);
      panel.setMain({ label: can ? `CASH OUT ${LC.gems(Hilo.cashOutValue(round))}` : 'CASH OUT', disabled: !can || flipping, allInDisabled: true });
      panel.lock(true);
    } else {
      panel.lock(false);
      panel.setMain({ label: 'DEAL', disabled: bet < 1n || bet > LC.state.gems, allInDisabled: false });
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
    const next = Hilo.startRound(bet);
    if (allInRound) next.shieldUpTo = Lucky.hiloShield(); // ALL IN: a wrong guess is forgiven while the cash-out is small
    const id = LC.startRound('hilo', bet, save(next));
    if (!id) { allInRound = false; return; }
    panel.remember();
    if (allInRound) LC.allIn.begin();
    round = next;
    roundId = id;
    LC.sound.play('card_deal');
    msg('Higher or lower?');
    render();
    els.card.classList.remove('flip'); void els.card.offsetWidth; els.card.classList.add('flip');
  }

  async function guess(g) {
    if (!playing() || flipping) return;
    const res = Hilo.guess(round, g);
    if (!res) return;
    LC.updateRound('hilo', save(round)); // saved before the card is shown
    flipping = true;
    render();
    els.card.innerHTML = cardHtml(round.history[round.history.length - 1].from);
    LC.sound.play('card_flip');
    els.card.classList.remove('flip'); void els.card.offsetWidth; els.card.classList.add('flip');
    await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 60 : 260));
    flipping = false;
    if (!res.right) {
      LC.fx.flashRed();
      render();
      LC.finishRound('hilo', 0n, { stage: els.stage, allIn: allInRound, lostEls: [els.card] }, roundId);
      allInRound = false;
      msg(`It was ${Hilo.RANK_NAMES[res.card.r]}`);
      render();
      return;
    }
    LC.sound.play('mines_safe', { safeCount: round.history.length });
    msg(`Right! ${round.history.length} in a row · keep going or cash out`, 'good');
    render();
  }

  function cashOut() {
    if (!round || !LC.roundActive('hilo') || !Hilo.canCashOut(round) || flipping) return;
    const payout = Hilo.cashOutValue(round);
    round.phase = 'cashed';
    LC.sound.play('cashout');
    const net = LC.finishRound('hilo', payout, { stage: els.stage, allIn: allInRound }, roundId);
    allInRound = false;
    if (net !== null) msg(`Cashed out after ${round.history.length} right`, 'good');
    render();
  }

  function finishNow() {
    if (!playing()) return;
    if (round.history.length) { flipping = false; cashOut(); }
    else { LC.finishRound('hilo', round.bet, { quiet: true }, roundId); allInRound = false; round = null; LC.allIn.stopLoops(); }
  }

  LC.hilo = {
    init() {
      els.card = LC.$('#hiloCard');
      els.history = LC.$('#hiloHistory');
      els.mult = LC.$('#hiloMult');
      els.hi = LC.$('#hiloHi');
      els.lo = LC.$('#hiloLo');
      els.hiOdds = LC.$('#hiloHiOdds');
      els.loOdds = LC.$('#hiloLoOdds');
      els.msg = LC.$('#hiloMsg');
      els.stage = LC.$('#hiloStage');
      panel = createBetPanel(LC.$('#hiloPanel'), {
        game: 'hilo', currency: 'gems', mainLabel: 'DEAL',
        onMain: () => (playing() ? cashOut() : start()),
        onAllIn: () => { if (playing()) return; allInRound = true; start(); },
        onChange: render,
      });
      els.hi.addEventListener('click', () => guess('hi'));
      els.lo.addEventListener('click', () => guess('lo'));
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('hilo', e)) return;
        if (e.key === 'ArrowUp') { e.preventDefault(); guess('hi'); }
        if (e.key === 'ArrowDown') { e.preventDefault(); guess('lo'); }
      });
      LC.on('chips', () => render());
      LC.registerScreen('hilo', {
        onShow() {
          const d = LC.roundData('hilo');
          if (d && !round) { round = load(d); roundId = LC.state.rounds.hilo.id; }
          render();
        },
        leaveWarning: () => (playing() ? (round.history.length ? `If you leave now, you cash out ${LC.gems(Hilo.cashOutValue(round))}.` : 'If you leave now, your bet is returned.') : null),
        finishNow,
      });
      LC.registerRecovery('hilo', d => {
        const r = load(d);
        if (r.phase === 'boom') return { payout: 0n, text: 'Wrong guess' };
        if (!r.history.length) return { payout: LC.big(r.bet), text: 'No guesses made' };
        return { payout: Hilo.cashOutValue(r), text: `Cashed out after ${r.history.length} right` };
      });
      render();
    },
  };
}
