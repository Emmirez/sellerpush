import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, KeyRound, LockKeyhole, LogIn, ShieldCheck } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import { PasswordInput } from '../../components/ui/Field.jsx';
import { Spinner } from '../../components/ui/States.jsx';
import { api } from '../../api/client.js';
import { passwordIssues } from '../../utils/validation.js';

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const { token } = useParams();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (passwordIssues(pw).length) { setError(t('auth.passwordRules')); return; }
    if (pw !== confirm) { setError(t('auth.passwordsMismatch')); return; }
    setBusy(true); setError('');
    try { await api.post('/auth/reset-password', { token, password: pw }); setDone(true); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <AuthLayout icon={LockKeyhole} title={t('auth.resetTitle')}>
      {done ? (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-2xl border border-profit/30 bg-profit/5 p-5 text-sm"><CheckCircle2 className="h-5 w-5 text-profit" />{t('auth.resetDone')}</div>
         <Link to="/login" className="btn-gold w-full"><LogIn className="h-4 w-4" />{t('auth.login')}</Link> 
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <PasswordInput label={t('auth.newPassword')} name="password" icon={LockKeyhole} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} hint={t('auth.passwordRules')} />
          <PasswordInput label={t('auth.confirmPassword')} name="confirm" icon={ShieldCheck} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {error && <p className="text-sm text-loss" role="alert">{error}</p>}
          <button className="btn-gold w-full py-3.5" disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <KeyRound className="h-4 w-4" />}{t('common.save')}</button>
        </form>
      )}
    </AuthLayout>
  );
}
