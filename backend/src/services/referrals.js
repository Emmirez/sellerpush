import User from '../models/User.js';
import { Device } from '../models/auth.js';
import { Referral, ReferralBonus, ReferralFlag } from '../models/growth.js';
import { Transaction } from '../models/finance.js';
import { SecurityEvent } from '../models/system.js';
import { getSetting } from './settings.js';
import { postJournal, move } from './ledger.js';
import { withTxn, s } from './txn.js';
import { makeRef, addDays } from '../utils/helpers.js';
import { toCents, fromCents } from '../utils/money.js';
import { notify } from './notify.js';

/** Fraud signals at signup: self-referral, shared device, shared IP, duplicate identity. Flags never confiscate by themselves. */
export async function flagReferralFraud(referrer, referred) {
  const signals = [];
  const ref = await User.findById(referrer._id).lean();
  if (referred.signup?.deviceKey && (ref.signup?.deviceKey === referred.signup.deviceKey || await Device.exists({ user: ref._id, deviceKey: referred.signup.deviceKey }))) signals.push('Same device as referrer');
  if (referred.signup?.ip && ref.signup?.ip === referred.signup.ip) signals.push('Same signup IP as referrer');
  if (ref.name.trim().toLowerCase() === referred.name.trim().toLowerCase()) signals.push('Duplicate identity details');
  const recent = await Referral.countDocuments({ referrer: ref._id, createdAt: { $gt: new Date(Date.now() - 86400000) } });
  if (recent >= 10) signals.push('Unusual signup activity (10+ referrals in 24h)');
  if (!signals.length) return null;
  const flag = await ReferralFlag.findOneAndUpdate({ user: ref._id, status: { $ne: 'decided' } }, { $addToSet: { signals: { $each: signals } } }, { upsert: true, new: true });
  await SecurityEvent.create({ user: ref._id, username: ref.username, type: 'referral_fraud', summary: signals.join('; '), response: 'alert' });
  return flag;
}

async function capReached(referrerId, amount, settings, exceptions = {}) {
  const sumSince = async (since) => {
    const [r] = await ReferralBonus.aggregate([{ $match: { referrer: referrerId, status: { $in: ['eligible', 'transferred', 'pending'] }, ...(since ? { createdAt: { $gte: since } } : {}) } }, { $group: { _id: null, t: { $sum: '$amount' } } }]);
    return r?.t || 0;
  };
  const now = new Date();
  const checks = [
    [settings.caps?.lifetime, null], [settings.caps?.monthly, new Date(now.getFullYear(), now.getMonth(), 1)], [settings.caps?.yearly, new Date(now.getFullYear(), 0, 1)],
    [exceptions.rewardCap, null],
  ];
  for (const [cap, since] of checks) {
    if (cap === '' || cap == null || Number(cap) <= 0) continue;
    if ((await sumSince(since)) + amount > toCents(cap)) return true;
  }
  return false;
}

async function awardBonus({ referrer, referred, amount, rewardType, settings, explanation }) {
  const flagged = await ReferralFlag.exists({ user: referrer._id, status: { $in: ['open', 'findings_submitted'] } });
  return withTxn(async (session) => {
    const bonus = new ReferralBonus({ reference: makeRef('RBN'), referrer: referrer._id, referred, rewardType, amount, remaining: 0, status: flagged ? 'pending' : 'eligible', expiresAt: addDays(new Date(), settings.expiryDays || 90), flagged: !!flagged, explanation: flagged ? 'Under routine review before release' : explanation });
    const tx = new Transaction({ user: referrer._id, kind: 'referral_bonus', status: bonus.status, reference: bonus.reference, direction: 'credit', amountUsd: amount, netUsd: amount, description: `Referral reward (${rewardType})`, meta: { referredUsername: referred ? (await User.findById(referred).select('username').lean())?.username : undefined, rewardType, expiresAt: bonus.expiresAt, bonusId: bonus._id } });
    if (!flagged) {
      await postJournal({ lines: move(amount, { account: 'referral_expense' }, { account: 'member_referral', owner: referrer._id }), transaction: tx, memo: 'Referral reward' }, session);
      bonus.remaining = amount;
    }
    bonus.transaction = tx._id;
    await tx.save(s(session)); await bonus.save(s(session));
    return bonus;
  });
}

