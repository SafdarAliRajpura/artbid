/**
 * Who runs ArtBid and how to reach them, plus the numbers the policies promise. Contact details
 * come from build settings (VITE_CONTACT_*), so real phone numbers and addresses never live in
 * the code; set them in Vercel (and client/.env locally).
 */

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/** "Line one | Line two" → ['Line one', 'Line two'] (env values can't hold newlines easily). */
export const addressLines = (value) =>
  clean(value)
    .split('|')
    .map((line) => line.trim())
    .filter(Boolean);

/** Keeps digits and a leading +, for tel: links. */
export const telHref = (phone) => `tel:${clean(phone).replace(/(?!^\+)[^\d]/g, '')}`;

export function readContact(env = import.meta.env) {
  return {
    name: clean(env.VITE_BUSINESS_NAME) || 'ArtBid',
    email: clean(env.VITE_CONTACT_EMAIL),
    phone: clean(env.VITE_CONTACT_PHONE),
    address: addressLines(env.VITE_CONTACT_ADDRESS),
    hours: clean(env.VITE_SUPPORT_HOURS) || 'Monday to Saturday, 10 am to 6 pm IST',
  };
}

export const contact = Object.freeze(readContact());
export const hasContact = Boolean(contact.email || contact.phone);

/** ArtBid is a portfolio project: payments run in Razorpay test mode and never move real money. */
export const PROJECT = Object.freeze({
  creator: 'SafdarAliRajpura',
  github: 'https://github.com/SafdarAliRajpura',
  programme: 'Brainy Beam',
});

/** The promises the policies make, in one place so every page says the same thing. */
export const POLICY = Object.freeze({
  payWithinHours: 48, // matches the server's PAYMENT_WINDOW_HOURS default
  deliverWithinDays: 7,
  fixWithinDays: 3,
  refundClaimDays: 14,
  refundArrivesDays: '5–7 working days',
  replyWithinDays: 2,
});
