/* Lucky Chips: the game tile pictures on the Play tab, drawn in code (SVG). */

const chip = (cx, cy, r, color, stripe = '#fff') => `
  <g transform="translate(${cx} ${cy})">
    <circle r="${r}" fill="${color}"/>
    ${[0, 60, 120, 180, 240, 300].map(a => `<rect x="${-r * 0.13}" y="${-r}" width="${r * 0.26}" height="${r * 0.3}" fill="${stripe}" transform="rotate(${a})"/>`).join('')}
    <circle r="${r * 0.62}" fill="${color}" stroke="${stripe}" stroke-width="${r * 0.08}"/>
  </g>`;

export const ART = {
  slots: `
    <svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="150" fill="#3a1c7a"/>
      <circle cx="40" cy="25" r="60" fill="#5b34b8" opacity=".5"/>
      <rect x="30" y="22" width="140" height="108" rx="16" fill="#FFC83D"/>
      <rect x="38" y="30" width="124" height="22" rx="8" fill="#14122E"/>
      <text x="100" y="47" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="16" fill="#FFC83D">777</text>
      <rect x="40" y="60" width="120" height="56" rx="10" fill="#14122E"/>
      ${[0, 1, 2].map(i => `<rect x="${46 + i * 38}" y="65" width="32" height="46" rx="6" fill="#fff"/>
        <text x="${62 + i * 38}" y="98" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="28" fill="#E53935" stroke="#FFC83D" stroke-width="1.5">7</text>`).join('')}
      <rect x="40" y="86" width="120" height="3" fill="#FF4FD8" opacity=".8"/>
      <rect x="172" y="50" width="8" height="40" rx="4" fill="#B8B3E0"/>
      <circle cx="176" cy="46" r="9" fill="#FF4D6D"/>
    </svg>`,
  blackjack: `
    <svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="150" fill="#12704a"/>
      <ellipse cx="100" cy="160" rx="140" ry="70" fill="#0a4a31"/>
      <g transform="rotate(-14 80 80)">
        <rect x="48" y="30" width="62" height="88" rx="9" fill="#fff" stroke="#14122E" stroke-width="2"/>
        <text x="58" y="52" font-family="Lilita One, sans-serif" font-size="20" fill="#E53935">A</text>
        <path d="M79 70c-8-10-20-2-12 8l12 12 12-12c8-10-4-18-12-8z" fill="#E53935"/>
      </g>
      <g transform="rotate(12 120 80)">
        <rect x="92" y="28" width="62" height="88" rx="9" fill="#fff" stroke="#14122E" stroke-width="2"/>
        <text x="102" y="50" font-family="Lilita One, sans-serif" font-size="20" fill="#14122E">K</text>
        <path d="M123 58l14 16c6 8-2 16-10 10l2 10h-12l2-10c-8 6-16-2-10-10z" fill="#14122E"/>
      </g>
      ${chip(160, 120, 16, '#212121', '#FFC83D')}
      ${chip(36, 122, 14, '#E53935')}
    </svg>`,
  roulette: `
    <svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="150" fill="#5c1730"/>
      <circle cx="100" cy="75" r="62" fill="#FFC83D"/>
      <circle cx="100" cy="75" r="55" fill="#3a1c10"/>
      ${Array.from({ length: 18 }, (_, i) => {
        const a0 = (i / 18) * Math.PI * 2, a1 = ((i + 1) / 18) * Math.PI * 2;
        const p = (a, r) => `${(100 + Math.cos(a) * r).toFixed(1)} ${(75 + Math.sin(a) * r).toFixed(1)}`;
        const color = i === 0 ? '#2E7D32' : i % 2 ? '#C62828' : '#1A1A1A';
        return `<path d="M${p(a0, 52)} A52 52 0 0 1 ${p(a1, 52)} L${p(a1, 30)} A30 30 0 0 0 ${p(a0, 30)} Z" fill="${color}"/>`;
      }).join('')}
      <circle cx="100" cy="75" r="28" fill="#8a5a2b"/>
      <circle cx="100" cy="75" r="10" fill="#FFC83D"/>
      <circle cx="137" cy="40" r="6" fill="#fff"/>
    </svg>`,
  plinko: `
    <svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="150" fill="#123a73"/>
      ${[0, 1, 2, 3, 4].map(r => Array.from({ length: r + 3 }, (_, i) => `<circle cx="${100 + (i - (r + 2) / 2) * 24}" cy="${22 + r * 20}" r="4" fill="#cfe6ff"/>`).join('')).join('')}
      ${['#FF4D6D', '#FF8A3D', '#FFC83D', '#4FA8FF', '#4FA8FF', '#FFC83D', '#FF8A3D', '#FF4D6D'].map((c, i) => `<rect x="${14 + i * 22}" y="124" width="19" height="16" rx="4" fill="${c}"/>`).join('')}
      <circle cx="112" cy="58" r="8" fill="#FFC83D" stroke="#fff" stroke-width="2"/>
      <path d="M100 18 Q104 34 112 50" stroke="#FFC83D" stroke-width="3" fill="none" stroke-dasharray="3 5" opacity=".7"/>
    </svg>`,
  mines: `
    <svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="150" fill="#2a1f6b"/>
      ${Array.from({ length: 12 }, (_, k) => {
        const x = 34 + (k % 4) * 34, y = 16 + Math.floor(k / 4) * 40;
        const gem = [0, 5, 6, 11].includes(k), bomb = k === 9;
        const fill = gem ? '#1f9e70' : bomb ? '#FF4D6D' : '#3B3478';
        return `<rect x="${x}" y="${y}" width="28" height="32" rx="7" fill="${fill}"/>` +
          (gem ? `<path d="M${x + 14} ${y + 7} l8 8 -8 11 -8 -11z" fill="#bfffe5"/>` : '') +
          (bomb ? `<circle cx="${x + 14}" cy="${y + 18}" r="7" fill="#14122E"/><path d="M${x + 18} ${y + 11} l4 -4" stroke="#FFC83D" stroke-width="2"/>` : '');
      }).join('')}
    </svg>`,
  crash: `
    <svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="150" fill="#3d1a24"/>
      ${[[20, 20], [60, 40], [150, 22], [176, 70], [90, 14], [40, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff" opacity=".7"/>`).join('')}
      <path d="M14 136 Q120 132 160 40" stroke="#FF8A3D" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M14 136 Q120 132 160 40 L160 136 Z" fill="#FF8A3D" opacity=".18"/>
      <g transform="translate(160 40) rotate(35)">
        <path d="M0 -20 C8 -10 8 6 6 12 L-6 12 C-8 6 -8 -10 0 -20z" fill="#fff"/>
        <circle cy="-4" r="4" fill="#4FA8FF"/>
        <path d="M-6 6 L-12 16 L-6 13z M6 6 L12 16 L6 13z" fill="#FF4D6D"/>
        <path d="M-4 13 L0 24 L4 13z" fill="#FFC83D"/>
      </g>
      <text x="24" y="40" font-family="Lilita One, sans-serif" font-size="26" fill="#FFC83D">2.47×</text>
    </svg>`,
};

export const GAME_INFO = {
  slots: { name: 'Slots', desc: '3 reels · Jackpot pays 210×', bg: '#3a1c7a', glow: '#FFC83D', neon: '#C7A4FF' },
  blackjack: { name: 'Blackjack', desc: 'Blackjack pays 5 to 2', bg: '#12704a', glow: '#2EE59D', neon: '#6FF2A8' },
  roulette: { name: 'Roulette', desc: 'European wheel · 35 to 1', bg: '#5c1730', glow: '#FF4D6D', neon: '#FF7A95' },
  plinko: { name: 'Plinko', desc: 'Drop the ball · Up to 1,000×', bg: '#123a73', glow: '#4FA8FF', neon: '#7FC0FF' },
  mines: { name: 'Mines', desc: 'Find gems, dodge mines', bg: '#2a1f6b', glow: '#9B5CFF', neon: '#5FF0D0' },
  crash: { name: 'Crash', desc: 'Cash out before it crashes', bg: '#3d1a24', glow: '#FF8A3D', neon: '#FFA766' },
  // World 2: the Space Station (Gems)
  dice: { name: 'Dice', desc: 'Roll under or over · up to 56×', bg: '#0c2444', glow: '#7FE3FF', neon: '#7FE3FF' },
  wheel: { name: 'Prize Wheel', desc: 'Spin for a multiplier · up to 21×', bg: '#2a1c06', glow: '#FFD36B', neon: '#FFD36B' },
  tower: { name: 'Tower', desc: 'Climb 8 floors · up to 7,348×', bg: '#1b1240', glow: '#B69CFF', neon: '#B69CFF' },
  hilo: { name: 'Hi-Lo', desc: 'Higher or lower? Keep guessing', bg: '#3a0d2a', glow: '#FF8FC7', neon: '#FF8FC7' },
};

/* Neon game icons (V3.5): glowing outlines drawn in the game's neon color (currentColor).
   The glow itself is a CSS drop-shadow on .gicon svg, so there are no ids to clash. */
const NEON = {
  slots: `<rect x="5" y="13" width="31" height="27" rx="5"/><rect x="11" y="6" width="19" height="5" rx="2.5"/>
    <rect x="9.5" y="18.5" width="22" height="14" rx="2.5"/><path d="M16.8 18.5v14M24.2 18.5v14" opacity=".55"/>
    <path d="M11.6 22.5h3.4l-2 6M19 22.5h3.4l-2 6M26.4 22.5h3.4l-2 6"/>
    <path d="M40 17v12"/><circle cx="40" cy="14" r="2.6"/><path d="M36 22h4" opacity=".55"/>`,
  blackjack: `<g transform="rotate(-12 17 25)"><rect x="7.5" y="11" width="19" height="27" rx="3.5"/><path d="M11.5 17.5v-2.5l1.5-1.5 1.5 1.5v2.5M11.5 16h3"/>
    <path d="M17 31.5c-3-2.7-5-4.3-5-6.3a2.5 2.5 0 0 1 5-1 2.5 2.5 0 0 1 5 1c0 2-2 3.6-5 6.3z"/></g>
    <g transform="rotate(12 31 25)"><rect x="21.5" y="11" width="19" height="27" rx="3.5"/><path d="M25 13.5v4.5M25 15.8l2.6-2.3M25.6 15.4l2.2 2.6"/>
    <path d="M31 21.5c3 3 5.5 4.8 5.5 7a2.4 2.4 0 0 1-4.3 1.4l.8 3h-4l.8-3a2.4 2.4 0 0 1-4.3-1.4c0-2.2 2.5-4 5.5-7z"/></g>`,
  roulette: `<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="10.5"/><circle cx="24" cy="24" r="3.4"/>
    <path d="M24 13.5V7M24 41v-6.5M13.5 24H7M41 24h-6.5M16.6 16.6l-4.6-4.6M36 36l-4.6-4.6M16.6 31.4 12 36M36 12l-4.6 4.6"/>
    <circle cx="35.5" cy="9.5" r="2.4" fill="currentColor"/>`,
  plinko: `<circle cx="24" cy="7.5" r="3.4"/>
    <g fill="currentColor" stroke="none">${[0, 1, 2, 3].map(r => Array.from({ length: r + 2 }, (_, i) => `<circle cx="${24 + (i - (r + 1) / 2) * 8}" cy="${15 + r * 6.6}" r="1.7"/>`).join('')).join('')}</g>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="${5.5 + i * 7.6}" y="39" width="6" height="4.5" rx="1.2"/>`).join('')}`,
  mines: `<path d="M8 15.5 15 9h10l7 6.5-12 15z"/><path d="M8 15.5h24M15 9l5 21.5L25 9" opacity=".6"/>
    <circle cx="31.5" cy="33" r="8"/><path d="M36.5 26.5l2.5-2.5"/><path d="M40 21.5c1.5-1.5 3-1 3.5.5" stroke-dasharray="1.5 2"/>
    <path d="M28.5 30.5a3.5 3.5 0 0 1 3-1.5" opacity=".7"/>`,
  crash: `<path d="M5 42c12 0 21-5 26-16"/><path d="M5 42c12 0 21-5 26-16V42z" fill="currentColor" stroke="none" opacity=".14"/>
    <g transform="translate(34.5 16) rotate(38)"><path d="M0-11c4.5 4 4.5 12 3.4 16h-6.8C-4.5 1-4.5-7 0-11z"/><circle cy="-3" r="2"/>
    <path d="M-3.4 2.5-7 8l3.5-1.5M3.4 2.5 7 8l-3.5-1.5"/><path d="M-1.6 7.5 0 12l1.6-4.5" opacity=".8"/></g>
    <g fill="currentColor" stroke="none"><circle cx="10" cy="10" r="1"/><circle cx="20" cy="6" r=".8"/><circle cx="43" cy="31" r="1"/><circle cx="16" cy="22" r=".8"/></g>`,
  dice: `<rect x="7" y="15" width="22" height="22" rx="5" transform="rotate(-12 18 26)"/><rect x="21" y="9" width="20" height="20" rx="5" transform="rotate(10 31 19)"/>
    <g fill="currentColor" stroke="none"><circle cx="13.5" cy="22" r="1.9"/><circle cx="18" cy="26" r="1.9"/><circle cx="22.5" cy="30" r="1.9"/>
    <circle cx="27.5" cy="15" r="1.8"/><circle cx="34.5" cy="23" r="1.8"/></g>`,
  wheel: `<circle cx="24" cy="26" r="16"/><circle cx="24" cy="26" r="4"/>
    <path d="M24 10v12M24 30v12M8 26h12M28 26h12M12.7 14.7l8.5 8.5M26.8 28.8l8.5 8.5M12.7 37.3l8.5-8.5M26.8 23.2l8.5-8.5" opacity=".7"/>
    <path d="M19.5 3.5h9L24 10z" fill="currentColor"/>`,
  tower: `<path d="M12 42V12l12-7 12 7v30z"/><path d="M12 22h24M12 32h24" opacity=".6"/>
    <rect x="16.5" y="14" width="5" height="6" rx="1"/><rect x="26.5" y="14" width="5" height="6" rx="1"/><rect x="16.5" y="24" width="5" height="6" rx="1"/>
    <rect x="26.5" y="24" width="5" height="6" rx="1" fill="currentColor"/><path d="M21 42v-6a3 3 0 0 1 6 0v6"/>`,
  hilo: `<rect x="9" y="9" width="20" height="28" rx="3.5" transform="rotate(-8 19 23)"/><path d="M14 15.5l2-4 2 4M14.6 14.3h2.8" transform="rotate(-8 19 23)"/>
    <path d="M35 10v12M31 14l4-4 4 4" /><path d="M35 38V26M31 34l4 4 4-4"/>`,
};
export const GAME_ICON = Object.fromEntries(Object.entries(NEON).map(([g, body]) => [g,
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`]));
// A neon icon in its glowing dark tile. size: 'md' (lobby list) or 'sm' (game page titles).
export const gameIcon = (g, size = 'md') => `<span class="gicon gicon-${size}" style="--gi:${GAME_INFO[g].neon}" aria-hidden="true">${GAME_ICON[g]}</span>`;

export const NEW_GAMES = ['plinko', 'mines', 'crash'];
