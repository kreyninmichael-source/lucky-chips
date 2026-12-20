// 3D Blackjack table (STEP 7): green felt, a padded rail, a card shoe, glossy cards.
// Cards are thin boxes: the front face shows rank and suit, the back is purple.

const SUITS = { S: '♠', H: '♥', D: '♦', C: '♣' };

export function create(THREE, api) {
  const scene = new THREE.Scene();
  scene.environment = api.envMap();
  // felt with the table text printed on it
  const feltTex = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(512, 300, 40, 512, 320, 620); gr.addColorStop(0, '#1f8a4c'); gr.addColorStop(1, '#0c4a28');
    x.fillStyle = gr; x.fillRect(0, 0, 1024, 640);
    // (the table text stays in the 2D layer on top, so it always matches config.js)
    x.strokeStyle = 'rgba(255, 255, 255, 0.35)'; x.lineWidth = 4; x.beginPath(); x.arc(512, 1150, 700, Math.PI * 1.22, Math.PI * 1.78); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const felt = new THREE.Mesh(new THREE.PlaneGeometry(10, 6.25), new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.95 }));
  felt.position.z = -0.05;
  scene.add(felt);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 16, 96), new THREE.MeshPhysicalMaterial({ color: 0x3a1d0c, roughness: 0.4, clearcoat: 1 }));
  rail.scale.set(5.2, 3.4, 1); rail.position.z = 0.02;
  scene.add(rail);
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.5), new THREE.MeshPhysicalMaterial({ color: 0x5a1020, roughness: 0.3, clearcoat: 1 }));
  const shoeRim = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.54), new THREE.MeshStandardMaterial({ color: api.color('--gold'), metalness: 1, roughness: 0.25 }));
  shoeRim.position.y = -0.62;
  shoe.add(shoeRim);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const HOME = new THREE.Vector3(0, -3.2, 8);
  camera.position.copy(HOME);
  camera.lookAt(0, 0, 0);
  const ambient = new THREE.AmbientLight(0xffffff, 1.4);
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(1, -2, 7);
  scene.add(ambient, key);

  const SHOE = new THREE.Vector3(3.2, 2.2, 0.3);
  shoe.position.set(SHOE.x + 0.1, SHOE.y + 0.1, 0.25); shoe.rotation.z = -0.2;
  scene.add(shoe);
  const geo = new THREE.BoxGeometry(0.9, 1.26, 0.02);
  // Card faces and the card back are drawn on canvases: corner labels, a big center suit, a patterned back.
  const W = 180, H = 252;
  function cardCanvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const backTex = (() => {
    const c = cardCanvas(); const g = c.getContext('2d');
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, W, H);
    roundRect(g, 9, 9, W - 18, H - 18, 10); g.fillStyle = '#3b1f9a'; g.fill();
    g.save(); g.clip();
    g.strokeStyle = 'rgba(255, 200, 61, 0.35)'; g.lineWidth = 2;
    for (let i = -H; i < W + H; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke(); g.beginPath(); g.moveTo(i + H, 0); g.lineTo(i, H); g.stroke(); }
    g.restore();
    roundRect(g, 9, 9, W - 18, H - 18, 10); g.strokeStyle = '#ffc83d'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#ffc83d'; g.font = "bold 46px 'Lilita One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LC', W / 2, H / 2 + 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const backMat = new THREE.MeshPhysicalMaterial({ map: backTex, roughness: 0.4, clearcoat: 0.5 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d8 });
  const faceCache = new Map();
  function faceMat(card) {
    const id = card.rank + card.suit;
    if (!faceCache.has(id)) {
      const red = card.suit === 'H' || card.suit === 'D';
      const c = cardCanvas(); const g = c.getContext('2d');
      g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, W - 3, H - 3);
      const ink = red ? '#c62828' : '#1a1a1a';
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      const corner = (x, y, flip) => {
        g.save(); g.translate(x, y); if (flip) g.rotate(Math.PI);
        g.font = "bold 40px 'Lilita One', sans-serif"; g.fillText(card.rank, 0, 0);
        g.font = "34px system-ui, sans-serif"; g.fillText(SUITS[card.suit], 0, 36);
        g.restore();
      };
      corner(28, 30, false);
      corner(W - 28, H - 30, true);
      g.font = (['J', 'Q', 'K'].includes(card.rank) ? "bold 92px 'Lilita One', sans-serif" : '112px system-ui, sans-serif');
      g.fillText(['J', 'Q', 'K'].includes(card.rank) ? card.rank : SUITS[card.suit], W / 2, H / 2 + 6);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      faceCache.set(id, new THREE.MeshStandardMaterial({ map: t, color: 0xeeeae2, roughness: 0.55 }));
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
    home() { camera.position.copy(HOME); camera.lookAt(0, 0, 0); },
    update() {
      hands.forEach((cards, h) => cards.forEach(m => { if (m) m.material[4].emissive && m.material[4].emissive.setRGB(h === activeHand ? 0.12 : 0, h === activeHand ? 0.09 : 0, 0); }));
    },
    // Tall screens (phones and iPads held upright): look down more steeply so the table fills the
    // frame instead of the empty wall behind it.
    resize(w, h) {
      const tall = w / h < 1;
      HOME.set(0, tall ? -1.9 : -3.2, tall ? 10.6 : 8);
      camera.position.copy(HOME);
      camera.lookAt(0, 0, 0);
    },
    setDramatic(on) { ambient.intensity = on ? 0.35 : 1.4; },
    dispose() {
      geo.dispose(); backMat.dispose(); edgeMat.dispose(); backTex.dispose();
      faceCache.forEach(m => { m.map.dispose(); m.dispose(); });
    },
  };
}
