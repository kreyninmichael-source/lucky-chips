// Lucky Chips 3D engine (STEP 7): the shared part every 3D game scene uses.
// - Loads Three.js (lib/three) only when a 3D game is first opened, so menus stay fast.
// - One WebGL renderer for the whole game. Its canvas moves into the game you open.
// - Graphics quality: Low = the 2D version of each game (no 3D at all), Medium, High, or Auto.
// - The frame loop, slow motion, tweens and waits that the scene files (js/three3d/<game>3d.js) use.
// The scene files only draw. Results are always decided by the game code before a scene animates.
// See HANDOFF-3D.md for the contract between this engine and the scene files.

const LC = window.LC;
const GAMES = ['slots', 'roulette', 'plinko', 'mines', 'crash', 'blackjack'];

let THREE = null;
let loading = null;
let renderer = null;
let failed = false; // WebGL could not start: stay on 2D for this visit
const scenes = new Map(); // game -> { api, s (the scene object), host }
let current = null; // game whose scene is on screen
let rafId = 0;
let lastT = 0;
let timeScale = 1;
let skipFlag = false;
const tweens = new Set();

// ------------------------------------------------------------ quality
function hasWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
// Auto: no WebGL2 -> Low; phones and small or low-memory devices -> Medium; everything else -> High.
function autoQuality() {
  if (!hasWebGL2()) return 'low';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const lowMem = navigator.deviceMemory && navigator.deviceMemory <= 4;
  return coarse || small || lowMem ? 'medium' : 'high';
}
function quality() {
  if (failed) return 'low';
  const set = (LC.state && LC.state.settings && LC.state.settings.graphics) || 'auto';
  const q = set === 'auto' ? autoQuality() : set;
  return q === 'high' || q === 'medium' ? q : 'low';
}

