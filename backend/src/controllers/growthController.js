import mongoose from 'mongoose';
import User from '../models/User.js';
import { Referral, ReferralBonus, ReferralTerms, SubscriptionPlan, Subscription, SellerRecord } from '../models/growth.js';
import { Transaction, Wallet } from '../models/finance.js';
import { Investment } from '../models/campaign.js';
import { getSetting } from '../services/settings.js';
import { postJournal, move } from '../services/ledger.js';
import { withTxn, s } from '../services/txn.js';
import { AppError, badRequest, forbidden, notFound } from '../utils/errors.js';
import { fromCents, parseAmount, toCents } from '../utils/money.js';
import { makeRef } from '../utils/helpers.js';

const RANGE_DAYS = { '30d': 30, '90d': 90, '12m': 365, all: null };

async function transferEligibility(user, settings) {
  const ex = user.referralExceptions || {};
  if (settings.requireOwnDeposit !== false && !ex.waiveDepositRequirement) {
    if (!(await Transaction.exists({ user: user._id, kind: 'deposit', status: 'approved' }))) return 'Deposit your own funds before moving referral rewards.';
  }
  const minOwn = toCents(ex.minQualifyingInvestment ?? settings.ownQualifyingInvestment ?? 0);
  if (!(await Investment.exists({ user: user._id, principal: { $gte: minOwn }, status: { $ne: 'cancelled' } }))) return `Complete a personal investment of at least $${fromCents(minOwn)} before moving referral rewards.`;
  return null;
}

export async function summary(req, res) {
  const u = await User.findById(req.user._id);
  const [settings, programme, terms] = await Promise.all([getSetting('referral'), getSetting('referralProgramme'), ReferralTerms.findOne().sort({ version: -1 }).lean()]);
  const latestMaterial = await ReferralTerms.findOne({ material: true }).sort({ version: -1 }).lean();
  const termsAccepted = !!u.referralTerms?.version && u.referralTerms.version >= (latestMaterial?.version || 1);
  const days = RANGE_DAYS[req.query.range] ?? 365;
  const since = days ? new Date(Date.now() - days * 86400000) : new Date(0);
  const [refs, bonuses, w] = await Promise.all([
    Referral.find({ referrer: u._id }).populate('referred', 'username usernameDisplay createdAt').sort({ createdAt: -1 }).lean(),
    ReferralBonus.find({ referrer: u._id }).lean(),
    Wallet.findOne({ user: u._id }).lean(),
  ]);
  const bucket = days && days <= 90 ? 'week' : 'month';
  const keyOf = (d) => { const x = new Date(d); if (bucket === 'month') return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; const day = Math.floor((x - since) / (7 * 86400000)); return `W${day + 1}`; };
  const series = (rows, dateKey, val) => {
    const m = new Map();
    rows.filter((r) => r[dateKey] && new Date(r[dateKey]) >= since).forEach((r) => { const k = keyOf(r[dateKey]); m.set(k, (m.get(k) || 0) + val(r)); });
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([label, v]) => ({ label, v }));
  };
  const eligibility = await transferEligibility(u, settings);
  res.json({
    programme: { active: programme.status === 'active', message: programme.message },
    termsAccepted, terms: { version: terms?.version, text: terms?.text, renewal: !!u.referralTerms?.version && !termsAccepted },
    code: termsAccepted ? u.referralCode : null,
    stats: {
      total: refs.length, qualified: refs.filter((r) => r.status === 'qualified').length, pending: refs.filter((r) => r.status === 'pending').length,
      earned: fromCents(bonuses.filter((b) => ['eligible', 'transferred'].includes(b.status)).reduce((a, b) => a + b.amount, 0)),
      walletBalance: fromCents(w?.referral), transferable: fromCents(w?.referral), minTransfer: settings.minTransfer, eligibleToTransfer: !eligibility, eligibilityReason: eligibility,
    },
    charts: {
      monthly: series(refs, 'createdAt', () => 1).map(({ label, v }) => ({ label, signups: v })),
      qualified: series(refs, 'qualifiedAt', () => 1).map(({ label, v }) => ({ label, qualified: v })),
      bonuses: series(bonuses.filter((b) => ['eligible', 'transferred'].includes(b.status)), 'createdAt', (b) => b.amount).map(({ label, v }) => ({ label, amount: fromCents(v) })),
    },
    referrals: refs.map((r) => ({ _id: r._id, username: r.referred?.usernameDisplay || r.referred?.username, joinedAt: r.referred?.createdAt || r.createdAt, status: r.status, explanation: r.explanation })),
  });
}

