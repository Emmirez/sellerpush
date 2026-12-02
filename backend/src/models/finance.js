import mongoose from 'mongoose';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

/** Current balances (cents). Always derivable from the ledger; reconciled automatically. Never negative. */
const walletSchema = new Schema({
  user: { type: oid, ref: 'User', unique: true, required: true },
  available: { type: Number, default: 0, min: 0 },
  reserved: { type: Number, default: 0, min: 0 },
  invested: { type: Number, default: 0, min: 0 },
  referral: { type: Number, default: 0, min: 0 },
  frozen: { type: Number, default: 0, min: 0 }, // dispute holds (part of available that can't be spent)
  frozenOps: [String], // reconciliation freeze: affected operations
}, { timestamps: true });
export const Wallet = mongoose.model('Wallet', walletSchema);

/** Permanent double-entry ledger. Entries are never updated or deleted. */
const ledgerSchema = new Schema({
  journalId: { type: String, required: true, index: true },
  transaction: { type: oid, ref: 'Transaction', index: true },
  transactionReference: String,
  account: { type: String, required: true, index: true },
  owner: { type: oid, index: true }, // member or campaign
  ownerType: { type: String, enum: ['user', 'campaign', null] },
  debit: { type: Number, default: 0, min: 0 },
  credit: { type: Number, default: 0, min: 0 },
  memo: String,
  createdBy: { type: oid, ref: 'User' },
}, { timestamps: { createdAt: true, updatedAt: false } });
ledgerSchema.index({ account: 1, owner: 1 });
const immutable = function blockMutation() { throw new Error('Ledger entries are immutable'); };
['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete', 'replaceOne'].forEach((op) => ledgerSchema.pre(op, immutable));
export const LedgerEntry = mongoose.model('LedgerEntry', ledgerSchema);

const fileRef = new Schema({ id: String, url: String, publicId: String, name: String, mime: String, private: Boolean }, { _id: false });
const note = new Schema({ text: String, by: String, byId: oid, at: { type: Date, default: Date.now } }, { _id: false });

/** Business-level financial record (deposit, withdrawal, investment, transfer, payout, bonus, subscription, adjustment, reversal). */
const txSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  kind: { type: String, required: true, index: true },
  status: { type: String, required: true, index: true },
  reference: { type: String, unique: true, required: true },
  direction: { type: String, enum: ['credit', 'debit', null] },
  amountUsd: { type: Number, default: 0 }, // cents
  feeUsd: { type: Number, default: 0 },
  netUsd: { type: Number, default: 0 },
  feeMode: String,
  originalAmount: Number, // in originalCurrency units
  originalCurrency: String,
  fx: { rate: Number, source: String, at: Date, by: oid },
  description: String,
  meta: { type: Schema.Types.Mixed, default: {} },
  destination: Schema.Types.Mixed,
  paymentReference: { type: String, trim: true },
  evidence: [fileRef],
  notes: [note],
  rejectionReason: String,
  chatId: { type: oid, ref: 'Chat' },
  campaign: { type: oid, ref: 'Campaign' },
  counterparty: { type: oid, ref: 'User' },
  related: { type: oid, ref: 'Transaction' },
  idempotencyKey: String,
  journalIds: [String],
  requiresHighValueReview: Boolean,
  highValueReview: { note: String, outcome: String, by: oid, at: Date },
  flagged: Boolean,
  processedBy: { type: oid, ref: 'User' },
  processedAt: Date,
  hiddenAt: Date, // member removed from personal view (Recently Deleted for 30 days)
  purgedFromViewAt: Date,
}, { timestamps: true });
txSchema.index({ user: 1, kind: 1, createdAt: -1 });
txSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
txSchema.index({ kind: 1, paymentReference: 1 }, { unique: true, partialFilterExpression: { paymentReference: { $type: 'string' }, kind: 'deposit' } });
export const Transaction = mongoose.model('Transaction', txSchema);

const currencySchema = new Schema({
  code: { type: String, unique: true, uppercase: true, required: true },
  name: String,
  symbol: String,
  decimals: { type: Number, default: 2 },
  locale: String,
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
  apiRate: Number, // per 1 USD
  apiRateAt: Date,
  override: { rate: Number, reason: String, by: oid, byName: String, at: Date },
  usedInTransactions: { type: Boolean, default: false },
}, { timestamps: true });
currencySchema.virtual('rate').get(function rate() { return this.code === 'USD' ? 1 : this.override?.rate || this.apiRate || null; });
currencySchema.virtual('rateUpdatedAt').get(function at() { return this.override?.at || this.apiRateAt; });
currencySchema.set('toJSON', { virtuals: true });
export const Currency = mongoose.model('Currency', currencySchema);

const fxLogSchema = new Schema({ code: String, action: String, rate: Number, previous: Number, reason: String, by: oid, byName: String, source: String }, { timestamps: true });
export const FxLog = mongoose.model('FxLog', fxLogSchema);

const methodSchema = new Schema({
  type: { type: String, enum: ['local_bank', 'international_bank', 'crypto', 'paypal'] },
  name: String,
  currencies: [String],
  networks: [String],
  countries: [String],
  fields: [{ key: String, label: String, required: Boolean, _id: false }],
  minAmount: Number,
  maxAmount: Number,
  processingTime: String,
  logo: String, // image URL shown on the member's Withdraw page, e.g. /logos/paypal.svg
  fee: { calc: String, value: Number, min: Number, max: Number, mode: String },
  active: { type: Boolean, default: true },
}, { timestamps: true });
export const WithdrawalMethod = mongoose.model('WithdrawalMethod', methodSchema);

const reconRunSchema = new Schema({ type: String, startedAt: Date, finishedAt: Date, checked: Number, discrepancies: Number, status: String }, { timestamps: true });
export const ReconciliationRun = mongoose.model('ReconciliationRun', reconRunSchema);

const discrepancySchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  walletLabel: String,
  field: String,
  walletBalance: Number,
  ledgerBalance: Number,
  status: { type: String, default: 'open' },
  frozen: [String],
  detectedAt: { type: Date, default: Date.now },
  resolution: { type: String },
  reason: String,
  evidence: [fileRef],
  resolvedBy: oid,
  resolvedAt: Date,
}, { timestamps: true });
export const Discrepancy = mongoose.model('Discrepancy', discrepancySchema);

export { fileRef, note };
