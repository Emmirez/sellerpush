import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import Modal from '../../ui/Modal.jsx';
import ConfirmDialog from '../../ui/ConfirmDialog.jsx';
import { AsyncBlock, Spinner } from '../../ui/States.jsx';
import { FieldRenderer } from './FieldRenderer.jsx';
import { COLLECTIONS } from './cmsSchemas.js';

/** CRUD + ordering for a CMS collection (testimonials, reviews, FAQs, categories, ticker products). */
export default function CollectionEditor({ name, canEdit }) {
  const cfg = COLLECTIONS[name];
  const toast = useToast();
  const { data, setData, loading, error, reload } = useApi(() => api.get(`/admin/cms/collections/${name}`), [name]);
  const [editing, setEditing] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const items = data?.items || [];

  const save = async () => {
    setBusy(true);
    try {
      if (editing._id) await api.patch(`/admin/cms/collections/${name}/${editing._id}`, editing); else await api.post(`/admin/cms/collections/${name}`, editing);
      setEditing(null); reload();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const remove = async () => { setBusy(true); try { await api.del(`/admin/cms/collections/${name}/${del._id}`); setDel(null); reload(); } catch (e) { toast.error(e); } finally { setBusy(false); } };
  const move = async (i, d) => {
    const n = [...items]; const j = i + d; if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]]; setData({ items: n });
    try { await api.post(`/admin/cms/collections/${name}/reorder`, { ids: n.map((x) => x._id) }); } catch (e) { toast.error(e); reload(); }
  };

  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-bold">{cfg.label}</h3>{canEdit && <button className="btn-gold btn-sm" onClick={() => setEditing({ published: true, active: true, source: 'manual', currency: 'USD', rating: 5 })}><Plus className="h-4 w-4" />Add</button>}</div>
      {name === 'ticker' && <p className="mb-3 rounded-2xl bg-ink-800 p-3 text-xs text-sand-400">Display-only price ticker. No Amazon Seller Central or marketplace API integration. Prices marked &quot;manual&quot; are labelled as manually managed on the site; never enter invented prices as live data.</p>}
      {(name === 'testimonials' || name === 'reviews') && <p className="mb-3 rounded-2xl bg-ink-800 p-3 text-xs text-sand-400">Publish only genuine testimonials and reviews from real members, with their permission.</p>}
      <div className="card divide-y divide-white/5">
        {!items.length && <p className="p-6 text-center text-sm text-sand-500">Nothing yet</p>}
        {items.map((it, i) => (
          <div key={it._id} className="flex items-center gap-3 px-4 py-3">
            <span className="flex-1 truncate text-sm">{cfg.display(it)}{(it.published === false || it.active === false) && <span className="ms-2 text-xs text-sand-500">(hidden)</span>}{it.updatedAt && name === 'ticker' && <span className="ms-2 text-xs text-sand-500">· updated {new Date(it.updatedAt).toLocaleString()}</span>}</span>
            {canEdit && <><button onClick={() => move(i, -1)} aria-label="Up"><ArrowUp className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button><button onClick={() => move(i, 1)} aria-label="Down"><ArrowDown className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button>
              <button onClick={() => setEditing(it)} aria-label="Edit"><Pencil className="h-4 w-4 text-sand-400 hover:text-gold-300" /></button>
              {(name !== 'categories' || !it.inUse) && <button onClick={() => setDel(it)} aria-label="Delete"><Trash2 className="h-4 w-4 text-sand-500 hover:text-loss" /></button>}</>}
          </div>
        ))}
      </div>
      {editing && (
        <Modal open onClose={() => setEditing(null)} size="lg" title={editing._id ? 'Edit' : 'Add'} footer={<><button className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn-gold" onClick={save} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}Save</button></>}>
          <div className="space-y-3">{cfg.fields.map((f) => <FieldRenderer key={f.key} field={f} value={editing[f.key]} onChange={(v) => setEditing({ ...editing, [f.key]: v })} />)}</div>
        </Modal>
      )}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} danger title="Delete item" message={name === 'categories' ? 'Categories used by campaigns can only be deactivated.' : 'Delete this item?'} />
    </AsyncBlock>
  );
}
