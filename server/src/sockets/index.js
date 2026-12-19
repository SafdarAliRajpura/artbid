import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { Auction, User, isRevoked } from '../models/index.js';
import { verifyToken } from '../utils/jwt.js';
import { ROLES } from '../config/constants.js';
import { BIDDER_PUBLIC_FIELDS, bidderAlias, publicBidder } from '../utils/bidderAlias.js';
import { auctionEvents, AUCTION_EVENTS } from '../services/auctionEvents.js';
import { adminFeed } from '../services/adminFeed.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const LOBBY = 'lobby';
/** A browser tab only ever watches a handful of auctions at once. */
export const MAX_AUCTION_ROOMS = 10;
const JOIN_WINDOW_MS = 10_000;
const JOINS_PER_WINDOW = 20;
export const ACTIVITY_THROTTLE_MS = 3000;
export const auctionRoom = (id) => `auction:${id}`;
export const userRoom = (id) => `user:${id}`;
/** Signed-in admins only: the dashboard's live feed. */
export const ADMIN_ROOM = 'admin';

let io = null;
let broadcastsRegistered = false;

export const getIO = () => io;

/** Drops every open connection of one account (it was just deactivated). */
export function disconnectUser(userId) {
  io?.in(userRoom(userId)).disconnectSockets(true);
}

/** How many people are watching each auction right now (for the admin Live floor). */
export function viewerCounts(auctionIds) {
  return Object.fromEntries(auctionIds.map((id) => [String(id), io?.sockets.adapter.rooms.get(auctionRoom(id))?.size ?? 0]));
}

function readCookie(header = '', name) {
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/**
 * Same-origin (dev): the httpOnly cookie arrives with the handshake.
 * Cross-origin (production): the client sends a short-lived socket token in handshake.auth.
 */
async function identify(socket) {
  const token = readCookie(socket.handshake.headers.cookie, env.cookieName) || socket.handshake.auth?.token;
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    // A signed-out session (or a socket token minted from one) must not reconnect
    if ((await isRevoked(payload.jti)) || (await isRevoked(payload.sid))) return null;
    const user = await User.findById(payload.sub).select('name role avatarUrl isActive passwordChangedAt');
    if (!user?.isActive || user.issuedBeforePasswordChange(payload.iat)) return null;
    return user;
  } catch {
    return null;
  }
}

/** Calls a Socket.IO acknowledgement only if the client actually sent a callback. */
function reply(ack, data) {
  if (typeof ack === 'function') ack(data);
}

/**
 * Registers a handler that can never take the process down: Socket.IO runs handlers
 * outside any request context, so a thrown error (sync or async) would be uncaught.
 */
function on(socket, event, handler) {
  socket.on(event, (...args) => {
    try {
      const result = handler(...args);
      if (result && typeof result.catch === 'function') {
        result.catch((err) => console.error(`✖ Socket handler "${event}" failed:`, err.message));
      }
    } catch (err) {
      console.error(`✖ Socket handler "${event}" failed:`, err.message);
    }
  });
}

/** Sliding-window limiter for room joins on one socket. */
function joinThrottle() {
  let windowStart = Date.now();
  let count = 0;
  return () => {
    const now = Date.now();
    if (now - windowStart > JOIN_WINDOW_MS) {
      windowStart = now;
      count = 0;
    }
    count += 1;
    return count <= JOINS_PER_WINDOW;
  };
}

/** Bidders are broadcast by display name with a per-auction id (see utils/bidderAlias.js). */
function summarize(auction) {
  return {
    auctionId: String(auction._id),
    status: auction.status,
    currentPrice: auction.currentPrice,
    nextMinBid: auction.nextMinBid,
    bidCount: auction.bidCount,
    startTime: auction.startTime,
    endTime: auction.endTime,
    highestBidderId: bidderAlias(auction._id, auction.highestBidder),
  };
}

function broadcastViewers(auctionId) {
  const count = io.sockets.adapter.rooms.get(auctionRoom(auctionId))?.size ?? 0;
  io.to(auctionRoom(auctionId)).emit('auction:viewers', { auctionId, count });
}

function toRoomAndLobby(event, payload) {
  io.to(auctionRoom(payload.auctionId)).emit(event, payload);
  io.to(LOBBY).emit('lobby:update', payload);
}

