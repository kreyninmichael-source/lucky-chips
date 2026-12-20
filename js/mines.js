/* Lucky Chips: Mines screen (simple 2D version; 3D comes in STEP 7).
   All mines are placed by js/logic/mines.js BEFORE the first tap. Every tap is saved,
   so a refresh cashes out what you have found (or returns the bet if you found nothing yet). */
import { CONFIG } from '../config.js';
import * as Mines from './logic/mines.js';
import { createBetPanel } from './betpanel.js';
import * as Lucky from './logic/allin.js';

{
  const LC = window.LC;
  const els = {};
  let panel;
  let allInRound = false;
  let round = null;
  let roundId = null;
  // 3D (STEP 7)
  let cineRound = false; // this round's first tap is cinematic
  let anim3d = Promise.resolve(); // the tile flip playing now
  let revealing = false; // no taps while a tile is flipping in 3D
  const in3d = () => LC.three3d.active('mines');
  function reveal3d(i, gem) {
    if (!in3d()) return;
    const cinematic = cineRound;
    cineRound = false;
    revealing = true;
    const run = () => LC.three3d.apply('mines', 'reveal', [i, { gem, cinematic }]);
    anim3d = (cinematic ? LC.cine.run('mines', els.stage, run) : run()).finally(() => { revealing = false; render(); });
  }
  // Sounds and flashes wait for the 3D flip, so a slow cinematic flip never gives the result away early.
  const after3d = fn => (in3d() ? anim3d.then(fn) : fn());
  function sync3d() {
    if (!in3d()) return;
    LC.three3d.call('mines', 'reset');
    if (round && round.revealed.length) round.revealed.forEach(i => LC.three3d.apply('mines', 'reveal', [i, { gem: true, cinematic: false }]));
  }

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
    els.msg.className = 'game-msg' + (kind ? ' ' + kind : '');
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
    const bet = panel.get();
    panel.lock(on);
    if (on) panel.setMain({ label: found ? `CASH OUT ${LC.money(Mines.cashOutValue(round))}` : 'CASH OUT', disabled: !Mines.canCashOut(round), allInDisabled: true });
    else panel.setMain({ label: 'START', disabled: bet < 1n || bet > LC.state.wallet, allInDisabled: false });
    els.tiles.forEach(t => { t.disabled = !on || t.classList.contains('gem'); });
    if (in3d()) LC.three3d.call('mines', 'setEnabled', on && !revealing && round.phase === 'playing');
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
    if (in3d()) {
      const mines = [...round.minePositions];
      const opened = [...round.revealed];
      anim3d.then(() => LC.three3d.call('mines', 'revealAll', { mines, opened }));
    }
  }

  function start() {
    if (playing()) return;
    const bet = panel.get();
    if (bet < 1n || bet > LC.state.wallet) {
      msg(bet < 1n ? 'Tap the chips to make a bet.' : 'That bet is more than your wallet.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    // Cinematic or not is rolled first, on its own, before the mines are placed.
    cineRound = LC.cine.roll('mines', { allIn: allInRound });
    const next = Mines.startRound(bet, count());
    if (allInRound) next.shieldUpTo = Lucky.minesShield(); // ALL IN: no boom while the cash-out is small
    const id = LC.startRound('mines', bet, save(next));
    if (!id) { allInRound = false; return; }
    panel.remember();
    if (allInRound) LC.allIn.begin();
    round = next;
    roundId = id;
    resetTiles();
    if (in3d()) LC.three3d.call('mines', 'reset');
    LC.sound.play('chip_place', { value: 100 });
    msg('Tap a tile to find a gem');
    render();
  }

  function tap(i) {
    if (!playing() || round.phase !== 'playing' || revealing) return;
    const res = Mines.reveal(round, i);
    if (!res) return;
    const tile = els.tiles[i];
    reveal3d(i, res !== 'boom'); // the result is already decided; the 3D tile flips to show it
    if (res === 'boom') {
      tile.classList.add('boom');
      tile.textContent = '💥';
      after3d(() => {
        LC.sound.play('mines_boom');
        LC.fx.flashRed();
        LC.fx.shake('big');
      });
      revealAll();
      noteGems(round.revealed.length - 1, false);
      LC.finishRound('mines', 0n, { stage: els.stage, allIn: allInRound, extra: { gems: round.revealed.length - 1 } }, roundId);
      allInRound = false;
      msg('');
      render();
      return;
    }
    tile.classList.add('gem');
    tile.textContent = '💎';
    const safeCount = round.revealed.length;
    after3d(() => {
      LC.sound.play('mines_safe', { safeCount });
      const r = (in3d() ? els.stage.querySelector('.three-host') : tile).getBoundingClientRect();
      if (!in3d()) LC.fx.sparkleBurst(r.left + r.width / 2, r.top + r.height / 2);
    });
    LC.updateRound('mines', save(round));
    if (round.phase === 'cleared') {
      msg('You found every gem!', 'good');
      cashOut();
      return;
    }
    msg(`${round.revealed.length} gem${round.revealed.length === 1 ? '' : 's'} · keep going or cash out`);
    render();
  }

  // For achievements: most gems in one round, and rounds where every gem was found.
  function noteGems(gems, cleared) {
    const st = LC.state.stats;
    st.maxGemsRound = Math.max(st.maxGemsRound || 0, gems);
    if (cleared) st.minesClears = (st.minesClears || 0) + 1;
  }

  function cashOut() {
    if (!playing() || !Mines.canCashOut(round)) return;
    const found = round.revealed.length;
    const payout = Mines.cashOut(round);
    if (payout === null) return;
    revealAll();
    LC.sound.play('cashout');
    noteGems(found, found === Mines.safeTilesTotal(round));
    const net = LC.finishRound('mines', payout, { stage: els.stage, allIn: allInRound, extra: { gems: found } }, roundId);
    allInRound = false;
    if (net !== null) msg(`Cashed out after ${found} gem${found === 1 ? '' : 's'}`, 'good');
    render();
  }

  // Leaving mid-round: cash out what you found, or get the bet back if you found nothing yet.
  function finishNow() {
    if (!playing()) return;
    if (round.revealed.length) cashOut();
    else {
      round.phase = 'cashed';
      revealAll();
      LC.finishRound('mines', round.bet, { quiet: true }, roundId);
      allInRound = false;
      msg('Round ended. Your bet was returned.');
      render();
    }
  }

  function setCount(d) {
    if (playing()) return;
    LC.state.mines.count = Math.max(CONFIG.MINES.MIN_MINES, Math.min(CONFIG.MINES.MAX_MINES, count() + d));
    LC.save();
    render();
  }

  LC.mines = {
    init() {
      if (!LC.state.mines) LC.state.mines = {};
      els.grid = LC.$('#mnGrid');
      els.msg = LC.$('#mnMsg');
      els.stage = LC.$('#minesStage');
      els.count = LC.$('#mnCount');
      els.less = LC.$('#mnLess');
      els.more = LC.$('#mnMore');
      els.next = LC.$('#mnNext');
      els.value = LC.$('#mnValue');
      els.grid.innerHTML = Array.from({ length: CONFIG.MINES.TILES }, (_, i) => `<button class="mtile" data-i="${i}" aria-label="Tile ${i + 1}"></button>`).join('');
      els.tiles = LC.$$('.mtile', els.grid);
      panel = createBetPanel(LC.$('#minesPanel'), {
        game: 'mines', mainLabel: 'START',
        onMain: () => (playing() ? cashOut() : start()),
        onAllIn: () => { if (playing()) return; allInRound = true; start(); },
        onChange: () => render(),
      });

      els.grid.addEventListener('click', e => {
        const t = e.target.closest('.mtile');
        if (t) tap(Number(t.dataset.i));
      });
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
        onShow() {
          render();
          LC.three3d.mount('mines', els.stage).then(sc => {
            if (!sc) return;
            LC.three3d.call('mines', 'setup');
            LC.three3d.call('mines', 'onTap', i => tap(i));
            sync3d();
            render();
          });
        },
        onHide() { LC.three3d.unmount('mines'); },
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
