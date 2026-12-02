import { api } from '../api/client.js';

let sent = 0;
/** Sends frontend errors to the API error monitor. Never includes form values. */
export function reportClientError(err) {
  if (sent > 20) return; // avoid floods from a render loop
  sent += 1;
  const message = typeof err === 'string' ? err : err?.message || 'Unknown error';
  api.post('/monitoring/client-errors', {
    message: message.slice(0, 500),
    stack: (err?.stack || '').slice(0, 2000),
    url: window.location.pathname,
    userAgent: navigator.userAgent,
  }).catch(() => {});
}
