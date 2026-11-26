const UNITS = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };

/** "7d" → ms. A unit is required so jsonwebtoken and the cookie agree. */
export function durationToMs(value) {
  const match = /^(\d+)\s*([smhd])$/i.exec(String(value).trim());
  if (!match) throw new Error(`Invalid duration "${value}". Use a number plus s, m, h or d (e.g. 7d).`);
  return Number(match[1]) * UNITS[match[2].toLowerCase()];
}
