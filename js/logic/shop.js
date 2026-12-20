/* Lucky Chips: shop and mystery chest logic (cosmetics only). No screen code.
   Items are bought with wallet chips. Prices come from CONFIG.SHOP_PRICES by rarity. */
import { CONFIG } from '../../config.js';
import { big } from './chips.js';
import { rng as sharedRng } from './rng.js';

export const TYPES = {
  felt: 'Table felt',
  cardback: 'Card back',
  chips: 'Chip design',
  frame: 'Avatar frame',
  effect: 'Win effect',
};
export const RARITIES = ['common', 'rare', 'epic', 'legendary'];

// `look` holds what the screen needs to draw the item.
export const CATALOG = [
  // table felts (blackjack and roulette tables)
  { id: 'felt_green', type: 'felt', name: 'Classic Green', rarity: 'common', free: true, look: { a: '#23a86a', b: '#12704a', c: '#0a4a31', rim: '#5b3416' } },
  { id: 'felt_blue', type: 'felt', name: 'Royal Blue', rarity: 'common', look: { a: '#3a7bea', b: '#1f4fb0', c: '#12306f', rim: '#3b2414' } },
  { id: 'felt_crimson', type: 'felt', name: 'Crimson', rarity: 'common', look: { a: '#d8435a', b: '#9e1f35', c: '#5e0f1f', rim: '#2b1a10' } },
  { id: 'felt_purple', type: 'felt', name: 'Purple Velvet', rarity: 'rare', look: { a: '#8a5cff', b: '#5a34c2', c: '#311a78', rim: '#FFC83D' } },
  { id: 'felt_midnight', type: 'felt', name: 'Midnight', rarity: 'rare', look: { a: '#3a3f5c', b: '#1d2036', c: '#0c0d18', rim: '#9AA0A6' } },
  { id: 'felt_gold', type: 'felt', name: 'Golden Table', rarity: 'epic', look: { a: '#f4c447', b: '#c08a14', c: '#7a5208', rim: '#fff1b8' } },
  { id: 'felt_neon', type: 'felt', name: 'Neon Night', rarity: 'legendary', look: { a: '#ff4fd8', b: '#6a2cff', c: '#130a3a', rim: '#2de2e6' } },
  // card backs (blackjack)
  { id: 'back_purple', type: 'cardback', name: 'Classic Purple', rarity: 'common', free: true, look: { a: '#5b3fd1', b: '#4a32b0', dot: '#FFC83D' } },
  { id: 'back_ruby', type: 'cardback', name: 'Ruby', rarity: 'common', look: { a: '#e53950', b: '#b41f36', dot: '#fff' } },
  { id: 'back_ocean', type: 'cardback', name: 'Ocean', rarity: 'common', look: { a: '#1e9bff', b: '#126fc0', dot: '#bff6ff' } },
  { id: 'back_emerald', type: 'cardback', name: 'Emerald Weave', rarity: 'rare', look: { a: '#2ecc71', b: '#1a8f4c', dot: '#FFC83D' } },
  { id: 'back_gold', type: 'cardback', name: 'Gold Foil', rarity: 'epic', look: { a: '#ffd76a', b: '#d9a21b', dot: '#7a5208' } },
  { id: 'back_galaxy', type: 'cardback', name: 'Galaxy', rarity: 'legendary', look: { a: '#2a1a6b', b: '#ff4fd8', dot: '#ffffff' } },
  // chip designs (the chips in every bet panel and on the tables)
  // V3.5: neon is the free default look (it keeps the old id, so everyone who had the default gets it);
  // the old flat design is still free as "Classic Chips".
  { id: 'chips_flat', type: 'chips', name: 'Classic Chips', rarity: 'common', free: true, look: { style: 'classic' } },
  { id: 'chips_classic', type: 'chips', name: 'Neon Chips', rarity: 'common', free: true, look: { style: 'neon' } },
  { id: 'chips_pastel', type: 'chips', name: 'Pastel Chips', rarity: 'common', look: { style: 'pastel' } },
  { id: 'chips_metal', type: 'chips', name: 'Metallic Chips', rarity: 'rare', look: { style: 'metal' } },
  { id: 'chips_neon', type: 'chips', name: 'Hyper Neon Chips', rarity: 'epic', look: { style: 'hyperneon' } },
  { id: 'chips_diamond', type: 'chips', name: 'Diamond Chips', rarity: 'legendary', look: { style: 'diamond' } },
  // avatar frames (around your initial in the top bar)
  { id: 'frame_none', type: 'frame', name: 'No Frame', rarity: 'common', free: true, look: { style: 'none' } },
  { id: 'frame_silver', type: 'frame', name: 'Silver Ring', rarity: 'common', look: { style: 'silver' } },
  { id: 'frame_gold', type: 'frame', name: 'Gold Ring', rarity: 'rare', look: { style: 'gold' } },
  { id: 'frame_flame', type: 'frame', name: 'Flame', rarity: 'epic', look: { style: 'flame' } },
  { id: 'frame_halo', type: 'frame', name: 'Royal Halo', rarity: 'legendary', look: { style: 'halo' } },
  // win effects (what rains down when you win big)
  { id: 'fx_coins', type: 'effect', name: 'Gold Coins', rarity: 'common', free: true, look: { style: 'coins' } },
  { id: 'fx_stars', type: 'effect', name: 'Shooting Stars', rarity: 'common', look: { style: 'stars' } },
  { id: 'fx_gems', type: 'effect', name: 'Gem Shower', rarity: 'rare', look: { style: 'gems' } },
  { id: 'fx_confetti', type: 'effect', name: 'Rainbow Confetti', rarity: 'epic', look: { style: 'confetti' } },
  { id: 'fx_fireworks', type: 'effect', name: 'Fireworks', rarity: 'legendary', look: { style: 'fireworks' } },
];
export const item = id => CATALOG.find(i => i.id === id) || null;
export const price = it => big(CONFIG.SHOP_PRICES[it.rarity]);

