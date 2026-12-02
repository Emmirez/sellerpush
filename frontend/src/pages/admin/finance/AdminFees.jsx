import { useState } from 'react';
import { Pencil, Percent, Plus } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import { Switch } from '../../../components/ui/Field.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';

const FEE_TYPES = [['withdrawal', 'Withdrawals (default)'], ['transfer', 'Internal transfers'], ['subscription', 'Seller tool subscriptions'], ['campaign_management', 'Investment campaign management'], ['other', 'Other approved services']];
const METHOD_TYPES = [{ value: 'local_bank', label: 'Local bank transfer' }, { value: 'international_bank', label: 'International bank transfer' }, { value: 'crypto', label: 'Cryptocurrency' }, { value: 'paypal', label: 'PayPal' }];

const feeFields = (f = {}) => [
  { key: 'calc', label: 'Calculation', type: 'select', options: [{ value: 'flat', label: 'Flat (USD)' }, { value: 'percent', label: 'Percentage' }], default: f.calc || 'percent' },
  { key: 'value', label: 'Value', type: 'number', required: true, default: f.value ?? '' },
  { key: 'min', label: 'Minimum fee (USD)', type: 'number', default: f.min ?? '' },
  { key: 'max', label: 'Maximum fee (USD)', type: 'number', default: f.max ?? '' },
  { key: 'mode', label: 'Applied as', type: 'select', options: [{ value: 'deducted', label: 'Deducted from the amount' }, { value: 'added', label: 'Added on top of the amount' }], default: f.mode || 'deducted' },
];

