// PLACEHOLDER 3D Mines scene, written by Claude Code to test the engine and the game hooks.
// It follows the contract in HANDOFF-3D.md. The real, good-looking scene replaces this file.
// 25 tiles; the tapped tile is found with a raycaster (mouse and touch both send pointer events).

export function create(THREE, api) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, -4.2, 9);
  camera.position.copy(HOME);
  camera.lookAt(0, 0, 0);
  const ambient = new THREE.AmbientLight(0xffffff, 1.3);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(2, -3, 8);
  scene.add(ambient, key);

  const N = api.config.MINES.TILES; // 25
  const SIDE = Math.round(Math.sqrt(N));
  const geo = new THREE.BoxGeometry(0.9, 0.9, 0.18);
  const closedMat = new THREE.MeshStandardMaterial({ color: 0x4a4290, roughness: 0.5 });
  const gemMat = new THREE.MeshStandardMaterial({ color: api.color('--win'), roughness: 0.3, emissive: 0x0a3a28 });
  const boomMat = new THREE.MeshStandardMaterial({ color: api.color('--loss'), roughness: 0.4, emissive: 0x3a0a10 });
  const tiles = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(geo, closedMat);
    m.position.set((i % SIDE - (SIDE - 1) / 2) * 1.05, ((SIDE - 1) / 2 - Math.floor(i / SIDE)) * 1.05, 0);
    m.userData.i = i;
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
    const hit = ray.intersectObjects(tiles)[0];
    if (hit) tapFn(hit.object.userData.i);
  }

  function setTile(i, mat) { tiles[i].material = mat; tiles[i].rotation.set(0, 0, 0); tiles[i].position.z = 0; tiles[i].scale.setScalar(1); }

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
      if (k >= 0.5 && t.material === closedMat) t.material = gem ? gemMat : boomMat;
    } });
    t.rotation.y = 0; t.position.z = 0;
    t.material = gem ? gemMat : boomMat;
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
        t.material = bombs.has(i) ? boomMat : gemMat;
        t.scale.setScalar(0.82);
      });
    },
    update() {
      if (!canvas) {
        // Listen for taps on the engine's (shared) canvas once; onPointer ignores taps in other games.
        canvas = api.canvas();
        if (canvas) canvas.addEventListener('pointerdown', onPointer);
      }
    },
    resize(w, h) { camera.position.z = HOME.z = w / h < 1 ? 9 / (w / h) * 0.9 : 9; },
    setDramatic(on) { ambient.intensity = on ? 0.3 : 1.3; },
    dispose() {
      if (canvas) canvas.removeEventListener('pointerdown', onPointer);
      geo.dispose(); closedMat.dispose(); gemMat.dispose(); boomMat.dispose();
    },
  };
}
