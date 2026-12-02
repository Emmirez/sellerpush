import mongoose from 'mongoose';
import User from '../../models/User.js';
import { Transaction, LedgerEntry, Currency, FxLog, WithdrawalMethod, Discrepancy, ReconciliationRun, Wallet } from '../../models/finance.js';
import { Investment, Settlement, CancellationRequest } from '../../models/campaign.js';
import { Kyc, Chat, Dispute } from '../../models/support.js';
import * as money from '../../services/money.js';
import { reconcile, postJournal, move } from '../../services/ledger.js';
import { refreshRates } from '../../services/fx.js';
import { getSetting, setSetting } from '../../services/settings.js';
import { storeFiles, EVIDENCE_TYPES } from '../../services/storage.js';
import { audit } from '../../services/audit.js';
import { txOut } from '../../services/serializers.js';
import { withTxn, s } from '../../services/txn.js';
import { filesOf } from '../../middleware/common.js';
import { badRequest, conflict, notFound } from '../../utils/errors.js';
import { fromCents, toCents } from '../../utils/money.js';
import { dateRange, pagedFind, searchRegex, makeRef } from '../../utils/helpers.js';

const userLite = 'name username usernameDisplay email kycStatus';
const withUser = (t) => ({ ...txOut(t, { admin: true }), user: t.user ? { _id: t.user._id, name: t.user.name, username: t.user.usernameDisplay || t.user.username, kycStatus: t.user.kycStatus } : null });

