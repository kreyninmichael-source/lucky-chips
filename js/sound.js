/* Lucky Chips: sound manager.
   - Every sound effect is generated in code with ZzFX (js/sounds.js). If a file with the same name
     exists in assets/sounds/ (for example assets/sounds/rankup_radiant.mp3) it is played instead.
   - Music files go in assets/music/ (lobby_classic.mp3, game_classic.mp3, ...). With no files, no music.
   - Browsers block sound until the player taps something, so audio starts on the first tap. */
import { defineSounds, defineLoops, SOUND_LIST, FILE_ONLY } from './sounds.js';

const settings = { music: 0.4, sfx: 0.7, muted: false };
let ctx = null;
let master = null;
let sfxBus = null;
let ZZ = null; // the ZzFX module, loaded after the first tap
let sounds = {};
let loops = {};
let ducked = false;
let cut = false; // ALL IN: the music cuts out completely
let unlocking = null;
const sampleCache = new Map();
const files = new Map(); // name -> 'missing' | 'present' | AudioBuffer
let probed = false;

// ------------------------------------------------------------------ start-up
export function unlock() {
  if (ctx || unlocking) return unlocking;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  unlocking = (async () => {
    ctx = new AC();
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    // A small "room": a short, soft echo mixed in quietly makes the effects sound fuller and less dry.
    try {
      const len = Math.floor(ctx.sampleRate * 0.7);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      const verb = ctx.createConvolver();
      verb.buffer = ir;
      const wet = ctx.createGain();
      wet.gain.value = 0.16;
      sfxBus.connect(verb);
      verb.connect(wet);
      wet.connect(master);
    } catch (e) { /* no echo on very old browsers */ }
    applyVolumes();
    const mod = await import('../lib/zzfx/ZzFX.js');
    ZZ = mod.ZZFX;
    // ZzFX makes its own AudioContext when it loads; use ours instead.
    try { if (ZZ.audioContext && ZZ.audioContext !== ctx) ZZ.audioContext.close(); } catch (e) { /* ignore */ }
    ZZ.audioContext = ctx;
    ZZ.sampleRate = ctx.sampleRate;
    const api = makeApi();
    sounds = defineSounds(api);
    loops = defineLoops(api);
    probeFiles();
    Music.resume();
  })().catch(e => { console.warn('Sound could not start', e); });
  return unlocking;
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, e => {
  if (ev === 'keydown' && (e.key === 'Escape' || e.key === 'Tab')) return; // not counted as a tap by browsers
  unlock();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}, { passive: true }));

// ------------------------------------------------------------------ playing
function makeApi() {
  // Build (and remember) the samples for a ZzFX sound, then play them.
  // Sounds with a slightly random pitch would otherwise be built from scratch on every play, which can
  // stutter. Rounding the pitch to small musical steps (and other numbers to 3 decimals) means a handful
  // of versions get built once and then reused.
  const quantF = f => (f > 0 ? Math.pow(2, Math.round(Math.log2(f) * 48) / 48) : f);
  function samples(raw) {
    const params = raw.map((v, i) => (typeof v === 'number' ? (i === 2 ? quantF(v) : Math.round(v * 1000) / 1000) : v));
    const key = params.join(',');
    let buf = sampleCache.get(key);
    if (buf) {
      sampleCache.delete(key); // keep the most used ones (oldest is dropped first)
    } else {
      const data = ZZ.buildSamples(...params);
      buf = ctx.createBuffer(1, Math.max(1, data.length), ctx.sampleRate);
      buf.getChannelData(0).set(data);
      if (sampleCache.size > 600) sampleCache.delete(sampleCache.keys().next().value);
    }
    sampleCache.set(key, buf);
    return buf;
  }
  // No more than MAX_VOICES sounds at once; past that, the quietest new ones are skipped instead of distorting.
  const MAX_VOICES = 28;
  let voices = 0;
  function play(buffer, { delay = 0, gain = 1, rate = 1, loop = false } = {}) {
    if (!loop && voices >= MAX_VOICES && gain < 1.2) return { src: { stop() {}, playbackRate: { setTargetAtTime() {} } }, gain: { gain: { setTargetAtTime() {} } } };
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.loop = loop;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(sfxBus);
    src.start(ctx.currentTime + Math.max(0, delay));
    if (!loop) { voices++; src.onended = () => { voices--; g.disconnect(); }; }
    return { src, gain: g };
  }
  return {
    // z([zzfx params], delaySeconds, gain, rate)
    z(params, delay = 0, gain = 1, rate = 1) {
      const p = params.slice();
      if (p[1] === undefined) p[1] = 0; // no random pitch unless asked for
      return play(samples(p), { delay, gain, rate });
    },
    zloop(params, gain = 1, rate = 1) {
      const p = params.slice();
      if (p[1] === undefined) p[1] = 0;
      return play(samples(p), { gain, rate, loop: true });
    },
    get now() { return ctx.currentTime; },
    get ctx() { return ctx; },
    get out() { return sfxBus; }, // for sounds built from oscillators (the engine, the slow-motion hum)
    rand: (a, b) => a + Math.random() * (b - a),
  };
}

