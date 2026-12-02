import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { AlertOctagon, ArrowUpRight, Info, Megaphone, Rocket, ShieldAlert, Sparkles, UserCog, Wrench, X } from 'lucide-react';
import { api } from '../../api/client.js';
import { getSocket } from '../../services/socket.js';
import { cn } from '../../utils/format.js';

/** Look of each announcement type. */
export const ANNOUNCEMENT_STYLES = {
  info: { icon: Info, box: 'border-sky-500/30 bg-sky-500/10', iconBox: 'bg-sky-500/15 text-sky-300', chip: 'text-sky-300' },
  maintenance: { icon: Wrench, box: 'border-gold-500/35 bg-gold-500/10', iconBox: 'bg-gold-500/15 text-gold-300', chip: 'text-gold-300' },
  security: { icon: ShieldAlert, box: 'border-orange-500/35 bg-orange-500/10', iconBox: 'bg-orange-500/15 text-orange-300', chip: 'text-orange-300' },
  feature: { icon: Sparkles, box: 'border-violet-500/30 bg-violet-500/10', iconBox: 'bg-violet-500/15 text-violet-300', chip: 'text-violet-300' },
  critical: { icon: AlertOctagon, box: 'border-loss/45 bg-loss/10', iconBox: 'bg-loss/15 text-loss', chip: 'text-loss' },
    campaign: { icon: Rocket, box: 'border-gold-400/45 bg-gradient-to-r from-gold-500/20 via-gold-500/5 to-transparent', iconBox: 'bg-gold-500/20 text-gold-200', chip: 'text-gold-300' },
  account: { icon: UserCog, box: 'border-emerald-500/30 bg-emerald-500/10', iconBox: 'bg-emerald-500/15 text-emerald-300', chip: 'text-emerald-300' },
};

/** One banner. Also used as the live preview in Admin → Announcements. */
export function AnnouncementCard({ a, onDismiss, preview = false }) {
  const { t } = useTranslation();
  const st = ANNOUNCEMENT_STYLES[a.type] || ANNOUNCEMENT_STYLES.info;
  const Icon = st.icon || Megaphone;
  const external = a.ctaUrl && !a.ctaUrl.startsWith('/');
  const label = a.ctaLabel || t('announce.learnMore');
  const ctaEl = (cls) => a.ctaUrl && (preview
    ? <span className={cls}>{label}</span>
    : external
      ? <a href={a.ctaUrl} target="_blank" rel="noopener noreferrer" className={cls}>{label}<ArrowUpRight className="h-4 w-4" /></a>
      : <Link to={a.ctaUrl} className={cls}>{label}</Link>);
  return (
    <div role={a.type === 'critical' ? 'alert' : 'status'} className={cn('rounded-2xl border p-4', st.box)}>
      <div className="flex items-start gap-3 sm:items-center">
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl sm:h-10 sm:w-10', st.iconBox)}><Icon className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className={cn('text-[11px] font-extrabold uppercase tracking-[0.16em]', st.chip)}>{t(`announce.types.${a.type}`)}</p>
          <p className="font-bold text-sand-100">{a.title}</p>
          <p className="mt-0.5 whitespace-pre-line text-sm text-sand-300">{a.message}</p>
        </div>
        {a.ctaUrl && <div className="hidden shrink-0 sm:block">{ctaEl('btn-gold btn-sm')}</div>}
        {a.type !== 'critical' && onDismiss && (
          <button type="button" onClick={onDismiss} aria-label={t('announce.close')} className="-me-1 -mt-1 shrink-0 self-start rounded-lg p-1.5 text-sand-400 transition hover:bg-white/10 hover:text-sand-100">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {a.ctaUrl && <div className="mt-3 sm:hidden">{ctaEl('btn-gold btn-sm w-full')}</div>}
    </div>
  );
}

/** Live announcements at the top of every dashboard page. Refreshes over the socket and every 2 minutes. */
export default function AnnouncementBanners() {
  const [items, setItems] = useState([]);
  const load = useCallback(() => api.get('/announcements').then((r) => setItems(r.announcements || [])).catch(() => {}), []);

  useEffect(() => {
    load();
    const sock = getSocket();
    const onChange = () => setTimeout(load, 300);
    sock.on('announcement', onChange);
    const timer = setInterval(load, 120000);
    return () => { sock.off('announcement', onChange); clearInterval(timer); };
  }, [load]);

  const dismiss = (id) => {
    setItems((list) => list.filter((a) => a._id !== id));
    api.post(`/announcements/${id}/dismiss`).catch(() => load());
  };

  if (!items.length) return null;
  return (
    <div className="mb-5 space-y-3">
      <AnimatePresence initial={false}>
        {items.map((a) => (
          <motion.div key={a._id} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} transition={{ duration: 0.2 }}>
            <AnnouncementCard a={a} onDismiss={() => dismiss(a._id)} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}