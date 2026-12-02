import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ClipboardList, Link2, Package, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SectionHeading } from './Reveal.jsx';

/**
 * "Choose how you take part": four role cards that act as tabs. Picking a role shows its
 * summary, a sign-up button and four numbered feature cards. Shown just before the FAQ.
 */
const ROLES = [
  { key: 'backers', icon: TrendingUp },
  { key: 'brands', icon: Package },
  { key: 'creators', icon: Link2 },
  { key: 'agencies', icon: ClipboardList },
];
const FEATURES = [1, 2, 3, 4];

export default function TakePart() {
  const { t } = useTranslation();
  const [active, setActive] = useState('backers');
  const role = ROLES.find((r) => r.key === active);
  const RoleIcon = role.icon;
  const k = (s) => t(`content.roles.${active}.${s}`);

  const onKey = (e, i) => {
    const rtl = document.documentElement.dir === 'rtl';
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = ROLES[(i + step + ROLES.length) % ROLES.length].key;
    setActive(next);
    document.getElementById(`role-tab-${next}`)?.focus();
  };

  return (
    <section id="roles" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="pointer-events-none absolute start-1/2 top-1/2 h-[480px] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-500/10 blur-[130px] rtl:translate-x-1/2" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t('content.roles.eyebrow')} title={t('content.roles.title')} subtitle={t('content.roles.subtitle')} />

        {/* Role picker */}
        <div role="tablist" aria-label={t('content.roles.title')} className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {ROLES.map(({ key, icon: Icon }, i) => {
            const on = key === active;
            return (
              <button
                key={key}
                id={`role-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="role-panel"
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(key)}
                onKeyDown={(e) => onKey(e, i)}
                className={`group relative overflow-hidden rounded-3xl border p-4 text-start transition duration-300 sm:p-6 ${on
                  ? 'border-gold-400/60 bg-gradient-to-br from-gold-500/20 via-ink-850 to-ink-900 shadow-gold'
                  : 'border-gold-500/10 bg-ink-850/60 hover:-translate-y-1 hover:border-gold-500/30'}`}
              >
                {on && <motion.span layoutId="role-glow" className="pointer-events-none absolute -end-12 -top-12 h-36 w-36 rounded-full bg-gold-400/25 blur-2xl" />}
                <span className={`relative grid h-11 w-11 place-items-center rounded-2xl transition sm:h-14 sm:w-14 ${on
                  ? 'bg-gradient-to-b from-gold-300 to-gold-500 text-ink-900'
                  : 'border border-gold-500/25 bg-gold-500/10 text-gold-300 group-hover:border-gold-400/50'}`}>
                  <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>
                <span className={`relative mt-4 block font-display text-lg font-extrabold sm:text-xl ${on ? 'text-gold-200' : 'text-sand-50'}`}>
                  {t(`content.roles.${key}.name`)}
                </span>
                <span className="relative mt-1.5 hidden text-sm leading-relaxed text-sand-400 sm:block">{t(`content.roles.${key}.text`)}</span>
                {on && <motion.span layoutId="role-bar" className="absolute inset-x-6 bottom-0 h-[3px] rounded-t-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600" />}
              </button>
            );
          })}
        </div>

        {/* Selected role */}
        <div id="role-panel" role="tabpanel" aria-labelledby={`role-tab-${active}`} className="mt-6 sm:mt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
            >
              {/* Summary card */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-gold-300/50 via-gold-500/10 to-gold-500/30 p-px">
                <div className="relative flex h-full flex-col rounded-[calc(1.5rem-1px)] bg-ink-900 p-6 sm:p-8">
                  <div className="pointer-events-none absolute -bottom-16 -start-16 h-48 w-48 rounded-full bg-gold-500/15 blur-3xl" />
                  <RoleIcon className="relative h-10 w-10 text-gold-400" />
                  <h3 className="relative mt-5 font-display text-3xl font-extrabold">{k('name')}</h3>
                  <p className="relative mt-3 text-sand-300">{k('text')}</p>
                  <Link to="/register" className="btn-gold group relative mt-8 w-fit px-6 py-3">
                    {k('cta')}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
                  </Link>
                </div>
              </div>

              {/* Features */}
              <div className="grid gap-4 sm:grid-cols-2">
                {FEATURES.map((n, i) => (
                  <motion.div
                    key={n}
                    initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.08 + i * 0.06 }}
                    className="group relative overflow-hidden rounded-3xl border border-gold-500/15 bg-ink-850/70 p-6 transition hover:border-gold-400/40"
                  >
                    <span className="absolute end-5 top-4 font-display text-5xl font-extrabold text-transparent [-webkit-text-stroke:1px_rgba(248,194,58,0.35)] transition group-hover:[-webkit-text-stroke:1px_rgba(248,194,58,0.8)]">
                      {String(n).padStart(2, '0')}
                    </span>
                    <span className="block h-1 w-10 rounded-full bg-gradient-to-r from-gold-300 to-gold-600" />
                    <h4 className="mt-4 pe-14 font-display text-lg font-extrabold text-gold-100">{k(`f${n}t`)}</h4>
                    <p className="mt-2 text-sm leading-relaxed text-sand-400">{k(`f${n}d`)}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}