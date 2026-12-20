/* Lucky Chips: Plinko screen (simple 2D version; 3D comes in STEP 7).
   The ball's whole path is decided by js/logic/plinko.js BEFORE it drops,
   and the animation just follows it. */
import { CONFIG } from '../config.js';
import * as Plinko from './logic/plinko.js';
import { createBetPanel } from './betpanel.js';
import * as Lucky from './logic/allin.js';

{
  const LC = window.LC;
  const els = {};
  let panel;
  let busy = false;
  let allInRound = false;
  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let ball = null; // { x, y } in canvas pixels while a ball is falling
  let litPegs = new Map(); // "row:index" -> time it was hit
  let litSlot = -1;
  let raf = null;

  const ROWS = () => CONFIG.PLINKO.ROWS;
  const MULTS = () => CONFIG.PLINKO.MULTIPLIERS;

  // ------------------------------------------------------------ geometry
  function geo() {
    const rows = ROWS();
    const sxMax = W / (rows + 1.6);
    const vertical = sxMax / dpr < 34; // narrow screens: write the slot labels sideways
    const slotH = vertical ? sxMax * 2.3 : Math.max(28 * dpr, H * 0.07);
    const top = H * 0.06;
    const sy = (H - top - slotH - H * 0.04) / rows;
    const sx = Math.min(sxMax, sy * 1.2);
    return { rows, sx, sy, top, slotH, vertical, cx: W / 2, pegR: Math.max(2 * dpr, sx * 0.08), ballR: Math.max(4.5 * dpr, sx * 0.22) };
  }
  // Peg i of row r sits at offset (i - (r + 2) / 2) peg-widths from the center.
  const pegX = (g, r, i) => g.cx + (i - (r + 2) / 2) * g.sx;
  const rowY = (g, r) => g.top + r * g.sy;
  const slotX = (g, k) => g.cx + (k - g.rows / 2) * g.sx;
  const slotY = g => rowY(g, g.rows - 1) + g.sy * 0.75;

  function multColor(m) {
    if (m >= 10) return '#FF4D6D';
    if (m >= 3) return '#FF8A3D';
    if (m >= 1) return '#FFC83D';
    return '#4FA8FF';
  }

  function resize() {
    if (!canvas) return;
    const css = canvas.parentElement.clientWidth - 20;
    if (css <= 0) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(css * dpr);
    // Tall enough for 16 rows, but short enough that the DROP button stays on screen.
    // On phones the game area has a fixed height (the whole game fits one screen), so use what is left there.
    const wrap = canvas.parentElement;
    const fixed = getComputedStyle(wrap).containerType === 'size';
    const msg = wrap.querySelector('.game-msg');
    const room = fixed ? wrap.clientHeight - 20 - (msg ? msg.offsetHeight + 12 : 0) : Math.max(360, window.innerHeight - 330);
    H = Math.round(Math.max(200, Math.min(css * 1.15, 620, room)) * dpr);
    canvas.width = W;
    canvas.height = H;
    canvas.style.height = H / dpr + 'px';
    draw();
  }

  function draw() {
    if (!ctx || !W) return;
    const g = geo();
    const now = performance.now();
    ctx.clearRect(0, 0, W, H);
    // pegs
    for (let r = 0; r < g.rows; r++) {
      for (let i = 0; i < r + 3; i++) {
        const hit = litPegs.get(`${r}:${i}`);
        const glow = hit ? Math.max(0, 1 - (now - hit) / 400) : 0;
        const px = pegX(g, r, i), py = rowY(g, r), pr = g.pegR * (1 + glow * 0.6);
        // a shiny metal peg, lit from the top left
        const metal = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.4, pr * 0.1, px, py, pr);
        metal.addColorStop(0, '#ffffff');
        metal.addColorStop(0.45, glow ? '#ffe9a8' : '#cfd6ea');
        metal.addColorStop(1, glow ? '#c99a2e' : '#7d84a3');
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fillStyle = metal;
        ctx.shadowColor = glow ? '#FFC83D' : 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = glow ? 14 * dpr : 3 * dpr;
        ctx.shadowOffsetY = glow ? 0 : 1.5 * dpr;
        ctx.fill();
        ctx.shadowOffsetY = 0;
      }
    }
    ctx.shadowBlur = 0;
    // slots
    const y = slotY(g);
    MULTS().forEach((m, k) => {
      const x = slotX(g, k);
      const w = g.sx * 0.9;
      const lit = k === litSlot;
      ctx.fillStyle = multColor(m);
      ctx.globalAlpha = lit ? 1 : 0.85;
      roundRect(x - w / 2, y + (lit ? 4 * dpr : 0), w, g.slotH, 6 * dpr);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = m >= 1 && m < 3 ? '#3a2a00' : '#fff';
      const label = (m >= 1000 ? `${m / 1000}K` : String(m)) + '×';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.translate(x, y + g.slotH / 2 + (lit ? 4 * dpr : 0));
      if (g.vertical) {
        ctx.rotate(-Math.PI / 2);
        ctx.font = `800 ${Math.round(g.sx * 0.52)}px Nunito, system-ui, sans-serif`;
      } else {
        ctx.font = `800 ${Math.round(Math.min(g.sx * 0.3, 15 * dpr))}px Nunito, system-ui, sans-serif`;
      }
      ctx.fillText(label, 0, 0);
      ctx.restore();
    });
    // ball
    if (ball) {
      const grad = ctx.createRadialGradient(ball.x - g.ballR * 0.3, ball.y - g.ballR * 0.3, 1, ball.x, ball.y, g.ballR);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#FFC83D');
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, g.ballR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.shadowColor = '#FFC83D';
      ctx.shadowBlur = 16 * dpr;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Follow the decided path: one hop per row, then into the slot.
  function animateDrop(path) {
    return new Promise(resolve => {
      const g = geo();
      const pts = [{ x: g.cx, y: g.top - g.sy * 0.9, row: -1 }];
      let rights = 0;
      for (let r = 0; r < g.rows; r++) {
        const i = rights + 1; // the peg the ball lands on in this row
        pts.push({ x: pegX(g, r, i), y: rowY(g, r) - g.pegR - g.ballR, row: r, peg: i });
        rights += path[r];
      }
      pts.push({ x: slotX(g, rights), y: slotY(g) + g.slotH * 0.35, row: g.rows });
      const SEG = 140;
      const t0 = performance.now();
      let lastSeg = -1;
      const frame = now => {
        const e = (now - t0) / SEG;
        const seg = Math.min(pts.length - 2, Math.floor(e));
        const t = Math.min(1, e - seg);
        const a = pts[seg];
        const b = pts[seg + 1];
        if (seg !== lastSeg) {
          lastSeg = seg;
          if (a.row >= 0 && a.row < g.rows) {
            litPegs.set(`${a.row}:${a.peg}`, now);
            LC.sound.play('plinko_peg', { row: a.row });
          }
        }
        // small hop up, then fall to the next peg
        const hop = seg === 0 ? 0 : g.sy * 0.35 * 4 * t * (1 - t);
        ball = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t * t - hop };
        draw();
        if (e < pts.length - 1) raf = requestAnimationFrame(frame);
        else {
          ball = { x: b.x, y: b.y };
          draw();
          resolve();
        }
      };
      raf = requestAnimationFrame(frame);
    });
  }

  function msg(text, kind = '') {
    els.msg.textContent = text;
    els.msg.className = 'game-msg' + (kind ? ' ' + kind : '');
  }
  function renderButtons() {
    const bet = panel.get();
    panel.lock(busy);
    panel.setMain({ label: 'DROP', disabled: busy || bet < 1n || bet > LC.state.wallet });
  }

  async function drop() {
    if (busy) return;
    const bet = panel.get();
    if (bet < 1n || bet > LC.state.wallet) {
      msg(bet < 1n ? 'Tap the chips to make a bet.' : 'That bet is more than your wallet.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    // Cinematic or not is rolled first, on its own, so it never hints at the result.
    const cinematic = LC.cine.roll('plinko', { allIn: allInRound });
    // Decide the path and payout first, save them with the bet, then animate.
    const d = allInRound ? Lucky.luckyPlinko(bet) : Plinko.drop();
    const payout = Plinko.payout(bet, d.slot);
    const id = LC.startRound('plinko', bet, { path: d.path, slot: d.slot, payout });
    if (!id) { allInRound = false; return; }
    panel.remember();
    if (allInRound) {
      LC.allIn.begin();
      setTimeout(() => LC.allIn.reveal(), 1300);
    }
    busy = true;
    litSlot = -1;
    renderButtons();
    msg('');
    if (LC.three3d.active('plinko')) {
      // 3D (STEP 7): the scene follows the decided path into the decided slot.
      const run = () => LC.three3d.call('plinko', 'drop', {
        path: d.path, slot: d.slot, cinematic,
        onPeg: row => LC.sound.play('plinko_peg', { row }),
        onLand: () => {},
      }, 20000);
      await (cinematic ? LC.cine.run('plinko', els.stage, run) : run());
    } else {
      await animateDrop(d.path);
    }
    litSlot = d.slot;
    draw();
    const m = Plinko.multiplierFor(d.slot);
    LC.sound.play('plinko_land', { multiplier: m });
    if (m >= 1000) LC.state.stats.plinkoEdge = (LC.state.stats.plinkoEdge || 0) + 1;
    const net = LC.finishRound('plinko', payout, { stage: els.stage, allIn: allInRound, extra: { multiplier: m } }, id);
    allInRound = false;
    // Wins get a short line; losses get no text.
    msg(net !== null && net > 0n ? `${m}×` : '', net > 0n ? 'good' : '');
    busy = false;
    renderButtons();
    setTimeout(() => { if (!busy) { ball = null; draw(); } }, 900);
  }

  LC.plinko = {
    init() {
      canvas = LC.$('#plinkoCanvas');
      ctx = canvas.getContext('2d');
      els.msg = LC.$('#plMsg');
      els.stage = LC.$('#plinkoStage');
      panel = createBetPanel(LC.$('#plinkoPanel'), {
        game: 'plinko', mainLabel: 'DROP',
        onMain: drop,
        onAllIn: () => { if (busy) return; allInRound = true; drop(); },
        onChange: renderButtons,
      });
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('plinko', e)) return;
        if (e.code === 'Space' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON')) {
          e.preventDefault();
          drop();
        }
      });
      LC.on('chips', () => renderButtons());
      window.addEventListener('resize', resize);
      // Redraw when the board's box changes size (only width changes matter, so the canvas can't feed back into it).
      if (window.ResizeObserver) { let lastW = 0, lastH = 0; new ResizeObserver(([e]) => { const { width, height } = e.contentRect; if (Math.abs(width - lastW) > 1 || Math.abs(height - lastH) > 1) { lastW = width; lastH = height; resize(); } }).observe(canvas.parentElement); }
      LC.registerScreen('plinko', {
        onShow() {
          resize();
          renderButtons();
          LC.three3d.mount('plinko', els.stage).then(sc => { if (sc) LC.three3d.call('plinko', 'setMultipliers', CONFIG.PLINKO.MULTIPLIERS); });
        },
        onHide() { LC.three3d.unmount('plinko'); },
      });
      // A drop left unfinished by a closed page pays its saved result.
      LC.registerRecovery('plinko', data => ({ payout: LC.big(data.payout), text: `Landed on ${Plinko.multiplierFor(data.slot)}×` }));
      renderButtons();
    },
  };
}
