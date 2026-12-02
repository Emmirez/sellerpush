import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, BookOpenCheck, PlayCircle, ShieldCheck, Undo2, HandCoins, TrendingUp, LayoutGrid, Languages, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const STAT_ICONS = { HandCoins, TrendingUp, LayoutGrid, Languages, Undo2, ShieldCheck, BookOpenCheck };


function CountUp({ value, prefix = '', suffix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!inView || reduce) return undefined;
    let raf; const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 1400);
      setN(Math.round(value * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, reduce]);
    // dir="ltr" keeps "$370m+" in order on right-to-left pages (Arabic).
  return <span ref={ref} dir="ltr" className="num inline-block">{prefix}{n.toLocaleString('en-US')}{suffix}</span>;
}

const word = { hidden: { opacity: 0, y: 30, rotateX: -40 }, show: { opacity: 1, y: 0, rotateX: 0 } };

export default function Hero({ content }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const words = (content.title || '').split(' ');
  const media = content.media || '/Herovideo.mp4';
  const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(media);

  return (
    <section ref={ref} className="relative overflow-hidden pt-36 sm:pt-44">
      <div className="pointer-events-none absolute inset-0 glow-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <motion.div className="pointer-events-none absolute -top-40 start-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-gold-500/20 blur-[120px]"
        animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.9, 0.6] }} transition={{ duration: 8, repeat: Infinity }} />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24">
        <div>
          <motion.p initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="eyebrow mb-5">{content.eyebrow}</motion.p>
          <motion.h1 initial="hidden" animate="show" transition={{ staggerChildren: 0.06, delayChildren: 0.3 }}
            className="text-[2.8rem] font-extrabold leading-[0.98] sm:text-6xl lg:text-7xl" style={{ perspective: 600 }}>
            {words.map((w, i) => (
              <motion.span key={`${w}-${i}`} variants={word} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className={`me-[0.25em] inline-block ${i >= words.length - 3 ? 'gold-text' : ''}`}>{w}</motion.span>
            ))}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-6 max-w-xl text-lg text-sand-300">{content.text}</motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05 }} className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-gold group px-6 py-3.5 text-base">
              {content.primaryCta}<ArrowRight className="h-5 w-5 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
            </Link>
            <a href="#how" className="btn-outline px-6 py-3.5 text-base"><PlayCircle className="h-5 w-5" />{content.secondaryCta}</a>
          </motion.div>
                       {/* Stats: one gold-framed panel. Featured figure on top, the rest in a hairline-divided row below. */}
          {(() => {
            const stats = content.stats || [];
            const [lead, ...rest] = stats;
            const LeadIcon = lead ? (STAT_ICONS[lead.icon] || Sparkles) : Sparkles;
            return (
              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 1.2, ease: [0.22, 1, 0.36, 1] }}
                className="relative mt-10 max-w-xl rounded-[1.75rem] bg-gradient-to-br from-gold-300/60 via-gold-500/15 to-gold-500/40 p-px shadow-gold"
              >
                <dl className="relative overflow-hidden rounded-[calc(1.75rem-1px)] bg-ink-900">
                  <div className="pointer-events-none absolute -top-24 start-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-gold-500/20 blur-3xl rtl:translate-x-1/2" />
                  {lead && (
                    <div className="relative flex items-end justify-between gap-4 px-6 pb-5 pt-6">
                      <div className="min-w-0">
                        <dt className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300">
                          <LeadIcon className="h-4 w-4" />{lead.label}
                        </dt>
                        <dd className="mt-2 font-display text-5xl font-extrabold leading-none sm:text-6xl">
                          <span className="gold-text"><CountUp value={Number(lead.value) || 0} prefix={lead.prefix || ''} suffix={lead.suffix || ''} /></span>
                        </dd>
                      </div>
                      {/* Rising gold sparkline drawn on load */}
                      <svg viewBox="0 0 120 48" className="mb-1 hidden h-12 w-28 shrink-0 overflow-visible sm:block rtl:-scale-x-100" aria-hidden="true">
                        <defs>
                          <linearGradient id="spFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="rgb(248 194 58 / 0.35)" />
                            <stop offset="100%" stopColor="rgb(248 194 58 / 0)" />
                          </linearGradient>
                        </defs>
                        <motion.path d="M2 42 L22 34 L40 37 L60 24 L78 27 L98 12 L118 6 L118 48 L2 48 Z" fill="url(#spFill)"
                          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.2, duration: 0.8 }} />
                        <motion.path d="M2 42 L22 34 L40 37 L60 24 L78 27 L98 12 L118 6" fill="none" stroke="rgb(248 194 58)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1.5, duration: 1.4, ease: 'easeOut' }} />
                        <motion.circle cx="118" cy="6" r="4" fill="rgb(248 194 58)"
                          initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} transition={{ delay: 2.8, duration: 0.5 }} />
                      </svg>
                    </div>
                  )}
                  {rest.length > 0 && (
                    <div className="relative grid grid-cols-2 gap-px border-t border-gold-500/20 bg-gold-500/15 sm:grid-cols-4">
                      {rest.map((s, i) => {
                        const Icon = STAT_ICONS[s.icon] || Sparkles;
                        return (
                          <motion.div
                            key={`${s.label}-${i}`}
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                            transition={{ duration: 0.5, delay: 1.4 + i * 0.08 }}
                            className="group flex flex-col-reverse justify-end bg-ink-900 px-5 py-4 transition hover:bg-ink-850"
                          >
                            <dt className="mt-2 flex items-start gap-1.5 text-xs font-semibold leading-snug text-sand-400">
                              <Icon className="mt-px h-3.5 w-3.5 shrink-0 text-gold-400" />{s.label}
                            </dt>
                            <dd className="font-display text-2xl font-extrabold leading-none text-sand-50 transition group-hover:text-gold-200">
                              <CountUp value={Number(s.value) || 0} prefix={s.prefix || ''} suffix={s.suffix || ''} />
                            </dd>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </dl>
              </motion.div>
            );
          })()}
        </div>

        <motion.div style={{ y: imgY }} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, delay: 0.3, ease: [0.22, 1, 0.36, 1] }} className="relative">
          <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-gold-500/30 via-transparent to-gold-300/10 blur-2xl" />
          <div className="relative overflow-hidden rounded-[2rem] border border-gold-500/25 shadow-card">
            {isVideo ? (
              <video src={media} autoPlay muted loop playsInline preload="auto" className="aspect-[4/5] w-full object-cover sm:aspect-[5/5]" />
            ) : (
              <img src={media} alt="" className="aspect-[4/5] w-full object-cover sm:aspect-[5/5]"
                onError={(e) => { e.currentTarget.src = 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1100&q=70'; }} />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink-900/80 via-transparent to-transparent" />
          </div>
          {[
            { icon: BookOpenCheck, text: t('content.hero.badgeLedger'), cls: 'top-6 -start-3 sm:-start-8', d: 0 },
            { icon: ShieldCheck, text: t('content.hero.badge2fa'), cls: 'top-1/2 -end-3 sm:-end-6', d: 1.2 },
            { icon: Undo2, text: t('content.hero.badgeCooling'), cls: 'bottom-8 start-6', d: 2.4 },
          ].map(({ icon: Icon, text, cls, d }) => (
            <motion.div key={text} className={`absolute ${cls} flex items-center gap-2 rounded-2xl border border-gold-500/30 bg-ink-850/85 px-4 py-3 text-sm font-bold shadow-card backdrop-blur`}
              animate={{ y: [0, -8, 0] }} transition={{ duration: 5, repeat: Infinity, delay: d }}>
              <Icon className="h-4 w-4 text-gold-400" />{text}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
