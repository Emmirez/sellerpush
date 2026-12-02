import crypto from 'node:crypto';

/** Human-friendly unique reference, e.g. DEP-20261127-7K3QZP */
export function makeRef(prefix) {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const r = crypto.randomBytes(4).toString('base64url').toUpperCase().replace(/[^A-Z0-9]/g, 'X').slice(0, 6);
  return `${prefix}-${d}-${r}`;
}

export function paginate(req, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(req.query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export async function pagedFind(Model, filter, req, { sort = { createdAt: -1 }, select, populate, map, lean = true } = {}) {
  const { page, limit, skip } = paginate(req);
  let q = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (select) q = q.select(select);
  if (populate) q = q.populate(populate);
  if (lean) q = q.lean({ virtuals: true });
  const [rows, total] = await Promise.all([q, Model.countDocuments(filter)]);
  const items = map ? await Promise.all(rows.map(map)) : rows;
  return { items, page, pages: Math.max(1, Math.ceil(total / limit)), total };
}

export const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const searchRegex = (q) => (q ? new RegExp(escapeRegex(String(q).trim().slice(0, 80)), 'i') : null);

export function dateRange(from, to) {
  const r = {};
  if (from) { const d = new Date(from); if (!Number.isNaN(d.getTime())) r.$gte = d; }
  if (to) { const d = new Date(to); if (!Number.isNaN(d.getTime())) { d.setHours(23, 59, 59, 999); r.$lte = d; } }
  return Object.keys(r).length ? r : null;
}

export const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));

export const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000);

export function deviceName(ua = '') {
  const os = /iphone|ipad/i.test(ua) ? 'iOS' : /android/i.test(ua) ? 'Android' : /windows/i.test(ua) ? 'Windows' : /mac os/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Device';
  const br = /edg\//i.test(ua) ? 'Edge' : /chrome\//i.test(ua) ? 'Chrome' : /firefox\//i.test(ua) ? 'Firefox' : /safari\//i.test(ua) ? 'Safari' : 'Browser';
  const mobile = /mobile|iphone|android/i.test(ua) ? ' (mobile)' : '';
  return `${br} on ${os}${mobile}`;
}

export const clientIp = (req) => req.ip || req.socket?.remoteAddress || '';
