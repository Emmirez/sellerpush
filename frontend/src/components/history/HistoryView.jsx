import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutGrid, Rows3, Search, Trash2, Undo2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { CopyButton, Pagination, Tabs } from '../ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../ui/States.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import StatusBadge from '../ui/StatusBadge.jsx';
import TxIcon from '../money/TxIcon.jsx';
import TransactionDetail from './TransactionDetail.jsx';
import { cn } from '../../utils/format.js';
import SelectControl from '../ui/Select.jsx';

/**
 * Shared history list (spec §24): search, filters, sorting, bulk select, delete/restore, Recently Deleted (30 days),
 * table/card switch remembered on the account, 20 per page, newest first, custom date range only.
 * "Delete" hides from the member's view only — backend financial and audit records are never deleted.
 */
export default function HistoryView({ kind, columns, statuses = [], types, title }) {
  const { t, i18n } = useTranslation();
  const { user, updatePreferences } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('active');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('desc');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const view = user?.preferences?.historyView || 'table';
  const dq = useDebounce(q);

  const endpoint = kind === 'all' ? '/transactions' : `/history/${kind}`;
  const { data, loading, error, reload } = useApi(
    () => api.get(endpoint, { q: dq, status, type: type || undefined, from, to, sort, page, limit: 20, deleted: tab === 'deleted' ? 1 : undefined }),
    [endpoint, dq, status, type, from, to, sort, page, tab]
  );
  useEffect(() => { setSelected([]); }, [data]);
  useEffect(() => { setPage(1); }, [dq, status, type, from, to, sort, tab]);

  const items = data?.items || [];
  const allSelected = items.length > 0 && items.every((i) => selected.includes(i._id));
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const recordKind = kind === 'investment' ? 'investment' : 'transaction';

  const act = async (action) => {
    setBusy(true);
    try {
      if (action === 'hide') await api.post('/history/hide', { ids: selected, recordType: recordKind });
      if (action === 'restore') await api.post('/history/restore', { ids: selected, recordType: recordKind });
      if (action === 'clear') await api.post('/history/clear-deleted', { recordType: recordKind, kind: kind === 'all' ? undefined : kind });
      toast.success(t(action === 'restore' ? 'history.restored' : action === 'clear' ? 'history.cleared' : 'history.removed'));
      setConfirm(null); setSelected([]); reload();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const setView = (v) => updatePreferences({ historyView: v }).catch(() => {});

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: 'active', label: title }, { value: 'deleted', label: t('common.recentlyDeleted') }]} />
        <div className="flex gap-2">
          <button className={cn('btn-sm', view === 'table' ? 'btn-gold' : 'btn-outline')} onClick={() => setView('table')} aria-label={t('common.tableView')}><Rows3 className="h-4 w-4" /></button>
          <button className={cn('btn-sm', view === 'cards' ? 'btn-gold' : 'btn-outline')} onClick={() => setView('cards')} aria-label={t('common.cardView')}><LayoutGrid className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sand-500" />
          <input className="input ps-10" placeholder={`${t('common.search')}…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('common.search')} />
        </div>
        {types ? (
          <SelectControl value={type} onChange={(e) => setType(e.target.value)} aria-label={t('common.type')} placeholder={t('common.allTypes')} options={types.map(([value, label]) => ({ value, label: t(label, { defaultValue: label }) }))} />
        ) : null}
        <SelectControl value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('common.status')} placeholder={t('common.allStatuses')} options={statuses.map((s) => ({ value: s, label: t(`status.${s}`, { defaultValue: s.replace(/_/g, ' ') }) }))} />
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label={t('common.dateFrom')} title={t('common.dateFrom')} />
        <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} aria-label={t('common.dateTo')} title={t('common.dateTo')} />
        <SelectControl value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('common.sortBy')} options={[{ value: 'desc', label: t('common.newestFirst') }, { value: 'asc', label: t('common.oldestFirst') }]} />
      </div>

      <div className="mt-3 flex min-h-10 flex-wrap items-center gap-2">
        {selected.length > 0 && (tab === 'active' ? (
          <button className="btn-outline btn-sm" onClick={() => setConfirm('hide')}><Trash2 className="h-4 w-4" />{t('common.deleteSelected')} ({selected.length})</button>
        ) : (
          <button className="btn-outline btn-sm" onClick={() => act('restore')} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Undo2 className="h-4 w-4" />} {t('common.restore')} ({selected.length})</button>
        ))}
        {tab === 'deleted' && items.length > 0 && <button className="btn-ghost btn-sm" onClick={() => setConfirm('clear')}>{t('common.clearRecentlyDeleted')}</button>}
        {tab === 'deleted' && <span className="text-xs text-sand-500">{t('history.keptNote')}</span>}
        <span className="ms-auto text-xs text-sand-500">{t('history.records', { count: data?.total ?? 0 })}</span>
      </div>

      <div className="mt-2">
        <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!items.length} emptyProps={{ title: tab === 'deleted' ? t('history.nothingDeleted') : t('history.noRecords') }}>
          {view === 'table' ? (
            <div className="card overflow-x-auto">
              <table className="table-base">
                <thead><tr>
                  <th className="w-10"><input type="checkbox" className="accent-gold-500" checked={allSelected} onChange={() => setSelected(allSelected ? [] : items.map((i) => i._id))} aria-label={t('common.selectAll')} /></th>
                  {columns.map((c) => <th key={c.key}>{t(c.label)}</th>)}
                </tr></thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r._id} className="cursor-pointer hover:bg-white/[0.03]" onClick={() => setOpenId(r._id)}>
                      <td onClick={(e) => e.stopPropagation()}><input type="checkbox" className="accent-gold-500" checked={selected.includes(r._id)} onChange={() => toggle(r._id)} aria-label={t('history.selectRow')} /></td>
                      {columns.map((c) => (
                        <td key={c.key}>{c.key === 'reference' ? <span className="flex items-center gap-1">{c.render(r, i18n.language)}<CopyButton text={r.reference} /></span> : c.render(r, i18n.language)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((r) => (
                <div key={r._id} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(r._id)} onClick={() => setOpenId(r._id)}
                  className={cn('card cursor-pointer p-4 transition hover:border-gold-500/40', selected.includes(r._id) && 'border-gold-400')}>
                  <div className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 accent-gold-500" checked={selected.includes(r._id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(r._id)} aria-label={t('history.select')} />
                    <TxIcon kind={r.kind || kind} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2"><span className="truncate font-mono text-xs text-sand-400">{r.reference}</span><span onClick={(e) => e.stopPropagation()}><CopyButton text={r.reference} /></span></div>
                      <dl className="mt-2 space-y-1 text-sm">
                        {columns.filter((c) => !['reference', 'status'].includes(c.key)).slice(0, 4).map((c) => (
                          <div key={c.key} className="flex justify-between gap-2"><dt className="text-sand-500">{t(c.label)}</dt><dd className="text-end font-semibold">{c.render(r, i18n.language)}</dd></div>
                        ))}
                      </dl>
                      <div className="mt-2"><StatusBadge status={r.status} /></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Pagination page={data?.page} pages={data?.pages} onChange={setPage} />
        </AsyncBlock>
      </div>

      <TransactionDetail id={openId} kind={kind === 'investment' ? 'investment' : 'tx'} onClose={() => setOpenId(null)} onChanged={reload} />
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} busy={busy} danger onConfirm={() => act(confirm)}
        title={confirm === 'clear' ? t('common.clearRecentlyDeleted') : t('common.deleteSelected')}
        message={confirm === 'clear' ? t('history.clearMessage') : t('history.deleteMessage')} />
    </div>
  );
}