export default function AdminFees() {
  const toast = useToast();
  const { can, isSuper } = useAuth();
  const manage = isSuper || can('fees.manage');
  const [tab, setTab] = useState('fees');
  const fees = useApi(() => api.get('/admin/fees'), []);
  const methods = useApi(() => api.get('/admin/withdrawal-methods'), []);
  const [modal, setModal] = useState(null);

  const toggleMethod = async (m, active) => { try { await api.patch(`/admin/withdrawal-methods/${m._id}`, { active }); methods.reload(); } catch (e) { toast.error(e); } };
  const methodFields = (m = {}) => [
    { key: 'type', label: 'Type', type: 'select', options: METHOD_TYPES, default: m.type || 'local_bank' }, { key: 'name', label: 'Display name', required: true, default: m.name },
    { key: 'currencies', label: 'Payout currencies (comma separated)', required: true, default: (m.currencies || []).join(', ') },
    { key: 'networks', label: 'Crypto networks (comma separated)', default: (m.networks || []).join(', ') },
    { key: 'countries', label: 'Countries (ISO codes, blank = all)', default: (m.countries || []).join(', ') },
    { key: 'fields', label: 'Destination fields (key:Label:required, one per line)', type: 'textarea', default: (m.fields || []).map((f) => `${f.key}:${f.label}:${f.required ? 'required' : 'optional'}`).join('\n') },
    { key: 'minAmount', label: 'Minimum (USD)', type: 'number', default: m.minAmount ?? '' }, { key: 'maxAmount', label: 'Maximum (USD)', type: 'number', default: m.maxAmount ?? '' },
    { key: 'processingTime', label: 'Processing time text', default: m.processingTime || '1–3 business days' },
    { key: 'logo', label: 'Logo image (optional), e.g. /logos/paypal.svg', default: m.logo || '' },
        ...feeFields(m.fee).map((f) => ({ ...f, key: `fee_${f.key}`, label: f.key === 'value' ? 'Fee — Value (leave empty to use the default withdrawal fee)' : `Fee — ${f.label}`, required: false })),
  ];
  const methodTransform = (b) => {
    const split = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);
    return {
      type: b.type, name: b.name, currencies: split(b.currencies).map((c) => c.toUpperCase()), networks: split(b.networks), countries: split(b.countries).map((c) => c.toUpperCase()),
      fields: (b.fields || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [key, label, req] = l.split(':'); return { key: key.trim(), label: (label || key).trim(), required: req?.trim() !== 'optional' }; }),
      minAmount: b.minAmount, maxAmount: b.maxAmount, processingTime: b.processingTime, logo: b.logo,
      fee: { calc: b.fee_calc, value: b.fee_value, min: b.fee_min, max: b.fee_max, mode: b.fee_mode },
    };
  };

  return (
    <div>
      <PageHeader icon={Percent} title="Fees & payout methods" subtitle="Members always see the exact fee and total before they confirm." />
      <Tabs className="mb-4 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'fees', label: 'Fees' }, { value: 'methods', label: 'Withdrawal methods' }]} />
      {tab === 'fees' ? (
        <AsyncBlock loading={fees.loading} error={fees.error} onRetry={fees.reload}>
          <div className="grid gap-4 md:grid-cols-2">
            {FEE_TYPES.map(([key, label]) => {
              const f = fees.data?.fees?.[key] || {};
              return (
                <div key={key} className="card card-pad">
                  <div className="flex items-center justify-between"><h3 className="text-lg font-bold">{label}</h3>{manage && <button className="btn-ghost btn-sm" onClick={() => setModal({ type: 'fee', key, f, label })}><Pencil className="h-4 w-4" /></button>}</div>
                  <p className="mt-2 text-sm text-sand-300">{f.value != null ? `${f.calc === 'flat' ? `$${f.value}` : `${f.value}%`} · ${f.mode === 'added' ? 'added on top' : 'deducted from amount'}${f.min ? ` · min $${f.min}` : ''}${f.max ? ` · max $${f.max}` : ''}` : 'No fee'}</p>
                </div>
              );
            })}
          </div>
        </AsyncBlock>
      ) : (
        <AsyncBlock loading={methods.loading} error={methods.error} onRetry={methods.reload}>
          {manage && <div className="mb-3 flex justify-end"><button className="btn-gold btn-sm" onClick={() => setModal({ type: 'method' })}><Plus className="h-4 w-4" />Add method</button></div>}
          <div className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Name</th><th>Type</th><th>Currencies</th><th>Countries</th><th>Limits</th><th>Fee</th><th>Active</th><th /></tr></thead>
            <tbody>{(methods.data?.methods || []).map((m) => (
              <tr key={m._id}><td className="font-bold">{m.name}</td><td>{METHOD_TYPES.find((t) => t.value === m.type)?.label}</td><td>{m.currencies.join(', ')}{m.networks?.length ? ` (${m.networks.join(', ')})` : ''}</td>
                <td>{m.countries?.length ? m.countries.join(', ') : 'All'}</td><td>${m.minAmount ?? 0} – {m.maxAmount ? `$${m.maxAmount}` : '∞'}</td>
                <td>{m.fee?.value != null ? (m.fee.calc === 'flat' ? `$${m.fee.value}` : `${m.fee.value}%`) : 'Default'}</td>
                <td><Switch checked={m.active} onChange={(v) => toggleMethod(m, v)} disabled={!manage} label="" /></td>
                <td>{manage && <button className="btn-ghost btn-sm" onClick={() => setModal({ type: 'method', m })}><Pencil className="h-4 w-4" /></button>}</td></tr>
            ))}</tbody></table></div>
        </AsyncBlock>
      )}
      {modal?.type === 'fee' && <AdminActionModal open onClose={() => setModal(null)} title={`Fee: ${modal.label}`} method="put" endpoint={`/admin/fees/${modal.key}`} fields={feeFields(modal.f)} onDone={fees.reload} />}
      {modal?.type === 'method' && <AdminActionModal open onClose={() => setModal(null)} title={modal.m ? 'Edit withdrawal method' : 'Add withdrawal method'} method={modal.m ? 'patch' : 'post'}
        endpoint={modal.m ? `/admin/withdrawal-methods/${modal.m._id}` : '/admin/withdrawal-methods'} fields={methodFields(modal.m)} transform={methodTransform} onDone={methods.reload} />}
    </div>
  );
}
