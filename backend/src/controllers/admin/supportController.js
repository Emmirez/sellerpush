import mongoose from 'mongoose';
import User from '../../models/User.js';
import { Chat, ChatMessage, Ticket, TicketReply, MemberReport, Dispute } from '../../models/support.js';
import { Restriction, Warning } from '../../models/system.js';
import { Wallet } from '../../models/finance.js';
import { storeFiles, EVIDENCE_TYPES, exposeFiles } from '../../services/storage.js';
import { emitToChat, emitToStaff, setStaffPresence } from '../../sockets/io.js';
import { notify } from '../../services/notify.js';
import { audit } from '../../services/audit.js';
import { filesOf } from '../../middleware/common.js';
import { can, isSuper } from '../../middleware/auth.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { pagedFind, searchRegex, addDays } from '../../utils/helpers.js';
import { parseAmount, fromCents } from '../../utils/money.js';

const msgOut = (m) => ({ _id: m._id, chatId: m.chat, senderRole: m.senderRole, senderName: m.senderName, senderAvatar: m.senderAvatar, text: m.text, attachments: exposeFiles(m.attachments || []), internal: m.internal, system: m.system, readAt: m.readAt, createdAt: m.createdAt });

// ================= Live chat console =================
export async function chats(req, res) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.mine === '1') filter.agent = req.user._id;
  res.json(await pagedFind(Chat, filter, req, { sort: { status: 1, lastMessageAt: -1 }, populate: { path: 'user', select: 'username' }, map: (c) => ({ _id: c._id, username: c.user?.username, topic: c.topic, status: c.status, lastMessage: c.lastMessage, updatedAt: c.lastMessageAt || c.updatedAt, agentName: c.agentName, unread: c.unreadStaff, depositReference: c.meta?.depositReference, planName: c.meta?.upgrade?.planName }) }));
}
async function chatPayload(chat) {
  const u = await User.findById(chat.user).select('name username kycStatus').lean();
  const previous = await Chat.find({ user: chat.user, _id: { $ne: chat._id } }).sort({ updatedAt: -1 }).limit(10).select('topic updatedAt').lean();
    // Upgrade chats: the plan the member picked, plus their spendable balance so support can activate it straight away.
  let upgrade;
  if (chat.meta?.upgrade) {
    const w = await Wallet.findOne({ user: chat.user }).select('available frozen').lean();
    upgrade = { ...chat.meta.upgrade, memberAvailableUsd: fromCents(Math.max(0, (w?.available || 0) - (w?.frozen || 0))) };
  }
  return { _id: chat._id, userId: chat.user, username: u?.username, memberName: u?.name, memberKyc: u?.kycStatus, topic: chat.topic, status: chat.status, agentId: chat.agent, agentName: chat.agentName, depositId: chat.deposit, depositReference: chat.meta?.depositReference, upgrade, previous };
}
export async function getChat(req, res) {
  const chat = await Chat.findById(req.params.id);
  if (!chat) throw notFound();
  const msgs = await ChatMessage.find({ chat: chat._id }).sort({ createdAt: 1 }).limit(1000).lean();
  res.json({ chat: await chatPayload(chat), messages: msgs.map(msgOut) });
}
export async function updateChat(req, res) {
  const chat = await Chat.findById(req.params.id);
  if (!chat) throw notFound();
  if (req.body.assignToMe) { if (!can(req.user, 'support.reply')) throw forbidden(); chat.set({ agent: req.user._id, agentName: req.user.name, status: 'active' }); }
  if (req.body.status) {
    if (!['waiting', 'active', 'resolved', 'closed'].includes(req.body.status)) throw badRequest('Invalid status');
    chat.status = req.body.status;
    if (chat.status === 'closed') chat.closedAt = new Date();
  }
  await chat.save();
  const payload = await chatPayload(chat);
  emitToChat(String(chat._id), 'chat:updated', { _id: chat._id, status: chat.status, agentName: chat.agentName });
  res.json({ chat: payload });
}
export async function postChatMessage(req, res) {
  if (!can(req.user, 'support.reply')) throw forbidden();
  const chat = await Chat.findById(req.params.id);
  if (!chat) throw notFound();
  const text = String(req.body.text || '').trim().slice(0, 4000);
  const attachments = await storeFiles(filesOf(req, 'attachments'), { folder: 'chat', allowed: EVIDENCE_TYPES, isPrivate: true });
  if (!text && !attachments.length) throw badRequest('Type a message');
  const internal = req.body.internal === true;
  const m = await ChatMessage.create({ chat: chat._id, sender: req.user._id, senderRole: 'staff', senderName: internal ? req.user.name : `${req.user.name.split(' ')[0]} (SellerPush)`, text, attachments, internal });
  if (!internal) {
    chat.set({ lastMessage: text || 'Attachment', lastMessageAt: new Date(), unreadMember: chat.unreadMember + 1, status: chat.status === 'waiting' ? 'active' : chat.status });
    if (!chat.agent) chat.set({ agent: req.user._id, agentName: req.user.name });
    await chat.save();
    emitToChat(String(chat._id), 'chat:message', msgOut(m));
    await notify(chat.user, { category: 'support', title: 'New reply from Support', body: text.slice(0, 140) || 'You have a new message', link: `/dashboard/support?chat=${chat._id}` });
  } else emitToStaff('chat:message', msgOut(m));
  res.status(201).json({ message: msgOut(m) });
}
export async function readChat(req, res) {
  const chat = await Chat.findById(req.params.id);
  if (!chat) throw notFound();
  const at = new Date();
  await ChatMessage.updateMany({ chat: chat._id, senderRole: 'member', readAt: null }, { $set: { readAt: at } });
  chat.unreadStaff = 0; await chat.save();
  emitToChat(String(chat._id), 'chat:read', { chatId: String(chat._id), at, readerRole: 'staff' });
  res.json({ ok: true });
}
export async function presence(req, res) { setStaffPresence(req.user._id, !!req.body.online); res.json({ online: !!req.body.online }); }

