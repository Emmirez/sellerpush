import jwt from 'jsonwebtoken';
import { Session, Device } from '../models/auth.js';
import User from '../models/User.js';
import { config } from '../config/env.js';
import { clientIp } from '../utils/helpers.js';

export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 86400000;
const SHORT_MS = 12 * 3600000; // "Remember me" unticked: signed out after 12 hours idle or when the browser closes
export const COOKIE = 'sp_session';

/** remember=false leaves out maxAge, so the browser drops the cookie when it closes. */
export function cookieOptions(remember = true) {
  return {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'lax', // selllerpushapp.co and api.selllerpushapp.co are same-site
    domain: config.cookieDomain,
    maxAge: remember ? SESSION_MS : undefined,
    path: '/',
  };
}

export async function createSession(res, req, user, deviceKey, { remember = true } = {}) {
  const session = await Session.create({ user: user._id, deviceKey, remember, ip: clientIp(req), userAgent: req.get('user-agent')?.slice(0, 300), expiresAt: new Date(Date.now() + (remember ? SESSION_MS : SHORT_MS)) });
  const token = jwt.sign({ sid: String(session._id) }, config.jwtSecret, { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(COOKIE, token, cookieOptions(remember));
  user.lastLoginAt = new Date();
  user.failedLogins = 0;
  user.lockUntil = undefined;
  await user.save();
  return session;
}

/**
 * Validates the session cookie. Sessions expire after 30 days of inactivity; each genuine request
 * slides the expiry (written at most once a minute to limit DB load).
 */
export async function resolveSession(token, { touch = true, res } = {}) {
  if (!token) return null;
  let payload;
  try { payload = jwt.verify(token, config.jwtSecret, { ignoreExpiration: true }); } catch { return null; }
  const session = await Session.findById(payload.sid);
  if (!session || session.expiresAt < new Date()) return null;
  const user = await User.findById(session.user);
  if (!user || ['deleted', 'deactivated', 'disabled'].includes(user.status)) return null;
  if (touch && Date.now() - session.lastActiveAt.getTime() > 60000) {
    session.lastActiveAt = new Date();
    const remember = session.remember !== false;
    session.expiresAt = new Date(Date.now() + (remember ? SESSION_MS : SHORT_MS));
    await session.save();
    if (session.deviceKey) await Device.updateOne({ user: user._id, deviceKey: session.deviceKey }, { $set: { lastActiveAt: new Date() } });
    if (res) {
      const fresh = jwt.sign({ sid: String(session._id) }, config.jwtSecret, { expiresIn: `${SESSION_DAYS}d` });
      res.cookie(COOKIE, fresh, cookieOptions(remember));
    }
  }
  return { session, user };
}

/** Invalidates every session for a user (password change, email change, reset). */
export const destroyAllSessions = (userId) => Session.deleteMany({ user: userId });
