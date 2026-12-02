import { AuditLog } from '../models/system.js';
import { clientIp } from '../utils/helpers.js';
import { logger } from '../utils/logger.js';

/** Records every administrative action with before/after values, IP and device. */
export async function audit(req, { action, area, targetType, targetId, targetLabel, before, after }) {
  try {
    await AuditLog.create({
      admin: req.user?._id, adminName: req.user?.name, action, area, targetType, targetId, targetLabel,
      before: logger.scrub(before), after: logger.scrub(after), ip: clientIp(req), device: req.get('user-agent')?.slice(0, 300),
    });
  } catch (err) { logger.error('Audit write failed', { message: err.message, action }); }
}
