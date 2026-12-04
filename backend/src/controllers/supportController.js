import mongoose from 'mongoose';
import User from '../models/User.js';
import { Kyc, Chat, ChatMessage, Ticket, TicketReply } from '../models/support.js';
import { Notification } from '../models/system.js';
import { storeFile, storeFiles, EVIDENCE_TYPES, IMAGE_TYPES, exposeFiles } from '../services/storage.js';
import { emitToChat, emitToStaff, staffOnline } from '../sockets/io.js';
import { notify, notifyStaff } from '../services/notify.js';
import { filesOf } from '../middleware/common.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { makeRef, paginate, addDays } from '../utils/helpers.js';
import { SubscriptionPlan } from '../models/growth.js';
import { fromCents } from '../utils/money.js';

// ================= KYC (manual review, Super Admin only on the admin side) =================
export async function myKyc(req, res) {
  const k = await Kyc.findOne({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ kyc: k ? { status: k.status, submittedAt: k.submittedAt, reason: ['rejected', 'resubmission_required'].includes(k.status) ? k.reason : undefined } : { status: req.user.kycStatus } });
}

export async function submitKyc(req, res) {
  const latest = await Kyc.findOne({ user: req.user._id }).sort({ createdAt: -1 });
  if (latest && ['pending_review', 'under_review'].includes(latest.status)) throw conflict('Your documents are already being reviewed');
  if (req.user.kycStatus === 'verified' && !latest?.replacementAuthorised) throw conflict('Your identity is already verified. Contact Support to replace documents.');
  const b = req.body;
  if (!/^[A-Z]{2}$/.test(b.country || '')) throw badRequest('Select your country');
  if (!['national_id', 'passport', 'drivers_licence', 'state_id'].includes(b.documentType)) throw badRequest('Select a document type');
  if (!String(b.fullName || '').trim() || !b.dateOfBirth) throw badRequest('Full name and date of birth are required');
  const front = filesOf(req, 'documentFront')[0]; const selfie = filesOf(req, 'selfie')[0];
  if (!front || !selfie) throw badRequest('Upload your document and a selfie');
  const docs = [];
  const add = async (file, label, allowed) => { const st = await storeFile(file, { folder: `kyc/${req.user._id}`, allowed, isPrivate: true }); docs.push({ id: st.id, label, publicId: st.publicId, mime: st.mime, storage: st.storage }); };
  await add(front, 'Document front', EVIDENCE_TYPES);
  const back = filesOf(req, 'documentBack')[0]; if (back) await add(back, 'Document back', EVIDENCE_TYPES);
  await add(selfie, 'Selfie', IMAGE_TYPES);
  for (const f of filesOf(req, 'supporting')) await add(f, 'Supporting document', EVIDENCE_TYPES);
  await Kyc.create({
    user: req.user._id, status: 'pending_review', country: b.country, documentType: b.documentType, fullName: String(b.fullName).trim().slice(0, 150), dateOfBirth: new Date(b.dateOfBirth),
    documentNumber: String(b.documentNumber || '').slice(0, 60), address: String(b.address || '').slice(0, 300), documents: docs, attempt: (latest?.attempt || 0) + 1, submittedAt: new Date(),
    history: [{ action: 'submitted' }], retainUntil: addDays(new Date(), 365 * 5),
  });
  if (req.user.kycStatus !== 'verified') await User.updateOne({ _id: req.user._id }, { $set: { kycStatus: 'pending_review' } });
  await notifyStaff('New KYC application', `@${req.user.username} submitted identity documents`, '/admin/kyc');
  res.status(201).json({ ok: true });
}

// ================= Live chat =================
const chatOut = (c) => ({ _id: c._id, topic: c.topic, status: c.status, reference: c.reference, agentName: c.agentName, lastMessage: c.lastMessage, updatedAt: c.lastMessageAt || c.updatedAt, unread: c.unreadMember, closedAt: c.closedAt });
const msgOut = (m) => ({ _id: m._id, chatId: m.chat, senderRole: m.senderRole, senderName: m.senderRole === 'staff' ? m.senderName : m.senderName, text: m.text, attachments: exposeFiles(m.attachments || []), system: m.system, internal: m.internal, readAt: m.readAt, createdAt: m.createdAt });

