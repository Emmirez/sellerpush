import User from '../models/User.js';
import { Notification } from '../models/system.js';
import { Announcement } from '../models/announcement.js';
import { sendEmail } from './email.js';
import { sendPush } from './notify.js';
import { emitToAll, emitToUser } from '../sockets/io.js';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Live = started, not past its end date, not ended early. */
export const liveFilter = (now = new Date()) => ({
  endedAt: null,
  startsAt: { $lte: now },
  $or: [{ endsAt: null }, { endsAt: { $gt: now } }],
});

export function statusOf(a, now = new Date()) {
  if (a.endedAt || (a.endsAt && a.endsAt <= now)) return 'ended';
  if (a.startsAt > now) return 'scheduled';
  return 'live';
}

/** Tells the right dashboards to refresh their banners. */
export function broadcast(a) {
  if (a.audience === 'member' && a.user) emitToUser(a.user, 'announcement', { id: a._id });
  else emitToAll('announcement', { id: a._id });
}

const absolute = (url) => (url?.startsWith('/') ? `${config.siteUrl}${url}` : url);

/**
 * Runs once when an announcement goes live: refreshes banners and, if chosen,
 * sends a bell/push notification and/or an email to each targeted member.
 */
export async function deliver(announcement) {
  const a = await Announcement.findOneAndUpdate({ _id: announcement._id, deliveredAt: null }, { $set: { deliveredAt: new Date() } }, { new: true });
  if (!a) return; // already delivered
  broadcast(a);
  if (!a.sendNotification && !a.sendEmail) return;
  const filter = a.audience === 'member' ? { _id: a.user } : { role: 'member', status: { $in: ['active', 'suspended'] } };
  const link = a.ctaUrl?.startsWith('/') ? a.ctaUrl : '/dashboard';
  for await (const u of User.find(filter).select('email name status preferences').cursor()) {
    try {
      if (a.sendNotification) {
        const n = await Notification.create({ user: u._id, category: 'announcements', title: a.title, body: a.message, link });
        emitToUser(u._id, 'notification', n);
        await sendPush(u, { title: a.title, body: a.message, link });
      }
      if (a.sendEmail && u.email) {
        await sendEmail({
          to: u.email, subject: a.title, title: a.title, template: 'announcement', user: u._id,
          body: `<p>${esc(a.message).replace(/\n/g, '<br>')}</p>`,
          cta: a.ctaUrl ? { label: a.ctaLabel || 'Open SellerPush', url: absolute(a.ctaUrl) } : { label: 'Open SellerPush', url: `${config.siteUrl}/dashboard` },
        });
      }
    } catch (err) { logger.error('Announcement delivery failed', { announcement: String(a._id), message: err.message }); }
  }
}

/** Scheduler: delivers announcements whose start time has arrived, and refreshes banners that just ended. */
export async function announcementsDue() {
  const now = new Date();
  const due = await Announcement.find({ ...liveFilter(now), deliveredAt: null }).lean();
  for (const a of due) await deliver(a);
  const justEnded = await Announcement.find({ endedAt: null, endsAt: { $lte: now, $gt: new Date(now.getTime() - 60000) } }).lean();
  justEnded.forEach(broadcast);
}


/**
 * "New push" banner created when a campaign is published: all members, banner only
 * (no email/notification — opted-in members get the campaign's own publish alert).
 * It starts with the campaign and ends at its closing date; it's hidden whenever the campaign isn't open.
 */
export async function campaignBanner(c, admin) {
  const now = new Date();
  const desc = String(c.description || '').replace(/\s+/g, ' ').trim();
  const a = await Announcement.create({
    type: 'campaign', audience: 'all', campaign: c._id,
    title: `New push: ${c.name}`.slice(0, 120),
    message: (desc.length > 220 ? `${desc.slice(0, 217)}…` : desc) || 'A new push campaign is open for backing.',
    ctaLabel: 'View push', ctaUrl: `/dashboard/campaigns/${c._id}`,
    startsAt: c.startDate && c.startDate > now ? c.startDate : now,
    endsAt: c.closingDate && c.closingDate > now ? c.closingDate : null,
    sendNotification: false, sendEmail: false, createdBy: admin?._id,
  });
  if (statusOf(a) === 'live') await deliver(a);
  return a;
}

/** Keeps a push banner's end date in line with the campaign's closing date (e.g. after an extension). */
export async function syncCampaignBanner(c) {
  const rows = await Announcement.find({ campaign: c._id, endedAt: null });
  for (const a of rows) { a.endsAt = c.closingDate || null; await a.save(); broadcast(a); }
}