/* Lucky Chips: screen glue for the player: saving, header, lobby, toasts, modals and screens.
   All game rules (wallet, bets, XP, levels, achievements) live in js/logic/ and config.js. */
import { CONFIG } from '../config.js';
import { rng } from './logic/rng.js';
import { big, fmtFull, fmtShort, fmtShortPlain, toJSON, fromJSON, maxBig } from './logic/chips.js';
import * as Player from './logic/player.js';
import * as Ach from './logic/achievements.js';

const LC = (window.LC = window.LC || {});

// ---------------------------------------------------------------- config
const SAVE_KEY = 'luckyChips.save.v2';
const OLD_SAVE_KEY = 'luckyChips.save.v1'; // left untouched so STEP 0 can move it into accounts
// Old free-chip features. STEP 4 removes them.
const OLD = { refillAmount: 500n, refillCooldown: 10 * 60 * 1000, dailyBase: 100n, dailyDays: 7 };
LC.config = CONFIG;
LC.GAMES = { slots: 'Slots', blackjack: 'Blackjack', roulette: 'Roulette', plinko: 'Plinko', mines: 'Mines', crash: 'Crash' };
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
  $, $$, num, esc, sleep, fmtTime, big,
  money: fmtShort, moneyFull: fmtFull, chipLabel: fmtShortPlain,
  rng,
});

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
    v: 2,
    name: 'Player',
    wallet: big(CONFIG.START_WALLET),
    bank: 0n,
    xp: 0,
    level: 1,
    recentBets: [],
    muted: false,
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

// Turn a save from the old version (plain numbers) into the new BigInt format.
function migrateV1(old) {
  const s = defaults();
  const money = ['totalBet', 'totalWon', 'totalLost', 'biggestWin', 'peakChips', 'bonusChips'];
  s.name = typeof old.name === 'string' ? old.name : s.name;
  s.wallet = big(old.chips);
  // Chips left on the table by a closed page go back to the wallet (the old behaviour).
  Object.values(old.pending || {}).forEach(v => { s.wallet += big(v); });
  s.xp = Number(old.xp) || 0;
  s.level = Math.max(1, Math.floor(Number(old.level) || 1));
  s.muted = !!old.muted;
  s.lastRefill = Number(old.lastRefill) || 0;
  if (old.daily) s.daily = { last: old.daily.last || null, streak: Number(old.daily.streak) || 0 };
  if (old.slots) s.slots = { theme: old.slots.theme || 'classic', bet: big(old.slots.bet || 10) };
  if (old.blackjack) s.blackjack = { bet: big(old.blackjack.bet || 25) };
  if (old.roulette) s.roulette = { chip: Number(old.roulette.chip) || 10 };
  s.achievements = old.achievements && typeof old.achievements === 'object' ? old.achievements : {};
  const os = old.stats || {};
  for (const k of Object.keys(s.stats)) {
    if (k === 'games' || os[k] === undefined) continue;
    s.stats[k] = money.includes(k) ? big(os[k]) : os[k];
  }
  for (const g of Object.keys(os.games || {})) {
    if (!s.stats.games[g]) continue;
    const og = os.games[g];
    const ng = s.stats.games[g];
    for (const k of Object.keys(ng)) {
      if (og[k] === undefined) continue;
      ng[k] = typeof ng[k] === 'bigint' ? big(og[k]) : og[k];
    }
  }
  s.run = old.run ? { peak: big(old.run.peak), started: old.run.started || Date.now() } : null;
  s.leaderboard = Array.isArray(old.leaderboard) ? old.leaderboard.map(r => ({ name: String(r.name || 'Player'), peak: big(r.peak), date: r.date })) : [];
  s.created = old.created || Date.now();
  s.migratedFromV1 = true;
  return s;
}

