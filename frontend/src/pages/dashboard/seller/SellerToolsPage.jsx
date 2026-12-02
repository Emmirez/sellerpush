import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BarChart3, Clock, Crown, DollarSign, Info, Layers, Lock, Package, Tag, Wrench } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, StatCard, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, EmptyState } from '../../../components/ui/States.jsx';
import { Select, Switch } from '../../../components/ui/Field.jsx';
import Money from '../../../components/ui/Money.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import { AreaTrend, Bars, Lines } from '../../../components/charts/ChartKit.jsx';
import UpgradeModal from '../../../components/seller/UpgradeModal.jsx';
import { SELLER_TOOLS } from '../../../data/sellerTools.js';
import { formatDate, formatDateTime } from '../../../utils/format.js';

/**
 * Seller Tools = performance of the campaigns the member backed.
 * Sales come from approved campaign sales records; stock, orders and health from admin snapshots.
 * Headline figures are free for every backer; the six detailed tools need an active plan.
 */
export default function SellerToolsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { tool: toolParam } = useParams();
  const [params, setParams] = useSearchParams();
  const access = useApi(() => api.get('/seller-tools/access'), []);
  const list = useApi(() => api.get('/performance'), []);
  const [campaignId, setCampaignId] = useState('');
  const [tab, setTab] = useState(SELLER_TOOLS.some((x) => x.key === toolParam) ? toolParam : 'sales-dashboard');
  const [upgrade, setUpgrade] = useState(null);
  useEffect(() => { if (params.get('upgrade') === '1') setUpgrade({}); }, [params]);

  const items = list.data?.items || [];
  useEffect(() => { if (!campaignId && items.length) setCampaignId(String(items[0]._id)); }, [items, campaignId]);
  const detail = useApi(() => (campaignId ? api.get(`/performance/${campaignId}`) : Promise.resolve(null)), [campaignId, access.data?.access?.active]);

  const plan = access.data?.access;
  const unlocked = !!plan?.active;
  const lang = i18n.language;
  const d = detail.data;
  const head = d?.headline;

  const setAutoRenew = async (v) => {
    try { const r = await api.patch('/seller-tools/auto-renew', { autoRenew: v }); access.setData({ access: r.access }); toast.success(v ? t('seller.autoOn') : t('seller.autoOff')); } catch (e) { toast.error(e); }
  };
  const onUpgraded = (a) => { access.setData({ access: a }); list.reload(); };

  return (
    <div>
      <PageHeader icon={Wrench} title={t('seller.title')} subtitle={t('seller.subtitle')}
        actions={!unlocked && <button className="btn-gold" onClick={() => setUpgrade({})}><Crown className="h-4 w-4" />{t('nav.upgrade')}</button>} />
      <p className="mb-5 flex gap-2 rounded-2xl border border-white/10 bg-ink-800 p-4 text-sm text-sand-300"><Info className="h-4 w-4 shrink-0 text-gold-400" />{t('perf.sourceNote')}</p>

      {unlocked && (
        <div className="card card-pad mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 font-bold text-gold-300"><Crown className="h-4 w-4" />{plan.planName}</p>
            <p className="text-sm text-sand-400">{t('seller.expires', { date: formatDate(plan.endsAt, lang) })}</p>
          </div>
          <div className="sm:w-72"><Switch label={t('seller.autoRenew')} description={t('seller.autoRenewHint')} checked={!!plan.autoRenew} onChange={setAutoRenew} /></div>
        </div>
      )}

      <AsyncBlock loading={list.loading} error={list.error} onRetry={list.reload}>
        {!items.length ? (
          <EmptyState icon={Layers} title={t('perf.noBacked')} text={t('perf.noBackedText')} action={<Link to="/dashboard/campaigns" className="btn-gold">{t('perf.browse')}</Link>} />
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="sm:w-96">
                <Select label={t('perf.pickCampaign')} value={campaignId} onChange={(e) => setCampaignId(e.target.value)} searchable
                  options={items.map((c) => ({ value: String(c._id), label: c.name }))} />
              </div>
              {d?.updatedAt && <p className="flex items-center gap-1.5 text-xs text-sand-500"><Clock className="h-3.5 w-3.5" />{t('perf.lastUpdated', { time: formatDateTime(d.updatedAt, lang) })}</p>}
            </div>

            <AsyncBlock loading={detail.loading && !d} error={detail.error} onRetry={detail.reload}>
              {head && (
                <>
                  {/* Free for every backer */}
                  <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard icon={DollarSign} label={t('perf.totalSales')} value={<Money usd={head.salesUsd} stacked localClassName="text-sm" />} />
                    <StatCard icon={Package} label={t('perf.unitsSold')} tone="green" value={head.units.toLocaleString(lang)} />
                    <StatCard icon={Tag} label={t('perf.avgPrice')} tone="blue" value={head.avgPriceUsd != null ? <Money usd={head.avgPriceUsd} /> : '—'} />
                    <StatCard icon={BarChart3} label={t('perf.salesPeriod')} tone="gold"
                      value={<span className="text-xl">{head.firstSaleAt ? `${formatDate(head.firstSaleAt, lang)} – ${formatDate(head.lastSaleAt, lang)}` : t('perf.noSalesYet')}</span>}
                      sub={d.campaign && <StatusBadge status={d.campaign.status} />} />
                  </div>

                  <Tabs className="mb-5" value={tab} onChange={(v) => { setTab(v); if (toolParam) setParams({}); }}
                    tabs={SELLER_TOOLS.map((x) => ({ value: x.key, label: <span className="inline-flex items-center gap-1.5">{!unlocked && <Lock className="h-3.5 w-3.5" />}{t(x.label)}</span> }))} />

                  {!unlocked ? <Locked onUpgrade={() => setUpgrade({})} /> : <ToolPanel tool={tab} d={d} lang={lang} />}
                </>
              )}
            </AsyncBlock>
          </>
        )}
      </AsyncBlock>
      <UpgradeModal open={!!upgrade} tool={upgrade} onClose={() => { setUpgrade(null); if (params.get('upgrade')) setParams({}); }} onUpgraded={onUpgraded} />
    </div>
  );
}