// ================= Overview =================
export async function overview(req, res) {
  const period = { day: 1, week: 7, month: 30, year: 365 }[req.query.period] || 30;
  const since = new Date(Date.now() - period * 86400000);
  const sum = async (match) => { const [r] = await Transaction.aggregate([{ $match: match }, { $group: { _id: null, t: { $sum: '$amountUsd' } } }]); return r?.t || 0; };
  const acct = async (account) => { const [r] = await LedgerEntry.aggregate([{ $match: { account } }, { $group: { _id: null, cr: { $sum: '$credit' }, dr: { $sum: '$debit' } } }]); return r ? r.cr - r.dr : 0; };
  const [inv] = await Investment.aggregate([{ $match: { status: { $ne: 'cancelled' } } }, { $group: { _id: null, active: { $sum: { $cond: [{ $in: ['$status', ['active', 'cancellation_requested']] }, '$principal', 0] } }, matured: { $sum: { $cond: [{ $in: ['$status', ['matured', 'partially_settled', 'settled']] }, '$principal', 0] } }, owed: { $sum: { $subtract: ['$expectedPayout', { $add: ['$principalPaid', '$profitPaid'] }] } } } }]);
  const [pend] = await Settlement.aggregate([{ $match: { status: { $in: ['calculated', 'partially_settled', 'suspended'] } } }, { $group: { _id: null, t: { $sum: '$totalDue' } } }]);
  const wallets = await Wallet.aggregate([{ $group: { _id: null, a: { $sum: { $add: ['$available', '$reserved', '$referral'] } } } }]);
  const platformCash = -(await acct('platform_cash'));
  const fees = await acct('platform_fees'); const subs = await acct('subscription_revenue');
  const buckets = period <= 7 ? 'day' : period <= 31 ? 'day' : 'month';
  const fmt = buckets === 'day' ? '%Y-%m-%d' : '%Y-%m';
  const series = await Transaction.aggregate([
    { $match: { createdAt: { $gte: since }, $or: [{ kind: 'deposit', status: 'approved' }, { kind: 'withdrawal', status: 'completed' }, { kind: 'payout', status: 'completed' }] } },
    { $group: { _id: { d: { $dateToString: { format: fmt, date: '$createdAt' } }, k: '$kind' }, t: { $sum: '$amountUsd' } } },
  ]);
  const map = new Map();
  series.forEach((x) => { const o = map.get(x._id.d) || { label: x._id.d, deposits: 0, withdrawals: 0, payouts: 0 }; o[{ deposit: 'deposits', withdrawal: 'withdrawals', payout: 'payouts' }[x._id.k]] = fromCents(x.t); map.set(x._id.d, o); });
  const openDisc = await Discrepancy.countDocuments({ status: 'open' });
  const alerts = [];
  if (openDisc) alerts.push({ id: 'disc', message: `${openDisc} ledger reconciliation discrepanc${openDisc > 1 ? 'ies' : 'y'} — affected operations frozen`, link: '/admin/ledger' });
  const { Campaign } = await import('../../models/campaign.js');
  const flagged = await Campaign.countDocuments({ flagged: true });
  if (flagged) alerts.push({ id: 'camp', message: `${flagged} campaign(s) flagged for investigation — payouts paused`, link: '/admin/campaigns' });
  res.json({
    finance: {
      totalDeposits: fromCents(await sum({ kind: 'deposit', status: 'approved' })), periodDeposits: fromCents(await sum({ kind: 'deposit', status: 'approved', processedAt: { $gte: since } })),
      totalWithdrawals: fromCents(await sum({ kind: 'withdrawal', status: 'completed' })), periodWithdrawals: fromCents(await sum({ kind: 'withdrawal', status: 'completed', processedAt: { $gte: since } })),
      activeInvestments: fromCents(inv?.active), maturedInvestments: fromCents(inv?.matured), outstandingObligations: fromCents(inv?.owed), pendingPayouts: fromCents(pend?.t),
      revenue: fromCents(fees + subs), subscriptionRevenue: fromCents(subs), transactionRevenue: fromCents(fees),
      availablePlatformFunds: fromCents(platformCash - (wallets[0]?.a || 0)),
    },
    series: [...map.values()].sort((a, b) => a.label.localeCompare(b.label)),
    queues: {
      deposits: await Transaction.countDocuments({ kind: 'deposit', status: { $in: ['evidence_submitted', 'pending_verification'] } }),
      withdrawals: await Transaction.countDocuments({ kind: 'withdrawal', status: { $in: ['pending', 'under_review', 'awaiting_payment', 'processing'] } }),
      kyc: await Kyc.countDocuments({ status: { $in: ['pending_review', 'under_review'] } }),
      settlements: await Settlement.countDocuments({ status: 'calculated' }),
      cancellations: await CancellationRequest.countDocuments({ status: 'pending' }),
      disputes: await Dispute.countDocuments({ status: { $nin: ['resolved', 'closed'] } }),
      chats: await Chat.countDocuments({ status: 'waiting' }),
      highValue: await Transaction.countDocuments({ requiresHighValueReview: true, highValueReview: null, status: { $in: ['pending', 'under_review', 'on_hold'] } }),
    },
    alerts,
  });
}

// ================= Queues =================
const QUEUE = {
  deposit: { kinds: ['deposit'], open: ['evidence_submitted', 'pending_verification', 'initiated', 'awaiting_payment', 'under_investigation'] },
  withdrawal: { kinds: ['withdrawal'], open: ['pending', 'under_review', 'awaiting_payment', 'processing', 'on_hold'] },
  transfer: { kinds: ['transfer_out'], open: ['under_review'] },
};
export const queue = (kind) => async (req, res) => {
  const cfg = QUEUE[kind];
  const filter = { kind: { $in: cfg.kinds } };
  if (req.query.queue === '1') filter.status = { $in: cfg.open };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.highValue === '1') filter.requiresHighValueReview = true;
  const range = dateRange(req.query.from, req.query.to); if (range) filter.createdAt = range;
  const rx = searchRegex(req.query.q);
  if (rx) { const users = await User.find({ $or: [{ username: rx }, { email: rx }, { name: rx }] }).distinct('_id'); filter.$or = [{ reference: rx }, { paymentReference: rx }, { user: { $in: users } }]; }
  res.json(await pagedFind(Transaction, filter, req, { populate: { path: 'user', select: userLite }, lean: false, map: withUser }));
};

