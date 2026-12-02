import { useEffect, useState } from 'react';
import { Download, Gift, PauseCircle, PlayCircle, Save } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, StatCard, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Checkbox, Input, Select, Textarea } from '../../../components/ui/Field.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { formatDate, formatDateTime, formatMoney } from '../../../utils/format.js';

function Settings() {
  const toast = useToast();
  const { isSuper } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/referrals/settings'), []);
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  useEffect(() => { if (data) setS(data.settings); }, [data]);
  if (!s) return <AsyncBlock loading={loading} error={error} onRetry={reload} />;
  const set = (k, v) => setS({ ...s, [k]: v });
  const setTier = (i, k, v) => set('tiers', s.tiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)));
  const save = async () => { setBusy(true); try { await api.put('/admin/referrals/settings', s); toast.success('Saved'); reload(); } catch (e) { toast.error(e); } finally { setBusy(false); } };
  const n = (v) => (v === '' ? '' : Number(v));

  return (
    <div className="space-y-5">
      <div className="card card-pad flex flex-wrap items-center gap-3">
        <StatusBadge status={data.programme.status} /><span className="text-sm text-sand-400">{data.programme.scheduledActivation && `Activates ${formatDateTime(data.programme.scheduledActivation)}. `}{data.programme.scheduledClosure && `Closes ${formatDateTime(data.programme.scheduledClosure)}.`}</span>
        {isSuper && <div className="ms-auto flex flex-wrap gap-2">
          {data.programme.status === 'active' ? <button className="btn-outline btn-sm" onClick={() => setModal('pause')}><PauseCircle className="h-4 w-4" />Pause</button> : <button className="btn-gold btn-sm" onClick={() => setModal('activate')}><PlayCircle className="h-4 w-4" />Reopen now</button>}
          <button className="btn-outline btn-sm" onClick={() => setModal('schedule')}>Schedule</button>
        </div>}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card card-pad space-y-3">
          <h3 className="text-lg font-bold">Rewards</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Reward type" value={s.rewardType} onChange={(e) => set('rewardType', e.target.value)} options={[{ value: 'fixed', label: 'Fixed bonus' }, { value: 'percent', label: 'Percentage of first qualifying investment' }]} />
            <Input label={s.rewardType === 'fixed' ? 'Fixed bonus (USD)' : 'Percentage (%)'} value={s.rewardValue} onChange={(e) => set('rewardValue', n(e.target.value))} />
            <Input label="Min. qualifying investment by referred member (USD)" value={s.minQualifyingInvestment} onChange={(e) => set('minQualifyingInvestment', n(e.target.value))} />
            <Input label="Attribution window (days)" value={s.attributionDays} onChange={(e) => set('attributionDays', n(e.target.value))} hint="Spec default: 30" />
            <Input label="Pending reward expiry (days)" value={s.expiryDays} onChange={(e) => set('expiryDays', n(e.target.value))} />
            <Input label="Reminder before expiry (days)" value={s.reminderDays} onChange={(e) => set('reminderDays', n(e.target.value))} />
          </div>
          <h4 className="pt-2 font-bold">Caps</h4>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Lifetime cap (USD)" value={s.caps?.lifetime ?? ''} onChange={(e) => set('caps', { ...s.caps, lifetime: n(e.target.value) })} />
            <Input label="Monthly cap (USD)" value={s.caps?.monthly ?? ''} onChange={(e) => set('caps', { ...s.caps, monthly: n(e.target.value) })} />
            <Input label="Yearly cap (USD)" value={s.caps?.yearly ?? ''} onChange={(e) => set('caps', { ...s.caps, yearly: n(e.target.value) })} />
          </div>
          <h4 className="pt-2 font-bold">Referral wallet transfers</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Minimum transfer (USD)" value={s.minTransfer} onChange={(e) => set('minTransfer', n(e.target.value))} />
            <Input label="Member's own min. qualifying investment (USD)" value={s.ownQualifyingInvestment} onChange={(e) => set('ownQualifyingInvestment', n(e.target.value))} />
          </div>
          <Checkbox checked={s.requireOwnDeposit !== false} onChange={(v) => set('requireOwnDeposit', v)} label="Require the member to have deposited their own funds" />
          <Checkbox checked={!!s.dualApproval} onChange={(v) => set('dualApproval', v)} label="Optional dual approval for terms changes (only when another authorised admin exists)" />
        </section>
        <section className="card card-pad space-y-3">
          <h3 className="text-lg font-bold">Milestone tiers</h3>
          <p className="text-xs text-sand-500">Based on verified, qualified referrals.</p>
          {s.tiers.map((t, i) => (
            <div key={i} className="grid grid-cols-3 gap-2">
              <Input value={t.name} onChange={(e) => setTier(i, 'name', e.target.value)} aria-label="Tier name" />
              <Input value={t.threshold} onChange={(e) => setTier(i, 'threshold', n(e.target.value))} aria-label="Threshold" />
              <Input value={t.reward ?? ''} placeholder="Reward USD" onChange={(e) => setTier(i, 'reward', n(e.target.value))} aria-label="Reward" />
            </div>
          ))}
          <button className="btn-ghost btn-sm" onClick={() => set('tiers', [...s.tiers, { name: 'New tier', threshold: 500, reward: 0 }])}>Add tier</button>
        </section>
      </div>
      {isSuper && <button className="btn-gold" onClick={save} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Save className="h-4 w-4" />}Save settings</button>}
      {modal && <AdminActionModal open onClose={() => setModal(null)} onDone={reload}
        title={{ pause: 'Pause programme', activate: 'Reopen programme', schedule: 'Schedule activation / closure' }[modal]} endpoint={`/admin/referrals/programme/${modal}`}
        fields={modal === 'schedule' ? [{ key: 'activateAt', label: 'Activate at', type: 'datetime' }, { key: 'closeAt', label: 'Close at', type: 'datetime' }] : [
          { key: 'message', label: 'Message to members', type: 'textarea' },
          { key: 'channels', label: 'Channels', type: 'select', options: [{ value: 'in_app', label: 'In-app' }, { value: 'in_app,email', label: 'In-app + email' }, { value: 'in_app,email,push', label: 'In-app + email + push' }, { value: 'none', label: 'Don’t notify' }], default: 'in_app' },
          { key: 'audience', label: 'Audience', type: 'select', options: [{ value: 'participants', label: 'Members who accepted referral terms' }, { value: 'all', label: 'All members' }], default: 'participants' }]} />}
    </div>
  );
}