function Locked({ onUpgrade }) {
  const { t } = useTranslation();
  return (
    <div className="relative overflow-hidden rounded-3xl border border-dashed border-gold-600/40 bg-ink-800/70 p-8 text-center sm:p-12">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-gold-500/10 to-transparent" />
      <span className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-gold-500/30 bg-gold-500/10 text-gold-300"><Lock className="h-6 w-6" /></span>
      <h3 className="relative mt-4 text-2xl font-bold">{t('perf.lockedTitle')}</h3>
      <p className="relative mx-auto mt-2 max-w-lg text-sand-400">{t('perf.lockedText')}</p>
      <button className="btn-gold relative mt-6" onClick={onUpgrade}><Crown className="h-4 w-4" />{t('nav.upgrade')}</button>
    </div>
  );
}

const pct = (v) => (v == null ? '—' : `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}%`);
const num = (v, lang) => (v == null ? '—' : Number(v).toLocaleString(lang));

function Panel({ title, children, right }) {
  return (
    <section className="card card-pad">
      <div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-lg font-bold">{title}</h3>{right}</div>
      {children}
    </section>
  );
}

function NoData() {
  const { t } = useTranslation();
  return <p className="py-10 text-center text-sm text-sand-500">{t('perf.noData')}</p>;
}

function Tiles({ items }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map(([label, value, tone]) => (
        <div key={label} className="rounded-2xl border border-white/5 bg-ink-900/60 p-4">
          <p className="text-xs text-sand-500">{label}</p>
          <p className={`mt-1 font-display text-2xl font-bold ${tone || ''}`}>{value}</p>
        </div>
      ))}
    </div>
  );
}

// Date keys from the API ("2026-11-05", "2026-11") are calendar days: read them at local noon so time zones can't shift them.
const dayOf = (k) => new Date(`${k}T12:00:00`);
const monthOf = (k) => new Date(`${k}-01T12:00:00`);

