/* Lucky Chips: European roulette screen (single zero). Canvas wheel with animated ball.
   The winning number and every payout come from js/logic/roulette.js. The ball is
   guided to the pocket the logic already picked. */
import * as R from './logic/roulette.js';

{
  const LC = window.LC;

  const ORDER = R.WHEEL_ORDER;
  const REDS = R.REDS;
  const N = R.POCKETS;
  const TAU = Math.PI * 2;
  const SEG = TAU / N;
  const CHIPS = [1, 5, 10, 25, 100, 500];
  const colorOf = R.colorOf;
  // Outside bets shown under the number grid.
  const OUTSIDE = [
    { key: 'dozen:1', wide: true, pays: '2:1' }, { key: 'dozen:2', wide: true, pays: '2:1' }, { key: 'dozen:3', wide: true, pays: '2:1' },
    { key: 'column:1', wide: true, pays: '2:1', label: 'Column 1' }, { key: 'column:2', wide: true, pays: '2:1', label: 'Column 2' }, { key: 'column:3', wide: true, pays: '2:1', label: 'Column 3' },
    { key: 'low', pays: '1:1' }, { key: 'even', pays: '1:1' }, { key: 'red', pays: '1:1' },
    { key: 'black', pays: '1:1' }, { key: 'odd', pays: '1:1' }, { key: 'high', pays: '1:1' },
  ];
  // Ball radii as a fraction of the wheel radius.
  const TRACK_R = 0.815;
  const POCKET_R = 0.56;

  const mod = (x, m) => ((x % m) + m) % m;
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  function easeOutBounce(t) {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  }

  let canvas, ctx, bowl, rotor;
  let wheelAngle = 0;
  let ballRel = SEG * LC.rng.int(N); // ball angle relative to the wheel (0 = pocket of number 0)
  let ballR = POCKET_R;
  let highlight = -1; // pocket index to glow after a spin
  let spinning = false;
  let active = false;
  let idleRaf = null;
  let lastIdle = 0;
  let forced = null;

  const bets = new Map(); // spot key -> BigInt amount (keys from js/logic/roulette.js, e.g. "straight:17", "red", "dozen:2")
  let history = []; // for undo
  let results = [];
  const els = {};

  // -------------------------------------------------------------- drawing
  function makeLayer(P) {
    const c = document.createElement('canvas');
    c.width = c.height = P;
    const g = c.getContext('2d');
    g.translate(P / 2, P / 2);
    return [c, g];
  }
  function ring(g, r, fill) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fillStyle = fill;
    g.fill();
  }

  function buildBowl(P) {
    const [c, g] = makeLayer(P);
    const R = P / 2;
    let grad = g.createRadialGradient(0, 0, R * 0.86, 0, 0, R);
    grad.addColorStop(0, '#2a1406');
    grad.addColorStop(0.55, '#7a4519');
    grad.addColorStop(1, '#2a1406');
    ring(g, R * 0.995, grad);
    g.lineWidth = R * 0.016;
    g.strokeStyle = '#d4a23a';
    g.beginPath(); g.arc(0, 0, R * 0.9, 0, TAU); g.stroke();
    grad = g.createRadialGradient(0, 0, R * 0.74, 0, 0, R * 0.89);
    grad.addColorStop(0, '#120a18');
    grad.addColorStop(0.6, '#3b2b46');
    grad.addColorStop(1, '#170e1f');
    ring(g, R * 0.89, grad);
    // Gold diamond deflectors on the ball track.
    g.fillStyle = '#e6c15a';
    for (let i = 0; i < 8; i++) {
      g.save();
      g.rotate((i * TAU) / 8 + SEG / 2);
      g.beginPath();
      g.moveTo(0, -R * 0.875); g.lineTo(R * 0.018, -R * 0.85); g.lineTo(0, -R * 0.825); g.lineTo(-R * 0.018, -R * 0.85);
      g.closePath(); g.fill();
      g.restore();
    }
    return c;
  }

  function buildRotor(P) {
    const [c, g] = makeLayer(P);
    const R = P / 2;
    for (let i = 0; i < N; i++) {
      const n = ORDER[i];
      const a0 = -Math.PI / 2 + i * SEG - SEG / 2;
      const a1 = a0 + SEG;
      g.beginPath();
      g.arc(0, 0, R * 0.76, a0, a1);
      g.arc(0, 0, R * 0.5, a1, a0, true);
      g.closePath();
      g.fillStyle = n === 0 ? '#0b8a4c' : REDS.has(n) ? '#c8102e' : '#17131d';
      g.fill();
      // darker pocket floor
      g.beginPath();
      g.arc(0, 0, R * 0.62, a0, a1);
      g.arc(0, 0, R * 0.5, a1, a0, true);
      g.closePath();
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fill();
      // number
      g.save();
      g.rotate(a0 + SEG / 2 + Math.PI / 2);
      g.fillStyle = '#fff';
      g.font = `bold ${Math.round(R * 0.068)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), 0, -R * 0.69);
      g.restore();
    }
    // frets between pockets
    g.strokeStyle = '#e6c15a';
    g.lineWidth = Math.max(1, R * 0.007);
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + i * SEG - SEG / 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5);
      g.lineTo(Math.cos(a) * R * 0.76, Math.sin(a) * R * 0.76);
      g.stroke();
    }
    [0.76, 0.62, 0.5].forEach(r => {
      g.lineWidth = r === 0.62 ? Math.max(1, R * 0.006) : R * 0.012;
      g.beginPath(); g.arc(0, 0, R * r, 0, TAU); g.stroke();
    });
    // wooden cone
    const cone = g.createRadialGradient(-R * 0.1, -R * 0.1, R * 0.02, 0, 0, R * 0.5);
    cone.addColorStop(0, '#a5652a');
    cone.addColorStop(0.7, '#5a3010');
    cone.addColorStop(1, '#2e1606');
    ring(g, R * 0.494, cone);
    // gold turret
    g.fillStyle = '#e6c15a';
    g.strokeStyle = '#8a6514';
    g.lineWidth = R * 0.01;
    for (let k = 0; k < 4; k++) {
      g.save();
      g.rotate((k * Math.PI) / 2);
      g.beginPath();
      g.moveTo(-R * 0.018, 0); g.lineTo(0, -R * 0.26); g.lineTo(R * 0.018, 0);
      g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -R * 0.26, R * 0.025, 0, TAU); g.fill(); g.stroke();
      g.restore();
    }
    const knob = g.createRadialGradient(-R * 0.02, -R * 0.02, 1, 0, 0, R * 0.07);
    knob.addColorStop(0, '#fff3c4');
    knob.addColorStop(1, '#b8860b');
    ring(g, R * 0.07, knob);
    return c;
  }

  function resize() {
    if (!canvas) return;
    const css = Math.floor(els.wrap.clientWidth);
    if (!css) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const P = Math.round(css * dpr);
    canvas.style.height = css + 'px';
    if (canvas.width !== P) {
      canvas.width = canvas.height = P;
      bowl = buildBowl(P);
      rotor = buildRotor(P);
    }
    draw();
  }

  function draw() {
    if (!ctx || !bowl) return;
    const P = canvas.width;
    const R = P / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, P, P);
    ctx.drawImage(bowl, 0, 0);
    ctx.save();
    ctx.translate(R, R);
    ctx.rotate(wheelAngle);
    ctx.drawImage(rotor, -R, -R);
    if (highlight >= 0) {
      const a0 = -Math.PI / 2 + highlight * SEG - SEG / 2;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.755, a0, a0 + SEG);
      ctx.arc(0, 0, R * 0.505, a0 + SEG, a0, true);
      ctx.closePath();
      ctx.lineWidth = R * 0.014;
      ctx.strokeStyle = '#ffe07a';
      ctx.shadowColor = '#ffcc4d';
      ctx.shadowBlur = R * 0.08;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
    // ball
    const a = -Math.PI / 2 + wheelAngle + ballRel;
    const x = R + Math.cos(a) * ballR * R;
    const y = R + Math.sin(a) * ballR * R;
    const br = R * 0.032;
    ctx.beginPath();
    ctx.arc(x + br * 0.25, y + br * 0.35, br, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    const bg = ctx.createRadialGradient(x - br * 0.35, y - br * 0.35, br * 0.1, x, y, br);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.6, '#dcdce6');
    bg.addColorStop(1, '#8b8b98');
    ctx.beginPath();
    ctx.arc(x, y, br, 0, TAU);
    ctx.fillStyle = bg;
    ctx.fill();
  }

  // Slow idle rotation while the roulette screen is open.
  function idle(now) {
    if (!active || spinning) {
      idleRaf = null;
      return;
    }
    const dt = lastIdle ? Math.min(0.05, (now - lastIdle) / 1000) : 0;
    lastIdle = now;
    wheelAngle = mod(wheelAngle + dt * 0.22, TAU);
    draw();
    idleRaf = requestAnimationFrame(idle);
  }
  function startIdle() {
    if (idleRaf || !active) return;
    lastIdle = 0;
    idleRaf = requestAnimationFrame(idle);
  }

  // Spin: the wheel turns one way, the ball the other, and the ball lands in `target`.
  function animateSpin(target) {
    return new Promise(resolve => {
      const idx = ORDER.indexOf(target);
      const T = 6200;
      const tLand = T * 0.74;
      const w0 = wheelAngle;
      const dW = TAU * (1.6 + Math.random() * 0.6); // looks only, never affects the result
      const r0 = ballRel;
      const startR = ballR;
      const dPhi = -(mod(r0 - idx * SEG, TAU) + TAU * 4); // ball runs against the wheel
      const t0 = performance.now();
      let lastPocket = null;
      let lastTick = 0;
      let dropped = false;
      highlight = -1;

      const frame = now => {
        const t = Math.min(1, (now - t0) / T);
        const u = Math.min(1, (now - t0) / tLand);
        wheelAngle = w0 + dW * easeOutCubic(t);
        ballRel = r0 + dPhi * easeOutCubic(u);
        if (u < 0.06) ballR = startR + (TRACK_R - startR) * (u / 0.06);
        else if (u < 0.6) ballR = TRACK_R;
        else ballR = TRACK_R - (TRACK_R - POCKET_R) * easeOutBounce((u - 0.6) / 0.4);

        if (u >= 0.6 && u < 1) {
          if (!dropped) {
            dropped = true;
            LC.audio.play('ballDrop');
          }
          const p = Math.floor(ballRel / SEG);
          if (p !== lastPocket) {
            if (lastPocket !== null && now - lastTick > 45) {
              LC.audio.play('ballTick');
              lastTick = now;
            }
            lastPocket = p;
          }
        }
        draw();
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          wheelAngle = mod(wheelAngle, TAU);
          ballRel = mod(ballRel, TAU);
          ballR = POCKET_R;
          highlight = idx;
          draw();
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  // ---------------------------------------------------------------- board
  function buildBoard() {
    let html = '<button class="bcell green zero" data-bet="straight:0" aria-label="Bet on 0"><span>0</span></button>';
    for (let n = 1; n <= 36; n++) {
      const hc = Math.ceil(n / 3) + 1; // horizontal layout column (zero takes column 1)
      const hr = 3 - ((n - 1) % 3); // 3,6,9… on top
      const vc = ((n - 1) % 3) + 1; // vertical (phone) layout
      const vr = Math.ceil(n / 3) + 1;
      html += `<button class="bcell num ${colorOf(n)}" data-bet="straight:${n}" aria-label="Bet on ${n}"
        style="--hc:${hc};--hr:${hr};--vc:${vc};--vr:${vr}"><span>${n}</span></button>`;
    }
    els.grid.innerHTML = html;
    els.outside.innerHTML = OUTSIDE.map(o => {
      const spot = R.getSpot(o.key);
      const label = o.label || spot.label;
      const icon = o.key === 'red' ? '<i class="dia r"></i>' : o.key === 'black' ? '<i class="dia b"></i>' : '';
      return `<button class="bcell out${o.wide ? ' wide' : ''}" data-bet="${o.key}" aria-label="Bet on ${label}">${icon}<span>${label}</span><small>pays ${o.pays}</small></button>`;
    }).join('');
  }

  const totalBet = () => R.totalBet(bets);

  function chipColorFor(amount) {
    for (const v of [500n, 100n, 25n, 10n, 5n]) if (amount >= v) return v;
    return 1n;
  }

  function renderBets() {
    LC.$$('.bcell', els.board).forEach(cell => {
      const amt = bets.get(cell.dataset.bet) || 0n;
      let marker = cell.querySelector('.bet-chip');
      if (amt) {
        if (!marker) {
          marker = document.createElement('span');
          marker.className = 'bet-chip';
          cell.appendChild(marker);
        }
        marker.textContent = LC.chipLabel(amt);
        marker.dataset.chip = chipColorFor(amt);
      } else if (marker) {
        marker.remove();
      }
    });
    els.total.textContent = LC.money(totalBet());
    renderButtons();
  }

  function renderButtons() {
    const total = totalBet();
    els.spin.disabled = spinning || total === 0n;
    els.undo.disabled = spinning || history.length === 0;
    els.clear.disabled = spinning || total === 0n;
    els.chipBtns.forEach(b => b.classList.toggle('selected', Number(b.dataset.chip) === LC.state.roulette.chip));
  }

  function msg(text, kind = '') {
    els.msg.textContent = text;
    els.msg.className = 'r-msg' + (kind ? ' ' + kind : '');
  }

  function place(key) {
    if (spinning) return;
    if (!R.getSpot(key)) return;
    const chip = BigInt(LC.state.roulette.chip);
    if (totalBet() + chip > LC.state.wallet) {
      LC.audio.play('error');
      msg(LC.state.wallet < 1n ? 'You are out of chips.' : 'Not enough chips for another chip of that size.', 'bad');
      return;
    }
    bets.set(key, (bets.get(key) || 0n) + chip);
    history.push({ key, amt: chip });
    LC.audio.play('chip');
    msg(`Total bet: ${LC.money(totalBet())}. Add more or spin!`);
    renderBets();
  }

  function undo() {
    if (spinning || !history.length) return;
    const { key, amt } = history.pop();
    const left = (bets.get(key) || 0n) - amt;
    if (left > 0n) bets.set(key, left);
    else bets.delete(key);
    LC.audio.play('click');
    renderBets();
  }

  function clearBets() {
    if (spinning) return;
    bets.clear();
    history = [];
    LC.audio.play('click');
    msg('Bets cleared.');
    renderBets();
  }

  function describe(n) {
    const c = colorOf(n);
    return n === 0 ? '0 Green' : `${n} ${c[0].toUpperCase() + c.slice(1)}`;
  }

  function renderHistory() {
    els.history.innerHTML = results.length
      ? results.map(n => `<span class="hist ${colorOf(n)}">${n}</span>`).join('')
      : '<span class="muted">None yet</span>';
  }

  async function spin() {
    if (spinning) return;
    const total = totalBet();
    const problem = R.validateBets(bets, LC.state.wallet);
    if (problem) {
      msg(problem.includes('more than') ? 'Not enough chips for these bets. Remove some or press Clear.' : problem, 'bad');
      LC.audio.play('error');
      return;
    }
    // The result is decided first. It is saved together with the bets (all paid for right now),
    // then the ball is guided to that pocket.
    const result = forced !== null ? forced : R.spin();
    const spinBets = new Map(bets); // the bets that were paid for
    const payout = R.payout(spinBets, result);
    const winners = R.winningKeys(spinBets, result);
    const roundId = LC.startRound('roulette', total, { result, payout, straight: winners.some(k => k.startsWith('straight:')) });
    if (!roundId) return;
    forced = null;

    spinning = true;
    renderButtons();
    LC.$$('.win-hl', els.board).forEach(c => c.classList.remove('win-hl'));
    els.result.classList.add('hidden');
    msg('No more bets!');
    if (window.innerWidth <= 860) els.wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
    LC.audio.play('rouletteSpin');

    await animateSpin(result);

    if (winners.some(k => k.startsWith('straight:'))) LC.state.stats.straightWins++;

    results.unshift(result);
    results = results.slice(0, 15);
    renderHistory();
    els.result.className = 'wheel-result ' + colorOf(result);
    els.result.querySelector('b').textContent = result;
    els.result.querySelector('small').textContent = colorOf(result);
    LC.$$(`[data-bet="straight:${result}"]`, els.board).forEach(c => c.classList.add('win-hl'));
    OUTSIDE.forEach(o => {
      if (R.getSpot(o.key).numbers.includes(result)) els.board.querySelector(`[data-bet="${o.key}"]`).classList.add('win-hl');
    });

    const net = LC.finishRound('roulette', payout, {}, roundId);
    if (net === null) { spinning = false; renderButtons(); return; }
    if (net > 0n) msg(`${describe(result)}! You win ${LC.money(payout)} (+${LC.money(net)})`, 'good');
    else if (payout > 0n) msg(`${describe(result)}. You got ${LC.money(payout)} back (${net === 0n ? 'even' : '−' + LC.money(-net)}).`);
    else msg(`${describe(result)}. No win this time.`, 'bad');

    spinning = false;
    renderButtons();
    startIdle();
  }

  // ---------------------------------------------------------------- setup
  LC.roulette = {
    init() {
      canvas = LC.$('#wheelCanvas');
      ctx = canvas.getContext('2d');
      els.wrap = LC.$('#wheelWrap');
      els.result = LC.$('#wheelResult');
      els.history = LC.$('#rHistory');
      els.board = LC.$('#screen-roulette .board');
      els.grid = LC.$('#rGrid');
      els.outside = LC.$('#rOutside');
      els.total = LC.$('#rTotal');
      els.msg = LC.$('#rMsg');
      els.spin = LC.$('#rSpin');
      els.undo = LC.$('#rUndo');
      els.clear = LC.$('#rClear');

      buildBoard();
      const rack = LC.$('#rChips');
      rack.innerHTML = CHIPS.map(v => `<button class="chip-btn" data-chip="${v}" aria-label="Use $${v} chips">${v}</button>`).join('');
      els.chipBtns = LC.$$('.chip-btn', rack);
      if (!CHIPS.includes(LC.state.roulette.chip)) LC.state.roulette.chip = 10;
      rack.addEventListener('click', e => {
        const b = e.target.closest('[data-chip]');
        if (!b) return;
        LC.state.roulette.chip = Number(b.dataset.chip);
        LC.save();
        LC.audio.play('click');
        renderButtons();
      });
      els.board.addEventListener('click', e => {
        const cell = e.target.closest('[data-bet]');
        if (cell) place(cell.dataset.bet);
      });
      els.spin.addEventListener('click', spin);
      els.undo.addEventListener('click', undo);
      els.clear.addEventListener('click', clearBets);
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('roulette', e)) return;
        if (e.code === 'Space') {
          e.preventDefault();
          spin();
        } else if ((e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') && !spinning) {
          undo();
        }
      });
      window.addEventListener('resize', resize);
      renderBets();

      LC.registerScreen('roulette', {
        onShow() {
          active = true;
          resize();
          startIdle();
        },
        onHide() {
          active = false;
        },
      });

      // A spin left unfinished by a closed page pays its saved result.
      LC.registerRecovery('roulette', data => {
        if (data.straight) LC.state.stats.straightWins++;
        results.unshift(data.result);
        renderHistory();
        return { payout: LC.big(data.payout), text: describe(data.result) };
      });

      // Console helper (this computer only): LC.debug.forceRoulette(17) makes the next spin land on 17.
      if (LC.debug) LC.debug.forceRoulette = n => {
        forced = Math.max(0, Math.min(36, n | 0));
        return `The next roulette spin will land on ${forced}.`;
      };
    },
  };
}
