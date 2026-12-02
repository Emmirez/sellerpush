import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Ban, Crown, KeyRound, MonitorSmartphone, ShieldAlert, ShieldOff, Trash2, TriangleAlert, User, UserCheck, Wallet } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { Avatar, KV, PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { countryName } from '../../../data/countries.js';
import { formatDate, formatDateTime, formatMoney } from '../../../utils/format.js';
import { kindLabel } from '../../../components/money/txMeta.js';
import BackLink from '../../../components/ui/BackLink.jsx';
import AsyncButton from '../../../components/ui/AsyncButton.jsx';

export const RESTRICTIONS = [
  ['block_withdrawals', 'Block withdrawals'], ['block_deposits', 'Block deposits'], ['block_investments', 'Block new investments'], ['block_transfers', 'Block transfers'],
  ['block_referral_transfers', 'Block referral bonus transfers'], ['block_upgrades', 'Block upgrades'], ['block_integrations', 'Block integrations'], ['suspend_login', 'Suspend login'],
];
const ONBOARD = { market: 'Market', objective: 'Objective', businessModel: 'Business model', budget: 'Budget' };

export default function AdminMemberDetail() {
  const { id } = useParams();
  const { isSuper, can } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get(`/admin/members/${id}`), [id]);
  const [tab, setTab] = useState('profile');
  const [modal, setModal] = useState(null);
  const m = data?.member;
  // Opened from an upgrade request in Support: open "Activate plan" with the plan and note filled in.
  const [params, setParams] = useSearchParams();
  const prePlan = params.get('activatePlan');
  const preNote = params.get('note') || '';
  useEffect(() => { if (prePlan && data) setModal('subscription'); }, [prePlan, data]);

  const liftRestriction = async (r) => { try { await api.post(`/admin/members/${id}/restrictions/${r._id}/lift`, {}); toast.success('Restriction lifted'); reload(); } catch (e) { toast.error(e); } };

  const M = {
    restrict: { title: 'Apply restriction', fields: [{ key: 'type', label: 'Restriction', type: 'select', options: RESTRICTIONS.map(([value, label]) => ({ value, label })), default: 'block_withdrawals' }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }, { key: 'until', label: 'Until (blank = until lifted)', type: 'date' }], endpoint: 'restrictions' },
    warn: { title: 'Issue formal warning', fields: [{ key: 'reason', label: 'Reason', type: 'textarea', required: true }, { key: 'correctiveAction', label: 'Required corrective action', type: 'textarea', required: true }, { key: 'deadline', label: 'Deadline', type: 'date' }], endpoint: 'warnings' },
    suspend: { title: 'Suspend account', danger: true, description: 'Member can still sign in, view permitted records and contact Support. Email and in-app notice is sent with a general message.', fields: [{ key: 'type', label: 'Type', type: 'select', options: [{ value: 'temporary', label: 'Temporary' }, ...(isSuper ? [{ value: 'permanent', label: 'Permanent (Super Admin)' }] : [])], default: 'temporary' }, { key: 'until', label: 'Ends on (temporary)', type: 'date' }, { key: 'reason', label: 'Internal reason', type: 'textarea', required: true }], endpoint: 'suspend' },
    reinstate: { title: 'Reinstate account', fields: [{ key: 'note', label: 'Decision note', type: 'textarea', required: true }], endpoint: 'reinstate' },
    limit: { title: 'Investment limit exception', fields: [{ key: 'maxActiveInvestment', label: 'Max total active investment (USD, blank = global default)', type: 'number', default: m?.limits?.maxActiveInvestment ?? '' }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }], endpoint: 'investment-limit' },
    referral: { title: 'Referral exceptions', fields: [{ key: 'minQualifyingInvestment', label: 'Personal qualifying investment override (USD)', type: 'number', default: m?.referralExceptions?.minQualifyingInvestment ?? '' }, { key: 'rewardCap', label: 'Personal reward cap (USD)', type: 'number', default: m?.referralExceptions?.rewardCap ?? '' }, { key: 'waiveDepositRequirement', label: 'Waive own-deposit requirement', type: 'checkbox', default: !!m?.referralExceptions?.waiveDepositRequirement }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }], endpoint: 'referral-exceptions' },
    subscription: { title: 'Activate seller tools plan', description: `Available balance: ${formatMoney(m?.wallet?.available)}. The agreed fee is deducted from available balance with ledger entries.`, password: true, fields: [{ key: 'planId', label: 'Plan', type: 'select', options: (data?.plans || []).map((p) => ({ value: p._id, label: `${p.name} — ${formatMoney(p.priceUsd)}` })), required: true, default: prePlan || '' }, { key: 'agreedPriceUsd', label: 'Agreed fee (USD, blank = plan price)', type: 'number' }, { key: 'agreementNote', label: 'How the member agreed (chat/email reference)', required: true, default: preNote }], endpoint: 'subscriptions' },
    reset2fa: { title: 'Reset two-factor authentication', danger: true, description: 'Only after Support has verified identity manually. Super Admin gives final approval.', fields: [{ key: 'verificationNote', label: 'Identity verification record', type: 'textarea', required: true }], endpoint: '2fa-reset' },
    deviceApprove: { title: 'Approve alternative device verification', description: 'For members who cannot receive email codes, after manual identity verification.', fields: [{ key: 'deviceName', label: 'Device / browser description', required: true }, { key: 'verificationNote', label: 'Identity verification record', type: 'textarea', required: true }], endpoint: 'device-approvals' },
    deletion: { title: 'Process deletion request', danger: true, password: true, description: 'Obligations must be resolved first. Legally retained financial/audit records stay; other personal data is deleted or anonymised.', fields: [{ key: 'decision', label: 'Decision', type: 'select', options: [{ value: 'approve', label: 'Approve and anonymise' }, { value: 'reject', label: 'Reject' }], default: 'approve' }, { key: 'note', label: 'Note', type: 'textarea', required: true }], endpoint: 'deletion' },
    reactivate: { title: 'Reactivate account', fields: [{ key: 'verificationNote', label: 'Verification record', type: 'textarea', required: true }], endpoint: 'reactivate' },
    removeAvatar: { title: 'Remove profile picture', danger: true, description: 'Restores the default avatar. The member is told the reason; the reporter is never identified.', fields: [{ key: 'reason', label: 'Reason shown to member', type: 'textarea', required: true }], endpoint: 'avatar-removal' },
  };
  const mm = modal && M[modal];

  return (
    <div>
    <BackLink to="/admin/members" className="mb-5">Members</BackLink>  
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!m}>
        {m && (
          <>
            <PageHeader title={m.name} subtitle={`@${m.username} · ${m.sellerPushId} · ${m.email}`} actions={<StatusBadge status={m.status} />} />
            <div className="mb-5 flex flex-wrap gap-2">
              {(isSuper || can('members.manage')) && <>
                <button className="btn-outline btn-sm" onClick={() => setModal('restrict')}><Ban className="h-4 w-4" />Restrict</button>
                <button className="btn-outline btn-sm" onClick={() => setModal('warn')}><TriangleAlert className="h-4 w-4" />Warn</button>
                {m.status !== 'suspended' ? <button className="btn-danger btn-sm" onClick={() => setModal('suspend')}><ShieldAlert className="h-4 w-4" />Suspend</button> : (isSuper || m.suspension?.type !== 'permanent') && <button className="btn-gold btn-sm" onClick={() => setModal('reinstate')}><UserCheck className="h-4 w-4" />Reinstate</button>}
              </>}
              {isSuper && <>
                <button className="btn-outline btn-sm" onClick={() => setModal('limit')}><Wallet className="h-4 w-4" />Investment limit</button>
                <button className="btn-outline btn-sm" onClick={() => setModal('referral')}>Referral exceptions</button>
                <button className="btn-outline btn-sm" onClick={() => setModal('reset2fa')}><ShieldOff className="h-4 w-4" />Reset 2FA</button>
                {m.status === 'deactivated' && <button className="btn-gold btn-sm" onClick={() => setModal('reactivate')}>Reactivate</button>}
                {m.deletionRequest?.status === 'pending' && <button className="btn-danger btn-sm" onClick={() => setModal('deletion')}><Trash2 className="h-4 w-4" />Deletion request</button>}
                {m.avatarUrl && <button className="btn-ghost btn-sm" onClick={() => setModal('removeAvatar')}>Remove picture{m.avatarReports ? ` (${m.avatarReports} reports)` : ''}</button>}
              </>}
              {(isSuper || can('support.identity_verify')) && <button className="btn-outline btn-sm" onClick={() => setModal('deviceApprove')}><MonitorSmartphone className="h-4 w-4" />Approve device</button>}
              {(isSuper || can('subscriptions.manage')) && <button className="btn-outline btn-sm" onClick={() => setModal('subscription')}><Crown className="h-4 w-4" />Activate plan</button>}
            </div>
            <Tabs className="mb-5 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'profile', label: 'Profile', icon: User }, { value: 'tx', label: 'Transactions' }, { value: 'security', label: 'Security', icon: KeyRound }, { value: 'moderation', label: 'Moderation' }]} />
            {tab === 'profile' && (
              <div className="grid gap-5 lg:grid-cols-3">
                <div className="card card-pad"><div className="mb-3 flex justify-center"><Avatar src={m.avatarUrl} name={m.name} size={88} /></div>
                  <KV label="Country">{countryName(m.country)}</KV><KV label="Phone">{m.phone || '—'}</KV><KV label="Language">{m.preferences?.language}</KV><KV label="Currency">{m.preferences?.currency}</KV>
                  <KV label="KYC"><StatusBadge status={m.kycStatus} /></KV><KV label="2FA">{m.twoFactorEnabled ? 'On' : 'Off'}</KV><KV label="Joined">{formatDate(m.createdAt)}</KV><KV label="Referred by">{m.referredBy ? `@${m.referredBy}` : '—'}</KV>
                </div>
                <div className="card card-pad"><h3 className="mb-2 font-bold">Wallets</h3>
                  <KV label="Available">{formatMoney(m.wallet?.available)}</KV><KV label="Reserved">{formatMoney(m.wallet?.reserved)}</KV><KV label="Active investments">{formatMoney(m.wallet?.invested)}</KV><KV label="Referral">{formatMoney(m.wallet?.referral)}</KV>
                  <KV label="Investment limit">{m.limits?.maxActiveInvestment ? formatMoney(m.limits.maxActiveInvestment) : 'Global default'}</KV>
                  <KV label="Seller tools">{m.subscription?.active ? `${m.subscription.planName} until ${formatDate(m.subscription.endsAt)}` : 'Locked'}</KV>
                </div>
                <div className="card card-pad"><h3 className="mb-2 font-bold">Onboarding answers</h3>{Object.entries(ONBOARD).map(([k, l]) => <KV key={k} label={l}>{m.onboarding?.[k] || '—'}</KV>)}</div>
              </div>
            )}
            {tab === 'tx' && <AdminTable endpoint={`/admin/members/${id}/transactions`} columns={[
              { key: 'r', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> }, { key: 'k', label: 'Type', render: (r) => kindLabel(r.kind) },
              { key: 'a', label: 'Amount', render: (r) => formatMoney(r.amountUsd) }, { key: 'd', label: 'Date', render: (r) => formatDateTime(r.createdAt) }, { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> }]} />}
            {tab === 'security' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="card card-pad"><h3 className="mb-2 font-bold">Devices ({m.devices?.length || 0}/5)</h3>{(m.devices || []).map((d) => <KV key={d.id} label={d.name}>{formatDateTime(d.lastActiveAt)}</KV>)}</div>
                <div className="card card-pad"><h3 className="mb-2 font-bold">Recent security events</h3>{(data.securityEvents || []).map((e) => <KV key={e._id} label={e.type}>{formatDateTime(e.createdAt)} · {e.ip}</KV>)}</div>
              </div>
            )}
            {tab === 'moderation' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="card card-pad"><h3 className="mb-2 font-bold">Restrictions</h3>
                  {(data.restrictions || []).length ? data.restrictions.map((r) => <div key={r._id} className="flex items-center gap-2 border-b border-white/5 py-2 text-sm"><span className="flex-1">{RESTRICTIONS.find((x) => x[0] === r.type)?.[1]} — <span className="text-sand-400">{r.reason}</span>{r.until && <span className="block text-xs text-sand-500">until {formatDate(r.until)}</span>}</span>{r.active ? <AsyncButton className="btn-ghost btn-sm" onClick={() => liftRestriction(r)}>Lift</AsyncButton> : <span className="text-xs text-sand-500">lifted</span>}</div>) : <p className="text-sm text-sand-500">None</p>}
                </div>
                <div className="card card-pad"><h3 className="mb-2 font-bold">Warnings (including resolved)</h3>
                  {(data.warnings || []).map((w) => <div key={w._id} className="border-b border-white/5 py-2 text-sm"><p>{w.reason} <StatusBadge status={w.status} /></p><p className="text-xs text-sand-500">{w.correctiveAction} · {formatDate(w.createdAt)}</p>
                    {w.status === 'active' && <AsyncButton className="btn-ghost btn-sm" onClick={() => api.post(`/admin/members/${id}/warnings/${w._id}/resolve`, {}).then(reload)}>Mark resolved</AsyncButton>}</div>)}
                </div>
              </div>
            )}
          </>
        )}
      </AsyncBlock>
      {mm && <AdminActionModal open onClose={() => { setModal(null); if (prePlan) setParams({}); }} title={mm.title} description={mm.description} danger={mm.danger} fields={mm.fields} requirePassword={mm.password} endpoint={`/admin/members/${id}/${mm.endpoint}`} onDone={reload} />}
    </div>
  );
}
