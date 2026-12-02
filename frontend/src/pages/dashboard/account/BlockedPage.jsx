import { useState } from 'react';
import { Ban } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { Avatar, PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import { useTranslation } from 'react-i18next';

/** Blocking is private; the other member is never notified (spec §8). */
export default function BlockedPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, setData, loading, error, reload } = useApi(() => api.get('/account/blocks'), []);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const unblock = async () => {
    setBusy(true);
    try { await api.del(`/account/blocks/${target.userId}`); setData((d) => ({ blocks: d.blocks.filter((b) => b.userId !== target.userId) })); setTarget(null); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader icon={Ban} title={t('nav.blocked')} subtitle={t('blocked.subtitle')} />
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.blocks?.length} emptyProps={{ icon: Ban, title: t('blocked.empty') }}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data?.blocks?.map((b) => (
            <li key={b.userId} className="card flex items-center gap-3 p-4">
              <Avatar src={b.avatarUrl} name={b.username} size={44} />
              <span className="flex-1 font-bold">@{b.username}</span>
              <button className="btn-outline btn-sm" onClick={() => setTarget(b)}>{t('blocked.unblock')}</button>
            </li>
          ))}
        </ul>
      </AsyncBlock>
      <ConfirmDialog open={!!target} onClose={() => setTarget(null)} onConfirm={unblock} busy={busy} title={t('blocked.unblockMember')} message={t('blocked.unblockConfirm', { username: target?.username })} />
    </div>
  );
}
