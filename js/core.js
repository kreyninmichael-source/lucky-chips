/* Lucky Chips: the glue between the game rules and the screen: saving, rounds, top bar,
   navigation, the popup queue, celebrations and notices.
   All game rules (wallet, bets, XP, levels, achievements) live in js/logic/ and config.js. */
import { CONFIG } from '../config.js';
import { rng } from './logic/rng.js';
import { big, fmtFull, fmtShort, fmtShortPlain, toJSON, fromJSON, maxBig } from './logic/chips.js';
import * as Player from './logic/player.js';
import * as Ach from './logic/achievements.js';
import * as Sound from './sound.js';
import { icon } from './icons.js';

const LC = (window.LC = window.LC || {});

// ---------------------------------------------------------------- config
// Each account has its own save on this device: luckyChips.v3.<account id>.
let saveKey = 'luckyChips.v3.local';
let account = { uid: 'local', displayName: 'Player', username: 'player' };
let cloudQueue = null; // set by main.js: uploads the save to Firestore (at most every 30 seconds)
// Old free-chip features. STEP 4 removes them.
const OLD = { refillAmount: 500n, refillCooldown: 10 * 60 * 1000, dailyBase: 100n, dailyDays: 7 };
LC.config = CONFIG;
LC.GAMES = { slots: 'Slots', blackjack: 'Blackjack', roulette: 'Roulette', plinko: 'Plinko', mines: 'Mines', crash: 'Crash' };
const GAME_SCREENS = Object.keys(LC.GAMES);
// Testing helpers only work on this computer (localhost), never on the live site.
const IS_LOCAL = ['localhost', '127.0.0.1', ''].includes(location.hostname);

// --------------------------------------------------------------- helpers
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const num = n => Math.floor(Number(n) || 0).toLocaleString('en-US'); // plain counts and XP
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');
function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

Object.assign(LC, {
  $, $$, num, esc, sleep, fmtTime, big, icon,
  money: fmtShort, moneyFull: fmtFull, chipLabel: fmtShortPlain,
  rng,
  sound: Sound,
});

// Replace <i data-icon="name"> placeholders with the real icons.
LC.hydrateIcons = (root = document) => {
  $$('i[data-icon]', root).forEach(el => {
    el.outerHTML = icon(el.dataset.icon);
  });
};

// ---------------------------------------------------------------- events
const listeners = {};
LC.on = (ev, fn) => (listeners[ev] = listeners[ev] || []).push(fn);
LC.emit = (ev, data) => (listeners[ev] || []).forEach(fn => {
  try { fn(data); } catch (e) { console.error(e); }
});

// ----------------------------------------------------------------- state
function defaults() {
  const now = Date.now();
  return {
    v: 3,
    name: 'Player',
    wallet: big(CONFIG.START_WALLET),
    bank: 0n,
    xp: 0,
    level: 1,
    recentBets: [],
    settings: { music: 0.4, sfx: 0.7, muted: false },
    lastGame: null,
    lastRefill: 0,
    daily: { last: null, streak: 0 },
    slots: { theme: 'classic', bet: 10n },
    blackjack: { bet: 25n },
    roulette: { chip: 10 },
    plinko: { bet: 10n },
    mines: { bet: 10n, count: CONFIG.MINES.DEFAULT_MINES },
    crash: { bet: 10n },
    pending: {}, // chips on the table per game (BigInt)
    rounds: {}, // the round in progress per game, saved with its already decided result
    achievements: {},
    stats: { ...Player.newStats(), refills: 0 },
    run: { peak: big(CONFIG.START_WALLET), started: now },
    leaderboard: [],
    created: now,
  };
}
// Merge a saved game over fresh defaults so new fields are always present.
function merge(base, saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return base;
  for (const k of Object.keys(saved)) {
    const b = base[k], s = saved[k];
    const bObj = b && typeof b === 'object' && !Array.isArray(b);
    const sObj = s && typeof s === 'object' && !Array.isArray(s);
    if (bObj && sObj) base[k] = merge(b, s);
    else if (s !== undefined) base[k] = s;
  }
  return base;
}

let state = defaults();
Object.defineProperty(LC, 'state', { get: () => state });
// Chips on the table right now (bet placed, round not finished).
const inPlay = () => Object.values(state.pending || {}).reduce((a, b) => a + b, 0n);
LC.inPlay = inPlay;

