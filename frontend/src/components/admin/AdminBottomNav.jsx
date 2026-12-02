import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Gauge, LayoutGrid } from 'lucide-react';
import { ADMIN_NAV } from '../../data/adminNavigation.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../utils/format.js';
import { useChatUnread } from '../../hooks/useChatUnread.js';
import { useAdminCounts, COUNT_PATHS } from '../../hooks/useAdminCounts.js';
import CountBadge from '../ui/CountBadge.jsx';

/** Preferred shortcuts, in order. Each admin sees the first three their role allows. */
const PREFERRED = ['/admin/members', '/admin/deposits', '/admin/support', '/admin/withdrawals', '/admin/campaigns', '/admin/tickets', '/admin/kyc', '/admin/cms', '/admin/analytics'];
const SHORT = { '/admin/members': 'Members', '/admin/deposits': 'Deposits', '/admin/support': 'Chat', '/admin/withdrawals': 'Payouts', '/admin/campaigns': 'Campaigns', '/admin/tickets': 'Tickets', '/admin/kyc': 'KYC', '/admin/cms': 'Content', '/admin/analytics': 'Analytics' };

/** Mobile bottom navigation for the admin dashboard: More, shortcut, Home, shortcut, shortcut. */
export default function AdminBottomNav({ onMore }) {
  const { can, isSuper } = useAuth();
  const chatUnread = useChatUnread('staff', isSuper || can('support.view'));
  const all = ADMIN_NAV.flatMap((s) => s.items).filter((i) => (i.perm === 'super' ? isSuper : can(i.perm)));
  const shortcuts = PREFERRED.map((to) => all.find((i) => i.to === to)).filter(Boolean).slice(0, 3);
  const counts = useAdminCounts();
  const badge = (to) => (to === '/admin/support' ? chatUnread : counts[COUNT_PATHS[to]] || 0);
  // "More" shows a dot when something waiting isn't one of the visible shortcuts
  const hiddenWaiting = ['/admin/support', ...Object.keys(COUNT_PATHS)].some((to) => all.some((i) => i.to === to) && !shortcuts.some((x) => x.to === to) && badge(to) > 0);
  const items = [
    { key: 'more', label: 'More', icon: LayoutGrid, onClick: onMore },
    shortcuts[0],
    { key: 'home', label: 'Home', icon: Gauge, to: '/admin', end: true, center: true },
    shortcuts[1],
    shortcuts[2],
  ].filter(Boolean);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-500/15 bg-ink-900/90 pb-safe backdrop-blur-xl lg:hidden" aria-label="Admin">
      <ul className="mx-auto grid max-w-md px-2 pt-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((it) => {
          const Icon = it.icon;
          const label = it.key ? it.label : SHORT[it.to] || it.label;
          const content = (active) => (
            <span className="relative flex flex-col items-center gap-1 py-1">
              {it.center ? (
                <motion.span whileTap={{ scale: 0.9 }} className={cn('-mt-6 grid h-14 w-14 place-items-center rounded-2xl border-4 border-ink-900 shadow-gold', active ? 'bg-gradient-to-b from-gold-300 to-gold-500 text-ink-900' : 'bg-ink-700 text-gold-300')}>
                  <Icon className="h-6 w-6" />
                </motion.span>
              ) : (
                <>
                  {active && <motion.span layoutId="admin-bottom-pill" className="absolute -top-2 h-1 w-8 rounded-full bg-gold-400" />}
                <span className="relative"><Icon className={cn('h-5 w-5', active ? 'text-gold-300' : 'text-sand-400')} />{it.key === 'more' ? hiddenWaiting && <CountBadge dot count={1} className="-end-1.5 -top-1" /> : <CountBadge dot count={badge(it.to)} className="-end-1.5 -top-1" />}</span>
                </>
              )}
              <span className={cn('text-[11px] font-bold', active ? 'text-gold-200' : 'text-sand-500')}>{label}</span>
            </span>
          );
          return (
            <li key={it.key || it.to}>
              {it.onClick ? (
                <button type="button" onClick={it.onClick} className="w-full" aria-label={label}>{content(false)}</button>
              ) : (
                <NavLink to={it.to} end={it.end} className="block" aria-label={label}>{({ isActive }) => content(isActive)}</NavLink>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
