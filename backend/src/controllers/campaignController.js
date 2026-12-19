import mongoose from 'mongoose';
import { Campaign, Category, Investment, Watch, Settlement } from '../models/campaign.js';
import { Transaction, Wallet } from '../models/finance.js';
import { Notification } from '../models/system.js';
import { Referral, ReferralBonus, Subscription } from '../models/growth.js';
import { AnalyticsEvent } from '../models/system.js';
import * as svc from '../services/campaigns.js';
import { campaignOut, investmentOut, txOut } from '../services/serializers.js';
import { CampaignMetric } from '../models/campaignMetric.js';
import { getSetting } from '../services/settings.js';
import { notFound } from '../utils/errors.js';
import { fromCents, toCents } from '../utils/money.js';
import { clientIp, paginate, searchRegex } from '../utils/helpers.js';


const VISIBLE = ['published', 'fully_subscribed', 'paused', 'completed'];

/** Units in stock from each campaign's latest inventory report (admin-entered stock snapshots). */
async function latestStock(ids) {
  if (!ids.length) return {};
  const rows = await CampaignMetric.aggregate([
    { $match: { campaign: { $in: ids }, kind: 'inventory', 'data.onHand': { $ne: null } } },
    { $sort: { date: -1 } },
    { $group: { _id: '$campaign', onHand: { $first: '$data.onHand' }, date: { $first: '$date' } } },
  ]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r]));
}

async function decorate(rows, userId) {
  const ids = rows.map((r) => r._id);
  const [watchedIds, stock] = await Promise.all([Watch.find({ user: userId, campaign: { $in: ids } }).distinct('campaign'), latestStock(ids)]);
  const watched = new Set(watchedIds.map(String));
  return rows.map((c) => {
    const s = stock[String(c._id)];
    return campaignOut(c, { watched: watched.has(String(c._id)), availableUnits: s ? Number(s.onHand) : null, availableAsOf: s?.date || null });
  });
}

export async function meta(req, res) {
  const [categories, markets] = await Promise.all([Category.find({ active: true }).sort({ order: 1 }).select('name').lean(), Campaign.distinct('targetMarket', { status: { $in: VISIBLE } })]);
  res.json({ categories, targetMarkets: markets.filter(Boolean) });
}

export async function list(req, res) {
  const { page, limit, skip } = paginate(req, { defaultLimit: 12 });
  const q = req.query;
  const filter = { status: q.status && VISIBLE.includes(q.status) ? q.status : { $in: ['published', 'fully_subscribed'] } };
  if (q.category && mongoose.isValidObjectId(q.category)) filter.category = q.category;
  if (q.targetMarket) filter.targetMarket = q.targetMarket;
  if (q.minInvestment) filter.minInvestment = { $gte: toCents(q.minInvestment) };
  if (q.maxInvestment) filter.$or = [{ maxInvestment: { $lte: toCents(q.maxInvestment) } }, { maxInvestment: null }];
  if (q.maxDuration) filter.durationDays = { $lte: Number(q.maxDuration) };
  const rx = searchRegex(q.q);
  if (rx) filter.$and = [{ $or: [{ name: rx }, { description: rx }, { targetMarket: rx }] }];
  const sorts = { newest: { createdAt: -1 }, closing_soon: { closingDate: 1 }, highest_return: { returnPct: -1 }, lowest_minimum: { minInvestment: 1 }, most_funded: { raised: -1 }, recently_updated: { updatedAt: -1 } };
  let rows = await Campaign.find(filter).populate('category', 'name').sort(sorts[q.sort] || sorts.newest).lean();
  // Filters on computed values
  if (q.minReturn) rows = rows.filter((c) => (c.returnType === 'daily' ? c.returnPct * c.durationDays : c.returnPct) >= Number(q.minReturn));
  if (q.minFunded) rows = rows.filter((c) => (c.fundingTarget ? (c.raised / c.fundingTarget) * 100 : 0) >= Number(q.minFunded));
  if (q.sort === 'most_funded') rows.sort((a, b) => (b.raised / b.fundingTarget) - (a.raised / a.fundingTarget));
  const total = rows.length;
  res.json({ items: await decorate(rows.slice(skip, skip + limit), req.user._id), page, pages: Math.max(1, Math.ceil(total / limit)), total });
}

