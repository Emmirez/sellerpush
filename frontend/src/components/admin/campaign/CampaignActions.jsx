import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Ban, CalendarPlus, CheckCircle2, Eye, Lock, Pause, Pencil, Play, Send, Trash2, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import AdminActionModal from '../AdminActionModal.jsx';
import { KV } from '../../ui/Misc.jsx';
import StatusBadge from '../../ui/StatusBadge.jsx';
import { formatDate, formatMoney } from '../../../utils/format.js';

/** Status workflow: draft → pending_approval → approved/rejected → published ⇄ paused → completed / cancelled. */
export default function CampaignActions({ campaign: c, onChanged }) {
  const { isSuper, can } = useAuth();
  const [action, setAction] = useState(null);
  const nav = useNavigate();
  const A = [];
  const s = c.status;
  const fundedPercent =
  c.fundedPercentOverride != null
    ? c.fundedPercentOverride
    : c.fundingTarget > 0
      ? Math.min(100, (c.raised / c.fundingTarget) * 100)
      : 0;
  if (['draft', 'rejected'].includes(s) && (isSuper || can('campaigns.edit'))) A.push(['edit', 'Edit', Pencil, 'btn-outline']);
  if (['draft', 'rejected'].includes(s) && (isSuper || can('campaigns.submit'))) A.push(['submit', 'Submit for approval', Send, 'btn-outline']);
  if (isSuper) {
    if (s === 'pending_approval') A.push(['approve', 'Approve', CheckCircle2, 'btn-gold'], ['reject', 'Reject', XCircle, 'btn-danger']);
    if (s === 'approved') A.push(['publish', 'Publish', Eye, 'btn-gold']);
    if (['published', 'fully_subscribed'].includes(s)) A.push(['pause', 'Pause', Pause, 'btn-outline'], ['close', 'Close early', Lock, 'btn-outline']);
    if (s === 'paused') A.push(['resume', 'Resume', Play, 'btn-gold']);
    if (['published', 'paused'].includes(s) && c.extensionAllowed) A.push(['extend', 'Extend closing date', CalendarPlus, 'btn-outline']);
    if (['published', 'paused', 'fully_subscribed', 'approved'].includes(s)) A.push(['cancel', 'Cancel campaign', Ban, 'btn-danger']);
    if (!['draft', 'rejected'].includes(s)) A.push(['edit', 'Propose change', Pencil, 'btn-ghost']);
    if (c.pendingChange) A.push(['approve_change', 'Approve material change', CheckCircle2, 'btn-gold'], ['reject_change', 'Reject change', XCircle, 'btn-outline']);
    if (!c.flagged) A.push(['flag', 'Flag for investigation', AlertTriangle, 'btn-ghost']); else A.push(['resolve_flag', 'Record investigation decision', AlertTriangle, 'btn-outline']);
  }
  if (['draft', 'rejected'].includes(s) && (isSuper || can('campaigns.delete_draft'))) A.push(['delete', 'Delete draft', Trash2, 'btn-danger']);
  if (s === 'cancelled' && isSuper && !c.deletedAt) A.push(['delete_cancelled', 'Delete campaign', Trash2, 'btn-danger']);

  const M = {
    submit: { title: 'Submit for approval', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    approve: { title: 'Approve campaign', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    reject: { title: 'Reject campaign', danger: true, fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }] },
    publish: { title: 'Publish campaign', description: 'It becomes visible to members and opens on its start date.', fields: [
      { key: 'notifyMembers', label: 'Notify members who opted in to new campaign alerts (bell / email, per their settings)', type: 'checkbox', default: true },
      { key: 'showBanner', label: 'Show a "New push" banner to all members until it closes (banner only — no email)', type: 'checkbox', default: true },
    ] },
    pause: { title: 'Pause campaign', description: 'New investments stop. Investors are notified.', fields: [{ key: 'reason', label: 'Reason (shown to investors)', type: 'textarea', required: true }] },
    resume: { title: 'Resume campaign', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    close: { title: 'Close to new investments', description: 'Closing early is notified to investors where it affects their obligations.', fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }] },
    extend: { title: 'Extend closing date', description: `Allowed by the original terms (up to ${c.maxExtensionDays || '—'} days). Investors are notified; record consent where required.`, fields: [{ key: 'newClosingDate', label: 'New closing date', type: 'date', required: true }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }, { key: 'consentObtained', label: 'Any required investor consent has been obtained', type: 'checkbox' }] },
    cancel: { title: 'Cancel campaign', danger: true, description: 'Follow the disclosed terms: principal is refunded to available balances where required. This cannot be undone.', fields: [{ key: 'reason', label: 'Reason (shown to investors)', type: 'textarea', required: true }, { key: 'refundPrincipal', label: 'Refund principal to investors now', type: 'checkbox', default: true }], password: true },
    approve_change: { title: 'Approve material change', description: 'New investors accept the new agreement version. Existing agreements stay unchanged; investors are notified.', fields: [{ key: 'note', label: 'Note', type: 'textarea' }] },
    reject_change: { title: 'Reject change', fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }] },
    flag: { title: 'Flag for investigation', description: 'Pauses affected payouts until a decision is recorded.', fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }] },
    resolve_flag: { title: 'Record investigation decision', fields: [{ key: 'decision', label: 'Decision', type: 'textarea', required: true }, { key: 'evidence', label: 'Evidence', type: 'files' }, { key: 'notifyInvestors', label: 'Notify affected investors', type: 'checkbox', default: true }, { key: 'unpausePayouts', label: 'Resume payouts', type: 'checkbox' }] },
    delete: { title: 'Delete draft', danger: true, fields: [], method: 'del', endpoint: `/admin/campaigns/${c._id}` },
    delete_cancelled: {
      title: 'Delete cancelled campaign', danger: true, fields: [], password: true, method: 'del', endpoint: `/admin/campaigns/${c._id}/cancelled`,
      description: c.investorCount
        ? 'It will disappear from the campaigns list. Because members invested before, their investment, refund and transaction records are kept and still show the campaign name. Any open investments must be refunded or settled first.'
        : 'The campaign and all its records (accounting, performance, history) will be permanently removed. This cannot be undone.',
    },
  };
  const m = action && action !== 'edit' && M[action];

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <div className="card card-pad">
        <KV label="Status"><StatusBadge status={c.status} /></KV>
        <KV label="Raised">
  <div>
    <p>
      {formatMoney(c.raised)} of {formatMoney(c.fundingTarget)}
    </p>
    <p className="text-sm text-sand-400">
      {fundedPercent.toFixed(1)}% funded
      {c.fundedPercentOverride != null && ' (Admin adjusted)'}
    </p>
    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full bg-gold-500 transition-all"
        style={{ width: `${Math.min(100, Math.max(0, fundedPercent))}%` }}
      />
    </div>
    <p className="mt-1 text-xs text-sand-500">
      Maximum funding: {formatMoney(c.maxFunding || c.fundingTarget)}
    </p>
  </div>
