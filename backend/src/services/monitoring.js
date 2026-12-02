import crypto from 'node:crypto';
import { ErrorLog } from '../models/system.js';
import { logger } from '../utils/logger.js';

/** Records an error, grouping repeats by fingerprint. Never include secrets or documents in context. */
export async function recordError({ source = 'backend', severity = 'error', message, stack, path, context }) {
  try {
    const fingerprint = crypto.createHash('sha1').update(`${source}|${message}|${path || ''}`).digest('hex');
    await ErrorLog.updateOne(
      { fingerprint },
      { $setOnInsert: { source, severity, message: String(message).slice(0, 1000), stack: stack?.slice(0, 4000), path, context: logger.scrub(context) }, $inc: { count: 1 }, $set: { lastSeenAt: new Date() } },
      { upsert: true }
    );
  } catch { /* monitoring must never break the request */ }
}
