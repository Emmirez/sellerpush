import { Suspense, useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronRight, MessageCircle, ShieldAlert } from 'lucide-react';
import NavList from '../components/dashboard/nav/NavList.jsx';
import BottomNav from '../components/dashboard/nav/BottomNav.jsx';
import Topbar from '../components/dashboard/nav/Topbar.jsx';
import Drawer from '../components/ui/Drawer.jsx';
import Logo from '../components/ui/Logo.jsx';
import { Avatar } from '../components/ui/Misc.jsx';
import { PageLoader } from '../components/ui/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import { cn } from '../utils/format.js';
import { MEMBER_NAV } from '../data/navigation.js';
import { useChatUnread } from '../hooks/useChatUnread.js';
import EconomicTicker from '../components/dashboard/EconomicTicker.jsx';
import AnnouncementBanners from '../components/dashboard/AnnouncementBanners.jsx';
import PushBanner from '../components/dashboard/PushBanner.jsx';
import BackLink from '../components/ui/BackLink.jsx';

function useTitle() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const all = MEMBER_NAV.flatMap((s) => s.items).filter((i) => i.to);
  const match = all.filter((i) => pathname === i.to.split('?')[0] || pathname.startsWith(`${i.to.split('?')[0]}/`)).sort((a, b) => b.to.length - a.to.length)[0];
  return match ? t(match.label) : t('nav.dashboard');
}

function AccountBanner() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  if (!user) return null;
  if (user.status === 'suspended') {
    return (
      <div className="mb-5 flex gap-3 rounded-2xl border border-loss/30 bg-loss/10 p-4 text-sm">
        <ShieldAlert className="h-5 w-5 shrink-0 text-loss" />
        <p>{user.suspension?.endsAt ? t('dash.suspendedUntil', { date: new Date(user.suspension.endsAt).toLocaleDateString(i18n.language) }) : t('dash.suspended')} <Link to="/dashboard/support" className="font-bold underline">{t('dash.contactSupport')}</Link></p>
      </div>
    );
  }
  if (user.activeWarnings > 0) {
    return (
      <Link to="/dashboard/notifications?tab=warnings" className="mb-5 flex gap-3 rounded-2xl border border-gold-500/30 bg-gold-500/10 p-4 text-sm">
        <ShieldAlert className="h-5 w-5 shrink-0 text-gold-400" />
        <p>{t('dash.warnings', { count: user.activeWarnings })}</p>
      </Link>
    );
  }
  return null;
}

export default function DashboardLayout() {
  const { t } = useTranslation();
  const { user, updatePreferences } = useAuth();
  const { pathname } = useLocation();
  const title = useTitle();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(!!user?.preferences?.sidebarCollapsed);
  const [unread, setUnread] = useState(0);
  const chatUnread = useChatUnread('member');

  useEffect(() => {
    let alive = true;
    const load = () => api.get('/notifications/unread-count').then((r) => alive && setUnread(r.count || 0)).catch(() => {});
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, [pathname]);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    updatePreferences({ sidebarCollapsed: next }).catch(() => {});
  };

  return (
    <div className="min-h-[100dvh] bg-ink-900">
      <aside className={cn('fixed inset-y-0 start-0 z-40 hidden flex-col border-e border-gold-500/10 bg-ink-850 transition-[width] duration-300 lg:flex', collapsed ? 'w-[84px]' : 'w-[280px]')}>
        <div className={cn('flex h-20 items-center border-b border-gold-500/10', collapsed ? 'justify-center' : 'px-6')}>
          <Logo to="/dashboard" showText={!collapsed} />
        </div>
        <div className="flex-1 overflow-y-auto pt-5"><NavList collapsed={collapsed} /></div>
        {!collapsed && (
          <div className="border-t border-gold-500/10 p-4">
            <Link to="/dashboard/profile" className="flex items-center gap-3 rounded-2xl border border-white/5 bg-ink-800 p-3 hover:border-gold-500/30">
              <Avatar src={user?.avatarUrl} name={user?.name} size={40} />
              <div className="min-w-0"><p className="truncate font-bold">{user?.name}</p><p className="truncate text-xs text-sand-500">@{user?.username}</p></div>
            </Link>
            <div className="mt-3 flex justify-center"><BackLink to="/">{t('nav.backToSite')}</BackLink></div>
          </div>
        )}
      </aside>

      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        title={<Logo to="/dashboard" />}
        width="w-[72vw] max-w-[270px]"
        footer={(
          <Link to="/dashboard/profile" onClick={() => setDrawer(false)} className="group flex items-center gap-3 rounded-2xl border border-gold-500/15 bg-ink-800 p-3 transition hover:border-gold-500/40">
            <Avatar src={user?.avatarUrl} name={user?.name} size={42} />
            <div className="min-w-0 flex-1"><p className="truncate font-bold">{user?.name}</p><p className="truncate text-xs text-sand-500">@{user?.username}</p></div>
            <ChevronRight className="h-4 w-4 shrink-0 text-sand-500 transition group-hover:text-gold-300 rtl:rotate-180" />
          </Link>
        )}
      >
        <NavList onNavigate={() => setDrawer(false)} />
      </Drawer>

      <div className={cn('transition-[padding] duration-300', collapsed ? 'lg:ps-[84px]' : 'lg:ps-[280px]')}>
        <Topbar title={title} onMenu={toggleSidebar} unread={unread} />
        <EconomicTicker />
        <main className="mx-auto max-w-[1400px] px-4 pb-32 pt-5 sm:px-6 lg:pb-12 lg:pt-8">
          <AnnouncementBanners />
          <AccountBanner />
          <PushBanner />
          <AnimatePresence mode="wait">
            <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
              <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {!pathname.startsWith('/dashboard/support') && (
        <Link to="/dashboard/support" className="fixed bottom-24 end-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-b from-gold-300 to-gold-500 text-ink-900 shadow-gold transition hover:scale-105 lg:bottom-6" aria-label={t('nav.support')}>
          <MessageCircle className="h-6 w-6" />
          {chatUnread > 0 && <span className="absolute -end-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-loss px-1.5 text-xs font-extrabold text-white ring-2 ring-ink-900">{chatUnread > 99 ? '99+' : chatUnread}</span>}
        </Link>
      )}
      <BottomNav onMore={() => setDrawer(true)} />
    </div>
  );
}