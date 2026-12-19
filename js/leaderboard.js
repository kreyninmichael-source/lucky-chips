/* Lucky Chips: the shared leaderboard (STEP 9).
   - Your entry (leaderboard/{your id}) is updated at most once every 30 seconds, and as soon as the
     rules allow after a rank up. Big numbers are saved as text (exact) plus a rounded number used for sorting.
   - Four boards: Total Chips, Level, Rank (rank first, then total chips) and Biggest Win. Top 50,
     crowns for the top 3, your row in gold, and your place at the bottom even when you're not in the top 50.
   - Tap a row for that player's stats card. Everything shown comes from the public entry;
     private saves stay private. */
import * as Cloud from './cloud.js';
import * as Ranks from './logic/ranks.js';

{
  const LC = window.LC;
  const esc = LC.esc;
  const TABS = [
    { id: 'total', label: 'Total Chips', icon: 'coins' },
    { id: 'level', label: 'Level', icon: 'star' },
    { id: 'rank', label: 'Rank', icon: 'shield' },
    { id: 'biggest', label: 'Biggest Win', icon: 'trophy' },
  ];
  const CROWNS = ['#FFC83D', '#C0C7D1', '#CD7F32'];
  let tab = 'total';
  let loadSeq = 0;

  // ------------------------------------------------------------ your entry
  function entry() {
    const s = LC.state;
    const st = s.stats;
    const total = s.wallet + s.bank;
    const games = Object.entries(st.games || {});
    const rounds = games.reduce((n, [, g]) => n + (g.rounds || 0), 0);
    const wins = games.reduce((n, [, g]) => n + (g.wins || 0), 0);
    const fav = games.filter(([, g]) => g.rounds > 0).sort((a, b) => b[1].rounds - a[1].rounds)[0];
    const acct = LC.account();
    return {
      username: acct.username,
      displayName: acct.displayName,
      level: s.level,
      rank: Ranks.rankAt(s.rank).name,
      rankIndex: s.rank,
      wallet: String(s.wallet),
      bank: String(s.bank),
      total: String(total),
      totalApprox: Number(total),
      biggestWin: String(st.biggestWin),
      biggestWinApprox: Number(st.biggestWin),
      totalWon: String(st.totalWon),
      totalLost: String(st.totalLost),
      winRate: rounds ? Math.round((wins / rounds) * 1000) / 10 : 0,
      totalBet: String(st.totalBet),
      roundsPlayed: rounds,
      allInWins: st.allInWins || 0,
      allInLosses: st.allInLosses || 0,
      favoriteGame: fav ? fav[0] : '',
      gamesPlayed: games.filter(([, g]) => g.rounds > 0).length,
      achievements: LC.achievements.filter(a => s.achievements[a.id]).length,
    };
  }
  const sync = urgent => {
    const acct = LC.account && LC.account();
    if (!acct || acct.uid === 'local') return;
    Cloud.queueLeaderboard(acct.uid, entry, { urgent });
  };

  // ------------------------------------------------------------ the board
  const big = v => { try { return BigInt(v || 0); } catch { return 0n; } };
  const valueOf = (r, kind) => {
    if (kind === 'level') return `Lv ${LC.num(r.level || 1)}`;
    if (kind === 'biggest') return LC.money(big(r.biggestWin));
    return LC.money(big(r.total));
  };
  function row(r, pos, kind, mine) {
    const crown = pos <= 3 ? `<span class="lb-crown" style="color:${CROWNS[pos - 1]}">${LC.icon('crown')}</span>` : `<span class="lb-pos">${pos}</span>`;
    return `<button class="lb-row${mine ? ' mine' : ''}${pos <= 3 ? ' top' : ''}" data-uid="${esc(r.uid)}">
      <span class="lb-place">${crown}</span>
      <span class="lb-badge">${LC.rankBadge(r.rankIndex || 0, { size: 30 })}</span>
      <span class="lb-who"><b>${esc(r.displayName || r.username || '?')}</b><small>${esc(r.rank || Ranks.rankAt(r.rankIndex || 0).name)} · Lv ${LC.num(r.level || 1)}</small></span>
      <span class="lb-val money">${kind === 'level' ? LC.money(big(r.total)) : valueOf(r, kind)}</span>
      <span class="lb-lvl">${kind === 'level' ? valueOf(r, 'level') : `Lv ${LC.num(r.level || 1)}`}</span>
    </button>`;
  }

  async function render() {
    const body = LC.$('#lbBody');
    const seq = ++loadSeq;
    const acct = LC.account();
    body.innerHTML = `
      <div class="lb-tabs seg" role="tablist">${TABS.map(t => `<button class="seg-btn${t.id === tab ? ' on' : ''}" role="tab" aria-selected="${t.id === tab}" data-tab="${t.id}">${t.label}</button>`).join('')}</div>
      <div class="panel lb-list" id="lbList"><div class="lb-loading">${LC.icon('clock')}<span>Loading…</span></div></div>
      <div class="lb-me" id="lbMe"></div>
      <p class="fine-print">Updates every 30 seconds (right away after a rank up). Tap a player to see their stats.</p>`;
    let rows;
    try {
      rows = await Cloud.fetchBoard(tab, 50);
    } catch (e) {
      if (seq !== loadSeq) return;
      LC.$('#lbList').innerHTML = `<p class="muted lb-empty">The leaderboard couldn't load. Check your internet and open this tab again.</p>`;
      console.warn('Leaderboard load failed', e);
      return;
    }
    if (seq !== loadSeq) return;
    const me = { uid: acct.uid, ...entry() };
    // Show your newest numbers in your own row, even before the next upload.
    rows = rows.map(r => (r.uid === acct.uid ? { ...r, ...me } : r));
    const inTop = rows.findIndex(r => r.uid === acct.uid);
    LC.$('#lbList').innerHTML = rows.length
      ? rows.map((r, i) => row(r, i + 1, tab, r.uid === acct.uid)).join('')
      : '<p class="muted lb-empty">No players yet.</p>';
    // Your place, always at the bottom
    let pos = inTop >= 0 ? inTop + 1 : null;
    if (pos === null) {
      try { pos = await Cloud.myPosition(tab, me); } catch { pos = '—'; }
      if (seq !== loadSeq) return;
    }
    LC.$('#lbMe').innerHTML = `<div class="lb-me-label">Your place</div>${row(me, pos, tab, true)}`;
  }

  // ------------------------------------------------------------ stats card
  async function openCard(uid) {
    const acct = LC.account();
    let r = uid === acct.uid ? { uid, ...entry() } : null;
    if (!r) {
      try { r = await Cloud.fetchEntry(uid); } catch { r = null; }
    }
    if (!r) { LC.notice({ icon: 'info', title: 'Player not found', ms: 1800 }); return; }
    const m = v => LC.money(big(v));
    const line = (k, v, cls = '') => `<div class="pc-stat"><small>${k}</small><b class="${cls}">${v}</b></div>`;
    LC.modal({
      title: '',
      html: `<div class="player-card">
        <div class="pc-head">${LC.rankBadge(r.rankIndex || 0, { size: 64 })}
          <div><h2>${esc(r.displayName || r.username)}</h2><span class="muted">${esc(r.rank || '')} · Level ${LC.num(r.level || 1)}</span></div>
        </div>
        <div class="pc-grid">
          ${line('Total chips', m(r.total), 'gold')}
          ${line('Wallet', m(r.wallet))}
          ${line('Bank', m(r.bank), 'blue')}
          ${line('Biggest win', m(r.biggestWin), 'green')}
          ${line('Total won', m(r.totalWon), 'green')}
          ${line('Total lost', m(r.totalLost), 'red')}
          ${line('Win rate', `${r.winRate || 0}%`)}
          ${line('Total bets', m(r.totalBet))}
          ${line('ALL IN wins', LC.num(r.allInWins || 0))}
          ${line('ALL IN losses', LC.num(r.allInLosses || 0))}
          ${line('Favorite game', esc(LC.GAMES[r.favoriteGame] || '—'))}
          ${line('Games played', `${LC.num(r.roundsPlayed || 0)} rounds · ${r.gamesPlayed || 0} of 6 games`)}
          ${line('Achievements', `${r.achievements || 0} / ${LC.achievements.length}`)}
        </div>
      </div>`,
      buttons: [{ label: 'Close', cls: 'btn-secondary' }],
    });
  }

  LC.leaderboardUI = {
    init() {
      LC.on('chips', () => sync(false));
      LC.on('level', () => sync(false));
      LC.on('rankchange', () => sync(true));
      sync(false);
      LC.registerScreen('leaderboard', { onShow: render });
      LC.$('#lbBody').addEventListener('click', e => {
        const t = e.target.closest('[data-tab]');
        if (t && t.closest('.lb-tabs')) { if (t.dataset.tab !== tab) { tab = t.dataset.tab; render(); } return; }
        const r = e.target.closest('.lb-row');
        if (r) openCard(r.dataset.uid);
      });
    },
  };
}
