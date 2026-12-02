import { useState } from 'react';
import { ScrollText } from 'lucide-react';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import { formatDateTime } from '../../../utils/format.js';

export default function AdminAudit() {
  const [open, setOpen] = useState(null);
  return (
    <div>
      <PageHeader icon={ScrollText} title="Audit log" subtitle="Every administrative action with before and after values, IP and device." />
      <AdminTable endpoint="/admin/audit" onRowClick={setOpen} filters={[{ key: 'area', label: 'Area', options: [['finance', 'Finance'], ['campaigns', 'Campaigns'], ['members', 'Members'], ['kyc', 'KYC'], ['cms', 'Content'], ['settings', 'Settings'], ['admins', 'Admins'], ['referrals', 'Referrals'], ['support', 'Support']] }, { key: 'from', type: 'date', label: 'From' }, { key: 'to', type: 'date', label: 'To' }]}
        columns={[
          { key: 'at', label: 'When', render: (r) => formatDateTime(r.createdAt) }, { key: 'admin', label: 'Administrator', render: (r) => r.adminName }, { key: 'action', label: 'Action', render: (r) => <span className="font-mono text-xs">{r.action}</span> },
          { key: 'target', label: 'Related', render: (r) => r.targetLabel || '—' }, { key: 'ip', label: 'IP' }, { key: 'device', label: 'Device', wrap: true, render: (r) => <span className="text-xs text-sand-500">{r.device}</span> },
        ]} />
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.action} subtitle={`${open?.adminName} · ${formatDateTime(open?.createdAt)}`} size="lg">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className="label">Before</p><pre className="max-h-80 overflow-auto rounded-xl bg-ink-950 p-3 text-xs">{JSON.stringify(open?.before ?? null, null, 2)}</pre></div>
          <div><p className="label">After</p><pre className="max-h-80 overflow-auto rounded-xl bg-ink-950 p-3 text-xs">{JSON.stringify(open?.after ?? null, null, 2)}</pre></div>
        </div>
      </Modal>
    </div>
  );
}
