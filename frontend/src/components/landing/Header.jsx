import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, LayoutDashboard, Home, Mail, Workflow, LayoutGrid, ShieldCheck, Star, HelpCircle, ChevronRight, LogIn, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Logo from '../ui/Logo.jsx';
import EconomicTicker from '../dashboard/EconomicTicker.jsx';
import LanguageSwitcher from '../shared/LanguageSwitcher.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../utils/format.js';

/**
 * Smooth scroll that re-measures the target every frame. The browser's built-in smooth scroll stops
 * early when sections above animate in and change height, which made links look like they did nothing.
 */
function smoothScrollTo(el, duration = 700) {
  const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const target = () => el.getBoundingClientRect().top + window.scrollY - offset;
  const jump = (y) => window.scrollTo({ top: y, behavior: 'instant' }); // 'instant' overrides the page's CSS smooth scrolling
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { jump(target()); return; }
  const start = window.scrollY;
  const t0 = performance.now();
  const ease = (x) => 1 - (1 - x) ** 3;
  const step = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    jump(start + (target() - start) * ease(p));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export default function Header({ ticker = false }) {
  const { t } = useTranslation();
  const { status, isAdmin } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [present, setPresent] = useState(null);
  const { pathname, hash } = useLocation();
  const onLanding = pathname === '/';

  // Arriving on the landing page with #section (e.g. from the sign-in page): scroll once the section has rendered.
  useEffect(() => {
    if (!onLanding || !hash) return undefined;
    let tries = 0;
    const timer = setInterval(() => {
      const el = document.getElementById(hash.slice(1));
      if (el || ++tries > 25) { clearInterval(timer); if (el) smoothScrollTo(el); }
    }, 200);
    return () => clearInterval(timer);
  }, [onLanding, hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

    // Only show links whose section is on the page (e.g. Reviews is hidden until reviews are published).
  useEffect(() => {
    const check = () => setPresent(new Set(['how', 'categories', 'why', 'reviews', 'faq'].filter((id) => document.getElementById(id))));
    check();
    const timer = setTimeout(check, 1500);
    return () => clearTimeout(timer);
  }, [open]);

  // Close the mobile menu first, then scroll. Letting the browser jump to the #anchor while the
  // menu's closing animation runs cancels the scroll, so the page appeared to do nothing.
    const goTo = (e, href) => {
    if (!href.startsWith('#')) { setOpen(false); return; } // a normal page link, e.g. /contact
    if (!onLanding) { setOpen(false); return; } // a normal link to /#section
    e.preventDefault();
    setOpen(false);
        if (href === '#top') {
      setTimeout(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); window.history.replaceState(null, '', '/'); }, open ? 350 : 0);
      return;
    }
    const el = document.getElementById(href.slice(1));
    if (!el) return;
    // Wait for the menu's closing animation (about 300ms), then scroll ourselves.
    setTimeout(() => {
      smoothScrollTo(el);
      window.history.replaceState(null, '', href);
    }, open ? 350 : 0);
  };

   const links = [
    ['#top', t('landing.navHome'), Home],
    ['#how', t('landing.navHow'), Workflow],
    ['#categories', t('landing.navCategories'), LayoutGrid],
    ['#why', t('landing.navWhy'), ShieldCheck],
    ['#reviews', t('landing.navReviews'), Star],
    ['#faq', t('landing.navFaq'), HelpCircle],
    ['/contact', t('landing.navContact'), Mail],
  ].filter(([href]) => href === '#top' || !href.startsWith('#') || !onLanding || !present || present.has(href.slice(1)));

  return (
    <motion.header
      initial={{ y: -80 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={cn('fixed inset-x-0 top-0 z-50 transition-all', scrolled ? 'border-b border-gold-500/10 bg-ink-900/85 backdrop-blur-xl' : 'bg-transparent')}
    >
     
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-20 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map(([href, label]) => (
                    <Link key={href} to={href.startsWith('#') ? `/${href}` : href} onClick={(e) => goTo(e, href)} className="rounded-xl px-3 py-2 text-sm font-semibold text-sand-300 transition hover:text-gold-300">{label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          {status === 'authed' ? (
            <Link to={isAdmin ? '/admin' : '/dashboard'} className="btn-gold btn-sm hidden sm:inline-flex"><LayoutDashboard className="h-4 w-4" />{t('nav.dashboard')}</Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost btn-sm hidden sm:inline-flex">{t('landing.signIn')}</Link>
              <Link to="/register" className="btn-gold btn-sm hidden sm:inline-flex">{t('landing.getStarted')}</Link>
            </>
          )}
          <button className="rounded-xl p-2 text-sand-100 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label={t('ui.menu')} aria-expanded={open}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-gold-500/10 bg-ink-900/95 backdrop-blur-xl lg:hidden">
            <div className="flex flex-col gap-1 px-4 py-4">
                {links.map(([href, label, Icon]) => (
                <Link key={href} to={href.startsWith('#') ? `/${href}` : href} onClick={(e) => goTo(e, href)} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold text-sand-200 transition hover:bg-white/5 hover:text-gold-200"> 
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-gold-500/20 bg-gold-500/10 text-gold-300 transition group-hover:border-gold-400/50"><Icon className="h-[18px] w-[18px]" /></span>
                  <span className="flex-1">{label}</span>
                  <ChevronRight className="h-4 w-4 text-sand-500 transition group-hover:text-gold-300 rtl:rotate-180" />
                </Link>  
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2">
                {status === 'authed' ? (
                  <Link to={isAdmin ? '/admin' : '/dashboard'} className="btn-gold col-span-2"><LayoutDashboard className="h-4 w-4" />{t('nav.dashboard')}</Link>
                ) : (
                  <>
                    <Link to="/login" className="btn-outline"><LogIn className="h-4 w-4" />{t('landing.signIn')}</Link>
                    <Link to="/register" className="btn-gold"><UserPlus className="h-4 w-4" />{t('landing.getStarted')}</Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
        {ticker && !open && <div className="border-t border-gold-500/10"><EconomicTicker /></div>}
    </motion.header> 
  );
}
