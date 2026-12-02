import { motion } from 'framer-motion';
import Reveal, { SectionHeading } from './Reveal.jsx';
import DynamicIcon from '../ui/DynamicIcon.jsx';
import { useTranslation } from 'react-i18next';

export default function WhyChoose({ content }) {
  const { t } = useTranslation();
  return (
    <section id="why" className="relative scroll-mt-24 overflow-hidden py-20 sm:py-28">
      <div className="pointer-events-none absolute end-0 top-20 h-96 w-96 rounded-full bg-gold-500/10 blur-[120px]" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t('content.why.eyebrow')} title={content.title} subtitle={content.subtitle} />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(content.items || []).map((it, i) => (
            <Reveal key={it.title} delay={(i % 3) * 0.1}>
              <motion.div whileHover={{ y: -4, borderColor: 'rgba(240,172,28,0.45)' }} className="card card-pad h-full">
                <div className="flex items-center gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-gold-400/20 to-gold-600/5 text-gold-300"><DynamicIcon name={it.icon} className="h-6 w-6" /></span>
                  <h3 className="text-xl font-bold">{it.title}</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-sand-400">{it.text}</p>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
