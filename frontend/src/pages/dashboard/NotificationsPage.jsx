import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck, ShieldAlert } from 'lucide-react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useToast } from '../../context/ToastContext.jsx';
import { PageHeader, Pagination, Tabs } from '../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../components/ui/States.jsx';
import { formatDate, formatDateTime, timeAgo, cn } from '../../utils/format.js';
import AsyncButton from '../../components/ui/AsyncButton.jsx';

export default function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'all';
  const [page, setPage] = useState(1);
  const list = useApi(() => (tab === 'warnings' ? api.get('/account/warnings') : api.get('/notifications', { page, unread: tab === 'unread' ? 1 : undefined })), [tab, page]);

  const markAll = async () => { try { await api.post('/notifications/read', { all: true }); list.reload(); } catch (e) { toast.error(e); } };
  const markOne = (n) => { if (!n.read) api.post('/notifications/read', { ids: [n._id] }).catch(() => {}); };

  return (
    <div>
      <PageHeader icon={Bell} title={t('nav.notifications')} actions={tab !== 'warnings' && <AsyncButton className="btn-outline btn-sm" onClick={markAll}><CheckCheck className="h-4 w-4" />{t('notif.markAllRead')}</AsyncButton>} />
      <Tabs className="mb-5 w-fit" value={tab} onChange={(v) => { setParams({ tab: v }); setPage(1); }} tabs={[{ value: 'all', label: t('notif.all') }, { value: 'unread', label: t('notif.unread') }, { value: 'warnings', label: t('notif.warnings'), icon: ShieldAlert }]} />
      <AsyncBlock loading={list.loading} error={list.error} onRetry={list.reload} empty={tab === 'warnings' ? !list.data?.warnings?.length : !list.data?.items?.length}
        emptyProps={{ icon: tab === 'warnings' ? ShieldAlert : Bell, title: tab === 'warnings' ? t('notif.noWarnings') : t('dash.allCaughtUp') }}>
        {tab === 'warnings' ? (
          <div className="space-y-3">
            {list.data?.warnings?.map((w) => (
              <div key={w._id} className="card card-pad border-gold-500/30">
                <div className="flex items-center justify-between"><p className="text-lg font-bold">{t('notif.formalWarning')}</p><span className="chip border border-gold-500/30 text-gold-300">{t('notif.active')}</span></div>
                <p className="mt-2 text-sm"><span className="text-sand-400">{t('notif.reason')}</span> {w.reason}</p>
                <p className="text-sm"><span className="text-sand-400">{t('notif.requiredAction')}</span> {w.correctiveAction}</p>
                <p className="mt-2 text-xs text-sand-500">{t('notif.issued', { date: formatDate(w.createdAt, i18n.language) })}{w.deadline && ` · ${t('notif.deadline', { date: formatDate(w.deadline, i18n.language) })}`}</p>
              </div>
            ))}
          </div>
        ) : (
          <>
            <ul className="space-y-2">
              {list.data?.items?.map((n) => (
                <li key={n._id}>
                  <Link to={n.link || '#'} onClick={() => markOne(n)} className={cn('card flex gap-3 p-4 transition hover:border-gold-500/30', !n.read && 'border-gold-500/30 bg-gold-500/[0.04]')}>
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-gold-400')} />
                    <div className="flex-1"><p className="font-bold">{n.title}</p><p className="text-sm text-sand-400">{n.body}</p></div>
                    <time className="shrink-0 text-xs text-sand-500" title={formatDateTime(n.createdAt, i18n.language)}>{timeAgo(n.createdAt, i18n.language)}</time>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination page={list.data?.page} pages={list.data?.pages} onChange={setPage} />
          </>
        )}
      </AsyncBlock>
    </div>
  );
}
