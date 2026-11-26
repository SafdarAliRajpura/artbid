import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { verifyToken } from '../utils/jwt.js';
import { auctionEvents, AUCTION_EVENTS } from '../services/auctionEvents.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const LOBBY = 'lobby';
export const auctionRoom = (id) => `auction:${id}`;
export const userRoom = (id) => `user:${id}`;

let io = null;
let broadcastsRegistered = false;

export const getIO = () => io;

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
    const user = await User.findById(payload.sub).select('name role avatarUrl isActive');
    return user?.isActive ? user : null;
  } catch {
    return null;
  }
}

const publicUser = (user) =>
  user ? { id: String(user._id), name: user.name, avatarUrl: user.avatarUrl ?? '' } : null;

function summarize(auction) {
  return {
    auctionId: String(auction._id),
    status: auction.status,
    currentPrice: auction.currentPrice,
    nextMinBid: auction.nextMinBid,
    bidCount: auction.bidCount,
    startTime: auction.startTime,
    endTime: auction.endTime,
    highestBidderId: auction.highestBidder ? String(auction.highestBidder) : null,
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
    const leader = publicUser(bidder);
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
    try {
      const winner = auction.winner ? await User.findById(auction.winner).select('name avatarUrl') : null;
      toRoomAndLobby('auction:ended', { ...summarize(auction), winner: publicUser(winner) });
    } catch (err) {
      console.error('✖ Socket broadcast (ended) failed:', err.message);
    }
  });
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

    socket.on('auction:join', (payload, ack) => {
      const auctionId = payload?.auctionId;
      if (!OBJECT_ID.test(String(auctionId))) return ack?.({ ok: false });
      socket.join(auctionRoom(auctionId));
      broadcastViewers(auctionId);
      ack?.({ ok: true, serverTime: Date.now() });
    });

    socket.on('auction:leave', (payload) => {
      const auctionId = payload?.auctionId;
      if (!OBJECT_ID.test(String(auctionId))) return;
      socket.leave(auctionRoom(auctionId));
      broadcastViewers(auctionId);
    });

    socket.on('lobby:join', () => socket.join(LOBBY));
    socket.on('lobby:leave', () => socket.leave(LOBBY));

    socket.on('disconnecting', () => {
      const rooms = [...socket.rooms].filter((room) => room.startsWith('auction:'));
      setImmediate(() => rooms.forEach((room) => broadcastViewers(room.slice('auction:'.length))));
    });
  });

  registerBroadcasts();
  console.log('✔ Socket.IO ready');
  return io;
}
