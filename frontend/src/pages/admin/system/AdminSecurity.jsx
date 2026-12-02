import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, ShieldAlert } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import { RESTRICTIONS } from '../members/AdminMemberDetail.jsx';
import { formatDateTime } from '../../../utils/format.js';
import SelectControl from '../../../components/ui/Select.jsx';
import AsyncButton from '../../../components/ui/AsyncButton.jsx';

const EVENTS = [['failed_logins', 'Repeated failed logins'], ['unusual_withdrawal', 'Unusual withdrawals'], ['suspicious_transfer', 'Suspicious transfers'], ['duplicate_account', 'Duplicate accounts'], ['unusual_device', 'Unusual devices'], ['referral_fraud', 'Referral fraud']];

function Rules() {
  const toast = useToast();
  const { isSuper } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/security/rules'), []);
  const [rules, setRules] = useState({});
  useEffect(() => { if (data) setRules(data.rules || {}); }, [data]);
  const save = async () => { try { await api.put('/admin/security/rules', { rules }); toast.success('Saved'); } catch (e) { toast.error(e); } };
  const set = (k, patch) => setRules({ ...rules, [k]: { ...(rules[k] || {}), ...patch } });
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Event</th><th>Response</th><th>Restriction applied</th><th>Duration (hours)</th></tr></thead>
        <tbody>{EVENTS.map(([k, label]) => (
          <tr key={k}><td className="font-semibold">{label}</td>
            <td><div className="w-52"><SelectControl size="sm" disabled={!isSuper} value={rules[k]?.response || 'alert'} onChange={(e) => set(k, { response: e.target.value })} aria-label={`${label} response`} options={[{ value: 'alert', label: 'Alert only' }, { value: 'restrict', label: 'Temporary restriction' }, { value: 'suspend', label: 'Account suspension' }]} /></div></td>
            <td>{rules[k]?.response === 'restrict' && <div className="w-52"><SelectControl size="sm" disabled={!isSuper} value={rules[k]?.restriction || 'block_withdrawals'} onChange={(e) => set(k, { restriction: e.target.value })} aria-label="Restriction" options={RESTRICTIONS.map(([value, l]) => ({ value, label: l }))} /></div>}</td>
            <td>{rules[k]?.response !== 'alert' && <input className="input w-24 py-1.5" disabled={!isSuper} value={rules[k]?.hours ?? 24} onChange={(e) => set(k, { hours: Number(e.target.value.replace(/\D/g, '')) })} aria-label="Hours" />}</td></tr>
        ))}</tbody></table></div>
      {isSuper && <AsyncButton className="btn-gold mt-4" onClick={save}><Save className="h-4 w-4" />Save rules</AsyncButton>}
    </AsyncBlock>
  );
}

export default function AdminSecurity() {
  const [tab, setTab] = useState('alerts');
  return (
    <div>
      <PageHeader icon={ShieldAlert} title="Security & restrictions" subtitle="Every restriction is logged with reason, duration and administrator." />
      <Tabs className="mb-4 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'alerts', label: 'Suspicious activity' }, { value: 'restrictions', label: 'Active restrictions' }, { value: 'rules', label: 'Response rules' }]} />
      {tab === 'alerts' && <AdminTable endpoint="/admin/security/events" filters={[{ key: 'type', label: 'Type', options: EVENTS }, { key: 'from', type: 'date', label: 'From' }]} columns={[
        { key: 't', label: 'Event', render: (r) => EVENTS.find((e) => e[0] === r.type)?.[1] || r.type }, { key: 'u', label: 'Member', render: (r) => r.userId ? <Link className="hover:text-gold-300" to={`/admin/members/${r.userId}`}>@{r.username}</Link> : '—' },
        { key: 'd', label: 'Details', wrap: true, render: (r) => <span className="text-xs text-sand-400">{r.summary}</span> }, { key: 'resp', label: 'Response', render: (r) => r.response }, { key: 'ip', label: 'IP' }, { key: 'at', label: 'When', render: (r) => formatDateTime(r.createdAt) },
      ]} />}
      {tab === 'restrictions' && <AdminTable endpoint="/admin/security/restrictions" params={{ active: 1 }} columns={[
        { key: 'u', label: 'Member', render: (r) => <Link className="hover:text-gold-300" to={`/admin/members/${r.userId}`}>@{r.username}</Link> }, { key: 't', label: 'Restriction', render: (r) => RESTRICTIONS.find((x) => x[0] === r.type)?.[1] },
        { key: 'reason', label: 'Reason', wrap: true }, { key: 'until', label: 'Until', render: (r) => (r.until ? formatDateTime(r.until) : 'Until lifted') }, { key: 'by', label: 'By', render: (r) => r.byName || 'Automatic' }, { key: 's', label: 'Status', render: () => <StatusBadge status="active" /> },
      ]} />}
      {tab === 'rules' && <Rules />}
    </div>
  );
}
