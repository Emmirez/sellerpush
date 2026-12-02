import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { canPrompt, isIOS, isStandalone, onInstallChange, promptInstall } from '../../services/installPrompt.js';

const DISMISS_KEY = 'sp_install_dismissed_at';
const DISMISS_DAYS = 14;
const dismissedRecently = () => {
  try { const at = Number(localStorage.getItem(DISMISS_KEY)); return at && Date.now() - at < DISMISS_DAYS * 86400000; } catch { return false; }
};
const consentGiven = () => { try { return !!localStorage.getItem('sp_cookie_consent'); } catch { return true; } };

/** Landing page: floating "Install the app" card — native install on Android, Add-to-Home-Screen steps on iPhone. */
export default function InstallApp() {
  const { t } = useTranslation();
  const [ready, setReady] = useState(canPrompt());
  const [show, setShow] = useState(false);
  const [steps, setSteps] = useState(false);
  const ios = isIOS();

  useEffect(() => onInstallChange(() => setReady(canPrompt())), []);

  // Appear a few seconds after the visitor arrives, and only once the cookie banner has been answered.
  useEffect(() => {
    if (isStandalone() || dismissedRecently()) return undefined;
    let timer;
    const tick = () => { if (consentGiven()) setShow(true); else timer = setTimeout(tick, 2000); };
    timer = setTimeout(tick, 4000);
    return () => clearTimeout(timer);
  }, []);

  const dismiss = () => { setShow(false); try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ } };
  const install = async () => {
    if (ios) { setSteps(true); return; }
    const r = await promptInstall();
    if (r === 'accepted') setShow(false);
  };

  // Android/desktop: only when the browser allows installing. iPhone: always (manual steps).
  const visible = show && (ios || ready);

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.aside
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-md pb-safe sm:inset-x-auto sm:end-5 sm:bottom-5"
            role="dialog" aria-label={t('install.title')}
          >
            <div className="relative overflow-hidden rounded-3xl border border-gold-500/30 bg-gradient-to-br from-ink-750 via-ink-800 to-ink-900 p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
              <div className="pointer-events-none absolute -end-8 -top-8 h-28 w-28 rounded-full bg-gold-500/20 blur-3xl" />
              <button type="button" onClick={dismiss} aria-label={t('install.later')} className="absolute end-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full text-sand-400 transition hover:bg-white/5 hover:text-sand-100"><X className="h-4 w-4" /></button>
              <div className="relative flex items-center gap-3 pe-6">
                <img src="/icons/icon-192.png" onError={(e) => { e.currentTarget.src = '/logo.png'; }} alt="" className="h-12 w-12 shrink-0 rounded-2xl border border-gold-500/30 bg-ink-900 object-cover" />
                <div className="min-w-0">
                  <p className="font-bold leading-tight">{t('install.title')}</p>
                  <p className="mt-0.5 text-xs text-sand-400">{t(ios ? 'install.textIos' : 'install.text')}</p>
                </div>
              </div>
              <div className="relative mt-3 flex gap-2">
                <button type="button" onClick={install} className="btn-gold btn-sm flex-1">
                  {ios ? <PlusSquare className="h-4 w-4" /> : <Download className="h-4 w-4" />}{t(ios ? 'install.addToHome' : 'install.install')}
                </button>
                <button type="button" onClick={dismiss} className="btn-ghost btn-sm">{t('install.later')}</button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <Modal open={steps} onClose={() => setSteps(false)} title={t('install.iosTitle')} subtitle={t('install.iosSubtitle')} size="sm">
        <ol className="space-y-3">
          {[
            [Share, t('install.step1')],
            [PlusSquare, t('install.step2')],
            [Smartphone, t('install.step3')],
          ].map(([Icon, text], i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-ink-900/70 p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-500/15 text-sm font-extrabold text-gold-300">{i + 1}</span>
              <Icon className="h-5 w-5 shrink-0 text-gold-400" />
              <span className="text-sm text-sand-200">{text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-sand-500">{t('install.iosNote')}</p>
        <button type="button" className="btn-gold mt-4 w-full" onClick={() => { setSteps(false); dismiss(); }}>{t('install.gotIt')}</button>
      </Modal>
    </>
  );
}