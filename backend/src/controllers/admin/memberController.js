import User from '../../models/User.js';
import { Device, Session } from '../../models/auth.js';
import { Wallet, Transaction } from '../../models/finance.js';
import { Restriction, Warning, SecurityEvent } from '../../models/system.js';
import { SubscriptionPlan, Subscription } from '../../models/growth.js';
import { Kyc, KycAccessLog } from '../../models/support.js';
import { postJournal, move } from '../../services/ledger.js';
import { withTxn, s } from '../../services/txn.js';
import { audit } from '../../services/audit.js';
import { notify } from '../../services/notify.js';
import { removeFile, privateUrl } from '../../services/storage.js';
import { txOut } from '../../services/serializers.js';
import { can, isSuper } from '../../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { fromCents, parseAmount, toCents } from '../../utils/money.js';
import { addDays, clientIp, makeRef, pagedFind, searchRegex, dateRange } from '../../utils/helpers.js';

const RESTRICTIONS = ['block_withdrawals', 'block_deposits', 'block_investments', 'block_transfers', 'block_referral_transfers', 'block_upgrades', 'block_integrations', 'suspend_login'];

export async function list(req, res) {
  const filter = { role: 'member' };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.kyc) filter.kycStatus = req.query.kyc;
  if (req.query.restricted === '1') filter._id = { $in: await Restriction.distinct('user', { active: true }) };
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ name: rx }, { username: rx }, { email: rx }, { sellerPushId: rx }];
  const out = await pagedFind(User, filter, req);
  const wallets = new Map((await Wallet.find({ user: { $in: out.items.map((u) => u._id) } }).lean()).map((w) => [String(w.user), w]));
  out.items = out.items.map((u) => { const w = wallets.get(String(u._id)); return { _id: u._id, name: u.name, username: u.usernameDisplay || u.username, email: u.email, sellerPushId: u.sellerPushId, country: u.country, avatarUrl: u.avatar?.url, kycStatus: u.kycStatus, status: u.status, createdAt: u.createdAt, wallet: { available: fromCents(w?.available), invested: fromCents(w?.invested) } }; });
  res.json(out);
}

export async function get(req, res) {
  const u = await User.findById(req.params.id);
  if (!u || u.role !== 'member') throw notFound();
  const [w, devices, restrictions, warnings, events, sub, plans, referrer] = await Promise.all([
    Wallet.findOne({ user: u._id }).lean(), Device.find({ user: u._id, verified: true }).sort({ lastActiveAt: -1 }).lean(),
    Restriction.find({ user: u._id }).sort({ createdAt: -1 }).lean(), Warning.find({ user: u._id }).sort({ createdAt: -1 }).lean(),
    SecurityEvent.find({ user: u._id }).sort({ createdAt: -1 }).limit(20).lean(), Subscription.findOne({ user: u._id, status: 'active', endsAt: { $gt: new Date() } }).lean(),
    SubscriptionPlan.find({ active: true }).lean(), u.referredBy ? User.findById(u.referredBy).select('username').lean() : null,
  ]);
  res.json({
    member: {
      ...u.toClient(), avatarReports: u.avatarReports, onboarding: u.onboarding, limits: u.limits, referralExceptions: u.referralExceptions, deletionRequest: u.deletionRequest,
      referredBy: referrer?.username, suspension: u.suspension,
      wallet: { available: fromCents(w?.available), reserved: fromCents(w?.reserved), invested: fromCents(w?.invested), referral: fromCents(w?.referral) },
      devices: devices.map((d) => ({ id: d._id, name: d.name, lastActiveAt: d.lastActiveAt })),
      subscription: sub ? { active: true, planName: sub.planName, endsAt: sub.endsAt } : null,
    },
    restrictions, warnings, securityEvents: events, plans: plans.map((p) => ({ ...p, priceUsd: fromCents(p.priceUsd) })),
  });
}

export async function memberTransactions(req, res) {
  res.json(await pagedFind(Transaction, { user: req.params.id }, req, { lean: false, map: (t) => txOut(t, { admin: true }) }));
}

