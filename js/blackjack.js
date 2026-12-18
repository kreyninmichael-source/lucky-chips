/* Lucky Chips: blackjack screen. The rules, cards and payouts come from js/logic/blackjack.js;
   this file only animates the cards the logic deals. Every hand is saved as it is played,
   so a refresh finishes it (your hands stand, the dealer plays) instead of undoing it. */
import { CONFIG } from '../config.js';
import * as BJ from './logic/blackjack.js';

{
  const LC = window.LC;
  const CHIPS = [1n, 5n, 10n, 25n, 100n, 500n];

  let shoe = null;
  let round = null;
  let roundId = null;
  let phase = 'bet'; // bet | dealing | player | dealer | done
  let busy = false;
  let bet = 25n; // chips chosen for the next hand
  const els = {};
  const cardEls = new WeakMap(); // card object -> its element on screen
  let handBoxes = []; // one .p-hand element per player hand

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
  const isFaceUp = c => cardEls.has(c) && !cardEls.get(c).classList.contains('facedown');

  function makeHandBox() {
    const box = document.createElement('div');
    box.className = 'p-hand';
    box.innerHTML = '<div class="hand"></div><span class="hand-value"></span><span class="hand-out"></span>';
    return box;
  }
  function layoutHands() {
    const n = round ? round.hands.length : 1;
    els.hands.classList.toggle('multi', n > 1);
    els.hands.classList.toggle('many', n > 2);
    handBoxes.forEach((b, i) => b.classList.toggle('active', !!round && phase === 'player' && i === round.active && n > 1));
  }

  // Slide a card from the shoe to a hand, then flip it face up (unless it's the hole card).
  async function showCard(card, handEl, faceDown) {
    const el = cardEl(card);
    cardEls.set(card, el);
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
        await showCard(ev.card, handBoxes[ev.hand].querySelector('.hand'), false);
      } else if (ev.to === 'split') {
        // Move the second card of the split hand into a new hand next to it.
        const box = makeHandBox();
        handBoxes[ev.hand].after(box);
        handBoxes.splice(ev.hand + 1, 0, box);
        const moved = round.hands[ev.hand + 1].cards[0];
        if (cardEls.has(moved)) box.querySelector('.hand').appendChild(cardEls.get(moved));
        layoutHands();
        LC.audio.play('chip');
        await LC.sleep(250);
      } else if (ev.to === 'dealer') {
        if (els.dealer.children.length >= 2) await LC.sleep(350);
        await showCard(ev.card, els.dealer, ev.hidden);
      } else if (ev.to === 'reveal') {
        await LC.sleep(250);
        if (cardEls.has(ev.card)) cardEls.get(ev.card).classList.remove('facedown');
        LC.audio.play('flip');
        renderValues();
        await LC.sleep(450);
      }
      layoutHands();
    }
  }

  async function clearTable() {
    const cards = els.table.querySelectorAll('.card');
    if (cards.length) {
      cards.forEach(c => c.classList.add('collect'));
      await LC.sleep(280);
    }
    els.dealer.innerHTML = '';
    els.hands.innerHTML = '';
    handBoxes = [makeHandBox()];
    els.hands.appendChild(handBoxes[0]);
  }

  // ------------------------------------------------------------ display
  function valueText(cards, isPlayer, el) {
    const visible = cards.filter(isFaceUp);
    el.classList.remove('bust', 'bj');
    if (!visible.length) return '';
    const v = BJ.handValue(visible);
    if (visible.length === cards.length && BJ.isBlackjack(cards) && (!isPlayer || round.hands.length === 1)) {
      el.classList.add('bj');
      return 'Blackjack';
    }
    if (v.total > 21) {
      el.classList.add('bust');
      return `${v.total} Bust`;
    }
    if (v.soft && v.total < 21 && phase === 'player' && isPlayer) return `${v.total - 10} / ${v.total}`;
    return String(v.total);
  }
  function renderValues() {
    if (!round) {
      els.playerValue.textContent = '';
      els.dealerValue.textContent = '';
      return;
    }
    const multi = round.hands.length > 1;
    round.hands.forEach((h, i) => {
      const box = handBoxes[i];
      if (!box) return;
      const v = box.querySelector('.hand-value');
      v.textContent = multi ? valueText(h.cards, true, v) : '';
    });
    const active = round.hands[Math.min(round.active, round.hands.length - 1)];
    els.playerValue.textContent = multi ? '' : valueText(active.cards, true, els.playerValue);
    els.dealerValue.textContent = valueText(round.dealer, false, els.dealerValue);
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
  const tableBet = () => (round ? round.hands.reduce((s, h) => s + h.bet, 0n) : 0n);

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
    const playing = !busy && phase === 'player' && round && round.phase === 'player';
    els.hit.disabled = !playing || !BJ.canHit(round);
    els.stand.disabled = !playing || !BJ.canHit(round);
    els.dbl.disabled = !playing || !BJ.canDouble(round, wallet);
    els.split.disabled = !playing || !BJ.canSplit(round, wallet);
    els.split.classList.toggle('hidden', !(round && round.phase === 'player' && BJ.canSplit(round, 1n << 200n)));
    if (betting) renderStack(bet);
    layoutHands();
  }

  // The next bet is the player's usual bet (saved), trimmed to what they can afford.
  function fitBet() {
    const preferred = LC.big(LC.state.blackjack.bet);
    bet = preferred < LC.state.wallet ? preferred : LC.state.wallet;
    if (bet < 0n) bet = 0n;
  }

  // Save the round as it is right now (the dealer's cards are already decided once it is their turn).
  const snapshot = () => ({ round, shoe });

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
    if (bet < BigInt(CONFIG.MIN_BET) || bet > LC.state.wallet) {
      msg(bet > LC.state.wallet ? 'Not enough chips for that bet.' : 'Tap the chips to place a bet first.', 'bad');
      LC.audio.play('error');
      return;
    }
    const amount = bet;
    busy = true; // set first so a second tap does nothing
    let reshuffled = false;
    if (BJ.needsShuffle(shoe)) {
      shoe = BJ.newShoe();
      reshuffled = true;
    }
    // Deal in the logic first, then take the bet and save the round in one step.
    const next = BJ.startRound(shoe, amount);
    const events = next.events;
    next.events = [];
    const id = LC.startRound('blackjack', amount, { round: next, shoe });
    if (!id) {
      busy = false;
      msg('Not enough chips for that bet.', 'bad');
      LC.audio.play('error');
      return;
    }
    roundId = id;
    round = next;
    phase = 'dealing';
    renderControls();
    renderStack(amount);
    msg('');
    await clearTable();
    if (reshuffled) LC.toast({ icon: '🔀', title: 'New shoe', text: `The dealer shuffled ${CONFIG.BLACKJACK.DECKS} fresh decks.` });
    renderValues();
    await animate(events);
    await afterMove();
  }

  // Keep playing, or finish the round.
  async function afterMove() {
    if (round.finished) return;
    if (round.phase === 'player') {
      phase = 'player';
      busy = false;
      renderValues();
      renderControls();
      const multi = round.hands.length > 1 ? `Hand ${round.active + 1}: ` : '';
      const opts = ['hit', 'stand'];
      if (BJ.canDouble(round, LC.state.wallet)) opts.push('double');
      if (BJ.canSplit(round, LC.state.wallet)) opts.push('split');
      msg(`${multi}${opts.slice(0, -1).join(', ')} or ${opts[opts.length - 1]}?`.replace(/^./, c => c.toUpperCase()));
      return;
    }
    finish();
  }

  async function act(move) {
    if (busy || phase !== 'player' || !round || round.phase !== 'player') return;
    let extra = 0n;
    if (move === 'double') {
      if (!BJ.canDouble(round, LC.state.wallet)) return;
      extra = BJ.activeHand(round).bet;
    } else if (move === 'split') {
      if (!BJ.canSplit(round, LC.state.wallet)) return;
      extra = BJ.activeHand(round).bet;
    } else if (!BJ.canHit(round)) return;
    busy = true;
    phase = 'dealing';
    renderControls();
    // Logic first, then save (and take any extra bet) in the same step.
    let events;
    if (move === 'hit') events = BJ.hit(round, shoe);
    else if (move === 'stand') events = BJ.stand(round);
    else if (move === 'double') events = BJ.double(round, shoe);
    else events = BJ.split(round, shoe);
    if (round.phase === 'dealer') events = events.concat(BJ.dealerPlay(round, shoe));
    LC.updateRound('blackjack', snapshot(), extra);
    if (extra) {
      LC.audio.play('chip');
      renderStack(tableBet());
      if (move === 'double') msg('Doubled! One card only…');
    }
    if (round.phase !== 'player') phase = 'dealer';
    await animate(events);
    await afterMove();
  }

  function finish() {
    if (!round || round.finished) {
      busy = false;
      renderControls();
      return;
    }
    round.finished = true;
    const res = BJ.settle(round);
    const st = LC.state.stats;
    const outcomes = res.hands.map(h => h.outcome);
    const anyWin = outcomes.some(o => o === 'win' || o === 'blackjack');
    const allLost = outcomes.every(o => o === 'lose' || o === 'bust');
    if (anyWin && !allLost) {
      st.bjStreak++;
      st.bjBestStreak = Math.max(st.bjBestStreak, st.bjStreak);
    } else if (allLost) {
      st.bjStreak = 0;
    }
    if (outcomes.includes('blackjack')) st.blackjacks++;
    if (round.hands.some((h, i) => h.doubled && (outcomes[i] === 'win'))) st.doubleWins++;

    // Mark each hand and show the dealer's hole card.
    round.hands.forEach((h, i) => {
      const won = outcomes[i] === 'win' || outcomes[i] === 'blackjack';
      if (won) h.cards.forEach(c => cardEls.has(c) && cardEls.get(c).classList.add('win'));
      const out = handBoxes[i] && handBoxes[i].querySelector('.hand-out');
      if (out && round.hands.length > 1) {
        out.textContent = { blackjack: 'Blackjack', win: 'Win', lose: 'Lose', bust: 'Bust', push: 'Push' }[outcomes[i]];
        out.className = 'hand-out ' + (won ? 'good' : outcomes[i] === 'push' ? '' : 'bad');
      }
    });
    round.dealer.forEach(c => {
      const el = cardEls.get(c);
      if (el && el.classList.contains('facedown')) {
        el.classList.remove('facedown');
        LC.audio.play('flip');
      }
    });

    const [n, d] = CONFIG.BLACKJACK.BLACKJACK_PAYS;
    let text;
    if (res.hands.length === 1) {
      const hand = res.hands[0];
      text = {
        blackjack: `BLACKJACK! Pays ${n} to ${d}`,
        win: res.dealerTotal > 21 ? `Dealer busts with ${res.dealerTotal}. You win!` : `${hand.total} beats ${res.dealerTotal}. You win!`,
        lose: res.dealerBJ ? 'Dealer has blackjack.' : `Dealer wins with ${res.dealerTotal}.`,
        bust: `Bust with ${hand.total}.`,
        push: res.dealerBJ ? 'Both have blackjack. Push.' : `Push: both have ${hand.total}.`,
      }[hand.outcome];
    } else {
      const wins = outcomes.filter(o => o === 'win').length;
      text = `Dealer ${res.dealerTotal > 21 ? 'busts' : 'has ' + res.dealerTotal}. You won ${wins} of ${outcomes.length} hands.`;
    }

    phase = 'done';
    const net = LC.finishRound('blackjack', res.totalPayout, { celebrate: outcomes.includes('blackjack') }, roundId);
    if (net === null) msg(text);
    else if (net > 0n) msg(`${text} +${LC.money(net)}`, outcomes.includes('blackjack') ? 'gold' : 'good');
    else if (net < 0n) msg(`${text} −${LC.money(-net)}`, 'bad');
    else msg(`${text} Your bet is returned.`, 'good');

    busy = false;
    fitBet();
    LC.save();
    renderValues();
    renderStreak();
    renderControls();
  }

  // Leaving mid-hand: every unfinished hand stands, the dealer plays, and the round is paid.
  function finishNow() {
    if (!round || round.finished) return;
    while (round.phase === 'player') BJ.stand(round);
    if (round.phase === 'dealer') BJ.dealerPlay(round, shoe);
    finish();
  }

  // ------------------------------------------------------------ setup
  LC.blackjack = {
    init() {
      els.table = LC.$('#bjTable');
      els.shoe = LC.$('#bjShoe');
      els.hands = LC.$('#playerHands');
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
      els.split = LC.$('#bjSplit');
      handBoxes = [makeHandBox()];
      els.hands.appendChild(handBoxes[0]);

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
      els.hit.addEventListener('click', () => act('hit'));
      els.stand.addEventListener('click', () => act('stand'));
      els.dbl.addEventListener('click', () => act('double'));
      els.split.addEventListener('click', () => act('split'));
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('blackjack', e)) return;
        const k = e.key.toLowerCase();
        if (k === 'h') act('hit');
        else if (k === 's') act('stand');
        else if (k === 'd') act('double');
        else if (k === 'p') act('split');
        else if ((k === 'enter' && e.target.tagName !== 'BUTTON') || e.code === 'Space') {
          e.preventDefault();
          deal();
        }
      });
      LC.on('chips', () => {
        if (!busy && (phase === 'bet' || phase === 'done')) fitBet();
        renderControls();
      });
      LC.registerScreen('blackjack', {
        onShow: renderControls,
        leaveWarning: () => (round && !round.finished && round.phase === 'player'
          ? 'If you leave now, your hand stands and the dealer finishes the round.'
          : null),
        finishNow,
      });

      // Console helper (this computer only): LC.debug.rigBlackjack(['8', '5', '8', '10']) deals those
      // cards next (player, dealer, player, dealer hole card, then the rest).
      if (LC.debug) LC.debug.rigBlackjack = ranks => {
        shoe = BJ.newShoe();
        const top = ranks.map(r => ({ r: String(r), s: '♠', red: false })).reverse();
        shoe.cards.push(...top);
        return `The next blackjack hand starts with: ${ranks.join(', ')}`;
      };

      // A hand left unfinished by a closed page: every hand stands, the dealer plays, and it is paid.
      LC.registerRecovery('blackjack', data => {
        const r = data.round;
        const s = data.shoe;
        while (r.phase === 'player') BJ.stand(r);
        if (r.phase === 'dealer') BJ.dealerPlay(r, s);
        const res = BJ.settle(r);
        if (res.hands.some(h => h.outcome === 'blackjack')) LC.state.stats.blackjacks++;
        return { payout: res.totalPayout, text: `Dealer ${res.dealerTotal > 21 ? 'bust' : 'had ' + res.dealerTotal}` };
      });
    },
  };
}
