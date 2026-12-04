import mongoose from 'mongoose';
import User from '../../models/User.js';
import { MemberEmail } from '../../models/memberEmail.js';
import { sendEmail } from '../../services/email.js';
import { getSetting } from '../../services/settings.js';
import { audit } from '../../services/audit.js';
import { badRequest, notFound } from '../../utils/errors.js';
import { pagedFind, searchRegex } from '../../utils/helpers.js';

const SUPPORT_FALLBACK = 'support@sellerpushapp.co';
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Plain text → safe HTML paragraphs (blank line = new paragraph, single line break kept). */
const paragraphs = (text) => text.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

const out = (e) => ({
  _id: e._id, to: e.to, subject: e.subject, message: e.message, supportLine: e.supportLine, status: e.status, error: e.error, createdAt: e.createdAt,
  member: e.member?._id ? { _id: e.member._id, name: e.member.name, username: e.member.usernameDisplay || e.member.username } : { _id: e.member },
  sentBy: e.sentBy?.name || null,
});

/**
 * Admin → Send email: a no-reply email to ONE member in the branded template.
 * It opens with "Hello <first name>," and ends with the team signature; the support line is optional.
 */
export async function send(req, res) {
  const { memberId } = req.body;
  const subject = String(req.body.subject || '').trim().slice(0, 150);
  const message = String(req.body.message || '').trim().slice(0, 5000);
  const supportLine = req.body.supportLine !== false;
  if (!mongoose.isValidObjectId(memberId)) throw badRequest('Choose a member to email');
  if (!subject) throw badRequest('Add a subject');
  if (!message) throw badRequest('Write your message');
  const m = await User.findOne({ _id: memberId, role: 'member' });
  if (!m) throw notFound('Member not found');
  if (!m.email || ['deleted', 'pending_deletion'].includes(m.status)) throw badRequest('This member has no active email address');

  const supportEmail = (await getSetting('general')).supportEmail || SUPPORT_FALLBACK;
  const firstName = String(m.name || m.username || '').trim().split(/\s+/)[0] || 'there';
  const body = `<p style="margin:0 0 14px">Hello ${esc(firstName)},</p>${paragraphs(message)}`
    + (supportLine ? `<p style="margin:0 0 14px">Need help? Contact us at <a href="mailto:${esc(supportEmail)}" style="color:#ffd25c">${esc(supportEmail)}</a> or open a live chat from your dashboard.</p>` : '')
    + '<p style="margin:18px 0 0">Kind regards,<br>The SellerPush Team</p>';

  const delivery = await sendEmail({ to: m.email, subject, title: subject, body, template: 'admin_message', user: m._id });
  const failed = delivery?.status === 'failed';
  const rec = await MemberEmail.create({ member: m._id, to: m.email, subject, message, supportLine, status: failed ? 'failed' : 'sent', error: failed ? delivery.lastError : undefined, sentBy: req.user._id });
  await audit(req, { action: 'member.email', area: 'members', targetId: m._id, targetLabel: m.email, after: { subject, status: rec.status } });
  if (failed) throw badRequest('The email could not be sent. Check your Brevo settings and try again.');
  res.status(201).json({ email: out({ ...rec.toObject(), member: m, sentBy: req.user }), message: `Email sent to ${m.email}` });
}

/** Sent emails, newest first. Optional ?q= searches subject and recipient. */
export async function list(req, res) {
  const filter = {};
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ subject: rx }, { to: rx }];
  res.json(await pagedFind(MemberEmail, filter, req, {
    sort: { createdAt: -1 },
    populate: [{ path: 'member', select: 'name username usernameDisplay' }, { path: 'sentBy', select: 'name' }],
    map: out,
  }));
}

/** Removes an email from the history (it can't be unsent). */
export async function remove(req, res) {
  const e = await MemberEmail.findByIdAndDelete(req.params.id);
  if (!e) throw notFound();
  await audit(req, { action: 'member.email_delete', area: 'members', targetId: e.member, targetLabel: e.to, before: { subject: e.subject } });
  res.json({ message: 'Removed from history' });
}