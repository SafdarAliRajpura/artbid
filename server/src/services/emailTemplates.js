import { formatRupees } from '../utils/money.js';

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout({ heading, body, cta, url, footer = "You're receiving this because you take part in auctions on ArtBid." }) {
  return `<!doctype html>
<html><body style="margin:0;background:#0b0b0d;font-family:Inter,Arial,sans-serif;color:#f3eee3">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0d;padding:32px 16px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#16161b;border:1px solid #2a2a32;border-radius:12px;padding:32px">
      <tr><td style="font-family:Georgia,serif;font-size:22px;font-style:italic;color:#c9a24d">ArtBid</td></tr>
      <tr><td style="padding-top:24px;font-family:Georgia,serif;font-size:28px;line-height:1.2;color:#f3eee3">${heading}</td></tr>
      <tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#a89f8e">${body}</td></tr>
      <tr><td style="padding-top:28px"><a href="${url}" style="display:inline-block;background:#c9a24d;color:#0b0b0d;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:6px">${cta}</a></td></tr>
    </table>
    <p style="margin-top:16px;font-size:12px;color:#6b6457">${footer}</p>
  </td></tr></table></body></html>`;
}

export function winnerEmail({ name, title, amount, url, artistName, payWithinHours = 48 }) {
  const subject = `You won "${title}" on ArtBid`;
  const text = `Congratulations ${name}! You won "${title}"${artistName ? ` by ${artistName}` : ''} with a bid of ${formatRupees(amount)}.\nPlease complete your payment within ${payWithinHours} hours: ${url}`;
  const html = layout({
    heading: `Congratulations, ${escapeHtml(name)}.`,
    body: `You won <strong style="color:#f3eee3">"${escapeHtml(title)}"</strong>${artistName ? ` by ${escapeHtml(artistName)}` : ''} with a winning bid of <strong style="color:#c9a24d">${formatRupees(amount)}</strong>. Please complete your payment within ${payWithinHours} hours to make it yours.`,
    cta: 'Pay now',
    url,
  });
  return { subject, text, html };
}

export function paymentReceiptEmail({ name, title, amount, url, paymentId }) {
  const subject = `Payment received for "${title}"`;
  const text = `Thank you ${name}. Your payment of ${formatRupees(amount)} for "${title}" is complete.${paymentId ? `\nReference: ${paymentId}` : ''}\nYour receipt: ${url}`;
  const html = layout({
    heading: "Payment received. It's yours.",
    body: `Your payment of <strong style="color:#c9a24d">${formatRupees(amount)}</strong> for <strong style="color:#f3eee3">"${escapeHtml(title)}"</strong> is complete.${paymentId ? ` Reference: ${escapeHtml(paymentId)}.` : ''} The artist has been told and will be in touch about delivering the original file.`,
    cta: 'View your receipt',
    url,
  });
  return { subject, text, html };
}

export function salePaidEmail({ name, title, amount, url, buyerName, buyerEmail }) {
  const subject = `"${title}" is paid: ${formatRupees(amount)}`;
  const text = `Good news ${name}! ${buyerName} (${buyerEmail}) paid ${formatRupees(amount)} for "${title}".\nView the auction: ${url}`;
  const html = layout({
    heading: 'Your sale is paid.',
    body: `${escapeHtml(buyerName)} (${escapeHtml(buyerEmail)}) paid <strong style="color:#c9a24d">${formatRupees(amount)}</strong> for <strong style="color:#f3eee3">"${escapeHtml(title)}"</strong>. Please reach out to deliver the original file.`,
    cta: 'View the auction',
    url,
  });
  return { subject, text, html };
}

export function soldEmail({ name, title, amount, url, buyerName, buyerEmail }) {
  const subject = `"${title}" sold for ${formatRupees(amount)}`;
  const text = `Great news ${name}! "${title}" sold to ${buyerName} (${buyerEmail}) for ${formatRupees(amount)}.\nView the auction: ${url}`;
  const html = layout({
    heading: 'Your artwork has sold.',
    body: `<strong style="color:#f3eee3">"${escapeHtml(title)}"</strong> sold for <strong style="color:#c9a24d">${formatRupees(amount)}</strong> to ${escapeHtml(buyerName)} (${escapeHtml(buyerEmail)}). Reach out to arrange delivery of the original file.`,
    cta: 'View the auction',
    url,
  });
  return { subject, text, html };
}

