import { useState } from 'react';
import { ArrowDown, ArrowUp, Coins, Pencil, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Switch } from '../../../components/ui/Field.jsx';
import AdminActionModal from '../../../components/admin/AdminActionModal.jsx';
import { formatDateTime } from '../../../utils/format.js';

export default function AdminCurrencies() {
  const toast = useToast();
  const { can, isSuper } = useAuth();
  const manage = isSuper || can('currencies.manage');
  const { data, setData, loading, error, reload } = useApi(() => api.get('/admin/currencies'), []);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const list = data?.currencies || [];

  const refresh = async () => { setBusy(true); try { const r = await api.post('/admin/currencies/refresh-rates'); toast.success(r.message); reload(); } catch (e) { toast.error(e); } finally { setBusy(false); } };
  const toggle = async (c, active) => { try { await api.patch(`/admin/currencies/${c.code}`, { active }); setData({ ...data, currencies: list.map((x) => (x.code === c.code ? { ...x, active } : x)) }); } catch (e) { toast.error(e); } };
  const move = async (i, dir) => {
    const next = [...list]; const j = i + dir; if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setData({ ...data, currencies: next });
    try { await api.post('/admin/currencies/reorder', { codes: next.map((c) => c.code) }); } catch (e) { toast.error(e); reload(); }
  };
  const restore = async (c) => { try { await api.post(`/admin/currencies/${c.code}/restore-rate`); toast.success('API rate restored'); reload(); } catch (e) { toast.error(e); } };

  return (
    <div>
      <PageHeader icon={Coins} title="Currencies & exchange rates" subtitle={`USD is the base currency. Rates refresh daily from the provider${data?.provider ? ` (${data.provider})` : ''}; the last good rate is kept if a refresh fails.`}
        actions={manage && <><button className="btn-outline btn-sm" onClick={refresh} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}Refresh now</button><button className="btn-gold btn-sm" onClick={() => setModal({ type: 'add' })}><Plus className="h-4 w-4" />Add currency</button></>} />
      <AsyncBlock loading={loading} error={error} onRetry={reload}>
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Order</th><th>Code</th><th>Name</th><th>Symbol</th><th>Decimals</th><th>Rate per USD</th><th>Source</th><th>Updated</th><th>Active</th><th /></tr></thead>
            <tbody>
              {list.map((c, i) => (
                <tr key={c.code}>
                  <td>{manage && <span className="flex gap-1"><button onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button><button onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button></span>}</td>
                  <td className="font-bold">{c.code}</td><td>{c.name}</td><td>{c.symbol}</td><td>{c.decimals}</td>
                  <td className="num">{c.code === 'USD' ? '1' : c.rate ?? '—'}</td>
                  <td>{c.override ? <span className="chip border border-gold-500/40 text-gold-300" title={`${c.override.reason} — ${c.override.by}`}>Override</span> : <span className="text-xs text-sand-500">API</span>}</td>
                  <td className="text-xs">{formatDateTime(c.rateUpdatedAt)}</td>
                  <td>{c.code !== 'USD' && <Switch checked={c.active !== false} onChange={(v) => toggle(c, v)} disabled={!manage} label="" />}</td>
                  <td className="whitespace-nowrap">{manage && c.code !== 'USD' && <>
                    <button className="btn-ghost btn-sm" onClick={() => setModal({ type: 'edit', c })}><Pencil className="h-3.5 w-3.5" /></button>
                    <button className="btn-ghost btn-sm" onClick={() => setModal({ type: 'override', c })}>Override</button>
                    {c.override && <button className="btn-ghost btn-sm" onClick={() => restore(c)}><RotateCcw className="h-3.5 w-3.5" />API rate</button>}
                  </>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-sand-500">Currencies used in transactions cannot be deleted, only deactivated. Existing members keep viewing balances in a deactivated currency; new members can&apos;t select it. Cryptocurrencies are not display currencies.</p>
      </AsyncBlock>
      <AdminActionModal open={modal?.type === 'add'} onClose={() => setModal(null)} title="Add currency" endpoint="/admin/currencies" onDone={reload}
        fields={[{ key: 'code', label: 'ISO code (e.g. NGN)', required: true }, { key: 'name', label: 'Name', required: true }, { key: 'symbol', label: 'Symbol', required: true }, { key: 'decimals', label: 'Decimals', type: 'number', default: 2 }, { key: 'locale', label: 'Locale (e.g. en-NG)' }]} />
      <AdminActionModal open={modal?.type === 'edit'} onClose={() => setModal(null)} title={`Edit ${modal?.c?.code}`} method="patch" endpoint={`/admin/currencies/${modal?.c?.code}`} onDone={reload}
        fields={[{ key: 'name', label: 'Name', default: modal?.c?.name }, { key: 'symbol', label: 'Symbol', default: modal?.c?.symbol }, { key: 'decimals', label: 'Decimals', type: 'number', default: modal?.c?.decimals }, { key: 'locale', label: 'Locale', default: modal?.c?.locale }]} />
      <AdminActionModal open={modal?.type === 'override'} onClose={() => setModal(null)} title={`Override ${modal?.c?.code} rate`} endpoint={`/admin/currencies/${modal?.c?.code}/override`} requirePassword onDone={reload}
        description={`Current: ${modal?.c?.rate}. The override reason, your name and the time are recorded.`}
        fields={[{ key: 'rate', label: 'Units per 1 USD', type: 'number', required: true }, { key: 'reason', label: 'Reason', type: 'textarea', required: true }]} />
    </div>
  );
}