let state = defaults();
let resetting = false;
Object.defineProperty(LC, 'state', { get: () => state });
// Chips on the table right now (bet placed, round not finished).
const inPlay = () => Object.values(state.pending || {}).reduce((a, b) => a + b, 0n);
LC.inPlay = inPlay;

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      state = merge(defaults(), fromJSON(raw));
    } else {
      const old = localStorage.getItem(OLD_SAVE_KEY);
      if (old) state = migrateV1(JSON.parse(old));
    }
  } catch (e) {
    console.warn('Lucky Chips: could not read save, starting fresh.', e);
    state = defaults();
  }
  if (typeof state.wallet !== 'bigint' || state.wallet < 0n) state.wallet = 0n;
  if (typeof state.bank !== 'bigint' || state.bank < 0n) state.bank = 0n;
  if (!Number.isFinite(state.level) || state.level < 1) state.level = 1;
  if (!Array.isArray(state.leaderboard)) state.leaderboard = [];
  if (!Array.isArray(state.recentBets)) state.recentBets = [];
}
function save() {
  if (resetting) return;
  try { localStorage.setItem(SAVE_KEY, toJSON(state)); } catch (e) { /* storage blocked or full */ }
}
LC.load = load;
LC.save = save;

// ------------------------------------------------------- XP and levels
LC.xpToNext = Player.xpToNext;

function announceLevel(result) {
  if (!result || !result.levels) return;
  const themes = (LC.slotThemes || []).filter(t => t.level > result.from && t.level <= result.to);
  LC.audio.play('levelUp');
  LC.fx.confetti({ count: 70 });
  LC.toast({
    icon: '⭐', kicker: result.levels > 1 ? `Level up ×${result.levels}` : 'Level up', title: `Level ${result.to}!`, kind: 'level', ms: 5500,
    text: `+${fmtShort(result.bonus)} bonus chips` + (themes.length ? ` · New slot theme: ${themes.map(t => t.name).join(', ')}` : ''),
  });
  LC.emit('level', result.to);
}

// ----------------------------------------------------------- achievements
const ACH_ICONS = {
  first_win: '🍀', first_jackpot: '💰', hot_streak: '🔥', high_roller: '💸', whale: '🐋', natural: '🂡',
  double_trouble: '✌️', lucky_number: '🎯', big_winner: '🎉', spin_doctor: '🎰', explorer: '🧭',
  rising_star: '⭐', regular: '🌟', ten_grand: '🤑', loyal: '📅', comeback: '🔄',
};
LC.achievements = Ach.ACHIEVEMENTS.map(a => ({ ...a, icon: ACH_ICONS[a.id] || '🏅', xp: Ach.xpReward(a) }));
LC.achDone = a => Ach.isDone(state, a);

function checkAchievements() {
  const unlocked = Ach.checkAll(state);
  unlocked.forEach(({ achievement: a, level }, i) => {
    setTimeout(() => LC.audio.play('achievement'), 450 + i * 300);
    LC.toast({
      icon: ACH_ICONS[a.id] || '🏅', kicker: 'Achievement unlocked', title: a.name, kind: 'achievement', ms: 5500,
      text: `${a.desc} · +${num(Ach.xpReward(a))} XP`,
    });
    announceLevel(level);
    LC.emit('achievement', a);
  });
}

// --------------------------------------------------- leaderboard "runs"
// A run starts with chips in hand and ends when you go broke.
// The leaderboard ranks the highest chip total reached in each run. (STEP 9 replaces this.)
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
LC.setName = function (name) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player';
  state.name = clean;
  save();
  return clean;
};

