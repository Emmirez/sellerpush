import multer from 'multer';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { recordError } from '../services/monitoring.js';
import { RequestMetric } from '../models/system.js';
import { getSetting } from '../services/settings.js';
import { clientIp } from '../utils/helpers.js';
import { config } from '../config/env.js';

/** CSRF defence: mutating requests must carry the custom header (cross-site forms can't set it). */
export function requireAppHeader(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'SellerPush') return next(new AppError(403, 'Missing request header', 'CSRF'));
  return next();
}

/** Multipart uploads kept in memory, then type-checked by magic bytes before storage. */
export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 8 } });
export const uploadMedia = multer({ storage: multer.memoryStorage(), limits: { fileSize: 60 * 1024 * 1024, files: 1 } });

/** Multipart bodies arrive as strings; JSON-looking fields are parsed. */
export function parseMultipartJson(req, res, next) {
  if (req.is('multipart/form-data') && req.body) {
    for (const [k, v] of Object.entries(req.body)) {
      if (typeof v === 'string' && /^[[{]/.test(v.trim())) { try { req.body[k] = JSON.parse(v); } catch { /* keep string */ } }
      if (v === 'true') req.body[k] = true;
      if (v === 'false') req.body[k] = false;
    }
  }
  next();
}

export const filesOf = (req, field) => (Array.isArray(req.files) ? req.files.filter((f) => f.fieldname === field) : req.files?.[field] || []);

export function metrics(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    if (req.path.startsWith('/api/')) RequestMetric.create({ path: req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path, method: req.method, status: res.statusCode, ms: Math.round(ms) }).catch(() => {});
  });
  next();
}

/** Maintenance mode: members get 503; admins and allow-listed IPs pass. Auth + status endpoints stay open. */
export async function maintenanceGate(req, res, next) {
  try {
    const m = await getSetting('maintenance');
    const now = new Date();
    const active = m.enabled || (m.startsAt && new Date(m.startsAt) <= now && (!m.endsAt || new Date(m.endsAt) > now) && m.scheduled);
    if (!active) return next();
    if (['admin', 'super_admin'].includes(req.user?.role)) return next();
    if ((m.bypassIps || []).includes(clientIp(req))) return next();
    if (/^\/api\/v1\/(auth|public|admin)/.test(req.originalUrl)) return next();
    return res.status(503).json({ message: m.message || 'SellerPush is under maintenance', code: 'MAINTENANCE' });
  } catch (e) { return next(e); }
}

export function notFoundHandler(req, res) {
  res.status(404).json({ message: 'Not found', code: 'NOT_FOUND' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message, code: 'UPLOAD' });
  if (err?.name === 'ValidationError') {
    const fields = Object.fromEntries(Object.entries(err.errors || {}).map(([k, v]) => [k, v.message]));
    return res.status(422).json({ message: 'Please check the highlighted fields', code: 'VALIDATION', fields });
  }
  if (err?.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier', code: 'BAD_ID' });
  if (err?.code === 11000) return res.status(409).json({ message: 'That record already exists', code: 'DUPLICATE', fields: Object.fromEntries(Object.keys(err.keyValue || {}).map((k) => [k, 'Already in use'])) });
  if (err instanceof AppError) return res.status(err.status).json({ message: err.message, code: err.code, ...err.extra });
  logger.error('Unhandled error', { message: err?.message, path: req.originalUrl });
  recordError({ source: req.originalUrl.includes('/withdraw') || req.originalUrl.includes('/invest') || req.originalUrl.includes('/transfer') || req.originalUrl.includes('/deposit') ? 'financial' : 'backend', severity: 'error', message: err?.message, stack: err?.stack, path: req.originalUrl });
  return res.status(500).json({ message: config.isProd ? 'Something went wrong. Please try again.' : err?.message, code: 'SERVER_ERROR' });
}
