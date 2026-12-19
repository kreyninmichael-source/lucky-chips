/* Lucky Chips: the Bank screen. Deposit (wallet -> bank) and Withdraw (bank -> wallet).
   Chips in the bank are safe: they can't be bet or lost. Not allowed during a round. */
import * as Player from './logic/player.js';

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
    $('#bankLock').textContent = busy ? `Finish your ${LC.GAMES[busy]} round first.` : 'Your rank uses wallet + bank together, so moving chips never changes it.';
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

  LC.bankUI = {
    open(m) { mode = null; open(m); },
    init() {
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
      LC.on('chips', () => { if (LC.currentScreen() === 'bank') render(); });
      LC.registerScreen('bank', { onShow: render, onHide() { mode = null; } });
    },
  };
}
