/** Pure helpers for the 3D saleroom (kept out of the three.js scene so they're testable). */

export const ROOM = { width: 14, depth: 19, height: 6.2, stageZ: -6.2, stageDepth: 3.4, stageHeight: 0.4 };
export const SEATING = { rows: 6, cols: 10, aisleAfter: 4, spacingX: 0.95, spacingZ: 1.15, firstRowZ: -2.6 };

/** Every seat's floor position: rows of theatre seats facing the stage, with a centre aisle. */
export function seatPositions({ rows, cols, aisleAfter, spacingX, spacingZ, firstRowZ } = SEATING) {
  const seats = [];
  const aisle = spacingX * 1.2;
  const width = (cols - 1) * spacingX + aisle;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -width / 2 + c * spacingX + (c > aisleAfter ? aisle : 0);
      seats.push({ x, z: firstRowZ + r * spacingZ, row: r, col: c });
    }
  }
  return seats;
}

/** A stable seat per bidder id, so the same collector always bids from the same chair. */
export function seatFor(bidderId, seatCount, reserved = []) {
  const key = String(bidderId ?? 'anonymous');
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let seat = Math.abs(hash) % seatCount;
  for (let tries = 0; reserved.includes(seat) && tries < seatCount; tries++) seat = (seat + 1) % seatCount;
  return seat;
}

/** What's painted on a bidder's paddle: initials for a name ("Aisha Khan" → "AK"), or the code of a "Bidder 2DDB" fallback. */
export function paddleNumber(name) {
  if (!name) return '—';
  const code = String(name).match(/^Bidder\s+([A-Z0-9]{3,5})$/i);
  if (code) return code[1].toUpperCase();
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  const initials = words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0].slice(0, 2);
  return initials.toUpperCase();
}

/** "1d 15:20" for a day or more, "02:01:55" for hours, "4:07" under an hour, "0:00" when done. */
export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86400);
  const pad2 = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad2(Math.floor((total % 86400) / 3600))}:${pad2(Math.floor((total % 3600) / 60))}`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** What the big screen shows for each auction state. */
export function screenState({ status, startTime, endTime, bidCount, now }) {
  if (status === 'scheduled') return { label: 'OPENS IN', clock: formatClock(new Date(startTime) - now), urgent: false };
  if (status === 'live') {
    const left = new Date(endTime) - now;
    return { label: 'ENDS IN', clock: formatClock(left), urgent: left <= 60_000 };
  }
  if (status === 'ended') return { label: bidCount > 0 ? 'SOLD' : 'NO SALE', clock: '', urgent: false };
  return { label: 'CANCELLED', clock: '', urgent: false };
}

export const easeOutBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