</KV>
        <KV label="Investors">{c.investorCount ?? 0}</KV>
        <KV label="Return">{c.returnPct}% {c.returnType === 'daily' ? 'per day' : 'flat'}{c.compounding ? ' · compounding' : ''}</KV>
        <KV label="Duration">{c.durationDays} days</KV>
        <KV label="Window">{formatDate(c.startDate)} → {formatDate(c.closingDate)}</KV>
        <KV label="Agreement version">v{c.agreementVersion}</KV>
        <KV label="If target missed">{c.refundIfTargetMissed ? 'Automatic refund' : 'Proceeds per terms'}</KV>
        {c.flagged && <p className="mt-3 flex gap-2 rounded-xl bg-loss/10 p-3 text-sm text-loss"><AlertTriangle className="h-4 w-4" />Flagged: {c.flagReason}. Payouts paused.</p>}
      </div>
      <div className="card card-pad">
        <h3 className="mb-3 text-lg font-bold">Actions</h3>
        <div className="flex flex-wrap gap-2">
          {A.map(([key, label, Icon, cls]) => key === 'edit'
            ? <Link key={key + label} to={`/admin/campaigns/${c._id}/edit`} className={`${cls} btn-sm`}><Icon className="h-4 w-4" />{label}</Link>
            : <button key={key} className={`${cls} btn-sm`} onClick={() => setAction(key)}><Icon className="h-4 w-4" />{label}</button>)}
        </div>
        {c.pendingChange && (
          <div className="mt-4 rounded-2xl border border-gold-500/30 bg-gold-500/5 p-4 text-sm">
            <p className="font-bold text-gold-300">Pending material change</p>
            <p className="text-sand-400">{c.pendingChange.reason}</p>
            <ul className="mt-2 space-y-1 text-xs">{Object.entries(c.pendingChange.diff || {}).map(([k, v]) => <li key={k}><span className="text-sand-500">{k}:</span> {String(v.from)} → <span className="text-gold-200">{String(v.to)}</span></li>)}</ul>
          </div>
        )}
      </div>
      {m && <AdminActionModal open onClose={() => setAction(null)} title={m.title} description={m.description} danger={m.danger} fields={m.fields} requirePassword={m.password}
        method={m.method || 'post'} endpoint={m.endpoint || `/admin/campaigns/${c._id}/${action.replace('_', '-')}`} onDone={() => (action.startsWith('delete') ? nav('/admin/campaigns') : onChanged())} />}
    </div>
  );
}
