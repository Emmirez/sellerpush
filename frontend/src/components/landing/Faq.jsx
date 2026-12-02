import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import Reveal, { SectionHeading } from './Reveal.jsx';
import { useTranslation } from 'react-i18next';

export default function Faq({ title, items }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(0);
  const list = (items || []).filter((f) => f.published !== false);
  if (!list.length) return null;
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-28">
      <SectionHeading eyebrow={t('content.faq.eyebrow')} title={title} />
      <div className="mt-12 space-y-3">
        {list.map((f, i) => (
          <Reveal key={f._id || f.q} delay={i * 0.04}>
            <div className={`card overflow-hidden transition ${open === i ? 'border-gold-500/40' : ''}`}>
              <button className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
                <span className="font-bold">{f.q}</span>
                <motion.span animate={{ rotate: open === i ? 45 : 0 }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold-500/10 text-gold-300"><Plus className="h-4 w-4" /></motion.span>
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                    <p className="px-5 pb-5 text-sm leading-relaxed text-sand-400">{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