// ---------------------------------------------------------- chips & bets
function afterChange() {
  updateRun();
  checkAchievements();
  save();
  renderHeader();
  LC.emit('chips', state.wallet);
}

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
    setTimeout(() => LC.toast({
      icon: '⏱️', title: `Your unfinished ${name} round finished`,
      text: `${res.text ? res.text + ' · ' : ''}${net > 0n ? 'Won +' + fmtShort(net) : net < 0n ? 'Lost ' + fmtShort(-net) : 'Bet returned'}`,
      ms: 6000,
    }), 900);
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
  const result = Player.settleRound(state, game, bet, payout);
  const ratio = Player.returnRatio(bet, payout);
  if (result.net > 0n && ratio >= CONFIG.BIG_WIN_AT) state.stats.bigWins++;
  if (!opts.quiet) celebrate(result.net, ratio, opts);
  announceLevel(result.level);
  afterChange();
  return result.net;
}

function celebrate(net, ratio, opts) {
  if (net > 0n) {
    if (opts.jackpot) {
      LC.audio.play('jackpot');
      LC.fx.bigWin('JACKPOT!', net, 'jackpot');
      LC.fx.confetti({ count: 260 });
      LC.fx.coins({ count: 150 });
      LC.fx.shake();
    } else if (ratio >= CONFIG.MEGA_WIN_AT) {
      LC.audio.play('bigWin');
      LC.fx.bigWin('MEGA WIN!', net, 'mega');
      LC.fx.confetti({ count: 200 });
      LC.fx.coins({ count: 110 });
    } else if (ratio >= CONFIG.BIG_WIN_AT) {
      LC.audio.play('bigWin');
      LC.fx.bigWin('BIG WIN!', net, 'big');
      LC.fx.confetti({ count: 150 });
      LC.fx.coins({ count: 70 });
    } else if (ratio >= 2.5 || opts.celebrate) {
      LC.audio.play('win');
      LC.fx.confetti({ count: 60 });
      LC.fx.coins({ count: 18 });
    } else {
      LC.audio.play('win');
    }
    LC.fx.floatChips('+' + fmtShort(net));
  } else if (net < 0n) {
    LC.audio.play('lose');
  }
}

function addBonus(amount) {
  state.wallet += amount;
  state.stats.bonusChips += amount;
  LC.audio.play('coin');
  LC.fx.coins({ count: 40 });
  LC.fx.floatChips('+' + fmtShort(amount));
}


// ------------------------------------------------------------ daily bonus (removed in STEP 4)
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
LC.dailyInfo = dailyInfo;

function claimDaily() {
  const info = dailyInfo();
  if (!info.available) return 0n;
  state.daily = { last: dayKey(new Date()), streak: info.day };
  addBonus(info.amount);
  afterChange();
  renderLobby();
  return info.amount;
}

function showDailyModal() {
  const info = dailyInfo();
  const current = info.available ? info.day : state.daily.streak;
  const days = [];
  for (let d = 1; d <= OLD.dailyDays; d++) {
    let cls = '';
    if (d < current) cls = 'done';
    else if (d === current) cls = info.available ? 'today' : 'done today';
    days.push(`<div class="day ${cls}"><small>Day ${d}</small><span class="chip-icon"></span><b>${fmtShort(dailyAmount(d))}</b></div>`);
  }
  const intro = info.available
    ? `<p>Welcome back! Log in on days in a row and the bonus grows: $100, $200, $300… up to ${fmtShort(dailyAmount(OLD.dailyDays))} on day ${OLD.dailyDays}, then it starts over.${info.broken ? ' <b>Your streak was reset</b> because you missed a day.' : ''}</p>`
    : `<p>You've already claimed today's bonus. Come back tomorrow for <b>${fmtShort(info.nextAmount)}</b> (day ${info.nextDay}). Next bonus in <b>${fmtTime(info.nextIn)}</b>.</p>`;
  LC.modal({
    title: '🎁 Daily Login Bonus',
    html: intro + `<div class="day-track">${days.join('')}</div>`,
    buttons: info.available
      ? [{ label: 'Later' }, { label: `Claim ${fmtShort(info.amount)}`, cls: 'btn-gold', onClick: claimDaily }]
      : [{ label: 'Close', cls: 'btn-gold' }],
  });
}
LC.showDailyModal = showDailyModal;

