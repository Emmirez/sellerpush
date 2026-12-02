import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, Check, Crown, Eye, LayoutTemplate, Plus, RotateCcw, ShieldAlert } from 'lucide-react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { ErrorState, Skeleton } from '../../components/ui/States.jsx';
import WalletCards from '../../components/dashboard/widgets/WalletCards.jsx';
import PerformanceCard from '../../components/dashboard/widgets/PerformanceCard.jsx';
import InvestmentGrowthChart from '../../components/dashboard/widgets/InvestmentGrowthChart.jsx';
import FlowsChart from '../../components/dashboard/widgets/FlowsChart.jsx';
import ProfitPayoutChart from '../../components/dashboard/widgets/ProfitPayoutChart.jsx';
import DistributionChart from '../../components/dashboard/widgets/DistributionChart.jsx';
import FeaturedCampaigns from '../../components/dashboard/widgets/FeaturedCampaigns.jsx';
import RecentTransactions from '../../components/dashboard/widgets/RecentTransactions.jsx';

import UpcomingMaturities from '../../components/dashboard/widgets/UpcomingMaturities.jsx';
import ReferralSummary from '../../components/dashboard/widgets/ReferralSummary.jsx';
import SellerToolsWidget from '../../components/dashboard/widgets/SellerToolsWidget.jsx';
import WorldClock from '../../components/dashboard/widgets/WorldClock.jsx';
import CurrencyConverter from '../../components/dashboard/widgets/CurrencyConverter.jsx';
import EconomicCalendar from '../../components/dashboard/widgets/EconomicCalendar.jsx';
import WidgetGrid from '../../components/dashboard/WidgetGrid.jsx';

export const DEFAULT_WIDGET_ORDER = [
  'performance', 'campaigns', 'investmentGrowth', 'flows', 'profitPayouts', 'distribution', 'maturities', 'recentTransactions',
  'referral', 'calendar', 'converter', 'worldClock', 'sellerTools',
];
const WIDGET_LABELS = {
  performance: 'Projected vs actual', campaigns: 'Push campaigns', investmentGrowth: 'Investment growth', flows: 'Deposits & withdrawals',
  profitPayouts: 'Profit & payouts', distribution: 'Campaign distribution', maturities: 'Upcoming maturities', recentTransactions: 'Recent transactions',
  notifications: 'Notifications', referral: 'Referral summary', calendar: 'Economic calendar', converter: 'Currency converter', worldClock: 'World clock', sellerTools: 'Seller tools',
};

function greetingKey() {
  const h = new Date().getHours();
  return h < 12 ? 'dash.goodMorning' : h < 18 ? 'dash.goodAfternoon' : 'dash.goodEvening';
}

