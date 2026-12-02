import mongoose from 'mongoose';
import { Wallet, Transaction, Currency } from '../models/finance.js';
import { Investment } from '../models/campaign.js';
import { Dispute } from '../models/support.js';
import * as money from '../services/money.js';
import { getSetting } from '../services/settings.js';
import { storeFiles, EVIDENCE_TYPES } from '../services/storage.js';
import { txOut, investmentOut } from '../services/serializers.js';
import { filesOf } from '../middleware/common.js';
import { notify, notifyStaff } from '../services/notify.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { fromCents } from '../utils/money.js';
import { dateRange, makeRef, paginate, searchRegex } from '../utils/helpers.js';

export async function wallet(req, res) {
  const w = await Wallet.findOne({ user: req.user._id }).lean();
  res.json({ wallet: { available: fromCents((w?.available || 0) - (w?.frozen || 0)), reserved: fromCents(w?.reserved), invested: fromCents(w?.invested), referral: fromCents(w?.referral), frozen: fromCents(w?.frozen) }, depositRequired: !(await money.hasApprovedDeposit(req.user._id)) });
}

/** Signed-in members only (exchange rates aren't public). Deactivated currencies are returned flagged so historic records still display. */
export async function currencies(req, res) {
  const list = await Currency.find().sort({ order: 1 });
  res.json({ currencies: list.map((c) => ({ code: c.code, name: c.name, symbol: c.symbol, decimals: c.decimals, locale: c.locale, active: c.active, rate: c.rate, rateUpdatedAt: c.rateUpdatedAt })) });
}

// ---- Deposits ----
export async function depositOverview(req, res) {
  const [open, cur, general] = await Promise.all([
    Transaction.find({ user: req.user._id, kind: 'deposit', status: { $in: ['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification', 'under_investigation'] } }).sort({ createdAt: -1 }),
    Currency.find({ active: true }).sort({ order: 1 }).select('code name').lean(),
    getSetting('general'),
  ]);
  res.json({ instructions: general.depositInstructions, minDeposit: Number(general.minDepositUsd) || 0, currencies: cur, open: open.map((t) => txOut(t)) }); 
}
export async function createDeposit(req, res) {
  const { deposit, chat } = await money.createDeposit(req.user, req.body);
  res.status(201).json({ deposit: txOut(deposit), chat: { _id: chat._id } });
}
export async function depositEvidence(req, res) {
  const files = filesOf(req, 'evidence');
  if (!files.length) throw badRequest('Attach proof of payment');
  const evidence = await storeFiles(files, { folder: 'deposits', allowed: EVIDENCE_TYPES, isPrivate: true });
  const tx = await money.submitDepositEvidence(req.user, req.params.id, { paymentReference: req.body.paymentReference, paidAmount: req.body.paidAmount, evidence });
  res.json({ deposit: txOut(tx) });
}
export async function cancelDeposit(req, res) { res.json({ deposit: txOut(await money.cancelDeposit(req.user, req.params.id)), message: 'Deposit cancelled' }); }

// ---- Withdrawals ----
export async function withdrawalOptions(req, res) { res.json(await money.withdrawalOptions(req.user)); }
export async function withdrawalQuote(req, res) { res.json((await money.quoteWithdrawal(req.user, req.body)).quote); }
export async function createWithdrawal(req, res) { res.status(201).json({ withdrawal: txOut(await money.createWithdrawal(req.user, req.body)) }); }
export async function cancelWithdrawal(req, res) { res.json({ withdrawal: txOut(await money.cancelWithdrawal(req.user, req.params.id)), message: 'Withdrawal cancelled; funds released' }); }

// ---- Transfers ----
export async function recipient(req, res) {
  const r = await money.findRecipient(req.user, req.query.q);
  res.json({ recipient: { _id: r._id, name: r.name, username: r.usernameDisplay || r.username, sellerPushId: r.sellerPushId, avatarUrl: r.avatar?.url, country: r.country } });
}
export async function transferQuote(req, res) { await money.assertDepositedForTransfer(req.user._id); res.json((await money.quoteTransfer(req.body.amount)).quote); }
export async function createTransfer(req, res) { res.status(201).json({ transfer: txOut(await money.createTransfer(req.user, req.body)) }); }

