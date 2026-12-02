/**
 * SellerPush API client.
 * - Auth uses an httpOnly session cookie set by the API (never stored in JS).
 * - Every request carries a stable per-browser device id for device verification.
 * - Mutating requests carry X-Requested-With, which the API requires (CSRF defence).
 */
import i18n from '../i18n/index.js';

const BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

export function getDeviceId() {
  let id = null;
  try { id = localStorage.getItem('sp_device_id'); } catch { /* storage unavailable */ }
  if (!id) {
    id = (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try { localStorage.setItem('sp_device_id', id); } catch { /* ignore */ }
  }
  return id;
}

export class ApiError extends Error {
  constructor(message, status, data) {
    // Known error codes from the API are shown in the member's language; anything else keeps the API's wording.
    const key = data?.code ? `errors.${data.code}` : null;
    super(key && i18n.language !== 'en' && i18n.exists(key) ? i18n.t(key) : message);
    this.status = status;
    this.data = data || {};
    this.code = data?.code;
    this.fields = data?.fields || {};
  }
}

const listeners = new Set();
export const onUnauthorized = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function qs(params) {
  if (!params) return '';
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    if (Array.isArray(v)) v.forEach((x) => s.append(k, x));
    else s.append(k, v);
  });
  const str = s.toString();
  return str ? `?${str}` : '';
}

export async function request(method, path, { body, params, signal, raw } = {}) {
  const headers = { 'X-Device-Id': getDeviceId(), 'X-Requested-With': 'SellerPush' };
  const lang = document.documentElement.lang;
  if (lang) headers['Accept-Language'] = lang;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let res;
  try {
    res = await fetch(`${BASE}${path}${qs(params)}`, { method, headers, body: payload, credentials: 'include', signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(i18n.t('errors.network'), 0);
  }
  if (raw) {
    if (!res.ok) throw new ApiError(i18n.t('errors.download'), res.status);
    return res;
  }
  let data = null;
  const text = await res.text();
  if (text) { try { data = JSON.parse(text); } catch { data = { message: text }; } }
  if (!res.ok) {
    if (res.status === 401 && data?.code !== 'INVALID_CREDENTIALS' && data?.code !== 'INVALID_CODE') listeners.forEach((fn) => fn(data));
    throw new ApiError(data?.message || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}

export const api = {
  get: (p, params, opts) => request('GET', p, { params, ...opts }),
  post: (p, body, opts) => request('POST', p, { body, ...opts }),
  patch: (p, body, opts) => request('PATCH', p, { body, ...opts }),
  put: (p, body, opts) => request('PUT', p, { body, ...opts }),
  del: (p, body, opts) => request('DELETE', p, { body, ...opts }),
  download: async (p, params, filename) => {
    const res = await request('GET', p, { params, raw: true });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
};

export function toFormData(obj) {
  const fd = new FormData();
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x) => fd.append(k, x));
    else if (typeof v === 'object' && !(v instanceof Blob)) fd.append(k, JSON.stringify(v));
    else fd.append(k, v);
  });
  return fd;
}
