import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ExternalLink } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import { cn } from '../../../utils/format.js';
import SelectControl from '../../ui/Select.jsx';

/**
 * Live economic calendar from TradingView's free embeddable widget (no API key, real data).
 * Our controls feed its country and importance filters; currency selection maps to the
 * issuing countries. Date navigation (yesterday → next week) is built into the widget.
 */
const COUNTRIES = [
  ['us', 'United States', 'USD'], ['eu', 'Euro Area', 'EUR'], ['gb', 'United Kingdom', 'GBP'], ['jp', 'Japan', 'JPY'], ['cn', 'China', 'CNY'],
  ['de', 'Germany', 'EUR'], ['fr', 'France', 'EUR'], ['ca', 'Canada', 'CAD'], ['au', 'Australia', 'AUD'], ['ch', 'Switzerland', 'CHF'],
  ['nz', 'New Zealand', 'NZD'], ['in', 'India', 'INR'], ['br', 'Brazil', 'BRL'], ['za', 'South Africa', 'ZAR'], ['ng', 'Nigeria', 'NGN'],
  ['ae', 'UAE', 'AED'], ['sa', 'Saudi Arabia', 'SAR'], ['nl', 'Netherlands', 'EUR'], ['es', 'Spain', 'EUR'], ['it', 'Italy', 'EUR'], ['mx', 'Mexico', 'MXN'],
];
const IMPORTANCE = [['-1', 'dash.importanceLow'], ['0', 'dash.importanceMedium'], ['1', 'dash.importanceHigh']];
const TV_LOCALES = { en: 'en', fr: 'fr', de: 'de_DE', es: 'es', pt: 'br', ar: 'ar_AE', nl: 'nl_NL',
  sv: 'sv_SE', no: 'no', da: 'da_DK', fi: 'en', pl: 'pl', cs: 'cs', hu: 'hu_HU', ro: 'ro', el: 'el', bg: 'en' };

export default function EconomicCalendar() {
  const { t, i18n } = useTranslation();
  const ref = useRef(null);
  const [countries, setCountries] = useState(['us', 'eu', 'gb', 'jp', 'cn', 'ca', 'au', 'ng']);
  const [importance, setImportance] = useState(['0', '1']);
  const [currency, setCurrency] = useState('');
  const [failed, setFailed] = useState(false);
  const [loadedAt, setLoadedAt] = useState(null);

  const effectiveCountries = useMemo(() => (currency ? COUNTRIES.filter((c) => c[2] === currency).map((c) => c[0]) : countries), [currency, countries]);

  useEffect(() => {
    const host = ref.current;
    if (!host) return undefined;
    host.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    const s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-events.js';
    s.async = true;
    s.onerror = () => setFailed(true);
    s.onload = () => { setFailed(false); setLoadedAt(new Date()); };
    s.innerHTML = JSON.stringify({
      colorTheme: 'dark', isTransparent: true, width: '100%', height: 560, locale: TV_LOCALES[i18n.language] || 'en',
      importanceFilter: (importance.length ? importance : ['-1', '0', '1']).join(','), countryFilter: effectiveCountries.join(','),
    });
    host.appendChild(s);
    return () => { host.innerHTML = ''; };
  }, [effectiveCountries, importance, i18n.language]);

  const toggle = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const currencies = [...new Set(COUNTRIES.map((c) => c[2]))];
  const regionName = (code, fallback) => {
    if (code === 'eu') return t('dash.euroArea');
    try { return new Intl.DisplayNames([i18n.language], { type: 'region' }).of(code.toUpperCase()) || fallback; } catch { return fallback; }
  };

  return (
    <WidgetCard title={t('dash.calendar')} subtitle={t('dash.calendarSub')} icon={CalendarDays}
      action={<span className="chip border border-profit/30 bg-profit/10 text-profit">{t('dash.live')}</span>}>
      <div className="mb-3 flex flex-wrap gap-2">
        {IMPORTANCE.map(([v, label]) => (
          <button key={v} onClick={() => toggle(importance, setImportance, v)} className={cn('chip border', importance.includes(v) ? (v === '1' ? 'border-loss/40 bg-loss/10 text-loss' : v === '0' ? 'border-gold-500/40 bg-gold-500/10 text-gold-300' : 'border-sky-500/40 bg-sky-500/10 text-sky-300') : 'border-white/10 text-sand-500')}>
            <span className="flex gap-0.5">{[0, 1, 2].map((i) => <span key={i} className={cn('h-2.5 w-1 rounded-sm', i <= Number(v) + 1 ? 'bg-current' : 'bg-current opacity-25')} />)}</span>{t(label)}
          </button>
        ))}
        <div className="w-40"><SelectControl size="sm" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label={t('dash.currencyAffected')} placeholder={t('dash.allCurrencies')} options={currencies.map((c) => ({ value: c, label: c }))} /></div>
      </div>
      {!currency && (
        <div className="mb-3 flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
          {COUNTRIES.map(([code, name]) => (
            <button key={code} onClick={() => toggle(countries, setCountries, code)} className={cn('rounded-full border px-2.5 py-1 text-[11px] font-semibold', countries.includes(code) ? 'border-gold-500/40 bg-gold-500/10 text-gold-200' : 'border-white/10 text-sand-500')}>{regionName(code, name)}</button>
          ))}
        </div>
      )}
      {failed ? (
        <div className="rounded-2xl border border-white/10 p-6 text-center text-sm text-sand-400">
          {t('dash.calendarUnavailable')}
          <a href="https://www.tradingview.com/economic-calendar/" target="_blank" rel="noreferrer" className="mt-2 flex items-center justify-center gap-1 text-gold-300">{t('dash.openTradingView')} <ExternalLink className="h-3.5 w-3.5" /></a>
        </div>
      ) : (
        <div ref={ref} className="tradingview-widget-container min-h-[560px] overflow-hidden rounded-2xl" />
      )}
      <p className="mt-2 text-[11px] text-sand-600">{t('dash.calendarNote')}{loadedAt && ` ${t('dash.calendarLoaded', { time: loadedAt.toLocaleTimeString(i18n.language) })}`}</p>
    </WidgetCard>
  );
}