// Play a sound effect by name. opts are passed to the sound (for example { value: 100 } for chip_place).
export function play(name, opts = {}) {
  if (!ctx || settings.muted || settings.sfx <= 0) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const f = files.get(name);
  if (f instanceof AudioBuffer) return playFile(f, opts);
  if (f === 'present') { loadFile(name).then(b => b && playFile(b, opts)); return; }
  const fn = sounds[name];
  if (!fn) return;
  const t = performance.now();
  if (t - (lastPlayed[name] || 0) < 25 && !opts.force) return;
  lastPlayed[name] = t;
  try { fn(opts); } catch (e) { console.warn('Sound failed:', name, e); }
  // The crowd cheer can't be made in code: it plays only if assets/sounds/crowd_cheer.mp3 exists.
  if (CHEER_AFTER[name] !== undefined) playFileIfPresent('crowd_cheer', { delay: CHEER_AFTER[name] });
}
const CHEER_AFTER = { win_mega: 0.6, allin_win: 0.5 };
const lastPlayed = {};

function playFile(buffer, { delay = 0, gain = 1 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g);
  g.connect(sfxBus);
  src.start(ctx.currentTime + delay);
}

// A sound that keeps going until stopped (spin ticks, engine, heartbeat...). Returns { stop(), set(value) }.
export function loop(name, opts = {}) {
  const dummy = { stop() {}, set() {} };
  if (!ctx || settings.muted || settings.sfx <= 0) return dummy;
  const fn = loops[name];
  if (!fn) return dummy;
  try { return fn(opts) || dummy; } catch (e) { console.warn('Loop failed:', name, e); return dummy; }
}

// ------------------------------------------------------------------ files that replace generated sounds
// The service worker answers "204 No Content" for missing sound files, so checking for them is silent.
async function probeFiles() {
  if (probed) return;
  if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return; // try again next visit
  probed = true;
  const names = [...SOUND_LIST.map(s => s.name), ...FILE_ONLY];
  for (const name of names) {
    try {
      const res = await fetch(`assets/sounds/${name}.mp3`, { method: 'HEAD', cache: 'no-store' });
      files.set(name, res.status === 200 ? 'present' : 'missing');
    } catch (e) {
      files.set(name, 'missing');
    }
  }
  Music.probe();
}
async function loadFile(name) {
  try {
    const res = await fetch(`assets/sounds/${name}.mp3`);
    if (res.status !== 200) { files.set(name, 'missing'); return null; }
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    files.set(name, buf);
    return buf;
  } catch (e) {
    files.set(name, 'missing');
    return null;
  }
}
export const hasFile = name => files.get(name) === 'present' || files.get(name) instanceof AudioBuffer;
// For sounds that only exist as files (the crowd cheer).
export function playFileIfPresent(name, opts) {
  if (!ctx || settings.muted || settings.sfx <= 0 || !hasFile(name)) return;
  play(name, opts);
}

