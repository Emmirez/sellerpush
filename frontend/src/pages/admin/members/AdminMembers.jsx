import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { PageHeader, Avatar } from '../../../components/ui/Misc.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import { formatDate, formatMoney } from '../../../utils/format.js';

export default function AdminMembers() {
  const nav = useNavigate();
  return (
    <div>
      <PageHeader icon={Users} title="Members" subtitle="Search by name, username, email or SellerPush ID." />
      <AdminTable endpoint="/admin/members" onRowClick={(r) => nav(`/admin/members/${r._id}`)}
        filters={[{ key: 'status', label: 'Status', options: [['active', 'Active'], ['suspended', 'Suspended'], ['deactivated', 'Deactivated'], ['pending_deletion', 'Deletion requested']] },
          { key: 'kyc', label: 'KYC', options: [['not_started', 'Not started'], ['pending_review', 'Pending'], ['verified', 'Verified'], ['rejected', 'Rejected']] }, { key: 'restricted', label: 'Restrictions', options: [['1', 'Has restrictions']] }]}
        columns={[
          { key: 'name', label: 'Member', render: (r) => <span className="flex items-center gap-3"><Avatar src={r.avatarUrl} name={r.name} size={34} /><span><span className="font-bold">{r.name}</span><span className="block text-xs text-sand-500">@{r.username} · {r.sellerPushId}</span></span></span> },
          { key: 'email', label: 'Email' }, { key: 'country', label: 'Country' },
          { key: 'available', label: 'Available', render: (r) => formatMoney(r.wallet?.available) }, { key: 'invested', label: 'Invested', render: (r) => formatMoney(r.wallet?.invested) },
          { key: 'kyc', label: 'KYC', render: (r) => <StatusBadge status={r.kycStatus} /> }, { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'joined', label: 'Joined', render: (r) => formatDate(r.createdAt) },
        ]} />
    </div>
  );
}