// Load this account's save: the newer of this device's copy and the online copy.
// `cloud` is { updatedAt, save } from Firestore, null if there is none, or undefined if we're offline.
function load(user, cloud) {
  account = { uid: user.uid, displayName: user.displayName, username: user.username };
  saveKey = `luckyChips.v3.${user.uid}`;
  let local = null;
  try {
    const raw = localStorage.getItem(saveKey);
    if (raw) local = fromJSON(raw);
  } catch (e) {
    console.warn('Lucky Chips: could not read this device’s save.', e);
  }
  let chosen = local;
  if (cloud && cloud.save) {
    try {
      const remote = fromJSON(cloud.save);
      if (!local || (Number(cloud.updatedAt) || 0) > (Number(local.updatedAt) || 0)) chosen = remote;
    } catch (e) {
      console.warn('Lucky Chips: the online save could not be read, using this device’s copy.', e);
    }
  }
  state = chosen ? merge(defaults(), chosen) : defaults();
  state.name = account.displayName;
  if (typeof state.muted === 'boolean') { state.settings.muted = state.muted; delete state.muted; }
  if (typeof state.wallet !== 'bigint' || state.wallet < 0n) state.wallet = 0n;
  if (typeof state.bank !== 'bigint' || state.bank < 0n) state.bank = 0n;
  if (!Number.isFinite(state.level) || state.level < 1) state.level = 1;
  if (!Array.isArray(state.leaderboard)) state.leaderboard = [];
  if (!Array.isArray(state.recentBets)) state.recentBets = [];
  Sound.setSettings(state.settings);
  lastSaved = toJSON(state);
}

// Save to this device right away, and queue the online save.
// The save only gets a new "last updated" time when something actually changed, so an old
// device that is just reloaded or hidden can never overwrite newer progress from another device.
let lastSaved = null;
let savingOff = false;
function save(force = false) {
  if (savingOff) return;
  if (!force && toJSON(state) === lastSaved) return;
  state.updatedAt = Date.now();
  const text = toJSON(state);
  lastSaved = text;
  try { localStorage.setItem(saveKey, text); } catch (e) { /* storage blocked or full */ }
  if (cloudQueue) {
    const total = Player.totalChips(state);
    cloudQueue({
      username: account.username,
      displayName: account.displayName,
      updatedAt: state.updatedAt,
      save: text,
      wallet: state.wallet.toString(),
      bank: state.bank.toString(),
      totalApprox: Number(total),
    });
  }
}
LC.setCloudQueue = fn => { cloudQueue = fn; };
LC.account = () => account;
LC.stopSaving = () => { savingOff = true; cloudQueue = null; };
LC.forgetThisDevice = () => {
  LC.stopSaving();
  try { localStorage.removeItem(saveKey); } catch (e) { /* ignore */ }
};
LC.load = load;
LC.save = save;

// ------------------------------------------------------------------ popup queue
// Only one popup shows at a time. Celebrations, level ups, achievements and messages wait in line.
const queue = [];
let running = false;
function enqueue(task, front = false) {
  if (front) queue.unshift(task);
  else queue.push(task);
  if (!running) runQueue();
}
const modalClosed = () => new Promise(r => { const check = () => (LC.modalOpen() ? setTimeout(check, 150) : r()); check(); });
async function runQueue() {
  running = true;
  while (queue.length) {
    await modalClosed(); // a dialog the player opened goes first
    const task = queue.shift();
    try { await task(); } catch (e) { console.error(e); }
  }
  running = false;
}
let closeCurrentNotice = null;
LC.enqueue = enqueue;

// A notice card at the top (achievements, level ups, short messages).
LC.notice = function ({ icon: ic = 'info', title = '', text = '', kicker = '', kind = '', ms = 2600, sound = null } = {}) {
  enqueue(() => new Promise(resolve => {
    const layer = $('#noticeLayer');
    const n = document.createElement('div');
    n.className = 'notice ' + kind;
    n.innerHTML = `<span class="n-icon">${icon(ic)}</span><span class="n-body">${kicker ? `<span class="n-kicker">${esc(kicker)}</span>` : ''}<span class="n-title">${esc(title)}</span>${text ? `<span class="n-text">${esc(text)}</span>` : ''}</span>`;
    layer.appendChild(n);
    if (sound) Sound.play(sound);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      closeCurrentNotice = null;
      n.classList.add('out');
      setTimeout(() => { n.remove(); resolve(); }, 250);
    };
    closeCurrentNotice = close;
    n.addEventListener('pointerdown', close);
    setTimeout(close, ms);
  }));
};
LC.toast = ({ icon: ic, title, text, kicker, kind, ms } = {}) => LC.notice({ icon: ic || 'info', title, text, kicker, kind, ms });

