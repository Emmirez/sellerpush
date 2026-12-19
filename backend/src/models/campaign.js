import mongoose from 'mongoose';
import { fileRef } from './finance.js';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

const categorySchema = new Schema({
  name: { type: String, required: true },
  slug: { type: String, unique: true },
  icon: String, image: String, description: String,
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
}, { timestamps: true });
export const Category = mongoose.model('Category', categorySchema);

const agreementSchema = new Schema({ version: Number, template: String, riskDisclosure: String, terms: Schema.Types.Mixed, createdAt: { type: Date, default: Date.now }, approvedBy: oid }, { _id: false });

const campaignSchema = new Schema({
  name: { type: String, required: true },
  category: { type: oid, ref: 'Category' },
  description: String, targetMarket: String, marketDemand: String, salesHistory: String, image: String,
  sellingPrice: Number, retailPrice: Number, units: Number, // product facts shown to members (prices in cents)
  minInvestment: Number, maxInvestment: Number, fundingTarget: Number, maxFunding: Number, perMemberLimit: Number, // cents
  startDate: Date, closingDate: Date, durationDays: Number,
  returnPct: Number, returnType: { type: String, enum: ['flat', 'daily'], default: 'flat' }, compounding: { type: Boolean, default: false },
  eligibleCurrencies: { type: [String], default: ['USD'] },
  refundIfTargetMissed: { type: Boolean, default: true },
  extensionAllowed: { type: Boolean, default: false }, maxExtensionDays: Number, extendedDays: { type: Number, default: 0 },
  riskDisclosure: String, agreementTemplate: String,
  agreementVersion: { type: Number, default: 1 },
  agreements: [agreementSchema],
  status: { type: String, enum: ['draft', 'pending_approval', 'approved', 'rejected', 'published', 'fully_subscribed', 'paused', 'completed', 'cancelled'], default: 'draft', index: true },
  raised: { type: Number, default: 0 }, // cents of active principal
  investorCount: { type: Number, default: 0 },
  closedAt: Date, maturedAt: Date,
  deletedAt: { type: Date, default: null }, // removed by admin; kept only because members have records linked to it
  pendingChange: { diff: Schema.Types.Mixed, reason: String, by: oid, at: Date },
  flagged: { type: Boolean, default: false }, flagReason: String,
  payoutsPaused: { type: Boolean, default: false },
  settlementResolution: { resolution: String, explanation: String, by: oid, at: Date },
  fundedPercentOverride: { type: Number, default: null }, // Admin-controlled displayed funding percentage
  acceptInvestments: { type: Boolean, default: true },
  createdBy: { type: oid, ref: 'User' },
}, { timestamps: true });
export const Campaign = mongoose.model('Campaign', campaignSchema);

const investmentSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  campaign: { type: oid, ref: 'Campaign', index: true },
  reference: { type: String, unique: true },
  principal: Number, fee: Number, expectedProfit: Number, expectedPayout: Number, // cents
  currency: { type: String, default: 'USD' },
  returnPct: Number, returnType: String, compounding: Boolean, durationDays: Number,
  startDate: Date, maturityDate: Date,
  status: { type: String, enum: ['active', 'cancellation_requested', 'matured', 'partially_settled', 'settled', 'cancelled'], default: 'active', index: true },
  agreement: { version: Number, text: String, riskDisclosure: String, acceptedAt: Date, ip: String, userAgent: String }, // immutable snapshot
  transaction: { type: oid, ref: 'Transaction' },
  principalPaid: { type: Number, default: 0 }, profitPaid: { type: Number, default: 0 },
  cancelledAt: Date,
  hiddenAt: Date, purgedFromViewAt: Date,
}, { timestamps: true });
investmentSchema.pre('save', function lockAgreement(next) {
  if (!this.isNew && this.isModified('agreement')) return next(new Error('Accepted agreements are immutable'));
  return next();
});
export const Investment = mongoose.model('Investment', investmentSchema);

const cancelReqSchema = new Schema({
  investment: { type: oid, ref: 'Investment' }, user: { type: oid, ref: 'User' }, reason: String,
  status: { type: String, default: 'pending' }, decidedBy: oid, decidedAt: Date, decisionNote: String, refundAmount: Number,
}, { timestamps: true });
export const CancellationRequest = mongoose.model('CancellationRequest', cancelReqSchema);

const entrySchema = new Schema({
  campaign: { type: oid, ref: 'Campaign', index: true },
  type: { type: String, enum: ['expense', 'revenue'], index: true },
  amount: Number, category: String, channel: String, units: Number, date: Date, reason: String, description: String,
  evidence: [fileRef],
  status: { type: String, default: 'submitted' }, // expense: submitted→verified→approved|rejected; revenue: recorded→approved|rejected
  createdBy: { type: oid, ref: 'User' }, verifiedBy: { type: oid, ref: 'User' }, approvedBy: { type: oid, ref: 'User' },
  rejectionReason: String, journalId: String,
}, { timestamps: true });
export const CampaignEntry = mongoose.model('CampaignEntry', entrySchema);


const profitAdjSchema = new Schema({ campaign: { type: oid, ref: 'Campaign', index: true }, originalAmount: Number, adjustedAmount: Number, reason: String, evidence: [fileRef], by: { type: oid, ref: 'User' } }, { timestamps: true });
export const ProfitAdjustment = mongoose.model('ProfitAdjustment', profitAdjSchema);

const settlementSchema = new Schema({
  campaign: { type: oid, ref: 'Campaign', index: true },
  investment: { type: oid, ref: 'Investment', unique: true },
  user: { type: oid, ref: 'User' },
  principal: Number, agreedReturn: Number, alreadyPaid: Number, outstandingPrincipal: Number, outstandingReturn: Number, totalDue: Number,
  status: { type: String, default: 'calculated' }, // calculated | partially_settled | settled | suspended
  payments: [{ principal: Number, profit: Number, at: Date, by: oid, transaction: oid }],
}, { timestamps: true });
export const Settlement = mongoose.model('Settlement', settlementSchema);

const watchSchema = new Schema({
  user: { type: oid, ref: 'User', index: true }, campaign: { type: oid, ref: 'Campaign', index: true },
  alerts: { type: Schema.Types.Mixed, default: {} }, lastNotified: Schema.Types.Mixed,
}, { timestamps: true });
watchSchema.index({ user: 1, campaign: 1 }, { unique: true });
export const Watch = mongoose.model('Watch', watchSchema);

const historySchema = new Schema({ campaign: { type: oid, index: true }, action: String, note: String, by: String, byId: oid, at: { type: Date, default: Date.now } });
export const CampaignHistory = mongoose.model('CampaignHistory', historySchema);
