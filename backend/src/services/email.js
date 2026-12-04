import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { NotificationDelivery } from '../models/system.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Branded black-and-gold email layout. */
export function layout({ title, body, cta, code }) {
  return `<!doctype html><html><body style="margin:0;background:#0b0907;font-family:Arial,Helvetica,sans-serif;color:#f4efe6">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b0907;padding:32px 12px"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#16110b;border:1px solid #3a2c14;border-radius:20px;padding:32px">
<tr><td><img src="${config.logoUrl}" alt="SellerPush" width="140" height="48" style="display:block;width:140px;height:auto;max-width:140px;border:0;margin-bottom:24px"/>
<h1 style="font-size:22px;margin:0 0 12px;color:#ffffff">${esc(title)}</h1>
<div style="font-size:15px;line-height:1.6;color:#cfc6b6">${body}</div>
${code ? `<div style="margin:24px 0;padding:16px;border-radius:14px;background:#0b0907;border:1px solid #f0ac1c;text-align:center;font-size:32px;letter-spacing:10px;font-weight:bold;color:#ffd25c">${esc(code)}</div>` : ''}
${cta ? `<a href="${cta.url}" style="display:inline-block;margin-top:16px;background:#f0ac1c;color:#0b0907;padding:12px 22px;border-radius:12px;font-weight:bold;text-decoration:none">${esc(cta.label)}</a>` : ''}
<p style="margin-top:28px;font-size:12px;color:#857c6f">SellerPush · Invest • Grow • Earn<br/>If you didn't request this, you can ignore this email or contact support.</p>
</td></tr></table></td></tr></table></body></html>`;
}

async function sendViaBrevo({ to, subject, html, replyTo }) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': config.brevo.apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { email: config.brevo.senderEmail, name: config.brevo.senderName }, to: [{ email: to }], subject, htmlContent: html, ...(replyTo ? { replyTo } : {}) }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/**
 * Sends a transactional email and records delivery in the admin notification log.
 * Without Brevo credentials (development) the email is printed to the console instead.
 * `devCode` is only printed in development; it is never stored in the delivery log.
 */
/** Test runs only: captured emails so automated tests can read verification codes. Never populated otherwise. */
export const testOutbox = [];

export async function sendEmail({ to, subject, title, body, cta, code, template = 'generic', user, replyTo }) {
  const html = layout({ title: title || subject, body, cta, code });
  const delivery = await NotificationDelivery.create({ user, channel: 'email', recipientLabel: to, template, payload: { subject }, status: 'queued' });
  if (!config.brevo.apiKey) {
    if (!config.isTest) logger.info('DEV EMAIL (Brevo not configured)', { to, subject: `${subject}${code ? ` — CODE ${code}` : ''}` });
    // eslint-disable-next-line no-console
    if (!config.isTest && code) console.log(`\n  📧  ${to}  →  ${subject}:  ${code}\n`);
        // Development only: print email links (e.g. password reset) so they can be opened without an email provider.
    // eslint-disable-next-line no-console
    if (!config.isTest && !config.isProd && cta?.url) console.log(`\n  📧  ${to}  →  ${subject}:  ${cta.url}\n`);
    if (config.isTest) testOutbox.push({ to, subject, code, template });
    delivery.set({ status: 'sent', attempts: 1, sentAt: new Date(), lastError: 'console (dev)' });
    await delivery.save();
    return delivery;
  }
  try {
  await sendViaBrevo({ to, subject, html, replyTo });  
    delivery.set({ status: 'sent', attempts: 1, sentAt: new Date() });
  } catch (err) {
    delivery.set({ status: 'failed', attempts: 1, lastError: err.message });
    delivery.payload = { subject, html }; // kept for admin retry (codes expire anyway)
    logger.error('Email failed', { to, template, message: err.message });
  }
  await delivery.save();
  return delivery; // callers can check delivery.status ('sent' | 'failed')
}

export async function retryDelivery(delivery) {
  if (delivery.channel !== 'email' || !delivery.payload?.html) throw new Error('This delivery cannot be retried');
  try {
    await sendViaBrevo({ to: delivery.recipientLabel, subject: delivery.payload.subject, html: delivery.payload.html });
    delivery.set({ status: 'sent', sentAt: new Date(), lastError: null });
  } catch (err) { delivery.set({ status: 'failed', lastError: err.message }); }
  delivery.attempts += 1;
  await delivery.save();
  return delivery;
}
