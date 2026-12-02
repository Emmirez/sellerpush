import mongoose from 'mongoose';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

const notificationSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  category: String, title: String, body: String, link: String,
  read: { type: Boolean, default: false, index: true },
}, { timestamps: true });
export const Notification = mongoose.model('Notification', notificationSchema);

const deliverySchema = new Schema({
  user: oid, channel: String, recipientLabel: String, template: String, payload: Schema.Types.Mixed,
  status: { type: String, default: 'queued', index: true }, attempts: { type: Number, default: 0 }, lastError: String, sentAt: Date,
}, { timestamps: true });
export const NotificationDelivery = mongoose.model('NotificationDelivery', deliverySchema);

const restrictionSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  type: String, reason: String, until: Date,
  active: { type: Boolean, default: true, index: true },
  by: oid, byName: String, source: { type: String, default: 'admin' },
  liftedAt: Date, liftedBy: oid,
}, { timestamps: true });
export const Restriction = mongoose.model('Restriction', restrictionSchema);

const warningSchema = new Schema({ user: { type: oid, index: true }, reason: String, correctiveAction: String, deadline: Date, status: { type: String, default: 'active' }, by: oid, resolvedAt: Date }, { timestamps: true });
export const Warning = mongoose.model('Warning', warningSchema);

const securityEventSchema = new Schema({ user: { type: oid, index: true }, username: String, type: { type: String, index: true }, summary: String, ip: String, response: String, meta: Schema.Types.Mixed }, { timestamps: true });
export const SecurityEvent = mongoose.model('SecurityEvent', securityEventSchema);

const auditSchema = new Schema({
  admin: { type: oid, index: true }, adminName: String, action: { type: String, index: true }, area: { type: String, index: true },
  targetType: String, targetId: oid, targetLabel: String, before: Schema.Types.Mixed, after: Schema.Types.Mixed, ip: String, device: String,
}, { timestamps: true });
export const AuditLog = mongoose.model('AuditLog', auditSchema);

/** Key-value platform settings (fees, limits, referral settings, maintenance, widgets…). */
const settingSchema = new Schema({ key: { type: String, unique: true }, value: Schema.Types.Mixed }, { timestamps: true });
export const Setting = mongoose.model('Setting', settingSchema);

/** CMS: one draft and one published document; versions keep history. */
const cmsSchema = new Schema({ state: { type: String, unique: true }, sections: [Schema.Types.Mixed], seo: Schema.Types.Mixed, legal: Schema.Types.Mixed, updatedBy: oid }, { timestamps: true });
export const CmsDoc = mongoose.model('CmsDoc', cmsSchema);
const cmsVersionSchema = new Schema({ version: Number, snapshot: Schema.Types.Mixed, author: oid, authorName: String, note: String, publishedAt: Date }, { timestamps: true });
export const CmsVersion = mongoose.model('CmsVersion', cmsVersionSchema);
const cmsItemSchema = new Schema({ collectionName: { type: String, index: true }, order: { type: Number, default: 0 }, data: Schema.Types.Mixed, updatedBy: oid }, { timestamps: true });
export const CmsItem = mongoose.model('CmsItem', cmsItemSchema);

const errorSchema = new Schema({ source: String, severity: String, message: String, stack: String, path: String, fingerprint: { type: String, index: true }, count: { type: Number, default: 1 }, context: Schema.Types.Mixed, lastSeenAt: Date }, { timestamps: true });
export const ErrorLog = mongoose.model('ErrorLog', errorSchema);

const metricSchema = new Schema({ path: String, method: String, status: Number, ms: Number, at: { type: Date, default: Date.now } });
metricSchema.index({ at: 1 }, { expireAfterSeconds: 14 * 86400 });
export const RequestMetric = mongoose.model('RequestMetric', metricSchema);

const analyticsSchema = new Schema({ type: String, path: String, referrer: String, source: String, sessionId: String, country: String, device: String, screen: String, campaign: oid, at: { type: Date, default: Date.now } });
analyticsSchema.index({ at: 1 }, { expireAfterSeconds: 400 * 86400 });
export const AnalyticsEvent = mongoose.model('AnalyticsEvent', analyticsSchema);

const backupSchema = new Schema({ file: String, startedAt: Date, finishedAt: Date, sizeMb: Number, collections: Number, status: String, error: String, expiresAt: Date, kind: { type: String, default: 'backup' } }, { timestamps: true });
export const Backup = mongoose.model('Backup', backupSchema);

const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } });
export const Counter = mongoose.model('Counter', counterSchema);
