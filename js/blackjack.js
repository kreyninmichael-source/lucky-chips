/* Lucky Chips: blackjack. 6-deck shoe, dealer stands on all 17s, blackjack pays 3:2. */
(function () {
  'use strict';
  const LC = window.LC;

  const SUITS = [
    { s: '♠', red: false }, { s: '♥', red: true }, { s: '♦', red: true }, { s: '♣', red: false },
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const DECKS = 6;
  const RESHUFFLE_AT = Math.floor(DECKS * 52 * 0.25);
  const CHIPS = [5, 10, 25, 100, 500];

  let shoe = [];
  let phase = 'bet'; // bet | dealing | player | dealer | done
  let busy = false;
  let bet = 25; // chips chosen for the next hand
  let wager = 0; // chips riding on the current hand
  let doubled = false;
  let player = [];
  let dealer = [];
  const els = {};

  // ------------------------------------------------------------ cards
  function newShoe() {
    shoe = [];
    for (let d = 0; d < DECKS; d++) {
      for (const su of SUITS) for (const r of RANKS) shoe.push({ r, s: su.s, red: su.red });
    }
    for (let i = shoe.length - 1; i > 0; i--) {
      const j = LC.randInt(i + 1);
      [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
    }
  }
  const draw = () => shoe.pop();
  const cardValue = c => (c.r === 'A' ? 11 : c.r === 'J' || c.r === 'Q' || c.r === 'K' ? 10 : Number(c.r));
  function handValue(cards) {
    let total = 0;
    let aces = 0;
    for (const c of cards) {
      total += cardValue(c);
      if (c.r === 'A') aces++;
    }
    while (total > 21 && aces) {
      total -= 10;
      aces--;
    }
    return { total, soft: aces > 0 };
  }
  const isBlackjack = cards => cards.length === 2 && handValue(cards).total === 21;

  function cardEl(c) {
    const el = document.createElement('div');
    el.className = 'card facedown deal' + (c.red ? ' red' : '');
    el.innerHTML = `<div class="card-inner">
      <div class="card-face card-front">
        <span class="c-corner tl">${c.r}<br>${c.s}</span>
        <span class="c-pip">${c.s}</span>
        <span class="c-corner br">${c.r}<br>${c.s}</span>
      </div>
      <div class="card-face card-back"></div>
    </div>`;
    el.setAttribute('aria-label', c.r + c.s);
    return el;
  }

  // Slide a card from the shoe to a hand, then flip it face up (unless it's the hole card).
  async function dealTo(hand, handEl, faceDown = false) {
    const c = draw();
    c.hidden = faceDown;
    hand.push(c);
    const el = cardEl(c);
    c.el = el;
    handEl.appendChild(el);
    const sr = els.shoe.getBoundingClientRect();
    const cr = el.getBoundingClientRect();
    el.style.setProperty('--dx', sr.left - cr.left + 'px');
    el.style.setProperty('--dy', sr.top - cr.top + 'px');
    LC.audio.play('deal');
    await LC.sleep(320);
    if (!faceDown) {
      el.classList.remove('facedown');
      LC.audio.play('flip');
      await LC.sleep(200);
    }
    renderValues();
  }

  async function revealHole() {
    const hole = dealer.find(c => c.hidden);
    if (!hole) return;
    await LC.sleep(250);
    hole.hidden = false;
    hole.el.classList.remove('facedown');
    LC.audio.play('flip');
    renderValues();
    await LC.sleep(450);
  }

  async function clearTable() {
    const cards = els.table.querySelectorAll('.card');
    if (cards.length) {
      cards.forEach(c => c.classList.add('collect'));
      await LC.sleep(280);
    }
    els.player.innerHTML = '';
    els.dealer.innerHTML = '';
    player = [];
    dealer = [];
    renderValues();
  }

  // ------------------------------------------------------------ display
  function showValue(el, cards) {
    const visible = cards.filter(c => !c.hidden);
    el.classList.remove('bust', 'bj');
    if (!visible.length) {
      el.textContent = '';
      return;
    }
    const v = handValue(visible);
    if (visible.length === cards.length && isBlackjack(cards)) {
      el.textContent = 'Blackjack';
      el.classList.add('bj');
    } else if (v.total > 21) {
      el.textContent = `${v.total} Bust`;
      el.classList.add('bust');
    } else if (v.soft && v.total < 21 && phase === 'player' && cards === player) {
      el.textContent = `${v.total - 10} / ${v.total}`;
    } else {
      el.textContent = String(v.total);
    }
  }
  function renderValues() {
    showValue(els.playerValue, player);
    showValue(els.dealerValue, dealer);
  }

  function msg(text, kind = '') {
    els.msg.textContent = text;
    els.msg.className = 'bj-msg' + (kind ? ' ' + kind : '');
    if (kind) {
      void els.msg.offsetWidth;
      els.msg.classList.add('pop');
    }
  }

  function renderStack(amount) {
    els.betAmt.textContent = LC.fmt(amount);
    const chips = [];
    let left = amount;
    for (const v of [500, 100, 25, 10, 5]) {
      while (left >= v && chips.length < 8) {
        chips.push(v);
        left -= v;
      }
    }
    els.stack.innerHTML = chips
      .map((v, i) => `<span class="stack-chip" data-chip="${v}" style="bottom:${i * 4}px;animation-delay:${i * 30}ms"></span>`)
      .join('');
  }

  function renderStreak() {
    const s = LC.state.stats.bjStreak;
    els.streak.classList.toggle('hidden', s < 2);
    els.streak.textContent = `🔥 ${s} wins in a row`;
  }

  function renderControls() {
    const betting = phase === 'bet' || phase === 'done';
    const chips = LC.state.chips;
    els.betPhase.classList.toggle('hidden', !betting);
    els.playPhase.classList.toggle('hidden', betting);
    els.deal.disabled = busy || bet < LC.config.minBet || bet > chips;
    els.clear.disabled = busy || bet === 0;
    els.chipBtns.forEach(b => { b.disabled = busy || bet + Number(b.dataset.chip) > chips; });
    els.hit.disabled = busy || phase !== 'player';
    els.stand.disabled = busy || phase !== 'player';
    els.dbl.disabled = busy || phase !== 'player' || player.length !== 2 || chips < wager;
    if (betting) renderStack(bet);
  }

  // The next bet is the player's usual bet (saved), trimmed to what they can afford.
  // After a refill it springs back to the usual amount.
  function fitBet() {
    const preferred = Math.max(0, Math.floor(Number(LC.state.blackjack.bet) || 0));
    bet = Math.min(preferred, Math.floor(LC.state.chips / 5) * 5);
  }

  // ------------------------------------------------------------ actions
  function addChip(v) {
    if (busy || (phase !== 'bet' && phase !== 'done')) return;
    if (bet + v > LC.state.chips) {
      LC.audio.play('error');
      msg('Not enough chips for that.', 'bad');
      return;
    }
    bet += v;
    LC.state.blackjack.bet = bet;
    LC.save();
    LC.audio.play('chip');
    renderControls();
  }
  function clearBet() {
    if (busy || (phase !== 'bet' && phase !== 'done')) return;
    bet = 0;
    LC.state.blackjack.bet = 0;
    LC.save();
    LC.audio.play('click');
    renderControls();
  }

  async function deal() {
    if (busy || (phase !== 'bet' && phase !== 'done')) return;
    if (bet < LC.config.minBet) {
      msg('Tap the chips to place a bet first.', 'bad');
      LC.audio.play('error');
      return;
    }
    const amount = bet;
    busy = true; // set before placeBet so the chip listener leaves `bet` alone
    if (amount > LC.state.chips || !LC.placeBet('blackjack', amount)) {
      busy = false;
      msg('Not enough chips for that bet.', 'bad');
      LC.audio.play('error');
      return;
    }
    wager = amount;
    doubled = false;
    phase = 'dealing';
    renderControls();
    renderStack(wager);
    msg('');
    els.table.querySelectorAll('.card.win').forEach(c => c.classList.remove('win'));
    await clearTable();

    if (shoe.length < RESHUFFLE_AT) {
      newShoe();
      LC.toast({ icon: '🔀', title: 'New shoe', text: 'The dealer shuffled 6 fresh decks.' });
      await LC.sleep(300);
    }

    await dealTo(player, els.player);
    await dealTo(dealer, els.dealer);
    await dealTo(player, els.player);
    await dealTo(dealer, els.dealer, true);

    // The dealer checks for blackjack straight away.
    const pBJ = isBlackjack(player);
    const dBJ = isBlackjack(dealer);
    if (pBJ || dBJ) {
      await revealHole();
      if (pBJ && dBJ) return finish('push', 'Both have blackjack. Push.');
      if (pBJ) return finish('blackjack', 'BLACKJACK! Pays 3 to 2');
      return finish('lose', 'Dealer has blackjack.');
    }
    phase = 'player';
    busy = false;
    renderValues();
    renderControls();
    msg('Hit, stand or double?');
  }

  async function hit() {
    if (busy || phase !== 'player') return;
    busy = true;
    renderControls();
    await dealTo(player, els.player);
    const v = handValue(player).total;
    if (v > 21) return finish('lose', `Bust with ${v}.`);
    busy = false;
    if (v === 21) return stand();
    renderControls();
  }

  async function stand() {
    if (busy || phase !== 'player') return;
    busy = true;
    phase = 'dealer';
    renderControls();
    await dealerTurn();
  }

  async function doubleDown() {
    if (busy || phase !== 'player' || player.length !== 2) return;
    busy = true;
    if (LC.state.chips < wager || !LC.placeBet('blackjack', wager)) {
      busy = false;
      msg('Not enough chips to double.', 'bad');
      LC.audio.play('error');
      return;
    }
    wager *= 2;
    doubled = true;
    LC.audio.play('chip');
    renderStack(wager);
    renderControls();
    msg('Doubled! One card only…');
    await dealTo(player, els.player);
    const v = handValue(player).total;
    if (v > 21) return finish('lose', `Doubled and bust with ${v}.`);
    phase = 'dealer';
    await dealerTurn();
  }

  async function dealerTurn() {
    renderValues();
    await revealHole();
    while (handValue(dealer).total < 17) {
      await LC.sleep(350);
      await dealTo(dealer, els.dealer);
    }
    const d = handValue(dealer).total;
    const p = handValue(player).total;
    if (d > 21) return finish('win', `Dealer busts with ${d}. You win!`);
    if (p > d) return finish('win', `${p} beats ${d}. You win!`);
    if (p < d) return finish('lose', `Dealer wins with ${d}.`);
    return finish('push', `Push: both have ${p}.`);
  }

  function finish(outcome, text) {
    let payout = 0;
    if (outcome === 'blackjack') payout = wager + Math.floor(wager * 1.5);
    else if (outcome === 'win') payout = wager * 2;
    else if (outcome === 'push') payout = wager;

    const st = LC.state.stats;
    const won = outcome === 'win' || outcome === 'blackjack';
    if (won) {
      st.bjStreak++;
      st.bjBestStreak = Math.max(st.bjBestStreak, st.bjStreak);
    } else if (outcome === 'lose') {
      st.bjStreak = 0;
    }
    if (outcome === 'blackjack') st.blackjacks++;
    if (doubled && won) st.doubleWins++;
    if (won) player.forEach(c => c.el.classList.add('win'));
    // Always show the dealer's hole card at the end of a hand (e.g. after a player bust).
    dealer.forEach(c => {
      if (!c.hidden) return;
      c.hidden = false;
      c.el.classList.remove('facedown');
      LC.audio.play('flip');
    });

    phase = 'done';
    const net = LC.settle('blackjack', wager, payout, { celebrate: outcome === 'blackjack' });
    if (net > 0) msg(`${text} +${LC.fmt(net)}`, outcome === 'blackjack' ? 'gold' : 'good');
    else if (net < 0) msg(`${text} −${LC.fmt(-net)}`, 'bad');
    else msg(`${text} Your bet is returned.`, 'good');

    busy = false;
    fitBet();
    LC.save();
    renderValues();
    renderStreak();
    renderControls();
  }

  // ------------------------------------------------------------ setup
  LC.blackjack = {
    init() {
      els.table = LC.$('#bjTable');
      els.shoe = LC.$('#bjShoe');
      els.player = LC.$('#playerHand');
      els.dealer = LC.$('#dealerHand');
      els.playerValue = LC.$('#playerValue');
      els.dealerValue = LC.$('#dealerValue');
      els.msg = LC.$('#bjMsg');
      els.stack = LC.$('#bjStack');
      els.betAmt = LC.$('#bjBetAmt');
      els.streak = LC.$('#bjStreak');
      els.betPhase = LC.$('#bjBetPhase');
      els.playPhase = LC.$('#bjPlayPhase');
      els.deal = LC.$('#bjDeal');
      els.clear = LC.$('#bjClear');
      els.hit = LC.$('#bjHit');
      els.stand = LC.$('#bjStand');
      els.dbl = LC.$('#bjDouble');

      const rack = LC.$('#bjChips');
      rack.innerHTML = CHIPS.map(v => `<button class="chip-btn" data-chip="${v}" aria-label="Add ${v} to bet">${v}</button>`).join('');
      els.chipBtns = LC.$$('.chip-btn', rack);
      rack.addEventListener('click', e => {
        const b = e.target.closest('[data-chip]');
        if (b) addChip(Number(b.dataset.chip));
      });

      newShoe();
      fitBet();
      msg('Place your bet and press Deal');
      renderStreak();
      renderControls();

      els.deal.addEventListener('click', deal);
      els.clear.addEventListener('click', clearBet);
      els.hit.addEventListener('click', hit);
      els.stand.addEventListener('click', stand);
      els.dbl.addEventListener('click', doubleDown);
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('blackjack', e)) return;
        const k = e.key.toLowerCase();
        if (k === 'h') hit();
        else if (k === 's') stand();
        else if (k === 'd') doubleDown();
        else if ((k === 'enter' && e.target.tagName !== 'BUTTON') || e.code === 'Space') {
          e.preventDefault();
          deal();
        }
      });
      LC.on('chips', () => {
        if (!busy && (phase === 'bet' || phase === 'done')) fitBet();
        renderControls();
      });
      LC.registerScreen('blackjack', { onShow: renderControls });
    },
  };
})();
