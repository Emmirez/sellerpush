import { useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { AsyncBlock, Spinner } from '../../ui/States.jsx';
import StatusBadge from '../../ui/StatusBadge.jsx';
import AdminActionModal from '../AdminActionModal.jsx';
import { formatDate, formatMoney } from '../../../utils/format.js';

/**
 * Settlement review (spec §11): principal, agreed return, already paid, outstanding, total due.
 * Individual or bulk approval; the API credits only verified available campaign funds, posts separate
 * principal/profit ledger entries and blocks duplicates. If funds are short, Super Admin chooses a lawful resolution.
 */
export default function CampaignSettlements({ campaignId }) {
  const { isSuper } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get(`/admin/campaigns/${campaignId}/settlements`), [campaignId]);
  const [selected, setSelected] = useState([]);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const rows = data?.settlements || [];
  const sel = rows.filter((r) => selected.includes(r._id));
  const total = sel.reduce((a, r) => a + r.totalDue, 0);
  const pending = rows.filter((r) => ['calculated', 'partially_settled'].includes(r.status));

  const calculate = async () => { setBusy(true); try { const r = await api.post(`/admin/campaigns/${campaignId}/settlements/calculate`); toast.success(r.message); reload(); } catch (e) { toast.error(e); } finally { setBusy(false); } };

  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="card flex-1 p-4 text-sm">
          <span className="text-sand-400">Available campaign funds:</span> <b>{formatMoney(data?.availableFunds)}</b> · <span className="text-sand-400">Total due (pending):</span> <b>{formatMoney(data?.totalDue)}</b>
          {data?.payoutsPaused && <span className="ms-2 chip border border-loss/40 text-loss">Payouts paused</span>}
        </div>
        {isSuper && <button className="btn-outline btn-sm" onClick={calculate} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : <Calculator className="h-4 w-4" />}Calculate from approved records</button>}
        {isSuper && sel.length > 0 && <button className="btn-gold btn-sm" onClick={() => setModal('bulk')}><CheckCircle2 className="h-4 w-4" />Approve {sel.length} ({formatMoney(total)})</button>}
        {isSuper && data?.insufficient && <button className="btn-danger btn-sm" onClick={() => setModal('resolution')}><AlertTriangle className="h-4 w-4" />Insufficient funds — choose resolution</button>}
      </div>
      {data?.insufficient && <p className="mb-4 rounded-2xl border border-loss/30 bg-loss/10 p-4 text-sm">Verified campaign funds don&apos;t cover all obligations. Payouts are paused and nothing is credited beyond verified funds. Investors are notified of the decision you record.</p>}
      {!rows.length ? <p className="card card-pad text-center text-sm text-sand-400">No settlements yet. They are calculated when the campaign reaches maturity.</p> : (
        <div className="card overflow-x-auto"><table className="table-base">
          <thead><tr><th><input type="checkbox" className="accent-gold-500" checked={pending.length > 0 && pending.every((r) => selected.includes(r._id))} onChange={(e) => setSelected(e.target.checked ? pending.map((r) => r._id) : [])} aria-label="Select all" /></th>
            <th>Investor</th><th>Reference</th><th>Principal</th><th>Agreed return</th><th>Already paid</th><th>Outstanding principal</th><th>Outstanding return</th><th>Total due</th><th>Maturity</th><th>Status</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r._id}>
              <td>{['calculated', 'partially_settled'].includes(r.status) && <input type="checkbox" className="accent-gold-500" checked={selected.includes(r._id)} onChange={() => setSelected(selected.includes(r._id) ? selected.filter((x) => x !== r._id) : [...selected, r._id])} aria-label="Select" />}</td>
              <td>@{r.username}</td><td className="font-mono text-xs">{r.investmentReference}</td><td>{formatMoney(r.principal)}</td><td>{formatMoney(r.agreedReturn)}</td><td>{formatMoney(r.alreadyPaid)}</td>
              <td>{formatMoney(r.outstandingPrincipal)}</td><td>{formatMoney(r.outstandingReturn)}</td><td className="font-bold">{formatMoney(r.totalDue)}</td><td>{formatDate(r.maturityDate)}</td><td><StatusBadge status={r.status} /></td>
              <td>{isSuper && ['calculated', 'partially_settled'].includes(r.status) && <button className="btn-ghost btn-sm" onClick={() => { setSelected([r._id]); setModal('bulk'); }}>Approve</button>}</td>
            </tr>
          ))}</tbody></table></div>
      )}
      {modal === 'bulk' && (
        <AdminActionModal open onClose={() => setModal(null)} title={`Approve ${sel.length} settlement${sel.length > 1 ? 's' : ''}`} requirePassword endpoint={`/admin/campaigns/${campaignId}/settlements/approve`} transform={(b) => ({ ...b, ids: selected })} onDone={() => { setSelected([]); reload(); }}
          description="Credits principal and approved profit to each member's available balance as separate ledger entries.">
          <div className="max-h-64 overflow-y-auto rounded-2xl border border-white/10">
            <table className="table-base text-xs"><thead><tr><th>Investor</th><th>Principal</th><th>Profit</th><th>Total</th></tr></thead>
              <tbody>{sel.map((r) => <tr key={r._id}><td>@{r.username}</td><td>{formatMoney(r.outstandingPrincipal)}</td><td>{formatMoney(r.outstandingReturn)}</td><td>{formatMoney(r.totalDue)}</td></tr>)}</tbody></table>
          </div>
          <p className="text-sm">Total payout: <b>{formatMoney(total)}</b> · Remaining obligations after: <b>{formatMoney((data?.totalDue || 0) - total)}</b> · Available funds: <b>{formatMoney(data?.availableFunds)}</b></p>
          {total > (data?.availableFunds || 0) && <p className="rounded-xl bg-loss/10 p-3 text-sm text-loss">The selected total exceeds verified available funds. The API will refuse this approval.</p>}
        </AdminActionModal>
      )}
      {modal === 'resolution' && (
        <AdminActionModal open onClose={() => setModal(null)} title="Insufficient funds resolution" danger requirePassword endpoint={`/admin/campaigns/${campaignId}/settlements/resolution`} onDone={reload}
          description="Choose a resolution consistent with the signed agreements. Unpaid returns are never marked completed."
          fields={[{ key: 'resolution', label: 'Resolution', type: 'select', options: [{ value: 'suspend', label: 'Suspend all settlements' }, { value: 'partial_pro_rata', label: 'Partial settlement — pro-rata of available funds' }, { value: 'principal_first', label: 'Partial — principal first, pro-rata' }, { value: 'other', label: 'Other resolution per agreements' }], default: 'suspend' },
            { key: 'explanation', label: 'Decision and explanation (sent to investors)', type: 'textarea', required: true }, { key: 'evidence', label: 'Supporting evidence', type: 'files' }]} />
      )}
    </AsyncBlock>
  );
}
