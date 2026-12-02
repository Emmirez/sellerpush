import { useState } from 'react';
import { motion } from 'framer-motion';
import { ImageIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SectionHeading } from './Reveal.jsx';

/**
 * 10-image product bento grid shown above Categories. Images live in public/ (exact file names, case-sensitive).
 * Desktop (4 columns): tesla is the large 2×2 tile, Aircraft is wide, Turbine and tesla1 are tall.
 * Phone (2 columns): the same tiles reflow, with tesla full width on top.
 */
const TILES = [
  { key: 'tesla', src: '/tesla.jpg', cls: 'col-span-2 row-span-2', big: true },
  { key: 'aircraft', src: '/Aircraft.jpg', cls: 'col-span-2' },
  { key: 'semiconductor', src: '/Semiconductor.jpg', cls: '' },
  { key: 'iphone', src: '/iphone.jpg', cls: '' },
  { key: 'turbine', src: '/Turbine.jpg', cls: 'row-span-2' },
  { key: 'container', src: '/Container.jpg', cls: '' },
  { key: 'teslascan', src: '/Teslascan.jpg', cls: '' },
  { key: 'tesla1', src: '/tesla1.jpg', cls: 'row-span-2' },
  { key: 'engine', src: '/Engine.jpg', cls: '' },
  { key: 'storage', src: '/Storage.jpg', cls: '' },
];

function Tile({ src, cls, big, label, i }) {
  const [failed, setFailed] = useState(false);
  return (
    <motion.figure
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay: (i % 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className={`group relative overflow-hidden rounded-3xl border border-gold-500/15 bg-ink-850 ${cls}`}
    >
      {failed ? (
        <div className="grid h-full w-full place-items-center bg-gradient-to-br from-ink-800 to-ink-900 text-gold-500/40">
          <ImageIcon className="h-8 w-8" />
        </div>
      ) : (
        <img
          src={src}
          alt={label}
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover transition duration-[900ms] ease-out group-hover:scale-[1.07]"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/10 to-transparent" />
      {/* Light sweep on hover */}
      <div className="pointer-events-none absolute -inset-y-10 -start-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-all duration-[900ms] ease-out group-hover:start-[120%] group-hover:opacity-100" />
      <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-gold-300/0 transition duration-500 group-hover:ring-gold-300/50" />
      {big && <div className="pointer-events-none absolute -end-16 -top-16 h-48 w-48 rounded-full bg-gold-400/20 blur-3xl" />}
      <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-2 p-3 sm:p-4">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400 shadow-[0_0_10px_rgba(248,194,58,0.9)]" />
        <span className={`font-bold leading-tight text-sand-50 transition group-hover:text-gold-200 ${big ? 'text-lg sm:text-2xl' : 'text-xs sm:text-sm'}`}>{label}</span>
      </figcaption>
    </motion.figure>
  );
}

export default function ProductShowcase() {
  const { t } = useTranslation();
  return (
    <section id="showcase" className="relative scroll-mt-24 pt-20 sm:pt-28">
      <div className="pointer-events-none absolute start-1/2 top-1/2 h-[420px] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-500/10 blur-[120px] rtl:translate-x-1/2" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t('content.showcase.eyebrow')} title={t('content.showcase.title')} subtitle={t('content.showcase.text')} />
        <div className="mt-12 grid auto-rows-[150px] grid-flow-dense grid-cols-2 gap-3 sm:auto-rows-[190px] sm:gap-4 lg:auto-rows-[210px] lg:grid-cols-4">
        {TILES.map(({ key, ...tile }, i) => (
            <Tile key={key} {...tile} label={t(`content.showcase.items.${key}`)} i={i} />
          ))}
        </div>
      </div>
    </section>
  );
}