/**
 * Called after a member's investment. The referred member's FIRST qualifying investment (and verified email)
 * qualifies the referral; percentage rewards apply only to that first investment.
 */
export async function onInvestment(user, principalCents) {
  if (!user.referredBy || !user.emailVerified) return;
  const referral = await Referral.findOne({ referred: user._id, status: 'pending' });
  if (!referral) return;
  const settings = await getSetting('referral');
  const programme = await getSetting('referralProgramme');
  if (principalCents < toCents(settings.minQualifyingInvestment || 0)) return;
  referral.status = 'qualified'; referral.qualifiedAt = new Date(); referral.explanation = 'Qualified';
  if (programme.status !== 'active') { referral.explanation = 'Qualified while the programme was paused — no reward'; await referral.save(); return; }
  await referral.save();
  const referrer = await User.findById(referral.referrer);
  if (!referrer || referrer.status !== 'active') return;
  const amount = settings.rewardType === 'percent' ? Math.round((principalCents * Number(settings.rewardValue || 0)) / 100) : toCents(settings.rewardValue || 0);
  if (amount > 0) {
    if (await capReached(referrer._id, amount, settings, referrer.referralExceptions || {})) {
      await ReferralBonus.create({ reference: makeRef('RBN'), referrer: referrer._id, referred: user._id, rewardType: settings.rewardType, amount, status: 'rejected', explanation: 'Your referral reward limit has been reached' });
    } else {
      const bonus = await awardBonus({ referrer, referred: user._id, amount, rewardType: settings.rewardType, settings, explanation: 'Referred member completed a qualifying investment' });
      await notify(referrer, { category: 'referral', title: 'Referral reward earned', body: `You earned a $${fromCents(amount).toFixed(2)} referral reward${bonus.status === 'pending' ? ' (pending review)' : ''}.`, link: '/dashboard/referrals/history' });
    }
  }
  // Milestones (qualified referrals only)
  const qualified = await Referral.countDocuments({ referrer: referrer._id, status: 'qualified' });
  for (const tier of settings.tiers || []) {
    if (qualified === Number(tier.threshold)) {
      await User.updateOne({ _id: referrer._id }, { $addToSet: { badges: tier.name } });
      if (Number(tier.reward) > 0 && !(await capReached(referrer._id, toCents(tier.reward), settings, referrer.referralExceptions || {}))) {
        await awardBonus({ referrer, referred: null, amount: toCents(tier.reward), rewardType: `milestone: ${tier.name}`, settings, explanation: `${tier.name} milestone reached` });
      }
      await notify(referrer, { category: 'referral', title: `${tier.name} badge unlocked`, body: `You reached ${tier.threshold} qualified referrals.`, link: '/dashboard/referrals/badges' });
    }
  }
}

/** Releases a held bonus after review (credits the referral wallet). */
export async function releaseBonus(bonus, by) {
  return withTxn(async (session) => {
    const tx = await Transaction.findById(bonus.transaction).session(session || null);
    await postJournal({ lines: move(bonus.amount, { account: 'referral_expense' }, { account: 'member_referral', owner: bonus.referrer }), transaction: tx, memo: 'Referral reward released after review', by }, session);
    bonus.set({ status: 'eligible', remaining: bonus.amount, flagged: false, explanation: 'Released after review' });
    tx.status = 'eligible';
    await tx.save(s(session)); await bonus.save(s(session));
  });
}

/** Reverses the untransferred part of a bonus (expiry or confirmed fraud). */
export async function reverseUntransferred(bonus, { status, explanation, by }) {
  return withTxn(async (session) => {
    const tx = await Transaction.findById(bonus.transaction).session(session || null);
    if (bonus.remaining > 0) {
      await postJournal({ lines: move(bonus.remaining, { account: 'member_referral', owner: bonus.referrer }, { account: 'referral_expense' }), transaction: tx, memo: `Referral reward ${status}`, by }, session);
    }
    bonus.set({ status, remaining: 0, explanation });
    if (tx) { tx.status = status; await tx.save(s(session)); }
    await bonus.save(s(session));
  });
}
