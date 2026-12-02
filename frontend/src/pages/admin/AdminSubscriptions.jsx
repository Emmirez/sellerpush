import { useState } from 'react';
import { Crown, Pencil, Plus } from 'lucide-react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Tabs } from '../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../components/ui/States.jsx';
import { Switch } from '../../components/ui/Field.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import AdminTable from '../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../components/admin/AdminActionModal.jsx';
import { formatDate, formatMoney } from '../../utils/format.js';

/** Plans for the six seller tools. Price changes never affect existing subscriptions until expiry (spec §19). */
export default function AdminSubscriptions() {
  const toast = useToast();
  const { isSuper } = useAuth();
  const [tab, setTab] = useState('plans');
  const plans = useApi(() => api.get('/admin/subscription-plans'), []);
  const [modal, setModal] = useState(null);
  const toggle = async (p, active) => { try { await api.patch(`/admin/subscription-plans/${p._id}`, { active }); plans.reload(); } catch (e) { toast.error(e); } };
  const fields = (p = {}) => [
    { key: 'name', label: 'Name', required: true, default: p.name }, { key: 'period', label: 'Period', type: 'select', options: [{ value: 'monthly', label: 'Monthly' }, { value: 'quarterly', label: 'Quarterly' }, { value: 'yearly', label: 'Yearly' }], default: p.period || 'monthly' },
    { key: 'durationDays', label: 'Access days', type: 'number', required: true, default: p.durationDays ?? 30 }, { key: 'priceUsd', label: 'Price (USD)', type: 'number', required: true, default: p.priceUsd ?? '' },
  ];
  return (
    <div>
      <PageHeader icon={Crown} title="Seller tool plans" subtitle="To activate a plan for a member, open their profile in Members → Activate plan." actions={isSuper && tab === 'plans' && <button className="btn-gold btn-sm" onClick={() => setModal({})}><Plus className="h-4 w-4" />New plan</button>} />
      <Tabs className="mb-4 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'plans', label: 'Plans' }, { value: 'subs', label: 'Subscriptions' }]} />
      {tab === 'plans' ? (
        <AsyncBlock loading={plans.loading} error={plans.error} onRetry={plans.reload}>
          <div className="grid gap-4 md:grid-cols-3">
            {(plans.data?.plans || []).map((p) => (
              <div key={p._id} className="card card-pad">
                <div className="flex items-center justify-between"><p className="text-xs font-extrabold uppercase tracking-wider text-gold-400">{p.period}</p>{isSuper && <button className="btn-ghost btn-sm" onClick={() => setModal({ p })}><Pencil className="h-4 w-4" /></button>}</div>
                <p className="mt-1 text-xl font-bold">{p.name}</p><p className="font-display text-3xl font-bold">{formatMoney(p.priceUsd)}</p><p className="text-xs text-sand-500">{p.durationDays} days · {p.activeSubscribers ?? 0} active</p>
                <Switch label="Active" checked={p.active} onChange={(v) => toggle(p, v)} disabled={!isSuper} />
              </div>
            ))}
          </div>
        </AsyncBlock>
      ) : (
        <AdminTable endpoint="/admin/subscriptions" filters={[{ key: 'status', label: 'Status', options: [['active', 'Active'], ['expired', 'Expired'], ['cancelled', 'Cancelled']] }]} columns={[
          { key: 'u', label: 'Member', render: (r) => `@${r.username}` }, { key: 'p', label: 'Plan', render: (r) => r.planName }, { key: 'price', label: 'Agreed price', render: (r) => formatMoney(r.priceUsd) },
          { key: 'start', label: 'Start', render: (r) => formatDate(r.startsAt) }, { key: 'end', label: 'Ends', render: (r) => formatDate(r.endsAt) }, { key: 'ar', label: 'Auto-renew', render: (r) => (r.autoRenew ? 'On' : 'Off') },
          { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> }, { key: 'by', label: 'Activated by', render: (r) => r.activatedBy?.name },
        ]} />
      )}
      {modal && <AdminActionModal open onClose={() => setModal(null)} title={modal.p ? 'Edit plan' : 'New plan'} method={modal.p ? 'patch' : 'post'} endpoint={modal.p ? `/admin/subscription-plans/${modal.p._id}` : '/admin/subscription-plans'} fields={fields(modal.p)} onDone={plans.reload}
        description={modal.p ? 'Existing subscriptions keep their agreed price until expiry unless the member agrees to a new price.' : undefined} />}
    </div>
  );
}
