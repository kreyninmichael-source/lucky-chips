/* Lucky Chips: blackjack screen. The rules, cards and payouts come from js/logic/blackjack.js;
   this file only animates the cards the logic deals. */
import { CONFIG } from '../config.js';
import * as BJ from './logic/blackjack.js';

{
  const LC = window.LC;
  const CHIPS = [5n, 10n, 25n, 100n, 500n];

  let shoe = null;
  let round = null;
  let phase = 'bet'; // bet | dealing | player | dealer | done
  let busy = false;
  let bet = 25n; // chips chosen for the next hand
  const els = {};

  // ------------------------------------------------------------ cards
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
  async function showCard(card, handEl, faceDown) {
    const el = cardEl(card);
    card.el = el;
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

  // Play the events the logic returned, one card at a time.
  async function animate(events) {
    for (const ev of events) {
      if (ev.to === 'player') {
        await showCard(ev.card, els.player, false);
      } else if (ev.to === 'dealer') {
        if (phase === 'dealer') await LC.sleep(350);
        await showCard(ev.card, els.dealer, ev.hidden);
      } else if (ev.to === 'reveal') {
        await LC.sleep(250);
        if (ev.card.el) ev.card.el.classList.remove('facedown');
        LC.audio.play('flip');
        renderValues();
        await LC.sleep(450);
      }
    }
  }

  async function clearTable() {
    const cards = els.table.querySelectorAll('.card');
    if (cards.length) {
      cards.forEach(c => c.classList.add('collect'));
      await LC.sleep(280);
    }
    els.player.innerHTML = '';
    els.dealer.innerHTML = '';
  }

  // ------------------------------------------------------------ display
  const playerCards = () => (round ? round.hands[0].cards : []);
  const dealerCards = () => (round ? round.dealer : []);

  function showValue(el, cards, isPlayer) {
    // Count only cards that are on the table and face up on screen.
    const visible = cards.filter(c => c.el && !c.el.classList.contains('facedown'));
    el.classList.remove('bust', 'bj');
    if (!visible.length) {
      el.textContent = '';
      return;
    }
    const v = BJ.handValue(visible);
    if (visible.length === cards.length && BJ.isBlackjack(cards) && round.hands.length === 1) {
      el.textContent = 'Blackjack';
      el.classList.add('bj');
    } else if (v.total > 21) {
      el.textContent = `${v.total} Bust`;
      el.classList.add('bust');
    } else if (v.soft && v.total < 21 && phase === 'player' && isPlayer) {
      el.textContent = `${v.total - 10} / ${v.total}`;
    } else {
      el.textContent = String(v.total);
    }
  }
  function renderValues() {
    showValue(els.playerValue, playerCards(), true);
    showValue(els.dealerValue, dealerCards(), false);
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
    els.betAmt.textContent = LC.money(amount);
    const chips = [];
    let left = amount;
    for (const v of [500n, 100n, 25n, 10n, 5n, 1n]) {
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
    const wallet = LC.state.wallet;
    els.betPhase.classList.toggle('hidden', !betting);
    els.playPhase.classList.toggle('hidden', betting);
    els.deal.disabled = busy || bet < BigInt(CONFIG.MIN_BET) || bet > wallet;
    els.clear.disabled = busy || bet === 0n;
    els.chipBtns.forEach(b => { b.disabled = busy || bet + BigInt(b.dataset.chip) > wallet; });
    const playing = !busy && phase === 'player' && round;
    els.hit.disabled = !playing || !BJ.canHit(round);
    els.stand.disabled = !playing || !BJ.canHit(round);
    els.dbl.disabled = !playing || !BJ.canDouble(round, wallet);
    if (betting) renderStack(bet);
  }

  // The next bet is the player's usual bet (saved), trimmed to what they can afford.
  function fitBet() {
    const preferred = LC.big(LC.state.blackjack.bet);
    bet = preferred < LC.state.wallet ? preferred : LC.state.wallet;
    if (bet < 0n) bet = 0n;
  }

  // ------------------------------------------------------------ actions
  function addChip(v) {
    if (busy || (phase !== 'bet' && phase !== 'done')) return;
    if (bet + v > LC.state.wallet) {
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
    bet = 0n;
    LC.state.blackjack.bet = 0n;
    LC.save();
    LC.audio.play('click');
    renderControls();
  }

  async function deal() {
    if (busy || (phase !== 'bet' && phase !== 'done')) return;
    if (bet < BigInt(CONFIG.MIN_BET)) {
      msg('Tap the chips to place a bet first.', 'bad');
      LC.audio.play('error');
      return;
    }
    const amount = bet;
    busy = true; // set before placeBet so the chip listener leaves `bet` alone
    if (!LC.placeBet('blackjack', amount)) {
      busy = false;
      msg('Not enough chips for that bet.', 'bad');
      LC.audio.play('error');
      return;
    }
    phase = 'dealing';
    renderControls();
    renderStack(amount);
    msg('');
    await clearTable();
    round = null;
    renderValues();

    if (BJ.needsShuffle(shoe)) {
      shoe = BJ.newShoe();
      LC.toast({ icon: '🔀', title: 'New shoe', text: `The dealer shuffled ${CONFIG.BLACKJACK.DECKS} fresh decks.` });
      await LC.sleep(300);
    }

    round = BJ.startRound(shoe, amount);
    await animate(round.events);
    if (round.phase === 'done') return finish();
    phase = 'player';
    busy = false;
    renderValues();
    renderControls();
    msg(BJ.canDouble(round, LC.state.wallet) ? 'Hit, stand or double?' : 'Hit or stand?');
  }

  // After the player's move: keep playing, let the dealer play, or finish.
  async function next() {
    if (round.phase === 'player') {
      phase = 'player';
      busy = false;
      renderValues();
      renderControls();
      return;
    }
    if (round.phase === 'dealer') {
      phase = 'dealer';
      renderControls();
      await animate(BJ.dealerPlay(round, shoe));
    }
    finish();
  }

  async function hit() {
    if (busy || phase !== 'player' || !BJ.canHit(round)) return;
    busy = true;
    renderControls();
    await animate(BJ.hit(round, shoe));
    await next();
  }

  async function stand() {
    if (busy || phase !== 'player' || !BJ.canHit(round)) return;
    busy = true;
    renderControls();
    await animate(BJ.stand(round));
    await next();
  }

  async function doubleDown() {
    if (busy || phase !== 'player' || !BJ.canDouble(round, LC.state.wallet)) return;
    busy = true;
    const extra = BJ.activeHand(round).bet;
    if (!LC.placeBet('blackjack', extra)) {
      busy = false;
      msg('Not enough chips to double.', 'bad');
      LC.audio.play('error');
      return;
    }
    LC.audio.play('chip');
    renderStack(extra * 2n);
    renderControls();
    msg('Doubled! One card only…');
    await animate(BJ.double(round, shoe));
    await next();
  }

  function finish() {
    const res = BJ.settle(round);
    const hand = res.hands[0];
    const outcome = hand.outcome;
    const st = LC.state.stats;
    const won = outcome === 'win' || outcome === 'blackjack';
    if (won) {
      st.bjStreak++;
      st.bjBestStreak = Math.max(st.bjBestStreak, st.bjStreak);
    } else if (outcome === 'lose' || outcome === 'bust') {
      st.bjStreak = 0;
    }
    if (outcome === 'blackjack') st.blackjacks++;
    if (round.hands[0].doubled && won) st.doubleWins++;
    if (won) round.hands[0].cards.forEach(c => c.el && c.el.classList.add('win'));
    // Always show the dealer's hole card at the end of a hand.
    round.dealer.forEach(c => {
      if (c.el && c.el.classList.contains('facedown')) {
        c.el.classList.remove('facedown');
        LC.audio.play('flip');
      }
      c.hidden = false;
    });

    const [n, d] = CONFIG.BLACKJACK.BLACKJACK_PAYS;
    const texts = {
      blackjack: `BLACKJACK! Pays ${n} to ${d}`,
      win: res.dealerTotal > 21 ? `Dealer busts with ${res.dealerTotal}. You win!` : `${hand.total} beats ${res.dealerTotal}. You win!`,
      lose: res.dealerBJ ? 'Dealer has blackjack.' : `Dealer wins with ${res.dealerTotal}.`,
      bust: `Bust with ${hand.total}.`,
      push: res.dealerBJ ? 'Both have blackjack. Push.' : `Push: both have ${hand.total}.`,
    };
    const text = texts[outcome];

    phase = 'done';
    const net = LC.settle('blackjack', res.totalBet, res.totalPayout, { celebrate: outcome === 'blackjack' });
    if (net > 0n) msg(`${text} +${LC.money(net)}`, outcome === 'blackjack' ? 'gold' : 'good');
    else if (net < 0n) msg(`${text} −${LC.money(-net)}`, 'bad');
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
      rack.innerHTML = CHIPS.map(v => `<button class="chip-btn" data-chip="${v}" aria-label="Add $${v} to bet">${v}</button>`).join('');
      els.chipBtns = LC.$$('.chip-btn', rack);
      rack.addEventListener('click', e => {
        const b = e.target.closest('[data-chip]');
        if (b) addChip(BigInt(b.dataset.chip));
      });

      shoe = BJ.newShoe();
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
}
