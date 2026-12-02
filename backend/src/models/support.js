import mongoose from 'mongoose';
import { fileRef } from './finance.js';

const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;

const kycSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  status: { type: String, default: 'pending_review', index: true },
  country: String, documentType: String, fullName: String, dateOfBirth: Date, documentNumber: String, address: String,
  documents: [{ id: String, label: String, publicId: String, url: String, mime: String, storage: String, _id: false }],
  attempt: { type: Number, default: 1 },
  priority: { type: Boolean, default: false },
  reason: String,
  submittedAt: Date,
  reviewedBy: oid, reviewedAt: Date,
  replacementAuthorised: Boolean,
  history: [{ action: String, reason: String, by: oid, at: { type: Date, default: Date.now }, _id: false }],
  retainUntil: Date,
}, { timestamps: true });
export const Kyc = mongoose.model('Kyc', kycSchema);

const kycAccessSchema = new Schema({ admin: oid, adminName: String, member: oid, memberUsername: String, kyc: oid, documentId: String, documentLabel: String, action: String, ip: String, device: String }, { timestamps: true });
export const KycAccessLog = mongoose.model('KycAccessLog', kycAccessSchema);

const chatSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  topic: { type: String, default: 'general' },
  reference: String,
  status: { type: String, enum: ['waiting', 'active', 'resolved', 'closed'], default: 'waiting', index: true },
  agent: { type: oid, ref: 'User' },
  agentName: String,
  meta: Schema.Types.Mixed,
  deposit: { type: oid, ref: 'Transaction' },
  lastMessage: String,
  lastMessageAt: Date,
  unreadMember: { type: Number, default: 0 },
  unreadStaff: { type: Number, default: 0 },
  closedAt: Date,
}, { timestamps: true });
export const Chat = mongoose.model('Chat', chatSchema);

const msgSchema = new Schema({
  chat: { type: oid, ref: 'Chat', index: true },
  sender: { type: oid, ref: 'User' },
  senderRole: { type: String, enum: ['member', 'staff', 'system'] },
  senderName: String,
  text: String,
  attachments: [fileRef],
  internal: { type: Boolean, default: false },
  system: Boolean,
  readAt: Date,
}, { timestamps: true });
export const ChatMessage = mongoose.model('ChatMessage', msgSchema);

const ticketSchema = new Schema({
  user: { type: oid, ref: 'User', index: true },
  reference: { type: String, unique: true },
  subject: String, category: String, description: String,
  attachments: [fileRef],
  status: { type: String, default: 'open', index: true },
  assignee: { type: oid, ref: 'User' },
  unreadMember: { type: Number, default: 0 }, // Support replies the member hasn't opened yet
}, { timestamps: true });
export const Ticket = mongoose.model('Ticket', ticketSchema);

const replySchema = new Schema({ ticket: { type: oid, index: true }, sender: oid, senderRole: String, senderName: String, text: String, attachments: [fileRef], internal: Boolean }, { timestamps: true });
export const TicketReply = mongoose.model('TicketReply', replySchema);

const timeline = new Schema({ label: String, by: String, at: { type: Date, default: Date.now } }, { _id: false });

const reportSchema = new Schema({
  reference: { type: String, unique: true },
  reporter: { type: oid, ref: 'User', index: true },
  reported: { type: oid, ref: 'User', index: true },
  category: String, description: String, incidentDate: Date, incidentKey: String,
  evidence: [fileRef],
  status: { type: String, default: 'received' },
  infoRequest: String, findings: String, recommendation: String, findingsBy: String,
  decision: String, memberMessage: String, internalNote: String,
  timeline: [timeline],
  hiddenByReporter: Boolean,
}, { timestamps: true });
reportSchema.index({ reporter: 1, reported: 1, incidentKey: 1 }, { unique: true });
export const MemberReport = mongoose.model('MemberReport', reportSchema);

const disputeSchema = new Schema({
  reference: { type: String, unique: true },
  user: { type: oid, ref: 'User', index: true },
  transaction: { type: oid, ref: 'Transaction' },
  reason: String, description: String,
  evidence: [fileRef],
  status: { type: String, default: 'received' },
  infoRequest: String, findings: String, recommendation: String, findingsBy: String,
  decision: String, memberMessage: String, internalNote: String,
  hold: { active: Boolean, scope: String, amount: Number, reason: String, by: oid, at: Date, releasedAt: Date, releaseReason: String },
  timeline: [timeline],
  hiddenByUser: Boolean,
}, { timestamps: true });
export const Dispute = mongoose.model('Dispute', disputeSchema);
