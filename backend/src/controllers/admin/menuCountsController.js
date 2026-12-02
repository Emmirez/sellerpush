import User from '../../models/User.js';
import { Ticket } from '../../models/support.js';
import { Transaction } from '../../models/finance.js';
import { can, isSuper } from '../../middleware/auth.js';

/** Items waiting for staff action. Each count is only returned to admins allowed to open that page. */
export const ATTENTION = {
  tickets: { model: Ticket, filter: { status: { $in: ['open', 'assigned', 'in_progress'] } }, allowed: (u) => isSuper(u) || can(u, 'support.view') },
  kyc: { model: User, filter: { kycStatus: { $in: ['pending_review', 'under_review'] } }, allowed: (u) => isSuper(u) },
  withdrawals: { model: Transaction, filter: { kind: 'withdrawal', status: { $in: ['pending', 'under_review', 'awaiting_payment', 'processing', 'on_hold'] } }, allowed: (u) => isSuper(u) || can(u, 'finance.view') },
};

/** Admin menu badges: open tickets, KYC applications to review and withdrawals to process. */
export async function menuCounts(req, res) {
  const out = {};
  await Promise.all(Object.entries(ATTENTION).map(async ([key, a]) => {
    out[key] = a.allowed(req.user) ? await a.model.countDocuments(a.filter) : 0;
  }));
  res.json({ counts: out });
}