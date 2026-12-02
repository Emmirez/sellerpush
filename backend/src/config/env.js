import 'dotenv/config';

const bool = (v, d = false) => (v == null || v === '' ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));
const int = (v, d) => (v == null || v === '' ? d : Number.parseInt(v, 10));

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';

export const config = {
  env: NODE_ENV,
  isProd,
  isTest,
  port: int(process.env.PORT, 5000),
  mongoUri: process.env.MONGODB_URI,
  // Transactions need a replica set (MongoDB Atlas always has one). Only for local dev on a standalone mongod.
  allowNoTransactions: bool(process.env.ALLOW_NO_TRANSACTIONS) && !isProd,
  jwtSecret: process.env.JWT_SECRET,
  encryptionKey: process.env.ENCRYPTION_KEY, // 64 hex chars (32 bytes) — encrypts 2FA secrets and backups
  hmacSecret: process.env.HMAC_SECRET, // hashes one-time codes and recovery codes
  clientUrls: (process.env.CLIENT_URLS || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  siteUrl: process.env.SITE_URL || 'http://localhost:5173',
  apiPublicUrl: process.env.API_PUBLIC_URL || `http://localhost:${int(process.env.PORT, 5000)}`,
  cookieDomain: process.env.COOKIE_DOMAIN || undefined, // e.g. .selllerpushapp.co in production
  trustProxy: int(process.env.TRUST_PROXY, isProd ? 1 : 0),
  superAdmin: {
    email: process.env.SUPER_ADMIN_EMAIL,
    password: process.env.SUPER_ADMIN_PASSWORD,
    name: process.env.SUPER_ADMIN_NAME || 'Super Admin',
    recovery: bool(process.env.SUPER_ADMIN_RECOVERY),
  },
  brevo: {
    apiKey: process.env.BREVO_API_KEY,
    senderEmail: process.env.BREVO_SENDER_EMAIL,
    senderName: process.env.BREVO_SENDER_NAME || 'SellerPush',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  fx: {
    url: process.env.FX_API_URL || 'https://open.er-api.com/v6/latest/USD',
    cron: process.env.FX_REFRESH_CRON || '15 2 * * *',
  },
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT || 'mailto:support@sellerpushapp.co',
  },
  backups: {
    dir: process.env.BACKUP_DIR || './backups',
    retentionDays: int(process.env.BACKUP_RETENTION_DAYS, 30),
    cron: process.env.BACKUP_CRON || '30 3 * * *',
  },
  uploadsDir: process.env.LOCAL_UPLOADS_DIR || './uploads',
  logoUrl: process.env.EMAIL_LOGO_URL || `${process.env.SITE_URL || 'http://localhost:5173'}/logo.png`,
  disableCron: bool(process.env.DISABLE_CRON) || isTest,
};

/** Fails fast on boot when required configuration is missing or unsafe. */
export function validateEnv() {
  const errors = [];
  if (!config.mongoUri) errors.push('MONGODB_URI is required');
  if (!config.jwtSecret || config.jwtSecret.length < 32) errors.push('JWT_SECRET must be at least 32 characters');
  if (!/^[0-9a-f]{64}$/i.test(config.encryptionKey || '')) errors.push('ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
  if (!config.hmacSecret || config.hmacSecret.length < 32) errors.push('HMAC_SECRET must be at least 32 characters');
  if (!config.superAdmin.email || !config.superAdmin.password) errors.push('SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are required for the initial seed');
  if (config.isProd) {
    if (!config.brevo.apiKey || !config.brevo.senderEmail) errors.push('BREVO_API_KEY and BREVO_SENDER_EMAIL are required in production');
    if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) errors.push('Cloudinary credentials are required in production');
    if (config.clientUrls.some((u) => u.includes('localhost'))) errors.push('CLIENT_URLS must not include localhost in production');
  }
  if (errors.length) {
    // eslint-disable-next-line no-console
    console.error(`\nConfiguration errors:\n  - ${errors.join('\n  - ')}\n`);
    throw new Error('Invalid environment configuration');
  }
}
