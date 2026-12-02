import { useState } from 'react';
import { Upload } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { Spinner } from '../../ui/States.jsx';

/** URL field with upload to Cloudinary via the API. Accepts images and short videos. */
export default function MediaInput({ label, value, onChange, accept = 'image/jpeg,image/png,image/webp,video/mp4,video/webm' }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setBusy(true);
    try { const fd = new FormData(); fd.append('file', f); const r = await api.post('/admin/cms/media', fd); onChange(r.url); } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(value || '');
  return (
    <div>
      {label && <p className="label">{label}</p>}
      <div className="flex items-center gap-2">
        {value && (isVideo ? <video src={value} className="h-12 w-16 rounded-lg object-cover" muted /> : <img src={value} alt="" className="h-12 w-16 rounded-lg object-cover" />)}
        <input className="input flex-1" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="https://… or /path" />
        <label className="btn-outline btn-sm cursor-pointer">{busy ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}<input type="file" className="hidden" accept={accept} onChange={upload} /></label>
      </div>
    </div>
  );
}
