/* Lucky Chips: Mines screen (simple 2D version; 3D comes in STEP 7).
   All mines are placed by js/logic/mines.js BEFORE the first tap. Every tap is saved,
   so a refresh cashes out what you have found (or returns the bet if you found nothing yet). */
import { CONFIG } from '../config.js';
import * as Mines from './logic/mines.js';
import { betBar } from './betbar.js';

{
  const LC = window.LC;
  const els = {};
  let bar;
  let round = null;
  let roundId = null;

  const count = () => {
    const c = Number(LC.state.mines && LC.state.mines.count) || CONFIG.MINES.DEFAULT_MINES;
    return Math.max(CONFIG.MINES.MIN_MINES, Math.min(CONFIG.MINES.MAX_MINES, c));
  };
  const playing = () => !!round && (round.phase === 'playing' || round.phase === 'cleared') && LC.roundActive('mines');
  const save = r => ({ ...r, minePositions: [...r.minePositions] });
  const load = d => ({ ...d, minePositions: new Set(d.minePositions) });
  const fmtX = x => (Math.floor(x * 100) / 100).toFixed(2) + '×';

  function msg(text, kind = '') {
    els.msg.textContent = text;
    els.msg.className = 'r-msg' + (kind ? ' ' + kind : '');
  }

  function render() {
    const on = playing();
    const mines = on ? round.mines : count();
    const found = on ? round.revealed.length : 0;
    els.count.textContent = mines;
    els.less.disabled = on || mines <= CONFIG.MINES.MIN_MINES;
    els.more.disabled = on || mines >= CONFIG.MINES.MAX_MINES;
    els.next.textContent = found < CONFIG.MINES.TILES - mines ? fmtX(Mines.multiplier(mines, found + 1)) : '—';
    els.value.textContent = on && found ? LC.money(Mines.cashOutValue(round)) : '$0';
    els.start.classList.toggle('hidden', on);
    els.cash.classList.toggle('hidden', !on);
    els.cash.disabled = !on || !Mines.canCashOut(round);
    els.cash.textContent = on && found ? `CASH OUT ${LC.money(Mines.cashOutValue(round))}` : 'CASH OUT';
    els.start.disabled = bar.get() < 1n || bar.get() > LC.state.wallet;
    bar.setDisabled(on);
    els.tiles.forEach(t => { t.disabled = !on || t.classList.contains('gem'); });
  }

  function resetTiles() {
    els.tiles.forEach(t => {
      t.className = 'mtile';
      t.textContent = '';
    });
  }
  // Show every tile at the end of a round.
  function revealAll() {
    els.tiles.forEach((t, i) => {
      if (t.classList.contains('gem') || t.classList.contains('boom')) return;
      t.classList.add('ghost');
      t.textContent = round.minePositions.has(i) ? '💣' : '💎';
    });
  }

  function start() {
    if (playing()) return;
    const bet = bar.get();
    if (bet < 1n || bet > LC.state.wallet) {
      msg(bet < 1n ? 'Tap the chips to pick a bet first.' : 'That bet is more than your wallet.', 'bad');
      LC.audio.play('error');
      return;
    }
    const next = Mines.startRound(bet, count());
    const id = LC.startRound('mines', bet, save(next));
    if (!id) return;
    round = next;
    roundId = id;
    resetTiles();
    LC.audio.play('chip');
    msg(`${round.mines} mines are hidden. Tap a tile to find a gem!`);
    render();
  }

  function tap(i) {
    if (!playing() || round.phase !== 'playing') return;
    const res = Mines.reveal(round, i);
    if (!res) return;
    const tile = els.tiles[i];
    if (res === 'boom') {
      tile.classList.add('boom');
      tile.textContent = '💥';
      LC.audio.play('lose');
      LC.fx.shake();
      revealAll();
      LC.finishRound('mines', 0n, {}, roundId);
      msg('Boom! You hit a mine.', 'bad');
      render();
      return;
    }
    tile.classList.add('gem');
    tile.textContent = '💎';
    LC.audio.play('coin');
    LC.updateRound('mines', save(round));
    if (round.phase === 'cleared') {
      msg('You found every gem!', 'good');
      cashOut();
      return;
    }
    msg(`${round.revealed.length} gem${round.revealed.length === 1 ? '' : 's'} found. Keep going or cash out!`);
    render();
  }

  function cashOut() {
    if (!playing() || !Mines.canCashOut(round)) return;
    const found = round.revealed.length;
    const payout = Mines.cashOut(round);
    if (payout === null) return;
    revealAll();
    const net = LC.finishRound('mines', payout, {}, roundId);
    if (net !== null) msg(`Cashed out ${LC.money(payout)} after ${found} gem${found === 1 ? '' : 's'} (+${LC.money(net)})`, 'good');
    render();
  }

  // Leaving mid-round: cash out what you found, or get the bet back if you found nothing yet.
  function finishNow() {
    if (!playing()) return;
    if (round.revealed.length) cashOut();
    else {
      round.phase = 'cashed';
      revealAll();
      LC.finishRound('mines', round.bet, {}, roundId);
      msg('Round ended. Your bet was returned.');
      render();
    }
  }

  function setCount(d) {
    if (playing()) return;
    LC.state.mines.count = Math.max(CONFIG.MINES.MIN_MINES, Math.min(CONFIG.MINES.MAX_MINES, count() + d));
    LC.save();
    LC.audio.play('click');
    render();
  }

  LC.mines = {
    init() {
      if (!LC.state.mines) LC.state.mines = {};
      els.grid = LC.$('#mnGrid');
      els.msg = LC.$('#mnMsg');
      els.start = LC.$('#mnStart');
      els.cash = LC.$('#mnCash');
      els.count = LC.$('#mnCount');
      els.less = LC.$('#mnLess');
      els.more = LC.$('#mnMore');
      els.next = LC.$('#mnNext');
      els.value = LC.$('#mnValue');
      els.grid.innerHTML = Array.from({ length: CONFIG.MINES.TILES }, (_, i) => `<button class="mtile" data-i="${i}" aria-label="Tile ${i + 1}"></button>`).join('');
      els.tiles = LC.$$('.mtile', els.grid);
      bar = betBar(LC.$('#mnBet'), { game: 'mines', onChange: () => render() });

      els.grid.addEventListener('click', e => {
        const t = e.target.closest('.mtile');
        if (t) tap(Number(t.dataset.i));
      });
      els.start.addEventListener('click', start);
      els.cash.addEventListener('click', cashOut);
      els.less.addEventListener('click', () => setCount(-1));
      els.more.addEventListener('click', () => setCount(1));
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('mines', e)) return;
        if (e.code === 'Space' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON')) {
          e.preventDefault();
          if (playing()) cashOut();
          else start();
        }
      });
      LC.on('chips', () => render());
      LC.registerScreen('mines', {
        onShow: render,
        leaveWarning: () => (playing()
          ? (round.revealed.length ? `If you leave now, you cash out ${LC.money(Mines.cashOutValue(round))}.` : 'If you leave now, the round ends and your bet is returned.')
          : null),
        finishNow,
      });
      // A round left unfinished by a closed page: cash out what was found, or return the bet.
      LC.registerRecovery('mines', data => {
        const r = load(data);
        const found = r.revealed.length;
        if (r.phase === 'boom') return { payout: 0n, text: 'You hit a mine' };
        if (!found) return { payout: r.bet, text: 'No tiles opened' };
        return { payout: Mines.cashOutValue(r), text: `Cashed out after ${found} gem${found === 1 ? '' : 's'}` };
      });
      render();
    },
  };
}
