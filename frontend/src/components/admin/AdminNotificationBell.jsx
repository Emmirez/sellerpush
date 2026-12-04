import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellRing, CheckCheck } from 'lucide-react';
import { api } from '../../api/client.js';
import { getSocket } from '../../services/socket.js';
import { enablePush, pushSupported } from '../../services/push.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Spinner } from '../ui/States.jsx';
import { cn, timeAgo } from '../../utils/format.js';

/**
 * Admin bell: new live chat messages, support tickets, KYC applications, withdrawals and other staff alerts.
 * Updates instantly over the socket (with a small pop-up), and every 30s as a fallback.
 */
export default function AdminNotificationBell() {
  const nav = useNavigate();
  const toast = useToast();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [pushState, setPushState] = useState(() => (pushSupported() && import.meta.env.VITE_VAPID_PUBLIC_KEY ? Notification.permission : 'unsupported'));
  const [pushBusy, setPushBusy] = useState(false);
  const box = useRef(null);

  const loadCount = useCallback(() => api.get('/notifications/unread-count').then((r) => setCount(r.count || 0)).catch(() => {}), []);
  const loadItems = useCallback(() => api.get('/notifications?limit=15').then((r) => setItems(r.items || [])).catch(() => setItems([])), []);

  useEffect(() => {
    loadCount();
    const timer = setInterval(loadCount, 30000);
    const sock = getSocket();
    const onNew = (n) => {
      setCount((c) => c + 1);
      if (n?.title) toast.info(n.title);
      setItems((list) => (list ? [n, ...list].slice(0, 15) : list));
    };
    sock.on('notification', onNew);
    return () => { clearInterval(timer); sock.off('notification', onNew); };
  }, [loadCount, toast]);

  useEffect(() => {
    if (!open) return undefined;
    loadItems();
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open, loadItems]);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.read) {
      setCount((c) => Math.max(0, c - 1));
      setItems((list) => list?.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
      api.post('/notifications/read', { ids: [n._id] }).catch(() => {});
    }
    if (n.link) nav(n.link);
  };
  const readAll = () => {
    setCount(0);
    setItems((list) => list?.map((x) => ({ ...x, read: true })));
    api.post('/notifications/read', { all: true }).catch(() => loadCount());
  };
  const turnOnPush = async () => {
    setPushBusy(true);
    try { await enablePush(); setPushState('granted'); toast.success('Alerts turned on for this device'); } catch (e) { toast.error(e); setPushState(Notification.permission); } finally { setPushBusy(false); }
  };

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={`Notifications${count ? ` (${count} unread)` : ''}`} aria-expanded={open}
        className={cn('relative grid h-10 w-10 place-items-center rounded-xl border transition', open ? 'border-gold-500/50 bg-gold-500/10 text-gold-200' : 'border-white/10 text-sand-300 hover:border-gold-500/40 hover:text-gold-200')}>
        {count ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
        {count > 0 && <span className="absolute -end-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-loss px-1 text-[11px] font-extrabold text-white ring-2 ring-ink-900">{count > 99 ? '99+' : count}</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
            className="fixed inset-x-3 top-[4.5rem] z-50 overflow-hidden rounded-2xl border border-gold-500/20 bg-ink-850 shadow-2xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-[24rem]">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <p className="font-bold">Notifications</p>
              {count > 0 && <button type="button" onClick={readAll} className="flex items-center gap-1 text-xs font-semibold text-gold-300 hover:text-gold-200"><CheckCheck className="h-4 w-4" />Mark all read</button>}
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {items === null ? <div className="grid place-items-center py-10"><Spinner className="h-5 w-5" /></div>
                : !items.length ? <p className="px-4 py-10 text-center text-sm text-sand-500">You're all caught up.</p>
                  : items.map((n) => (
                    <button key={n._id} type="button" onClick={() => openItem(n)} className={cn('flex w-full gap-3 border-b border-white/5 px-4 py-3 text-start transition hover:bg-white/5', !n.read && 'bg-gold-500/[0.04]')}>
                      <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-gold-400')} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-sm', n.read ? 'text-sand-300' : 'font-bold text-sand-100')}>{n.title}</span>
                        {n.body && <span className="line-clamp-2 block text-xs text-sand-500">{n.body}</span>}
                        <span className="mt-0.5 block text-[11px] text-sand-500">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  ))}
            </div>
            {pushState === 'default' && (
              <div className="border-t border-white/5 p-3">
                <button type="button" onClick={turnOnPush} disabled={pushBusy} className="btn-ghost btn-sm w-full">{pushBusy ? <Spinner className="h-4 w-4 text-current" /> : <BellRing className="h-4 w-4" />}Get alerts on this device, even when the tab is closed</button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}