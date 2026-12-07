import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { Device, Session, VerificationCode, Block, PushSubscription } from '../models/auth.js';
import { Currency, Transaction, Wallet } from '../models/finance.js';
import { Investment } from '../models/campaign.js';
import { Warning } from '../models/system.js';
import { MemberReport } from '../models/support.js';
import { Referral } from '../models/growth.js';
import { AppError, badRequest, conflict, notFound } from '../utils/errors.js';
import { EMAIL_RE, USERNAME_RE, passwordProblems } from '../utils/validate.js';
import { issueCode, verifyCode } from '../services/codes.js';
import { sendEmail } from '../services/email.js';
import { destroyAllSessions, COOKIE, cookieOptions } from '../services/session.js';
import { mePayload } from '../services/users.js';
import { storeFile, removeFile, IMAGE_TYPES, storeFiles, EVIDENCE_TYPES } from '../services/storage.js';
import { checkPassword } from '../middleware/auth.js';
import { notify, notifyStaff } from '../services/notify.js';
import { filesOf } from '../middleware/common.js';
import { makeRef } from '../utils/helpers.js';

const LANGS = ['en', 'fr', 'de', 'es', 'pt', 'ar', 'nl', 'sv', 'no', 'da', 'fi', 'pl', 'cs', 'hu', 'ro', 'el', 'bg'];

export async function updatePreferences(req, res) {
  const b = req.body || {};
  const set = {};
  if (b.language !== undefined) { if (!LANGS.includes(b.language)) throw badRequest('Unsupported language'); set['preferences.language'] = b.language; }
  if (b.currency !== undefined) {
    const c = await Currency.findOne({ code: b.currency });
    if (!c || (!c.active && req.user.preferences?.currency !== b.currency)) throw badRequest('Unsupported currency');
    set['preferences.currency'] = b.currency;
  }
  if (b.notifications !== undefined && typeof b.notifications === 'object') set['preferences.notifications'] = b.notifications;
  if (b.dashboardLayout !== undefined && typeof b.dashboardLayout === 'object') set['preferences.dashboardLayout'] = { order: (b.dashboardLayout.order || []).map(String).slice(0, 30), hidden: (b.dashboardLayout.hidden || []).map(String).slice(0, 30) };
  if (b.historyView !== undefined) set['preferences.historyView'] = b.historyView === 'cards' ? 'cards' : 'table';
  if (b.sidebarCollapsed !== undefined) set['preferences.sidebarCollapsed'] = !!b.sidebarCollapsed;
  if (Array.isArray(b.worldClockCities)) set['preferences.worldClockCities'] = b.worldClockCities.map(String).slice(0, 20);
  await User.updateOne({ _id: req.user._id }, { $set: set });
  res.json({ user: await mePayload(await User.findById(req.user._id)) });
}

/** Profile pictures: JPG/PNG/WebP, verified by magic bytes, visible immediately (no admin pre-approval). */
export async function uploadAvatar(req, res) {
  const f = filesOf(req, 'avatar')[0];
  if (!f) throw badRequest('Choose an image');
  const stored = await storeFile(f, { folder: 'avatars', allowed: IMAGE_TYPES });
  const user = await User.findById(req.user._id);
  if (user.avatar?.publicId) await removeFile({ publicId: user.avatar.publicId, storage: stored.storage });
  user.avatar = { url: stored.url, publicId: stored.publicId };
  user.avatarReports = 0;
  await user.save();
  res.json({ user: await mePayload(user) });
}

export async function removeAvatar(req, res) {
  const user = await User.findById(req.user._id);
  if (user.avatar?.publicId) await removeFile({ publicId: user.avatar.publicId });
  user.avatar = undefined;
  await user.save();
  res.json({ user: await mePayload(user) });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  await checkPassword(req.user, currentPassword);
  const problem = passwordProblems(newPassword);
  if (problem) throw new AppError(422, problem, 'VALIDATION', { fields: { newPassword: problem } });
  const user = await User.findById(req.user._id).select('+passwordHash +previousPasswordHash');
  if (await bcrypt.compare(newPassword, user.passwordHash) || (user.previousPasswordHash && await bcrypt.compare(newPassword, user.previousPasswordHash))) {
    throw badRequest('Choose a password you have not used just before', 'PASSWORD_REUSED');
  }
  user.previousPasswordHash = user.passwordHash;
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordChangedAt = new Date();
  await user.save();
  await destroyAllSessions(user._id);
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE, opts);
  await notify(user, { category: 'security', title: 'Your password was changed', body: 'Your SellerPush password was changed and all devices were signed out.' });
  res.json({ ok: true });
}

