import { useState } from 'react';
import { BadgeCheck, Download, Eye, Flag, PlayCircle, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { KV, PageHeader, StatCard } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import Drawer from '../../../components/ui/Drawer.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { countryName } from '../../../data/countries.js';
import { formatDate, formatDateTime } from '../../../utils/format.js';

const STATUSES = ['pending_review', 'under_review', 'resubmission_required', 'verified', 'rejected'];

/** Super Admin only. Every document view/download is logged by the API (who, what, when, IP, device). No delete option exists. */
function Review({ id, onClose, onChanged }) {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => (id ? api.get(`/admin/kyc/${id}`) : Promise.resolve(null)), [id]);
  const [action, setAction] = useState(null);
  const [preview, setPreview] = useState(null);
  const k = data?.application;

  const open = async (doc, mode) => {
    try {
      const r = await api.get(`/admin/kyc/${id}/documents/${doc.id}`, { action: mode });
      if (mode === 'download') { const a = document.createElement('a'); a.href = r.url; a.download = doc.name; a.rel = 'noreferrer'; a.click(); } else setPreview({ ...doc, url: r.url });
    } catch (e) { toast.error(e); }
  };

  const M = {
    start: { title: 'Start review', fields: [] },
    approve: { title: 'Verify identity', fields: [{ key: 'note', label: 'Internal note', type: 'textarea' }] },
    resubmit: { title: 'Request resubmission', fields: [{ key: 'reason', label: 'Reason (shown to member)', type: 'textarea', required: true }] },
    reject: { title: 'Reject application', danger: true, fields: [{ key: 'reason', label: 'Reason (shown to member)', type: 'textarea', required: true }] },
    authorise_replacement: { title: 'Authorise document replacement', fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }] },
    investigate: { title: 'Open fraud / identity-misuse investigation', danger: true, fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }, { key: 'restrictWithdrawals', label: 'Restrict withdrawals while investigating', type: 'checkbox', default: true }] },
  };

  return (
    <Drawer open={!!id} onClose={onClose} side="end" width="w-full max-w-2xl" title={<span className="font-display text-xl font-bold">KYC application</span>}>
      <div className="px-5 pb-8">
        <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!k}>
          {k && (
            <>
              <div className="rounded-2xl border border-white/10 p-4">
                <KV label="Member">{k.user?.name} (@{k.user?.username})</KV><KV label="Status"><StatusBadge status={k.status} /></KV>
                <KV label="Country">{countryName(k.country)}</KV><KV label="Document">{k.documentType?.replace(/_/g, ' ')}</KV><KV label="Full name">{k.fullName}</KV>
                <KV label="Date of birth">{formatDate(k.dateOfBirth)}</KV><KV label="Document number">{k.documentNumber || '—'}</KV><KV label="Address">{k.address || '—'}</KV>
                <KV label="Submitted">{formatDateTime(k.submittedAt)}</KV><KV label="Attempt">{k.attempt}</KV>
              </div>
              <h3 className="mb-2 mt-5 font-bold">Documents</h3>
              <ul className="space-y-2">{(k.documents || []).map((d) => (
                <li key={d.id} className="flex items-center gap-2 rounded-xl bg-ink-800 px-3 py-2 text-sm"><span className="flex-1 capitalize">{d.label}</span>
                  <button className="btn-ghost btn-sm" onClick={() => open(d, 'view')}><Eye className="h-4 w-4" />View</button><button className="btn-ghost btn-sm" onClick={() => open(d, 'download')}><Download className="h-4 w-4" /></button></li>
              ))}</ul>
              <p className="mt-2 text-xs text-sand-500">Document access is recorded in KYC Access History. Validity is assessed manually.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {k.status === 'pending_review' && <button className="btn-outline btn-sm" onClick={() => setAction('start')}><PlayCircle className="h-4 w-4" />Start review</button>}
                {['pending_review', 'under_review'].includes(k.status) && <>
                  <button className="btn-gold btn-sm" onClick={() => setAction('approve')}><ShieldCheck className="h-4 w-4" />Verify</button>
                  <button className="btn-outline btn-sm" onClick={() => setAction('resubmit')}><RotateCcw className="h-4 w-4" />Request resubmission</button>
                  <button className="btn-danger btn-sm" onClick={() => setAction('reject')}><XCircle className="h-4 w-4" />Reject</button>
                </>}
                {k.status === 'verified' && <><button className="btn-outline btn-sm" onClick={() => setAction('authorise_replacement')}>Authorise replacement</button><button className="btn-ghost btn-sm text-loss" onClick={() => setAction('investigate')}><Flag className="h-4 w-4" />Investigate</button></>}
              </div>
              {k.history?.length > 0 && <ol className="mt-5 space-y-1 border-s border-white/10 ps-3 text-xs text-sand-400">{k.history.map((h, i) => <li key={i}>{h.action} — {h.reason || ''} · {formatDateTime(h.at)}</li>)}</ol>}
            </>
          )}
        </AsyncBlock>
      </div>
      {preview && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/90 p-4" onClick={() => setPreview(null)} role="dialog" aria-label="Document preview">
          {/pdf/i.test(preview.mime) ? <iframe title="document" src={preview.url} className="h-[85vh] w-full max-w-3xl rounded-xl bg-white" /> : <img src={preview.url} alt={preview.label} className="max-h-[90vh] max-w-full rounded-xl" />}
        </div>
      )}
      {action && <AdminActionModal open onClose={() => setAction(null)} title={M[action].title} danger={M[action].danger} fields={M[action].fields} endpoint={`/admin/kyc/${id}/${action.replace('_', '-')}`} onDone={() => { reload(); onChanged(); }} />}
    </Drawer>
  );
}

