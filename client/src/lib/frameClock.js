/**
 * Seconds between animation frames, for the three.js scenes (replaces THREE.Clock, which
 * three.js has deprecated). The first call after a pause returns 0, never a huge jump.
 */
export class FrameClock {
  last = null;

  getDelta() {
    const now = performance.now();
    const delta = this.last == null ? 0 : (now - this.last) / 1000;
    this.last = now;
    return delta;
  }

  /** Forget the last frame (call when a paused loop starts again). */
  reset() {
    this.last = null;
  }
}
