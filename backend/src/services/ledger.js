import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { LedgerEntry, Wallet, ReconciliationRun, Discrepancy } from '../models/finance.js';
import { AppError } from '../utils/errors.js';
import { s } from './txn.js';
import { logger } from '../utils/logger.js';

/**
 * Chart of accounts.
 * Member liabilities (balance = credits − debits): member_available, member_reserved, member_invested, member_referral.
 * Platform/campaign accounts: platform_cash (asset), platform_fees, subscription_revenue, referral_expense, adjustments,
 * campaign_pool (campaign cash), campaign_expenses, campaign_revenue, campaign_returns (profit paid to investors).
 */
export const MEMBER_FIELDS = { member_available: 'available', member_reserved: 'reserved', member_invested: 'invested', member_referral: 'referral' };

export const line = (account, debit, credit, owner, ownerType) => ({ account, debit: debit || 0, credit: credit || 0, owner, ownerType: ownerType || (MEMBER_FIELDS[account] ? 'user' : owner ? 'campaign' : null) });
/** Convenience: move `amount` from account A (debit) to account B (credit). */
export const move = (amount, from, to) => [line(from.account, amount, 0, from.owner, from.ownerType), line(to.account, 0, amount, to.owner, to.ownerType)];

export const ensureWallet = (userId, session) => Wallet.findOneAndUpdate({ user: userId }, { $setOnInsert: { user: userId } }, { upsert: true, new: true, ...s(session) });

/**
 * Posts one balanced journal and applies member wallet changes atomically.
 * Rejects unbalanced or empty journals and any change that would make a balance negative
 * (spendable available = available − frozen).
 */
export async function postJournal({ lines, transaction, memo, by }, session) {
  const clean = lines.filter((l) => l.debit || l.credit);
  if (!clean.length) throw new AppError(500, 'Empty ledger posting', 'LEDGER_EMPTY');
  if (clean.some((l) => !Number.isInteger(l.debit) || !Number.isInteger(l.credit) || l.debit < 0 || l.credit < 0)) throw new AppError(500, 'Ledger amounts must be non-negative integer cents', 'LEDGER_INVALID');
  const dr = clean.reduce((a, l) => a + l.debit, 0);
  const cr = clean.reduce((a, l) => a + l.credit, 0);
  if (dr !== cr) throw new AppError(500, `Unbalanced ledger posting (${dr} ≠ ${cr})`, 'LEDGER_UNBALANCED');

  // Aggregate wallet deltas per member
  const deltas = new Map();
  for (const l of clean) {
    const field = MEMBER_FIELDS[l.account];
    if (!field) continue;
    if (!l.owner) throw new AppError(500, 'Member ledger line without owner', 'LEDGER_INVALID');
    const key = String(l.owner);
    const d = deltas.get(key) || {};
    d[field] = (d[field] || 0) + l.credit - l.debit;
    deltas.set(key, d);
  }

  for (const [userId, d] of deltas) {
    await ensureWallet(userId, session);
    const filter = { user: new mongoose.Types.ObjectId(userId) };
    const conds = [];
    for (const [field, delta] of Object.entries(d)) {
      if (delta < 0) conds.push(field === 'available' ? { $gte: [{ $subtract: ['$available', '$frozen'] }, -delta] } : { $gte: [`$${field}`, -delta] });
    }
    if (conds.length) filter.$expr = conds.length === 1 ? conds[0] : { $and: conds };
    const res = await Wallet.updateOne(filter, { $inc: d }, s(session));
    if (res.matchedCount !== 1) throw new AppError(400, 'Insufficient funds for this transaction', 'INSUFFICIENT_FUNDS');
  }

  const journalId = `J${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`.toUpperCase();
  await LedgerEntry.insertMany(clean.map((l) => ({
    ...l, journalId, transaction: transaction?._id, transactionReference: transaction?.reference, memo, createdBy: by,
  })), s(session));
  // Per-transaction reconciliation of the affected wallets runs right after commit (see txn.js)
  const affected = [...deltas.keys()];
  if (session) { session.spAffected = new Set([...(session.spAffected || []), ...affected]); } else if (affected.length) setImmediate(() => reconcile({ userIds: affected, type: 'transaction' }).catch(() => {}));
  if (transaction) {
    transaction.journalIds = [...(transaction.journalIds || []), journalId];
  }
  return journalId;
}

/** Mirror entries of earlier journals (used for reversals). Originals are untouched. */
export async function reverseJournals(journalIds, { transaction, memo, by }, session) {
  const entries = await LedgerEntry.find({ journalId: { $in: journalIds } }).session(session || null).lean();
  if (!entries.length) throw new AppError(400, 'Nothing to reverse', 'NOTHING_TO_REVERSE');
  const lines = entries.map((e) => ({ account: e.account, owner: e.owner, ownerType: e.ownerType, debit: e.credit, credit: e.debit }));
  return postJournal({ lines, transaction, memo, by }, session);
}

/** Ledger balance (credit − debit) per account/owner. */
export async function accountBalance(account, owner) {
  const match = { account };
  if (owner) match.owner = new mongoose.Types.ObjectId(String(owner));
  const [r] = await LedgerEntry.aggregate([{ $match: match }, { $group: { _id: null, cr: { $sum: '$credit' }, dr: { $sum: '$debit' } } }]);
  return r ? r.cr - r.dr : 0;
}

/** Compares wallets to the ledger. Freezes affected wallets and records discrepancies. */
export async function reconcile({ userIds, type = 'full' } = {}) {
  const run = await ReconciliationRun.create({ type, startedAt: new Date(), status: 'processing' });
  const match = { account: { $in: Object.keys(MEMBER_FIELDS) } };
  if (userIds?.length) match.owner = { $in: userIds.map((id) => new mongoose.Types.ObjectId(String(id))) };
  const sums = await LedgerEntry.aggregate([{ $match: match }, { $group: { _id: { owner: '$owner', account: '$account' }, bal: { $sum: { $subtract: ['$credit', '$debit'] } } } }]);
  const ledger = new Map();
  sums.forEach((r) => { const k = String(r._id.owner); ledger.set(k, { ...(ledger.get(k) || {}), [MEMBER_FIELDS[r._id.account]]: r.bal }); });
  const wallets = await Wallet.find(userIds?.length ? { user: { $in: userIds } } : {}).lean();
  let found = 0;
  for (const w of wallets) {
    const l = ledger.get(String(w.user)) || {};
    for (const field of Object.values(MEMBER_FIELDS)) {
      const lb = l[field] || 0; const wb = w[field] || 0;
      if (lb !== wb) {
        found += 1;
        const exists = await Discrepancy.findOne({ user: w.user, field, status: 'open' });
        if (!exists) {
          await Discrepancy.create({ user: w.user, field, walletLabel: `${field} wallet`, walletBalance: wb, ledgerBalance: lb, frozen: ['withdrawals', 'transfers', 'investments'] });
          await Wallet.updateOne({ _id: w._id }, { $addToSet: { frozenOps: { $each: ['withdrawals', 'transfers', 'investments'] } } });
          logger.error('Reconciliation discrepancy', { user: String(w.user), field, wallet: wb, ledger: lb });
        }
      }
    }
  }
  run.set({ finishedAt: new Date(), checked: wallets.length, discrepancies: found, status: found ? 'discrepancies' : 'completed' });
  await run.save();
  if (found) {
    const { alertSuperAdmins } = await import('./notify.js');
    await alertSuperAdmins('Ledger reconciliation discrepancy', `${found} wallet balance(s) don't match the ledger. Affected operations are frozen.`, '/admin/ledger');
  }
  return run;
}
