import { useTranslation } from 'react-i18next';
import { Boxes, PackageCheck, Tag } from 'lucide-react';
import { formatDate, formatMoney, cn } from '../../utils/format.js';

const hasStock = (c) => c?.availableUnits != null && Number.isFinite(Number(c.availableUnits));
const hasFacts = (c) => c && (c.sellingPrice > 0 || c.units > 0 || hasStock(c));
const fmt = (n) => Number(n).toLocaleString('en-US');

/**
 * Product facts entered by admin: selling price, optional retail price (crossed out when higher) and batch size.
 * variant "line" for cards, "panel" for the detail page. Renders nothing when admin left them empty.
 */
export default function ProductFacts({ campaign: c, variant = 'line', className = '' }) {
  const { t, i18n } = useTranslation();
  if (!hasFacts(c)) return null;
  const money = (v) => formatMoney(v, 'USD', { lang: i18n.language });
  const showRetail = c.retailPrice > 0 && c.sellingPrice > 0 && c.retailPrice > c.sellingPrice;
  const off = showRetail ? Math.round((1 - c.sellingPrice / c.retailPrice) * 100) : 0;

  if (variant === 'panel') {
    return (
      <div className={cn('card card-pad', className)}>
        <p className="flex items-center gap-2 text-xs text-sand-500"><Tag className="h-4 w-4 text-gold-400" />{t('campaign.productDetails')}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {c.sellingPrice > 0 && (
            <div><p className="text-xs text-sand-500">{t('campaign.sellingPrice')}</p>
              <p className="notranslate font-display text-2xl font-bold text-gold-300" translate="no">{money(c.sellingPrice)}{off > 0 && <span className="ms-2 align-middle text-xs font-bold text-profit">-{off}%</span>}</p></div>
          )}
          {showRetail && (
            <div><p className="text-xs text-sand-500">{t('campaign.retailPrice')}</p>
              <p className="notranslate font-display text-2xl font-bold text-sand-400 line-through decoration-loss/70" translate="no">{money(c.retailPrice)}</p></div>
          )}
        {c.units > 0 && (
            <div><p className="text-xs text-sand-500">{t('campaign.batchSize')}</p>
              <p className="font-display text-2xl font-bold">{t('campaign.units', { count: c.units, formatted: fmt(c.units) })}</p></div>
          )}
          {hasStock(c) && (
            <div><p className="text-xs text-sand-500">{t('campaign.available')}</p>
              <p className="font-display text-2xl font-bold text-profit">{t('campaign.units', { count: c.availableUnits, formatted: fmt(c.availableUnits) })}</p>
              {c.availableAsOf && <p className="text-[11px] text-sand-500">{t('campaign.asOf', { date: formatDate(c.availableAsOf, i18n.language) })}</p>}</div>
          )}
        </div>  
      </div>
    );
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-sm', className)}>
      {c.sellingPrice > 0 && (
        <span className="notranslate flex items-center gap-1.5" translate="no">
          <Tag className="h-3.5 w-3.5 text-gold-500" />
          <span className="font-bold text-gold-300">{money(c.sellingPrice)}</span>
          {showRetail && <span className="text-sand-500 line-through">{money(c.retailPrice)}</span>}
          {off > 0 && <span className="rounded-md bg-profit/15 px-1.5 py-0.5 text-[11px] font-bold text-profit">-{off}%</span>}
        </span>
      )}
    {hasStock(c) ? (
        <span className="flex items-center gap-1.5 text-sand-300"><PackageCheck className="h-3.5 w-3.5 text-gold-500" />
          {c.units > 0 ? t('campaign.availableOf', { available: fmt(c.availableUnits), total: fmt(c.units) }) : t('campaign.availableOnly', { available: fmt(c.availableUnits) })}</span>
      ) : c.units > 0 && (
        <span className="flex items-center gap-1.5 text-sand-300"><Boxes className="h-3.5 w-3.5 text-gold-500" />{t('campaign.units', { count: c.units, formatted: fmt(c.units) })}</span>
      )} 
    </div>
  );
}