/** Pure helpers for the 3D membership card on the sign-in / sign-up pages. */

/** 0–4: how strong a password looks (a hint for the card's glow, not a security check). */
export function passwordStrength(password = '') {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/i.test(password) && /\d/.test(password)) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score++;
  return score;
}

/** A stable, friendly member number from the email (or name): "AB·2026·7F3A". */
export function memberNumber(seed = '', year = new Date().getFullYear()) {
  const key = String(seed).trim().toLowerCase();
  if (!key) return `AB·${year}·————`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `AB·${year}·${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(-4)}`;
}

/** Which side of the card a page shows: sign in is the front, sign up the back. */
export const sideFor = (pathname = '') => (pathname.startsWith('/register') ? 'back' : 'front');

/** Keep long text inside the card: "a-very-long@email…". */
export function fitText(text = '', max = 30) {
  const value = String(text).trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}
