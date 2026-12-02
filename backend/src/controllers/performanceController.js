// Seller Tools: real performance of the campaigns a member backed. Headline sales are free; the full report needs an active plan.
import { Investment, Campaign } from '../models/campaign.js';
import { Subscription } from '../models/growth.js';
import { salesHeadlines, campaignDetail } from '../services/performance.js';
import { notFound } from '../utils/errors.js';

function activeSub(userId) {
  return Subscription.findOne({ user: userId, status: 'active', endsAt: { $gt: new Date() } }).sort({ endsAt: -1 }).lean();
}

async function backedCampaignIds(userId) {
  const ids = await Investment.distinct('campaign', { user: userId, status: { $ne: 'cancelled' } });
  return ids.map(String);
}

/** Every backer: the campaigns they backed with headline sales (free). */
export async function performanceList(req, res) {
  const ids = await backedCampaignIds(req.user._id);
  const [campaigns, heads, sub] = await Promise.all([
    Campaign.find({ _id: { $in: ids } }).select('name image status category startDate closingDate').populate('category', 'name').lean(),
    salesHeadlines(ids),
    activeSub(req.user._id),
  ]);
  res.json({
    unlocked: !!sub,
    items: campaigns.map((c) => ({ _id: c._id, name: c.name, image: c.image, status: c.status, category: c.category?.name, headline: heads[String(c._id)] || { salesUsd: 0, units: 0, records: 0, avgPriceUsd: null, updatedAt: null } })),
  });
}

/** One backed campaign: headline always; full sales, stock, orders and health with an active plan. */
export async function performanceDetail(req, res) {
  const ids = await backedCampaignIds(req.user._id);
  if (!ids.includes(String(req.params.id))) throw notFound('Campaign not found among the campaigns you backed');
  const [campaign, sub] = await Promise.all([Campaign.findById(req.params.id).select('name image status').lean(), activeSub(req.user._id)]);
  const detail = await campaignDetail(req.params.id);
  if (!sub) return res.json({ campaign, unlocked: false, headline: detail.headline, updatedAt: detail.updatedAt });
  res.json({ campaign, unlocked: true, ...detail });
}