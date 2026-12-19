/* Lucky Chips: stats, achievements and leaderboard pages. */
{
  const LC = window.LC;
  const { esc, num } = LC;
  const money = LC.money;
  const ICONS = { slots: 'cherry', blackjack: 'spade', roulette: 'circle-dot', plinko: 'triangle', mines: 'bomb', crash: 'rocket' };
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
    const m = v => `<span data-full="${LC.moneyFull(v)}">${money(v)}</span>`;

    const rows = games.map(k => {
      const g = st.games[k];
      const wr = pct(g.wins, g.rounds);
      const gnet = g.won - g.lost;
      return `<tr>
        <td>${LC.icon(ICONS[k])}${LC.GAMES[k]}</td>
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
        ${card('Biggest win', m(st.biggestWin), 'gold', st.biggestWinGame ? 'in ' + (LC.GAMES[st.biggestWinGame] || st.biggestWinGame) : 'No wins yet')}
        ${card('Total won', '+' + m(st.totalWon), 'pos', 'profit from winning rounds')}
        ${card('Total lost', '−' + m(st.totalLost), 'neg', 'chips lost in losing rounds')}
        ${card('Net result', signed(net), net >= 0n ? 'pos' : 'neg', 'won minus lost')}
        ${card('Overall win rate', pct(wins, rounds) + '%', '', `${num(wins)} wins in ${num(rounds)} rounds`)}
        ${card('Total bet', m(st.totalBet), '', 'every chip you have wagered')}
        ${card('Peak chips', m(st.peakChips), '', 'most chips held at once')}
        ${card('Bonus chips', m(st.bonusChips), '', 'level ups and the broke gift')}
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
        ${card('ALL IN wins', num(st.allInWins || 0), st.allInWins ? 'pos' : '')}
        ${card('ALL IN losses', num(st.allInLosses || 0))}
        ${card('Biggest ALL IN win', m(st.biggestAllInWin || 0n), 'gold')}
        ${card('Best win streak', num(st.bestWinStreak || 0))}
      </div>

      <h3 class="section-h">Ranks</h3>
      <div class="stat-grid small">
        ${card('Rank now', `<span class="stat-rank">${LC.rankBadge(s.rank, { size: 26 })}${LC.Ranks.rankAt(s.rank).name}</span>`)}
        ${card('Best rank', `<span class="stat-rank">${LC.rankBadge(st.bestRank || 0, { size: 26 })}${LC.Ranks.rankAt(st.bestRank || 0).name}</span>`, 'gold')}
        ${card('Rank ups', num(st.rankUps || 0), st.rankUps ? 'pos' : '')}
        ${card('Rank drops', num(st.deranks || 0))}
      </div>`;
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
        extra = `<div class="progress"><i style="width:${p}%"></i></div><small class="muted">${num(Math.min(cur, target))} / ${num(target)}</small>`;
      }
      if (a.hidden && !when) {
        return `<div class="ach secret">
        <div class="ach-icon">${LC.icon('lock')}</div>
        <div class="ach-text"><b>???</b><span>A secret achievement. Keep playing to find it.</span></div>
        <div class="ach-reward">+${LC.xpNum(LC.achievementXp(a))} XP</div>
      </div>`;
      }
      return `<div class="ach${when ? ' got' : ''}">
        <div class="ach-icon${a.rankTier ? ' rank' : ''}">${a.rankTier ? LC.tierBadge(a.rankTier, { size: 34 }) : LC.icon(a.icon)}</div>
        <div class="ach-text"><b>${esc(a.name)}</b><span>${esc(a.desc)}</span>${extra}</div>
        ${when ? '' : `<div class="ach-reward">+${LC.xpNum(LC.achievementXp(a))} XP</div>`}
      </div>`;
    }).join('');
    LC.$('#achBody').innerHTML = `
      <div class="panel ach-summary">
        <b>${got} / ${list.length}</b>
        <span class="progress"><i style="width:${pct(got, list.length)}%"></i></span>
        <span class="muted">Each one gives XP</span>
      </div>
      <div class="ach-grid">${items}</div>`;
  }

  function renderLeaderboard() {
    const rows = LC.getLeaderboard();
    const crown = c => `<span style="color:${c};display:inline-flex">${LC.icon('crown')}</span>`;
    const medals = [crown('#FFC83D'), crown('#C0C7D1'), crown('#CD7F32')];
    const body = [];
    for (let i = 0; i < 10; i++) {
      const r = rows[i];
      if (!r) {
        body.push(`<tr><td>${medals[i] || i + 1}</td><td class="muted">—</td><td class="muted">—</td><td class="muted">—</td></tr>`);
        continue;
      }
      body.push(`<tr class="${r.current ? 'current' : ''}">
        <td>${medals[i] || i + 1}</td>
        <td><span class="lb-name">${typeof r.rank === 'number' ? LC.rankBadge(r.rank, { size: 22 }) : ''}${esc(r.name)}</span>${r.current ? '<span class="tag">current run</span>' : ''}</td>
        <td class="peak">${money(r.peak)}</td>
        <td>${r.current ? 'In progress' : new Date(r.date).toLocaleDateString()}</td>
      </tr>`);
    }
    LC.$('#lbBody').innerHTML = `
      <p class="panel soon-note">Your best runs on this device. The shared leaderboard with your friends arrives in STEP 9.</p>
      <div class="panel table-wrap">
        <table class="lb-table">
          <thead><tr><th>#</th><th>Player</th><th>Highest chips</th><th>Date</th></tr></thead>
          <tbody>${body.join('')}</tbody>
        </table>
      </div>`;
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
