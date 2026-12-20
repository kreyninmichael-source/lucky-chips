// 3D European roulette wheel (STEP 7 + STEP 8), drawn with Three.js.
// - Pockets red #C62828, black #1A1A1A, green #2E7D32 in the real wheel order (WHEEL_ORDER).
// - Polished gold rim and turret, wooden bowl, sloped ball track with diamond deflectors, shiny white ball.
// - spin({ number, cinematic }): the result is decided before; the ball always lands in `number`.
// Angles: measured clockwise from the top of the wheel (the -z side), seen from above.
import { WHEEL_ORDER, colorOf } from '../logic/roulette.js';

const TAU = Math.PI * 2;
const COLORS = { red: '#C62828', black: '#1A1A1A', green: '#2E7D32' };

export function create(THREE, api) {
  const high = api.quality === 'high';
  const scene = new THREE.Scene();
  scene.environment = api.envMap();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const HOME = { pos: new THREE.Vector3(0, 9.4, 7), look: new THREE.Vector3(0, -0.2, 0.3) };
  camera.position.copy(HOME.pos);
  camera.lookAt(HOME.look);

  // ---------- lights
  const ambient = new THREE.HemisphereLight(0xd9d2ff, 0x1a1030, 0.55);
  const key = new THREE.DirectionalLight(0xfff4e0, 2.4);
  key.position.set(-3, 9, 4);
  key.castShadow = high;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -4;
  key.shadow.camera.right = key.shadow.camera.top = 4;
  key.shadow.radius = 4;
  key.shadow.bias = -0.0005;
  const spot = new THREE.SpotLight(0xffffff, 0, 25, 0.45, 0.7, 1.2);
  spot.position.set(0, 9, 0);
  scene.add(ambient, key, spot, spot.target);

  // ---------- materials (shared, freed in dispose)
  const gold = new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 1, roughness: 0.22 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xe8e8f0, metalness: 1, roughness: 0.25 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a2f16, roughness: 0.42, metalness: 0.05 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x2b160b, roughness: 0.3, metalness: 0.05 });
  const track = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.18, metalness: 0.1 });
  const ballMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
  const mats = [gold, silver, wood, woodDark, track, ballMat];
  const geos = [];
  const keep = g => (geos.push(g), g);
  const lathe = (pts, mat, segs = 96) => {
    const m = new THREE.Mesh(keep(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs)), mat);
    m.receiveShadow = true;
    return m;
  };

  // ---------- the bowl (does not turn)
  const bowl = new THREE.Group();
  bowl.add(lathe([[3.25, -0.45], [3.3, 0.25], [3.18, 0.42], [3.0, 0.46], [2.86, 0.42]], wood)); // outer wooden rim
  bowl.add(lathe([[2.86, 0.42], [2.8, 0.36], [2.3, 0.2], [2.24, 0.16]], track)); // sloped ball track
  const rimRing = new THREE.Mesh(keep(new THREE.TorusGeometry(2.86, 0.035, 12, 128)), gold);
  rimRing.rotation.x = Math.PI / 2; rimRing.position.y = 0.43;
  bowl.add(rimRing);
  // Diamond deflectors on the track
  const diaGeo = keep(new THREE.OctahedronGeometry(0.08));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const d = new THREE.Mesh(diaGeo, gold);
    d.position.set(Math.sin(a) * 2.5, 0.3, -Math.cos(a) * 2.5);
    d.scale.set(1, 0.6, 1.6);
    d.rotation.y = -a;
    d.castShadow = high;
    bowl.add(d);
  }
  scene.add(bowl);

  // ---------- the rotor (turns)
  const rotor = new THREE.Group();
  const N = WHEEL_ORDER.length;
  const SEG = TAU / N;
  // One canvas: colored pockets all the way round, numbers near the edge. Used by the number ring and the pocket floor.
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.translate(512, 512);
  WHEEL_ORDER.forEach((n, i) => {
    const mid = i * SEG - Math.PI / 2; // canvas angle of the pocket's middle
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 512, mid - SEG / 2, mid + SEG / 2); g.closePath();
    g.fillStyle = COLORS[colorOf(n)]; g.fill();
    g.save(); g.rotate(mid + Math.PI / 2);
    g.fillStyle = '#fff'; g.font = "bold 40px 'Lilita One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), 0, -470);
    g.restore();
  });
  // thin gold lines between the numbers
  g.strokeStyle = 'rgba(255, 200, 61, 0.8)'; g.lineWidth = 3;
  for (let i = 0; i < N; i++) { const a = i * SEG - Math.PI / 2 - SEG / 2; g.beginPath(); g.moveTo(Math.cos(a) * 430, Math.sin(a) * 430); g.lineTo(Math.cos(a) * 512, Math.sin(a) * 512); g.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const R_OUT = 2.22;
  const numberRing = new THREE.Mesh(keep(new THREE.RingGeometry(1.86, R_OUT, 148, 1)), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
  numberRing.rotation.x = -Math.PI / 2; numberRing.position.y = 0.15;
  const floorScale = 1; // the pocket floor uses the same picture, a little darker
  const pocketFloor = new THREE.Mesh(keep(new THREE.RingGeometry(1.42, 1.86, 148, 1)), new THREE.MeshStandardMaterial({ map: tex, color: 0xb0b0b0, roughness: 0.5 }));
  pocketFloor.rotation.x = -Math.PI / 2; pocketFloor.position.y = 0.06; pocketFloor.scale.setScalar(floorScale);
  numberRing.receiveShadow = pocketFloor.receiveShadow = true;
  mats.push(numberRing.material, pocketFloor.material);
  rotor.add(numberRing, pocketFloor);
  // pocket walls between the numbers: one InstancedMesh (one draw call)
  const fret = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.03, 0.1, 0.44)), silver, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const a = i * SEG - SEG / 2;
    q.setFromAxisAngle(up, -a);
    m4.compose(new THREE.Vector3(Math.sin(a) * 1.64, 0.1, -Math.cos(a) * 1.64), q, new THREE.Vector3(1, 1, 1));
    fret.setMatrixAt(i, m4);
  }
  fret.castShadow = high;
  rotor.add(fret);
  // inner and outer pocket rims
  [[1.42, 0.13], [1.86, 0.15]].forEach(([r, y]) => { const t = new THREE.Mesh(keep(new THREE.TorusGeometry(r, 0.022, 8, 128)), silver); t.rotation.x = Math.PI / 2; t.position.y = y; rotor.add(t); });
  // the cone in the middle and the turret
  const cone = lathe([[1.43, 0.13], [1.3, 0.2], [0.55, 0.5], [0.3, 0.56], [0, 0.57]], woodDark);
  cone.castShadow = high;
  rotor.add(cone);
  const turret = new THREE.Group();
  turret.add(lathe([[0.22, 0.56], [0.2, 0.7], [0.1, 0.78], [0.06, 1.0], [0.11, 1.08], [0, 1.12]], gold, 48));
  const armGeo = keep(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 12));
  const knobGeo = keep(new THREE.SphereGeometry(0.06, 16, 12));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Mesh(armGeo, gold);
    arm.rotation.z = Math.PI / 2; arm.position.y = 0.8;
    const holder = new THREE.Group(); holder.rotation.y = (i * Math.PI) / 2; holder.add(arm);
    const knob = new THREE.Mesh(knobGeo, gold); knob.position.set(0.47, 0.8, 0); holder.add(knob);
    turret.add(holder);
  }
  turret.traverse(o => { o.castShadow = high; });
  rotor.add(turret);
  scene.add(rotor);

  // ---------- the ball
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(0.075, 28, 20)), ballMat);
  ball.castShadow = high;
  scene.add(ball);
  const TRACK_R = 2.52, TRACK_Y = 0.34, POCKET_R = 1.62, POCKET_Y = 0.06; // POCKET_Y: the ball rests on the pocket floor

  let wheelAngle = 0; // rotor angle (clockwise from above)
  let ballAngle = 0.3; // ball angle in the world
  let ballR = POCKET_R, ballY = POCKET_Y;
  let restPocket = 0; // pocket angle the ball sits in between spins (moves with the rotor)
  let mode = 'idle'; // 'idle' | 'spin'
  const pocketAngle = n => WHEEL_ORDER.indexOf(n) * SEG;
  const place = () => {
    rotor.rotation.y = -wheelAngle;
    ball.position.set(Math.sin(ballAngle) * ballR, ballY + 0.075, -Math.cos(ballAngle) * ballR);
    ball.rotation.x += 0.3;
  };
  ballAngle = wheelAngle + restPocket;
  place();

  function cam(to, look, ms) {
    const p0 = camera.position.clone();
    const l0 = camLook.clone();
    return api.tween({ ms, ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(p0, to, k); camLook.lerpVectors(l0, look, k); camera.lookAt(camLook); } });
  }
  const camLook = HOME.look.clone();

  // ---------- the spin
  async function spin({ number, cinematic }) {
    mode = 'spin';
    const T = cinematic ? 4600 : 4000;
    const w0 = wheelAngle;
    const W = TAU * (cinematic ? 1.6 : 1.4);
    const w1 = w0 + W;
    const target = w1 + pocketAngle(number);
    const b0 = ballAngle;
    let D = target - b0; // the ball runs the other way (counterclockwise) about 4 turns, then lands
    while (D > -TAU * 4) D -= TAU;
    const bounces = 4;
    api.sound('roulette_spin', { duration: T / 1000 });
    api.sound('roulette_ball', { duration: (T * 0.85) / 1000 });
    let lastHop = -1;
    const at = k => {
      wheelAngle = w0 + W * (1 - Math.pow(1 - k, 2));
      ballAngle = b0 + D * (1 - Math.pow(1 - k, 3));
      if (k < 0.58) { ballR = TRACK_R; ballY = TRACK_Y; }
      else if (k < 0.72) { const u = (k - 0.58) / 0.14; ballR = TRACK_R - (TRACK_R - 1.95) * u * u; ballY = TRACK_Y - (TRACK_Y - 0.2) * u; }
      else {
        // bounces over the pocket walls, each lower than the last, then it drops in
        const u = (k - 0.72) / 0.28;
        const hop = Math.min(bounces - 1, Math.floor(u * bounces));
        const f = u * bounces - hop;
        const amp = 0.22 * Math.pow(0.55, hop) * (1 - u * 0.6);
        ballR = 1.95 - (1.95 - POCKET_R) * Math.min(1, u * 1.15) + Math.sin(f * Math.PI) * 0.06 * (1 - u);
        ballY = POCKET_Y + Math.sin(f * Math.PI) * amp * 4 * 0.25 + (1 - u) * 0.05;
        if (hop !== lastHop) { lastHop = hop; api.sound('chip_place', { value: 5 }); }
      }
      place();
    };
    if (!cinematic) {
      await api.tween({ ms: T, ease: 'linear', update: at });
    } else {
      // Above the wheel, then a swoop down to ball level as it slows; the bounces in slow motion,
      // the last one in extreme slow motion; hold, then back up to show the number.
      cam(new THREE.Vector3(0, 10.5, 0.6), new THREE.Vector3(0, 0, 0), 700);
      await api.tween({ ms: T * 0.6, ease: 'linear', update: k => at(k * 0.6) });
      const side = () => new THREE.Vector3(ball.position.x * 1.75, 0.95, ball.position.z * 1.75);
      cam(side(), new THREE.Vector3(ball.position.x * 0.6, 0.1, ball.position.z * 0.6), api.time('--t3d-camera'));
      api.slowmo(api.config.CINEMATIC.SLOWMO);
      await api.tween({ ms: 700, ease: 'linear', update: k => at(0.6 + k * 0.32) }); // ~2.3 s on screen
      api.slowmo(api.config.CINEMATIC.EXTREME_SLOWMO);
      await api.tween({ ms: 150, ease: 'linear', update: k => at(0.92 + k * 0.08) }); // ~1.5 s on screen
      api.slowmo(1);
      await api.wait(500);
      await cam(HOME.pos.clone(), HOME.look.clone(), api.time('--t3d-camera'));
    }
    at(1);
    wheelAngle %= TAU;
    restPocket = pocketAngle(number);
    ballAngle = wheelAngle + restPocket;
    ballR = POCKET_R; ballY = POCKET_Y;
    place();
    flash = 1;
    mode = 'idle';
  }

  // winning pocket glow
  let flash = 0;
  const glow = new THREE.PointLight(api.color('--gold'), 0, 2.2, 2);
  scene.add(glow);

  return {
    scene, camera, spin,
    idle() { mode = 'idle'; },
    home() { camera.position.copy(HOME.pos); camLook.copy(HOME.look); camera.lookAt(camLook); },
    update(dt, realDt) {
      if (mode === 'idle') {
        wheelAngle += dt * 0.22;
        ballAngle = wheelAngle + restPocket;
        place();
      }
      if (flash > 0) {
        flash = Math.max(0, flash - realDt * 0.35);
        glow.position.copy(ball.position).add(new THREE.Vector3(0, 0.35, 0));
        glow.intensity = 3.5 * flash * (0.6 + 0.4 * Math.sin(performance.now() / 90));
      } else glow.intensity = 0;
    },
    resize(w, h) {
      // Narrow (phone) views back the camera off so the whole wheel fits.
      const s = w / h < 1 ? 1.25 : 1;
      HOME.pos.set(0, 9.4 * s, 7 * s);
      if (mode === 'idle') { camera.position.copy(HOME.pos); camera.lookAt(HOME.look); }
    },
    setDramatic(on) {
      ambient.intensity = on ? 0.15 : 0.55;
      key.intensity = on ? 1.2 : 2.4;
      spot.intensity = on ? 28 : 0;
    },
    dispose() {
      tex.dispose();
      geos.forEach(x => x.dispose());
      mats.forEach(x => x.dispose());
      fret.dispose();
    },
  };
}
