import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../../models/User.js';
import { Session } from '../../models/auth.js';
import { AuditLog, SecurityEvent, Restriction, ErrorLog, RequestMetric, NotificationDelivery, AnalyticsEvent, CmsDoc, CmsVersion, CmsItem, Backup } from '../../models/system.js';
import { Investment } from '../../models/campaign.js';
import { Kyc } from '../../models/support.js';
import { Subscription, Referral } from '../../models/growth.js';
import { Transaction } from '../../models/finance.js';
import { getSetting, setSetting } from '../../services/settings.js';
import { storeFile, MEDIA_TYPES } from '../../services/storage.js';
import { retryDelivery } from '../../services/email.js';
import { runBackup, restoreBackup, restoreTest } from '../../services/backup.js';
import { sendEmail } from '../../services/email.js';
import { notify } from '../../services/notify.js';
import { audit } from '../../services/audit.js';
import { config } from '../../config/env.js';
import { filesOf } from '../../middleware/common.js';
import { can, isSuper } from '../../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { pagedFind, dateRange, searchRegex } from '../../utils/helpers.js';
import { EMAIL_RE } from '../../utils/validate.js';
import { issueCode } from '../../services/codes.js';
import { nextSellerPushId } from '../../services/users.js';
import { randomToken, hmac } from '../../utils/crypto.js';
import { PasswordReset } from '../../models/auth.js';

// ================= Settings, maintenance =================
export async function getSettings(req, res) { res.json({ settings: await getSetting('general') }); }
export async function saveSettings(req, res) {
  const before = await getSetting('general');
  const b = req.body || {};
  const next = { ...before, ...b, coolingOffHours: 48 };
  ['maxActiveInvestmentPerMember', 'highValueThreshold'].forEach((k) => { if (next[k] !== '' && next[k] != null) next[k] = Number(next[k]); });
  await setSetting('general', next);
  await audit(req, { action: 'settings.update', area: 'settings', before, after: next });
  res.json({ message: 'Saved' });
}
export async function getMaintenance(req, res) { res.json({ maintenance: await getSetting('maintenance') }); }
export async function saveMaintenance(req, res) {
  const before = await getSetting('maintenance');
  const b = req.body || {};
  const next = { ...before, enabled: !!b.enabled, title: b.title, message: b.message, startsAt: b.startsAt || null, endsAt: b.endsAt || null, showCountdown: !!b.showCountdown, bypassIps: (b.bypassIps || []).slice(0, 50), notifyUsers: !!b.notifyUsers, scheduled: !!b.startsAt };
  await setSetting('maintenance', next);
  if (b.notifyUsers && b.startsAt && b.startsAt !== before.startsAt) {
    const members = await User.find({ role: 'member', status: 'active' }).select('_id email').lean();
    for (const m of members) await notify(m._id, { category: 'system', title: 'Scheduled maintenance', body: `SellerPush will be unavailable from ${new Date(b.startsAt).toUTCString()}${b.endsAt ? ` until ${new Date(b.endsAt).toUTCString()}` : ''}. Your funds and records are safe.` });
  }
  await audit(req, { action: 'maintenance.update', area: 'settings', before, after: next });
  res.json({ message: 'Saved' });
}

// ================= Backups =================
export async function backups(req, res) {
  const list = await Backup.find().sort({ createdAt: -1 }).limit(60).lean();
  res.json({ config: { retentionDays: config.backups.retentionDays, encryption: 'AES-256-GCM', storage: config.backups.dir }, lastSuccess: list.find((b) => b.kind === 'backup' && b.status === 'completed')?.finishedAt, lastRestoreTest: list.find((b) => b.kind === 'restore_test' && b.status === 'completed')?.finishedAt, backups: list.filter((b) => b.kind === 'backup') });
}
export async function backupNow(req, res) { runBackup().catch(() => {}); await audit(req, { action: 'backup.run', area: 'settings' }); res.json({ message: 'Backup started' }); }
export async function backupRestoreTest(req, res) { restoreTest().catch(() => {}); res.json({ message: 'Restore test started' }); }
export async function backupRestore(req, res) {
  if (req.body.confirmText !== 'RESTORE') throw badRequest('Type RESTORE to confirm');
  const b = await Backup.findById(req.params.id);
  if (!b || b.status !== 'completed') throw notFound();
  await audit(req, { action: 'backup.restore', area: 'settings', targetLabel: b.file, after: { reason: req.body.reason } });
  await restoreBackup(b);
  res.json({ message: 'Backup restored. Please verify the platform and run a reconciliation.' });
}

