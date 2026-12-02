import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, CheckCircle2, FileText, ListChecks, PauseCircle, PlayCircle, Wallet, XCircle } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { PageHeader, KV, CopyButton, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import Drawer from '../../../components/ui/Drawer.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { formatDateTime, formatMoney } from '../../../utils/format.js';

const CFG = {
  deposit: { title: 'Deposits', icon: Wallet, statuses: ['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification', 'approved', 'rejected', 'cancelled', 'under_investigation'], open: 'evidence_submitted' },
  withdrawal: { title: 'Withdrawals', icon: ListChecks, statuses: ['pending', 'under_review', 'awaiting_payment', 'processing', 'completed', 'rejected', 'cancelled', 'on_hold'], open: 'pending' },
  transfer: { title: 'Transfers', icon: ArrowLeftRight, statuses: ['completed', 'under_review', 'reversed'], open: '' },
};

function Detail({ kind, id, onClose, onChanged }) {
  const { data, loading, error, reload } = useApi(() => (id ? api.get(`/admin/transactions/${id}`) : Promise.resolve(null)), [id]);
  const [action, setAction] = useState(null);
  const tx = data?.transaction;
  const refresh = () => { reload(); onChanged(); };

  const actions = [];
  if (tx && kind === 'deposit') {
    if (['initiated', 'awaiting_payment', 'evidence_submitted', 'pending_verification', 'under_investigation'].includes(tx.status)) {
      actions.push({ key: 'approve', label: 'Verify & approve', icon: CheckCircle2, cls: 'btn-gold' }, { key: 'reject', label: 'Reject', icon: XCircle, cls: 'btn-danger' });
      if (tx.status !== 'under_investigation') actions.push({ key: 'investigate', label: 'Mark under investigation', icon: AlertTriangle, cls: 'btn-outline' });
      if (tx.status === 'initiated') actions.push({ key: 'awaiting', label: 'Mark awaiting payment', icon: PlayCircle, cls: 'btn-outline' });
    }
  }
  if (tx && kind === 'withdrawal') {
    if (['pending', 'under_review', 'on_hold'].includes(tx.status)) actions.push({ key: 'review', label: 'Start review', icon: PlayCircle, cls: 'btn-outline' });
    if (['pending', 'under_review', 'awaiting_payment', 'processing', 'on_hold'].includes(tx.status)) {
      actions.push({ key: 'complete', label: 'Record payment & complete', icon: CheckCircle2, cls: 'btn-gold' }, { key: 'hold', label: 'Put on hold', icon: PauseCircle, cls: 'btn-outline' }, { key: 'reject', label: 'Reject & release funds', icon: XCircle, cls: 'btn-danger' });
    }
    if (tx.requiresHighValueReview && !tx.highValueReview) actions.unshift({ key: 'high_value', label: 'Record high-value review', icon: AlertTriangle, cls: 'btn-outline' });
  }
  if (tx && kind === 'transfer' && tx.status === 'under_review') actions.push({ key: 'release', label: 'Release transfer', icon: CheckCircle2, cls: 'btn-gold' }, { key: 'reverse', label: 'Reverse (Super Admin)', icon: XCircle, cls: 'btn-danger' });

  const MODALS = {
    approve: { title: 'Verify and approve deposit', description: 'Only approve when the funds have actually been received. The latest exchange rate is applied now and recorded.', fields: [
      { key: 'receivedAmount', label: `Amount actually received (${tx?.originalCurrency})`, type: 'number', required: true, default: tx?.meta?.paidAmount || tx?.originalAmount },
      { key: 'paymentReference', label: 'Payment reference', default: tx?.paymentReference, required: true }, { key: 'note', label: 'Processing note', type: 'textarea' }, { key: 'evidence', label: 'Supporting evidence', type: 'files' }] },
    reject: { title: 'Reject', danger: true, fields: [{ key: 'reason', label: 'Reason (shown to member)', type: 'textarea', required: true }] },
    investigate: { title: 'Mark under investigation', fields: [{ key: 'note', label: 'Internal note', type: 'textarea', required: true }] },
    awaiting: { title: 'Mark awaiting payment', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    review: { title: 'Start review', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    hold: { title: 'Put on hold', fields: [{ key: 'reason', label: 'Reason (shown to member)', type: 'textarea', required: true }] },
    complete: { title: 'Record payment and complete', description: 'The latest exchange rate is applied for the payout currency and recorded with your name.', fields: [
      { key: 'paymentReference', label: 'Payment reference / tx hash', required: true }, { key: 'note', label: 'Processing note', type: 'textarea' }, { key: 'evidence', label: 'Payment evidence', type: 'files', required: true }] },
    high_value: { title: 'High-value review', fields: [{ key: 'note', label: 'Review notes', type: 'textarea', required: true }, { key: 'outcome', label: 'Outcome', type: 'select', options: [{ value: 'cleared', label: 'Cleared' }, { value: 'escalated', label: 'Escalate / hold' }], default: 'cleared' }] },
    release: { title: 'Release transfer', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    reverse: { title: 'Reverse transfer', danger: true, description: 'Creates balanced reversal entries; the original record is preserved.', fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }, { key: 'evidence', label: 'Evidence', type: 'files' }] },
  };
  const m = action && MODALS[action];

  return (
    <Drawer open={!!id} onClose={onClose} side="end" width="w-full max-w-xl" title={<span className="font-display text-xl font-bold">{CFG[kind].title.slice(0, -1)} details</span>}>
      <div className="px-5 pb-8">
        <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!tx}>
          {tx && (
            <>
              {tx.requiresHighValueReview && <p className="mb-3 flex items-center gap-2 rounded-xl bg-gold-500/10 p-3 text-sm text-gold-200"><AlertTriangle className="h-4 w-4" />High-value transaction — review {tx.highValueReview ? 'recorded' : 'required before completion'}.</p>}
              <div className="rounded-2xl border border-white/10 p-4">
                <KV label="Reference"><span className="flex items-center gap-1 font-mono text-xs">{tx.reference}<CopyButton text={tx.reference} /></span></KV>
                <KV label="Status"><StatusBadge status={tx.status} /></KV>
                <KV label="Member">{tx.user?.name} (@{tx.user?.username})</KV>
                <KV label="KYC"><StatusBadge status={tx.user?.kycStatus} /></KV>
                <KV label="Original">{tx.originalAmount != null ? `${Number(tx.originalAmount).toLocaleString()} ${tx.originalCurrency}` : '—'}</KV>
                <KV label="USD">{formatMoney(tx.amountUsd)}</KV>
                <KV label="Fee">{formatMoney(tx.feeUsd)}</KV>
                <KV label="Net">{formatMoney(tx.netUsd)}</KV>
                {tx.fx?.rate && <KV label="Rate used">{tx.fx.rate} ({tx.fx.source}) · {formatDateTime(tx.fx.at)}</KV>}
                {tx.meta?.methodName && <KV label="Method">{tx.meta.methodName} {tx.meta.network ? `· ${tx.meta.network}` : ''}</KV>}
                {tx.destination && Object.entries(tx.destination).map(([k, v]) => <KV key={k} label={k}>{String(v)}</KV>)}
                {tx.paymentReference && <KV label="Payment reference">{tx.paymentReference}</KV>}
                <KV label="Created">{formatDateTime(tx.createdAt)}</KV>
                {tx.processedBy && <KV label="Processed by">{tx.processedBy.name} · {formatDateTime(tx.processedAt)}</KV>}
              </div>
              {tx.evidence?.length > 0 && <div className="mt-4"><p className="mb-2 text-sm font-bold">Evidence</p>{tx.evidence.map((e) => <a key={e.id} href={e.url} target="_blank" rel="noreferrer" className="mb-1 flex items-center gap-2 rounded-xl bg-ink-800 px-3 py-2 text-sm hover:text-gold-300"><FileText className="h-4 w-4" />{e.name}</a>)}</div>}
              {tx.notes?.length > 0 && <div className="mt-4"><p className="mb-2 text-sm font-bold">Notes</p>{tx.notes.map((n, i) => <p key={i} className="mb-1 rounded-xl bg-ink-800 p-3 text-sm">{n.text}<span className="block text-[11px] text-sand-500">{n.by} · {formatDateTime(n.at)}</span></p>)}</div>}
              {tx.chatId && <a href={`/admin/support?chat=${tx.chatId}`} className="btn-outline btn-sm mt-4">Open deposit chat</a>}
              <div className="mt-5 flex flex-wrap gap-2">{actions.map((a) => <button key={a.key} className={`${a.cls} btn-sm`} onClick={() => setAction(a.key)}><a.icon className="h-4 w-4" />{a.label}</button>)}</div>
            </>
          )}
        </AsyncBlock>
      </div>
      {m && <AdminActionModal open onClose={() => setAction(null)} title={m.title} description={m.description} danger={m.danger} fields={m.fields} requirePassword
        endpoint={`/admin/${kind}s/${id}/${action}`} onDone={refresh} />}
    </Drawer>
  );
}

export default function AdminFinanceQueue({ kind }) {
  const cfg = CFG[kind];
  const [params] = useSearchParams();
  const [tab, setTab] = useState(cfg.open ? 'open' : 'all');
  const [openId, setOpenId] = useState(null);
  const [rk, setRk] = useState(0);
  return (
    <div>
      <PageHeader icon={cfg.icon} title={cfg.title} subtitle={kind === 'deposit' ? 'Credit only after verifying funds actually received.' : kind === 'withdrawal' ? 'All withdrawals are processed manually.' : 'Member-to-member transfers.'} />
      {cfg.open && <Tabs className="mb-4 w-fit" tabs={[{ value: 'open', label: 'Needs action' }, { value: 'all', label: 'All' }]} value={tab} onChange={setTab} />}
      <AdminTable key={`${kind}-${tab}`} endpoint={`/admin/${kind}s`} refreshKey={rk} params={{ queue: tab === 'open' ? 1 : undefined, highValue: params.get('highValue') || undefined }} onRowClick={(r) => setOpenId(r._id)}
        filters={[{ key: 'status', label: 'Status', options: cfg.statuses.map((s) => [s, s.replace(/_/g, ' ')]) }, { key: 'from', type: 'date', label: 'From' }, { key: 'to', type: 'date', label: 'To' }]}
        columns={[
          { key: 'reference', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> },
          { key: 'member', label: 'Member', render: (r) => <span>{r.user?.name} <span className="text-sand-500">@{r.user?.username}</span></span> },
          { key: 'amount', label: 'Amount', render: (r) => <span>{formatMoney(r.amountUsd)}{r.originalCurrency && r.originalCurrency !== 'USD' && <span className="block text-xs text-sand-500">{Number(r.originalAmount).toLocaleString()} {r.originalCurrency}</span>}</span> },
          { key: 'flags', label: '', render: (r) => r.requiresHighValueReview ? <span className="chip border border-gold-500/40 text-gold-300">High value</span> : r.flagged ? <span className="chip border border-loss/40 text-loss">Flagged</span> : null },
          { key: 'createdAt', label: 'Created', render: (r) => formatDateTime(r.createdAt) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]} />
      <Detail kind={kind} id={openId} onClose={() => setOpenId(null)} onChanged={() => setRk((k) => k + 1)} />
    </div>
  );
}
