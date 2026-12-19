import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { CopyButton, PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import CampaignActions from '../../../components/admin/campaign/CampaignActions.jsx';
import CampaignAccounting from '../../../components/admin/campaign/CampaignAccounting.jsx';
import CampaignSettlements from '../../../components/admin/campaign/CampaignSettlements.jsx';
import { formatDateTime, formatMoney } from '../../../utils/format.js';
import CampaignPerformance from '../../../components/admin/campaign/CampaignPerformance.jsx';
import BackLink from '../../../components/ui/BackLink.jsx';

export default function AdminCampaignDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useApi(() => api.get(`/admin/campaigns/${id}`), [id]);
  const [tab, setTab] = useState('overview');
  const c = data?.campaign;
  return (
    <div>
    <BackLink to="/admin/campaigns" className="mb-5">Campaigns</BackLink>  
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!c}>
        {c && (
          <>
          <PageHeader icon={Layers} title={c.name} subtitle={c.category?.name} actions={<><CopyButton text={`${window.location.origin}/c/${c._id}`} label="Copy share link" className="btn-outline btn-sm" /><StatusBadge status={c.status} /></>} />  
            <Tabs className="mb-5 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'investors', label: 'Investors' }, { value: 'accounting', label: 'Accounting' }, { value: 'performance', label: 'Performance' }, { value: 'settlements', label: 'Settlements' }, { value: 'history', label: 'History' }]} />
            {tab === 'overview' && <CampaignActions campaign={c} onChanged={reload} />}
            {tab === 'investors' && (
              <AdminTable endpoint={`/admin/campaigns/${id}/investments`} columns={[
                { key: 'ref', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> }, { key: 'u', label: 'Member', render: (r) => `@${r.username}` },
                { key: 'p', label: 'Principal', render: (r) => formatMoney(r.principal) }, { key: 'e', label: 'Expected profit', render: (r) => formatMoney(r.expectedProfit) },
                { key: 'v', label: 'Agreement', render: (r) => `v${r.agreementVersion}` }, { key: 'd', label: 'Invested', render: (r) => formatDateTime(r.createdAt) }, { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              ]} />
            )}
            {tab === 'accounting' && <CampaignAccounting campaignId={id} />}
            {tab === 'performance' && <CampaignPerformance campaignId={id} />} 
            {tab === 'settlements' && <CampaignSettlements campaignId={id} />}
            {tab === 'history' && (
              <ol className="card card-pad space-y-3">{(data.history || []).map((h) => <li key={h._id} className="border-s-2 border-gold-500/30 ps-3 text-sm"><p className="font-bold">{h.action}</p><p className="text-sand-400">{h.note}</p><p className="text-xs text-sand-500">{h.by} · {formatDateTime(h.at)}</p></li>)}</ol>
            )}
          </>
        )}
      </AsyncBlock>
    </div>
  );
}
