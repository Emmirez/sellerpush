import { Bell, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Section } from './SecurityForms.jsx';
import { useTranslation } from 'react-i18next';

/**
 * Category × channel matrix. Channels marked fixed follow platform rules (spec §20):
 * security alerts email only; transaction statuses, settlements and dispute updates in-app only;
 * KYC decisions appear in the dashboard on next login. Labels are translation keys.
 */
export const CATEGORIES = [
  { key: 'deposits_withdrawals', label: 'account.catDeposits', fixed: { in_app: true }, note: 'account.noteStatusInApp' },
  { key: 'investments', label: 'account.catInvestments', fixed: { in_app: true }, note: 'account.noteInApp' },
  { key: 'maturity', label: 'account.catMaturity', fixed: { in_app: true }, note: 'account.noteInApp' },
  { key: 'referral', label: 'account.catReferral', channels: ['email', 'in_app', 'push'] },
  { key: 'upgrades', label: 'account.catUpgrades', channels: ['email', 'in_app', 'push'] },
  { key: 'kyc', label: 'account.catKyc', fixed: { in_app: true }, note: 'account.noteKyc' },
  { key: 'security', label: 'account.catSecurity', fixed: { email: true }, note: 'account.noteSecurity' },
  { key: 'support', label: 'account.catSupport', channels: ['email', 'in_app', 'push'] },
  { key: 'new_campaigns', label: 'account.catCampaigns', channels: ['email', 'in_app', 'push'] },
];
const CH = [['email', 'account.chEmail'], ['in_app', 'account.chInApp'], ['push', 'account.chPush']];

export default function NotificationPrefs() {
  const { t } = useTranslation();
  const { user, updatePreferences } = useAuth();
  const toast = useToast();
  const prefs = user?.preferences?.notifications || {};
  const value = (cat, ch) => (cat.fixed ? !!cat.fixed[ch] : prefs[cat.key]?.[ch] ?? ch !== 'push');
  const toggle = (cat, ch) => {
    const next = { ...prefs, [cat.key]: { ...(prefs[cat.key] || {}), [ch]: !value(cat, ch) } };
    updatePreferences({ notifications: next }).catch((e) => toast.error(e));
  };
  return (
    <Section icon={Bell} title={t('settings.notificationPrefs')} desc={t('account.prefsDesc')}>
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead><tr><th>{t('account.category')}</th>{CH.map(([k, l]) => <th key={k} className="text-center">{t(l)}</th>)}</tr></thead>
          <tbody>
            {CATEGORIES.map((cat) => (
              <tr key={cat.key}>
                <td className="whitespace-normal"><p className="font-semibold">{t(cat.label)}</p>{cat.note && <p className="flex items-center gap-1 text-[11px] text-sand-500"><Lock className="h-3 w-3" />{t(cat.note)}</p>}</td>
                {CH.map(([ch]) => {
                  const allowed = !cat.fixed && cat.channels.includes(ch);
                  return (
                    <td key={ch} className="text-center">
                      <input type="checkbox" className="h-4 w-4 accent-gold-500 disabled:opacity-40" checked={value(cat, ch)} disabled={!allowed} onChange={() => toggle(cat, ch)} aria-label={`${t(cat.label)} ${ch}`} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