// ----------------------------------------------------------------- refill (removed in STEP 4)
function refillInfo() {
  const broke = state.wallet + inPlay() < big(CONFIG.MIN_BET);
  const remaining = Math.min(OLD.refillCooldown, Math.max(0, state.lastRefill + OLD.refillCooldown - Date.now()));
  return { broke, remaining, ready: broke && inPlay() === 0n && remaining === 0 };
}
LC.refillInfo = refillInfo;

function claimRefill() {
  if (!refillInfo().ready) return false;
  state.lastRefill = Date.now();
  state.stats.refills++;
  addBonus(OLD.refillAmount);
  afterChange();
  LC.toast({ icon: '🎁', title: 'Free refill!', text: `+${fmtShort(OLD.refillAmount)}. Good luck!` });
  return true;
}

function updateRefillUI() {
  const el = $('#refillBanner');
  const info = refillInfo();
  const show = info.broke && inPlay() === 0n;
  el.classList.toggle('hidden', !show);
  document.body.classList.toggle('broke', show);
  if (!show) return;
  el.classList.toggle('ready', info.ready);
  $('#refillText').textContent = info.ready ? "You're out of chips!" : 'Out of chips. Free refill in';
  $('#refillTimer').textContent = info.ready ? '' : fmtTime(info.remaining);
  $('#refillBar').style.width = (100 * (1 - info.remaining / OLD.refillCooldown)).toFixed(1) + '%';
  const btn = $('#refillBtn');
  btn.disabled = !info.ready;
  btn.textContent = info.ready ? `Claim ${fmtShort(OLD.refillAmount)} free` : 'Please wait';
}

// ------------------------------------------------------------------ header
// The wallet rolls up or down instead of jumping.
let shownChips = null;
let chipRaf = null;
function animateChips(target) {
  const el = $('#chipCount');
  el.title = fmtFull(target);
  if (shownChips === null || shownChips === target) {
    shownChips = target;
    el.textContent = fmtShort(target);
    return;
  }
  const from = shownChips;
  const pill = $('#chipPill');
  pill.classList.remove('up', 'down');
  void pill.offsetWidth;
  pill.classList.add(target > from ? 'up' : 'down');
  const start = performance.now();
  const dur = 600;
  cancelAnimationFrame(chipRaf);
  const diff = target - from;
  const step = now => {
    const t = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - t, 3);
    // Exact BigInt interpolation: from + diff x e (e in 1/1000ths).
    shownChips = t >= 1 ? target : from + (diff * BigInt(Math.round(e * 1000))) / 1000n;
    el.textContent = fmtShort(shownChips);
    if (t < 1) chipRaf = requestAnimationFrame(step);
  };
  chipRaf = requestAnimationFrame(step);
}

function renderHeader() {
  animateChips(state.wallet);
  const need = Player.xpToNext(state.level);
  $('#levelNum').textContent = state.level;
  $('#xpFill').style.width = Math.min(100, (state.xp / need) * 100) + '%';
  $('#levelPill').title = `Level ${state.level}: ${num(state.xp)} / ${num(need)} XP`;
  $('#muteBtn').textContent = state.muted ? '🔇' : '🔊';
  $('#muteBtn').setAttribute('aria-pressed', String(state.muted));
  updateRefillUI();
}
LC.renderHeader = renderHeader;

