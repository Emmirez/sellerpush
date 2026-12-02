import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { api } from '../../api/client.js';
import { formatDate } from '../../utils/format.js';

/**
 * Exchange-rate ticker under the member dashboard top bar.
 * Data: European Central Bank daily reference rates via the backend (/public/market-ticker), refreshed every 30 minutes.
 */
let cached = null;
const digits = (pair) => (/JPY|INR|MXN|CNY|SEK|BRL/.test(pair) ? 2 : 4);

function Item({ r }) {
  const up = r.change > 0; const down = r.change < 0;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  const tone = up ? 'text-profit' : down ? 'text-loss' : 'text-sand-400';
  return (
    <div className="flex shrink-0 items-center gap-3 border-e border-white/10 px-5">
      <span className="text-sm font-extrabold tracking-wide text-sand-100">{r.pair}</span>
      <span className="num font-display text-base font-bold">{r.rate.toFixed(digits(r.pair))}</span>
      <span className={`num flex items-center gap-0.5 text-xs font-bold ${tone}`}>
        <Icon className="h-3.5 w-3.5" />{r.previous ? `${r.changePct >= 0 ? '+' : ''}${r.changePct.toFixed(2)}%` : '—'}
      </span>
    </div>
  );
}

export default function EconomicTicker() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(cached);
  useEffect(() => {
    let alive = true;
    const load = () => api.get('/public/market-ticker').then((r) => { cached = r; if (alive) setData(r); }).catch(() => {});
    load();
    const id = setInterval(load, 30 * 60000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  if (!data?.items?.length) return null;
  const loop = [...data.items, ...data.items];
  const asOf = data.asOf ? formatDate(`${data.asOf}T12:00:00`, i18n.language, { day: 'numeric', month: 'short' }) : '';

  return (
    <section aria-label={t('fxTicker.title')} className="relative border-b border-gold-500/10 bg-ink-850/70 backdrop-blur" title={data.source || ''}>
      <div className="flex items-stretch">
        <span className="hidden shrink-0 flex-col justify-center border-e border-gold-500/15 px-4 sm:flex">
          <span className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold-400"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-profit" />{t('fxTicker.title')}</span>
          {asOf && <span className="mt-0.5 text-[10px] font-semibold text-sand-500">{t('fxTicker.source', { date: asOf })}</span>}
        </span>
        <div className="group relative min-w-0 flex-1 overflow-hidden py-2.5 [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]" dir="ltr">
          <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused]" style={{ '--marquee-duration': '55s' }}>
            {loop.map((r, i) => <Item key={`${r.pair}-${i}`} r={r} />)}
          </div>
        </div>
      </div>
    </section>
  );
}