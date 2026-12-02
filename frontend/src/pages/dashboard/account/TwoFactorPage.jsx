import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Download, KeyRound, LifeBuoy, ShieldCheck, ShieldOff } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { CopyButton, PageHeader } from '../../../components/ui/Misc.jsx';
import { PasswordInput } from '../../../components/ui/Field.jsx';
import { Spinner } from '../../../components/ui/States.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import CodeInput from '../../../components/auth/CodeInput.jsx';
import SecurityConfirm, { securityReady } from '../../../components/ui/SecurityConfirm.jsx';
import { useTranslation } from 'react-i18next';

/** Shown once. Never emailed. Stored on the server only as hashes (spec §7). */
function RecoveryCodes({ codes, onClose }) {
  const { t } = useTranslation();
  const text = `${t('tfa.fileHeader')}\n${t('tfa.fileGenerated', { date: new Date().toISOString() })}\n${t('tfa.fileOnce')}\n\n${codes.join('\n')}\n`;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a'); a.href = url; a.download = 'sellerpush-recovery-codes.txt'; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <Modal open onClose={onClose} title={t('tfa.saveTitle')} subtitle={t('tfa.saveSubtitle')}
      footer={<button className="btn-gold" onClick={onClose}>{t('tfa.saved')}</button>}>
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-gold-500/20 bg-ink-950 p-4 font-mono text-sm sm:grid-cols-3" dir="ltr">
        {codes.map((c) => <span key={c} className="rounded-lg bg-ink-800 px-2 py-1.5 text-center">{c}</span>)}
      </div>
      <div className="mt-4 flex gap-2"><CopyButton text={codes.join('\n')} label={t('tfa.copyAll')} className="rounded-xl border border-white/10 px-3 py-2" /><button className="btn-outline btn-sm" onClick={download}><Download className="h-4 w-4" />{t('tfa.download')}</button></div>
    </Modal>
  );
}

export default function TwoFactorPage() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [setup, setSetup] = useState(null);
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState(null);
  const [sec, setSec] = useState({});

  const begin = async () => {
    setBusy(true);
    try { setSetup(await api.post('/auth/2fa/setup', { password: pw })); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const enable = async () => {
    setBusy(true);
    try { const r = await api.post('/auth/2fa/enable', { code }); setUser(r.user); setCodes(r.recoveryCodes); setSetup(null); setPw(''); setCode(''); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const runAction = async () => {
    setBusy(true);
    try {
      if (action === 'regenerate') { const r = await api.post('/auth/2fa/recovery-codes', sec); setCodes(r.recoveryCodes); }
      else { const r = await api.post('/auth/2fa/disable', sec); setUser(r.user); toast.success(t('tfa.disabledToast')); }
      setAction(null); setSec({});
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader icon={ShieldCheck} title={t('tfa.title')} subtitle={t('tfa.subtitle')} />
      <div className="mx-auto max-w-2xl space-y-5">
        <section className={`card card-pad ${user?.twoFactorEnabled ? 'border-profit/30' : 'border-gold-500/30'}`}>
          <div className="flex items-center gap-3">
            {user?.twoFactorEnabled ? <ShieldCheck className="h-8 w-8 text-profit" /> : <ShieldOff className="h-8 w-8 text-gold-400" />}
            <div><p className="text-xl font-bold">{user?.twoFactorEnabled ? t('tfa.enabled') : t('tfa.notEnabled')}</p><p className="text-sm text-sand-400">{user?.twoFactorEnabled ? t('tfa.codesRemaining', { count: user.recoveryCodesRemaining ?? '—' }) : t('tfa.recommended')}</p></div>
          </div>
          {user?.twoFactorEnabled ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <button className="btn-outline btn-sm" onClick={() => setAction('regenerate')}><KeyRound className="h-4 w-4" />{t('tfa.regenerate')}</button>
              <button className="btn-ghost btn-sm text-loss" onClick={() => setAction('disable')}><ShieldOff className="h-4 w-4" />{t('tfa.disable')}</button>
            </div>
          ) : !setup ? (
            <div className="mt-5 flex gap-2"><PasswordInput className="flex-1" placeholder={t('tfa.confirmPassword')} value={pw} onChange={(e) => setPw(e.target.value)} /><button className="btn-gold" disabled={!pw || busy} onClick={begin}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('tfa.setUp')}</button></div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-[auto_1fr]">
              <div className="rounded-2xl bg-white p-3"><QRCodeSVG value={setup.otpauthUrl} size={168} /></div>
              <div className="space-y-3">
                <p className="text-sm text-sand-300">{t('tfa.step1')}</p>
                <div className="flex items-center gap-2 rounded-xl bg-ink-900 px-3 py-2 font-mono text-sm" dir="ltr"><span className="break-all">{setup.secret}</span><CopyButton text={setup.secret} /></div>
                <p className="text-sm text-sand-300">{t('tfa.step2')}</p>
                <CodeInput value={code} onChange={setCode} />
                <button className="btn-gold w-full" disabled={code.length !== 6 || busy} onClick={enable}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('tfa.enable')}</button>
              </div>
            </div>
          )}
        </section>
        <section className="card card-pad flex gap-3 text-sm text-sand-300">
          <LifeBuoy className="h-5 w-5 shrink-0 text-gold-400" />
          <p>{t('tfa.lost')} <Link to="/dashboard/support" className="font-bold text-gold-300 underline">{t('dash.contactSupport')}</Link>. {t('tfa.lostText')}</p>
        </section>
      </div>
      {codes && <RecoveryCodes codes={codes} onClose={() => setCodes(null)} />}
      <Modal open={!!action} onClose={() => setAction(null)} title={action === 'disable' ? t('tfa.disableTitle') : t('tfa.regenerate')}
        subtitle={action === 'disable' ? t('tfa.disableSubtitle') : t('tfa.regenSubtitle')}
        footer={<><button className="btn-ghost" onClick={() => setAction(null)}>{t('common.cancel')}</button><button className={action === 'disable' ? 'btn-danger' : 'btn-gold'} disabled={busy || !securityReady(sec)} onClick={runAction}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.confirm')}</button></>}>
        <SecurityConfirm value={sec} onChange={setSec} />
      </Modal>
    </div>
  );
}