export async function detail(req, res) {
  const c = await Campaign.findOne({ _id: req.params.id, status: { $in: VISIBLE } }).populate('category', 'name').lean();
  if (!c) throw notFound('Campaign not found');
  const mine = await Investment.find({ user: req.user._id, campaign: c._id }).sort({ createdAt: -1 });
  AnalyticsEvent.create({ type: 'campaign_view', path: `/dashboard/campaigns/${c._id}`, campaign: c._id }).catch(() => {});
  const [out] = await decorate([c], req.user._id);
  res.json({ campaign: out, myInvestments: mine.map(investmentOut) });
}

export async function quote(req, res) { res.json((await svc.quoteInvestment(req.user, req.params.id, req.body.amount)).quote); }

export async function invest(req, res) {
  const inv = await svc.invest(req.user, req.params.id, req.body, { ip: clientIp(req), userAgent: req.get('user-agent') });
  res.status(201).json({ investment: investmentOut(inv) });
}

export async function cancelInvestment(req, res) { res.json(await svc.cancelInvestment(req.user, req.params.id, req.body.reason)); }

// ---- Watchlist ----
export async function watchlist(req, res) {
  const rows = await Watch.find({ user: req.user._id }).populate({ path: 'campaign', populate: { path: 'category', select: 'name' } }).sort({ createdAt: -1 }).lean();
  res.json({ items: rows.filter((w) => w.campaign).map((w) => ({ _id: w._id, alerts: w.alerts, campaign: campaignOut(w.campaign) })) });
}
export async function watch(req, res) {
  const c = await Campaign.findById(req.params.id);
  if (!c) throw notFound();
  await Watch.updateOne({ user: req.user._id, campaign: c._id }, { $setOnInsert: { alerts: { closingSoon: true, fundingChanges: true, fullyFunded: true, pausedCancelled: true, termChanges: true } } }, { upsert: true });
  res.json({ ok: true });
}
export async function unwatch(req, res) { await Watch.deleteOne({ user: req.user._id, campaign: req.params.id }); res.json({ ok: true }); }
export async function watchAlerts(req, res) {
  const allowed = ['closingSoon', 'fundingChanges', 'fullyFunded', 'pausedCancelled', 'termChanges'];
  const alerts = Object.fromEntries(allowed.map((k) => [k, req.body.alerts?.[k] !== false]));
  await Watch.updateOne({ user: req.user._id, campaign: req.params.id }, { $set: { alerts } });
  res.json({ ok: true });
}

// ---- Dashboard ----
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
function last12() {
  const out = []; const d = new Date(); d.setDate(1);
  for (let i = 11; i >= 0; i -= 1) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(monthKey(x)); }
  return out;
}

