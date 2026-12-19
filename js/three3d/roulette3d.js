// PLACEHOLDER 3D Roulette scene, written by Claude Code to test the engine and the game hooks.
// It follows the contract in HANDOFF-3D.md. The real, good-looking scene replaces this file.
import { WHEEL_ORDER } from '../logic/roulette.js';

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export function create(THREE, api) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const HOME = { pos: new THREE.Vector3(0, 6.2, 3.2), look: new THREE.Vector3(0, 0, 0) };
  camera.position.copy(HOME.pos);
  camera.lookAt(HOME.look);

  const ambient = new THREE.AmbientLight(0xffffff, 1.2);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(3, 8, 4);
  scene.add(ambient, key);

  // The wheel face: a canvas with 37 pockets in WHEEL_ORDER, drawn clockwise from the top.
  const N = WHEEL_ORDER.length;
  const SEG = (Math.PI * 2) / N;
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.translate(512, 512);
  WHEEL_ORDER.forEach((n, i) => {
    const a0 = -Math.PI / 2 + i * SEG - SEG / 2;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 500, a0, a0 + SEG); g.closePath();
    g.fillStyle = n === 0 ? '#2E7D32' : RED.has(n) ? '#C62828' : '#1A1A1A';
    g.fill();
    g.save(); g.rotate(a0 + SEG / 2 + Math.PI / 2);
    g.fillStyle = '#fff'; g.font = "44px 'Lilita One', sans-serif"; g.textAlign = 'center';
    g.fillText(String(n), 0, -440);
    g.restore();
  });
  g.beginPath(); g.arc(0, 0, 300, 0, Math.PI * 2); g.fillStyle = '#5a3a1a'; g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const wheel = new THREE.Mesh(new THREE.CircleGeometry(2, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  wheel.rotation.x = -Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.1, 12, 64), new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 0.8, roughness: 0.25 }));
  rim.rotation.x = -Math.PI / 2;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 }));
  scene.add(wheel, rim, ball);

  let wheelAngle = 0; // rotation around the vertical axis
  let ballAngle = 0;
  let ballR = 2.25;
  let idling = true;
  const placeBall = (y = 0.08) => ball.position.set(Math.sin(ballAngle) * ballR, y, -Math.cos(ballAngle) * ballR);
  // Angle (in the same direction as wheelAngle) of pocket `number` measured from the top of the wheel.
  const pocketAngle = number => WHEEL_ORDER.indexOf(number) * SEG;
  placeBall();

  function cam(to, look, ms) {
    const p0 = camera.position.clone();
    const l0 = new THREE.Vector3(); camera.getWorldDirection(l0); l0.add(camera.position);
    return api.tween({ ms, ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(p0, to, k); camera.lookAt(new THREE.Vector3().lerpVectors(l0, look, k)); } });
  }

  async function spin({ number, cinematic }) {
    idling = false;
    const total = cinematic ? 4200 : 4000;
    const w0 = wheelAngle;
    const w1 = w0 + Math.PI * 2 * 2.5;
    const b0 = ballAngle;
    const b1 = w1 + pocketAngle(number) - Math.PI * 2 * 5; // the ball runs the other way, then settles in the pocket
    const R0 = 2.25, R1 = 1.72;
    if (cinematic) cam(new THREE.Vector3(0, 7.5, 0.4), HOME.look, 600);
    let k = 0;
    const tick = () => {
      wheelAngle = w0 + (w1 - w0) * (1 - Math.pow(1 - k, 2));
      ballAngle = b0 + (b1 - b0) * (1 - Math.pow(1 - k, 3));
      ballR = R0 + (R1 - R0) * Math.max(0, (k - 0.55) / 0.45);
      const bounce = k > 0.6 && k < 0.97 ? Math.abs(Math.sin(k * 40)) * 0.12 * (1 - k) * 3 : 0;
      wheel.rotation.z = -wheelAngle;
      placeBall(0.08 + bounce);
    };
    await api.tween({ ms: total * 0.6, ease: 'linear', update: q => { k = q * 0.6; tick(); } });
    if (cinematic) {
      // Swoop down beside the ball, bounces in slow motion, the last one in extreme slow motion.
      cam(new THREE.Vector3(ball.position.x * 1.6, 0.6, ball.position.z * 1.6), ball.position.clone(), api.time('--t3d-camera'));
      api.slowmo(api.config.CINEMATIC.SLOWMO);
      await api.tween({ ms: 650, ease: 'linear', update: q => { k = 0.6 + q * 0.3; tick(); } }); // ~2.2 s in slow motion
      api.slowmo(api.config.CINEMATIC.EXTREME_SLOWMO);
      await api.tween({ ms: 170, ease: 'linear', update: q => { k = 0.9 + q * 0.1; tick(); } }); // ~1.7 s in extreme slow motion
      api.slowmo(1);
      await api.wait(500);
      await cam(HOME.pos.clone(), HOME.look, api.time('--t3d-camera'));
    } else {
      await api.tween({ ms: total * 0.4, ease: 'linear', update: q => { k = 0.6 + q * 0.4; tick(); } });
    }
    wheelAngle %= Math.PI * 2;
    ballAngle = wheelAngle + pocketAngle(number);
    api.sound('chip_place', { value: 100 });
  }

  return {
    scene, camera, spin,
    idle() { idling = true; },
    update(dt) {
      if (idling) {
        wheelAngle += dt * 0.25;
        ballAngle += dt * 0.25; // the ball rests in its pocket and turns with the wheel
        wheel.rotation.z = -wheelAngle;
        placeBall();
      }
    },
    resize() {},
    setDramatic(on) { ambient.intensity = on ? 0.3 : 1.2; key.intensity = on ? 3.2 : 2; },
    dispose() { tex.dispose(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
}
