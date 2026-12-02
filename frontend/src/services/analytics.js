import { api } from '../api/client.js';

const KEY = 'sp_cookie_consent';

export function getConsent() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function setConsent(value) {
  try { localStorage.setItem(KEY, value); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('sp-consent', { detail: value }));
}

function sessionId() {
  try {
    let id = sessionStorage.getItem('sp_sid');
    if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('sp_sid', id); }
    return id;
  } catch { return 'anon'; }
}

/** Analytics only runs after the visitor accepts cookies (spec §5, §27). */
export function track(type, data = {}) {
  if (getConsent() !== 'accepted') return;
  api.post('/public/analytics', {
    type,
    path: window.location.pathname,
    referrer: document.referrer || undefined,
    sessionId: sessionId(),
    screen: `${window.innerWidth}x${window.innerHeight}`,
    ...data,
  }).catch(() => {});
}
