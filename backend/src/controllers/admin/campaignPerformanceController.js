// Admin: performance data for each campaign (CSV imports, stock/orders/health snapshots, approving imported sales).
import { CampaignEntry } from '../../models/campaign.js';
import { CampaignMetric } from '../../models/campaignMetric.js';
import { METRIC_FIELDS, cleanMetricData, parseCsv, pick, parseCsvDate, campaignDetail } from '../../services/performance.js';
import * as svc from '../../services/campaigns.js';
import { audit } from '../../services/audit.js';
import { filesOf } from '../../middleware/common.js';
import { isSuper } from '../../middleware/auth.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';
import { parseAmount } from '../../utils/money.js';

const KINDS = Object.keys(METRIC_FIELDS);

export async function performance(req, res) {
  const [detail, metrics, recorded] = await Promise.all([
    campaignDetail(req.params.id),
    CampaignMetric.find({ campaign: req.params.id }).sort({ date: -1 }).limit(200).lean(),
    CampaignEntry.countDocuments({ campaign: req.params.id, type: 'revenue', status: 'recorded' }),
  ]);
  res.json({ ...detail, metrics, recordedSalesAwaitingApproval: recorded, fields: METRIC_FIELDS });
}

export async function addMetric(req, res) {
  const kind = req.body.kind;
  if (!KINDS.includes(kind)) throw badRequest('Choose stock, orders or health');
  const date = parseCsvDate(req.body.date);
  if (!date) throw badRequest('Date required');
  const data = cleanMetricData(kind, req.body.data || req.body);
  if (!Object.keys(data).length) throw badRequest('Enter at least one figure');
  const m = await CampaignMetric.create({ campaign: req.params.id, kind, date, data, createdBy: req.user._id });
  await audit(req, { action: `campaign.metric.${kind}`, area: 'campaigns', targetId: m.campaign, after: data });
  res.status(201).json({ metric: m });
}

export async function deleteMetric(req, res) {
  const m = await CampaignMetric.findOneAndDelete({ _id: req.params.mid, campaign: req.params.id });
  if (!m) throw notFound();
  await audit(req, { action: 'campaign.metric.delete', area: 'campaigns', targetId: m.campaign, before: { kind: m.kind, date: m.date, data: m.data } });
  res.json({ message: 'Deleted' });
}

/**
 * CSV import. kind=sales creates revenue entries (status "recorded", approved separately by the Super Admin,
 * exactly like sales entered one by one). kind=inventory|orders|health creates snapshots.
 */
export async function importCsv(req, res) {
  const kind = req.body.kind;
  if (kind === 'sales' && !isSuper(req.user)) throw forbidden('Only the Super Admin can import sales');
  if (kind !== 'sales' && !KINDS.includes(kind)) throw badRequest('Choose what the file contains');
  const file = filesOf(req, 'file')[0];
  if (!file) throw badRequest('Attach a CSV file');
  if (file.size > 2 * 1024 * 1024) throw badRequest('CSV files can be up to 2 MB');
  const { rows } = parseCsv(file.buffer.toString('utf8'));
  if (!rows.length) throw badRequest('The file has no data rows');
  if (rows.length > 2000) throw badRequest('Import up to 2,000 rows at a time');
  const errors = [];
  const docs = [];
  rows.forEach((r, i) => {
    const line = i + 2;
    const date = parseCsvDate(pick(r, 'date'));
    if (!date) { errors.push(`Row ${line}: missing or unreadable date`); return; }
    if (kind === 'sales') {
      const amount = parseAmount(String(pick(r, 'amount') ?? '').replace(/[^0-9.-]/g, ''));
      if (!amount) { errors.push(`Row ${line}: missing sales amount`); return; }
      const units = Number(String(pick(r, 'units') ?? '0').replace(/[^0-9.-]/g, '')) || 0;
      docs.push({ campaign: req.params.id, type: 'revenue', amount, units, channel: pick(r, 'channel') || req.body.channel || undefined, date, description: `Imported from ${file.originalname || 'CSV'}`, status: 'recorded', createdBy: req.user._id });
    } else {
      const raw = {};
      for (const f of [...METRIC_FIELDS[kind], 'status', 'note']) raw[f] = pick(r, f);
      if (raw.status) raw.status = String(raw.status).toLowerCase().replace(/[\s-]+/g, '_');
      const data = cleanMetricData(kind, raw);
      if (!Object.keys(data).length) { errors.push(`Row ${line}: no recognised figures`); return; }
      docs.push({ campaign: req.params.id, kind, date, data, source: 'csv', createdBy: req.user._id });
    }
  });
  if (!docs.length) throw badRequest(errors.slice(0, 5).join(' · ') || 'Nothing to import');
  if (kind === 'sales') await CampaignEntry.insertMany(docs); else await CampaignMetric.insertMany(docs);
  await audit(req, { action: `campaign.import.${kind}`, area: 'campaigns', targetId: req.params.id, after: { rows: docs.length, skipped: errors.length, file: file.originalname } });
  res.status(201).json({ imported: docs.length, skipped: errors.length, errors: errors.slice(0, 20), message: kind === 'sales' ? `${docs.length} sales recorded — approve them to include them in accounts and in backers' Seller Tools` : `${docs.length} rows imported` });
}

/** Super Admin: approve every recorded (not yet approved) sale on this campaign. */
export async function approveRecordedSales(req, res) {
  if (!isSuper(req.user)) throw forbidden('Super Admin approval required');
  const list = await CampaignEntry.find({ campaign: req.params.id, type: 'revenue', status: 'recorded' }).sort({ date: 1 }).limit(2000);
  let approved = 0;
  for (const e of list) { await svc.approveEntry(req.user, e); approved += 1; }
  await audit(req, { action: 'campaign.revenue.approve_all', area: 'campaigns', targetId: req.params.id, after: { approved } });
  res.json({ approved, message: `${approved} sales approved` });
}