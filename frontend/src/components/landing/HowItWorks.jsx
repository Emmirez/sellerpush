import { motion } from 'framer-motion';
import Reveal, { SectionHeading } from './Reveal.jsx';
import DynamicIcon from '../ui/DynamicIcon.jsx';
import { useTranslation } from 'react-i18next';

export default function HowItWorks({ content }) {
  const { t } = useTranslation();
  return (
    <section id="how" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-28">
      <SectionHeading eyebrow={t('content.how.eyebrow')} title={content.title} subtitle={content.subtitle} />
      <div className="relative mt-14 grid gap-5 md:grid-cols-3">
        <div className="absolute inset-x-[16%] top-12 hidden h-px bg-gradient-to-r from-transparent via-gold-500/50 to-transparent md:block" />
        {(content.steps || []).map((s, i) => (
          <Reveal key={s.title} delay={i * 0.12}>
            <motion.div whileHover={{ y: -6 }} className="card card-pad relative h-full text-center">
              <div className="relative mx-auto grid h-20 w-20 place-items-center rounded-3xl border border-gold-500/30 bg-ink-900 text-gold-300">
                <DynamicIcon name={s.icon} className="h-8 w-8" />
                <span className="absolute -end-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-gradient-to-b from-gold-300 to-gold-500 font-display text-sm font-bold text-ink-900">{i + 1}</span>
              </div>
              <h3 className="mt-5 text-2xl font-bold">{s.title}</h3>
              <p className="mt-2 text-sm text-sand-400">{s.text}</p>
            </motion.div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