// Dialogs the player opens (number pad, "Leave this round?", delete account) show right away:
// any notice or celebration on screen ends first, and the rest of the queue waits until it closes.
let modalOnClose = null;
LC.modal = function ({ title = '', html = '', buttons = [{ label: 'OK', cls: 'btn-primary' }], onClose = null } = {}) {
  {
    LC.fx.skipActive();
    if (closeCurrentNotice) closeCurrentNotice();
    const bd = $('#modal');
    const body = $('#modalBody');
    body.innerHTML = `${title ? `<h2 class="modal-title">${title}</h2>` : ''}<div class="modal-content">${html}</div><div class="modal-actions"></div>`;
    const actions = body.querySelector('.modal-actions');
    buttons.forEach(b => {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || 'btn-secondary');
      btn.textContent = b.label;
      btn.addEventListener('click', () => {
        if (b.onClick && b.onClick() === false) return;
        LC.closeModal();
      });
      actions.appendChild(btn);
    });
    modalOnClose = onClose;
    bd.classList.remove('hidden');
    const last = actions.lastElementChild;
    if (last) setTimeout(() => last.focus(), 60);
  }
};
LC.closeModal = function () {
  $('#modal').classList.add('hidden');
  const fn = modalOnClose;
  modalOnClose = null;
  if (fn) fn();
};
LC.modalOpen = () => !$('#modal').classList.contains('hidden');

// ------------------------------------------------------- XP and levels
LC.xpToNext = Player.xpToNext;

function announceLevel(result) {
  if (!result || !result.levels) return;
  const themes = (LC.slotThemes || []).filter(t => t.level > result.from && t.level <= result.to);
  LC.notice({
    icon: 'star', kicker: result.levels > 1 ? `Level up ×${result.levels}` : 'Level up', title: `Level ${result.to}!`, kind: 'level', ms: 2800,
    text: `+${fmtShort(result.bonus)} bonus chips` + (themes.length ? ` · New slot theme: ${themes.map(t => t.name).join(', ')}` : ''),
    sound: 'levelup',
  });
  LC.emit('level', result.to);
}

// ----------------------------------------------------------- achievements
const ACH_ICONS = {
  first_win: 'clover', first_jackpot: 'gem', hot_streak: 'flame', high_roller: 'banknote', whale: 'fish', natural: 'spade',
  double_trouble: 'copy', lucky_number: 'target', big_winner: 'party-popper', spin_doctor: 'dices', explorer: 'compass',
  rising_star: 'star', regular: 'stars', ten_grand: 'piggy-bank', loyal: 'calendar-check', comeback: 'refresh-cw',
};
LC.achievements = Ach.ACHIEVEMENTS.map(a => ({ ...a, icon: ACH_ICONS[a.id] || 'award', xp: Ach.xpReward(a) }));
LC.achDone = a => Ach.isDone(state, a);

function checkAchievements() {
  const unlocked = Ach.checkAll(state);
  unlocked.forEach(({ achievement: a, level }) => {
    LC.notice({ icon: ACH_ICONS[a.id] || 'award', kicker: 'Achievement unlocked', title: a.name, text: `${a.desc} · +${num(Ach.xpReward(a))} XP`, ms: 2800, sound: 'rankup_division' });
    announceLevel(level);
    LC.emit('achievement', a);
  });
}

// --------------------------------------------------- leaderboard "runs" (STEP 9 replaces this)
function updateRun() {
  const total = Player.totalChips(state) + inPlay();
  if (total > state.stats.peakChips) state.stats.peakChips = total;
  const min = big(CONFIG.MIN_BET);
  if (state.run) {
    if (total > state.run.peak) state.run.peak = total;
    if (total < min && inPlay() === 0n) {
      state.leaderboard.push({ name: state.name, peak: state.run.peak, date: Date.now() });
      state.leaderboard.sort((a, b) => (b.peak > a.peak ? 1 : b.peak < a.peak ? -1 : 0));
      state.leaderboard = state.leaderboard.slice(0, 10);
      state.run = null;
    }
  } else if (total >= min) {
    state.run = { peak: total, started: Date.now() };
  }
}
LC.getLeaderboard = function () {
  const rows = state.leaderboard.map(r => ({ ...r, current: false }));
  if (state.run) rows.push({ name: state.name, peak: state.run.peak, date: Date.now(), current: true });
  rows.sort((a, b) => (b.peak > a.peak ? 1 : b.peak < a.peak ? -1 : 0));
  return rows.slice(0, 10);
};

