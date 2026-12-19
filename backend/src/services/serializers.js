import { fromCents } from '../utils/money.js';
import { exposeFiles } from './storage.js';

/** Converts a Transaction document (cents) to the API shape (dollars). */
export function txOut(t, { admin = false } = {}) {
  if (!t) return null;
  const o = t.toObject ? t.toObject() : t;
  const meta = { ...(o.meta || {}) };
  ['principalUsd', 'profitUsd'].forEach((k) => { if (meta[k] != null) meta[k] = fromCents(meta[k]); });
  const out = {
    _id: o._id, kind: o.kind, status: o.status, reference: o.reference, direction: o.direction,
    amountUsd: fromCents(o.amountUsd), feeUsd: fromCents(o.feeUsd), netUsd: fromCents(o.netUsd), feeMode: o.feeMode,
    originalAmount: o.originalAmount, originalCurrency: o.originalCurrency,
    fx: o.fx?.rate ? { rate: o.fx.rate, source: o.fx.source, at: o.fx.at } : undefined,
    description: o.description, meta, paymentReference: o.paymentReference, rejectionReason: o.rejectionReason,
    evidence: exposeFiles(o.evidence || []), notes: (o.notes || []).map((n) => ({ text: n.text, at: n.at, by: admin ? n.by : undefined })),
    chatId: o.chatId, createdAt: o.createdAt, updatedAt: o.updatedAt, processedAt: o.processedAt,
    requiresHighValueReview: o.requiresHighValueReview, flagged: o.flagged,
  };
  if (admin) Object.assign(out, { destination: o.destination, highValueReview: o.highValueReview, journalIds: o.journalIds });
  else if (o.destination) out.meta.destinationSummary = Object.values(o.destination).join(' · ').slice(0, 80);
  if (!admin && o.kind === 'adjustment') delete out.meta.reason; // the admin's reason stays internal
  return out;
}

export function investmentOut(i) {
  const o = i.toObject ? i.toObject() : i;
  return {
    _id: o._id, reference: o.reference, campaignId: o.campaign?._id || o.campaign, campaignName: o.campaign?.name || o.campaignName,
    principal: fromCents(o.principal), fee: fromCents(o.fee), expectedProfit: fromCents(o.expectedProfit), expectedPayout: fromCents(o.expectedPayout),
    currency: o.currency, returnPct: o.returnPct, returnType: o.returnType, durationDays: o.durationDays, startDate: o.startDate, maturityDate: o.maturityDate,
    status: o.status, createdAt: o.createdAt, kind: 'investment', agreementVersion: o.agreement?.version,
    settlement: o.principalPaid || o.profitPaid ? { principalPaid: fromCents(o.principalPaid), profitPaid: fromCents(o.profitPaid), outstanding: fromCents(o.expectedPayout - o.principalPaid - o.profitPaid) } : undefined,
  };
}

const CENT_FIELDS = ['minInvestment', 'maxInvestment', 'fundingTarget', 'maxFunding', 'perMemberLimit', 'raised', 'sellingPrice', 'retailPrice'];
export function campaignOut(c, extra = {}) {
  const o = c.toObject ? c.toObject() : c;
  const out = { ...o };
  CENT_FIELDS.forEach((k) => { if (o[k] != null) out[k] = fromCents(o[k]); });
  delete out.agreements;

// Admin controlled funded percentage.
// Keep actual funds raised unchanged.
out.fundedPercentOverride = o.fundedPercentOverride ?? null;

// Actual investment availability.
out.acceptInvestments = o.acceptInvestments !== false;

return { ...out, ...extra };
}
