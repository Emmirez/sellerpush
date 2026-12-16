import User from '../models/User.js';
import { Transaction, WithdrawalMethod, Wallet } from '../models/finance.js';
import { Chat, ChatMessage } from '../models/support.js';
import { SecurityEvent } from '../models/system.js';
import { postJournal, move, line, reverseJournals } from './ledger.js';
import { withTxn, s } from './txn.js';
import { rateFor, markCurrencyUsed } from './fx.js';
import { getSetting } from './settings.js';
import { notify, notifyStaff } from './notify.js';
import { emitToStaff } from '../sockets/io.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { computeFee, fromCents, parseAmount, toCents } from '../utils/money.js';
import { makeRef } from '../utils/helpers.js';
import { isBlockedEitherWay } from '../controllers/accountController.js';

const note = (text, by) => ({ text, by: by?.name, byId: by?._id, at: new Date() });
const highValueCents = async () => toCents((await getSetting('general')).highValueThreshold || 0);
const usdFrom = (amount, rate) => Math.round((Number(amount) / Number(rate)) * 100);

// ================= DEPOSITS (assisted, verified manually) =================
export async function createDeposit(user, { amount, currency = 'USD' }) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) throw badRequest('Enter a valid amount');
  const { rate } = await rateFor(currency).catch(() => { throw badRequest('Unsupported currency'); });
  const amountUsd = usdFrom(n, rate);
  const minUsd = Number((await getSetting('general')).minDepositUsd) || 0;
  if (minUsd && amountUsd < toCents(minUsd)) throw badRequest(`Minimum deposit is $${minUsd.toLocaleString()}`, 'MIN_DEPOSIT');
  const tx = await Transaction.create({
    user: user._id, kind: 'deposit', status: 'initiated', reference: makeRef('DEP'), direction: 'credit',
    originalAmount: n, originalCurrency: currency, amountUsd, description: 'Deposit',
  });
  const chat = await Chat.create({ user: user._id, topic: 'deposit', reference: tx.reference, deposit: tx._id, meta: { depositReference: tx.reference }, lastMessage: 'Deposit support started', lastMessageAt: new Date() });
  await ChatMessage.create({ chat: chat._id, senderRole: 'system', system: true, text: `Deposit ${tx.reference} started for ${n.toLocaleString()} ${currency}. A finance agent will share payment details here.` });
  tx.chatId = chat._id; await tx.save();
  emitToStaff('chat:new', { _id: chat._id });
  await notifyStaff('New deposit request', `${tx.reference} · ${n} ${currency} from @${user.username}`, `/admin/support?chat=${chat._id}`);
  return { deposit: tx, chat };
}

export async function submitDepositEvidence(user, id, { paymentReference, paidAmount, evidence }) {
  const tx = await Transaction.findOne({ _id: id, user: user._id, kind: 'deposit' });
  if (!tx) throw notFound('Deposit not found');
  if (!['initiated', 'awaiting_payment'].includes(tx.status)) throw badRequest('Evidence can no longer be submitted for this deposit');
  const ref = String(paymentReference || '').trim();
  if (!ref) throw badRequest('Payment reference is required');
  if (await Transaction.exists({ kind: 'deposit', paymentReference: ref, _id: { $ne: tx._id } })) throw conflict('This payment reference has already been used', 'DUPLICATE_REFERENCE');
  tx.set({ paymentReference: ref, status: 'evidence_submitted', meta: { ...tx.meta, paidAmount: paidAmount ? Number(paidAmount) : undefined } });
  tx.evidence.push(...evidence);
  tx.notes.push(note('Member submitted payment evidence', user));
  await tx.save();
  if (tx.chatId) await ChatMessage.create({ chat: tx.chatId, senderRole: 'system', system: true, text: `Payment evidence submitted (reference ${ref}). Finance will verify receipt before crediting.` });
  await notifyStaff('Deposit evidence submitted', `${tx.reference} — verify funds received`, '/admin/deposits');
  return tx;
}

