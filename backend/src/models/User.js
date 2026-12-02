import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true }, // stored lowercase → case-insensitive
  usernameDisplay: { type: String, trim: true },
  usernameChangedAt: Date,
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  emailVerified: { type: Boolean, default: false },
  phone: { type: String, trim: true },
  passwordHash: { type: String, required: true, select: false },
  previousPasswordHash: { type: String, select: false },
  passwordChangedAt: Date,
  role: { type: String, enum: ['member', 'admin', 'super_admin'], default: 'member', index: true },
  adminRoleName: String,
  permissions: [String],
  status: { type: String, enum: ['active', 'suspended', 'deactivated', 'pending_deletion', 'deleted', 'disabled'], default: 'active', index: true },
  suspension: { type: { type: String, enum: ['temporary', 'permanent'] }, until: Date, reason: String, by: { type: Schema.Types.ObjectId, ref: 'User' }, at: Date },
  sellerPushId: { type: String, unique: true, sparse: true },
  country: String,
  avatar: { url: String, publicId: String },
  avatarReports: { type: Number, default: 0 },
  onboarding: { market: String, objective: String, businessModel: String, budget: String },
  preferences: {
    language: { type: String, default: 'en' },
    currency: { type: String, default: 'USD' },
    notifications: { type: Schema.Types.Mixed, default: {} },
    dashboardLayout: { type: Schema.Types.Mixed, default: {} },
    historyView: { type: String, default: 'table' },
    sidebarCollapsed: { type: Boolean, default: false },
    worldClockCities: [String],
  },
  twoFactor: {
    enabled: { type: Boolean, default: false },
    secretEnc: { type: String, select: false },
    pendingSecretEnc: { type: String, select: false },
    recoveryCodes: { type: [String], select: false }, // HMAC hashes, one-time
    enabledAt: Date,
  },
  kycStatus: { type: String, enum: ['not_started', 'pending_review', 'under_review', 'resubmission_required', 'verified', 'rejected'], default: 'not_started', index: true },
  publicProfile: { type: Boolean, default: false },
  badges: [String],
  referralCode: { type: String, unique: true, sparse: true, uppercase: true },
  referredBy: { type: Schema.Types.ObjectId, ref: 'User' },
  referredAt: Date,
  referralTerms: { version: Number, acceptedAt: Date },
  referralExceptions: { minQualifyingInvestment: Number, rewardCap: Number, waiveDepositRequirement: Boolean },
  limits: { maxActiveInvestment: Number }, // dollars; null = global setting
  failedLogins: { type: Number, default: 0 },
  lockUntil: Date,
  lastLoginAt: Date,
  deletionRequest: { status: String, reason: String, requestedAt: Date, decidedAt: Date, decidedBy: { type: Schema.Types.ObjectId, ref: 'User' } },
  signup: { ip: String, deviceKey: String, userAgent: String },
}, { timestamps: true });

userSchema.index({ name: 'text', email: 'text', username: 'text' });

userSchema.methods.toClient = function toClient(extra = {}) {
  const u = this;
  return {
    _id: u._id, name: u.name, username: u.usernameDisplay || u.username, email: u.email, phone: u.phone, role: u.role,
    adminRoleName: u.adminRoleName, permissions: u.role === 'super_admin' ? ['*'] : u.permissions || [], sellerPushId: u.sellerPushId,
    avatarUrl: u.avatar?.url || null, country: u.country, status: u.status, kycStatus: u.kycStatus, emailVerified: u.emailVerified,
    twoFactorEnabled: !!u.twoFactor?.enabled, publicProfile: u.publicProfile, badges: u.badges || [], usernameChangedAt: u.usernameChangedAt,
    preferences: u.preferences, suspension: u.status === 'suspended' ? { type: u.suspension?.type, endsAt: u.suspension?.until } : undefined,
    onboarding: u.onboarding, createdAt: u.createdAt, ...extra,
  };
};

export default mongoose.model('User', userSchema);
