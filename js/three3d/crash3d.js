// PLACEHOLDER 3D Crash scene, written by Claude Code to test the engine and the game hooks.
// It follows the contract in HANDOFF-3D.md. The real, good-looking scene replaces this file.
// The rocket climbs a curve; the camera rides behind it in a cinematic and shakes harder as x climbs.

export function create(THREE, api) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  const HOME = new THREE.Vector3(3, 2.4, 9);
  camera.position.copy(HOME);
  camera.lookAt(3, 2.4, 0);
  const ambient = new THREE.AmbientLight(0xffffff, 1.2);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-3, 6, 6);
  scene.add(ambient, key);

  // Stars: one Points object
  const starGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i++) { pos[i * 3] = (Math.random() - 0.3) * 60; pos[i * 3 + 1] = Math.random() * 40 - 5; pos[i * 3 + 2] = -10 - Math.random() * 30; }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12 }));
  scene.add(stars);

  // Rocket: a cone + body
  const rocket = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xeeeeff, metalness: 0.3, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 16), bodyMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 16), new THREE.MeshStandardMaterial({ color: api.color('--loss') }));
  nose.position.y = 0.52;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 12), new THREE.MeshBasicMaterial({ color: api.color('--gold') }));
  flame.position.y = -0.6; flame.rotation.x = Math.PI;
  rocket.add(body, nose, flame);
  scene.add(rocket);

  // Trail: a line that grows
  const MAXP = 400;
  const trailGeo = new THREE.BufferGeometry();
  const tpos = new Float32Array(MAXP * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: api.color('--loss') }));
  scene.add(trail);
  let tcount = 0;

  // x (1.00 and up) -> point on the curve
  const curve = x => { const t = Math.log(x) / Math.log(20); return new THREE.Vector3(t * 9, Math.pow(t, 1.4) * 7, 0); };
  let x = 1, state = 'idle', cine = false, boom = 0;

  function place() {
    const p = curve(x);
    const ahead = curve(x * 1.02);
    rocket.position.copy(p);
    rocket.rotation.z = Math.atan2(ahead.y - p.y, ahead.x - p.x) - Math.PI / 2;
  }

  return {
    scene, camera,
    reset() { x = 1; state = 'idle'; tcount = 0; trailGeo.setDrawRange(0, 0); rocket.visible = true; rocket.scale.setScalar(1); boom = 0; place(); },
    launch() { state = 'flying'; },
    setMultiplier(v) {
      x = Math.max(1, v);
      place();
      if (tcount < MAXP) { tpos.set([rocket.position.x, rocket.position.y, 0], tcount * 3); tcount++; trailGeo.setDrawRange(0, tcount); trailGeo.attributes.position.needsUpdate = true; }
    },
    crash() { state = 'crashed'; boom = 1; },
    cashedOut() { api.tween({ ms: 400, ease: 'outBack', real: true, update: k => rocket.scale.setScalar(1 + 0.4 * Math.sin(k * Math.PI)) }); },
    setCinematic(on) { cine = !!on; },
    update(dt, realDt) {
      flame.scale.y = state === 'flying' ? 0.8 + Math.random() * 0.5 : 0.01;
      if (boom > 0) { boom = Math.max(0, boom - realDt * 1.5); rocket.scale.setScalar(1 + (1 - boom) * 2); rocket.visible = boom > 0.05; }
      let want, look;
      if (cine && state !== 'idle') {
        // Ride right behind the rocket; shake grows with x.
        const shake = Math.min(0.25, Math.log(x) * 0.06);
        want = rocket.position.clone().add(new THREE.Vector3(-1.6 + (Math.random() - 0.5) * shake, -0.6 + (Math.random() - 0.5) * shake, 3.2));
        look = rocket.position;
      } else {
        const p = rocket.position;
        want = new THREE.Vector3(Math.max(HOME.x, p.x - 2), Math.max(HOME.y, p.y - 1), HOME.z + p.y * 0.4);
        look = new THREE.Vector3(want.x, want.y, 0);
      }
      camera.position.lerp(want, Math.min(1, realDt * (cine ? 8 : 3)));
      camera.lookAt(look);
      void dt;
    },
    resize(w, h) { camera.fov = w / h < 1 ? 62 : 45; camera.updateProjectionMatrix(); },
    setDramatic(on) { ambient.intensity = on ? 0.4 : 1.2; },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
}
