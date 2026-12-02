import { useState } from 'react';
import { CheckCircle2, FileUp, Plus, Trash2 } from 'lucide-react';
import { api, toFormData } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { StatCard } from '../../ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../ui/States.jsx';
import Modal from '../../ui/Modal.jsx';
import { PasswordInput, Select } from '../../ui/Field.jsx';
import AdminActionModal from '../AdminActionModal.jsx';
import { formatDate, formatDateTime, formatMoney } from '../../../utils/format.js';

/**
 * Performance data shown to this campaign's backers in Seller Tools.
 * Sales = approved revenue entries (also used for settlement). Stock / orders / health = dated snapshots.
 * Everything can be typed in or imported from a CSV report (e.g. downloaded from Amazon Seller Central).
 */
const KIND_LABEL = { inventory: 'Stock', orders: 'Orders', health: 'Account health' };
const FIELD_LABEL = {
  onHand: 'Available units', inbound: 'Inbound units', reserved: 'Reserved units', unfulfillable: 'Unsellable units', daysOfCover: 'Days of cover',
  pending: 'Pending', unshipped: 'Unshipped', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned',
  orderDefectRate: 'Order defect rate %', lateShipmentRate: 'Late shipment rate %', cancellationRate: 'Cancellation rate %', validTrackingRate: 'Valid tracking rate %', policyViolations: 'Policy violations',
};
const CSV_HELP = {
  sales: 'Columns: Date, Units, Sales (amount in USD), optional Marketplace. Amazon Business Report names like "Units Ordered" and "Ordered Product Sales" work too. Each row becomes a recorded sale that the Super Admin approves.',
  inventory: 'Columns: Date, Available, Inbound, Reserved, Unsellable, Days of cover. Amazon inventory report names (afn-fulfillable-quantity, …) work too.',
  orders: 'Columns: Date, Pending, Unshipped, Shipped, Delivered, Cancelled, Returned.',
  health: 'Columns: Date, Order defect rate, Late shipment rate, Cancellation rate, Valid tracking rate, Policy violations, Status (good / fair / at risk).',
};

