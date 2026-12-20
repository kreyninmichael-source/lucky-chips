/* Lucky Chips: Prize Wheel (World 2, played with Gems). The segment is decided first and saved with the
   bet; the wheel then spins and slows to a stop with that segment under the pointer. */
import * as Wheel from '../logic/wheel.js';
import * as Lucky from '../logic/allin.js';
import { createBetPanel } from '../betpanel.js';

{
  const LC = window.LC;
  const els = {};
  let panel, busy = false, allInRound = false, angle = 0, pendingFinish = null;
  const S = () => LC.state.wheel;
  const risk = () => (Wheel.RISKS.includes(S().risk) ? S().risk : 'medium');
  const msg = (t, cls = '') => { els.msg.textContent = t; els.msg.className = `game-msg ${cls}`; };

  function colorFor(m) {
    if (m === 0) return ['#1a2140', '#2a355e'];
    if (m < 1.6) return ['#2f6bff', '#6ea0ff'];
    if (m < 2.5) return ['#7c4dff', '#b49cff'];
    if (m < 5) return ['#ff8a3d', '#ffc27a'];
    return ['#ffcc33', '#fff1a8'];
  }

  function draw() {
    const c = els.canvas, ctx = c.getContext('2d');
    const segs = Wheel.segments(risk());
    const n = segs.length, R = c.width / 2, step = (Math.PI * 2) / n;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(R, R);
    for (let i = 0; i < n; i++) {
      // segment i is centered at the top when the wheel is at 0 degrees, then clockwise
      const a0 = -Math.PI / 2 + i * step - step / 2, a1 = a0 + step;
      const [dark, light] = colorFor(segs[i]);
      const g = ctx.createRadialGradient(0, 0, R * 0.25, 0, 0, R * 0.98);
      g.addColorStop(0, dark); g.addColorStop(1, light);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 0.96, a0, a1); ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(5,8,25,0.85)'; ctx.lineWidth = 3; ctx.stroke();
      // label
      ctx.save();
      ctx.rotate(a0 + step / 2);
      ctx.translate(R * 0.72, 0);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = segs[i] === 0 ? 'rgba(255,255,255,0.45)' : '#fff';
      ctx.font = `${Math.round(R * 0.085)}px "Lilita One", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
      ctx.fillText(segs[i] === 0 ? '0' : `${segs[i]}×`, 0, 0);
      ctx.restore();
    }
    // rim with lights
    ctx.beginPath(); ctx.arc(0, 0, R * 0.97, 0, Math.PI * 2); ctx.lineWidth = R * 0.05; ctx.strokeStyle = '#c9d6ff'; ctx.stroke();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * step;
      ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97, R * 0.018, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#7fe3ff'; ctx.shadowBlur = 10; ctx.fill();
    }
    ctx.restore();
    // legend
    const counts = {};
    segs.forEach(m => { counts[m] = (counts[m] || 0) + 1; });
    els.legend.innerHTML = Object.keys(counts).map(Number).sort((a, b) => a - b).map(m => {
      const [d, l] = colorFor(m);
      return `<span class="wl-item" style="--a:${d};--b:${l}"><b>${m === 0 ? '0×' : m + '×'}</b><small>${counts[m]} of ${segs.length}</small></span>`;
    }).join('');
    els.risk.querySelectorAll('[data-risk]').forEach(b => b.classList.toggle('on', b.dataset.risk === risk()));
  }

  function renderButtons() {
    const bet = panel.get();
    panel.setMain({ label: 'SPIN', disabled: busy || bet < 1n || bet > LC.state.gems, allInDisabled: busy });
    els.risk.querySelectorAll('button').forEach(b => { b.disabled = busy; });
  }

  function finish(i, payout, id) {
    pendingFinish = null;
    const m = Wheel.multiplierAt(risk(), i);
    els.hub.textContent = m === 0 ? '0×' : `${m}×`;
    els.hub.classList.toggle('win', m > 1);
    LC.sound.play('roulette_ball');
    const net = LC.finishRound('wheel', payout, { stage: els.stage, allIn: allInRound, lostEls: [els.hub] }, id);
    allInRound = false;
    msg(net !== null && net > 0n ? `${m}×!` : m === 1 ? 'Bet back' : '', net > 0n ? 'good' : '');
    busy = false;
    panel.lock(false);
    renderButtons();
  }

  async function spin() {
    if (busy) return;
    const bet = panel.get();
    if (bet < 1n || bet > LC.state.gems) {
      msg(bet < 1n ? 'Tap the chips to bet Gems.' : 'That is more Gems than you have.');
      LC.sound.play('error');
      allInRound = false;
      return;
    }
    const rk = risk();
    const i = allInRound ? Lucky.luckyWheel(rk) : Wheel.spin(rk);
    const payout = Wheel.payout(bet, rk, i);
    const id = LC.startRound('wheel', bet, { i, risk: rk, payout });
    if (!id) { allInRound = false; return; }
    panel.remember();
    busy = true;
    panel.lock(true);
    renderButtons();
    msg('');
    els.hub.textContent = '';
    els.hub.classList.remove('win');
    if (allInRound) LC.allIn.begin();
    LC.sound.play('roulette_spin');
    pendingFinish = () => finish(i, payout, id);
    // Land segment i under the pointer, a few full turns from where the wheel is now (with a tiny wobble inside it).
    const n = Wheel.segments(rk).length;
    const seg = 360 / n;
    const wobble = (Math.random() - 0.5) * seg * 0.6;
    const base = angle - (angle % 360);
    angle = base + 360 * (allInRound ? 7 : 5) - i * seg + wobble;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = still ? 200 : allInRound ? 5200 : 3800;
    if (allInRound) setTimeout(() => LC.allIn.reveal(), dur * 0.55);
    const anim = els.canvas.animate([{ transform: els.canvas.style.transform || 'rotate(0deg)' }, { transform: `rotate(${angle}deg)` }],
      { duration: dur, easing: 'cubic-bezier(0.12, 0.7, 0.12, 1)', fill: 'forwards' });
    await anim.finished.catch(() => {});
    els.canvas.style.transform = `rotate(${angle}deg)`;
    anim.cancel();
    if (pendingFinish) pendingFinish();
  }

  LC.wheel = {
    init() {
      els.canvas = LC.$('#wheelCanvas');
      els.hub = LC.$('#wheelHub');
      els.legend = LC.$('#wheelLegend');
      els.risk = LC.$('#wheelRisk');
      els.msg = LC.$('#wheelMsg');
      els.stage = LC.$('#wheelStage');
      panel = createBetPanel(LC.$('#wheelPanel'), {
        game: 'wheel', currency: 'gems', mainLabel: 'SPIN',
        onMain: spin,
        onAllIn: () => { if (busy) return; allInRound = true; spin(); },
        onChange: renderButtons,
      });
      els.risk.addEventListener('click', e => {
        const b = e.target.closest('[data-risk]');
        if (!b || busy) return;
        S().risk = b.dataset.risk;
        LC.save();
        draw();
      });
      document.addEventListener('keydown', e => {
        if (!LC.keyAllowed('wheel', e)) return;
        if (e.code === 'Space') { e.preventDefault(); spin(); }
      });
      LC.on('chips', () => renderButtons());
      LC.registerScreen('wheel', {
        onShow() { draw(); renderButtons(); },
        finishNow() { if (pendingFinish) pendingFinish(); },
      });
      LC.registerRecovery('wheel', d => ({ payout: LC.big(d.payout), text: `Landed on ${Wheel.multiplierAt(d.risk, d.i)}×` }));
      if (document.fonts) document.fonts.ready.then(draw);
      draw();
      renderButtons();
    },
  };
}
