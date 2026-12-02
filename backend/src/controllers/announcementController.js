import { Announcement } from '../models/announcement.js';
import { Campaign } from '../models/campaign.js';
import { liveFilter } from '../services/announcements.js';
import { badRequest, notFound } from '../utils/errors.js';

const ORDER = { critical: 0, security: 1, maintenance: 2, account: 3, campaign: 4, feature: 5, info: 6 };
const out = (a) => ({ _id: a._id, type: a.type, title: a.title, message: a.message, ctaLabel: a.ctaLabel, ctaUrl: a.ctaUrl, startsAt: a.startsAt, endsAt: a.endsAt, dismissible: a.type !== 'critical' });

/** Live banners for the signed-in member: everyone's plus their own, minus the ones they closed. */
export async function list(req, res) {
  const me = req.user._id;
   let rows = await Announcement.find({
    ...liveFilter(),
    $and: [{ $or: [{ audience: 'all' }, { audience: 'member', user: me }] }],
    dismissedBy: { $ne: me },
   }).sort({ startsAt: -1 }).limit(10).lean();
  // "New push" banners only while their campaign is open for backing
  const ids = rows.filter((a) => a.campaign).map((a) => a.campaign);
  const open = new Set(ids.length ? (await Campaign.find({ _id: { $in: ids }, status: 'published', closedAt: null, deletedAt: null }).distinct('_id')).map(String) : []);
  rows = rows.filter((a) => !a.campaign || open.has(String(a.campaign)));
  rows.sort( (a, b) => (ORDER[a.type] ?? 9) - (ORDER[b.type] ?? 9));
  res.json({ announcements: rows.map(out) });
}

export async function dismiss(req, res) {
  const me = req.user._id;
  const a = await Announcement.findOne({ _id: req.params.id, $or: [{ audience: 'all' }, { user: me }] });
  if (!a) throw notFound();
  if (a.type === 'critical') throw badRequest('Critical announcements can’t be closed', 'NOT_DISMISSIBLE');
  await Announcement.updateOne({ _id: a._id }, { $addToSet: { dismissedBy: me } });
  res.json({ ok: true });
}