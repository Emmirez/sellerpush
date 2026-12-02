/* Structured console logger. Never pass passwords, codes, recovery codes or documents to it. */
const REDACT = /pass(word)?|totp|code|secret|token|recovery|authorization|cookie/i;

function scrub(meta) {
  if (!meta || typeof meta !== 'object') return meta;
  const out = Array.isArray(meta) ? [] : {};
  for (const [k, v] of Object.entries(meta)) {
    out[k] = REDACT.test(k) ? '[redacted]' : v && typeof v === 'object' ? scrub(v) : v;
  }
  return out;
}

function log(level, msg, meta) {
  if (process.env.NODE_ENV === 'test' && level !== 'error') return;
  const line = { t: new Date().toISOString(), level, msg, ...(meta ? scrub(meta) : {}) };
  // eslint-disable-next-line no-console
  (level === 'error' ? console.error : console.log)(JSON.stringify(line));
}

export const logger = {
  info: (m, meta) => log('info', m, meta),
  warn: (m, meta) => log('warn', m, meta),
  error: (m, meta) => log('error', m, meta),
  scrub,
};
