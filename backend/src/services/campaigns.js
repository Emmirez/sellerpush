import mongoose from 'mongoose';
import User from '../models/User.js';
import { Campaign, Investment, CancellationRequest, CampaignEntry, ProfitAdjustment, Settlement, Watch, CampaignHistory } from '../models/campaign.js';
import { Transaction } from '../models/finance.js';
import { postJournal, line, accountBalance } from './ledger.js';
import { withTxn, s } from './txn.js';
import { getSetting } from './settings.js';
import { notify, alertSuperAdmins } from './notify.js';
import { onInvestment } from './referrals.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { computeFee, expectedProfitCents, fromCents, parseAmount, toCents } from '../utils/money.js';
import { addDays, makeRef } from '../utils/helpers.js';

export const DEFAULT_AGREEMENT = `INVESTMENT AGREEMENT — {{campaign_name}}
Reference: {{reference}}

This agreement is between SellerPush ("the Platform") and {{member_name}} (SellerPush ID {{member_id}}) ("the Investor").

1. Principal. The Investor commits {{amount}} USD from their SellerPush available balance to the campaign named above.
2. Agreed return. The campaign targets a fixed return of {{return_pct}} over {{duration_days}} days. The maturity date is {{maturity_date}}. 
3. Fees. A fee of {{fee}} USD applies as shown before confirmation.
4. Settlement. At maturity the settlement is calculated from the campaign's approved financial records and reviewed by SellerPush. Approved principal and profit are credited to the Investor's available balance. SellerPush will never credit more than verified campaign funds allow; if funds are insufficient, a resolution consistent with this agreement will be applied and communicated.
5. Cooling-off. The Investor may cancel within 48 hours of confirmation for a full refund of principal. Later cancellation requests are reviewed manually.
6. Risk. The Investor has read the campaign risk disclosure and understands that returns depend on the campaign's actual business results. SellerPush wallet balances are independently escrow protected.
7. Changes. Material changes to campaign terms do not alter this accepted agreement without the Investor's consent.`;

export const DEFAULT_RISK = 'Investing in product campaigns carries risk. Sales may be lower than forecast, costs may be higher, shipments may be delayed and markets may change. Expected returns depend on actual sales performance and other business factors, although your capital is protected. SellerPush wallet balances are independently escrow-protected and insured.';

export async function logHistory(campaignId, action, by, noteText) {
  await CampaignHistory.create({ campaign: campaignId, action, note: noteText, by: by?.name || 'System', byId: by?._id });
}

function render(template, vars) {
  return String(template || DEFAULT_AGREEMENT).replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? `{{${k}}}`));
}

export const isOpen = (c, now = new Date()) => c.status === 'published' && (!c.startDate || c.startDate <= now) && (!c.closingDate || c.closingDate > now) && !c.closedAt;

async function activePrincipal(userId) {
  const [r] = await Investment.aggregate([{ $match: { user: new mongoose.Types.ObjectId(String(userId)), status: { $in: ['active', 'cancellation_requested', 'matured', 'partially_settled'] } } }, { $group: { _id: null, t: { $sum: { $subtract: ['$principal', '$principalPaid'] } } } }]);
  return r?.t || 0;
}