export async function cancelDeposit(user, id) {
  const tx = await Transaction.findOneAndUpdate({ _id: id, user: user._id, kind: 'deposit', status: { $in: ['initiated', 'awaiting_payment'] } }, { $set: { status: 'cancelled' }, $push: { notes: note('Cancelled by member', user) } }, { new: true });
  if (!tx) throw badRequest('This deposit can no longer be cancelled');
  return tx;
}

/** Credits only after Finance confirms funds actually received. Uses the latest rate at processing time. */
export async function approveDeposit(admin, id, { receivedAmount, paymentReference, note: text, evidence = [] }) {
  const received = Number(receivedAmount);
  if (!Number.isFinite(received) || received <= 0) throw badRequest('Enter the amount actually received');
  const ref = String(paymentReference || '').trim();
  if (!ref) throw badRequest('Payment reference is required');
  return withTxn(async (session) => {
    const tx = await Transaction.findOne({ _id: id, kind: 'deposit' }).session(session || null);
    if (!tx) throw notFound();
    if (!['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification', 'under_investigation'].includes(tx.status)) throw conflict('This deposit was already processed');
    if (await Transaction.exists({ kind: 'deposit', paymentReference: ref, _id: { $ne: tx._id } }).session(session || null)) throw conflict('This payment reference has already been used', 'DUPLICATE_REFERENCE');
    const fx = await rateFor(tx.originalCurrency);
    const usd = usdFrom(received, fx.rate);
    if (usd <= 0) throw badRequest('Amount too small');
    const hv = usd >= await highValueCents();
    tx.set({
      status: 'approved', paymentReference: ref, originalAmount: received, amountUsd: usd, netUsd: usd, processedBy: admin._id, processedAt: new Date(),
      fx: { rate: fx.rate, source: fx.source, at: new Date(), by: admin._id }, requiresHighValueReview: hv,
      highValueReview: hv ? { note: text || 'Reviewed at approval', outcome: 'cleared', by: admin._id, at: new Date() } : undefined,
    });
    tx.evidence.push(...evidence);
    tx.notes.push(note(text || 'Funds verified and approved', admin));
    await postJournal({ lines: move(usd, { account: 'platform_cash' }, { account: 'member_available', owner: tx.user }), transaction: tx, memo: `Deposit ${tx.reference}`, by: admin._id }, session);
    await tx.save(s(session));
    return tx;
  }).then(async (tx) => {
    await markCurrencyUsed(tx.originalCurrency);
    await notify(tx.user, { category: 'deposits_withdrawals', title: 'Deposit approved', body: `$${fromCents(tx.amountUsd).toFixed(2)} was added to your available balance.`, link: '/dashboard/deposits' });
    return tx;
  });
}

export async function setDepositStatus(admin, id, status, { reason, note: text }) {
  const allowedFrom = { rejected: ['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification', 'under_investigation'], under_investigation: ['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification'], awaiting_payment: ['initiated'] };
  if (status === 'rejected' && !String(reason || '').trim()) throw badRequest('A rejection reason is required');
  const tx = await Transaction.findOneAndUpdate({ _id: id, kind: 'deposit', status: { $in: allowedFrom[status] } }, {
    $set: { status, rejectionReason: status === 'rejected' ? reason : undefined, processedBy: admin._id, processedAt: new Date() },
    $push: { notes: note(reason || text || status.replace('_', ' '), admin) },
  }, { new: true });
  if (!tx) throw conflict('This deposit cannot be updated from its current status');
  if (status === 'rejected') await notify(tx.user, { category: 'deposits_withdrawals', title: 'Deposit rejected', body: `Deposit ${tx.reference} was rejected: ${reason}`, link: '/dashboard/deposits' });
  return tx;
}

// ================= WITHDRAWALS (manual) =================
async function methodFor(user, methodId, currency) {
  const m = await WithdrawalMethod.findOne({ _id: methodId, active: true });
  if (!m) throw badRequest('This payout method is not available');
  if (m.countries?.length && !m.countries.includes(user.country)) throw badRequest('This payout method is not available in your country');
  if (!m.currencies.includes(currency)) throw badRequest('This currency is not supported for the selected method');
  return m;
}

