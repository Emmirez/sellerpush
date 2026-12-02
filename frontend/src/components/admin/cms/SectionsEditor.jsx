import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import Modal from '../../ui/Modal.jsx';
import { Input } from '../../ui/Field.jsx';
import { Spinner } from '../../ui/States.jsx';
import { FieldRenderer } from './FieldRenderer.jsx';
import { SECTION_SCHEMAS } from './cmsSchemas.js';

const NAMES = { hero: 'Hero', ticker: 'Amazon price ticker', how: 'How SellerPush works', categories: 'Global product categories', why: 'Why choose SellerPush', process: 'Investment process', testimonials: 'Video testimonials', reviews: 'Member reviews', faq: 'FAQ', footer: 'Footer' };
const PINNED = ['hero', 'ticker', 'footer'];

/** Draft editor for landing sections: text, headings, order, visibility, add/delete custom sections. */
export default function SectionsEditor({ sections: initial, onSaved, canEdit }) {
  const toast = useToast();
  const [sections, setSections] = useState(initial || []);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setSections(initial || []); }, [initial]);
  const ordered = [...sections].sort((a, b) => a.order - b.order);

  const move = (key, d) => {
    const movable = ordered.filter((s) => !PINNED.includes(s.key));
    const i = movable.findIndex((s) => s.key === key); const j = i + d;
    if (i < 0 || j < 0 || j >= movable.length) return;
    [movable[i], movable[j]] = [movable[j], movable[i]];
    const orderMap = Object.fromEntries(movable.map((s, idx) => [s.key, idx + 10]));
    setSections(sections.map((s) => (orderMap[s.key] != null ? { ...s, order: orderMap[s.key] } : s)));
  };
  const save = async () => { setBusy(true); try { await api.put('/admin/cms/sections', { sections }); toast.success('Draft saved'); onSaved(); } catch (e) { toast.error(e); } finally { setBusy(false); } };
  const addCustom = () => {
    const key = `custom-${Date.now().toString(36)}`;
    const s = { key, custom: true, visible: true, order: Math.max(0, ...sections.map((x) => x.order)) + 1, data: { title: 'New section', text: '' } };
    setSections([...sections, s]); setEditing(s);
  };

  return (
    <div>
      <div className="card divide-y divide-white/5">
        {ordered.map((s) => (
          <div key={s.key} className="flex items-center gap-3 px-4 py-3">
            <div className="flex-1"><p className="font-bold">{s.custom ? s.data?.title || 'Custom section' : NAMES[s.key] || s.key}</p><p className="text-xs text-sand-500">{PINNED.includes(s.key) ? 'Fixed position' : `Position ${s.order}`}{s.custom && ' · custom'}</p></div>
            {canEdit && !PINNED.includes(s.key) && <><button onClick={() => move(s.key, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button><button onClick={() => move(s.key, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button></>}
            {canEdit && s.key !== 'footer' && <button onClick={() => setSections(sections.map((x) => (x.key === s.key ? { ...x, visible: x.visible === false } : x)))} aria-label="Toggle visibility">{s.visible === false ? <EyeOff className="h-4 w-4 text-sand-600" /> : <Eye className="h-4 w-4 text-profit" />}</button>}
            {canEdit && <button onClick={() => setEditing(s)} aria-label="Edit"><Pencil className="h-4 w-4 text-sand-400 hover:text-gold-300" /></button>}
            {canEdit && s.custom && <button onClick={() => setSections(sections.filter((x) => x.key !== s.key))} aria-label="Delete"><Trash2 className="h-4 w-4 text-sand-500 hover:text-loss" /></button>}
          </div>
        ))}
      </div>
      {canEdit && <div className="mt-4 flex gap-2"><button className="btn-outline btn-sm" onClick={addCustom}><Plus className="h-4 w-4" />Add section</button><button className="btn-gold btn-sm" onClick={save} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Save className="h-4 w-4" />}Save draft</button></div>}
      {editing && (
        <Modal open onClose={() => setEditing(null)} size="lg" title={`Edit: ${editing.custom ? 'Custom section' : NAMES[editing.key]}`}
          footer={<button className="btn-gold" onClick={() => { setSections(sections.map((x) => (x.key === editing.key ? editing : x))); setEditing(null); }}>Apply to draft</button>}>
          <div className="space-y-3">
            {editing.key === 'ticker' && (
              <>
                <Input label="Scroll duration in seconds (lower = faster)" value={editing.data?.speedSeconds ?? 45} onChange={(e) => setEditing({ ...editing, data: { ...editing.data, speedSeconds: Number(e.target.value.replace(/\D/g, '')) } })} />
                <p className="text-xs text-sand-500">Manage ticker products and their order in the Collections tab.</p>
              </>
            )}
            {(SECTION_SCHEMAS[editing.custom ? 'custom' : editing.key] || []).map((f) => (
              <FieldRenderer key={f.key} field={f} value={editing.data?.[f.key]} onChange={(v) => setEditing({ ...editing, data: { ...editing.data, [f.key]: v } })} />
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
