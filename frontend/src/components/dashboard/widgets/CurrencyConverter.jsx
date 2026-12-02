import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, Repeat } from 'lucide-react';
import { motion } from 'framer-motion';
import WidgetCard from './WidgetCard.jsx';
import { useCurrency } from '../../../context/CurrencyContext.jsx';
import { formatDateTime } from '../../../utils/format.js';
import SelectControl from '../../ui/Select.jsx';

/**
 * Reference converter using the platform's stored rates (USD base). Purely informational:
 * it never calls a wallet endpoint and never moves funds (additional instructions §8B).
 */
export default function CurrencyConverter() {
  const { t, i18n } = useTranslation();
  const { currencies, byCode, local, fmt } = useCurrency();
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState(local !== 'USD' ? local : 'EUR');
  const [spin, setSpin] = useState(0);

  const active = currencies.filter((c) => c.active !== false);
  const result = useMemo(() => {
    const a = Number(amount);
    const rf = byCode[from]?.rate; const rt = byCode[to]?.rate;
    if (!Number.isFinite(a) || !rf || !rt) return null;
    return { value: (a / rf) * rt, rate: rt / rf };
  }, [amount, from, to, byCode]);
  const updated = [byCode[from]?.rateUpdatedAt, byCode[to]?.rateUpdatedAt].filter(Boolean).sort()[0];

  return (
    <WidgetCard title={t('dash.converter')} subtitle={t('dash.converterSub')} icon={ArrowLeftRight}>
      <label className="label" htmlFor="cc-amount">{t('common.amount')}</label>
      <input id="cc-amount" className="input text-lg" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <div><label className="label" htmlFor="cc-from">{t('common.from')}</label>
          <SelectControl id="cc-from" value={from} onChange={(e) => setFrom(e.target.value)} options={active.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))} /></div>
        <motion.button animate={{ rotate: spin }} onClick={() => { setFrom(to); setTo(from); setSpin((s) => s + 180); }} className="mb-0.5 grid h-12 w-12 place-items-center rounded-xl border border-gold-500/25 text-gold-300 hover:bg-gold-500/10" aria-label={t('dash.swap')}>
          <Repeat className="h-5 w-5" />
        </motion.button>
        <div><label className="label" htmlFor="cc-to">{t('common.to')}</label>
          <SelectControl id="cc-to" value={to} onChange={(e) => setTo(e.target.value)} options={active.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))} /></div>
      </div>
      <div className="mt-4 rounded-2xl border border-gold-500/20 bg-ink-900 px-5 py-4">
        <p className="num font-display text-4xl font-bold text-gold-200">{result ? fmt(result.value, to) : '—'}</p>
      </div>
      <p className="mt-2 text-xs text-sand-500">
        {result ? `${t('dash.rate')}: 1 ${from} = ${result.rate.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${to}` : t('dash.rateUnavailable')}
        {updated && ` · ${t('common.lastUpdated', { time: formatDateTime(updated, i18n.language) })}`}
      </p>
    </WidgetCard>
  );
}
