/* Lucky Chips: rank badge art (STEP 6). SVG shields that get fancier with each tier:
   Wood plain shield, Bronze adds a rim, Silver small wings, Gold bigger wings, Platinum a gem,
   Diamond turns the gem into a diamond, Onyx adds spikes, Emerald a glow, Ascendant a halo,
   Immortal flames, Radiant a glowing star shield with light rays.
   Stars under the shield show the division (Radiant shows its number 1 to 10).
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

const SHIELD = 'M32 9 L50 15 V31 C50 43 42 51 32 56 C22 51 14 43 14 31 V15 Z';
const STAR = (cx, cy, r) => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    p.push(`${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return p.join(' ');
};

let seq = 0;
function defs(tier, id) {
  const [main, dark] = COLOR[tier];
  return `<defs>
    <linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.35" style="stop-color:var(${main})" stop-opacity="1"/>
      <stop offset="1" stop-color="${dark}"/>
    </linearGradient>
    <radialGradient id="${id}-glow"><stop offset="0" style="stop-color:var(${main})" stop-opacity="0.8"/><stop offset="1" style="stop-color:var(${main})" stop-opacity="0"/></radialGradient>
  </defs>`;
}

// One rank badge as an <svg> string. index = rank number (0 = Wood 1). size in px.
export function rankBadge(index, { size = 28, stars = true, title = true, cls = '' } = {}) {
  const r = rankAt(index);
  const t = r.tierIndex;
  const tier = r.tier;
  // Every badge gets its own gradient ids: a badge on a hidden screen must not break the ones you can see.
  const id = `rb${++seq}`;
  const main = `var(${COLOR[tier][0]})`;
  const dark = COLOR[tier][1];
  const fill = `url(#${id}-g)`;
  const parts = [];
  const radiant = tier === 'Radiant';

  // behind the shield: rays, glow, flames, halo
  if (radiant) {
    const rays = Array.from({ length: 12 }, (_, i) => `<path d="M32 32 L${32 + Math.cos((i * Math.PI) / 6 - 0.13) * 31} ${32 + Math.sin((i * Math.PI) / 6 - 0.13) * 31} L${32 + Math.cos((i * Math.PI) / 6 + 0.13) * 31} ${32 + Math.sin((i * Math.PI) / 6 + 0.13) * 31} Z"/>`).join('');
    parts.push(`<g class="rb-rays" fill="var(--rank-radiant-aura)" opacity="0.55">${rays}</g>`);
  }
  if (t >= 7) parts.push(`<circle cx="32" cy="32" r="30" fill="url(#${id}-glow)"/>`); // Emerald+: glow
  if (t >= 9 && !radiant) {
    // Immortal: flames licking up both lower sides of the shield
    const flame = (k, c, sc) => `<path transform="translate(32 0) scale(${k} 1) translate(-32 0)" fill="${c}" d="M24 56 C${14 - sc} 52 ${8 - sc} 44 ${10 - sc} ${33 - sc} C12 39 15 41 17 41 C${14 - sc} 35 16 28 20 ${23 - sc} C20 31 24 36 24 44 Z"/>`;
    parts.push(`<g opacity="0.95">${flame(1, '#FF5A1F', 3)}${flame(-1, '#FF5A1F', 3)}${flame(1, '#FFC83D', 0)}${flame(-1, '#FFC83D', 0)}</g>`);
  }
  if (t >= 8) parts.push(`<ellipse cx="32" cy="6" rx="12" ry="3.2" fill="none" stroke="${radiant ? 'var(--rank-radiant-aura)' : '#FFF6D6'}" stroke-width="2.2" opacity="0.95"/>`); // Ascendant+: halo
  // wings: Silver small, Gold+ bigger
  if (t >= 2) {
    const big = t >= 3;
    const w = big ? 13 : 8;
    const wing = side => {
      const s = side;
      const x0 = 32 + s * 16;
      return `<path d="M${x0} 20 C${x0 + s * w} 16 ${x0 + s * (w + 3)} 24 ${x0 + s * (w - 1)} ${big ? 34 : 29} C${x0 + s * (w - 5)} ${big ? 31 : 27} ${x0 + s * 3} 30 ${x0} 30 Z" fill="${fill}" stroke="${dark}" stroke-width="1.2"/>` +
        (big ? `<path d="M${x0 + s * 3} 24 C${x0 + s * 7} 23 ${x0 + s * 9} 26 ${x0 + s * 10} 29" fill="none" stroke="${dark}" stroke-width="1" opacity="0.6"/>` : '');
    };
    parts.push(wing(-1), wing(1));
  }
  // Onyx+: spikes on top
  if (t >= 6) parts.push(`<g fill="${t === 6 ? 'var(--rank-onyx-edge)' : main}" stroke="${dark}" stroke-width="1"><path d="M20 13 L22 4 L25 11 Z"/><path d="M39 11 L42 4 L44 13 Z"/><path d="M29 9 L32 1 L35 9 Z"/></g>`);

  // the shield (Radiant: a star shield)
  if (radiant) {
    parts.push(`<polygon points="${STAR(32, 31, 22)}" fill="${fill}" stroke="#d9a400" stroke-width="1.6" stroke-linejoin="round"/>`);
    parts.push(`<polygon points="${STAR(32, 31, 13)}" fill="#FFFFFF" opacity="0.65"/>`);
  } else {
    parts.push(`<path d="${SHIELD}" fill="${fill}" stroke="${t === 6 ? 'var(--rank-onyx-edge)' : dark}" stroke-width="${t >= 1 ? 1.5 : 2}" stroke-linejoin="round"/>`);
    if (t >= 1) parts.push(`<path d="M32 13 L46 18 V31 C46 41 40 47.5 32 51.5 C24 47.5 18 41 18 31 V18 Z" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.6"/>`); // rim
    if (t === 0) parts.push(`<path d="M22 22 C27 24 37 20 42 23 M20 31 C27 33 37 29 44 32 M23 40 C28 41 36 38 41 40" fill="none" stroke="${dark}" stroke-width="1" opacity="0.45"/>`); // wood grain
    if (t === 4) parts.push(`<polygon points="32,24 38,30 32,38 26,30" fill="#E9FFFC" stroke="${dark}" stroke-width="1.2"/><polygon points="32,24 35,30 32,38" fill="#fff" opacity="0.6"/>`); // gem
    if (t >= 5) parts.push(`<g stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"><polygon points="24,27 28,22 36,22 40,27 32,40" fill="#EAF6FF"/><polyline points="24,27 40,27" fill="none"/><polyline points="28,22 30,27 32,40 34,27 36,22" fill="none" opacity="0.7"/></g>`); // diamond
    if (t <= 3) parts.push(`<path d="M32 13 L46 18 V24 C38 22 26 22 18 24 V18 Z" fill="#fff" opacity="0.18"/>`); // shine
  }

  // division: stars (Radiant: the number)
  let divEl = '';
  if (stars) {
    if (radiant) {
      divEl = `<text x="32" y="35.5" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="12" fill="#7a5600">${r.division}</text>`;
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
