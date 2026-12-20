/* Lucky Chips: the glue between the game rules and the screen: saving, rounds, top bar,
   navigation, the popup queue, celebrations and notices.
   All game rules (wallet, bets, XP, levels, achievements) live in js/logic/ and config.js. */
import { CONFIG } from '../config.js';
import { rng } from './logic/rng.js';
import { big, fmtFull, fmtShort, fmtShortPlain, toJSON, fromJSON, maxBig } from './logic/chips.js';
import * as Player from './logic/player.js';
import * as Ach from './logic/achievements.js';
import * as Shop from './logic/shop.js';
import * as Missions from './logic/missions.js';
import * as Ranks from './logic/ranks.js';
import * as Gems from './logic/gems.js';
import { rankBadge, tierBadge, tierColor } from './rankart.js';
import * as Sound from './sound.js';
import { icon } from './icons.js';
import { dialSvg, setDial } from './dial.js';

const LC = (window.LC = window.LC || {});

// ---------------------------------------------------------------- config
// Each account has its own save on this device: luckyChips.v3.<account id>.
let saveKey = 'luckyChips.v3.local';
let account = { uid: 'local', displayName: 'Player', username: 'player' };
let cloudQueue = null; // set by main.js: uploads the save to Firestore (at most every 30 seconds)
LC.config = CONFIG;
LC.GAMES = { slots: 'Slots', blackjack: 'Blackjack', roulette: 'Roulette', plinko: 'Plinko', mines: 'Mines', crash: 'Crash' };
// World 2 (V4): the Space Station, played with Gems.
LC.GEM_GAMES = { dice: 'Dice', wheel: 'Prize Wheel', tower: 'Tower', hilo: 'Hi-Lo' };
LC.isGemGame = g => Object.prototype.hasOwnProperty.call(LC.GEM_GAMES, g);
const GAME_SCREENS = [...Object.keys(LC.GAMES), ...Object.keys(LC.GEM_GAMES)];
LC.Gems = Gems;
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
  gems: n => `◆${fmtShortPlain(big(n))}`, gemsFull: n => `◆${big(n).toLocaleString('en-US')}`,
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
    settings: { music: 0.4, sfx: 0.7, muted: false, graphics: 'auto', cinematic: true, theme: 'auto', effects: true },
    lastGame: null,
    cosmetics: Shop.defaultCosmetics(),
    missions: null,
    slots: { theme: 'classic', bet: 10n },
    blackjack: { bet: 25n },
    roulette: { chip: 10 },
    plinko: { bet: 10n },
    mines: { bet: 10n, count: CONFIG.MINES.DEFAULT_MINES },
    crash: { bet: 10n },
    // World 2
    gems: BigInt(CONFIG.GEMS.START),
    gemPending: {},
    gemStats: Gems.newStats(),
    dice: { bet: 1n, target: CONFIG.DICE.DEFAULT_TARGET, mode: 'under' },
    wheel: { bet: 1n, risk: CONFIG.WHEEL.DEFAULT_RISK },
    tower: { bet: 1n, level: CONFIG.TOWER.DEFAULT_LEVEL },
    hilo: { bet: 1n },
    pending: {}, // chips on the table per game (BigInt)
    rounds: {}, // the round in progress per game, saved with its already decided result
    achievements: {},
    stats: Player.newStats(),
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
  // Old free-chip features are gone (no daily bonus, no refills).
  delete state.daily; delete state.lastRefill;
  if (!state.cosmetics || !state.cosmetics.owned) state.cosmetics = Shop.defaultCosmetics();
  Shop.addFreeItems(state);
  Gems.ensure(state); // a save from before V4 starts with CONFIG.GEMS.START Gems
  Ranks.ensureRank(state); // a save from before ranks gets its rank quietly
  shownRank = null;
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
LC.queueIdle = () => !running && !queue.length;

