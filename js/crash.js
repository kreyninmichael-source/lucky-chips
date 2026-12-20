/* Lucky Chips: Crash screen (simple 2D version; 3D comes in STEP 7).
   The crash point is picked by js/logic/crash.js BEFORE launch and saved with the bet.
   Closing the page without cashing out counts as not cashing out. */
import * as Crash from './logic/crash.js';
import { createBetPanel } from './betpanel.js';
import * as Lucky from './logic/allin.js';

{
  const LC = window.LC;
  const els = {};
  let panel;
  let engine = null;
  let allInRound = false;
  let round = null;
  let roundId = null;
  let raf = null;
  let flight = null; // { startedAt, speedFrom, speedAt } for the animation clock
  let canvas, ctx, W = 0, H = 0, dpr = 1;
  const history = [];

  const fmtX = h => (h / 100).toFixed(2) + '×';
  const flying = () => !!round && round.phase === 'flying' && LC.roundActive('crash');
  const animating = () => !!flight;

  // Seconds of flight shown on screen. After a cash-out the rest of the flight plays 8x faster.
  function flightTime(now = Date.now()) {
    if (!flight) return 0;
    const real = (now - flight.startedAt) / 1000;
    if (flight.fastFrom == null) return real;
    return flight.fastFrom + (real - flight.fastFrom) * 8;
  }

  function msg(text, kind = '') {
    els.msg.textContent = text;
    els.msg.className = 'game-msg' + (kind ? ' ' + kind : '');
  }

  function render() {
    const fly = flying();
    const bet = panel.get();
    panel.lock(fly || animating());
    if (fly) panel.setMain({ label: 'CASH OUT', disabled: false, allInDisabled: true });
    else panel.setMain({ label: 'LAUNCH', disabled: animating() || bet < 1n || bet > LC.state.wallet, allInDisabled: animating() });
  }
  const stopEngine = () => { if (engine) { engine.stop(); engine = null; } };

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(rect.width * dpr);
    H = Math.round(rect.height * dpr);
    canvas.width = W;
    canvas.height = H;
    draw(flight ? flightTime() : 0, flight && round ? round.phase : 'idle');
  }

  function draw(t, state) {
    if (!ctx || !W) return;
    const m = Math.min(Crash.multiplierAt(t), round && state === 'crashed' ? round.point : Infinity);
    ctx.clearRect(0, 0, W, H);
    const pad = 34 * dpr;
    const maxT = Math.max(6, t * 1.15);
    const maxM = Math.max(2, (m / 100) * 1.2);
    const X = s => pad + (s / maxT) * (W - pad * 1.6);
    const Y = x => H - pad - ((x - 1) / (maxM - 1)) * (H - pad * 1.8);
    // grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1 * dpr;
    ctx.font = `700 ${11 * dpr}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    // About 5 grid lines at "nice" steps (0.5, 1, 2, 5, 10, 20, 50 ...).
    const raw = (maxM - 1) / 5;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const n = raw / mag;
    const step = (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
    for (let v = 1; v <= maxM; v += step) {
      ctx.beginPath();
      ctx.moveTo(pad, Y(v));
      ctx.lineTo(W - pad * 0.6, Y(v));
      ctx.stroke();
      ctx.fillText(v.toFixed(v % 1 ? 1 : 0) + '×', pad - 6 * dpr, Y(v));
    }
    if (!flight) return;
    // the curve
    const color = state === 'crashed' ? '#FF4D6D' : '#FF8A3D';
    ctx.beginPath();
    const N = 80;
    let lx = X(0), ly = Y(1);
    for (let i = 0; i <= N; i++) {
      const s = (t * i) / N;
      lx = X(s);
      ly = Y(Math.min(Crash.multiplierAt(s), m) / 100);
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 4 * dpr;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * dpr;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineTo(lx, H - pad);
    ctx.lineTo(X(0), H - pad);
    ctx.closePath();
    ctx.fillStyle = state === 'crashed' ? 'rgba(255,77,109,0.12)' : 'rgba(255,138,61,0.14)';
    ctx.fill();
    // rocket or explosion at the tip
    ctx.font = `${26 * dpr}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(state === 'crashed' ? '💥' : '🚀', lx, ly - 6 * dpr);
  }

  function setMult(h, cls = '') {
    els.mult.textContent = fmtX(h);
    els.mult.className = 'crash-mult' + (cls ? ' ' + cls : '');
    // "Heat" from 0 at 1x to 1 at 20x: the number warms from white to gold to red and grows (theme in polish.css).
    els.mult.style.setProperty('--heat', Math.min(1, Math.max(0, Math.log10(h / 100) / Math.log10(20))).toFixed(3));
  }

  function renderHistory() {
    els.history.innerHTML = history.length
      ? history.map(h => `<span class="hist wide ${h >= 200 ? 'crash-hi' : 'crash-lo'}">${fmtX(h)}</span>`).join('')
      : '<span class="muted">None yet</span>';
  }

  // ---- 3D (STEP 7)
  let cineOn = false;
  const in3d = () => LC.three3d.active('crash');
  // Called every frame, so it talks to the scene directly instead of through LC.three3d.call.
  function scene3d(fn, arg) {
    if (!in3d()) return;
    const sc = LC.three3d.scene('crash');
    try { if (sc && sc[fn]) sc[fn](arg); } catch (e) { console.warn(`crash3d.${fn} failed`, e); }
  }
  function endCine(delay = 0) {
    if (!cineOn) return;
    cineOn = false;
    setTimeout(() => { scene3d('setCinematic', false); LC.cine.end(); }, delay);
  }

  function loop() {
    const t = flightTime();
    const m = Crash.multiplierAt(t);
    if (m >= round.point) {
      // The rocket reached its (already decided) crash point.
      const lost = round.phase !== 'cashed';
      stopEngine();
      LC.sound.play('crash_explode');
      if (round.phase !== 'cashed') LC.fx.shake('big');
      scene3d('crash');
      endCine(1200);
      if (round.phase === 'flying') {
        Crash.crash(round);
        LC.finishRound('crash', 0n, { stage: els.stage, allIn: allInRound }, roundId);
        allInRound = false;
      }
      if (lost) msg('');
      else msg(`${els.msg.textContent} · it crashed at ${fmtX(round.point)}`, 'good');
      setMult(round.point, 'crashed');
      draw(Crash.secondsUntil(round.point), 'crashed');
      history.unshift(round.point);
      history.splice(15);
      renderHistory();
      flight = null;
      raf = null;
      render();
      return;
    }
    if (round.phase === 'flying') {
      setMult(m);
      panel.setMain({ label: `CASH OUT ${LC.money((round.bet * BigInt(m)) / 100n)}` });
      if (engine) engine.set(m / 100);
    }
    scene3d('setMultiplier', Math.min(m, round.point) / 100);
    draw(t, round.phase);
    raf = requestAnimationFrame(loop);
  }

  function launch() {
    if (flying() || animating()) return;
    const bet = panel.get();
    if (bet < 1n || bet > LC.state.wallet) {
      msg(bet < 1n ? 'Tap the chips to make a bet.' : 'That bet is more than your wallet.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    // Cinematic or not is rolled first, on its own, before the crash point.
    const cinematic = LC.cine.roll('crash', { allIn: allInRound });
    // The crash point is decided now and saved with the bet.
    const next = Crash.startRound(bet);
    if (allInRound) next.point = Lucky.luckyCrashPoint(); // ALL IN: the best of a few rockets
    const startedAt = Date.now();
    const id = LC.startRound('crash', bet, { bet, point: next.point, startedAt });
    if (!id) { allInRound = false; return; }
    panel.remember();
    if (allInRound) LC.allIn.begin();
    round = next;
    roundId = id;
    flight = { startedAt, fastFrom: null };
    engine = LC.sound.loop('crash_engine');
    msg('Cash out before it crashes!');
    setMult(100);
    scene3d('reset');
    scene3d('launch');
    if (cinematic && in3d()) {
      cineOn = true;
      // Tapping the game skips only the camera ride. Cash Out is a separate button, so it never cashes out by accident.
      LC.cine.begin('crash', els.stage, { onSkip: () => scene3d('setCinematic', false) });
      scene3d('setCinematic', true);
    }
    render();
    raf = requestAnimationFrame(loop);
  }

  function cashOut() {
    if (!flying()) return;
    const t = flightTime();
    const m = Crash.multiplierAt(t);
    const payout = Crash.cashOut(round, m);
    if (payout === null) return; // too early (1.00x) or too late: the loop shows the crash
    stopEngine();
    LC.sound.play('cashout');
    const st = LC.state.stats;
    st.crashBest = Math.max(st.crashBest || 0, m);
    if (m < 110) st.paperHands = (st.paperHands || 0) + 1;
    const net = LC.finishRound('crash', payout, { stage: els.stage, allIn: allInRound, extra: { cashedAt: m } }, roundId);
    allInRound = false;
    setMult(m, 'cashed');
    scene3d('cashedOut', m / 100);
    if (net !== null) msg(`Cashed out at ${fmtX(m)}`, 'good');
    flight.fastFrom = t; // show the rest of the flight quickly
    flight.startedAt = Date.now() - t * 1000;
    render();
  }

  // Leaving mid-flight: cash out right now if the rocket is still flying.
  function finishNow() {
    if (!flying()) return;
    const m = Crash.multiplierAt(flightTime());
    if (m > 100 && m <= round.point) cashOut();
    else {
      Crash.crash(round);
      stopEngine();
      LC.finishRound('crash', 0n, { quiet: true }, roundId);
    }
  }

  LC.crash = {
    init() {
      canvas = LC.$('#crashCanvas');
      ctx = canvas.getContext('2d');
      els.msg = LC.$('#crMsg');
      els.stage = LC.$('#crashStage');
      els.mult = LC.$('#crMult');
      els.history = LC.$('#crHistory');
      panel = createBetPanel(LC.$('#crashPanel'), {
        game: 'crash', mainLabel: 'LAUNCH',
        onMain: () => (flying() ? cashOut() : launch()),
        onAllIn: () => { if (flying() || animating()) return; allInRound = true; launch(); },
        onChange: () => render(),
      });
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('crash', e)) return;
        if (e.code === 'Space' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON')) {
          e.preventDefault();
          if (flying()) cashOut();
          else launch();
        }
      });
      LC.on('chips', () => render());
      window.addEventListener('resize', resize);
      if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(canvas);
      LC.registerScreen('crash', {
        onShow() {
          resize();
          render();
          LC.three3d.mount('crash', els.stage).then(sc => { if (sc && !flying()) scene3d('reset'); });
        },
        onHide() { endCine(); LC.three3d.unmount('crash'); },
        leaveWarning: () => (flying() ? `If you leave now, you cash out at ${fmtX(Crash.multiplierAt(flightTime()))}.` : null),
        finishNow,
      });
      // A flight left by a closed page never cashed out, so the bet is lost.
      LC.registerRecovery('crash', data => ({ payout: 0n, text: `No cash-out. It crashed at ${fmtX(data.point)}` }));
      renderHistory();
      render();
      setMult(100);
    },
  };
}
