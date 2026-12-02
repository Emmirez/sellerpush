import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, client, member, superAdmin, fund, lastCode, PNG } from './setup.js';

let admin;
let models;
before(async () => {
  await start();
  admin = await superAdmin();
  models = { ...(await import('../src/models/finance.js')), ...(await import('../src/models/campaign.js')), ...(await import('../src/models/growth.js')), User: (await import('../src/models/User.js')).default };
});
after(stop);

const wallet = async (m) => (await m.c.get('/wallet')).body.wallet;

async function ledgerBalanced() {
  const [r] = await models.LedgerEntry.aggregate([{ $group: { _id: null, d: { $sum: '$debit' }, c: { $sum: '$credit' } } }]);
  return !r || r.d === r.c;
}

test('requests without the app header are rejected (CSRF defence)', async () => {
  const { default: request } = await import('supertest');
  const { app } = await import('./setup.js');
  const r = await request(app).post('/api/v1/auth/login').send({ identifier: 'x', password: 'y' });
  assert.equal(r.status, 403);
});

test('register → verify email → signed in; new device requires a code', async () => {
  const m = await member({ twoFactor: false });
  const me = await m.c.get('/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, m.email);

  const other = client();
  const l = await other.post('/auth/login').send({ identifier: m.email, password: m.password });
  assert.equal(l.body.next, 'verify_device');
  const bad = await other.post('/auth/verify-device').send({ challengeId: l.body.challengeId, code: '000000' });
  assert.equal(bad.status >= 400, true);
  const ok = await other.post('/auth/verify-device').send({ challengeId: l.body.challengeId, code: lastCode(m.email) });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.ok(ok.body.user);
});

test('wrong passwords eventually require a CAPTCHA', async () => {
  const m = await member({ twoFactor: false });
  const c = client();
  let last;
  for (let i = 0; i < 4; i += 1) last = await c.post('/auth/login').send({ identifier: m.email, password: 'wrong-Passw0rd' });
  assert.equal(last.body.code, 'CAPTCHA_REQUIRED');
  assert.ok(last.body.captcha);
});

test('members cannot reach admin endpoints', async () => {
  const m = await member({ twoFactor: false });
  assert.equal((await m.c.get('/admin/overview')).status, 403);
  assert.equal((await m.c.get('/admin/kyc')).status, 403);
});

test('deposit is credited only after admin approval; payment reference cannot be reused', async () => {
  const m = await member();
  const d = await m.c.post('/deposits').send({ amount: 500, currency: 'USD' });
  assert.equal(d.status, 201, JSON.stringify(d.body));
  assert.equal((await wallet(m)).available, 0);
  const id = d.body.deposit._id;
  const noPw = await admin.c.post(`/admin/deposits/${id}/approve`).send({ receivedAmount: 500, paymentReference: 'REF-ONE' });
  assert.equal(noPw.status >= 400, true);
  const ok = await admin.c.post(`/admin/deposits/${id}/approve`).send({ password: admin.password, receivedAmount: 500, paymentReference: 'REF-ONE' });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal((await wallet(m)).available, 500);
  const again = await admin.c.post(`/admin/deposits/${id}/approve`).send({ password: admin.password, receivedAmount: 500, paymentReference: 'REF-ONE' });
  assert.equal(again.status, 409);
  const d2 = await m.c.post('/deposits').send({ amount: 10, currency: 'USD' });
  const dup = await admin.c.post(`/admin/deposits/${d2.body.deposit._id}/approve`).send({ password: admin.password, receivedAmount: 10, paymentReference: 'REF-ONE' });
  assert.equal(dup.status, 409);
  assert.equal((await wallet(m)).available, 500);
  assert.ok(await ledgerBalanced());
});

test('withdrawal reserves funds, rejection releases them', async () => {
  const m = await member();
  await fund(m, admin, 300);
  await models.User.updateOne({ email: m.email }, { $set: { kycStatus: 'verified' } });
  const opts = await m.c.get('/withdrawals/options');
  const method = opts.body.methods.find((x) => x.active !== false);
  assert.ok(method, 'an active withdrawal method');
  const destination = Object.fromEntries((method.fields || []).map((f) => [f.key, 'TEST-0001']));
  const q = await m.c.post('/withdrawals/quote').send({ methodId: method._id, currency: method.currencies?.[0] || 'USD', amount: 100 });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  const w = await m.c.post('/withdrawals').send({ ...m.sec(), methodId: method._id, currency: method.currencies?.[0] || 'USD', amount: 100, destination, acceptedFee: q.body.fee, network: method.networks?.[0] });
  assert.equal(w.status, 201, JSON.stringify(w.body));
  let bal = await wallet(m);
  assert.equal(bal.reserved, q.body.totalDebitUsd);
  assert.equal(bal.available, 300 - q.body.totalDebitUsd);
  const rej = await admin.c.post(`/admin/withdrawals/${w.body.withdrawal._id}/reject`).send({ password: admin.password, reason: 'Destination could not be verified' });
  assert.equal(rej.status, 200, JSON.stringify(rej.body));
  bal = await wallet(m);
  assert.equal(bal.reserved, 0);
  assert.equal(bal.available, 300);
});

test('withdrawal is blocked without KYC', async () => {
  const m = await member();
  await fund(m, admin, 100);
  const opts = await m.c.get('/withdrawals/options');
  const method = opts.body.methods[0];
  const w = await m.c.post('/withdrawals').send({ ...m.sec(), methodId: method._id, currency: 'USD', amount: 50, destination: {} });
  assert.equal(w.status, 403);
});

test('transfers move funds between members and can never overdraw', async () => {
  const a = await member(); const b = await member();
  await fund(a, admin, 200);
  const rcp = await a.c.get(`/transfers/recipient?q=${b.username}`);
  assert.equal(rcp.status, 200, JSON.stringify(rcp.body));
  const recipientId = rcp.body.recipient._id;
  const q = await a.c.post('/transfers/quote').send({ amount: 50 });
  const t = await a.c.post('/transfers').send({ ...a.sec(), recipientId, amount: 50, acceptedFee: q.body.fee });
  assert.equal(t.status, 201, JSON.stringify(t.body));
  assert.equal((await wallet(a)).available, 200 - q.body.totalDebitUsd);
  assert.equal((await wallet(b)).available, q.body.netUsd);
  const tooMuch = await a.c.post('/transfers').send({ ...a.sec(), recipientId, amount: 10000 });
  assert.equal(tooMuch.status >= 400, true);
  assert.equal((await wallet(a)).available >= 0, true);
  assert.ok(await ledgerBalanced());
});

test('ledger refuses postings that would make a balance negative', async () => {
  const { postJournal, move } = await import('../src/services/ledger.js');
  const m = await member({ twoFactor: false });
  const u = await models.User.findOne({ email: m.email });
  await assert.rejects(() => postJournal({ lines: move(100, { account: 'member_available', owner: u._id }, { account: 'platform_cash' }), memo: 'test' }));
  await assert.rejects(() => postJournal({ lines: [{ account: 'platform_cash', debit: 5, credit: 0 }], memo: 'unbalanced' }));
});

async function liveCampaign(overrides = {}) {
  const meta = await admin.c.get('/admin/campaigns/meta');
  const now = Date.now();
  const body = { name: `Campaign ${now}`, description: 'Test product run', category: meta.body.categories[0]._id, minInvestment: 50, maxInvestment: 5000, fundingTarget: 1000, maxFunding: 2000, durationDays: 30, returnPct: 10, returnType: 'flat', startDate: new Date(now - 3600000).toISOString(), closingDate: new Date(now + 7 * 86400000).toISOString(), ...overrides };
  const c = await admin.c.post('/admin/campaigns').send(body);
  assert.equal(c.status, 201, JSON.stringify(c.body));
  const id = c.body.campaign._id;
  for (const a of ['submit', 'approve', 'publish']) {
    const r = await admin.c.post(`/admin/campaigns/${id}/${a}`).send({ notifyMembers: false });
    assert.equal(r.status, 200, `${a} ${JSON.stringify(r.body)}`);
  }
  return id;
}

async function investIn(m, campaignId, amount) {
  const q = await m.c.post(`/campaigns/${campaignId}/quote`).send({ amount });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  const detail = await m.c.get(`/campaigns/${campaignId}`);
  return m.c.post(`/campaigns/${campaignId}/invest`).send({ ...m.sec(), amount, acceptedAgreement: true, agreementVersion: detail.body.campaign.agreementVersion, idempotencyKey: `k-${Math.random()}` });
}

test('investment: quote, invest, limits, cooling-off cancel refunds principal', async () => {
  const id = await liveCampaign();
  const m = await member();
  await fund(m, admin, 1000);
  const low = await m.c.post(`/campaigns/${id}/quote`).send({ amount: 10 });
  assert.equal(low.status >= 400, true, 'below minimum is refused');
  const inv = await investIn(m, id, 200);
  assert.equal(inv.status, 201, JSON.stringify(inv.body));
  const bal = await wallet(m);
  assert.equal(bal.invested, inv.body.investment.principal ?? 200);
  const invId = inv.body.investment._id;
  const cancel = await m.c.post(`/investments/${invId}/cancel`).send({ ...m.sec(), reason: 'Changed my mind' });
  assert.equal(cancel.status, 200, JSON.stringify(cancel.body));
  const after2 = await wallet(m);
  assert.equal(after2.invested, 0);
  assert.ok(await ledgerBalanced());
});

test('investing more than the available balance is refused', async () => {
  const id = await liveCampaign();
  const m = await member();
  await fund(m, admin, 60);
  const r = await investIn(m, id, 500).catch((e) => e);
  assert.equal(r.status >= 400, true);
  assert.equal((await wallet(m)).available, 60);
});

test('maturity settlement pays principal and profit once (duplicate-proof)', async () => {
  const id = await liveCampaign({ returnPct: 10 });
  const m = await member();
  await fund(m, admin, 1000);
  const inv = await investIn(m, id, 500);
  assert.equal(inv.status, 201, JSON.stringify(inv.body));
  // Record and approve campaign sales revenue so profit can be paid from verified funds
  const rev = await admin.c.post(`/admin/campaigns/${id}/revenue`).field('password', admin.password).field('amount', '200').field('date', new Date().toISOString()).field('description', 'Sales').attach('evidence', PNG, { filename: 'receipt.png', contentType: 'image/png' });
  assert.equal(rev.status, 201, JSON.stringify(rev.body));
  const entry = await models.CampaignEntry.findOne({ campaign: id, type: 'revenue' });
  const ap = await admin.c.post(`/admin/campaigns/${id}/revenue/${entry._id}/approve`).send({ password: admin.password });
  assert.equal(ap.status, 200, JSON.stringify(ap.body));
  // Fast-forward to maturity
  await models.Investment.updateMany({ campaign: id }, { $set: { maturityDate: new Date(Date.now() - 1000) } });
  const calc = await admin.c.post(`/admin/campaigns/${id}/settlements/calculate`).send({});
  assert.equal(calc.status, 200, JSON.stringify(calc.body));
  const rows = await models.Settlement.find({ campaign: id }).lean();
  assert.equal(rows.length, 1);
  const before = await wallet(m);
  const ok = await admin.c.post(`/admin/campaigns/${id}/settlements/approve`).send({ password: admin.password, ids: rows.map((r) => r._id) });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const paid = await wallet(m);
  const expected = (rows[0].totalDue) / 100;
  assert.equal(Math.round((paid.available - before.available) * 100) / 100, expected);
  assert.equal(paid.invested, 0);
  const dup = await admin.c.post(`/admin/campaigns/${id}/settlements/approve`).send({ password: admin.password, ids: rows.map((r) => r._id) });
  assert.equal(dup.status, 409);
  assert.deepEqual(await wallet(m), paid);
  assert.ok(await ledgerBalanced());
});

test('settlements cannot exceed verified campaign funds', async () => {
  const id = await liveCampaign({ returnPct: 50 });
  const m = await member();
  await fund(m, admin, 500);
  await investIn(m, id, 400);
  await models.Investment.updateMany({ campaign: id }, { $set: { maturityDate: new Date(Date.now() - 1000) } });
  await admin.c.post(`/admin/campaigns/${id}/settlements/calculate`).send({});
  const camp = await models.Campaign.findById(id).lean();
  assert.equal(camp.payoutsPaused, true, 'shortfall pauses payouts');
  const rows = await models.Settlement.find({ campaign: id }).lean();
  const r = await admin.c.post(`/admin/campaigns/${id}/settlements/approve`).send({ password: admin.password, ids: rows.map((x) => x._id) });
  assert.equal(r.status, 409);
});

test('referral is recorded for the referrer', async () => {
  const a = await member({ twoFactor: false });
  const u = await models.User.findOne({ email: a.email }).lean();
  const b = await member({ twoFactor: false, referralCode: u.referralCode });
  const ref = await models.Referral.findOne({ referrer: u._id }).lean();
  assert.ok(ref, 'referral created');
  const s = await a.c.get('/referrals/summary');
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.ok(b.email);
});

test('reversal by Super Admin restores the ledger and reconciliation is clean', async () => {
  const m = await member();
  const tx = await fund(m, admin, 120);
  const r = await admin.c.post('/admin/reversals').send({ password: admin.password, reference: tx.reference, reason: 'Bank recalled the payment' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await wallet(m)).available, 0);
  const run = await admin.c.post('/admin/reconciliation/run').send({});
  assert.equal(run.status, 200, JSON.stringify(run.body));
  const { Discrepancy } = models;
  assert.equal(await Discrepancy.countDocuments({ status: 'open' }), 0);
  assert.ok(await ledgerBalanced());
});

test('public content and CMS publish work', async () => {
  const c = client();
  const pub = await c.get('/public/content');
  assert.equal(pub.status, 200);
  assert.ok(Array.isArray(pub.body.sections) || pub.body.content);
  const cms = await admin.c.get('/admin/cms');
  assert.equal(cms.status, 200);
  const p = await admin.c.post('/admin/cms/publish').send({ note: 'test' });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.ok(p.body.version >= 1);
});