// ---------------------------------------------------------- chips & bets
function afterChange() {
  updateRun();
  checkAchievements();
  save();
  renderHeader();
  LC.emit('chips', state.wallet);
}
LC.afterChange = afterChange;

// ------------------------------------------------------------------ rounds
// Every round is saved BEFORE its result is shown, together with the already decided result.
// If the page is refreshed or closed, the round finishes on the next load with that same result,
// so a refresh can never undo a loss or repeat a win.
let roundSeq = 0;
const recoveries = {};
LC.registerRecovery = (game, fn) => { recoveries[game] = fn; };
LC.roundActive = game => !!(state.rounds && state.rounds[game]);
LC.roundData = game => (state.rounds[game] ? state.rounds[game].data : null);

// Start a round: take the bet and save the round in one step. Returns the round id, or null.
LC.startRound = function (game, amount, data) {
  if (LC.roundActive(game)) return null; // one round at a time per game (stops double taps)
  const err = Player.placeBet(state, game, big(amount));
  if (err) return null;
  const id = `${Date.now()}-${++roundSeq}`;
  state.rounds[game] = { id, data };
  afterChange();
  return id;
};

// Save new round details, optionally taking an extra bet (blackjack double/split). Returns true if it worked.
LC.updateRound = function (game, data, extraBet = 0n) {
  if (!LC.roundActive(game)) return false;
  if (extraBet > 0n && Player.placeBet(state, game, big(extraBet))) return false;
  state.rounds[game].data = data;
  if (extraBet > 0n) afterChange();
  else save();
  return true;
};

// Finish the round and pay out. Returns the profit, or null if this round was already finished.
// opts: { stage: element for the small-win glow, lostEls: bet chips to fade on a loss, jackpot, allIn, quiet }
LC.finishRound = function (game, payout, opts = {}, id = null) {
  const r = state.rounds[game];
  if (!r || (id && r.id !== id)) return null;
  delete state.rounds[game];
  return settle(game, state.pending[game] || 0n, payout, opts);
};

// Finish rounds left over from a closed or refreshed page.
function recoverRounds() {
  for (const game of Object.keys(state.rounds || {})) {
    const fn = recoveries[game];
    let res = null;
    try { res = fn ? fn(state.rounds[game].data) : null; } catch (e) { console.error(e); }
    if (!res) continue;
    const net = LC.finishRound(game, res.payout, { quiet: true });
    const name = LC.GAMES[game] || game;
    LC.notice({
      icon: 'clock', title: `Your unfinished ${name} round finished`, ms: 4000,
      text: `${res.text ? res.text + ' · ' : ''}${net > 0n ? 'Won +' + fmtShort(net) : net < 0n ? 'Lost ' + fmtShort(-net) : 'Bet returned'}`,
    });
  }
  // Chips on the table without a saved round (only possible from an older version): give them back.
  for (const game of Object.keys(state.pending || {})) {
    if (state.rounds[game]) continue;
    const amt = state.pending[game] || 0n;
    delete state.pending[game];
    if (amt > 0n) state.wallet += amt;
  }
}

// Finish a round: payout is the total returned to the player (bet included).
function settle(game, bet, payout, opts = {}) {
  bet = big(bet);
  payout = maxBig(0n, big(payout));
  const before = state.wallet;
  const result = Player.settleRound(state, game, bet, payout);
  const ratio = Player.returnRatio(bet, payout);
  if (result.net > 0n && ratio >= CONFIG.BIG_WIN_AT) state.stats.bigWins++;
  // Celebrate first; the wallet rolls up while it plays. Level ups and achievements wait in the queue.
  if (!opts.quiet) {
    if (result.net > 0n) {
      enqueue(() => LC.fx.celebrate({ net: result.net, ratio, stage: opts.stage, jackpot: opts.jackpot, allIn: opts.allIn }));
    } else if (result.net === 0n && payout > 0n) {
      enqueue(() => LC.fx.push());
    } else {
      LC.fx.lossFade(opts.lostEls || []);
    }
  }
  walletRoll(before, state.wallet, result.net > 0n);
  announceLevel(result.level);
  afterChange();
  return result.net;
}