export default function CampaignPerformance({ campaignId }) {
  const { isSuper } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get(`/admin/campaigns/${campaignId}/performance`), [campaignId]);
  const [addKind, setAddKind] = useState(null);
  const [importing, setImporting] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const toast = useToast();
  const h = data?.headline || {};
  const fields = data?.fields || {};

  const remove = async (m) => {
    try { await api.del(`/admin/campaigns/${campaignId}/performance/metrics/${m._id}`); toast.success('Deleted'); reload(); } catch (e) { toast.error(e); }
  };

  const addFields = addKind ? [
    { key: 'date', label: 'Date', type: 'date', required: true, default: new Date().toISOString().slice(0, 10) },
    ...(fields[addKind] || []).map((f) => ({ key: f, label: FIELD_LABEL[f] || f, type: 'number' })),
    ...(addKind === 'health' ? [{ key: 'status', label: 'Account status', type: 'select', options: [{ value: 'good', label: 'Good' }, { value: 'fair', label: 'Fair' }, { value: 'at_risk', label: 'At risk' }] }] : []),
  ] : [];

  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <p className="mb-4 rounded-2xl border border-white/10 bg-ink-800 p-4 text-sm text-sand-300">
        Backers of this campaign see these figures in <strong>Seller Tools</strong>. Total sales, units and average price are free for every backer; the daily graphs, reports, stock, orders and health need a plan.
        Only <strong>approved</strong> sales are shown. Enter real figures from the product&apos;s sales reports only.
      </p>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Approved sales" value={formatMoney(h.salesUsd)} />
        <StatCard label="Units" value={(h.units || 0).toLocaleString()} tone="green" />
        <StatCard label="Average price" value={h.avgPriceUsd != null ? formatMoney(h.avgPriceUsd) : '—'} tone="blue" />
        <StatCard label="Last updated" value={<span className="text-lg">{data?.updatedAt ? formatDateTime(data.updatedAt) : '—'}</span>} />
      </div>

      {data?.recordedSalesAwaitingApproval > 0 && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-gold-500/30 bg-gold-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gold-100"><strong>{data.recordedSalesAwaitingApproval}</strong> recorded sales are waiting for approval. Backers only see them once approved.</p>
          {isSuper && <button className="btn-gold btn-sm" onClick={() => setApproveOpen(true)}><CheckCircle2 className="h-4 w-4" />Approve all</button>}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        <button className="btn-gold btn-sm" onClick={() => setImporting(true)}><FileUp className="h-4 w-4" />Import CSV report</button>
        {Object.keys(KIND_LABEL).map((k) => <button key={k} className="btn-outline btn-sm" onClick={() => setAddKind(k)}><Plus className="h-4 w-4" />Add {KIND_LABEL[k].toLowerCase()} snapshot</button>)}
      </div>
      <p className="mb-5 text-xs text-sand-500">Single sales are added in the Accounting tab (Revenue) as before.</p>

      <section className="card overflow-hidden">
        <div className="border-b border-white/5 px-5 py-4"><h3 className="font-bold">Stock, orders &amp; health snapshots</h3></div>
        {!data?.metrics?.length ? <p className="p-8 text-center text-sm text-sand-500">No snapshots yet</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-white/5 text-xs uppercase tracking-wider text-sand-500"><th className="px-5 py-2 text-start">Date</th><th className="px-5 py-2 text-start">Type</th><th className="px-5 py-2 text-start">Figures</th><th className="px-5 py-2 text-start">Source</th><th /></tr></thead>
              <tbody>
                {data.metrics.map((m) => (
                  <tr key={m._id} className="border-b border-white/5 last:border-0">
                    <td className="whitespace-nowrap px-5 py-2.5">{formatDate(m.date)}</td>
                    <td className="px-5 py-2.5 font-semibold">{KIND_LABEL[m.kind]}</td>
                    <td className="px-5 py-2.5 text-sand-300">{Object.entries(m.data || {}).filter(([k]) => k !== 'note').map(([k, v]) => `${FIELD_LABEL[k] || k}: ${v}`).join(' · ')}</td>
                    <td className="px-5 py-2.5 text-xs uppercase text-sand-500">{m.source}</td>
                    <td className="px-5 py-2.5 text-end"><button className="rounded-lg p-1.5 text-sand-500 hover:bg-loss/10 hover:text-loss" onClick={() => remove(m)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {addKind && (
        <AdminActionModal open onClose={() => setAddKind(null)} title={`Add ${KIND_LABEL[addKind].toLowerCase()} snapshot`} description="Figures as of the date you choose. Leave a field empty if you don't have it."
          endpoint={`/admin/campaigns/${campaignId}/performance/metrics`} fields={addFields}
          transform={({ date, ...rest }) => ({ kind: addKind, date, data: rest })} onDone={reload} />
      )}
      <AdminActionModal open={approveOpen} onClose={() => setApproveOpen(false)} title="Approve all recorded sales"
        description={`Approves ${data?.recordedSalesAwaitingApproval || 0} recorded sales on this campaign. They are added to the campaign accounts (used for settlement) and shown to backers.`}
        endpoint={`/admin/campaigns/${campaignId}/performance/approve-sales`} requirePassword onDone={reload} />
      <ImportModal open={importing} onClose={() => setImporting(false)} campaignId={campaignId} isSuper={isSuper} onDone={reload} />
    </AsyncBlock>
  );
}

function ImportModal({ open, onClose, campaignId, isSuper, onDone }) {
  const toast = useToast();
  const [kind, setKind] = useState('');
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const kinds = [...(isSuper ? [{ value: 'sales', label: 'Sales (daily sales report)' }] : []), { value: 'inventory', label: 'Stock / inventory' }, { value: 'orders', label: 'Orders' }, { value: 'health', label: 'Account health' }];

  const close = () => { if (busy) return; setKind(''); setFile(null); setPassword(''); setResult(null); onClose(); };
  const submit = async () => {
    if (!kind || !file || !password) { toast.error('Choose the report type, a CSV file and enter your password'); return; }
    setBusy(true);
    try {
      const res = await api.post(`/admin/campaigns/${campaignId}/performance/import`, toFormData({ kind, password, file }));
      setResult(res); toast.success(res.message); onDone();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={close} title="Import CSV report" subtitle="Upload a report exported from the marketplace or your spreadsheet."
      footer={<><button className="btn-ghost" onClick={close} disabled={busy}>{result ? 'Close' : 'Cancel'}</button>{!result && <button className="btn-gold" onClick={submit} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <FileUp className="h-4 w-4" />}Import</button>}</>}>
      {result ? (
        <div className="space-y-2 text-sm">
          <p className="font-bold text-profit">{result.message}</p>
          {result.skipped > 0 && <p className="text-sand-300">{result.skipped} rows were skipped:</p>}
          {result.errors?.length > 0 && <ul className="list-disc space-y-1 ps-5 text-xs text-sand-400">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      ) : (
        <div className="space-y-3">
          <Select label="What does the file contain?" value={kind} onChange={(e) => setKind(e.target.value)} placeholder="Choose" options={kinds} />
          {kind && <p className="rounded-xl bg-ink-900/60 p-3 text-xs leading-relaxed text-sand-400">{CSV_HELP[kind]} Dates: 2026-11-30 or 11/30/2026.</p>}
          <div>
            <p className="label">CSV file</p>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-gold-500/30 bg-ink-900/60 px-4 py-4 text-sm transition hover:border-gold-400">
              <FileUp className="h-5 w-5 text-gold-400" />
              <span className="truncate">{file ? file.name : 'Choose a .csv file (max 2 MB, 2,000 rows)'}</span>
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
          </div>
          <PasswordInput label="Your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      )}
    </Modal>
  );
}