const paragraphs = (text) => escapeHtml(text).replace(/\r?\n/g, '<br>');

/** A contact-form message, delivered to the ArtBid inbox. Reply-To is the sender. */
export function contactInboxEmail({ name, email, topic, reference, message, receivedAt, signedIn }) {
  const subject = `[ArtBid contact] ${topic}: ${name}`;
  const lines = [
    `From: ${name} <${email}>${signedIn ? ' (signed in)' : ''}`,
    `Topic: ${topic}`,
    reference ? `Reference: ${reference}` : null,
    `Received: ${receivedAt}`,
    '',
    message,
  ].filter((line) => line !== null);
  const row = (label, value) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#6b6457;white-space:nowrap">${label}</td><td style="padding:4px 0;color:#f3eee3">${value}</td></tr>`;
  const html = layout({
    heading: escapeHtml(topic),
    body: `<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px">${row('From', `${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;${signedIn ? ' · signed in' : ''}`)}${reference ? row('Reference', escapeHtml(reference)) : ''}${row('Received', escapeHtml(receivedAt))}</table>
      <div style="margin-top:18px;padding:16px;border-left:3px solid #c9a24d;background:#0b0b0d;color:#f3eee3;font-size:15px;line-height:1.6">${paragraphs(message)}</div>`,
    cta: `Reply to ${escapeHtml(name)}`,
    footer: 'Sent from the contact form on ArtBid. Replying goes straight to the sender.',
    url: `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Re: ${topic}`)}`,
  });
  return { subject, text: lines.join('\n'), html };
}

/** "We've got your message": sent back to the person who wrote in. */
export function contactAckEmail({ name, topic, message, url, replyWithinDays = 2 }) {
  const subject = 'We received your message: ArtBid';
  const text = `Hi ${name},\n\nThanks for getting in touch about "${topic}". We usually reply within ${replyWithinDays} working days.\n\nYour message:\n${message}\n\nArtBid`;
  const html = layout({
    heading: `Thanks, ${escapeHtml(name)}.`,
    body: `We received your message about <strong style="color:#f3eee3">${escapeHtml(topic)}</strong> and usually reply within ${replyWithinDays} working days.<div style="margin-top:16px;padding:14px;border-left:3px solid #2a2a32;color:#a89f8e;font-size:14px;line-height:1.6">${paragraphs(message)}</div>`,
    cta: 'Back to ArtBid',
    url,
    footer: "You're receiving this because you sent a message through ArtBid's contact form."
  });
  return { subject, text, html };
}

export function paymentReminderEmail({ name, title, amount, url, hoursLeft }) {
  const due = hoursLeft > 0 ? `within the next ${hoursLeft} hour${hoursLeft === 1 ? '' : 's'}` : 'as soon as you can';
  const subject = `Reminder: pay for "${title}"`;
  const text = `Hi ${name}, you won "${title}" for ${formatRupees(amount)} but haven't paid yet. Please complete your payment ${due} to keep it: ${url}`;
  const html = layout({
    heading: 'Your artwork is waiting.',
    body: `You won <strong style="color:#f3eee3">"${escapeHtml(title)}"</strong> for <strong style="color:#c9a24d">${formatRupees(amount)}</strong>, but the payment isn't complete yet. Please pay ${due} to make it yours.`,
    cta: 'Pay now',
    url,
  });
  return { subject, text, html };
}

export function runnerUpEmail({ name, title, amount, url, payWithinHours = 48 }) {
  const subject = `"${title}" can be yours`;
  const text = `Good news ${name}: the winner of "${title}" didn't pay in time, so the lot passes to you at your bid of ${formatRupees(amount)}. Please pay within ${payWithinHours} hours: ${url}`;
  const html = layout({
    heading: 'A second chance.',
    body: `The winner of <strong style="color:#f3eee3">"${escapeHtml(title)}"</strong> didn't complete their payment in time, so the lot passes to you at your bid of <strong style="color:#c9a24d">${formatRupees(amount)}</strong>. Please pay within ${payWithinHours} hours to make it yours.`,
    cta: 'Pay now',
    url,
  });
  return { subject, text, html };
}
