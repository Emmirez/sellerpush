import i18n from '../../i18n/index.js';

export const KIND_LABELS = {
  deposit: 'kind.deposit',
  withdrawal: 'kind.withdrawal',
  investment: 'kind.investment',
  transfer_out: 'kind.transfer_out',
  transfer_in: 'kind.transfer_in',
  transfer: 'kind.transfer',
  referral_bonus: 'kind.referral_bonus',
  referral_transfer: 'kind.referral_transfer',
  payout: 'kind.payout',
  payout_principal: 'kind.payout_principal',
  payout_profit: 'kind.payout_profit',
  investment_refund: 'kind.investment_refund',
  subscription: 'kind.subscription',
  adjustment: 'kind.adjustment',
  reversal: 'kind.reversal',
  fee: 'kind.fee',
};

/** Values in KIND_LABELS are translation keys. */
export const kindLabel = (k, direction, meta) => {
  if (k === 'adjustment' && meta?.bonus) return i18n.t('kind.bonus');
  if (k === 'adjustment' && direction) return i18n.t(direction === 'debit' ? 'kind.debit' : 'kind.credit');
  return KIND_LABELS[k] ? i18n.t(KIND_LABELS[k]) : (k || '').replace(/_/g, ' ');
};

/** Line shown to the member for a transaction; admin credits/debits read "Account credit" / "Account debit". */
export const txTitle = (tx) => (tx?.kind === 'adjustment'
  ? i18n.t(tx.meta?.bonus ? 'kind.accountBonus' : tx.direction === 'debit' ? 'kind.accountDebit' : 'kind.accountCredit')
  : tx?.description || kindLabel(tx?.kind));

const OUTFLOW = new Set(['withdrawal', 'investment', 'transfer_out', 'subscription', 'fee']);

/** Signed USD amount from the member's point of view. */
export function signedAmount(tx) {
  const amt = Number(tx.amountUsd ?? tx.amount ?? 0);
  if (tx.direction === 'debit') return -Math.abs(amt);
  if (tx.direction === 'credit') return Math.abs(amt);
  return OUTFLOW.has(tx.kind) ? -Math.abs(amt) : Math.abs(amt);
}

export const TX_STATUSES = ['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification', 'pending', 'under_review', 'processing', 'on_hold', 'approved', 'completed', 'active', 'matured', 'settled', 'rejected', 'cancelled', 'reversed', 'expired', 'under_investigation'];
