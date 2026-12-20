/* Lucky Chips: European roulette screen (single zero). Canvas wheel with animated ball.
   The winning number and every payout come from js/logic/roulette.js. The ball is
   guided to the pocket the logic already picked. */
import * as R from './logic/roulette.js';
import { createBetPanel } from './betpanel.js';
import * as Lucky from './logic/allin.js';

{
  const LC = window.LC;

  const ORDER = R.WHEEL_ORDER;
  const REDS = R.REDS;
  const N = R.POCKETS;
  const TAU = Math.PI * 2;
  const SEG = TAU / N;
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

  let bets = new Map(); // spot key -> BigInt amount (keys from js/logic/roulette.js, e.g. "straight:17", "red", "dozen:2")
  let history = []; // earlier table layouts, for Undo
  let lastBets = new Map(); // the bets of the last spin, for Rebet
  let activeSpot = 'red'; // chips and quick buttons apply here (the spot tapped last)
  let lastChip = 10n; // a table tap places a chip of this value
  let results = [];
  let panel = null;
  let allInRound = false;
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
      const T = 4600; // a normal spin lasts about 4 seconds
      const tLand = T * 0.78;
      LC.sound.play('roulette_spin', { duration: T / 1000 });
      LC.sound.play('roulette_ball', { duration: tLand / 1000 });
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

        if (u >= 0.6 && u < 1 && !dropped) dropped = true;
        void lastPocket; void lastTick;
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

  // ---- STEP 8: inside bets. Small round spots on the lines between numbers: split (2 numbers),
  // corner (4), street (3, on the outer edge of a row of three) and line (6, between two streets).
  // Positions come from the number cells on screen, so they work in both table layouts (laptop and phone).
  function buildHotspots() {
    LC.$$('.spot-hot', els.grid).forEach(el => el.remove());
    const cell = n => els.grid.querySelector(`[data-bet="straight:${n}"]`);
    const g = els.grid.getBoundingClientRect();
    const mid = n => { const r = cell(n).getBoundingClientRect(); return { x: r.left - g.left + r.width / 2, y: r.top - g.top + r.height / 2, w: r.width, h: r.height }; };
    const spots = [];
    const add = (type, nums, x, y) => {
      const key = R.spotKey(type, nums);
      if (R.getSpot(key)) spots.push({ key, x, y, label: `${type} ${nums.join('-')}` });
    };
    // Street n, n+1, n+2: just outside the cell of n, on the side away from n+1.
    const streetPos = n => {
      const a = mid(n), b = mid(n + 1);
      const dx = a.x - b.x, dy = a.y - b.y;
      return { x: a.x + (Math.abs(dx) > 1 ? Math.sign(dx) * a.w / 2 : 0), y: a.y + (Math.abs(dy) > 1 ? Math.sign(dy) * a.h / 2 : 0) };
    };
    for (let n = 1; n <= 36; n++) {
      const a = mid(n);
      if (n % 3 !== 0) { const b = mid(n + 1); add('split', [n, n + 1], (a.x + b.x) / 2, (a.y + b.y) / 2); }
      if (n <= 33) { const b = mid(n + 3); add('split', [n, n + 3], (a.x + b.x) / 2, (a.y + b.y) / 2); }
      if (n % 3 !== 0 && n <= 33) { const d = mid(n + 4); add('corner', [n, n + 1, n + 3, n + 4], (a.x + d.x) / 2, (a.y + d.y) / 2); }
      if (n % 3 === 1) {
        const p = streetPos(n);
        add('street', [n, n + 1, n + 2], p.x, p.y);
        if (n <= 31) { const q = streetPos(n + 3); add('line', [n, n + 1, n + 2, n + 3, n + 4, n + 5], (p.x + q.x) / 2, (p.y + q.y) / 2); }
      }
    }
    els.grid.insertAdjacentHTML('beforeend', spots.map(sp =>
      `<button class="bcell spot-hot" data-bet="${sp.key}" style="left:${sp.x}px;top:${sp.y}px" aria-label="Bet on ${sp.label}"></button>`).join(''));
    renderBets();
  }

  // Hovering or pressing a bet spot lights every number it covers in gold.
  function showCovered(key) {
    LC.$$('.covered', els.board).forEach(c => c.classList.remove('covered'));
    const spot = key && R.getSpot(key);
    if (spot) spot.numbers.forEach(n => { const c = els.grid.querySelector(`[data-bet="straight:${n}"]`); if (c) c.classList.add('covered'); });
  }

  // Hot = most common in the last 50 spins, Cold = least common.
  function renderHotCold() {
    if (!els.hotcold) return;
    const last = results.slice(0, 50);
    if (last.length < 10) { els.hotcold.innerHTML = '<span class="muted">Hot and cold numbers show after 10 spins</span>'; return; }
    const counts = Array.from({ length: R.POCKETS }, (_, n) => ({ n, c: 0 }));
    last.forEach(n => counts[n].c++);
    const hot = [...counts].sort((a, b) => b.c - a.c || a.n - b.n).slice(0, 3);
    const cold = [...counts].sort((a, b) => a.c - b.c || a.n - b.n).slice(0, 3);
    const chip = o => `<span class="hist ${colorOf(o.n)}" title="${o.c} of the last ${last.length}">${o.n}</span>`;
    els.hotcold.innerHTML = `<span class="hc-label hot">${LC.icon('flame')}Hot</span>${hot.map(chip).join('')}
      <span class="hc-label cold">${LC.icon('snowflake')}Cold</span>${cold.map(chip).join('')}`;
  }

  const totalBet = () => R.totalBet(bets);
  const wallet = () => LC.state.wallet;
  const others = () => totalBet() - (bets.get(activeSpot) || 0n);
  const spotName = key => {
    const s = R.getSpot(key);
    if (!s) return '';
    if (s.type === 'straight') return `Number ${s.numbers[0]}`;
    if (s.type === 'column') return key.replace('column:', 'Column ');
    return s.label || s.numbers.join('-');
  };
  function snapshot() {
    history.push(new Map(bets));
    if (history.length > 100) history.shift();
  }
  const setSpot = v => {
    if (v > 0n) bets.set(activeSpot, v);
    else bets.delete(activeSpot);
  };

  // The bet panel works on the table: chips and quick buttons apply to the spot tapped last.
  const adapter = {
    get: totalBet,
    add(v) {
      if (totalBet() + v > wallet()) return false;
      snapshot();
      lastChip = v;
      setSpot((bets.get(activeSpot) || 0n) + v);
      renderBets();
      return true;
    },
    clear() { snapshot(); bets.clear(); renderBets(); },
    undo() { if (!history.length) return false; bets = history.pop(); renderBets(); return true; },
    rebet() {
      if (!lastBets.size || R.totalBet(lastBets) > wallet()) return false;
      snapshot();
      bets = new Map(lastBets);
      renderBets();
      return true;
    },
    double() {
      if (!bets.size || totalBet() * 2n > wallet()) return false;
      snapshot();
      bets = new Map([...bets].map(([k, v]) => [k, v * 2n]));
      renderBets();
      return true;
    },
    percent(p) {
      const room = wallet() - others();
      if (room <= 0n) return false;
      let v = (wallet() * BigInt(p)) / 100n;
      if (v < 1n) v = 1n;
      if (v > room) v = room;
      snapshot();
      setSpot(v);
      renderBets();
      return true;
    },
    setExact(v) {
      const room = wallet() - others();
      snapshot();
      setSpot(v > room ? room : v);
      renderBets();
    },
    allIn() {
      snapshot();
      bets = new Map([[activeSpot, wallet()]]);
      renderBets();
    },
    remember() { lastBets = new Map(bets); },
    spotLabel: () => spotName(activeSpot),
    canUndo: () => history.length > 0,
    maxFor: () => wallet() - others(),
  };

  function renderBets() {
    LC.$$('.bcell', els.board).forEach(cell => {
      const amt = bets.get(cell.dataset.bet) || 0n;
      cell.classList.toggle('active-spot', cell.dataset.bet === activeSpot && !spinning);
      let marker = cell.querySelector('.bet-chip');
      if (amt) {
        if (!marker) {
          marker = document.createElement('span');
          marker.className = 'bet-chip';
          cell.appendChild(marker);
        }
        const v = [10000n, 5000n, 1000n, 500n, 250n, 100n, 50n, 25n, 10n, 5n].find(c => amt >= c) || 1n;
        marker.classList.remove('bet-lost');
        marker.innerHTML = `<span class="chip" data-v="${v}">${LC.chipLabel(amt)}</span>`;
      } else if (marker) {
        marker.remove();
      }
    });
    renderButtons();
  }

  function renderButtons() {
    if (!panel) return;
    panel.render();
    panel.lock(spinning);
    const total = totalBet();
    panel.setMain({ label: 'SPIN', disabled: spinning || total === 0n || total > wallet() });
  }

  function msg(text, kind = '') {
    els.msg.textContent = text;
    els.msg.className = 'game-msg' + (kind ? ' ' + kind : '');
  }

  // Tapping the table picks that spot and places a chip there (the last chip value used).
  function place(key) {
    if (spinning || !R.getSpot(key)) return;
    activeSpot = key;
    if (totalBet() + lastChip > wallet()) {
      LC.sound.play('error');
      renderBets();
      return;
    }
    adapter.add(lastChip);
    LC.sound.play('chip_place', { value: Number(lastChip) });
    msg('');
  }

  function describe(n) {
    const c = colorOf(n);
    return n === 0 ? '0 Green' : `${n} ${c[0].toUpperCase() + c.slice(1)}`;
  }

  function renderHistory() {
    els.history.innerHTML = results.length
      ? results.slice(0, 20).map(n => `<span class="hist ${colorOf(n)}">${n}</span>`).join('')
      : '<span class="muted">None yet</span>';
    renderHotCold();
  }

  async function spin() {
    if (spinning) return;
    const total = totalBet();
    const problem = R.validateBets(bets, LC.state.wallet);
    if (problem) {
      msg(problem.includes('more than') ? 'Your bets add up to more than your wallet.' : 'Tap the table to place a bet.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    // Cinematic or not is rolled first, on its own, so it never hints at the result.
    const cinematic = LC.cine.roll('roulette', { allIn: allInRound });
    // The result is decided first. It is saved together with the bets (all paid for right now),
    // then the ball is guided to that pocket.
    const result = forced !== null ? forced : allInRound ? Lucky.luckyRoulette(bets) : R.spin();
    const spinBets = new Map(bets); // the bets that were paid for
    const payout = R.payout(spinBets, result);
    const winners = R.winningKeys(spinBets, result);
    const roundId = LC.startRound('roulette', total, { result, payout, straight: winners.some(k => k.startsWith('straight:')) });
    if (!roundId) { allInRound = false; return; }
    forced = null;
    adapter.remember();
    if (allInRound) {
      LC.allIn.begin();
      setTimeout(() => LC.allIn.reveal(), 2100);
    }

    spinning = true;
    renderBets();
    LC.$$('.win-hl', els.board).forEach(c => c.classList.remove('win-hl'));
    els.result.classList.add('hidden');
    msg('');
    const in3d = LC.three3d.active('roulette');
    if (window.innerWidth <= 860) (in3d ? els.host3d : els.wrap).scrollIntoView({ behavior: 'smooth', block: 'center' });

    if (in3d) {
      // 3D (STEP 7): the scene lands the ball on the decided number.
      const run = () => LC.three3d.call('roulette', 'spin', { number: result, cinematic }, 25000);
      await (cinematic ? LC.cine.run('roulette', els.stage, run) : run());
      LC.three3d.call('roulette', 'idle');
    } else {
      await animateSpin(result);
    }

    if (winners.some(k => k.startsWith('straight:'))) LC.state.stats.straightWins++;
    if (result === 0 && winners.length) LC.state.stats.zeroWins = (LC.state.stats.zeroWins || 0) + 1;

    results.unshift(result);
    results = results.slice(0, 50);
    LC.state.roulette.results = results; // saved, so hot and cold numbers carry over
    renderHistory();
    els.result.className = 'wheel-result ' + colorOf(result);
    els.result.querySelector('b').textContent = result;
    els.result.querySelector('small').textContent = colorOf(result);
    LC.$$(`[data-bet="straight:${result}"]`, els.board).forEach(c => c.classList.add('win-hl'));
    OUTSIDE.forEach(o => {
      if (R.getSpot(o.key).numbers.includes(result)) els.board.querySelector(`[data-bet="${o.key}"]`).classList.add('win-hl');
    });

    // Losing chips fade away; winning chips stay lit. Then the table clears (Rebet puts the same bets back).
    const returned = k => result === 0 && LC.config.ROULETTE.ZERO_RETURNS_OUTSIDE && ['dozen', 'column', 'red', 'black', 'odd', 'even', 'low', 'high'].includes((R.getSpot(k) || {}).type);
    const losing = [...spinBets.keys()].filter(k => !winners.includes(k) && !returned(k))
      .map(k => els.board.querySelector(`[data-bet="${k}"] .bet-chip`));
    const net = LC.finishRound('roulette', payout, { stage: els.stage, allIn: allInRound, lostEls: losing, extra: { result }, xpBet: R.riskOf(spinBets) }, roundId);
    allInRound = false;
    if (net === null) { spinning = false; renderButtons(); return; }
    if (net > 0n) msg(describe(result), 'good');
    else if (net === 0n && payout > 0n) msg(result === 0 ? '0 Green · your outside bets came back' : '');
    else msg('');
    if (winners.length) setTimeout(() => LC.sound.play('chip_collect'), 300);
    // Winning chips pay out: coins fly from each winning spot to the wallet.
    if (net > 0n) winners.slice(0, 4).forEach((k, i) => setTimeout(() => {
      const el = els.board.querySelector(`[data-bet="${k}"]`);
      if (el) LC.fx.flyCoins(el, LC.$('#tbWallet'), 6);
    }, 250 + i * 120));

    spinning = false;
    setTimeout(() => {
      if (spinning) return;
      bets = new Map();
      history = [];
      renderBets();
    }, 900);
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
      els.msg = LC.$('#rMsg');
      els.stage = LC.$('#rouletteStage');
      els.host3d = els.stage.querySelector('.three-host');

      buildBoard();
      els.hotcold = LC.$('#rHotCold');
      if (Array.isArray(LC.state.roulette.results)) results = LC.state.roulette.results.filter(n => Number.isInteger(n) && n >= 0 && n < R.POCKETS).slice(0, 50);
      new ResizeObserver(() => { if (els.grid.offsetParent) buildHotspots(); }).observe(els.grid);
      els.board.addEventListener('pointerover', e => { const c = e.target.closest('[data-bet]'); showCovered(c && c.dataset.bet); });
      els.board.addEventListener('pointerleave', () => showCovered(null));
      els.board.addEventListener('focusin', e => { const c = e.target.closest('[data-bet]'); showCovered(c && c.dataset.bet); });
      els.board.addEventListener('pointerdown', e => {
        const c = e.target.closest('[data-bet]');
        showCovered(c && c.dataset.bet);
        if (e.pointerType !== 'mouse') setTimeout(() => showCovered(null), 600);
      });
      panel = createBetPanel(LC.$('#roulettePanel'), {
        game: 'roulette', mainLabel: 'SPIN', adapter,
        onMain: spin,
        onAllIn: () => { if (spinning) return; allInRound = true; spin(); },
        onChange: () => renderBets(),
      });
      els.board.addEventListener('click', e => {
        const cell = e.target.closest('[data-bet]');
        if (cell) place(cell.dataset.bet);
      });
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('roulette', e)) return;
        if (e.code === 'Space') {
          e.preventDefault();
          spin();
        } else if ((e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') && !spinning) {
          adapter.undo();
          renderBets();
        }
      });
      LC.on('chips', () => { if (!spinning) renderButtons(); });
      window.addEventListener('resize', resize);
      // Redraw whenever the wheel's box changes size (also when the screen first becomes visible).
      if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(els.wrap);
      renderBets();

      LC.registerScreen('roulette', {
        onShow() {
          active = true;
          resize();
          startIdle();
          renderHistory();
          LC.three3d.mount('roulette', els.stage).then(s => { if (s) LC.three3d.call('roulette', 'idle'); });
        },
        onHide() {
          active = false;
          LC.three3d.unmount('roulette');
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
