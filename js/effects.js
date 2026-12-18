/* Lucky Chips: confetti, coin shower, big-win overlay and floating numbers. */
{
  const LC = (window.LC = window.LC || {});

  const COLORS = ['#ffcc4d', '#ff3cac', '#2de2e6', '#9d4edd', '#39ff88', '#ffffff', '#ff7a45'];
  const MAX_PARTICLES = 700;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let parts = [];
  let raf = null;
  let coinSprite = null;

  const rnd = (a, b) => a + Math.random() * (b - a);

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeCoinSprite() {
    const s = 64;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s * 0.38, s * 0.35, 4, s / 2, s / 2, s / 2);
    grad.addColorStop(0, '#fff6c2');
    grad.addColorStop(0.45, '#ffcc4d');
    grad.addColorStop(1, '#b07a0c');
    g.fillStyle = grad;
    g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.strokeStyle = '#8a5a00';
    g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 8, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#9a6400';
    g.font = 'bold 26px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('★', s / 2, s / 2 + 1);
    return c;
  }

  function start() {
    if (parts.length > MAX_PARTICLES) parts.splice(0, parts.length - MAX_PARTICLES);
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life++;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.g;
      if (p.kind === 'confetti') {
        if (p.vy > 3.2) p.vy = 3.2; // flutter: low terminal velocity
        p.x += p.vx + Math.sin(p.life * 0.08 + p.seed) * 0.8;
        p.y += p.vy;
        p.rot += p.vr;
        p.tilt += p.vt;
      } else {
        p.x += p.vx;
        p.y += p.vy;
        p.spin += p.vs;
        if (!p.bounced && p.y > H - p.r && p.vy > 0) {
          p.bounced = true;
          p.y = H - p.r;
          p.vy *= -0.42;
          p.vx *= 0.6;
        }
      }
      const off = p.y > H + 60 || p.x < -120 || p.x > W + 120;
      if (p.life >= p.max || off) { parts.splice(i, 1); continue; }
      const alpha = p.life > p.max - 40 ? (p.max - p.life) / 40 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      } else {
        const sx = Math.max(0.12, Math.abs(Math.cos(p.spin)));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(sx, 1);
        ctx.drawImage(coinSprite, -p.r, -p.r, p.r * 2, p.r * 2);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    if (parts.length) {
      raf = requestAnimationFrame(loop);
    } else {
      raf = null;
      ctx.clearRect(0, 0, W, H);
    }
  }

  // Confetti cannons fire from both sides of the screen.
  function confetti({ count = 120 } = {}) {
    if (!ctx) return;
    if (reduced) count = Math.round(count / 4);
    for (let i = 0; i < count; i++) {
      const left = i % 2 === 0;
      const rise = H * rnd(0.45, 0.9);
      parts.push({
        kind: 'confetti',
        x: left ? rnd(-10, 20) : W - rnd(-10, 20),
        y: H * rnd(0.6, 0.95),
        vx: (left ? 1 : -1) * W * rnd(0.004, 0.012),
        vy: -Math.sqrt(2 * 0.3 * rise),
        g: 0.3, drag: 0.99,
        w: rnd(6, 11), h: rnd(9, 16),
        rot: rnd(0, 6.28), vr: rnd(-0.2, 0.2),
        tilt: rnd(0, 6.28), vt: rnd(0.05, 0.2),
        seed: rnd(0, 6.28),
        color: COLORS[i % COLORS.length],
        life: 0, max: rnd(200, 300),
      });
    }
    start();
  }

  // Gold coins rain down from the top and bounce once on the floor.
  function coins({ count = 60 } = {}) {
    if (!ctx) return;
    if (reduced) count = Math.round(count / 4);
    for (let i = 0; i < count; i++) {
      parts.push({
        kind: 'coin',
        x: rnd(0, W), y: rnd(-H * 0.7, -20),
        vx: rnd(-1.2, 1.2), vy: rnd(2, 6),
        g: 0.22, drag: 0.996,
        r: rnd(10, 17),
        spin: rnd(0, 6.28), vs: rnd(0.1, 0.28),
        life: 0, max: rnd(260, 360),
      });
    }
    start();
  }

  // Big win overlay with counting amount.
  let bwTimer = null;
  let bwRaf = null;
  function bigWin(title, amount, kind = 'big') {
    const el = document.getElementById('bigWin');
    const titleEl = document.getElementById('bwTitle');
    const amtEl = document.getElementById('bwAmount');
    titleEl.textContent = title;
    el.className = 'bigwin ' + kind;
    void el.offsetWidth; // restart CSS animation
    el.classList.add('show');
    const start = performance.now();
    const dur = kind === 'jackpot' ? 2600 : 1600;
    cancelAnimationFrame(bwRaf);
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      amtEl.textContent = '+' + LC.money(t >= 1 ? amount : (amount * BigInt(Math.round(e * 1000))) / 1000n);
      if (t < 1) bwRaf = requestAnimationFrame(step);
    };
    bwRaf = requestAnimationFrame(step);
    clearTimeout(bwTimer);
    bwTimer = setTimeout(hideBigWin, kind === 'jackpot' ? 5500 : 3800);
  }
  function hideBigWin() {
    clearTimeout(bwTimer);
    document.getElementById('bigWin').classList.remove('show');
  }

  // "+250" style text that drops from the chip counter.
  function floatChips(text, color) {
    const pill = document.getElementById('chipPill');
    if (!pill) return;
    const r = pill.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'float-text';
    el.textContent = text;
    if (color) el.style.color = color;
    el.style.left = r.left + r.width / 2 + 'px';
    el.style.top = r.bottom + 2 + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  function shake() {
    if (reduced) return;
    const app = document.getElementById('app');
    app.classList.remove('shake');
    void app.offsetWidth;
    app.classList.add('shake');
    setTimeout(() => app.classList.remove('shake'), 600);
  }

  function nudge(el) {
    if (!el) return;
    el.classList.remove('nudge');
    void el.offsetWidth;
    el.classList.add('nudge');
    setTimeout(() => el.classList.remove('nudge'), 450);
  }

  LC.fx = {
    init() {
      canvas = document.getElementById('fxCanvas');
      ctx = canvas.getContext('2d');
      coinSprite = makeCoinSprite();
      resize();
      window.addEventListener('resize', resize);
      document.getElementById('bigWin').addEventListener('click', hideBigWin);
    },
    confetti, coins, bigWin, hideBigWin, floatChips, shake, nudge,
  };
}
