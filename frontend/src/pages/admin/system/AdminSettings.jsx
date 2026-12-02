import { useEffect, useState } from 'react';
import { DatabaseBackup, Save, Settings, Wrench } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Checkbox, Input, Switch, Textarea } from '../../../components/ui/Field.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { DEFAULT_WIDGET_ORDER } from '../../dashboard/HomePage.jsx';
import { formatDateTime } from '../../../utils/format.js';

const WIDGET_LABELS = { performance: 'Projected vs actual', campaigns: 'Push campaigns', investmentGrowth: 'Investment growth chart', flows: 'Deposit & withdrawal chart', profitPayouts: 'Profit & payout chart', distribution: 'Campaign distribution', maturities: 'Upcoming maturities', recentTransactions: 'Recent transactions', notifications: 'Notifications', referral: 'Referral summary', calendar: 'Economic calendar', converter: 'Currency converter', worldClock: 'World clock', sellerTools: 'Premium seller tools' };

function General() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/settings'), []);
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setS(data.settings); }, [data]);
  if (!s) return <AsyncBlock loading={loading} error={error} onRetry={reload} />;
  const set = (path, v) => { const [a, b] = path.split('.'); setS(b ? { ...s, [a]: { ...(s[a] || {}), [b]: v } } : { ...s, [a]: v }); };
  const num = (v) => (v === '' ? '' : Number(String(v).replace(/[^\d.]/g, '')));
  const save = async () => { setBusy(true); try { await api.put('/admin/settings', s); toast.success('Settings saved'); } catch (e) { toast.error(e); } finally { setBusy(false); } };
  const widgets = s.enabledWidgets || DEFAULT_WIDGET_ORDER;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card card-pad space-y-3">
          <h3 className="text-lg font-bold">Investment & risk limits</h3>
          <Input label="Global max total active investment per member (USD)" value={s.maxActiveInvestmentPerMember ?? ''} onChange={(e) => set('maxActiveInvestmentPerMember', num(e.target.value))} />
          <Input label="Minimum deposit (USD)" value={s.minDepositUsd ?? ''} onChange={(e) => set('minDepositUsd', num(e.target.value))} hint="Members can't start a deposit below this amount. 0 = no minimum" />
          <Input label="High-value transaction threshold (USD)" value={s.highValueThreshold ?? ''} onChange={(e) => set('highValueThreshold', num(e.target.value))} hint="At or above this, a recorded review is required before completion" />
          <Input label="Cooling-off period (hours)" value={s.coolingOffHours ?? 48} disabled hint="Fixed at 48 hours by policy" />
        </section>
        <section className="card card-pad space-y-1">
          <h3 className="mb-2 text-lg font-bold">Admin login notifications</h3>
          <Switch label="Every login" checked={!!s.adminLoginAlerts?.everyLogin} onChange={(v) => set('adminLoginAlerts.everyLogin', v)} />
          <Switch label="New devices" checked={s.adminLoginAlerts?.newDevices !== false} onChange={(v) => set('adminLoginAlerts.newDevices', v)} />
          <Switch label="Unusual locations" checked={s.adminLoginAlerts?.unusualLocations !== false} onChange={(v) => set('adminLoginAlerts.unusualLocations', v)} />
          <Switch label="Disable non-critical notifications" checked={!!s.adminLoginAlerts?.disableNonCritical} onChange={(v) => set('adminLoginAlerts.disableNonCritical', v)} />
          <p className="text-xs text-sand-500">Critical security alerts always remain enabled. Super Admin receives no successful-login notifications.</p>
        </section>
        <section className="card card-pad lg:col-span-2">
          <h3 className="mb-2 text-lg font-bold">Member dashboard widgets</h3>
          <p className="mb-3 text-xs text-sand-500">Members can show, hide and rearrange only the widgets enabled here.</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {DEFAULT_WIDGET_ORDER.map((k) => <Checkbox key={k} label={WIDGET_LABELS[k]} checked={widgets.includes(k)} onChange={(v) => set('enabledWidgets', v ? [...widgets, k] : widgets.filter((w) => w !== k))} />)}
          </div>
        </section>
        <section className="card card-pad space-y-3 lg:col-span-2">
          <h3 className="text-lg font-bold">Support & deposits</h3>
          <Input label="Support email (shown in upgrade flow)" value={s.supportEmail || ''} onChange={(e) => set('supportEmail', e.target.value)} />
          <Textarea label="Deposit instructions shown to members" value={s.depositInstructions || ''} onChange={(e) => set('depositInstructions', e.target.value)} />
        </section>
      </div>
      <button className="btn-gold" onClick={save} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Save className="h-4 w-4" />}Save settings</button>
    </div>
  );
}