export async function txDetail(req, res) {
  const t = await Transaction.findById(req.params.id).populate('user', userLite).populate('processedBy', 'name');
  if (!t) throw notFound();
  const out = withUser(t);
  out.processedBy = t.processedBy ? { name: t.processedBy.name } : undefined;
  out.destination = t.destination;
  out.highValueReview = t.highValueReview;
  res.json({ transaction: out });
}

export async function depositAction(req, res) {
  const { action } = req.params;
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'deposits', allowed: EVIDENCE_TYPES, isPrivate: true });
  const before = await Transaction.findById(req.params.id).lean();
  let tx;
  if (action === 'approve') tx = await money.approveDeposit(req.user, req.params.id, { ...req.body, evidence });
  else if (action === 'reject') tx = await money.setDepositStatus(req.user, req.params.id, 'rejected', req.body);
  else if (action === 'investigate') tx = await money.setDepositStatus(req.user, req.params.id, 'under_investigation', req.body);
  else if (action === 'awaiting') tx = await money.setDepositStatus(req.user, req.params.id, 'awaiting_payment', req.body);
  else throw notFound();
  await audit(req, { action: `deposit.${action}`, area: 'finance', targetType: 'Transaction', targetId: tx._id, targetLabel: tx.reference, before: { status: before?.status }, after: { status: tx.status, amountUsd: fromCents(tx.amountUsd) } });
  res.json({ transaction: txOut(tx, { admin: true }), message: `Deposit ${action === 'approve' ? 'approved and credited' : 'updated'}` });
}

export async function withdrawalAction(req, res) {
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'withdrawals', allowed: EVIDENCE_TYPES, isPrivate: true });
  const tx = await money.adminWithdrawalAction(req.user, req.params.id, req.params.action, { ...req.body, evidence });
  await audit(req, { action: `withdrawal.${req.params.action}`, area: 'finance', targetType: 'Transaction', targetId: tx._id, targetLabel: tx.reference, after: { status: tx.status } });
  res.json({ transaction: txOut(tx, { admin: true }), message: 'Withdrawal updated' });
}

export async function transferAction(req, res) {
  const tx = await money.adminTransferAction(req.user, req.params.id, req.params.action, req.body);
  await audit(req, { action: `transfer.${req.params.action}`, area: 'finance', targetType: 'Transaction', targetId: tx._id, targetLabel: tx.reference, after: { status: tx.status } });
  res.json({ transaction: txOut(tx, { admin: true }) });
}

// ================= Ledger =================
export async function ledger(req, res) {
  const filter = {};
  if (req.query.account) filter.account = req.query.account.startsWith('member_') || req.query.account.startsWith('campaign') || req.query.account.startsWith('platform') || ['subscription_revenue', 'referral_expense', 'adjustments'].includes(req.query.account) ? req.query.account : undefined;
  if (!filter.account) delete filter.account;
  const range = dateRange(req.query.from, req.query.to); if (range) filter.createdAt = range;
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ transactionReference: rx }, { journalId: rx }, { memo: rx }];
  const owners = new Map();
  const out = await pagedFind(LedgerEntry, filter, req, { sort: { createdAt: -1, _id: 1 } });
  const ids = [...new Set(out.items.filter((e) => e.ownerType === 'user').map((e) => String(e.owner)))];
  (await User.find({ _id: { $in: ids } }).select('username').lean()).forEach((u) => owners.set(String(u._id), `@${u.username}`));
  out.items = out.items.map((e) => ({ ...e, debit: fromCents(e.debit), credit: fromCents(e.credit), ownerLabel: owners.get(String(e.owner)) || (e.ownerType === 'campaign' ? `campaign ${String(e.owner).slice(-6)}` : '') }));
  res.json(out);
}

