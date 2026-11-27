/**
 * Night (default, the brand look) or Day gallery. The choice is stored per browser and applied
 * as <html data-theme="…"> before the first render, so the page never flashes the wrong theme.
 */
export const THEMES = ['night', 'day'];
const STORAGE_KEY = 'artbid_theme';
const META_COLORS = { night: '#0b0b0d', day: '#f6f2ea' };

export function readTheme() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return THEMES.includes(stored) ? stored : 'night';
  } catch {
    return 'night';
  }
}

export function applyTheme(theme) {
  const value = THEMES.includes(theme) ? theme : 'night';
  document.documentElement.dataset.theme = value;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[value]);
  return value;
}

export function saveTheme(theme) {
  const value = applyTheme(theme);
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* storage unavailable: the theme still applies for this visit */
  }
  return value;
}
