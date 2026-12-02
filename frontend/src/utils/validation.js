// Client-side checks mirror the API rules; the API re-validates everything.
export const USERNAME_RE = /^[a-zA-Z0-9]{4,16}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function passwordIssues(pw = '') {
  const issues = [];
  if (pw.length < 10) issues.push('length');
  if (!/[a-z]/.test(pw)) issues.push('lower');
  if (!/[A-Z]/.test(pw)) issues.push('upper');
  if (!/\d/.test(pw)) issues.push('number');
  return issues;
}

export function passwordStrength(pw = '') {
  let s = 0;
  if (pw.length >= 10) s += 1;
  if (pw.length >= 14) s += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s += 1;
  if (/\d/.test(pw)) s += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) s += 1;
  return Math.min(4, s);
}

export function positiveAmount(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}
