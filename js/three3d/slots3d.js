// 3D Slots machine (STEP 7), drawn with Three.js.
// A lacquered cabinet with a gold frame, chasing marquee bulbs, three white reel drums and a glowing payline.
// Each reel is a ring of 12 symbol cards (the 6 symbols twice) turning around a horizontal axis.
// spin() always lands on the result the game decided before the animation.

export function create(THREE, api) {
  const high = api.quality === 'high';
  const scene = new THREE.Scene();
  scene.environment = api.envMap();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, 0.75, 11.6);
  const LOOK = new THREE.Vector3(0, 0.45, 0);
  camera.position.copy(HOME);
  camera.lookAt(LOOK);

  const ambient = new THREE.HemisphereLight(0xe8e0ff, 0x1a1030, 0.6);
  const key = new THREE.DirectionalLight(0xfff2dc, 2.2);
  key.position.set(3, 5, 8);
  const spot = new THREE.SpotLight(0xffffff, 0, 30, 0.3, 0.6, 1.2);
  spot.position.set(1.6, 2.5, 8);
  scene.add(ambient, key, spot, spot.target);

  const geos = [], mats = [];
  const G = g => (geos.push(g), g);
  const M = m => (mats.push(m), m);
  const gold = M(new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 1, roughness: 0.25 }));
  const lacquer = M(new THREE.MeshPhysicalMaterial({ color: 0x3d1f8c, roughness: 0.32, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.15 }));
  const inner = M(new THREE.MeshStandardMaterial({ color: 0x07040f, roughness: 0.9 }));
  const drumMat = M(new THREE.MeshStandardMaterial({ color: 0xf4f1ff, roughness: 0.55 }));

  // ---------- cabinet: a deep lacquered box with a window; gold trim and bulbs sit on the front, around the window
  const cab = new THREE.Group();
  const WW = 5.1, WH = 3.25, FRONT = 1.72, DEPTH = 3.7;
  const zc = FRONT - DEPTH / 2;
  const piece = (w, h, x, y) => { const m = new THREE.Mesh(G(new THREE.BoxGeometry(w, h, DEPTH)), lacquer); m.position.set(x, y, zc); cab.add(m); };
  piece(WW + 1.3, 0.7, 0, WH / 2 + 0.35); piece(WW + 1.3, 0.7, 0, -WH / 2 - 0.35);
  piece(0.65, WH, -WW / 2 - 0.325, 0); piece(0.65, WH, WW / 2 + 0.325, 0);
  const windowBack = new THREE.Mesh(G(new THREE.PlaneGeometry(WW, WH)), inner);
  windowBack.position.z = FRONT - DEPTH;
  cab.add(windowBack);
  const bar = (w, h, x, y) => { const m = new THREE.Mesh(G(new THREE.BoxGeometry(w, h, 0.1)), gold); m.position.set(x, y, FRONT + 0.03); cab.add(m); };
  bar(WW + 0.16, 0.08, 0, WH / 2 + 0.04); bar(WW + 0.16, 0.08, 0, -WH / 2 - 0.04); bar(0.08, WH, -WW / 2 - 0.04, 0); bar(0.08, WH, WW / 2 + 0.04, 0);
  bar(WW + 1.3, 0.06, 0, WH / 2 + 0.69); bar(WW + 1.3, 0.06, 0, -WH / 2 - 0.69); bar(0.06, WH + 1.4, -WW / 2 - 0.65, 0); bar(0.06, WH + 1.4, WW / 2 + 0.65, 0);
  // marquee bulbs on the bezel: one InstancedMesh, colors change to make them chase
  const bulbPos = [];
  for (let i = 0; i < 24; i++) { const x = -WW / 2 - 0.2 + (i / 23) * (WW + 0.4); bulbPos.push([x, WH / 2 + 0.35], [x, -WH / 2 - 0.35]); }
  for (let i = 1; i < 12; i++) { const y = -WH / 2 + (i / 12) * WH; bulbPos.push([-WW / 2 - 0.33, y], [WW / 2 + 0.33, y]); }
  const bulbs = new THREE.InstancedMesh(G(new THREE.SphereGeometry(0.07, 12, 8)), M(new THREE.MeshBasicMaterial({ color: 0xffffff })), bulbPos.length);
  const m4 = new THREE.Matrix4();
  bulbPos.forEach(([x, y], i) => { m4.setPosition(x, y, FRONT + 0.06); bulbs.setMatrixAt(i, m4); });
  cab.add(bulbs);
  // A soft halo around every lit bulb: one Points object (one draw call); colors follow the bulbs.
  const haloPos = new Float32Array(bulbPos.length * 3);
  bulbPos.forEach(([x, y], i) => haloPos.set([x, y, FRONT + 0.1], i * 3));
  const haloGeo = G(new THREE.BufferGeometry());
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(bulbPos.length * 3), 3));
  const halos = new THREE.Points(haloGeo, M(new THREE.PointsMaterial({ map: api.glowTexture(), size: 0.62, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  cab.add(halos);
  // A glowing sign on top of the cabinet
  const signTex = api.textTexture({ text: 'LUCKY CHIPS', color: '#FFE27A', w: 512, h: 96, font: "68px 'Lilita One', sans-serif" });
  const sign = new THREE.Mesh(G(new THREE.PlaneGeometry(3.4, 0.64)), M(new THREE.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false })));
  sign.position.set(0, WH / 2 + 1.12, FRONT + 0.12);
  const signGlow = api.glow(0xffb020, 1, 0.35);
  signGlow.scale.set(4.6, 1.3, 1);
  signGlow.position.set(0, WH / 2 + 1.12, FRONT + 0.08);
  // the sign's dark plate with a gold edge
  const plate = new THREE.Mesh(G(new THREE.BoxGeometry(3.8, 0.8, 0.12)), lacquer);
  plate.position.set(0, WH / 2 + 1.12, FRONT - 0.02);
  const plateRim = new THREE.Mesh(G(new THREE.BoxGeometry(3.9, 0.9, 0.08)), gold);
  plateRim.position.set(0, WH / 2 + 1.12, FRONT - 0.08);
  cab.add(plateRim, plate);
  cab.add(signGlow, sign);
  scene.add(cab);
  // a cool rim light so the cabinet edges stand out from the dark page
  const rim = new THREE.DirectionalLight(0xb9a8ff, 1.2);
  rim.position.set(-6, 3, -2);
  scene.add(rim);

  // ---------- reels
  const CELLS = 12;
  const STEP = (Math.PI * 2) / CELLS;
  const R = 1.55;
  const card = G(new THREE.PlaneGeometry(1.32, 0.8));
  const drumGeo = G(new THREE.CylinderGeometry(R - 0.03, R - 0.03, 1.32, 48, 1, true));
  drumGeo.rotateZ(Math.PI / 2);
  const reels = [];
  let textures = [];
  for (let r = 0; r < 3; r++) {
    const g = new THREE.Group();
    g.position.set((r - 1) * 1.6, 0, FRONT - R - 0.12);
    const drum = new THREE.Mesh(drumGeo, drumMat);
    g.add(drum);
    const cards = [];
    for (let k = 0; k < CELLS; k++) {
      const m = new THREE.Mesh(card, M(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, transparent: true })));
      const a = k * STEP;
      m.position.set(0, Math.sin(a) * R, Math.cos(a) * R);
      m.rotation.x = -a;
      g.add(m);
      cards.push(m);
    }
    scene.add(g);
    reels.push({ g, cards, angle: 0, glow: 0 });
  }
  // shade the top and bottom of the window, like light falling off a curved drum
  const shadeTex = (() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(5,3,15,0.92)'); gr.addColorStop(0.3, 'rgba(5,3,15,0)'); gr.addColorStop(0.7, 'rgba(5,3,15,0)'); gr.addColorStop(1, 'rgba(5,3,15,0.92)');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const shade = new THREE.Mesh(G(new THREE.PlaneGeometry(5.1, 3.3)), M(new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false })));
  shade.position.z = FRONT - 0.07;
  scene.add(shade);
  // a soft reflection across the glass
  const glass = new THREE.Mesh(G(new THREE.PlaneGeometry(5.1, 3.3)), M(new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0, envMapIntensity: 2 })));
  glass.position.z = FRONT - 0.02;
  scene.add(glass);
  // payline
  const payMat = M(new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  const payline = new THREE.Mesh(G(new THREE.PlaneGeometry(5.0, 0.05)), payMat);
  payline.position.z = FRONT - 0.05;
  const payGlow = new THREE.Mesh(G(new THREE.PlaneGeometry(5.0, 0.3)), M(new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false })));
  payGlow.position.z = FRONT - 0.06;
  scene.add(payline, payGlow);

  function setSymbols(symbols) {
    textures.forEach(t => t.dispose());
    textures = symbols.map(sym => {
      const seven = sym === '7';
      return api.textTexture({
        text: sym, color: seven ? '#b8001c' : '#222', w: 256, h: 160,
        font: seven ? "120px 'Lilita One', sans-serif" : "104px system-ui, 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif",
      });
    });
    reels.forEach(rl => rl.cards.forEach((c, k) => { c.material.map = textures[k % 6]; c.material.needsUpdate = true; }));
  }
  // Rotating the ring by +a around x brings the card at angle a to the front (world angle = a - rotation),
  // so the card for symbol `sym` (the first copy, card index sym) faces the payline at rotation sym x STEP.
  const angleFor = sym => sym * STEP;
  function show(reelSyms) {
    reelSyms.forEach((syms, r) => { reels[r].angle = angleFor(syms[1]); reels[r].g.rotation.x = reels[r].angle; });
  }

  function moveCamera(to, look, ms) {
    const from = camera.position.clone();
    const l0 = camLook.clone();
    return api.tween({ ms, ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(from, to, k); camLook.lerpVectors(l0, look, k); camera.lookAt(camLook); } });
  }
  const camLook = LOOK.clone();

  // Spin one reel to `sym`: a quick wind-up, the spin, then a small overshoot that settles (a mechanical "clunk").
  async function spinReel(r, sym, ms, slowTail) {
    const rl = reels[r];
    const start = rl.angle;
    const turns = 3 + r;
    let end = angleFor(sym) - Math.PI * 2 * turns;
    while (end > start - Math.PI * 2 * turns) end -= Math.PI * 2;
    await api.tween({ ms: 120, ease: 'out', update: k => { rl.g.rotation.x = start + 0.12 * Math.sin(k * Math.PI); } });
    if (slowTail) {
      // Cinematic: most of the way fast, then tick the last symbols one at a time in slow motion.
      const tick = end + STEP * 4;
      await api.tween({ ms: ms * 0.7, ease: 'out', update: k => { rl.g.rotation.x = start + (tick - start) * k; } });
      api.slowmo(api.config.CINEMATIC.SLOWMO);
      for (let i = 3; i >= 0; i--) {
        const a = rl.g.rotation.x;
        const b = end + STEP * i;
        await api.tween({ ms: 240, ease: 'outBack', update: k => { rl.g.rotation.x = a + (b - a) * k; } });
        api.sound('chip_place', { value: 1 });
      }
      api.slowmo(1);
    } else {
      await api.tween({ ms: Math.max(200, ms - 120), ease: k => 1 - Math.pow(1 - k, 3) * (1 - k * 0.0), update: k => { rl.g.rotation.x = start + (end - start - STEP * 0.12) * k; } });
      await api.tween({ ms: 160, ease: 'outBack', update: k => { rl.g.rotation.x = end - STEP * 0.12 * (1 - k); } });
    }
    rl.angle = end;
    rl.g.rotation.x = end;
  }

  let spinning = false;
  async function spin({ result, stops, tease, cinematic, onReelStop }) {
    spinning = true;
    winGlow = 0;
    reels.forEach(rl => { rl.glow = 0; });
    const jobs = result.map(async (sym, r) => {
      const last = r === 2;
      if (cinematic && last) {
        await api.wait(stops[1] * 0.6);
        await moveCamera(new THREE.Vector3(1.6, 0.15, 6.4), new THREE.Vector3(1.6, 0, 0), api.time('--t3d-camera'));
        await spinReel(r, sym, Math.max(500, stops[r] - stops[1] * 0.6 - api.time('--t3d-camera')), true);
      } else {
        await spinReel(r, sym, stops[r], false);
      }
      onReelStop(r);
    });
    await Promise.all(jobs);
    spinning = false;
    if (cinematic) await moveCamera(HOME.clone(), LOOK.clone(), api.time('--t3d-camera'));
    void tease;
  }

  let winGlow = 0;
  function highlight(winners) { winners.forEach(r => { reels[r].glow = 1; }); winGlow = 1; }

  const col = new THREE.Color();
  return {
    scene, camera, setSymbols, show, spin, highlight,
    home() { spinning = false; camera.position.copy(HOME); camLook.copy(LOOK); camera.lookAt(camLook); },
    update(dt, realDt) {
      const t = performance.now() / 1000;
      // bulbs: a chasing pattern; faster while spinning, flashing on a win
      const speed = winGlow > 0 ? 18 : spinning ? 10 : 3;
      for (let i = 0; i < bulbPos.length; i++) {
        const on = Math.sin(i * 0.9 - t * speed) > 0.2;
        col.set(on ? (winGlow > 0 && i % 2 ? 0xff4fd8 : 0xffe9a6) : 0x4a3a20);
        bulbs.setColorAt(i, col);
        if (on) haloGeo.attributes.color.setXYZ(i, col.r * 0.9, col.g * 0.9, col.b * 0.9); else haloGeo.attributes.color.setXYZ(i, 0, 0, 0);
      }
      bulbs.instanceColor.needsUpdate = true;
      haloGeo.attributes.color.needsUpdate = true;
      signGlow.material.opacity = 0.28 + 0.12 * Math.sin(t * 2.2) + (winGlow > 0 ? 0.3 : 0);
      if (winGlow > 0) winGlow = Math.max(0, winGlow - realDt * 0.25);
      payMat.opacity = 0.6 + 0.4 * (winGlow > 0 ? Math.abs(Math.sin(t * 8)) : 0.5);
      reels.forEach(rl => {
        const front = rl.cards[((Math.round(rl.angle / STEP) % CELLS) + CELLS) % CELLS];
        rl.cards.forEach(c => c.material.emissive.setRGB(0, 0, 0));
        if (rl.glow > 0) { const p = 0.1 + 0.08 * Math.sin(t * 9); front.material.emissive.setRGB(p, p * 0.8, 0.02); }
      });
      void dt;
    },
    resize(w, h) {
      // Narrow views back the camera off so the whole machine fits.
      const aspect = w / h;
      HOME.z = aspect < 1.6 ? 11.6 * (1.6 / Math.max(0.55, aspect)) : 11.6;
      if (!spinning) { camera.position.copy(HOME); camera.lookAt(LOOK); }
    },
    setDramatic(on) {
      ambient.intensity = on ? 0.2 : 0.6;
      key.intensity = on ? 0.9 : 2.2;
      spot.intensity = on ? 40 : 0;
      spot.target.position.set(1.6, 0, 0);
    },
    dispose() {
      textures.forEach(x => x.dispose());
      shadeTex.dispose();
      geos.forEach(x => x.dispose());
      mats.forEach(x => x.dispose());
      reels.forEach(rl => rl.cards.forEach(c => c.material.dispose()));
      bulbs.dispose();
      signTex.dispose();
    },
  };
}
