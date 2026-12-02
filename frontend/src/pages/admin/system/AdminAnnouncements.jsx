import { useState } from 'react';
import { Ban, Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { Spinner } from '../../../components/ui/States.jsx';
import { Checkbox, Input, Select, Textarea } from '../../../components/ui/Field.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { AnnouncementCard } from '../../../components/dashboard/AnnouncementBanners.jsx';
import { formatDateTime, cn } from '../../../utils/format.js';

const TYPES = [
  ['info', 'Information'], ['maintenance', 'Maintenance'], ['security', 'Security'],
    ['feature', 'New feature'], ['campaign', 'New push'], ['account', 'Account / upgrade'], ['critical', 'Critical (members can’t close it)'],
];
const TYPE_LABEL = Object.fromEntries(TYPES.map(([k, v]) => [k, v.replace(/ \(.*/, '')]));
const STATUS_CLS = { live: 'border-profit/40 bg-profit/10 text-profit', scheduled: 'border-sky-500/40 bg-sky-500/10 text-sky-300', ended: 'border-white/10 bg-white/5 text-sand-400' };

// datetime-local wants local time without seconds/zone
const toLocal = (d) => { if (!d) return ''; const x = new Date(d); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const fromLocal = (v) => (v ? new Date(v).toISOString() : null);

const BLANK = { type: 'info', title: '', message: '', audience: 'all', member: '', startsAt: '', endsAt: '', ctaLabel: '', ctaUrl: '', sendNotification: false, sendEmail: false };

function AnnouncementForm({ open, editing, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [lastOpen, setLastOpen] = useState(null);
  const key = open ? editing?._id || 'new' : null;
  if (key !== lastOpen) {
    setLastOpen(key);
    if (open) {
      setErr('');
      setF(editing ? {
        ...BLANK, ...editing, member: editing.username || '', startsAt: toLocal(editing.startsAt), endsAt: toLocal(editing.endsAt),
        ctaLabel: editing.ctaLabel || '', ctaUrl: editing.ctaUrl || '',
      } : BLANK);
    }
  }
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const sent = !!editing?.deliveredAt;

  const save = async () => {
    setBusy(true); setErr('');
    const body = { ...f, startsAt: fromLocal(f.startsAt), endsAt: fromLocal(f.endsAt) };
    try {
      const r = editing ? await api.patch(`/admin/announcements/${editing._id}`, body) : await api.post('/admin/announcements', body);
      toast.success(r.message || 'Saved');
      onSaved(); onClose();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} size="lg" title={editing ? 'Edit announcement' : 'New announcement'}
      subtitle="Shows as a banner at the top of the member dashboard."
      footer={<><button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-gold" onClick={save} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{editing ? 'Save' : (f.startsAt && new Date(f.startsAt) > new Date() ? 'Schedule' : 'Publish')}</button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Type" value={f.type} onChange={set('type')} options={TYPES.map(([value, label]) => ({ value, label }))} />
          <Select label="Show to" value={f.audience} onChange={set('audience')} options={[{ value: 'all', label: 'All members' }, { value: 'member', label: 'A single member' }]} />
        </div>
        {f.audience === 'member' && <Input label="Member" placeholder="Username, email or SellerPush ID" value={f.member} onChange={set('member')} />}
        <Input label="Title" maxLength={120} value={f.title} onChange={set('title')} />
        <Textarea label="Message" maxLength={1000} rows={3} value={f.message} onChange={set('message')} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Starts" type="datetime-local" value={f.startsAt} onChange={set('startsAt')} hint="Leave empty to start now" />
          <Input label="Ends" type="datetime-local" value={f.endsAt} onChange={set('endsAt')} hint="Leave empty to keep it until you end it" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Button text (optional)" maxLength={40} placeholder="e.g. Upgrade now" value={f.ctaLabel} onChange={set('ctaLabel')} />
          <Input label="Button link (optional)" placeholder="/dashboard/upgrade or https://…" value={f.ctaUrl} onChange={set('ctaUrl')} />
        </div>
        <div className="space-y-2 rounded-2xl border border-white/10 bg-ink-900/60 p-4">
          {sent ? <p className="text-sm text-sand-400">Notification and email options were applied when this went live.</p> : (
            <>
              <Checkbox checked={f.sendNotification} onChange={set('sendNotification')} label="Also send a notification (bell and push) when it goes live" />
            <Checkbox checked={f.sendEmail} onChange={set('sendEmail')} label={f.audience === 'all' ? 'Also email every member when it goes live' : 'Also email this member when it goes live'} />
              {f.audience === 'all' && ['campaign', 'feature', 'info'].includes(f.type) && (
                <p className="text-xs text-sand-500">Tip: these reach every member, including those who turned off campaign alerts. For new pushes, leave them off — publishing a campaign already alerts members who opted in, and adds a "New push" banner automatically.</p>
              )}
            </>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-sand-500">Preview</p>
          <AnnouncementCard preview a={{ ...f, title: f.title || 'Title', message: f.message || 'Your message appears here.' }} onDismiss={() => {}} />
        </div>
        {err && <p className="text-sm text-loss" role="alert">{err}</p>}
      </div>
    </Modal>
  );
}

export default function AdminAnnouncements() {
  const [refresh, setRefresh] = useState(0);
  const [form, setForm] = useState(null); // { editing }
  const [act, setAct] = useState(null); // { kind: 'end'|'delete', row }
  const reload = () => setRefresh((n) => n + 1);
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };

  return (
    <div>
      <PageHeader icon={Megaphone} title="Announcements" subtitle="Banners on the member dashboard for everyone or for one member: maintenance, security, new features, account notices."
        actions={<button className="btn-gold" onClick={() => setForm({ editing: null })}><Plus className="h-4 w-4" />New announcement</button>} />
      <AdminTable endpoint="/admin/announcements" refreshKey={refresh} empty="No announcements yet"
        onRowClick={(r) => r.status !== 'ended' && setForm({ editing: r })}
        filters={[
          { key: 'status', label: 'Status', options: [['live', 'Live'], ['scheduled', 'Scheduled'], ['ended', 'Ended']] },
          { key: 'type', label: 'Type', options: TYPES.map(([k]) => [k, TYPE_LABEL[k]]) },
        ]}
        columns={[
          { key: 'title', label: 'Announcement', render: (r) => <span><span className="block font-bold">{r.title}</span><span className="text-xs text-sand-500">{TYPE_LABEL[r.type]}</span></span> },
          { key: 'audience', label: 'Shown to', render: (r) => (r.audience === 'member' ? `@${r.username || 'member'}` : 'All members') },
          { key: 'window', label: 'Window', render: (r) => <span className="text-xs">{formatDateTime(r.startsAt)}<br />{r.endsAt ? `→ ${formatDateTime(r.endsAt)}` : '→ until ended'}</span> },
          { key: 'sends', label: 'Also sent', render: (r) => [r.sendNotification && 'Notification', r.sendEmail && 'Email'].filter(Boolean).join(' + ') || '—' },
          { key: 'closed', label: 'Closed by', render: (r) => (r.type === 'critical' ? '—' : `${r.dismissedCount} member${r.dismissedCount === 1 ? '' : 's'}`) },
          { key: 'status', label: 'Status', render: (r) => <span className={cn('chip border capitalize', STATUS_CLS[r.status])}>{r.status}</span> },
          { key: 'actions', label: '', render: (r) => (
            <span className="flex justify-end gap-1">
              {r.status !== 'ended' && <button className="btn-ghost btn-sm" title="Edit" onClick={stop(() => setForm({ editing: r }))}><Pencil className="h-4 w-4" /></button>}
              {r.status !== 'ended' && <button className="btn-ghost btn-sm" title="End now" onClick={stop(() => setAct({ kind: 'end', row: r }))}><Ban className="h-4 w-4" /></button>}
              <button className="btn-ghost btn-sm text-loss" title="Delete" onClick={stop(() => setAct({ kind: 'delete', row: r }))}><Trash2 className="h-4 w-4" /></button>
            </span>
          ) },
        ]} />

      <AnnouncementForm open={!!form} editing={form?.editing} onClose={() => setForm(null)} onSaved={reload} />
      {act && (
        <AdminActionModal open onClose={() => setAct(null)} danger
          title={act.kind === 'end' ? 'End announcement now' : 'Delete announcement'}
          description={act.kind === 'end' ? `"${act.row.title}" disappears from dashboards straight away. It stays in this list as ended.` : `"${act.row.title}" is removed from dashboards and from this list. This cannot be undone.`}
          method={act.kind === 'end' ? 'post' : 'del'} endpoint={act.kind === 'end' ? `/admin/announcements/${act.row._id}/end` : `/admin/announcements/${act.row._id}`}
          confirmLabel={act.kind === 'end' ? 'End now' : 'Delete'} onDone={reload} />
      )}
    </div>
  );
}