import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertOctagon, PauseCircle, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { PasswordInput, Textarea } from '../ui/Field.jsx';
import { Spinner } from '../ui/States.jsx';
import SecurityConfirm, { securityReady } from '../ui/SecurityConfirm.jsx';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useTranslation } from 'react-i18next';

export default function DangerZone() {
  const { t } = useTranslation();
  const { setUser } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [mode, setMode] = useState(null);
  const [pw, setPw] = useState('');
  const [sec, setSec] = useState({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [blockers, setBlockers] = useState(null);

  const deactivate = async () => {
    setBusy(true);
    try { await api.post('/account/deactivate', { password: pw }); toast.success(t('account.deactivated')); setUser(null); nav('/'); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const requestDeletion = async () => {
    setBusy(true); setBlockers(null);
    try { const r = await api.post('/account/deletion-request', { reason, ...sec }); toast.success(r.message || t('account.deletionSubmitted')); setMode(null); } catch (e) {
      if (e.data?.blockers) setBlockers(e.data.blockers); else toast.error(e);
    } finally { setBusy(false); }
  };

  return (
    <section className="card card-pad border-loss/30">
      <h3 className="flex items-center gap-2 text-xl font-bold text-loss"><AlertOctagon className="h-5 w-5" />{t('account.closure')}</h3>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-outline" onClick={() => setMode('deactivate')}><PauseCircle className="h-4 w-4" />{t('settings.deactivate')}</button>
        <button className="btn-danger" onClick={() => setMode('delete')}><Trash2 className="h-4 w-4" />{t('settings.deleteAccount')}</button>
      </div>
      <Modal open={mode === 'deactivate'} onClose={() => setMode(null)} title={t('settings.deactivate')}
        footer={<><button className="btn-ghost" onClick={() => setMode(null)}>{t('common.cancel')}</button><button className="btn-danger" disabled={!pw || busy} onClick={deactivate}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('account.deactivate')}</button></>}>
        <ul className="mb-4 list-disc space-y-1 ps-5 text-sm text-sand-300">
          <li>{t('account.d1')}</li>
          <li>{t('account.d2')}</li>
          <li>{t('account.d3')}</li>
          <li>{t('account.d4')}</li>
        </ul>
        <PasswordInput label={t('common.password')} value={pw} onChange={(e) => setPw(e.target.value)} />
      </Modal>
      <Modal open={mode === 'delete'} onClose={() => setMode(null)} title={t('settings.deleteAccount')}
        footer={<><button className="btn-ghost" onClick={() => setMode(null)}>{t('common.cancel')}</button><button className="btn-danger" disabled={!securityReady(sec) || busy} onClick={requestDeletion}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('account.submitRequest')}</button></>}>
        <p className="mb-3 text-sm text-sand-300">{t('account.deletionText')}</p>
        {blockers && (
          <div className="mb-3 rounded-2xl border border-loss/30 bg-loss/10 p-3 text-sm"><p className="font-bold text-loss">{t('account.resolveFirst')}</p><ul className="mt-1 list-disc ps-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul></div>
        )}
        <Textarea label={t('account.reasonOptional')} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="mt-3"><SecurityConfirm value={sec} onChange={setSec} /></div>
      </Modal>
    </section>
  );
}