function Terms() {
  const toast = useToast();
  const { isSuper } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/referrals/terms'), []);
  const [text, setText] = useState('');
  const [material, setMaterial] = useState(true);
  useEffect(() => { if (data?.current) setText(data.current.text); }, [data]);
  const publish = async () => { try { await api.post('/admin/referrals/terms', { text, material }); toast.success('New terms version published'); reload(); } catch (e) { toast.error(e); } };
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="card card-pad space-y-3">
        <p className="text-sm text-sand-400">Current version: v{data?.current?.version} · published {formatDateTime(data?.current?.publishedAt)} · accepted by {data?.current?.acceptances ?? 0} members</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} className="[&_textarea]:min-h-[320px]" />
        <Checkbox checked={material} onChange={setMaterial} label="Material change — members must accept again before sharing links" />
        {isSuper && <button className="btn-gold" onClick={publish}>Publish new version</button>}
      </div>
    </AsyncBlock>
  );
}

function Bonuses() {
  const { isSuper } = useAuth();
  const [act, setAct] = useState(null);
  const [rk, setRk] = useState(0);
  return (
    <>
      <AdminTable endpoint="/admin/referrals/bonuses" refreshKey={rk} filters={[{ key: 'status', label: 'Status', options: [['pending', 'Pending'], ['eligible', 'Eligible'], ['transferred', 'Transferred'], ['expired', 'Expired'], ['reversed', 'Reversed'], ['rejected', 'Rejected']] }]}
        columns={[
          { key: 'r', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> }, { key: 'u', label: 'Referrer', render: (r) => `@${r.referrerUsername}` },
          { key: 'f', label: 'Referred', render: (r) => `@${r.referredUsername}` }, { key: 't', label: 'Type', render: (r) => r.rewardType }, { key: 'a', label: 'Amount', render: (r) => formatMoney(r.amount) },
          { key: 'e', label: 'Expires', render: (r) => formatDate(r.expiresAt) }, { key: 's', label: 'Status', render: (r) => <span className="flex gap-1"><StatusBadge status={r.status} />{r.flagged && <StatusBadge status="flagged" />}</span> },
          { key: 'x', label: '', render: (r) => isSuper && <span className="flex gap-1">{['pending', 'eligible'].includes(r.status) && <button className="btn-ghost btn-sm" onClick={() => setAct({ r, a: 'extend' })}>Extend</button>}{['pending', 'eligible'].includes(r.status) && <button className="btn-ghost btn-sm text-loss" onClick={() => setAct({ r, a: 'reverse' })}>Reverse</button>}</span> },
        ]} />
      {act && <AdminActionModal open onClose={() => setAct(null)} onDone={() => setRk((k) => k + 1)} requirePassword={act.a === 'reverse'} danger={act.a === 'reverse'}
        title={act.a === 'extend' ? 'Extend bonus expiry' : 'Reverse untransferred bonus'} endpoint={`/admin/referrals/bonuses/${act.r._id}/${act.a}`}
        fields={act.a === 'extend' ? [{ key: 'newExpiry', label: 'New expiry date', type: 'date', required: true }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }] : [{ key: 'reason', label: 'Reason (member sees a general explanation)', type: 'textarea', required: true }]} />}
    </>
  );
}

