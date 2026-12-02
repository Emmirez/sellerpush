import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AtSign, Check, LockKeyhole, LogIn, ShieldQuestion } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import { DeviceCodeStep, DeviceLimitStep } from '../../components/auth/DeviceVerification.jsx';
import { Input, PasswordInput } from '../../components/ui/Field.jsx';
import { Spinner } from '../../components/ui/States.jsx';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function LoginPage() {
  const { t } = useTranslation();
  const { signedIn } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ identifier: '', password: '', remember: false });
  const [captcha, setCaptcha] = useState(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [step, setStep] = useState(null); // { kind: 'device' | 'limit', ...challenge }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const finish = (res) => {
    if (res?.next === 'verify_device') { setStep({ kind: 'device', ...res }); return; }
    if (res?.next === 'device_limit') { setStep({ kind: 'limit', ...res }); return; }
    if (res?.next === 'verify_email') { nav(`/verify-email?email=${encodeURIComponent(res.email)}`); return; }
    if (res?.user) {
      signedIn(res.user);
      const admin = ['super_admin', 'admin'].includes(res.user.role);
      const from = loc.state?.from;
      nav(admin ? (from?.startsWith('/admin') ? from : '/admin') : from && !from.startsWith('/admin') ? from : '/dashboard', { replace: true });
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await api.post('/auth/login', { ...form, captchaId: captcha?.id, captchaAnswer: captcha ? captchaAnswer : undefined });
      setCaptcha(null);
      finish(res);
    } catch (err) {
      if (err.code === 'CAPTCHA_REQUIRED') { setCaptcha(err.data.captcha); setCaptchaAnswer(''); }
      if (err.code === 'LOCKED') setError(t('auth.locked', { minutes: err.data.retryAfterMinutes || 30 }));
      else setError(err.message);
    } finally { setBusy(false); }
  };

  if (step) {
    return (
      <AuthLayout title={step.kind === 'device' ? t('auth.deviceTitle') : t('auth.deviceLimitTitle')}>
        {step.kind === 'device' ? <DeviceCodeStep challenge={step} onDone={finish} /> : <DeviceLimitStep challenge={step} onDone={finish} />}
        <button className="btn-ghost mt-4 w-full" onClick={() => setStep(null)}>{t('common.back')}</button>
      </AuthLayout>
    );
  }

  return (
      <AuthLayout icon={LogIn} title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}
      footer={<>{t('auth.noAccount')} <Link to="/register" className="font-bold text-gold-300 hover:underline">{t('auth.createAccount')}</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label={t('auth.identifier')} name="identifier" icon={AtSign} autoComplete="username" required value={form.identifier}
          onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
               <PasswordInput label={t('common.password')} name="password" icon={LockKeyhole} autoComplete="current-password" required value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <div className="flex items-center justify-between gap-3">
          {/* Remember me: ticked keeps you signed in for 30 days; unticked signs you out when the browser closes or after 12 hours idle */}
          <label className="group flex cursor-pointer select-none items-center gap-2.5 text-sm font-semibold text-sand-300">
            <input type="checkbox" className="peer sr-only" checked={form.remember} onChange={(e) => setForm({ ...form, remember: e.target.checked })} />
            <span className="grid h-5 w-5 place-items-center rounded-md border border-gold-500/40 bg-ink-800 text-ink-900 transition peer-checked:border-gold-400 peer-checked:bg-gold-400 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-400/60 group-hover:border-gold-400/70 [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100">
              <Check className="h-3.5 w-3.5 transition" strokeWidth={3} />
            </span>
            {t('auth.rememberMe')}
          </label>
          <Link to="/forgot-password" className="text-sm font-semibold text-gold-400 hover:underline">{t('auth.forgot')}</Link>
        </div>
        {captcha && (
          <div className="rounded-2xl border border-gold-500/20 bg-ink-800 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold"><ShieldQuestion className="h-4 w-4 text-gold-400" />{t('auth.captcha')}</p>
            {captcha.svg ? <div className="mb-3 rounded-xl bg-white p-2" dangerouslySetInnerHTML={{ __html: captcha.svg }} /> : <p className="mb-3 font-display text-2xl">{captcha.question}</p>}
            <Input name="captcha" value={captchaAnswer} onChange={(e) => setCaptchaAnswer(e.target.value)} autoComplete="off" />
          </div>
        )}
        {error && <p className="rounded-xl bg-loss/10 px-3 py-2 text-sm text-loss" role="alert">{error}</p>}
       <button className="btn-gold w-full py-3.5" data-busy-label={t('auth.signingIn')} disabled={busy || !form.identifier || !form.password}> {busy ? <Spinner className="h-4 w-4 text-current" /> : <LogIn className="h-4 w-4" />}{t('auth.login')}</button>
      </form>
    </AuthLayout>
  );
}
