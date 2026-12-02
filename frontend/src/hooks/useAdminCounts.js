import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { getSocket } from '../services/socket.js';

/**
 * Admin menu badges for items waiting on staff: open tickets, KYC reviews and withdrawals.
 * One shared store. Updates over the socket when something new arrives, after any admin action
 * (window event 'sp:admin-counts'), on page change, and every 30s as a fallback.
 */
const EMPTY = { tickets: 0, kyc: 0, withdrawals: 0 };
const s = { counts: EMPTY, subs: new Set(), timer: null, handler: null, inflight: null };

function publish(c) { s.counts = { ...EMPTY, ...c }; s.subs.forEach((f) => f(s.counts)); }
function refresh() {
  if (!s.inflight) s.inflight = api.get('/admin/menu-counts').then((r) => publish(r.counts)).catch(() => {}).finally(() => { s.inflight = null; });
  return s.inflight;
}
function start() {
  s.handler = () => setTimeout(refresh, 400);
  getSocket().on('staff:attention', s.handler);
  window.addEventListener('sp:admin-counts', s.handler);
  s.timer = setInterval(refresh, 30000);
}
function stop() {
  getSocket().off('staff:attention', s.handler);
  window.removeEventListener('sp:admin-counts', s.handler);
  clearInterval(s.timer); s.timer = null;
}

/** Badge count per admin menu path. */
export const COUNT_PATHS = { '/admin/tickets': 'tickets', '/admin/kyc': 'kyc', '/admin/withdrawals': 'withdrawals' };

export function useAdminCounts() {
  const [counts, setCounts] = useState(s.counts);
  const { pathname } = useLocation();
  useEffect(() => {
    s.subs.add(setCounts); setCounts(s.counts);
    if (s.subs.size === 1) start();
    return () => { s.subs.delete(setCounts); if (!s.subs.size) stop(); };
  }, []);
  useEffect(() => { refresh(); }, [pathname]);
  return counts;
}