/** Computes the exact investment terms. Adjusts to remaining capacity (member must confirm the adjusted amount). */
export async function quoteInvestment(user, campaignId, amount) {
  const c = await Campaign.findById(campaignId);
  if (!c) throw notFound('Campaign not found');
  if (c.acceptInvestments === false) {
  throw badRequest(
    'Investments are currently disabled for this campaign',
    'INVESTMENT_DISABLED'
  );
  }
  if (!isOpen(c)) throw badRequest('This campaign is not open for investment');
  // Referral rewards alone can't fund an investment: the member needs at least one approved deposit
  if (!(await Transaction.exists({ user: user._id, kind: 'deposit', status: 'approved' }))) throw forbidden('Make your first deposit before investing. Referral rewards alone can’t be used to invest.', 'DEPOSIT_REQUIRED');
  let cents = parseAmount(amount);
  if (!cents) throw badRequest('Enter a valid amount');
  if (cents < c.minInvestment) throw badRequest(`Minimum investment is $${fromCents(c.minInvestment)}`);
  if (c.maxInvestment && cents > c.maxInvestment) throw badRequest(`Maximum investment is $${fromCents(c.maxInvestment)}`);
  if (c.perMemberLimit) {
    const [mine] = await Investment.aggregate([{ $match: { user: user._id, campaign: c._id, status: { $ne: 'cancelled' } } }, { $group: { _id: null, t: { $sum: '$principal' } } }]);
    if ((mine?.t || 0) + cents > c.perMemberLimit) throw badRequest(`Your limit for this campaign is $${fromCents(c.perMemberLimit)}`);
  }
  const general = await getSetting('general');
  const cap = user.limits?.maxActiveInvestment ?? general.maxActiveInvestmentPerMember;
  if (cap && (await activePrincipal(user._id)) + cents > toCents(cap)) throw badRequest(`This would exceed your maximum total active investment of $${Number(cap).toLocaleString()}`, 'INVESTMENT_LIMIT');
  const remaining = (c.maxFunding || c.fundingTarget) - c.raised;
  let adjusted = false;
  if (cents > remaining) {
    if (remaining < c.minInvestment) throw conflict('This campaign is fully funded', 'FULLY_FUNDED');
    cents = remaining; adjusted = true;
  }
  const fee = computeFee(cents, (await getSetting('fees')).campaign_management);
  const principal = fee.mode === 'added' ? cents : fee.net; // fee deducted reduces principal
  const profit = expectedProfitCents(principal, c);
  const startDate = new Date();
  const maturityDate = addDays(startDate, c.durationDays);
  const wallet = await (await import('../models/finance.js')).Wallet.findOne({ user: user._id }).lean();
  const spendable = (wallet?.available || 0) - (wallet?.frozen || 0);
  const vars = {
    member_name: user.name, member_id: user.sellerPushId, campaign_name: c.name, amount: fromCents(principal).toFixed(2),
    return_pct: `${c.returnPct}%${c.returnType === 'daily' ? ' per day' : ''}`, duration_days: c.durationDays, maturity_date: maturityDate.toISOString().slice(0, 10),
    fee: fromCents(fee.fee).toFixed(2), reference: '(assigned on confirmation)',
  };
  const text = `${render(c.agreementTemplate, vars)}\n\nRISK DISCLOSURE\n${c.riskDisclosure || DEFAULT_RISK}`;
  return {
    campaign: c, cents, principal, fee, profit, startDate, maturityDate, vars,
    quote: {
      amount: fromCents(cents), adjusted, remainingCapacity: fromCents(remaining), returnPct: c.returnPct, returnType: c.returnType, compounding: c.compounding,
      principal: fromCents(principal), expectedProfit: fromCents(profit), expectedPayout: fromCents(principal + profit), fee: { amount: fromCents(fee.fee), mode: fee.mode },
      totalDebit: fromCents(fee.total), startDate, maturityDate, insufficient: spendable < fee.total, agreement: { version: c.agreementVersion, text },
    },
  };
}

