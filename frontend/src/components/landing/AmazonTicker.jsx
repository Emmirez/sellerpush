import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDateTime, formatMoney } from '../../utils/format.js';

/**
 * Amazon Prices ticker (replaces the "Market Desk" ticker). Display only — no Amazon
 * Seller Central or marketplace API integration. Prices are either entered manually
 * by Super Admin or come from a configured authorised provider; each item says which.
 */
function Item({ p, lang, compact = false }) {
  const prev = Number(p.previousPrice || 0);
  const cur = Number(p.currentPrice || 0);
  const diff = prev ? cur - prev : 0;
  const pct = prev ? (diff / prev) * 100 : 0;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  const tone = diff > 0 ? 'text-profit' : diff < 0 ? 'text-loss' : 'text-sand-400';
  return (
      <div className={`flex shrink-0 items-center border-e border-white/10 ${compact ? 'gap-2.5 px-4' : 'gap-3 px-5'}`}>
      {p.image && <img src={p.image} alt="" loading="lazy" className={`${compact ? 'h-7 w-7' : 'h-9 w-9'} rounded-lg bg-white object-contain p-0.5`} />}
      <div className="leading-tight">
        <div className="max-w-[180px] truncate text-sm font-bold">{p.name}</div>
        <div className="text-[11px] uppercase tracking-wider text-sand-500">{p.category}</div>
      </div>
      <div className="text-end leading-tight">
               <div className={`num font-display font-bold ${compact ? 'text-base' : 'text-lg'}`}> {formatMoney(cur, p.currency || 'USD', { lang })}</div>
        <div className={`num flex items-center justify-end gap-0.5 text-xs font-bold ${tone}`}>
          <Icon className="h-3.5 w-3.5" />{prev ? `${diff >= 0 ? '+' : ''}${formatMoney(diff, p.currency || 'USD', { lang })} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)` : '—'}
        </div>
      </div>
    </div>
  );
}

export default function AmazonTicker({ ticker, compact = false }) {
  const { t, i18n } = useTranslation();
  if (!ticker || ticker.visible === false || !ticker.items?.length) return null;
  const items = [...ticker.items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const loop = [...items, ...items];
  const duration = Math.max(15, Number(ticker.speedSeconds || 45));
  const manual = items.every((i) => i.source === 'manual');
  const latest = items.reduce((m, i) => (new Date(i.updatedAt) > new Date(m) ? i.updatedAt : m), items[0].updatedAt);

  if (compact) {
    // Slim strip for the member dashboard: label on the start side, prices scrolling beside it.
    return (
      <section aria-label={t('landing.tickerTitle')} className="relative border-b border-gold-500/10 bg-ink-850/70 backdrop-blur">
        <div className="flex items-stretch">
          <span className="hidden shrink-0 items-center gap-2 border-e border-gold-500/15 px-4 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold-400 sm:flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-profit" />{t('landing.tickerTitle')}
          </span>
          <div className="group relative min-w-0 flex-1 overflow-hidden py-2 [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]" dir="ltr">
            <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused]" style={{ '--marquee-duration': `${duration}s` }}>
              {loop.map((p, i) => <Item key={`${p._id || p.name}-${i}`} p={p} lang={i18n.language} compact />)}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={t('landing.tickerTitle')} className="relative border-y border-gold-500/15 bg-ink-850/80">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 pt-3 text-[11px] font-bold uppercase tracking-[0.18em] text-sand-500 sm:px-6">
        <span className="text-gold-400">{t('landing.tickerTitle')}</span>
        <span>
          {manual ? t('landing.tickerManual') : t('landing.tickerSource', { source: items.find((i) => i.source !== 'manual')?.sourceName || 'provider' })}
          {latest && ` · ${t('common.lastUpdated', { time: formatDateTime(latest, i18n.language) })}`}
        </span>
      </div>
      <div className="group relative overflow-hidden py-3 [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]" dir="ltr">
        <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused]" style={{ '--marquee-duration': `${duration}s` }}>
          {loop.map((p, i) => <Item key={`${p._id || p.name}-${i}`} p={p} lang={i18n.language} />)}
        </div>
      </div>
    </section>
  );
}