/** Email change: codes to BOTH current and new email; update only after both verify; then sign out everywhere. */
export async function startEmailChange(req, res) {
  const newEmail = String(req.body.newEmail || '').trim().toLowerCase();
  if (!EMAIL_RE.test(newEmail)) throw new AppError(422, 'Enter a valid email', 'VALIDATION', { fields: { newEmail: 'Invalid email' } });
  if (await User.exists({ email: newEmail })) throw conflict('That email is already in use');
  await VerificationCode.updateMany({ user: req.user._id, purpose: { $in: ['email_change_current', 'email_change_new'] }, usedAt: null }, { $set: { usedAt: new Date() } });
  const cur = await issueCode({ user: req.user._id, email: req.user.email, purpose: 'email_change_current', meta: { newEmail } });
  const nxt = await issueCode({ user: req.user._id, email: newEmail, purpose: 'email_change_new', meta: { newEmail } });
  await sendEmail({ to: req.user.email, subject: 'Confirm your email change', title: 'Email change requested', body: `<p>Someone requested to change your SellerPush email to <b>${newEmail}</b>. Enter this code to confirm. If this wasn't you, change your password now.</p>`, code: cur.code, template: 'email_change_current', user: req.user._id });
  await sendEmail({ to: newEmail, subject: 'Confirm your new email', title: 'Confirm your new email', body: '<p>Enter this code to confirm this address for your SellerPush account.</p>', code: nxt.code, template: 'email_change_new', user: req.user._id });
  res.json({ requestId: String(nxt.doc._id) });
}

export async function confirmEmailChange(req, res) {
  const nxt = await VerificationCode.findOne({ _id: req.body.requestId, user: req.user._id, purpose: 'email_change_new' });
  const cur = await VerificationCode.findOne({ user: req.user._id, purpose: 'email_change_current', usedAt: null }).sort({ createdAt: -1 });
  if (!nxt || !cur || cur.meta?.newEmail !== nxt.meta?.newEmail) throw badRequest('Start the email change again');
  await verifyCode(cur, req.body.currentCode);
  await verifyCode(nxt, req.body.newCode);
  const oldEmail = req.user.email;
  if (await User.exists({ email: nxt.meta.newEmail })) throw conflict('That email is already in use');
  await User.updateOne({ _id: req.user._id }, { $set: { email: nxt.meta.newEmail, emailVerified: true } });
  await destroyAllSessions(req.user._id);
  await sendEmail({ to: oldEmail, subject: 'Your SellerPush email was changed', title: 'Email changed', body: `<p>Your account email is now <b>${nxt.meta.newEmail}</b>. All devices were signed out.</p>`, template: 'email_changed', user: req.user._id });
  res.json({ ok: true });
}

/** Phone changes are verified by a code to the registered email (no SMS). */
export async function startPhoneChange(req, res) {
  const phone = String(req.body.phone || '').trim();
  if (!/^\+?[0-9\s-]{7,20}$/.test(phone)) throw badRequest('Enter a valid phone number');
  const { code } = await issueCode({ user: req.user._id, email: req.user.email, purpose: 'phone_change', meta: { phone } });
  await sendEmail({ to: req.user.email, subject: 'Confirm your phone number change', title: 'Phone number change', body: `<p>Enter this code to change your phone number to <b>${phone}</b>.</p>`, code, template: 'phone_change', user: req.user._id });
  res.json({ ok: true });
}

export async function confirmPhoneChange(req, res) {
  const doc = await VerificationCode.findOne({ user: req.user._id, purpose: 'phone_change', usedAt: null }).sort({ createdAt: -1 });
  await verifyCode(doc, req.body.code);
  await User.updateOne({ _id: req.user._id }, { $set: { phone: doc.meta.phone } });
  res.json({ user: await mePayload(await User.findById(req.user._id)) });
}

/** Username: 4–16 letters/numbers, case-insensitive, once every 90 days, previous name released immediately. No notification. */
export async function changeUsername(req, res) {
  const username = String(req.body.username || '');
  if (!USERNAME_RE.test(username)) throw new AppError(422, 'Username must be 4–16 letters and numbers', 'VALIDATION', { fields: { username: 'Invalid' } });
  const user = await User.findById(req.user._id);
  if (user.usernameChangedAt && Date.now() - user.usernameChangedAt.getTime() < 90 * 86400000) throw badRequest('You can change your username once every 90 days');
  if (username.toLowerCase() !== user.username && await User.exists({ username: username.toLowerCase() })) throw conflict('Username taken');
  user.username = username.toLowerCase(); user.usernameDisplay = username; user.usernameChangedAt = new Date();
  await user.save();
  res.json({ user: await mePayload(user) });
}

