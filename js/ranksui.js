/* Lucky Chips: the Ranks tab and the rank up / rank down animations (STEP 6). Screen code only:
   the rules live in js/logic/ranks.js. */
import { RANKS, TIERS, TOP, rankAt, progress } from './logic/ranks.js';
import { rankBadge, tierBadge, tierColor } from './rankart.js';

const LC = window.LC;
const $ = s => document.querySelector(s);
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cssColor = tier => getComputedStyle(document.documentElement).getPropertyValue(`--rank-${tier.toLowerCase()}`).trim() || '#FFC83D';
const pctOf = (have, need) => (need <= 0 ? 100 : Math.max(0, Math.min(100, (have / need) * 100)));
const bigPct = (have, need) => (need <= 0n ? 100 : have >= need ? 100 : Number((have * 10000n) / need) / 100);

// ------------------------------------------------------------------ Ranks tab
// Your rank's perks, and what the next tier adds.
function perksLine(s) {
  const C = LC.config.RANK_PERKS;
  const t = LC.Ranks.rankAt(s.rank).tierIndex;
  const next = t + 1 < TIERS.length ? t + 1 : null;
  return `<div class="rh-perks">${LC.icon('gift', { size: 16 })}<span><b>Your perks:</b> ${C.CASHBACK[t]}% back on every loss · +${C.WIN_BONUS[t]}% on every win${next !== null ? `<small> · ${TIERS[next]} gives ${C.CASHBACK[next]}% back and +${C.WIN_BONUS[next]}%</small>` : ''}</span></div>`;
}

function render() {
  const s = LC.state;
  const cur = s.rank || 0;
  const r = rankAt(cur);
  const p = progress(s);
  const bar = (label, pct, text, met) => `
    <div class="rh-bar${met ? ' met' : ''}">
      <span class="rh-label">${label}</span>
      <span class="progress"><i style="width:${pct}%"></i></span>
      <b>${met ? LC.icon('check', { size: 16 }) : ''}${text}</b>
    </div>`;
  const nextHtml = p
    ? `<div class="rh-next">
        <div class="rh-next-title">Next rank ${rankBadge(p.next.index, { size: 26 })}<b>${p.next.name}</b></div>
        ${bar('Level', pctOf(p.level[0], p.level[1]), `${LC.num(p.level[0])} / ${LC.num(p.level[1])}`, p.level[0] >= p.level[1])}
        ${bar('Total chips', bigPct(p.chips[0], p.chips[1]), `<span data-full="${LC.moneyFull(p.chips[0])}">${LC.money(p.chips[0])}</span> / ${LC.money(p.chips[1])}`, p.chips[0] >= p.chips[1])}
        <small class="muted">You need both. Total chips = wallet + bank.</small>
      </div>`
    : `<div class="rh-next top"><b>You reached the top rank!</b><small class="muted">Nobody can go higher than ${r.name}.</small></div>`;
  const keep = cur > 0 ? `<small class="rh-keep">${LC.icon('shield', { size: 14 })} Keep at least ${LC.money(r.chips)} in total to stay ${r.name}.</small>` : '';

  const best = s.stats.bestRank || 0;
  const list = TIERS.map((tier, ti) => {
    const rows = RANKS.filter(x => x.tierIndex === ti).map(x => {
      const cls = x.index === cur ? 'current' : x.index < cur ? 'done' : x.index <= best ? 'lost' : 'locked';
      return `<div class="rank-row ${cls}" data-rank-row="${x.index}">
        ${rankBadge(x.index, { size: 34 })}
        <span class="rr-name"><b>${x.name}</b><small>Level ${LC.num(x.level)} · ${x.chips > 0n ? LC.money(x.chips) : 'any chips'}</small></span>
        <span class="rr-state">${x.index === cur ? '<span class="tag">You</span>' : x.index < cur ? LC.icon('check', { size: 18 }) : x.index <= best ? '<small>dropped</small>' : LC.icon('lock', { size: 16 })}</span>
      </div>`;
    }).join('');
    return `<div class="rank-tier" style="--tier:${tierColor(tier)}"><div class="rank-tier-head">${tierBadge(tier, { size: 26 })}<b>${tier}</b></div>${rows}</div>`;
  }).join('');

  $('#ranksBody').innerHTML = `
    <div class="panel rank-hero" style="--tier:${tierColor(r.tier)}">
      <div class="rh-badge">${rankBadge(cur, { size: 132 })}</div>
      <div class="rh-info">
        <small class="muted">Your rank</small>
        <h2 class="rh-name">${r.name}</h2>
        <span class="muted">Rank ${cur + 1} of ${TOP + 1}</span>
        ${nextHtml}
        ${keep}
        ${perksLine(s)}
      </div>
    </div>
    <h2 class="section-title">All ranks</h2>
    <div class="panel rank-list" id="rankList">${list}</div>`;
  // Scroll the list (not the page) so the current rank is in view.
  const listEl = $('#rankList');
  const row = listEl.querySelector('.rank-row.current');
  if (row) listEl.scrollTop = Math.max(0, row.offsetTop - listEl.clientHeight / 2 + row.clientHeight / 2);
}