export async function reconciliation(req, res) {
  const [runs, open] = await Promise.all([ReconciliationRun.find().sort({ createdAt: -1 }).limit(20).lean(), Discrepancy.find({ status: 'open' }).populate('user', 'username').lean()]);
  res.json({ lastRun: runs.find((r) => r.type === 'full'), runs, open: open.map((d) => ({ ...d, walletLabel: `@${d.user?.username} ${d.field}`, walletBalance: fromCents(d.walletBalance), ledgerBalance: fromCents(d.ledgerBalance), difference: fromCents(d.walletBalance - d.ledgerBalance) })) });
}
export async function runReconciliation(req, res) {
  const run = await reconcile({ type: 'full' });
  await audit(req, { action: 'reconciliation.run', area: 'finance', after: { discrepancies: run.discrepancies } });
  res.json({ message: run.discrepancies ? `${run.discrepancies} discrepancies found` : `All ${run.checked} wallets match the ledger` });
}

/** Super Admin approves a correction. Ledger entries are preserved; wallets are corrected to the ledger, or an adjustment is posted. */
export async function resolveDiscrepancy(req, res) {
  const d = await Discrepancy.findById(req.params.id);
  if (!d || d.status !== 'open') throw conflict('Already resolved');
  if (!req.body.reason) throw badRequest('Reason required');
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'reconciliation', allowed: EVIDENCE_TYPES, isPrivate: true });
  if (req.body.resolution === 'adjust_wallet_to_ledger') {
    await Wallet.updateOne({ user: d.user }, { $set: { [d.field]: d.ledgerBalance } });
  } else if (req.body.resolution === 'post_adjustment') {
    const diff = d.walletBalance - d.ledgerBalance; // wallet shows more than ledger → ledger credit needed
    const account = { available: 'member_available', reserved: 'member_reserved', invested: 'member_invested', referral: 'member_referral' }[d.field];
    await withTxn(async (session) => {
      const t = new Transaction({ user: d.user, kind: 'adjustment', status: 'completed', reference: makeRef('ADJ'), amountUsd: Math.abs(diff), description: `Reconciliation correction: ${req.body.reason}`, processedBy: req.user._id, processedAt: new Date(), meta: { reconciliation: true } });
      // Post to the ledger only; the wallet already reflects the amount, so revert wallet delta afterwards.
      const lines = diff > 0 ? move(diff, { account: 'adjustments' }, { account, owner: d.user }) : move(-diff, { account, owner: d.user }, { account: 'adjustments' });
      await postJournal({ lines, transaction: t, memo: `Reconciliation: ${req.body.reason}`, by: req.user._id }, session);
      await Wallet.updateOne({ user: d.user }, { $inc: { [d.field]: -diff } }, s(session));
      await t.save(s(session));
    });
  }
  d.set({ status: 'resolved', resolution: req.body.resolution, reason: req.body.reason, evidence, resolvedBy: req.user._id, resolvedAt: new Date() });
  await d.save();
  if (!(await Discrepancy.exists({ user: d.user, status: 'open' }))) await Wallet.updateOne({ user: d.user }, { $set: { frozenOps: [] } });
  await audit(req, { action: 'reconciliation.resolve', area: 'finance', targetId: d._id, before: { wallet: d.walletBalance, ledger: d.ledgerBalance }, after: { resolution: req.body.resolution, reason: req.body.reason } });
  res.json({ message: 'Correction approved; operations restored' });
}

