// Lucky Chips cinematic rounds (STEP 7).
// - Every ALL IN is cinematic. Other rounds are cinematic about 1 in 8 times (CONFIG.CINEMATIC.CHANCE),
//   decided by its own random roll BEFORE the result, so a cinematic never gives away a win or a loss.
// - "Cinematic moments" Off in Settings: only ALL IN is cinematic.
// - Cinematics need the 3D scene (Medium or High graphics). On Low the round plays normally.
// - Look: black bars slide in, cinematic_start plays, the page around the game blurs, the scene's lighting
//   turns dramatic. The scene plays the slow motion part itself (api.slowmo). Tap to skip after 1 second.
//   In Crash, tapping only skips the camera move: the Cash Out button is outside the game area, so it always works.
import { chance } from '../logic/rng.js';

const LC = window.LC;
let active = null; // { game, stage, onTap, skipTimer }
let forceNext = false; // testing helper on this computer: LC.debug.cinematic()

// Decide whether the next round of this game is cinematic. Call it before the result is decided.
function roll(game, { allIn = false } = {}) {
  if (!LC.three3d.active(game)) return false;
  if (allIn) return true;
  if (forceNext) { forceNext = false; return true; }
  if (LC.state.settings.cinematic === false) return false;
  return chance(LC.config.CINEMATIC.CHANCE);
}

function bars() {
  let el = document.getElementById('cineBars');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cineBars';
    el.className = 'cine-bars';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i class="cine-bar top"></i><i class="cine-bar bottom"></i><span class="cine-skip">Tap to skip</span>';
    document.body.appendChild(el);
  }
  return el;
}

// Start a cinematic. Resolves right away; call end() when the scene's animation has finished.
function begin(game, stage, { onSkip = null } = {}) {
  if (active) end();
  LC.three3d.setSkip(false);
  const scene = LC.three3d.scene(game);
  const el = bars();
  document.body.classList.add('cine-on');
  document.body.dataset.cine = game;
  stage.classList.add('cine-stage');
  el.classList.remove('skippable');
  void el.offsetWidth;
  el.classList.add('show');
  LC.sound.play('cinematic_start');
  if (scene && scene.setDramatic) { try { scene.setDramatic(true); } catch (e) { console.warn(e); } }
  const onTap = () => {
    if (!active || !active.canSkip) return;
    if (onSkip) onSkip(); // Crash: skipping only ends the camera ride (no tweens to jump)
    else LC.three3d.setSkip(true);
    el.classList.remove('skippable');
  };
  active = { game, stage, canSkip: false, onTap };
  active.skipTimer = setTimeout(() => {
    if (!active) return;
    active.canSkip = true;
    el.classList.add('skippable');
  }, LC.config.CINEMATIC.SKIP_AFTER_SECONDS * 1000);
  // Only taps on the game area skip, never the bet panel or the Cash Out button.
  stage.addEventListener('pointerdown', onTap);
}

function end() {
  if (!active) return;
  const { game, stage, onTap, skipTimer } = active;
  active = null;
  clearTimeout(skipTimer);
  stage.removeEventListener('pointerdown', onTap);
  stage.classList.remove('cine-stage');
  document.body.classList.remove('cine-on');
  delete document.body.dataset.cine;
  const el = bars();
  el.classList.remove('show', 'skippable');
  LC.three3d.slowmo(1);
  LC.three3d.setSkip(false);
  const scene = LC.three3d.scene(game);
  if (scene && scene.setDramatic) { try { scene.setDramatic(false); } catch (e) { console.warn(e); } }
}

LC.cine = {
  roll,
  begin,
  end,
  get on() { return !!active; },
  // Wrap an animation: begin, run it, always end (even if it throws).
  async run(game, stage, fn) {
    begin(game, stage);
    try { return await fn(); } finally { end(); }
  },
};

// Console helper (this computer only): LC.debug.cinematic() makes the next round cinematic.
if (LC.debug) LC.debug.cinematic = () => { forceNext = true; return 'The next round (in 3D) will be cinematic.'; };
