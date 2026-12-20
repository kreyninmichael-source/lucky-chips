/* Lucky Chips: the glowing level dial (V3.5). 24 segments around the level number light up
   one after another as XP fills; the next segment pulses softly; at max level they all turn gold. */
export const TICKS = 24;

export const dialSvg = () => `<svg class="dial" viewBox="0 0 44 44" aria-hidden="true">${Array.from({ length: TICKS }, (_, i) =>
  `<rect class="dial-tick" x="20.7" y="1.2" width="2.6" height="6.6" rx="1.3" transform="rotate(${(i * 360) / TICKS} 22 22)" style="transition-delay:${i * 14}ms"/>`).join('')}</svg>`;

// frac = 0..1 of the way to the next level. max = at the level cap.
export function setDial(svg, frac, max) {
  if (!svg) return;
  const n = max ? TICKS : Math.max(0, Math.min(TICKS, Math.floor(frac * TICKS + 1e-9)));
  svg.querySelectorAll('.dial-tick').forEach((t, i) => {
    t.classList.toggle('on', i < n);
    t.classList.toggle('next', !max && i === n);
  });
  svg.classList.toggle('max', !!max);
}
