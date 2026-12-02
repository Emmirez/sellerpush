import { useState } from 'react';
import { CheckCircle2, FileText, Plus, SlidersHorizontal, XCircle } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { StatCard, Tabs } from '../../ui/Misc.jsx';
import { AsyncBlock } from '../../ui/States.jsx';
import StatusBadge from '../../ui/StatusBadge.jsx';
import AdminActionModal from '../AdminActionModal.jsx';
import { formatDate, formatMoney } from '../../../utils/format.js';

const EXPENSE_CATS = ['product_sourcing', 'shipping_logistics', 'storage', 'marketing', 'platform_fees', 'customs_duties', 'staff', 'other'].map((v) => ({ value: v, label: v.replace(/_/g, ' ') }));

/**
 * Per-campaign books (spec §12). Expenses: submitted → verified → approved. Revenue: recorded with evidence → approved.
 * Profit = approved revenue − approved expenses; adjustments keep the original figures. Reports are view-only (no downloads).
 */
export default function CampaignAccounting({ campaignId }) {
  const { isSuper, can } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get(`/admin/campaigns/${campaignId}/accounting`), [campaignId]);
  const [tab, setTab] = useState('expenses');
  const [modal, setModal] = useState(null);
  const s = data?.summary || {};

  const entryActions = (kind, e) => {
    const acts = [];
    if (kind === 'expenses' && e.status === 'submitted' && (isSuper || can('campaign_expenses.verify'))) acts.push(['verify', 'Verify']);
    if (isSuper && ['submitted', 'verified', 'recorded'].includes(e.status)) acts.push(['approve', 'Approve'], ['reject', 'Reject']);
    return acts;
  };

  const rows = (kind) => (
    <div className="card overflow-x-auto"><table className="table-base">
      <thead><tr><th>Date</th><th>{kind === 'expenses' ? 'Category' : 'Channel'}</th><th>Amount</th><th>Reason / description</th><th>Evidence</th><th>By</th><th>Status</th><th /></tr></thead>
      <tbody>{(data?.[kind] || []).map((e) => (
        <tr key={e._id}><td>{formatDate(e.date)}</td><td className="capitalize">{(e.category || e.channel || '').replace(/_/g, ' ')}</td><td>{formatMoney(e.amount)}</td><td className="whitespace-normal text-xs">{e.reason || e.description}</td>
          <td>{(e.evidence || []).map((f) => <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="me-1 inline-flex text-gold-300"><FileText className="h-4 w-4" /></a>)}</td>
          <td className="text-xs">{e.createdBy?.name}{e.verifiedBy && <span className="block text-sand-500">verified {e.verifiedBy.name}</span>}</td><td><StatusBadge status={e.status} /></td>
          <td className="whitespace-nowrap">{entryActions(kind, e).map(([a, l]) => <button key={a} className={`btn-sm ${a === 'reject' ? 'btn-ghost text-loss' : 'btn-ghost'}`} onClick={() => setModal({ type: 'entry', kind, e, a })}>{a === 'approve' ? <CheckCircle2 className="h-4 w-4" /> : a === 'reject' ? <XCircle className="h-4 w-4" /> : null}{l}</button>)}</td></tr>
      ))}</tbody></table></div>
  );

  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Investor contributions" value={formatMoney(s.contributions)} />
        <StatCard label="Approved revenue" tone="green" value={formatMoney(s.revenue)} />
        <StatCard label="Approved expenses" tone="red" value={formatMoney(s.expenses)} sub={`Sourcing ${formatMoney(s.sourcingCosts)} · Operating ${formatMoney(s.operatingExpenses)}`} />
        <StatCard label="Actual profit / loss" tone={s.profit >= 0 ? 'green' : 'red'} value={formatMoney(s.adjustedProfit ?? s.profit)} sub={s.adjustedProfit != null ? `Original calc ${formatMoney(s.profit)}` : 'Revenue − expenses'} />
        <StatCard label="Available campaign funds" tone="blue" value={formatMoney(s.availableFunds)} />
        <StatCard label="Outstanding principal" value={formatMoney(s.outstandingPrincipal)} />
        <StatCard label="Expected returns" value={formatMoney(s.expectedReturns)} />
        <StatCard label="Returns actually paid" tone="green" value={formatMoney(s.returnsPaid)} />
        <StatCard label="Unpaid obligations" tone="red" value={formatMoney(s.unpaidObligations)} />
        <StatCard label="Coverage" tone={s.availableFunds >= s.unpaidObligations ? 'green' : 'red'} value={s.unpaidObligations ? `${Math.round((s.availableFunds / s.unpaidObligations) * 100)}%` : '—'} sub="Available funds ÷ obligations" />
      </div>
      <div className="my-5 flex flex-wrap items-center justify-between gap-2">
        <Tabs tabs={[{ value: 'expenses', label: 'Expenses' }, { value: 'revenue', label: 'Revenue' }, { value: 'adjustments', label: 'Profit adjustments' }]} value={tab} onChange={setTab} />
        <div className="flex gap-2">
          {tab === 'expenses' && (isSuper || can('campaign_expenses.submit')) && <button className="btn-gold btn-sm" onClick={() => setModal({ type: 'expense' })}><Plus className="h-4 w-4" />Record expense</button>}
          {tab === 'revenue' && isSuper && <button className="btn-gold btn-sm" onClick={() => setModal({ type: 'revenue' })}><Plus className="h-4 w-4" />Record sale</button>}
          {tab === 'adjustments' && isSuper && <button className="btn-gold btn-sm" onClick={() => setModal({ type: 'adjust' })}><SlidersHorizontal className="h-4 w-4" />Documented adjustment</button>}
        </div>
      </div>
      {tab === 'expenses' && rows('expenses')}
      {tab === 'revenue' && rows('revenue')}
      {tab === 'adjustments' && (
        <div className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Date</th><th>Original</th><th>Adjusted</th><th>Reason</th><th>Evidence</th><th>By</th></tr></thead>
          <tbody>{(data?.adjustments || []).map((a) => <tr key={a._id}><td>{formatDate(a.createdAt)}</td><td>{formatMoney(a.originalAmount)}</td><td>{formatMoney(a.adjustedAmount)}</td><td className="whitespace-normal text-xs">{a.reason}</td><td>{(a.evidence || []).map((f) => <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="text-gold-300"><FileText className="h-4 w-4" /></a>)}</td><td>{a.by?.name}</td></tr>)}</tbody></table></div>
      )}
      {modal?.type === 'expense' && <AdminActionModal open onClose={() => setModal(null)} title="Record expense" endpoint={`/admin/campaigns/${campaignId}/expenses`} onDone={reload} requirePassword
        fields={[{ key: 'amount', label: 'Amount (USD)', type: 'number', required: true }, { key: 'category', label: 'Category', type: 'select', options: EXPENSE_CATS, default: 'product_sourcing' }, { key: 'date', label: 'Date', type: 'date', required: true }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }]} />}
      {modal?.type === 'revenue' && <AdminActionModal open onClose={() => setModal(null)} title="Record sales revenue" description="Entered manually with evidence. No marketplace integration." endpoint={`/admin/campaigns/${campaignId}/revenue`} onDone={reload} requirePassword
        fields={[{ key: 'amount', label: 'Amount (USD)', type: 'number', required: true }, { key: 'channel', label: 'Sales channel', required: true }, { key: 'date', label: 'Date', type: 'date', required: true }, { key: 'units', label: 'Units sold', type: 'number' }, { key: 'description', label: 'Description', type: 'textarea', required: true }]} />}
      {modal?.type === 'adjust' && <AdminActionModal open onClose={() => setModal(null)} title="Documented profitability adjustment" description={`Current calculated profit: ${formatMoney(s.profit)}. The original calculation is preserved.`} endpoint={`/admin/campaigns/${campaignId}/profit-adjustments`} onDone={reload} requirePassword
        fields={[{ key: 'adjustedAmount', label: 'Adjusted profit (USD)', type: 'number', required: true }]} />}
      {modal?.type === 'entry' && <AdminActionModal open onClose={() => setModal(null)} title={`${modal.a[0].toUpperCase()}${modal.a.slice(1)} ${modal.kind === 'expenses' ? 'expense' : 'revenue'}`} danger={modal.a === 'reject'} requirePassword
        endpoint={`/admin/campaigns/${campaignId}/${modal.kind}/${modal.e._id}/${modal.a}`} onDone={reload} fields={modal.a === 'reject' ? [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }] : []} />}
    </AsyncBlock>
  );
}
