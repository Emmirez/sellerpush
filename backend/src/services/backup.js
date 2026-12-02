import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
const { EJSON } = mongoose.mongo.BSON;
import { Backup } from '../models/system.js';
import { config } from '../config/env.js';
import { encryptBuffer, decryptBuffer } from '../utils/crypto.js';
import { alertSuperAdmins } from './notify.js';
import { recordError } from './monitoring.js';
import { logger } from '../utils/logger.js';

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);
const SKIP = new Set(['requestmetrics', 'sessions']);

/**
 * Daily encrypted backup (AES-256-GCM, gzip, Extended JSON) to BACKUP_DIR — point it at storage separate from
 * the database (e.g. a mounted persistent disk or synced bucket). Atlas continuous backups are recommended in addition.
 */
export async function runBackup() {
  const rec = await Backup.create({ startedAt: new Date(), status: 'processing', kind: 'backup' });
  try {
    const db = mongoose.connection.db;
    const cols = (await db.listCollections().toArray()).map((c) => c.name).filter((n) => !SKIP.has(n) && n !== 'backups');
    const dump = {};
    for (const name of cols) dump[name] = await db.collection(name).find({}).toArray();
    const raw = Buffer.from(EJSON.stringify({ createdAt: new Date(), collections: dump }, { relaxed: false }));
    const enc = encryptBuffer(await gzip(raw));
    await fs.mkdir(config.backups.dir, { recursive: true });
    const file = path.join(config.backups.dir, `sellerpush-${new Date().toISOString().replace(/[:.]/g, '-')}.bak`);
    await fs.writeFile(file, enc);
    rec.set({ file, finishedAt: new Date(), sizeMb: Math.round((enc.length / 1048576) * 100) / 100, collections: cols.length, status: 'completed', expiresAt: new Date(Date.now() + config.backups.retentionDays * 86400000) });
    await rec.save();
    await pruneBackups();
    return rec;
  } catch (err) {
    rec.set({ status: 'failed', error: err.message, finishedAt: new Date() });
    await rec.save();
    logger.error('Backup failed', { message: err.message });
    await recordError({ source: 'backend', severity: 'critical', message: `Backup failed: ${err.message}` });
    await alertSuperAdmins('Backup failed', err.message, '/admin/settings');
    throw err;
  }
}

async function pruneBackups() {
  const old = await Backup.find({ kind: 'backup', expiresAt: { $lt: new Date() }, status: 'completed' });
  for (const b of old) { await fs.unlink(b.file).catch(() => {}); b.status = 'expired'; await b.save(); }
}

async function readBackup(b) {
  const buf = await fs.readFile(b.file);
  return EJSON.parse((await gunzip(decryptBuffer(buf))).toString('utf8'), { relaxed: false });
}

/** Decrypts and parses the latest backup without touching live data. */
export async function restoreTest() {
  const rec = await Backup.create({ startedAt: new Date(), status: 'processing', kind: 'restore_test' });
  try {
    const latest = await Backup.findOne({ kind: 'backup', status: 'completed' }).sort({ createdAt: -1 });
    if (!latest) throw new Error('No completed backup to test');
    const data = await readBackup(latest);
    rec.set({ status: 'completed', finishedAt: new Date(), collections: Object.keys(data.collections).length, file: latest.file });
  } catch (err) {
    rec.set({ status: 'failed', error: err.message, finishedAt: new Date() });
    await alertSuperAdmins('Backup restore test failed', err.message, '/admin/settings');
  }
  await rec.save();
  return rec;
}

/** Super Admin only (route-guarded). Replaces collection contents with the backup. */
export async function restoreBackup(b) {
  const data = await readBackup(b);
  const db = mongoose.connection.db;
  for (const [name, docs] of Object.entries(data.collections)) {
    if (name === 'backups') continue;
    await db.collection(name).deleteMany({});
    if (docs.length) await db.collection(name).insertMany(docs);
  }
  logger.warn('Backup restored', { file: b.file });
}
