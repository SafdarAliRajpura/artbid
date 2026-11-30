import { formatRupees } from '../utils/money.js';

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout({ heading, body, cta, url }) {
  return `<!doctype html>
<html><body style="margin:0;background:#0b0b0d;font-family:Inter,Arial,sans-serif;color:#f3eee3">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0d;padding:32px 16px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#16161b;border:1px solid #2a2a32;border-radius:12px;padding:32px">
      <tr><td style="font-family:Georgia,serif;font-size:22px;font-style:italic;color:#c9a24d">ArtBid</td></tr>
      <tr><td style="padding-top:24px;font-family:Georgia,serif;font-size:28px;line-height:1.2;color:#f3eee3">${heading}</td></tr>
      <tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#a89f8e">${body}</td></tr>
      <tr><td style="padding-top:28px"><a href="${url}" style="display:inline-block;background:#c9a24d;color:#0b0b0d;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:6px">${cta}</a></td></tr>
    </table>
    <p style="margin-top:16px;font-size:12px;color:#6b6457">You're receiving this because you take part in auctions on ArtBid.</p>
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
