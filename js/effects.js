/* Lucky Chips: win celebrations, coins, confetti, floating numbers, screen shake.
   Sizes follow the design spec (by how many times the bet came back):
   small (< 5x), big (5x to 24x), mega (25x+), jackpot / ALL IN win, and push (bet back exactly). */
{
  const LC = (window.LC = window.LC || {});
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CHIP_COLORS = ['#F5F5F5', '#E53935', '#1E88E5', '#43A047', '#FB8C00', '#212121', '#EC407A', '#8E24AA', '#FDD835', '#00ACC1', '#FFB300'];
  const MAX_PARTICLES = 900;

  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let parts = [];
  let raf = null;
  let coinSprite = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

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
    grad.addColorStop(0.45, '#FFC83D');
    grad.addColorStop(1, '#b07a0c');
    g.fillStyle = grad;
    g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.strokeStyle = '#8a5a00';
    g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 8, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#9a6400';
    g.font = '900 26px "Lilita One", system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('$', s / 2, s / 2 + 1);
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
        if (p.vy > 3.2) p.vy = 3.2;
        p.x += p.vx + Math.sin(p.life * 0.08 + p.seed) * 0.8;
        p.y += p.vy;
        p.rot += p.vr;
        p.tilt += p.vt;
      } else {
        p.x += p.vx;
        p.y += p.vy;
        p.spin += p.vs;
      }
      const off = p.y > H + 60 || p.x < -120 || p.x > W + 120;
      if (p.life >= p.max || off) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = p.life > p.max - 30 ? Math.max(0, (p.max - p.life) / 30) : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'confetti') {
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      } else if (p.kind === 'star') {
        ctx.rotate(p.spin);
        drawStar(p.r, p.color);
      } else if (p.kind === 'gem') {
        ctx.rotate(Math.sin(p.spin) * 0.4);
        drawGem(p.r, p.color);
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.scale(Math.max(0.12, Math.abs(Math.cos(p.spin))), 1);
        ctx.drawImage(coinSprite, -p.r, -p.r, p.r * 2, p.r * 2);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (parts.length) raf = requestAnimationFrame(loop);
    else { raf = null; ctx.clearRect(0, 0, W, H); }
  }

  // Confetti in every chip color, from both sides.
  function confetti({ count = 140, colors = CHIP_COLORS } = {}) {
    if (!ctx) return;
    if (reduced) count = Math.round(count / 4);
    for (let i = 0; i < count; i++) {
      const left = i % 2 === 0;
      parts.push({
        kind: 'confetti', x: left ? rnd(-10, 20) : W - rnd(-10, 20), y: H * rnd(0.55, 0.95),
        vx: (left ? 1 : -1) * W * rnd(0.004, 0.012), vy: -Math.sqrt(2 * 0.3 * H * rnd(0.45, 0.9)),
        g: 0.3, drag: 0.99, w: rnd(6, 11), h: rnd(9, 16), rot: rnd(0, 6.28), vr: rnd(-0.2, 0.2),
        tilt: rnd(0, 6.28), vt: rnd(0.05, 0.2), seed: rnd(0, 6.28), color: colors[i % colors.length], life: 0, max: rnd(200, 300),
      });
    }
    start();
  }

  function drawStar(r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? r * 0.45 : r;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }
  function drawGem(r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, -r * 0.2); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, -r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.35, -r * 0.2); ctx.lineTo(-r * 0.35, -r * 0.2);
    ctx.closePath();
    ctx.fill();
  }
  // A firework: a burst of sparks from one point.
  function firework(x, y) {
    const color = CHIP_COLORS[1 + Math.floor(Math.random() * (CHIP_COLORS.length - 1))];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const sp = rnd(2.5, 6);
      parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.06, drag: 0.97, r: rnd(2, 3.5), color, spin: 0, vs: 0, life: 0, max: rnd(50, 80) });
    }
    start();
  }

  // The win effect equipped in the shop rains down for `seconds`. `fill` makes it a downpour.
  function coins({ seconds = 1.5, fill = false } = {}) {
    if (!ctx) return;
    const style = document.body.dataset.effect || 'coins';
    if (style === 'confetti') { confetti({ count: fill ? 320 : 160, colors: ['#FF3B3B', '#FF9F1C', '#FFE31A', '#3DDC4A', '#1E9BFF', '#7B4DFF', '#FF4FD8'] }); return; }
    if (style === 'fireworks') {
      const bursts = Math.round(seconds * (fill ? 5 : 3));
      for (let i = 0; i < bursts; i++) setTimeout(() => firework(rnd(W * 0.15, W * 0.85), rnd(H * 0.15, H * 0.5)), i * 260);
      return;
    }
    const perFrame = reduced ? 0.3 : fill ? 4 : 1.4;
    const frames = Math.round(seconds * 60);
    let f = 0;
    let acc = 0;
    const spawn = () => {
      acc += perFrame;
      while (acc >= 1) {
        acc--;
        const p = { kind: 'coin', x: rnd(0, W), y: rnd(-60, -20), vx: rnd(-1.2, 1.2), vy: rnd(2, 6), g: 0.22, drag: 0.996, r: rnd(10, 18), spin: rnd(0, 6.28), vs: rnd(0.1, 0.28), life: 0, max: 400 };
        if (style === 'stars') { p.kind = 'star'; p.color = Math.random() < 0.7 ? '#FFC83D' : '#ffffff'; p.vs = rnd(-0.12, 0.12); }
        if (style === 'gems') { p.kind = 'gem'; p.color = ['#4FA8FF', '#2EE59D', '#FF4FD8', '#9B5CFF', '#FFC83D'][Math.floor(Math.random() * 5)]; }
        parts.push(p);
      }
      start();
      if (++f < frames) requestAnimationFrame(spawn);
    };
    spawn();
  }

  // Coins fly from one element to another (bank moves, Cash Out).
  function flyCoins(fromEl, toEl, count = 10) {
    if (!fromEl || !toEl) return;
    const a = fromEl.getBoundingClientRect();
    const b = toEl.getBoundingClientRect();
    for (let i = 0; i < count; i++) {
      const c = document.createElement('span');
      c.className = 'fly-coin';
      const sx = a.left + a.width / 2 + rnd(-a.width * 0.25, a.width * 0.25);
      const sy = a.top + a.height / 2 + rnd(-10, 10);
      c.style.left = sx + 'px';
      c.style.top = sy + 'px';
      document.body.appendChild(c);
      const dx = b.left + b.width / 2 - sx;
      const dy = b.top + b.height / 2 - sy;
      const lift = -60 - Math.random() * 60;
      const anim = c.animate([
        { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
        { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 + lift}px)) scale(1.1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.7)`, opacity: 0.9 },
      ], { duration: 650 + Math.random() * 200, delay: i * 45, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'backwards' });
      anim.onfinish = () => c.remove();
    }
    setTimeout(() => {
      toEl.classList.remove('receive');
      void toEl.offsetWidth;
      toEl.classList.add('receive');
    }, 600);
  }

  function shake(level = 'big') {
    if (reduced) return;
    const app = document.getElementById('app');
    app.classList.remove('shake-big', 'shake-mega');
    void app.offsetWidth;
    app.classList.add(level === 'mega' ? 'shake-mega' : 'shake-big');
    setTimeout(() => app.classList.remove('shake-big', 'shake-mega'), 600);
  }

  function flashRed() {
    const el = document.createElement('div');
    el.className = 'flash-red';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 450);
  }

  // "+$amount" floats up from an element (default: the middle of the game area).
  function floatWin(text, anchor) {
    const r = anchor ? anchor.getBoundingClientRect() : { left: W / 2, width: 0, top: H / 2, height: 0 };
    const el = document.createElement('div');
    el.className = 'float-win';
    el.textContent = text;
    el.style.left = r.left + r.width / 2 + 'px';
    el.style.top = r.top + r.height * 0.45 + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  // The green glow pulse around the game area for a small win.
  function glow(stage) {
    if (!stage) return;
    stage.classList.remove('win-glow');
    void stage.offsetWidth;
    stage.classList.add('win-glow');
    setTimeout(() => stage.classList.remove('win-glow'), 600);
  }

  // Big overlay celebrations. Resolves when finished (tap to skip after 1 second).
  let active = null;
  function overlay({ title, amount, kind, seconds, dim = false, rays = false, countUp = false }) {
    return new Promise(resolve => {
      const el = document.getElementById('celebrate');
      el.className = `celebrate show cel-${kind}${dim ? ' dim' : ''}`;
      el.innerHTML = `<div class="cel-content">${rays ? '<div class="cel-rays"></div>' : ''}
        <div class="cel-title">${title}</div>${amount !== null ? '<div class="cel-amount"></div>' : ''}
        ${kind !== 'push' ? '<div class="cel-skip">Tap to continue</div>' : ''}</div>`;
      const amtEl = el.querySelector('.cel-amount');
      let rafId = null;
      if (amtEl) {
        if (countUp) {
          const startT = performance.now();
          const dur = Math.min(seconds * 1000 * 0.7, 2500);
          const step = now => {
            const t = Math.min(1, (now - startT) / dur);
            const e = 1 - Math.pow(1 - t, 3);
            amtEl.textContent = '+' + LC.money(t >= 1 ? amount : (amount * BigInt(Math.round(e * 1000))) / 1000n);
            if (t < 1) rafId = requestAnimationFrame(step);
          };
          rafId = requestAnimationFrame(step);
        } else {
          amtEl.textContent = '+' + LC.money(amount);
        }
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        cancelAnimationFrame(rafId);
        clearTimeout(timer);
        clearTimeout(skipTimer);
        el.removeEventListener('pointerdown', onTap);
        el.className = 'celebrate';
        el.innerHTML = '';
        active = null;
        if (LC.sound) LC.sound.duck(false);
        resolve();
      };
      let canSkip = false;
      const skipTimer = setTimeout(() => { canSkip = true; el.classList.add('skippable'); }, 1000);
      const onTap = () => { if (canSkip) finish(); };
      if (kind !== 'push') el.addEventListener('pointerdown', onTap);
      const timer = setTimeout(finish, seconds * 1000);
      active = { finish };
    });
  }
  const skipActive = () => { if (active) active.finish(); };

  // Pick the celebration for a round. ratio = returned / bet. Returns a promise for the queue.
  function celebrate({ net, ratio, stage, jackpot = false, allIn = false }) {
    if (net <= 0n) return Promise.resolve();
    if (jackpot || allIn) {
      LC.sound.duck(true);
      LC.sound.play(allIn ? 'allin_win' : 'slots_jackpot');
      confetti({ count: 260 });
      setTimeout(() => confetti({ count: 160 }), 900);
      coins({ seconds: 2.5, fill: true });
      shake('mega');
      return overlay({ title: allIn ? 'ALL IN WIN!' : 'JACKPOT', amount: net, kind: 'jackpot', seconds: 4, dim: true, rays: true, countUp: true });
    }
    if (ratio >= LC.config.MEGA_WIN_AT) {
      LC.sound.duck(true);
      LC.sound.play('win_mega');
      coins({ seconds: 3, fill: true });
      shake('mega');
      return overlay({ title: 'MEGA WIN', amount: net, kind: 'mega', seconds: 3.4, dim: true, countUp: true });
    }
    if (ratio >= LC.config.BIG_WIN_AT) {
      LC.sound.duck(true);
      LC.sound.play('win_big');
      coins({ seconds: 1.5 });
      shake('big');
      return overlay({ title: 'BIG WIN', amount: net, kind: 'big', seconds: 2.2 });
    }
    LC.sound.play('win_small');
    glow(stage);
    floatWin('+' + LC.money(net), stage);
    return Promise.resolve();
  }

  // Level up: the level circle in the top bar bursts with gold sparkles, and
  // "LEVEL UP" with the new number and the bonus pops up in the middle for 1.5 seconds.
  function levelUp({ level, bonus, levels = 1, note = '' }) {
    return new Promise(resolve => {
      LC.sound.play('levelup');
      const ring = document.getElementById('tbLevel');
      if (ring) {
        ring.classList.remove('burst');
        void ring.offsetWidth;
        ring.classList.add('burst');
        const r = ring.getBoundingClientRect();
        sparkleBurst(r.left + r.width / 2, r.top + r.height / 2);
        setTimeout(() => ring.classList.remove('burst'), 900);
      }
      const el = document.getElementById('celebrate');
      el.className = 'celebrate show cel-level';
      el.innerHTML = `<div class="cel-content">
        <div class="lv-kicker">${levels > 1 ? `+${levels} levels` : ''}</div>
        <div class="cel-title">LEVEL UP</div>
        <div class="lv-circle"><span class="${LC.shortLevel(level).length > 4 ? 'long' : ''}">${LC.shortLevel(level)}</span></div>
        <div class="lv-bonus">+${LC.money(bonus)}</div>
        ${note ? `<div class="lv-note">${note}</div>` : ''}
      </div>`;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        el.removeEventListener('pointerdown', finish);
        el.className = 'celebrate';
        el.innerHTML = '';
        active = null;
        resolve();
      };
      active = { finish };
      setTimeout(finish, note ? 2300 : 1500);
    });
  }
  // A small level up (between the big ones): the level circle bursts and "+N levels" floats up from it.
  function levelTick({ levels = 1, bonus = 0n }) {
    const ring = document.getElementById('tbLevel');
    if (ring) {
      ring.classList.remove('burst');
      void ring.offsetWidth;
      ring.classList.add('burst');
      const r = ring.getBoundingClientRect();
      sparkleBurst(r.left + r.width / 2, r.top + r.height / 2);
      const t = document.createElement('div');
      t.className = 'float-level';
      t.textContent = `+${Number(levels).toLocaleString('en-US')} level${levels === 1 ? '' : 's'}${bonus > 0n ? ` · +${LC.money(bonus)}` : ''}`;
      t.style.left = r.left + r.width / 2 + 'px';
      t.style.top = r.bottom + 4 + 'px';
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 1300);
      setTimeout(() => ring.classList.remove('burst'), 900);
    }
    LC.sound.play('rankup_division');
    return Promise.resolve();
  }

  // After every round: "+N XP" floats down from the level ring; on a win streak, "3 in a row" with a flame.
  function xpGain({ text, streak = 0 }) {
    const ring = document.getElementById('tbLevel');
    if (!ring || document.hidden) return;
    const r = ring.getBoundingClientRect();
    const t = document.createElement('div');
    t.className = 'float-level float-xp';
    t.innerHTML = `${text}${streak ? ` <span class="streak">${LC.icon('flame', { size: 14 })}${streak} in a row</span>` : ''}`;
    t.style.left = r.left + r.width / 2 + 'px';
    t.style.top = r.bottom + 4 + 'px';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1300);
  }

  // Gold and white sparkles bursting out from a point.
  function sparkleBurst(x, y) {
    if (!ctx) return;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(2, 7);
      parts.push({ kind: Math.random() < 0.5 ? 'star' : 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.12, drag: 0.95, r: rnd(2, 5), color: Math.random() < 0.7 ? '#FFC83D' : '#ffffff', spin: rnd(0, 6), vs: rnd(-0.2, 0.2), life: 0, max: rnd(40, 70) });
    }
    start();
  }

  function push() {
    return overlay({ title: 'PUSH', amount: null, kind: 'push', seconds: 1 });
  }

  // Losses: the bet chips fade out with a soft sound. No text, no sad animation.
  function lossFade(els = []) {
    LC.sound.play('bet_lost');
    els.filter(Boolean).forEach(el => {
      el.classList.remove('bet-lost');
      void el.offsetWidth;
      el.classList.add('bet-lost');
    });
  }

  LC.fx = {
    init() {
      canvas = document.getElementById('fxCanvas');
      ctx = canvas.getContext('2d');
      coinSprite = makeCoinSprite();
      resize();
      window.addEventListener('resize', resize);
      void css;
    },
    confetti, coins, flyCoins, shake, flashRed, floatWin, glow, celebrate, push, levelUp, levelTick, xpGain, lossFade, skipActive,
  };
}
