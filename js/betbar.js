/* Lucky Chips: a simple bet picker (chips + Clear) for Plinko, Mines and Crash.
   STEP 3 replaces it with the full bet panel in every game. */
export function betBar(root, { game, chips = [1n, 5n, 10n, 25n, 100n, 500n], fallback = 10n, onChange = () => {} }) {
  const LC = window.LC;
  let disabled = false;
  root.innerHTML = `
    <div class="chip-rack">${chips.map(v => `<button class="chip-btn" data-chip="${v}" aria-label="Add $${v} to bet">${v}</button>`).join('')}</div>
    <div class="betbar-row">
      <span class="betbar-amt">Bet <b>$0</b></span>
      <button class="btn btn-ghost btn-sm" data-clear>Clear</button>
    </div>`;
  const amtEl = root.querySelector('.betbar-amt b');
  const clearBtn = root.querySelector('[data-clear]');
  const chipBtns = [...root.querySelectorAll('.chip-btn')];
  if (!LC.state[game]) LC.state[game] = {};

  const get = () => LC.big(LC.state[game].bet ?? fallback);
  function set(v) {
    LC.state[game].bet = v < 0n ? 0n : v;
    LC.save();
    render();
    onChange(get());
  }
  function render() {
    const bet = get();
    const wallet = LC.state.wallet;
    amtEl.textContent = LC.money(bet);
    amtEl.title = LC.moneyFull(bet);
    clearBtn.disabled = disabled || bet === 0n;
    chipBtns.forEach(b => { b.disabled = disabled || bet + BigInt(b.dataset.chip) > wallet; });
  }
  root.addEventListener('click', e => {
    if (disabled) return;
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      const v = BigInt(chip.dataset.chip);
      if (get() + v > LC.state.wallet) { LC.audio.play('error'); return; }
      LC.audio.play('chip');
      set(get() + v);
    } else if (e.target.closest('[data-clear]')) {
      LC.audio.play('click');
      set(0n);
    }
  });
  LC.on('chips', render);
  render();
  return {
    get,
    set,
    render,
    setDisabled(d) { disabled = d; render(); },
  };
}
