import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Scale, Trash2 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { CopyButton, PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import StatusBadge from '../../../components/ui/StatusBadge.jsx';
import { formatDateTime } from '../../../utils/format.js';

export default function DisputesPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { data, setData, loading, error, reload } = useApi(() => api.get('/disputes'), []);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/disputes/${del._id}`); setData((d) => ({ disputes: d.disputes.filter((x) => x._id !== del._id) })); setDel(null); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader icon={Scale} title={t('nav.disputes')} subtitle={t('disputes.subtitle')} />
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.disputes?.length} emptyProps={{ icon: Scale, title: t('disputes.empty') }}>
        <div className="space-y-3">
          {data?.disputes?.map((d) => (
            <div key={d._id} className="card card-pad">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1 font-mono text-sm">{d.reference}<CopyButton text={d.reference} /></span><StatusBadge status={d.status} />
                <button className="ms-auto rounded-lg p-1.5 text-sand-500 hover:text-loss" onClick={() => setDel(d)} aria-label={t('disputes.removeFromView')}><Trash2 className="h-4 w-4" /></button>
              </div>
              <p className="mt-2 text-sm text-sand-300">{t('disputes.transaction')} <span className="font-mono">{d.transactionReference}</span> · {d.reasonLabel}</p>
              <p className="mt-1 text-sm text-sand-400">{d.description}</p>
              {d.infoRequest && <p className="mt-2 rounded-xl bg-gold-500/10 p-3 text-sm text-gold-200">{t('disputes.infoRequested', { text: d.infoRequest })}</p>}
              {d.decision && <p className="mt-2 rounded-xl bg-profit/10 p-3 text-sm">{t('disputes.decision', { text: d.decision })}</p>}
              <ol className="mt-3 space-y-1 border-s border-white/10 ps-4 text-xs text-sand-500">
                {(d.timeline || []).map((ev, i) => <li key={i}>{ev.label} · {formatDateTime(ev.at, i18n.language)}</li>)}
              </ol>
            </div>
          ))}
        </div>
      </AsyncBlock>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} title={t('disputes.removeTitle')} message={t('disputes.removeMessage')} />
    </div>
  );
}