export async function action(req, res) {
  const u = await User.findById(req.params.id);
  if (!u || u.role !== 'member') throw notFound();
  const b = req.body || {};
  const a = req.params.action;
  const manage = can(req.user, 'members.manage');
  const before = { status: u.status, kycStatus: u.kycStatus };
  let message = 'Done';
  switch (a) {
    case 'restrictions': {
      if (!manage) throw forbidden();
      if (!RESTRICTIONS.includes(b.type) || !b.reason) throw badRequest('Choose a restriction and give a reason');
      await Restriction.create({ user: u._id, type: b.type, reason: b.reason, until: b.until ? new Date(b.until) : undefined, by: req.user._id, byName: req.user.name });
      if (b.type === 'suspend_login') await Session.deleteMany({ user: u._id });
      message = 'Restriction applied'; break;
    }
    case 'warnings': {
      if (!manage) throw forbidden();
      if (!b.reason || !b.correctiveAction) throw badRequest('Reason and corrective action are required');
      await Warning.create({ user: u._id, reason: b.reason, correctiveAction: b.correctiveAction, deadline: b.deadline || undefined, by: req.user._id });
      await notify(u, { category: 'warnings', title: 'Formal account warning', body: `${b.reason} Required action: ${b.correctiveAction}`, link: '/dashboard/notifications?tab=warnings' });
      message = 'Warning issued'; break;
    }
    case 'suspend': {
      if (!manage) throw forbidden();
      if (b.type === 'permanent' && !isSuper(req.user)) throw forbidden('Only Super Admin can impose permanent suspension');
      if (b.type === 'temporary' && !b.until) throw badRequest('Choose an end date for a temporary suspension');
      u.status = 'suspended';
      u.suspension = { type: b.type || 'temporary', until: b.type === 'permanent' ? undefined : new Date(b.until), reason: b.reason, by: req.user._id, at: new Date() };
      u.publicProfile = false;
      await notify(u, { category: 'suspension', title: 'Your account has been suspended', body: 'Your SellerPush account has been suspended. You can still sign in to view your records. Please contact Support for more information.', emailBody: '<p>Your SellerPush account has been suspended. You can still sign in to view your records and contact Support, but restricted activities are unavailable.</p>' });
      message = 'Account suspended'; break;
    }
    case 'reinstate': {
      if (!manage) throw forbidden();
      if (u.suspension?.type === 'permanent' && !isSuper(req.user)) throw forbidden('Only Super Admin can lift a permanent suspension');
      u.status = 'active'; u.suspension = undefined;
      await notify(u, { category: 'suspension', title: 'Your account has been reinstated', body: 'Normal account features are available again, subject to the usual verification and security requirements.' });
      message = 'Account reinstated'; break;
    }
    case 'investment-limit': {
      if (!isSuper(req.user)) throw forbidden();
      u.limits = { maxActiveInvestment: b.maxActiveInvestment === '' || b.maxActiveInvestment == null ? undefined : Number(b.maxActiveInvestment) };
      message = 'Limit saved'; break;
    }
    case 'referral-exceptions': {
      if (!isSuper(req.user)) throw forbidden();
      const n = (v) => (v === '' || v == null ? undefined : Number(v));
      u.referralExceptions = { minQualifyingInvestment: n(b.minQualifyingInvestment), rewardCap: n(b.rewardCap), waiveDepositRequirement: !!b.waiveDepositRequirement };
      message = 'Exceptions saved'; break;
    }
    case 'subscriptions': {
      if (!can(req.user, 'subscriptions.manage')) throw forbidden();
      const { Restriction: R } = await import('../../models/system.js');
      if (await R.exists({ user: u._id, type: 'block_upgrades', active: true })) throw forbidden('Upgrades are restricted for this member');
      const plan = await SubscriptionPlan.findOne({ _id: b.planId, active: true });
      if (!plan) throw badRequest('Choose an active plan');
      if (!b.agreementNote) throw badRequest('Record how the member agreed to the plan');
      const price = b.agreedPriceUsd !== '' && b.agreedPriceUsd != null ? parseAmount(b.agreedPriceUsd, { min: 0 }) : plan.priceUsd;
      await activateSubscription(req.user, u, plan, price, b.agreementNote);
      message = `${plan.name} activated`; break;
    }
    case '2fa-reset': {
      if (!isSuper(req.user)) throw forbidden('Super Admin gives final approval for 2FA resets');
      if (!b.verificationNote) throw badRequest('Record the identity verification');
      await User.updateOne({ _id: u._id }, { $set: { 'twoFactor.enabled': false }, $unset: { 'twoFactor.secretEnc': 1, 'twoFactor.recoveryCodes': 1 } });
      await Session.deleteMany({ user: u._id });
      await notify(u, { category: 'security', title: 'Two-factor authentication was reset', body: 'After identity verification, Support reset your two-factor authentication. Set it up again from your Security page.' });
      message = '2FA reset'; break;
    }
    case 'device-approvals': {
      if (!can(req.user, 'support.identity_verify')) throw forbidden();
      if (!b.verificationNote) throw badRequest('Record the identity verification');
      // Next sign-in from a device with this description is pre-approved for 24h (alternative to the email code)
      const { VerificationCode } = await import('../../models/auth.js');
      await VerificationCode.create({ user: u._id, purpose: 'device_preapproval', expiresAt: addDays(new Date(), 1), meta: { deviceName: b.deviceName, note: b.verificationNote, by: req.user._id } });
      message = 'Alternative device verification approved for 24 hours'; break;
    }
    case 'deletion': {
      if (!isSuper(req.user)) throw forbidden();
      if (u.deletionRequest?.status !== 'pending') throw conflict('No pending deletion request');
      if (b.decision === 'approve') {
        const w = await Wallet.findOne({ user: u._id }).lean();
        if (w && (w.available + w.reserved + w.invested + w.referral) > 0) throw conflict('The member still has balances or investments');
        // Anonymise personal data; retain financial/audit records. KYC documents follow the retention period.
        u.set({ name: 'Deleted member', email: `deleted+${u._id}@sellerpush.invalid`, phone: undefined, username: `deleted${String(u._id).slice(-10)}`, usernameDisplay: undefined, avatar: undefined, status: 'deleted', publicProfile: false, onboarding: undefined, preferences: { language: 'en', currency: 'USD' } });
        u.deletionRequest.status = 'approved';
        await Session.deleteMany({ user: u._id }); await Device.deleteMany({ user: u._id });
        await Kyc.updateMany({ user: u._id }, { $set: { retainUntil: addDays(new Date(), 365 * 5) } });
      } else { u.status = 'active'; u.deletionRequest.status = 'rejected'; }
      u.deletionRequest.decidedAt = new Date(); u.deletionRequest.decidedBy = req.user._id;
      message = b.decision === 'approve' ? 'Personal data anonymised; financial records retained' : 'Request rejected'; break;
    }
    case 'reactivate': {
      if (!isSuper(req.user)) throw forbidden();
      if (u.status !== 'deactivated') throw conflict('Account is not deactivated');
      if (!b.verificationNote) throw badRequest('Record the verification');
      u.status = 'active'; message = 'Account reactivated'; break;
    }
    case 'avatar-removal': {
      if (!isSuper(req.user)) throw forbidden('Super Admin makes the final removal decision');
      if (!b.reason) throw badRequest('Reason required');
      if (u.avatar?.publicId) await removeFile({ publicId: u.avatar.publicId });
      u.avatar = undefined; u.avatarReports = 0;
      await notify(u, { category: 'account', title: 'Profile picture removed', body: `Your profile picture was removed: ${b.reason}` });
      message = 'Picture removed'; break;
    }
    default: throw notFound();
  }
  await u.save();
  await audit(req, { action: `member.${a}`, area: 'members', targetType: 'User', targetId: u._id, targetLabel: `@${u.username}`, before, after: { ...b, password: undefined, status: u.status } });
  res.json({ message });
}

