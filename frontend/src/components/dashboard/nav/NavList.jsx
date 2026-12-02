import { NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MEMBER_NAV } from '../../../data/navigation.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { cn } from '../../../utils/format.js';
import { useChatUnread } from '../../../hooks/useChatUnread.js';
import CountBadge from '../../ui/CountBadge.jsx';

/** Shared nav list for the desktop sidebar (collapsible) and the mobile "More" drawer. */
export default function NavList({ collapsed = false, onNavigate }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const nav = useNavigate();
  const chatUnread = useChatUnread('member');

  const handle = async (item) => {
    if (item.action === 'logout') { await logout(); nav('/login'); }
    onNavigate?.();
  };

  return (
    <nav className="space-y-5 px-3 pb-6">
      {MEMBER_NAV.map((section, si) => (
        <div key={si}>
          {section.title && !collapsed && <p className="mb-1.5 px-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-sand-500">{t(section.title)}</p>}
          {section.title && collapsed && <div className="mx-3 mb-2 h-px bg-white/5" />}
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const cls = ({ isActive } = {}) => cn(
                'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition',
                collapsed && 'justify-center px-0',
                item.highlight ? 'text-gold-300 hover:bg-gold-500/10' : isActive ? 'bg-gold-500/10 text-gold-200' : 'text-sand-300 hover:bg-white/5 hover:text-sand-100'
              );
              const inner = (active) => (
                <>
                  {active && <span className="absolute start-0 top-2 h-[calc(100%-1rem)] w-1 rounded-e-full bg-gold-400" />}
                  <span className="relative shrink-0"><Icon className={cn('h-5 w-5', item.highlight && 'text-gold-400')} />{collapsed && item.to === '/dashboard/support' && <CountBadge dot count={chatUnread} className="-end-1 -top-1" />}</span>
                  {!collapsed && <span className="truncate">{t(item.label)}</span>}
                  {!collapsed && item.to === '/dashboard/support' && <CountBadge count={chatUnread} />}
                  {collapsed && <span className="pointer-events-none absolute start-full z-50 ms-3 hidden whitespace-nowrap rounded-lg bg-ink-700 px-2.5 py-1.5 text-xs group-hover:block">{t(item.label)}</span>}
                </>
              );
              return (
                <li key={item.label}>
                  {item.action ? (
                    <button className={cls()} onClick={() => handle(item)} aria-label={t(item.label)}>{inner(false)}</button>
                  ) : (
                    <NavLink to={item.to} end={item.end} className={cls} onClick={() => onNavigate?.()} aria-label={collapsed ? t(item.label) : undefined}>
                      {({ isActive }) => inner(isActive && !item.highlight)}
                    </NavLink>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