export async function withdrawalOptions(user) {
  const methods = await WithdrawalMethod.find({ active: true, $or: [{ countries: { $size: 0 } }, { countries: user.country }] }).lean();
  const wallet = await Wallet.findOne({ user: user._id }).lean();
  const depositRequired = !(await hasApprovedDeposit(user._id));
  return { methods: methods.map((m) => ({ ...m, countries: undefined })), available: fromCents((wallet?.available || 0) - (wallet?.frozen || 0)), depositRequired };
}

/** True once the member has had at least one deposit approved. Needed before investing or withdrawing. */
export const hasApprovedDeposit = async (userId) => !!(await Transaction.exists({ user: userId, kind: 'deposit', status: 'approved' }));

export async function quoteWithdrawal(user, { methodId, currency, amount }) {
  if (!(await hasApprovedDeposit(user._id))) throw forbidden('Make your first deposit before withdrawing. Referral rewards alone can’t be withdrawn.', 'DEPOSIT_REQUIRED_WITHDRAW');
  const m = await methodFor(user, methodId, currency);
  const cents = parseAmount(amount);
  if (!cents) throw badRequest('Enter a valid amount');
  if (m.minAmount && cents < toCents(m.minAmount)) throw badRequest(`Minimum withdrawal is $${m.minAmount}`);
  if (m.maxAmount && cents > toCents(m.maxAmount)) throw badRequest(`Maximum withdrawal is $${m.maxAmount}`);
  const feeCfg = m.fee?.value != null ? m.fee : (await getSetting('fees')).withdrawal;
  const f = computeFee(cents, feeCfg);
  let estimateLocal = null;
  try { const { rate } = await rateFor(currency); estimateLocal = Math.round(fromCents(f.net) * rate * 100) / 100; } catch { /* crypto etc. */ }
  return { method: m, cents, f, quote: { amountUsd: fromCents(cents), fee: fromCents(f.fee), feeMode: f.mode, totalDebitUsd: fromCents(f.total), netUsd: fromCents(f.net), estimateLocal } };
}

export async function createWithdrawal(user, body) {
  if (user.kycStatus !== 'verified') throw forbidden('Identity verification is required before withdrawing', 'KYC_REQUIRED');
  const { method, cents, f, quote } = await quoteWithdrawal(user, body);
  if (body.acceptedFee != null && Math.abs(Number(body.acceptedFee) - quote.fee) > 0.001) throw conflict('The fee changed. Please review the new amount.', 'FEE_CHANGED');
  const dest = {};
  for (const fld of method.fields || []) {
    const v = String(body.destination?.[fld.key] || '').trim();
    if (fld.required && !v) throw badRequest(`${fld.label} is required`);
    if (v) dest[fld.label] = v.slice(0, 200);
  }
  if (method.networks?.length && body.network && !method.networks.includes(body.network)) throw badRequest('Unsupported network');
  if (body.idempotencyKey) {
    const dup = await Transaction.findOne({ user: user._id, idempotencyKey: body.idempotencyKey });
    if (dup) return dup;
  }
  const hv = cents >= await highValueCents();
  const tx = await withTxn(async (session) => {
    const t = new Transaction({
      user: user._id, kind: 'withdrawal', status: 'pending', reference: makeRef('WDR'), direction: 'debit',
      amountUsd: cents, feeUsd: f.fee, netUsd: f.net, feeMode: f.mode, originalCurrency: body.currency,
      destination: dest, description: `Withdrawal via ${method.name}`, meta: { methodId: method._id, methodName: method.name, network: body.network, totalDebit: f.total },
      idempotencyKey: body.idempotencyKey, requiresHighValueReview: hv,
    });
    await postJournal({ lines: move(f.total, { account: 'member_available', owner: user._id }, { account: 'member_reserved', owner: user._id }), transaction: t, memo: `Reserve for withdrawal ${t.reference}` }, session);
    await t.save(s(session));
    return t;
  });
  if (hv) await SecurityEvent.create({ user: user._id, username: user.username, type: 'unusual_withdrawal', summary: `High-value withdrawal ${tx.reference} ($${fromCents(cents)})`, response: 'alert' });
  await notifyStaff('Withdrawal requested', `${tx.reference} · $${fromCents(cents)} by @${user.username}`, '/admin/withdrawals');
  return tx;
}

