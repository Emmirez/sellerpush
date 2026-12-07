import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { authenticator } from 'otplib';
import User from '../models/User.js';
import { Device, Session, VerificationCode, PasswordReset } from '../models/auth.js';
import { Currency } from '../models/finance.js';
import { Referral } from '../models/growth.js';
import { SecurityEvent } from '../models/system.js';
import { AppError, badRequest, unauthorized, notFound } from '../utils/errors.js';
import { check, str, oneOf, EMAIL_RE, USERNAME_RE, passwordProblems } from '../utils/validate.js';
import { clientIp, deviceName } from '../utils/helpers.js';
import { encrypt, hmac, randomToken, recoveryCode } from '../utils/crypto.js';
import { issueCode, verifyCode } from '../services/codes.js';
import { sendEmail } from '../services/email.js';
import { createSession, destroyAllSessions, COOKIE, cookieOptions } from '../services/session.js';
import { mePayload, nextSellerPushId, uniqueReferralCode } from '../services/users.js';
import { ensureWallet } from '../services/ledger.js';
import { checkPassword, checkSecondFactor } from '../middleware/auth.js';
import { notify } from '../services/notify.js';
import { config } from '../config/env.js';
import { flagReferralFraud } from '../services/referrals.js';

const LANGS = ['en', 'fr', 'de', 'es', 'pt', 'ar', 'nl', 'sv', 'no', 'da', 'fi', 'pl', 'cs', 'hu', 'ro', 'el', 'bg'];
const MAX_DEVICES = 5;
const LOCK_MS = 30 * 60 * 1000;

// ---- CAPTCHA (only after repeated failures / suspicious activity) ----
const captchas = new Map();
const ipFailures = new Map();
function newCaptcha() {
  const a = crypto.randomInt(2, 15); const b = crypto.randomInt(2, 15);
  const id = randomToken(8);
  captchas.set(id, { answer: String(a + b), exp: Date.now() + 5 * 60000 });
  return { id, question: `What is ${a} + ${b}?` };
}
function captchaOk(id, answer) {
  const c = captchas.get(id); captchas.delete(id);
  return !!c && c.exp > Date.now() && String(answer).trim() === c.answer;
}
function noteIpFailure(ip) {
  const now = Date.now(); const list = (ipFailures.get(ip) || []).filter((t) => now - t < 15 * 60000);
  list.push(now); ipFailures.set(ip, list); return list.length;
}
const ipFailureCount = (ip) => (ipFailures.get(ip) || []).filter((t) => Date.now() - t < 15 * 60000).length;

async function sendVerificationEmail(user, existing) {
  const { code } = await issueCode({ user: user._id, email: user.email, purpose: 'email_verify', existing });
  await sendEmail({ to: user.email, subject: 'Verify your SellerPush email', title: 'Verify your email', body: '<p>Enter this code to verify your email. It expires in 15 minutes.</p>', code, template: 'email_verify', user: user._id });
}

export async function usernameAvailable(req, res) {
  const u = String(req.query.username || '');
  if (!USERNAME_RE.test(u)) return res.json({ available: false });
  const exists = await User.exists({ username: u.toLowerCase() });
  return res.json({ available: !exists });
}

