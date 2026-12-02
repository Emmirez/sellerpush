import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flag, Trash2 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { CopyButton, PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import { formatDate } from '../../../utils/format.js';

/** Reports are confidential. Removing one only hides it from your list; the case record is retained. */
export default function MyReportsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { data, setData, loading, error, reload } = useApi(() => api.get('/reports'), []);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/reports/${del._id}`); setData((d) => ({ reports: d.reports.filter((r) => r._id !== del._id) })); setDel(null); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader icon={Flag} title={t('nav.myReports')} subtitle={t('reports.subtitle')} />
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.reports?.length} emptyProps={{ icon: Flag, title: t('reports.empty') }}>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>{t('reports.reference')}</th><th>{t('reports.member')}</th><th>{t('reports.category')}</th><th>{t('reports.submitted')}</th><th>{t('reports.status')}</th><th>{t('reports.decision')}</th><th /></tr></thead>
            <tbody>
              {data?.reports?.map((r) => (
                <tr key={r._id}>
                  <td><span className="flex items-center gap-1 font-mono text-xs">{r.reference}<CopyButton text={r.reference} /></span></td>
                  <td>@{r.reportedUsername}</td><td className="capitalize">{t(`reports.cat${{ fraud: 'Fraud', harassment: 'Harassment', impersonation: 'Impersonation', suspicious_activity: 'Suspicious', misconduct: 'Misconduct' }[r.category] || ''}`, { defaultValue: r.category.replace(/_/g, ' ') })}</td><td>{formatDate(r.createdAt, i18n.language)}</td>
                  <td><StatusBadge status={r.status} /></td><td className="whitespace-normal text-sm text-sand-300">{r.decisionLabel || '—'}{r.infoRequest && <p className="text-xs text-gold-300">{t('reports.infoRequested', { text: r.infoRequest })}</p>}</td>
                  <td><button className="rounded-lg p-1.5 text-sand-500 hover:text-loss" onClick={() => setDel(r)} aria-label={t('reports.removeFromList')}><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AsyncBlock>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} title={t('reports.removeTitle')} message={t('reports.removeMessage')} />
    </div>
  );
}
