/**
 * Display-side estimate only. The API recalculates every figure and its result is what is
 * stored in the agreement. Simple interest by default; compounding only when configured.
 */
export function expectedProfit(principal, c) {
  const p = Number(principal || 0);
  const r = Number(c?.returnPct || 0) / 100;
  const days = Number(c?.durationDays || 0);
  if (!p || !r) return 0;
  if (c.returnType === 'daily') {
    return c.compounding ? p * ((1 + r) ** days - 1) : p * r * days;
  }
  return p * r;
}

export function totalReturnPct(c) {
  if (!c) return 0;
  return c.returnType === 'daily' ? (c.compounding ? ((1 + c.returnPct / 100) ** c.durationDays - 1) * 100 : c.returnPct * c.durationDays) : c.returnPct;
}


export const fundingPct = (c) => {
  if (!c) return 0;

  const target = Number(c.fundingTarget || 0);
  if (!target) return 0;

  const actualRaised = Number(c.raised || 0);

  const adminBase =
    c.fundedPercentOverride != null
      ? (target * Number(c.fundedPercentOverride)) / 100
      : 0;

  const displayedRaised = adminBase + actualRaised;

  return Math.min(100, (displayedRaised / target) * 100);
};

export const remainingCapacity = (c) => Math.max(0, Number(c?.maxFunding || c?.fundingTarget || 0) - Number(c?.raised || 0));
