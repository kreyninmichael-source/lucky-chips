// 3D Crash (STEP 7): a rocket climbing through a starry night sky over a glowing planet, leaving a fiery trail.
// The rocket climbs a curve; the camera rides behind it in a cinematic and shakes harder as x climbs.

export function create(THREE, api) {
  const scene = new THREE.Scene();
  scene.environment = api.envMap();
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
  // a big glowing planet low in the sky, and a soft nebula behind everything
  // The planet: soft bands painted on a canvas, lit from the side
  const planetTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const base = g.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, '#3a2a9a'); base.addColorStop(0.5, '#6b4fe0'); base.addColorStop(1, '#2a1a70');
    g.fillStyle = base; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${170 + Math.random() * 80}, ${120 + Math.random() * 90}, 255, ${0.06 + Math.random() * 0.12})`;
      g.fillRect(0, Math.random() * 256, 512, 2 + Math.random() * 14);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(9, 64, 40), new THREE.MeshStandardMaterial({ map: planetTex, roughness: 0.85, emissive: 0x120830 }));
  planet.rotation.z = 0.35;
  planet.position.set(16, -13, -26);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(9.5, 48, 32), new THREE.MeshBasicMaterial({ color: 0x9b7bff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false }));
  atmo.position.copy(planet.position);
  scene.add(planet, atmo);
  // a glowing atmosphere around the planet, and colorful nebula clouds far behind
  const halo = api.glow(0x9b7bff, 24, 0.45); halo.position.set(16, -13, -27);
  const neb1 = api.glow(0xff4fd8, 30, 0.12); neb1.position.set(-10, 14, -40);
  const neb2 = api.glow(0x4fa8ff, 36, 0.10); neb2.position.set(22, 22, -45);
  scene.add(halo, neb1, neb2);

  // Rocket: a cone + body
  const rocket = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4f4ff, metalness: 0.8, roughness: 0.22 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 16), bodyMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 16), new THREE.MeshStandardMaterial({ color: api.color('--loss') }));
  nose.position.y = 0.52;
  const fins = new THREE.MeshStandardMaterial({ color: api.color('--loss'), metalness: 0.4, roughness: 0.35 });
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.2), fins); const h = new THREE.Group(); h.rotation.y = (i * Math.PI * 2) / 3; f.position.set(0, -0.28, 0.2); h.add(f); rocket.add(h); }
  const windowM = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4fa8ff, metalness: 0.2, roughness: 0.05, emissive: 0x0a2a55 }));
  windowM.position.set(0, 0.12, 0.16); rocket.add(windowM);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 12), new THREE.MeshBasicMaterial({ color: api.color('--gold'), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
  flame.position.y = -0.6; flame.rotation.x = Math.PI;
  rocket.add(body, nose, flame);
  scene.add(rocket);

  // Trail: a line that grows
  const MAXP = 400;
  const trailGeo = new THREE.BufferGeometry();
  const tpos = new Float32Array(MAXP * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
  const engineGlow = new THREE.PointLight(0xffa040, 0, 4, 2);
  rocket.add(engineGlow); engineGlow.position.y = -0.7;
  scene.add(trail);
  // a thick glowing exhaust trail: glow points along the path (one draw call)
  const trailGlow = new THREE.Points(trailGeo, new THREE.PointsMaterial({ map: api.glowTexture(), color: 0xff7a2a, size: 0.55, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(trailGlow);
  const flameGlow = api.glow(0xffa040, 1.6, 0.9); flameGlow.position.y = -0.75; rocket.add(flameGlow);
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
    home() { cine = false; },
    update(dt, realDt) {
      flame.scale.y = state === 'flying' ? 0.8 + Math.random() * 0.5 : 0.01;
      flameGlow.visible = state === 'flying';
      flameGlow.scale.setScalar(1.3 + Math.random() * 0.5);
      engineGlow.intensity = state === 'flying' ? 2 + Math.random() : 0;
      stars.position.x = -rocket.position.x * 0.15; stars.position.y = -rocket.position.y * 0.15; // a little parallax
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
