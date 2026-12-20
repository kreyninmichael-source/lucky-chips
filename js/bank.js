/* Lucky Chips: the Bank screen. Deposit (wallet -> bank) and Withdraw (bank -> wallet).
   Chips in the bank are safe: they can't be bet or lost. Not allowed during a round. */
import * as Player from './logic/player.js';
import * as Gems from './logic/gems.js';
import { CONFIG } from '../config.js';

{
  const LC = window.LC;
  let mode = null; // 'deposit' | 'withdraw' | null
  const $ = s => LC.$(s);
  const roundGame = () => Object.keys(LC.state.rounds || {})[0] || null;

  function render() {
    LC.renderBank();
    const busy = roundGame();
    $('#depositBtn').disabled = !!busy || LC.state.wallet <= 0n;
    $('#withdrawBtn').disabled = !!busy || LC.state.bank <= 0n;
    $('#bankLock').textContent = busy ? `Finish your ${LC.GAMES[busy] || LC.GEM_GAMES[busy]} round first.` : 'Your rank uses wallet + bank together, so moving chips never changes it.';
    $('#depositBtn').classList.toggle('active', mode === 'deposit');
    $('#withdrawBtn').classList.toggle('active', mode === 'withdraw');
    const panel = $('#bankMove');
    panel.classList.toggle('hidden', !mode || !!busy);
    if (!mode) return;
    const from = mode === 'deposit' ? LC.state.wallet : LC.state.bank;
    $('#bankMoveTitle').textContent = mode === 'deposit' ? 'Deposit into the bank' : 'Withdraw to your wallet';
    $('#bankMoveHint').textContent = mode === 'deposit' ? `From your wallet (${LC.money(from)})` : `From your bank (${LC.money(from)})`;
    panel.querySelectorAll('[data-pct]').forEach(b => { b.disabled = from <= 0n; });
  }

  function open(m) {
    mode = mode === m ? null : m;
    $('#bankErr').textContent = '';
    $('#bankAmount').value = '';
    render();
  }

  function move(amount) {
    const err = mode === 'deposit'
      ? Player.deposit(LC.state, amount, !!roundGame())
      : Player.withdraw(LC.state, amount, !!roundGame());
    if (err) {
      $('#bankErr').textContent = err;
      LC.sound.play('error');
      return;
    }
    $('#bankErr').textContent = '';
    $('#bankAmount').value = '';
    LC.sound.play(mode === 'deposit' ? 'bank_deposit' : 'bank_withdraw');
    const fromCard = mode === 'deposit' ? $('#bankWalletCard') : $('#bankVaultCard');
    const toCard = mode === 'deposit' ? $('#bankVaultCard') : $('#bankWalletCard');
    LC.fx.flyCoins(fromCard, toCard, Math.min(16, 6 + Math.round(Math.log10(Number(amount) + 1) * 2)));
    LC.afterChange();
    if ((mode === 'deposit' && LC.state.wallet <= 0n) || (mode === 'withdraw' && LC.state.bank <= 0n)) mode = null;
    render();
  }

  // ---------------------------------------------------------------- Gem exchange (V4)
  let gx = 'buy';
  const rate = () => BigInt(CONFIG.GEMS.CHIPS_PER_GEM);
  const maxGems = () => (gx === 'buy' ? LC.state.wallet / rate() : LC.state.gems);
  function renderGems() {
    $('#gxRate').textContent = `1 Gem = ${LC.moneyFull(rate())}`;
    $('#gxGems').textContent = LC.gemsFull(LC.state.gems);
    $('#gxChips').textContent = `Wallet ${LC.money(LC.state.wallet)}`;
    $('#gxMode').querySelectorAll('[data-gx]').forEach(b => b.classList.toggle('on', b.dataset.gx === gx));
    const busy = roundGame();
    $('#gxQuick').querySelectorAll('button').forEach(b => { b.disabled = !!busy || maxGems() <= 0n; });
    $('#gxGo').disabled = !!busy;
    const n = $('#gxAmount').value ? BigInt($('#gxAmount').value) : 0n;
    $('#gxHint').textContent = busy ? `Finish your ${LC.GAMES[busy] || LC.GEM_GAMES[busy]} round first.`
      : n > 0n ? (gx === 'buy' ? `${LC.gemsFull(n)} costs ${LC.moneyFull(Gems.chipsFor(n))}` : `${LC.gemsFull(n)} gives you ${LC.moneyFull(Gems.chipsFor(n))}`)
      : (gx === 'buy' ? `Your wallet buys up to ${LC.gemsFull(maxGems())}` : `Sell up to ${LC.gemsFull(maxGems())}`);
  }
  function swap(n) {
    const err = gx === 'buy' ? Gems.buy(LC.state, n, !!roundGame()) : Gems.sell(LC.state, n, !!roundGame());
    if (err) { $('#gxErr').textContent = err; LC.sound.play('error'); return; }
    $('#gxErr').textContent = '';
    $('#gxAmount').value = '';
    LC.sound.play(gx === 'buy' ? 'bank_deposit' : 'bank_withdraw');
    LC.fx.sparkleBurst && (() => { const r = $('#gxGems').getBoundingClientRect(); LC.fx.sparkleBurst(r.left + r.width / 2, r.top + r.height / 2); })();
    LC.afterChange();
    renderGems();
  }

  LC.bankUI = {
    open(m) { mode = null; open(m); },
    openGems() { const el = $('#gemExchange'); if (el) { el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } },
    init() {
      $('#gxMode').addEventListener('click', e => { const b = e.target.closest('[data-gx]'); if (!b) return; gx = b.dataset.gx; $('#gxErr').textContent = ''; renderGems(); });
      $('#gxQuick').addEventListener('click', e => {
        const b = e.target.closest('[data-gxn]');
        if (!b || b.disabled) return;
        const max = maxGems();
        const n = b.dataset.gxn === 'max' ? max : BigInt(b.dataset.gxn);
        swap(n > max ? max : n);
      });
      const gxAmt = $('#gxAmount');
      gxAmt.addEventListener('input', () => { gxAmt.value = gxAmt.value.replace(/[^0-9]/g, '').slice(0, 30); renderGems(); });
      const gxGo = () => { if (!gxAmt.value) { $('#gxErr').textContent = 'Type how many Gems first.'; return; } swap(BigInt(gxAmt.value)); };
      $('#gxGo').addEventListener('click', gxGo);
      gxAmt.addEventListener('keydown', e => { if (e.key === 'Enter') gxGo(); });
      $('#depositBtn').addEventListener('click', () => open('deposit'));
      $('#withdrawBtn').addEventListener('click', () => open('withdraw'));
      $('#bankMove').addEventListener('click', e => {
        const b = e.target.closest('[data-pct]');
        if (!b || b.disabled) return;
        const from = mode === 'deposit' ? LC.state.wallet : LC.state.bank;
        const pct = BigInt(b.dataset.pct);
        let amount = pct === 100n ? from : (from * pct) / 100n;
        if (amount < 1n && from > 0n) amount = 1n;
        move(amount);
      });
      const amountEl = $('#bankAmount');
      amountEl.addEventListener('input', () => { amountEl.value = amountEl.value.replace(/[^0-9]/g, '').slice(0, 40); });
      const go = () => {
        if (!amountEl.value) { $('#bankErr').textContent = 'Type an amount first.'; return; }
        move(BigInt(amountEl.value));
      };
      $('#bankGo').addEventListener('click', go);
      amountEl.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      LC.on('chips', () => { if (LC.currentScreen() === 'bank') { render(); renderGems(); } });
      LC.registerScreen('bank', { onShow() { render(); renderGems(); }, onHide() { mode = null; } });
    },
  };
}