export async function listAdjustments(req, res) {
  res.json(await pagedFind(Transaction, { kind: { $in: ['adjustment', 'reversal'] } }, req, { populate: [{ path: 'user', select: 'username' }, { path: 'processedBy', select: 'name' }], lean: false, map: (t) => ({ ...txOut(t, { admin: true }), user: { username: t.user?.username }, processedBy: { name: t.processedBy?.name }, reason: t.meta?.reason || t.rejectionReason }) }));
}
export async function createAdjustment(req, res) {
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'adjustments', allowed: EVIDENCE_TYPES, isPrivate: true });
  const tx = await money.walletAdjustment(req.user, { ...req.body, evidence });
  await audit(req, { action: 'wallet.adjustment', area: 'finance', targetType: 'User', targetId: tx.user, targetLabel: tx.reference, after: { direction: req.body.direction, amount: req.body.amount, wallet: req.body.wallet, reason: req.body.reason } });
  res.json({ message: `Adjustment ${tx.reference} posted` });
}
export async function createReversal(req, res) {
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'reversals', allowed: EVIDENCE_TYPES, isPrivate: true });
  const tx = await money.reverseTransaction(req.user, { ...req.body, evidence });
  await audit(req, { action: 'transaction.reverse', area: 'finance', targetLabel: req.body.reference, after: { reversal: tx.reference, reason: req.body.reason } });
  res.json({ message: `Reversal ${tx.reference} posted` });
}