function Fraud() {
  const { isSuper, can } = useAuth();
  const [act, setAct] = useState(null);
  const [rk, setRk] = useState(0);
  return (
    <>
      <AdminTable endpoint="/admin/referrals/flags" refreshKey={rk} filters={[{ key: 'status', label: 'Status', options: [['open', 'Open'], ['findings_submitted', 'Findings submitted'], ['decided', 'Decided']] }]}
        columns={[
          { key: 'u', label: 'Member', render: (r) => `@${r.username}` }, { key: 'sig', label: 'Signals', wrap: true, render: (r) => r.signals.join(', ') }, { key: 'b', label: 'Bonuses affected', render: (r) => formatMoney(r.amountAtRisk) },
          { key: 'd', label: 'Flagged', render: (r) => formatDateTime(r.createdAt) }, { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> }, { key: 'f', label: 'Findings', wrap: true, render: (r) => <span className="text-xs text-sand-400">{r.findings || '—'}</span> },
          { key: 'x', label: '', render: (r) => r.status !== 'decided' && <span className="flex gap-1">{(isSuper || can('referrals.investigate')) && <button className="btn-ghost btn-sm" onClick={() => setAct({ r, a: 'findings' })}>Findings</button>}{isSuper && <button className="btn-gold btn-sm" onClick={() => setAct({ r, a: 'decide' })}>Decide</button>}</span> },
        ]} />
      {act && <AdminActionModal open onClose={() => setAct(null)} onDone={() => setRk((k) => k + 1)} requirePassword={act.a === 'decide'} title={act.a === 'findings' ? 'Submit findings' : 'Final decision'} endpoint={`/admin/referrals/flags/${act.r._id}/${act.a}`}
        description={act.a === 'decide' ? 'Confirmed fraud automatically reverses untransferred bonuses. Already-transferred rewards stay flagged for authorised recovery.' : undefined}
        fields={act.a === 'findings' ? [{ key: 'findings', label: 'Findings', type: 'textarea', required: true }, { key: 'evidence', label: 'Evidence', type: 'files' }] : [
          { key: 'decision', label: 'Decision', type: 'select', options: [{ value: 'cleared', label: 'Cleared — no fraud' }, { value: 'confirmed', label: 'Fraud / policy violation confirmed' }], default: 'cleared' }, { key: 'note', label: 'Decision note', type: 'textarea', required: true }]} />}
    </>
  );
}

function Analytics() {
  const { isSuper } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/referrals/analytics'), []);
  const a = data?.analytics || {};
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      {isSuper && <div className="mb-4 flex justify-end"><button className="btn-outline btn-sm" onClick={() => api.download('/admin/referrals/analytics/export', {}, 'referral-report.csv').catch((e) => toast.error(e))}><Download className="h-4 w-4" />Export (Super Admin)</button></div>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total referrals" value={a.total ?? 0} /><StatCard label="Qualified" tone="green" value={a.qualified ?? 0} /><StatCard label="Conversion" value={`${(a.conversionRate ?? 0).toFixed(1)}%`} />
        <StatCard label="Outstanding liability" tone="red" value={formatMoney(a.liability)} /><StatCard label="Pending bonuses" value={formatMoney(a.pending)} /><StatCard label="Awarded" tone="green" value={formatMoney(a.awarded)} />
        <StatCard label="Reversed" tone="red" value={formatMoney(a.reversed)} /><StatCard label="Expired" value={formatMoney(a.expired)} /><StatCard label="Fraud flags (confirmed / cleared)" value={`${a.fraudConfirmed ?? 0} / ${a.fraudCleared ?? 0}`} />
      </div>
    </AsyncBlock>
  );
}

export default function AdminReferrals() {
  const [tab, setTab] = useState('settings');
  return (
    <div>
      <PageHeader icon={Gift} title="Referral programme" />
      <Tabs className="mb-5 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'settings', label: 'Settings' }, { value: 'terms', label: 'Terms' }, { value: 'bonuses', label: 'Bonuses' }, { value: 'fraud', label: 'Fraud flags' }, { value: 'analytics', label: 'Analytics' }]} />
      {tab === 'settings' && <Settings />}{tab === 'terms' && <Terms />}{tab === 'bonuses' && <Bonuses />}{tab === 'fraud' && <Fraud />}{tab === 'analytics' && <Analytics />}
    </div>
  );
}
