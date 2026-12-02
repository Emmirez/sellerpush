import mongoose from 'mongoose';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

/** A browser/device the member has verified with an emailed code. */
const deviceSchema = new Schema({
  user: { type: oid, ref: 'User', index: true, required: true },
  deviceKey: { type: String, required: true },
  name: String,
  verified: { type: Boolean, default: false },
  verifiedVia: { type: String, enum: ['email', 'support_approval', 'super_admin'], default: 'email' },
  lastActiveAt: Date,
  ip: String,
}, { timestamps: true });
deviceSchema.index({ user: 1, deviceKey: 1 }, { unique: true });
export const Device = mongoose.model('Device', deviceSchema);

/** Server-side session (cookie carries a signed session id). Expires after 30 days of inactivity. */
const sessionSchema = new Schema({
  user: { type: oid, ref: 'User', index: true, required: true },
  deviceKey: String,
  lastActiveAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  remember: { type: Boolean, default: true }, // false: browser-session cookie and a 12-hour idle timeout
  ip: String,
  userAgent: String,
}, { timestamps: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = mongoose.model('Session', sessionSchema);

/** One-time codes (email verify, device, email change, phone). Codes are stored as HMAC hashes. */
const codeSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  email: { type: String, lowercase: true },
  purpose: { type: String, required: true, index: true },
  codeHash: String,
  expiresAt: Date,
  attempts: { type: Number, default: 0 },
  lockedUntil: Date,
  lastSentAt: Date,
  usedAt: Date,
  meta: Schema.Types.Mixed,
}, { timestamps: true });
codeSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 86400 });
export const VerificationCode = mongoose.model('VerificationCode', codeSchema);

const resetSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  tokenHash: { type: String, unique: true },
  expiresAt: Date,
  usedAt: Date,
  ip: String,
}, { timestamps: true });
resetSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 86400 });
export const PasswordReset = mongoose.model('PasswordReset', resetSchema);

const blockSchema = new Schema({
  blocker: { type: oid, ref: 'User', index: true },
  blocked: { type: oid, ref: 'User', index: true },
}, { timestamps: true });
blockSchema.index({ blocker: 1, blocked: 1 }, { unique: true });
export const Block = mongoose.model('Block', blockSchema);

const pushSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  endpoint: { type: String, unique: true },
  keys: { p256dh: String, auth: String },
}, { timestamps: true });
export const PushSubscription = mongoose.model('PushSubscription', pushSchema);