// ------------------------------------------------------------------ top bar
// The wallet rolls up or down instead of jumping: 0.6 s for small changes, up to 2.5 s for huge wins.
let shownWallet = null;
let rollRaf = null;
let rollTarget = null;
function rollDuration(from, to) {
  const diff = to > from ? to - from : from - to;
  const base = from > 0n ? from : 1n;
  const ratio = Number((diff * 1000n) / base) / 1000;
  const t = Math.min(1, Math.log10(1 + ratio) / Math.log10(26));
  return 600 + t * 1900;
}
function walletRoll(from, to, win) {
  if (win && to > from) Sound.play('coin_count', { duration: rollDuration(from, to) / 1000 });
}
function animateWallet(target) {
  const el = $('#tbAmount');
  if (shownWallet === null) {
    shownWallet = target;
    el.textContent = fmtShort(target);
    return;
  }
  if (target === rollTarget || target === shownWallet) return;
  rollTarget = target;
  const from = shownWallet;
  el.classList.remove('up', 'down');
  void el.offsetWidth;
  el.classList.add(target > from ? 'up' : 'down');
  const dur = rollDuration(from, target);
  const start = performance.now();
  const diff = target - from;
  cancelAnimationFrame(rollRaf);
  const step = now => {
    const t = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - t, 3);
    shownWallet = t >= 1 ? target : from + (diff * BigInt(Math.round(e * 1000))) / 1000n;
    el.textContent = fmtShort(shownWallet);
    if (t < 1) rollRaf = requestAnimationFrame(step);
    else rollTarget = null;
  };
  rollRaf = requestAnimationFrame(step);
}

function renderHeader() {
  animateWallet(state.wallet);
  $('#tbWallet').title = `Wallet ${fmtFull(state.wallet)} · Bank ${fmtFull(state.bank)}`;
  $('#tbBank').textContent = `Bank ${fmtShort(state.bank)}`;
  $('#tbName').textContent = account.displayName;
  const max = Player.isMaxLevel(state);
  const need = Player.xpToNext(state.level);
  const frac = max ? 1 : Math.min(1, state.xp / need);
  $('#tbRing').style.strokeDashoffset = String(119.38 * (1 - frac));
  $('#tbLevelNum').textContent = max ? 'MAX' : state.level;
  $('#tbLevel').classList.toggle('max', max);
  $('#tbLevel').title = max ? 'Max level' : `Level ${state.level}: ${num(state.xp)} / ${num(need)} XP`;
  updateRefillUI();
}
LC.renderHeader = renderHeader;

// ------------------------------------------------------------------ the full-number bubble
// Tapping any short amount shows the full number.
let bubbleTimer = null;
function showBubble(el) {
  const full = el.dataset.full;
  if (!full) return;
  const b = $('#bubble');
  const r = el.getBoundingClientRect();
  b.textContent = full;
  b.style.left = r.left + r.width / 2 + 'px';
  b.style.top = r.top + 'px';
  b.classList.remove('hidden');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => b.classList.add('hidden'), 2200);
}

// ------------------------------------------------------------- daily bonus (removed in STEP 4)
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function yesterdayKey() {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return dayKey(y);
}
const dailyAmount = day => BigInt(day) * OLD.dailyBase;
function dailyInfo() {
  const now = new Date();
  const today = dayKey(now);
  const { last, streak } = state.daily;
  if (last === today) {
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const nextDay = (streak % OLD.dailyDays) + 1;
    return { available: false, streak, nextIn: tomorrow - now, nextDay, nextAmount: dailyAmount(nextDay) };
  }
  const continues = last === yesterdayKey();
  const day = continues ? (streak % OLD.dailyDays) + 1 : 1;
  return { available: true, day, amount: dailyAmount(day), broken: !!last && !continues && streak > 0 };
}
function claimDaily() {
  const info = dailyInfo();
  if (!info.available) return;
  state.daily = { last: dayKey(new Date()), streak: info.day };
  const before = state.wallet;
  state.wallet += info.amount;
  state.stats.bonusChips += info.amount;
  walletRoll(before, state.wallet, true);
  Sound.play('chip_collect');
  afterChange();
  renderPlay();
}
function renderDaily() {
  const info = dailyInfo();
  const dc = $('#dailyCard');
  dc.classList.toggle('hidden', !info.available);
  if (!info.available) return;
  dc.innerHTML = `${icon('gift')}<span class="dc-text"><b>Daily bonus ready</b><small>Day ${info.day} of ${OLD.dailyDays} · ${fmtShort(info.amount)}</small></span>
    <button class="btn btn-main btn-sm" data-action="daily">Claim</button>`;
}

