import mongoose from 'mongoose';
import { Campaign, Category, Investment, CampaignEntry, ProfitAdjustment, Settlement, CancellationRequest, CampaignHistory, Watch } from '../../models/campaign.js';
import * as svc from '../../services/campaigns.js';
import { campaignOut, investmentOut } from '../../services/serializers.js';
import { storeFile, storeFiles, EVIDENCE_TYPES, IMAGE_TYPES, exposeFiles } from '../../services/storage.js';
import { audit } from '../../services/audit.js';
import { notify } from '../../services/notify.js';
import { campaignBanner, syncCampaignBanner } from '../../services/announcements.js';
import { filesOf } from '../../middleware/common.js';
import { can, isSuper } from '../../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { fromCents, parseAmount, toCents } from '../../utils/money.js';
import { pagedFind, searchRegex, addDays } from '../../utils/helpers.js';

const MATERIAL = ['minInvestment', 'maxInvestment', 'fundingTarget', 'maxFunding', 'closingDate', 'durationDays', 'returnPct', 'returnType', 'compounding', 'riskDisclosure', 'agreementTemplate', 'refundIfTargetMissed', 'extensionAllowed', 'maxExtensionDays', 'perMemberLimit'];

function parseBody(b) {
  const out = {};
  ['name', 'description', 'targetMarket', 'marketDemand', 'salesHistory', 'image', 'riskDisclosure', 'agreementTemplate', 'returnType'].forEach((k) => { if (b[k] !== undefined) out[k] = typeof b[k] === 'string' ? b[k].trim() : b[k]; });
  if (b.category) out.category = b.category;
  ['minInvestment', 'maxInvestment', 'fundingTarget', 'maxFunding', 'perMemberLimit'].forEach((k) => { if (b[k] !== undefined && b[k] !== null && b[k] !== '') out[k] = toCents(b[k]); });
  // Optional product facts: empty clears the value.
  ['sellingPrice', 'retailPrice'].forEach((k) => {
    if (b[k] === undefined) return;
    if (b[k] === null || b[k] === '' || b[k] === 'null') { out[k] = null; return; }
    if (!(Number(b[k]) > 0)) throw badRequest('Prices must be greater than 0');
    out[k] = toCents(b[k]);
  });
  if (b.units !== undefined) {
    if (b.units === null || b.units === '' || b.units === 'null') out.units = null;
    else if (!Number.isInteger(Number(b.units)) || Number(b.units) <= 0) throw badRequest('Units must be a whole number above 0');
    else out.units = Number(b.units);
  }
  if (b.fundedPercentOverride !== undefined) {
  const value = b.fundedPercentOverride;

  out.fundedPercentOverride =
    [null, '', 'null'].includes(value) ? null : Number(value);

  if (
    out.fundedPercentOverride !== null &&
    (!Number.isFinite(out.fundedPercentOverride) ||
      out.fundedPercentOverride < 0 ||
      out.fundedPercentOverride > 100)
  ) {
    throw badRequest('Funded percentage must be between 0 and 100');
  }
 }
  ['durationDays', 'returnPct', 'maxExtensionDays'].forEach((k) => { if (b[k] !== undefined && b[k] !== '' && b[k] !== null) out[k] = Number(b[k]); });
  ['compounding', 'refundIfTargetMissed', 'extensionAllowed'].forEach((k) => { if (b[k] !== undefined) out[k] = b[k] === true || b[k] === 'true'; });
  ['startDate', 'closingDate'].forEach((k) => { if (b[k]) out[k] = new Date(b[k]); });
  if (b.eligibleCurrencies) out.eligibleCurrencies = Array.isArray(b.eligibleCurrencies) ? b.eligibleCurrencies : String(b.eligibleCurrencies).split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
  return out;
}
function validateCampaign(c) {
  const f = {};
  if (!c.name) f.name = 'Required';
  if (!c.category) f.category = 'Required';
  if (!(c.minInvestment > 0)) f.minInvestment = 'Required';
  if (c.maxInvestment && c.maxInvestment < c.minInvestment) f.maxInvestment = 'Must be ≥ minimum';
  if (!(c.fundingTarget > 0)) f.fundingTarget = 'Required';
  if (c.maxFunding && c.maxFunding < c.fundingTarget) f.maxFunding = 'Must be ≥ target';
  if (!(c.durationDays >= 1)) f.durationDays = 'At least 1 day';
  if (!(c.returnPct >= 0) || c.returnPct > 1000) f.returnPct = 'Invalid';
  if (!c.startDate) f.startDate = 'Required';
  if (!c.closingDate || (c.startDate && c.closingDate <= c.startDate)) f.closingDate = 'Must be after the opening date';
  if (!c.riskDisclosure) f.riskDisclosure = 'Required';
  if (Object.keys(f).length) { const e = badRequest('Please check the highlighted fields', 'VALIDATION', { fields: f }); e.status = 422; throw e; }
}

