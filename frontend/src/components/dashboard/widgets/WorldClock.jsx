import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Moon, Plus, Sun, X } from 'lucide-react';
import WidgetCard from './WidgetCard.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { localeFor } from '../../../utils/format.js';
import SelectControl from '../../ui/Select.jsx';

/** IANA zones: DST is handled by the browser's time zone database. */
export const CITY_ZONES = {
  'New York': 'America/New_York', London: 'Europe/London', Tokyo: 'Asia/Tokyo', Dubai: 'Asia/Dubai', Singapore: 'Asia/Singapore',
  Lagos: 'Africa/Lagos', 'Hong Kong': 'Asia/Hong_Kong', Frankfurt: 'Europe/Berlin', Paris: 'Europe/Paris', 'Los Angeles': 'America/Los_Angeles',
  Chicago: 'America/Chicago', Toronto: 'America/Toronto', 'São Paulo': 'America/Sao_Paulo', Johannesburg: 'Africa/Johannesburg', Nairobi: 'Africa/Nairobi',
  Cairo: 'Africa/Cairo', Riyadh: 'Asia/Riyadh', Mumbai: 'Asia/Kolkata', Shanghai: 'Asia/Shanghai', Sydney: 'Australia/Sydney', Amsterdam: 'Europe/Amsterdam',
  Madrid: 'Europe/Madrid', Lisbon: 'Europe/Lisbon', Zurich: 'Europe/Zurich', Istanbul: 'Europe/Istanbul', Seoul: 'Asia/Seoul', Accra: 'Africa/Accra',
};
export const DEFAULT_CITIES = ['New York', 'London', 'Tokyo', 'Dubai', 'Singapore', 'Lagos', 'Hong Kong', 'Frankfurt'];

function parts(date, tz, lang) {
  const loc = localeFor(lang);
  const time = new Intl.DateTimeFormat(loc, { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  const sec = new Intl.DateTimeFormat('en-GB', { timeZone: tz, second: '2-digit' }).format(date).padStart(2, '0');
  const day = new Intl.DateTimeFormat(loc, { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(date);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: 'numeric', hour12: false }).format(date));
  const tzName = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value;
  return { time, sec, day, isDay: hour >= 6 && hour < 18, tzName };
}

export default function WorldClock() {
  const { t, i18n } = useTranslation();
  const { user, updatePreferences } = useAuth();
  const [now, setNow] = useState(new Date());
  const [adding, setAdding] = useState(false);
  const cities = user?.preferences?.worldClockCities?.length ? user.preferences.worldClockCities : DEFAULT_CITIES;
  const myTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);

  const save = (list) => updatePreferences({ worldClockCities: list }).catch(() => {});
  const available = useMemo(() => Object.keys(CITY_ZONES).filter((c) => !cities.includes(c)), [cities]);

  const row = (label, tz, removable) => {
    const p = parts(now, tz, i18n.language);
    return (
      <li key={label} className="group flex items-center gap-3 py-3">
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${p.isDay ? 'bg-gold-500/15 text-gold-300' : 'bg-indigo-500/15 text-indigo-300'}`} title={p.isDay ? t('dash.day') : t('dash.night')}>
          {p.isDay ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{label}</p>
          <p className="text-xs text-sand-500">{p.day} · {p.tzName}</p>
        </div>
        <p className="num font-display text-2xl font-bold" dir="ltr">{p.time}<span className="text-base text-sand-500">:{p.sec}</span></p>
        {removable && <button onClick={() => save(cities.filter((c) => c !== label))} className="rounded-lg p-1 text-sand-600 opacity-0 transition hover:text-loss group-hover:opacity-100 focus:opacity-100" aria-label={`Remove ${label}`}><X className="h-4 w-4" /></button>}
      </li>
    );
  };

  return (
    <WidgetCard title={t('dash.worldClock')} subtitle={t('dash.worldClockSub')} icon={Clock}
      action={<button onClick={() => setAdding((a) => !a)} className="btn-outline btn-sm" aria-label={t('dash.addCity')}><Plus className="h-4 w-4" /></button>}>
      {adding && (
        <div className="mb-2"><SelectControl value="" onChange={(e) => { if (e.target.value) { save([...cities, e.target.value]); setAdding(false); } }} placeholder={`${t('dash.addCity')}…`} aria-label={t('dash.addCity')} options={available.map((c) => ({ value: c, label: c }))} /></div>
      )}
      <ul className="divide-y divide-white/5">
        {row(t('dash.yourTime'), myTz, false)}
        {cities.filter((c) => CITY_ZONES[c]).map((c) => row(c, CITY_ZONES[c], true))}
      </ul>
    </WidgetCard>
  );
}
