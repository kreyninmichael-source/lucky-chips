/* Lucky Chips: rank badge art. Faceted crystals that get fancier with each tier (V3.5, the "Crystal" look):
   Wood a matte gem, Bronze adds a bright rim, Silver 2 side shards, Gold 4, Platinum 6 and a sparkle,
   Diamond longer shards and a brighter core, Onyx a dark gem with a crown of shards, Emerald a glow,
   Ascendant a halo, Immortal flames, Radiant a glowing gem with turning light rays.
   Stars under the gem show the division (Radiant shows its number 1 to 10).
   Colors come from the --rank-* variables in theme.css. */
import { RANKS, TIERS, rankAt } from './logic/ranks.js';

const COLOR = {
  Wood: ['--rank-wood', '#5c3a1a'],
  Bronze: ['--rank-bronze', '#7a4a1c'],
  Silver: ['--rank-silver', '#6f7a88'],
  Gold: ['--rank-gold', '#a8731a'],
  Platinum: ['--rank-platinum', '#1f8f86'],
  Diamond: ['--rank-diamond', '#1c5fb0'],
  Onyx: ['--rank-onyx', '#000000'],
  Emerald: ['--rank-emerald', '#167a43'],
  Ascendant: ['--rank-ascendant', '#5a2bb0'],
  Immortal: ['--rank-immortal', '#7d0f1e'],
  Radiant: ['--rank-radiant', '#d9a400'],
};
export const tierColor = tier => `var(${COLOR[tier][0]})`;

