import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, MapPin, Play, Quote } from 'lucide-react';
import { SectionHeading } from './Reveal.jsx';
import Modal from '../ui/Modal.jsx';
import { useTranslation } from 'react-i18next';

/** Shows only testimonials Super Admin has published with a real name (no invented testimonials). */
export default function VideoTestimonials({ title, items }) {
  const { t: tr } = useTranslation();
  const list = (items || []).filter((t) => t.published && t.name);
  const scroller = useRef(null);
  const [playing, setPlaying] = useState(null);
  if (!list.length) return null;
  const scroll = (dir) => {
    const rtl = document.documentElement.dir === 'rtl';
    scroller.current?.scrollBy({ left: dir * (rtl ? -1 : 1) * 320, behavior: 'smooth' });
  };

  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <SectionHeading eyebrow={tr('content.testimonials.eyebrow')} title={title} center={false} />
          <div className="hidden gap-2 sm:flex">
            <button onClick={() => scroll(-1)} className="btn-outline btn-sm" aria-label={tr('content.testimonials.previous')}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
            <button onClick={() => scroll(1)} className="btn-outline btn-sm" aria-label={tr('content.testimonials.next')}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
          </div>
        </div>
        <div ref={scroller} className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:none]">
          {list.map((t, i) => (
            <motion.article key={t._id || t.key} initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}
              className="card w-[78vw] max-w-[300px] shrink-0 snap-start overflow-hidden">
              <button className="group relative block aspect-[9/14] w-full overflow-hidden" onClick={() => setPlaying(t)} aria-label={tr('content.testimonials.play', { name: t.name })}>
                {t.poster ? <img src={t.poster} alt="" className="h-full w-full object-cover" loading="lazy" /> : <video src={t.video} muted playsInline preload="metadata" className="h-full w-full object-cover" />}
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-transparent to-transparent" />
                <span className="absolute start-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold-400/90 text-ink-900 shadow-gold transition group-hover:scale-110 rtl:translate-x-1/2">
                  <Play className="h-7 w-7 fill-current" />
                </span>
                <div className="absolute inset-x-0 bottom-0 p-4 text-start">
                  <p className="font-display text-xl font-bold">{t.name}</p>
                  {t.location && <p className="flex items-center gap-1 text-xs text-sand-300"><MapPin className="h-3 w-3" />{t.location}</p>}
                </div>
              </button>
              {t.text && <p className="flex gap-2 p-4 text-sm text-sand-300"><Quote className="h-4 w-4 shrink-0 text-gold-400" />{t.text}</p>}
            </motion.article>
          ))}
        </div>
      </div>
      <Modal open={!!playing} onClose={() => setPlaying(null)} title={playing?.name} subtitle={playing?.location} size="md">
        {playing && <video src={playing.video} controls autoPlay playsInline className="w-full rounded-2xl" />}
      </Modal>
    </section>
  );
}
