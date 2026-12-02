import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { formatDateTime, formatMoney } from '../../../utils/format.js';

/** Cancellation requests made after the 48-hour cooling-off period — reviewed manually by Super Admin. */
export default function AdminCancellations() {
  const { isSuper } = useAuth();
  const [act, setAct] = useState(null);
  const [rk, setRk] = useState(0);
  return (
    <div>
      <PageHeader icon={Undo2} title="Cancellation requests" subtitle="Requests outside the 48-hour cooling-off period." />
      <AdminTable endpoint="/admin/investments/cancellations" refreshKey={rk} filters={[{ key: 'status', label: 'Status', options: [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']] }]}
        columns={[
          { key: 'ref', label: 'Investment', render: (r) => <span className="font-mono text-xs">{r.investmentReference}</span> }, { key: 'u', label: 'Member', render: (r) => `@${r.username}` },
          { key: 'c', label: 'Campaign', render: (r) => r.campaignName }, { key: 'p', label: 'Principal', render: (r) => formatMoney(r.principal) },
          { key: 'reason', label: 'Reason', wrap: true }, { key: 'd', label: 'Requested', render: (r) => formatDateTime(r.createdAt) }, { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'a', label: '', render: (r) => isSuper && r.status === 'pending' && <span className="flex gap-1"><button className="btn-gold btn-sm" onClick={() => setAct({ r, a: 'approve' })}>Approve</button><button className="btn-ghost btn-sm" onClick={() => setAct({ r, a: 'reject' })}>Reject</button></span> },
        ]} />
      {act && <AdminActionModal open onClose={() => setAct(null)} title={act.a === 'approve' ? 'Approve cancellation' : 'Reject cancellation'} danger={act.a === 'reject'} requirePassword
        endpoint={`/admin/investments/cancellations/${act.r._id}/${act.a}`} onDone={() => setRk((k) => k + 1)}
        description={act.a === 'approve' ? 'Refunds the principal (less any disclosed fee) to the member’s available balance with balanced ledger entries.' : undefined}
        fields={act.a === 'approve' ? [{ key: 'refundAmount', label: 'Refund amount (USD)', type: 'number', default: act.r.principal, required: true }, { key: 'note', label: 'Note to member', type: 'textarea' }] : [{ key: 'reason', label: 'Reason (shown to member)', type: 'textarea', required: true }]} />}
    </div>
  );
}
