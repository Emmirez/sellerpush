import mongoose from 'mongoose';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

const referralSchema = new Schema({
  referrer: { type: oid, ref: 'User', index: true },
  referred: { type: oid, ref: 'User', unique: true },
  status: { type: String, enum: ['pending', 'qualified', 'rejected'], default: 'pending', index: true },
  qualifiedAt: Date,
  explanation: String,
}, { timestamps: true });
export const Referral = mongoose.model('Referral', referralSchema);

const bonusSchema = new Schema({
  reference: { type: String, unique: true },
  referrer: { type: oid, ref: 'User', index: true },
  referred: { type: oid, ref: 'User' },
  rewardType: String, // fixed | percent | milestone
  amount: Number, // cents
  remaining: { type: Number, default: 0 }, // untransferred part credited to the referral wallet
  status: { type: String, enum: ['pending', 'eligible', 'transferred', 'expired', 'reversed', 'rejected'], default: 'eligible', index: true },
  expiresAt: Date,
  remindedAt: Date,
  flagged: Boolean,
  transaction: { type: oid, ref: 'Transaction' },
  explanation: String,
  extensions: [{ newExpiry: Date, reason: String, by: oid, at: Date }],
}, { timestamps: true });
export const ReferralBonus = mongoose.model('ReferralBonus', bonusSchema);

const flagSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  signals: [String],
  status: { type: String, default: 'open' },
  findings: String, findingsBy: oid, recommendation: String,
  decision: String, decisionNote: String, decidedBy: oid, decidedAt: Date,
}, { timestamps: true });
export const ReferralFlag = mongoose.model('ReferralFlag', flagSchema);

const termsSchema = new Schema({ version: { type: Number, unique: true }, text: String, material: Boolean, publishedBy: oid, publishedAt: Date }, { timestamps: true });
export const ReferralTerms = mongoose.model('ReferralTerms', termsSchema);

const planSchema = new Schema({ name: String, period: { type: String, enum: ['monthly', 'quarterly', 'yearly'] }, durationDays: Number, priceUsd: Number, active: { type: Boolean, default: true } }, { timestamps: true });
export const SubscriptionPlan = mongoose.model('SubscriptionPlan', planSchema);

const subSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  plan: { type: oid, ref: 'SubscriptionPlan' },
  planName: String, period: String, durationDays: Number,
  priceUsd: Number, // agreed price, cents — locked until expiry
  startsAt: Date, endsAt: { type: Date, index: true },
  autoRenew: { type: Boolean, default: false },
  status: { type: String, default: 'active', index: true },
  renewalNotifiedAt: Date,
  activatedBy: { type: oid, ref: 'User' },
  agreementNote: String,
}, { timestamps: true });
export const Subscription = mongoose.model('Subscription', subSchema);

/** Manual seller-tool data. Kept separate from investment accounting. */
const sellerRecordSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  dataset: { type: String, enum: ['sales', 'inventory', 'orders', 'health'], index: true },
  data: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true });
export const SellerRecord = mongoose.model('SellerRecord', sellerRecordSchema);
