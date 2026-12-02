import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import Money from '../../ui/Money.jsx';

export default function ReferralSummary({ data = {} }) {
  const { t } = useTranslation();
  const stats = [
    [t('referral.total'), data.total ?? 0],
    [t('referral.successful'), data.qualified ?? 0],
    [t('referral.pending'), data.pending ?? 0],
  ];
  return (
    <WidgetCard title={t('dash.referralSummary')} icon={Users} action={<Link to="/dashboard/referrals" className="text-sm font-bold text-gold-400 hover:underline">{t('common.view')}</Link>}>
      <div className="grid grid-cols-3 gap-2">
        {stats.map(([label, v]) => (
          <div key={label} className="rounded-2xl bg-ink-900/60 p-3 text-center"><p className="font-display text-3xl font-bold">{v}</p><p className="text-[11px] text-sand-500">{label}</p></div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between rounded-2xl border border-gold-500/20 bg-gold-500/5 p-4">
        <span className="text-sm text-sand-300">{t('referral.earned')}</span>
        <span className="font-display text-2xl font-bold text-gold-300"><Money usd={data.earned} /></span>
      </div>
    </WidgetCard>
  );
}