async function releaseReserved(tx, session, memo, by) {
  return postJournal({ lines: move(tx.meta.totalDebit ?? tx.amountUsd, { account: 'member_reserved', owner: tx.user }, { account: 'member_available', owner: tx.user }), transaction: tx, memo, by }, session);
}

export async function cancelWithdrawal(user, id) {
  return withTxn(async (session) => {
    const tx = await Transaction.findOneAndUpdate({ _id: id, user: user._id, kind: 'withdrawal', status: { $in: ['pending', 'under_review'] } }, { $set: { status: 'cancelled' } }, { new: true, ...s(session) });
    if (!tx) throw badRequest('This withdrawal can no longer be cancelled');
    await releaseReserved(tx, session, `Withdrawal ${tx.reference} cancelled by member`);
    tx.notes.push(note('Cancelled by member; reserved funds released', user));
    await tx.save(s(session));
    return tx;
  });
}

export async function adminWithdrawalAction(admin, id, action, body) {
  const result = await withTxn(async (session) => {
    const tx = await Transaction.findOne({ _id: id, kind: 'withdrawal' }).session(session || null);
    if (!tx) throw notFound();
    const open = ['pending', 'under_review', 'awaiting_payment', 'processing', 'on_hold'];
    if (!open.includes(tx.status)) throw conflict('This withdrawal was already finalised');
    if (action === 'review') { tx.status = 'under_review'; tx.notes.push(note(body.note || 'Review started', admin)); }
    else if (action === 'hold') { if (!body.reason) throw badRequest('Reason required'); tx.status = 'on_hold'; tx.notes.push(note(`On hold: ${body.reason}`, admin)); }
    else if (action === 'high_value') { tx.highValueReview = { note: body.note, outcome: body.outcome || 'cleared', by: admin._id, at: new Date() }; tx.notes.push(note(`High-value review: ${body.outcome || 'cleared'}`, admin)); if (body.outcome === 'escalated') tx.status = 'on_hold'; }
    else if (action === 'reject') {
      if (!body.reason) throw badRequest('A rejection reason is required');
      await releaseReserved(tx, session, `Withdrawal ${tx.reference} rejected`, admin._id);
      tx.set({ status: 'rejected', rejectionReason: body.reason, processedBy: admin._id, processedAt: new Date() });
      tx.notes.push(note(`Rejected: ${body.reason}`, admin));
    } else if (action === 'complete') {
      if (tx.requiresHighValueReview && (!tx.highValueReview || tx.highValueReview.outcome !== 'cleared')) throw conflict('Record the high-value review before completing', 'HIGH_VALUE_REVIEW_REQUIRED');
      if (!body.paymentReference) throw badRequest('Payment reference is required');
      let fx = { rate: 1, source: 'base', at: new Date() };
      try { fx = await rateFor(tx.originalCurrency); } catch { /* crypto payouts recorded in USD */ }
      const total = tx.meta.totalDebit ?? tx.amountUsd;
      await postJournal({ lines: [line('member_reserved', total, 0, tx.user), line('platform_cash', 0, tx.netUsd), line('platform_fees', 0, total - tx.netUsd)], transaction: tx, memo: `Withdrawal ${tx.reference} paid`, by: admin._id }, session);
      tx.set({ status: 'completed', paymentReference: body.paymentReference, processedBy: admin._id, processedAt: new Date(), fx: { rate: fx.rate, source: fx.source, at: new Date(), by: admin._id }, originalAmount: Math.round(fromCents(tx.netUsd) * fx.rate * 100) / 100 });
      tx.evidence.push(...(body.evidence || []));
      tx.notes.push(note(body.note || 'Payment sent', admin));
    } else throw badRequest('Unknown action');
    await tx.save(s(session));
    return tx;
  });
  if (action === 'complete') { await markCurrencyUsed(result.originalCurrency); await notify(result.user, { category: 'deposits_withdrawals', title: 'Withdrawal completed', body: `Withdrawal ${result.reference} has been paid.`, link: '/dashboard/withdrawals' }); }
  if (action === 'reject') await notify(result.user, { category: 'deposits_withdrawals', title: 'Withdrawal rejected', body: `Withdrawal ${result.reference} was rejected: ${result.rejectionReason}. The funds are back in your available balance.`, link: '/dashboard/withdrawals' });
  return result;
}

