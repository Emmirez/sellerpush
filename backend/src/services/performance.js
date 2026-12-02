// Campaign performance shown to backers in Seller Tools.
// Sales come from APPROVED revenue entries (the same records used for settlement); stock, orders and
// account health come from admin-entered snapshots (CampaignMetric). Nothing here is estimated.
import mongoose from 'mongoose';
import { CampaignEntry } from '../models/campaign.js';
import { CampaignMetric } from '../models/campaignMetric.js';
import { fromCents } from '../utils/money.js';

export const METRIC_FIELDS = {
  inventory: ['onHand', 'inbound', 'reserved', 'unfulfillable', 'daysOfCover'],
  orders: ['pending', 'unshipped', 'shipped', 'delivered', 'cancelled', 'returned'],
  health: ['orderDefectRate', 'lateShipmentRate', 'cancellationRate', 'validTrackingRate', 'policyViolations'],
};
export const HEALTH_STATUSES = ['good', 'fair', 'at_risk'];

/** Keeps only known numeric fields (plus a short note / health status). */
export function cleanMetricData(kind, raw = {}) {
  const out = {};
  for (const f of METRIC_FIELDS[kind] || []) {
    if (raw[f] === '' || raw[f] === undefined || raw[f] === null) continue;
    const n = Number(String(raw[f]).replace(/[,%\s]/g, ''));
    if (Number.isFinite(n) && n >= 0) out[f] = n;
  }
  if (kind === 'health' && HEALTH_STATUSES.includes(raw.status)) out.status = raw.status;
  if (raw.note) out.note = String(raw.note).slice(0, 300);
  return out;
}

const oid = (id) => new mongoose.Types.ObjectId(String(id));

/** Headline sales figures for several campaigns at once (free for every backer). */
export async function salesHeadlines(campaignIds) {
  if (!campaignIds.length) return {};
  const rows = await CampaignEntry.aggregate([
    { $match: { campaign: { $in: campaignIds.map(oid) }, type: 'revenue', status: 'approved' } },
    { $group: { _id: '$campaign', sales: { $sum: '$amount' }, units: { $sum: { $ifNull: ['$units', 0] } }, records: { $sum: 1 }, first: { $min: '$date' }, last: { $max: '$date' }, updatedAt: { $max: '$updatedAt' } } },
  ]);
  return Object.fromEntries(rows.map((r) => [String(r._id), headline(r)]));
}

function headline(r) {
  const sales = r?.sales || 0;
  const units = r?.units || 0;
  return {
    salesUsd: fromCents(sales), units, records: r?.records || 0,
    avgPriceUsd: units ? fromCents(Math.round(sales / units)) : null,
    firstSaleAt: r?.first || null, lastSaleAt: r?.last || null, updatedAt: r?.updatedAt || null,
  };
}

/** Full performance for one campaign (paid tools). */
export async function campaignDetail(campaignId) {
  const id = oid(campaignId);
  const match = { campaign: id, type: 'revenue', status: 'approved' };
  const [totals, byDay, byChannel, byMonth, metrics] = await Promise.all([
    CampaignEntry.aggregate([{ $match: match }, { $group: { _id: null, sales: { $sum: '$amount' }, units: { $sum: { $ifNull: ['$units', 0] } }, records: { $sum: 1 }, first: { $min: '$date' }, last: { $max: '$date' }, updatedAt: { $max: '$updatedAt' } } }]),
    CampaignEntry.aggregate([{ $match: match }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } }, sales: { $sum: '$amount' }, units: { $sum: { $ifNull: ['$units', 0] } } } }, { $sort: { _id: 1 } }]),
    CampaignEntry.aggregate([{ $match: match }, { $group: { _id: { $ifNull: ['$channel', 'Other'] }, sales: { $sum: '$amount' }, units: { $sum: { $ifNull: ['$units', 0] } } } }, { $sort: { sales: -1 } }]),
    CampaignEntry.aggregate([{ $match: match }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$date' } }, sales: { $sum: '$amount' }, units: { $sum: { $ifNull: ['$units', 0] } } } }, { $sort: { _id: 1 } }]),
    CampaignMetric.find({ campaign: id }).sort({ date: -1 }).limit(300).lean(),
  ]);
  const series = (rows) => rows.map((r) => ({ key: r._id || 'Other', salesUsd: fromCents(r.sales), units: r.units, avgPriceUsd: r.units ? fromCents(Math.round(r.sales / r.units)) : null }));
  const byKind = (k) => metrics.filter((m) => m.kind === k);
  const snap = (m) => (m ? { date: m.date, ...m.data } : null);
  const lastMetricAt = metrics.reduce((max, m) => (!max || m.updatedAt > max ? m.updatedAt : max), null);
  const h = headline(totals[0]);
  return {
    headline: h,
    sales: { byDay: series(byDay), byChannel: series(byChannel), byMonth: series(byMonth) },
    inventory: { latest: snap(byKind('inventory')[0]), history: byKind('inventory').slice(0, 30).reverse().map(snap) },
    orders: { latest: snap(byKind('orders')[0]), history: byKind('orders').slice(0, 30).reverse().map(snap) },
    health: { latest: snap(byKind('health')[0]), history: byKind('health').slice(0, 30).reverse().map(snap) },
    updatedAt: [h.updatedAt, lastMetricAt].filter(Boolean).sort().pop() || null,
  };
}

