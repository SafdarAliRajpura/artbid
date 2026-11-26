import { EventEmitter } from 'node:events';

export const AUCTION_EVENTS = Object.freeze({
  CREATED: 'auction:created',
  STARTED: 'auction:started',
  BID_PLACED: 'auction:bid',
  EXTENDED: 'auction:extended',
  ENDED: 'auction:ended',
  CANCELLED: 'auction:cancelled',
});

/**
 * In-process event bus. The engine emits; Part 7 (Socket.IO) and Part 8 (notifications) listen.
 * Listeners must handle their own errors (wrap async work in try/catch).
 */
export const auctionEvents = new EventEmitter();
auctionEvents.setMaxListeners(50);

export function emitAuctionEvent(name, payload) {
  try {
    auctionEvents.emit(name, payload);
  } catch (err) {
    console.error(`✖ Listener for ${name} failed:`, err);
  }
}
