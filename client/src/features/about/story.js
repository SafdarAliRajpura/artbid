/** The About page's chapters, one per artwork on the gallery wall. */
export const CHAPTERS = [
  {
    key: 'why',
    number: '01',
    eyebrow: 'Why we built it',
    title: 'Art deserves a moment',
    text: 'Digital art usually sells from fixed-price shelves. Auctions bring back what makes buying art exciting: the anticipation, the competition, and the feeling that a piece found the person who wanted it most.',
    frame: 'gold',
  },
  {
    key: 'collectors',
    number: '02',
    eyebrow: 'For collectors',
    title: 'Every bid, live',
    points: [
      'Original work, uploaded by the artist who made it',
      'Prices and countdowns update the instant anyone bids',
      'An alert the moment you are outbid',
    ],
    frame: 'black',
  },
  {
    key: 'artists',
    number: '03',
    eyebrow: 'For artists',
    title: 'Your work, your terms',
    points: [
      'Set your own starting price, minimum raise and length',
      'Schedule auctions in minutes; images are optimised for you',
      'Get notified the moment a collector pays',
    ],
    frame: 'white',
  },
  {
    key: 'fair',
    number: '04',
    eyebrow: 'Fair by design',
    title: 'Nobody wins by sniping',
    points: [
      'Every bid is public: who, how much and when',
      'A late bid adds time, so every piece gets a fair finish',
      'A race-safe engine: two bids can never both win',
    ],
    frame: 'gold',
  },
  {
    key: 'powers',
    number: '05',
    eyebrow: 'What powers it',
    title: 'Built to feel alive',
    points: [
      'Live bidding over WebSockets, synced to the server clock',
      'Secure payments through Razorpay',
      'Walkable 3D galleries and an auction saleroom',
    ],
    frame: 'black',
  },
];

/** Frame looks: outer moulding, inner mat. */
export const FRAME_STYLES = {
  gold: {
    moulding: 'linear-gradient(135deg, #f1da98 0%, #c9a24d 30%, #8a6a2c 55%, #e6c97f 78%, #7a5a22 100%)',
    width: 18,
    mat: 0,
    matColor: '',
  },
  black: { moulding: 'linear-gradient(135deg, #34343a, #0c0c0f 55%, #2a2a30)', width: 12, mat: 14, matColor: '#f3eee3' },
  white: { moulding: 'linear-gradient(135deg, #fbf8f1, #d9d2c3 60%, #f4efe4)', width: 12, mat: 0, matColor: '' },
};
