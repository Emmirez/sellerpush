import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { PageHeader, StatCard, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import WidgetCard from '../../../components/dashboard/widgets/WidgetCard.jsx';
import { AreaTrend, Bars, Donut } from '../../../components/charts/ChartKit.jsx';

const RANGES = [{ value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: '90d', label: '90 days' }, { value: '12m', label: '12 months' }];

function Funnel({ steps = [] }) {
  const max = steps[0]?.value || 1;
  return (
    <ul className="space-y-2">
      {steps.map((s, i) => (
        <li key={s.label}>
          <div className="flex justify-between text-sm"><span>{s.label}</span><span className="font-bold">{s.value.toLocaleString()} {i > 0 && <span className="text-xs text-sand-500">({steps[i - 1].value ? ((s.value / steps[i - 1].value) * 100).toFixed(1) : 0}%)</span>}</span></div>
          <div className="mt-1 h-2 rounded-full bg-ink-600"><div className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500" style={{ width: `${(s.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Only consented visitors are tracked (cookie consent). */
export default function AdminAnalytics() {
  const [range, setRange] = useState('30d');
  const { data, loading, error, reload } = useApi(() => api.get('/admin/analytics', { range }), [range]);
  const a = data || {};
  return (
    <div>
      <PageHeader icon={BarChart3} title="Analytics" subtitle="Visitors who accepted analytics cookies, plus first-party conversion data." actions={<Tabs tabs={RANGES} value={range} onChange={setRange} />} />
      <AsyncBlock loading={loading && !data} error={error} onRetry={reload}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Visitors" value={(a.visitors ?? 0).toLocaleString()} /><StatCard label="Page views" value={(a.pageViews ?? 0).toLocaleString()} />
          <StatCard label="Registrations" tone="green" value={(a.registrations ?? 0).toLocaleString()} sub={`${(a.registrationConversion ?? 0).toFixed(2)}% of visitors`} />
          <StatCard label="Premium conversion" value={`${(a.premiumConversion ?? 0).toFixed(2)}%`} />
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <WidgetCard title="Traffic"><AreaTrend money={false} data={a.series} series={[{ key: 'visitors', name: 'Visitors' }, { key: 'pageViews', name: 'Page views', color: '#7cb8ff' }]} /></WidgetCard>
          <WidgetCard title="Member funnel"><Funnel steps={a.funnel} /></WidgetCard>
          <WidgetCard title="Traffic sources"><Donut money={false} data={a.sources} /></WidgetCard>
          <WidgetCard title="Devices"><Donut money={false} data={a.devices} /></WidgetCard>
          <WidgetCard title="Countries"><Bars money={false} data={(a.countries || []).map((c) => ({ label: c.name, value: c.value }))} series={[{ key: 'value', name: 'Visitors' }]} /></WidgetCard>
          <WidgetCard title="Popular pages">
            <table className="table-base"><thead><tr><th>Page</th><th>Views</th><th>Avg. time</th></tr></thead><tbody>{(a.pages || []).map((p) => <tr key={p.path}><td className="font-mono text-xs">{p.path}</td><td>{p.views}</td><td>{p.avgSeconds ? `${p.avgSeconds}s` : '—'}</td></tr>)}</tbody></table>
          </WidgetCard>
          <WidgetCard title="Campaign views → investments"><Bars money={false} data={a.campaignConversion} series={[{ key: 'views', name: 'Views', color: '#7cb8ff' }, { key: 'investments', name: 'Investments' }]} /></WidgetCard>
          <WidgetCard title="Conversion rates">
            <ul className="space-y-2 text-sm">{[['Email verification', a.emailVerificationRate], ['KYC completion', a.kycCompletionRate], ['Investment conversion', a.investmentConversion], ['Referral conversion', a.referralConversion]].map(([l, v]) => <li key={l} className="flex justify-between"><span className="text-sand-400">{l}</span><span className="font-bold">{(v ?? 0).toFixed(1)}%</span></li>)}</ul>
          </WidgetCard>
        </div>
      </AsyncBlock>
    </div>
  );
}