// ================= TRANSFERS =================
export async function findRecipient(user, q) {
  const v = String(q || '').trim();
  if (!v) throw badRequest('Enter a username, email or SellerPush ID');
  const filter = v.includes('@') ? { email: v.toLowerCase() } : /^SP-\d+$/i.test(v) ? { sellerPushId: v.toUpperCase() } : { username: v.toLowerCase() };
  const r = await User.findOne({ ...filter, role: 'member', status: 'active', emailVerified: true });
  if (!r || String(r._id) === String(user._id) || await isBlockedEitherWay(user._id, r._id)) throw notFound('No member found with those details');
  return r;
}

/** Members can't send money to other members until they've had a deposit approved (stops referral-only balances being moved out). */
export async function assertDepositedForTransfer(userId) {
  if (!(await hasApprovedDeposit(userId))) throw forbidden('Make your first deposit before sending transfers. Referral rewards alone can’t be transferred.', 'DEPOSIT_REQUIRED_TRANSFER');
}

export async function quoteTransfer(amount) {
  const cents = parseAmount(amount);
  if (!cents) throw badRequest('Enter a valid amount');
  const f = computeFee(cents, (await getSetting('fees')).transfer);
  return { cents, f, quote: { amountUsd: fromCents(cents), fee: fromCents(f.fee), feeMode: f.mode, totalDebitUsd: fromCents(f.total), netUsd: fromCents(f.net) } };
}

export async function createTransfer(user, { recipientId, amount, note: memo, acceptedFee, idempotencyKey }) {
  const recipient = await User.findOne({ _id: recipientId, role: 'member', status: 'active' });
  if (!recipient || String(recipient._id) === String(user._id)) throw notFound('Recipient not found');
    if (await isBlockedEitherWay(user._id, recipient._id)) throw forbidden('Transfers between these accounts are not possible');
  await assertDepositedForTransfer(user._id);
  const { cents, f, quote } = await quoteTransfer(amount);
  if (acceptedFee != null && Math.abs(Number(acceptedFee) - quote.fee) > 0.001) throw conflict('The fee changed. Please review the new amount.', 'FEE_CHANGED');
  if (idempotencyKey) { const dup = await Transaction.findOne({ user: user._id, idempotencyKey }); if (dup) return dup; }
  const hv = cents >= await highValueCents();
  const out = await withTxn(async (session) => {
    const base = { amountUsd: cents, feeUsd: f.fee, netUsd: f.net, feeMode: f.mode };
    const sent = new Transaction({ user: user._id, kind: 'transfer_out', status: hv ? 'under_review' : 'completed', reference: makeRef('TRF'), direction: 'debit', counterparty: recipient._id, description: `Transfer to @${recipient.usernameDisplay || recipient.username}`, meta: { counterpartyUsername: recipient.usernameDisplay || recipient.username, note: memo?.slice(0, 140), totalDebit: f.total }, idempotencyKey, requiresHighValueReview: hv, ...base });
    const recv = new Transaction({ user: recipient._id, kind: 'transfer_in', status: hv ? 'under_review' : 'completed', reference: `${sent.reference}-IN`, direction: 'credit', counterparty: user._id, related: sent._id, description: `Transfer from @${user.usernameDisplay || user.username}`, meta: { counterpartyUsername: user.usernameDisplay || user.username, note: memo?.slice(0, 140) }, ...base, amountUsd: f.net });
    sent.related = recv._id;
    if (hv) {
      await postJournal({ lines: move(f.total, { account: 'member_available', owner: user._id }, { account: 'member_reserved', owner: user._id }), transaction: sent, memo: `High-value transfer ${sent.reference} held for review` }, session);
    } else {
      await postJournal({ lines: [line('member_available', f.total, 0, user._id), line('member_available', 0, f.net, recipient._id), line('platform_fees', 0, f.fee)], transaction: sent, memo: `Transfer ${sent.reference}` }, session);
      recv.journalIds = sent.journalIds;
    }
    await sent.save(s(session)); await recv.save(s(session));
    return { sent, recv };
  });
  if (hv) {
    await SecurityEvent.create({ user: user._id, username: user.username, type: 'suspicious_transfer', summary: `High-value transfer ${out.sent.reference} ($${fromCents(cents)}) held for review`, response: 'alert' });
    await notifyStaff('Transfer held for review', out.sent.reference, '/admin/transfers');
  } else {
    await notify(user, { category: 'transfers', title: 'Transfer sent', body: `You sent $${fromCents(f.net).toFixed(2)} to @${recipient.username}.`, link: '/dashboard/transfers' });
    await notify(recipient, { category: 'transfers', title: 'Transfer received', body: `@${user.username} sent you $${fromCents(f.net).toFixed(2)}.`, link: '/dashboard/transfers' });
  }
  return out.sent;
}