export default function AdminKyc() {
  const { data } = useApi(() => api.get('/admin/kyc/stats'), []);
  const toast = useToast();
  const [openId, setOpenId] = useState(null);
  const [rk, setRk] = useState(0);
  const s = data?.stats || {};
  const prioritise = async (r, e) => { e.stopPropagation(); try { await api.post(`/admin/kyc/${r._id}/priority`, { priority: !r.priority }); setRk((k) => k + 1); } catch (er) { toast.error(er); } };
  return (
    <div>
      <PageHeader icon={BadgeCheck} title="KYC reviews" subtitle="Exclusive to Super Admin. KYC Admin roles have no access to applications or documents." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatCard label="Total" value={s.total ?? 0} /><StatCard label="Pending" value={s.pending_review ?? 0} /><StatCard label="Under review" tone="blue" value={s.under_review ?? 0} />
        <StatCard label="Verified" tone="green" value={s.verified ?? 0} /><StatCard label="Rejected" tone="red" value={s.rejected ?? 0} /><StatCard label="Resubmission" value={s.resubmission_required ?? 0} />
      </div>
      <AdminTable endpoint="/admin/kyc" refreshKey={rk} onRowClick={(r) => setOpenId(r._id)}
        filters={[{ key: 'status', label: 'Status', options: STATUSES.map((x) => [x, x.replace(/_/g, ' ')]) }, { key: 'documentType', label: 'Document', options: [['national_id', 'ID card'], ['passport', 'Passport'], ['drivers_licence', 'Driver’s licence'], ['state_id', 'State ID card']] }, { key: 'from', type: 'date', label: 'From' }, { key: 'to', type: 'date', label: 'To' }]}
        columns={[
          { key: 'p', label: '', render: (r) => <button onClick={(e) => prioritise(r, e)} className={r.priority ? 'text-gold-400' : 'text-sand-600 hover:text-gold-300'} aria-label="Toggle priority"><Flag className="h-4 w-4" fill={r.priority ? 'currentColor' : 'none'} /></button> },
          { key: 'u', label: 'Member', render: (r) => <span>{r.fullName}<span className="block text-xs text-sand-500">@{r.username}</span></span> }, { key: 'c', label: 'Country', render: (r) => r.country },
          { key: 'd', label: 'Document', render: (r) => r.documentType?.replace(/_/g, ' ') }, { key: 'a', label: 'Attempt', render: (r) => r.attempt }, { key: 'sub', label: 'Submitted', render: (r) => formatDateTime(r.submittedAt) }, { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]} />
      <Review id={openId} onClose={() => setOpenId(null)} onChanged={() => setRk((k) => k + 1)} />
    </div>
  );
}
