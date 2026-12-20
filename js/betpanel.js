/* Lucky Chips: the bet panel, the same in every game (top to bottom):
   current bet in gold, the chip row, quick buttons (Clear, Undo, Rebet, Double, 10%, 25%, 50%, type an amount),
   then the main action button and the ALL IN button side by side.
   A game can pass its own "adapter" (Roulette does, to bet on table spots). */
import { icon } from './icons.js';

export const CHIP_VALUES = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 5000, 10000];
const LC = () => window.LC;

// The usual adapter: one bet amount per game, remembered in the save as state[game].bet.
// currency: 'chips' (the wallet) or 'gems' (World 2).
export function simpleAdapter(game, fallback = 10n, currency = 'chips') {
  const S = () => {
    const st = LC().state;
    if (!st[game]) st[game] = {};
    return st[game];
  };
  const history = [];
  const wallet = () => (currency === 'gems' ? LC().state.gems : LC().state.wallet);
  const get = () => {
    const b = LC().big(S().bet ?? fallback);
    return b < 0n ? 0n : b;
  };
  const set = v => {
    history.push(get());
    if (history.length > 100) history.shift();
    S().bet = v < 0n ? 0n : v;
    LC().save();
  };
  const fit = v => (v > wallet() ? wallet() : v);
  return {
    get,
    add(v) { if (get() + v > wallet()) return false; set(get() + v); return true; },
    clear() { set(0n); },
    undo() { if (!history.length) return false; S().bet = history.pop(); LC().save(); return true; },
    rebet() { const last = LC().big(S().lastBet ?? 0); if (last <= 0n) return false; set(fit(last)); return true; },
    double() { if (get() <= 0n) return false; set(fit(get() * 2n)); return true; },
    percent(p) { const w = wallet(); if (w <= 0n) return false; let v = (w * BigInt(p)) / 100n; if (v < 1n) v = 1n; set(v); return true; },
    setExact(v) { set(fit(v)); },
    allIn() { set(wallet()); },
    // Call when a round starts, so Rebet knows the last bet.
    remember() { S().lastBet = get(); },
    spotLabel: () => null,
    canUndo: () => history.length > 0,
    maxFor: () => wallet(),
  };
}

