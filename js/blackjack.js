/* Lucky Chips: blackjack screen. The rules, cards and payouts come from js/logic/blackjack.js;
   this file only animates the cards the logic deals. Every hand is saved as it is played,
   so a refresh finishes it (your hands stand, the dealer plays) instead of undoing it. */
import { CONFIG } from '../config.js';
import * as BJ from './logic/blackjack.js';
import { createBetPanel } from './betpanel.js';
import * as Lucky from './logic/allin.js';

{
  const LC = window.LC;

  let shoe = null;
  let round = null;
  let roundId = null;
  let phase = 'bet'; // bet | dealing | player | dealer | done
  let busy = false;
  let panel = null;
  let allInRound = false;
  const betNow = () => panel.get();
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
    if (in3d()) LC.three3d.call('blackjack', 'setActiveHand', round && phase === 'player' && n > 1 ? round.active : -1);
  }

  // ---- 3D (STEP 7). The 2D cards stay in the page (hidden in 3D) because hand values and labels use them.
  const in3d = () => LC.three3d.active('blackjack');
  // Scenes use { rank, suit } with suit 'S'|'H'|'D'|'C' (HANDOFF-3D.md); the logic uses { r, s } with symbols.
  const SUIT3D = { '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' };
  const to3d = c => ({ rank: c.r, suit: SUIT3D[c.s] || c.s });
  let cineRound = false; // this round's hole card flip is cinematic
  function sync3d() {
    if (!in3d()) return;
    LC.three3d.call('blackjack', 'clear');
    if (!round) return;
    round.dealer.forEach((card, index) => LC.three3d.call('blackjack', 'deal', { seat: 'dealer', hand: 0, index, card: to3d(card), faceDown: !isFaceUp(card) }));
    round.hands.forEach((h, hand) => h.cards.forEach((card, index) => LC.three3d.call('blackjack', 'deal', { seat: 'player', hand, index, card: to3d(card), faceDown: false })));
  }

  // Slide a card from the shoe to a hand, then flip it face up (unless it's the hole card).
  async function showCard(card, handEl, faceDown, seat = 'player', hand = 0) {
    const el = cardEl(card);
    cardEls.set(card, el);
    handEl.appendChild(el);
    if (in3d()) {
      LC.sound.play('card_deal');
      await LC.three3d.call('blackjack', 'deal', { seat, hand, index: handEl.children.length - 1, card: to3d(card), faceDown });
      if (!faceDown) { el.classList.remove('facedown'); LC.sound.play('card_flip'); }
      renderValues();
      return;
    }
    const sr = els.shoe.getBoundingClientRect();
    const cr = el.getBoundingClientRect();
    el.style.setProperty('--dx', sr.left - cr.left + 'px');
    el.style.setProperty('--dy', sr.top - cr.top + 'px');
    LC.sound.play('card_deal');
    await LC.sleep(320);
    if (!faceDown) {
      el.classList.remove('facedown');
      LC.sound.play('card_flip');
      await LC.sleep(200);
    }
    renderValues();
  }

  // Play the events the logic returned, one card at a time.
  async function animate(events) {
    for (const ev of events) {
      if (ev.to === 'player') {
        await showCard(ev.card, handBoxes[ev.hand].querySelector('.hand'), false, 'player', ev.hand);
      } else if (ev.to === 'split') {
        // Move the second card of the split hand into a new hand next to it.
        const box = makeHandBox();
        handBoxes[ev.hand].after(box);
        handBoxes.splice(ev.hand + 1, 0, box);
        const moved = round.hands[ev.hand + 1].cards[0];
        if (cardEls.has(moved)) box.querySelector('.hand').appendChild(cardEls.get(moved));
        layoutHands();
        LC.sound.play('chip_place', { value: 25 });
        if (in3d()) await LC.three3d.call('blackjack', 'split', ev.hand);
        else await LC.sleep(250);
      } else if (ev.to === 'dealer') {
        if (els.dealer.children.length >= 2) await LC.sleep(350);
        await showCard(ev.card, els.dealer, ev.hidden, 'dealer', 0);
      } else if (ev.to === 'reveal' && in3d()) {
        // The hole card turns over. In a cinematic round: close-up, the corner lifts, a slow-motion flip.
        const index = round.dealer.indexOf(ev.card);
        const cinematic = cineRound;
        cineRound = false;
        const run = () => LC.three3d.call('blackjack', 'flip', { index, card: to3d(ev.card), cinematic }, 20000);
        await (cinematic ? LC.cine.run('blackjack', els.table, run) : run());
        if (cardEls.has(ev.card)) cardEls.get(ev.card).classList.remove('facedown');
        LC.sound.play('card_flip');
        renderValues();
      } else if (ev.to === 'reveal') {
        await LC.sleep(250);
        if (cardEls.has(ev.card)) cardEls.get(ev.card).classList.remove('facedown');
        LC.sound.play('card_flip');
        renderValues();
        await LC.sleep(450);
      }
      layoutHands();
    }
  }

  async function clearTable() {
    if (in3d()) await LC.three3d.call('blackjack', 'clear');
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
    els.msg.className = 'game-msg bj-msg' + (kind ? ' ' + kind : '');
    if (kind) {
      void els.msg.offsetWidth;
      els.msg.classList.add('pop');
    }
  }

  function renderStack(amount) {
    els.betAmt.textContent = LC.money(amount);
    const chips = [];
    let left = amount;
    for (const v of [10000n, 5000n, 1000n, 500n, 250n, 100n, 50n, 25n, 10n, 5n, 1n]) {
      while (left >= v && chips.length < 8) {
        chips.push(v);
        left -= v;
      }
    }
    els.stack.classList.remove('bet-lost');
    els.stack.innerHTML = chips
      .map((v, i) => `<span class="stack-chip" style="--c:var(--chip-${v});--s:var(--chip-${v}-stripe);bottom:${i * 4}px;animation-delay:${i * 30}ms"></span>`)
      .join('');
  }
  const tableBet = () => (round ? round.hands.reduce((s, h) => s + h.bet, 0n) : 0n);

  function renderStreak() {
    const s = LC.state.stats.bjStreak;
    els.streak.classList.toggle('hidden', s < 2);
    els.streak.innerHTML = `${s} wins in a row`;
  }

  function renderControls() {
    const betting = phase === 'bet' || phase === 'done';
    const wallet = LC.state.wallet;
    const bet = betNow();
    els.panel.classList.toggle('hidden', !betting);
    els.playPhase.classList.toggle('hidden', betting);
    panel.lock(busy);
    panel.setMain({ label: 'DEAL', disabled: busy || bet < BigInt(CONFIG.MIN_BET) || bet > wallet });
    const playing = !busy && phase === 'player' && round && round.phase === 'player';
    els.hit.disabled = !playing || !BJ.canHit(round);
    els.stand.disabled = !playing || !BJ.canHit(round);
    els.dbl.disabled = !playing || !BJ.canDouble(round, wallet);
    els.split.disabled = !playing || !BJ.canSplit(round, wallet);
    els.split.classList.toggle('hidden', !(round && round.phase === 'player' && BJ.canSplit(round, 1n << 200n)));
    if (betting) renderStack(bet);
    layoutHands();
  }

  // Save the round as it is right now (the dealer's cards are already decided once it is their turn).
  const snapshot = () => ({ round, shoe });

  // ------------------------------------------------------------ actions
  async function deal() {
    if (busy || (phase !== 'bet' && phase !== 'done')) return;
    const bet = betNow();
    if (bet < BigInt(CONFIG.MIN_BET) || bet > LC.state.wallet) {
      msg(bet > LC.state.wallet ? 'That bet is more than your wallet.' : 'Tap the chips to make a bet.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    const amount = bet;
    busy = true; // set first so a second tap does nothing
    let reshuffled = false;
    if (BJ.needsShuffle(shoe)) {
      shoe = BJ.newShoe();
      reshuffled = true;
    }
    // Cinematic or not is rolled first, on its own, before any card is dealt.
    cineRound = LC.cine.roll('blackjack', { allIn: allInRound });
    // Deal in the logic first, then take the bet and save the round in one step.
    if (allInRound) Lucky.luckyShoe(shoe, amount); // ALL IN: a deal that basic strategy wins, if one turns up
    const next = BJ.startRound(shoe, amount);
    const events = next.events;
    next.events = [];
    const id = LC.startRound('blackjack', amount, { round: next, shoe });
    if (!id) {
      busy = false;
      allInRound = false;
      msg('That bet is more than your wallet.');
      LC.sound.play('error');
      return;
    }
    panel.remember();
    if (allInRound) LC.allIn.begin();
    roundId = id;
    round = next;
    phase = 'dealing';
    renderControls();
    renderStack(amount);
    msg('');
    await clearTable();
    if (reshuffled) {
      LC.sound.play('card_shuffle');
      LC.notice({ icon: 'shuffle', title: 'New shoe', text: `The dealer shuffled ${CONFIG.BLACKJACK.DECKS} fresh decks.`, ms: 1800 });
      await LC.sleep(500);
    }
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
      LC.sound.play('chip_place', { value: 100 });
      renderStack(tableBet());
      if (move === 'double') msg('Doubled! One card only…');
    }
    if (round.phase !== 'player') phase = 'dealer';
    if (round.phase !== 'player' && allInRound) LC.allIn.reveal();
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
    if (round.hands.length > 1 && outcomes.some(o => o === 'win')) st.splitWins = (st.splitWins || 0) + 1;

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
        LC.sound.play('card_flip');
        if (in3d()) LC.three3d.call('blackjack', 'flip', { index: round.dealer.indexOf(c), card: to3d(c), cinematic: false });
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
    const net = LC.finishRound('blackjack', res.totalPayout, { stage: els.table, lostEls: [els.stack], allIn: allInRound }, roundId);
    allInRound = false;
    // Wins get a short line. Losses and pushes get no text (PUSH shows on its own).
    if (net !== null && net > 0n) msg(text, outcomes.includes('blackjack') ? 'gold' : 'good');
    else msg('');

    busy = false;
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
      els.panel = LC.$('#blackjackPanel');
      els.playPhase = LC.$('#bjPlayPhase');
      els.hit = LC.$('#bjHit');
      els.stand = LC.$('#bjStand');
      els.dbl = LC.$('#bjDouble');
      els.split = LC.$('#bjSplit');
      handBoxes = [makeHandBox()];
      els.hands.appendChild(handBoxes[0]);

      panel = createBetPanel(els.panel, {
        game: 'blackjack', mainLabel: 'DEAL',
        onMain: deal,
        onAllIn: () => { if (busy) return; allInRound = true; deal(); },
        onChange: () => { if (phase === 'bet' || phase === 'done') renderStack(betNow()); renderControls(); },
      });

      shoe = BJ.newShoe();
      msg('');
      renderStreak();
      renderControls();
      renderStack(betNow());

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
      LC.on('chips', () => renderControls());
      LC.registerScreen('blackjack', {
        onShow() {
          renderControls();
          LC.three3d.mount('blackjack', els.table).then(sc => { if (sc) sync3d(); });
        },
        onHide() { LC.three3d.unmount('blackjack'); },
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
