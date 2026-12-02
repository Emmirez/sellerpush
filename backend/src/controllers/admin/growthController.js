import User from '../../models/User.js';
import { Referral, ReferralBonus, ReferralFlag, ReferralTerms, SubscriptionPlan, Subscription } from '../../models/growth.js';
import { getSetting, setSetting } from '../../services/settings.js';
import { releaseBonus, reverseUntransferred } from '../../services/referrals.js';
import { notify } from '../../services/notify.js';
import { audit } from '../../services/audit.js';
import { can, isSuper } from '../../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { fromCents, toCents } from '../../utils/money.js';
import { pagedFind, searchRegex } from '../../utils/helpers.js';

export async function settings(req, res) { res.json({ settings: await getSetting('referral'), programme: await getSetting('referralProgramme') }); }
export async function saveSettings(req, res) {
  const b = req.body || {};
  const before = await getSetting('referral');
  if (!['fixed', 'percent'].includes(b.rewardType)) throw badRequest('Invalid reward type');
  const tiers = (b.tiers || []).filter((t) => t.name && Number(t.threshold) > 0).map((t) => ({ name: String(t.name).slice(0, 30), threshold: Number(t.threshold), reward: Number(t.reward || 0) })).sort((a, z) => a.threshold - z.threshold);
  const next = { ...before, ...b, tiers };
  await setSetting('referral', next);
  await audit(req, { action: 'referral.settings', area: 'referrals', before, after: next });
  res.json({ message: 'Saved' });
}
export async function programme(req, res) {
  const p = await getSetting('referralProgramme');
  const a = req.params.action;
  const b = req.body || {};
  if (a === 'pause') Object.assign(p, { status: 'paused', message: b.message || 'The referral programme is currently paused.' });
  else if (a === 'activate') Object.assign(p, { status: 'active', message: '', scheduledActivation: null });
  else if (a === 'schedule') Object.assign(p, { scheduledActivation: b.activateAt || null, scheduledClosure: b.closeAt || null });
  else throw notFound();
  await setSetting('referralProgramme', p);
  if (a !== 'schedule' && b.channels !== 'none') {
    const filter = b.audience === 'all' ? { role: 'member', status: 'active' } : { role: 'member', status: 'active', 'referralTerms.version': { $exists: true } };
    const members = await User.find(filter).select('_id').lean();
    for (const m of members) await notify(m._id, { category: 'referral', title: a === 'pause' ? 'Referral programme paused' : 'Referral programme reopened', body: b.message || (a === 'pause' ? 'No new referral rewards are being awarded for now. Your existing rewards and history remain available.' : 'You can earn referral rewards again.'), link: '/dashboard/referrals' });
  }
  await audit(req, { action: `referral.programme.${a}`, area: 'referrals', after: p });
  res.json({ message: 'Programme updated' });
}
export async function terms(req, res) {
  const current = await ReferralTerms.findOne().sort({ version: -1 }).lean();
  const acceptances = await User.countDocuments({ 'referralTerms.version': current?.version });
  res.json({ current: { ...current, acceptances } });
}
export async function publishTerms(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const text = String(req.body.text || '').trim();
  if (text.length < 50) throw badRequest('Terms are too short');
  const last = await ReferralTerms.findOne().sort({ version: -1 }).lean();
  const t = await ReferralTerms.create({ version: (last?.version || 0) + 1, text, material: !!req.body.material, publishedBy: req.user._id, publishedAt: new Date() });
  await audit(req, { action: 'referral.terms.publish', area: 'referrals', before: { version: last?.version }, after: { version: t.version, material: t.material } });
  res.json({ message: `Version ${t.version} published` });
}
export async function bonuses(req, res) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const rx = searchRegex(req.query.q); if (rx) filter.reference = rx;
  res.json(await pagedFind(ReferralBonus, filter, req, { populate: [{ path: 'referrer', select: 'username' }, { path: 'referred', select: 'username' }], map: (b) => ({ ...b, amount: fromCents(b.amount), referrerUsername: b.referrer?.username, referredUsername: b.referred?.username }) }));
}
export async function bonusAction(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const b = await ReferralBonus.findById(req.params.id);
  if (!b) throw notFound();
  if (!req.body.reason) throw badRequest('Reason required');
  if (req.params.action === 'extend') {
    const d = new Date(req.body.newExpiry);
    if (Number.isNaN(d.getTime()) || d <= new Date()) throw badRequest('Choose a future date');
    b.extensions.push({ newExpiry: d, reason: req.body.reason, by: req.user._id, at: new Date() });
    b.expiresAt = d; await b.save();
  } else if (req.params.action === 'reverse') {
    if (!['pending', 'eligible'].includes(b.status)) throw conflict('Only untransferred rewards can be reversed');
    await reverseUntransferred(b, { status: 'reversed', explanation: 'Reversed after review under the referral programme terms', by: req.user._id });
    await notify(b.referrer, { category: 'referral', title: 'Referral reward reversed', body: 'A referral reward was reversed under the programme terms. Contact Support if you have questions.', link: '/dashboard/referrals/history' });
  } else throw notFound();
  await audit(req, { action: `referral.bonus.${req.params.action}`, area: 'referrals', targetId: b._id, targetLabel: b.reference, after: req.body });
  res.json({ message: 'Updated' });
}
export async function flags(req, res) {
  const filter = req.query.status ? { status: req.query.status } : {};
  const out = await pagedFind(ReferralFlag, filter, req, { populate: { path: 'user', select: 'username' } });
  for (const f of out.items) {
    const [r] = await ReferralBonus.aggregate([{ $match: { referrer: f.user?._id, status: { $in: ['pending', 'eligible', 'transferred'] } } }, { $group: { _id: null, t: { $sum: '$amount' } } }]);
    f.username = f.user?.username; f.amountAtRisk = fromCents(r?.t);
  }
  res.json(out);
}
export async function flagAction(req, res) {
  const f = await ReferralFlag.findById(req.params.id);
  if (!f) throw notFound();
  if (req.params.action === 'findings') {
    if (!can(req.user, 'referrals.investigate')) throw forbidden();
    f.set({ findings: req.body.findings, findingsBy: req.user._id, status: 'findings_submitted' });
  } else if (req.params.action === 'decide') {
    if (!isSuper(req.user)) throw forbidden('Super Admin makes the final decision');
    f.set({ decision: req.body.decision, decisionNote: req.body.note, decidedBy: req.user._id, decidedAt: new Date(), status: 'decided' });
    const held = await ReferralBonus.find({ referrer: f.user, status: { $in: ['pending', 'eligible'] } });
    if (req.body.decision === 'confirmed') {
      for (const b of held) await reverseUntransferred(b, { status: 'reversed', explanation: 'Reversed after a policy review', by: req.user._id });
      await ReferralBonus.updateMany({ referrer: f.user, status: 'transferred' }, { $set: { flagged: true } }); // transferred rewards stay flagged for authorised recovery
    } else {
      for (const b of held.filter((x) => x.status === 'pending')) await releaseBonus(b, req.user._id);
    }
  } else throw notFound();
  await f.save();
  await audit(req, { action: `referral.flag.${req.params.action}`, area: 'referrals', targetId: f._id, after: req.body });
  res.json({ message: 'Updated' });
}
export async function analytics(req, res) {
  const sum = async (status) => { const [r] = await ReferralBonus.aggregate([{ $match: { status: { $in: [].concat(status) } } }, { $group: { _id: null, t: { $sum: '$amount' } } }]); return fromCents(r?.t); };
  const [total, qualified] = await Promise.all([Referral.countDocuments(), Referral.countDocuments({ status: 'qualified' })]);
  const [liab] = await ReferralBonus.aggregate([{ $match: { status: { $in: ['eligible', 'pending'] } } }, { $group: { _id: null, t: { $sum: '$remaining' } } }]);
  const analyticsOut = {
    total, qualified, conversionRate: total ? (qualified / total) * 100 : 0, pending: await sum('pending'), awarded: await sum(['eligible', 'transferred']),
    reversed: await sum('reversed'), expired: await sum('expired'), liability: fromCents(liab?.t),
    fraudConfirmed: await ReferralFlag.countDocuments({ decision: 'confirmed' }), fraudCleared: await ReferralFlag.countDocuments({ decision: 'cleared' }),
  };
  res.json({ analytics: analyticsOut });
}
/** CSV export — Super Admin only (spec §18). */
export async function exportAnalytics(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const rows = await ReferralBonus.find().populate('referrer', 'username').populate('referred', 'username').sort({ createdAt: -1 }).lean();
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['reference,referrer,referred,type,amount_usd,status,created,expires', ...rows.map((b) => [b.reference, b.referrer?.username, b.referred?.username, b.rewardType, fromCents(b.amount), b.status, b.createdAt?.toISOString(), b.expiresAt?.toISOString()].map(esc).join(','))].join('\n');
  await audit(req, { action: 'referral.export', area: 'referrals', after: { rows: rows.length } });
  res.set({ 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="referral-report.csv"' }).send(csv);
}

// ---- Subscription plans ----
export async function plans(req, res) {
  const list = await SubscriptionPlan.find().sort({ durationDays: 1 }).lean();
  for (const p of list) { p.priceUsd = fromCents(p.priceUsd); p.activeSubscribers = await Subscription.countDocuments({ plan: p._id, status: 'active', endsAt: { $gt: new Date() } }); }
  res.json({ plans: list });
}
export async function savePlan(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const b = req.body || {};
  const data = {};
  if (b.name !== undefined) data.name = String(b.name).trim();
  if (b.period !== undefined) { if (!['monthly', 'quarterly', 'yearly'].includes(b.period)) throw badRequest('Invalid period'); data.period = b.period; }
  if (b.durationDays !== undefined) data.durationDays = Number(b.durationDays);
  if (b.priceUsd !== undefined) data.priceUsd = toCents(b.priceUsd);
  if (b.active !== undefined) data.active = !!b.active;
  let p;
  if (req.params.id) { p = await SubscriptionPlan.findByIdAndUpdate(req.params.id, { $set: data }, { new: true }); if (!p) throw notFound(); }
  else { if (!data.name || !data.period || !data.durationDays || data.priceUsd == null) throw badRequest('All fields are required'); p = await SubscriptionPlan.create(data); }
  await audit(req, { action: req.params.id ? 'plan.update' : 'plan.create', area: 'subscriptions', targetLabel: p.name, after: data });
  res.json({ message: 'Saved' });
}
export async function subscriptions(req, res) {
  const filter = {};
  if (req.query.status === 'active') Object.assign(filter, { status: 'active', endsAt: { $gt: new Date() } });
  else if (req.query.status === 'expired') filter.$or = [{ status: 'expired' }, { status: 'active', endsAt: { $lte: new Date() } }];
  else if (req.query.status) filter.status = req.query.status;
  res.json(await pagedFind(Subscription, filter, req, { populate: [{ path: 'user', select: 'username' }, { path: 'activatedBy', select: 'name' }], map: (x) => ({ ...x, username: x.user?.username, priceUsd: fromCents(x.priceUsd) }) }));
}
