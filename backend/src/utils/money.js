/**
 * All USD amounts are stored as integer cents to avoid floating point errors.
 * API inputs/outputs are in dollars.
 */
export const toCents = (dollars) => {
  const n = Number(dollars);
  if (!Number.isFinite(n)) throw new Error('Invalid amount');
  return Math.round(n * 100);
};
export const fromCents = (cents) => Math.round(Number(cents || 0)) / 100;

export function parseAmount(v, { min = 0.01, max = 100_000_000 } = {}) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  if (Math.round(n * 100) / 100 !== Math.round(n * 1e6) / 1e6) return null; // max 2 decimals
  return toCents(n);
}

/** Fee calculation. cfg: { calc: 'flat'|'percent', value, min, max, mode: 'deducted'|'added' } (dollar values). */
export function computeFee(amountCents, cfg) {
  if (!cfg || cfg.value == null || cfg.value === '' || Number(cfg.value) <= 0) return { fee: 0, mode: cfg?.mode || 'deducted', total: amountCents, net: amountCents };
  let fee = cfg.calc === 'flat' ? toCents(cfg.value) : Math.round((amountCents * Number(cfg.value)) / 100);
  if (cfg.min) fee = Math.max(fee, toCents(cfg.min));
  if (cfg.max) fee = Math.min(fee, toCents(cfg.max));
  const mode = cfg.mode === 'added' ? 'added' : 'deducted';
  if (mode === 'added') return { fee, mode, total: amountCents + fee, net: amountCents };
  fee = Math.min(fee, amountCents);
  return { fee, mode, total: amountCents, net: amountCents - fee };
}

/** Expected profit — simple interest by default, compounding only when configured. */
export function expectedProfitCents(principalCents, c) {
  const r = Number(c.returnPct || 0) / 100;
  if (c.returnType === 'daily') {
    const d = Number(c.durationDays || 0);
    return Math.round(c.compounding ? principalCents * ((1 + r) ** d - 1) : principalCents * r * d);
  }
  return Math.round(principalCents * r);
}
