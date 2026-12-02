import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SectionHeading } from './Reveal.jsx';

/**
 * Masonry grid of posts shared by SellerPush members. Images live in public/ (exact file names).
 * Screenshots keep their own shape; clicking one opens a full-screen viewer (arrow buttons, arrow keys, Esc).
 */
const IMAGES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => `/cam${n}.jpg`);

function Lightbox({ images, index, onClose, onMove }) {
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = (e) => {
      const rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onMove(rtl ? -1 : 1);
      if (e.key === 'ArrowLeft') onMove(rtl ? 1 : -1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose, onMove]);

  const btn = 'grid h-11 w-11 place-items-center rounded-full border border-gold-500/30 bg-ink-900/80 text-gold-200 backdrop-blur transition hover:border-gold-400 hover:text-gold-100';
  return createPortal(
    <motion.div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-ink-950/95 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose} role="dialog" aria-modal="true"
    >
      <AnimatePresence mode="wait">
        <motion.img
          key={images[index]}
          src={images[index]}
          alt=""
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.25 }}
          className="max-h-[85vh] max-w-full rounded-2xl border border-gold-500/25 object-contain shadow-card"
        />
      </AnimatePresence>
      <button type="button" aria-label={t('common.close')} onClick={onClose} className={`${btn} absolute end-4 top-4`}><X className="h-5 w-5" /></button>
      <button type="button" aria-label={t('common.back')} onClick={(e) => { e.stopPropagation(); onMove(-1); }} className={`${btn} absolute start-3 top-1/2 -translate-y-1/2 sm:start-6`}>
        <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
      </button>
      <button type="button" aria-label={t('common.next')} onClick={(e) => { e.stopPropagation(); onMove(1); }} className={`${btn} absolute end-3 top-1/2 -translate-y-1/2 sm:end-6`}>
        <ChevronRight className="h-5 w-5 rtl:rotate-180" />
      </button>
      <span dir="ltr" className="absolute bottom-5 start-1/2 -translate-x-1/2 rounded-full border border-gold-500/25 bg-ink-900/80 px-3 py-1 text-xs font-bold text-gold-200 rtl:translate-x-1/2">
        {index + 1} / {images.length}
      </span>
    </motion.div>,
    document.body,
  );
}

function Card({ src, i, onOpen, onMissing }) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay: (i % 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-2xl border border-gold-500/15 bg-ink-850 text-start shadow-card transition hover:border-gold-400/50 sm:mb-4"
    >
      <img src={src} alt="" loading="lazy" onError={onMissing}
        className="block h-auto w-full transition duration-700 ease-out group-hover:scale-[1.03]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/60 via-transparent to-transparent opacity-0 transition duration-500 group-hover:opacity-100" />
      <span className="pointer-events-none absolute end-3 top-3 grid h-9 w-9 scale-75 place-items-center rounded-full bg-gold-400 text-ink-900 opacity-0 shadow-gold transition duration-300 group-hover:scale-100 group-hover:opacity-100">
        <Maximize2 className="h-4 w-4" />
      </span>
    </motion.button>
  );
}

export default function CommunityWork() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(null);
  const [missing, setMissing] = useState(() => new Set());
  // A file that fails to load is dropped from the grid and the viewer instead of leaving a gap.
  const images = IMAGES.filter((src) => !missing.has(src));
  const move = useCallback((d) => setOpen((i) => (i + d + images.length) % images.length), [images.length]);
  const close = useCallback(() => setOpen(null), []);

  return (
    <section id="community" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="pointer-events-none absolute start-1/2 top-1/3 h-[420px] w-[70%] -translate-x-1/2 rounded-full bg-gold-500/10 blur-[120px] rtl:translate-x-1/2" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t('content.community.eyebrow')} title={t('content.community.title')} subtitle={t('content.community.text')} />
        <div className="mt-12 columns-2 gap-3 sm:gap-4 md:columns-3 lg:columns-4">
          {images.map((src, i) => (
            <Card key={src} src={src} i={i} onOpen={() => setOpen(i)} onMissing={() => setMissing((m) => new Set(m).add(src))} />
          ))}
        </div>
      </div>
      <AnimatePresence>
        {open !== null && <Lightbox images={images} index={open} onClose={close} onMove={move} />}
      </AnimatePresence>
    </section>
  );
}