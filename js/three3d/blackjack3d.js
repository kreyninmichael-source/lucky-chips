// PLACEHOLDER 3D Blackjack scene, written by Claude Code to test the engine and the game hooks.
// It follows the contract in HANDOFF-3D.md. The real, good-looking scene replaces this file.
// Cards are thin boxes: the front face shows rank and suit, the back is purple.

const SUITS = { S: '♠', H: '♥', D: '♦', C: '♣' };

export function create(THREE, api) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, -3.2, 8);
  camera.position.copy(HOME);
  camera.lookAt(0, 0, 0);
  const ambient = new THREE.AmbientLight(0xffffff, 1.4);
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(1, -2, 7);
  scene.add(ambient, key);

  const SHOE = new THREE.Vector3(3.2, 2.2, 0.3);
  const geo = new THREE.BoxGeometry(0.9, 1.26, 0.02);
  const backMat = new THREE.MeshStandardMaterial({ color: 0x5b3fd6, roughness: 0.6 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6 });
  const faceCache = new Map();
  function faceMat(card) {
    const id = card.rank + card.suit;
    if (!faceCache.has(id)) {
      const red = card.suit === 'H' || card.suit === 'D';
      faceCache.set(id, new THREE.MeshStandardMaterial({ map: api.textTexture({ text: card.rank + SUITS[card.suit], bg: '#fbfaf5', color: red ? '#c62828' : '#1a1a1a', w: 160, h: 224, font: "52px 'Lilita One', sans-serif" }), roughness: 0.5 }));
    }
    return faceCache.get(id);
  }
  // Box faces: +x, -x, +y, -y, +z (front), -z (back)
  const makeCard = card => new THREE.Mesh(geo, [edgeMat, edgeMat, edgeMat, edgeMat, faceMat(card), backMat]);

  let dealer = []; // meshes
  let hands = [[]]; // player hands of meshes
  let activeHand = -1;
  const dealerPos = i => new THREE.Vector3(-0.5 + i * 0.62, 1.6, 0.01 * i);
  function handPos(h, i) {
    const n = hands.length;
    const x0 = (h - (n - 1) / 2) * (n > 2 ? 1.9 : 2.4);
    return new THREE.Vector3(x0 - 0.3 + i * 0.45, -1.3 + i * 0.12, 0.01 * i);
  }
  function relayout(ms = 250) {
    const jobs = [];
    hands.forEach((cards, h) => cards.forEach((m, i) => {
      const from = m.position.clone();
      const to = handPos(h, i);
      jobs.push(api.tween({ ms, ease: 'out', update: k => m.position.lerpVectors(from, to, k) }));
    }));
    return Promise.all(jobs);
  }

  async function deal({ seat, hand, index, card, faceDown }) {
    const m = makeCard(card);
    m.position.copy(SHOE);
    m.rotation.y = Math.PI; // back up while it slides
    scene.add(m);
    let to;
    if (seat === 'dealer') { dealer[index] = m; to = dealerPos(index); } else { while (hands.length <= hand) hands.push([]); hands[hand][index] = m; to = handPos(hand, index); }
    const from = m.position.clone();
    await api.tween({ ms: 320, ease: 'out', update: k => { m.position.lerpVectors(from, to, k); m.position.z += Math.sin(k * Math.PI) * 0.4; } });
    if (!faceDown) await api.tween({ ms: 200, ease: 'out', update: k => { m.rotation.y = Math.PI * (1 - k); } });
  }

  async function flip({ index, cinematic }) {
    const m = dealer[index];
    if (!m) return;
    if (cinematic) {
      const p0 = camera.position.clone();
      const to = m.position.clone().add(new THREE.Vector3(0, -1.2, 2.2));
      await api.tween({ ms: api.time('--t3d-camera'), ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(p0, to, k); camera.lookAt(m.position); } });
      // The corner lifts slowly...
      await api.tween({ ms: 900, ease: 'inOut', update: k => { m.rotation.x = -0.35 * k; m.position.z = 0.15 * k; } });
      api.slowmo(api.config.CINEMATIC.SLOWMO);
    }
    await api.tween({ ms: cinematic ? 600 : 300, ease: 'out', update: k => { m.rotation.y = Math.PI * (1 - k); } });
    m.rotation.set(0, 0, 0);
    m.position.z = 0.01 * index;
    if (cinematic) {
      api.slowmo(1);
      await api.wait(400);
      const p0 = camera.position.clone();
      await api.tween({ ms: api.time('--t3d-camera'), ease: 'inOut', real: true, update: k => { camera.position.lerpVectors(p0, HOME, k); camera.lookAt(0, 0, 0); } });
    }
  }

  async function split(h) {
    const moved = hands[h].pop();
    hands.splice(h + 1, 0, moved ? [moved] : []);
    await relayout();
  }

  async function clear() {
    const all = [...dealer, ...hands.flat()].filter(Boolean);
    await Promise.all(all.map(m => {
      const from = m.position.clone();
      return api.tween({ ms: 260, ease: 'in', update: k => m.position.lerpVectors(from, SHOE, k) });
    }));
    all.forEach(m => scene.remove(m));
    dealer = [];
    hands = [[]];
    activeHand = -1;
  }

  return {
    scene, camera, deal, flip, split, clear,
    setActiveHand(h) { activeHand = h; },
    update() {
      hands.forEach((cards, h) => cards.forEach(m => { if (m) m.material[4].emissive && m.material[4].emissive.setRGB(h === activeHand ? 0.12 : 0, h === activeHand ? 0.09 : 0, 0); }));
    },
    resize(w, h) { camera.position.z = HOME.z = w / h < 1 ? 11 : 8; },
    setDramatic(on) { ambient.intensity = on ? 0.35 : 1.4; },
    dispose() {
      geo.dispose(); backMat.dispose(); edgeMat.dispose();
      faceCache.forEach(m => { m.map.dispose(); m.dispose(); });
    },
  };
}