export async function register(req, res) {
  const b = req.body || {};
  const activeCurrencies = (await Currency.find({ active: true }).select('code').lean()).map((c) => c.code);
  check(b, {
    name: str('Name', { min: 2, max: 120 }),
    username: (v) => (!USERNAME_RE.test(v || '') ? 'Username must be 4–16 letters and numbers' : null),
    email: (v) => (!EMAIL_RE.test(v || '') ? 'Enter a valid email address' : null),
    password: (v) => passwordProblems(v),
    country: (v) => (!/^[A-Z]{2}$/.test(v || '') ? 'Select your country' : null),
    currency: oneOf('Currency', activeCurrencies),
    acceptedTerms: (v) => (v !== true ? 'You must accept the terms' : null),
  });
  const ob = b.onboarding || {};
  check(ob, {
    market: oneOf('Market', ['global', 'na', 'eu', 'africa', 'multi']),
    objective: oneOf('Objective', ['longTerm', 'volume', 'margin', 'distribution']),
    businessModel: oneOf('Business model', ['b2b', 'fba', 'digital', 'all']),
    budget: oneOf('Budget', ['lt5k', '5to10k', '10to50k', '50to100k', 'gt100k']),
  });
  const email = b.email.trim().toLowerCase();
  const username = b.username.toLowerCase();
  const fields = {};
  if (await User.exists({ email })) fields.email = 'An account with this email already exists';
  if (await User.exists({ username })) fields.username = 'Username taken';
  let referrer = null;
  if (b.referralCode) {
    referrer = await User.findOne({ referralCode: String(b.referralCode).toUpperCase(), role: 'member' });
    if (!referrer) fields.referralCode = 'Referral code not found';
  }
  if (Object.keys(fields).length) throw new AppError(422, 'Please check the highlighted fields', 'VALIDATION', { fields });

  const user = await User.create({
    name: b.name.trim(), username, usernameDisplay: b.username, email, passwordHash: await bcrypt.hash(b.password, 12),
    country: b.country, onboarding: ob, sellerPushId: await nextSellerPushId(), referralCode: await uniqueReferralCode(username),
    preferences: { language: LANGS.includes(b.language) ? b.language : 'en', currency: b.currency },
    referredBy: referrer?._id, referredAt: referrer ? new Date() : undefined,
    signup: { ip: clientIp(req), deviceKey: req.get('x-device-id'), userAgent: req.get('user-agent')?.slice(0, 300) },
  });
  await ensureWallet(user._id);
  if (referrer) {
    await Referral.create({ referrer: referrer._id, referred: user._id, explanation: 'Waiting for verification and a qualifying investment' });
    await flagReferralFraud(referrer, user);
  }
  await sendVerificationEmail(user);
  res.status(201).json({ next: 'verify_email', email });
}

export async function verifyEmail(req, res) {
  const email = String(req.body.email || '').toLowerCase();
  const user = await User.findOne({ email });
  if (!user) throw badRequest('Incorrect code', 'INVALID_CODE');
  if (user.emailVerified) return res.json({ verified: true });
  const doc = await VerificationCode.findOne({ user: user._id, purpose: 'email_verify', usedAt: null }).sort({ createdAt: -1 });
  await verifyCode(doc, req.body.code);
  user.emailVerified = true;
  await user.save();
  // The device used to verify the email is trusted
  const deviceKey = req.get('x-device-id');
  if (deviceKey && user.role === 'member') {
    await Device.updateOne({ user: user._id, deviceKey }, { $set: { verified: true, name: deviceName(req.get('user-agent')), lastActiveAt: new Date(), ip: clientIp(req) } }, { upsert: true });
  }
  if (user.role === 'member') { await createSession(res, req, user, deviceKey); return res.json({ user: await mePayload(user) }); }
  return res.json({ verified: true });
}

export async function resendVerification(req, res) {
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase() });
  if (user && !user.emailVerified) await sendVerificationEmail(user);
  res.json({ ok: true });
}

async function startDeviceChallenge(user, deviceKey, req, remember = true) {
  const { doc, code } = await issueCode({ user: user._id, email: user.email, purpose: 'device', meta: { deviceKey, deviceName: deviceName(req.get('user-agent')), ip: clientIp(req), remember } });
  await sendEmail({ to: user.email, subject: 'Your SellerPush sign-in code', title: 'New device sign-in', body: `<p>A sign-in was started on <b>${deviceName(req.get('user-agent'))}</b>. Enter this code to verify the device. It expires in 15 minutes.</p>`, code, template: 'device_code', user: user._id });
  const [local, domain] = user.email.split('@');
  return { next: 'verify_device', challengeId: String(doc._id), email: `${local.slice(0, 2)}***@${domain}` };
}

