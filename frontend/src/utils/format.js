const LOCALE_BY_LANG = { en: 'en-US', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', pt: 'pt-PT', ar: 'ar', nl: 'nl-NL',
  sv: 'sv-SE', no: 'nb-NO', da: 'da-DK', fi: 'fi-FI', pl: 'pl-PL', cs: 'cs-CZ', hu: 'hu-HU', ro: 'ro-RO', el: 'el-GR', bg: 'bg-BG' };

export const localeFor = (lang) => LOCALE_BY_LANG[lang] || 'en-US';

export function formatMoney(amount, currency = 'USD', { lang = 'en', decimals, compact = false } = {}) {
  const n = Number(amount || 0);
  try {
    return new Intl.NumberFormat(localeFor(lang), {
      style: 'currency',
      currency,
      notation: compact ? 'compact' : 'standard',
      minimumFractionDigits: compact ? 0 : decimals ?? undefined,
      maximumFractionDigits: compact ? 1 : decimals ?? undefined,
    }).format(n);
  } catch {
    return `${currency} ${n.toFixed(decimals ?? 2)}`;
  }
}

export function formatNumber(n, lang = 'en', opts = {}) {
  return new Intl.NumberFormat(localeFor(lang), opts).format(Number(n || 0));
}

export function formatPct(n, lang = 'en', digits = 2) {
  return `${formatNumber(n, lang, { maximumFractionDigits: digits })}%`;
}

export function formatDate(d, lang = 'en', opts = { dateStyle: 'medium' }) {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(localeFor(lang), opts).format(date);
}

export function formatDateTime(d, lang = 'en') {
  return formatDate(d, lang, { dateStyle: 'medium', timeStyle: 'short' });
}

export function timeAgo(d, lang = 'en') {
  if (!d) return '';
  const diff = (new Date(d).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(localeFor(lang), { numeric: 'auto' });
  const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
  for (const [unit, sec] of units) {
    if (Math.abs(diff) >= sec || unit === 'second') return rtf.format(Math.round(diff / sec), unit);
  }
  return '';
}

/** Convert USD to a local currency given rates map { CODE: perUsd }. */
export function convertUsd(usd, rate) {
  if (!rate) return null;
  return Number(usd || 0) * Number(rate);
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'SP';
}

export function classNames(...xs) {
  return xs.filter(Boolean).join(' ');
}

export const cn = classNames;

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}

export const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