// ------------------------------------------------------------------ refill (removed in STEP 4)
function refillInfo() {
  const broke = state.wallet + inPlay() < big(CONFIG.MIN_BET);
  const remaining = Math.min(OLD.refillCooldown, Math.max(0, state.lastRefill + OLD.refillCooldown - Date.now()));
  return { broke, remaining, ready: broke && inPlay() === 0n && remaining === 0 };
}
function claimRefill() {
  if (!refillInfo().ready) return;
  state.lastRefill = Date.now();
  state.stats.refills++;
  const before = state.wallet;
  state.wallet += OLD.refillAmount;
  state.stats.bonusChips += OLD.refillAmount;
  walletRoll(before, state.wallet, true);
  afterChange();
}
function updateRefillUI() {
  const el = $('#refillBanner');
  const info = refillInfo();
  const show = info.broke && inPlay() === 0n;
  el.classList.toggle('hidden', !show);
  if (!show) return;
  $('#refillText').textContent = info.ready ? "You're out of chips!" : 'Out of chips. Free refill in';
  $('#refillTimer').textContent = info.ready ? '' : fmtTime(info.remaining);
  $('#refillBar').style.width = (100 * (1 - info.remaining / OLD.refillCooldown)).toFixed(1) + '%';
  const btn = $('#refillBtn');
  btn.disabled = !info.ready;
  btn.textContent = info.ready ? `Claim ${fmtShort(OLD.refillAmount)}` : 'Wait';
}

// ------------------------------------------------------------------ Play tab
let tileRenderer = null;
LC.setTileRenderer = fn => { tileRenderer = fn; };
function renderPlay() {
  const last = state.lastGame && LC.GAMES[state.lastGame] ? state.lastGame : null;
  const cont = $('#continueBtn');
  cont.classList.toggle('hidden', !last);
  if (last) {
    $('#continueLabel').textContent = `Continue: ${LC.GAMES[last]}`;
    cont.dataset.nav = last;
  }
  renderDaily();
  if (tileRenderer) tileRenderer($('#tileGrid'), state);
}

function renderMe() {
  $('#meTitle').textContent = account.displayName;
  const unlocked = LC.achievements.filter(a => state.achievements[a.id]).length;
  $('#meAch').textContent = `${unlocked} / ${LC.achievements.length} unlocked`;
  $('#meStats').textContent = state.stats.biggestWin > 0n ? `Biggest win ${fmtShort(state.stats.biggestWin)}` : 'Your records';
}
function renderBank() {
  $('#bankWallet').textContent = fmtShort(state.wallet);
  $('#bankWallet').dataset.full = fmtFull(state.wallet);
  $('#bankBank').textContent = fmtShort(state.bank);
  $('#bankBank').dataset.full = fmtFull(state.bank);
}

// ------------------------------------------------------------------ screens
const screens = {};
let current = null;
LC.registerScreen = (name, hooks) => { screens[name] = hooks; };
LC.currentScreen = () => current;
const isGame = name => GAME_SCREENS.includes(name);

function show(name) {
  if (name === 'lobby' || name === '') name = 'play';
  if (!document.getElementById('screen-' + name)) name = 'play';
  if (name === current) return;
  const prev = current;
  // Leaving a game in the middle of a round (for example with the browser's back button):
  // the round finishes on its own with its already decided result.
  if (prev && screens[prev] && screens[prev].finishNow && LC.roundActive(prev)) screens[prev].finishNow();
  current = name;
  const el = document.getElementById('screen-' + name);
  $$('.screen').forEach(s => s.classList.toggle('active', s === el));
  document.body.dataset.screen = name;
  document.body.classList.toggle('in-game', isGame(name));
  const tab = el.dataset.tab || (isGame(name) ? 'play' : name);
  $$('.tab').forEach(t => t.classList.toggle('current', t.dataset.tab === tab));
  if (isGame(name)) {
    state.lastGame = name;
    save();
  }
  if (prev) Sound.play('screen_swoosh');
  Sound.music(isGame(name) ? 'game' : 'lobby', 'classic');
  if (prev && screens[prev] && screens[prev].onHide) screens[prev].onHide();
  if (name === 'play') renderPlay();
  if (name === 'me') renderMe();
  if (name === 'bank') renderBank();
  if (screens[name] && screens[name].onShow) screens[name].onShow();
  window.scrollTo(0, 0);
}
LC.go = function (name) {
  if (location.hash.slice(1) !== name) location.hash = name;
  else show(name);
};

