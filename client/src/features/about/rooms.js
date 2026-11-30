/**
 * The rooms of the About journey, outermost first. Each has its own wall, light and frame, and a
 * museum label with part of the story. The last room is the finale: its frame holds a real artwork.
 */

const GOLD = 'linear-gradient(135deg, #f1da98 0%, #c9a24d 32%, #8a6a2c 58%, #e6c97f 78%, #7a5a22 100%)';
const BRONZE = 'linear-gradient(135deg, #d9a36a 0%, #9a6a3a 45%, #5e3d22 70%, #c08850 100%)';

export const FRAMES = {
  ornate: { edge: GOLD, frame: 22, mat: 0, matColor: '', bevel: true },
  float: {
    edge: 'linear-gradient(135deg, #2a2a30, #0d0d10 60%, #24242a)',
    frame: 12,
    mat: 10,
    matColor: '#060608',
    bevel: false,
  },
  gallery: { edge: 'linear-gradient(135deg, #1b1b1f, #050506)', frame: 6, mat: 26, matColor: '#f4efe4', bevel: false },
  thin: { edge: GOLD, frame: 8, mat: 18, matColor: '#efe8d8', bevel: true },
  bronze: { edge: BRONZE, frame: 16, mat: 0, matColor: '', bevel: true },
  finale: { edge: GOLD, frame: 26, mat: 14, matColor: '#f6f0e2', bevel: true },
};

export const ROOMS = [
  {
    key: 'why',
    theme: 'night',
    wall: ['#1d1a16', '#12100d'],
    light: '255 214 160',
    frame: 'ornate',
    eyebrow: 'Room 1 · Why we built it',
    title: 'Art deserves a moment',
    text: 'Digital art usually sells from fixed-price shelves. Auctions bring back what makes buying art exciting: the anticipation, the competition, and the feeling that a piece found the person who wanted it most.',
  },
  {
    key: 'collectors',
    theme: 'night',
    wall: ['#3a1416', '#1f0a0b'],
    light: '255 200 170',
    frame: 'float',
    eyebrow: 'Room 2 · For collectors',
    title: 'Every bid, live',
    points: [
      'Original work, uploaded by the artist who made it',
      'Prices and countdowns update the instant anyone bids',
      'An alert the moment you are outbid',
    ],
  },
  {
    key: 'artists',
    theme: 'night',
    wall: ['#0f2a2b', '#071516'],
    light: '200 240 230',
    frame: 'gallery',
    eyebrow: 'Room 3 · For artists',
    title: 'Your work, your terms',
    points: [
      'Set your own starting price, minimum raise and length',
      'Schedule auctions in minutes; images are optimised for you',
      'Get notified the moment a collector pays',
    ],
  },
  {
    key: 'fair',
    theme: 'day',
    wall: ['#f3eee4', '#e3dccd'],
    light: '255 236 200',
    frame: 'thin',
    eyebrow: 'Room 4 · Fair by design',
    title: 'Nobody wins by sniping',
    points: [
      'Every bid is public: who, how much and when',
      'A late bid adds time, so every piece gets a fair finish',
      'A race-safe engine: two bids can never both win',
    ],
  },
  {
    key: 'powers',
    theme: 'night',
    wall: ['#11131f', '#07080f'],
    light: '190 205 255',
    frame: 'bronze',
    eyebrow: 'Room 5 · What powers it',
    title: 'Built to feel alive',
    points: [
      'Live bidding over WebSockets, synced to the server clock',
      'Secure payments through Razorpay',
      'Walkable 3D galleries and an auction saleroom',
    ],
  },
  {
    key: 'finale',
    theme: 'night',
    wall: ['#2a2112', '#120e07'],
    light: '255 222 160',
    frame: 'finale',
    eyebrow: 'The last frame',
    title: 'Your turn',
    text: 'Somewhere in the collection is a piece waiting for you. Step into the gallery, follow the light, and bid the moment it speaks to you.',
    finale: true,
  },
];
