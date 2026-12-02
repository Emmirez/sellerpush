import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Laptop, MonitorSmartphone, Smartphone, Trash2 } from 'lucide-react';
import { api, getDeviceId } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useToast } from '../../context/ToastContext.jsx';
import ConfirmDialog from '../ui/ConfirmDialog.jsx';
import { AsyncBlock } from '../ui/States.jsx';
import { Section } from './SecurityForms.jsx';
import { formatDateTime } from '../../utils/format.js';

/** Up to five devices. Members can remove other devices; there is no "log out everywhere" button (spec §7). */
export default function DevicesList() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/account/devices'), []);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const me = getDeviceId();
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/account/devices/${del.id}`); setDel(null); reload(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  return (
    <Section icon={MonitorSmartphone} title={t('settings.devices')} desc={t('account.devicesInUse', { count: data?.devices?.length ?? 0, limit: data?.limit ?? 5 })}>
      <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.devices?.length}>
        <ul className="space-y-2">
          {data?.devices?.map((d) => {
            const Icon = /mobile|android|iphone/i.test(d.name) ? Smartphone : Laptop;
            const current = d.deviceKey === me || d.current;
            return (
              <li key={d.id} className="flex items-center gap-3 rounded-2xl border border-white/5 bg-ink-900/60 p-3">
                <Icon className="h-5 w-5 text-gold-400" />
                <div className="flex-1"><p className="text-sm font-bold">{d.name}{current && <span className="ms-2 chip border border-profit/30 text-profit">{t('settings.thisDevice')}</span>}</p>
                  <p className="text-xs text-sand-500">{t('account.lastActive', { date: formatDateTime(d.lastActiveAt, i18n.language) })}{d.location ? ` · ${d.location}` : ''}</p></div>
                {!current && <button className="rounded-lg p-2 text-sand-500 hover:text-loss" onClick={() => setDel(d)} aria-label={t('account.removeDevice')}><Trash2 className="h-4 w-4" /></button>}
              </li>
            );
          })}
        </ul>
      </AsyncBlock>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} danger title={t('account.removeDevice')} message={t('account.removeDeviceMsg', { name: del?.name })} />
    </Section>
  );
}