export async function acceptTerms(req, res) {
  const terms = await ReferralTerms.findOne().sort({ version: -1 }).lean();
  if (Number(req.body.version) !== terms.version) throw badRequest('The terms were updated. Please review them again.');
  await User.updateOne({ _id: req.user._id }, { $set: { referralTerms: { version: terms.version, acceptedAt: new Date() } } });
  res.json({ ok: true });
}

export async function badges(req, res) {
  const settings = await getSetting('referral');
  const qualified = await Referral.countDocuments({ referrer: req.user._id, status: 'qualified' });
  res.json({ qualified, tiers: (settings.tiers || []).map((t) => ({ ...t, achieved: qualified >= Number(t.threshold) })) });
}

/** Referral wallet → available balance (2FA required by route). FIFO across eligible bonuses. */
export async function transferReferral(req, res) {
  const settings = await getSetting('referral');
  const { Restriction } = await import('../models/system.js');
  if (await Restriction.exists({ user: req.user._id, type: 'block_referral_transfers', active: true })) throw forbidden('Referral transfers are restricted on your account', 'RESTRICTED');
  const reason = await transferEligibility(req.user, settings);
  if (reason) throw forbidden(reason, 'NOT_ELIGIBLE');
  const cents = parseAmount(req.body.amount);
  if (!cents) throw badRequest('Enter a valid amount');
  if (settings.minTransfer && cents < toCents(settings.minTransfer)) throw badRequest(`Minimum transfer is $${settings.minTransfer}`);
  const tx = await withTxn(async (session) => {
    const bonuses = await ReferralBonus.find({ referrer: req.user._id, status: 'eligible', remaining: { $gt: 0 } }).sort({ createdAt: 1 }).session(session || null);
    const avail = bonuses.reduce((a, b) => a + b.remaining, 0);
    if (cents > avail) throw new AppError(400, 'Amount exceeds your eligible referral balance', 'INSUFFICIENT_FUNDS');
    const t = new Transaction({ user: req.user._id, kind: 'referral_transfer', status: 'completed', reference: makeRef('RTF'), direction: 'credit', amountUsd: cents, netUsd: cents, description: 'Referral rewards moved to available balance' });
    await postJournal({ lines: move(cents, { account: 'member_referral', owner: req.user._id }, { account: 'member_available', owner: req.user._id }), transaction: t, memo: 'Referral wallet transfer' }, session);
    let left = cents;
    for (const b of bonuses) {
      if (!left) break;
      const take = Math.min(left, b.remaining);
      b.remaining -= take; left -= take;
      if (!b.remaining) b.status = 'transferred';
      await b.save(s(session));
      if (b.status === 'transferred') await Transaction.updateOne({ _id: b.transaction }, { $set: { status: 'transferred' } }, s(session));
    }
    await t.save(s(session));
    return t;
  });
  res.json({ reference: tx.reference });
}


// ---- Seller tools (manual data only; separate from investment accounting) ----
async function activeSub(userId) {
  return Subscription.findOne({ user: userId, status: 'active', endsAt: { $gt: new Date() } }).sort({ endsAt: -1 }).lean();
}
export async function access(req, res) {
  const sub = await activeSub(req.user._id);
  res.json({ access: sub ? { active: true, planName: sub.planName, endsAt: sub.endsAt, autoRenew: sub.autoRenew, lockedPriceUsd: fromCents(sub.priceUsd), subscriptionId: sub._id } : { active: false } });
}
export async function plans(req, res) {
  const [list, general] = await Promise.all([SubscriptionPlan.find({ active: true }).sort({ durationDays: 1 }).lean(), getSetting('general')]);
  res.json({ plans: list.map((p) => ({ ...p, priceUsd: fromCents(p.priceUsd) })), supportEmail: general.supportEmail || undefined });
}
/**
 * Self-serve upgrade: the member picks an active plan and pays from available balance
 * (route requires password + 2FA). Same ledger posting as an admin activation; extends an active plan.
 */