// ---- History (spec §24) ----
const KIND_FILTER = {
  deposit: ['deposit'], withdrawal: ['withdrawal'], transfer: ['transfer_in', 'transfer_out'], referral_bonus: ['referral_bonus', 'referral_transfer'],
  payout: ['payout'], subscription: ['subscription'],
};
const RECENT_MS = 30 * 86400000;

function visibility(deleted) {
  return deleted ? { hiddenAt: { $gt: new Date(Date.now() - RECENT_MS) }, purgedFromViewAt: null } : { hiddenAt: null };
}

async function listTx(req, kinds) {
  const { page, limit, skip } = paginate(req);
  const filter = { user: req.user._id, ...visibility(req.query.deleted === '1') };
  if (kinds) filter.kind = { $in: kinds };
  if (req.query.type) filter.kind = req.query.type === 'transfer' ? { $in: ['transfer_in', 'transfer_out'] } : req.query.type;
  if (req.query.status) filter.status = req.query.status;
  const range = dateRange(req.query.from, req.query.to);
  if (range) filter.createdAt = range;
  const rx = searchRegex(req.query.q);
  if (rx) {
    const disputeTx = await Dispute.find({ user: req.user._id, reference: rx }).distinct('transaction');
    filter.$or = [{ reference: rx }, { description: rx }, { paymentReference: rx }, { 'meta.campaignName': rx }, { 'meta.counterpartyUsername': rx }, { 'meta.referredUsername': rx }, { 'meta.methodName': rx }, { _id: { $in: disputeTx } }];
  }
  const sort = { createdAt: req.query.sort === 'asc' ? 1 : -1 };
  const [rows, total] = await Promise.all([Transaction.find(filter).sort(sort).skip(skip).limit(limit), Transaction.countDocuments(filter)]);
  return { items: rows.map((t) => txOut(t)), page, pages: Math.max(1, Math.ceil(total / limit)), total };
}

async function listInvestments(req) {
  const { page, limit, skip } = paginate(req);
  const filter = { user: req.user._id, ...visibility(req.query.deleted === '1') };
  if (req.query.status) filter.status = req.query.status;
  const range = dateRange(req.query.from, req.query.to);
  if (range) filter.createdAt = range;
  const rx = searchRegex(req.query.q);
  if (rx) {
    const { Campaign } = await import('../models/campaign.js');
    const cids = await Campaign.find({ name: rx }).distinct('_id');
    filter.$or = [{ reference: rx }, { campaign: { $in: cids } }];
  }
  const [rows, total] = await Promise.all([
    Investment.find(filter).populate('campaign', 'name').sort({ createdAt: req.query.sort === 'asc' ? 1 : -1 }).skip(skip).limit(limit),
    Investment.countDocuments(filter),
  ]);
  return { items: rows.map(investmentOut), page, pages: Math.max(1, Math.ceil(total / limit)), total };
}

export async function history(req, res) {
  const { kind } = req.params;
  if (kind === 'investment') return res.json(await listInvestments(req));
  if (!KIND_FILTER[kind]) throw notFound();
  return res.json(await listTx(req, KIND_FILTER[kind]));
}

export async function allTransactions(req, res) { res.json(await listTx(req, null)); }

export async function transactionDetail(req, res) {
  const tx = await Transaction.findOne({ _id: req.params.id, user: req.user._id });
  if (!tx) throw notFound();
  res.json({ transaction: txOut(tx) });
}

export async function investmentDetail(req, res) {
  const inv = await Investment.findOne({ _id: req.params.id, user: req.user._id }).populate('campaign', 'name');
  if (!inv) throw notFound();
  res.json({ investment: investmentOut(inv), agreement: { version: inv.agreement.version, text: inv.agreement.text, acceptedAt: inv.agreement.acceptedAt } });
}

