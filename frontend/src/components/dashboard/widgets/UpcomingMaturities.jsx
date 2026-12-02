import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import Money from '../../ui/Money.jsx';
import { EmptyState } from '../../ui/States.jsx';
import { formatDate } from '../../../utils/format.js';

export default function UpcomingMaturities({ items = [] }) {
  const { t, i18n } = useTranslation();
  return (
    <WidgetCard title={t('dash.upcomingMaturities')} subtitle={t('dash.notExpected')} icon={CalendarClock}>
      {!items.length ? <EmptyState icon={CalendarClock} title={t('dash.noMaturities')} /> : (
        <ul className="divide-y divide-white/5">
          {items.map((m) => {
            const days = Math.max(0, Math.ceil((new Date(m.maturityDate) - Date.now()) / 86400000));
            return (
              <li key={m._id} className="flex items-center gap-3 py-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-gold-500/20 bg-ink-900 text-center leading-none">
                  <span className="font-display text-lg font-bold text-gold-300">{days}</span><span className="text-[9px] uppercase text-sand-500">{t('dash.daysShort')}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/dashboard/campaigns/${m.campaignId}`} className="truncate text-sm font-bold hover:text-gold-300">{m.campaignName}</Link>
                  <p className="text-xs text-sand-500">{formatDate(m.maturityDate, i18n.language)}</p>
                </div>
                <div className="text-end text-sm"><p className="text-[11px] text-sand-500">{t('dash.expectedPayout')}</p><p className="font-bold"><Money usd={m.expectedPayout} /></p></div>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
}
