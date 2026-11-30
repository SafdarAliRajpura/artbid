import { env } from '../config/env.js';

let transporterPromise = null;

async function getTransporter() {
  if (!env.smtpUrl) return null;
  transporterPromise ??= import('nodemailer').then((mod) => (mod.default ?? mod).createTransport(env.smtpUrl));
  return transporterPromise;
}

/**
 * Email hook. Without SMTP_URL it only logs a preview, so dev never breaks.
 * Never throws to the caller's flow — callers already wrap it, but we stay defensive.
 */
export async function sendEmail({ to, subject, text, html, replyTo }) {
  const transporter = await getTransporter();
  if (!transporter) {
    if (!env.isProd) console.log(`📧 [email preview] to=${to} · "${subject}"\n${text}\n`);
    return { skipped: true };
  }

  const info = await transporter.sendMail({ from: env.mailFrom, to, subject, text, html, ...(replyTo && { replyTo }) });
  console.log(`📧 Email sent to ${to} (${info.messageId})`);
  // with an Ethereal test inbox (dev), print a link to see the email as it was received
  if (!env.isProd) {
    const nodemailer = await import('nodemailer');
    const preview = (nodemailer.default ?? nodemailer).getTestMessageUrl?.(info);
    if (preview) console.log(`📧 Preview: ${preview}`);
  }
  return { sent: true, messageId: info.messageId };
}