export async function invest(user, campaignId, { amount, agreementVersion, acceptedAgreement, idempotencyKey }, reqInfo = {}) {
  if (acceptedAgreement !== true) throw badRequest('You must accept the investment agreement');
  if (idempotencyKey) {
    const prior = await Transaction.findOne({ user: user._id, kind: 'investment', idempotencyKey }).lean();
    if (prior) return Investment.findById(prior.meta.investmentId);
  }
  const q = await quoteInvestment(user, campaignId, amount);
  if (q.quote.adjusted && Number(amount) !== q.quote.amount) throw conflict('Campaign capacity changed. Please review your amount.', 'QUOTE_CHANGED');
  if (Number(agreementVersion) !== q.campaign.agreementVersion) throw conflict('The investment agreement was updated. Please review it again.', 'QUOTE_CHANGED');
  const { campaign: c, cents, principal, fee, profit, startDate, maturityDate } = q;

  const inv = await withTxn(async (session) => {
    // Atomic capacity reservation prevents overfunding under concurrency
    const cap = c.maxFunding || c.fundingTarget;
    const upd = await Campaign.findOneAndUpdate(
      { _id: c._id, status: 'published', $expr: { $lte: [{ $add: ['$raised', principal] }, cap] } },
      { $inc: { raised: principal } }, { new: true, ...s(session) }
    );
    if (!upd) throw conflict('Campaign capacity changed. Please review your amount.', 'QUOTE_CHANGED');
    const first = !(await Investment.exists({ user: user._id, campaign: c._id, status: { $ne: 'cancelled' } }).session(session || null));
    if (first) await Campaign.updateOne({ _id: c._id }, { $inc: { investorCount: 1 } }, s(session));
    if (upd.raised >= cap) await Campaign.updateOne({ _id: c._id }, { $set: { status: 'fully_subscribed' } }, s(session));

    const reference = makeRef('INV');
    const tx = new Transaction({ user: user._id, kind: 'investment', status: 'active', reference, direction: 'debit', amountUsd: principal, feeUsd: fee.fee, netUsd: principal, feeMode: fee.mode, campaign: c._id, description: `Investment in ${c.name}`, meta: { campaignName: c.name, totalDebit: fee.total }, idempotencyKey });
    await postJournal({ lines: [line('member_available', fee.total, 0, user._id), line('member_invested', 0, principal, user._id), line('platform_fees', 0, fee.fee)], transaction: tx, memo: `Investment ${reference}` }, session);
    await postJournal({ lines: [line('campaign_pool', principal, 0, c._id, 'campaign'), line('platform_cash', 0, principal)], transaction: tx, memo: `Campaign funding ${reference}` }, session);
    const text = q.quote.agreement.text.replace('(assigned on confirmation)', reference);
    const i = new Investment({
      user: user._id, campaign: c._id, reference, principal, fee: fee.fee, expectedProfit: profit, expectedPayout: principal + profit,
      returnPct: c.returnPct, returnType: c.returnType, compounding: c.compounding, durationDays: c.durationDays, startDate, maturityDate,
      agreement: { version: c.agreementVersion, text, riskDisclosure: c.riskDisclosure || DEFAULT_RISK, acceptedAt: new Date(), ip: reqInfo.ip, userAgent: reqInfo.userAgent },
      transaction: tx._id,
    });
    tx.meta.investmentId = i._id;
    await tx.save(s(session)); await i.save(s(session));
    return i;
  });
  await onInvestment(await User.findById(user._id), principal).catch(() => {});
  await notify(user, { category: 'investments', title: 'Investment confirmed', body: `You invested $${fromCents(principal).toFixed(2)} in ${c.name}. You can cancel free within 48 hours.`, link: '/dashboard/investments' });
  return inv;
}

async function refundInvestment(inv, refundCents, session, memo, by, status = 'cancelled') {
  const c = await Campaign.findById(inv.campaign).session(session || null);
  const outstanding = inv.principal - inv.principalPaid;
  const tx = new Transaction({ user: inv.user, kind: 'investment_refund', status: 'completed', reference: makeRef('RFD'), direction: 'credit', amountUsd: refundCents, netUsd: refundCents, campaign: inv.campaign, related: inv.transaction, description: memo, meta: { campaignName: c?.name, investmentReference: inv.reference }, processedBy: by });
  await postJournal({ lines: [line('member_invested', outstanding, 0, inv.user), line('member_available', 0, refundCents, inv.user), line('platform_fees', 0, outstanding - refundCents)], transaction: tx, memo, by }, session);
  await postJournal({ lines: [line('platform_cash', outstanding, 0), line('campaign_pool', 0, outstanding, inv.campaign, 'campaign')], transaction: tx, memo: `${memo} (campaign funds returned)`, by }, session);
  await tx.save(s(session));
  await Campaign.updateOne({ _id: inv.campaign }, { $inc: { raised: -outstanding } }, s(session));
  if (c?.status === 'fully_subscribed' && isOpen({ ...c.toObject(), status: 'published' })) await Campaign.updateOne({ _id: c._id }, { $set: { status: 'published' } }, s(session));
  inv.set({ status, cancelledAt: new Date(), principalPaid: inv.principal });
  await Investment.updateOne({ _id: inv._id }, { $set: { status, cancelledAt: inv.cancelledAt, principalPaid: inv.principal } }, s(session));
  await Transaction.updateOne({ _id: inv.transaction }, { $set: { status } }, s(session));
  return tx;
}

