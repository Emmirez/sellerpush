import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MailCheck } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import CodeInput from '../../components/auth/CodeInput.jsx';
import { Spinner } from '../../components/ui/States.jsx';
import { api } from '../../api/client.js';
import { useCountdown } from '../../hooks/useCountdown.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const email = params.get('email') || '';
  const nav = useNavigate();
  const { signedIn } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [left, reset] = useCountdown(30);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await api.post('/auth/verify-email', { email, code });
      if (res.user) { signedIn(res.user); nav('/dashboard', { replace: true }); } else nav('/login', { replace: true });
    } catch (err) { setError(err.code === 'LOCKED' ? t('auth.locked', { minutes: err.data.retryAfterMinutes || 30 }) : err.message); } finally { setBusy(false); }
  };

  const resend = async () => {
    setError(''); setInfo('');
    try { await api.post('/auth/resend-verification', { email }); reset(); setInfo('A new code is on its way.'); } catch (err) { setError(err.message); }
  };

  return (
    <AuthLayout icon={MailCheck} title={t('auth.verifyTitle')} footer={<Link to="/login" className="font-bold text-gold-300">{t('auth.login')}</Link>}>
      <form onSubmit={submit} className="space-y-5">
        <div className="flex gap-3 rounded-2xl border border-gold-500/20 bg-gold-500/5 p-4 text-sm text-sand-300">
          <MailCheck className="h-5 w-5 shrink-0 text-gold-400" /><p>{t('auth.verifyText', { email })}</p>
        </div>
        <CodeInput value={code} onChange={setCode} />
        {error && <p className="text-sm text-loss" role="alert">{error}</p>}
        {info && <p className="text-sm text-profit">{info}</p>}
        <button className="btn-gold w-full py-3.5" disabled={busy || code.length !== 6 || !email}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('auth.verify')}</button>
        <button type="button" className="w-full text-sm font-semibold text-gold-400 disabled:text-sand-600" disabled={left > 0 || !email} onClick={resend}>
          {left > 0 ? t('auth.resendIn', { s: left }) : t('auth.resend')}
        </button>
      </form>
    </AuthLayout>
  );
}
