import mongoose from 'mongoose';
import { config } from './env.js';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);

let txSupported = null;

export async function connectDb(uri = config.mongoUri) {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
  mongoose.connection.on('error', (err) => logger.error('MongoDB error', { message: err.message }));
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, maxPoolSize: 20 });
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    txSupported = !!(hello.setName || hello.msg === 'isdbgrid');
  } catch { txSupported = false; }
  if (!txSupported && !config.allowNoTransactions) {
    throw new Error('MongoDB must run as a replica set (Atlas does) so financial operations are atomic. For local development only, set ALLOW_NO_TRANSACTIONS=true.');
  }
  logger.info('MongoDB connected', { transactions: txSupported });
  return mongoose.connection;
}

export const transactionsSupported = () => txSupported;

export async function disconnectDb() {
  await mongoose.disconnect();
}
