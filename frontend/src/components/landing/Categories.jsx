import { motion } from 'framer-motion';
import Reveal, { SectionHeading } from './Reveal.jsx';
import DynamicIcon from '../ui/DynamicIcon.jsx';
import { useTranslation } from 'react-i18next';

export default function Categories({ title, categories }) {
  const { t } = useTranslation();
  const list = (categories || []).filter((c) => c.active !== false);
  return (
    <section id="categories" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t('content.categories.eyebrow')} title={title} subtitle={t('content.categories.subtitle')} />
        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((c, i) => (
            <Reveal key={c.slug || c.name} delay={(i % 4) * 0.08}>
              <motion.article whileHover="hover" className="group relative h-72 overflow-hidden rounded-3xl border border-gold-500/15">
                <motion.img variants={{ hover: { scale: 1.08 } }} transition={{ duration: 0.6 }} src={c.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-ink-950/10" />
                <div className="relative flex h-full flex-col justify-end p-5">
                  <span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl border border-gold-500/30 bg-ink-900/70 text-gold-300 backdrop-blur"><DynamicIcon name={c.icon} /></span>
                  <h3 className="text-2xl font-bold leading-tight">{c.name}</h3>
                  <motion.p variants={{ hover: { opacity: 1, height: 'auto' } }} initial={{ opacity: 0.7 }} className="mt-1 text-sm text-sand-300">{c.description}</motion.p>
                </div>
              </motion.article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
