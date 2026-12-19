/* Lucky Chips: the Shop (cosmetics only, bought with wallet chips) and mystery chests. */
import * as Shop from './logic/shop.js';

{
  const LC = window.LC;
  const $ = s => LC.$(s);
  const TAB_ORDER = ['felt', 'cardback', 'chips', 'frame', 'effect'];
  const TAB_ICONS = { felt: 'circle-dot', cardback: 'spade', chips: 'coins', frame: 'user', effect: 'sparkles' };
  const RARITY_LABEL = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
  let tab = 'felt';
  let justBought = null;

  // A small picture of each item.
  function preview(it) {
    const L = it.look;
    if (it.type === 'felt') return `<span class="pv-felt" style="--a:${L.a};--b:${L.b};--c:${L.c};--rim:${L.rim}"></span>`;
    if (it.type === 'cardback') return `<span class="pv-back" style="--back-a:${L.a};--back-b:${L.b};--back-dot:${L.dot}"></span>`;
    if (it.type === 'chips') return `<span class="pv-chips" data-chips="${L.style}">${[25, 100, 1000].map(v => `<span class="chip" data-v="${v}">${v >= 1000 ? '1K' : v}</span>`).join('')}</span>`;
    if (it.type === 'frame') return `<span class="pv-frame" data-frame="${L.style}"><span class="avatar"><span>${(LC.account().displayName || '?')[0].toUpperCase()}</span></span></span>`;
    const ic = { coins: 'coins', stars: 'star', gems: 'gem', confetti: 'party-popper', fireworks: 'sparkles' }[L.style] || 'sparkles';
    return `<span class="pv-effect pv-${L.style}">${LC.icon(ic, { size: 40 })}</span>`;
  }

  function render() {
    const st = LC.state;
    const chests = st.cosmetics.chests || 0;
    const bar = $('#chestBar');
    bar.classList.toggle('hidden', chests <= 0);
    bar.innerHTML = chests > 0 ? `<span class="cb-chest">${LC.icon('gift', { size: 30 })}</span><span class="cb-text"><b>${chests} mystery chest${chests === 1 ? '' : 's'}</b><small>One random item inside each</small></span><button class="btn btn-main btn-sm" id="openChestBtn">Open</button>` : '';
    $('#shopTabs').innerHTML = TAB_ORDER.map(t => `<button class="shop-tab${t === tab ? ' current' : ''}" data-tab-type="${t}">${LC.icon(TAB_ICONS[t], { size: 18 })}<span>${Shop.TYPES[t]}</span></button>`).join('');
    const items = Shop.CATALOG.filter(i => i.type === tab);
    $('#shopGrid').innerHTML = items.map(it => {
      const owned = Shop.owns(st, it.id);
      const equipped = st.cosmetics.equipped[it.type] === it.id;
      const price = Shop.price(it);
      let action;
      if (equipped) action = '<button class="btn btn-secondary btn-sm" disabled>Equipped</button>';
      else if (owned) action = `<button class="btn btn-primary btn-sm" data-equip="${it.id}">Equip</button>`;
      else action = `<button class="btn btn-main btn-sm" data-buy="${it.id}" ${st.wallet < price ? 'disabled' : ''}>${LC.icon('coins', { size: 16 })}${LC.money(price)}</button>`;
      return `<div class="panel shop-item r-${it.rarity}${justBought === it.id ? ' bought' : ''}${equipped ? ' equipped' : ''}">
        <div class="si-preview">${preview(it)}</div>
        <b class="si-name">${it.name}</b>
        <span class="si-rarity">${RARITY_LABEL[it.rarity]}${it.free ? ' · Starter' : ''}</span>
        ${action}
        ${justBought === it.id ? '<span class="si-bought">Bought!</span>' : ''}
      </div>`;
    }).join('');
  }

  function buy(id) {
    const err = Shop.buy(LC.state, id);
    if (err) { LC.sound.play('error'); LC.notice({ icon: 'info', title: err, ms: 1800 }); return; }
    justBought = id;
    LC.sound.play('chip_collect');
    setTimeout(() => LC.sound.play('rankup_division'), 250);
    LC.afterChange();
    render();
    setTimeout(() => { if (justBought === id) { justBought = null; render(); } }, 1800);
  }

  function equip(id) {
    if (Shop.equip(LC.state, id)) return;
    LC.sound.play('chip_place', { value: 100 });
    LC.applyCosmetics();
    LC.save();
    render();
  }

  // ------------------------------------------------------------ mystery chests
  const chestSvg = rarityColor => `
    <svg viewBox="0 0 120 100" class="chest-svg" aria-hidden="true">
      <circle class="chest-glow" cx="60" cy="56" r="58" fill="${rarityColor}" opacity="0"/>
      <rect x="14" y="46" width="92" height="46" rx="8" fill="#8B5A2B" stroke="#4a2e12" stroke-width="4"/>
      <rect x="14" y="58" width="92" height="8" fill="#FFC83D"/>
      <g class="chest-lid"><path d="M14 50 Q14 18 60 18 Q106 18 106 50 Z" fill="#a46a35" stroke="#4a2e12" stroke-width="4"/>
      <rect x="54" y="18" width="12" height="32" fill="#FFC83D"/></g>
      <rect x="50" y="52" width="20" height="18" rx="4" fill="#FFC83D" stroke="#4a2e12" stroke-width="3"/>
      <circle cx="60" cy="61" r="3" fill="#4a2e12"/>
    </svg>`;

  // Shown in the popup queue when a chest is earned.
  function offer() {
    return new Promise(resolve => {
      const ov = $('#chestOverlay');
      const n = LC.state.cosmetics.chests || 0;
      if (n <= 0) { resolve(); return; }
      ov.innerHTML = `<div class="chest-card">
        <div class="chest-kicker">Every 10 levels</div>
        <h2 class="chest-title">Mystery chest!</h2>
        <div class="chest-stage">${chestSvg('#FFC83D')}</div>
        <div class="chest-actions">
          <button class="btn btn-secondary" data-chest="later">Later</button>
          <button class="btn btn-main" data-chest="open">Open</button>
        </div></div>`;
      ov.classList.remove('hidden');
      const done = () => { ov.classList.add('hidden'); ov.innerHTML = ''; resolve(); if (LC.currentScreen() === 'shop') render(); };
      ov.onclick = e => {
        const b = e.target.closest('[data-chest]');
        if (!b) return;
        if (b.dataset.chest === 'later') done();
        else if (b.dataset.chest === 'open') openNow(ov, done);
        else if (b.dataset.chest === 'equip') { equip(b.dataset.id); done(); }
        else done();
      };
    });
  }

  // The chest shakes, glows brighter, bursts open and the item flies out with a light beam.
  function openNow(ov, done) {
    const res = Shop.openChest(LC.state);
    if (!res) { done(); return; }
    const color = getComputedStyle(document.documentElement).getPropertyValue(`--rarity-${res.rarity}`).trim() || '#FFC83D';
    const rIndex = Shop.RARITIES.indexOf(res.rarity);
    const stage = ov.querySelector('.chest-stage');
    stage.innerHTML = chestSvg(color);
    ov.querySelector('.chest-actions').innerHTML = '';
    stage.classList.add('shaking');
    LC.sound.play('chest_open', { rarity: rIndex });
    setTimeout(() => stage.classList.add('glowing'), 450);
    setTimeout(() => {
      stage.classList.remove('shaking');
      stage.classList.add('burst');
      const it = res.item;
      stage.insertAdjacentHTML('beforeend', `<div class="chest-beam" style="--beam:${color}"></div>
        <div class="chest-item" style="--beam:${color}">${it ? preview(it) : LC.icon('star', { size: 54 })}</div>`);
      LC.fx.confetti({ count: 40 + rIndex * 50, colors: [color, '#fff', '#FFC83D'] });
      ov.querySelector('.chest-title').textContent = it ? it.name : `+${LC.xpNum(res.xp)} XP`;
      ov.querySelector('.chest-kicker').innerHTML = it ? `<span style="color:${color}">${RARITY_LABEL[it.rarity]}</span> · ${Shop.TYPES[it.type]}` : 'You already own every item!';
      ov.querySelector('.chest-actions').innerHTML = it
        ? `<button class="btn btn-secondary" data-chest="close">Nice!</button><button class="btn btn-main" data-chest="equip" data-id="${it.id}">Equip</button>`
        : '<button class="btn btn-main" data-chest="close">Nice!</button>';
      if (!it && res.xp) LC.addXP(res.xp);
      LC.afterChange();
    }, 1100);
  }

  LC.chest = { offer };
  LC.shopUI = {
    init() {
      $('#shopTabs').addEventListener('click', e => {
        const b = e.target.closest('[data-tab-type]');
        if (b) { tab = b.dataset.tabType; render(); }
      });
      $('#shopGrid').addEventListener('click', e => {
        const b = e.target.closest('[data-buy], [data-equip]');
        if (!b || b.disabled) return;
        if (b.dataset.buy) buy(b.dataset.buy);
        else equip(b.dataset.equip);
      });
      $('#chestBar').addEventListener('click', e => { if (e.target.closest('#openChestBtn')) LC.enqueue(offer); });
      LC.on('chips', () => { if (LC.currentScreen() === 'shop') render(); });
      LC.registerScreen('shop', { onShow: render });
    },
  };
}
