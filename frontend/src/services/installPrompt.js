/**
 * "Install app" support.
 * Android / desktop Chrome & Edge fire `beforeinstallprompt`; we keep it so a button can show the native install dialog.
 * iPhone / iPad Safari has no install API: people add the site from Share → Add to Home Screen, so we show steps instead.
 * Imported once in main.jsx so the event is caught even before the landing page mounts.
 */
let deferred = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; try { localStorage.setItem('sp_app_installed', '1'); } catch { /* ignore */ } emit(); });
}

export const isIOS = () => typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const isStandalone = () => typeof window !== 'undefined'
  && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

export const canPrompt = () => !!deferred;
export function onInstallChange(fn) { subs.add(fn); return () => subs.delete(fn); }

/** Shows the browser's install dialog. Resolves to 'accepted', 'dismissed' or 'unavailable'. */
export async function promptInstall() {
  if (!deferred) return 'unavailable';
  const e = deferred; deferred = null; emit();
  e.prompt();
  const { outcome } = await e.userChoice;
  return outcome;
}