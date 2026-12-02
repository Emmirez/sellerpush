import { useTranslation } from 'react-i18next';
import { cn } from '../../utils/format.js';

const TONE = {
  good: 'bg-profit/10 text-profit border-profit/30',
  bad: 'bg-loss/10 text-loss border-loss/30',
  warn: 'bg-gold-500/10 text-gold-300 border-gold-500/30',
  info: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  muted: 'bg-white/5 text-sand-400 border-white/10',
};

const MAP = {
  approved: 'good', completed: 'good', verified: 'good', active: 'good', published: 'good', resolved: 'good', settled: 'good', transferred: 'good', eligible: 'good', paid: 'good',
  rejected: 'bad', cancelled: 'bad', reversed: 'bad', expired: 'muted', closed: 'muted', on_hold: 'warn', under_investigation: 'bad', failed: 'bad', suspended: 'bad',
  pending: 'warn', initiated: 'info', awaiting_payment: 'warn', evidence_submitted: 'info', pending_verification: 'warn', under_review: 'info', processing: 'info',
  awaiting_user: 'warn', open: 'info', assigned: 'info', in_progress: 'info', waiting: 'warn', matured: 'info', partially_settled: 'warn', paused: 'warn',
  fully_subscribed: 'good', draft: 'muted', pending_approval: 'warn', not_started: 'muted', pending_review: 'warn', resubmission_required: 'warn',
  cancellation_requested: 'warn', flagged: 'bad',
};

export default function StatusBadge({ status, className = '' }) {
  const { t } = useTranslation();
  if (!status) return null;
  const label = t(`status.${status}`, { defaultValue: status.replace(/_/g, ' ') });
  return <span className={cn('chip border', TONE[MAP[status] || 'muted'], className)}>{label}</span>;
}