// ------------------------------------------------------------------ animations
// The top bar badge you can see: next to the name, or on the avatar on phones.
const badgeSlot = () => ($('#tbRank').getBoundingClientRect().width ? $('#tbRank') : $('#tbAvatarRank'));
function badgeCenter() {
  const el = badgeSlot();
  const box = el && el.getBoundingClientRect();
  if (!box || !box.width) return { x: innerWidth / 2, y: 40 };
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}
function floating(cls, html, x, y, ms) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

// Division up (like Silver 2 to Silver 3): the top bar badge pops, a star flies onto it, a ring of the tier color
// bursts out and "+1 RANK" floats up. 1.5 seconds, and it doesn't stop the game.
function division({ to, ranks }) {
  const r = rankAt(to);
  const { x, y } = badgeCenter();
  LC.sound.play('rankup_division');
  const slot = badgeSlot();
  slot.classList.remove('rank-pop', 'rank-down');
  void slot.offsetWidth;
  slot.classList.add('rank-pop');
  setTimeout(() => slot.classList.remove('rank-pop'), 1500);
  const star = floating('rank-fly-star', LC.icon('star', { size: 26 }), innerWidth / 2, innerHeight * 0.4, 900);
  star.style.setProperty('--dx', `${x - innerWidth / 2}px`);
  star.style.setProperty('--dy', `${y - innerHeight * 0.4}px`);
  setTimeout(() => {
    floating('rank-ring', '', x, y, 900).style.setProperty('--tier', tierColor(r.tier));
    if (LC.fx.sparkleBurst) LC.fx.sparkleBurst(x, y);
  }, 650);
  floating('rank-plus', `+${ranks} RANK${ranks > 1 ? 'S' : ''}`, x, y + 18, 1500);
  // let the next popup in line start soon: this one doesn't block anything
  return new Promise(res => setTimeout(res, 500));
}

// Full screen overlay shared by the new tier and Radiant animations.
function overlay(cls, html, seconds, { skipAfter = 1 } = {}) {
  return new Promise(resolve => {
    const el = $('#celebrate');
    el.className = `celebrate show dim ${cls}`;
    el.innerHTML = html;
    LC.sound.duck(true);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(skipTimer);
      el.removeEventListener('pointerdown', onTap);
      el.className = 'celebrate';
      el.innerHTML = '';
      LC.fx.setActive(null);
      LC.sound.duck(false);
      resolve();
    };
    let canSkip = false;
    const skipTimer = setTimeout(() => { canSkip = true; el.classList.add('skippable'); }, skipAfter * 1000);
    const onTap = () => { if (canSkip) finish(); };
    el.addEventListener('pointerdown', onTap);
    const timer = setTimeout(finish, seconds * 1000);
    LC.fx.setActive({ finish });
  });
}