// ================= Security =================
export async function securityEvents(req, res) {
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  const range = dateRange(req.query.from, req.query.to); if (range) filter.createdAt = range;
  res.json(await pagedFind(SecurityEvent, filter, req, { map: (e) => ({ ...e, userId: e.user }) }));
}
export async function restrictions(req, res) {
  const filter = { active: true, $or: [{ until: null }, { until: { $gt: new Date() } }] };
  res.json(await pagedFind(Restriction, filter, req, { populate: { path: 'user', select: 'username' }, map: (r) => ({ ...r, userId: r.user?._id, username: r.user?.username }) }));
}
export async function getRules(req, res) { res.json({ rules: await getSetting('securityRules') }); }
export async function saveRules(req, res) {
  if (!isSuper(req.user)) throw forbidden();
  const before = await getSetting('securityRules');
  await setSetting('securityRules', req.body.rules || {});
  await audit(req, { action: 'security.rules', area: 'settings', before, after: req.body.rules });
  res.json({ message: 'Saved' });
}

// ================= Administrators =================
export async function admins(req, res) {
  const list = await User.find({ role: 'admin' }).sort({ createdAt: -1 }).lean();
  res.json({ admins: list.map((a) => ({ _id: a._id, name: a.name, email: a.email, adminRoleName: a.adminRoleName, permissions: a.permissions || [], emailVerified: a.emailVerified, twoFactorEnabled: !!a.twoFactor?.enabled, lastLoginAt: a.lastLoginAt, status: a.status })) });
}
const VALID_PERMS = new Set(['dashboard.view', 'analytics.view', 'members.view', 'members.manage', 'finance.view', 'finance.approve', 'finance.reject', 'ledger.view', 'currencies.view', 'currencies.manage', 'fees.view', 'fees.manage', 'campaigns.view', 'campaigns.create', 'campaigns.edit', 'campaigns.submit', 'campaigns.delete_draft', 'campaign_expenses.submit', 'campaign_expenses.verify', 'referrals.view', 'referrals.investigate', 'subscriptions.view', 'subscriptions.manage', 'support.view', 'support.reply', 'support.assign', 'support.identity_verify', 'reports.view', 'reports.investigate', 'disputes.view', 'disputes.investigate', 'security.view', 'cms.view', 'cms.edit', 'cms.publish', 'announcements.manage', 'audit.view', 'monitoring.view', 'integrations.manage']);
/** Only Super Admin creates admins. They verify email via a set-password link before access (email reset link only). */
export async function createAdmin(req, res) {
  const b = req.body || {};
  if (!b.name || !EMAIL_RE.test(b.email || '')) throw badRequest('Name and a valid email are required');
  const email = b.email.toLowerCase();
  if (await User.exists({ email })) throw conflict('That email is already in use');
  const perms = (b.permissions || []).filter((p) => VALID_PERMS.has(p));
  const tempPw = `${randomToken(16)}Aa1`;
  const username = `admin${Date.now().toString(36)}`;
  const admin = await User.create({ name: b.name, email, username, passwordHash: await bcrypt.hash(tempPw, 12), role: 'admin', adminRoleName: b.roleName || 'Custom role', permissions: perms, emailVerified: false, sellerPushId: await nextSellerPushId() });
  const token = randomToken(32);
  await PasswordReset.create({ user: admin._id, tokenHash: hmac(`reset:${token}`), expiresAt: new Date(Date.now() + 72 * 3600000) });
  await sendEmail({ to: email, subject: 'You have been invited to the SellerPush admin dashboard', title: 'Administrator invitation', body: `<p>${req.user.name} added you as <b>${admin.adminRoleName}</b>. Set your password to verify your email and activate your access. The link expires in 72 hours.</p>`, cta: { label: 'Set password', url: `${config.siteUrl}/reset-password/${token}?invite=1` }, template: 'admin_invite', user: admin._id });
  await audit(req, { action: 'admin.create', area: 'admins', targetId: admin._id, targetLabel: email, after: { role: admin.adminRoleName, permissions: perms } });
  res.status(201).json({ message: 'Invitation sent' });
}
export async function updateAdmin(req, res) {
  const a = await User.findOne({ _id: req.params.id, role: 'admin' });
  if (!a) throw notFound();
  const before = { permissions: a.permissions, status: a.status, adminRoleName: a.adminRoleName };
  if (req.body.name) a.name = req.body.name;
  if (req.body.roleName) a.adminRoleName = req.body.roleName;
  if (Array.isArray(req.body.permissions)) a.permissions = req.body.permissions.filter((p) => VALID_PERMS.has(p));
  if (req.body.status) { a.status = req.body.status === 'disabled' ? 'disabled' : 'active'; if (a.status === 'disabled') await Session.deleteMany({ user: a._id }); }
  await a.save();
  await audit(req, { action: 'admin.update', area: 'admins', targetId: a._id, targetLabel: a.email, before, after: { permissions: a.permissions, status: a.status, adminRoleName: a.adminRoleName } });
  res.json({ message: 'Saved' });
}