export async function meta(req, res) {
  res.json({ categories: await Category.find().sort({ order: 1 }).lean(), defaultAgreement: svc.DEFAULT_AGREEMENT, defaultRisk: svc.DEFAULT_RISK });
}

export async function list(req, res) {
  const filter = { deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  const rx = searchRegex(req.query.q); if (rx) filter.name = rx;
  res.json(await pagedFind(Campaign, filter, req, { populate: { path: 'category', select: 'name' }, map: (c) => campaignOut(c) }));
}

export async function get(req, res) {
  const c = await Campaign.findById(req.params.id).populate('category', 'name').lean();
  if (!c) throw notFound();
  const history = await CampaignHistory.find({ campaign: c._id }).sort({ at: -1 }).lean();
  res.json({ campaign: campaignOut(c), history });
}

export async function create(req, res) {
  if (!can(req.user, 'campaigns.create')) throw forbidden();
  const data = parseBody(req.body);
  const img = filesOf(req, 'imageFile')[0];
  if (img) data.image = (await storeFile(img, { folder: 'campaigns', allowed: IMAGE_TYPES })).url;
  data.maxFunding = data.maxFunding || data.fundingTarget;
  data.riskDisclosure = data.riskDisclosure || svc.DEFAULT_RISK;
  data.agreementTemplate = data.agreementTemplate || svc.DEFAULT_AGREEMENT;
  validateCampaign(data);
  const c = await Campaign.create({ ...data, status: 'draft', createdBy: req.user._id, agreements: [{ version: 1, template: data.agreementTemplate, riskDisclosure: data.riskDisclosure }] });
  await svc.logHistory(c._id, 'Created as draft', req.user);
  await audit(req, { action: 'campaign.create', area: 'campaigns', targetType: 'Campaign', targetId: c._id, targetLabel: c.name, after: campaignOut(c) });
  res.status(201).json({ campaign: campaignOut(c), message: 'Draft saved' });
}

/** Drafts edit freely. Live campaigns: non-material edits apply; material changes become a pending change for Super Admin. */
export async function update(req, res) {
  if (!can(req.user, 'campaigns.edit')) throw forbidden();
  const c = await Campaign.findById(req.params.id);
  if (!c) throw notFound();
  const data = parseBody(req.body);
  const img = filesOf(req, 'imageFile')[0];
  if (img) data.image = (await storeFile(img, { folder: 'campaigns', allowed: IMAGE_TYPES })).url;
  if (data.fundedPercentOverride != null) {
  if (
    !Number.isFinite(data.fundedPercentOverride) ||
    data.fundedPercentOverride < 0 ||
    data.fundedPercentOverride > 100
  ) {
    throw badRequest('Funded percentage must be between 0 and 100');
  }
 }
  const before = campaignOut(c);
  if (['draft', 'rejected'].includes(c.status)) {
    c.set(data);
    if (data.agreementTemplate || data.riskDisclosure) c.agreements = [{ version: 1, template: c.agreementTemplate, riskDisclosure: c.riskDisclosure }];
    validateCampaign(c);
    await c.save();
    await audit(req, { action: 'campaign.update', area: 'campaigns', targetId: c._id, targetLabel: c.name, before, after: campaignOut(c) });
    return res.json({ campaign: campaignOut(c), message: 'Saved' });
  }
  const diff = {}; const direct = {};
  for (const [k, v] of Object.entries(data)) {
    const cur = c[k] instanceof Date ? c[k].toISOString() : c[k];
    const nv = v instanceof Date ? v.toISOString() : v;
    if (JSON.stringify(cur) === JSON.stringify(nv)) continue;
    if (MATERIAL.includes(k)) diff[k] = { from: ['minInvestment', 'maxInvestment', 'fundingTarget', 'maxFunding', 'perMemberLimit'].includes(k) ? fromCents(c[k]) : cur, to: ['minInvestment', 'maxInvestment', 'fundingTarget', 'maxFunding', 'perMemberLimit'].includes(k) ? fromCents(v) : nv, raw: v };
    else direct[k] = v;
  }
  c.set(direct);
  if (Object.keys(diff).length) {
       const reason = String(req.body.changeReason || '').trim() || 'The campaign terms were updated.';
    c.pendingChange = { diff, reason, by: req.user._id, at: new Date() };
  }
  await c.save();
  await svc.logHistory(c._id, Object.keys(diff).length ? 'Material change proposed' : 'Details updated', req.user, req.body.changeReason);
  await audit(req, { action: 'campaign.update_live', area: 'campaigns', targetId: c._id, targetLabel: c.name, before, after: { direct, pendingChange: diff } });
  return res.json({ campaign: campaignOut(c), message: Object.keys(diff).length ? 'Material change submitted for Super Admin approval' : 'Saved' });
}

export async function remove(req, res) {
  if (!can(req.user, 'campaigns.delete_draft')) throw forbidden();
  const c = await Campaign.findOne({ _id: req.params.id, status: { $in: ['draft', 'rejected'] } });
  if (!c) throw conflict('Only drafts can be deleted');
  await c.deleteOne();
  await audit(req, { action: 'campaign.delete_draft', area: 'campaigns', targetLabel: c.name, before: campaignOut(c) });
  res.json({ message: 'Draft deleted' });
}

/**
 * Deletes a cancelled campaign (Super Admin). With no investment history it is removed completely.
 * If members invested before (all refunded or settled), it is hidden instead, so their records still open.
 */
export async function removeCancelled(req, res) {
  const c = await Campaign.findOne({ _id: req.params.id, status: 'cancelled', deletedAt: null });
  if (!c) throw conflict('Only cancelled campaigns can be deleted here');
  if (await Investment.exists({ campaign: c._id, status: { $nin: ['cancelled', 'settled'] } })) {
    throw conflict('Some investments in this campaign are still open. Refund or settle them before deleting.', 'OPEN_INVESTMENTS');
  }
  const before = campaignOut(c);
  if (await Investment.exists({ campaign: c._id })) {
    c.deletedAt = new Date();
    await c.save();
    await Watch.deleteMany({ campaign: c._id });
    await svc.logHistory(c._id, 'Campaign deleted (hidden; investor records kept)', req.user);
    await audit(req, { action: 'campaign.delete_cancelled', area: 'campaigns', targetId: c._id, targetLabel: c.name, before, after: { hidden: true } });
    return res.json({ message: 'Campaign removed. Investor records were kept.' });
  }
  const { CampaignMetric } = await import('../../models/campaignMetric.js');
  await Promise.all([
    CampaignHistory.deleteMany({ campaign: c._id }), Watch.deleteMany({ campaign: c._id }), CampaignEntry.deleteMany({ campaign: c._id }),
    ProfitAdjustment.deleteMany({ campaign: c._id }), Settlement.deleteMany({ campaign: c._id }), CancellationRequest.deleteMany({ campaign: c._id }),
    CampaignMetric.deleteMany({ campaign: c._id }),
  ]);
  await c.deleteOne();
  await audit(req, { action: 'campaign.delete_cancelled', area: 'campaigns', targetLabel: c.name, before });
  res.json({ message: 'Campaign deleted' });
}

async function notifyInvestorsAndWatchers(c, title, body, alertKey) {
  const investors = await Investment.distinct('user', { campaign: c._id, status: { $ne: 'cancelled' } });
  for (const u of investors) await notify(u, { category: 'investments', title, body, link: `/dashboard/campaigns/${c._id}` });
  if (alertKey) {
    const watchers = await Watch.find({ campaign: c._id, [`alerts.${alertKey}`]: { $ne: false } }).lean();
    for (const w of watchers) if (!investors.some((x) => String(x) === String(w.user))) await notify(w.user, { category: 'watchlist', title, body, link: `/dashboard/campaigns/${c._id}` });
  }
}

export async function action(req, res) {
  const c = await Campaign.findById(req.params.id);
  if (!c) throw notFound();
  const a = req.params.action;
  const b = req.body || {};
  const superOnly = ['approve', 'reject', 'publish', 'pause', 'resume', 'close', 'extend', 'cancel', 'approve-change', 'reject-change', 'flag', 'resolve-flag'];
  if (superOnly.includes(a) && !isSuper(req.user)) throw forbidden('Super Admin approval required');
  if (a === 'submit' && !can(req.user, 'campaigns.submit')) throw forbidden();
  const before = { status: c.status };
  const need = (statuses) => { if (!statuses.includes(c.status)) throw conflict(`Not allowed while the campaign is ${c.status.replace('_', ' ')}`); };
  let msg = 'Done';
  let afterSave = null;
  switch (a) {
    case 'submit': need(['draft', 'rejected']); validateCampaign(c); c.status = 'pending_approval'; break;
    case 'approve': need(['pending_approval']); c.status = 'approved'; c.agreements = [{ version: c.agreementVersion, template: c.agreementTemplate, riskDisclosure: c.riskDisclosure, approvedBy: req.user._id }]; break;
    case 'reject': need(['pending_approval']); if (!b.reason) throw badRequest('Reason required'); c.status = 'rejected'; break;
    case 'publish': {
            need(['approved']); c.status = 'published';
      if (b.showBanner !== false) afterSave = () => campaignBanner(c, req.user);
      if (b.notifyMembers !== false) {
        const { default: User } = await import('../../models/User.js');
        const members = await User.find({ role: 'member', status: 'active' }).select('_id preferences').lean();
        for (const m of members) { if (m.preferences?.notifications?.new_campaigns?.in_app !== false || m.preferences?.notifications?.new_campaigns?.email) await notify(m._id, { category: 'new_campaigns', title: `New campaign: ${c.name}`, body: c.description?.slice(0, 140), link: `/dashboard/campaigns/${c._id}` }); }
      }
      break;
    }
    case 'pause': need(['published', 'fully_subscribed']); if (!b.reason) throw badRequest('Reason required'); c.status = 'paused'; await notifyInvestorsAndWatchers(c, `${c.name} paused`, b.reason, 'pausedCancelled'); break;
    case 'resume': need(['paused']); c.status = c.raised >= (c.maxFunding || c.fundingTarget) ? 'fully_subscribed' : 'published'; break;
    case 'close': need(['published', 'fully_subscribed', 'paused']); if (!b.reason) throw badRequest('Reason required'); await c.save(); await svc.closeCampaign(c, req.user, b.reason); msg = 'Campaign closed to new investments'; break;
    case 'extend': {
      need(['published', 'paused', 'fully_subscribed']);
      if (!c.extensionAllowed) throw forbidden('The original terms do not permit an extension');
      const nd = new Date(b.newClosingDate);
      if (Number.isNaN(nd.getTime()) || nd <= c.closingDate) throw badRequest('Choose a later closing date');
      const days = Math.ceil((nd - c.closingDate) / 86400000);
      if (c.maxExtensionDays && c.extendedDays + days > c.maxExtensionDays) throw badRequest(`Extensions are limited to ${c.maxExtensionDays} days in total`);
      if (!b.reason) throw badRequest('Reason required');
      c.extendedDays += days; c.closingDate = nd;
      afterSave = () => syncCampaignBanner(c);
      await notifyInvestorsAndWatchers(c, `${c.name} closing date extended`, `New closing date: ${nd.toDateString()}. ${b.reason}`, 'termChanges');
      break;
    }
    case 'cancel': need(['approved', 'published', 'paused', 'fully_subscribed']); if (!b.reason) throw badRequest('Reason required'); await svc.cancelCampaign(req.user, c, { reason: b.reason, refundPrincipal: b.refundPrincipal !== false }); await notifyInvestorsAndWatchers(c, `${c.name} cancelled`, b.reason, 'pausedCancelled'); msg = 'Campaign cancelled'; break;
    case 'approve-change': {
      if (!c.pendingChange?.diff) throw conflict('No pending change');
      for (const [k, v] of Object.entries(c.pendingChange.diff)) c[k] = v.raw !== undefined ? v.raw : v.to;
      c.agreementVersion += 1;
      c.agreements.push({ version: c.agreementVersion, template: c.agreementTemplate, riskDisclosure: c.riskDisclosure, approvedBy: req.user._id });
      const reason = c.pendingChange.reason;
      c.pendingChange = undefined;
      await notifyInvestorsAndWatchers(c, `Terms updated: ${c.name}`, `${reason} Your existing agreement is unchanged; new investments use version ${c.agreementVersion}.`, 'termChanges');
      break;
    }
    case 'reject-change': if (!c.pendingChange) throw conflict('No pending change'); c.pendingChange = undefined; break;
    case 'flag': if (!b.reason) throw badRequest('Reason required'); c.flagged = true; c.flagReason = b.reason; c.payoutsPaused = true; break;
    case 'resolve-flag': {
      if (!b.decision) throw badRequest('Decision required');
      c.flagged = false; if (b.unpausePayouts) c.payoutsPaused = false;
      if (b.notifyInvestors !== false) await notifyInvestorsAndWatchers(c, `Update on ${c.name}`, b.decision);
      break;
    }
    default: throw notFound();
  }
   await c.save();
  if (afterSave) await afterSave().catch(() => {});
  await svc.logHistory(c._id, a.replace('-', ' '), req.user, b.reason || b.note || b.decision);
  await audit(req, { action: `campaign.${a}`, area: 'campaigns', targetType: 'Campaign', targetId: c._id, targetLabel: c.name, before, after: { status: c.status, ...b, password: undefined } });
  res.json({ message: msg, campaign: campaignOut(c) });
}

export async function investments(req, res) {
  res.json(await pagedFind(Investment, { campaign: req.params.id }, req, { populate: { path: 'user', select: 'username' }, lean: false, map: (i) => ({ ...investmentOut(i), username: i.user?.username }) }));
}

// ---- Accounting ----
const entryOut = (e) => ({ ...e, amount: fromCents(e.amount), evidence: exposeFiles(e.evidence), createdBy: e.createdBy ? { name: e.createdBy.name } : undefined, verifiedBy: e.verifiedBy ? { name: e.verifiedBy.name } : undefined });
export async function accounting(req, res) {
  const summary = await svc.accountingSummary(req.params.id);
  const entries = await CampaignEntry.find({ campaign: req.params.id }).populate('createdBy verifiedBy', 'name').sort({ date: -1 }).lean();
  const adjustments = await ProfitAdjustment.find({ campaign: req.params.id }).populate('by', 'name').sort({ createdAt: -1 }).lean();
  const cents = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? v : fromCents(v)]));
  res.json({
    summary: cents(summary),
    expenses: entries.filter((e) => e.type === 'expense').map(entryOut),
    revenue: entries.filter((e) => e.type === 'revenue').map(entryOut),
    adjustments: adjustments.map((a) => ({ ...a, originalAmount: fromCents(a.originalAmount), adjustedAmount: fromCents(a.adjustedAmount), evidence: exposeFiles(a.evidence), by: { name: a.by?.name } })),
  });
}
export async function addEntry(req, res) {
  const type = req.params.type === 'expenses' ? 'expense' : 'revenue';
  if (type === 'expense' && !can(req.user, 'campaign_expenses.submit')) throw forbidden();
  if (type === 'revenue' && !isSuper(req.user)) throw forbidden();
  const amount = parseAmount(req.body.amount);
  if (!amount) throw badRequest('Enter a valid amount');
  if (!req.body.date) throw badRequest('Date required');
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'campaign-accounting', allowed: EVIDENCE_TYPES, isPrivate: true });
  const e = await CampaignEntry.create({ campaign: req.params.id, type, amount, category: req.body.category, channel: req.body.channel, units: req.body.units, date: new Date(req.body.date), reason: req.body.reason, description: req.body.description, evidence, status: type === 'expense' ? 'submitted' : 'recorded', createdBy: req.user._id });
  await audit(req, { action: `campaign.${type}.record`, area: 'campaigns', targetId: e.campaign, after: { amount: req.body.amount, type } });
  res.status(201).json({ message: type === 'expense' ? 'Expense submitted' : 'Sale recorded — approve it to include it in accounts' });
}
export async function entryAction(req, res) {
  const e = await CampaignEntry.findOne({ _id: req.params.eid, campaign: req.params.id });
  if (!e) throw notFound();
  const a = req.params.action;
  if (a === 'verify') {
    if (!can(req.user, 'campaign_expenses.verify')) throw forbidden();
    if (e.type !== 'expense' || e.status !== 'submitted') throw conflict('Not awaiting verification');
    e.status = 'verified'; e.verifiedBy = req.user._id; await e.save();
  } else if (a === 'approve') {
    if (!isSuper(req.user)) throw forbidden('Super Admin approval required');
    await svc.approveEntry(req.user, e);
  } else if (a === 'reject') {
    if (!isSuper(req.user)) throw forbidden();
    if (!['submitted', 'verified', 'recorded'].includes(e.status)) throw conflict('Already decided');
    e.status = 'rejected'; e.rejectionReason = req.body.reason; await e.save();
  } else throw notFound();
  await audit(req, { action: `campaign.${e.type}.${a}`, area: 'campaigns', targetId: e.campaign, after: { entry: e._id, amount: fromCents(e.amount) } });
  res.json({ message: 'Updated' });
}
export async function profitAdjustment(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const summary = await svc.accountingSummary(req.params.id);
  const adjusted = Number(req.body.adjustedAmount);
    if (!Number.isFinite(adjusted)) throw badRequest('Enter the adjusted profit amount');
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'campaign-accounting', allowed: EVIDENCE_TYPES, isPrivate: true });
  await ProfitAdjustment.create({ campaign: req.params.id, originalAmount: summary.profit, adjustedAmount: toCents(adjusted), reason: req.body.reason, evidence, by: req.user._id });
  await audit(req, { action: 'campaign.profit_adjustment', area: 'campaigns', targetId: req.params.id, before: { profit: fromCents(summary.profit) }, after: { adjusted, reason: req.body.reason } });
  res.json({ message: 'Adjustment recorded; original figures preserved' });
}

