import mongoose from 'mongoose';
import { transactionsSupported } from '../config/db.js';

/**
 * Runs fn(session) inside a MongoDB transaction (retries on transient errors).
 * On a standalone dev server (ALLOW_NO_TRANSACTIONS) fn runs with session = null;
 * conditional wallet updates still prevent negative balances.
 */
export async function withTxn(fn) {
  if (!transactionsSupported()) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { session.spAffected = new Set(); result = await fn(session); }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    const affected = [...(session.spAffected || [])];
    if (affected.length && process.env.NODE_ENV !== 'test') {
      setImmediate(() => import('./ledger.js').then(({ reconcile }) => reconcile({ userIds: affected, type: 'transaction' })).catch(() => {}));
    }
    return result;
  } finally {
    await session.endSession();
  }
}

/** Options helper: spreads { session } only when a session exists. */
export const s = (session) => (session ? { session } : {});