export async function login(req, res) {
  const { identifier, password, captchaId, captchaAnswer } = req.body || {};
  const remember = req.body?.remember !== false; // "Remember me" on the sign-in form
  const ip = clientIp(req);
  const deviceKey = String(req.get('x-device-id') || '').slice(0, 100);
  if (!identifier || !password) throw badRequest('Enter your email or username and password');
  const id = String(identifier).trim().toLowerCase();
  const user = await User.findOne(id.includes('@') ? { email: id } : { username: id }).select('+passwordHash');

  if (user?.lockUntil && user.lockUntil > new Date()) throw new AppError(423, 'Too many attempts. Try again later.', 'LOCKED', { retryAfterMinutes: Math.ceil((user.lockUntil - Date.now()) / 60000) });
  const needCaptcha = (user && user.failedLogins >= 3) || ipFailureCount(ip) >= 5;
  if (needCaptcha && !captchaOk(captchaId, captchaAnswer)) throw new AppError(403, 'Please complete the security check', 'CAPTCHA_REQUIRED', { captcha: newCaptcha() });

  const ok = user && (await bcrypt.compare(String(password), user.passwordHash));
  if (!ok) {
    noteIpFailure(ip);
    if (user) {
      user.failedLogins += 1;
      if (user.failedLogins >= 10) {
        user.lockUntil = new Date(Date.now() + LOCK_MS); user.failedLogins = 0;
        await SecurityEvent.create({ user: user._id, username: user.username, type: 'failed_logins', summary: '10 consecutive failed sign-in attempts; locked 30 minutes', ip, response: 'alert' });
      }
      await user.save();
    }
    throw new AppError(401, 'Incorrect email/username or password', 'INVALID_CREDENTIALS');
  }
  if (['deleted', 'disabled'].includes(user.status)) throw new AppError(401, 'Incorrect email/username or password', 'INVALID_CREDENTIALS');
  if (user.status === 'deactivated') throw new AppError(403, 'This account is deactivated. Contact Support to reactivate it.', 'DEACTIVATED');
  if (!user.emailVerified) {
    try { await sendVerificationEmail(user); } catch { /* resend throttled */ }
    return res.json({ next: 'verify_email', email: user.email });
  }
  const { Restriction } = await import('../models/system.js');
  if (await Restriction.exists({ user: user._id, type: 'suspend_login', active: true, $or: [{ until: null }, { until: { $gt: new Date() } }] })) {
    throw new AppError(403, 'Sign-in is suspended for this account. Please contact Support.', 'LOGIN_SUSPENDED');
  }

  // Super Admin: no device verification, unlimited devices, no login notification
  if (user.role === 'super_admin') {
    await createSession(res, req, user, deviceKey, { remember });
    return res.json({ user: await mePayload(user) });
  }

  if (!deviceKey) throw badRequest('Missing device identifier');
  const device = await Device.findOne({ user: user._id, deviceKey });
  if (device?.verified) {
    device.lastActiveAt = new Date(); device.ip = ip; await device.save();
    await createSession(res, req, user, deviceKey, { remember });
    return res.json({ user: await mePayload(user) });
  }

  // Support-approved alternative verification (after manual identity checks) replaces the email code once.
  const pre = await VerificationCode.findOne({ user: user._id, purpose: 'device_preapproval', usedAt: null, expiresAt: { $gt: new Date() } });
  const count0 = await Device.countDocuments({ user: user._id, verified: true });
  if (pre && (user.role !== 'member' || count0 < MAX_DEVICES)) {
    pre.usedAt = new Date(); await pre.save();
    await Device.updateOne({ user: user._id, deviceKey }, { $set: { verified: true, verifiedVia: 'support_approval', name: deviceName(req.get('user-agent')), lastActiveAt: new Date(), ip } }, { upsert: true });
    await createSession(res, req, user, deviceKey, { remember });
    return res.json({ user: await mePayload(user) });
  }

  // New device always requires email verification. Members are limited to 5 devices.
  const count = await Device.countDocuments({ user: user._id, verified: true });
  if (user.role === 'member' && count >= MAX_DEVICES) {
    const ch = await VerificationCode.create({ user: user._id, purpose: 'device_limit', expiresAt: new Date(Date.now() + 15 * 60000), meta: { deviceKey, remember } });
    const devices = await Device.find({ user: user._id, verified: true }).sort({ lastActiveAt: -1 }).lean();
    return res.json({ next: 'device_limit', challengeId: String(ch._id), devices: devices.map((d) => ({ id: String(d._id), name: d.name, lastActiveAt: d.lastActiveAt })) });
  }
    return res.json(await startDeviceChallenge(user, deviceKey, req, remember));
}

