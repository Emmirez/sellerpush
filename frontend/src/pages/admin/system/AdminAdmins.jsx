import { useState } from 'react';
import { Pencil, Plus, UserCog } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Input, Select } from '../../../components/ui/Field.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import { ALL_PERMISSIONS, ROLE_PRESETS } from '../../../data/adminNavigation.js';
import { formatDateTime } from '../../../utils/format.js';

/**
 * Only Super Admin creates restricted administrators. New admins verify email before access; recovery is by email
 * reset link only. Nothing depends on these accounts existing — Super Admin can do everything at launch.
 */
function AdminForm({ admin, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ name: admin?.name || '', email: admin?.email || '', roleName: admin?.adminRoleName || 'Support Admin', permissions: admin?.permissions || ROLE_PRESETS['Support Admin'], status: admin?.status || 'active' });
  const [busy, setBusy] = useState(false);
  const preset = (name) => setF({ ...f, roleName: name, permissions: ROLE_PRESETS[name] || f.permissions });
  const toggle = (p) => setF({ ...f, permissions: f.permissions.includes(p) ? f.permissions.filter((x) => x !== p) : [...f.permissions, p] });
  const save = async () => {
    setBusy(true);
    try { if (admin) await api.patch(`/admin/admins/${admin._id}`, f); else await api.post('/admin/admins', f); toast.success(admin ? 'Updated' : 'Invitation sent — they must verify their email first'); onSaved(); onClose(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} size="lg" title={admin ? 'Edit administrator' : 'New administrator'} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-gold" onClick={save} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}Save</button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input label="Email" type="email" value={f.email} disabled={!!admin} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Select label="Role" value={ROLE_PRESETS[f.roleName] ? f.roleName : 'Custom'} onChange={(e) => (e.target.value === 'Custom' ? setF({ ...f, roleName: 'Custom role' }) : preset(e.target.value))} options={[...Object.keys(ROLE_PRESETS), 'Custom'].map((r) => ({ value: r, label: r }))} />
        {!ROLE_PRESETS[f.roleName] && <Input label="Custom role name" value={f.roleName} onChange={(e) => setF({ ...f, roleName: e.target.value })} />}
        {admin && <Select label="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} options={[{ value: 'active', label: 'Active' }, { value: 'disabled', label: 'Disabled' }]} />}
      </div>
      <p className="mb-2 mt-4 text-sm font-bold">Permissions</p>
      <p className="mb-2 text-xs text-sand-500">KYC applications and identity documents remain Super Admin only, regardless of permissions.</p>
      <div className="grid max-h-72 grid-cols-1 gap-1 overflow-y-auto rounded-2xl border border-white/10 p-3 sm:grid-cols-2">
        {ALL_PERMISSIONS.map((p) => <label key={p} className="flex items-center gap-2 text-xs"><input type="checkbox" className="accent-gold-500" checked={f.permissions.includes(p)} onChange={() => toggle(p)} /><span className="font-mono">{p}</span></label>)}
      </div>
    </Modal>
  );
}

export default function AdminAdmins() {
  const { data, loading, error, reload } = useApi(() => api.get('/admin/admins'), []);
  const [edit, setEdit] = useState(null);
  return (
    <div>
      <PageHeader icon={UserCog} title="Administrators & roles" subtitle="Optional restricted administrators. Super Admin keeps full authority at all times." actions={<button className="btn-gold" onClick={() => setEdit({})}><Plus className="h-4 w-4" />New administrator</button>} />
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.admins?.length} emptyProps={{ title: 'No restricted administrators yet', text: 'You can run everything as Super Admin. Add administrators only when you need them.' }}>
        <div className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Permissions</th><th>Email verified</th><th>2FA</th><th>Last login</th><th>Status</th><th /></tr></thead>
          <tbody>{data?.admins?.map((a) => (
            <tr key={a._id}><td className="font-bold">{a.name}</td><td>{a.email}</td><td>{a.adminRoleName}</td><td>{a.permissions.length}</td><td>{a.emailVerified ? 'Yes' : 'Pending'}</td><td>{a.twoFactorEnabled ? 'On' : 'Off'}</td>
              <td>{formatDateTime(a.lastLoginAt)}</td><td><StatusBadge status={a.status} /></td><td><button className="btn-ghost btn-sm" onClick={() => setEdit(a)}><Pencil className="h-4 w-4" /></button></td></tr>
          ))}</tbody></table></div>
      </AsyncBlock>
      {edit && <AdminForm admin={edit._id ? edit : null} onClose={() => setEdit(null)} onSaved={reload} />}
    </div>
  );
}