const CX = 32, CY = 30, R = 19; // the gem's center and size
const STAR = (cx, cy, r) => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    p.push(`${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return p.join(' ');
};
const pt = (ang, r) => [CX + Math.cos(ang) * r, CY + Math.sin(ang) * r];
const xy = ([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`;
const HEX = Array.from({ length: 6 }, (_, i) => pt(-Math.PI / 2 + (i * Math.PI) / 3, R));
const CORE = Array.from({ length: 6 }, (_, i) => pt(-Math.PI / 2 + (i * Math.PI) / 3, R * 0.56));
// Light comes from the top left: the facet facing up-left is brightest, down-right darkest.
const FACET_MIX = [['#fff', 30], [null, 0], ['dark', 45], ['dark', 25], ['#fff', 12], ['#fff', 55]];

let seq = 0;
function defs(tier, id) {
  const [main] = COLOR[tier];
  return `<defs>
    <radialGradient id="${id}-glow"><stop offset="0" style="stop-color:var(${main})" stop-opacity="0.85"/><stop offset="1" style="stop-color:var(${main})" stop-opacity="0"/></radialGradient>
  </defs>`;
}

// One rank badge as an <svg> string. index = rank number (0 = Wood 1). size in px.
export function rankBadge(index, { size = 28, stars = true, title = true, cls = '' } = {}) {
  const r = rankAt(index);
  const t = r.tierIndex;
  const tier = r.tier;
  // Every badge gets its own gradient ids: a badge on a hidden screen must not break the ones you can see.
  const id = `rb${++seq}`;
  const mainVar = `var(${COLOR[tier][0]})`;
  const dark = COLOR[tier][1];
  const radiant = tier === 'Radiant';
  const onyx = tier === 'Onyx';
  const edge = onyx ? 'var(--rank-onyx-edge)' : dark;
  // a shade of the tier color: mixed with white (lighter) or the tier's dark color (deeper)
  const shade = (w, pct) => (pct === 0 || !w ? mainVar : `color-mix(in srgb, ${mainVar} ${100 - pct}%, ${w === 'dark' ? dark : w})`);
  const parts = [];

  // behind the gem: rays, glow, flames, halo
  if (radiant) {
    const rays = Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return `<path d="M${CX} ${CY} L${xy(pt(a - 0.12, 32))} L${xy(pt(a + 0.12, 32))} Z"/>`;
    }).join('');
    parts.push(`<g class="rb-rays" fill="var(--rank-radiant-aura)" opacity="0.55">${rays}</g>`);
  }
  if (t >= 7) parts.push(`<circle cx="${CX}" cy="${CY}" r="30" fill="url(#${id}-glow)"/>`); // Emerald+: glow
  if (t >= 9 && !radiant) {
    // Immortal: flames licking up both lower sides of the gem
    const flame = (k, c, sc) => `<path transform="translate(32 0) scale(${k} 1) translate(-32 0)" fill="${c}" d="M24 54 C${14 - sc} 50 ${8 - sc} 42 ${10 - sc} ${31 - sc} C12 37 15 39 17 39 C${14 - sc} 33 16 26 20 ${21 - sc} C20 29 24 34 24 42 Z"/>`;
    parts.push(`<g opacity="0.95">${flame(1, '#FF5A1F', 3)}${flame(-1, '#FF5A1F', 3)}${flame(1, '#FFC83D', 0)}${flame(-1, '#FFC83D', 0)}</g>`);
  }
  if (t >= 8) parts.push(`<circle cx="${CX}" cy="${CY}" r="28.5" fill="none" stroke="${radiant ? 'var(--rank-radiant-aura)' : '#FFF6D6'}" stroke-width="1.3" stroke-dasharray="1.6 3" stroke-linecap="round" opacity="0.9"/>`); // Ascendant+: halo

  // shards around the gem: Silver 2, Gold 4, Platinum+ 6; Diamond+ longer
  const nShards = t >= 4 ? 6 : t === 3 ? 4 : t === 2 ? 2 : 0;
  if (nShards) {
    const angs = [180, 0, -135, -45, 135, 45].slice(0, nShards);
    const len = t >= 5 ? 11 : 8;
    const shard = deg => {
      const a = (deg * Math.PI) / 180;
      const base = R - 1;
      const side = 0.2;
      return `<polygon points="${xy(pt(a - side, base))} ${xy(pt(a, base + len))} ${xy(pt(a + side, base))} ${xy(pt(a, base - 3))}"/>`;
    };
    parts.push(`<g style="fill:${shade('#fff', 35)}" stroke="${edge}" stroke-width="1" stroke-linejoin="round">${angs.map(shard).join('')}</g>`);
  }
  // Onyx+: a crown of three tall shards on top
  if (t >= 6) {
    const crown = (deg, len) => {
      const a = (deg * Math.PI) / 180;
      return `<polygon points="${xy(pt(a - 0.13, R - 2))} ${xy(pt(a, R + len))} ${xy(pt(a + 0.13, R - 2))}"/>`;
    };
    parts.push(`<g style="fill:${onyx ? 'var(--rank-onyx-edge)' : shade('#fff', 45)}" stroke="${edge}" stroke-width="1" stroke-linejoin="round">${crown(-90, 12)}${crown(-118, 8)}${crown(-62, 8)}</g>`);
  }

  // the gem: six outer facets, six core facets, a bright table and a shine
  HEX.forEach((p, i) => {
    const q = HEX[(i + 1) % 6], a = CORE[i], b = CORE[(i + 1) % 6];
    const [w, pct] = FACET_MIX[i];
    const matte = t === 0 ? Math.round(pct * 0.5) : pct; // Wood: a softer, matte look
    parts.push(`<polygon points="${xy(p)} ${xy(q)} ${xy(b)} ${xy(a)}" style="fill:${shade(w, matte)}"/>`);
  });
  CORE.forEach((p, i) => {
    const q = CORE[(i + 1) % 6];
    const k = t >= 5 ? (i % 2 ? 40 : 65) : (i % 2 ? 18 : 40);
    parts.push(`<polygon points="${CX},${CY} ${xy(p)} ${xy(q)}" style="fill:${shade('#fff', k)}"/>`);
  });
  parts.push(`<polygon points="${HEX.map(xy).join(' ')}" fill="none" stroke="${edge}" stroke-width="${t >= 1 ? 1.4 : 1.8}" stroke-linejoin="round"/>`);
  parts.push(`<polygon points="${CORE.map(xy).join(' ')}" fill="none" stroke="${edge}" stroke-width="0.7" stroke-opacity="0.55" stroke-linejoin="round"/>`);
  if (t >= 1) parts.push(`<polygon points="${HEX.map(p => xy([CX + (p[0] - CX) * 0.9, CY + (p[1] - CY) * 0.9])).join(' ')}" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="1" stroke-linejoin="round"/>`); // bright rim
  parts.push(`<path d="M${xy(pt(-2.45, R * 0.8))} L${xy(pt(-1.75, R * 0.82))}" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.75"/>`); // shine
  if (t >= 4 && !radiant) parts.push(`<path d="M${CX + 7} ${CY - 13} l1.2 3.3 3.3 1.2 -3.3 1.2 -1.2 3.3 -1.2 -3.3 -3.3 -1.2 3.3 -1.2z" fill="#fff" opacity="0.95"/>`); // sparkle

  // division: stars (Radiant: the number)
  let divEl = '';
  if (stars) {
    if (radiant) {
      divEl = `<text x="${CX}" y="${CY + 4.5}" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="12" fill="#7a5600">${r.division}</text>`;
    } else {
      const n = r.division;
      const gap = 7.2;
      const x0 = 32 - ((n - 1) * gap) / 2;
      divEl = `<g class="rb-stars">${Array.from({ length: n }, (_, i) => `<polygon points="${STAR(x0 + i * gap, 60, 3.6)}" fill="#FFE27A" stroke="#7a5600" stroke-width="0.7"/>`).join('')}</g>`;
    }
  }
  const label = title ? `<title>${r.name}</title>` : '';
  return `<svg class="rank-badge rb-t${t} ${cls}" data-rank="${index}" viewBox="-2 -3 68 68" width="${size}" height="${size}" role="img" aria-label="${r.name}">${label}${defs(tier, id)}${parts.join('')}${divEl}</svg>`;
}

// A tier's badge for collections (the division 1 badge, without stars).
export const tierBadge = (tier, opts = {}) => rankBadge(RANKS.findIndex(r => r.tier === tier), { stars: false, ...opts });
export { TIERS };