// opts: { game, mainLabel, onMain, onAllIn, adapter, extraHtml, currency: 'chips' | 'gems' }
export function createBetPanel(root, opts) {
  const L = LC();
  const gems = opts.currency === 'gems';
  const adapter = opts.adapter || simpleAdapter(opts.game, gems ? 1n : 10n, gems ? 'gems' : 'chips');
  const walletNow = () => (gems ? L.state.gems : L.state.wallet);
  const fmt = n => (gems ? L.gems(n) : L.money(n));
  const fmtFull = n => (gems ? L.gemsFull(n) : L.moneyFull(n));
  if (gems) root.classList.add('bp-gems');
  let locked = false;
  let mainState = { label: opts.mainLabel, disabled: false, cls: 'btn-main' };

  root.innerHTML = `
    <div class="bp-head">
      <span class="bp-label">Bet <span class="bp-spot"></span></span>
      <b class="bp-amount" data-full="">${gems ? '◆0' : '$0'}</b>
    </div>
    <div class="bp-chips">${CHIP_VALUES.map(v => `<button class="chip" data-v="${v}" aria-label="Add ${gems ? v.toLocaleString('en-US') + ' Gems' : '$' + v.toLocaleString('en-US')}">${L.chipLabel(BigInt(v))}</button>`).join('')}</div>
    <div class="bp-quick">
      <button class="btn btn-secondary" data-q="clear">${icon('x')}Clear</button>
      <button class="btn btn-secondary" data-q="undo">${icon('undo-2')}Undo</button>
      <button class="btn btn-secondary" data-q="rebet">${icon('repeat-2')}Rebet</button>
      <button class="btn btn-secondary" data-q="double">2×</button>
      <button class="btn btn-secondary" data-q="p10">10%</button>
      <button class="btn btn-secondary" data-q="p25">25%</button>
      <button class="btn btn-secondary" data-q="p50">50%</button>
      <button class="btn btn-secondary" data-q="pad" aria-label="Type an amount">${icon('pencil')}</button>
    </div>
    <div class="bp-extra">${opts.extraHtml || ''}</div>
    <div class="bp-actions">
      <button class="btn btn-main bp-main"></button>
      <button class="btn btn-allin bp-allin" title="ALL IN is lucky: the game tries a few times for a win, wins pay 25% more, and a loss gives a quarter back"><span>ALL IN</span><small class="allin-sub">LUCKY</small></button>
    </div>`;
  const $ = s => root.querySelector(s);
  const amountEl = $('.bp-amount');
  const spotEl = $('.bp-spot');
  const mainBtn = $('.bp-main');
  const allInBtn = $('.bp-allin');
  const chips = [...root.querySelectorAll('.chip')];
  const quick = Object.fromEntries([...root.querySelectorAll('[data-q]')].map(b => [b.dataset.q, b]));

  function render() {
    const wallet = walletNow();
    const bet = adapter.get();
    amountEl.textContent = fmt(bet);
    amountEl.dataset.full = fmtFull(bet);
    const spot = adapter.spotLabel();
    spotEl.innerHTML = spot ? `· <b>${spot}</b>` : '';
    chips.forEach(c => { c.disabled = locked || BigInt(c.dataset.v) > wallet; });
    quick.clear.disabled = locked || bet === 0n;
    quick.undo.disabled = locked || !adapter.canUndo();
    quick.rebet.disabled = locked;
    quick.double.disabled = locked || bet === 0n;
    ['p10', 'p25', 'p50', 'pad'].forEach(k => { quick[k].disabled = locked || wallet <= 0n; });
    mainBtn.textContent = mainState.label;
    mainBtn.className = `btn bp-main ${mainState.cls || 'btn-main'}`;
    mainBtn.disabled = !!mainState.disabled;
    allInBtn.disabled = locked || wallet <= 0n || !!mainState.allInDisabled;
  }

  // A chip flies from the row to the bet amount.
  function fly(chipEl) {
    const from = chipEl.getBoundingClientRect();
    const to = amountEl.getBoundingClientRect();
    const clone = chipEl.cloneNode(true);
    clone.classList.add('chip-fly');
    clone.style.left = from.left + 'px';
    clone.style.top = from.top + 'px';
    clone.style.width = from.width + 'px';
    clone.style.height = from.height + 'px';
    document.body.appendChild(clone);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const dur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--t-chip-fly')) || 250;
    const anim = clone.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.55)`, opacity: 0.9 },
    ], { duration: dur, easing: 'cubic-bezier(.3,.7,.3,1)' });
    anim.onfinish = () => {
      clone.remove();
      amountEl.classList.remove('bump');
      void amountEl.offsetWidth;
      amountEl.classList.add('bump');
    };
  }

  function changed() {
    render();
    if (opts.onChange) opts.onChange(adapter.get());
  }

  root.addEventListener('click', e => {
    if (locked) return;
    const chip = e.target.closest('.chip');
    if (chip) {
      const v = BigInt(chip.dataset.v);
      if (!adapter.add(v)) { L.sound.play('error'); return; }
      L.sound.play('chip_place', { value: Number(chip.dataset.v) });
      fly(chip);
      changed();
      return;
    }
    const q = e.target.closest('[data-q]');
    if (!q) return;
    const k = q.dataset.q;
    let ok = true;
    if (k === 'clear') adapter.clear();
    else if (k === 'undo') ok = adapter.undo();
    else if (k === 'rebet') ok = adapter.rebet();
    else if (k === 'double') ok = adapter.double();
    else if (k === 'p10') ok = adapter.percent(10);
    else if (k === 'p25') ok = adapter.percent(25);
    else if (k === 'p50') ok = adapter.percent(50);
    else if (k === 'pad') { numberPad(adapter, changed, gems); return; }
    if (!ok) L.sound.play('error');
    changed();
  });
  mainBtn.addEventListener('click', () => { if (!mainBtn.disabled) opts.onMain(); });
  allInBtn.addEventListener('click', () => {
    if (allInBtn.disabled) return;
    adapter.allIn();
    changed();
    opts.onAllIn();
  });
  L.on('chips', render);
  render();

  return {
    el: root,
    adapter,
    render,
    get: () => adapter.get(),
    lock(on) { locked = !!on; render(); },
    // { label, disabled, cls: 'btn-main' | 'btn-primary' ..., allInDisabled }
    setMain(state) { mainState = { ...mainState, ...state }; render(); },
    remember: () => adapter.remember && adapter.remember(),
  };
}

// The pencil button: type any whole amount up to the wallet.
function numberPad(adapter, done, gems = false) {
  const L = LC();
  const max = adapter.maxFor ? adapter.maxFor() : L.state.wallet;
  const unit = gems ? '◆' : '$';
  const full = n => (gems ? L.gemsFull(n) : L.moneyFull(n));
  let text = '';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'];
  L.modal({
    title: 'Type your bet',
    html: `<div class="numpad-display" id="npDisplay">${unit}0</div>
      <p class="numpad-hint">Up to ${full(max)}</p>
      <div class="numpad-grid">${keys.map(k => `<button class="btn btn-secondary" data-k="${k}" ${k === 'del' ? 'aria-label="Delete"' : ''}>${k === 'del' ? icon('delete') : k}</button>`).join('')}</div>`,
    buttons: [
      { label: 'Cancel', cls: 'btn-secondary' },
      { label: 'Max', cls: 'btn-secondary', onClick: () => { text = max.toString(); show(); return false; } },
      {
        label: 'OK', cls: 'btn-main', onClick: () => {
          const v = text ? BigInt(text) : 0n;
          adapter.setExact(v > max ? max : v);
          done();
        },
      },
    ],
  });
  const display = document.getElementById('npDisplay');
  function show() {
    const v = text ? BigInt(text) : 0n;
    display.textContent = full(v > max ? max : v);
  }
  document.querySelectorAll('.numpad-grid [data-k]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k;
    if (k === 'del') text = text.slice(0, -1);
    else if (text.length < 40) text = (text + k).replace(/^0+/, '');
    show();
  }));
  const onKey = e => {
    if (!L.modalOpen()) { window.removeEventListener('keydown', onKey); return; }
    if (/^[0-9]$/.test(e.key)) { text = (text + e.key).replace(/^0+/, ''); show(); }
    else if (e.key === 'Backspace') { text = text.slice(0, -1); show(); }
  };
  window.addEventListener('keydown', onKey);
}
