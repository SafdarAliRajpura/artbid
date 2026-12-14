const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Radio-group keyboard pattern: the option index a key press moves to (arrows wrap around,
 * Home/End jump to the ends), or null for any other key.
 */
export function radioKeyTarget(key, index, count) {
  if (!count) return null;
  if (key in STEP) return (index + STEP[key] + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}
