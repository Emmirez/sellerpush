import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bookmark, Trash2 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import { Switch } from '../../../components/ui/Field.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import Money from '../../../components/ui/Money.jsx';
import { fundingPct } from '../../../components/campaigns/campaignMath.js';
import { formatDate } from '../../../utils/format.js';

const ALERTS = [
  'closingSoon', 'fundingChanges', 'fullyFunded', 'pausedCancelled', 'termChanges',
];

export default function WatchlistPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { data, setData, loading, error, reload } = useApi(() => api.get('/watchlist'), []);

  const remove = async (id) => {
    try { await api.del(`/watchlist/${id}`); setData((d) => ({ ...d, items: d.items.filter((i) => i.campaign._id !== id) })); } catch (e) { toast.error(e); }
  };
  const setAlert = async (item, key, value) => {
    const alerts = { ...item.alerts, [key]: value };
    try {
      await api.patch(`/watchlist/${item.campaign._id}`, { alerts });
      setData((d) => ({ ...d, items: d.items.map((i) => (i._id === item._id ? { ...i, alerts } : i)) }));
    } catch (e) { toast.error(e); }
  };

  return (
    <div>
      <PageHeader icon={Bookmark} title={t('nav.watchlist')} subtitle={t('watch.subtitle')} />
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.items?.length} emptyProps={{ icon: Bookmark, title: t('watch.empty'), action: <Link to="/dashboard/campaigns" className="btn-gold btn-sm">{t('nav.pushCampaigns')}</Link> }}>
        <div className="grid gap-4 lg:grid-cols-2">
          {data?.items?.map((item) => {
            const c = item.campaign; const pct = fundingPct(c);
            return (
              <div key={item._id} className="card card-pad">
                <div className="flex gap-4">
                  <img src={c.image} alt="" className="h-20 w-24 rounded-2xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/dashboard/campaigns/${c._id}`} className="text-xl font-bold hover:text-gold-300">{c.name}</Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-sand-500"><StatusBadge status={c.status} />{t('campaign.closes', { date: formatDate(c.closingDate, i18n.language) })}</div>
                  </div>
                  <button className="self-start rounded-xl p-2 text-sand-500 hover:bg-loss/10 hover:text-loss" onClick={() => remove(c._id)} aria-label={t('campaign.removeWatchlist')}><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="mt-4 flex justify-between text-xs"><span>{t('campaign.funded', { pct: pct.toFixed(0) })}</span><span className="text-sand-500"><Money usd={c.raised} localClassName="hidden" /> / <Money usd={c.fundingTarget} localClassName="hidden" /></span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-600"><div className="h-full bg-gradient-to-r from-gold-300 to-gold-500" style={{ width: `${pct}%` }} /></div>
                <details className="mt-4 rounded-2xl bg-ink-900/60 px-4 py-2">
                  <summary className="cursor-pointer py-1 text-sm font-bold text-sand-300">{t('watch.alerts')}</summary>
                  {ALERTS.map((k) => <Switch key={k} label={t(`watch.${k}`)} checked={item.alerts?.[k] !== false} onChange={(v) => setAlert(item, k, v)} />)}
                </details>
              </div>
            );
          })}
        </div>
      </AsyncBlock>
    </div>
  );
}
