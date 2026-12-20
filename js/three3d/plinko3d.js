// 3D Plinko board (STEP 7): a dark backboard with a gold frame, polished metal pegs (one InstancedMesh),
// a gold ball that follows the path the game decided, and glowing slot boxes along the bottom.

export function create(THREE, api) {
  const ROWS = api.config.PLINKO.ROWS;
  const scene = new THREE.Scene();
  scene.environment = api.envMap();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, 0, 13);
  camera.position.copy(HOME);
  camera.lookAt(0, 0, 0);
  const ambient = new THREE.HemisphereLight(0xe8e0ff, 0x1a1030, 0.7);
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(2, 5, 8);
  scene.add(ambient, key);

  const SX = 0.5, SY = 0.42;
  const top = (ROWS * SY) / 2;
  const pegPos = (r, i) => new THREE.Vector3((i - (r + 2) / 2) * SX, top - r * SY, 0);
  // Pegs: one InstancedMesh (one draw call for all of them)
  const count = Array.from({ length: ROWS }, (_, r) => r + 3).reduce((a, b) => a + b, 0);
  const pegs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.065, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf2f0ff, metalness: 1, roughness: 0.18 }), count);
  const m = new THREE.Matrix4();
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < r + 3; i++) { m.setPosition(pegPos(r, i)); pegs.setMatrixAt(n++, m); }
  scene.add(pegs);
  // Pegs flash gold when the ball hits them, then fade back to silver
  const pegHeat = new Float32Array(count);
  const pegIndex = (r, i) => (r * (r + 5)) / 2 + i;
  const silverC = new THREE.Color(0xffffff), goldC = new THREE.Color(api.color('--gold')), tmpC = new THREE.Color();
  for (let i = 0; i < count; i++) pegs.setColorAt(i, silverC);
  // Backboard with a soft purple glow in the middle, framed in gold
  const bw = (ROWS + 3) * SX, bh = ROWS * SY + 1.6;
  const boardTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(128, 110, 10, 128, 128, 180);
    gr.addColorStop(0, '#3a2c7a'); gr.addColorStop(1, '#120c2a'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.7 }));
  board.position.set(0, top - ROWS * SY / 2 - 0.1, -0.15);
  scene.add(board);
  const goldMat = new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 1, roughness: 0.25 });
  [[bw + 0.16, 0.08, 0, board.position.y + bh / 2], [bw + 0.16, 0.08, 0, board.position.y - bh / 2], [0.08, bh, -bw / 2, board.position.y], [0.08, bh, bw / 2, board.position.y]].forEach(([w, h, x, y]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), goldMat); m.position.set(x, y, -0.1); scene.add(m);
  });

  // Slots along the bottom
  const slotY = top - ROWS * SY - 0.1;
  const slotX = s => (s - ROWS / 2) * SX;
  let slots = [];
  function setMultipliers(list) {
    slots.forEach(o => { scene.remove(o); o.material.map && o.material.map.dispose(); o.material.dispose(); });
    slots = list.map((v, s) => {
      const color = v >= 10 ? '#FF4D6D' : v >= 3 ? '#FF8A3D' : v >= 1 ? '#FFC83D' : '#4FA8FF';
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(SX * 0.9, 0.36, 0.14), new THREE.MeshStandardMaterial({ map: api.textTexture({ text: v + '×', bg: color, color: '#14122E', w: 128, h: 96, font: "40px 'Lilita One', sans-serif" }), roughness: 0.35, emissive: new THREE.Color(color), emissiveIntensity: 0.25 }));
      mesh.position.set(slotX(s), slotY, 0);
      scene.add(mesh);
      return mesh;
    });
  }

  const ballGeo = new THREE.SphereGeometry(0.11, 18, 12);
  const ballMat = new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 1, roughness: 0.15, emissive: 0x2a1a00 });
  let follow = null; // the ball the cinematic camera follows

  async function drop({ path, slot, cinematic, onPeg, onLand }) {
    const ball = new THREE.Mesh(ballGeo, ballMat);
    scene.add(ball);
    follow = cinematic ? ball : null;
    const pts = [new THREE.Vector3(0, top + 0.5, 0)];
    let rights = 0;
    const hitPeg = [];
    for (let r = 0; r < ROWS; r++) { const p = pegPos(r, rights + 1); p.y += 0.17; pts.push(p); hitPeg.push(pegIndex(r, rights + 1)); rights += path[r]; }
    pts.push(new THREE.Vector3(slotX(slot), slotY, 0));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const nearEnd = cinematic && i >= ROWS - 3;
      if (nearEnd && i === ROWS - 3) api.slowmo(api.config.CINEMATIC.SLOWMO);
      await api.tween({ ms: cinematic ? 220 : 140, ease: 'linear', update: k => {
        ball.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k * k + (i ? 0.25 * 4 * k * (1 - k) : 0), 0.1);
      } });
      if (i < ROWS) { onPeg(i); pegHeat[hitPeg[i]] = 1; }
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
    home() { follow = null; camera.position.copy(HOME); camera.lookAt(0, 0, 0); },
    update(dt, realDt) {
      let changed = false;
      for (let i = 0; i < count; i++) {
        if (pegHeat[i] > 0) {
          pegHeat[i] = Math.max(0, pegHeat[i] - realDt * 2.5);
          pegs.setColorAt(i, tmpC.copy(silverC).lerp(goldC, pegHeat[i]));
          changed = true;
        }
      }
      if (changed) pegs.instanceColor.needsUpdate = true;
      if (follow) {
        const want = new THREE.Vector3(follow.position.x, follow.position.y + 0.8, 4.5);
        camera.position.lerp(want, Math.min(1, realDt * 6));
        camera.lookAt(follow.position.x, follow.position.y - 0.4, 0);
      }
    },
    resize(w, h) {
      // Fit the whole board in narrow (phone) views.
      camera.position.z = HOME.z = Math.max(9.2, 10.2 * (0.9 / Math.min(0.9, w / h)));
    },
    setDramatic(on) { ambient.intensity = on ? 0.2 : 0.7; key.intensity = on ? 0.8 : 1.8; },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); },
  };
}
