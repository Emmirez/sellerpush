import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Checkbox, Input, Select, Textarea } from '../../ui/Field.jsx';
import MediaInput from './MediaInput.jsx';
import { ICONS } from '../../ui/DynamicIcon.jsx';

/**
 * Renders a CMS field schema: { key, label, type: text|textarea|number|media|icon|checkbox|select|list, fields (for list), options }
 */
export function FieldRenderer({ field: f, value, onChange }) {
  if (f.type === 'textarea') return <Textarea label={f.label} value={value || ''} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === 'number') return <Input label={f.label} inputMode="decimal" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value.replace(/[^\d.-]/g, '')))} />;
  if (f.type === 'media') return <MediaInput label={f.label} value={value} onChange={onChange} accept={f.accept} />;
  if (f.type === 'checkbox') return <Checkbox label={f.label} checked={!!value} onChange={onChange} />;
  if (f.type === 'icon') return <Select label={f.label} value={value || ''} onChange={(e) => onChange(e.target.value)} options={Object.keys(ICONS).map((k) => ({ value: k, label: k }))} />;
  if (f.type === 'select') return <Select label={f.label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} options={f.options} />;
  if (f.type === 'list') return <ListEditor label={f.label} fields={f.fields} value={value || []} onChange={onChange} />;
  return <Input label={f.label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
}

export function ListEditor({ label, fields, value, onChange }) {
  const move = (i, d) => { const n = [...value]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <div>
      <p className="label">{label}</p>
      <div className="space-y-3">
        {value.map((item, i) => (
          <div key={i} className="rounded-2xl border border-white/10 bg-ink-900/60 p-3">
            <div className="mb-2 flex justify-end gap-1">
              <button type="button" onClick={() => move(i, -1)} aria-label="Up"><ArrowUp className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button>
              <button type="button" onClick={() => move(i, 1)} aria-label="Down"><ArrowDown className="h-4 w-4 text-sand-500 hover:text-gold-300" /></button>
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4 text-sand-500 hover:text-loss" /></button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.map((f) => <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}><FieldRenderer field={f} value={item[f.key]} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, [f.key]: v } : x)))} /></div>)}
            </div>
          </div>
        ))}
      </div>
      <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => onChange([...value, {}])}><Plus className="h-4 w-4" />Add item</button>
    </div>
  );
}