export async function verifyDevice(req, res) {
  const doc = await VerificationCode.findOne({ _id: req.body.challengeId, purpose: 'device' });
  if (!doc) throw badRequest('This sign-in attempt has expired. Please sign in again.', 'INVALID_CODE');
  if (doc.meta?.deviceKey !== req.get('x-device-id')) throw badRequest('Please complete verification on the device you are signing in from');
  await verifyCode(doc, req.body.code);
  const user = await User.findById(doc.user);
  const deviceKey = doc.meta.deviceKey;
  const isNewToAccount = !(await Device.exists({ user: user._id, deviceKey }));
  await Device.updateOne({ user: user._id, deviceKey }, { $set: { verified: true, verifiedVia: 'email', name: doc.meta.deviceName, lastActiveAt: new Date(), ip: clientIp(req) } }, { upsert: true });
    await createSession(res, req, user, deviceKey, { remember: doc.meta?.remember !== false });
  if (isNewToAccount && user.role === 'member') {
    await notify(user, { category: 'security', title: 'New device signed in', body: `${doc.meta.deviceName} was verified and signed in to your SellerPush account.`, emailBody: `<p><b>${doc.meta.deviceName}</b> was verified and signed in to your account from IP ${doc.meta.ip}. If this wasn't you, change your password and contact Support immediately.</p>` });
  }
  res.json({ user: await mePayload(user) });
}

export async function resendDeviceCode(req, res) {
  const doc = await VerificationCode.findOne({ _id: req.body.challengeId, purpose: 'device', usedAt: null });
  if (!doc) throw badRequest('This sign-in attempt has expired. Please sign in again.');
  const user = await User.findById(doc.user);
  const { code } = await issueCode({ user: user._id, email: user.email, purpose: 'device', existing: doc });
  await sendEmail({ to: user.email, subject: 'Your SellerPush sign-in code', title: 'New device sign-in', body: '<p>Here is your new sign-in code. It expires in 15 minutes.</p>', code, template: 'device_code', user: user._id });
  res.json({ ok: true });
}

export async function removeDeviceAtLimit(req, res) {
  const ch = await VerificationCode.findOne({ _id: req.body.challengeId, purpose: 'device_limit', usedAt: null, expiresAt: { $gt: new Date() } });
  if (!ch) throw badRequest('This sign-in attempt has expired. Please sign in again.');
  const device = await Device.findOne({ _id: req.body.deviceId, user: ch.user });
  if (!device) throw notFound('Device not found');
  await Session.deleteMany({ user: ch.user, deviceKey: device.deviceKey });
  await device.deleteOne();
  ch.usedAt = new Date(); await ch.save();
  const user = await User.findById(ch.user);
  res.json(await startDeviceChallenge(user, ch.meta.deviceKey, req, ch.meta?.remember !== false));  
}

export async function logout(req, res) {
  if (req.session) await Session.deleteOne({ _id: req.session._id });
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE, opts);
  res.json({ ok: true });
}

export async function me(req, res) {
  if (!req.user) throw unauthorized();
  res.json({ user: await mePayload(req.user) });
}

export async function forgotPassword(req, res) {
  const email = String(req.body.email || '').toLowerCase();
  const user = await User.findOne({ email, status: { $nin: ['deleted'] } });
  if (user) {
    const recent = await PasswordReset.countDocuments({ user: user._id, createdAt: { $gt: new Date(Date.now() - 3600000) } });
    if (recent < 5 && user.role !== 'super_admin') {
      const token = randomToken(32);
      await PasswordReset.create({ user: user._id, tokenHash: hmac(`reset:${token}`), expiresAt: new Date(Date.now() + 60 * 60000), ip: clientIp(req) });
      await sendEmail({ to: user.email, subject: 'Reset your SellerPush password', title: 'Reset your password', body: '<p>Use the button below to choose a new password. The link works once and expires in 60 minutes. All your devices will be signed out.</p>', cta: { label: 'Reset password', url: `${config.siteUrl}/reset-password/${token}` }, template: 'password_reset', user: user._id });
    }
  }
  res.json({ ok: true }); // never reveal whether the account exists
}

