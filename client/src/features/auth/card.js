/** Which side of the auth pages we're on: sign in is the front, sign up the back. */
export const sideFor = (pathname = '') => (pathname.startsWith('/register') ? 'back' : 'front');

/**
 * What sits beside the form: a scene animated in code (./scenes). Sign in brings a picture of an
 * evening sale to life (`poster` shows it instantly while the scene loads); sign up draws a
 * collector or a painter around a generative oil-marbling painting.
 */
export const PLATES = {
  signin: {
    src: '/auth/signin-room.webp',
    poster: '/auth/signin-room.webp',
    scene: 'room',
    number: 'Plate I',
    title: 'The Evening Sale',
    medium: 'Paddle 27 waits for the lot. Animated in code',
  },
  collector: {
    src: '/auth/collector.webp',
    scene: 'viewer',
    number: 'Plate II',
    title: 'The Viewer',
    medium: 'A collector meets the work. Animated in code',
  },
  artist: {
    src: '/auth/artist.webp',
    scene: 'painter',
    number: 'Plate III',
    title: 'The Painter',
    medium: 'A new piece, stroke by stroke. Animated in code',
  },
};

/** Sign in shows the gold plate; sign up shows the artist or collector plate, by the chosen role. */
export const plateFor = (side, role) => (side === 'front' ? 'signin' : role === 'artist' ? 'artist' : 'collector');