export async function adminTransferAction(admin, id, action, body) {
  return withTxn(async (session) => {
    const sent = await Transaction.findOne({ _id: id, kind: 'transfer_out' }).session(session || null);
    if (!sent) throw notFound();
    const recv = await Transaction.findById(sent.related).session(session || null);
    if (action === 'release') {
      if (sent.status !== 'under_review') throw conflict('Transfer is not under review');
      await postJournal({ lines: [line('member_reserved', sent.meta.totalDebit, 0, sent.user), line('member_available', 0, sent.netUsd, recv.user), line('platform_fees', 0, sent.feeUsd)], transaction: sent, memo: `Transfer ${sent.reference} released`, by: admin._id }, session);
      sent.set({ status: 'completed', highValueReview: { note: body.note, outcome: 'cleared', by: admin._id, at: new Date() }, processedBy: admin._id, processedAt: new Date() });
      recv.set({ status: 'completed', journalIds: sent.journalIds });
    } else if (action === 'reverse') {
      if (admin.role !== 'super_admin') throw forbidden('Only Super Admin can reverse transactions');
      if (!body.reason) throw badRequest('Reason required');
      if (sent.status === 'under_review') await postJournal({ lines: move(sent.meta.totalDebit, { account: 'member_reserved', owner: sent.user }, { account: 'member_available', owner: sent.user }), transaction: sent, memo: `Transfer ${sent.reference} cancelled after review`, by: admin._id }, session);
      else if (sent.status === 'completed') await reverseJournals(sent.journalIds, { transaction: sent, memo: `Reversal of ${sent.reference}: ${body.reason}`, by: admin._id }, session);
      else throw conflict('Nothing to reverse');
      sent.set({ status: 'reversed', rejectionReason: body.reason, processedBy: admin._id, processedAt: new Date() });
      recv.set({ status: 'reversed' });
    } else throw badRequest('Unknown action');
    sent.notes.push(note(body.reason || body.note || action, admin));
    await sent.save(s(session)); await recv.save(s(session));
    return sent;
  });
}