/** Within 48 h: automatic cancellation and principal refund. After: a request for manual review. */
export async function cancelInvestment(user, id, reason) {
  const inv = await Investment.findOne({ _id: id, user: user._id });
  if (!inv) throw notFound();
  if (inv.status !== 'active') throw badRequest('This investment cannot be cancelled');
  const hours = (await getSetting('general')).coolingOffHours || 48;
  if (Date.now() - inv.createdAt.getTime() <= hours * 3600000) {
    await withTxn(async (session) => {
      const fresh = await Investment.findOneAndUpdate({ _id: inv._id, status: 'active' }, { $set: { status: 'cancelled' } }, { new: true, ...s(session) });
      if (!fresh) throw conflict('Already processed');
      fresh.status = 'active';
      await refundInvestment(fresh, fresh.principal, session, `Cooling-off cancellation of ${inv.reference}`, undefined);
    });
    await notify(user, { category: 'investments', title: 'Investment cancelled', body: `Investment ${inv.reference} was cancelled and $${fromCents(inv.principal).toFixed(2)} returned to your available balance.`, link: '/dashboard/investments' });
    return { message: 'Investment cancelled and principal refunded to your available balance.' };
  }
  await CancellationRequest.create({ investment: inv._id, user: user._id, reason: String(reason || '').slice(0, 1000) });
  inv.status = 'cancellation_requested';
  await inv.save();
  return { message: 'Your cancellation request was submitted for review.' };
}

export async function decideCancellation(admin, id, decision, { refundAmount, note, reason }) {
  const reqDoc = await CancellationRequest.findById(id);
  if (!reqDoc || reqDoc.status !== 'pending') throw conflict('Already decided');
  const inv = await Investment.findById(reqDoc.investment);
  if (decision === 'approve') {
    const refund = parseAmount(refundAmount, { min: 0 }) ?? inv.principal;
    if (refund > inv.principal) throw badRequest('Refund cannot exceed the principal');
    await withTxn(async (session) => { await refundInvestment(inv, refund, session, `Approved cancellation of ${inv.reference}`, admin._id); });
    reqDoc.refundAmount = refund;
    await notify(inv.user, { category: 'investments', title: 'Cancellation approved', body: `$${fromCents(refund).toFixed(2)} was returned to your available balance.${note ? ` ${note}` : ''}`, link: '/dashboard/investments' });
  } else {
    if (!reason) throw badRequest('Reason required');
    inv.status = 'active'; await inv.save();
    await notify(inv.user, { category: 'investments', title: 'Cancellation request declined', body: reason, link: '/dashboard/investments' });
  }
  reqDoc.set({ status: decision === 'approve' ? 'approved' : 'rejected', decidedBy: admin._id, decidedAt: new Date(), decisionNote: note || reason });
  await reqDoc.save();
  return reqDoc;
}

// ================= Accounting =================
export const campaignFunds = async (campaignId) => -(await accountBalance('campaign_pool', campaignId)); // asset: debits − credits

export async function accountingSummary(campaignId) {
  const id = new mongoose.Types.ObjectId(String(campaignId));
  const [inv] = await Investment.aggregate([{ $match: { campaign: id, status: { $ne: 'cancelled' } } }, { $group: { _id: null, principal: { $sum: '$principal' }, pp: { $sum: '$principalPaid' }, exp: { $sum: '$expectedProfit' }, paid: { $sum: '$profitPaid' } } }]);
  const entries = await CampaignEntry.find({ campaign: id, status: 'approved' }).lean();
  const revenue = entries.filter((e) => e.type === 'revenue').reduce((a, e) => a + e.amount, 0);
  const expenses = entries.filter((e) => e.type === 'expense').reduce((a, e) => a + e.amount, 0);
  const sourcing = entries.filter((e) => e.type === 'expense' && e.category === 'product_sourcing').reduce((a, e) => a + e.amount, 0);
  const adj = await ProfitAdjustment.findOne({ campaign: id }).sort({ createdAt: -1 }).lean();
  const outstandingPrincipal = (inv?.principal || 0) - (inv?.pp || 0);
  const outstandingReturns = (inv?.exp || 0) - (inv?.paid || 0);
  return {
    contributions: inv?.principal || 0, revenue, expenses, sourcingCosts: sourcing, operatingExpenses: expenses - sourcing,
    profit: revenue - expenses, adjustedProfit: adj ? adj.adjustedAmount : null, availableFunds: await campaignFunds(id),
    outstandingPrincipal, expectedReturns: inv?.exp || 0, returnsPaid: inv?.paid || 0, unpaidObligations: outstandingPrincipal + outstandingReturns,
  };
}

