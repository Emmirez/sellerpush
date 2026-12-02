import { useTranslation } from 'react-i18next';
import { Sparkle } from 'lucide-react';

/**
 * Two crossed ribbons of moving text shown right after the hero.
 * The front gold ribbon scrolls one way; the dark outlined ribbon behind it scrolls the other.
 * Text follows the visitor's language. Hover pauses it; reduced-motion users get a still ribbon.
 */
function Track({ words, reverse, variant, duration }) {
  // Repeated twice so the -50% loop is seamless.
  const items = [...words, ...words, ...words, ...words];
  const gold = variant === 'gold';
  return (
    <div className="group flex overflow-hidden" dir="ltr">
      <div
        className="flex w-max shrink-0 animate-marquee items-center group-hover:[animation-play-state:paused] motion-reduce:animate-none"
        style={{ '--marquee-duration': `${duration}s`, animationDirection: reverse ? 'reverse' : 'normal' }}
      >
        {[0, 1].map((copy) => (
          <div key={copy} className="flex items-center" aria-hidden={copy === 1 || undefined}>
            {items.map((w, i) => (
              <span key={`${copy}-${i}`} className="flex items-center">
                <span
                  className={
                    gold
                      ? 'whitespace-nowrap px-5 font-display text-2xl font-extrabold uppercase tracking-tight text-ink-900 sm:px-7 sm:text-4xl'
                      : 'whitespace-nowrap px-5 font-display text-2xl font-extrabold uppercase tracking-tight text-transparent [-webkit-text-stroke:1px_rgba(248,194,58,0.95)] sm:px-7 sm:text-4xl'
                  }
                >
                  {w}
                </span>
                <Sparkle className={gold ? 'h-5 w-5 shrink-0 fill-ink-900 text-ink-900 sm:h-6 sm:w-6' : 'h-5 w-5 shrink-0 fill-gold-400/70 text-gold-400/70 sm:h-6 sm:w-6'} />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function BrandMarquee() {
  const { t } = useTranslation();
  const front = [t('content.marquee.invest'), t('content.marquee.grow'), t('content.marquee.earn'), t('content.hero.eyebrow')];
  const back = [t('content.hero.badgeLedger'), t('content.hero.badge2fa'), t('content.hero.badgeCooling'), t('content.why.i5Title')];

  return (
    <section aria-label={t('content.marquee.label')} className="relative overflow-hidden pb-24 pt-10 sm:pb-28 sm:pt-12">
      {/* Back ribbon: dark with outlined gold text */}
      <div className="absolute inset-x-[-5%] bottom-8 rotate-[3deg] border-y border-gold-500/30 bg-ink-800 py-3 sm:bottom-10 sm:py-4">
        <Track words={back} reverse variant="outline" duration={55} />
      </div>
      {/* Front ribbon: solid gold with dark text */}
      <div className="relative mx-[-5%] -rotate-[2deg] border-y border-gold-300/60 bg-gradient-to-r from-gold-500 via-gold-300 to-gold-500 py-3 shadow-gold sm:py-4">
        <Track words={front} variant="gold" duration={40} />
      </div>
      <p className="sr-only">{[...front, ...back].join(' · ')}</p>
    </section>
  );
}