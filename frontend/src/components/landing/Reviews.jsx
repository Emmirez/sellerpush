import { Star } from 'lucide-react';
import Reveal, { SectionHeading } from './Reveal.jsx';
import { Avatar } from '../ui/Misc.jsx';
import { useTranslation } from 'react-i18next';

/** Published member reviews managed in the CMS. Hidden when there are none. */
export default function Reviews({ title, items }) {
  const { t } = useTranslation();
  const list = (items || []).filter((r) => r.published);
  if (!list.length) return null;
  return (
    <section id="reviews" className="scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t('content.reviews.eyebrow')} title={title} />
        <div className="mt-14 columns-1 gap-4 sm:columns-2 lg:columns-3">
          {list.map((r, i) => (
            <Reveal key={r._id || i} delay={(i % 3) * 0.08} className="mb-4 break-inside-avoid">
              <figure className="card card-pad">
                <div className="flex gap-0.5 text-gold-400" aria-label={t('content.reviews.rating', { rating: r.rating })}>
                  {Array.from({ length: 5 }, (_, k) => <Star key={k} className={`h-4 w-4 ${k < r.rating ? 'fill-current' : 'opacity-25'}`} />)}
                </div>
                <blockquote className="mt-3 text-sand-200">{r.text}</blockquote>
                <figcaption className="mt-4 flex items-center gap-3">
                  <Avatar src={r.avatar} name={r.name} size={38} />
                  <div><p className="text-sm font-bold">{r.name}</p><p className="text-xs text-sand-500">{r.location}</p></div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