export async function setProfileVisibility(req, res) {
  await User.updateOne({ _id: req.user._id }, { $set: { publicProfile: !!req.body.public } });
  res.json({ user: await mePayload(await User.findById(req.user._id)) });
}

export async function listDevices(req, res) {
  const devices = await Device.find({ user: req.user._id, verified: true }).sort({ lastActiveAt: -1 }).lean();
  const current = req.get('x-device-id');
  res.json({ limit: req.user.role === 'member' ? 5 : null, devices: devices.map((d) => ({ id: d._id, name: d.name, lastActiveAt: d.lastActiveAt, deviceKey: d.deviceKey === current ? d.deviceKey : undefined, current: d.deviceKey === current })) });
}

export async function removeDevice(req, res) {
  const d = await Device.findOne({ _id: req.params.id, user: req.user._id });
  if (!d) throw notFound('Device not found');
  if (d.deviceKey === req.get('x-device-id')) throw badRequest('Use Log out to sign out of this device');
  await Session.deleteMany({ user: req.user._id, deviceKey: d.deviceKey });
  await d.deleteOne();
  res.json({ ok: true });
}

async function obligationsOf(userId) {
  const [wallet, active, pendingW, unresolved] = await Promise.all([
    Wallet.findOne({ user: userId }).lean(),
    Investment.countDocuments({ user: userId, status: { $in: ['active', 'cancellation_requested', 'matured', 'partially_settled'] } }),
    Transaction.countDocuments({ user: userId, kind: 'withdrawal', status: { $in: ['pending', 'under_review', 'awaiting_payment', 'processing', 'on_hold'] } }),
    Transaction.countDocuments({ user: userId, kind: 'deposit', status: { $in: ['evidence_submitted', 'pending_verification', 'under_investigation'] } }),
  ]);
  const blockers = [];
  if (active) blockers.push(`${active} active investment(s)`);
  if (pendingW) blockers.push(`${pendingW} pending withdrawal(s)`);
  if (unresolved) blockers.push(`${unresolved} deposit(s) awaiting verification`);
  if (wallet && (wallet.available + wallet.reserved + wallet.referral) > 0) blockers.push('A remaining balance — withdraw it first');
  return blockers;
}

export async function deactivate(req, res) {
  await checkPassword(req.user, req.body.password);
  await User.updateOne({ _id: req.user._id }, { $set: { status: 'deactivated', publicProfile: false } });
  await Session.deleteMany({ user: req.user._id });
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE, opts);
  res.json({ ok: true });
}

export async function requestDeletion(req, res) {
  const blockers = await obligationsOf(req.user._id);
  if (blockers.length) throw conflict('Please resolve your open obligations first', 'OBLIGATIONS', { blockers });
  await User.updateOne({ _id: req.user._id }, { $set: { status: 'pending_deletion', publicProfile: false, deletionRequest: { status: 'pending', reason: String(req.body.reason || '').slice(0, 1000), requestedAt: new Date() } } });
  await notifyStaff('Account deletion request', `@${req.user.username} requested permanent deletion.`, `/admin/members/${req.user._id}`);
  res.json({ message: 'Your deletion request was submitted. An administrator will review it.' });
}

export async function activeWarnings(req, res) {
  const warnings = await Warning.find({ user: req.user._id, status: 'active' }).sort({ createdAt: -1 }).lean();
  res.json({ warnings });
}

// ---- Blocking ----
export async function listBlocks(req, res) {
  const blocks = await Block.find({ blocker: req.user._id }).populate('blocked', 'username usernameDisplay avatar').lean();
  res.json({ blocks: blocks.filter((b) => b.blocked).map((b) => ({ userId: b.blocked._id, username: b.blocked.usernameDisplay || b.blocked.username, avatarUrl: b.blocked.avatar?.url })) });
}
export async function block(req, res) {
  const target = await User.findOne({ username: String(req.body.username || '').toLowerCase(), role: 'member' });
  if (!target) throw notFound('Member not found');
  if (String(target._id) === String(req.user._id)) throw badRequest('You cannot block yourself');
  await Block.updateOne({ blocker: req.user._id, blocked: target._id }, { $setOnInsert: { blocker: req.user._id, blocked: target._id } }, { upsert: true });
  res.json({ ok: true });
}
export async function unblock(req, res) {
  await Block.deleteOne({ blocker: req.user._id, blocked: req.params.userId });
  res.json({ ok: true });
}
export const isBlockedEitherWay = (a, b) => Block.exists({ $or: [{ blocker: a, blocked: b }, { blocker: b, blocked: a }] });

