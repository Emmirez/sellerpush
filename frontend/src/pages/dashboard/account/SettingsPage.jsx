import { useTranslation } from 'react-i18next';
import { Globe, Settings } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useCurrency } from '../../../context/CurrencyContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { Select } from '../../../components/ui/Field.jsx';
import { SITE_LANGUAGES, getSiteLanguage, setSiteLanguage } from '../../../i18n/googleTranslate.js';
import { EmailChange, PasswordChange, PhoneChange, Section } from '../../../components/account/SecurityForms.jsx';
import NotificationPrefs from '../../../components/account/NotificationPrefs.jsx';
import DevicesList from '../../../components/account/DevicesList.jsx';
import DangerZone from '../../../components/account/DangerZone.jsx';

export default function SettingsPage() {
  const { t } = useTranslation();
  const { user, updatePreferences } = useAuth();
  const { currencies } = useCurrency();
  const toast = useToast();
  const save = (patch) => updatePreferences(patch).then(() => toast.success(t('common.saved'))).catch((e) => toast.error(e));
  // Deactivated currencies stay selectable only if already chosen (historic members keep them).
  const currencyOptions = currencies.filter((c) => c.active !== false || c.code === user?.preferences?.currency).map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }));

  return (
    <div>
      <PageHeader icon={Settings} title={t('settings.title')} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section icon={Globe} title={t('settings.langCurrency')} desc={t('settings.langCurrencyDesc')}>
          <div className="grid gap-3 sm:grid-cols-2">
          <Select label={t('common.language')} value={getSiteLanguage()} onChange={(e) => setSiteLanguage(e.target.value)} options={SITE_LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} />  
            <Select label={t('settings.preferredCurrency')} value={user?.preferences?.currency || 'USD'} onChange={(e) => save({ currency: e.target.value })} options={currencyOptions} />
          </div>
        </Section>
        <PasswordChange />
        <EmailChange />
        <PhoneChange />
        <div className="xl:col-span-2"><NotificationPrefs /></div>
        <DevicesList />
        <DangerZone />
      </div>
    </div>
  );
}
