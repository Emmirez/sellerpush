import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { ADMIN_NAV } from '../data/adminNavigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from '../components/ui/Logo.jsx';
import Drawer from '../components/ui/Drawer.jsx';
import { Avatar } from '../components/ui/Misc.jsx';
import { PageLoader } from '../components/ui/States.jsx';
import { cn } from '../utils/format.js';
import { useChatUnread } from '../hooks/useChatUnread.js';
import { useAdminCounts, COUNT_PATHS } from '../hooks/useAdminCounts.js';
import CountBadge from '../components/ui/CountBadge.jsx';
import AdminBottomNav from '../components/admin/AdminBottomNav.jsx';
import BackLink from '../components/ui/BackLink.jsx';
import AdminNotificationBell from '../components/admin/AdminNotificationBell.jsx';

function Nav({ onNavigate }) {
  const { can, isSuper } = useAuth();
  const chatUnread = useChatUnread('staff', isSuper || can('support.view'));
  const counts = useAdminCounts();
  const badge = (to) => (to === '/admin/support' ? chatUnread : counts[COUNT_PATHS[to]] || 0);
  return (
    <nav className="space-y-5 px-3 pb-6">
      {ADMIN_NAV.map((s) => {
        const items = s.items.filter((i) => (i.perm === 'super' ? isSuper : can(i.perm)));
        if (!items.length) return null;
        return (
          <div key={s.title}>
            <p className="mb-1.5 px-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-sand-500">{s.title}</p>
            <ul className="space-y-0.5">
              {items.map((i) => (
                <li key={i.to}>
                  <NavLink to={i.to} end={i.end} onClick={onNavigate} className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition', isActive ? 'bg-gold-500/10 text-gold-200' : 'text-sand-300 hover:bg-white/5')}>
                  <i.icon className="h-4.5 h-[18px] w-[18px] shrink-0" />{i.label}<CountBadge count={badge(i.to)} />
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

// Signed-in admin card (bottom of the sidebar and the mobile menu)
function AdminProfile({ user, role, onLogout }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gold-500/15 bg-ink-800 p-3">
      <Avatar src={user?.avatarUrl} name={user?.name} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{user?.name}</p>
        <p className="flex items-center gap-1 truncate text-xs text-sand-500"><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-gold-400" />{role}</p>
      </div>
      <button type="button" onClick={onLogout} aria-label="Log out" title="Log out" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-sand-400 transition hover:border-loss/40 hover:text-loss">
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function AdminLayout() {
  const { user, logout, isSuper } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
    const [open, setOpen] = useState(false);
  const role = isSuper ? 'Super Admin' : user?.adminRoleName || 'Administrator';
  const signOut = async () => { setOpen(false); await logout(); nav('/login'); };
  const profile = <AdminProfile user={user} role={role} onLogout={signOut} />; 
  return (
    <div className="min-h-[100dvh] bg-ink-900">
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[260px] flex-col border-e border-gold-500/10 bg-ink-850 lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-gold-500/10 px-5"><Logo to="/admin" /><span className="chip bg-gold-500 text-ink-900">Admin</span></div>
          <div className="flex-1 overflow-y-auto pt-4"><Nav /></div>
        <div className="border-t border-gold-500/10 p-4">{profile}</div>
      </aside>
      <Drawer open={open} onClose={() => setOpen(false)} title={<Logo to="/admin" />} width="w-[72vw] max-w-[270px]" footer={profile}><Nav onNavigate={() => setOpen(false)} /></Drawer>
      <div className="lg:ps-[260px]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-gold-500/10 bg-ink-900/90 px-4 backdrop-blur-xl sm:px-6">
          <button className="rounded-xl border border-white/10 p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu className="h-5 w-5" /></button>
          <span className="flex items-center gap-2 text-sm text-sand-400"><ShieldCheck className="h-4 w-4 text-gold-400" />{role}</span>
          <div className="ms-auto flex items-center gap-3">
          <BackLink to="/" className="hidden sm:inline-flex">Site</BackLink>
            <AdminNotificationBell />
            <Avatar src={user?.avatarUrl} name={user?.name} size={34} />
            <button className="btn-ghost btn-sm" onClick={signOut} aria-label="Log out"><LogOut className="h-4 w-4" /></button>
          </div>
        </header>
        <main key={pathname} className="mx-auto max-w-[1500px] px-4 pb-32 pt-6 sm:px-6 lg:py-8">
          <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
        </main>
      </div>
      <AdminBottomNav onMore={() => setOpen(true)} />
    </div>
  );
}
