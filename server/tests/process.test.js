import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { Artwork, Auction } from '../src/models/index.js';
import { UPLOAD_DIR } from '../src/config/paths.js';
import { app, createAuctionDoc, createUser, loginAgent } from './helpers.js';

const png = (color = '#7a4b2a') =>
  sharp({ create: { width: 80, height: 60, channels: 3, background: color } })
    .png()
    .toBuffer();

// every stage image the tests write lands in uploads/process; clear whatever is left at the end
const written = new Set();
afterAll(() => Promise.all([...written].map((file) => fs.rm(file, { force: true }))));
const fileOf = (stage) => path.join(UPLOAD_DIR, stage.url.replace(/^\/uploads\//, ''));
const exists = (file) =>
  fs.access(file).then(
    () => true,
    () => false
  );

async function artistWithArtwork(fields = {}) {
  const { user, profile } = await createUser({ role: 'artist' });
  const artwork = await Artwork.create({
    artist: user._id,
    profile: profile._id,
    title: 'Monsoon Study',
    medium: 'painting',
    images: [{ url: 'https://example.com/final.webp', width: 800, height: 600 }],
    ...fields,
  });
  return { user, profile, artwork, agent: await loginAgent(user) };
}

async function addStage(agent, artworkId, { label, note, color } = {}) {
  let req = agent.post(`/api/artworks/${artworkId}/process`).attach('image', await png(color), 'stage.png');
  if (label !== undefined) req = req.field('label', label);
  if (note !== undefined) req = req.field('note', note);
  const res = await req;
  for (const stage of res.body.data?.process ?? []) written.add(fileOf(stage));
  return res;
}

describe('process stages', () => {
  it('lets the artist add stages with a name and a note, earliest first', async () => {
    const { artwork, agent } = await artistWithArtwork();

    const first = await addStage(agent, artwork.id, { label: 'Charcoal sketch', note: 'Blocked in on the balcony at dawn.' });
    expect(first.status).toBe(201);
    const second = await addStage(agent, artwork.id, { label: 'Underpainting' });
    expect(second.status).toBe(201);

    const { process } = second.body.data;
    expect(process.map((s) => s.label)).toEqual(['Charcoal sketch', 'Underpainting']);
    expect(process[0]).toMatchObject({ note: 'Blocked in on the balcony at dawn.', width: 80, height: 60 });
    expect(process[0].id).toMatch(/^[a-f\d]{24}$/);
    expect(process[0].url).toMatch(/^\/uploads\/process\/.+\.webp$/);
    expect(process[0].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(await exists(fileOf(process[0]))).toBe(true);

    // the public page shows them; gallery lists leave them out
    const page = await request(app).get(`/api/artworks/${artwork.id}`).expect(200);
    expect(page.body.data.process).toHaveLength(2);
    const list = await request(app).get('/api/artworks').expect(200);
    expect(list.body.data[0].process).toBeUndefined();
  });

  it('needs an image, keeps notes short and stops at four stages', async () => {
    const { artwork, agent } = await artistWithArtwork();

    const noImage = await agent.post(`/api/artworks/${artwork.id}/process`).field('label', 'Sketch');
    expect(noImage.status).toBe(400);
    expect(noImage.body.error.details[0]).toMatchObject({ field: 'image' });

    const longNote = await addStage(agent, artwork.id, { note: 'x'.repeat(281) });
    expect(longNote.status).toBe(400);

    for (let i = 0; i < 4; i += 1) expect((await addStage(agent, artwork.id)).status).toBe(201);
    const fifth = await addStage(agent, artwork.id);
    expect(fifth.status).toBe(409);
    expect((await Artwork.findById(artwork.id)).process).toHaveLength(4);
  });

  it('edits, reorders and removes stages, deleting the removed image', async () => {
    const { artwork, agent } = await artistWithArtwork();
    await addStage(agent, artwork.id, { label: 'Sketch' });
    await addStage(agent, artwork.id, { label: 'Colour' });
    const added = await addStage(agent, artwork.id, { label: 'Glazes' });
    const [a, b, c] = added.body.data.process;

    const edited = await agent
      .patch(`/api/artworks/${artwork.id}/process/${b.id}`)
      .send({ note: 'Warm ochres first, then the blue.' })
      .expect(200);
    expect(edited.body.data.process[1]).toMatchObject({ label: 'Colour', note: 'Warm ochres first, then the blue.' });

    const reordered = await agent
      .put(`/api/artworks/${artwork.id}/process/order`)
      .send({ ids: [c.id, a.id, b.id] })
      .expect(200);
    expect(reordered.body.data.process.map((s) => s.label)).toEqual(['Glazes', 'Sketch', 'Colour']);
    expect(reordered.body.data.process.map((s) => s.id)).toEqual([c.id, a.id, b.id]); // ids survive the move

    // every stage, once each
    await agent.put(`/api/artworks/${artwork.id}/process/order`).send({ ids: [a.id, b.id] }).expect(400);
    await agent.put(`/api/artworks/${artwork.id}/process/order`).send({ ids: [a.id, a.id, b.id] }).expect(400);

    const removed = await agent.delete(`/api/artworks/${artwork.id}/process/${a.id}`).expect(200);
    expect(removed.body.data.process.map((s) => s.label)).toEqual(['Glazes', 'Colour']);
    expect(await exists(fileOf(a))).toBe(false);
    await agent.delete(`/api/artworks/${artwork.id}/process/${a.id}`).expect(404);
  });

  it('is only for the artwork’s own artist', async () => {
    const { artwork, agent } = await artistWithArtwork();
    const added = await addStage(agent, artwork.id, { label: 'Sketch' });
    const stageId = added.body.data.process[0].id;

    const { user: other } = await createUser({ role: 'artist' });
    const otherAgent = await loginAgent(other);
    expect((await addStage(otherAgent, artwork.id)).status).toBe(403);
    await otherAgent.patch(`/api/artworks/${artwork.id}/process/${stageId}`).send({ note: 'mine now' }).expect(403);
    await otherAgent.delete(`/api/artworks/${artwork.id}/process/${stageId}`).expect(403);

    const { user: collector } = await createUser();
    expect((await addStage(await loginAgent(collector), artwork.id)).status).toBe(403);
    await request(app).delete(`/api/artworks/${artwork.id}/process/${stageId}`).expect(401);
  });

  it('locks once the work is sold or collectors have bid', async () => {
    const sold = await artistWithArtwork({ status: 'sold' });
    expect((await addStage(sold.agent, sold.artwork.id)).status).toBe(409);

    const { user, profile } = await createUser({ role: 'artist' });
    const { artwork, auction } = await createAuctionDoc({ artist: user, profile });
    const agent = await loginAgent(user);
    // before any bids the artist can still add to the story
    expect((await addStage(agent, artwork.id, { label: 'Sketch' })).status).toBe(201);
    await Auction.updateOne({ _id: auction._id }, { bidCount: 1 });
    expect((await addStage(agent, artwork.id)).status).toBe(409);
  });

  it('removes stage images along with the artwork', async () => {
    const { artwork, agent } = await artistWithArtwork();
    const added = await addStage(agent, artwork.id, { label: 'Sketch' });
    const file = fileOf(added.body.data.process[0]);
    expect(await exists(file)).toBe(true);

    await agent.delete(`/api/artworks/${artwork.id}`).expect(200);
    expect(await exists(file)).toBe(false);
  });
});
