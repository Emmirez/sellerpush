import { logger } from '../utils/logger.js';

/**
 * Exchange-rate ticker for the member dashboard.
 * Source: European Central Bank daily reference rates via Frankfurter (free, no API key).
 * ECB publishes once per working day (around 16:00 CET), so each pair shows today's rate and
 * the change since the previous publication. Cached in memory; the last good result is kept if a refresh fails.
 */
const API = process.env.FX_TICKER_URL || 'https://api.frankfurter.dev/v1';
const TTL_MS = 30 * 60 * 1000;
// [base, quote]: shown as BASE/QUOTE, e.g. EUR/USD = how many USD one EUR buys.
export const PAIRS = [['EUR', 'USD'], ['GBP', 'USD'], ['USD', 'JPY'], ['USD', 'CAD'], ['USD', 'CHF'], ['AUD', 'USD'], ['USD', 'CNY'], ['USD', 'INR'], ['USD', 'MXN'], ['USD', 'BRL'], ['USD', 'SGD'], ['USD', 'SEK']];

let cache = null; // { items, asOf, updatedAt, source }
let inflight = null;

const isoDaysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

/** Builds ticker rows from a Frankfurter time series ({ rates: { 'YYYY-MM-DD': { EUR: 0.9, ... } } }, base USD). */
export function buildItems(series) {
  const dates = Object.keys(series?.rates || {}).sort();
  if (!dates.length) throw new Error('No rates returned');
  const last = series.rates[dates.at(-1)];
  const prev = dates.length > 1 ? series.rates[dates.at(-2)] : null;
  const usdPer = (row, code) => (code === 'USD' ? 1 : row?.[code] ? 1 / row[code] : null); // USD value of 1 unit of `code`
  const pairRate = (row, base, quote) => { const b = usdPer(row, base); const q = usdPer(row, quote); return b && q ? b / q : null; };
  const items = PAIRS.map(([base, quote]) => {
    const rate = pairRate(last, base, quote);
    if (!rate) return null;
    const before = prev ? pairRate(prev, base, quote) : null;
    const change = before ? rate - before : 0;
    return { pair: `${base}/${quote}`, base, quote, rate, previous: before, change, changePct: before ? (change / before) * 100 : 0 };
  }).filter(Boolean);
  return { items, asOf: dates.at(-1) };
}

async function load() {
  const symbols = [...new Set(PAIRS.flat().filter((c) => c !== 'USD'))].join(',');
  const res = await fetch(`${API}/${isoDaysAgo(10)}..?base=USD&symbols=${symbols}`, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Rates provider returned ${res.status}`);
  const { items, asOf } = buildItems(await res.json());
  cache = { items, asOf, updatedAt: new Date().toISOString(), source: 'European Central Bank reference rates (via Frankfurter)' };
  return cache;
}

export async function marketTicker() {
  if (cache && Date.now() - new Date(cache.updatedAt).getTime() < TTL_MS) return cache;
  if (!inflight) inflight = load().catch((err) => { logger.warn('FX ticker refresh failed, keeping last rates', { message: err.message }); return cache; }).finally(() => { inflight = null; });
  return (await inflight) || { items: [], asOf: null, updatedAt: null, source: null };
}