export async function liftRestriction(req, res) {
  if (!can(req.user, 'members.manage')) throw forbidden();
  const r = await Restriction.findOneAndUpdate({ _id: req.params.rid, user: req.params.id, active: true }, { $set: { active: false, liftedAt: new Date(), liftedBy: req.user._id } }, { new: true });
  if (!r) throw notFound();
  await audit(req, { action: 'member.restriction_lift', area: 'members', targetId: r.user, after: { type: r.type } });
  res.json({ message: 'Restriction lifted' });
}

export async function resolveWarning(req, res) {
  if (!can(req.user, 'members.manage')) throw forbidden();
  await Warning.updateOne({ _id: req.params.wid, user: req.params.id }, { $set: { status: 'resolved', resolvedAt: new Date() } });
  await audit(req, { action: 'member.warning_resolve', area: 'members', targetId: req.params.id });
  res.json({ message: 'Warning resolved' });
}

/** Deducts the agreed fee from available balance (ledger) and grants access. Extends if already active. */
export async function activateSubscription(admin, user, plan, priceCents, agreementNote) {
  const current = await Subscription.findOne({ user: user._id, status: 'active', endsAt: { $gt: new Date() } }).sort({ endsAt: -1 });
  const startsAt = current ? current.endsAt : new Date();
  const sub = await withTxn(async (session) => {
    const ref = makeRef('SUB');
    const tx = new Transaction({ user: user._id, kind: 'subscription', status: 'completed', reference: ref, direction: 'debit', amountUsd: priceCents, netUsd: priceCents, description: `${plan.name}`, processedBy: admin?._id, processedAt: new Date(), meta: { planName: plan.name, startsAt, endsAt: addDays(startsAt, plan.durationDays) } });
    if (priceCents > 0) await postJournal({ lines: move(priceCents, { account: 'member_available', owner: user._id }, { account: 'subscription_revenue' }), transaction: tx, memo: `Subscription ${plan.name}`, by: admin?._id }, session);
    const sDoc = new Subscription({ user: user._id, plan: plan._id, planName: plan.name, period: plan.period, durationDays: plan.durationDays, priceUsd: priceCents, startsAt, endsAt: addDays(startsAt, plan.durationDays), autoRenew: current?.autoRenew || false, activatedBy: admin?._id, agreementNote });
    if (current) { current.status = 'superseded'; await current.save(s(session)); }
    await tx.save(s(session)); await sDoc.save(s(session));
    return sDoc;
  });
  await notify(user, { category: 'upgrades', title: 'Seller tools unlocked', body: `${plan.name} is active until ${sub.endsAt.toDateString()}.`, link: '/dashboard/seller-tools' });
  return sub;
}

