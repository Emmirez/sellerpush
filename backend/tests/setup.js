// Shared test harness: in-memory MongoDB replica set (transactions on) + the real Express app.
// If MongoDB binaries cannot be downloaded in your environment, set MONGOMS_SYSTEM_BINARY to a local mongod.
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { authenticator } from 'otplib';

let rs;
export let app;
export const outbox = [];

export async function start() {
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: rs.getUri('sellerpush_test'),
    JWT_SECRET: 'test_jwt_secret_that_is_long_enough_0123456789',
    ENCRYPTION_KEY: 'a'.repeat(64),
    HMAC_SECRET: 'test_hmac_secret_long_enough_0123456789',
    CLIENT_URLS: 'http://localhost:5173',
    SITE_URL: 'http://localhost:5173',
    SUPER_ADMIN_EMAIL: 'owner@test.local',
    SUPER_ADMIN_PASSWORD: 'Owner-Passw0rd!',
    SUPER_ADMIN_NAME: 'Owner',
    LOCAL_UPLOADS_DIR: path.join(os.tmpdir(), `sp-uploads-${process.pid}`),
    BACKUP_DIR: path.join(os.tmpdir(), `sp-backups-${process.pid}`),
    DISABLE_CRON: 'true',
  });
  const { connectDb } = await import('../src/config/db.js');
  const { seedAll } = await import('../src/scripts/seedData.js');
  const { createApp } = await import('../src/app.js');
  const email = await import('../src/services/email.js');
  await connectDb();
  await seedAll();
  app = createApp();
  outbox.ref = email.testOutbox;
  return app;
}

export async function stop() {
  await mongoose.disconnect();
  await rs?.stop();
}

export const lastCode = (to) => [...outbox.ref].reverse().find((m) => m.to === to && m.code)?.code;

/** A supertest agent that keeps cookies and sends the app headers. */
export function client(deviceId = `dev-${Math.random().toString(36).slice(2)}`) {
  const agent = request.agent(app);
  const wrap = (method) => (url) => agent[method](`/api/v1${url}`).set('X-Requested-With', 'SellerPush').set('X-Device-Id', deviceId);
  return { get: wrap('get'), post: wrap('post'), put: wrap('put'), patch: wrap('patch'), del: wrap('delete'), deviceId };
}

let n = 0;
/** Registers, verifies and signs in a member; enables 2FA so sensitive actions work. */
export async function member({ referralCode, twoFactor = true } = {}) {
  n += 1;
  const c = client();
  const email = `member${n}_${Date.now()}@test.local`;
  const username = `member${n}${Math.floor(Math.random() * 1000)}`.slice(0, 16);
  const password = 'Member-Passw0rd!';
  const r = await c.post('/auth/register').send({ name: `Member ${n}`, username, email, password, country: 'NG', currency: 'USD', acceptedTerms: true, referralCode, onboarding: { market: 'global', objective: 'longTerm', businessModel: 'fba', budget: 'lt5k' } });
  if (r.status !== 201) throw new Error(`register ${r.status} ${JSON.stringify(r.body)}`);
  const v = await c.post('/auth/verify-email').send({ email, code: lastCode(email) });
  if (v.status !== 200) throw new Error(`verify ${v.status} ${JSON.stringify(v.body)}`);
  let secret;
  if (twoFactor) {
    const s = await c.post('/auth/2fa/setup').send({ password });
    secret = s.body.secret;
    const e = await c.post('/auth/2fa/enable').send({ code: authenticator.generate(secret) });
    if (e.status !== 200) throw new Error(`2fa ${e.status} ${JSON.stringify(e.body)}`);
  }
  const sec = () => ({ password, totp: authenticator.generate(secret) });
  return { c, email, username, password, secret, sec, id: v.body.user._id || v.body.user.id };
}

export async function superAdmin() {
  const c = client();
  const r = await c.post('/auth/login').send({ identifier: 'owner@test.local', password: 'Owner-Passw0rd!' });
  if (r.status !== 200 || !r.body.user) throw new Error(`admin login ${r.status} ${JSON.stringify(r.body)}`);
  return { c, password: 'Owner-Passw0rd!' };
}

/** Super Admin approves a deposit for the member. */
export async function fund(m, admin, amount) {
  const d = await m.c.post('/deposits').send({ amount, currency: 'USD' });
  const id = d.body.deposit?._id || d.body.deposit?.id;
  const ref = `BANK-${Math.random().toString(36).slice(2)}`;
  const a = await admin.c.post(`/admin/deposits/${id}/approve`).send({ password: admin.password, receivedAmount: amount, paymentReference: ref });
  if (a.status !== 200) throw new Error(`approve ${a.status} ${JSON.stringify(a.body)}`);
  return a.body.transaction;
}

export const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5ff0000000049454e44ae426082', 'hex');