// ---------------- CSV ----------------
/** Small CSV parser (quotes, commas, CRLF). Returns { headers, rows: [{ header: value }] }. */
export function parseCsv(text) {
  const out = []; let row = []; let cell = ''; let q = false;
  const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i += 1; row.push(cell); out.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  const lines = out.filter((r) => r.some((c) => String(c).trim() !== ''));
  if (!lines.length) return { headers: [], rows: [] };
  const norm = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const headers = lines[0].map(norm);
  return { headers, rows: lines.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, String(r[i] ?? '').trim()]))) };
}

// Accepted column names (lower-case, letters/digits only) for each field.
export const CSV_ALIASES = {
  date: ['date', 'day', 'orderdate', 'reportdate', 'snapshotdate'],
  units: ['units', 'unitsordered', 'quantity', 'qty', 'unitssold'],
  amount: ['sales', 'amount', 'revenue', 'orderedproductsales', 'productsales', 'totalsales', 'salesusd'],
  channel: ['channel', 'marketplace', 'salesChannel'.toLowerCase(), 'store'],
  onHand: ['onhand', 'available', 'fulfillable', 'afnfulfillablequantity', 'instock'],
  inbound: ['inbound', 'afninboundshippedquantity', 'incoming'],
  reserved: ['reserved', 'afnreservedquantity'],
unfulfillable: ['unfulfillable', 'unsellable', 'afnunsellablequantity', 'damaged'],
  daysOfCover: ['daysofcover', 'daysofsupply', 'weeksofcover'],
  pending: ['pending'], unshipped: ['unshipped'], shipped: ['shipped'], delivered: ['delivered'], cancelled: ['cancelled', 'canceled'], returned: ['returned', 'returns'],
  orderDefectRate: ['orderdefectrate', 'odr'], lateShipmentRate: ['lateshipmentrate', 'lsr'], cancellationRate: ['cancellationrate', 'precancelrate', 'prefulfillmentcancelrate'],
  validTrackingRate: ['validtrackingrate', 'vtr'], policyViolations: ['policyviolations', 'violations'], status: ['status', 'healthstatus'], note: ['note', 'notes', 'comment'],
};
export const pick = (row, field) => {
  for (const a of CSV_ALIASES[field] || [field.toLowerCase()]) if (row[a] !== undefined && row[a] !== '') return row[a];
  return undefined;
};
export function parseCsvDate(v) {
  if (!v) return null;
  const s = String(v).trim();
  const iso = /^\d{4}-\d{2}-\d{2}/.test(s) ? new Date(`${s.slice(0, 10)}T12:00:00Z`) : null;
  // 03/14/2026 is read as month/day (US, as in Amazon reports); 14/03/2026 works too because 14 can't be a month.
  const m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  let d = iso;
  if (!d && m) { const [a, b] = [+m[1], +m[2]]; const [mon, day] = a > 12 ? [b, a] : [a, b]; d = new Date(Date.UTC(+m[3], mon - 1, day, 12)); }
  if (!d) d = new Date(s);
  return Number.isNaN(d?.getTime()) ? null : d;
}