export default function HomePage() {
  const { t } = useTranslation();
  const { user, updatePreferences } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/dashboard/summary'), []);
  const [editing, setEditing] = useState(false);
  // When the balances were last loaded; shown on the wallet card with a refresh button.
  const [updatedAt, setUpdatedAt] = useState(null);
  useEffect(() => { if (data) setUpdatedAt(new Date()); }, [data]);
  // Keep the figures fresh while the dashboard stays open.
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 5 * 60000);
    return () => clearInterval(id);
  }, [reload]);

    // Only widgets that still exist (an older admin setting may list removed ones, e.g. notifications).
  const enabled = (data?.enabledWidgets || DEFAULT_WIDGET_ORDER).filter((k) => DEFAULT_WIDGET_ORDER.includes(k));
  const saved = user?.preferences?.dashboardLayout || {};
  const hidden = (saved.hidden || []).filter((k) => enabled.includes(k));
  const order = useMemo(() => {
    const base = (saved.order?.length ? saved.order : DEFAULT_WIDGET_ORDER).filter((k) => enabled.includes(k));
    const missing = enabled.filter((k) => !base.includes(k));
    return [...base, ...missing].filter((k) => !hidden.includes(k));
  }, [saved.order, enabled, hidden]);

  const persist = (layout) => updatePreferences({ dashboardLayout: layout }).catch((e) => toast.error(e));

  const widgets = {
    performance: { wide: true, render: () => <PerformanceCard projected={data?.projected} actual={data?.actual} /> },
        campaigns: { wide: true, render: () => <FeaturedCampaigns items={data?.featuredCampaigns?.slice(0, 2)} onChange={reload} /> },
    investmentGrowth: { render: () => <InvestmentGrowthChart data={data?.charts?.investmentGrowth} /> },
    flows: { render: () => <FlowsChart data={data?.charts?.flows} /> },
    profitPayouts: { render: () => <ProfitPayoutChart data={data?.charts?.payouts} /> },
    distribution: { render: () => <DistributionChart data={data?.charts?.distribution} /> },
    maturities: { render: () => <UpcomingMaturities items={data?.upcomingMaturities} /> },
    recentTransactions: { render: () => <RecentTransactions items={data?.recentTransactions} /> },
    referral: { render: () => <ReferralSummary data={data?.referral} /> },
    calendar: { wide: true, render: () => <EconomicCalendar /> },
    converter: { render: () => <CurrencyConverter /> },
    worldClock: { render: () => <WorldClock /> },
    sellerTools: { wide: true, render: () =><SellerToolsWidget access={data?.sellerAccess} onUpgraded={reload} />},
  };

  const kycTone = user?.kycStatus === 'verified';

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">{t('dash.sellerDashboard')}</p>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-4xl font-extrabold sm:text-5xl">
            {t(greetingKey())}, <span className="gold-text underline decoration-gold-500/60 decoration-4 underline-offset-8">{user?.name?.split(' ')[0]}</span>
          </motion.h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Link to="/dashboard/verification" className={`chip border ${kycTone ? 'border-profit/30 bg-profit/10 text-profit' : 'border-gold-500/30 bg-gold-500/10 text-gold-300'}`}>
              {kycTone ? <BadgeCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}{kycTone ? t('dash.verified') : t('dash.unverified')}
            </Link>
            {!user?.twoFactorEnabled && <Link to="/dashboard/security" className="chip border border-loss/30 bg-loss/10 text-loss">{t('dash.twoFactorOff')}</Link>}
            <span className="text-sand-500">{t('dash.intro')}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link to="/dashboard/campaigns" className="btn-gold"><Plus className="h-4 w-4" />{t('dash.backNewPush')}</Link>
          <Link to="/dashboard/seller-tools?upgrade=1" className="btn-outline"><Crown className="h-4 w-4" />{t('nav.upgrade')}</Link>
        </div>
      </section>

      {error ? <ErrorState error={error} onRetry={reload} /> : loading && !data ? (
        <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]"><Skeleton className="h-72 rounded-3xl" /><div className="space-y-4"><Skeleton className="h-32 rounded-3xl" /><Skeleton className="h-32 rounded-3xl" /></div></div>
      ) : (
                <WalletCards wallet={data?.wallet} updatedAt={updatedAt} onRefresh={reload} refreshing={loading} />
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {editing && hidden.length > 0 && (
          <div className="me-auto flex flex-wrap items-center gap-2 text-sm">
            <span className="text-sand-500">{t('dash.hiddenWidgets')}:</span>
            {hidden.map((k) => (
              <button key={k} className="chip border border-white/10 text-sand-300 hover:border-gold-500/40" onClick={() => persist({ order: [...order, k], hidden: hidden.filter((h) => h !== k) })}>
                <Eye className="h-3 w-3" />{WIDGET_LABELS[k]}
              </button>
            ))}
          </div>
        )}
        {editing && <button className="btn-ghost btn-sm" onClick={() => persist({ order: DEFAULT_WIDGET_ORDER, hidden: [] })}><RotateCcw className="h-4 w-4" />{t('dash.restoreDefault')}</button>}
        <button className={editing ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setEditing((e) => !e)}>
          {editing ? <><Check className="h-4 w-4" />{t('dash.doneCustomizing')}</> : <><LayoutTemplate className="h-4 w-4" />{t('dash.customize')}</>}
        </button>
      </div>

      {data && (
        <WidgetGrid
          order={order}
          widgets={widgets}
          editing={editing}
          onReorder={(next) => persist({ order: next, hidden })}
          onHide={(id) => persist({ order: order.filter((o) => o !== id), hidden: [...hidden, id] })}
        />
      )}
    </div>
  );
}
