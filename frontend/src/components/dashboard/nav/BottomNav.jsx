import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Home, LayoutGrid, Rocket, User, Wallet } from 'lucide-react';
import { cn } from '../../../utils/format.js';
import { useChatUnread } from '../../../hooks/useChatUnread.js';
import CountBadge from '../../ui/CountBadge.jsx';

/** Mobile bottom navigation — exact order: More, Push, Home, Deposit, Profile (spec §26). */
export default function BottomNav({ onMore }) {
  const { t } = useTranslation();
  const chatUnread = useChatUnread('member');
  const items = [
    { key: 'more', label: t('nav.more'), icon: LayoutGrid, onClick: onMore },
    { key: 'push', label: t('nav.push'), icon: Rocket, to: '/dashboard/campaigns' },
    { key: 'home', label: t('nav.home'), icon: Home, to: '/dashboard', end: true, center: true },
    { key: 'deposit', label: t('nav.deposit'), icon: Wallet, to: '/dashboard/deposit' },
    { key: 'profile', label: t('nav.profile'), icon: User, to: '/dashboard/profile' },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-500/15 bg-ink-900/90 pb-safe backdrop-blur-xl lg:hidden" aria-label={t('ui.primary')}>
      <ul className="mx-auto grid max-w-md grid-cols-5 px-2 pt-2">
        {items.map((it) => {
          const Icon = it.icon;
          const content = (active) => (
            <span className="relative flex flex-col items-center gap-1 py-1">
              {it.center ? (
                <motion.span whileTap={{ scale: 0.9 }} className={cn('-mt-6 grid h-14 w-14 place-items-center rounded-2xl border-4 border-ink-900 shadow-gold', active ? 'bg-gradient-to-b from-gold-300 to-gold-500 text-ink-900' : 'bg-ink-700 text-gold-300')}>
                  <Icon className="h-6 w-6" />
                </motion.span>
              ) : (
                <>
                  {active && <motion.span layoutId="bottom-pill" className="absolute -top-2 h-1 w-8 rounded-full bg-gold-400" />}
                  <span className="relative"><Icon className={cn('h-5 w-5', active ? 'text-gold-300' : 'text-sand-400')} />{it.key === 'more' && <CountBadge dot count={chatUnread} className="-end-1.5 -top-1" />}</span>
                </>  
              )}
              <span className={cn('text-[11px] font-bold', active ? 'text-gold-200' : 'text-sand-500')}>{it.label}</span>
            </span>
          );
          return (
            <li key={it.key}>
              {it.onClick ? (
                <button onClick={it.onClick} className="w-full" aria-label={it.label}>{content(false)}</button>
              ) : (
                <NavLink to={it.to} end={it.end} className="block" aria-label={it.label}>{({ isActive }) => content(isActive)}</NavLink>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
