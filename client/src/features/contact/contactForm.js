/** The contact form's topics and checks (the server applies the same rules). */

export const TOPICS = [
  { value: 'general', label: 'General question' },
  { value: 'auction', label: 'Bidding or an auction' },
  { value: 'payment', label: 'Payment' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'account', label: 'My account' },
  { value: 'bug', label: 'Report a bug' },
];

export const MESSAGE_MIN = 20;
export const MESSAGE_MAX = 2000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The topic and reference a link can pre-fill: /contact?topic=payment&ref=pay_… */
export function prefillFromQuery(params) {
  const topic = params.get('topic');
  return {
    topic: TOPICS.some((t) => t.value === topic) ? topic : 'general',
    reference: (params.get('ref') ?? '').slice(0, 200),
  };
}

export function validateContact({ name, email, topic, message }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Please tell us your name';
  if (!EMAIL.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!TOPICS.some((t) => t.value === topic)) errors.topic = 'Choose a topic';
  const length = message.trim().length;
  if (length < MESSAGE_MIN) errors.message = `Please write at least ${MESSAGE_MIN} characters so we can help`;
  else if (length > MESSAGE_MAX) errors.message = 'Please keep it under 2,000 characters';
  return errors;
}
