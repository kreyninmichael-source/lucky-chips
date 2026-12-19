/* Lucky Chips: username and password rules. No screen code.
   Usernames: 3 to 12 letters and numbers, not case sensitive, no bad words, no duplicates
   (duplicates are blocked by Firebase itself, because every username becomes one login address).
   Passwords: at least 8 characters. They are never stored by the game: Firebase handles them. */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 12;
export const PASSWORD_MIN = 8;

// The blocked words are stored in ROT13 (letters shifted by 13) so the code isn't full of them.
const rot13 = s => s.replace(/[a-z]/g, c => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
// Blocked anywhere inside a username.
const CONTAINS = ['shpx', 'fuvg', 'ovgpu', 'phag', 'avtt', 'sntt', 'ergneq', 'encvfg', 'juber', 'fyhg', 'chffl',
  'cravf', 'intvan', 'nffubyr', 'onfgneq', 'jnaxre', 'gjng', 'cbea', 'uvgyre', 'anmv', 'zbyrfg', 'genaal', 'qvyqb',
  'wvmm', 'xxx', 'xvyylbhefrys', 'crqbcuvy'].map(rot13);
// Blocked only as the whole username (short words that hide inside normal names, like "class").
const EXACT = ['nff', 'frk', 'phz', 'gvg', 'gvgf', 'ubr', 'snt', 'xvxr', 'fcvp', 'puvax', 'pbba', 'encr', 'nany', 'obbo',
  'obbof', 'ahqr', 'ahqrf', 'ubeal', 'nefr', 'cvff', 'penc', 'qnza', 'uryy', 'sneg', 'cbbc', 'qlxr', 'avt', 'pbpx',
  'qvpx', 'xlf', 'crqb', 'jnax', 'pbpxf', 'qvpxf'].map(rot13);

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };
const unleet = s => s.replace(/[0-9]/g, d => LEET[d] || d);
const squash = s => s.replace(/(.)\1+/g, '$1'); // "fuuuun" -> "fun"

// The version used for logging in and checking duplicates.
export const normalizeUsername = name => String(name || '').trim().toLowerCase();

export function hasBadWord(name) {
  const lower = normalizeUsername(name);
  const forms = new Set([lower, unleet(lower), squash(unleet(lower))]);
  for (const f of forms) {
    if (EXACT.includes(f)) return true;
    if (CONTAINS.some(w => f.includes(w))) return true;
  }
  return false;
}

// Returns an error message, or null if the username is fine.
export function usernameError(name) {
  const n = String(name || '').trim();
  if (n.length < USERNAME_MIN) return `Usernames need at least ${USERNAME_MIN} characters.`;
  if (n.length > USERNAME_MAX) return `Usernames can be at most ${USERNAME_MAX} characters.`;
  if (!/^[A-Za-z0-9]+$/.test(n)) return 'Use only letters and numbers (no spaces or symbols).';
  if (hasBadWord(n)) return 'Please pick a different username.';
  return null;
}

const COMMON = ['password', 'password1', '12345678', '123456789', '1234567890', 'qwertyui', 'qwerty123', 'iloveyou',
  '11111111', '00000000', 'abcdefgh', 'abc12345', 'letmein1', 'football', 'baseball', 'welcome1', 'sunshine',
  'princess', 'dragon12', 'monkey12', 'luckychips'];

// Returns an error message, or null if the password is allowed.
export function passwordError(pw, confirm) {
  if (String(pw || '').length < PASSWORD_MIN) return `Passwords need at least ${PASSWORD_MIN} characters.`;
  if (confirm !== undefined && pw !== confirm) return "The two passwords don't match.";
  return null;
}

// Strength 0 to 4 with a label, for the meter under the password box.
export function passwordStrength(pw) {
  const s = String(pw || '');
  if (!s) return { score: 0, label: '' };
  if (s.length < PASSWORD_MIN) return { score: 0, label: 'Too short' };
  if (COMMON.includes(s.toLowerCase()) || /^(.)\1+$/.test(s)) return { score: 1, label: 'Too easy to guess' };
  let score = 1;
  if (s.length >= 12) score++;
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(r => r.test(s)).length;
  if (kinds >= 2) score++;
  if (kinds >= 3 || (kinds >= 2 && s.length >= 14)) score++;
  score = Math.min(4, score);
  return { score, label: ['Too short', 'Weak', 'OK', 'Good', 'Strong'][score] };
}
