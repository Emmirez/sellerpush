import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Laptop, MailCheck, Smartphone, Trash2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useCountdown } from '../../hooks/useCountdown.js';
import CodeInput from './CodeInput.jsx';
import { Spinner } from '../ui/States.jsx';
import { formatDateTime } from '../../utils/format.js';

/** New-device email code step (15 min expiry, 30s resend, 10 attempts → 30 min cooldown — enforced by API). */
export function DeviceCodeStep({ challenge, onDone }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [left, resetTimer] = useCountdown(30);

  const submit = async (e) => {
    e?.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await api.post('/auth/verify-device', { challengeId: challenge.challengeId, code });
      onDone(res);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const resend = async () => {
    setError('');
    try { await api.post('/auth/resend-device-code', { challengeId: challenge.challengeId }); resetTimer(); } catch (err) { setError(err.message); }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex gap-3 rounded-2xl border border-gold-500/20 bg-gold-500/5 p-4 text-sm text-sand-300">
        <MailCheck className="h-5 w-5 shrink-0 text-gold-400" />
        <p>{t('auth.deviceText')} {challenge.email && <strong className="text-sand-100">{challenge.email}</strong>}</p>
      </div>
      <CodeInput value={code} onChange={setCode} />
      {error && <p className="text-sm text-loss">{error}</p>}
      <button className="btn-gold w-full py-3" disabled={busy || code.length !== 6}>{busy && <Spinner className="h-4 w-4 text-current" />}{t('auth.verify')}</button>
      <button type="button" className="w-full text-sm font-semibold text-gold-400 disabled:text-sand-600" disabled={left > 0} onClick={resend}>
        {left > 0 ? t('auth.resendIn', { s: left }) : t('auth.resend')}
      </button>
      <p className="text-center text-xs text-sand-500">{t('auth.noCodes')}</p>
    </form>
  );
}

/** Shown when the member already has five devices; they remove one to continue. */
export function DeviceLimitStep({ challenge, onDone }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const remove = async (deviceId) => {
    setBusy(deviceId); setError('');
    try {
      const res = await api.post('/auth/remove-device', { challengeId: challenge.challengeId, deviceId });
      onDone(res);
    } catch (err) { setError(err.message); } finally { setBusy(null); }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-sand-400">{t('auth.deviceLimitText')}</p>
      {(challenge.devices || []).map((d) => {
        const Icon = /mobile|android|iphone/i.test(d.name || '') ? Smartphone : Laptop;
        return (
          <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-white/5 bg-ink-800 p-4">
            <Icon className="h-5 w-5 text-gold-400" />
            <div className="flex-1">
              <p className="text-sm font-bold">{d.name}</p>
              <p className="text-xs text-sand-500">{t('auth.lastActive', { date: formatDateTime(d.lastActiveAt, i18n.language) })}</p>
            </div>
            <button className="btn-outline btn-sm" onClick={() => remove(d.id)} disabled={!!busy}>
              {busy === d.id ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}{t('auth.removeDevice')}
            </button>
          </div>
        );
      })}
      {error && <p className="text-sm text-loss">{error}</p>}
    </div>
  );
}
