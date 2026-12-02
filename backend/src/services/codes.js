import { VerificationCode } from '../models/auth.js';
import { hmac, numericCode, safeEqual } from '../utils/crypto.js';
import { AppError, badRequest } from '../utils/errors.js';

const EXPIRY_MS = 15 * 60 * 1000;
const RESEND_MS = 30 * 1000;
const MAX_ATTEMPTS = 10;
const LOCK_MS = 30 * 60 * 1000;

/**
 * Issues a 6-digit code (15 min expiry, resend after 30 s). Returns { doc, code } — the caller emails the code.
 * Reuses the same record for resends so attempt counters and locks persist.
 */
export async function issueCode({ user, email, purpose, meta, existing }) {
  let doc = existing || await VerificationCode.findOne({ user, email, purpose, usedAt: null }).sort({ createdAt: -1 });
  if (doc?.lockedUntil && doc.lockedUntil > new Date()) throw new AppError(423, 'Too many incorrect attempts. Try again later.', 'LOCKED', { retryAfterMinutes: Math.ceil((doc.lockedUntil - Date.now()) / 60000) });
  if (doc?.lastSentAt && Date.now() - doc.lastSentAt.getTime() < RESEND_MS) throw new AppError(429, 'Please wait 30 seconds before requesting another code', 'RESEND_TOO_SOON');
  const code = numericCode(6);
  if (!doc) doc = new VerificationCode({ user, email, purpose, meta });
  if (meta) doc.meta = { ...(doc.meta || {}), ...meta };
  doc.set({ codeHash: hmac(`${purpose}:${code}`), expiresAt: new Date(Date.now() + EXPIRY_MS), lastSentAt: new Date() });
  await doc.save();
  return { doc, code };
}

/** Verifies a code. 10 wrong attempts → 30 minute cooldown. Marks it used on success. */
export async function verifyCode(doc, code) {
  if (!doc || doc.usedAt) throw badRequest('This code is no longer valid. Request a new one.', 'INVALID_CODE');
  if (doc.lockedUntil && doc.lockedUntil > new Date()) throw new AppError(423, 'Too many incorrect attempts. Try again later.', 'LOCKED', { retryAfterMinutes: Math.ceil((doc.lockedUntil - Date.now()) / 60000) });
  if (!doc.expiresAt || doc.expiresAt < new Date()) throw badRequest('This code has expired. Request a new one.', 'CODE_EXPIRED');
  if (!/^\d{6}$/.test(String(code || '')) || !safeEqual(doc.codeHash, hmac(`${doc.purpose}:${code}`))) {
    doc.attempts += 1;
    if (doc.attempts >= MAX_ATTEMPTS) { doc.lockedUntil = new Date(Date.now() + LOCK_MS); doc.attempts = 0; }
    await doc.save();
    if (doc.lockedUntil && doc.lockedUntil > new Date()) throw new AppError(423, 'Too many incorrect attempts. Try again in 30 minutes.', 'LOCKED', { retryAfterMinutes: 30 });
    throw badRequest('Incorrect code', 'INVALID_CODE');
  }
  doc.usedAt = new Date();
  await doc.save();
  return doc;
}
