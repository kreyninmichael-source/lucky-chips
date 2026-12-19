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
  slots: { name: 'Slots', desc: '3 reels · Jackpot pays 200×', bg: '#3a1c7a', glow: '#FFC83D' },
  blackjack: { name: 'Blackjack', desc: 'Beat the dealer · Split pairs', bg: '#12704a', glow: '#2EE59D' },
  roulette: { name: 'Roulette', desc: 'European wheel · 35 to 1', bg: '#5c1730', glow: '#FF4D6D' },
  plinko: { name: 'Plinko', desc: 'Drop the ball · Up to 1,000×', bg: '#123a73', glow: '#4FA8FF' },
  mines: { name: 'Mines', desc: 'Find gems, dodge mines', bg: '#2a1f6b', glow: '#9B5CFF' },
  crash: { name: 'Crash', desc: 'Cash out before it crashes', bg: '#3d1a24', glow: '#FF8A3D' },
};
export const NEW_GAMES = ['plinko', 'mines', 'crash'];