/** Super Admin reversal of any completed transaction. Mirror entries; original preserved (spec §17). */
export async function reverseTransaction(admin, { reference, reason, evidence = [] }) {
  if (!reason) throw badRequest('A reason is required');
  const tx = await withTxn(async (session) => {
    const orig = await Transaction.findOne({ reference }).session(session || null);
    if (!orig) throw notFound('Transaction not found');
    if (!['completed', 'approved', 'settled'].includes(orig.status) || !orig.journalIds?.length) throw conflict('Only completed transactions with ledger entries can be reversed');
    if (orig.kind === 'withdrawal') throw badRequest('Paid withdrawals are corrected with a formal adjustment');
    const rev = new Transaction({ user: orig.user, kind: 'reversal', status: 'completed', reference: makeRef('REV'), related: orig._id, amountUsd: orig.amountUsd, description: `Reversal of ${orig.reference}`, rejectionReason: reason, evidence, processedBy: admin._id, processedAt: new Date(), meta: { originalReference: orig.reference, originalKind: orig.kind } });
    await reverseJournals(orig.journalIds, { transaction: rev, memo: `Reversal of ${orig.reference}: ${reason}`, by: admin._id }, session);
    orig.status = 'reversed';
    orig.notes.push(note(`Reversed by Super Admin: ${reason} (${rev.reference})`, admin));
    await rev.save(s(session)); await orig.save(s(session));
    return { rev, orig };
  });
  const affected = new Set([String(tx.orig.user), String(tx.orig.counterparty || '')].filter(Boolean));
  for (const uid of affected) await notify(uid, { category: 'account', title: 'Transaction reversed', body: `Transaction ${tx.orig.reference} was reversed: ${reason}`, link: '/dashboard/transactions' });
  return tx.rev;
}

/** Formal wallet adjustment — balanced entries against the adjustments account. No notification is sent; it appears in the member's transaction history. */
export async function walletAdjustment(admin, { member, wallet = 'available', direction: type = 'credit', amount, reason, evidence = [] }) {
  if (!['credit', 'debit', 'bonus'].includes(type)) throw badRequest('Choose credit, bonus or debit');
  const direction = type === 'debit' ? 'debit' : 'credit';
  const bonus = type === 'bonus';
  const cents = parseAmount(amount);
  if (!cents) throw badRequest('Enter a valid amount');
  if (!reason) throw badRequest('A reason is required');
  const v = String(member || '').trim();
  const u = await User.findOne(v.includes('@') ? { email: v.toLowerCase() } : /^SP-/i.test(v) ? { sellerPushId: v.toUpperCase() } : { username: v.toLowerCase() });
  if (!u) throw notFound('Member not found');
  const account = wallet === 'referral' ? 'member_referral' : 'member_available';
  const tx = await withTxn(async (session) => {
    const t = new Transaction({ user: u._id, kind: 'adjustment', status: 'completed', reference: makeRef('ADJ'), direction, amountUsd: cents, netUsd: cents, description: bonus ? 'Account bonus' : direction === 'debit' ? 'Account debit' : 'Account credit', rejectionReason: undefined, evidence, processedBy: admin._id, processedAt: new Date(), meta: { wallet, reason, ...(bonus && { bonus: true }) } });
    const lines = direction === 'debit' ? move(cents, { account, owner: u._id }, { account: 'adjustments' }) : move(cents, { account: 'adjustments' }, { account, owner: u._id });
    await postJournal({ lines, transaction: t, memo: `${bonus ? 'Bonus' : 'Adjustment'}: ${reason}`, by: admin._id }, session);
    await t.save(s(session));
    return t;
  });
  const usd = `$${fromCents(cents).toFixed(2)}`;
  const where = wallet === 'referral' ? 'referral wallet' : 'available balance';
  const title = bonus ? 'Account bonus' : wallet === 'referral' ? (direction === 'debit' ? 'Referral debit' : 'Referral credit') : (direction === 'debit' ? 'Account debit' : 'Account credit');
  const body = direction === 'debit' ? `${usd} has been deducted from your ${where}.` : `${usd} has been added to your ${where}.`;
  await notify(u, { category: 'account', title, body, link: '/dashboard/transactions' });
  return tx;
}

export { usdFrom };
export const assertSpendable = async (userId, cents) => {
  const w = await Wallet.findOne({ user: userId }).lean();
  if (!w || w.available - (w.frozen || 0) < cents) throw new AppError(400, 'Insufficient available balance', 'INSUFFICIENT_FUNDS');
};
