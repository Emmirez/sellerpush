import { CalendarCheck2, CreditCard, FolderClock, Gift, History, ListChecks, ArrowLeftRight } from 'lucide-react';
import Money from '../ui/Money.jsx';
import StatusBadge from '../ui/StatusBadge.jsx';
import { formatDate, formatDateTime, formatPct } from '../../utils/format.js';
import { kindLabel, signedAmount } from '../money/txMeta.js';
import i18n from '../../i18n/index.js';

const ref = { key: 'reference', label: 'history.reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> };
const date = { key: 'createdAt', label: 'history.date', render: (r, lang) => formatDateTime(r.createdAt, lang) };
const status = { key: 'status', label: 'history.status', render: (r) => <StatusBadge status={r.status} /> };
const amount = { key: 'amountUsd', label: 'history.amount', render: (r) => <Money usd={signedAmount(r)} signed /> };
const original = { key: 'original', label: 'history.original', render: (r) => (r.originalCurrency && r.originalCurrency !== 'USD' ? `${Number(r.originalAmount).toLocaleString()} ${r.originalCurrency}` : '—') };

/** Columns and statuses per history page (spec §24). Column labels are translation keys. */
export const HISTORY = {
  deposit: {
    title: 'nav.fundHistory', icon: FolderClock,
    statuses: ['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification', 'approved', 'rejected', 'cancelled', 'under_investigation'],
    columns: [ref, date, amount, original, status],
  },
  withdrawal: {
    title: 'nav.withdrawalHistory', icon: ListChecks,
    statuses: ['pending', 'under_review', 'awaiting_payment', 'processing', 'completed', 'rejected', 'cancelled', 'on_hold'],
    columns: [ref, date, amount, { key: 'method', label: 'history.method', render: (r) => r.meta?.methodName || '—' }, { key: 'fee', label: 'history.fee', render: (r) => <Money usd={r.feeUsd} /> }, status],
  },
  investment: {
    title: 'nav.campaignsHistory', icon: History,
    statuses: ['active', 'cancellation_requested', 'matured', 'partially_settled', 'settled', 'cancelled'],
    columns: [
      ref,
      { key: 'campaignName', label: 'history.campaign', render: (r) => <span className="font-bold">{r.campaignName}</span> },
      { key: 'principal', label: 'history.invested', render: (r) => <Money usd={r.principal} /> },
      { key: 'investedAt', label: 'history.investedOn', render: (r, l) => formatDate(r.createdAt, l) },
      { key: 'startDate', label: 'history.start', render: (r, l) => formatDate(r.startDate, l) },
      { key: 'duration', label: 'history.duration', render: (r) => i18n.t('history.daysShort', { count: r.durationDays }) },
      { key: 'return', label: 'history.expectedReturn', render: (r, l) => formatPct(r.returnPct, l) + (r.returnType === 'daily' ? i18n.t('history.perDayShort') : '') },
      { key: 'profit', label: 'history.expectedProfit', render: (r) => <Money usd={r.expectedProfit} /> },
      { key: 'payout', label: 'history.expectedPayout', render: (r) => <Money usd={r.expectedPayout} /> },
      { key: 'maturity', label: 'history.maturity', render: (r, l) => formatDate(r.maturityDate, l) },
      status,
    ],
  },
  transfer: {
    title: 'nav.transferHistory', icon: ArrowLeftRight,
    statuses: ['completed', 'reversed', 'under_review'],
    columns: [ref, date, { key: 'dir', label: 'history.type', render: (r) => kindLabel(r.kind) }, { key: 'party', label: 'history.counterparty', render: (r) => (r.meta?.counterpartyUsername ? `@${r.meta.counterpartyUsername}` : '—') }, amount, status],
  },
  referral_bonus: {
    title: 'nav.referralHistory', icon: Gift,
    statuses: ['pending', 'eligible', 'transferred', 'expired', 'reversed', 'rejected'],
    columns: [ref, date, { key: 'referred', label: 'history.referredMember', render: (r) => (r.meta?.referredUsername ? `@${r.meta.referredUsername}` : '—') }, { key: 'type', label: 'history.reward', render: (r) => r.meta?.rewardType || '—' }, amount, { key: 'expires', label: 'history.expires', render: (r, l) => formatDate(r.meta?.expiresAt, l) }, status],
  },
  payout: {
    title: 'nav.payoutHistory', icon: CalendarCheck2,
    statuses: ['completed', 'reversed'],
    columns: [ref, date, { key: 'campaign', label: 'history.campaign', render: (r) => r.meta?.campaignName || '—' }, { key: 'principal', label: 'history.principal', render: (r) => <Money usd={r.meta?.principalUsd} /> }, { key: 'profit', label: 'history.profit', render: (r) => <Money usd={r.meta?.profitUsd} /> }, amount, status],
  },
  subscription: {
    title: 'nav.subscriptionHistory', icon: CreditCard,
    statuses: ['completed', 'reversed', 'failed'],
    columns: [ref, date, { key: 'plan', label: 'history.plan', render: (r) => r.meta?.planName || '—' }, { key: 'period', label: 'history.access', render: (r, l) => `${formatDate(r.meta?.startsAt, l)} → ${formatDate(r.meta?.endsAt, l)}` }, amount, status],
  },
};