export async function approveEntry(admin, entry) {
  return withTxn(async (session) => {
    const e = await CampaignEntry.findOneAndUpdate({ _id: entry._id, status: { $in: ['submitted', 'verified', 'recorded'] } }, { $set: { status: 'approved', approvedBy: admin._id } }, { new: true, ...s(session) });
    if (!e) throw conflict('Already processed');
    if (e.type === 'expense') {
      const funds = await campaignFunds(e.campaign);
      if (funds < e.amount) throw badRequest('Campaign funds are insufficient for this expense');
      e.journalId = await postJournal({ lines: [line('campaign_expenses', e.amount, 0, e.campaign, 'campaign'), line('campaign_pool', 0, e.amount, e.campaign, 'campaign')], memo: `Campaign expense: ${e.reason}`, by: admin._id }, session);
    } else {
      e.journalId = await postJournal({ lines: [line('campaign_pool', e.amount, 0, e.campaign, 'campaign'), line('campaign_revenue', 0, e.amount, e.campaign, 'campaign')], memo: `Campaign revenue: ${e.description}`, by: admin._id }, session);
    }
    await e.save(s(session));
    return e;
  });
}

// ================= Settlements =================
export async function calculateSettlements(campaignId, by) {
  const c = await Campaign.findById(campaignId);
  if (!c) throw notFound();
  const due = await Investment.find({ campaign: c._id, status: { $in: ['active', 'matured', 'partially_settled', 'cancellation_requested'] }, maturityDate: { $lte: new Date() } });
  let count = 0;
  for (const i of due) {
    const outstandingPrincipal = i.principal - i.principalPaid;
    const outstandingReturn = Math.max(0, i.expectedProfit - i.profitPaid);
    await Settlement.updateOne({ investment: i._id }, {
      $set: { campaign: c._id, user: i.user, principal: i.principal, agreedReturn: i.expectedProfit, alreadyPaid: i.principalPaid + i.profitPaid, outstandingPrincipal, outstandingReturn, totalDue: outstandingPrincipal + outstandingReturn },
      $setOnInsert: { status: 'calculated' },
    }, { upsert: true });
    if (i.status === 'active' || i.status === 'cancellation_requested') { i.status = 'matured'; await i.save(); }
    count += 1;
  }
  if (!c.maturedAt && count) { c.maturedAt = new Date(); await c.save(); }
  const [tot] = await Settlement.aggregate([{ $match: { campaign: c._id, status: { $in: ['calculated', 'partially_settled'] } } }, { $group: { _id: null, t: { $sum: '$totalDue' } } }]);
  const funds = await campaignFunds(c._id);
  if (tot?.t > funds) {
    // Loss / insufficient funds: pause payouts, flag, alert Super Admin (spec §12)
    c.set({ payoutsPaused: true, flagged: true, flagReason: c.flagReason || 'Insufficient campaign funds for settlements' });
    await c.save();
    await logHistory(c._id, 'Flagged: insufficient funds', by, `Due ${fromCents(tot.t)} vs available ${fromCents(funds)}`);
    await alertSuperAdmins('Campaign settlement shortfall', `${c.name}: obligations exceed available campaign funds. Payouts paused.`, `/admin/campaigns/${c._id}`);
  }
  return count;
}