function registerBroadcasts() {
  if (broadcastsRegistered) return;
  broadcastsRegistered = true;

  auctionEvents.on(AUCTION_EVENTS.BID_PLACED, ({ auction, bid, bidder }) => {
    const leader = publicBidder(auction._id, bidder);
    toRoomAndLobby('auction:bid', {
      ...summarize(auction),
      highestBidder: leader,
      bid: { id: String(bid._id), amount: bid.amount, createdAt: bid.createdAt, bidder: leader },
    });
  });

  auctionEvents.on(AUCTION_EVENTS.EXTENDED, ({ auction }) => toRoomAndLobby('auction:extended', summarize(auction)));

  for (const name of [AUCTION_EVENTS.STARTED, AUCTION_EVENTS.CANCELLED]) {
    auctionEvents.on(name, ({ auction }) => toRoomAndLobby('auction:status', summarize(auction)));
  }

  auctionEvents.on(AUCTION_EVENTS.ENDED, async ({ auction }) => {
    // the closing service only knows the winner's id: look up their display name
    let winner = auction.winner;
    if (winner && !winner.name) {
      winner = (await User.findById(winner).select(BIDDER_PUBLIC_FIELDS).lean().catch(() => null)) ?? winner;
    }
    toRoomAndLobby('auction:ended', { ...summarize(auction), winner: publicBidder(auction._id, winner) });
  });

  adminFeed.on('activity', (item) => io.to(ADMIN_ROOM).emit('admin:activity', item));
  adminFeed.on('auction', (summary) => io.to(ADMIN_ROOM).emit('admin:auction', summary));
}

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.clientUrls, credentials: true },
    pingInterval: 20_000,
    pingTimeout: 20_000,
  });

  io.use(async (socket, next) => {
    socket.data.user = await identify(socket);
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (user) socket.join(userRoom(user._id));
    if (user?.role === ROLES.ADMIN) socket.join(ADMIN_ROOM);

    const allowJoin = joinThrottle();

    on(socket, 'auction:join', async (payload, ack) => {
      const auctionId = typeof payload?.auctionId === 'string' ? payload.auctionId : '';
      if (!OBJECT_ID.test(auctionId) || !allowJoin()) return reply(ack, { ok: false });

      const joined = [...socket.rooms].filter((room) => room.startsWith('auction:'));
      if (!joined.includes(auctionRoom(auctionId)) && joined.length >= MAX_AUCTION_ROOMS) {
        return reply(ack, { ok: false, reason: 'too_many_rooms' });
      }
      if (!(await Auction.exists({ _id: auctionId }))) return reply(ack, { ok: false, reason: 'not_found' });

      socket.join(auctionRoom(auctionId));
      broadcastViewers(auctionId);
      reply(ack, { ok: true, serverTime: Date.now() });
    });

    on(socket, 'auction:leave', (payload) => {
      const auctionId = typeof payload?.auctionId === 'string' ? payload.auctionId : '';
      if (!OBJECT_ID.test(auctionId) || !socket.rooms.has(auctionRoom(auctionId))) return;
      socket.leave(auctionRoom(auctionId));
      broadcastViewers(auctionId);
    });

    on(socket, 'lobby:join', () => socket.join(LOBBY));
    on(socket, 'lobby:leave', () => socket.leave(LOBBY));

    // "Someone is placing a bid…": a signed-in collector started typing a bid. Re-broadcast to
    // the other watchers of that room only, anonymously, at most once per few seconds per socket.
    let lastActivityAt = 0;
    on(socket, 'auction:typing', (payload) => {
      const auctionId = typeof payload?.auctionId === 'string' ? payload.auctionId : '';
      if (socket.data.user?.role !== ROLES.BIDDER) return;
      if (!OBJECT_ID.test(auctionId) || !socket.rooms.has(auctionRoom(auctionId))) return;
      const now = Date.now();
      if (now - lastActivityAt < ACTIVITY_THROTTLE_MS) return;
      lastActivityAt = now;
      socket.to(auctionRoom(auctionId)).emit('auction:activity', { auctionId });
    });

    socket.on('disconnecting', () => {
      const rooms = [...socket.rooms].filter((room) => room.startsWith('auction:'));
      setImmediate(() => rooms.forEach((room) => broadcastViewers(room.slice('auction:'.length))));
    });
  });

  registerBroadcasts();
  console.log('✔ Socket.IO ready');
  return io;
}
