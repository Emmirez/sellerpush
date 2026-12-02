import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Bell, Share, SquarePlus, Smartphone, X } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { Spinner } from '../ui/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { enablePush, ensurePushSubscription, pushSupported } from '../../services/push.js';
import { isIOS, isStandalone } from '../../services/installPrompt.js';

const KEY = 'sp_push_dismissed_at';
const DAYS = 14;
const dismissedRecently = () => {
  try { const t = Number(localStorage.getItem(KEY)); return t && Date.now() - t < DAYS * 86400000; } catch { return false; }
};

/**
 * Asks members to turn on push notifications (browser tab or installed app).
 * iPhone/iPad only allow web push from the Home Screen app, so there it explains how to install first.
 * Closing it hides it for 14 days. If permission is already granted, this device is registered silently.
 */
export default function PushBanner() {
  const { t } = useTranslation();
  const toast = useToast();
  const [mode, setMode] = useState(null); // 'ask' | 'ios'
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if (!import.meta.env.VITE_VAPID_PUBLIC_KEY) return;
    ensurePushSubscription();
    if (dismissedRecently()) return;
    if (pushSupported() && Notification.permission === 'default') setMode('ask');
    else if (isIOS() && !isStandalone()) setMode('ios'); // Safari tab: push needs the Home Screen app
  }, []);

  const hide = () => { setMode(null); try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } };
  const allow = async () => {
    setBusy(true);
    try { await enablePush(); toast.success(t('dash.pushEnabled')); setMode(null); } catch (e) { toast.error(e); if (Notification.permission === 'denied') setMode(null); } finally { setBusy(false); }
  };

  if (!mode) return null;
  return (
    <>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
        className="relative mb-5 overflow-hidden rounded-2xl border border-gold-500/30 bg-ink-800 p-4 ps-5 sm:flex sm:items-center sm:gap-4">
        <span className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-gold-300 to-gold-600" aria-hidden="true" />
        <div className="flex flex-1 items-start gap-3 sm:items-center">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-500/15 text-gold-300">
            {mode === 'ios' ? <Smartphone className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1 pe-6 sm:pe-0">
            <p className="font-bold text-sand-100">{t(mode === 'ios' ? 'push.iosTitle' : 'push.bannerTitle')}</p>
            <p className="mt-0.5 text-sm text-sand-300">{t(mode === 'ios' ? 'push.iosText' : 'push.bannerText')}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 sm:mt-0">
          {mode === 'ask'
            ? <button className="btn-gold btn-sm flex-1 sm:flex-none" onClick={allow} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Bell className="h-4 w-4" />}{t('push.allowButton')}</button>
            : <button className="btn-gold btn-sm flex-1 sm:flex-none" onClick={() => setSteps(true)}><SquarePlus className="h-4 w-4" />{t('push.howToInstall')}</button>}
          <button onClick={hide} className="absolute end-2 top-2 rounded-lg p-1.5 text-sand-400 transition hover:bg-white/10 hover:text-sand-100 sm:static" aria-label={t('common.close')}><X className="h-4 w-4" /></button>
        </div>
      </motion.div>

      <Modal open={steps} onClose={() => setSteps(false)} title={t('install.iosTitle')}
        footer={<button className="btn-gold" onClick={() => setSteps(false)}>{t('install.gotIt')}</button>}>
        <ol className="space-y-3">
          {[[Share, 'install.step1'], [SquarePlus, 'install.step2'], [Smartphone, 'install.step3'], [Bell, 'push.iosStep4']].map(([Icon, k], i) => (
            <li key={k} className="flex gap-3 rounded-2xl border border-white/10 bg-ink-900/60 p-3 text-sm text-sand-300">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold-500/40 font-display font-bold text-gold-300">{i + 1}</span>
              <span className="flex flex-1 items-start gap-2"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />{t(k)}</span>
            </li>
          ))}
        </ol>
      </Modal>
    </>
  );
}