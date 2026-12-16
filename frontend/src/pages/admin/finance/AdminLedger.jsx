import { useState } from 'react';
import { AlertTriangle, BookOpenCheck, PlayCircle, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { formatDateTime, formatMoney } from '../../../utils/format.js';

function Reconciliation() {
  const toast = useToast();
  const { isSuper } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/reconciliation'), []);
  const [busy, setBusy] = useState(false);
  const [resolve, setResolve] = useState(null);
  const run = async () => { setBusy(true); try { const r = await api.post('/admin/reconciliation/run'); toast.success(r.message); reload(); } catch (e) { toast.error(e); } finally { setBusy(false); } };
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-sand-400">Wallets are reconciled after every completed transaction and in full daily. Last full run: {data?.lastRun ? formatDateTime(data.lastRun.finishedAt) : 'never'}.</p>
        <button className="btn-gold btn-sm" onClick={run} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <PlayCircle className="h-4 w-4" />}Run full reconciliation</button>
      </div>
      {data?.open?.length ? (
        <div className="space-y-3">
          {data.open.map((d) => (
            <div key={d._id} className="card card-pad border-loss/30">
              <div className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-loss" /><p className="font-bold">{d.walletLabel} — difference {formatMoney(d.difference)}</p><StatusBadge status={d.status} /></div>
              <p className="mt-1 text-sm text-sand-400">Wallet {formatMoney(d.walletBalance)} vs ledger {formatMoney(d.ledgerBalance)} · detected {formatDateTime(d.detectedAt)} · affected operations frozen: {(d.frozen || []).join(', ') || 'none'}</p>
              {isSuper && <button className="btn-outline btn-sm mt-3" onClick={() => setResolve(d)}>Approve correction & restore</button>}
            </div>
          ))}
        </div>
      ) : <p className="card card-pad text-center text-sm text-profit">No open discrepancies. All wallets match the ledger.</p>}
      <h3 className="mb-2 mt-6 text-lg font-bold">Recent runs</h3>
      <div className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Started</th><th>Type</th><th>Wallets checked</th><th>Discrepancies</th><th>Status</th></tr></thead>
        <tbody>{(data?.runs || []).map((r) => <tr key={r._id}><td>{formatDateTime(r.startedAt)}</td><td>{r.type}</td><td>{r.checked}</td><td>{r.discrepancies}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody></table></div>
      {resolve && <AdminActionModal open onClose={() => setResolve(null)} title="Approve correction" requirePassword endpoint={`/admin/reconciliation/discrepancies/${resolve._id}/resolve`} onDone={reload}
        description="A balanced adjustment is posted; all original ledger entries are preserved."
        fields={[{ key: 'resolution', label: 'Resolution', type: 'select', options: [{ value: 'adjust_wallet_to_ledger', label: 'Correct wallet to match ledger' }, { value: 'post_adjustment', label: 'Post a ledger adjustment' }, { value: 'no_change', label: 'No change needed (explained)' }], default: 'adjust_wallet_to_ledger' },
          { key: 'reason', label: 'Reason', type: 'textarea', required: true }, { key: 'evidence', label: 'Evidence', type: 'files' }]} />}
    </AsyncBlock>
  );
}

export default function AdminLedger() {
  const { isSuper } = useAuth();
  const [tab, setTab] = useState('entries');
  const [modal, setModal] = useState(null);
  const [rk, setRk] = useState(0);
  return (
    <div>
      <PageHeader icon={BookOpenCheck} title="Ledger & reconciliation" subtitle="Permanent double-entry ledger. Entries are never edited or deleted; corrections are new balanced entries."
        actions={isSuper && <>
          <button className="btn-outline btn-sm" onClick={() => setModal('adjust')}><SlidersHorizontal className="h-4 w-4" />Wallet adjustment</button>
          <button className="btn-outline btn-sm" onClick={() => setModal('reverse')}><RotateCcw className="h-4 w-4" />Reverse transaction</button>
        </>} />
      <Tabs className="mb-4 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'entries', label: 'Ledger entries' }, { value: 'recon', label: 'Reconciliation' }, { value: 'adjustments', label: 'Adjustments & reversals' }]} />
      {tab === 'entries' && (
        <AdminTable endpoint="/admin/ledger" refreshKey={rk} filters={[{ key: 'account', label: 'Account', options: [['member_available', 'Member available'], ['member_invested', 'Member invested'], ['member_referral', 'Member referral'], ['member_reserved', 'Member reserved'], ['platform_cash', 'Platform cash'], ['platform_fees', 'Platform fees'], ['campaign_pool', 'Campaign pool'], ['referral_expense', 'Referral expense'], ['subscription_revenue', 'Subscription revenue']] }, { key: 'from', type: 'date', label: 'From' }, { key: 'to', type: 'date', label: 'To' }]}
          columns={[
            { key: 'journal', label: 'Journal', render: (r) => <span className="font-mono text-xs">{r.journalId}</span> },
            { key: 'tx', label: 'Transaction', render: (r) => <span className="font-mono text-xs">{r.transactionReference || '—'}</span> },
            { key: 'account', label: 'Account', render: (r) => <span>{r.account}{r.ownerLabel && <span className="block text-xs text-sand-500">{r.ownerLabel}</span>}</span> },
            { key: 'debit', label: 'Debit', render: (r) => (r.debit ? formatMoney(r.debit) : '') },
            { key: 'credit', label: 'Credit', render: (r) => (r.credit ? formatMoney(r.credit) : '') },
            { key: 'memo', label: 'Memo', wrap: true, render: (r) => <span className="text-xs text-sand-400">{r.memo}</span> },
            { key: 'createdAt', label: 'Posted', render: (r) => formatDateTime(r.createdAt) },
          ]} />
      )}
      {tab === 'recon' && <Reconciliation />}
      {tab === 'adjustments' && (
        <AdminTable endpoint="/admin/adjustments" refreshKey={rk} columns={[
          { key: 'reference', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> }, { key: 'kind', label: 'Type', render: (r) => (r.kind === 'reversal' ? 'Reversal' : r.meta?.bonus ? 'Bonus' : r.direction === 'debit' ? 'Debit' : 'Credit') },
          { key: 'member', label: 'Member', render: (r) => r.user?.username ? `@${r.user.username}` : '—' }, { key: 'amount', label: 'Amount', render: (r) => formatMoney(r.amountUsd) },
          { key: 'reason', label: 'Reason', wrap: true }, { key: 'by', label: 'By', render: (r) => r.processedBy?.name }, { key: 'createdAt', label: 'Date', render: (r) => formatDateTime(r.createdAt) },
        ]} />
      )}
      <AdminActionModal open={modal === 'adjust'} onClose={() => setModal(null)} title="Formal wallet adjustment" requirePassword endpoint="/admin/adjustments" onDone={() => setRk((k) => k + 1)}
        description="Posts balanced ledger entries. The member is notified and it appears in their transaction history as Account credit, Account bonus or Account debit. Balances can never be edited directly."
        fields={[{ key: 'member', label: 'Member', type: 'member', required: true }, { key: 'wallet', label: 'Wallet', type: 'select', options: [{ value: 'available', label: 'Available' }, { value: 'referral', label: 'Referral' }], default: 'available' },
        { key: 'direction', label: 'Type', type: 'select', options: [{ value: 'credit', label: 'Credit' }, { value: 'bonus', label: 'Bonus' }, { value: 'debit', label: 'Debit' }], default: 'credit' } , { key: 'amount', label: 'Amount (USD)', type: 'number', required: true },
          { key: 'reason', label: 'Reason (internal, not shown to member)', type: 'textarea', required: true }, { key: 'evidence', label: 'Evidence', type: 'files' }]} />
      <AdminActionModal open={modal === 'reverse'} onClose={() => setModal(null)} title="Reverse a completed transaction" danger requirePassword endpoint="/admin/reversals" onDone={() => setRk((k) => k + 1)}
        description="Super Admin only. Creates mirror double-entry records; the original transaction is preserved. Affected members are notified in-app."
        fields={[{ key: 'reference', label: 'Transaction reference', required: true }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }, { key: 'evidence', label: 'Evidence', type: 'files' }]} />
    </div>
  );
}
