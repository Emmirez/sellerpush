import { useState } from 'react';
import { FileText, Flag, Scale } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { KV, PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import Drawer from '../../../components/ui/Drawer.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { formatDateTime, formatMoney } from '../../../utils/format.js';

const CFG = {
  reports: {
    title: 'Member reports', icon: Flag, endpoint: '/admin/reports', perm: 'reports.investigate',
    sub: 'Support Admin investigates and submits findings; Super Admin decides. The reporter is never revealed to the reported member.',
    decisions: [{ value: 'no_action', label: 'No action' }, { value: 'warning', label: 'Warning' }, { value: 'temporary_restriction', label: 'Temporary restriction' }, { value: 'suspension', label: 'Account suspension' }],
  },
  disputes: {
    title: 'Transaction disputes', icon: Scale, endpoint: '/admin/disputes', perm: 'disputes.investigate',
    sub: 'Finance investigates and recommends; Super Admin makes the final decision. No fixed deadline.',
    decisions: [{ value: 'upheld', label: 'Upheld — correct via adjustment/reversal' }, { value: 'partially_upheld', label: 'Partially upheld' }, { value: 'rejected', label: 'Not upheld' }],
  },
};
const STATUSES = ['received', 'investigating', 'info_requested', 'findings_submitted', 'decided', 'resolved', 'closed'];

function CaseDrawer({ kind, id, onClose, onChanged }) {
  const cfg = CFG[kind];
  const { isSuper, can } = useAuth();
  const { data, loading, error, reload } = useApi(() => (id ? api.get(`${cfg.endpoint}/${id}`) : Promise.resolve(null)), [id]);
  const [action, setAction] = useState(null);
  const c = data?.case;
  const investigator = isSuper || can(cfg.perm);
  const M = {
    start: { title: 'Begin investigation', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    request_info: { title: 'Request more information from member', fields: [{ key: 'message', label: 'What do you need?', type: 'textarea', required: true }] },
    findings: { title: 'Submit findings / recommendation', fields: [{ key: 'findings', label: 'Findings', type: 'textarea', required: true }, { key: 'recommendation', label: 'Recommendation', type: 'select', options: cfg.decisions }, { key: 'evidence', label: 'Evidence', type: 'files' }] },
    decide: { title: 'Final decision', password: kind === 'disputes', fields: [{ key: 'decision', label: 'Decision', type: 'select', options: cfg.decisions, default: cfg.decisions[0].value }, { key: 'memberMessage', label: 'Decision shown to member', type: 'textarea', required: true }, { key: 'internalNote', label: 'Internal note', type: 'textarea' }, ...(kind === 'reports' ? [{ key: 'until', label: 'Restriction/suspension end date (if temporary)', type: 'date' }] : [])] },
    freeze: { title: 'Apply dispute hold', password: true, fields: [{ key: 'scope', label: 'Scope', type: 'select', options: [{ value: 'disputed_amount', label: 'Freeze only the disputed amount' }, { value: 'withdrawals', label: 'Restrict withdrawals' }, { value: 'transfers', label: 'Restrict transfers' }, { value: 'none', label: 'Leave account operational' }], default: 'disputed_amount' }, { key: 'amount', label: 'Amount to freeze (USD)', type: 'number' }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }] },
    release: { title: 'Release hold', password: true, fields: [{ key: 'reason', label: 'Release decision', type: 'textarea', required: true }] },
    close: { title: 'Resolve / close', fields: [{ key: 'status', label: 'Status', type: 'select', options: [{ value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }], default: 'resolved' }, { key: 'note', label: 'Note', type: 'textarea' }] },
  };
  const m = action && M[action];
  return (
    <Drawer open={!!id} onClose={onClose} side="end" width="w-full max-w-xl" title={<span className="font-display text-xl font-bold">{c?.reference}</span>}>
      <div className="px-5 pb-8">
        <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!c}>
          {c && (
            <>
              <div className="rounded-2xl border border-white/10 p-4">
                <KV label="Status"><StatusBadge status={c.status} /></KV>
                {kind === 'reports' ? <><KV label="Reported member">@{c.reportedUsername}</KV><KV label="Reporter (confidential)">@{c.reporterUsername}</KV><KV label="Category">{c.category}</KV><KV label="Incident date">{c.incidentDate ? formatDateTime(c.incidentDate) : '—'}</KV></>
                  : <><KV label="Member">@{c.username}</KV><KV label="Transaction">{c.transactionReference} · {formatMoney(c.transactionAmount)}</KV><KV label="Reason">{c.reasonLabel}</KV>{c.hold && <KV label="Hold">{c.hold.scope} {c.hold.amount ? formatMoney(c.hold.amount) : ''}</KV>}</>}
                <KV label="Submitted">{formatDateTime(c.createdAt)}</KV>
              </div>
              <p className="mt-4 whitespace-pre-line rounded-2xl bg-ink-800 p-4 text-sm">{c.description}</p>
              {(c.evidence || []).map((e) => <a key={e.id} href={e.url} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 rounded-xl bg-ink-800 px-3 py-2 text-sm hover:text-gold-300"><FileText className="h-4 w-4" />{e.name}</a>)}
              {c.findings && <div className="mt-4 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4 text-sm"><p className="font-bold text-sky-300">Findings</p><p>{c.findings}</p><p className="text-xs text-sand-500">Recommendation: {c.recommendation} · {c.findingsBy}</p></div>}
              {c.decision && <div className="mt-4 rounded-2xl border border-profit/30 bg-profit/5 p-4 text-sm"><p className="font-bold text-profit">Decision: {c.decision}</p><p>{c.memberMessage}</p></div>}
              <div className="mt-5 flex flex-wrap gap-2">
                {investigator && c.status === 'received' && <button className="btn-outline btn-sm" onClick={() => setAction('start')}>Begin investigation</button>}
                {investigator && !['decided', 'resolved', 'closed'].includes(c.status) && <><button className="btn-outline btn-sm" onClick={() => setAction('request_info')}>Request info</button><button className="btn-outline btn-sm" onClick={() => setAction('findings')}>Submit findings</button></>}
                {isSuper && !['decided', 'resolved', 'closed'].includes(c.status) && <button className="btn-gold btn-sm" onClick={() => setAction('decide')}>Decide</button>}
                {isSuper && kind === 'disputes' && !c.hold?.active && !['resolved', 'closed'].includes(c.status) && <button className="btn-outline btn-sm" onClick={() => setAction('freeze')}>Apply hold</button>}
                {isSuper && kind === 'disputes' && c.hold?.active && <button className="btn-outline btn-sm" onClick={() => setAction('release')}>Release hold</button>}
                {isSuper && c.status === 'decided' && <button className="btn-outline btn-sm" onClick={() => setAction('close')}>Resolve / close</button>}
              </div>
              <ol className="mt-5 space-y-1 border-s border-white/10 ps-3 text-xs text-sand-400">{(c.timeline || []).map((t, i) => <li key={i}>{t.label} · {t.by} · {formatDateTime(t.at)}</li>)}</ol>
            </>
          )}
        </AsyncBlock>
      </div>
      {m && <AdminActionModal open onClose={() => setAction(null)} title={m.title} fields={m.fields} requirePassword={m.password} endpoint={`${cfg.endpoint}/${id}/${action.replace('_', '-')}`} onDone={() => { reload(); onChanged(); }} />}
    </Drawer>
  );
}

export default function AdminCases({ kind }) {
  const cfg = CFG[kind];
  const [openId, setOpenId] = useState(null);
  const [rk, setRk] = useState(0);
  return (
    <div>
      <PageHeader icon={cfg.icon} title={cfg.title} subtitle={cfg.sub} />
      <AdminTable key={kind} endpoint={cfg.endpoint} refreshKey={rk} onRowClick={(r) => setOpenId(r._id)} filters={[{ key: 'status', label: 'Status', options: STATUSES.map((s) => [s, s.replace(/_/g, ' ')]) }]}
        columns={[
          { key: 'r', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> },
          { key: 'm', label: kind === 'reports' ? 'Reported' : 'Member', render: (r) => `@${r.reportedUsername || r.username}` },
          { key: 'c', label: kind === 'reports' ? 'Category' : 'Transaction', render: (r) => r.category || r.transactionReference },
          { key: 'd', label: 'Submitted', render: (r) => formatDateTime(r.createdAt) }, { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]} />
      <CaseDrawer kind={kind} id={openId} onClose={() => setOpenId(null)} onChanged={() => setRk((k) => k + 1)} />
    </div>
  );
}
