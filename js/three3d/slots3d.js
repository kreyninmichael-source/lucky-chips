// PLACEHOLDER 3D Slots scene, written by Claude Code to test the engine and the game hooks.
// It follows the contract in HANDOFF-3D.md. The real, good-looking scene replaces this file.
// Each reel is a ring of 12 symbol cards (the 6 symbols twice) that turns around a horizontal axis.

export function create(THREE, api) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, 0.1, 9.5);
  camera.position.copy(HOME);
  camera.lookAt(0, 0, 0);

  const ambient = new THREE.AmbientLight(0xffffff, 1.4);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 4, 6);
  const spot = new THREE.SpotLight(0xffffff, 0, 30, 0.35, 0.6);
  spot.position.set(3, 3, 8);
  scene.add(ambient, key, spot, spot.target);

  const CELLS = 12;
  const STEP = (Math.PI * 2) / CELLS;
  const R = 1.55;
  const reels = [];
  let textures = [];
  const plane = new THREE.PlaneGeometry(1.3, 0.85);
  const frameMat = new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 0.7, roughness: 0.3 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.4, 0.2), new THREE.MeshStandardMaterial({ color: 0x160f36, roughness: 0.8 }));
  frame.position.z = -1.9;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.06, 8, 4, Math.PI * 2), frameMat);
  rim.rotation.z = Math.PI / 4; rim.scale.set(1, 0.62, 1); rim.position.z = -1.7;
  scene.add(frame, rim);
  const line = new THREE.Mesh(new THREE.BoxGeometry(5, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0xff4fd8 }));
  line.position.z = R + 0.05;
  scene.add(line);

  for (let r = 0; r < 3; r++) {
    const g = new THREE.Group();
    g.position.x = (r - 1) * 1.5;
    const cards = [];
    for (let k = 0; k < CELLS; k++) {
      const m = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
      const a = k * STEP;
      m.position.set(0, Math.sin(a) * R, Math.cos(a) * R);
      m.rotation.x = -a;
      g.add(m);
      cards.push(m);
    }
    scene.add(g);
    reels.push({ g, cards, angle: 0, glow: 0 });
  }

  function setSymbols(symbols) {
    textures.forEach(t => t.dispose());
    textures = symbols.map(sym => api.textTexture({ text: sym, bg: '#ffffff', color: sym === '7' ? '#e0102f' : '#222', w: 192, h: 128 }));
    reels.forEach(rl => rl.cards.forEach((c, k) => { c.material.map = textures[k % 6]; c.material.needsUpdate = true; }));
  }
  const angleFor = sym => -sym * STEP; // the ring angle that puts symbol `sym` (first copy) at the front
  function show(reelSyms) {
    reelSyms.forEach((syms, r) => { reels[r].angle = angleFor(syms[1]); reels[r].g.rotation.x = reels[r].angle; });
  }

  function moveCamera(to, look, ms) {
    const from = camera.position.clone();
    return api.tween({ ms, ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(from, to, k); camera.lookAt(look); } });
  }

  async function spinReel(r, sym, ms, slowTail) {
    const rl = reels[r];
    const start = rl.angle;
    const turns = 3 + r;
    let end = angleFor(sym) - Math.PI * 2 * turns;
    while (end > start - Math.PI * 2 * turns) end -= Math.PI * 2;
    if (slowTail) {
      // Cinematic: spin most of the way, then tick the last 4 symbols one by one in slow motion.
      const tick = end + STEP * 4;
      await api.tween({ ms: ms * 0.7, ease: 'out', update: k => { rl.g.rotation.x = start + (tick - start) * k; } });
      api.slowmo(api.config.CINEMATIC.SLOWMO);
      for (let i = 3; i >= 0; i--) {
        const a = rl.g.rotation.x;
        const b = end + STEP * i;
        await api.tween({ ms: 260, ease: 'outBack', update: k => { rl.g.rotation.x = a + (b - a) * k; } });
        api.sound('chip_place', { value: 1 });
      }
      api.slowmo(1);
    } else {
      await api.tween({ ms, ease: 'out', update: k => { rl.g.rotation.x = start + (end - start) * k; } });
    }
    rl.angle = end;
  }

  async function spin({ result, stops, tease, cinematic, onReelStop }) {
    reels.forEach(rl => { rl.glow = 0; });
    const jobs = result.map(async (sym, r) => {
      const last = r === 2;
      if (cinematic && last) {
        await api.wait(stops[1] * 0.6);
        await moveCamera(new THREE.Vector3(1.5, 0.1, 5), new THREE.Vector3(1.5, 0, 0), api.time('--t3d-camera'));
        await spinReel(r, sym, Math.max(400, stops[r] - stops[1] * 0.6 - api.time('--t3d-camera')), true);
      } else {
        await spinReel(r, sym, stops[r] + (last && tease ? 0 : 0), false);
      }
      onReelStop(r);
    });
    await Promise.all(jobs);
    if (cinematic) await moveCamera(HOME.clone(), new THREE.Vector3(0, 0, 0), api.time('--t3d-camera'));
  }

  function highlight(winners) { winners.forEach(r => { reels[r].glow = 1; }); }

  return {
    scene, camera, setSymbols, show, spin, highlight,
    update(dt, realDt) {
      reels.forEach(rl => {
        const front = rl.cards.reduce((best, c) => (c.getWorldPosition(new THREE.Vector3()).z > best.getWorldPosition(new THREE.Vector3()).z ? c : best));
        rl.cards.forEach(c => c.material.emissive.setRGB(0, 0, 0));
        if (rl.glow > 0) {
          const p = 0.35 + 0.25 * Math.sin(performance.now() / 120);
          front.material.emissive.setRGB(p, p * 0.8, 0.1);
        }
      });
      void dt; void realDt;
    },
    resize() {},
    setDramatic(on) { ambient.intensity = on ? 0.35 : 1.4; spot.intensity = on ? 60 : 0; spot.target.position.set(1.5, 0, 0); },
    dispose() {
      textures.forEach(t => t.dispose());
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    },
  };
}
