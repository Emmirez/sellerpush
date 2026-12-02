import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import { Input, Select } from '../ui/Field.jsx';
import { Spinner, EmptyState } from '../ui/States.jsx';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { toDateInput } from '../../utils/format.js';
import { useTranslation } from 'react-i18next';

/**
 * Manual data entry table for a seller-tools dataset. fields: [{ key, label, type: text|number|date|select, options, required }]
 * No marketplace imports or integrations of any kind (spec §19).
 */
/** Field and column labels are translation keys. */
export default function RecordManager({ dataset, fields, records, onChanged, title, columns }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);

  const open = (rec) => {
    setEditing(rec || {});
    setForm(Object.fromEntries(fields.map((f) => [f.key, rec ? (f.type === 'date' ? toDateInput(rec[f.key]) : rec[f.key] ?? '') : f.default ?? ''])));
  };

  const save = async () => {
    const missing = fields.find((f) => f.required && (form[f.key] === '' || form[f.key] == null));
    if (missing) { toast.error(t('st.isRequired', { field: t(missing.label) })); return; }
    const body = Object.fromEntries(fields.map((f) => [f.key, f.type === 'number' ? (form[f.key] === '' ? undefined : Number(form[f.key])) : form[f.key] || undefined]));
    setBusy(true);
    try {
      if (editing._id) await api.patch(`/seller-tools/${dataset}/${editing._id}`, body); else await api.post(`/seller-tools/${dataset}`, body);
      toast.success(t('st.saved')); setEditing(null); onChanged();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try { await api.del(`/seller-tools/${dataset}/${del._id}`); setDel(null); onChanged(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const cols = columns || fields;
  return (
    <section className="card">
      <div className="flex items-center justify-between px-5 pt-5"><h3 className="text-xl font-bold">{title || t('st.records')}</h3><button className="btn-gold btn-sm" onClick={() => open(null)}><Plus className="h-4 w-4" />{t('st.addEntry')}</button></div>
      {!records?.length ? <EmptyState title={t('st.noEntries')} text={t('st.noEntriesText')} /> : (
        <div className="mt-3 overflow-x-auto">
          <table className="table-base">
            <thead><tr>{cols.map((c) => <th key={c.key}>{t(c.label)}</th>)}<th /></tr></thead>
            <tbody>
              {records.map((r) => (
                <tr key={r._id}>
                  {cols.map((c) => <td key={c.key}>{c.render ? c.render(r) : c.type === 'date' ? toDateInput(r[c.key]) : c.type === 'select' ? t(c.options.find((o) => o.value === r[c.key])?.label || String(r[c.key] ?? '—')) : String(r[c.key] ?? '—')}</td>)}
                  <td className="text-end">
                    <button className="rounded-lg p-1.5 text-sand-400 hover:text-gold-300" onClick={() => open(r)} aria-label={t('st.edit')}><Pencil className="h-4 w-4" /></button>
                    <button className="rounded-lg p-1.5 text-sand-400 hover:text-loss" onClick={() => setDel(r)} aria-label={t('st.delete')}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="h-4" />
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? t('st.editEntry') : t('st.addEntry')}
        footer={<><button className="btn-ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</button><button className="btn-gold" onClick={save} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.save')}</button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((f) => (f.type === 'select' ? (
            <Select key={f.key} label={t(f.label)} value={form[f.key] ?? ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} options={f.options.map((o) => ({ ...o, label: t(o.label) }))} />
          ) : (
            <Input key={f.key} label={t(f.label)} type={f.type === 'date' ? 'date' : 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined}
              value={form[f.key] ?? ''} onChange={(e) => setForm({ ...form, [f.key]: f.type === 'number' ? e.target.value.replace(/[^\d.-]/g, '') : e.target.value })} />
          )))}
        </div>
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} danger title={t('st.deleteEntry')} message={t('st.deleteMessage')} />
    </section>
  );
}