// ================= KYC (Super Admin only) =================
export async function kycStats(req, res) {
  const rows = await Kyc.aggregate([{ $sort: { createdAt: -1 } }, { $group: { _id: '$user', status: { $first: '$status' } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]);
  const stats = Object.fromEntries(rows.map((r) => [r._id, r.n]));
  stats.total = rows.reduce((a, r) => a + r.n, 0);
  res.json({ stats });
}
export async function kycList(req, res) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.documentType) filter.documentType = req.query.documentType;
  const range = dateRange(req.query.from, req.query.to); if (range) filter.submittedAt = range;
  const rx = searchRegex(req.query.q);
  if (rx) { const ids = await User.find({ $or: [{ username: rx }, { email: rx }, { name: rx }] }).distinct('_id'); filter.$or = [{ fullName: rx }, { user: { $in: ids } }]; }
  res.json(await pagedFind(Kyc, filter, req, { sort: { priority: -1, submittedAt: 1 }, populate: { path: 'user', select: 'username' }, map: (k) => ({ _id: k._id, fullName: k.fullName, username: k.user?.username, country: k.country, documentType: k.documentType, attempt: k.attempt, submittedAt: k.submittedAt, status: k.status, priority: k.priority }) }));
}
export async function kycGet(req, res) {
  const k = await Kyc.findById(req.params.id).populate('user', 'name username').lean();
  if (!k) throw notFound();
  res.json({ application: { ...k, documents: k.documents.map((d) => ({ id: d.id, label: d.label, mime: d.mime })) } });
}
export async function kycDocument(req, res) {
  const k = await Kyc.findById(req.params.id).populate('user', 'username');
  const d = k?.documents.find((x) => x.id === req.params.docId);
  if (!d) throw notFound();
  const actionType = req.query.action === 'download' ? 'download' : 'view';
  await KycAccessLog.create({ admin: req.user._id, adminName: req.user.name, member: k.user._id, memberUsername: k.user.username, kyc: k._id, documentId: d.id, documentLabel: d.label, action: actionType, ip: clientIp(req), device: req.get('user-agent')?.slice(0, 300) });
  res.json({ url: privateUrl({ publicId: d.publicId, mime: d.mime, storage: d.storage }, { download: actionType === 'download' }) });
}
export async function kycAction(req, res) {
  const k = await Kyc.findById(req.params.id);
  if (!k) throw notFound();
  const a = req.params.action; const b = req.body || {};
  const user = await User.findById(k.user);
  const setUser = async (status) => { user.kycStatus = status; await user.save(); };
  switch (a) {
    case 'start': if (k.status !== 'pending_review') throw conflict('Not pending'); k.status = 'under_review'; await setUser('under_review'); break;
    case 'approve': if (!['pending_review', 'under_review'].includes(k.status)) throw conflict('Not under review'); k.status = 'verified'; k.reason = undefined; await setUser('verified'); break;
    case 'resubmit': if (!b.reason) throw badRequest('Reason required'); k.status = 'resubmission_required'; k.reason = b.reason; await setUser('resubmission_required'); break;
    case 'reject': if (!b.reason) throw badRequest('Reason required'); k.status = 'rejected'; k.reason = b.reason; await setUser('rejected'); break;
    case 'authorise-replacement': if (!b.reason) throw badRequest('Reason required'); k.replacementAuthorised = true; break;
    case 'investigate': {
      if (!b.reason) throw badRequest('Reason required');
      if (b.restrictWithdrawals !== false) await Restriction.create({ user: user._id, type: 'block_withdrawals', reason: `KYC investigation: ${b.reason}`, by: req.user._id, byName: req.user.name });
      break;
    }
    case 'priority': k.priority = !!b.priority; break;
    default: throw notFound();
  }
  k.history.push({ action: a, reason: b.reason, by: req.user._id });
  k.reviewedBy = req.user._id; k.reviewedAt = new Date();
  await k.save();
  // KYC decisions appear on the dashboard at next login — no immediate email/push (spec §20)
  if (['approve', 'resubmit', 'reject'].includes(a)) {
    const { Notification } = await import('../../models/system.js');
    await Notification.create({ user: user._id, category: 'kyc', title: { approve: 'Identity verified', resubmit: 'Please resubmit your documents', reject: 'Identity verification unsuccessful' }[a], body: b.reason || 'You can now withdraw funds.', link: '/dashboard/verification' });
  }
  await audit(req, { action: `kyc.${a}`, area: 'kyc', targetType: 'Kyc', targetId: k._id, targetLabel: `@${user.username}`, after: { status: k.status, reason: b.reason } });
  res.json({ message: 'Updated' });
}
export async function kycAccessLogs(req, res) {
  const filter = {};
  if (req.query.action) filter.action = req.query.action;
  const range = dateRange(req.query.from, req.query.to); if (range) filter.createdAt = range;
  const rx = searchRegex(req.query.q); if (rx) filter.$or = [{ adminName: rx }, { memberUsername: rx }, { documentLabel: rx }];
  res.json(await pagedFind(KycAccessLog, filter, req));
}

export { toCents };