function ToolPanel({ tool, d, lang }) {
  const { t } = useTranslation();
  const byDay = useMemo(() => (d.sales?.byDay || []).map((r) => ({ label: formatDate(dayOf(r.key), lang, { day: 'numeric', month: 'short' }), sales: r.salesUsd, units: r.units })), [d, lang]);
  const byMonth = useMemo(() => (d.sales?.byMonth || []).map((r) => ({ label: formatDate(monthOf(r.key), lang, { month: 'short', year: 'numeric' }), sales: r.salesUsd, units: r.units })), [d, lang]);
  const asOf = (snap) => snap && <span className="text-xs text-sand-500">{t('perf.asOf', { date: formatDate(snap.date, lang) })}</span>;

  if (tool === 'sales-dashboard') {
    const best = [...(d.sales?.byDay || [])].sort((a, b) => b.salesUsd - a.salesUsd)[0];
    return (
      <div className="space-y-5">
        <Tiles items={[
          [t('perf.totalSales'), <Money usd={d.headline.salesUsd} key="s" />],
          [t('perf.unitsSold'), num(d.headline.units, lang)],
          [t('perf.avgPrice'), d.headline.avgPriceUsd != null ? <Money usd={d.headline.avgPriceUsd} key="a" /> : '—'],
          [t('perf.daysWithSales'), num(d.sales?.byDay?.length || 0, lang)],
          [t('perf.bestDay'), best ? formatDate(dayOf(best.key), lang, { day: 'numeric', month: 'short' }) : '—'],
          [t('perf.bestDaySales'), best ? <Money usd={best.salesUsd} key="b" /> : '—'],
        ]} />
        <Panel title={t('perf.byMonth')}>{byMonth.length ? <Bars data={byMonth} series={[{ key: 'sales', name: t('perf.sales') }]} /> : <NoData />}</Panel>
      </div>
    );
  }
  if (tool === 'sales-graph') {
    return (
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={t('perf.salesByDay')}>{byDay.length ? <AreaTrend data={byDay} series={[{ key: 'sales', name: t('perf.sales') }]} /> : <NoData />}</Panel>
        <Panel title={t('perf.unitsByDay')}>{byDay.length ? <Lines data={byDay} money={false} series={[{ key: 'units', name: t('perf.units'), color: '#3ecf8e' }]} /> : <NoData />}</Panel>
      </div>
    );
  }
  if (tool === 'business-reports') {
    const table = (rows, keyLabel, fmtKey) => (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-white/5 text-start text-xs uppercase tracking-wider text-sand-500"><th className="py-2 text-start">{keyLabel}</th><th className="py-2 text-end">{t('perf.sales')}</th><th className="py-2 text-end">{t('perf.units')}</th><th className="py-2 text-end">{t('perf.avgPrice')}</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.key} className="border-b border-white/5 last:border-0">
              <td className="py-2.5 font-semibold">{fmtKey(r.key)}</td>
              <td className="py-2.5 text-end"><Money usd={r.salesUsd} /></td>
              <td className="py-2.5 text-end">{num(r.units, lang)}</td>
              <td className="py-2.5 text-end">{r.avgPriceUsd != null ? <Money usd={r.avgPriceUsd} /> : '—'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    );
    return (
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={t('perf.byChannel')}>{d.sales?.byChannel?.length ? table(d.sales.byChannel, t('perf.channel'), (k) => k) : <NoData />}</Panel>
        <Panel title={t('perf.byMonth')}>{d.sales?.byMonth?.length ? table(d.sales.byMonth, t('perf.month'), (k) => formatDate(monthOf(k), lang, { month: 'long', year: 'numeric' })) : <NoData />}</Panel>
      </div>
    );
  }
  if (tool === 'inventory') {
    const s = d.inventory?.latest;
    const hist = (d.inventory?.history || []).map((h) => ({ label: formatDate(h.date, lang, { day: 'numeric', month: 'short' }), onHand: h.onHand ?? 0, inbound: h.inbound ?? 0 }));
    return !s ? <Panel title={t('seller.inventory')}><NoData /></Panel> : (
      <div className="space-y-5">
        <Panel title={t('seller.inventory')} right={asOf(s)}>
          <Tiles items={[[t('perf.onHand'), num(s.onHand, lang)], [t('perf.inbound'), num(s.inbound, lang)], [t('perf.reserved'), num(s.reserved, lang)], [t('perf.unfulfillable'), num(s.unfulfillable, lang)], [t('perf.daysOfCover'), s.daysOfCover != null ? t('perf.daysValue', { count: s.daysOfCover }) : '—', s.daysOfCover != null && s.daysOfCover < 14 ? 'text-loss' : '']]} />
          
        </Panel>
        {hist.length > 1 && <Panel title={t('perf.stockTrend')}><Lines data={hist} money={false} series={[{ key: 'onHand', name: t('perf.onHand') }, { key: 'inbound', name: t('perf.inbound'), color: '#7cb8ff' }]} /></Panel>}
      </div>
    );
  }
  if (tool === 'orders') {
    const s = d.orders?.latest;
    const keys = ['pending', 'unshipped', 'shipped', 'delivered', 'cancelled', 'returned'];
    return !s ? <Panel title={t('seller.orders')}><NoData /></Panel> : (
      <div className="space-y-5">
        <Panel title={t('seller.orders')} right={asOf(s)}>
          <Tiles items={keys.map((k) => [t(`perf.${k}`), num(s[k], lang), ['cancelled', 'returned'].includes(k) ? 'text-loss' : k === 'delivered' ? 'text-profit' : ''])} />
        </Panel>
        <Panel title={t('perf.ordersByStatus')}><Bars data={keys.map((k) => ({ label: t(`perf.${k}`), count: s[k] ?? 0 }))} money={false} series={[{ key: 'count', name: t('seller.orders') }]} /></Panel>
      </div>
    );
  }
  // account health
  const s = d.health?.latest;
  if (!s) return <Panel title={t('seller.health')}><NoData /></Panel>;
  const tone = { good: 'border-profit/30 bg-profit/10 text-profit', fair: 'border-gold-500/30 bg-gold-500/10 text-gold-300', at_risk: 'border-loss/30 bg-loss/10 text-loss' }[s.status] || 'border-white/10 bg-ink-900 text-sand-300';
  return (
    <Panel title={t('seller.health')} right={asOf(s)}>
      {s.status && <p className={`mb-4 inline-flex rounded-full border px-4 py-1.5 text-sm font-bold ${tone}`}>{t('perf.healthStatus')}: {t(`perf.${s.status}`)}</p>}
      <Tiles items={[
        [t('perf.orderDefectRate'), pct(s.orderDefectRate), s.orderDefectRate >= 1 ? 'text-loss' : ''],
        [t('perf.lateShipmentRate'), pct(s.lateShipmentRate), s.lateShipmentRate >= 4 ? 'text-loss' : ''],
        [t('perf.cancellationRate'), pct(s.cancellationRate), s.cancellationRate >= 2.5 ? 'text-loss' : ''],
        [t('perf.validTrackingRate'), pct(s.validTrackingRate)],
        [t('perf.policyViolations'), num(s.policyViolations, lang), s.policyViolations > 0 ? 'text-loss' : ''],
      ]} />
      
    </Panel>
  );
}