export async function subscribe(req, res) {
  const { activateSubscription } = await import('./admin/memberController.js');
  const plan = await SubscriptionPlan.findOne({ _id: req.body?.planId, active: true });
  if (!plan) throw badRequest('Choose an available plan');
  // The price the member saw must still be the price charged.
  if (req.body.priceUsd !== undefined && toCents(req.body.priceUsd) !== plan.priceUsd) throw new AppError(409, 'The plan price has changed. Please review it again.', 'PRICE_CHANGED');
  const wallet = await Wallet.findOne({ user: req.user._id }).select('available frozen').lean();
  if ((wallet?.available || 0) - (wallet?.frozen || 0) < plan.priceUsd) throw new AppError(400, 'Your available balance is too low for this plan. Add funds first.', 'INSUFFICIENT_FUNDS');
  if (req.body.autoRenew !== undefined) req.autoRenewChoice = !!req.body.autoRenew;
  const sub = await activateSubscription(null, req.user, plan, plan.priceUsd, 'Self-serve upgrade (confirmed by the member with password and 2FA)');
  if (req.autoRenewChoice !== undefined) { sub.autoRenew = req.autoRenewChoice; await sub.save(); }
  req.query = {};
  return access(req, res);
}

export async function setAutoRenew(req, res) {
  const sub = await Subscription.findOneAndUpdate({ user: req.user._id, status: 'active', endsAt: { $gt: new Date() } }, { $set: { autoRenew: !!req.body.autoRenew } }, { new: true, sort: { endsAt: -1 } });
  if (!sub) throw notFound('No active subscription');
  req.query = {}; return access(req, res);
}

const DATASETS = ['sales', 'inventory', 'orders', 'health'];
const FIELD_RULES = {
  sales: { date: 'date', product: 'str', marketplace: 'str', hour: 'num', orders: 'num', units: 'num', salesValue: 'num', sessions: 'num' },
  inventory: { sku: 'str', name: 'str', stock: 'num', dailySales: 'num', leadTimeDays: 'num', safetyDays: 'num' },
  orders: { orderId: 'str', date: 'date', product: 'str', quantity: 'num', value: 'num', status: 'str', shipBy: 'date', shippedAt: 'date' },
  health: { type: 'str', date: 'date', orderId: 'str', description: 'str' },
};
function cleanRecord(dataset, body) {
  const out = {};
  for (const [k, t] of Object.entries(FIELD_RULES[dataset])) {
    const v = body?.[k];
    if (v == null || v === '') continue;
    if (t === 'num') { const n = Number(v); if (!Number.isFinite(n) || n < 0) throw badRequest(`${k} must be a non-negative number`); out[k] = n; }
    else if (t === 'date') { const d = new Date(v); if (Number.isNaN(d.getTime())) throw badRequest(`${k} must be a date`); out[k] = d; }
    else out[k] = String(v).trim().slice(0, 300);
  }
  if (dataset === 'orders' && out.status && !['pending', 'unshipped', 'shipped', 'cancelled'].includes(out.status)) throw badRequest('Invalid order status');
  if (dataset === 'health' && out.type && !['policy_violation', 'order_defect', 'late_shipment'].includes(out.type)) throw badRequest('Invalid type');
  return out;
}
async function requirePremium(req) {
  if (!DATASETS.includes(req.params.dataset)) throw notFound();
  if (!(await activeSub(req.user._id))) throw new AppError(402, 'Upgrade to unlock this tool', 'PREMIUM_REQUIRED');
}
export async function listRecords(req, res) {
  await requirePremium(req);
  const rows = await SellerRecord.find({ user: req.user._id, dataset: req.params.dataset }).sort({ 'data.date': -1, createdAt: -1 }).limit(2000).lean();
  res.json({ records: rows.map((r) => ({ _id: r._id, ...r.data })) });
}
export async function createRecord(req, res) {
  await requirePremium(req);
  const r = await SellerRecord.create({ user: req.user._id, dataset: req.params.dataset, data: cleanRecord(req.params.dataset, req.body) });
  res.status(201).json({ record: { _id: r._id, ...r.data } });
}
export async function updateRecord(req, res) {
  await requirePremium(req);
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const r = await SellerRecord.findOneAndUpdate({ _id: req.params.id, user: req.user._id, dataset: req.params.dataset }, { $set: { data: cleanRecord(req.params.dataset, req.body) } }, { new: true });
  if (!r) throw notFound();
  res.json({ record: { _id: r._id, ...r.data } });
}
export async function deleteRecord(req, res) {
  await requirePremium(req);
  await SellerRecord.deleteOne({ _id: req.params.id, user: req.user._id, dataset: req.params.dataset });
  res.json({ ok: true });
}
