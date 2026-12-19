import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { BookOpenCheck, ShieldCheck, Globe2 } from 'lucide-react';
import Header from '../landing/Header.jsx';
import Footer from '../landing/Footer.jsx';
import { TelegramLink } from '../shared/Telegram.jsx';

/**
 * Shared layout for sign-in, register, forgot/reset password and email verification.
 * Uses the landing page header and footer; the form sits in a card next to a video panel (desktop).
 */
export default function AuthLayout({ title, subtitle, icon: Icon, children, footer }) {
  const { t } = useTranslation();
  return (
    <div className="overflow-x-clip">
      <Header />
      <main className="relative px-4 pb-20 pt-24 sm:px-6 sm:pt-32">
        <div className="pointer-events-none absolute start-1/2 top-0 h-[480px] w-[640px] -translate-x-1/2 rounded-full bg-gold-500/15 blur-[130px] rtl:translate-x-1/2" />
        <div className="relative mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1fr_1.05fr]">
          {/* Video panel (desktop) */}
          <aside className="relative hidden overflow-hidden rounded-[2rem] border border-gold-500/15 bg-ink-950 lg:block">
            <video src="/Herovideo.mp4" autoPlay muted loop playsInline aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-40" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <div className="absolute inset-0 bg-gradient-to-br from-ink-950 via-ink-950/80 to-gold-900/30" />
            <div className="relative flex h-full flex-col justify-between gap-10 p-10 xl:p-12">
              <div>
                <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md text-4xl font-extrabold leading-tight xl:text-5xl">
                  {t('common.tagline').split(' • ').map((w, i) => <span key={w} className={i === 2 ? 'gold-text' : ''}>{w}{i < 2 ? ' · ' : ''}</span>)}
                </motion.h2>
                <ul className="mt-8 space-y-4 text-sand-300">
                  {[[BookOpenCheck, t('auth.perk1')], [ShieldCheck, t('auth.perk2')], [Globe2, t('auth.perk3')]].map(([PerkIcon, txt], i) => (
                    <motion.li key={txt} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }} className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-500/10 text-gold-400"><PerkIcon className="h-4 w-4" /></span>{txt}
                    </motion.li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-sand-600">{t('landing.riskNote')}</p>
            </div>
          </aside>

          {/* Form card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
            className="relative rounded-[2rem] bg-gradient-to-br from-gold-300/40 via-gold-500/10 to-gold-500/25 p-px shadow-card"
          >
            <div className="h-full rounded-[calc(2rem-1px)] bg-ink-900/95 px-5 py-8 backdrop-blur sm:px-10 sm:py-12">
              <div className="mx-auto w-full max-w-md">
                {(Icon || title || subtitle) && (
                  <div className="mb-8 text-center">
                    {Icon && (
                      <span className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-gold-300 to-gold-500 text-ink-900 shadow-gold">
                        <Icon className="h-6 w-6" />
                      </span>
                    )}
                    {title && <h1 className="text-4xl font-extrabold">{title}</h1>}
                    {subtitle && <p className="mx-auto mt-2 max-w-sm text-sand-400">{subtitle}</p>}
                  </div>
                )}
                {children}
                               {footer && <div className="mt-8 text-center text-sm text-sand-400">{footer}</div>}
                <div className="mt-6 flex justify-center"><TelegramLink /></div> 
              </div>
            </div>
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}