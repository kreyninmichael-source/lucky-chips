/* Lucky Chips: chip math with BigInt (no upper limit) and $ formatting.
   1 chip = $1. Chips are fake and can never be bought or cashed out. */

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc',
  'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod', 'Vg'];

// Turn a number, numeric string or BigInt into a whole BigInt (rounded down).
export function big(x) {
  if (typeof x === 'bigint') return x;
  if (typeof x === 'number') {
    if (!Number.isFinite(x)) return 0n;
    return BigInt(Math.trunc(x));
  }
  if (typeof x === 'string') {
    const s = x.trim();
    if (/^-?\d+$/.test(s)) return BigInt(s);
    const n = Number(s);
    return Number.isFinite(n) ? BigInt(Math.trunc(n)) : 0n;
  }
  return 0n;
}

// Is this a valid whole BigInt that is at least `min`?
export const isWhole = (x, min = 0n) => typeof x === 'bigint' && x >= min;

export const minBig = (a, b) => (a < b ? a : b);
export const maxBig = (a, b) => (a > b ? a : b);

// Multiply by a decimal like 1.5 or 0.4 exactly to 4 decimal places, rounded down.
export function mulDecimal(amount, multiplier) {
  const bp = BigInt(Math.round(multiplier * 10000));
  return (amount * bp) / 10000n;
}

// amount x num / den, rounded down.
export const mulRatio = (amount, num, den) => (amount * big(num)) / big(den);

// `pct` percent of amount (pct can have up to 2 decimals), rounded down.
export const percentOf = (amount, pct) => (amount * BigInt(Math.round(pct * 100))) / 10000n;

// Approximate log10 for any size of BigInt (for XP math). log10(0) is treated as 0.
export function log10(x) {
  if (x <= 0n) return 0;
  const s = x.toString();
  if (s.length <= 15) return Math.log10(Number(s));
  const head = Number(s.slice(0, 15));
  return Math.log10(head) + (s.length - 15);
}

// Approximate plain number (loses accuracy above ~9 quadrillion). Only for sorting and charts.
export const approx = x => Number(x);

// Full amount: $1,234,567
export function fmtFull(x) {
  const b = big(x);
  const neg = b < 0n;
  const digits = (neg ? -b : b).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-$' : '$') + digits;
}

// Short amount: $999, $1.2K, $3.4M, $5.6B, $7.8T, $1.2Qa, $1.2Qi ...
// Rounded DOWN so it never shows more than the player has.
export function fmtShort(x) {
  const b = big(x);
  const neg = b < 0n;
  const s = (neg ? -b : b).toString();
  const sign = neg ? '-$' : '$';
  if (s.length <= 3) return sign + s;
  const group = Math.floor((s.length - 1) / 3);
  const intLen = s.length - group * 3;
  const intPart = s.slice(0, intLen);
  const dec = s[intLen];
  const unit = UNITS[group];
  const num = dec === '0' ? intPart : `${intPart}.${dec}`;
  if (unit !== undefined) return sign + num + unit;
  // Beyond the named units: scientific style, e.g. $1.2e66
  return `${sign}${s[0]}.${s[1]}e${s.length - 1}`;
}

// Plain short number without the $ sign (for chip labels like "10K").
export const fmtShortPlain = x => fmtShort(x).replace('$', '');

// JSON helpers: BigInt values are saved as {"$n":"123"} and restored on load.
export function toJSON(value) {
  return JSON.stringify(value, (k, v) => (typeof v === 'bigint' ? { $n: v.toString() } : v));
}
export function fromJSON(text) {
  return JSON.parse(text, (k, v) =>
    v && typeof v === 'object' && !Array.isArray(v) && typeof v.$n === 'string' && Object.keys(v).length === 1
      ? big(v.$n)
      : v);
}
