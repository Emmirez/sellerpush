import path from 'node:path';
import fs from 'node:fs/promises';
import { CmsDoc, CmsItem, AnalyticsEvent } from '../models/system.js';
import { Currency } from '../models/finance.js';
import { getSetting } from '../services/settings.js';
import { marketTicker } from '../services/marketTicker.js';
import { sendEmail } from '../services/email.js';
import { recordError } from '../services/monitoring.js';
import { verifyLocalPrivateToken } from '../services/storage.js';
import { config } from '../config/env.js';
import { clientIp } from '../utils/helpers.js';
import { AppError, badRequest, forbidden, notFound } from '../utils/errors.js';

const isAdmin = (u) => ['admin', 'super_admin'].includes(u?.role);

export async function status(req, res) {
  const m = await getSetting('maintenance');
  const now = new Date();
  const scheduledActive = m.startsAt && new Date(m.startsAt) <= now && (!m.endsAt || new Date(m.endsAt) > now) && m.scheduled;
  res.json({ maintenance: { enabled: !!(m.enabled || scheduledActive), title: m.title, message: m.message, showCountdown: m.showCountdown, endsAt: m.endsAt }, bypass: (m.bypassIps || []).includes(clientIp(req)) });
}

async function collection(name, publishedOnly = true) {
  const rows = await CmsItem.find({ collectionName: name }).sort({ order: 1 }).lean();
  return rows.map((r) => ({ _id: r._id, order: r.order, updatedAt: r.updatedAt, ...r.data })).filter((r) => !publishedOnly || r.published !== false);
}

/** Landing content. ?preview=1 returns the draft to administrators only. */
export async function content(req, res) {
  const state = req.query.preview === '1' && isAdmin(req.user) ? 'draft' : 'published';
  const doc = await CmsDoc.findOne({ state }).lean();
  const sections = (doc?.sections || []).map((s) => ({ ...s, custom: String(s.key).startsWith('custom-') || s.custom }));
  const tickerSection = sections.find((s) => s.key === 'ticker');
  const tickerItems = (await collection('ticker', false)).filter((t) => t.active !== false).map((t) => ({ ...t, sourceName: t.source === 'provider' ? 'Authorised price provider' : undefined }));
  res.json({
    sections,
    categories: (await collection('categories', false)).filter((c) => c.active !== false),
    testimonials: await collection('testimonials'), reviews: await collection('reviews'), faqs: await collection('faqs'),
    ticker: { visible: tickerSection?.visible !== false, speedSeconds: tickerSection?.data?.speedSeconds || 45, items: tickerItems },
    seo: doc?.seo || {},
  });
}

export async function legal(req, res) {
  const doc = await CmsDoc.findOne({ state: 'published' }).lean();
  const page = doc?.legal?.[req.params.slug];
  if (!page) throw notFound();
  res.json({ page });
}

export async function publicCurrencies(req, res) {
  const list = await Currency.find({ active: true }).sort({ order: 1 }).select('code name symbol decimals').lean();
  res.json({ currencies: list });
}

/** Consent-gated analytics (the frontend only calls this after Accept). */
export async function analytics(req, res) {
  const b = req.body || {};
  const ua = req.get('user-agent') || '';
  const device = /mobile|iphone|android/i.test(ua) ? 'Mobile' : /ipad|tablet/i.test(ua) ? 'Tablet' : 'Desktop';
  let source = 'Direct';
  try { if (b.referrer) { const h = new URL(b.referrer).hostname; source = /google|bing|duckduckgo|yahoo/.test(h) ? 'Search' : /facebook|instagram|twitter|t\.co|linkedin|tiktok|whatsapp|telegram/.test(h) ? 'Social' : h.includes('sellerpushapp') ? 'Direct' : 'Referral'; } } catch { /* ignore */ }
  if (new URL(`http://x${String(b.path || '/')}`).searchParams?.get('ref')) source = 'Referral link';
  await AnalyticsEvent.create({ type: String(b.type || 'page_view').slice(0, 40), path: String(b.path || '').slice(0, 200), referrer: String(b.referrer || '').slice(0, 300), source, sessionId: String(b.sessionId || '').slice(0, 64), device, screen: String(b.screen || '').slice(0, 20), country: req.get('cf-ipcountry') || req.get('x-vercel-ip-country') || undefined });
  res.json({ ok: true });
}

export async function clientError(req, res) {
  const b = req.body || {};
  await recordError({ source: 'frontend', severity: 'error', message: String(b.message || 'Unknown').slice(0, 500), stack: String(b.stack || '').slice(0, 2000), path: String(b.url || '').slice(0, 200), context: { userAgent: String(b.userAgent || '').slice(0, 200) } });
  res.json({ ok: true });
}

/** Local private files (development fallback when Cloudinary isn't configured). Signed, 5–10 minute links. */
export async function privateFile(req, res) {
  const p = String(req.query.p || '');
  if (!verifyLocalPrivateToken(p, String(req.query.t || '')) || p.includes('..')) throw forbidden('Link expired');
  const file = path.resolve(config.uploadsDir, 'private', p);
  await fs.access(file).catch(() => { throw notFound(); });
  res.set('Cache-Control', 'private, no-store');
  res.sendFile(file);
}

/** Exchange-rate ticker (ECB reference rates, cached for 30 minutes). */
export async function marketTickerRates(req, res) {
  res.set('Cache-Control', 'public, max-age=300');
  res.json(await marketTicker());
}

// ---- Contact form → support inbox ----
const CONTACT_TOPICS = ['general', 'account', 'deposits', 'withdrawals', 'campaigns', 'partnership', 'press', 'other'];
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CONTACT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Public contact form. Sends the message to the support inbox; replying to the email goes straight to the sender. */
export async function contact(req, res) {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // hidden honeypot field: bots fill it, people don't
  const name = String(b.name || '').trim().slice(0, 120);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
  const topic = CONTACT_TOPICS.includes(b.topic) ? b.topic : 'general';
  const subject = String(b.subject || '').trim().slice(0, 160);
  const message = String(b.message || '').trim().slice(0, 5000);
  const fields = {};
  if (name.length < 2) fields.name = 'Enter your name';
  if (!CONTACT_EMAIL_RE.test(email)) fields.email = 'Enter a valid email address';
  if (subject.length < 3) fields.subject = 'Add a subject';
  if (message.length < 10) fields.message = 'Write a little more so we can help';
  if (Object.keys(fields).length) throw new AppError(422, 'Please check the highlighted fields', 'VALIDATION', { fields });
  const general = await getSetting('general');
  const to = general?.supportEmail || process.env.CONTACT_EMAIL || 'support@sellerpushapp.co';
  const body = `<p><strong>${esc(name)}</strong> &lt;${esc(email)}&gt; sent a message from the SellerPush contact page.</p>
<p><strong>Topic:</strong> ${esc(topic)}<br><strong>Subject:</strong> ${esc(subject)}<br><strong>Language:</strong> ${esc(String(b.language || '').slice(0, 8) || '—')}${req.user ? `<br><strong>Signed in as:</strong> @${esc(req.user.username || req.user.email)}` : ''}</p>
<p style="white-space:pre-line">${esc(message)}</p>
<p style="color:#888">Reply to this email to answer ${esc(name)} directly.</p>`;
  await sendEmail({ to, subject: `[Contact] ${subject}`, title: 'New contact form message', body, template: 'contact_form', replyTo: { email, name } });
  res.json({ ok: true });
}
