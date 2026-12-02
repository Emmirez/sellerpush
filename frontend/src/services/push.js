import { api } from '../api/client.js';
import i18n from '../i18n/index.js';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Asks permission and registers this browser for web push (PWA, where supported). */
export async function enablePush() {
  if (!pushSupported()) throw new Error(i18n.t('push.unsupported'));
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key) throw new Error(i18n.t('push.notConfigured'));
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error(i18n.t('push.denied'));
  await subscribe(key);
  return true;
}

async function subscribe(key) {
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
  await api.post('/notifications/push-subscriptions', sub.toJSON());
}

/**
 * Permission already granted (earlier visit, other tab, or the installed app): make sure this
 * browser/device is registered with the signed-in account. Silent, once per session.
 */
export async function ensurePushSubscription() {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key || !pushSupported() || Notification.permission !== 'granted') return;
  try { if (sessionStorage.getItem('sp_push_synced') === '1') return; } catch { /* ignore */ }
  try { await subscribe(key); sessionStorage.setItem('sp_push_synced', '1'); } catch { /* try again next session */ }
}
