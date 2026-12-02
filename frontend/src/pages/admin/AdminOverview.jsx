import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownToLine, BadgeCheck, BadgeDollarSign, Banknote, Clock, Coins, Gauge, Layers, Scale, Wallet } from 'lucide-react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { PageHeader, StatCard, Tabs } from '../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../components/ui/States.jsx';
import WidgetCard from '../../components/dashboard/widgets/WidgetCard.jsx';
import { Bars } from '../../components/charts/ChartKit.jsx';
import { formatMoney } from '../../utils/format.js';

const PERIODS = [{ value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }, { value: 'year', label: 'Yearly' }];

export default function AdminOverview() {
  const [period, setPeriod] = useState('month');
  const { data, loading, error, reload } = useApi(() => api.get('/admin/overview', { period }), [period]);
  const f = data?.finance || {};
  const q = data?.queues || {};
  return (
    <div>
      <PageHeader icon={Gauge} title="Financial overview" subtitle="Platform-wide figures from the permanent ledger." actions={<Tabs tabs={PERIODS} value={period} onChange={setPeriod} />} />
      <AsyncBlock loading={loading && !data} error={error} onRetry={reload}>
        {data?.alerts?.length > 0 && (
          <div className="mb-5 space-y-2">
            {data.alerts.map((a) => (
              <Link key={a.id} to={a.link} className="flex items-center gap-3 rounded-2xl border border-loss/30 bg-loss/10 p-4 text-sm"><AlertTriangle className="h-5 w-5 text-loss" /><span className="flex-1">{a.message}</span><span className="font-bold text-loss">Review</span></Link>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={BadgeDollarSign} tone="green" label="Total deposits" value={formatMoney(f.totalDeposits)} sub={`${formatMoney(f.periodDeposits)} this period`} />
          <StatCard icon={ArrowDownToLine} tone="red" label="Total withdrawals" value={formatMoney(f.totalWithdrawals)} sub={`${formatMoney(f.periodWithdrawals)} this period`} />
          <StatCard icon={Layers} tone="blue" label="Active investments" value={formatMoney(f.activeInvestments)} />
          <StatCard icon={BadgeCheck} label="Matured investments" value={formatMoney(f.maturedInvestments)} />
          <StatCard icon={Scale} tone="red" label="Outstanding obligations" value={formatMoney(f.outstandingObligations)} sub="Principal + agreed returns still owed" />
          <StatCard icon={Clock} label="Pending payouts" value={formatMoney(f.pendingPayouts)} />
          <StatCard icon={Coins} tone="green" label="Revenue" value={formatMoney(f.revenue)} sub={`Subscriptions ${formatMoney(f.subscriptionRevenue)} · Fees ${formatMoney(f.transactionRevenue)}`} />
          <StatCard icon={Wallet} label="Available platform funds" value={formatMoney(f.availablePlatformFunds)} sub="Verified cash less member balances" />
        </div>
        <div className="mt-6 grid gap-5 lg:grid-cols-[2fr_1fr]">
          <WidgetCard title="Flows" subtitle={`By ${period}`}><Bars data={data?.series} series={[{ key: 'deposits', name: 'Deposits', color: '#3ecf8e' }, { key: 'withdrawals', name: 'Withdrawals', color: '#f0566a' }, { key: 'payouts', name: 'Payouts', color: '#7cb8ff' }]} /></WidgetCard>
          <WidgetCard title="Work queues">
            <ul className="divide-y divide-white/5">
              {[['Deposits to verify', q.deposits, '/admin/deposits', Wallet], ['Withdrawals to process', q.withdrawals, '/admin/withdrawals', Banknote], ['KYC applications', q.kyc, '/admin/kyc', BadgeCheck],
                ['Settlements to approve', q.settlements, '/admin/campaigns?status=completed', Layers], ['Cancellation requests', q.cancellations, '/admin/cancellations', Clock], ['Open disputes', q.disputes, '/admin/disputes', Scale],
                ['Waiting chats', q.chats, '/admin/support', Clock], ['High-value reviews', q.highValue, '/admin/withdrawals?highValue=1', AlertTriangle]].map(([label, n, to, Icon]) => (
                <li key={label}><Link to={to} className="flex items-center gap-3 py-2.5 text-sm hover:text-gold-300"><Icon className="h-4 w-4 text-gold-400" /><span className="flex-1">{label}</span><span className="chip border border-white/10">{n ?? 0}</span></Link></li>
              ))}
            </ul>
          </WidgetCard>
        </div>
      </AsyncBlock>
    </div>
  );
}
