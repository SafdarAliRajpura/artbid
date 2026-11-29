const SESSION_KEY = 'artbid_boot_seen';
// Just long enough that a fast load doesn't flash the loader; never a deliberate wait.
const FIRST_VISIT_MIN_MS = 300;
const REPEAT_VISIT_MIN_MS = 0;
const SLOW_STATUS_MS = 3000;
const SAFETY_CAP_MS = 8000;
const REMOVE_FALLBACK_MS = 700;

let startedAt = Date.now();
let slowTimer = null;
let safetyTimer = null;
let minDelayTimer = null;
let removeTimer = null;
let dismissed = false;
let pendingDismiss = false;

/**
 * Tell the loader's progress line which milestone the app has reached
 * ('app' → bundle running, 'shell' → layout mounted, 'done' → ready). The controller lives in
 * public/boot-loader.js; without it (tests, or the script failed) this is a no-op.
 */
export function markBootStage(stage) {
  try {
    window.__artbidBoot?.mark(stage);
  } catch {
    // The loader is decoration: never let it break the app.
  }
}

function clearTimers() {
  clearTimeout(slowTimer);
  clearTimeout(safetyTimer);
  clearTimeout(minDelayTimer);
  clearTimeout(removeTimer);
  slowTimer = null;
  safetyTimer = null;
  minDelayTimer = null;
  removeTimer = null;
}

function getMinDisplayMs() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) ? REPEAT_VISIT_MIN_MS : FIRST_VISIT_MIN_MS;
  } catch {
    return FIRST_VISIT_MIN_MS;
  }
}

function markBootSeen() {
  try {
    window.sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // Ignore storage unavailability (e.g., restricted privacy mode).
  }
}

function performDismiss() {
  if (dismissed) return;
  dismissed = true;
  pendingDismiss = false;

  clearTimeout(slowTimer);
  clearTimeout(safetyTimer);
  clearTimeout(minDelayTimer);
  slowTimer = null;
  safetyTimer = null;
  minDelayTimer = null;

  markBootSeen();
  markBootStage('done'); // the line completes while the fade (delayed in CSS) begins

  const root = document.getElementById('root');
  if (root) {
    root.removeAttribute('aria-busy');
  }

  const loader = document.getElementById('boot-loader');
  if (!loader) return;

  let removed = false;
  const onDone = (event) => {
    const target = event?.target;
    if (target === loader) {
      removeLoader();
    }
  };

  function removeLoader() {
    if (removed) return;
    removed = true;
    clearTimeout(removeTimer);
    removeTimer = null;
    loader.removeEventListener('transitionend', onDone);
    loader.removeEventListener('animationend', onDone);
    loader.remove();
  }

  loader.addEventListener('transitionend', onDone);
  loader.addEventListener('animationend', onDone);
  loader.classList.add('boot-done');
  removeTimer = setTimeout(removeLoader, REMOVE_FALLBACK_MS);
}

/**
 * Starts the boot loader's slow-load message timer (3 s) and safety auto-dismiss cap (8 s).
 */
export function startBootLoaderTimers() {
  clearTimers();
  startedAt = Date.now();
  dismissed = false;
  pendingDismiss = false;
  markBootStage('app');

  slowTimer = setTimeout(() => {
    const status = document.getElementById('boot-status');
    if (status) {
      status.textContent = 'Waking up the gallery\u2026 the first visit can take a few seconds.';
    }
  }, SLOW_STATUS_MS);

  safetyTimer = setTimeout(() => {
    hideBootLoader();
  }, SAFETY_CAP_MS);
}

/**
 * Dismisses #boot-loader after guaranteeing the minimum display duration and cleans it up.
 */
export function hideBootLoader() {
  const loader = document.getElementById('boot-loader');
  if (!loader || dismissed || pendingDismiss) return;

  const elapsed = Date.now() - startedAt;
  const remaining = Math.max(0, getMinDisplayMs() - elapsed);

  if (remaining === 0) {
    performDismiss();
    return;
  }

  pendingDismiss = true;
  minDelayTimer = setTimeout(performDismiss, remaining);
}
