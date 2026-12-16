import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellRing, CheckCheck, ChevronRight } from 'lucide-react';
import { api } from '../../../api/client.js';
import { getSocket } from '../../../services/socket.js';
import { Spinner } from '../../ui/States.jsx';
import { cn, timeAgo } from '../../../utils/format.js';

/**
 * Member header bell: opens a panel with the latest notifications instead of leaving the page.
 * `unread` comes from the dashboard layout's poll; new notifications also arrive live over the socket.
 */
export default function NotificationBell({ unread = 0 }) {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const [count, setCount] = useState(unread);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const box = useRef(null);

  useEffect(() => { setCount(unread); }, [unread]);

  const loadItems = useCallback(() => api.get('/notifications?limit=15').then((r) => setItems(r.items || [])).catch(() => setItems([])), []);

  useEffect(() => {
    const sock = getSocket();
    const onNew = (n) => {
      setCount((c) => c + 1);
      setItems((list) => (list && n?._id ? [n, ...list.filter((x) => x._id !== n._id)].slice(0, 15) : list));
    };
    sock.on('notification', onNew);
    return () => sock.off('notification', onNew);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    loadItems();
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open, loadItems]);

  const openItem = (n) => {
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
    api.post('/notifications/read', { all: true }).catch(() => {});
  };

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog"
        aria-label={`${t('nav.notifications')}${count ? ` (${count})` : ''}`}
        className={cn('relative rounded-full border p-2.5 transition', open ? 'border-gold-500/50 bg-gold-500/10 text-gold-200' : 'border-white/10 hover:border-gold-500/40')}>
        {count ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
        {count > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold-500 px-1 text-[10px] font-extrabold text-ink-900">{count > 99 ? '99+' : count}</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div role="dialog" aria-label={t('nav.notifications')}
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
            className="fixed inset-x-3 top-[4.5rem] z-50 overflow-hidden rounded-2xl border border-gold-500/20 bg-ink-850 shadow-2xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-[24rem]">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <p className="font-bold">{t('nav.notifications')}</p>
              {count > 0 && <button type="button" onClick={readAll} className="flex items-center gap-1 text-xs font-semibold text-gold-300 hover:text-gold-200"><CheckCheck className="h-4 w-4" />{t('notif.markAllRead')}</button>}
            </div>
            <div className="max-h-[60vh] overflow-y-auto overscroll-contain">
              {items === null ? <div className="grid place-items-center py-10"><Spinner className="h-5 w-5" /></div>
                : !items.length ? <p className="px-4 py-10 text-center text-sm text-sand-500">{t('dash.allCaughtUp')}</p>
                  : items.map((n) => (
                    <button key={n._id} type="button" onClick={() => openItem(n)} className={cn('flex w-full gap-3 border-b border-white/5 px-4 py-3 text-start transition hover:bg-white/5', !n.read && 'bg-gold-500/[0.04]')}>
                      <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-gold-400')} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-sm', n.read ? 'text-sand-300' : 'font-bold text-sand-100')}>{n.title}</span>
                        {n.body && <span className="line-clamp-2 block text-xs text-sand-500">{n.body}</span>}
                        <span className="mt-0.5 block text-[11px] text-sand-500">{timeAgo(n.createdAt, i18n.language)}</span>
                      </span>
                    </button>
                  ))}
            </div>
            <Link to="/dashboard/notifications" onClick={() => setOpen(false)} className="flex items-center justify-center gap-1 border-t border-white/5 px-4 py-3 text-sm font-semibold text-gold-300 hover:bg-white/5 hover:text-gold-200">
              {t('notif.viewAll')}<ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}