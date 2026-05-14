import nodemailer from 'nodemailer';

const enabled = String(process.env.EMAIL_ENABLED || '').toLowerCase() === 'true';
const host = process.env.SMTP_HOST;
const port = Number(process.env.SMTP_PORT || 587);
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const from = process.env.SMTP_FROM;

let warnedIncomplete = false;
let transporter = null;

function isConfigured() {
  return Boolean(host && user && pass && from);
}

if (enabled && isConfigured()) {
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
} else if (enabled && !warnedIncomplete) {
  warnedIncomplete = true;
  console.warn('[mailer] EMAIL_ENABLED is true but SMTP config is incomplete; outbound mail disabled.');
}

export function isMailerReady() {
  return Boolean(transporter);
}

/**
 * Send mail if SMTP is enabled and configured; otherwise no-op (warn once if misconfigured).
 */
export async function sendMailSafe({ to, subject, text, html }) {
  if (!enabled || !transporter) return { skipped: true };
  try {
    await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html: html || text,
    });
    return { sent: true };
  } catch (err) {
    console.warn('[mailer] send failed:', err.message);
    return { error: err.message };
  }
}
