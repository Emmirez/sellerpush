import { useTranslation } from 'react-i18next';
import { ReceiptText } from 'lucide-react';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import HistoryView from '../../../components/history/HistoryView.jsx';
import Money from '../../../components/ui/Money.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import { KIND_LABELS, TX_STATUSES, kindLabel, signedAmount, txTitle } from '../../../components/money/txMeta.js';
import { formatDateTime } from '../../../utils/format.js';

const COLUMNS = [
  { key: 'reference', label: 'history.reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> },
  { key: 'kind', label: 'history.type', render: (r) => kindLabel(r.kind, r.direction, r.meta) },
  { key: 'createdAt', label: 'history.date', render: (r, l) => formatDateTime(r.createdAt, l) },
  { key: 'description', label: 'history.description', render: (r) => <span className="text-sand-300">{txTitle(r) || '—'}</span> },
  { key: 'amount', label: 'history.amount', render: (r) => <Money usd={signedAmount(r)} signed /> },
  { key: 'status', label: 'history.status', render: (r) => <StatusBadge status={r.status} /> },
];

/** Global search across all transactions by reference, type, status and date range (spec §24). */
export default function AllTransactionsPage() {
  const { t } = useTranslation();
  return (
    <div>
      <PageHeader icon={ReceiptText} title={t('nav.transactions')} subtitle={t('history.allSubtitle')} />
      <HistoryView kind="all" columns={COLUMNS} statuses={TX_STATUSES} types={Object.entries({ ...KIND_LABELS, adjustment: 'kind.creditDebit' })} title={t('nav.transactions')} />
    </div>
  );
}
