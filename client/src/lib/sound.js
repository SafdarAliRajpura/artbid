/**
 * Auction-room sound design, synthesised with the Web Audio API (no audio files to download).
 * OFF by default; the visitor turns it on in the auction room and the choice is remembered.
 * Browsers only allow audio after a user gesture, which the toggle click provides.
 */
const STORAGE_KEY = 'artbid_sound';
let context = null;

export function soundEnabled() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function setSoundEnabled(on) {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* storage unavailable: applies for this visit only */
  }
  if (on) audio(); // create/resume the context inside the click that enabled it
}

function audio() {
  if (typeof window === 'undefined' || !(window.AudioContext || window.webkitAudioContext)) return null;
  context ??= new (window.AudioContext || window.webkitAudioContext)();
  if (context.state === 'suspended') context.resume();
  return context;
}

/** One soft enveloped tone. */
function tone(ctx, { freq, start = 0, duration = 0.25, type = 'sine', gain = 0.12, slideTo }) {
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

const play = (fn) => {
  if (!soundEnabled()) return;
  const ctx = audio();
  if (ctx) fn(ctx);
};

/** Your bid landed: a bright two-note chime. */
export const playBidPlaced = () =>
  play((ctx) => {
    tone(ctx, { freq: 880, duration: 0.22, type: 'triangle' });
    tone(ctx, { freq: 1318.5, start: 0.11, duration: 0.35, type: 'triangle' });
  });

/** You've been outbid: a low, falling note. */
export const playOutbid = () => play((ctx) => tone(ctx, { freq: 330, slideTo: 220, duration: 0.4, type: 'sine', gain: 0.14 }));

/** Final seconds: a soft clock tick. */
export const playTick = () => play((ctx) => tone(ctx, { freq: 1600, duration: 0.05, type: 'square', gain: 0.03 }));

/** The auction closed: a wooden gavel knock, twice. */
export const playGavel = () =>
  play((ctx) => {
    tone(ctx, { freq: 180, slideTo: 90, duration: 0.18, type: 'triangle', gain: 0.25 });
    tone(ctx, { freq: 180, slideTo: 90, start: 0.22, duration: 0.24, type: 'triangle', gain: 0.25 });
  });
