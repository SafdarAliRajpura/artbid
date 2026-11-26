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

export function winnerEmail({ name, title, amount, url, artistName }) {
  const subject = `You won "${title}" on ArtBid`;
  const text = `Congratulations ${name}! You won "${title}"${artistName ? ` by ${artistName}` : ''} with a bid of ${formatRupees(amount)}.\nView the auction: ${url}`;
  const html = layout({
    heading: `Congratulations, ${escapeHtml(name)}.`,
    body: `You won <strong style="color:#f3eee3">"${escapeHtml(title)}"</strong>${artistName ? ` by ${escapeHtml(artistName)}` : ''} with a winning bid of <strong style="color:#c9a24d">${formatRupees(amount)}</strong>. The artist has been notified.`,
    cta: 'View your win',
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