export const supportStatus = (req, res) => res.json({ online: staffOnline() });

export async function listChats(req, res) {
  const chats = await Chat.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(50).lean();
  res.json({ chats: chats.map(chatOut) });
}

export async function startChat(req, res) {
  const topics = ['general', 'deposit', 'withdrawal', 'upgrade', 'account', 'verification'];
  const topic = topics.includes(req.body.topic) ? req.body.topic : 'general';
  const meta = req.body.meta && typeof req.body.meta === 'object' ? { ...req.body.meta } : {};
  // Upgrade chats: record the plan the member picked (looked up on the server, so support sees the real name and price).
  let plan = null;
  if (topic === 'upgrade' && meta.planId && mongoose.isValidObjectId(meta.planId)) {
    plan = await SubscriptionPlan.findOne({ _id: meta.planId, active: true }).lean();
    if (plan) meta.upgrade = { planId: String(plan._id), planName: plan.name, period: plan.period, durationDays: plan.durationDays, priceUsd: fromCents(plan.priceUsd) };
  }
  const chat = await Chat.create({ user: req.user._id, topic, meta: Object.keys(meta).length ? meta : undefined, lastMessage: plan ? `Upgrade request: ${plan.name}` : 'Conversation started', lastMessageAt: new Date() });
  if (plan) {
    await ChatMessage.create({ chat: chat._id, senderRole: 'system', system: true, text: `Upgrade request: ${plan.name} · $${fromCents(plan.priceUsd).toFixed(2)} · ${plan.durationDays} days of access.` });
  }
  await ChatMessage.create({ chat: chat._id, senderRole: 'system', system: true, text: staffOnline() ? 'An agent will be with you shortly.' : 'Our agents are offline. Leave a message and we’ll reply as soon as someone is available.' });
  emitToStaff('chat:new', { _id: chat._id });
  await notifyStaff(plan ? 'New upgrade request' : 'New support conversation', `@${req.user.username} · ${plan ? plan.name : topic}`, `/admin/support?chat=${chat._id}`);
  res.status(201).json({ chat: chatOut(chat) });
}

async function ownChat(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const chat = await Chat.findOne({ _id: req.params.id, user: req.user._id });
  if (!chat) throw notFound('Conversation not found');
  return chat;
}

export async function getChat(req, res) {
  const chat = await ownChat(req);
  const msgs = await ChatMessage.find({ chat: chat._id, internal: { $ne: true } }).sort({ createdAt: 1 }).limit(500);
  res.json({ chat: chatOut(chat), messages: msgs.map(msgOut) });
}

export async function postMessage(req, res) {
  const chat = await ownChat(req);
  if (chat.status === 'closed') throw badRequest('This conversation is closed');
  const text = String(req.body.text || '').trim().slice(0, 4000);
  const attachments = await storeFiles(filesOf(req, 'attachments'), { folder: 'chat', allowed: EVIDENCE_TYPES, isPrivate: true });
  if (!text && !attachments.length) throw badRequest('Type a message');
   const m = await ChatMessage.create({ chat: chat._id, sender: req.user._id, senderRole: 'member', senderName: req.user.name, text, attachments });
  const firstUnread = !chat.unreadStaff; // alert admins once per batch of unread messages, not for every message
  chat.set({ lastMessage: text || 'Attachment', lastMessageAt: new Date(), unreadStaff: chat.unreadStaff + 1, status: chat.status === 'resolved' ? 'waiting' : chat.status });
  await chat.save();
  emitToChat(String(chat._id), 'chat:message', msgOut(m));
  emitToStaff('chat:activity', { _id: chat._id });
  if (firstUnread) await notifyStaff(`New message from @${req.user.username}`, (text || 'Sent an attachment').slice(0, 140), `/admin/support?chat=${chat._id}`);
  res.status(201).json({ message: msgOut(m) });
}

export async function markChatRead(req, res) {
  const chat = await ownChat(req);
  const at = new Date();
  await ChatMessage.updateMany({ chat: chat._id, senderRole: 'staff', readAt: null }, { $set: { readAt: at } });
  chat.unreadMember = 0; await chat.save();
  emitToChat(String(chat._id), 'chat:read', { chatId: String(chat._id), at, readerRole: 'member' });
  res.json({ ok: true });
}

