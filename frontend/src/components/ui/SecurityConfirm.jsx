import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { Input, PasswordInput } from './Field.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * Password + authenticator code block used by every sensitive action (spec §7).
 * Calls onChange({ password, totp, recoveryCode }).
 * Admin financial actions pass requireTotp={false} (password only, spec §28).
 */
export default function SecurityConfirm({ value, onChange, requireTotp = true, errors = {} }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [useRecovery, setUseRecovery] = useState(false);
  const has2fa = !!user?.twoFactorEnabled;

  if (requireTotp && !has2fa) {
    return (
      <div className="rounded-2xl border border-gold-500/30 bg-gold-500/5 p-4 text-sm">
        <div className="flex items-center gap-2 font-bold text-gold-300"><ShieldCheck className="h-4 w-4" /> {t('ui.twoFactorRequired')}</div>
        <p className="mt-1 text-sand-300">{t('ui.twoFactorRequiredText')}</p>
        <Link to="/dashboard/security" className="btn-gold btn-sm mt-3">{t('ui.setup2fa')}</Link>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-white/5 bg-ink-900/60 p-4">
      <p className="flex items-center gap-2 text-sm text-sand-300"><ShieldCheck className="h-4 w-4 text-gold-400" />{t('auth.twoFactorPrompt')}</p>
      <PasswordInput label={t('common.password')} name="confirmPassword" autoComplete="current-password" value={value.password || ''} error={errors.password}
        onChange={(e) => onChange({ ...value, password: e.target.value })} />
      {requireTotp && (useRecovery ? (
        <Input label={t('auth.recoveryCode')} name="recoveryCode" value={value.recoveryCode || ''} error={errors.recoveryCode}
          onChange={(e) => onChange({ ...value, recoveryCode: e.target.value.trim(), totp: '' })} />
      ) : (
        <Input label={t('common.authCode')} name="totp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value.totp || ''} error={errors.totp}
          onChange={(e) => onChange({ ...value, totp: e.target.value.replace(/\D/g, ''), recoveryCode: '' })} />
      ))}
      {requireTotp && (
        <button type="button" className="text-xs font-semibold text-gold-400 hover:underline" onClick={() => setUseRecovery((v) => !v)}>
          {useRecovery ? t('common.authCode') : t('auth.useRecovery')}
        </button>
      )}
    </div>
  );
}

export const securityReady = (v, requireTotp = true) => !!v.password && (!requireTotp || (v.totp && v.totp.length === 6) || !!v.recoveryCode);