// ================= Tickets =================
export async function tickets(req, res) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.mine === '1') filter.assignee = req.user._id;
  if (req.query.mine === 'none') filter.assignee = null;
  const rx = searchRegex(req.query.q); if (rx) filter.$or = [{ reference: rx }, { subject: rx }];
  res.json(await pagedFind(Ticket, filter, req, { sort: { updatedAt: -1 }, populate: [{ path: 'user', select: 'username' }, { path: 'assignee', select: 'name' }], map: (t) => ({ ...t, username: t.user?.username, assigneeName: t.assignee?.name }) }));
}
export async function getTicket(req, res) {
  const t = await Ticket.findById(req.params.id).populate('user', 'username').lean();
  if (!t) throw notFound();
  const [replies, staff] = await Promise.all([TicketReply.find({ ticket: t._id }).sort({ createdAt: 1 }).lean(), User.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' }).select('name').lean()]);
  res.json({ ticket: { ...t, username: t.user?.username, assigneeId: t.assignee, attachments: exposeFiles(t.attachments) }, replies: replies.map((r) => ({ ...r, attachments: exposeFiles(r.attachments) })), staff });
}
export async function updateTicket(req, res) {
  const t = await Ticket.findById(req.params.id);
  if (!t) throw notFound();
  if (req.body.status) { if (!['open', 'assigned', 'in_progress', 'awaiting_user', 'resolved', 'closed'].includes(req.body.status)) throw badRequest('Invalid status'); t.status = req.body.status; }
  if (req.body.assigneeId !== undefined) { if (!can(req.user, 'support.assign')) throw forbidden(); t.assignee = req.body.assigneeId || null; if (t.assignee && t.status === 'open') t.status = 'assigned'; }
  await t.save();
  if (['resolved', 'awaiting_user'].includes(req.body.status)) await notify(t.user, { category: 'support', title: `Ticket ${t.reference} ${req.body.status === 'resolved' ? 'resolved' : 'needs your reply'}`, body: t.subject, link: `/dashboard/support/tickets/${t._id}` });
  const out = await Ticket.findById(t._id).lean();
  res.json({ ticket: { ...out, assigneeId: out.assignee, attachments: exposeFiles(out.attachments) } });
}
export async function replyTicket(req, res) {
  if (!can(req.user, 'support.reply')) throw forbidden();
  const t = await Ticket.findById(req.params.id);
  if (!t) throw notFound();
  const text = String(req.body.text || '').trim().slice(0, 5000);
  const attachments = await storeFiles(filesOf(req, 'attachments'), { folder: 'tickets', allowed: EVIDENCE_TYPES, isPrivate: true });
  if (!text && !attachments.length) throw badRequest('Type a reply');
  const internal = req.body.internal === true;
  const r = await TicketReply.create({ ticket: t._id, sender: req.user._id, senderRole: 'staff', senderName: `${req.user.name.split(' ')[0]} (SellerPush)`, text, attachments, internal });
  if (!internal) {
    if (['open', 'assigned'].includes(t.status)) t.status = 'in_progress';
      if (!t.assignee) t.assignee = req.user._id;
    t.unreadMember = (t.unreadMember || 0) + 1;
    await t.save();
    await notify(t.user, { category: 'support', title: `Reply on ticket ${t.reference}`, body: text.slice(0, 140), link: `/dashboard/support/tickets/${t._id}` });
  }
  res.status(201).json({ reply: { ...r.toObject(), attachments: exposeFiles(r.attachments) }, ticket: t });
}

// ================= Cases: member reports & disputes =================
const CASES = {
  reports: { Model: MemberReport, perm: 'reports.investigate', view: 'reports.view', notifyCat: 'reports' },
  disputes: { Model: Dispute, perm: 'disputes.investigate', view: 'disputes.view', notifyCat: 'disputes' },
};
export const caseList = (kind) => async (req, res) => {
  const { Model } = CASES[kind];
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const rx = searchRegex(req.query.q); if (rx) filter.reference = rx;
  const populate = kind === 'reports' ? [{ path: 'reported', select: 'username' }] : [{ path: 'user', select: 'username' }, { path: 'transaction', select: 'reference' }];
  res.json(await pagedFind(Model, filter, req, { populate, map: (c) => ({ _id: c._id, reference: c.reference, status: c.status, createdAt: c.createdAt, category: c.category, reportedUsername: c.reported?.username, username: c.user?.username, transactionReference: c.transaction?.reference }) }));
};
export const caseGet = (kind) => async (req, res) => {
  const { Model } = CASES[kind];
  const c = await Model.findById(req.params.id).populate(kind === 'reports' ? [{ path: 'reported', select: 'username' }, { path: 'reporter', select: 'username' }] : [{ path: 'user', select: 'username' }, { path: 'transaction', select: 'reference amountUsd' }]).lean();
  if (!c) throw notFound();
  const REASONS = { not_received: 'Funds not received', wrong_amount: 'Wrong amount', unauthorised: 'Not authorised', duplicate: 'Duplicate transaction', other: 'Other' };
  res.json({ case: { ...c, evidence: exposeFiles(c.evidence), reportedUsername: c.reported?.username, reporterUsername: c.reporter?.username, username: c.user?.username, transactionReference: c.transaction?.reference, transactionAmount: fromCents(c.transaction?.amountUsd), reasonLabel: REASONS[c.reason], hold: c.hold ? { ...c.hold, amount: fromCents(c.hold.amount) } : undefined } });
};
export const caseAction = (kind) => async (req, res) => {
  const { Model, perm, notifyCat } = CASES[kind];
  const c = await Model.findById(req.params.id);
  if (!c) throw notFound();
  const a = req.params.action; const b = req.body || {};
  const memberId = kind === 'reports' ? c.reporter : c.user;
  const link = kind === 'reports' ? '/dashboard/reports' : '/dashboard/disputes';
  const tl = (label) => c.timeline.push({ label, by: req.user.name });
  if (['start', 'request-info', 'findings'].includes(a) && !can(req.user, perm)) throw forbidden();
  if (['decide', 'freeze', 'release', 'close'].includes(a) && !isSuper(req.user)) throw forbidden('Super Admin makes the final decision');
  switch (a) {
    case 'start': c.status = 'investigating'; tl('Investigation started'); await notify(memberId, { category: notifyCat, title: `${c.reference}: review started`, body: 'We have started reviewing your report.', link }); break;
    case 'request-info': if (!b.message) throw badRequest('Message required'); c.status = 'info_requested'; c.infoRequest = b.message; tl('Information requested'); await notify(memberId, { category: notifyCat, title: `${c.reference}: more information needed`, body: b.message, link }); break;
    case 'findings': {
      if (!b.findings) throw badRequest('Findings required');
      const ev = await storeFiles(filesOf(req, 'evidence'), { folder: kind, allowed: EVIDENCE_TYPES, isPrivate: true });
      c.set({ status: 'findings_submitted', findings: b.findings, recommendation: b.recommendation, findingsBy: req.user.name }); c.evidence.push(...ev); tl('Findings submitted'); break;
    }
    case 'decide': {
      if (!b.decision || !b.memberMessage) throw badRequest('Decision and member message are required');
      c.set({ status: 'decided', decision: b.decision, memberMessage: b.memberMessage, internalNote: b.internalNote }); tl(`Decision: ${b.decision}`);
      if (kind === 'reports') {
        const target = await User.findById(c.reported);
        if (b.decision === 'warning') await Warning.create({ user: target._id, reason: `Following a member report (${c.category})`, correctiveAction: b.memberMessage, by: req.user._id });
        if (b.decision === 'temporary_restriction') await Restriction.create({ user: target._id, type: 'block_transfers', reason: `Member report ${c.reference}`, until: b.until ? new Date(b.until) : addDays(new Date(), 14), by: req.user._id, byName: req.user.name });
        if (b.decision === 'suspension') { target.status = 'suspended'; target.suspension = { type: 'temporary', until: b.until ? new Date(b.until) : addDays(new Date(), 30), reason: `Member report ${c.reference}`, by: req.user._id, at: new Date() }; await target.save(); await notify(target, { category: 'suspension', title: 'Your account has been suspended', body: 'Please contact Support for more information.' }); }
      }
      await notify(memberId, { category: notifyCat, title: `${c.reference}: decision made`, body: b.memberMessage, link });
      break;
    }
    case 'freeze': {
      if (kind !== 'disputes') throw notFound();
      if (!b.reason) throw badRequest('Reason required');
      const hold = { active: true, scope: b.scope, reason: b.reason, by: req.user._id, at: new Date() };
      if (b.scope === 'disputed_amount') { const amt = parseAmount(b.amount); if (!amt) throw badRequest('Amount required'); hold.amount = amt; await Wallet.updateOne({ user: c.user }, { $inc: { frozen: amt } }); }
      if (b.scope === 'withdrawals' || b.scope === 'transfers') await Restriction.create({ user: c.user, type: `block_${b.scope}`, reason: `Dispute ${c.reference}`, by: req.user._id, byName: req.user.name });
      c.hold = hold; tl(`Hold applied: ${b.scope}`); break;
    }
    case 'release': {
      if (!c.hold?.active) throw conflict('No active hold');
      if (c.hold.scope === 'disputed_amount') await Wallet.updateOne({ user: c.user }, { $inc: { frozen: -c.hold.amount } });
      if (['withdrawals', 'transfers'].includes(c.hold.scope)) await Restriction.updateMany({ user: c.user, type: `block_${c.hold.scope}`, reason: `Dispute ${c.reference}`, active: true }, { $set: { active: false, liftedAt: new Date(), liftedBy: req.user._id } });
      c.hold.active = false; c.hold.releasedAt = new Date(); c.hold.releaseReason = b.reason; tl('Hold released'); break;
    }
    case 'close': c.status = b.status === 'closed' ? 'closed' : 'resolved'; tl(c.status === 'closed' ? 'Closed' : 'Resolved'); await notify(memberId, { category: notifyCat, title: `${c.reference} ${c.status}`, body: b.note || 'Your case has been completed.', link }); break;
    default: throw notFound();
  }
  await c.save();
  await audit(req, { action: `${kind}.${a}`, area: 'support', targetId: c._id, targetLabel: c.reference, after: { status: c.status, ...b, password: undefined } });
  res.json({ message: 'Updated' });
};

/** Admin menu badge: unread member messages across all live chats. */
export async function unreadCount(req, res) {
  const [r] = await Chat.aggregate([{ $match: { unreadStaff: { $gt: 0 } } }, { $group: { _id: null, n: { $sum: '$unreadStaff' } } }]);
  res.json({ count: r?.n || 0 });
}

export { mongoose };