// ---- Settlements ----
export async function settlements(req, res) {
  const c = await Campaign.findById(req.params.id).lean();
  if (!c) throw notFound();
  const rows = await Settlement.find({ campaign: c._id }).populate('user', 'username').populate('investment', 'reference maturityDate').sort({ createdAt: 1 }).lean();
  const funds = await svc.campaignFunds(c._id);
  const due = rows.filter((r) => ['calculated', 'partially_settled', 'suspended'].includes(r.status)).reduce((a, r) => a + r.totalDue, 0);
  res.json({
    availableFunds: fromCents(funds), totalDue: fromCents(due), insufficient: due > funds, payoutsPaused: c.payoutsPaused,
    settlements: rows.map((r) => ({ _id: r._id, username: r.user?.username, investmentReference: r.investment?.reference, maturityDate: r.investment?.maturityDate, principal: fromCents(r.principal), agreedReturn: fromCents(r.agreedReturn), alreadyPaid: fromCents(r.alreadyPaid), outstandingPrincipal: fromCents(r.outstandingPrincipal), outstandingReturn: fromCents(r.outstandingReturn), totalDue: fromCents(r.totalDue), status: r.status })),
  });
}
export async function calculate(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const n = await svc.calculateSettlements(req.params.id, req.user);
  await audit(req, { action: 'settlement.calculate', area: 'campaigns', targetId: req.params.id, after: { count: n } });
  res.json({ message: n ? `${n} settlement(s) calculated` : 'No investments have reached maturity yet' });
}
export async function approve(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const ids = (req.body.ids || []).filter((x) => mongoose.isValidObjectId(x));
  if (!ids.length) throw badRequest('Select settlements');
  const paid = await svc.approveSettlements(req.user, req.params.id, ids);
  await audit(req, { action: 'settlement.approve', area: 'campaigns', targetId: req.params.id, after: { count: paid.length, total: fromCents(paid.reduce((a, p) => a + p.amount, 0)) } });
  res.json({ message: `${paid.length} settlement(s) credited` });
}
export async function resolution(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const paid = await svc.settlementResolution(req.user, req.params.id, req.body);
  await audit(req, { action: 'settlement.resolution', area: 'campaigns', targetId: req.params.id, after: { resolution: req.body.resolution, explanation: req.body.explanation, paid: paid.length } });
  res.json({ message: 'Resolution recorded and investors notified' });
}

// ---- Cancellation requests ----
export async function cancellations(req, res) {
  const filter = req.query.status ? { status: req.query.status } : {};
  res.json(await pagedFind(CancellationRequest, filter, req, { populate: [{ path: 'user', select: 'username' }, { path: 'investment', populate: { path: 'campaign', select: 'name' } }], map: (r) => ({ _id: r._id, investmentReference: r.investment?.reference, username: r.user?.username, campaignName: r.investment?.campaign?.name, principal: fromCents(r.investment?.principal), reason: r.reason, createdAt: r.createdAt, status: r.status }) }));
}
export async function decideCancellation(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const r = await svc.decideCancellation(req.user, req.params.id, req.params.decision, req.body);
  await audit(req, { action: `investment.cancellation.${req.params.decision}`, area: 'campaigns', targetId: r._id, after: { status: r.status, refund: req.body.refundAmount } });
  res.json({ message: `Request ${r.status}` });
}

export { addDays };