// A keyboard shortcut should only fire on its own screen, with no dialog open and no text field focused.
LC.keyAllowed = function (screen, e) {
  if (current !== screen || LC.modalOpen()) return false;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA') return false;
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  return true;
};

// ------------------------------------------------------------------ start
function tick() {
  updateRefillUI();
  if (current === 'play') {
    const info = dailyInfo();
    if (info.available === $('#dailyCard').classList.contains('hidden')) renderDaily();
  }
}

// Every tap: the bounce animation and the bubble pop sound (chips play their own clack).
const TAPPABLE = '.btn, .icon-btn, .tab, .tile, .me-btn, .theme-btn, .tb-wallet, .bcell, .mtile, .pw-eye';
function onTap(e) {
  const el = e.target.closest(TAPPABLE);
  if (!el || el.disabled) return;
  el.classList.remove('tap');
  void el.offsetWidth;
  el.classList.add('tap');
  setTimeout(() => el.classList.remove('tap'), 320);
  if (!el.matches('.bcell, .mtile, [data-nav]')) Sound.play('button_tap');
}

LC.start = function () {
  Sound.setSettings(state.settings);
  if (!state.rounds) state.rounds = {};
  recoverRounds();
  updateRun();
  checkAchievements();
  save();
  renderHeader();

  $('#refillBtn').addEventListener('click', claimRefill);
  document.addEventListener('pointerdown', onTap, true);
  document.addEventListener('click', e => {
    const full = e.target.closest('[data-full]');
    if (full && full.dataset.full) showBubble(full);
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      const target = nav.dataset.nav;
      // The only confirmation popup besides Delete account: leaving a game mid-round.
      const hooks = screens[current];
      const warning = target !== current && hooks && hooks.leaveWarning && LC.roundActive(current) ? hooks.leaveWarning() : null;
      if (warning) {
        LC.modal({
          title: 'Leave this round?',
          html: `<p>${warning}</p>`,
          buttons: [{ label: 'Stay', cls: 'btn-secondary' }, { label: 'Leave', cls: 'btn-primary', onClick: () => { hooks.finishNow(); LC.go(target); } }],
        });
        return;
      }
      LC.go(target);
      return;
    }
    const act = e.target.closest('[data-action]');
    if (act && act.dataset.action === 'daily') claimDaily();
  });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') LC.closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (LC.modalOpen()) LC.closeModal();
      else LC.fx.skipActive();
    }
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1) || 'play'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  show(location.hash.slice(1) || 'play');
  setInterval(tick, 1000);
};

// ------------------------------------------------- console test helpers
// Only on this computer (http://localhost). On the live site LC.debug does not exist.
// Open the browser console and type e.g.  LC.debug.addChips(5000)
LC.debug = !IS_LOCAL ? null : {
  addChips(n = 10000) { state.wallet += big(n); afterChange(); return fmtFull(state.wallet); },
  setChips(n) { state.wallet = maxBig(0n, big(n)); afterChange(); return fmtFull(state.wallet); },
  goBroke() { state.wallet = 0n; afterChange(); return 'You are broke: the refill banner should appear.'; },
  skipRefillTimer() { state.lastRefill = 0; save(); updateRefillUI(); return 'Refill cooldown cleared.'; },
  addXP(n = 500) { announceLevel(Player.addXP(state, Number(n))); afterChange(); return `Level ${state.level}, ${Math.floor(state.xp)} XP`; },
  celebrate(kind = 'big') {
    const ratio = { small: 2, big: 8, mega: 40, jackpot: 200 }[kind] || 8;
    enqueue(() => LC.fx.celebrate({ net: 12345n, ratio, jackpot: kind === 'jackpot', allIn: kind === 'allin', stage: document.querySelector('.screen.active .game-stage') }));
    return `Showing a ${kind} celebration.`;
  },
};
