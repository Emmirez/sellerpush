import { useState } from 'react';
import { motion } from 'framer-motion';
import { ImageIcon } from 'lucide-react';

/**
 * 4-image bento grid shown below the moving ticker. Images live in public/ as win1.png–win4.png.
 * Desktop: win1 is the large 2×2 tile, win2 is wide, win3 and win4 sit under it.
 * Phone: win1 large on top, win2 and win3 side by side, win4 wide underneath.
 */
const TILES = [
  { src: '/win1.png', cls: 'col-span-2 aspect-[4/3] lg:col-span-2 lg:row-span-2 lg:aspect-auto', big: true },
  { src: '/win2.png', cls: 'aspect-square lg:col-span-2 lg:aspect-auto' },
  { src: '/win3.png', cls: 'aspect-square lg:aspect-auto' },
  { src: '/win4.png', cls: 'col-span-2 aspect-[16/9] lg:col-span-1 lg:aspect-auto' },
];

function Tile({ src, cls, big, i }) {
  const [failed, setFailed] = useState(false);
  return (
    <motion.figure
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.7, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className={`group relative overflow-hidden rounded-[1.75rem] border border-gold-500/20 bg-ink-850 shadow-card ${cls}`}
    >
      {failed ? (
        <div className="grid h-full w-full place-items-center bg-gradient-to-br from-ink-800 to-ink-900 text-gold-500/40">
          <ImageIcon className="h-10 w-10" />
        </div>
      ) : (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition duration-[900ms] ease-out group-hover:scale-[1.06]"
        />
      )}
      {/* Soft dark fade at the bottom and a gold tint on hover */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/70 via-ink-950/0 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gold-500/0 transition duration-500 group-hover:bg-gold-500/10" />
      {/* Light sweep across the image on hover */}
      <div className="pointer-events-none absolute -inset-y-10 -start-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-0 transition-all duration-[900ms] ease-out group-hover:start-[120%] group-hover:opacity-100" />
      {/* Gold inner border that brightens on hover */}
      <div className="pointer-events-none absolute inset-0 rounded-[1.75rem] ring-1 ring-inset ring-gold-300/0 transition duration-500 group-hover:ring-gold-300/50" />
      {big && <div className="pointer-events-none absolute -end-16 -top-16 h-48 w-48 rounded-full bg-gold-400/25 blur-3xl" />}
    </motion.figure>
  );
}

export default function WinGallery() {
  return (
    <section aria-hidden="true" className="relative py-10 sm:py-16">
      {/* Gold glow behind the grid */}
      <div className="pointer-events-none absolute start-1/2 top-1/2 h-[420px] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-500/10 blur-[120px] rtl:translate-x-1/2" />
      <div className="relative mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 sm:gap-4 sm:px-6 lg:h-[600px] lg:grid-cols-4 lg:grid-rows-2">
        {TILES.map((tile, i) => <Tile key={tile.src} {...tile} i={i} />)}
      </div>
    </section>
  );
}