// ================= Currencies =================
export async function listCurrencies(req, res) {
  const list = await Currency.find().sort({ order: 1 });
  const { config } = await import('../../config/env.js');
  res.json({ provider: new URL(config.fx.url).hostname, currencies: list.map((c) => ({ code: c.code, name: c.name, symbol: c.symbol, decimals: c.decimals, locale: c.locale, active: c.active, rate: c.rate, rateUpdatedAt: c.rateUpdatedAt, override: c.override?.rate ? c.override : null, usedInTransactions: c.usedInTransactions })) });
}
export async function addCurrency(req, res) {
  const code = String(req.body.code || '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) throw badRequest('Use a 3-letter ISO code');
  const crypto = ['BTC', 'ETH', 'USDT', 'USDC', 'BNB', 'XRP', 'SOL'];
  if (crypto.includes(code)) throw badRequest('Cryptocurrencies cannot be display currencies');
  const c = await Currency.create({ code, name: req.body.name, symbol: req.body.symbol, decimals: Number(req.body.decimals ?? 2), locale: req.body.locale, order: await Currency.countDocuments() });
  await audit(req, { action: 'currency.add', area: 'finance', targetLabel: code, after: c.toObject() });
  refreshRates().catch(() => {});
  res.status(201).json({ message: `${code} added` });
}
export async function updateCurrency(req, res) {
  const c = await Currency.findOne({ code: req.params.code });
  if (!c) throw notFound();
  const before = c.toObject();
  ['name', 'symbol', 'locale'].forEach((k) => { if (req.body[k] !== undefined) c[k] = req.body[k]; });
  if (req.body.decimals !== undefined) c.decimals = Number(req.body.decimals);
  if (req.body.active !== undefined) { if (c.code === 'USD') throw badRequest('USD is the base currency'); c.active = !!req.body.active; }
  await c.save();
  await audit(req, { action: 'currency.update', area: 'finance', targetLabel: c.code, before, after: c.toObject() });
  res.json({ message: 'Saved' });
}
export async function reorderCurrencies(req, res) {
  const codes = req.body.codes || [];
  await Promise.all(codes.map((code, i) => Currency.updateOne({ code }, { $set: { order: i } })));
  res.json({ ok: true });
}
export async function refreshCurrencyRates(req, res) {
  const r = await refreshRates({ by: req.user._id, byName: req.user.name });
  await audit(req, { action: 'fx.refresh', area: 'finance', after: r });
  res.json({ message: r.error ? `Provider failed (${r.error}); last good rates kept` : `${r.updated} rates updated` });
}
export async function overrideRate(req, res) {
  const c = await Currency.findOne({ code: req.params.code });
  if (!c || c.code === 'USD') throw notFound();
  const rate = Number(req.body.rate);
  if (!Number.isFinite(rate) || rate <= 0) throw badRequest('Enter a valid rate');
  if (!req.body.reason) throw badRequest('Reason required');
  const previous = c.rate;
  c.override = { rate, reason: req.body.reason, by: req.user._id, byName: req.user.name, at: new Date() };
  await c.save();
  await FxLog.create({ code: c.code, action: 'override', rate, previous, reason: req.body.reason, by: req.user._id, byName: req.user.name });
  await audit(req, { action: 'fx.override', area: 'finance', targetLabel: c.code, before: { rate: previous }, after: { rate, reason: req.body.reason } });
  res.json({ message: 'Rate overridden' });
}
export async function restoreRate(req, res) {
  const c = await Currency.findOne({ code: req.params.code });
  if (!c) throw notFound();
  const before = c.override;
  c.override = undefined; await c.save();
  await FxLog.create({ code: c.code, action: 'restore_api', rate: c.apiRate, by: req.user._id, byName: req.user.name });
  await audit(req, { action: 'fx.restore', area: 'finance', targetLabel: c.code, before, after: { rate: c.apiRate } });
  res.json({ ok: true });
}

// ================= Fees & methods =================
export async function getFees(req, res) { res.json({ fees: await getSetting('fees') }); }
export async function setFee(req, res) {
  const types = ['withdrawal', 'transfer', 'subscription', 'campaign_management', 'other'];
  if (!types.includes(req.params.type)) throw notFound();
  const b = req.body;
  if (!['flat', 'percent'].includes(b.calc) || !['deducted', 'added'].includes(b.mode)) throw badRequest('Invalid fee configuration');
  const n = (v) => (v === '' || v == null ? undefined : Number(v));
  if (n(b.value) == null || n(b.value) < 0 || (b.calc === 'percent' && n(b.value) > 50)) throw badRequest('Invalid fee value');
  const fees = await getSetting('fees');
  const before = fees[req.params.type];
  const next = { ...fees, [req.params.type]: { calc: b.calc, value: n(b.value), min: n(b.min), max: n(b.max), mode: b.mode } };
  await setSetting('fees', next);
  await audit(req, { action: 'fees.update', area: 'finance', targetLabel: req.params.type, before, after: next[req.params.type] });
  res.json({ message: 'Fee saved' });
}
export async function listMethods(req, res) { res.json({ methods: await WithdrawalMethod.find().sort({ createdAt: 1 }).lean() }); }
export async function saveMethod(req, res) {
  const b = req.body;
  // On/off toggle: only { active } is sent, so skip the full validation.
  if (req.params.id && b.active !== undefined && Object.keys(b).length === 1) {
    const m = await WithdrawalMethod.findById(req.params.id);
    if (!m) throw notFound();
    m.active = !!b.active;
    await m.save();
    await audit(req, { action: m.active ? 'withdrawal_method.enable' : 'withdrawal_method.disable', area: 'finance', targetLabel: m.name, after: { active: m.active } });
    return res.json({ message: m.active ? 'Method switched on' : 'Method switched off' });
  }
  if (!['local_bank', 'international_bank', 'crypto', 'paypal'].includes(b.type) || !b.name || !b.currencies?.length) throw badRequest('Type, name and currencies are required');
  const data = { type: b.type, name: b.name, currencies: b.currencies, networks: b.networks || [], countries: b.countries || [], fields: b.fields || [], minAmount: b.minAmount, maxAmount: b.maxAmount, processingTime: b.processingTime, logo: String(b.logo || '').trim().slice(0, 300) || undefined, fee: b.fee?.value === '' || b.fee?.value == null ? undefined : b.fee };
  if (req.params.id) {
    const m = await WithdrawalMethod.findById(req.params.id);
    if (!m) throw notFound();
    const before = m.toObject();
    if (b.active !== undefined && Object.keys(b).length === 1) m.active = !!b.active; else m.set(data);
    await m.save();
    await audit(req, { action: 'withdrawal_method.update', area: 'finance', targetLabel: m.name, before, after: m.toObject() });
    return res.json({ message: 'Saved' });
  }
  const m = await WithdrawalMethod.create(data);
  await audit(req, { action: 'withdrawal_method.create', area: 'finance', targetLabel: m.name, after: m.toObject() });
  return res.status(201).json({ message: 'Method added' });
}

export { toCents, mongoose };
