import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config/env.js';
import { badRequest } from '../utils/errors.js';
import { recordError } from './monitoring.js';

const useCloudinary = () => !!(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret);
if (useCloudinary()) cloudinary.config({ cloud_name: config.cloudinary.cloudName, api_key: config.cloudinary.apiKey, api_secret: config.cloudinary.apiSecret, secure: true });

/** Detects real file type from magic bytes (never trust the browser's mime type). */
export function sniff(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  if (buf.subarray(4, 8).toString() === 'ftyp') return 'video/mp4';
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'video/webm';
  return null;
}

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const EVIDENCE_TYPES = [...IMAGE_TYPES, 'application/pdf'];
export const MEDIA_TYPES = [...IMAGE_TYPES, 'video/mp4', 'video/webm'];

export function assertType(file, allowed) {
  const t = sniff(file.buffer);
  if (!t || !allowed.includes(t)) throw badRequest(`${file.originalname || 'File'}: unsupported file type`, 'BAD_FILE');
  return t;
}

/**
 * Stores a file. Private files (KYC) go to Cloudinary as `authenticated` and are only reachable via short-lived signed URLs.
 * Without Cloudinary (development) files are written to LOCAL_UPLOADS_DIR and served by the API (private ones behind auth).
 */
export async function storeFile(file, { folder, allowed = EVIDENCE_TYPES, isPrivate = false } = {}) {
  const mime = assertType(file, allowed);
  const id = crypto.randomBytes(8).toString('hex');
  const name = String(file.originalname || 'file').replace(/[^\w.\- ]/g, '_').slice(0, 120);
  try {
    if (useCloudinary()) {
      const resourceType = mime.startsWith('video/') ? 'video' : mime === 'application/pdf' ? 'raw' : 'image';
      const res = await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder: `sellerpush/${folder}`, resource_type: resourceType, type: isPrivate ? 'authenticated' : 'upload', public_id: id }, (err, r) => (err ? reject(err) : resolve(r))).end(file.buffer);
      });
      return { id, name, mime, publicId: res.public_id, url: isPrivate ? null : res.secure_url, private: isPrivate, storage: 'cloudinary', resourceType };
    }
    const dir = path.resolve(config.uploadsDir, isPrivate ? 'private' : 'public', folder);
    await fs.mkdir(dir, { recursive: true });
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'video/mp4': 'mp4', 'video/webm': 'webm' }[mime];
    const file2 = `${id}.${ext}`;
    await fs.writeFile(path.join(dir, file2), file.buffer);
    const rel = `${folder}/${file2}`;
    return { id, name, mime, publicId: rel, url: isPrivate ? null : `${config.apiPublicUrl}/uploads/${rel}`, private: isPrivate, storage: 'local' };
  } catch (err) {
    await recordError({ source: 'storage', message: `Upload failed: ${err.message}` });
    throw badRequest('Upload failed. Please try again.', 'UPLOAD_FAILED');
  }
}

export async function storeFiles(files = [], opts) {
  const out = [];
  for (const f of files) out.push(await storeFile(f, opts));
  return out;
}

/** Short-lived URL for a private file. */
export function privateUrl(doc, { download = false } = {}) {
  if (doc.storage === 'cloudinary' || useCloudinary()) {
    const resourceType = doc.mime === 'application/pdf' ? 'raw' : 'image';
    return cloudinary.utils.private_download_url(doc.publicId, doc.mime === 'application/pdf' ? 'pdf' : doc.mime.split('/')[1], { resource_type: resourceType, type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + 300, attachment: download });
  }
  const token = crypto.createHmac('sha256', config.hmacSecret).update(`${doc.publicId}|${Math.floor(Date.now() / 300000)}`).digest('hex');
  return `${config.apiPublicUrl}/api/v1/files/private?p=${encodeURIComponent(doc.publicId)}&t=${token}`;
}

export function verifyLocalPrivateToken(p, t) {
  const now = Math.floor(Date.now() / 300000);
  return [now, now - 1].some((w) => crypto.createHmac('sha256', config.hmacSecret).update(`${p}|${w}`).digest('hex') === t);
}

export async function removeFile(doc) {
  if (!doc?.publicId) return;
  try {
    if (doc.storage === 'cloudinary' || useCloudinary()) await cloudinary.uploader.destroy(doc.publicId, { resource_type: doc.resourceType || 'image' });
    else await fs.unlink(path.resolve(config.uploadsDir, doc.private ? 'private' : 'public', doc.publicId)).catch(() => {});
  } catch { /* best effort */ }
}

/** Returns file refs with usable URLs (private files get a short-lived signed URL). */
export const exposeFiles = (arr = []) => arr.map((f) => {
  const o = f.toObject ? f.toObject() : f;
  return { ...o, url: o.private ? privateUrl(o) : o.url };
});
