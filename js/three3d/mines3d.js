// 3D Mines board (STEP 7): glossy tiles on a dark base; a flipped tile shows a spinning emerald or a bomb.
// 25 tiles; the tapped tile is found with a raycaster (mouse and touch both send pointer events).

export function create(THREE, api) {
  const scene = new THREE.Scene();
  scene.environment = api.envMap();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, -2.6, 10.5);
  camera.position.copy(HOME);
  camera.lookAt(0, 0, 0);
  const ambient = new THREE.HemisphereLight(0xe8e0ff, 0x1a1030, 0.75);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(2, -3, 8);
  scene.add(ambient, key);

  const N = api.config.MINES.TILES; // 25
  const SIDE = Math.round(Math.sqrt(N));
  const geo = new THREE.BoxGeometry(0.9, 0.9, 0.18);
  // Beveled, glossy tile faces drawn once on a canvas: a soft light from the top left, darker edges, a rim.
  const tileTex = (top, bottom, rim) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 256, 256); lin.addColorStop(0, top); lin.addColorStop(1, bottom);
    g.fillStyle = lin; g.fillRect(0, 0, 256, 256);
    const hi = g.createRadialGradient(70, 60, 10, 90, 80, 190); hi.addColorStop(0, 'rgba(255,255,255,0.32)'); hi.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hi; g.fillRect(0, 0, 256, 256);
    g.lineWidth = 14; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeRect(7, 7, 242, 242);
    g.lineWidth = 4; g.strokeStyle = rim; g.strokeRect(18, 18, 220, 220);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const texClosed = tileTex('#6a5fd0', '#2e2770', 'rgba(190,175,255,0.55)');
  const texGem = tileTex('#2fbf8a', '#0e5a40', 'rgba(170,255,220,0.7)');
  const texBoom = tileTex('#e0445f', '#6a0f22', 'rgba(255,190,190,0.7)');
  const closedMat = new THREE.MeshPhysicalMaterial({ map: texClosed, roughness: 0.3, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.15 });
  const gemMat = new THREE.MeshPhysicalMaterial({ map: texGem, roughness: 0.25, clearcoat: 1, emissive: 0x05301f });
  const boomMat = new THREE.MeshPhysicalMaterial({ map: texBoom, roughness: 0.3, clearcoat: 1, emissive: 0x300810 });
  // what sits on an open tile
  const emerald = new THREE.MeshPhysicalMaterial({ color: api.color('--win'), metalness: 0, roughness: 0.05, transmission: 0.35, thickness: 0.4, emissive: 0x0b5a3c, clearcoat: 1 });
  if (api.quality !== 'high') { emerald.transmission = 0; emerald.opacity = 1; }
  const bombMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, metalness: 0.6, roughness: 0.35 });
  const fuseMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const gemGeo = new THREE.OctahedronGeometry(0.31, 0);
  const bombGeo = new THREE.SphereGeometry(0.27, 24, 16);
  const sparkGeo = new THREE.SphereGeometry(0.05, 8, 6);
  // base plate under the grid
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.6, 0.2), new THREE.MeshStandardMaterial({ color: 0x120c2a, roughness: 0.6, metalness: 0.2 }));
  base.position.z = -0.2;
  scene.add(base);
  // a thin gold rim around the board
  const rimMat = new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 1, roughness: 0.25 });
  [[5.76, 0.08, 0, 2.84], [5.76, 0.08, 0, -2.84], [0.08, 5.76, -2.84, 0], [0.08, 5.76, 2.84, 0]].forEach(([w, h, x, y]) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.24), rimMat); r.position.set(x, y, -0.18); scene.add(r);
  });
  const tiles = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(geo, closedMat);
    m.position.set((i % SIDE - (SIDE - 1) / 2) * 1.05, ((SIDE - 1) / 2 - Math.floor(i / SIDE)) * 1.05, 0);
    m.userData.i = i;
    const gem = new THREE.Mesh(gemGeo, emerald); gem.position.z = 0.32; gem.scale.set(1, 1.3, 1); gem.visible = false;
    const bomb = new THREE.Group(); bomb.add(new THREE.Mesh(bombGeo, bombMat)); const spark = new THREE.Mesh(sparkGeo, fuseMat); spark.position.set(0.14, 0.2, 0.12); bomb.add(spark);
    bomb.position.z = 0.3; bomb.visible = false;
    // glowing halos behind open gems and bombs
    const gemGlow = api.glow(0x3effb0, 1.25, 0.8); gemGlow.position.z = 0.25; gemGlow.visible = false;
    const bombGlow = api.glow(0xff3050, 1.35, 0.85); bombGlow.position.z = 0.22; bombGlow.visible = false;
    m.add(gemGlow, bombGlow, gem, bomb);
    m.userData.gemGlow = gemGlow; m.userData.bombGlow = bombGlow;
    m.userData.gem = gem; m.userData.bomb = bomb;
    scene.add(m);
    tiles.push(m);
  }

  let enabled = false;
  let tapFn = null;
  let canvas = null;
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  function onPointer(e) {
    if (!enabled || !tapFn || !api.showing()) return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(tiles, false)[0]; // tiles only, not the gem or bomb on them
    if (hit) tapFn(hit.object.userData.i);
  }

  function setTile(i, mat) {
    const t = tiles[i];
    t.material = mat; t.rotation.set(0, 0, 0); t.position.z = 0; t.scale.setScalar(1);
    t.userData.gem.visible = t.userData.gemGlow.visible = mat === gemMat;
    t.userData.bomb.visible = t.userData.bombGlow.visible = mat === boomMat;
  }

  async function reveal(i, { gem, cinematic }) {
    const t = tiles[i];
    if (cinematic) {
      const p0 = camera.position.clone();
      const to = t.position.clone().add(new THREE.Vector3(0, -1.6, 3.2));
      await api.tween({ ms: api.time('--t3d-camera'), ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(p0, to, k); camera.lookAt(t.position); } });
      // tremble
      await api.tween({ ms: 900, ease: 'linear', update: k => { t.position.x = t.userData.x0 + Math.sin(k * 60) * 0.03 * k; } });
      api.slowmo(api.config.CINEMATIC.SLOWMO);
    }
    await api.tween({ ms: cinematic ? 520 : 300, ease: 'out', update: k => {
      t.rotation.y = Math.PI * k;
      t.position.z = Math.sin(k * Math.PI) * 0.4;
      if (k >= 0.5 && t.material === closedMat) setTile(i, gem ? gemMat : boomMat), t.rotation.y = Math.PI * k;
    } });
    setTile(i, gem ? gemMat : boomMat);
    if (cinematic) {
      api.slowmo(1);
      await api.wait(300);
      const p0 = camera.position.clone();
      await api.tween({ ms: api.time('--t3d-camera'), ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(p0, HOME, k); camera.lookAt(0, 0, 0); } });
    }
  }

  return {
    scene, camera, reveal,
    setup() {
      tiles.forEach(t => { t.userData.x0 = t.position.x; });
    },
    reset() { tiles.forEach((t, i) => setTile(i, closedMat)); },
    home() { camera.position.copy(HOME); camera.lookAt(0, 0, 0); },
    onTap(fn) { tapFn = fn; },
    setEnabled(on) { enabled = !!on; },
    revealAll({ mines, opened }) {
      const open = new Set(opened);
      const bombs = new Set(mines);
      tiles.forEach((t, i) => {
        if (open.has(i) && t.material !== closedMat) return;
        setTile(i, bombs.has(i) ? boomMat : gemMat);
        t.scale.setScalar(0.82);
      });
    },
    update(dt, realDt) {
      const now = performance.now() / 1000;
      tiles.forEach((t, i) => {
        if (t.userData.gem.visible) { t.userData.gem.rotation.y = now * 1.6 + i; t.userData.gem.position.z = 0.32 + Math.sin(now * 3 + i) * 0.03; t.userData.gemGlow.material.opacity = 0.6 + 0.25 * Math.sin(now * 2.4 + i); }
        if (t.userData.bomb.visible) t.userData.bombGlow.material.opacity = 0.65 + 0.3 * Math.abs(Math.sin(now * 5 + i));
      });
      void realDt;
      if (!canvas) {
        // Listen for taps on the engine's (shared) canvas once; onPointer ignores taps in other games.
        canvas = api.canvas();
        if (canvas) canvas.addEventListener('pointerdown', onPointer);
      }
    },
    resize(w, h) { camera.position.z = HOME.z = w / h < 1 ? 10.5 / (w / h) * 0.9 : 10.5; camera.lookAt(0, 0, 0); },
    setDramatic(on) { ambient.intensity = on ? 0.15 : 0.75; key.intensity = on ? 0.9 : 2; },
    dispose() {
      if (canvas) canvas.removeEventListener('pointerdown', onPointer);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      [closedMat, gemMat, boomMat, emerald, bombMat, fuseMat, base.material, rimMat].forEach(m => m.dispose());
      [texClosed, texGem, texBoom].forEach(t => t.dispose());
    },
  };
}