// ================= Audit, analytics, monitoring =================
export async function auditLog(req, res) {
  const filter = {};
  if (req.query.area) filter.area = req.query.area;
  const range = dateRange(req.query.from, req.query.to); if (range) filter.createdAt = range;
  const rx = searchRegex(req.query.q); if (rx) filter.$or = [{ action: rx }, { adminName: rx }, { targetLabel: rx }];
  res.json(await pagedFind(AuditLog, filter, req));
}

export async function analytics(req, res) {
  const days = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 }[req.query.range] || 30;
  const since = new Date(Date.now() - days * 86400000);
  const match = { at: { $gte: since } };
  const pv = { ...match, type: 'page_view' };
  const [visitors, pageViews, sources, devices, countries, pages, series] = await Promise.all([
    AnalyticsEvent.distinct('sessionId', pv).then((x) => x.length), AnalyticsEvent.countDocuments(pv),
    AnalyticsEvent.aggregate([{ $match: pv }, { $group: { _id: '$source', v: { $addToSet: '$sessionId' } } }, { $project: { name: '$_id', value: { $size: '$v' } } }]),
    AnalyticsEvent.aggregate([{ $match: pv }, { $group: { _id: '$device', v: { $addToSet: '$sessionId' } } }, { $project: { name: '$_id', value: { $size: '$v' } } }]),
    AnalyticsEvent.aggregate([{ $match: { ...pv, country: { $ne: null } } }, { $group: { _id: '$country', v: { $addToSet: '$sessionId' } } }, { $project: { name: '$_id', value: { $size: '$v' } } }, { $sort: { value: -1 } }, { $limit: 10 }]),
    AnalyticsEvent.aggregate([{ $match: pv }, { $group: { _id: '$path', views: { $sum: 1 } } }, { $sort: { views: -1 } }, { $limit: 10 }, { $project: { path: '$_id', views: 1 } }]),
    AnalyticsEvent.aggregate([{ $match: pv }, { $group: { _id: { $dateToString: { format: days > 90 ? '%Y-%m' : '%Y-%m-%d', date: '$at' } }, s: { $addToSet: '$sessionId' }, pv: { $sum: 1 } } }, { $sort: { _id: 1 } }, { $project: { label: '$_id', visitors: { $size: '$s' }, pageViews: '$pv' } }]),
  ]);
  const regs = await User.countDocuments({ role: 'member', createdAt: { $gte: since } });
  const verified = await User.countDocuments({ role: 'member', createdAt: { $gte: since }, emailVerified: true });
  const kyc = await User.countDocuments({ role: 'member', createdAt: { $gte: since }, kycStatus: 'verified' });
  const investors = (await Investment.distinct('user', { createdAt: { $gte: since } })).length;
  const premium = (await Subscription.distinct('user', { createdAt: { $gte: since } })).length;
  const refs = await Referral.countDocuments({ createdAt: { $gte: since } });
  const refQ = await Referral.countDocuments({ createdAt: { $gte: since }, status: 'qualified' });
  const cv = await AnalyticsEvent.aggregate([{ $match: { ...match, type: 'campaign_view' } }, { $group: { _id: '$campaign', views: { $sum: 1 } } }, { $sort: { views: -1 } }, { $limit: 8 }]);
  const { Campaign } = await import('../../models/campaign.js');
  const campaignConversion = [];
  for (const c of cv) { const camp = await Campaign.findById(c._id).select('name').lean(); campaignConversion.push({ label: camp?.name?.slice(0, 18) || 'Campaign', views: c.views, investments: await Investment.countDocuments({ campaign: c._id, createdAt: { $gte: since } }) }); }
  const pct = (a, b) => (b ? (a / b) * 100 : 0);
  res.json({
    visitors, pageViews, registrations: regs, registrationConversion: pct(regs, visitors), premiumConversion: pct(premium, regs || 1),
    emailVerificationRate: pct(verified, regs), kycCompletionRate: pct(kyc, regs), investmentConversion: pct(investors, regs), referralConversion: pct(refQ, refs),
    sources, devices, countries, pages, series, campaignConversion,
    funnel: [{ label: 'Visitors', value: visitors }, { label: 'Registered', value: regs }, { label: 'Email verified', value: verified }, { label: 'Invested', value: investors }, { label: 'KYC verified', value: kyc }],
  });
}

