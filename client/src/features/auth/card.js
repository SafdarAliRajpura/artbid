/** Which side of the auth pages we're on: sign in is the front, sign up the back. */
export const sideFor = (pathname = '') => (pathname.startsWith('/register') ? 'back' : 'front');

/**
 * What sits beside the form. Sign in: a still painting (generative oil marbling, rendered in code).
 * Sign up: an animated scene drawn in code (./scenes) that uses the same kind of painting.
 */
export const PLATES = {
  signin: {
    src: '/auth/signin.webp',
    number: 'Plate I',
    title: 'Molten Gold',
    medium: 'Generative oil marbling, rendered in code',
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
