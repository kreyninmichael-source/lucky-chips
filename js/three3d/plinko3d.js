// PLACEHOLDER 3D Plinko scene, written by Claude Code to test the engine and the game hooks.
// It follows the contract in HANDOFF-3D.md. The real, good-looking scene replaces this file.

export function create(THREE, api) {
  const ROWS = api.config.PLINKO.ROWS;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, 0, 13);
  camera.position.copy(HOME);
  camera.lookAt(0, 0, 0);
  const ambient = new THREE.AmbientLight(0xffffff, 1.3);
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(2, 5, 8);
  scene.add(ambient, key);

  const SX = 0.5, SY = 0.42;
  const top = (ROWS * SY) / 2;
  const pegPos = (r, i) => new THREE.Vector3((i - (r + 2) / 2) * SX, top - r * SY, 0);
  // Pegs: one InstancedMesh (one draw call for all of them)
  const count = Array.from({ length: ROWS }, (_, r) => r + 3).reduce((a, b) => a + b, 0);
  const pegs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), count);
  const m = new THREE.Matrix4();
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < r + 3; i++) { m.setPosition(pegPos(r, i)); pegs.setMatrixAt(n++, m); }
  scene.add(pegs);

  // Slots along the bottom
  const slotY = top - ROWS * SY - 0.1;
  const slotX = s => (s - ROWS / 2) * SX;
  let slots = [];
  function setMultipliers(list) {
    slots.forEach(o => { scene.remove(o); o.material.map && o.material.map.dispose(); o.material.dispose(); });
    slots = list.map((v, s) => {
      const color = v >= 10 ? '#FF4D6D' : v >= 3 ? '#FF8A3D' : v >= 1 ? '#FFC83D' : '#4FA8FF';
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SX * 0.92, 0.36), new THREE.MeshBasicMaterial({ map: api.textTexture({ text: v + '×', bg: color, color: '#14122E', w: 128, h: 96, font: "40px 'Lilita One', sans-serif" }) }));
      mesh.position.set(slotX(s), slotY, 0);
      scene.add(mesh);
      return mesh;
    });
  }

  const ballGeo = new THREE.SphereGeometry(0.11, 18, 12);
  const ballMat = new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 0.4, roughness: 0.3, emissive: 0x332200 });
  let follow = null; // the ball the cinematic camera follows

  async function drop({ path, slot, cinematic, onPeg, onLand }) {
    const ball = new THREE.Mesh(ballGeo, ballMat);
    scene.add(ball);
    follow = cinematic ? ball : null;
    const pts = [new THREE.Vector3(0, top + 0.5, 0)];
    let rights = 0;
    for (let r = 0; r < ROWS; r++) { const p = pegPos(r, rights + 1); p.y += 0.17; pts.push(p); rights += path[r]; }
    pts.push(new THREE.Vector3(slotX(slot), slotY, 0));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const nearEnd = cinematic && i >= ROWS - 3;
      if (nearEnd && i === ROWS - 3) api.slowmo(api.config.CINEMATIC.SLOWMO);
      await api.tween({ ms: cinematic ? 220 : 140, ease: 'linear', update: k => {
        ball.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k * k + (i ? 0.25 * 4 * k * (1 - k) : 0), 0.1);
      } });
      if (i < ROWS) onPeg(i);
    }
    api.slowmo(1);
    onLand(slot);
    if (slots[slot]) api.tween({ ms: 400, ease: 'outBack', real: true, update: k => slots[slot].scale.setScalar(1 + 0.3 * Math.sin(k * Math.PI)) });
    if (cinematic) {
      await api.wait(400);
      const p0 = camera.position.clone();
      await api.tween({ ms: api.time('--t3d-camera'), ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(p0, HOME, k); camera.lookAt(0, 0, 0); } });
    }
    follow = null;
    setTimeout(() => scene.remove(ball), 900);
  }

  return {
    scene, camera, setMultipliers, drop,
    update(dt, realDt) {
      if (follow) {
        const want = new THREE.Vector3(follow.position.x, follow.position.y + 0.8, 4.5);
        camera.position.lerp(want, Math.min(1, realDt * 6));
        camera.lookAt(follow.position.x, follow.position.y - 0.4, 0);
      }
    },
    resize(w, h) {
      // Fit the whole board in narrow (phone) views.
      camera.position.z = HOME.z = Math.max(11, 13 * (0.8 / Math.min(0.8, w / h)));
    },
    setDramatic(on) { ambient.intensity = on ? 0.35 : 1.3; },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); },
  };
}
