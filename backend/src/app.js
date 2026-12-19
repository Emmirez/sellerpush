import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config/env.js';
import { loadUser } from './middleware/auth.js';
import { errorHandler, maintenanceGate, metrics, notFoundHandler, requireAppHeader } from './middleware/common.js';
import apiRoutes from './routes/index.js';
import shareRoutes from './routes/share.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin: (origin, cb) => (!origin || config.clientUrls.includes(origin) ? cb(null, true) : cb(new Error('Not allowed by CORS'))),
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-Device-Id', 'X-Requested-With', 'Accept-Language'],
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());
  app.use(metrics);

  app.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  // Local public uploads (only used when Cloudinary isn't configured, e.g. development)
  app.use('/uploads', express.static(path.resolve(config.uploadsDir, 'public'), { maxAge: '7d', fallthrough: false }));

  const general = rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false, skip: () => config.isTest });
  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 60, standardHeaders: true, legacyHeaders: false, skip: () => config.isTest, message: { message: 'Too many requests, please slow down', code: 'RATE_LIMITED' } });
  app.use('/api/', general);
    // Contact form: 5 messages per hour per IP.
  const contactLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 5, standardHeaders: true, legacyHeaders: false, skip: () => config.isTest, message: { message: 'You have sent several messages already. Please try again later.', code: 'RATE_LIMITED' } });
  app.use('/api/v1/public/contact', contactLimiter);
  app.use(['/api/v1/auth/login', '/api/v1/auth/register', '/api/v1/auth/forgot-password', '/api/v1/auth/reset-password', '/api/v1/auth/verify-email', '/api/v1/auth/verify-device'], authLimiter);

  app.use('/api/v1', requireAppHeader, loadUser, maintenanceGate, apiRoutes);
  // Share links (https://sellerpushapp.co/c/<id>, proxied by Vercel) — preview card for WhatsApp etc.
  app.use(shareRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