/** Removes from the member's personal view only. Financial and audit records are never deleted. */
export async function hide(req, res) {
  const ids = (req.body.ids || []).filter((x) => mongoose.isValidObjectId(x));
  const Model = req.body.recordType === 'investment' ? Investment : Transaction;
  await Model.updateMany({ _id: { $in: ids }, user: req.user._id, hiddenAt: null }, { $set: { hiddenAt: new Date() } });
  res.json({ ok: true });
}
export async function restore(req, res) {
  const ids = (req.body.ids || []).filter((x) => mongoose.isValidObjectId(x));
  const Model = req.body.recordType === 'investment' ? Investment : Transaction;
  await Model.updateMany({ _id: { $in: ids }, user: req.user._id, purgedFromViewAt: null }, { $set: { hiddenAt: null } });
  res.json({ ok: true });
}
export async function clearDeleted(req, res) {
  const Model = req.body.recordType === 'investment' ? Investment : Transaction;
  const filter = { user: req.user._id, hiddenAt: { $ne: null }, purgedFromViewAt: null };
  if (req.body.kind && KIND_FILTER[req.body.kind]) filter.kind = { $in: KIND_FILTER[req.body.kind] };
  await Model.updateMany(filter, { $set: { purgedFromViewAt: new Date() } });
  res.json({ ok: true });
}

// ---- Disputes (spec §25) ----
const REASONS = { not_received: 'Funds not received', wrong_amount: 'Wrong amount', unauthorised: 'Not authorised', duplicate: 'Duplicate transaction', other: 'Other' };
export async function listDisputes(req, res) {
  const rows = await Dispute.find({ user: req.user._id, hiddenByUser: { $ne: true } }).populate('transaction', 'reference').sort({ createdAt: -1 }).lean();
  const labels = { upheld: 'Upheld', partially_upheld: 'Partially upheld', rejected: 'Not upheld' };
  res.json({ disputes: rows.map((d) => ({ _id: d._id, reference: d.reference, status: d.status, transactionReference: d.transaction?.reference, reasonLabel: REASONS[d.reason], description: d.description, infoRequest: d.status === 'info_requested' ? d.infoRequest : undefined, decision: d.decision ? `${labels[d.decision] || d.decision}${d.memberMessage ? ` — ${d.memberMessage}` : ''}` : undefined, timeline: d.timeline.map((t) => ({ label: t.label, at: t.at })) })) });
}
export async function createDispute(req, res) {
  const tx = await Transaction.findOne({ _id: req.body.transactionId, user: req.user._id });
  if (!tx) throw notFound('Transaction not found');
  if (!REASONS[req.body.reason]) throw badRequest('Choose a reason');
  const desc = String(req.body.description || '').trim();
  if (desc.length < 10) throw badRequest('Describe the problem');
  if (await Dispute.exists({ transaction: tx._id, user: req.user._id, status: { $nin: ['resolved', 'closed', 'decided'] } })) throw conflict('You already have an open dispute for this transaction');
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'disputes', allowed: EVIDENCE_TYPES, isPrivate: true });
  const d = await Dispute.create({ reference: makeRef('DSP'), user: req.user._id, transaction: tx._id, reason: req.body.reason, description: desc.slice(0, 3000), evidence, timeline: [{ label: 'Report received', by: 'System' }] });
  await notify(req.user, { category: 'disputes', title: 'Dispute received', body: `We received your report ${d.reference}.`, link: '/dashboard/disputes' });
  await notifyStaff('New transaction dispute', `${d.reference} on ${tx.reference}`, '/admin/disputes');
  res.status(201).json({ dispute: { _id: d._id, reference: d.reference } });
}
export async function hideDispute(req, res) {
  await Dispute.updateOne({ _id: req.params.id, user: req.user._id }, { $set: { hiddenByUser: true } });
  res.json({ ok: true });
}
