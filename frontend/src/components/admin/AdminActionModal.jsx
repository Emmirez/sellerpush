import { useEffect, useState } from 'react';
import Modal from '../ui/Modal.jsx';
import { Input, PasswordInput, Select, Textarea, Checkbox } from '../ui/Field.jsx';
import { FileDrop } from '../ui/Misc.jsx';
import { Spinner } from '../ui/States.jsx';
import { api, toFormData } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import MemberPicker from './MemberPicker.jsx';

/**
 * Confirmation dialog for administrative actions. Financial actions set requirePassword (spec §28).
 * fields: [{ key, label, type: text|number|textarea|select|date|files|checkbox|member, options, required, hint, default }]
 * type 'member' shows a search picker and sends the chosen member's SellerPush ID.
 */
export default function AdminActionModal({ open, onClose, title, description, endpoint, method = 'post', fields = [], requirePassword = false, confirmLabel = 'Confirm', danger = false, onDone, children, transform }) {
  const toast = useToast();
  const [vals, setVals] = useState({});
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setVals(Object.fromEntries(fields.map((f) => [f.key, f.default ?? (f.type === 'files' ? [] : f.type === 'checkbox' ? false : f.type === 'member' ? null : '')]))); setPassword(''); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const missing = fields.find((f) => f.required && (vals[f.key] === '' || vals[f.key] == null || (Array.isArray(vals[f.key]) && !vals[f.key].length)));
    if (missing) { toast.error(`${missing.label} is required`); return; }
    if (requirePassword && !password) { toast.error('Enter your password to confirm'); return; }
    setBusy(true);
    try {
      let body = { ...vals };
      fields.filter((f) => f.type === 'number').forEach((f) => { if (body[f.key] !== '') body[f.key] = Number(body[f.key]); else delete body[f.key]; });
      fields.filter((f) => f.type === 'member').forEach((f) => { body[f.key] = body[f.key]?.sellerPushId || body[f.key]?.username || ''; });
      if (transform) body = transform(body);
      if (requirePassword) body.password = password;
      const hasFiles = fields.some((f) => f.type === 'files' && vals[f.key]?.length);
      const res = await api[method](endpoint, hasFiles ? toFormData(body) : body);
      toast.success(res?.message || 'Done');
      window.dispatchEvent(new Event('sp:admin-counts'));
      onDone?.(res); onClose();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const set = (k) => (e) => setVals({ ...vals, [k]: e?.target ? e.target.value : e });
  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title={title} subtitle={description}
      footer={<><button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><button className={danger ? 'btn-danger' : 'btn-gold'} onClick={submit} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{confirmLabel}</button></>}>
      <div className="space-y-3">
        {children}
        {fields.map((f) => {
          if (f.type === 'textarea') return <Textarea key={f.key} label={f.label} hint={f.hint} value={vals[f.key] || ''} onChange={set(f.key)} />;
          if (f.type === 'select') return <Select key={f.key} label={f.label} hint={f.hint} value={vals[f.key] || ''} onChange={set(f.key)} options={f.options} placeholder={f.placeholder} />;
          if (f.type === 'files') return <div key={f.key}><p className="label">{f.label}</p><FileDrop files={vals[f.key] || []} onChange={(v) => setVals({ ...vals, [f.key]: v })} /></div>;
          if (f.type === 'member') return <MemberPicker key={f.key} label={f.label} value={vals[f.key] || null} onChange={(v) => setVals({ ...vals, [f.key]: v })} />;
          if (f.type === 'checkbox') return <Checkbox key={f.key} label={f.label} checked={!!vals[f.key]} onChange={(v) => setVals({ ...vals, [f.key]: v })} />;
          return <Input key={f.key} label={f.label} hint={f.hint} type={f.type === 'date' ? 'date' : f.type === 'datetime' ? 'datetime-local' : 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} value={vals[f.key] ?? ''} onChange={set(f.key)} />;
        })}
        {requirePassword && <PasswordInput label="Your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Required for financial actions" />}
      </div>
    </Modal>
  );
}