/** Credits principal and profit as separate journals; duplicate-proof; never exceeds verified funds. */
export async function approveSettlements(admin, campaignId, ids, { allocate } = {}) {
  const c = await Campaign.findById(campaignId);
  if (!c) throw notFound();
  if ((c.payoutsPaused || c.flagged) && !allocate) throw conflict('Payouts for this campaign are paused. Record a resolution first.', 'PAYOUTS_PAUSED');
  const paid = [];
  await withTxn(async (session) => {
    const rows = await Settlement.find({ _id: { $in: ids }, campaign: c._id, status: { $in: ['calculated', 'partially_settled'] } }).session(session || null);
    if (!rows.length) throw conflict('Nothing to approve (already settled?)');
    let funds = -(await (async () => {
      const { LedgerEntry } = await import('../models/finance.js');
      const [r] = await LedgerEntry.aggregate([{ $match: { account: 'campaign_pool', owner: c._id } }, { $group: { _id: null, cr: { $sum: '$credit' }, dr: { $sum: '$debit' } } }]).session(session || null);
      return r ? r.cr - r.dr : 0;
    })());
    const plan = rows.map((r) => (allocate ? allocate(r) : { principal: r.outstandingPrincipal, profit: r.outstandingReturn }));
    const total = plan.reduce((a, p) => a + p.principal + p.profit, 0);
    if (total > funds) throw new AppError(400, `Verified campaign funds ($${fromCents(funds)}) are less than the selected payouts ($${fromCents(total)})`, 'INSUFFICIENT_CAMPAIGN_FUNDS');
    for (let k = 0; k < rows.length; k += 1) {
      const r = rows[k]; const p = plan[k];
      if (p.principal + p.profit <= 0) continue;
      const claimed = await Settlement.findOneAndUpdate({ _id: r._id, status: r.status, totalDue: r.totalDue }, { $set: { status: 'processing' } }, { new: true, ...s(session) });
      if (!claimed) throw conflict('Settlement changed while processing; please retry');
      const inv = await Investment.findById(r.investment).session(session || null);
      const tx = new Transaction({ user: r.user, kind: 'payout', status: 'completed', reference: makeRef('PAY'), direction: 'credit', amountUsd: p.principal + p.profit, netUsd: p.principal + p.profit, campaign: c._id, related: inv.transaction, processedBy: admin._id, processedAt: new Date(), description: `Settlement — ${c.name}`, meta: { campaignName: c.name, principalUsd: p.principal, profitUsd: p.profit, investmentReference: inv.reference } });
      if (p.principal > 0) {
        await postJournal({ lines: [line('member_invested', p.principal, 0, r.user), line('member_available', 0, p.principal, r.user)], transaction: tx, memo: `Principal returned ${inv.reference}`, by: admin._id }, session);
        await postJournal({ lines: [line('platform_cash', p.principal, 0), line('campaign_pool', 0, p.principal, c._id, 'campaign')], transaction: tx, memo: `Campaign principal released ${inv.reference}`, by: admin._id }, session);
      }
      if (p.profit > 0) {
        await postJournal({ lines: [line('campaign_returns', p.profit, 0, c._id, 'campaign'), line('member_available', 0, p.profit, r.user)], transaction: tx, memo: `Profit paid ${inv.reference}`, by: admin._id }, session);
        await postJournal({ lines: [line('platform_cash', p.profit, 0), line('campaign_pool', 0, p.profit, c._id, 'campaign')], transaction: tx, memo: `Campaign profit released ${inv.reference}`, by: admin._id }, session);
      }
      funds -= p.principal + p.profit;
      inv.principalPaid += p.principal; inv.profitPaid += p.profit;
      const settled = inv.principalPaid >= inv.principal && inv.profitPaid >= inv.expectedProfit;
      inv.status = settled ? 'settled' : 'partially_settled';
      await Investment.updateOne({ _id: inv._id }, { $set: { principalPaid: inv.principalPaid, profitPaid: inv.profitPaid, status: inv.status } }, s(session));
      await Transaction.updateOne({ _id: inv.transaction }, { $set: { status: inv.status } }, s(session));
      const outP = r.outstandingPrincipal - p.principal; const outR = r.outstandingReturn - p.profit;
      await Settlement.updateOne({ _id: r._id }, { $set: { status: settled ? 'settled' : 'partially_settled', outstandingPrincipal: outP, outstandingReturn: outR, totalDue: outP + outR, alreadyPaid: r.alreadyPaid + p.principal + p.profit }, $push: { payments: { principal: p.principal, profit: p.profit, at: new Date(), by: admin._id, transaction: tx._id } } }, s(session));
      await tx.save(s(session));
      paid.push({ user: r.user, amount: p.principal + p.profit, settled });
    }
  });
  for (const p of paid) await notify(p.user, { category: 'maturity', title: p.settled ? 'Investment settled' : 'Partial settlement credited', body: `$${fromCents(p.amount).toFixed(2)} from ${c.name} was credited to your available balance.`, link: '/dashboard/payouts' });
  if (!(await Settlement.exists({ campaign: c._id, status: { $ne: 'settled' } })) && !(await Investment.exists({ campaign: c._id, status: { $in: ['active', 'matured', 'partially_settled'] } }))) {
    c.status = 'completed'; await c.save();
  }
  await logHistory(c._id, 'Settlements approved', admin, `${paid.length} payout(s)`);
  return paid;
}

