import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { AsyncBlock } from '../ui/States.jsx';
import { Pagination } from '../ui/Misc.jsx';
import { cn } from '../../utils/format.js';
import SelectControl from '../ui/Select.jsx';

/**
 * Generic server-paginated admin table.
 * filters: [{ key, label, options: [[value,label]] } | { key, type: 'date', label }]
 */
export default function AdminTable({ endpoint, columns, filters = [], params: extra = {}, onRowClick, rowKey = '_id', dataKey = 'items', searchable = true, refreshKey, empty = 'Nothing to show', selectable, selected, onSelect }) {
  const [q, setQ] = useState('');
  const [vals, setVals] = useState({});
  const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const { data, loading, error, reload } = useApi(() => api.get(endpoint, { q: dq || undefined, page, limit: 25, ...vals, ...extra }), [endpoint, dq, page, JSON.stringify(vals), JSON.stringify(extra), refreshKey]);
  useEffect(() => { setPage(1); }, [dq, JSON.stringify(vals)]);
  const rows = data?.[dataKey] || [];
  const allSel = selectable && rows.length > 0 && rows.every((r) => selected?.includes(r[rowKey]));

  return (
    <div>
      {(searchable || filters.length > 0) && (
        <div className="mb-3 flex flex-wrap gap-2">
          {searchable && (
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sand-500" />
              <input className="input ps-10" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
            </div>
          )}
          {filters.map((f) => (f.type === 'date' ? (
            <input key={f.key} type="date" className="input w-auto" aria-label={f.label} title={f.label} value={vals[f.key] || ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
          ) : (
            <SelectControl key={f.key} className="w-auto min-w-[170px]" aria-label={f.label} value={vals[f.key] || ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} placeholder={`${f.label}: all`} options={f.options.map(([value, label]) => ({ value, label: String(label).charAt(0).toUpperCase() + String(label).slice(1) }))} />
          )))}
        </div>
      )}
      <AsyncBlock loading={loading && !data} error={error} onRetry={reload} empty={!rows.length} emptyProps={{ title: empty }}>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr>
              {selectable && <th className="w-10"><input type="checkbox" className="accent-gold-500" checked={allSel} onChange={() => onSelect(allSel ? [] : rows.map((r) => r[rowKey]))} aria-label="Select all" /></th>}
              {columns.map((c) => <th key={c.key}>{c.label}</th>)}
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r[rowKey]} className={cn(onRowClick && 'cursor-pointer hover:bg-white/[0.03]', loading && 'opacity-60')} onClick={() => onRowClick?.(r)}>
                  {selectable && <td onClick={(e) => e.stopPropagation()}><input type="checkbox" className="accent-gold-500" checked={selected?.includes(r[rowKey])} onChange={() => onSelect(selected.includes(r[rowKey]) ? selected.filter((x) => x !== r[rowKey]) : [...selected, r[rowKey]])} aria-label="Select" /></td>}
                  {columns.map((c) => <td key={c.key} className={c.wrap ? 'whitespace-normal' : ''}>{c.render ? c.render(r) : String(r[c.key] ?? '—')}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={data?.page} pages={data?.pages} onChange={setPage} />
      </AsyncBlock>
    </div>
  );
}
