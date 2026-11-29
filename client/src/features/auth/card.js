/** Which side of the auth pages we're on: sign in is the front, sign up the back (sets the palette). */
export const sideFor = (pathname = '') => (pathname.startsWith('/register') ? 'back' : 'front');
