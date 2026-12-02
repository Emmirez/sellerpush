import bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import User from '../models/User.js';
import { Restriction } from '../models/system.js';
import { Wallet } from '../models/finance.js';
import { COOKIE, resolveSession } from '../services/session.js';
import { AppError, forbidden, unauthorized, badRequest } from '../utils/errors.js';
import { decrypt, hmac } from '../utils/crypto.js';

authenticator.options = { window: 1 };

/** Loads the session user if present (does not fail). */
export async function loadUser(req, res, next) {
  try {
    const ctx = await resolveSession(req.cookies?.[COOKIE], { res });
    if (ctx) { req.user = ctx.user; req.session = ctx.session; }
    next();
  } catch (e) { next(e); }
}

export function requireAuth(req, res, next) {
  if (!req.user) return next(unauthorized());
  return next();
}

export function requireMember(req, res, next) {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'member') return next(forbidden('Member accounts only'));
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return next(unauthorized());
  if (!['admin', 'super_admin'].includes(req.user.role)) return next(forbidden());
  if (req.user.role === 'admin' && !req.user.emailVerified) return next(forbidden('Verify your email before using the admin dashboard'));
  return next();
}

export const isSuper = (user) => user?.role === 'super_admin';
export const can = (user, perm) => isSuper(user) || (user?.role === 'admin' && (user.permissions || []).includes(perm));

/** Server-side permission check. 'super' = Super Admin only. Accepts several perms (any). */
export const requirePerm = (...perms) => (req, res, next) => {
  if (!req.user) return next(unauthorized());
  if (perms.includes('super') ? isSuper(req.user) : perms.some((p) => can(req.user, p))) return next();
  return next(forbidden());
};
export const requireSuper = requirePerm('super');

/** Member restrictions (spec §27). Suspended members may sign in and view records but not do restricted activities. */
export const requireNotRestricted = (...types) => async (req, res, next) => {
  try {
    const u = req.user;
    if (u.status === 'suspended') throw forbidden('Your account is suspended. Please contact Support.', 'SUSPENDED');
    if (u.status !== 'active') throw forbidden('Your account is not active', 'INACTIVE');
    const r = await Restriction.findOne({ user: u._id, active: true, type: { $in: types }, $or: [{ until: null }, { until: { $gt: new Date() } }] }).lean();
    if (r) throw forbidden('This action is currently restricted on your account. Please contact Support.', 'RESTRICTED');
    const opsMap = { block_withdrawals: 'withdrawals', block_transfers: 'transfers', block_investments: 'investments' };
    const frozenOps = types.map((t) => opsMap[t]).filter(Boolean);
    if (frozenOps.length) {
      const w = await Wallet.findOne({ user: u._id }).select('frozenOps').lean();
      if (w?.frozenOps?.some((o) => frozenOps.includes(o))) throw forbidden('This operation is temporarily paused while we verify your balance. Please contact Support.', 'FROZEN');
    }
    next();
  } catch (e) { next(e); }
};

async function checkPassword(user, password) {
  const u = await User.findById(user._id).select('+passwordHash');
  if (!password || !(await bcrypt.compare(String(password), u.passwordHash))) throw new AppError(401, 'Incorrect password', 'INVALID_CREDENTIALS', { fields: { password: 'Incorrect password' } });
}

/** Verifies TOTP or consumes a one-time recovery code. */
export async function checkSecondFactor(userId, { totp, recoveryCode }) {
  const u = await User.findById(userId).select('+twoFactor.secretEnc +twoFactor.recoveryCodes');
  if (!u.twoFactor?.enabled) throw new AppError(403, 'Set up two-factor authentication to continue', 'TWO_FACTOR_REQUIRED');
  if (recoveryCode) {
    const h = hmac(`rc:${String(recoveryCode).trim().toUpperCase()}`);
    const idx = (u.twoFactor.recoveryCodes || []).indexOf(h);
    if (idx === -1) throw new AppError(401, 'Invalid recovery code', 'INVALID_CODE', { fields: { recoveryCode: 'Invalid recovery code' } });
    u.twoFactor.recoveryCodes.splice(idx, 1);
    await u.save();
    return;
  }
  if (!totp || !authenticator.check(String(totp), decrypt(u.twoFactor.secretEnc))) throw new AppError(401, 'Incorrect authenticator code', 'INVALID_CODE', { fields: { totp: 'Incorrect code' } });
}

/** Password + mandatory 2FA for sensitive member actions (spec §7). */
export async function requireSecurity(req, res, next) {
  try {
    if (!req.body?.password) throw badRequest('Password is required', 'PASSWORD_REQUIRED', { fields: { password: 'Required' } });
    await checkPassword(req.user, req.body.password);
    await checkSecondFactor(req.user._id, req.body);
    next();
  } catch (e) { next(e); }
}

/** Admin financial actions: password confirmation (spec §28). */
export async function requirePassword(req, res, next) {
  try { await checkPassword(req.user, req.body?.password); next(); } catch (e) { next(e); }
}

export { checkPassword };
