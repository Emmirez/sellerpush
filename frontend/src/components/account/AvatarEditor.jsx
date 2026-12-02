import { useCallback, useState } from 'react';
import Cropper from 'react-easy-crop';
import { Camera, Trash2, ZoomIn } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import { Avatar } from '../ui/Misc.jsx';
import { Spinner } from '../ui/States.jsx';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useTranslation } from 'react-i18next';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

async function cropToBlob(src, area) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const size = Math.min(800, area.width);
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  canvas.getContext('2d').drawImage(img, area.x, area.y, area.width, area.height, 0, 0, size, size);
  return new Promise((res) => canvas.toBlob(res, 'image/webp', 0.9));
}

/** Upload → preview → crop/zoom/rotate → save (Cloudinary on the API). JPG, PNG, WebP. */
export default function AvatarEditor() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [src, setSrc] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!TYPES.includes(f.type)) { toast.error(t('account.imageType')); return; }
    if (f.size > 5 * 1024 * 1024) { toast.error(t('account.imageSize')); return; }
    setSrc(URL.createObjectURL(f)); setZoom(1); setRotation(0);
  };
  const onComplete = useCallback((_, px) => setArea(px), []);

  const save = async () => {
    setBusy(true);
    try {
      const blob = await cropToBlob(src, area);
      const fd = new FormData();
      fd.append('avatar', blob, 'avatar.webp');
      fd.append('rotation', String(rotation));
      const res = await api.post('/account/avatar', fd);
      setUser(res.user); setSrc(null); toast.success(t('account.pictureUpdated'));
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try { const res = await api.del('/account/avatar'); setUser(res.user); setConfirmRemove(false); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <div className="flex items-center gap-5">
      <div className="relative">
        <Avatar src={user?.avatarUrl} name={user?.name} size={96} />
        <label className="absolute -bottom-1 -end-1 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-gold-500 text-ink-900 shadow-gold" aria-label={t('settings.upload')}>
          <Camera className="h-4 w-4" /><input type="file" className="hidden" accept={TYPES.join(',')} onChange={pick} />
        </label>
      </div>
      <div className="flex flex-col gap-2">
        <label className="btn-outline btn-sm cursor-pointer"><Camera className="h-4 w-4" />{user?.avatarUrl ? t('account.replacePicture') : t('settings.upload')}<input type="file" className="hidden" accept={TYPES.join(',')} onChange={pick} /></label>
        {user?.avatarUrl && <button className="btn-ghost btn-sm" onClick={() => setConfirmRemove(true)}><Trash2 className="h-4 w-4" />{t('account.remove')}</button>}
        <p className="text-xs text-sand-500">{t('account.imageHint')}</p>
      </div>
      <Modal open={!!src} onClose={() => setSrc(null)} title={t('account.adjustPicture')}
        footer={<><button className="btn-ghost" onClick={() => setSrc(null)}>{t('common.cancel')}</button><button className="btn-gold" onClick={save} disabled={busy || !area}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('account.save')}</button></>}>
        <div className="relative h-72 overflow-hidden rounded-2xl bg-black">
          {src && <Cropper image={src} crop={crop} zoom={zoom} rotation={rotation} aspect={1} cropShape="round" showGrid={false} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onComplete} />}
        </div>
        <div className="mt-4 space-y-3">
          <label className="flex items-center gap-3 text-sm"><ZoomIn className="h-4 w-4 text-gold-400" /><input type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-gold-500" /></label>
          <label className="flex items-center gap-3 text-sm"><span className="w-4 text-gold-400">↻</span><input type="range" min={0} max={360} step={1} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="flex-1 accent-gold-500" /></label>
        </div>
      </Modal>
      <ConfirmDialog open={confirmRemove} onClose={() => setConfirmRemove(false)} onConfirm={remove} busy={busy} title={t('settings.remove')} message={t('account.removePictureMsg')} />
    </div>
  );
}