// ------------------------------------------------------------------- lobby
function renderLobby() {
  const info = dailyInfo();
  const dc = $('#dailyCard');
  dc.classList.toggle('ready', info.available);
  if (info.available) {
    dc.innerHTML = `<span class="dc-icon">🎁</span>
      <span class="dc-text"><b>Daily bonus ready!</b><small>Day ${info.day} of ${OLD.dailyDays} · ${fmtShort(info.amount)}</small></span>
      <button class="btn btn-gold btn-sm" data-action="daily">Claim</button>`;
  } else {
    dc.innerHTML = `<span class="dc-icon">📅</span>
      <span class="dc-text"><b>Login streak: ${info.streak} day${info.streak === 1 ? '' : 's'}</b>
      <small>Next bonus (${fmtShort(info.nextAmount)}) in <span id="dailyTimer">${fmtTime(info.nextIn)}</span></small></span>
      <button class="btn btn-ghost btn-sm" data-action="daily">View</button>`;
  }

  const need = Player.xpToNext(state.level);
  const next = (LC.slotThemes || []).find(t => t.level > state.level);
  $('#levelCard').innerHTML = `<span class="lv-num">${state.level}<small>LEVEL</small></span>
    <span class="lv-info"><b>${num(state.xp)} / ${num(need)} XP</b>
    <span class="xp-bar big"><span class="xp-fill" style="width:${Math.min(100, (state.xp / need) * 100)}%"></span></span>
    <small>Next level: about +${fmtShort(Player.levelBonus(state))}${next ? ` · ${esc(next.name)} slots unlock at level ${next.level}` : ' · All slot themes unlocked!'}</small></span>`;

  const unlocked = LC.achievements.filter(a => state.achievements[a.id]).length;
  $('#lkAch').textContent = `${unlocked} / ${LC.achievements.length} unlocked`;
  $('#lkStats').textContent = state.stats.biggestWin > 0n ? `Biggest win: ${fmtShort(state.stats.biggestWin)}` : 'Your records';
  const top = LC.getLeaderboard()[0];
  $('#lkLb').textContent = top ? `Best run: ${fmtShort(top.peak)}` : 'Top 10 runs';
}
LC.renderLobby = renderLobby;

// ------------------------------------------------------- toasts & modals
LC.toast = function ({ icon = '✨', title = '', text = '', kicker = '', kind = '', ms = 4000 } = {}) {
  const wrap = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.innerHTML = `<span class="t-icon">${icon}</span><span class="t-body">${kicker ? `<span class="t-kicker">${esc(kicker)}</span>` : ''}<b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</span>`;
  const close = () => {
    if (t.classList.contains('out')) return;
    t.classList.add('out');
    setTimeout(() => t.remove(), 350);
  };
  t.addEventListener('click', close);
  wrap.appendChild(t);
  while (wrap.children.length > 4) wrap.firstElementChild.remove();
  setTimeout(close, ms);
};

