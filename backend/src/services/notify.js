import webpush from 'web-push';
import { Notification, NotificationDelivery } from '../models/system.js';
import { PushSubscription } from '../models/auth.js';
import User from '../models/User.js';
import { sendEmail } from './email.js';
import { config } from '../config/env.js';
import { emitToUser } from '../sockets/io.js';

if (config.vapid.publicKey && config.vapid.privateKey) webpush.setVapidDetails(config.vapid.subject, config.vapid.publicKey, config.vapid.privateKey);

/**
 * Channel rules (spec §20):
 *  - security: email only (critical)          - transactions/investments/maturity/disputes/reports/settlements/warnings: in-app only
 *  - kyc: in-app (seen on next login)         - suspension: email + in-app
 *  - referral, support, new_campaigns, upgrades, watchlist: member-selected channels
 */
const FIXED = {
  security: ['email'], deposits_withdrawals: ['in_app'], investments: ['in_app'], maturity: ['in_app'], disputes: ['in_app'], reports: ['in_app'],
  warnings: ['in_app'], kyc: ['in_app'], suspension: ['email', 'in_app'], transfers: ['in_app'], account: ['in_app'], system: ['in_app'],
};
const SELECTABLE = ['referral', 'support', 'new_campaigns', 'upgrades', 'watchlist'];

function channelsFor(user, category) {
  if (FIXED[category]) return FIXED[category];
  if (SELECTABLE.includes(category)) {
    const prefKey = category === 'watchlist' ? 'new_campaigns' : category;
    const p = user.preferences?.notifications?.[prefKey] || {};
    return ['email', 'in_app', 'push'].filter((ch) => p[ch] ?? ch !== 'push');
  }
  return ['in_app'];
}

export async function sendPush(user, { title, body, link }) {
  if (!config.vapid.privateKey) return;
  const subs = await PushSubscription.find({ user: user._id });
  for (const sub of subs) {
    const d = await NotificationDelivery.create({ user: user._id, channel: 'push', recipientLabel: user.email, template: title, status: 'queued' });
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify({ title, body, url: link }));
      d.set({ status: 'sent', attempts: 1, sentAt: new Date() });
    } catch (err) {
      d.set({ status: 'failed', attempts: 1, lastError: err.message });
      if (err.statusCode === 404 || err.statusCode === 410) await sub.deleteOne();
    }
    await d.save();
  }
}

/** Sends a notification on the channels allowed for its category. */
export async function notify(userOrId, { category = 'system', title, body, link, emailBody, cta }) {
  const user = userOrId?._id ? userOrId : await User.findById(userOrId);
  if (!user) return;
  const channels = channelsFor(user, category);
  if (channels.includes('in_app')) {
    const n = await Notification.create({ user: user._id, category, title, body, link });
    emitToUser(user._id, 'notification', n);
  }
  if (channels.includes('email') && user.email && user.status !== 'deleted') {
    await sendEmail({ to: user.email, subject: title, body: emailBody || `<p>${body}</p>`, cta, template: category, user: user._id });
  }
  if (channels.includes('push')) await sendPush(user, { title, body, link });
}

export async function alertSuperAdmins(title, body, link) {
  const admins = await User.find({ role: 'super_admin' });
  for (const a of admins) await Notification.create({ user: a._id, category: 'system', title, body, link });
}

export async function notifyStaff(title, body, link) {
  const staff = await User.find({ role: { $in: ['super_admin', 'admin'] }, status: 'active' });
  for (const a of staff) {
    const n = await Notification.create({ user: a._id, category: 'system', title, body, link });
    emitToUser(a._id, 'notification', n); // admin bell updates straight away
    emitToUser(a._id, 'staff:attention', { link }); // refreshes the admin menu badges straight away
    sendPush(a, { title, body, link }).catch(() => {}); // phone/desktop push, if this admin allowed notifications
  }
}
