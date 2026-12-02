import { useState } from 'react';
import { Activity, RotateCw } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, StatCard, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import AdminTable from '../../../components/admin/AdminTable.jsx';
import WidgetCard from '../../../components/dashboard/widgets/WidgetCard.jsx';
import { Lines } from '../../../components/charts/ChartKit.jsx';
import { formatDateTime } from '../../../utils/format.js';
import AsyncButton from '../../../components/ui/AsyncButton.jsx';

const SEV = { critical: 'text-loss', error: 'text-loss', warning: 'text-gold-300', info: 'text-sky-300' };

function Health() {
  const { data, loading, error, reload } = useApi(() => api.get('/admin/monitoring/health'), []);
  const h = data || {};
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="API p95 response" value={`${h.p95Ms ?? '—'} ms`} /><StatCard label="Error rate (24h)" tone={h.errorRate > 1 ? 'red' : 'green'} value={`${(h.errorRate ?? 0).toFixed(2)}%`} />
        <StatCard label="DB slow queries (24h)" value={h.slowQueries ?? 0} /><StatCard label="Failed financial tx (24h)" tone={h.failedFinancial ? 'red' : 'green'} value={h.failedFinancial ?? 0} />
        <StatCard label="Email delivery" value={`${(h.emailSuccess ?? 0).toFixed(1)}%`} /><StatCard label="Push delivery" value={`${(h.pushSuccess ?? 0).toFixed(1)}%`} />
        <StatCard label="Upload failures (24h)" value={h.uploadFailures ?? 0} /><StatCard label="Database" tone={h.db === 'ok' ? 'green' : 'red'} value={h.db || '—'} />
      </div>
      <div className="mt-5"><WidgetCard title="Response time (ms)"><Lines money={false} data={h.series} series={[{ key: 'p50', name: 'p50', color: '#3ecf8e' }, { key: 'p95', name: 'p95' }]} /></WidgetCard></div>
    </AsyncBlock>
  );
}

export default function AdminMonitoring() {
  const toast = useToast();
  const [tab, setTab] = useState('health');
  const [open, setOpen] = useState(null);
  const [rk, setRk] = useState(0);
  const retry = async (r, e) => { e.stopPropagation(); try { await api.post(`/admin/notifications/deliveries/${r._id}/retry`); toast.success('Retry queued'); setRk((k) => k + 1); } catch (er) { toast.error(er); } };
  return (
    <div>
      <PageHeader icon={Activity} title="Monitoring" subtitle="Passwords, codes, recovery codes and identity documents are never logged." />
      <Tabs className="mb-4 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'health', label: 'Health' }, { value: 'errors', label: 'Errors' }, { value: 'deliveries', label: 'Notification delivery' }]} />
      {tab === 'health' && <Health />}
      {tab === 'errors' && <AdminTable endpoint="/admin/monitoring/errors" onRowClick={setOpen}
        filters={[{ key: 'source', label: 'Source', options: [['frontend', 'Frontend'], ['backend', 'Backend'], ['api', 'External API'], ['financial', 'Financial'], ['storage', 'Storage'], ['email', 'Email'], ['push', 'Push']] }, { key: 'severity', label: 'Severity', options: [['critical', 'Critical'], ['error', 'Error'], ['warning', 'Warning'], ['info', 'Info']] }]}
        columns={[{ key: 'at', label: 'When', render: (r) => formatDateTime(r.createdAt) }, { key: 'sev', label: 'Severity', render: (r) => <span className={`font-bold uppercase ${SEV[r.severity]}`}>{r.severity}</span> }, { key: 'source', label: 'Source' },
          { key: 'msg', label: 'Message', wrap: true, render: (r) => <span className="text-xs">{r.message}</span> }, { key: 'count', label: 'Count', render: (r) => r.count ?? 1 }, { key: 'path', label: 'Path', render: (r) => <span className="font-mono text-xs">{r.path}</span> }]} />}
      {tab === 'deliveries' && <AdminTable endpoint="/admin/notifications/deliveries" refreshKey={rk}
        filters={[{ key: 'channel', label: 'Channel', options: [['email', 'Email'], ['push', 'Push'], ['in_app', 'In-app']] }, { key: 'status', label: 'Status', options: [['sent', 'Sent'], ['failed', 'Failed'], ['queued', 'Queued']] }]}
        columns={[{ key: 'at', label: 'When', render: (r) => formatDateTime(r.createdAt) }, { key: 'ch', label: 'Channel', render: (r) => r.channel }, { key: 'to', label: 'Recipient', render: (r) => r.recipientLabel }, { key: 'tpl', label: 'Template', render: (r) => r.template },
          { key: 'att', label: 'Attempts', render: (r) => r.attempts }, { key: 'err', label: 'Error', wrap: true, render: (r) => <span className="text-xs text-loss">{r.lastError}</span> }, { key: 's', label: 'Status', render: (r) => <StatusBadge status={r.status === 'sent' ? 'completed' : r.status === 'failed' ? 'failed' : 'pending'} /> },
          { key: 'x', label: '', render: (r) => r.status === 'failed' && <AsyncButton className="btn-ghost btn-sm" onClick={(e) => retry(r, e)}><RotateCw className="h-4 w-4" />Retry</AsyncButton> }]} />}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.message} size="lg"><pre className="max-h-96 overflow-auto rounded-xl bg-ink-950 p-3 text-xs">{open?.stack || JSON.stringify(open?.context, null, 2)}</pre></Modal>
    </div>
  );
}
