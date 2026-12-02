// Manual seed: `npm run seed`. The server also runs this (idempotently) on every boot.
import { validateEnv } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import { seedAll } from './seedData.js';

validateEnv();
await connectDb();
await seedAll();
await disconnectDb();
// eslint-disable-next-line no-console
console.log('Seed complete');
