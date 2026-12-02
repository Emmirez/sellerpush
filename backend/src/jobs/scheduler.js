import cron from 'node-cron';
import User from '../models/User.js';
import { Campaign, Investment, Watch } from '../models/campaign.js';
import { ReferralBonus, Subscription, SubscriptionPlan } from '../models/growth.js';
import { Restriction } from '../models/system.js';
import { Transaction, Wallet } from '../models/finance.js';
import { refreshRates } from '../services/fx.js';
import { reconcile } from '../services/ledger.js';
import { closeCampaign, calculateSettlements } from '../services/campaigns.js';
import { reverseUntransferred } from '../services/referrals.js';
import { getSetting, setSetting } from '../services/settings.js';
import { notify, alertSuperAdmins } from '../services/notify.js';
import { runBackup } from '../services/backup.js';
import { announcementsDue } from '../services/announcements.js';
import { activateSubscription } from '../controllers/admin/memberController.js';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { recordError } from '../services/monitoring.js';
import { fromCents } from '../utils/money.js';

const running = new Set();
function job(name, schedule, fn) {
  cron.schedule(schedule, async () => {
    if (running.has(name)) return;
    running.add(name);
    try { await fn(); } catch (err) { logger.error(`Job ${name} failed`, { message: err.message }); await recordError({ source: 'backend', severity: 'error', message: `Job ${name}: ${err.message}`, stack: err.stack }); } finally { running.delete(name); }
  }, { timezone: 'UTC' });
}

/** Closes campaigns at their closing date, marks maturities and calculates settlements for review. */
export async function campaignLifecycle() {
  const now = new Date();
  const closing = await Campaign.find({ status: { $in: ['published', 'fully_subscribed', 'paused'] }, closingDate: { $lte: now }, closedAt: null });
  for (const c of closing) await closeCampaign(c, null);
  const maturing = await Investment.distinct('campaign', { status: { $in: ['active', 'cancellation_requested'] }, maturityDate: { $lte: now } });
  for (const id of maturing) await calculateSettlements(id, null);
  // Watchlist "closing soon" alerts (48h)
  const soon = await Campaign.find({ status: 'published', closingDate: { $gt: now, $lte: new Date(now.getTime() + 48 * 3600000) } }).lean();
  for (const c of soon) {
    const watchers = await Watch.find({ campaign: c._id, 'alerts.closingSoon': { $ne: false }, 'lastNotified.closingSoon': { $exists: false } });
    for (const w of watchers) { await notify(w.user, { category: 'watchlist', title: `${c.name} closes soon`, body: `Closes ${c.closingDate.toUTCString()}.`, link: `/dashboard/campaigns/${c._id}` }); w.lastNotified = { ...(w.lastNotified || {}), closingSoon: new Date() }; w.markModified('lastNotified'); await w.save(); }
  }
}

export async function referralExpiry() {
  const settings = await getSetting('referral');
  const now = new Date();
  for (const b of await ReferralBonus.find({ status: 'eligible', remaining: { $gt: 0 }, expiresAt: { $lte: now } })) {
    await reverseUntransferred(b, { status: 'expired', explanation: 'Expired before it was moved to your available balance' });
  }
  const remind = new Date(now.getTime() + (settings.reminderDays || 7) * 86400000);
  for (const b of await ReferralBonus.find({ status: 'eligible', remaining: { $gt: 0 }, expiresAt: { $lte: remind }, remindedAt: null })) {
    await notify(b.referrer, { category: 'referral', title: 'Referral reward expiring soon', body: `$${fromCents(b.remaining).toFixed(2)} expires on ${b.expiresAt.toDateString()}.`, link: '/dashboard/referrals' });
    b.remindedAt = now; await b.save();
  }
  const p = await getSetting('referralProgramme');
  if (p.scheduledActivation && new Date(p.scheduledActivation) <= now && p.status !== 'active') await setSetting('referralProgramme', { ...p, status: 'active', scheduledActivation: null });
  if (p.scheduledClosure && new Date(p.scheduledClosure) <= now && p.status === 'active') await setSetting('referralProgramme', { ...p, status: 'paused', scheduledClosure: null, message: 'The referral programme has closed.' });
}

/** Renewal notices, automatic renewals (opt-in) and expiry. Expiry never restricts ordinary features. */
export async function subscriptions() {
  const now = new Date();
  for (const s of await Subscription.find({ status: 'active', endsAt: { $lte: new Date(now.getTime() + 3 * 86400000), $gt: now }, renewalNotifiedAt: null })) {
    await notify(s.user, { category: 'upgrades', title: s.autoRenew ? 'Your seller tools plan renews soon' : 'Your seller tools plan expires soon', body: `${s.planName} ${s.autoRenew ? 'renews' : 'ends'} on ${s.endsAt.toDateString()}${s.autoRenew ? ` at $${fromCents(s.priceUsd).toFixed(2)}` : ''}.`, link: '/dashboard/seller-tools' });
    s.renewalNotifiedAt = now; await s.save();
  }
  for (const s of await Subscription.find({ status: 'active', endsAt: { $lte: now } })) {
    if (s.autoRenew) {
      const plan = await SubscriptionPlan.findById(s.plan);
      const user = await User.findById(s.user);
      try {
        if (!plan?.active) throw new Error('Plan no longer available');
        s.status = 'expired'; await s.save();
        await activateSubscription(null, user, plan, s.priceUsd, 'Automatic renewal (member opted in)');
        continue;
      } catch (err) {
        await notify(s.user, { category: 'upgrades', title: 'Renewal failed', body: `We couldn't renew ${s.planName}: ${err.code === 'INSUFFICIENT_FUNDS' ? 'insufficient available balance' : err.message}. Premium tools are now locked; your account features are unaffected.`, link: '/dashboard/seller-tools' });
      }
    }
    s.status = 'expired'; await s.save();
  }
}

export async function housekeeping() {
  const now = new Date();
  // Temporary suspensions and restrictions end automatically
  for (const u of await User.find({ status: 'suspended', 'suspension.type': 'temporary', 'suspension.until': { $lte: now } })) {
    u.status = 'active'; u.suspension = undefined; await u.save();
    await notify(u, { category: 'suspension', title: 'Your suspension has ended', body: 'Normal account features are available again.' });
  }
  await Restriction.updateMany({ active: true, until: { $lte: now } }, { $set: { active: false, liftedAt: now } });
  // Recently Deleted keeps items 30 days, then they leave the member's view (records retained)
  const cutoff = new Date(now.getTime() - 30 * 86400000);
  await Transaction.updateMany({ hiddenAt: { $lte: cutoff }, purgedFromViewAt: null }, { $set: { purgedFromViewAt: now } });
  await Investment.updateMany({ hiddenAt: { $lte: cutoff }, purgedFromViewAt: null }, { $set: { purgedFromViewAt: now } });
}

export function startJobs() {
  job('fx', config.fx.cron, refreshRates);
  job('campaigns', '*/10 * * * *', campaignLifecycle);
  job('announcements', '* * * * *', announcementsDue);
  job('referrals', '20 * * * *', referralExpiry);
  job('subscriptions', '40 * * * *', subscriptions);
  job('housekeeping', '*/15 * * * *', housekeeping);
  job('reconciliation', '0 4 * * *', () => reconcile({ type: 'full' }));
  job('backup', config.backups.cron, async () => { await runBackup(); });
  logger.info('Scheduled jobs started');
}

export { Wallet, alertSuperAdmins };
