import User from '../../models/User.js';
import { Announcement, ANNOUNCEMENT_TYPES } from '../../models/announcement.js';
import { broadcast, deliver, statusOf } from '../../services/announcements.js';
import { audit } from '../../services/audit.js';
import { can } from '../../middleware/auth.js';
import { logger } from '../../utils/logger.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { pagedFind, searchRegex } from '../../utils/helpers.js';

const guard = (req) => { if (!can(req.user, 'announcements.manage')) throw forbidden(); };

const out = (a) => ({
  ...a,
  dismissedBy: undefined,
  dismissedCount: a.dismissedBy?.length || 0,
  username: a.user?.username, memberName: a.user?.name, user: a.user?._id || a.user,
  status: statusOf(a),
});

async function findMember(value) {
  const v = String(value || '').trim();
  if (!v) throw badRequest('Enter the member’s username, email or SellerPush ID');
  const u = await User.findOne({ role: 'member', ...(v.includes('@') ? { email: v.toLowerCase() } : /^SP-/i.test(v) ? { sellerPushId: v.toUpperCase() } : { username: v.toLowerCase().replace(/^@/, '') }) });
  if (!u) throw notFound('Member not found');
  return u;
}

const date = (v) => (v ? new Date(v) : null);

/** Validates the form. Button links must be a site path (/dashboard/...) or an https:// address. */
async function parse(body, { partial = false } = {}) {
  const d = {};
  if (!partial || body.type !== undefined) { if (!ANNOUNCEMENT_TYPES.includes(body.type)) throw badRequest('Choose a type'); d.type = body.type; }
  if (!partial || body.title !== undefined) { d.title = String(body.title || '').trim().slice(0, 120); if (!d.title) throw badRequest('Add a title'); }
  if (!partial || body.message !== undefined) { d.message = String(body.message || '').trim().slice(0, 1000); if (!d.message) throw badRequest('Add a message'); }
  if (!partial || body.audience !== undefined) {
    d.audience = body.audience === 'member' ? 'member' : 'all';
    d.user = d.audience === 'member' ? (await findMember(body.member))._id : null;
  }
  if (!partial || body.startsAt !== undefined) d.startsAt = date(body.startsAt) || new Date();
  if (!partial || body.endsAt !== undefined) d.endsAt = date(body.endsAt);
  if ([d.startsAt, d.endsAt].some((x) => x && Number.isNaN(x.getTime()))) throw badRequest('Enter valid dates');
  if (d.startsAt && d.endsAt && d.endsAt <= d.startsAt) throw badRequest('The end must be after the start');
  if (!partial || body.ctaUrl !== undefined || body.ctaLabel !== undefined) {
    const url = String(body.ctaUrl || '').trim();
    if (url && !/^\/(?!\/)/.test(url) && !/^https:\/\//i.test(url)) throw badRequest('Button link must start with / (a SellerPush page) or https://');
    d.ctaUrl = url || undefined;
    d.ctaLabel = url ? (String(body.ctaLabel || '').trim().slice(0, 40) || 'Learn more') : undefined;
  }
  if (!partial || body.sendNotification !== undefined) d.sendNotification = body.sendNotification === true;
  if (!partial || body.sendEmail !== undefined) d.sendEmail = body.sendEmail === true;
  return d;
}

export async function list(req, res) {
  guard(req);
  const filter = {};
  const rx = searchRegex(req.query.q); if (rx) filter.$or = [{ title: rx }, { message: rx }];
  if (req.query.type) filter.type = req.query.type;
  const now = new Date();
  if (req.query.status === 'live') Object.assign(filter, { endedAt: null, startsAt: { $lte: now }, $and: [{ $or: [{ endsAt: null }, { endsAt: { $gt: now } }] }] });
  if (req.query.status === 'scheduled') Object.assign(filter, { endedAt: null, startsAt: { $gt: now } });
  if (req.query.status === 'ended') filter.$and = [{ $or: [{ endedAt: { $ne: null } }, { endsAt: { $lte: now } }] }];
  res.json(await pagedFind(Announcement, filter, req, { sort: { createdAt: -1 }, select: '+dismissedBy', populate: { path: 'user', select: 'username name' }, map: out }));
}

export async function create(req, res) {
  guard(req);
  const data = await parse(req.body);
  const a = await Announcement.create({ ...data, createdBy: req.user._id });
  await audit(req, { action: 'announcement.create', area: 'cms', targetId: a._id, targetLabel: a.title, after: data });
  if (statusOf(a) === 'live') deliver(a).catch((err) => logger.error('Announcement delivery failed', { message: err.message }));
  res.status(201).json({ announcement: out(a.toObject()), message: statusOf(a) === 'live' ? 'Announcement published' : 'Announcement scheduled' });
}

export async function update(req, res) {
  guard(req);
  const a = await Announcement.findById(req.params.id);
  if (!a) throw notFound();
  if (statusOf(a) === 'ended') throw conflict('This announcement has ended. Create a new one instead.');
  const data = await parse(req.body, { partial: true });
  if (a.deliveredAt) { delete data.sendNotification; delete data.sendEmail; } // already sent
  const before = a.toObject();
  a.set(data);
  if ((data.startsAt || data.endsAt) && a.endsAt && a.endsAt <= a.startsAt) throw badRequest('The end must be after the start');
  await a.save();
  await audit(req, { action: 'announcement.update', area: 'cms', targetId: a._id, targetLabel: a.title, before, after: data });
  if (statusOf(a) === 'live') { if (!a.deliveredAt) deliver(a).catch(() => {}); else broadcast(a); }
  res.json({ announcement: out(a.toObject()), message: 'Saved' });
}

/** Ends a live or scheduled announcement now; it disappears from dashboards straight away. */
export async function end(req, res) {
  guard(req);
  const a = await Announcement.findOneAndUpdate({ _id: req.params.id, endedAt: null }, { $set: { endedAt: new Date() } }, { new: true });
  if (!a) throw notFound();
  broadcast(a);
  await audit(req, { action: 'announcement.end', area: 'cms', targetId: a._id, targetLabel: a.title });
  res.json({ message: 'Announcement ended' });
}

export async function remove(req, res) {
  guard(req);
  const a = await Announcement.findByIdAndDelete(req.params.id);
  if (!a) throw notFound();
  broadcast(a);
  await audit(req, { action: 'announcement.delete', area: 'cms', targetLabel: a.title, before: a.toObject() });
  res.json({ message: 'Announcement deleted' });
}