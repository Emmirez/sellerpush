import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { KeyRound, Mail, MailCheck, Send } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { Spinner } from '../../components/ui/States.jsx';
import { api } from '../../api/client.js';
import { EMAIL_RE } from '../../utils/validation.js';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) { setError(t('auth.invalidEmail')); return; }
    setBusy(true); setError('');
    try { await api.post('/auth/forgot-password', { email }); setSent(true); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <AuthLayout icon={KeyRound} title={t('auth.forgotTitle')} subtitle={!sent && t('auth.forgotText')} footer={<Link to="/login" className="font-bold text-gold-300">{t('common.back')}</Link>}>
      {sent ? (
        <div className="flex gap-3 rounded-2xl border border-profit/30 bg-profit/5 p-5 text-sm text-sand-200"><MailCheck className="h-5 w-5 shrink-0 text-profit" />{t('auth.linkSent')}</div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Input label={t('auth.email')} type="email" name="email" icon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
        <button className="btn-gold w-full py-3.5" data-busy-label={t('auth.sendingLink')} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Send className="h-4 w-4 rtl:-scale-x-100" />}{t('auth.sendLink')}</button>
        </form>
      )}
    </AuthLayout>
  );
}
