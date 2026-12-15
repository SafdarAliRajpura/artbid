// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { cardImageUrl, cardModel, fallbackModel, istMoment, parseCardQuery, renderCard, rupees } from '../../api/_card.js';

const ID = '6b07d5a7135f5bca8678fb55';
const artwork = {
  title: 'Mohini on a Swing',
  medium: 'painting',
  year: 1894,
  dimensions: { width: 60, height: 90, unit: 'cm' },
  coverImage: { url: 'https://res.cloudinary.com/demo/image/upload/v1/artbid/mohini.webp', width: 900, height: 1300, color: '#7d5a58' },
  profile: { displayName: 'Raja Ravi Varma' },
};
const auction = (extra) => ({ artwork, profile: artwork.profile, startingPrice: 18000, currentPrice: 23000, bidCount: 4, ...extra });

describe('share card requests', () => {
  it('only accepts artworks and auctions with real ids', () => {
    expect(parseCardQuery({ type: 'auctions', id: ID, format: 'story' })).toMatchObject({ api: `/api/auctions/${ID}`, format: 'story' });
    expect(parseCardQuery({ type: 'artworks', id: ID })).toMatchObject({ format: 'og' });
    expect(parseCardQuery({ type: 'artists', id: ID })).toBeNull();
    expect(parseCardQuery({ type: 'auctions', id: '../admin' })).toBeNull();
  });

  it('asks Cloudinary for a JPEG the renderer can read', () => {
    expect(cardImageUrl(artwork.coverImage, 960)).toBe('https://res.cloudinary.com/demo/image/upload/f_jpg,q_82,c_limit,w_960/v1/artbid/mohini.webp');
    expect(cardImageUrl({ url: '/uploads/a.jpg' }, 960, 'http://localhost:5000')).toBe('http://localhost:5000/uploads/a.jpg');
    expect(cardImageUrl(null, 960)).toBeNull();
  });

  it('writes times in Indian time and prices in Indian grouping', () => {
    expect(istMoment('2026-12-15T15:30:00Z')).toBe('15 Dec · 9:00 pm IST');
    expect(rupees(128500)).toBe('₹1,28,500');
  });
});

describe('what a card says', () => {
  it('a live lot: current bid and closing time', () => {
    const model = cardModel('auctions', auction({ status: 'live', endTime: '2026-12-15T15:30:00Z' }));
    expect(model).toMatchObject({ tone: 'live', eyebrow: 'Live auction', priceLabel: 'Current bid', price: 23000, when: 'Closes 15 Dec · 9:00 pm IST' });
    expect(cardModel('auctions', auction({ status: 'live', bidCount: 0, endTime: '2026-12-15T15:30:00Z' }))).toMatchObject({ priceLabel: 'Opening bid', price: 18000 });
  });

  it('an upcoming lot: opening bid and time', () => {
    expect(cardModel('auctions', auction({ status: 'scheduled', startTime: '2026-12-16T04:30:00Z' }))).toMatchObject({
      tone: 'info',
      price: 18000,
      when: 'Opens 16 Dec · 10:00 am IST',
    });
  });

  it('a sold lot states the hammer price, never the buyer', () => {
    const model = cardModel('auctions', auction({ status: 'ended', winner: { id: 'u1', name: 'Rohan Shah' }, endedAt: '2026-12-06T10:00:00Z' }));
    expect(model).toMatchObject({ tone: 'sold', eyebrow: 'Hammer down', priceLabel: 'Sold for', price: 23000, when: 'Sold at auction · 6 Dec 2026' });
    expect(JSON.stringify(model)).not.toContain('Rohan');
  });

  it('unsold and cancelled lots show no price', () => {
    expect(cardModel('auctions', auction({ status: 'ended', winner: null }))).toMatchObject({ eyebrow: 'Auction closed', price: null });
    expect(cardModel('auctions', auction({ status: 'cancelled' }))).toMatchObject({ eyebrow: 'Auction cancelled', price: null });
  });

  it('an artwork follows its open auction, otherwise shows its details', () => {
    expect(cardModel('artworks', { ...artwork, status: 'in_auction', latestAuction: { status: 'live', bidCount: 0, startingPrice: 9000, endTime: '2026-12-15T15:30:00Z' } })).toMatchObject({
      tone: 'live',
      title: 'Mohini on a Swing',
      price: 9000,
    });
    expect(cardModel('artworks', { ...artwork, status: 'available', latestAuction: null })).toMatchObject({
      eyebrow: 'Original artwork',
      price: null,
      when: 'Painting · 1894 · 60 × 90 cm',
    });
  });
});

describe('drawing', () => {
  const size = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];

  it('draws a PNG at each format size, with or without a picture', async () => {
    const og = await renderCard({ model: fallbackModel(), format: 'og', siteOrigin: 'https://artbid-tau.vercel.app' });
    expect(og.subarray(1, 4).toString()).toBe('PNG');
    expect(size(og)).toEqual([1200, 630]);
    const model = { ...cardModel('auctions', auction({ status: 'live', endTime: '2026-12-15T15:30:00Z' })), image: null };
    const story = await renderCard({ model, format: 'story', siteOrigin: 'https://artbid-tau.vercel.app' });
    expect(size(story)).toEqual([1080, 1920]);
  }, 20_000);
});