export function defaultCosmetics() {
  const owned = {};
  const equipped = {};
  for (const it of CATALOG) {
    if (!it.free) continue;
    owned[it.id] = true;
    equipped[it.type] = it.id;
  }
  return { owned, equipped, chests: 0 };
}

// Older saves: hand out any free item added since (like Classic Chips in V3.5). Changes nothing else.
export function addFreeItems(state) {
  if (!state.cosmetics || !state.cosmetics.owned) return;
  for (const it of CATALOG) if (it.free) state.cosmetics.owned[it.id] = true;
}

export const owns = (state, id) => !!(state.cosmetics && state.cosmetics.owned[id]);
export const ownedCount = state => CATALOG.filter(i => !i.free && owns(state, i.id)).length;

// Buy with wallet chips. Returns an error message or null.
export function buy(state, id) {
  const it = item(id);
  if (!it || it.free) return 'That item is not for sale.';
  if (owns(state, id)) return 'You already own this.';
  const cost = price(it);
  if (state.wallet < cost) return 'Not enough chips in your wallet.';
  state.wallet -= cost;
  state.cosmetics.owned[id] = true;
  state.stats.purchases = (state.stats.purchases || 0) + 1;
  return null;
}

export function equip(state, id) {
  const it = item(id);
  if (!it || !owns(state, id)) return 'You don\u2019t own this yet.';
  state.cosmetics.equipped[it.type] = id;
  return null;
}

// Chests earned when reaching a level: one every CHEST_EVERY_LEVELS levels.
export function chestsForLevels(from, to) {
  const n = CONFIG.CHEST_EVERY_LEVELS;
  return Math.floor(to / n) - Math.floor(from / n);
}

// The reward every 100 levels: a random item the player doesn't own, at least `minRarity`
// (chest odds among the allowed rarities). Returns { item, xp } (xp if everything is owned).
export function grantLevelReward(state, minRarity = 'rare', rng = sharedRng) {
  const allowed = RARITIES.slice(Math.max(0, RARITIES.indexOf(minRarity)));
  const odds = CONFIG.CHEST_ODDS;
  const first = allowed[rng.weighted(allowed.map(r => odds[r]))];
  for (const r of [first, ...allowed.filter(x => x !== first), ...RARITIES]) {
    const pool = CATALOG.filter(i => i.rarity === r && !i.free && !owns(state, i.id));
    if (pool.length) {
      const it = pool[rng.int(pool.length)];
      state.cosmetics.owned[it.id] = true;
      return { item: it, xp: 0 };
    }
  }
  return { item: null, xp: CONFIG.CHEST_DUPLICATE_XP };
}

// Open a chest: pick a rarity by the odds, then an item of that rarity the player doesn't own.
// If none is left at that rarity, try the others; if everything is owned, return { item: null, xp }.
export function openChest(state, rng = sharedRng) {
  if (!state.cosmetics || state.cosmetics.chests <= 0) return null;
  state.cosmetics.chests--;
  state.stats.chestsOpened = (state.stats.chestsOpened || 0) + 1;
  const odds = CONFIG.CHEST_ODDS;
  const rarity = RARITIES[rng.weighted(RARITIES.map(r => odds[r]))];
  const order = [rarity, ...RARITIES.filter(r => r !== rarity)];
  for (const r of order) {
    const pool = CATALOG.filter(i => i.rarity === r && !i.free && !owns(state, i.id));
    if (pool.length) {
      const it = pool[rng.int(pool.length)];
      state.cosmetics.owned[it.id] = true;
      return { item: it, rarity: it.rarity, xp: 0 };
    }
  }
  return { item: null, rarity, xp: CONFIG.CHEST_DUPLICATE_XP };
}
