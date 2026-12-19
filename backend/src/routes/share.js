import { Router } from 'express';
import mongoose from 'mongoose';
import { Campaign } from '../models/campaign.js';
import { config } from '../config/env.js';

/**
 * Share links for push campaigns: https://sellerpushapp.co/c/<id> (Vercel proxies it here).
 * WhatsApp, Telegram, X, Facebook etc. read the Open Graph tags for the preview card (name + picture only —
 * no figures, since campaigns are members-only). People who open the link are sent to the campaign page,
 * which asks them to sign in first.
 */
const router = Router();
const SHAREABLE = ['published', 'fully_subscribed', 'paused', 'completed', 'approved'];

const esc = (s = '') => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const siteUrl = () => (config.clientUrls.find((u) => !u.includes('www.')) || config.clientUrls[0] || '').replace(/\/$/, '');

router.get('/c/:id', async (req, res) => {
  const site = siteUrl();
  const { id } = req.params;
  let c = null;
  if (mongoose.isValidObjectId(id)) {
    c = await Campaign.findOne({ _id: id, deletedAt: null, status: { $in: SHAREABLE } }).select('name image').lean().catch(() => null);
  }
  const target = c ? `${site}/dashboard/campaigns/${c._id}` : `${site}/dashboard/campaigns`;
  const title = c ? `${c.name} | SellerPush` : 'Push campaigns | SellerPush';
  const description = 'Sign in to SellerPush to view this push campaign.';
  let image = c?.image || `${site}/logo.png`;
  if (image.startsWith('/')) image = `${req.protocol}://${req.get('host')}${image}`;

  res.set('Cache-Control', 'public, max-age=300');
  res.set('X-Robots-Tag', 'noindex');
  res.type('html').send(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SellerPush">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="${esc(`${site}/c/${id}`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body style="background:#0b0b0d;color:#eee;font-family:system-ui,sans-serif;text-align:center;padding:48px">
<p>Opening SellerPush… <a href="${esc(target)}" style="color:#e8b84a">Continue</a></p>
</body></html>`);
});

export default router;