export async function health(req, res) {
  const since = new Date(Date.now() - 86400000);
  const metrics = await RequestMetric.find({ at: { $gte: since } }).select('ms status at').lean();
  const sorted = metrics.map((m) => m.ms).sort((a, b) => a - b);
  const pctl = (p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : null);
  const buckets = new Map();
  metrics.forEach((m) => { const k = new Date(m.at).toISOString().slice(11, 13); const arr = buckets.get(k) || []; arr.push(m.ms); buckets.set(k, arr); });
  const series = [...buckets.entries()].sort().map(([h, arr]) => { const s = arr.sort((a, b) => a - b); return { label: `${h}:00`, p50: s[Math.floor(s.length / 2)], p95: s[Math.floor(s.length * 0.95)] }; });
  const deliveries = await NotificationDelivery.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { c: '$channel', s: '$status' }, n: { $sum: 1 } } }]);
  const rate = (ch) => { const ok = deliveries.find((d) => d._id.c === ch && d._id.s === 'sent')?.n || 0; const all = deliveries.filter((d) => d._id.c === ch).reduce((a, d) => a + d.n, 0); return all ? (ok / all) * 100 : 100; };
  let db = 'ok';
  try { await mongoose.connection.db.admin().ping(); } catch { db = 'down'; }
  res.json({
    p95Ms: pctl(95), errorRate: metrics.length ? (metrics.filter((m) => m.status >= 500).length / metrics.length) * 100 : 0,
    slowQueries: metrics.filter((m) => m.ms > 2000).length, failedFinancial: await ErrorLog.countDocuments({ source: 'financial', lastSeenAt: { $gte: since } }),
    emailSuccess: rate('email'), pushSuccess: rate('push'), uploadFailures: await ErrorLog.countDocuments({ source: 'storage', lastSeenAt: { $gte: since } }), db, series,
  });
}
export async function errors(req, res) {
  const filter = {};
  if (req.query.source) filter.source = req.query.source;
  if (req.query.severity) filter.severity = req.query.severity;
  res.json(await pagedFind(ErrorLog, filter, req, { sort: { lastSeenAt: -1 }, map: (e) => ({ ...e, createdAt: e.lastSeenAt || e.createdAt }) }));
}
export async function deliveries(req, res) {
  const filter = {};
  if (req.query.channel) filter.channel = req.query.channel;
  if (req.query.status) filter.status = req.query.status;
  res.json(await pagedFind(NotificationDelivery, filter, req, { select: '-payload' }));
}
export async function retry(req, res) {
  const d = await NotificationDelivery.findById(req.params.id);
  if (!d) throw notFound();
  await retryDelivery(d);
  res.json({ message: d.status === 'sent' ? 'Delivered' : `Retry failed: ${d.lastError}` });
}

