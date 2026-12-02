import mongoose from 'mongoose';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

// Performance snapshots entered by admins for each campaign (stock, orders, account health), shown to its backers.
const metricSchema = new Schema({
  campaign: { type: oid, ref: 'Campaign', index: true },
  kind: { type: String, enum: ['inventory', 'orders', 'health'], index: true },
  date: { type: Date, required: true },
  data: Schema.Types.Mixed,
  source: { type: String, enum: ['manual', 'csv'], default: 'manual' },
  createdBy: { type: oid, ref: 'User' },
}, { timestamps: true });
metricSchema.index({ campaign: 1, kind: 1, date: -1 });
export const CampaignMetric = mongoose.model('CampaignMetric', metricSchema);