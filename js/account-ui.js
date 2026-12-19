/* Lucky Chips: the first screen (Create Account / Log In) and the password warning.
   start() resolves once a player is logged in, with { uid, displayName, isNew, cloud }. */
import * as Cloud from './cloud.js';
import { usernameError, passwordError, passwordStrength, normalizeUsername, USERNAME_MAX } from './logic/account.js';

const ACK_KEY = uid => `luckyChips.passwordWarning.${uid}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let screen;
let body;

function show(html) {
  body.innerHTML = html;
  screen.classList.remove('hidden');
  document.body.classList.add('auth-mode');
  const first = body.querySelector('input, .btn');
  // Put the cursor in the first box, unless the player has already clicked into one.
  if (first && first.tagName === 'INPUT') setTimeout(() => { if (document.activeElement.tagName !== 'INPUT') first.focus(); }, 50);
}
function hide() {
  screen.classList.add('hidden');
  document.body.classList.remove('auth-mode');
}

const eye = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
const pwField = (id, label, autocomplete) => `
  <label class="auth-label" for="${id}">${label}</label>
  <div class="pw-wrap">
    <input class="auth-input" id="${id}" type="password" autocomplete="${autocomplete}" maxlength="128">
    <button type="button" class="pw-eye" data-eye="${id}" aria-label="Show password" aria-pressed="false">${eye}</button>
  </div>`;

// Show/hide password buttons.
function wireEyes() {
  body.querySelectorAll('[data-eye]').forEach(b => b.addEventListener('click', () => {
    const input = body.querySelector('#' + b.dataset.eye);
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    b.setAttribute('aria-pressed', String(!showing));
    b.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  }));
}

function busy(btn, on, label) {
  btn.disabled = on;
  if (label) btn.textContent = label;
}

// ------------------------------------------------------------------ views
function viewChoose(resolve) {
  show(`
    <p class="auth-lead">Play with fake chips, level up and climb the ranks with your friends.</p>
    <div class="auth-actions">
      <button class="btn btn-main" id="goCreate">Create Account</button>
      <button class="btn btn-secondary" id="goLogin">Log In</button>
    </div>
    <p class="auth-small">Fake chips only: no real money, nothing to buy, no prizes.</p>`);
  body.querySelector('#goCreate').addEventListener('click', () => viewCreate(resolve));
  body.querySelector('#goLogin').addEventListener('click', () => viewLogin(resolve));
}

function viewCreate(resolve) {
  show(`
    <h2 class="auth-title">Create Account</h2>
    <form class="auth-form" id="createForm" novalidate>
      <label class="auth-label" for="cuName">Username</label>
      <input class="auth-input" id="cuName" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="${USERNAME_MAX}">
      <small class="auth-hint" id="cuNameHint">3 to 12 letters and numbers. This is what friends see.</small>
      ${pwField('cuPw', 'Password', 'new-password')}
      <div class="pw-meter" aria-hidden="true"><span id="cuMeter"></span></div>
      <small class="auth-hint" id="cuPwHint">At least 8 characters.</small>
      ${pwField('cuPw2', 'Type the password again', 'new-password')}
      <p class="auth-error" id="cuError" role="alert"></p>
      <button class="btn btn-main" id="cuGo" type="submit">Create Account</button>
      <button class="btn btn-secondary btn-sm auth-back" type="button" id="cuBack">Back</button>
    </form>`);
  wireEyes();
  const $ = id => body.querySelector('#' + id);
  const name = $('cuName');
  const pw = $('cuPw');
  const pw2 = $('cuPw2');
  name.addEventListener('input', () => {
    const err = name.value ? usernameError(name.value) : null;
    $('cuNameHint').textContent = err || '3 to 12 letters and numbers. This is what friends see.';
    $('cuNameHint').classList.toggle('bad', !!err);
  });
  pw.addEventListener('input', () => {
    const s = passwordStrength(pw.value);
    const meter = $('cuMeter');
    meter.style.width = `${(s.score / 4) * 100}%`;
    meter.dataset.score = s.score;
    $('cuPwHint').textContent = pw.value ? `Strength: ${s.label}` : 'At least 8 characters.';
  });
  $('cuBack').addEventListener('click', () => viewChoose(resolve));
  $('createForm').addEventListener('submit', async e => {
    e.preventDefault();
    const go = $('cuGo');
    if (go.disabled) return;
    const err = usernameError(name.value) || passwordError(pw.value, pw2.value);
    $('cuError').textContent = err || '';
    if (err) return;
    busy(go, true, 'Creating…');
    try {
      const user = await Cloud.createAccount(name.value.trim(), pw.value);
      localStorage.setItem(ACK_KEY(user.uid), 'pending');
      viewNoRecovery(resolve, { user, displayName: name.value.trim(), isNew: true });
    } catch (ex) {
      $('cuError').textContent = Cloud.friendlyError(ex);
      busy(go, false, 'Create Account');
    }
  });
}

function viewLogin(resolve) {
  show(`
    <h2 class="auth-title">Log In</h2>
    <form class="auth-form" id="loginForm" novalidate>
      <label class="auth-label" for="liName">Username</label>
      <input class="auth-input" id="liName" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="${USERNAME_MAX}">
      ${pwField('liPw', 'Password', 'current-password')}
      <p class="auth-error" id="liError" role="alert"></p>
      <button class="btn btn-main" id="liGo" type="submit">Log In</button>
      <button class="btn btn-secondary btn-sm auth-back" type="button" id="liBack">Back</button>
    </form>`);
  wireEyes();
  const $ = id => body.querySelector('#' + id);
  $('liBack').addEventListener('click', () => viewChoose(resolve));
  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const go = $('liGo');
    if (go.disabled) return;
    const name = $('liName').value.trim();
    const pw = $('liPw').value;
    if (!name || !pw) {
      $('liError').textContent = 'Type your username and password.';
      return;
    }
    busy(go, true, 'Logging in…');
    try {
      const user = await Cloud.logIn(name, pw);
      finish(resolve, { user, displayName: user.displayName || name, isNew: false });
    } catch (ex) {
      $('liError').textContent = Cloud.friendlyError(ex);
      busy(go, false, 'Log In');
    }
  });
}

// Shown once after creating an account: there is no way to get a password back.
function viewNoRecovery(resolve, info) {
  show(`
    <h2 class="auth-title">Write your password down</h2>
    <p class="auth-warn">There is no way to recover your password. Write it down somewhere safe.</p>
    <p class="auth-small">There's no email on your account, so a forgotten password can't be reset. Your username is <b>${esc(info.displayName)}</b>.</p>
    <label class="auth-check"><input type="checkbox" id="ackBox"> I wrote my password down somewhere safe</label>
    <button class="btn btn-main" id="ackGo" disabled>Continue</button>`);
  const box = body.querySelector('#ackBox');
  const go = body.querySelector('#ackGo');
  box.addEventListener('change', () => { go.disabled = !box.checked; });
  go.addEventListener('click', () => {
    if (!box.checked) return;
    localStorage.removeItem(ACK_KEY(info.user.uid));
    finish(resolve, info);
  });
}

async function finish(resolve, { user, displayName, isNew }) {
  show('<p class="auth-lead">Loading your chips…</p>');
  let cloud;
  try {
    cloud = await Cloud.loadSave(user.uid);
  } catch (e) {
    console.warn('Could not reach the online save, using this device’s copy.', e);
    cloud = undefined; // unknown (offline)
  }
  hide();
  resolve({ uid: user.uid, displayName, username: normalizeUsername(displayName), isNew, cloud });
}

// ------------------------------------------------------------------ start
export async function start() {
  screen = document.getElementById('authScreen');
  body = document.getElementById('authBody');
  // Without a Firebase project (only while developing) the game runs with a local save.
  if (!Cloud.isConfigured()) {
    hide();
    return { uid: 'local', displayName: 'Player', username: 'player', isNew: false, cloud: undefined };
  }
  show('<p class="auth-lead">Loading…</p>');
  let user = null;
  try { user = await Cloud.currentUser(); } catch (e) { console.warn(e); }
  return new Promise(resolve => {
    if (!user) viewChoose(resolve);
    else {
      const displayName = user.displayName || Cloud.usernameFromEmail(user.email);
      const info = { user, displayName, isNew: false };
      if (localStorage.getItem(ACK_KEY(user.uid))) viewNoRecovery(resolve, info);
      else finish(resolve, info);
    }
  });
}

export { Cloud };