/** Super Admin resolution when funds are insufficient. Never marks unpaid returns as completed. */
export async function settlementResolution(admin, campaignId, { resolution, explanation }) {
  if (!explanation) throw badRequest('An explanation is required');
  const c = await Campaign.findById(campaignId);
  if (!c) throw notFound();
  c.settlementResolution = { resolution, explanation, by: admin._id, at: new Date() };
  let paid = [];
  if (resolution === 'suspend' || resolution === 'other') {
    c.payoutsPaused = true;
    await Settlement.updateMany({ campaign: c._id, status: 'calculated' }, { $set: { status: 'suspended' } });
  } else {
    const rows = await Settlement.find({ campaign: c._id, status: { $in: ['calculated', 'partially_settled', 'suspended'] } });
    await Settlement.updateMany({ _id: { $in: rows.map((r) => r._id) }, status: 'suspended' }, { $set: { status: 'calculated' } });
    const funds = await campaignFunds(c._id);
    const totalDue = rows.reduce((a, r) => a + r.totalDue, 0);
    const totalPrincipal = rows.reduce((a, r) => a + r.outstandingPrincipal, 0);
    const allocate = (r) => {
      if (resolution === 'principal_first') {
        const pShare = totalPrincipal ? Math.floor((Math.min(funds, totalPrincipal) * r.outstandingPrincipal) / totalPrincipal) : 0;
        const left = Math.max(0, funds - totalPrincipal);
        const totalReturn = totalDue - totalPrincipal;
        const rShare = totalReturn && left ? Math.floor((Math.min(left, totalReturn) * r.outstandingReturn) / totalReturn) : 0;
        return { principal: pShare, profit: rShare };
      }
      const share = totalDue ? Math.floor((Math.min(funds, totalDue) * r.totalDue) / totalDue) : 0;
      const principal = Math.min(share, r.outstandingPrincipal);
      return { principal, profit: Math.min(share - principal, r.outstandingReturn) };
    };
    c.payoutsPaused = false; c.flagged = false; await c.save();
    paid = await approveSettlements(admin, c._id, rows.map((r) => r._id), { allocate });
  }
  await c.save();
  const investors = await Investment.distinct('user', { campaign: c._id });
  for (const u of investors) await notify(u, { category: 'maturity', title: `Settlement update: ${c.name}`, body: explanation, link: '/dashboard/payouts' });
  await logHistory(c._id, `Settlement resolution: ${resolution}`, admin, explanation);
  return paid;
}

/** At closing: stop new investments; refund if target missed and terms require it (spec §11). */
export async function closeCampaign(c, by, reasonText = 'Scheduled closing date reached') {
  if (c.closedAt) return;
  c.closedAt = new Date();
  await c.save();
  await logHistory(c._id, 'Closed to new investments', by, reasonText);
  if (c.raised < c.fundingTarget && c.refundIfTargetMissed) {
    const invs = await Investment.find({ campaign: c._id, status: { $in: ['active', 'cancellation_requested'] } });
    for (const inv of invs) {
      await withTxn(async (session) => { await refundInvestment(inv, inv.principal, session, `Refund — ${c.name} did not reach its funding target`, by?._id); });
      await notify(inv.user, { category: 'investments', title: 'Campaign did not reach its target', body: `${c.name} closed below its funding target. Your principal was returned to your available balance.`, link: '/dashboard/investments' });
    }
    c.status = 'cancelled'; await c.save();
    await logHistory(c._id, 'Target missed — investors refunded', by, `${invs.length} refunds`);
  } else {
    const investors = await Investment.distinct('user', { campaign: c._id, status: { $ne: 'cancelled' } });
    for (const u of investors) await notify(u, { category: 'investments', title: `${c.name} is now closed`, body: 'The campaign closed to new investments. Your agreement terms are unchanged.', link: '/dashboard/investments' });
  }
}

export async function cancelCampaign(admin, c, { reason, refundPrincipal = true }) {
  const invs = await Investment.find({ campaign: c._id, status: { $in: ['active', 'cancellation_requested', 'matured'] } });
  if (refundPrincipal) {
    for (const inv of invs) {
      await withTxn(async (session) => { await refundInvestment(inv, inv.principal - inv.principalPaid, session, `Campaign cancelled: ${reason}`, admin._id); });
    }
  }
  c.status = 'cancelled'; c.closedAt = c.closedAt || new Date();
  await c.save();
  for (const u of new Set(invs.map((i) => String(i.user)))) await notify(u, { category: 'investments', title: `${c.name} was cancelled`, body: `${reason}${refundPrincipal ? ' Your principal was returned to your available balance.' : ''}`, link: '/dashboard/investments' });
}

export const watchersOf = (campaignId) => Watch.find({ campaign: campaignId }).lean();
export { refundInvestment, forbidden };
