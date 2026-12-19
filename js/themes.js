/* Lucky Chips themes (STEP 10): Auto, Classic, Winter, Spring, Summer, Fall, Brandon.
   - Auto picks the real season: Winter Dec-Feb, Spring Mar-May, Summer Jun-Aug, Fall Sep-Nov.
   - A theme changes colors (theme.css), decorations (style.css), falling particles (drawn here),
     the 3D scene lighting (the engine reads --scene-tint) and the lobby music (when that file exists).
   - Changes happen instantly and are saved with the account (state.settings.theme).
   - "Effects" Off in Settings turns off the particles and trails for slower phones. */

{
  const LC = window.LC;
  const THEMES = [
    { id: 'auto', label: 'Auto', note: 'Follows the season' },
    { id: 'classic', label: 'Classic', note: 'Purple and gold' },
    { id: 'winter', label: 'Winter', note: 'Snow and frost' },
    { id: 'spring', label: 'Spring', note: 'Cherry blossoms' },
    { id: 'summer', label: 'Summer', note: 'Sunset and palms' },
    { id: 'fall', label: 'Fall', note: 'Leaves and pumpkins' },
    { id: 'brandon', label: 'Brandon', note: 'Every color at once' },
  ];
  const RAINBOW = ['#FF3B3B', '#FF9F1C', '#FFE31A', '#3DDC4A', '#1E9BFF', '#7B4DFF', '#FF4FD8'];
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = () => LC.state.settings;

  function seasonNow(d = new Date()) {
    const m = d.getMonth(); // 0 = January
    if (m === 11 || m <= 1) return 'winter';
    if (m <= 4) return 'spring';
    if (m <= 7) return 'summer';
    return 'fall';
  }
  const chosen = () => (LC.state && S().theme) || 'auto';
  const current = () => (chosen() === 'auto' ? seasonNow() : chosen());
  const effectsOn = () => S().effects !== false && !reduced();

  // ------------------------------------------------------------ particles
  let back, bctx, top, tctx, raf = 0, parts = [], trail = [], W = 0, H = 0, lastT = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    [back, top].forEach(c => { c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); });
  }
  function spawn(kind, anywhere) {
    const y = anywhere ? rnd(0, H) : rnd(-40, -10);
    switch (kind) {
      case 'snow': return { kind, x: rnd(0, W), y, r: rnd(1, 3), vy: rnd(18, 45), drift: rnd(8, 22), ph: rnd(0, 6.28) };
      case 'petal': return { kind, x: rnd(0, W), y, r: rnd(5, 8), vy: rnd(22, 40), drift: rnd(20, 40), ph: rnd(0, 6.28), rot: rnd(0, 6.28), vr: rnd(-1.6, 1.6) };
      case 'leaf': return { kind, x: rnd(0, W), y, r: rnd(7, 11), vy: rnd(28, 55), drift: rnd(25, 50), ph: rnd(0, 6.28), rot: rnd(0, 6.28), vr: rnd(-2.2, 2.2), color: ['#FF7A1A', '#D7263D', '#FFB347', '#8B4513'][Math.floor(rnd(0, 4))] };
      case 'sparkle': return { kind, x: rnd(0, W), y: rnd(0, H), r: rnd(1.5, 3.5), ph: rnd(0, 6.28), sp: rnd(1.2, 2.6) };
      case 'rainbow': return { kind, x: rnd(0, W), y: anywhere ? rnd(0, H) : H + 10, r: rnd(2, 4), vy: -rnd(15, 35), ph: rnd(0, 6.28), color: RAINBOW[Math.floor(rnd(0, 7))] };
      default: return null;
    }
  }
  const PLAN = { winter: ['snow', 60], spring: ['petal', 25], summer: ['sparkle', 30], fall: ['leaf', 20], brandon: ['rainbow', 30] };
  function setupParticles() {
    parts = [];
    const p = PLAN[current()];
    if (p && effectsOn()) for (let i = 0; i < p[1]; i++) parts.push(spawn(p[0], true));
    bctx.clearRect(0, 0, W, H);
    loop();
  }
  function drawStar(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const rr = i % 2 ? r * 0.35 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
    lastT = now;
    const t = now / 1000;
    if (!document.hidden) {
      bctx.clearRect(0, 0, W, H);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.kind === 'sparkle') {
          const a = Math.max(0, Math.sin(t * p.sp + p.ph));
          bctx.globalAlpha = a; bctx.fillStyle = '#FFD23F'; drawStar(bctx, p.x, p.y, p.r * (0.6 + a));
          if (a < 0.02 && Math.random() < 0.02) { p.x = rnd(0, W); p.y = rnd(0, H); }
          continue;
        }
        p.y += p.vy * dt;
        if (p.drift) p.x += Math.sin(t * 0.8 + p.ph) * p.drift * dt;
        if (p.vr) p.rot += p.vr * dt;
        if (p.y > H + 20 || p.y < -30) { parts[i] = spawn(p.kind, false); continue; }
        if (p.kind === 'snow') { bctx.globalAlpha = 0.85; bctx.fillStyle = '#fff'; bctx.beginPath(); bctx.arc(p.x, p.y, p.r, 0, 6.283); bctx.fill(); }
        else if (p.kind === 'petal') {
          bctx.save(); bctx.translate(p.x, p.y); bctx.rotate(p.rot); bctx.scale(1, 0.55 + 0.45 * Math.sin(t * 2 + p.ph));
          bctx.globalAlpha = 0.9; bctx.fillStyle = '#FFC1DD'; bctx.beginPath(); bctx.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, 6.283); bctx.fill(); bctx.restore();
        } else if (p.kind === 'leaf') {
          bctx.save(); bctx.translate(p.x, p.y); bctx.rotate(p.rot); bctx.scale(1, 0.5 + 0.5 * Math.abs(Math.sin(t * 1.5 + p.ph)));
          bctx.globalAlpha = 0.9; bctx.fillStyle = p.color; bctx.beginPath(); bctx.moveTo(0, -p.r); bctx.quadraticCurveTo(p.r * 0.8, 0, 0, p.r); bctx.quadraticCurveTo(-p.r * 0.8, 0, 0, -p.r); bctx.fill();
          bctx.strokeStyle = 'rgba(0,0,0,0.25)'; bctx.lineWidth = 1; bctx.beginPath(); bctx.moveTo(0, -p.r); bctx.lineTo(0, p.r); bctx.stroke(); bctx.restore();
        } else if (p.kind === 'rainbow') {
          bctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + p.ph); bctx.fillStyle = p.color; drawStar(bctx, p.x, p.y, p.r * 1.6);
        }
      }
      bctx.globalAlpha = 1;
      // rainbow trails (Brandon): cursor sparkles and flying chips, on the top layer
      tctx.clearRect(0, 0, W, H);
      for (let i = trail.length - 1; i >= 0; i--) {
        const p = trail[i];
        p.life += dt;
        if (p.life > p.max) { trail.splice(i, 1); continue; }
        const k = 1 - p.life / p.max;
        p.x += p.vx * dt; p.y += p.vy * dt;
        tctx.globalAlpha = k; tctx.fillStyle = p.color; drawStar(tctx, p.x, p.y, p.r * k + 0.5);
      }
      tctx.globalAlpha = 1;
      if (current() === 'brandon' && effectsOn()) document.querySelectorAll('.chip-fly').forEach(el => {
        const r = el.getBoundingClientRect();
        trailAt(r.left + r.width / 2, r.top + r.height / 2, 2);
      });
    }
    if (parts.length || trail.length || document.querySelector('.chip-fly')) raf = requestAnimationFrame(frame);
  }
  function loop() { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }
  let hue = 0;
  function trailAt(x, y, n = 1) {
    for (let i = 0; i < n; i++) {
      trail.push({ x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: rnd(-20, 20), vy: rnd(-10, 30), r: rnd(2.5, 5), life: 0, max: rnd(0.4, 0.8), color: RAINBOW[hue++ % 7] });
    }
    if (trail.length > 300) trail.splice(0, trail.length - 300);
    loop();
  }

  // ------------------------------------------------------------ Brandon extras
  function brandonSign() {
    const play = document.getElementById('screen-play');
    let sign = document.getElementById('brandonSign');
    if (current() !== 'brandon') { if (sign) sign.hidden = true; return; }
    if (!sign) {
      sign = document.createElement('div');
      sign.id = 'brandonSign';
      sign.className = 'brandon-sign';
      sign.setAttribute('aria-label', 'Brandon');
      sign.innerHTML = '<div class="bs-bulbs" aria-hidden="true"></div><div class="bs-word">' +
        'BRANDON'.split('').map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('') + '</div>';
      // light bulbs all the way around the edge: 12 along the top and bottom, 4 down each side
      const spots = [];
      for (let i = 0; i < 12; i++) spots.push([(i + 0.5) / 12 * 100, 0]);
      for (let i = 0; i < 4; i++) spots.push([100, (i + 0.5) / 4 * 100]);
      for (let i = 11; i >= 0; i--) spots.push([(i + 0.5) / 12 * 100, 100]);
      for (let i = 3; i >= 0; i--) spots.push([0, (i + 0.5) / 4 * 100]);
      sign.querySelector('.bs-bulbs').innerHTML = spots.map(([x, y], i) => `<i style="--b:${i};left:${x}%;top:${y}%"></i>`).join('');
      play.prepend(sign);
    }
    sign.hidden = false;
  }

  // ------------------------------------------------------------ apply
  function apply() {
    const id = current();
    const root = document.documentElement;
    if (id === 'classic') delete root.dataset.theme; else root.dataset.theme = id;
    root.classList.toggle('no-effects', !effectsOn());
    brandonSign();
    setupParticles();
    // lobby music for this theme (plays only if assets/music/lobby_<theme>.mp3 exists; otherwise Classic)
    const scr = document.body.dataset.screen;
    LC.sound.music(LC.GAMES[scr] ? 'game' : 'lobby', id);
    LC.emit('theme', id);
  }

  LC.themes = {
    list: THEMES,
    current,
    chosen,
    seasonNow,
    effectsOn,
    set(id) {
      if (!THEMES.some(t => t.id === id)) return;
      S().theme = id;
      apply();
      LC.save();
    },
    setEffects(on) {
      S().effects = !!on;
      apply();
      LC.save();
    },
    apply,
    init() {
      back = document.createElement('canvas'); back.id = 'themeFx'; back.setAttribute('aria-hidden', 'true');
      top = document.createElement('canvas'); top.id = 'themeTrail'; top.setAttribute('aria-hidden', 'true');
      const deco = document.createElement('div'); deco.id = 'themeDeco'; deco.setAttribute('aria-hidden', 'true');
      document.body.prepend(deco, back);
      document.body.appendChild(top);
      bctx = back.getContext('2d'); tctx = top.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
      // Brandon on laptops: the cursor leaves a rainbow sparkle trail
      window.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse' && current() === 'brandon' && effectsOn()) trailAt(e.clientX, e.clientY, 1);
      }, { passive: true });
      // Brandon: every win, even small ones, shoots rainbow confetti
      const celebrate = LC.fx.celebrate;
      LC.fx.celebrate = opts => {
        if (opts && opts.net > 0n && current() === 'brandon' && effectsOn()) LC.fx.confetti({ count: 90, colors: RAINBOW });
        return celebrate(opts);
      };
      // Auto: check the season again now and then (a game left open over midnight on the 1st)
      setInterval(() => { if (chosen() === 'auto' && document.documentElement.dataset.theme !== seasonNow()) apply(); }, 60 * 60 * 1000);
      apply();
    },
  };
}
