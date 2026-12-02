import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, ChevronDown, LogOut, Menu, Settings, User } from 'lucide-react';
import LanguageSwitcher from '../../shared/LanguageSwitcher.jsx';
import { Avatar } from '../../ui/Misc.jsx';
import Logo from '../../ui/Logo.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';

export default function Topbar({ title, onMenu, unread = 0 }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-gold-500/10 bg-ink-900/85 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:h-20">
        <button onClick={onMenu} className="hidden rounded-xl border border-white/10 p-2.5 hover:border-gold-500/40 lg:grid" aria-label={t('nav.collapse')}><Menu className="h-5 w-5" /></button>
        <div className="lg:hidden"><Logo to="/dashboard" size="sm" /></div>
        <h1 className="hidden font-display text-xl font-bold lg:block">{title}</h1>
        <div className="ms-auto flex items-center gap-2">
          <div className="hidden sm:block"><LanguageSwitcher compact /></div>
          <Link to="/dashboard/notifications" className="relative rounded-full border border-white/10 p-2.5 hover:border-gold-500/40" aria-label={t('nav.notifications')}>
            <Bell className="h-5 w-5" />
            {unread > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold-500 px-1 text-[10px] font-extrabold text-ink-900">{unread > 99 ? '99+' : unread}</span>}
          </Link>
          <div className="relative" ref={ref}>
            <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full border border-white/10 p-1 pe-3 hover:border-gold-500/40" aria-haspopup="menu" aria-expanded={open}>
              <Avatar src={user?.avatarUrl} name={user?.name} size={32} />
              <span className="hidden max-w-[120px] truncate text-sm font-bold sm:block">{user?.name?.split(' ')[0]}</span>
              <ChevronDown className="h-4 w-4 text-sand-400" />
            </button>
            {open && (
              <div role="menu" className="absolute end-0 mt-2 w-56 overflow-hidden rounded-2xl border border-gold-500/20 bg-ink-800 py-1 shadow-card">
                <div className="border-b border-white/5 px-4 py-3"><p className="font-bold">{user?.name}</p><p className="text-xs text-sand-500">@{user?.username}</p></div>
                <Link role="menuitem" to="/dashboard/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/5"><User className="h-4 w-4" />{t('nav.profile')}</Link>
                <Link role="menuitem" to="/dashboard/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/5"><Settings className="h-4 w-4" />{t('nav.settings')}</Link>
                <button role="menuitem" onClick={async () => { await logout(); nav('/login'); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-loss hover:bg-white/5"><LogOut className="h-4 w-4" />{t('nav.logout')}</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
