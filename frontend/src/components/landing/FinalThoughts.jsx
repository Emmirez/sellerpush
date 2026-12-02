import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ImageIcon, LogIn, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Reveal from './Reveal.jsx';

/** Closing call-to-action shown just after the FAQ: text and buttons beside one framed image (public/tesla1.jpg). */
const IMAGE = '/tesla1.jpg';
const POINTS = [1, 2, 3];

export default function FinalThoughts() {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const c = (k) => t(`content.closing.${k}`);

  return (
    <section id="final" className="relative overflow-hidden py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-500/40 to-transparent" />
      <div className="pointer-events-none absolute -start-40 top-1/4 h-[420px] w-[420px] rounded-full bg-gold-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -end-40 bottom-0 h-[420px] w-[420px] rounded-full bg-gold-400/10 blur-[120px]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16">
        {/* Text */}
        <Reveal>
          <p className="eyebrow mb-4">{c('eyebrow')}</p>
          <h2 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">
            {c('title1')} <span className="gold-text">{c('title2')}</span>
          </h2>

          <div className="mt-8 space-y-5">
            {POINTS.map((n) => (
              <div key={n} className="flex gap-4">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold-400 shadow-[0_0_12px_rgba(248,194,58,0.8)]" />
                <p className="text-base leading-relaxed text-sand-400 sm:text-lg">
                  <strong className="font-bold text-sand-50">{c(`p${n}Lead`)}</strong> {c(`p${n}Text`)}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-8 rounded-2xl border border-gold-500/25 bg-gold-500/[0.07] px-5 py-4 text-lg font-bold leading-snug">
            <span className="gold-text">{c('highlightGold')}</span> <span className="text-sand-50">{c('highlightRest')}</span>
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-gold group px-7 py-3.5 text-base">
              {c('join')}<ArrowRight className="h-5 w-5 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
            </Link>
            <Link to="/login" className="btn-outline px-7 py-3.5 text-base"><LogIn className="h-5 w-5" />{c('login')}</Link>
          </div>

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-sand-500">
            <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-gold-500/70" />{c('risk')}
          </p>
        </Reveal>

        {/* Image box */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="group relative"
        >
          {/* Offset gold frame behind the image */}
          <div className="absolute inset-0 translate-x-4 translate-y-4 rounded-[2rem] border border-gold-500/30 transition duration-500 group-hover:translate-x-2 group-hover:translate-y-2 rtl:-translate-x-4 rtl:group-hover:-translate-x-2" />
          <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-tr from-gold-500/25 via-transparent to-gold-300/10 blur-2xl" />
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-gold-300/60 via-gold-500/20 to-gold-600/50 p-px shadow-card">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[calc(2rem-1px)] bg-ink-850 sm:aspect-[5/4] lg:aspect-[4/5]">
              {failed ? (
                <div className="grid h-full w-full place-items-center text-gold-500/40"><ImageIcon className="h-12 w-12" /></div>
              ) : (
                <img src={IMAGE} alt="" loading="lazy" onError={() => setFailed(true)}
                  className="h-full w-full object-cover transition duration-[1200ms] ease-out group-hover:scale-105" />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent" />
              <div className="pointer-events-none absolute -inset-y-10 -start-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-all duration-[1100ms] ease-out group-hover:start-[120%] group-hover:opacity-100" />
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}