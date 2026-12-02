import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { start, stop, member, superAdmin } from './setup.js';

let admin; let m;
before(async () => { await start(); admin = await superAdmin(); m = await member(); });
after(stop);

const routes = (file, prefix) => [...fs.readFileSync(new URL(file, import.meta.url), 'utf8').matchAll(/\b[rm]\.get\(\s*[`'](\/[^`']*)[`']/g)].map((x) => prefix + x[1]).filter((p) => !p.includes(':') && !p.includes('${') && !p.includes('/export') && !p.includes('/files/private'));

test('every admin GET responds without a server error', async () => {
  const bad = [];
  const list = [...routes('../src/routes/admin.js', '/admin'), '/admin/reports', '/admin/disputes', '/admin/analytics?range=7d', '/admin/cms/collections/testimonials', '/admin/cms/collections/ticker', '/admin/cms/legal/terms'];
  for (const p of list) { const r = await admin.c.get(p); if (r.status >= 500 || r.status === 404) bad.push(`${p} ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`); }
  assert.deepEqual(bad, []);
});

test('every member GET responds without a server error', async () => {
  const bad = [];
  const list = [...routes('../src/routes/index.js', ''), '/history/deposit', '/history/investment', '/history/transfer', '/history/payout', '/history/referral_bonus', '/history/subscription', '/history/withdrawal'];
  for (const p of list) { const r = await m.c.get(p); if (r.status >= 500 || r.status === 404) bad.push(`${p} ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`); }
  assert.deepEqual(bad, []);
});