export async function resetPassword(req, res) {
  const { token, password } = req.body || {};
  const problem = passwordProblems(password);
  if (problem) throw new AppError(422, problem, 'VALIDATION', { fields: { password: problem } });
  const rec = await PasswordReset.findOne({ tokenHash: hmac(`reset:${token}`) });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) throw badRequest('This reset link is invalid or has expired', 'INVALID_TOKEN');
  const user = await User.findById(rec.user).select('+passwordHash +previousPasswordHash');
  if (await bcrypt.compare(password, user.passwordHash)) throw badRequest('Choose a password you have not used just before', 'PASSWORD_REUSED');
  user.previousPasswordHash = user.passwordHash;
  user.passwordHash = await bcrypt.hash(password, 12);
  user.passwordChangedAt = new Date(); user.failedLogins = 0; user.lockUntil = undefined;
  if (user.role === 'admin' && !user.emailVerified) user.emailVerified = true; // invitation link proves the email
  await user.save();
  rec.usedAt = new Date(); await rec.save();
  await PasswordReset.updateMany({ user: user._id, usedAt: null }, { $set: { usedAt: new Date() } });
  await destroyAllSessions(user._id);
  await notify(user, { category: 'security', title: 'Your password was reset', body: 'Your SellerPush password was changed and all devices were signed out.' });
  res.json({ ok: true });
}

// ---- Two-factor authentication ----
export async function twoFactorSetup(req, res) {
  await checkPassword(req.user, req.body.password);
  const secret = authenticator.generateSecret(20);
  await User.updateOne({ _id: req.user._id }, { $set: { 'twoFactor.pendingSecretEnc': encrypt(secret) } });
  res.json({ secret, otpauthUrl: authenticator.keyuri(req.user.email, 'SellerPush', secret) });
}

function newRecoveryCodes() {
  const codes = Array.from({ length: 15 }, () => recoveryCode());
  return { codes, hashes: codes.map((c) => hmac(`rc:${c}`)) };
}

export async function twoFactorEnable(req, res) {
  const { decrypt } = await import('../utils/crypto.js');
  const u = await User.findById(req.user._id).select('+twoFactor.pendingSecretEnc');
  if (!u.twoFactor?.pendingSecretEnc) throw badRequest('Start the setup again');
  const secret = decrypt(u.twoFactor.pendingSecretEnc);
  if (!authenticator.check(String(req.body.code || ''), secret)) throw new AppError(401, 'Incorrect code', 'INVALID_CODE');
  const { codes, hashes } = newRecoveryCodes();
  await User.updateOne({ _id: u._id }, { $set: { 'twoFactor.enabled': true, 'twoFactor.secretEnc': encrypt(secret), 'twoFactor.recoveryCodes': hashes, 'twoFactor.enabledAt': new Date() }, $unset: { 'twoFactor.pendingSecretEnc': 1 } });
  await notify(u, { category: 'security', title: 'Two-factor authentication enabled', body: 'Two-factor authentication is now protecting your SellerPush account.' });
  res.json({ user: await mePayload(u), recoveryCodes: codes });
}

export async function regenerateRecoveryCodes(req, res) {
  await checkPassword(req.user, req.body.password);
  if (req.body.recoveryCode) throw badRequest('Use your authenticator code to regenerate recovery codes');
  await checkSecondFactor(req.user._id, req.body);
  const { codes, hashes } = newRecoveryCodes();
  await User.updateOne({ _id: req.user._id }, { $set: { 'twoFactor.recoveryCodes': hashes } });
  res.json({ recoveryCodes: codes });
}

export async function twoFactorDisable(req, res) {
  await checkPassword(req.user, req.body.password);
  if (req.body.recoveryCode) throw badRequest('Use your current authenticator code to disable 2FA');
  await checkSecondFactor(req.user._id, req.body);
  await User.updateOne({ _id: req.user._id }, { $set: { 'twoFactor.enabled': false }, $unset: { 'twoFactor.secretEnc': 1, 'twoFactor.recoveryCodes': 1 } });
  await notify(req.user, { category: 'security', title: 'Two-factor authentication disabled', body: 'Two-factor authentication was turned off on your SellerPush account. If this wasn’t you, contact Support immediately.' });
  res.json({ user: await mePayload(req.user) });
}
