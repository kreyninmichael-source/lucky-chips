/* Lucky Chips: sound effects made with the Web Audio API (no audio files needed).
   (STEP 3 replaces this with the ZzFX sound manager.) */
{
  const LC = (window.LC = window.LC || {});

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;

  function ac() {
    if (!ctx) {
      // Browsers block sound until the player has tapped or clicked something.
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = 0.55;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, o = {}) {
    const c = ac();
    if (!c) return;
    const { type = 'sine', dur = 0.15, vol = 0.2, delay = 0, attack = 0.005, slide = null } = o;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise(o = {}) {
    const c = ac();
    if (!c) return;
    const { dur = 0.08, vol = 0.2, freq = 2000, q = 1, type = 'bandpass', delay = 0, attack = 0.002 } = o;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  const arp = (notes, o = {}) =>
    notes.forEach((f, i) => tone(f, { type: 'triangle', dur: 0.2, vol: 0.16, ...o, delay: (o.delay || 0) + i * (o.step || 0.08) }));

  function coinJingle(n = 6, delay = 0) {
    for (let i = 0; i < n; i++) {
      const base = 1400 + Math.random() * 900;
      tone(base, { type: 'square', dur: 0.07, vol: 0.035, delay: delay + i * 0.075 });
      tone(base * 1.34, { type: 'square', dur: 0.16, vol: 0.035, delay: delay + i * 0.075 + 0.05 });
    }
  }

  const SOUNDS = {
    click: () => tone(880, { type: 'square', dur: 0.04, vol: 0.04 }),
    chip: () => {
      noise({ dur: 0.05, vol: 0.35, freq: 4200, q: 3 });
      noise({ dur: 0.04, vol: 0.2, freq: 3000, q: 4, delay: 0.035 });
    },
    error: () => {
      tone(220, { type: 'square', dur: 0.1, vol: 0.05 });
      tone(170, { type: 'square', dur: 0.16, vol: 0.05, delay: 0.09 });
    },
    spinStart: () => {
      noise({ dur: 0.35, vol: 0.12, freq: 900, q: 0.7, attack: 0.05 });
      tone(260, { type: 'sawtooth', dur: 0.25, vol: 0.035, slide: 620 });
    },
    tick: () => noise({ dur: 0.02, vol: 0.1, freq: 2600, q: 5 }),
    reelStop: () => {
      tone(150, { type: 'triangle', dur: 0.14, vol: 0.38, slide: 60 });
      noise({ dur: 0.06, vol: 0.22, freq: 600, q: 1 });
    },
    tease: () => {
      for (let i = 0; i < 8; i++) tone(520 + i * 70, { type: 'triangle', dur: 0.11, vol: 0.07, delay: i * 0.13 });
    },
    deal: () => noise({ dur: 0.12, vol: 0.28, freq: 1800, q: 0.8, attack: 0.012 }),
    flip: () => {
      noise({ dur: 0.06, vol: 0.32, freq: 3200, q: 1.2 });
      tone(1100, { type: 'sine', dur: 0.03, vol: 0.03, delay: 0.02 });
    },
    win: () => arp([523.25, 659.25, 783.99, 1046.5]),
    bigWin: () => {
      arp([523.25, 659.25, 783.99, 1046.5, 1318.5], { type: 'square', vol: 0.07, step: 0.09 });
      [523.25, 659.25, 783.99].forEach(f => tone(f * 2, { type: 'triangle', dur: 0.9, vol: 0.1, delay: 0.5 }));
      coinJingle(10, 0.3);
    },
    jackpot: () => {
      const seq = [392, 523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      arp(seq, { type: 'square', vol: 0.07, step: 0.11, dur: 0.18 });
      [1046.5, 1318.5, 1567.98].forEach(f => tone(f, { type: 'triangle', dur: 1.4, vol: 0.1, delay: 0.95 }));
      coinJingle(18, 0.4);
    },
    coin: () => coinJingle(3),
    lose: () => {
      tone(392, { type: 'triangle', dur: 0.16, vol: 0.1 });
      tone(311, { type: 'triangle', dur: 0.3, vol: 0.1, delay: 0.14 });
    },
    levelUp: () => {
      arp([523.25, 659.25, 783.99, 1046.5, 1318.5], { type: 'square', vol: 0.06, step: 0.07, dur: 0.14 });
      tone(1567.98, { type: 'triangle', dur: 0.7, vol: 0.12, delay: 0.38 });
    },
    achievement: () => {
      tone(987.77, { type: 'triangle', dur: 0.15, vol: 0.14 });
      tone(1318.5, { type: 'triangle', dur: 0.5, vol: 0.14, delay: 0.12 });
      tone(1975.5, { type: 'sine', dur: 0.4, vol: 0.05, delay: 0.24 });
    },
    rouletteSpin: () => noise({ dur: 1.4, vol: 0.09, freq: 700, q: 0.6, attack: 0.15 }),
    ballTick: () => noise({ dur: 0.016, vol: 0.16, freq: 3600, q: 6 }),
    ballDrop: () => {
      noise({ dur: 0.05, vol: 0.3, freq: 2400, q: 3 });
      noise({ dur: 0.04, vol: 0.18, freq: 2800, q: 3, delay: 0.12 });
    },
  };

  LC.audio = {
    play(name) {
      if (muted) return;
      const fn = SOUNDS[name];
      if (!fn) return;
      try { fn(); } catch (e) { /* audio is optional */ }
    },
    setMuted(m) { muted = !!m; },
    isMuted: () => muted,
    unlock() { if (!muted) ac(); },
  };

  // Browsers only allow audio after a user gesture.
  window.addEventListener('pointerdown', () => LC.audio.unlock(), { passive: true });
  window.addEventListener('keydown', () => LC.audio.unlock());
}
