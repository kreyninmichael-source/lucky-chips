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
  const closedMat = new THREE.MeshPhysicalMaterial({ color: 0x4f45a0, roughness: 0.35, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.2 });
  const gemMat = new THREE.MeshPhysicalMaterial({ color: 0x1d6b52, roughness: 0.3, clearcoat: 1, emissive: 0x06281c });
  const boomMat = new THREE.MeshPhysicalMaterial({ color: 0x7a1328, roughness: 0.35, clearcoat: 1, emissive: 0x3a0a10 });
  // what sits on an open tile
  const emerald = new THREE.MeshPhysicalMaterial({ color: api.color('--win'), metalness: 0, roughness: 0.05, transmission: 0.35, thickness: 0.4, emissive: 0x0b5a3c, clearcoat: 1 });
  if (api.quality !== 'high') { emerald.transmission = 0; emerald.opacity = 1; }
  const bombMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, metalness: 0.6, roughness: 0.35 });
  const fuseMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const gemGeo = new THREE.OctahedronGeometry(0.26, 0);
  const bombGeo = new THREE.SphereGeometry(0.24, 20, 14);
  const sparkGeo = new THREE.SphereGeometry(0.05, 8, 6);
  // base plate under the grid
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.6, 0.2), new THREE.MeshStandardMaterial({ color: 0x120c2a, roughness: 0.6, metalness: 0.2 }));
  base.position.z = -0.2;
  scene.add(base);
  const tiles = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(geo, closedMat);
    m.position.set((i % SIDE - (SIDE - 1) / 2) * 1.05, ((SIDE - 1) / 2 - Math.floor(i / SIDE)) * 1.05, 0);
    m.userData.i = i;
    const gem = new THREE.Mesh(gemGeo, emerald); gem.position.z = 0.32; gem.scale.set(1, 1.3, 1); gem.visible = false;
    const bomb = new THREE.Group(); bomb.add(new THREE.Mesh(bombGeo, bombMat)); const spark = new THREE.Mesh(sparkGeo, fuseMat); spark.position.set(0.14, 0.2, 0.12); bomb.add(spark);
    bomb.position.z = 0.3; bomb.visible = false;
    m.add(gem, bomb);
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
    t.userData.gem.visible = mat === gemMat;
    t.userData.bomb.visible = mat === boomMat;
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
      tiles.forEach((t, i) => { if (t.userData.gem.visible) { t.userData.gem.rotation.y = now * 1.6 + i; t.userData.gem.position.z = 0.32 + Math.sin(now * 3 + i) * 0.03; } });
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
      [closedMat, gemMat, boomMat, emerald, bombMat, fuseMat, base.material].forEach(m => m.dispose());
    },
  };
}
