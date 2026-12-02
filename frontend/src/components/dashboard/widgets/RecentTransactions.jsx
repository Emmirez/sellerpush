import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ReceiptText } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import TxIcon from '../../money/TxIcon.jsx';
import Money from '../../ui/Money.jsx';
import StatusBadge from '../../ui/StatusBadge.jsx';
import { EmptyState } from '../../ui/States.jsx';
import { formatDateTime } from '../../../utils/format.js';
import { kindLabel, signedAmount } from '../../money/txMeta.js';

export default function RecentTransactions({ items = [] }) {
  const { t, i18n } = useTranslation();
  return (
    <WidgetCard title={t('dash.recentTransactions')} icon={ReceiptText} action={<Link to="/dashboard/transactions" className="text-sm font-bold text-gold-400 hover:underline">{t('common.view')}</Link>}>
      {!items.length ? <EmptyState title={t('dash.noTransactions')} /> : (
        <ul className="divide-y divide-white/5">
          {items.map((tx) => (
            <li key={tx._id} className="flex items-center gap-3 py-3">
              <TxIcon kind={tx.kind} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{tx.description || kindLabel(tx.kind)}</p>
                <p className="text-xs text-sand-500">{formatDateTime(tx.createdAt, i18n.language)}</p>
              </div>
              <div className="text-end">
                <p className="text-sm font-bold"><Money usd={signedAmount(tx)} signed /></p>
                <StatusBadge status={tx.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}
