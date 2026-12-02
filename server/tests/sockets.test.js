import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as connect } from 'socket.io-client';
import { initSocket, MAX_AUCTION_ROOMS } from '../src/sockets/index.js';
import { createAuctionDoc, createUser, loginAgent } from './helpers.js';

let server;
let ioServer;
let url;

beforeAll(async () => {
  server = http.createServer();
  ioServer = initSocket(server);
  await new Promise((resolve) => server.listen(0, resolve));
  url = `http://localhost:${server.address().port}`;
});

afterAll(async () => {
  ioServer.close();
  await new Promise((resolve) => server.close(resolve));
});

function client() {
  return new Promise((resolve, reject) => {
    const socket = connect(url, { transports: ['websocket'], forceNew: true });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

const join = (socket, payload) =>
  new Promise((resolve) => socket.emit('auction:join', payload, (res) => resolve(res)));

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('socket hardening', () => {
  it('survives malformed messages that used to crash the process', async () => {
    const attacker = await client();
    // A non-function "ack" used to throw `ack is not a function` outside any try/catch.
    attacker.emit('auction:join', { auctionId: 'x' }, 'not-a-function');
    attacker.emit('auction:join', { auctionId: 'x' }, 42);
    attacker.emit('auction:join', null, {});
    attacker.emit('auction:join', { auctionId: { $gt: '' } });
    attacker.emit('auction:leave', 'garbage');
    await wait(150);

    // The server is still alive and answering.
    const probe = await client();
    expect(await join(probe, { auctionId: 'not-an-id' })).toEqual({ ok: false });
    attacker.close();
    probe.close();
  });

  it('only joins rooms for auctions that exist', async () => {
    const { user, profile } = await createUser({ role: 'artist' });
    const { auction } = await createAuctionDoc({ artist: user, profile });
    const socket = await client();

    expect(await join(socket, { auctionId: '0'.repeat(24) })).toMatchObject({ ok: false, reason: 'not_found' });
    expect(await join(socket, { auctionId: String(auction._id) })).toMatchObject({ ok: true });
    socket.close();
  });

  it('caps how many auction rooms one socket can watch', async () => {
    const { user, profile } = await createUser({ role: 'artist' });
    const auctions = [];
    for (let i = 0; i <= MAX_AUCTION_ROOMS; i++) auctions.push((await createAuctionDoc({ artist: user, profile })).auction);

    const socket = await client();
    for (const auction of auctions.slice(0, MAX_AUCTION_ROOMS)) {
      expect(await join(socket, { auctionId: String(auction._id) })).toMatchObject({ ok: true });
    }
    expect(await join(socket, { auctionId: String(auctions.at(-1)._id) })).toMatchObject({
      ok: false,
      reason: 'too_many_rooms',
    });
    socket.close();
  });

  it('throttles rapid room joins', async () => {
    const socket = await client();
    const results = [];
    for (let i = 0; i < 25; i++) results.push(await join(socket, { auctionId: 'f'.repeat(24) }));
    // The first 20 are looked up (and not found); the rest are refused without touching the DB.
    expect(results.slice(0, 20).every((r) => r.reason === 'not_found')).toBe(true);
    expect(results.slice(20).every((r) => r.ok === false && !r.reason)).toBe(true);
    socket.close();
  });
});

describe('bidding activity signal', () => {
  async function bidderSocket() {
    const { user } = await createUser();
    const agent = await loginAgent(user);
    const { body } = await agent.get('/api/auth/socket-token');
    return new Promise((resolve, reject) => {
      const socket = connect(url, { transports: ['websocket'], forceNew: true, auth: { token: body.data.token } });
      socket.once('connect', () => resolve(socket));
      socket.once('connect_error', reject);
    });
  }

  const received = (socket, ms = 300) =>
    new Promise((resolve) => {
      const events = [];
      socket.on('auction:activity', (e) => events.push(e));
      setTimeout(() => resolve(events), ms);
    });

  it('tells other watchers (not the sender) that a collector is about to bid, throttled', async () => {
    const { user, profile } = await createUser({ role: 'artist' });
    const { auction } = await createAuctionDoc({ artist: user, profile });
    const id = String(auction._id);

    const bidder = await bidderSocket();
    const watcher = await client();
    await join(bidder, { auctionId: id });
    await join(watcher, { auctionId: id });

    const watcherEvents = received(watcher);
    const senderEvents = received(bidder);
    bidder.emit('auction:typing', { auctionId: id });
    bidder.emit('auction:typing', { auctionId: id }); // within the throttle window: dropped

    expect(await watcherEvents).toEqual([{ auctionId: id }]);
    expect(await senderEvents).toEqual([]);
    bidder.close();
    watcher.close();
  });

  it('ignores guests and sockets outside the room', async () => {
    const { user, profile } = await createUser({ role: 'artist' });
    const { auction } = await createAuctionDoc({ artist: user, profile });
    const id = String(auction._id);

    const guest = await client();
    const outsider = await bidderSocket(); // never joins the room
    const watcher = await client();
    await join(guest, { auctionId: id });
    await join(watcher, { auctionId: id });

    const events = received(watcher);
    guest.emit('auction:typing', { auctionId: id });
    outsider.emit('auction:typing', { auctionId: id });
    expect(await events).toEqual([]);
    [guest, outsider, watcher].forEach((s) => s.close());
  });
});

describe('admin live feed', () => {
  async function socketFor(role) {
    const { user } = await createUser({ role, name: `Feed ${role}` });
    const agent = await loginAgent(user);
    const { body } = await agent.get('/api/auth/socket-token');
    return new Promise((resolve, reject) => {
      const socket = connect(url, { transports: ['websocket'], forceNew: true, auth: { token: body.data.token } });
      socket.once('connect', () => resolve(socket));
      socket.once('connect_error', reject);
    });
  }

  it('reaches signed-in admins only', async () => {
    const { publishActivity } = await import('../src/services/adminFeed.js');
    const [adminSocket, collector, guest] = [await socketFor('admin'), await socketFor('bidder'), await client()];
    const seen = { admin: [], collector: [], guest: [] };
    adminSocket.on('admin:activity', (e) => seen.admin.push(e));
    collector.on('admin:activity', (e) => seen.collector.push(e));
    guest.on('admin:activity', (e) => seen.guest.push(e));
    await wait(100);

    publishActivity({ type: 'signup', title: 'Asha joined', detail: 'as a collector' });
    await wait(200);

    expect(seen.admin).toEqual([expect.objectContaining({ type: 'signup', title: 'Asha joined', at: expect.any(String) })]);
    expect(seen.collector).toEqual([]);
    expect(seen.guest).toEqual([]);
    [adminSocket, collector, guest].forEach((s) => s.close());
  });
});