// ================= Tickets =================
export async function listTickets(req, res) {
  const tickets = await Ticket.find({ user: req.user._id }).sort({ updatedAt: -1 }).lean();
  res.json({ tickets });
}
export async function createTicket(req, res) {
  const cats = ['account', 'deposits', 'withdrawals', 'investments', 'transfers', 'referral_dispute', 'kyc', 'seller_tools', 'technical', 'other'];
  const subject = String(req.body.subject || '').trim();
  const description = String(req.body.description || '').trim();
  if (subject.length < 4 || description.length < 10) throw badRequest('Add a subject and a description');
  if (!cats.includes(req.body.category)) throw badRequest('Choose a category');
  const attachments = await storeFiles(filesOf(req, 'attachments'), { folder: 'tickets', allowed: EVIDENCE_TYPES, isPrivate: true });
  const t = await Ticket.create({ user: req.user._id, reference: makeRef('TKT'), subject: subject.slice(0, 140), category: req.body.category, description: description.slice(0, 5000), attachments });
  await notifyStaff('New support ticket', `${t.reference}: ${t.subject}`, '/admin/tickets');
  res.status(201).json({ ticket: t });
}
export async function getTicket(req, res) {
  const t = await Ticket.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!t) throw notFound();
  if (t.unreadMember) { await Ticket.updateOne({ _id: t._id }, { $set: { unreadMember: 0 } }, { timestamps: false }); t.unreadMember = 0; }
  const replies  = await TicketReply.find({ ticket: t._id, internal: { $ne: true } }).sort({ createdAt: 1 }).lean();
  res.json({ ticket: { ...t, attachments: exposeFiles(t.attachments) }, replies: replies.map((r) => ({ ...r, attachments: exposeFiles(r.attachments) })) });
}
export async function replyTicket(req, res) {
  const t = await Ticket.findOne({ _id: req.params.id, user: req.user._id });
  if (!t) throw notFound();
  if (t.status === 'closed') throw badRequest('This ticket is closed');
  const text = String(req.body.text || '').trim().slice(0, 5000);
  const attachments = await storeFiles(filesOf(req, 'attachments'), { folder: 'tickets', allowed: EVIDENCE_TYPES, isPrivate: true });
  if (!text && !attachments.length) throw badRequest('Type a reply');
  const r = await TicketReply.create({ ticket: t._id, sender: req.user._id, senderRole: 'member', senderName: req.user.name, text, attachments });
  if (['awaiting_user', 'resolved'].includes(t.status)) t.status = t.assignee ? 'in_progress' : 'open';
  await t.save();
  res.status(201).json({ reply: { ...r.toObject(), attachments: exposeFiles(r.attachments) }, ticket: t });
}

// ================= Notifications =================
export async function listNotifications(req, res) {
  const { page, limit, skip } = paginate(req);
  const filter = { user: req.user._id, ...(req.query.unread === '1' ? { read: false } : {}) };
  const [items, total] = await Promise.all([Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Notification.countDocuments(filter)]);
  res.json({ items, page, pages: Math.max(1, Math.ceil(total / limit)), total });
}
export async function unreadCount(req, res) { res.json({ count: await Notification.countDocuments({ user: req.user._id, read: false }) }); }
export async function markRead(req, res) {
  const filter = { user: req.user._id };
  if (!req.body.all) filter._id = { $in: (req.body.ids || []).filter((x) => mongoose.isValidObjectId(x)) };
  await Notification.updateMany(filter, { $set: { read: true } });
  res.json({ ok: true });
}

export { notify };

/** Menu badge: unread Support replies across the member's chats. */
export async function unreadChats(req, res) {
  const [[r], [tk]] = await Promise.all([
    Chat.aggregate([{ $match: { user: req.user._id, unreadMember: { $gt: 0 } } }, { $group: { _id: null, n: { $sum: '$unreadMember' } } }]),
    Ticket.aggregate([{ $match: { user: req.user._id, unreadMember: { $gt: 0 } } }, { $group: { _id: null, n: { $sum: '$unreadMember' } } }]),
  ]);
  const chats = r?.n || 0; const tickets = tk?.n || 0;
  res.json({ count: chats + tickets, chats, tickets }); // live chat messages + ticket replies waiting for the member
}