// A notice card at the top (achievements, level ups, short messages).
LC.notice = function ({ icon: ic = 'info', title = '', text = '', kicker = '', kind = '', ms = 1900, sound = null } = {}) {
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

// Level ups: one animation for the final level and the total bonus, even if several happen together
// (for example a big win plus an achievement). Then chests and the every-100-levels reward.
let pendingLevel = null;
const shortLevel = l => (l < 10000 ? num(l) : fmtShortPlain(BigInt(l)));
const compactLevel = l => (l < 1000 ? String(l) : fmtShortPlain(BigInt(l)));
LC.shortLevel = shortLevel;
function announceLevel(result) {
  if (!result || !result.levels) return;
  if (pendingLevel) {
    pendingLevel.to = result.to;
    pendingLevel.bonus += result.bonus;
  } else {
    pendingLevel = { from: result.from, to: result.to, bonus: result.bonus };
    enqueue(() => {
      const p = pendingLevel;
      pendingLevel = null;
      const themes = (LC.slotThemes || []).filter(t => t.level > p.from && t.level <= p.to);
      const badges = CONFIG.LEVEL_BADGES_EARLY.filter(l => l > p.from && l <= p.to);
      const note = [themes.length ? `New slot theme: ${themes.map(t => t.name).join(', ')}` : '', badges.length ? `New badge: Level ${badges.join(', ')}` : ''].filter(Boolean).join(' · ');
      return LC.fx.levelUp({ level: p.to, bonus: p.bonus, levels: p.to - p.from, note });
    });
  }
  // Every 100 levels: a level badge and a cosmetic item.
  for (const lv of Player.rewardLevels(result.to).filter(l => l > result.from)) {
    const reward = Shop.grantLevelReward(state, CONFIG.LEVEL_REWARD_MIN_RARITY);
    LC.notice({
      icon: 'award', kicker: `Level ${num(lv)} reward`, title: `Level ${compactLevel(lv)} badge`, kind: 'level', ms: 2600, sound: 'rankup_division',
      text: reward.item ? `+ ${reward.item.name} (${reward.item.rarity}) · find it in the Shop` : 'You already own every item!',
    });
  }
  // Chests don't interrupt play: a short note, and a dot on the Me tab until they're opened in the Shop.
  const chests = Shop.chestsForLevels(result.from, result.to);
  if (chests > 0) {
    state.cosmetics.chests += chests;
    LC.notice({ icon: 'gift', kicker: 'Mystery chest', title: chests > 1 ? `${chests} mystery chests!` : 'Mystery chest!', text: 'Open it in Me → Shop', ms: 1800 });
  }
  LC.emit('level', result.to);
}

// ----------------------------------------------------------- achievements
const ACH_ICONS = {
  first_win: 'clover', streak_5: 'flame', streak_10: 'flame', explorer: 'compass', big_winner: 'party-popper', mega_winner: 'sparkles',
  first_allin_win: 'zap', fearless: 'zap', heartbreak: 'circle-x', first_jackpot: 'gem', spin_doctor: 'cherry',
  natural: 'spade', double_trouble: 'copy', split_decision: 'copy-plus', lucky_number: 'target', zero_hero: 'circle-dot',
  pachinko_pro: 'triangle', edge_lord: 'triangle-alert', gem_hunter: 'gem', minesweeper: 'bomb', to_the_moon: 'rocket', paper_hands: 'hand-coins',
  high_roller: 'banknote', whale: 'fish', ten_grand: 'piggy-bank', millionaire: 'crown', safe_keeper: 'vault',
  fashionista: 'shopping-bag', collector: 'award', busy_day: 'calendar-check', treasure: 'gift',
  rising_star: 'star', regular: 'stars', veteran: 'medal', comeback: 'refresh-cw',
  level_100: 'medal', level_500: 'medal', level_1000: 'crown', level_5000: 'crown', level_max: 'trophy',
  rank_first: 'shield', bounce_back: 'rotate-ccw',
  billionaire: 'crown', trillionaire: 'gem', quadrillionaire: 'sparkles', tycoon: 'banknote', marathon: 'clock',
  mega_machine: 'sparkles', unstoppable: 'flame', dedicated: 'calendar-check', treasure_hunter: 'gift',
};
LC.achievements = Ach.ACHIEVEMENTS.map(a => ({ ...a, icon: ACH_ICONS[a.id] || 'award' }));
// XP shown for a reward (big numbers get short: 1.2M XP).
const xpNum = x => (x < 1e6 ? num(Math.max(1, Math.round(x))) : fmtShortPlain(BigInt(Math.round(x))));
LC.xpNum = xpNum;
LC.achievementXp = a => Ach.xpReward(a);
LC.achDone = a => Ach.isDone(state, a);

// ------------------------------------------------------------------ ranks (STEP 6)
// Ranks update live after every change. Going up plays a rank-up animation (one for several ranks at once,
// waiting in line behind other popups); going down shrinks the badge with a small gray note.
LC.Ranks = Ranks;
LC.rankBadge = rankBadge;
LC.tierBadge = tierBadge;
LC.tierColor = tierColor;
let pendingRank = null;
let shownRank = null;
function checkRank() {
  const r = Ranks.updateRank(state);
  if (!r) return;
  if (r.up) {
    LC.emit('rankchange', r); // the shared leaderboard updates as soon as it may (STEP 9)
    if (r.reward > 0n) {
      const name = Ranks.rankAt(r.to).name;
      const reward = r.reward;
      enqueue(() => { LC.notice({ icon: 'gift', kicker: 'Rank reward', title: `+${fmtShort(reward)}`, text: `First time reaching ${name}`, kind: 'level', ms: 2400, sound: 'chip_collect' }); return null; });
    }
    if (pendingRank) return; // the queued animation reads the rank when it plays
    pendingRank = { from: r.from };
    enqueue(() => {
      const from = pendingRank.from;
      pendingRank = null;
      const to = state.rank;
      if (to <= from) return null; // dropped again before it could play
      const a = Ranks.rankAt(from), b = Ranks.rankAt(to);
      LC.emit('rankup', { from, to });
      return LC.rankFx ? LC.rankFx.up({ from, to, ranks: to - from, newTier: b.tierIndex > a.tierIndex, radiantFirst: b.tier === 'Radiant' && a.tier !== 'Radiant' }) : null;
    });
  } else {
    if (LC.rankFx) LC.rankFx.down({ from: r.from, to: r.to });
    LC.notice({ icon: 'shield', kicker: 'Rank down', title: Ranks.rankAt(r.to).name, text: `Get back to ${fmtShort(Ranks.rankAt(r.from).chips)} total to climb again`, kind: 'derank', ms: 3000, sound: 'derank' });
  }
}

// Several achievements at once show as one note.
function checkAchievements() {
  const unlocked = Ach.checkAll(state);
  if (!unlocked.length) return;
  const xp = unlocked.reduce((s, u) => s + u.xp, 0);
  if (unlocked.length === 1) {
    const a = unlocked[0].achievement;
    LC.notice({ icon: ACH_ICONS[a.id] || 'award', kicker: 'Achievement unlocked', title: a.name, text: `${a.desc} · +${xpNum(xp)} XP`, ms: 2000, sound: 'rankup_division' });
  } else {
    LC.notice({ icon: 'award', kicker: `${unlocked.length} achievements unlocked`, title: unlocked.map(u => u.achievement.name).join(', '), text: `+${xpNum(xp)} XP`, ms: 2400, sound: 'rankup_division' });
  }
  unlocked.forEach(({ achievement: a, level }) => { announceLevel(level); LC.emit('achievement', a); });
}

// --------------------------------------------------- leaderboard "runs" (STEP 9 replaces this)
function updateRun() {
  const total = Player.totalChips(state) + inPlay();
  if (total > state.stats.peakChips) state.stats.peakChips = total;
  const min = big(CONFIG.MIN_BET);
  if (state.run) {
    if (total > state.run.peak) state.run.peak = total;
    if (total < min && inPlay() === 0n) {
      state.leaderboard.push({ name: state.name, peak: state.run.peak, date: Date.now(), rank: state.rank });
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
  if (state.run) rows.push({ name: state.name, peak: state.run.peak, date: Date.now(), current: true, rank: state.rank });
  rows.sort((a, b) => (b.peak > a.peak ? 1 : b.peak < a.peak ? -1 : 0));
  return rows.slice(0, 10);
};

// ---------------------------------------------------------- chips & bets
function afterChange() {
  updateRun();
  checkRank();
  checkAchievements();
  checkRank(); // achievement XP can level up, and a level up can rank up
  Gems.earnForLevels(state); // V4: every level up gives CONFIG.GEMS.PER_LEVEL Gems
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
  const err = LC.isGemGame(game) ? Gems.placeBet(state, game, big(amount)) : Player.placeBet(state, game, big(amount));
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
  if (LC.isGemGame(game)) return settleGems(game, state.gemPending[game] || 0n, payout, opts);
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
  for (const game of Object.keys(state.gemPending || {})) {
    if (state.rounds[game]) continue;
    const amt = state.gemPending[game] || 0n;
    delete state.gemPending[game];
    if (amt > 0n) state.gems += amt;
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
  const result = Player.settleRound(state, game, bet, payout, { allIn: !!opts.allIn, xpBet: opts.xpBet });
  const ratio = Player.returnRatio(bet, payout);
  if (result.net > 0n && ratio >= CONFIG.BIG_WIN_AT) state.stats.bigWins++;
  // V4: big wins in World 1 also give Gems
  const gemWin = result.net > 0n && ratio >= CONFIG.MEGA_WIN_AT ? CONFIG.GEMS.MEGA_WIN : result.net > 0n && ratio >= CONFIG.BIG_WIN_AT ? CONFIG.GEMS.BIG_WIN : 0;
  if (gemWin && !opts.quiet) { Gems.earn(state, gemWin); setTimeout(() => LC.fx.floatWin(`+${LC.gems(BigInt(gemWin))}`, opts.stage, 'gems'), 1100); }
  else if (gemWin) Gems.earn(state, gemWin);
  if (opts.allIn || LC.allIn.active()) LC.allIn.end(result.net > 0n);
  // Daily missions
  Missions.ensureToday(state, account.uid);
  const done = Missions.record(state, { game, bet, payout, net: result.net, ratio, extra: opts.extra || {} });
  done.forEach(({ def, level, xp }) => {
    const g = Gems.earn(state, CONFIG.GEMS.MISSION);
    LC.notice({ icon: 'calendar-check', kicker: 'Mission complete', title: def.text, text: `+${xpNum(xp)} XP · +${LC.gems(g)}`, kind: 'level', ms: 2000, sound: 'rankup_division' });
    announceLevel(level);
  });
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
  // Rank perks: cashback on a loss floats up in blue; the win bonus is already inside the win.
  if (!opts.quiet && result.cashback > 0n) setTimeout(() => LC.fx.floatWin(`+${fmtShort(result.cashback)} cashback`, opts.stage, 'cashback'), 250);
  if (!opts.quiet && result.shield > 0n) setTimeout(() => LC.fx.floatWin(`+${fmtShort(result.shield)} ALL IN Shield`, opts.stage, 'cashback'), 650);
  if (!opts.quiet && result.allInBonus > 0n) setTimeout(() => LC.fx.floatWin(`+${fmtShort(result.allInBonus)} ALL IN bonus`, opts.stage, 'cashback'), 900);
  walletRoll(before, state.wallet, result.net > 0n);
  announceLevel(result.level);
  afterChange();
  checkBroke();
  return result.net;
}

// A World 2 round: the same celebrations, paid in Gems (no missions; Gem games have their own stats).
function settleGems(game, bet, payout, opts = {}) {
  bet = big(bet);
  payout = maxBig(0n, big(payout));
  const result = Gems.settleRound(state, game, bet, payout, { allIn: !!opts.allIn });
  const ratio = Player.returnRatio(bet, payout);
  if (opts.allIn || LC.allIn.active()) LC.allIn.end(result.net > 0n);
  if (!opts.quiet) {
    if (result.net > 0n) enqueue(() => LC.fx.celebrate({ net: result.net, ratio, stage: opts.stage, allIn: opts.allIn, currency: 'gems' }));
    else if (result.net === 0n && payout > 0n) enqueue(() => LC.fx.push());
    else LC.fx.lossFade(opts.lostEls || []);
    if (result.cashback > 0n) setTimeout(() => LC.fx.floatWin(`+${LC.gems(result.cashback)} cashback`, opts.stage, 'cashback'), 250);
    if (result.shield > 0n) setTimeout(() => LC.fx.floatWin(`+${LC.gems(result.shield)} ALL IN Shield`, opts.stage, 'cashback'), 650);
    if (result.allInBonus > 0n) setTimeout(() => LC.fx.floatWin(`+${LC.gems(result.allInBonus)} ALL IN bonus`, opts.stage, 'cashback'), 900);
  }
  announceLevel(result.level);
  afterChange();
  return result.net;
}

// ------------------------------------------------------------------ ALL IN
// Every ALL IN: the music cuts out and a heartbeat plays; a drumroll takes over for the reveal.
// A win plays the ALL IN WIN celebration (and earns 3x XP); a loss plays a glass shatter, then the music returns.
let heart = null;
let drum = null;
LC.allIn = {
  active: () => !!(heart || drum),
  begin() {
    LC.allIn.stopLoops();
    Sound.cutMusic(true);
    heart = Sound.loop('allin_heartbeat');
  },
  // The final moment (last reel, the ball dropping, the dealer's turn...)
  reveal() {
    if (heart) { heart.stop(); heart = null; }
    if (!drum) drum = Sound.loop('allin_drumroll');
  },
  stopLoops() {
    if (heart) { heart.stop(); heart = null; }
    if (drum) { drum.stop(); drum = null; }
  },
  end(win) {
    LC.allIn.stopLoops();
    if (!win) Sound.play('allin_lose');
    setTimeout(() => Sound.cutMusic(false), win ? 4200 : 700);
  },
};

// ------------------------------------------------------------------ going broke
// Wallet empty + bank has chips: offer a withdrawal. Both empty: the broke gift (CONFIG.BROKE_GIFT).
let brokeShown = false;
function checkBroke() {
  if (Object.keys(state.rounds || {}).length) return;
  const b = Player.brokeState(state);
  if (!b) { brokeShown = false; return; }
  if (brokeShown) return;
  brokeShown = true;
  if (b === 'withdraw') {
    enqueue(() => new Promise(resolve => {
      LC.modal({
        title: 'Out of chips!',
        html: `<p>Your wallet is empty, but you have ${fmtShort(state.bank)} in your bank. Withdraw from your bank?</p>`,
        buttons: [{ label: 'Not now', cls: 'btn-secondary' }, { label: 'Withdraw', cls: 'btn-main', onClick: () => { LC.go('bank'); setTimeout(() => LC.bankUI && LC.bankUI.open('withdraw'), 300); } }],
        onClose: resolve,
      });
    }));
  } else {
    const gift = Player.giveBrokeGift(state);
    afterChange();
    enqueue(() => new Promise(resolve => {
      Sound.play('chip_collect');
      LC.modal({
        title: `Here's ${fmtShort(gift)} to get back in the game!`,
        html: '<p>Your wallet and bank were both empty, so here are some chips to keep playing.</p>',
        buttons: [{ label: 'Thanks!', cls: 'btn-main' }],
        onClose: resolve,
      });
    }));
  }
}
LC.checkBroke = checkBroke;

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
  // World 2: the top bar shows Gems, with chips on the small line under them.
  if (document.body.dataset.world === '2') {
    cancelAnimationFrame(rollRaf);
    shownWallet = null;
    rollTarget = null;
    $('#tbAmount').textContent = LC.gems(state.gems);
    $('#tbBank').textContent = `Chips ${fmtShort(state.wallet)}`;
    $('#tbWallet').title = `Gems ${LC.gemsFull(state.gems)} · Chips ${fmtFull(state.wallet)} · Bank ${fmtFull(state.bank)}`;
  } else {
    animateWallet(state.wallet);
    $('#tbWallet').title = `Wallet ${fmtFull(state.wallet)} · Bank ${fmtFull(state.bank)}`;
    $('#tbBank').textContent = `Bank ${fmtShort(state.bank)}`;
  }
  if ($('#lhGems')) $('#lhGems').textContent = LC.gems(state.gems);
  if ($('#w2Gems')) { $('#w2Gems').textContent = LC.gemsFull(state.gems); $('#w2Chips').textContent = `Chips ${fmtShort(state.wallet)}`; }
  $('#tbName').textContent = account.displayName;
  const max = Player.isMaxLevel(state);
  const need = Player.xpToNext(state.level);
  const frac = max ? 1 : Math.min(1, state.xp / need);
  if (!$('#tbLevel .dial')) $('#tbLevel').insertAdjacentHTML('afterbegin', dialSvg());
  setDial($('#tbLevel .dial'), frac, max);
  $('#tbLevelNum').textContent = max ? 'MAX' : shortLevel(state.level);
  $('#tbLevelNum').classList.toggle('long', !max && shortLevel(state.level).length > 3);
  $('#tbLevel').classList.toggle('max', max);
  const xpText = x => num(Math.floor(x));
  $('#tbLevel').title = max ? 'Max level' : `Level ${num(state.level)}: ${xpText(state.xp)} / ${xpText(need)} XP`;
  $('#tbLevel').dataset.full = max ? `Level ${num(CONFIG.LEVELS.MAX)} · MAX` : `Level ${num(state.level)} · ${xpText(state.xp)} / ${xpText(need)} XP`;
  $('#tbAvatar').textContent = (account.displayName || '?')[0].toUpperCase();
  // Lounge card on the Play tab: the same numbers, bigger
  if ($('#playHero')) {
    $('#lhWallet').textContent = fmtFull(state.wallet);
    $('#lhBank').textContent = `Bank ${fmtFull(state.bank)}`;
    if (!$('#lhLevel .dial')) $('#lhLevel').insertAdjacentHTML('afterbegin', dialSvg());
    setDial($('#lhLevel .dial'), frac, max);
    $('#lhLevelNum').textContent = max ? 'MAX' : shortLevel(state.level);
    $('#lhLevelNum').classList.toggle('long', max || shortLevel(state.level).length > 3);
    $('#lhLevel').title = $('#tbLevel').dataset.full;
    $('#lhXp').textContent = $('#tbLevel').dataset.full;
  }
  if (shownRank !== state.rank) {
    shownRank = state.rank;
    $('#tbRank').innerHTML = `${rankBadge(state.rank, { size: 20 })}<small>${Ranks.rankAt(state.rank).name}</small>`;
    $('#tbRank').title = Ranks.rankAt(state.rank).name;
    $('#tbAvatarRank').innerHTML = rankBadge(state.rank, { size: 20 }); // phones: on the avatar (the name is hidden)
    if ($('#lhRank')) $('#lhRank').innerHTML = `${rankBadge(state.rank, { size: 22 })}<span>${Ranks.rankAt(state.rank).name}</span>`;
  }
  const chestsWaiting = (state.cosmetics && state.cosmetics.chests) || 0;
  $('.tab[data-tab="me"]').classList.toggle('has-dot', chestsWaiting > 0);
  const shopBtn = $('.me-btn[data-nav="shop"] small');
  if (shopBtn) shopBtn.textContent = chestsWaiting > 0 ? `${chestsWaiting} chest${chestsWaiting === 1 ? '' : 's'} to open` : 'Cosmetics';
  // Cash Out: off during a round or with an empty wallet.
  $$('[data-cashout]').forEach(b => {
    const game = b.closest('.game-screen').dataset.game;
    b.disabled = LC.roundActive(game) || state.wallet <= 0n;
    b.title = b.disabled ? (LC.roundActive(game) ? 'Finish your round first' : 'Your wallet is empty') : 'Move your whole wallet into the bank';
  });
}

// ------------------------------------------------------------------ cosmetics
// Equipped shop items show in every game.
LC.applyCosmetics = function () {
  const eq = state.cosmetics.equipped;
  const root = document.documentElement.style;
  const felt = Shop.item(eq.felt) || Shop.item('felt_green');
  root.setProperty('--felt-a', felt.look.a);
  root.setProperty('--felt-b', felt.look.b);
  root.setProperty('--felt-c', felt.look.c);
  root.setProperty('--felt-rim', felt.look.rim);
  const back = Shop.item(eq.cardback) || Shop.item('back_purple');
  root.setProperty('--back-a', back.look.a);
  root.setProperty('--back-b', back.look.b);
  root.setProperty('--back-dot', back.look.dot);
  document.body.dataset.chips = (Shop.item(eq.chips) || {}).look?.style || 'classic';
  document.body.dataset.frame = (Shop.item(eq.frame) || {}).look?.style || 'none';
  document.body.dataset.effect = (Shop.item(eq.effect) || {}).look?.style || 'coins';
};

// ------------------------------------------------------------------ Cash Out
// Moves the entire wallet into the bank, then goes back to the Play tab.
function cashOut(btn) {
  const game = btn.closest('.game-screen').dataset.game;
  const res = Player.cashOut(state, LC.roundActive(game));
  if (typeof res === 'string') { Sound.play('error'); return; }
  Sound.play('cashout');
  LC.fx.flyCoins(btn, $('#tbBank'), 14);
  afterChange();
  setTimeout(() => LC.go('play'), 700);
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

// ------------------------------------------------------------------ Play tab
let tileRenderer = null;
LC.setTileRenderer = fn => { tileRenderer = fn; };
function renderPlay() {
  $('#hello').textContent = `Hey, ${account.displayName}`;
  renderMissions();
  if (tileRenderer) tileRenderer($('#tileGrid'), state);
}

// Today's 3 missions, as a card at the top of the Play tab.
function renderMissions() {
  Missions.ensureToday(state, account.uid);
  const card = $('#missionsCard');
  const list = state.missions.list.map(m => {
    const def = Missions.missionDef(m.id);
    if (!def) return '';
    const p = Math.min(100, (m.progress / def.target) * 100);
    return `<div class="mission${m.done ? ' done' : ''}">
      <span class="m-check">${icon(m.done ? 'check' : 'target', { size: 18 })}</span>
      <span class="m-body"><b>${esc(def.text)}</b><span class="progress"><i style="width:${p}%"></i></span></span>
      <span class="m-xp">${m.done ? 'Done' : `${num(m.progress)}/${num(def.target)}`}<small>+${xpNum(Missions.xpFor(def))} XP</small></span>
    </div>`;
  }).join('');
  const now = new Date();
  const left = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
  const done = state.missions.list.filter(m => m.done).length;
  if ($('#lhMissionsTxt')) $('#lhMissionsTxt').textContent = `Missions ${done}/${state.missions.list.length}`;
  card.innerHTML = `<div class="card-head"><h2 class="card-title">Daily missions</h2><small class="muted">New in ${fmtTime(left).replace(/:\d\d$/, '')}</small></div>${list}`;
}

const SHOW_LVL = 11; // level badges shown before "+N more"
// "+N more" on the Me page shows every level badge (and "Show less" folds them again).
document.addEventListener('click', e => {
  const btn = e.target.closest('.lvl-more');
  if (!btn) return;
  const row = btn.closest('.lvl-row');
  const open = row.classList.toggle('all');
  btn.setAttribute('aria-expanded', String(open));
  btn.textContent = open ? 'Show less' : `+${num(row.querySelectorAll('.lvl-old').length)} more`;
});

function renderMe() {
  const rank = Ranks.rankAt(state.rank);
  $('#meTitle').innerHTML = `${esc(account.displayName)} <span class="me-rank" data-nav="ranks" role="button" title="${rank.name}">${rankBadge(state.rank, { size: 30 })}<small>${rank.name}</small></span>`;
  // Rank badges: one for every tier ever reached (dropping a rank never takes one away).
  const reached = Ranks.tiersReached(state);
  const rankRow = Ranks.TIERS.map(t => reached.includes(t)
    ? `<span class="tier-badge" title="${t}">${tierBadge(t, { size: 44 })}<small>${t}</small></span>`
    : `<span class="tier-badge locked" title="Reach ${t}">${tierBadge(t, { size: 44, title: false })}<small>${t}</small></span>`).join('');
  // Level badges: level 10, 25, 50, then one every 100 levels, plus the next one to earn.
  const earned = Player.levelBadges(state);
  const next = [...CONFIG.LEVEL_BADGES_EARLY, (Math.floor(state.level / CONFIG.LEVEL_REWARD_EVERY) + 1) * CONFIG.LEVEL_REWARD_EVERY].find(l => l > state.level);
  const tier = b => (b >= 10000 ? 4 : b >= 1000 ? 3 : 0); // bronze, silver from 1,000, gold at 10,000
  $('#meBadges').innerHTML = `<div class="card-head"><h2 class="card-title">Rank badges</h2><small class="muted">${reached.length} / ${Ranks.TIERS.length}</small></div>
    <div class="badge-row tier-row">${rankRow}</div>
    <div class="card-head"><h2 class="card-title">Level badges</h2><small class="muted">Level 10, 25, 50, then every ${CONFIG.LEVEL_REWARD_EVERY}</small></div>
    <div class="badge-row lvl-row">${earned.map((b, i) => `<span class="lvl-badge t${tier(b)}${i < earned.length - SHOW_LVL ? ' lvl-old' : ''}" title="Level ${num(b)}"><b>${compactLevel(b)}</b></span>`).join('')}
    ${earned.length > SHOW_LVL ? `<button class="lvl-more" type="button" aria-expanded="false">+${num(earned.length - SHOW_LVL)} more</button>` : ''}
    ${next && next <= CONFIG.LEVELS.MAX ? `<span class="lvl-badge locked" title="Reach level ${num(next)}">${icon('lock', { size: 16 })}<small>${compactLevel(next)}</small></span>` : ''}</div>`;
  // Game medals: bronze at 100 rounds, silver at 1,000, gold at 10,000 in each game.
  const M = CONFIG.GAME_MEDALS;
  const medalRow = Object.entries(LC.GAMES).map(([g, label]) => {
    const n = (state.stats.games[g] || {}).rounds || 0;
    const lvl = M.filter(x => n >= x).length; // 0 none, 1 bronze, 2 silver, 3 gold
    const nextAt = M[lvl];
    return `<span class="medal m${lvl}" title="${label}: ${num(n)} rounds${nextAt ? ` · next medal at ${num(nextAt)}` : ''}">
      <i>${icon({ slots: 'cherry', blackjack: 'spade', roulette: 'circle-dot', plinko: 'triangle', mines: 'bomb', crash: 'rocket' }[g] || 'star', { size: 22 })}</i><small>${label}</small></span>`;
  }).join('');
  $('#meBadges').insertAdjacentHTML('beforeend', `<div class="card-head"><h2 class="card-title">Game medals</h2><small class="muted">${num(M[0])}, ${num(M[1])} and ${num(M[2])} rounds in each game</small></div>
    <div class="badge-row">${medalRow}</div>`);
  const unlocked = LC.achievements.filter(a => state.achievements[a.id]).length;
  $('#meAch').textContent = `${unlocked} / ${LC.achievements.length} unlocked`;
  $('#meStats').textContent = state.stats.biggestWin > 0n ? `Biggest win ${fmtShort(state.stats.biggestWin)}` : 'Your records';
}
LC.addXP = n => { announceLevel(Player.addXP(state, n)); afterChange(); };
LC.renderBank = () => renderBank();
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
  const world = name === 'world2' || LC.isGemGame(name) ? '2' : '1';
  if (document.body.dataset.world !== world) { document.body.dataset.world = world; renderHeader(); }
  const tab = el.dataset.tab || (isGame(name) ? 'play' : name);
  $$('.tab').forEach(t => t.classList.toggle('current', t.dataset.tab === tab));
  if (isGame(name)) {
    state.lastGame = name;
    save();
  }
  if (prev) Sound.play('screen_swoosh');
  Sound.music(isGame(name) ? 'game' : 'lobby', LC.themes ? LC.themes.current() : 'classic');
  if (prev && screens[prev] && screens[prev].onHide) screens[prev].onHide();
  if (name === 'play') renderPlay();
  // Opening a game with an empty wallet: offer a withdrawal (or the broke gift).
  if (isGame(name)) { brokeShown = false; checkBroke(); }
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
// Every minute: new missions at midnight.
function tick() {
  if (Missions.ensureToday(state, account.uid)) { save(); if (current === 'play') renderMissions(); }
}

// Every tap: the bounce animation and the bubble pop sound (chips play their own clack).
const TAPPABLE = '.btn, .icon-btn, .tab, .tile, .game-row, .lh-btn, .lh-rank, .me-btn, .theme-btn, .tb-wallet, .bcell, .mtile, .pw-eye';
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

  document.addEventListener('pointerdown', onTap, true);
  LC.applyCosmetics();
  Missions.ensureToday(state, account.uid);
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
    const co = e.target.closest('[data-cashout]');
    if (co && !co.disabled) cashOut(co);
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
  setInterval(tick, 60000);
  checkBroke();
};

// ------------------------------------------------- console test helpers
// Only on this computer (http://localhost). On the live site LC.debug does not exist.
// Open the browser console and type e.g.  LC.debug.addChips(5000)
LC.debug = !IS_LOCAL ? null : {
  addChips(n = 10000) { state.wallet += big(n); afterChange(); return fmtFull(state.wallet); },
  setChips(n) { state.wallet = maxBig(0n, big(n)); afterChange(); return fmtFull(state.wallet); },
  goBroke() { state.wallet = 0n; brokeShown = false; afterChange(); checkBroke(); return 'Wallet emptied.'; },
  setBank(n) { state.bank = maxBig(0n, big(n)); afterChange(); return fmtFull(state.bank); },
  addChest(n = 1) { state.cosmetics.chests += n; save(); LC.chest.offer(); return `${state.cosmetics.chests} chests`; },
  nextDay() { state.missions = null; Missions.ensureToday(state, account.uid, 'test-' + Date.now()); save(); renderMissions(); return 'New missions.'; },
  // Jump to a rank for testing, for example LC.debug.rank('Gold 1') (raises level and chips if needed).
  rank(name = 'Bronze 1') {
    const r = Ranks.RANKS.find(x => x.name.toLowerCase() === String(name).toLowerCase());
    if (!r) return 'Unknown rank. Try "Silver 3" or "Radiant 1".';
    state.level = Math.max(state.level, r.level);
    state.xp = 0;
    const total = state.wallet + state.bank;
    if (total < r.chips) state.wallet += r.chips - total;
    afterChange();
    return r.name;
  },
  addXP(n = 500) { announceLevel(Player.addXP(state, Number(n))); afterChange(); return `Level ${state.level}, ${Math.floor(state.xp)} XP`; },
  celebrate(kind = 'big') {
    const ratio = { small: 2, big: 8, mega: 40, jackpot: 200 }[kind] || 8;
    enqueue(() => LC.fx.celebrate({ net: 12345n, ratio, jackpot: kind === 'jackpot', allIn: kind === 'allin', stage: document.querySelector('.screen.active .game-stage') }));
    return `Showing a ${kind} celebration.`;
  },
};
