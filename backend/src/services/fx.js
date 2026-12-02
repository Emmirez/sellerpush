import { Currency, FxLog } from '../models/finance.js';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { recordError } from './monitoring.js';

/** Fetches USD-based rates (open.er-api.com by default). On failure the last good rates stay in place. */
export async function refreshRates({ by, byName } = {}) {
  try {
    const res = await fetch(config.fx.url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`FX provider HTTP ${res.status}`);
    const data = await res.json();
    const rates = data.rates || data.conversion_rates;
    if (!rates) throw new Error('FX provider returned no rates');
    const at = data.time_last_update_unix ? new Date(data.time_last_update_unix * 1000) : new Date();
    const currencies = await Currency.find({ code: { $ne: 'USD' } });
    let updated = 0;
    for (const c of currencies) {
      const r = Number(rates[c.code]);
      if (!r) continue;
      c.apiRate = r; c.apiRateAt = at;
      await c.save();
      updated += 1;
    }
    await FxLog.create({ action: 'refresh', source: config.fx.url, by, byName, reason: `${updated} rates updated` });
    return { updated, at };
  } catch (err) {
    logger.warn('FX refresh failed, keeping last rates', { message: err.message });
    await recordError({ source: 'api', severity: 'warning', message: `FX refresh failed: ${err.message}` });
    return { updated: 0, error: err.message };
  }
}

/** Latest confirmed rate (override wins) used when an admin processes a transaction. */
export async function rateFor(code) {
  if (!code || code === 'USD') return { rate: 1, source: 'base', at: new Date() };
  const c = await Currency.findOne({ code });
  if (!c) throw new Error(`Unsupported currency ${code}`);
  const rate = c.override?.rate || c.apiRate;
  if (!rate) throw new Error(`No exchange rate available for ${code}`);
  return { rate, source: c.override?.rate ? `override by ${c.override.byName}` : 'api', at: c.override?.rate ? c.override.at : c.apiRateAt };
}

export async function markCurrencyUsed(code) {
  if (code) await Currency.updateOne({ code }, { $set: { usedInTransactions: true } });
}

export const SEED_CURRENCIES = [
  ['USD', 'US Dollar', '$', 2, 'en-US'], ['EUR', 'Euro', '€', 2, 'de-DE'], ['GBP', 'British Pound', '£', 2, 'en-GB'], ['NGN', 'Nigerian Naira', '₦', 2, 'en-NG'],
  ['CAD', 'Canadian Dollar', 'CA$', 2, 'en-CA'], ['AUD', 'Australian Dollar', 'A$', 2, 'en-AU'], ['AED', 'UAE Dirham', 'د.إ', 2, 'ar-AE'], ['SAR', 'Saudi Riyal', '﷼', 2, 'ar-SA'],
  ['ZAR', 'South African Rand', 'R', 2, 'en-ZA'], ['KES', 'Kenyan Shilling', 'KSh', 2, 'en-KE'], ['GHS', 'Ghanaian Cedi', 'GH₵', 2, 'en-GH'], ['INR', 'Indian Rupee', '₹', 2, 'en-IN'],
  ['BRL', 'Brazilian Real', 'R$', 2, 'pt-BR'], ['JPY', 'Japanese Yen', '¥', 0, 'ja-JP'], ['CNY', 'Chinese Yuan', '¥', 2, 'zh-CN'], ['CHF', 'Swiss Franc', 'CHF', 2, 'de-CH'],
  ['MXN', 'Mexican Peso', 'MX$', 2, 'es-MX'], ['SGD', 'Singapore Dollar', 'S$', 2, 'en-SG'], ['HKD', 'Hong Kong Dollar', 'HK$', 2, 'zh-HK'], ['EGP', 'Egyptian Pound', 'E£', 2, 'ar-EG'],
];
