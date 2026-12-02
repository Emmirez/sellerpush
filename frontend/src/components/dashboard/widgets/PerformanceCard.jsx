import { useTranslation } from 'react-i18next';
import { CheckCircle2, Info, TrendingUp } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import Money from '../../ui/Money.jsx';

/** Projected and actual performance are kept strictly separate (spec §11, §26). */
export default function PerformanceCard({ projected = {}, actual = {} }) {
  const { t } = useTranslation();
  return (
    <WidgetCard title={t('dash.vs', { a: t('dash.projected'), b: t('dash.actual') })} icon={TrendingUp}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-dashed border-sky-500/30 bg-sky-500/5 p-4">
          <p className="chip mb-3 border border-sky-500/30 text-sky-300">{t('dash.projected')}</p>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-sand-400">{t('dash.activeInvestments')}</dt><dd className="font-bold">{projected.activeCount ?? 0}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-sand-400">{t('dash.expectedProfit')}</dt><dd className="font-bold"><Money usd={projected.expectedProfit} /></dd></div>
            <div className="flex justify-between gap-2"><dt className="text-sand-400">{t('dash.expectedPayout')}</dt><dd className="font-bold"><Money usd={projected.expectedPayout} /></dd></div>
            <div className="flex justify-between"><dt className="text-sand-400">{t('dash.upcomingMaturities')}</dt><dd className="font-bold">{projected.upcomingCount ?? 0}</dd></div>
          </dl>
          <p className="mt-3 flex gap-1.5 text-[11px] text-sand-500"><Info className="h-3.5 w-3.5 shrink-0" />{t('dash.notExpected')}</p>
        </div>
        <div className="rounded-2xl border border-profit/25 bg-profit/5 p-4">
          <p className="chip mb-3 border border-profit/30 text-profit"><CheckCircle2 className="h-3 w-3" />{t('dash.actual')}</p>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-sand-400">{t('dash.completedInvestments')}</dt><dd className="font-bold">{actual.completedCount ?? 0}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-sand-400">{t('dash.profitPaid')}</dt><dd className="font-bold text-profit"><Money usd={actual.profitPaid} /></dd></div>
            <div className="flex justify-between gap-2"><dt className="text-sand-400">{t('dash.principalReturned')}</dt><dd className="font-bold"><Money usd={actual.principalReturned} /></dd></div>
            <div className="flex justify-between"><dt className="text-sand-400">{t('dash.completedSettlements')}</dt><dd className="font-bold">{actual.settlementsCount ?? 0}</dd></div>
          </dl>
        </div>
      </div>
    </WidgetCard>
  );
}
