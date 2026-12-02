import { validation } from './errors.js';

export const USERNAME_RE = /^[a-zA-Z0-9]{4,16}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function passwordProblems(pw = '') {
  if (typeof pw !== 'string' || pw.length < 10 || pw.length > 128) return 'Password must be 10–128 characters';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return 'Password needs upper case, lower case and a number';
  return null;
}

/**
 * Tiny schema validator. rules: { field: [check, message] | (value, body) => message|null }
 * Throws a 422 with per-field messages.
 */
export function check(body, rules) {
  const fields = {};
  for (const [k, rule] of Object.entries(rules)) {
    const msg = typeof rule === 'function' ? rule(body?.[k], body) : null;
    if (msg) fields[k] = msg;
  }
  if (Object.keys(fields).length) throw validation(fields);
}

export const req = (label) => (v) => (v == null || String(v).trim() === '' ? `${label} is required` : null);
export const str = (label, { min = 1, max = 5000, required = true } = {}) => (v) => {
  if (v == null || v === '') return required ? `${label} is required` : null;
  if (typeof v !== 'string') return `${label} must be text`;
  const t = v.trim();
  if (t.length < min) return `${label} must be at least ${min} characters`;
  if (t.length > max) return `${label} must be at most ${max} characters`;
  return null;
};
export const oneOf = (label, values, required = true) => (v) => (v == null || v === '' ? (required ? `${label} is required` : null) : values.includes(v) ? null : `${label} is invalid`);
export const num = (label, { min = -Infinity, max = Infinity, required = true } = {}) => (v) => {
  if (v == null || v === '') return required ? `${label} is required` : null;
  const n = Number(v);
  if (!Number.isFinite(n)) return `${label} must be a number`;
  if (n < min) return `${label} must be at least ${min}`;
  if (n > max) return `${label} must be at most ${max}`;
  return null;
};

export const clean = (s, max = 5000) => (typeof s === 'string' ? s.trim().slice(0, max) : s);
