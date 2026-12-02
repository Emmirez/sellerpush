import { useState } from 'react';
import { Mail, Phone, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Input, PasswordInput } from '../ui/Field.jsx';
import { Spinner } from '../ui/States.jsx';
import CodeInput from '../auth/CodeInput.jsx';
import SecurityConfirm, { securityReady } from '../ui/SecurityConfirm.jsx';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { EMAIL_RE, passwordIssues } from '../../utils/validation.js';
import { useTranslation } from 'react-i18next';

function Section({ icon: Icon, title, desc, children }) {
  return (
    <section className="card card-pad">
      <h3 className="flex items-center gap-2 text-xl font-bold"><Icon className="h-5 w-5 text-gold-400" />{title}</h3>
      {desc && <p className="mt-1 text-sm text-sand-400">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Email change: code to current email AND code to new email; both required. Logs out all sessions afterwards. */
export function EmailChange() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [sec, setSec] = useState({});
  const [req, setReq] = useState(null);
  const [codes, setCodes] = useState({ current: '', next: '' });
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (!EMAIL_RE.test(email)) { toast.error(t('account.invalidEmail')); return; }
    setBusy(true);
    try { const r = await api.post('/account/email/start', { newEmail: email, ...sec }); setReq(r.requestId); toast.info(t('account.codesSent')); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const confirm = async () => {
    setBusy(true);
    try {
      await api.post('/account/email/confirm', { requestId: req, currentCode: codes.current, newCode: codes.next });
      toast.success(t('account.emailChanged'));
      setUser(null); nav('/login');
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <Section icon={Mail} title={t('settings.changeEmail')} desc={t('account.emailDesc', { email: user?.email })}>
      {!req ? (
        <div className="space-y-3">
          <Input label={t('account.newEmail')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <SecurityConfirm value={sec} onChange={setSec} />
          <button className="btn-gold" onClick={start} disabled={busy || !securityReady(sec)}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('account.sendCodes')}</button>
        </div>
      ) : (
        <div className="space-y-4">
          <div><p className="label">{t('account.codeSentTo', { email: user?.email })}</p><CodeInput value={codes.current} onChange={(v) => setCodes({ ...codes, current: v })} /></div>
          <div><p className="label">{t('account.codeSentTo', { email })}</p><CodeInput autoFocus={false} value={codes.next} onChange={(v) => setCodes({ ...codes, next: v })} /></div>
          <div className="flex gap-2"><button className="btn-ghost" onClick={() => setReq(null)}>{t('common.cancel')}</button><button className="btn-gold" onClick={confirm} disabled={busy || codes.current.length !== 6 || codes.next.length !== 6}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('account.confirmChange')}</button></div>
        </div>
      )}
    </Section>
  );
}

/** Phone change is verified by a code to the registered email (no SMS). */
export function PhoneChange() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [phone, setPhone] = useState(user?.phone || '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (!/^\+?[0-9\s-]{7,20}$/.test(phone)) { toast.error(t('account.invalidPhone')); return; }
    setBusy(true);
    try { await api.post('/account/phone/start', { phone }); setSent(true); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const confirm = async () => {
    setBusy(true);
    try { const r = await api.post('/account/phone/confirm', { code }); setUser(r.user); setSent(false); setCode(''); toast.success(t('account.phoneUpdated')); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Section icon={Phone} title={t('account.phoneTitle')} desc={t('account.phoneDesc')}>
      {!sent ? (
        <div className="flex gap-2"><Input className="flex-1" placeholder="+234 801 234 5678" value={phone} onChange={(e) => setPhone(e.target.value)} /><button className="btn-gold" onClick={start} disabled={busy}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('account.sendCode')}</button></div>
      ) : (
        <div className="space-y-3"><CodeInput value={code} onChange={setCode} /><div className="flex gap-2"><button className="btn-ghost" onClick={() => setSent(false)}>{t('common.cancel')}</button><button className="btn-gold" onClick={confirm} disabled={busy || code.length !== 6}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('common.confirm')}</button></div></div>
      )}
    </Section>
  );
}

/** Password change: invalidates all sessions; previous password cannot be reused. */
export function PasswordChange() {
  const { t } = useTranslation();
  const toast = useToast();
  const nav = useNavigate();
  const { setUser } = useAuth();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (passwordIssues(f.next).length) { toast.error(t('auth.passwordRules')); return; }
    if (f.next !== f.confirm) { toast.error(t('auth.passwordsMismatch')); return; }
    setBusy(true);
    try { await api.post('/account/password', { currentPassword: f.current, newPassword: f.next }); toast.success(t('account.passwordChanged')); setUser(null); nav('/login'); } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <Section icon={KeyRound} title={t('settings.changePassword')} desc={t('account.passwordDesc')}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
        <PasswordInput label={t('settings.currentPassword')} autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
        <PasswordInput label={t('auth.newPassword')} autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        <PasswordInput label={t('account.confirmNewPassword')} autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} />
        <div className="sm:col-span-3"><button className="btn-gold" disabled={busy || !f.current}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('account.updatePassword')}</button></div>
      </form>
    </Section>
  );
}

export { Section };