// ------------------------------------------------------------------ volume
export function setSettings(s) {
  if (typeof s.music === 'number') settings.music = Math.max(0, Math.min(1, s.music));
  if (typeof s.sfx === 'number') settings.sfx = Math.max(0, Math.min(1, s.sfx));
  if (typeof s.muted === 'boolean') settings.muted = s.muted;
  applyVolumes();
}
export const getSettings = () => ({ ...settings });
function applyVolumes() {
  if (sfxBus) sfxBus.gain.value = settings.muted ? 0 : settings.sfx * 0.85;
  Music.applyVolume();
}
// During big wins and cinematic moments the music drops to 20%.
export function duck(on) {
  ducked = !!on;
  Music.applyVolume();
}
// ALL IN: the music cuts out, and fades back in afterwards.
export function cutMusic(on) {
  cut = !!on;
  Music.fadeTo(Music.level(), on ? 200 : 1000);
}

// ------------------------------------------------------------------ music
const MUSIC_FADE_MS = 1000;
const Music = {
  els: [new Audio(), new Audio()],
  current: 0,
  track: null, // the track that should be playing
  playing: null, // the file actually playing
  available: new Map(), // file -> true / false
  probedOnce: false,
  fadeRaf: null,
  level() {
    if (settings.muted || cut) return 0;
    return ducked ? Math.min(settings.music, 0.2) : settings.music;
  },
  fadeTo(target, ms) {
    const el = this.els[this.current];
    if (!el || !this.playing || this.fadeRaf) { this.applyVolume(); return; }
    const from = el.volume;
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / ms);
      el.volume = from + (target - from) * t;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  applyVolume() {
    const el = this.els[this.current];
    if (el && !this.fadeRaf) el.volume = this.playing ? this.level() : 0;
  },
  async probe() {
    if (this.probedOnce) return;
    this.probedOnce = true;
    for (const f of ['lobby_classic', 'game_classic', 'lobby_winter', 'lobby_spring', 'lobby_summer', 'lobby_fall', 'lobby_brandon']) {
      try {
        const res = await fetch(`assets/music/${f}.mp3`, { method: 'HEAD', cache: 'no-store' });
        this.available.set(f, res.status === 200);
      } catch (e) {
        this.available.set(f, false);
      }
    }
    this.resume();
  },
  // track: 'lobby' or 'game'. theme: 'classic', 'winter', ...
  want(track, theme = 'classic') {
    let file = track === 'game' ? 'game_classic' : `lobby_${theme}`;
    if (track === 'lobby' && !this.available.get(file)) file = 'lobby_classic';
    this.track = file;
    this.resume();
  },
  resume() {
    if (!ctx || !this.track) return;
    const file = this.available.get(this.track) ? this.track : null;
    if (file === this.playing) return;
    this.crossfade(file);
  },
  crossfade(file) {
    const from = this.els[this.current];
    const toIndex = 1 - this.current;
    const to = this.els[toIndex];
    this.playing = file;
    if (file) {
      to.src = `assets/music/${file}.mp3`;
      to.loop = true;
      to.volume = 0;
      to.play().catch(() => {});
    }
    const start = performance.now();
    const fromVol = from.volume;
    cancelAnimationFrame(this.fadeRaf);
    const step = now => {
      const t = Math.min(1, (now - start) / MUSIC_FADE_MS);
      from.volume = fromVol * (1 - t);
      if (file) to.volume = this.level() * t;
      if (t < 1) this.fadeRaf = requestAnimationFrame(step);
      else {
        this.fadeRaf = null;
        from.pause();
        this.current = toIndex;
        this.applyVolume();
      }
    };
    this.fadeRaf = requestAnimationFrame(step);
  },
};
export const music = (track, theme) => Music.want(track, theme);

export { SOUND_LIST, FILE_ONLY };