let modalOnClose = null;
LC.modal = function ({ title = '', html = '', buttons = [{ label: 'OK', cls: 'btn-gold' }], onClose = null } = {}) {
  const bd = $('#modal');
  const body = $('#modalBody');
  body.innerHTML = `${title ? `<h2 class="modal-title">${title}</h2>` : ''}<div class="modal-content">${html}</div><div class="modal-actions"></div>`;
  const actions = body.querySelector('.modal-actions');
  buttons.forEach(b => {
    const btn = document.createElement('button');
    btn.className = 'btn ' + (b.cls || 'btn-ghost');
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
};
LC.closeModal = function () {
  $('#modal').classList.add('hidden');
  const fn = modalOnClose;
  modalOnClose = null;
  if (fn) fn();
};
LC.modalOpen = () => !$('#modal').classList.contains('hidden');

// ------------------------------------------------------------------ screens
const screens = {};
let current = null;
LC.registerScreen = (name, hooks) => { screens[name] = hooks; };
LC.currentScreen = () => current;

function show(name) {
  if (!document.getElementById('screen-' + name)) name = 'lobby';
  if (name === current) return;
  const prev = current;
  // Leaving a game in the middle of a round (for example with the browser's back button):
  // the round finishes on its own with its already decided result.
  if (prev && screens[prev] && screens[prev].finishNow && LC.roundActive(prev)) screens[prev].finishNow();
  current = name;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
  $('#backBtn').classList.toggle('hidden', name === 'lobby');
  document.body.dataset.screen = name;
  if (prev && screens[prev] && screens[prev].onHide) screens[prev].onHide();
  if (name === 'lobby') renderLobby();
  if (screens[name] && screens[name].onShow) screens[name].onShow();
  window.scrollTo(0, 0);
}
LC.go = function (name) {
  if (location.hash.slice(1) !== name) location.hash = name;
  else show(name);
};

// A keyboard shortcut should only fire on its own screen, with no dialog open
// and no text field focused.
LC.keyAllowed = function (screen, e) {
  if (current !== screen || LC.modalOpen()) return false;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA') return false;
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  return true;
};

// -------------------------------------------------------------- reset all
LC.resetAll = function () {
  resetting = true;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  location.hash = '';
  location.reload();
};

// ------------------------------------------------------------------ start
function tick() {
  updateRefillUI();
  if (current === 'lobby') {
    const info = dailyInfo();
    const card = $('#dailyCard');
    if (info.available !== card.classList.contains('ready')) renderLobby();
    else if (!info.available) {
      const t = $('#dailyTimer');
      if (t) t.textContent = fmtTime(info.nextIn);
    }
  }
}

LC.start = function () {
  LC.audio.setMuted(state.muted);
  if (!state.rounds) state.rounds = {};
  recoverRounds();
  updateRun();
  checkAchievements();
  save();
  renderHeader();

  $('#muteBtn').addEventListener('click', () => {
    state.muted = !state.muted;
    LC.audio.setMuted(state.muted);
    save();
    renderHeader();
    LC.audio.play('click');
  });
  $('#refillBtn').addEventListener('click', claimRefill);

  document.addEventListener('click', e => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      LC.audio.play('click');
      const target = nav.dataset.nav;
      // The only confirmation popup besides Delete account: leaving a game mid-round.
      const hooks = screens[current];
      const warning = target !== current && hooks && hooks.leaveWarning && LC.roundActive(current) ? hooks.leaveWarning() : null;
      if (warning) {
        LC.modal({
          title: 'Leave this round?',
          html: `<p>${warning}</p>`,
          buttons: [{ label: 'Stay' }, { label: 'Leave', cls: 'btn-gold', onClick: () => { hooks.finishNow(); LC.go(target); } }],
        });
        return;
      }
      LC.go(target);
      return;
    }
    const act = e.target.closest('[data-action]');
    if (act && act.dataset.action === 'daily') showDailyModal();
  });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') LC.closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (LC.modalOpen()) LC.closeModal();
      else LC.fx.hideBigWin();
    }
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1) || 'lobby'));
  // Keep progress safe when the tab is hidden or closed.
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  show(location.hash.slice(1) || 'lobby');
  setInterval(tick, 1000);

  if (dailyInfo().available) setTimeout(showDailyModal, 650);
};

// ------------------------------------------------- console test helpers
// Only on this computer (http://localhost). On the live site LC.debug does not exist.
// Open the browser console and type e.g.  LC.debug.addChips(5000)
LC.debug = !IS_LOCAL ? null : {
  addChips(n = 10000) { state.wallet += big(n); afterChange(); return fmtFull(state.wallet); },
  setChips(n) { state.wallet = maxBig(0n, big(n)); afterChange(); return fmtFull(state.wallet); },
  goBroke() { state.wallet = 0n; afterChange(); return 'You are broke: the refill banner should appear.'; },
  skipRefillTimer() { state.lastRefill = 0; save(); updateRefillUI(); return 'Refill cooldown cleared.'; },
  nextDay() {
    if (!state.daily.last) return 'Claim a daily bonus first.';
    state.daily.last = yesterdayKey();
    save();
    renderLobby();
    showDailyModal();
    return `Pretending your last claim was yesterday (streak ${state.daily.streak}).`;
  },
  addXP(n = 500) { announceLevel(Player.addXP(state, Number(n))); afterChange(); return `Level ${state.level}, ${Math.floor(state.xp)} XP`; },
  reset() { LC.resetAll(); },
};