// ---- Public profiles (direct link, signed-in, private by default, never indexed) ----
export async function publicProfile(req, res) {
  if (req.user.status === 'suspended') throw new AppError(403, 'Not available while your account is suspended', 'SUSPENDED');
  const p = await User.findOne({ username: String(req.params.username).toLowerCase(), role: 'member' }).lean();
  const self = p && String(p._id) === String(req.user._id);
  if (!p || (!p.publicProfile && !self) || ['deactivated', 'deleted', 'pending_deletion'].includes(p.status)) throw notFound('Profile unavailable');
  if (!self && await Block.exists({ blocker: p._id, blocked: req.user._id })) throw notFound('Profile unavailable');
  const qualified = await Referral.countDocuments({ referrer: p._id, status: 'qualified' });
  const tiers = ['Diamond', 'Platinum', 'Gold', 'Silver', 'Bronze'];
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.json({ profile: { username: p.usernameDisplay || p.username, country: p.country, avatarUrl: p.avatar?.url, badges: p.badges || [], referralTier: tiers.find((t) => (p.badges || []).includes(t)) || (qualified ? null : null) } });
}

export async function reportAvatar(req, res) {
  const p = await User.findOne({ username: String(req.params.username).toLowerCase() });
  if (!p?.avatar?.url) throw notFound();
  await User.updateOne({ _id: p._id }, { $inc: { avatarReports: 1 } });
  await notifyStaff('Profile picture reported', `@${p.username}'s picture was reported as inappropriate.`, `/admin/members/${p._id}`);
  res.json({ ok: true });
}

// ---- Member reports ----
export async function listReports(req, res) {
  const reports = await MemberReport.find({ reporter: req.user._id, hiddenByReporter: { $ne: true } }).populate('reported', 'username usernameDisplay').sort({ createdAt: -1 }).lean();
  const labels = { no_action: 'No action taken', warning: 'Warning issued', temporary_restriction: 'Temporary restriction applied', suspension: 'Account suspended' };
  res.json({ reports: reports.map((r) => ({ _id: r._id, reference: r.reference, reportedUsername: r.reported?.usernameDisplay || r.reported?.username, category: r.category, createdAt: r.createdAt, status: r.status, decisionLabel: labels[r.decision], infoRequest: r.status === 'info_requested' ? r.infoRequest : undefined })) });
}

export async function createReport(req, res) {
  const target = await User.findOne({ username: String(req.body.username || '').toLowerCase(), role: 'member' });
  if (!target) throw notFound('Member not found');
  if (String(target._id) === String(req.user._id)) throw badRequest('You cannot report yourself');
  const cats = ['fraud', 'harassment', 'impersonation', 'suspicious_activity', 'misconduct'];
  if (!cats.includes(req.body.category)) throw badRequest('Choose a category');
  const desc = String(req.body.description || '').trim();
  if (desc.length < 20) throw badRequest('Describe what happened (at least 20 characters)');
  const incidentKey = `${req.body.category}:${req.body.incidentDate || desc.slice(0, 60).toLowerCase()}`;
  if (await MemberReport.exists({ reporter: req.user._id, reported: target._id, incidentKey })) throw conflict('You have already reported this incident');
  const evidence = await storeFiles(filesOf(req, 'evidence'), { folder: 'reports', allowed: EVIDENCE_TYPES, isPrivate: true });
  const report = await MemberReport.create({ reference: makeRef('RPT'), reporter: req.user._id, reported: target._id, category: req.body.category, description: desc.slice(0, 4000), incidentDate: req.body.incidentDate || undefined, incidentKey, evidence, timeline: [{ label: 'Report received', by: 'System' }] });
  await notify(req.user, { category: 'reports', title: 'Report received', body: `We received your report ${report.reference}.`, link: '/dashboard/reports' });
  await notifyStaff('New member report', `${report.reference}: ${req.body.category}`, '/admin/reports');
  res.status(201).json({ report: { _id: report._id, reference: report.reference } });
}

export async function hideReport(req, res) {
  await MemberReport.updateOne({ _id: req.params.id, reporter: req.user._id }, { $set: { hiddenByReporter: true } });
  res.json({ ok: true });
}

export async function pushSubscribe(req, res) {
  const { endpoint, keys } = req.body || {};
  if (!endpoint || !keys?.p256dh) throw badRequest('Invalid subscription');
  await PushSubscription.updateOne({ endpoint }, { $set: { user: req.user._id, keys } }, { upsert: true });
  res.json({ ok: true });
}
