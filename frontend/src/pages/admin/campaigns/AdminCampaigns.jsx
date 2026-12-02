import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layers, Plus, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import { formatDate, formatMoney } from '../../../utils/format.js';

export const CAMPAIGN_STATUSES = ['draft', 'pending_approval', 'approved', 'rejected', 'published', 'fully_subscribed', 'paused', 'completed', 'cancelled'];

export default function AdminCampaigns() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { can, isSuper } = useAuth();
  return (
    <div>
      <PageHeader icon={Layers} title="Campaigns" subtitle="Each campaign has its own accounting, agreement versions and settlement records."
        actions={(isSuper || can('campaigns.create')) && <button className="btn-gold" onClick={() => nav('/admin/campaigns/new')}><Plus className="h-4 w-4" />New campaign</button>} />
      <AdminTable endpoint="/admin/campaigns" params={{ status: params.get('status') || undefined }} onRowClick={(r) => nav(`/admin/campaigns/${r._id}`)}
        filters={[{ key: 'status', label: 'Status', options: CAMPAIGN_STATUSES.map((s) => [s, s.replace(/_/g, ' ')]) }]}
        columns={[
          { key: 'name', label: 'Campaign', render: (r) => <span className="flex items-center gap-3"><img src={r.image} alt="" className="h-9 w-12 rounded-lg object-cover" /><span className="font-bold">{r.name}{r.flagged && <AlertTriangle className="ms-1 inline h-4 w-4 text-loss" />}</span></span> },
          { key: 'category', label: 'Category', render: (r) => r.category?.name },
          { key: 'raised', label: 'Raised / target', render: (r) => `${formatMoney(r.raised)} / ${formatMoney(r.fundingTarget)}` },
          { key: 'investors', label: 'Investors', render: (r) => r.investorCount ?? 0 },
          { key: 'return', label: 'Return', render: (r) => `${r.returnPct}%${r.returnType === 'daily' ? '/d' : ''}` },
          { key: 'closing', label: 'Closes', render: (r) => formatDate(r.closingDate) },
          { key: 'status', label: 'Status', render: (r) => <span className="flex gap-1"><StatusBadge status={r.status} />{r.pendingChange && <span className="chip border border-gold-500/40 text-gold-300">Change pending</span>}</span> },
        ]} />
    </div>
  );
}
