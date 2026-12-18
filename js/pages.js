/* Lucky Chips: stats, achievements and leaderboard pages. */
{
  const LC = window.LC;
  const { esc, num } = LC;
  const money = LC.money;
  const ICONS = { slots: '🎰', blackjack: '🃏', roulette: '🎡', plinko: '🔻', mines: '💣', crash: '🚀' };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const signed = n => (n > 0n ? '+' : n < 0n ? '−' : '') + money(n < 0n ? -n : n);

  function card(label, value, cls = '', sub = '') {
    return `<div class="stat-card ${cls}"><small>${label}</small><b>${value}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
  }

  function renderStats() {
    const s = LC.state;
    const st = s.stats;
    const games = Object.keys(LC.GAMES);
    const rounds = games.reduce((a, k) => a + st.games[k].rounds, 0);
    const wins = games.reduce((a, k) => a + st.games[k].wins, 0);
    const net = st.totalWon - st.totalLost;

    const rows = games.map(k => {
      const g = st.games[k];
      const wr = pct(g.wins, g.rounds);
      const gnet = g.won - g.lost;
      return `<tr>
        <td>${ICONS[k]} ${LC.GAMES[k]}</td>
        <td>${num(g.rounds)}</td>
        <td>${num(g.wins)} / ${num(g.losses)} / ${num(g.pushes)}</td>
        <td><div class="wr"><span class="wr-bar"><i style="width:${wr}%"></i></span>${g.rounds ? wr + '%' : '—'}</div></td>
        <td>${money(g.wagered)}</td>
        <td class="${gnet > 0n ? 'pos' : gnet < 0n ? 'neg' : ''}">${signed(gnet)}</td>
        <td>${g.best > 0n ? money(g.best) : '—'}</td>
      </tr>`;
    }).join('');

    LC.$('#statsBody').innerHTML = `
      <div class="stat-grid">
        ${card('Biggest win', money(st.biggestWin), 'gold', st.biggestWinGame ? 'in ' + (LC.GAMES[st.biggestWinGame] || st.biggestWinGame) : 'No wins yet')}
        ${card('Total won', '+' + money(st.totalWon), 'pos', 'profit from winning rounds')}
        ${card('Total lost', '−' + money(st.totalLost), 'neg', 'chips lost in losing rounds')}
        ${card('Net result', signed(net), net >= 0n ? 'pos' : 'neg', 'won minus lost')}
        ${card('Overall win rate', pct(wins, rounds) + '%', '', `${num(wins)} wins in ${num(rounds)} rounds`)}
        ${card('Total bet', money(st.totalBet), '', 'every chip you have wagered')}
        ${card('Peak chips', money(st.peakChips), '', 'most chips held at once')}
        ${card('Bonus chips', money(st.bonusChips), '', 'daily, refills and level ups')}
      </div>

      <h3 class="section-h">Win rate per game</h3>
      <div class="panel table-wrap">
        <table class="stats-table">
          <thead><tr><th>Game</th><th>Rounds</th><th>W / L / Push</th><th>Win rate</th><th>Wagered</th><th>Net</th><th>Best win</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <h3 class="section-h">Fun facts</h3>
      <div class="stat-grid small">
        ${card('Slot spins', num(st.spins))}
        ${card('Jackpots hit', num(st.jackpots), st.jackpots ? 'gold' : '')}
        ${card('Blackjacks dealt', num(st.blackjacks))}
        ${card('Best blackjack streak', num(st.bjBestStreak))}
        ${card('Roulette numbers hit', num(st.straightWins))}
        ${card('Big wins', num(st.bigWins))}
        ${card('Login streak', `${s.daily.streak} / 7`)}
        ${card('Refills claimed', num(st.refills || 0))}
      </div>

      <div class="danger-zone"><button class="btn btn-danger btn-sm" id="resetBtn">Reset all progress</button></div>`;

    LC.$('#resetBtn').addEventListener('click', () => {
      LC.modal({
        title: 'Reset all progress?',
        html: `<p>This erases your chips, level, stats, achievements and leaderboard in this browser. You will start over with ${money(LC.big(LC.config.START_WALLET))}. This cannot be undone.</p>`,
        buttons: [{ label: 'Cancel' }, { label: 'Reset everything', cls: 'btn-danger', onClick: () => LC.resetAll() }],
      });
    });
  }

  function renderAchievements() {
    const s = LC.state;
    const list = LC.achievements;
    const got = list.filter(a => s.achievements[a.id]).length;
    const items = list.map(a => {
      const when = s.achievements[a.id];
      let extra = '';
      if (when) {
        extra = `<small class="ach-date">Unlocked ${new Date(when).toLocaleDateString()}</small>`;
      } else if (a.prog) {
        const [cur, target] = a.prog(s);
        const p = Math.min(100, (cur / target) * 100);
        extra = `<div class="ach-prog"><span style="width:${p}%"></span></div><small class="muted">${num(Math.min(cur, target))} / ${num(target)}</small>`;
      }
      return `<div class="ach${when ? ' got' : ''}">
        <div class="ach-icon">${a.icon}</div>
        <div class="ach-text"><b>${esc(a.name)}</b><span>${esc(a.desc)}</span>${extra}</div>
        ${a.xp ? `<div class="ach-reward">+${num(a.xp)} XP</div>` : ''}
      </div>`;
    }).join('');
    LC.$('#achBody').innerHTML = `
      <div class="panel ach-summary">
        <b>${got} / ${list.length}</b>
        <span class="xp-bar"><span class="xp-fill" style="width:${pct(got, list.length)}%"></span></span>
        <span class="muted">Each one gives XP</span>
      </div>
      <div class="ach-grid">${items}</div>`;
  }

  function renderLeaderboard() {
    const rows = LC.getLeaderboard();
    const medals = ['🥇', '🥈', '🥉'];
    const body = [];
    for (let i = 0; i < 10; i++) {
      const r = rows[i];
      if (!r) {
        body.push(`<tr><td>${medals[i] || i + 1}</td><td class="muted">—</td><td class="muted">—</td><td class="muted">—</td></tr>`);
        continue;
      }
      body.push(`<tr class="${r.current ? 'current' : ''}">
        <td>${medals[i] || i + 1}</td>
        <td>${esc(r.name)}${r.current ? '<span class="tag">current run</span>' : ''}</td>
        <td class="peak">${money(r.peak)}</td>
        <td>${r.current ? 'In progress' : new Date(r.date).toLocaleDateString()}</td>
      </tr>`);
    }
    LC.$('#lbBody').innerHTML = `
      <div class="panel lb-name">
        <label for="nameInput">Your name on the leaderboard</label>
        <div class="row">
          <input id="nameInput" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(LC.state.name)}">
          <button class="btn btn-gold btn-sm" id="nameSave">Save</button>
        </div>
        <small class="muted">A run lasts until you run out of chips. Your highest chip total in each run is ranked here, top 10 on this device.</small>
      </div>
      <div class="panel table-wrap">
        <table class="lb-table">
          <thead><tr><th>Rank</th><th>Player</th><th>Highest chips</th><th>Date</th></tr></thead>
          <tbody>${body.join('')}</tbody>
        </table>
      </div>`;
    const input = LC.$('#nameInput');
    const saveName = () => {
      const name = LC.setName(input.value);
      LC.audio.play('chip');
      LC.toast({ icon: '✏️', title: 'Name saved', text: `You are now "${name}".` });
      renderLeaderboard();
    };
    LC.$('#nameSave').addEventListener('click', saveName);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') saveName(); });
  }

  LC.pages = {
    init() {
      LC.registerScreen('stats', { onShow: renderStats });
      LC.registerScreen('achievements', { onShow: renderAchievements });
      LC.registerScreen('leaderboard', { onShow: renderLeaderboard });
      // Refresh an open page when something changes.
      LC.on('chips', () => {
        const cur = LC.currentScreen();
        if (cur === 'stats') renderStats();
        else if (cur === 'achievements') renderAchievements();
      });
    },
  };
}
