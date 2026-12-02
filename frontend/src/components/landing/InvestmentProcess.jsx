import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import Reveal, { SectionHeading } from './Reveal.jsx';
import { useTranslation } from 'react-i18next';

export default function InvestmentProcess({ content }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 70%', 'end 60%'] });
  const height = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);
  return (
    <section className="mx-auto max-w-4xl px-4 py-20 sm:px-6 sm:py-28">
      <SectionHeading eyebrow={t('content.process.eyebrow')} title={content.title} subtitle={content.subtitle} />
      <div ref={ref} className="relative mt-14 ps-10">
        <div className="absolute bottom-0 start-[15px] top-0 w-px bg-white/10" />
        <motion.div style={{ height }} className="absolute start-[15px] top-0 w-px bg-gradient-to-b from-gold-300 to-gold-600" />
        <ol className="space-y-8">
          {(content.steps || []).map((s, i) => (
            <Reveal as="li" key={s.title} delay={0.05} className="relative">
              <span className="absolute -start-10 top-1 grid h-8 w-8 place-items-center rounded-full border border-gold-500/40 bg-ink-900 font-display text-sm font-bold text-gold-300">{i + 1}</span>
              <h3 className="text-2xl font-bold">{s.title}</h3>
              <p className="mt-1 text-sand-400">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