export async function summary(req, res) {
  const uid = req.user._id;
  const since = new Date(new Date().getFullYear(), new Date().getMonth() - 11, 1);
  const [w, invs, txs, featured, notifications, referrals, bonuses, sub, general] = await Promise.all([
    Wallet.findOne({ user: uid }).lean(),
    Investment.find({ user: uid, status: { $ne: 'cancelled' } }).populate({ path: 'campaign', select: 'name category', populate: { path: 'category', select: 'name' } }).lean(),
    Transaction.find({ user: uid, createdAt: { $gte: since } }).lean(),
    Campaign.find({ status: 'published', closingDate: { $gt: new Date() }, closedAt: null }).populate('category', 'name').sort({ createdAt: -1 }).limit(3).lean(),
    Notification.find({ user: uid }).sort({ createdAt: -1 }).limit(5).lean(),
    Referral.find({ referrer: uid }).lean(),
    ReferralBonus.find({ referrer: uid, status: { $in: ['eligible', 'transferred'] } }).lean(),
    Subscription.findOne({ user: uid, status: 'active', endsAt: { $gt: new Date() } }).lean(),
    getSetting('general'),
  ]);
  const months = last12();
  const label = (k) => new Date(`${k}-01T00:00:00`).toLocaleString('en', { month: 'short' });
  const byMonth = (rows, pick, dateKey = 'createdAt') => Object.fromEntries(months.map((m) => [m, rows.filter((r) => monthKey(new Date(r[dateKey])) === m).reduce((a, r) => a + pick(r), 0)]));
  const invested = byMonth(invs, (i) => i.principal);
  const dep = byMonth(txs.filter((t) => t.kind === 'deposit' && t.status === 'approved'), (t) => t.amountUsd);
  const wd = byMonth(txs.filter((t) => t.kind === 'withdrawal' && t.status === 'completed'), (t) => t.amountUsd);
  const payouts = txs.filter((t) => t.kind === 'payout' && t.status === 'completed');
  const pPrin = byMonth(payouts, (t) => t.meta?.principalUsd || 0); const pProf = byMonth(payouts, (t) => t.meta?.profitUsd || 0);
  const active = invs.filter((i) => ['active', 'cancellation_requested', 'matured', 'partially_settled'].includes(i.status));
  const dist = {};
  active.forEach((i) => { const k = i.campaign?.category?.name || 'Other'; dist[k] = (dist[k] || 0) + (i.principal - i.principalPaid); });
  const recent = await Transaction.find({ user: uid, hiddenAt: null }).sort({ createdAt: -1 }).limit(6);
  const completed = invs.filter((i) => i.status === 'settled');
  const settlements = await Settlement.countDocuments({ user: uid, status: 'settled' });
  res.json({
    wallet: { available: fromCents((w?.available || 0) - (w?.frozen || 0)), invested: fromCents(w?.invested), referral: fromCents(w?.referral), reserved: fromCents(w?.reserved) },
    projected: { activeCount: active.length, expectedProfit: fromCents(active.reduce((a, i) => a + (i.expectedProfit - i.profitPaid), 0)), expectedPayout: fromCents(active.reduce((a, i) => a + (i.expectedPayout - i.principalPaid - i.profitPaid), 0)), upcomingCount: active.filter((i) => i.maturityDate > new Date()).length },
    actual: { completedCount: completed.length, profitPaid: fromCents(invs.reduce((a, i) => a + i.profitPaid, 0)), principalReturned: fromCents(invs.reduce((a, i) => a + i.principalPaid, 0)), settlementsCount: settlements },
    charts: {
      investmentGrowth: months.some((m) => invested[m]) ? months.map((m) => ({ label: label(m), invested: fromCents(invested[m]) })) : [],
      flows: months.some((m) => dep[m] || wd[m]) ? months.map((m) => ({ label: label(m), deposits: fromCents(dep[m]), withdrawals: fromCents(wd[m]) })) : [],
      payouts: payouts.length ? months.map((m) => ({ label: label(m), principal: fromCents(pPrin[m]), profit: fromCents(pProf[m]) })) : [],
      distribution: Object.entries(dist).map(([name, v]) => ({ name, value: fromCents(v) })),
    },
    upcomingMaturities: active.filter((i) => i.maturityDate > new Date()).sort((a, b) => a.maturityDate - b.maturityDate).slice(0, 5).map((i) => ({ _id: i._id, campaignId: i.campaign?._id, campaignName: i.campaign?.name, maturityDate: i.maturityDate, expectedPayout: fromCents(i.expectedPayout - i.principalPaid - i.profitPaid) })),
    recentTransactions: recent.map((t) => txOut(t)),
    notifications,
    referral: { total: referrals.length, qualified: referrals.filter((r) => r.status === 'qualified').length, pending: referrals.filter((r) => r.status === 'pending').length, earned: fromCents(bonuses.reduce((a, b) => a + b.amount, 0)) },
    featuredCampaigns: await decorate(featured, uid),
    sellerAccess: { active: !!sub },
    enabledWidgets: general.enabledWidgets || undefined,
  });
}
