import { FileClock } from 'lucide-react';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import { formatDateTime } from '../../../utils/format.js';

export default function AdminKycAccess() {
  return (
    <div>
      <PageHeader icon={FileClock} title="KYC access history" subtitle="Every view or download of an identity document." />
      <AdminTable endpoint="/admin/kyc/access-logs" filters={[{ key: 'action', label: 'Action', options: [['view', 'View'], ['download', 'Download']] }, { key: 'from', type: 'date', label: 'From' }, { key: 'to', type: 'date', label: 'To' }]}
        columns={[
          { key: 'at', label: 'When', render: (r) => formatDateTime(r.createdAt) }, { key: 'admin', label: 'Administrator', render: (r) => r.adminName }, { key: 'member', label: 'Member', render: (r) => `@${r.memberUsername}` },
          { key: 'doc', label: 'Document', render: (r) => r.documentLabel }, { key: 'action', label: 'Action', render: (r) => <span className="capitalize">{r.action}</span> }, { key: 'ip', label: 'IP' }, { key: 'device', label: 'Device', wrap: true },
        ]} />
    </div>
  );
}
