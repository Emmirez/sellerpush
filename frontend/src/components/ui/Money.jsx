import { useCurrency } from '../../context/CurrencyContext.jsx';
import { cn } from '../../utils/format.js';

/**
 * Always shows USD and the member's selected local currency side by side (spec §9).
 * stacked: local value on its own line (for big balance cards).
 */
export default function Money({ usd, className = '', localClassName = '', stacked = false, signed = false, compact = false }) {
  const { fmt, local, toLocal } = useCurrency();
  const n = Number(usd || 0);
  const sign = signed && n > 0 ? '+' : '';
  const localVal = toLocal(n);
  const showLocal = local !== 'USD';
  return (
    <span translate="no" className={cn('num notranslate', stacked ? 'flex flex-col' : 'inline-flex flex-wrap items-baseline gap-x-2', className)}>
      <span>{sign}{fmt(n, 'USD', { compact })}</span>
      {showLocal && (
        <span className={cn('text-[0.72em] font-semibold text-sand-400', localClassName)}>
          {localVal == null ? `${local} —` : `≈ ${sign}${fmt(localVal, local, { compact })}`}
        </span>
      )}
    </span>
  );
}
