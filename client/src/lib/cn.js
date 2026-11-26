/**
 * Joins class names. Accepts strings, arrays, and { className: boolean } objects.
 * Note: it does NOT resolve Tailwind conflicts — pass additive classes via
 * `className`, or use the `!` modifier (e.g. `!px-2`) when you must override.
 */
export function cn(...inputs) {
  const out = [];
  for (const input of inputs) {
    if (!input) continue;
    if (typeof input === 'string' || typeof input === 'number') {
      out.push(input);
    } else if (Array.isArray(input)) {
      const inner = cn(...input);
      if (inner) out.push(inner);
    } else if (typeof input === 'object') {
      for (const [key, value] of Object.entries(input)) if (value) out.push(key);
    }
  }
  return out.join(' ');
}