function Maintenance() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/maintenance'), []);
  const [m, setM] = useState(null);
  useEffect(() => { if (data) setM({ ...data.maintenance, bypassIps: (data.maintenance.bypassIps || []).join('\n') }); }, [data]);
  if (!m) return <AsyncBlock loading={loading} error={error} onRetry={reload} />;
  const save = async () => {
    try { await api.put('/admin/maintenance', { ...m, bypassIps: m.bypassIps.split('\n').map((x) => x.trim()).filter(Boolean) }); toast.success('Maintenance settings saved'); reload(); } catch (e) { toast.error(e); }
  };
  return (
    <section className="card card-pad max-w-3xl space-y-3">
      <Switch label="Maintenance mode enabled" description="Administrators always keep access" checked={!!m.enabled} onChange={(v) => setM({ ...m, enabled: v })} />
      <Input label="Title" value={m.title || ''} onChange={(e) => setM({ ...m, title: e.target.value })} />
      <Textarea label="Message" value={m.message || ''} onChange={(e) => setM({ ...m, message: e.target.value })} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Scheduled start" type="datetime-local" value={m.startsAt?.slice(0, 16) || ''} onChange={(e) => setM({ ...m, startsAt: e.target.value })} />
        <Input label="Expected end" type="datetime-local" value={m.endsAt?.slice(0, 16) || ''} onChange={(e) => setM({ ...m, endsAt: e.target.value })} />
      </div>
      <Checkbox label="Show countdown to expected end" checked={!!m.showCountdown} onChange={(v) => setM({ ...m, showCountdown: v })} />
      <Textarea label="IP addresses that bypass maintenance (one per line)" value={m.bypassIps} onChange={(e) => setM({ ...m, bypassIps: e.target.value })} />
      <Checkbox label="Notify members (email + in-app) when saving a schedule" checked={!!m.notifyUsers} onChange={(v) => setM({ ...m, notifyUsers: v })} />
      <div className="flex gap-2"><button className="btn-gold" onClick={save}><Save className="h-4 w-4" />Save</button><a className="btn-outline" href="/?preview=1" target="_blank" rel="noreferrer">Preview site</a></div>
    </section>
  );
}

function Backups() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/backups'), []);
  const [restore, setRestore] = useState(null);
  const run = async (path, msg) => { try { const r = await api.post(path); toast.success(r.message || msg); reload(); } catch (e) { toast.error(e); } };
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="card card-pad mb-4 text-sm text-sand-300">
        <p>Automatic daily backups · {data?.config?.retentionDays ?? 30}-day retention · encrypted ({data?.config?.encryption || 'AES-256-GCM'}) · stored separately at <span className="font-mono">{data?.config?.storage || '—'}</span>.</p>
        <p className="mt-1">Last success: {formatDateTime(data?.lastSuccess)} · Last restore test: {formatDateTime(data?.lastRestoreTest)}</p>
        <div className="mt-3 flex gap-2"><button className="btn-gold btn-sm" onClick={() => run('/admin/backups/run', 'Backup started')}><DatabaseBackup className="h-4 w-4" />Back up now</button><button className="btn-outline btn-sm" onClick={() => run('/admin/backups/restore-test', 'Restore test started')}>Run restore test</button></div>
      </div>
      <div className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Started</th><th>Size</th><th>Collections</th><th>Status</th><th>Expires</th><th /></tr></thead>
        <tbody>{(data?.backups || []).map((b) => <tr key={b._id}><td>{formatDateTime(b.startedAt)}</td><td>{b.sizeMb ? `${b.sizeMb} MB` : '—'}</td><td>{b.collections ?? '—'}</td><td><StatusBadge status={b.status} /></td><td>{formatDateTime(b.expiresAt)}</td>
          <td>{b.status === 'completed' && <button className="btn-ghost btn-sm text-loss" onClick={() => setRestore(b)}>Restore</button>}</td></tr>)}</tbody></table></div>
      {restore && <AdminActionModal open onClose={() => setRestore(null)} danger requirePassword title="Restore backup" endpoint={`/admin/backups/${restore._id}/restore`} onDone={reload}
        description="Super Admin only. The platform enters maintenance mode while restoring. All current data after this backup will be replaced."
        fields={[{ key: 'confirmText', label: 'Type RESTORE to confirm', required: true }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }]} />}
    </AsyncBlock>
  );
}

export default function AdminSettings() {
  const [tab, setTab] = useState('general');
  return (
    <div>
      <PageHeader icon={Settings} title="Platform settings" subtitle="Super Admin only." />
      <Tabs className="mb-5 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'general', label: 'General' }, { value: 'maintenance', label: 'Maintenance', icon: Wrench }, { value: 'backups', label: 'Backups', icon: DatabaseBackup }]} />
      {tab === 'general' && <General />}{tab === 'maintenance' && <Maintenance />}{tab === 'backups' && <Backups />}
    </div>
  );
}
