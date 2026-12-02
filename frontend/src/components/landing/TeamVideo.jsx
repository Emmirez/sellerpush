import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import Reveal, { SectionHeading } from './Reveal.jsx';

/**
 * "A moment with our team" video, just below the hero.
 * Files live in frontend/public/videos/: team.mp4 (required) and team-poster.jpg (optional cover image;
 * without it the video's first frame is used). If team.mp4 is missing the section hides itself.
 */
const VIDEO = '/videos/team.mp4';
const POSTER = '/videos/team-poster.jpg';

const fmt = (s) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : null);

export default function TeamVideo() {
  const { t } = useTranslation();
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [missing, setMissing] = useState(false);
  const [poster, setPoster] = useState(true);
  const [duration, setDuration] = useState(null);

  if (missing) return null;

  const play = () => {
    setPlaying(true);
    const v = ref.current;
    if (v) { v.currentTime = 0; v.play().catch(() => {}); }
  };

  return (
    <section id="team" className="relative scroll-mt-24 py-16 sm:py-24">
      <div className="pointer-events-none absolute start-1/2 top-1/2 h-[380px] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-500/10 blur-[120px] rtl:translate-x-1/2" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow={t('content.teamVideo.eyebrow')} title={t('content.teamVideo.title')} subtitle={t('content.teamVideo.text')} />

        <Reveal className="mt-10 sm:mt-12">
          <div className="relative rounded-[2rem] bg-gradient-to-br from-gold-300/50 via-gold-500/15 to-gold-600/40 p-px shadow-[0_30px_80px_-30px_rgba(240,172,28,0.45)]">
                        <div className="relative aspect-[4/5] overflow-hidden rounded-[calc(2rem-1px)] bg-ink-950 sm:aspect-video lg:min-h-[640px]">
              <video
                ref={ref}
                src={`${VIDEO}#t=0.5`}
                className="h-full w-full object-cover"
                preload="metadata"
                playsInline
                controls={playing}
                onLoadedMetadata={(e) => setDuration(fmt(e.currentTarget.duration))}
                onEnded={() => setPlaying(false)}
                onError={() => setMissing(true)}
              />

              {!playing && (
                <button type="button" onClick={play} aria-label={t('content.teamVideo.play')} className="group absolute inset-0 block text-start">
                  {poster && <img src={POSTER} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setPoster(false)} />}
                  <span className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/25 to-ink-950/10 transition group-hover:via-ink-950/15" />

                  <span className="absolute start-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rtl:translate-x-1/2">
                    <span className="absolute h-24 w-24 animate-ping rounded-full bg-gold-400/25 sm:h-28 sm:w-28" />
                    <span className="relative grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-gold-200 to-gold-500 text-ink-900 shadow-gold ring-8 ring-gold-500/20 transition group-hover:scale-110 sm:h-20 sm:w-20">
                      <Play className="ms-1 h-7 w-7 fill-current sm:h-8 sm:w-8" />
                    </span>
                  </span>

                  <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-7">
                    <span>
                      <span className="block text-base font-bold text-sand-50 sm:text-xl">{t('content.teamVideo.caption')}</span>
                      <span className="mt-1 block text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">{t('content.teamVideo.play')}</span>
                    </span>
                    {duration && <span className="rounded-full border border-white/15 bg-ink-950/60 px-3 py-1 text-xs font-bold text-sand-100 backdrop-blur">{duration}</span>}
                  </span>
                </button>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}