// ================= CMS =================
async function draft() { return CmsDoc.findOne({ state: 'draft' }); }
export async function cms(req, res) {
  const [d, p] = await Promise.all([CmsDoc.findOne({ state: 'draft' }).lean(), CmsDoc.findOne({ state: 'published' }).lean()]);
  const strip = (x) => JSON.stringify({ s: x?.sections, seo: x?.seo, l: x?.legal });
  res.json({ draft: d, hasUnpublished: strip(d) !== strip(p) });
}
export async function saveSections(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  const sections = (req.body.sections || []).map((s) => ({ key: String(s.key).slice(0, 60), order: Number(s.order) || 0, visible: s.visible !== false, custom: !!s.custom || String(s.key).startsWith('custom-'), data: s.data || {} }));
  if (!['hero', 'footer'].every((k) => sections.some((s) => s.key === k))) throw badRequest('Hero and footer sections cannot be removed');
  const d = await draft(); const before = d.sections;
  d.sections = sections; d.updatedBy = req.user._id; await d.save();
  await audit(req, { action: 'cms.sections.save', area: 'cms', before, after: sections });
  res.json({ message: 'Draft saved' });
}
export async function publish(req, res) {
  if (!can(req.user, 'cms.publish')) throw forbidden();
  const d = await draft();
  const last = await CmsVersion.findOne().sort({ version: -1 }).lean();
  const version = (last?.version || 0) + 1;
  const legal = Object.fromEntries(Object.entries(d.legal || {}).map(([k, v]) => [k, { ...v, version: v.dirty ? (v.version || 0) + 1 : v.version, dirty: undefined }]));
  d.legal = legal; d.markModified('legal'); await d.save();
  await CmsDoc.updateOne({ state: 'published' }, { $set: { sections: d.sections, seo: d.seo, legal, updatedBy: req.user._id } }, { upsert: true });
  await CmsVersion.create({ version, snapshot: { sections: d.sections, seo: d.seo, legal }, author: req.user._id, authorName: req.user.name, note: req.body.note, publishedAt: new Date() });
  await audit(req, { action: 'cms.publish', area: 'cms', after: { version } });
  res.json({ version });
}
export async function versions(req, res) { res.json({ versions: await CmsVersion.find().sort({ version: -1 }).limit(50).select('-snapshot').lean() }); }
export async function restoreVersion(req, res) {
  if (!can(req.user, 'cms.publish')) throw forbidden();
  const v = await CmsVersion.findById(req.params.id).lean();
  if (!v) throw notFound();
  await CmsDoc.updateOne({ state: 'draft' }, { $set: { ...v.snapshot, updatedBy: req.user._id } });
  await audit(req, { action: 'cms.restore', area: 'cms', after: { version: v.version } });
  res.json({ message: 'Restored to draft' });
}
export async function uploadMedia(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  const f = filesOf(req, 'file')[0];
  if (!f) throw badRequest('Choose a file');
  const st = await storeFile(f, { folder: 'cms', allowed: MEDIA_TYPES });
  res.json({ url: st.url });
}
const COLLECTIONS = ['testimonials', 'reviews', 'faqs', 'categories', 'ticker'];
export async function listCollection(req, res) {
  if (!COLLECTIONS.includes(req.params.name)) throw notFound();
  const rows = await CmsItem.find({ collectionName: req.params.name }).sort({ order: 1 }).lean();
  const { Campaign } = await import('../../models/campaign.js');
  const items = [];
  for (const r of rows) {
    const it = { _id: r._id, updatedAt: r.updatedAt, ...r.data };
    if (req.params.name === 'categories' && r.data.categoryId) it.inUse = !!(await Campaign.exists({ category: r.data.categoryId }));
    items.push(it);
  }
  res.json({ items });
}
async function syncCategory(item) {
  const { Category } = await import('../../models/campaign.js');
  const d = item.data;
  const slug = (d.slug || d.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const data = { name: d.name, slug, icon: d.icon, image: d.image, description: d.description, active: d.active !== false, order: item.order };
  if (d.categoryId) await Category.updateOne({ _id: d.categoryId }, { $set: data });
  else { const c = await Category.create(data); item.data = { ...d, slug, categoryId: c._id }; item.markModified('data'); await item.save(); }
}
function cleanItem(name, body) {
  const allowed = { testimonials: ['key', 'name', 'location', 'text', 'video', 'poster', 'published'], reviews: ['name', 'location', 'rating', 'text', 'avatar', 'published'], faqs: ['q', 'a', 'published'], categories: ['name', 'slug', 'icon', 'image', 'description', 'active'], ticker: ['name', 'category', 'image', 'currentPrice', 'previousPrice', 'currency', 'source', 'providerProductId', 'active'] }[name];
  const out = Object.fromEntries(allowed.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
  if (name === 'reviews' && out.rating) out.rating = Math.max(1, Math.min(5, Number(out.rating)));
  if (name === 'ticker') { ['currentPrice', 'previousPrice'].forEach((k) => { if (out[k] !== undefined) out[k] = Number(out[k]); }); if (!(out.currentPrice >= 0)) throw badRequest('Enter the current price'); out.source = out.source === 'provider' ? 'provider' : 'manual'; }
  return out;
}
export async function createItem(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  if (!COLLECTIONS.includes(req.params.name)) throw notFound();
  const order = await CmsItem.countDocuments({ collectionName: req.params.name });
  const item = await CmsItem.create({ collectionName: req.params.name, order, data: cleanItem(req.params.name, req.body), updatedBy: req.user._id });
  if (req.params.name === 'categories') await syncCategory(item);
  await audit(req, { action: `cms.${req.params.name}.create`, area: 'cms', after: item.data });
  res.status(201).json({ ok: true });
}
export async function updateItem(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  const item = await CmsItem.findOne({ _id: req.params.id, collectionName: req.params.name });
  if (!item) throw notFound();
  const before = item.data;
  item.data = { ...item.data, ...cleanItem(req.params.name, req.body) }; item.markModified('data'); item.updatedBy = req.user._id;
  await item.save();
  if (req.params.name === 'categories') await syncCategory(item);
  await audit(req, { action: `cms.${req.params.name}.update`, area: 'cms', before, after: item.data });
  res.json({ ok: true });
}
export async function deleteItem(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  const item = await CmsItem.findOne({ _id: req.params.id, collectionName: req.params.name });
  if (!item) throw notFound();
  if (req.params.name === 'categories' && item.data.categoryId) {
    const { Campaign, Category } = await import('../../models/campaign.js');
    if (await Campaign.exists({ category: item.data.categoryId })) throw conflict('This category is used by campaigns. Deactivate it instead.');
    await Category.deleteOne({ _id: item.data.categoryId });
  }
  await item.deleteOne();
  await audit(req, { action: `cms.${req.params.name}.delete`, area: 'cms', before: item.data });
  res.json({ ok: true });
}
export async function reorderItems(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  const ids = req.body.ids || [];
  for (let i = 0; i < ids.length; i += 1) {
    const it = await CmsItem.findOneAndUpdate({ _id: ids[i], collectionName: req.params.name }, { $set: { order: i } }, { new: true });
    if (it && req.params.name === 'categories') await syncCategory(it);
  }
  res.json({ ok: true });
}
export async function getSeo(req, res) { res.json({ seo: (await draft()).seo || {} }); }
export async function saveSeo(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  const d = await draft(); const before = d.seo;
  d.seo = req.body.seo || {}; d.markModified('seo'); await d.save();
  await audit(req, { action: 'cms.seo.save', area: 'cms', before, after: d.seo });
  res.json({ message: 'Saved' });
}
export async function getLegal(req, res) {
  const [d, p] = await Promise.all([draft(), CmsDoc.findOne({ state: 'published' }).lean()]);
  const page = d.legal?.[req.params.slug];
  if (!page) throw notFound();
  res.json({ page: { ...page, version: p?.legal?.[req.params.slug]?.version } });
}
export async function saveLegal(req, res) {
  if (!can(req.user, 'cms.edit')) throw forbidden();
  if (!['terms', 'privacy', 'risk', 'cookies'].includes(req.params.slug)) throw notFound();
  const d = await draft();
  const prev = d.legal?.[req.params.slug] || {};
  d.legal = { ...(d.legal || {}), [req.params.slug]: { ...prev, title: String(req.body.title || '').slice(0, 200), body: String(req.body.body || '').slice(0, 100000), updatedAt: new Date(), dirty: true } };
  d.markModified('legal'); await d.save();
  await audit(req, { action: 'cms.legal.save', area: 'cms', targetLabel: req.params.slug });
  res.json({ message: 'Saved' });
}

export { Kyc, Transaction, issueCode };
