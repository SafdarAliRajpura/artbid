import { ContactMessage } from '../models/index.js';
import { CONTACT_TOPICS } from '../config/constants.js';
import { env } from '../config/env.js';
import { sendEmail } from './email.service.js';
import { contactAckEmail, contactInboxEmail } from './emailTemplates.js';
import { publishActivity, ACTIVITY } from './adminFeed.js';

/** Real people take a few seconds to fill the form; scripts post instantly. */
export const MIN_FILL_MS = 3000;

/**
 * Looks like a bot? A filled hidden field ("website") or a form sent within 3 s of opening.
 * Such messages are dropped silently: the bot is told it worked, so it doesn't retry.
 */
export function looksLikeSpam({ website, openedAt }, now = Date.now()) {
  if (website && website.trim()) return true;
  if (openedAt && now - openedAt < MIN_FILL_MS) return true;
  return false;
}

/** Emails a saved message to CONTACT_INBOX (Reply-To = the sender), then acknowledges the sender. */
async function deliver(doc, body, user) {
  const topic = CONTACT_TOPICS[body.topic];
  if (!env.contactInbox) {
    console.warn('⚠ CONTACT_INBOX is not set: contact message saved but not emailed');
    await ContactMessage.updateOne({ _id: doc._id }, { $set: { status: 'no_inbox' } });
    return;
  }

  try {
    await sendEmail({
      to: env.contactInbox,
      replyTo: `${body.name} <${body.email}>`,
      ...contactInboxEmail({
        name: body.name,
        email: body.email,
        topic,
        reference: body.reference,
        message: body.message,
        receivedAt:
          new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST',
        signedIn: Boolean(user),
      }),
    });
    await ContactMessage.updateOne({ _id: doc._id }, { $set: { status: 'emailed' } });
  } catch (err) {
    console.error('✖ Contact email failed:', err.message);
    await ContactMessage.updateOne({ _id: doc._id }, { $set: { status: 'email_failed' } });
    return;
  }

  // a courtesy copy for the sender
  await sendEmail({
    to: body.email,
    ...contactAckEmail({ name: body.name, topic, message: body.message, url: env.appUrl }),
  }).catch((err) => console.error('✖ Contact acknowledgement failed:', err.message));
}

/**
 * Saves the message and answers straight away; the emails go out right after (mail servers can
 * take seconds). Saving first means a mail failure loses nothing: the status records what happened.
 * Returns `delivery` too, so tests can wait for the emails.
 */
export async function submitContact({ body, user, ip }) {
  if (looksLikeSpam(body)) return { result: { received: true }, delivery: Promise.resolve() };

  const doc = await ContactMessage.create({
    name: body.name,
    email: body.email,
    topic: body.topic,
    reference: body.reference,
    message: body.message,
    user: user?._id ?? null,
    ip: ip ?? '',
  });

  publishActivity({ type: ACTIVITY.MESSAGE, title: `New message from ${doc.name}`, detail: CONTACT_TOPICS[doc.topic] ?? 'Contact form', link: '/admin/messages' });

  const delivery = deliver(doc, body, user).catch((err) => console.error('✖ Contact delivery failed:', err.message));
  return { result: { received: true }, delivery };
}
