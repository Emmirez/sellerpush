import http from 'node:http';
import { config, validateEnv } from './config/env.js';
import { connectDb } from './config/db.js';
import { createApp } from './app.js';
import { initSockets } from './sockets/io.js';
import { seedAll } from './scripts/seedData.js';
import { startJobs } from './jobs/scheduler.js';
import { logger } from './utils/logger.js';
import { recordError } from './services/monitoring.js';

async function main() {
  validateEnv();
  await connectDb();
  await seedAll(); // idempotent: Super Admin, currencies, categories, CMS defaults, plans, referral terms
  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);
  if (!config.disableCron) startJobs();
  server.listen(config.port, () => logger.info(`SellerPush API listening on :${config.port}`, { env: config.env }));

  const shutdown = (sig) => { logger.info(`${sig} received, shutting down`); server.close(() => process.exit(0)); setTimeout(() => process.exit(1), 10000).unref(); };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => { logger.error('Unhandled rejection', { message: err?.message }); recordError({ source: 'backend', severity: 'critical', message: `Unhandled rejection: ${err?.message}`, stack: err?.stack }); });
}

main().catch((err) => { logger.error('Failed to start', { message: err.message }); process.exit(1); });