// New tier (like Silver 5 to Gold 1, and Radiant 2 to 10 in gold): the old badge cracks and shatters,
// the new badge rises with light rays in the new tier color, the tier name slams in. 3.5 seconds.
function tierUp({ from, to, ranks }) {
  const a = rankAt(from), b = rankAt(to);
  const color = cssColor(b.tier === 'Radiant' ? 'radiant-aura' : b.tier);
  LC.sound.play(`rankup_${b.tier.toLowerCase()}`);
  const shards = [
    '0 0, 55% 0, 40% 45%, 0 35%', '55% 0, 100% 0, 100% 40%, 40% 45%', '0 35%, 40% 45%, 30% 100%, 0 100%',
    '40% 45%, 100% 40%, 100% 75%, 60% 70%', '40% 45%, 60% 70%, 55% 100%, 30% 100%', '60% 70%, 100% 75%, 100% 100%, 55% 100%',
  ].map((poly, i) => {
    const ang = (i / 6) * Math.PI * 2 + 0.4;
    return `<span class="rk-shard" style="clip-path:polygon(${poly});--sx:${Math.round(Math.cos(ang) * 160)}px;--sy:${Math.round(Math.sin(ang) * 160)}px;--sr:${(i % 2 ? 1 : -1) * (30 + i * 12)}deg">${rankBadge(from, { size: 120, title: false })}</span>`;
  }).join('');
  setTimeout(() => {
    LC.fx.confetti({ count: reduced ? 40 : 160, colors: [color, '#ffffff', color, cssColor(a.tier)] });
    const c = { x: innerWidth / 2, y: innerHeight * 0.42 };
    if (LC.fx.sparkleBurst) LC.fx.sparkleBurst(c.x, c.y);
  }, 900);
  const label = b.tier === 'Radiant' ? `RADIANT ${b.division}` : b.tier.toUpperCase();
  return overlay('cel-rank', `
    <div class="cel-content rank-cel" style="--tier:${color}">
      <div class="rk-stage">
        <div class="rk-rays"></div>
        <div class="rk-old">${shards}</div>
        <div class="rk-new">${rankBadge(to, { size: 150 })}</div>
      </div>
      <div class="rk-tier">${label}</div>
      <div class="rk-name">${b.name}${ranks > 1 ? ` · <span class="rk-plus">+${ranks} RANKS</span>` : ''}</div>
      <div class="cel-skip">Tap to continue</div>
    </div>`, 3.5);
}

// Radiant 1: the biggest animation in the game. The screen goes white, a glowing star shield rises with rotating
// gold light rays, gold and white particles fill the screen and "RADIANT" appears letter by letter. 6 seconds.
function radiant({ to, ranks }) {
  LC.sound.play('rankup_radiant');
  const gold = cssColor('radiant-aura');
  const burst = () => LC.fx.confetti({ count: reduced ? 60 : 220, colors: [gold, '#ffffff', '#FFF6D6', gold] });
  setTimeout(burst, 800);
  setTimeout(() => LC.fx.coins({ seconds: 2.5, fill: true }), 1400);
  setTimeout(burst, 2400);
  setTimeout(() => LC.fx.shake && LC.fx.shake('mega'), 900);
  const letters = 'RADIANT'.split('').map((ch, i) => `<span style="animation-delay:${1.6 + i * 0.16}s">${ch}</span>`).join('');
  return overlay('cel-radiant', `
    <div class="rad-flash"></div>
    <div class="cel-content rank-cel">
      <div class="rk-stage big">
        <div class="rk-rays gold"></div>
        <div class="rk-new">${rankBadge(to, { size: 190 })}</div>
      </div>
      <div class="rad-word">${letters}</div>
      <div class="rk-name">${rankAt(to).name}${ranks > 1 ? ` · <span class="rk-plus">+${ranks} RANKS</span>` : ''}</div>
      <div class="cel-skip">Tap to continue</div>
    </div>`, 6, { skipAfter: 2 });
}

function up(info) {
  if (info.radiantFirst) return radiant(info);
  if (info.newTier || rankAt(info.to).tier === 'Radiant') return tierUp(info);
  return division(info);
}

// Derank: the top bar badge shrinks and changes (the gray note and the sound come from core.js).
function down() {
  const slot = badgeSlot();
  slot.classList.remove('rank-pop', 'rank-down');
  void slot.offsetWidth;
  slot.classList.add('rank-down');
  setTimeout(() => slot.classList.remove('rank-down'), 900);
}

LC.rankFx = { up, down, division, tierUp, radiant };
LC.ranksUI = {
  init() {
    LC.registerScreen('ranks', { onShow: render });
    LC.on('chips', () => { if (LC.currentScreen() === 'ranks') render(); });
  },
  render,
};