// ------------------------------------------------------------ helpers for scenes
const rootStyle = () => getComputedStyle(document.documentElement);
function color(name) { return rootStyle().getPropertyValue(name).trim() || '#ffffff'; }
// '1.1s' -> 1100, '250ms' -> 250, '1.1s 1.5s' -> 1100 (the first value)
function time(name) {
  const v = rootStyle().getPropertyValue(name).trim().split(/\s+/)[0] || '0';
  const n = parseFloat(v) || 0;
  return v.endsWith('ms') ? n : n * 1000;
}
function times(name) {
  return rootStyle().getPropertyValue(name).trim().split(/\s+/).filter(Boolean).map(v => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000));
}
const EASES = {
  linear: k => k,
  out: k => 1 - Math.pow(1 - k, 3),
  in: k => k * k * k,
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  outBack: k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  outBounce: k => {
    const n1 = 7.5625, d1 = 2.75;
    if (k < 1 / d1) return n1 * k * k;
    if (k < 2 / d1) return n1 * (k -= 1.5 / d1) * k + 0.75;
    if (k < 2.5 / d1) return n1 * (k -= 2.25 / d1) * k + 0.9375;
    return n1 * (k -= 2.625 / d1) * k + 0.984375;
  },
};
// A tween runs inside the frame loop. When the player skips a cinematic, every tween jumps to its end.
function tween({ ms = 300, ease = 'out', update = null, real = false } = {}) {
  return new Promise(resolve => {
    const fn = typeof ease === 'function' ? ease : EASES[ease] || EASES.out;
    const tw = { t: 0, ms: Math.max(1, ms), fn, update, real, resolve };
    tweens.add(tw);
    if (update) update(0);
    ensureLoop();
  });
}
const wait = ms => tween({ ms, ease: 'linear' });
function stepTweens(dt, realDt) {
  for (const tw of [...tweens]) {
    tw.t += (tw.real ? realDt : dt) * 1000;
    const done = skipFlag || tw.t >= tw.ms;
    const k = done ? 1 : tw.t / tw.ms;
    if (tw.update) tw.update(tw.fn(k));
    if (done) { tweens.delete(tw); tw.resolve(); }
  }
}
function slowmo(scale = 1) {
  const s = Math.max(0.02, Math.min(1, Number(scale) || 1));
  if (s < 1 && timeScale === 1 && !skipFlag) LC.sound.play('slowmo');
  timeScale = skipFlag ? 1 : s;
}
// Canvas text texture for numbers, symbols and card faces.
function textTexture({ text = '', font = '', color: fg = '#fff', bg = null, w = 256, h = 256 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg;
  g.font = font || `${Math.round(h * 0.6)}px 'Lilita One', system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(text), w / 2, h / 2 + h * 0.03);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// A soft "photo studio" reflection map (built once, in code, no image files): a dark room with a few
// glowing panels. Set scene.environment = api.envMap() and metal, gloss and glass reflect it realistically.
let envTex = null;
function envMap() {
  if (envTex || !renderer) return envTex;
  const room = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: 0x1a1530, side: THREE.BackSide }));
  room.add(box);
  const panel = (w, h, x, y, z, ry, rx, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    room.add(m);
  };
  panel(6, 2, 0, 4.8, 0, 0, Math.PI / 2, 0xffffff, 3); // big soft light above
  panel(2.5, 3, -4.8, 1, 0, Math.PI / 2, 0, 0xfff1d6, 2.2); // warm key on the left
  panel(2, 2.5, 4.8, 0.5, 1, -Math.PI / 2, 0, 0xb9a8ff, 1.6); // cool purple fill on the right
  panel(3, 1, 0, 1, -4.8, 0, 0, 0xffc83d, 1.2); // a gold strip behind
  const pm = new THREE.PMREMGenerator(renderer);
  envTex = pm.fromScene(room, 0.04).texture;
  pm.dispose();
  room.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return envTex;
}

// A soft round light texture, shared by every scene, for glowing halos around bright things
// (bulbs, gems, the ball, flames). Additive sprites or points with it look like light blooming.
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
// A glowing halo sprite: api.glow(color, size). Add it to the scene or to an object.
function glow(color = 0xffffff, size = 1, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const sp = new THREE.Sprite(m);
  sp.scale.setScalar(size);
  return sp;
}

function makeApi(game) {
  return {
    envMap,
    glowTexture,
    glow,
    game,
    get quality() { return quality(); },
    color, time, times, tween, wait, slowmo,
    skipping: () => skipFlag,
    sound: (name, opts) => LC.sound.play(name, opts),
    textTexture,
    config: LC.config,
    // The canvas is shared by every game: listen on it, but only react while showing() is true.
    canvas: () => renderer && renderer.domElement,
    showing: () => current === game,
  };
}

// ------------------------------------------------------------ loading
async function loadThree() {
  if (THREE) return THREE;
  if (!loading) {
    loading = import('../../lib/three/three.module.js').then(m => { THREE = m; return m; });
  }
  return loading;
}
function makeRenderer() {
  if (renderer) return renderer;
  const q = quality();
  renderer = new THREE.WebGLRenderer({ antialias: q === 'high', alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = q === 'high';
  renderer.shadowMap.type = THREE.PCFShadowMap; // soft edges come from each light's shadow.radius
  applyPixelRatio();
  renderer.domElement.className = 'three-canvas';
  renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    console.warn('Lucky Chips: 3D graphics stopped (WebGL context lost). Switching to 2D.');
    fallBack();
  });
  return renderer;
}
function applyPixelRatio() {
  if (!renderer) return;
  renderer.setPixelRatio(quality() === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
}

// The game's .game-stage gets a .three-host div for the canvas.
function hostFor(stage) {
  // A game can place its host in the HTML (Roulette, Mines, Crash); otherwise it goes first in the stage.
  let host = stage.querySelector('.three-host');
  if (!host) {
    host = document.createElement('div');
    host.className = 'three-host';
    stage.prepend(host);
  }
  return host;
}

// Open the 3D scene for a game. Resolves to the scene object, or null when the game should use 2D.
async function mount(game, stage) {
  if (!GAMES.includes(game) || !stage || quality() === 'low') { unmountView(game, stage); return null; }
  try {
    await loadThree();
    makeRenderer();
    let entry = scenes.get(game);
    if (!entry) {
      const mod = await import(`./${game}3d.js`);
      const api = makeApi(game);
      const s = mod.create(THREE, api);
      if (!s || !s.scene || !s.camera) throw new Error(`${game}3d.js create() must return { scene, camera, ... }`);
      entry = { api, s, host: hostFor(stage), stage };
      scenes.set(game, entry);
      new ResizeObserver(() => { if (current === game) resize(entry); }).observe(entry.host);
    }
    if (quality() === 'low') { unmountView(game, stage); return null; } // the setting changed while loading
    if (!stage.closest('.screen.active')) return null; // the player left the game while it was loading
    entry.host.appendChild(renderer.domElement);
    stage.classList.add('use-3d');
    // A camera left mid-move (e.g. the player left during a cinematic) goes back to its normal spot.
    if (typeof entry.s.home === 'function') { try { entry.s.home(); } catch (e) { console.warn(e); } }
    current = game;
    resize(entry);
    ensureLoop();
    return entry.s;
  } catch (e) {
    console.warn(`Lucky Chips: the 3D ${game} scene could not start, using 2D.`, e);
    if (!renderer) failed = true;
    unmountView(game, stage);
    return null;
  }
}
function unmountView(game, stage) {
  if (stage) stage.classList.remove('use-3d');
  if (current === game) current = null;
}
function unmount(game) {
  const e = scenes.get(game);
  if (e) e.stage.classList.remove('use-3d');
  if (current === game) current = null;
}
function resize(entry) {
  const w = Math.max(1, entry.host.clientWidth);
  const h = Math.max(1, entry.host.clientHeight);
  renderer.setSize(w, h, false);
  bloomSize(w, h);
  renderer.domElement.style.width = w + 'px';
  renderer.domElement.style.height = h + 'px';
  if (entry.s.camera.isPerspectiveCamera) { entry.s.camera.aspect = w / h; entry.s.camera.updateProjectionMatrix(); }
  if (entry.s.resize) entry.s.resize(w, h);
}
// WebGL died: every game goes back to its 2D picture for this visit.
function fallBack() {
  failed = true;
  for (const [g, e] of scenes) { e.stage.classList.remove('use-3d'); try { e.s.dispose && e.s.dispose(); } catch { /* ignore */ } scenes.delete(g); }
  current = null;
  LC.emit && LC.emit('graphics');
}

// ------------------------------------------------------------ theme lighting (STEP 10)
// Every scene's lights are tinted by the theme (--scene-tint); Brandon cycles them through the rainbow.
let tint = null;
let rainbowLights = false;
function readTint() {
  if (!THREE) return;
  tint = new THREE.Color(color('--scene-tint'));
  rainbowLights = document.documentElement.dataset.theme === 'brandon';
}
const hsl = { h: 0, s: 1, l: 0.5 };
function tintLights(scene, now) {
  if (!tint) readTint();
  if (!scene.userData.lights) {
    scene.userData.lights = [];
    scene.traverse(o => { if (o.isLight && o.color) scene.userData.lights.push({ light: o, base: o.color.clone(), ground: o.groundColor ? o.groundColor.clone() : null }); });
  }
  let t = tint;
  if (rainbowLights) {
    t = new THREE.Color().setHSL((now / 6000) % 1, 0.9, 0.6).lerp(new THREE.Color(0xffffff), 0.35); // one trip every 6 s
  }
  for (const L of scene.userData.lights) L.light.color.copy(L.base).multiply(t);
  void hsl;
}
LC.on && LC.on('theme', () => readTint());

// ------------------------------------------------------------ bloom (High graphics only)
// Bright things (bulbs, gold, gems, flames, the winning pocket) get a soft glow, like real casino lights.
// The scene is drawn into an off-screen picture, its brightest parts are blurred at half size,
// and the glow is added back on top. If anything about it fails, the game simply draws without it.
let bloom = null;
let bloomBroken = false;
const BLOOM = { threshold: 0.9, strength: 0.8, radius: 1.6 };
function quadMaterial(fragment, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: fragment,
    depthTest: false, depthWrite: false,
  });
}
function makeBloom() {
  const opts = { type: THREE.HalfFloatType };
  const b = {
    scene: new THREE.WebGLRenderTarget(1, 1, { ...opts, samples: 4 }),
    a: new THREE.WebGLRenderTarget(1, 1, opts),
    b: new THREE.WebGLRenderTarget(1, 1, opts),
    cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    quadScene: new THREE.Scene(),
  };
  b.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  b.quad.frustumCulled = false;
  b.quadScene.add(b.quad);
  b.bright = quadMaterial(`uniform sampler2D tSrc; uniform float uThreshold; varying vec2 vUv;
    void main() { vec4 c = texture2D(tSrc, vUv); float l = max(c.r, max(c.g, c.b));
      float k = smoothstep(uThreshold, uThreshold + 0.35, l); gl_FragColor = vec4(c.rgb * k, 1.0); }`,
    { tSrc: { value: null }, uThreshold: { value: BLOOM.threshold } });
  b.blur = quadMaterial(`uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
    void main() { vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270;
      c += texture2D(tSrc, vUv + uDir * 1.3846154).rgb * 0.3162162; c += texture2D(tSrc, vUv - uDir * 1.3846154).rgb * 0.3162162;
      c += texture2D(tSrc, vUv + uDir * 3.2307692).rgb * 0.0702703; c += texture2D(tSrc, vUv - uDir * 3.2307692).rgb * 0.0702703;
      gl_FragColor = vec4(c, 1.0); }`,
    { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  b.mix = quadMaterial(`uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uStrength; varying vec2 vUv;
    void main() { vec4 sc = texture2D(tScene, vUv); vec3 bl = texture2D(tBloom, vUv).rgb * uStrength;
      vec3 col = sc.rgb + bl;
      float a = clamp(sc.a + max(bl.r, max(bl.g, bl.b)), 0.0, 1.0);
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    { tScene: { value: null }, tBloom: { value: null }, uStrength: { value: BLOOM.strength } });
  b.mix.toneMapped = true;
  b.mix.transparent = true;
  b.mix.premultipliedAlpha = true;
  return b;
}
function bloomSize(w, h) {
  if (!bloom) return;
  const pr = renderer.getPixelRatio();
  bloom.scene.setSize(Math.max(1, Math.round(w * pr)), Math.max(1, Math.round(h * pr)));
  const hw = Math.max(1, Math.round(w * pr / 2)), hh = Math.max(1, Math.round(h * pr / 2));
  bloom.a.setSize(hw, hh);
  bloom.b.setSize(hw, hh);
  bloom.w = hw; bloom.h = hh;
}
function pass(material, target) {
  bloom.quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(bloom.quadScene, bloom.cam);
}
function renderWithBloom(scene, camera) {
  if (!bloom) { bloom = makeBloom(); const sz = new THREE.Vector2(); renderer.getSize(sz); bloomSize(sz.x, sz.y); }
  const clear = new THREE.Color(); renderer.getClearColor(clear);
  const alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(bloom.scene);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  bloom.bright.uniforms.tSrc.value = bloom.scene.texture;
  pass(bloom.bright, bloom.a);
  for (let i = 0; i < 2; i++) {
    bloom.blur.uniforms.tSrc.value = bloom.a.texture;
    bloom.blur.uniforms.uDir.value.set(BLOOM.radius / bloom.w, 0);
    pass(bloom.blur, bloom.b);
    bloom.blur.uniforms.tSrc.value = bloom.b.texture;
    bloom.blur.uniforms.uDir.value.set(0, BLOOM.radius / bloom.h);
    pass(bloom.blur, bloom.a);
  }
  bloom.mix.uniforms.tScene.value = bloom.scene.texture;
  bloom.mix.uniforms.tBloom.value = bloom.a.texture;
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  renderer.clear();
  pass(bloom.mix, null);
}
function freeBloom() {
  if (!bloom) return;
  [bloom.scene, bloom.a, bloom.b].forEach(t => t.dispose());
  [bloom.bright, bloom.blur, bloom.mix].forEach(m => m.dispose());
  bloom.quad.geometry.dispose();
  bloom = null;
}

// ------------------------------------------------------------ frame loop
function ensureLoop() {
  if (rafId) return;
  lastT = performance.now();
  rafId = requestAnimationFrame(frame);
}
function frame(now) {
  rafId = 0;
  const realDt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  const dt = realDt * timeScale;
  stepTweens(dt, realDt);
  const e = current && scenes.get(current);
  if (e && !document.hidden) {
    try {
      if (e.s.update) e.s.update(dt, realDt);
      tintLights(e.s.scene, now);
      if (quality() === 'high' && !bloomBroken) {
        try { renderWithBloom(e.s.scene, e.s.camera); }
        catch (err) { bloomBroken = true; renderer.setRenderTarget(null); console.warn('Lucky Chips: glow effect off.', err); renderer.render(e.s.scene, e.s.camera); }
      } else renderer.render(e.s.scene, e.s.camera);
    } catch (err) {
      console.warn('Lucky Chips: a 3D frame failed.', err);
    }
  }
  if (e || tweens.size) rafId = requestAnimationFrame(frame);
}

// ------------------------------------------------------------ game hooks
// Games call a scene function through here. It never lets a game get stuck:
// if the scene is missing a function, throws, or takes far too long, the round carries on.
// call(game, fn, arg) passes one argument; apply(game, fn, [a, b]) passes several.
const call = (game, fn, arg, maxMs) => apply(game, fn, arg === undefined ? [] : [arg], maxMs);
async function apply(game, fn, args = [], maxMs = 15000) {
  const e = scenes.get(game);
  if (!e || current !== game || typeof e.s[fn] !== 'function') return undefined;
  try {
    let timer;
    const guard = new Promise(res => { timer = setTimeout(() => { console.warn(`Lucky Chips: ${game}3d.${fn} took too long; carrying on.`); res(undefined); }, maxMs); });
    const out = await Promise.race([Promise.resolve(e.s[fn](...args)), guard]);
    clearTimeout(timer);
    return out;
  } catch (err) {
    console.warn(`Lucky Chips: ${game}3d.${fn} failed; carrying on.`, err);
    return undefined;
  }
}

LC.three3d = {
  quality,
  autoQuality,
  mount,
  unmount,
  call,
  apply,
  // Is this game's 3D scene showing right now?
  active: game => current === game && scenes.has(game),
  scene: game => (scenes.get(game) || {}).s || null,
  // Used by cine.js.
  setSkip(on) { skipFlag = !!on; if (on) timeScale = 1; },
  slowmo,
  get timeScale() { return timeScale; },
  // Testing helper: LC.three3d.glow(false) draws without the glow effect.
  glow(on) { bloomBroken = !on; return on; },
  // Quality changed in Settings: renderer options depend on it, so start fresh.
  reset() {
    for (const [, e] of scenes) { e.stage.classList.remove('use-3d'); try { e.s.dispose && e.s.dispose(); } catch { /* ignore */ } }
    scenes.clear();
    current = null;
    if (envTex) { envTex.dispose(); envTex = null; }
    freeBloom();
    if (glowTex) { glowTex.dispose(); glowTex = null; }
    if (renderer) { renderer.dispose(); renderer.domElement.remove(); renderer = null; }
    failed = false;
  },
};
