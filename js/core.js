/* Lucky Chips: core game state, saving, chips, XP/levels, achievements,
   daily bonus, refills, leaderboard runs, header UI, toasts, modals and screens. */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- config
  const SAVE_KEY = 'luckyChips.save.v1';
  const CFG = (LC.config = {
    startChips: 1000,
    refillAmount: 500,
    refillCooldown: 10 * 60 * 1000, // 10 minutes
    minBet: 5,
    dailyBase: 100, // day N pays N * 100
    dailyDays: 7,
  });
  LC.GAMES = { slots: 'Slots', blackjack: 'Blackjack', roulette: 'Roulette' };

  // --------------------------------------------------------------- helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const fmtShort = n => {
    if (n >= 1e6) return +(n / 1e6).toFixed(1) + 'M';
    if (n >= 1e4) return Math.round(n / 1e3) + 'k';
    if (n >= 1e3) return +(n / 1e3).toFixed(1) + 'k';
    return String(n);
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pad = n => String(n).padStart(2, '0');
  function fmtTime(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
  }

  // Fair randomness from the browser's crypto generator when available.
  const rbuf = new Uint32Array(1);
  function rand() {
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(rbuf);
      return rbuf[0] / 4294967296;
    }
    return Math.random();
  }
  const randInt = n => Math.floor(rand() * n);
  function weighted(weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rand() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r < 0) return i;
    }
    return weights.length - 1;
  }

  Object.assign(LC, { $, $$, fmt, fmtShort, esc, sleep, fmtTime, rand, randInt, weighted });

  // ---------------------------------------------------------------- events
  const listeners = {};
  LC.on = (ev, fn) => (listeners[ev] = listeners[ev] || []).push(fn);
  LC.emit = (ev, data) => (listeners[ev] || []).forEach(fn => {
    try { fn(data); } catch (e) { console.error(e); }
  });

  // ----------------------------------------------------------------- state
  const gameStats = () => ({ rounds: 0, wins: 0, losses: 0, pushes: 0, wagered: 0, won: 0, lost: 0, best: 0 });
  function defaults() {
    const now = Date.now();
    return {
      v: 1,
      name: 'Player',
      chips: CFG.startChips,
      xp: 0,
      level: 1,
      muted: false,
      lastRefill: 0,
      daily: { last: null, streak: 0 },
      slots: { theme: 'classic', bet: 10 },
      blackjack: { bet: 25 },
      roulette: { chip: 10 },
      pending: {},
      achievements: {},
      stats: {
        totalBet: 0, totalWon: 0, totalLost: 0,
        biggestWin: 0, biggestWinGame: null,
        peakChips: CFG.startChips,
        bonusChips: 0, refills: 0,
        spins: 0, jackpots: 0, bigWins: 0,
        blackjacks: 0, doubleWins: 0, bjStreak: 0, bjBestStreak: 0,
        straightWins: 0,
        games: { slots: gameStats(), blackjack: gameStats(), roulette: gameStats() },
      },
      run: { peak: CFG.startChips, started: now },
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
  let inPlay = 0; // chips on the table right now (bet placed, round not settled)
  let resetting = false;
  Object.defineProperty(LC, 'state', { get: () => state });
  LC.inPlay = () => inPlay;

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) state = merge(defaults(), JSON.parse(raw));
    } catch (e) {
      console.warn('Lucky Chips: could not read save, starting fresh.', e);
      state = defaults();
    }
    if (!Number.isFinite(state.chips) || state.chips < 0) state.chips = 0;
    state.chips = Math.floor(state.chips);
    if (!Number.isFinite(state.level) || state.level < 1) state.level = 1;
    if (!Array.isArray(state.leaderboard)) state.leaderboard = [];
  }
  function save() {
    if (resetting) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* storage blocked or full */ }
  }
  LC.load = load;
  LC.save = save;

  // ------------------------------------------------------- XP and levels
  const xpForBet = bet => Math.max(1, Math.round(bet / 4)); // 1 XP per 4 chips bet
  const xpToNext = level => 100 + (level - 1) * 60;
  const levelReward = level => level * 100;
  LC.xpToNext = xpToNext;
  LC.levelReward = levelReward;

  function gainXP(amount) {
    state.xp += amount;
    while (state.xp >= xpToNext(state.level)) {
      state.xp -= xpToNext(state.level);
      state.level++;
      const reward = levelReward(state.level);
      state.chips += reward;
      state.stats.bonusChips += reward;
      announceLevel(state.level, reward);
    }
  }
  function announceLevel(level, reward) {
    const themes = (LC.slotThemes || []).filter(t => t.level === level);
    LC.audio.play('levelUp');
    LC.fx.confetti({ count: 70 });
    LC.toast({
      icon: '⭐', kicker: 'Level up', title: `Level ${level}!`, kind: 'level', ms: 5500,
      text: `+${fmt(reward)} bonus chips` + (themes.length ? ` · New slot theme: ${themes.map(t => t.name).join(', ')}` : ''),
    });
    LC.emit('level', level);
  }

  // ----------------------------------------------------------- achievements
  const ACH = [
    { id: 'first_win', icon: '🍀', name: "Beginner's Luck", desc: 'Win your first round in any game', reward: 100, test: s => s.stats.totalWon > 0 },
    { id: 'first_jackpot', icon: '💰', name: 'First Jackpot', desc: 'Line up 3 jackpot symbols on the slots', reward: 1000, test: s => s.stats.jackpots >= 1 },
    { id: 'hot_streak', icon: '🔥', name: 'Hot Streak', desc: 'Win 5 blackjack hands in a row', reward: 500, prog: s => [s.stats.bjBestStreak, 5] },
    { id: 'high_roller', icon: '💸', name: 'High Roller', desc: 'Bet 10,000 total chips', reward: 500, prog: s => [s.stats.totalBet, 10000] },
    { id: 'whale', icon: '🐋', name: 'Whale', desc: 'Bet 100,000 total chips', reward: 2500, prog: s => [s.stats.totalBet, 100000] },
    { id: 'natural', icon: '🂡', name: 'Natural', desc: 'Get dealt a blackjack', reward: 150, test: s => s.stats.blackjacks >= 1 },
    { id: 'double_trouble', icon: '✌️', name: 'Double Trouble', desc: 'Win a blackjack hand after doubling down', reward: 200, test: s => s.stats.doubleWins >= 1 },
    { id: 'lucky_number', icon: '🎯', name: 'Lucky Number', desc: 'Hit a single number in roulette', reward: 300, test: s => s.stats.straightWins >= 1 },
    { id: 'big_winner', icon: '🎉', name: 'Big Winner', desc: 'Land a Big Win (8× your bet or 5,000+ chips)', reward: 300, test: s => s.stats.bigWins >= 1 },
    { id: 'spin_doctor', icon: '🎰', name: 'Spin Doctor', desc: 'Spin the slots 100 times', reward: 300, prog: s => [s.stats.spins, 100] },
    { id: 'explorer', icon: '🧭', name: 'Explorer', desc: 'Play all three games', reward: 150, prog: s => [Object.values(s.stats.games).filter(g => g.rounds > 0).length, 3] },
    { id: 'rising_star', icon: '⭐', name: 'Rising Star', desc: 'Reach level 5', reward: 500, prog: s => [s.level, 5] },
    { id: 'regular', icon: '🌟', name: 'Casino Regular', desc: 'Reach level 10', reward: 1500, prog: s => [s.level, 10] },
    { id: 'ten_grand', icon: '🤑', name: 'Ten Grand', desc: 'Hold 10,000 chips at once', reward: 500, prog: s => [s.stats.peakChips, 10000] },
    { id: 'loyal', icon: '📅', name: 'Loyal Player', desc: 'Claim the daily bonus 7 days in a row', reward: 700, prog: s => [s.daily.streak, 7] },
    { id: 'comeback', icon: '🔄', name: 'Comeback Kid', desc: 'Claim a free refill after going broke', reward: 100, test: s => s.stats.refills >= 1 },
  ];
  LC.achievements = ACH;

  function achDone(a) {
    if (a.test) return !!a.test(state);
    const [cur, target] = a.prog(state);
    return cur >= target;
  }
  function checkAchievements() {
    let found = true;
    while (found) {
      found = false;
      for (const a of ACH) {
        if (state.achievements[a.id] || !achDone(a)) continue;
        state.achievements[a.id] = Date.now();
        if (a.reward) {
          state.chips += a.reward;
          state.stats.bonusChips += a.reward;
        }
        updateRun();
        found = true;
        setTimeout(() => LC.audio.play('achievement'), 450);
        LC.toast({
          icon: a.icon, kicker: 'Achievement unlocked', title: a.name, kind: 'achievement', ms: 5500,
          text: a.reward ? `${a.desc} · +${fmt(a.reward)} chips` : a.desc,
        });
        LC.emit('achievement', a);
      }
    }
  }

  // --------------------------------------------------- leaderboard "runs"
  // A run starts with chips in hand and ends when you go broke.
  // The leaderboard ranks the highest chip total reached in each run.
  function updateRun() {
    const total = state.chips + inPlay;
    if (total > state.stats.peakChips) state.stats.peakChips = total;
    if (state.run) {
      if (total > state.run.peak) state.run.peak = total;
      if (total < CFG.minBet && inPlay === 0) {
        state.leaderboard.push({ name: state.name, peak: state.run.peak, date: Date.now() });
        state.leaderboard.sort((a, b) => b.peak - a.peak);
        state.leaderboard = state.leaderboard.slice(0, 10);
        state.run = null;
      }
    } else if (total >= CFG.minBet) {
      state.run = { peak: total, started: Date.now() };
    }
  }
  LC.getLeaderboard = function () {
    const rows = state.leaderboard.map(r => ({ ...r, current: false }));
    if (state.run) rows.push({ name: state.name, peak: state.run.peak, date: Date.now(), current: true });
    rows.sort((a, b) => b.peak - a.peak);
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
    LC.emit('chips', state.chips);
  }

  // Take a bet from the player's chips. Every bet earns XP.
  LC.placeBet = function (game, amount) {
    amount = Math.floor(amount);
    if (!(amount > 0) || amount > state.chips) return false;
    state.chips -= amount;
    inPlay += amount;
    state.pending[game] = (state.pending[game] || 0) + amount;
    state.stats.totalBet += amount;
    state.stats.games[game].wagered += amount;
    gainXP(xpForBet(amount));
    afterChange();
    return true;
  };

  // Finish a round: payout is the total returned to the player (stake included).
  LC.settle = function (game, bet, payout, opts = {}) {
    payout = Math.max(0, Math.floor(payout));
    inPlay = Math.max(0, inPlay - bet);
    state.pending[game] = Math.max(0, (state.pending[game] || 0) - bet);
    if (!state.pending[game]) delete state.pending[game];

    const st = state.stats;
    const gs = st.games[game];
    const net = payout - bet;
    state.chips += payout;
    gs.rounds++;
    if (net > 0) {
      gs.wins++;
      gs.won += net;
      st.totalWon += net;
      if (net > gs.best) gs.best = net;
      if (net > st.biggestWin) { st.biggestWin = net; st.biggestWinGame = game; }
    } else if (net < 0) {
      gs.losses++;
      gs.lost -= net;
      st.totalLost -= net;
    } else {
      gs.pushes++;
    }
    const ratio = bet > 0 ? net / bet : 0;
    const big = net > 0 && (opts.jackpot || ratio >= 8 || net >= 5000);
    if (big) st.bigWins++;
    celebrate(net, ratio, opts);
    afterChange();
    return net;
  };

  function celebrate(net, ratio, opts) {
    if (net > 0) {
      if (opts.jackpot) {
        LC.audio.play('jackpot');
        LC.fx.bigWin('JACKPOT!', net, 'jackpot');
        LC.fx.confetti({ count: 260 });
        LC.fx.coins({ count: 150 });
        LC.fx.shake();
      } else if (ratio >= 20) {
        LC.audio.play('bigWin');
        LC.fx.bigWin('MEGA WIN!', net, 'mega');
        LC.fx.confetti({ count: 200 });
        LC.fx.coins({ count: 110 });
      } else if (ratio >= 8 || net >= 5000) {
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
      LC.fx.floatChips('+' + fmt(net));
    } else if (net < 0) {
      LC.audio.play('lose');
    }
  }

  function addBonus(amount) {
    state.chips += amount;
    state.stats.bonusChips += amount;
    LC.audio.play('coin');
    LC.fx.coins({ count: Math.min(80, 15 + Math.round(amount / 20)) });
    LC.fx.floatChips('+' + fmt(amount));
  }

  // If the page was closed mid-round, give the chips on the table back.
  function refundPending() {
    const total = Object.values(state.pending || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    state.pending = {};
    if (total > 0) {
      state.chips += total;
      setTimeout(() => LC.toast({ icon: '↩️', title: 'Unfinished round refunded', text: `${fmt(total)} chips returned to you.` }), 800);
    }
  }

  // ------------------------------------------------------------ daily bonus
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function yesterdayKey() {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    return dayKey(y);
  }
  function dailyInfo() {
    const now = new Date();
    const today = dayKey(now);
    const { last, streak } = state.daily;
    if (last === today) {
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const nextDay = (streak % CFG.dailyDays) + 1;
      return { available: false, streak, nextIn: tomorrow - now, nextDay, nextAmount: nextDay * CFG.dailyBase };
    }
    const continues = last === yesterdayKey();
    const day = continues ? (streak % CFG.dailyDays) + 1 : 1;
    return { available: true, day, amount: day * CFG.dailyBase, broken: !!last && !continues && streak > 0 };
  }
  LC.dailyInfo = dailyInfo;

  function claimDaily() {
    const info = dailyInfo();
    if (!info.available) return 0;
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
    for (let d = 1; d <= CFG.dailyDays; d++) {
      let cls = '';
      if (d < current) cls = 'done';
      else if (d === current) cls = info.available ? 'today' : 'done today';
      days.push(`<div class="day ${cls}"><small>Day ${d}</small><span class="chip-icon"></span><b>${fmt(d * CFG.dailyBase)}</b></div>`);
    }
    const intro = info.available
      ? `<p>Welcome back! Log in on days in a row and the bonus grows: 100, 200, 300… up to ${fmt(CFG.dailyDays * CFG.dailyBase)} on day ${CFG.dailyDays}, then it starts over.${info.broken ? ' <b>Your streak was reset</b> because you missed a day.' : ''}</p>`
      : `<p>You've already claimed today's bonus. Come back tomorrow for <b>${fmt(info.nextAmount)}</b> chips (day ${info.nextDay}). Next bonus in <b>${fmtTime(info.nextIn)}</b>.</p>`;
    LC.modal({
      title: '🎁 Daily Login Bonus',
      html: intro + `<div class="day-track">${days.join('')}</div>`,
      buttons: info.available
        ? [{ label: 'Later' }, { label: `Claim ${fmt(info.amount)} chips`, cls: 'btn-gold', onClick: claimDaily }]
        : [{ label: 'Close', cls: 'btn-gold' }],
    });
  }
  LC.showDailyModal = showDailyModal;

  // ----------------------------------------------------------------- refill
  function refillInfo() {
    const broke = state.chips + inPlay < CFG.minBet;
    const remaining = Math.min(CFG.refillCooldown, Math.max(0, state.lastRefill + CFG.refillCooldown - Date.now()));
    return { broke, remaining, ready: broke && inPlay === 0 && remaining === 0 };
  }
  LC.refillInfo = refillInfo;

  function claimRefill() {
    if (!refillInfo().ready) return false;
    state.lastRefill = Date.now();
    state.stats.refills++;
    addBonus(CFG.refillAmount);
    afterChange();
    LC.toast({ icon: '🎁', title: 'Free refill!', text: `+${fmt(CFG.refillAmount)} chips. Good luck!` });
    return true;
  }

  function updateRefillUI() {
    const el = $('#refillBanner');
    const info = refillInfo();
    const show = info.broke && inPlay === 0;
    el.classList.toggle('hidden', !show);
    document.body.classList.toggle('broke', show);
    if (!show) return;
    el.classList.toggle('ready', info.ready);
    $('#refillText').textContent = info.ready ? "You're out of chips!" : 'Out of chips. Free refill in';
    $('#refillTimer').textContent = info.ready ? '' : fmtTime(info.remaining);
    $('#refillBar').style.width = (100 * (1 - info.remaining / CFG.refillCooldown)).toFixed(1) + '%';
    const btn = $('#refillBtn');
    btn.disabled = !info.ready;
    btn.textContent = info.ready ? `Claim ${fmt(CFG.refillAmount)} free chips` : 'Please wait';
  }

  // ------------------------------------------------------------------ header
  let shownChips = null;
  let chipRaf = null;
  function animateChips(target) {
    const el = $('#chipCount');
    if (shownChips === null) {
      shownChips = target;
      el.textContent = fmt(target);
      return;
    }
    if (shownChips === target) return;
    const from = shownChips;
    const pill = $('#chipPill');
    pill.classList.remove('up', 'down');
    void pill.offsetWidth;
    pill.classList.add(target > from ? 'up' : 'down');
    const start = performance.now();
    const dur = Math.min(1200, 300 + Math.abs(target - from) / 8);
    cancelAnimationFrame(chipRaf);
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      shownChips = Math.round(from + (target - from) * e);
      el.textContent = fmt(shownChips);
      if (t < 1) chipRaf = requestAnimationFrame(step);
    };
    chipRaf = requestAnimationFrame(step);
  }

  function renderHeader() {
    animateChips(state.chips);
    const need = xpToNext(state.level);
    $('#levelNum').textContent = state.level;
    $('#xpFill').style.width = Math.min(100, (state.xp / need) * 100) + '%';
    $('#levelPill').title = `Level ${state.level}: ${fmt(state.xp)} / ${fmt(need)} XP`;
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
        <span class="dc-text"><b>Daily bonus ready!</b><small>Day ${info.day} of ${CFG.dailyDays} · ${fmt(info.amount)} chips</small></span>
        <button class="btn btn-gold btn-sm" data-action="daily">Claim</button>`;
    } else {
      dc.innerHTML = `<span class="dc-icon">📅</span>
        <span class="dc-text"><b>Login streak: ${info.streak} day${info.streak === 1 ? '' : 's'}</b>
        <small>Next bonus (${fmt(info.nextAmount)}) in <span id="dailyTimer">${fmtTime(info.nextIn)}</span></small></span>
        <button class="btn btn-ghost btn-sm" data-action="daily">View</button>`;
    }

    const need = xpToNext(state.level);
    const next = (LC.slotThemes || []).find(t => t.level > state.level);
    $('#levelCard').innerHTML = `<span class="lv-num">${state.level}<small>LEVEL</small></span>
      <span class="lv-info"><b>${fmt(state.xp)} / ${fmt(need)} XP</b>
      <span class="xp-bar big"><span class="xp-fill" style="width:${Math.min(100, (state.xp / need) * 100)}%"></span></span>
      <small>Next level: +${fmt(levelReward(state.level + 1))} chips${next ? ` · ${esc(next.name)} slots unlock at level ${next.level}` : ' · All slot themes unlocked!'}</small></span>`;

    const unlocked = ACH.filter(a => state.achievements[a.id]).length;
    $('#lkAch').textContent = `${unlocked} / ${ACH.length} unlocked`;
    $('#lkStats').textContent = state.stats.biggestWin ? `Biggest win: ${fmt(state.stats.biggestWin)}` : 'Your records';
    const top = LC.getLeaderboard()[0];
    $('#lkLb').textContent = top ? `Best run: ${fmt(top.peak)} chips` : 'Top 10 runs';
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
    refundPending();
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
        LC.go(nav.dataset.nav);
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
  // Open the browser console and type e.g.  LC.debug.addChips(5000)
  LC.debug = {
    addChips(n = 10000) { state.chips += Math.floor(n); afterChange(); return state.chips; },
    setChips(n) { state.chips = Math.max(0, Math.floor(n)); afterChange(); return state.chips; },
    goBroke() { state.chips = 0; afterChange(); return 'You are broke: the refill banner should appear.'; },
    skipRefillTimer() { state.lastRefill = 0; save(); updateRefillUI(); return 'Refill cooldown cleared.'; },
    nextDay() {
      if (!state.daily.last) return 'Claim a daily bonus first.';
      state.daily.last = yesterdayKey();
      save();
      renderLobby();
      showDailyModal();
      return `Pretending your last claim was yesterday (streak ${state.daily.streak}).`;
    },
    addXP(n = 500) { gainXP(Math.floor(n)); afterChange(); return `Level ${state.level}, ${state.xp} XP`; },
    reset() { LC.resetAll(); },
  };
})();
