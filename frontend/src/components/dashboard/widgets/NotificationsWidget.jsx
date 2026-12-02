import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import { EmptyState } from '../../ui/States.jsx';
import { timeAgo, cn } from '../../../utils/format.js';

export default function NotificationsWidget({ items = [] }) {
  const { t, i18n } = useTranslation();
  return (
    <WidgetCard title={t('nav.notifications')} icon={Bell} action={<Link to="/dashboard/notifications" className="text-sm font-bold text-gold-400 hover:underline">{t('common.view')}</Link>}>
      {!items.length ? <EmptyState icon={Bell} title={t('dash.allCaughtUp')} /> : (
        <ul className="space-y-2">
          {items.slice(0, 5).map((n) => (
            <li key={n._id}>
              <Link to={n.link || '/dashboard/notifications'} className={cn('block rounded-2xl border px-4 py-3 transition hover:border-gold-500/30', n.read ? 'border-white/5' : 'border-gold-500/20 bg-gold-500/5')}>
                <p className="text-sm font-bold">{n.title}</p>
                <p className="line-clamp-2 text-xs text-sand-400">{n.body}</p>
                <p className="mt-1 text-[11px] text-sand-600">{timeAgo(n.createdAt, i18n.language)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}
