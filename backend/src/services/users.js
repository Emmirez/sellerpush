import { Counter, Restriction, Warning } from '../models/system.js';
import User from '../models/User.js';
import crypto from 'node:crypto';

export async function nextSellerPushId() {
  const c = await Counter.findOneAndUpdate({ _id: 'sellerPushId' }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return `SP-${100000 + c.seq}`;
}

export async function uniqueReferralCode(username) {
  for (let i = 0; i < 6; i += 1) {
    const code = `${username.slice(0, 6).toUpperCase()}${crypto.randomInt(100, 9999)}`;
    if (!(await User.exists({ referralCode: code }))) return code;
  }
  return crypto.randomBytes(5).toString('hex').toUpperCase();
}

/** Client payload for the signed-in user, including active warnings and restriction types. */
export async function mePayload(user) {
  const full = await User.findById(user._id).select('+twoFactor.recoveryCodes');
  const [warnings, restrictions] = await Promise.all([
    Warning.countDocuments({ user: user._id, status: 'active' }),
    Restriction.find({ user: user._id, active: true, $or: [{ until: null }, { until: { $gt: new Date() } }] }).select('type').lean(),
  ]);
  return full.toClient({ activeWarnings: warnings, restrictions: restrictions.map((r) => r.type), recoveryCodesRemaining: full.twoFactor?.recoveryCodes?.length ?? 0 });
}
